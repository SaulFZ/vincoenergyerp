<?php
namespace App\Http\Controllers\Qhse\Management;

use App\Http\Controllers\Controller;
use App\Mail\Qhse\Management\AnomalyNotificationMail;
use App\Mail\Qhse\Management\JourneyApprovalMail;
use App\Models\Auth\User;
use App\Models\Employee;
use App\Models\Qhse\Management\HeavyInspection;
use App\Models\Qhse\Management\Journey;
use App\Models\Qhse\Management\JourneyLog;
use App\Models\Qhse\Management\JourneyUnit;
use App\Models\Qhse\Management\LightInspection;
use App\Models\Qhse\Management\PreConvoyMeeting;
use App\Models\Qhse\Management\RiskAssessment;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;

class JourneyStoreController extends Controller
{
    /**
- Guardar un viaje completo con todas sus relaciones
     */
    public function store(Request $request)
    {
        DB::beginTransaction();

        try {
            $data = $request->all();

            // 1. CREAR EL VIAJE PRINCIPAL
            $journey = $this->createJourney($data);

            // 2. CREAR LAS UNIDADES Y SUS INSPECCIONES
            $this->createUnits($journey, $data['unidades'] ?? []);

            // 3. CREAR LA EVALUACIÓN DE RIESGO
            if (isset($data['evaluacion_riesgo'])) {
                $this->createRiskAssessment($journey, $data['evaluacion_riesgo']);
            }

            // 4. CREAR LA REUNIÓN PRE-CONVOY (si existe)
            if (isset($data['reunion_pre_convoy'])) {
                $this->createPreConvoyMeeting($journey, $data['reunion_pre_convoy']);
            }

            // 5. REGISTRAR EL LOG EN LA BITÁCORA
            JourneyLog::create([
                'journey_id'  => $journey->id,
                'user_id'     => Auth::id(),
                'event_type'  => 'created',
                'title'       => 'Solicitud Creada',
                'description' => 'El viaje ha sido registrado exitosamente y está a la espera de autorización.',
                'event_time'  => now(),
            ]);

            DB::commit();

            // =========================================================
            // 6. ENVIAR CORREO A LOS APROBADORES (1 a 3)
            // =========================================================
            $this->notificarAprobadores($journey, self::idsAprobadores($journey));

            // =========================================================
            // 7. ENVIAR CORREO DE ANOMALÍAS (MANTENIMIENTO + JEFES DIRECTOS Y SUPERIORES)
            // =========================================================
            try {
                // Cargamos toda la jerarquía de un jalón para no saturar la BD
                $journey->load([
                    'units.lightInspection',
                    'units.heavyInspection',
                    'creator.employee.area.responsible.user',
                    'creator.employee.area.parentArea.responsible.user', // <-- Cargamos al jefe superior
                ]);

                $anomaliesList = [];

                foreach ($journey->units as $unit) {
                    $hasAnomaly  = false;
                    $comments    = '';
                    $failedItems = [];

                    $inspection = $unit->lightInspection ?: $unit->heavyInspection;

                    if ($inspection && $inspection->has_anomalies) {
                        $hasAnomaly = true;
                        $comments   = $inspection->anomaly_comments;

                        foreach ($inspection->getAttributes() as $key => $value) {
                            if ($value === 'no' && ! in_array($key, ['has_anomalies'])) {
                                $failedItems[] = $this->translateInspectionField($key);
                            }
                        }
                    }

                    if ($hasAnomaly) {
                        $anomaliesList[] = [
                            'unidad'          => $unit->economic_number,
                            'tipo'            => $unit->unit_type,
                            'comentarios'     => $comments ?: 'Sin comentarios detallados.',
                            'puntos_fallidos' => $failedItems,
                        ];
                    }
                }

                if (count($anomaliesList) > 0) {
                    // IMPORTANTE: las anomalías solo se envían al correo de la EMPRESA (users.email).
                    // Nunca al correo personal del empleado (employees.personal_email).
                    $correoEmpresa = function ($employee) {
                        $user = $employee ? $employee->user : null;
                        $email = $user ? trim((string) $user->email) : '';
                        return filter_var($email, FILTER_VALIDATE_EMAIL) ? strtolower($email) : null;
                    };

                    // 7.1. Obtener correos de los de Mantenimiento / QHSE (Los mecánicos)
                    $recipientEmails = User::active()
                        ->whereHas('directPermissions', function ($query) {
                            $query->where('name', 'notificacion_anomalias');
                        })
                        ->pluck('email')
                        ->map(fn ($email) => strtolower(trim((string) $email)))
                        ->filter(fn ($email) => filter_var($email, FILTER_VALIDATE_EMAIL))
                        ->unique()
                        ->values()
                        ->toArray();

                    // 7.2. Identificar el correo del Aprobador (para no mandarle doble si él mismo es el gerente)
                    // Correos de los aprobadores elegidos (ya reciben el correo de aprobación)
                    $correosAprobadores = User::whereIn('id', self::idsAprobadores($journey))
                        ->pluck('email')
                        ->map(fn ($email) => strtolower(trim((string) $email)))
                        ->filter()
                        ->all();

                    // 7.3. Extraer la jerarquía completa del Área del solicitante
                    if ($journey->creator && $journey->creator->employee && $journey->creator->employee->area) {
                        $area = $journey->creator->employee->area;

                        // A) El Jefe Directo (Ej. Encargado de Geociencias)
                        $areaManager = $area->responsible;
                        if ($areaManager) {
                            $managerEmail = $correoEmpresa($areaManager);
                            if ($managerEmail && ! in_array($managerEmail, $correosAprobadores) && ! in_array($managerEmail, $recipientEmails)) {
                                $recipientEmails[] = $managerEmail;
                            }
                        }

                        // B) El Jefe Superior / Director (Ej. Gerente de Operaciones que está en el parent_id)
                        if ($area->parentArea && $area->parentArea->responsible) {
                            $parentManager      = $area->parentArea->responsible;
                            $parentManagerEmail = $correoEmpresa($parentManager);

                            // Aseguramos de no meterlo si ya está en la lista o si es el aprobador
                            if ($parentManagerEmail && ! in_array($parentManagerEmail, $correosAprobadores) && ! in_array($parentManagerEmail, $recipientEmails)) {
                                $recipientEmails[] = $parentManagerEmail;
                            }
                        }
                    }

                    // 7.4. Enviar el correo final si hay a quién mandarlo
                    if (! empty($recipientEmails)) {
                        Mail::to($recipientEmails)->send(new AnomalyNotificationMail($journey, $anomaliesList));
                    }
                }
            } catch (\Exception $anomalyMailEx) {
                Log::error('🚨 Error enviando alerta de anomalías: ' . $anomalyMailEx->getMessage());
            }
            // =========================================================
            // 8. RESPONDER AL NAVEGADOR
            // =========================================================
            return response()->json([
                'success'    => true,
                'message'    => 'Viaje guardado exitosamente',
                'journey_id' => $journey->id,
                'folio'      => $journey->folio,
            ]);

        } catch (\Exception $e) {
            DB::rollBack();
            Log::error('Error guardando viaje: ' . $e->getMessage(), [
                'trace'   => $e->getTraceAsString(),
                'request' => $request->all(),
            ]);

            return response()->json([
                'success' => false,
                'message' => 'Error al guardar el viaje: ' . $e->getMessage(),
            ], 500);
        }
    }
    // =====================================================================
    // EDICIÓN DE GV
    // =====================================================================

    /**
- Regla de quién puede editar un GV:
-  - PENDIENTE: el solicitante (creador), los participantes (conductores / pasajeros / relevos)
-               y los aprobadores elegidos (1 a 3; pueden corregir antes de aprobar).
-  - APROBADO : solo quien lo aprobó (approver_id).
-  - Nunca si el viaje ya terminó (Finalizado, Cancelado, No Procede) o fue rechazado/cancelado.
- Requiere que $journey tenga cargada la relación 'units'.
     */
    public static function userCanEdit(Journey $journey, $user): bool
    {
        if (! $user) {
            return false;
        }

        if (in_array($journey->journey_status, ['completed', 'cancelled', 'dismissed'])) {
            return false;
        }

        if ($journey->approval_status === 'pending') {
            return (int) $journey->created_by === (int) $user->id
                || self::esAprobadorDelGv($journey, $user)
                || self::isParticipant($journey, $user->employee_id);
        }

        if ($journey->approval_status === 'approved') {
            return (int) $journey->approver_id === (int) $user->id;
        }

        return false;
    }

    // =====================================================================
    // 👥 APROBADORES (1 a 3)
    // ---------------------------------------------------------------------
    //  first_approver_id / second_approver_id / third_approver_id : los elegidos al crear el GV
    //  approver_id : Pendiente → aprobador 1 | Aprobado/Rechazado → quien lo hizo
    // =====================================================================

    /**
- IDs de los aprobadores elegidos (sin repetidos ni vacíos).
- GV anteriores sin first_approver_id usan approver_id.
     */
    public static function idsAprobadores(Journey $journey): array
    {
        $ids = [
            (int) ($journey->first_approver_id ?: $journey->approver_id),
            (int) $journey->second_approver_id,
            (int) $journey->third_approver_id,
        ];

        return array_values(array_unique(array_filter($ids)));
    }

    /**
- ¿El usuario puede actuar como aprobador de este GV?
-  - Pendiente: cualquiera de los elegidos.
-  - Ya resuelto: solo quien lo aprobó o rechazó.
     */
    public static function esAprobadorDelGv(Journey $journey, $user): bool
    {
        if (! $user) {
            return false;
        }

        if ($journey->approval_status === 'pending') {
            return in_array((int) $user->id, self::idsAprobadores($journey), true)
                || (int) $journey->approver_id === (int) $user->id;
        }

        return (int) $journey->approver_id === (int) $user->id;
    }

    /**
- Datos de los aprobadores para pantalla: nombre, puesto, orden y estado.
- estado: pendiente | aprobo | rechazo | cancelo | aprobo_cancelo | no_intervino
- Para saber quién canceló se usa el historial (relación logs) si está cargado.
- Si se pasan $usuarios (ya cargados por id) no se hace otra consulta.
     */
    public static function infoAprobadores(Journey $journey, $usuarios = null): array
    {
        $ids = self::idsAprobadores($journey);
        if (! $ids) {
            return [];
        }

        $usuarios = $usuarios ?: User::with('employee')->whereIn('id', $ids)->get()->keyBy('id');

        // ¿Hubo aprobación/rechazo? (en cancelados se revisa el historial si está cargado)
        $resolvio = null;
        if (in_array($journey->approval_status, ['approved', 'rejected'])) {
            $resolvio = $journey->approval_status;
        } elseif ($journey->relationLoaded('logs')) {
            if ($journey->logs->contains('event_type', 'approved')) {
                $resolvio = 'approved';
            } elseif ($journey->logs->contains('event_type', 'rejected')) {
                $resolvio = 'rejected';
            }
        }

        // ¿Quién canceló? (usuario del último registro "cancelled" del historial)
        $canceloId = null;
        if ($journey->approval_status === 'cancelled' && $journey->relationLoaded('logs')) {
            $logCancelado = $journey->logs->where('event_type', 'cancelled')->last();
            $canceloId    = $logCancelado ? (int) $logCancelado->user_id : null;
        }

        return collect($ids)->values()->map(function ($id, $i) use ($usuarios, $journey, $resolvio, $canceloId) {
            $u = $usuarios[$id] ?? null;

            $estado = 'pendiente';
            if ($resolvio) {
                $estado = (int) $journey->approver_id === (int) $id
                    ? ($resolvio === 'approved' ? 'aprobo' : 'rechazo')
                    : 'no_intervino';
            } elseif ($journey->approval_status !== 'pending') {
                $estado = 'no_intervino';
            }

            // El aprobador que canceló: "cancelo" (o "aprobo_cancelo" si antes lo había aprobado)
            if ($canceloId && $canceloId === (int) $id) {
                $estado = $estado === 'aprobo' ? 'aprobo_cancelo' : 'cancelo';
            }

            return [
                'id'     => (int) $id,
                'orden'  => $i + 1,
                'nombre' => $u ? ($u->employee->full_name ?? $u->name) : 'Usuario #' . $id,
                'puesto' => $u && $u->employee ? ($u->employee->position ?? 'Aprobador') : 'Aprobador',
                'estado' => $estado,
            ];
        })->all();
    }

    /**
- Normaliza los aprobadores que llegan del formulario: [aprobador1, aprobador2|null, aprobador3|null]
- Se quitan vacíos y repetidos, y se recorren (si solo llega el 3, pasa a ser el 2).
     */
    private function aprobadoresDelFormulario(array $data): array
    {
        $ids = array_values(array_unique(array_filter([
            (int) ($data['autorizador_id'] ?? 0),
            (int) ($data['autorizador2_id'] ?? 0),
            (int) ($data['autorizador3_id'] ?? 0),
        ])));

        return [$ids[0] ?? null, $ids[1] ?? null, $ids[2] ?? null];
    }

    /**
- Envía el correo de "Solicitud de Viaje por Autorizar" a los usuarios indicados
     */
    private function notificarAprobadores(Journey $journey, array $ids): void
    {
        if (! $ids) {
            return;
        }

        try {
            $usuarios = User::whereIn('id', $ids)->get();
            foreach ($usuarios as $aprobador) {
                if ($aprobador->email) {
                    Mail::to($aprobador->email)->send(new JourneyApprovalMail($journey));
                }
            }
        } catch (\Exception $mailEx) {
            Log::error('Error enviando correo a los aprobadores (GV ' . $journey->folio . '): ' . $mailEx->getMessage());
        }
    }

    /**
- ¿El empleado es conductor principal, relevo o pasajero en alguna unidad del viaje?
     */
    public static function isParticipant(Journey $journey, $employeeId): bool
    {
        if (! $employeeId) {
            return false;
        }

        return $journey->units->contains(function ($unit) use ($employeeId) {
            if ((string) $unit->driver_id === (string) $employeeId) {
                return true;
            }

            $passengers = [];
            if (is_string($unit->passengers)) {
                $passengers = json_decode($unit->passengers, true) ?? [];
            } elseif (is_array($unit->passengers)) {
                $passengers = $unit->passengers;
            }

            foreach ($passengers as $p) {
                if (isset($p['id']) && (string) $p['id'] === (string) $employeeId) {
                    return true;
                }
            }

            return false;
        });
    }

    /**
- Actualizar un GV existente (lo llama el formulario en modo edición)
     */
    public function update(Request $request, $id)
    {
        $user    = Auth::user();
        $journey = Journey::with([
            'units.lightInspection',
            'units.heavyInspection',
            'riskAssessment',
            'preConvoyMeeting',
            'approver.employee',
        ])->find($id);

        // Si llega aquí la ruta SÍ existe; si no hay viaje respondemos JSON claro (no la página 404 de Laravel)
        if (! $journey) {
            return response()->json(['success' => false, 'message' => 'GV no encontrado.'], 404);
        }

        // 1. SEGURIDAD: validar que este usuario puede editar
        if (! self::userCanEdit($journey, $user)) {
            $mensaje = $journey->approval_status === 'approved'
                ? 'Este GV ya está aprobado: solo el aprobador asignado puede modificarlo.'
                : 'No tienes permiso para editar este GV.';

            return response()->json(['success' => false, 'message' => $mensaje], 403);
        }

        $data           = $request->all();
        $esAprobado     = $journey->approval_status === 'approved';
        $editaAprobador = self::esAprobadorDelGv($journey, $user);
        $nuevoRiesgo    = $data['riesgo_nivel'] ?? $journey->risk_level;
        $aprobadoresPrev = self::idsAprobadores($journey);
        [$aprobador1, $aprobador2, $aprobador3] = $this->aprobadoresDelFormulario($data);

        // 2. Si ya está aprobado y el riesgo sube a un nivel que el aprobador no cubre, no se permite
        if ($esAprobado && $nuevoRiesgo && $nuevoRiesgo !== $journey->risk_level) {
            $permiso = [
                'bajo'     => 'aprobar_gv_bajo',
                'medio'    => 'aprobar_gv_medio',
                'alto'     => 'aprobar_gv_alto',
                'muy_alto' => 'aprobar_gv_muy_alto',
            ][$nuevoRiesgo] ?? null;

            if ($permiso && ! \App\Helpers\PermissionHelper::hasDirectPermission($permiso)) {
                return response()->json([
                    'success' => false,
                    'message' => 'Con los cambios el riesgo quedó en "' . strtoupper(str_replace('_', ' ', $nuevoRiesgo)) .
                    '" y tu nivel de autorización no lo cubre. Revisa la evaluación o pide a un aprobador de ese nivel que haga el cambio.',
                ], 422);
            }
        }

        // 3. Si está pendiente, debe venir al menos un aprobador
        if (! $esAprobado && ! $aprobador1) {
            return response()->json(['success' => false, 'message' => 'Debe seleccionar un aprobador.'], 422);
        }

        // 4. Foto "antes" para armar el resumen de cambios del historial
        $antes = $this->snapshotJourney($journey);

        DB::beginTransaction();

        try {
            // 5. DATOS GENERALES (no se tocan folio, fecha de solicitud, creador ni estados)
            $unidades = $data['unidades'] ?? [];

            $journey->update([
                'destination_region'   => $data['destino_predefinido'] ?? $journey->destination_region,
                'specific_destination' => $data['destino_especifico'] ?? '',
                'origin_address'       => $data['origen'] ?? '',
                'destination_address'  => $data['llegada'] ?? '',
                'start_date'           => $this->parseDate($data['fecha_inicio'] ?? ''),
                'end_date'             => $this->parseDate($data['fecha_fin'] ?? ''),
                'start_time'           => $data['hora_inicio'] ?? '',
                'end_time'             => $data['hora_fin'] ?? '',
                'estimated_duration'   => $this->calculateEstimatedDuration($data['hora_inicio'] ?? '', $data['hora_fin'] ?? ''),
                'has_stops'            => ($data['tiene_paradas'] ?? 'no') === 'si',
                'planned_stops'        => ($data['tiene_paradas'] ?? 'no') === 'si' ? ($data['paradas'] ?? null) : null,
                'total_units'          => count($unidades),
                'fleet_type'           => count($unidades) > 1 ? 'Convoy de Unidades' : 'Unidad Única',
                'risk_score'           => $data['riesgo_puntaje'] ?? $journey->risk_score,
                'risk_level'           => $nuevoRiesgo,
                // Aprobado: el aprobador NO cambia. Pendiente: se respeta el elegido en el formulario.
                'approver_id'          => $esAprobado ? $journey->approver_id : $aprobador1,
            ]);

            // Aprobadores 1, 2 y 3 (asignación directa: no depende del $fillable del modelo)
            if (! $esAprobado) {
                $journey->first_approver_id  = $aprobador1;
                $journey->second_approver_id = $aprobador2;
                $journey->third_approver_id  = $aprobador3;
                $journey->save();
            }

            // 6. UNIDADES: se eliminan las anteriores (con sus inspecciones) y se vuelven a crear
            foreach ($journey->units as $unit) {
                $unit->lightInspection()->delete();
                $unit->heavyInspection()->delete();
                $unit->delete();
            }
            $this->createUnits($journey, $unidades);

            // 7. EVALUACIÓN DE RIESGO
            if (isset($data['evaluacion_riesgo'])) {
                RiskAssessment::where('journey_id', $journey->id)->delete();
                $this->createRiskAssessment($journey, $data['evaluacion_riesgo']);
            }

            // 8. REUNIÓN PRE-CONVOY (solo aplica a convoy)
            PreConvoyMeeting::where('journey_id', $journey->id)->delete();
            if (count($unidades) > 1 && isset($data['reunion_pre_convoy'])) {
                $this->createPreConvoyMeeting($journey, $data['reunion_pre_convoy']);
            }

            // 9. RESUMEN DE CAMBIOS → HISTORIAL
            $journey->refresh()->load(['units', 'approver.employee']);
            $despues  = $this->snapshotJourney($journey);
            $cambios  = $this->diffSnapshots($antes, $despues);

            // Inspecciones rehechas durante la edición (vienen sin created_at)
            foreach ($unidades as $u) {
                $insp = $u['inspeccion_ligera'] ?? ($u['inspeccion_pesada'] ?? null);
                if ($insp && empty($insp['created_at'])) {
                    $cambios[] = 'Inspección de la unidad ' . ($u['vehiculo'] ?? '') . ' actualizada';
                }
            }

            $descripcion = count($cambios) > 0
                ? "Se modificaron los siguientes datos:\n• " . implode("\n• ", $cambios)
                : 'Se guardó el GV sin cambios en los datos principales.';

            JourneyLog::create([
                'journey_id'  => $journey->id,
                'user_id'     => $user->id,
                'event_type'  => 'edited',
                'title'       => $editaAprobador ? 'GV Modificado por el Aprobador' : 'GV Editado',
                'description' => $descripcion,
                'event_time'  => now(),
            ]);

            DB::commit();

            // 10. Si estaba pendiente y se agregó un aprobador nuevo, se le avisa por correo
            if (! $esAprobado) {
                $nuevos = array_diff(self::idsAprobadores($journey), $aprobadoresPrev);
                $this->notificarAprobadores($journey, array_values($nuevos));
            }

            return response()->json([
                'success'    => true,
                'message'    => 'Cambios guardados correctamente',
                'journey_id' => $journey->id,
                'folio'      => $journey->folio,
            ]);

        } catch (\Exception $e) {
            DB::rollBack();
            Log::error('Error editando viaje: ' . $e->getMessage(), ['trace' => $e->getTraceAsString()]);

            return response()->json([
                'success' => false,
                'message' => 'Error al guardar los cambios: ' . $e->getMessage(),
            ], 500);
        }
    }

    /**
- Foto de los datos "legibles" del GV para comparar antes / después
     */
    private function snapshotJourney(Journey $journey): array
    {
        $fecha = function ($v) {
            return $v ? \Carbon\Carbon::parse($v)->format('d/m/Y') : '—';
        };
        $hora = function ($v) {
            return $v ? substr((string) $v, 0, 5) : '—';
        };

        $paradas = collect(is_array($journey->planned_stops) ? $journey->planned_stops : (json_decode($journey->planned_stops ?? '[]', true) ?? []))
            ->map(fn($p) => trim(($p['motivo'] ?? '') . ' en ' . ($p['lugar'] ?? '')))
            ->implode(', ');

        $riesgos = ['bajo' => 'Bajo', 'medio' => 'Medio', 'alto' => 'Alto', 'muy_alto' => 'Muy Alto'];

        $snap = [
            'Destino'             => $journey->destination_region ?: '—',
            'Destino específico'  => $journey->specific_destination ?: '—',
            'Saliendo de'         => $journey->origin_address ?: '—',
            'Llegando a'          => $journey->destination_address ?: '—',
            'Fecha de inicio'     => $fecha($journey->start_date),
            'Fecha de término'    => $fecha($journey->end_date),
            'Hora de inicio'      => $hora($journey->start_time),
            'Hora de término'     => $hora($journey->end_time),
            'Eventos programados' => $journey->has_stops ? ($paradas ?: '—') : 'Sin eventos',
            'Nivel de riesgo'     => $riesgos[$journey->risk_level] ?? ($journey->risk_level ?: '—'),
            'Aprobador(es)'       => collect(self::infoAprobadores($journey))->pluck('nombre')->implode(' / ') ?: '—',
        ];

        // Unidades: "ECO-12 (Conductor: Juan) · Pasajeros: Ana, Luis"
        $unidades = $journey->units->map(function ($u) {
            $pasajeros = is_array($u->passengers) ? $u->passengers : (json_decode($u->passengers ?? '[]', true) ?? []);
            $nombres   = collect($pasajeros)->map(function ($p) {
                $n = $p['name'] ?? '';
                return ! empty($p['is_relay']) ? $n . ' (relevo)' : $n;
            })->filter()->implode(', ');

            return $u->economic_number . ' (Conductor: ' . ($u->driver_name ?: '—') . ')'
                . ($nombres ? ' · Pasajeros: ' . $nombres : '');
        })->implode(' | ');

        $snap['Unidades'] = $unidades ?: '—';

        return $snap;
    }

    /**
- Compara dos snapshots y regresa líneas tipo "Campo: antes → después"
     */
    private function diffSnapshots(array $antes, array $despues): array
    {
        $cambios = [];
        foreach ($despues as $campo => $valor) {
            $previo = $antes[$campo] ?? '—';
            if ((string) $previo !== (string) $valor) {
                $cambios[] = "{$campo}: {$previo} → {$valor}";
            }
        }
        return $cambios;
    }

    // =====================================================================
    // 🎓 DEMO GV: solo envía el correo de práctica al aprobador.
    //    NO guarda nada en la base de datos ni consume folio.
    // =====================================================================
    public function demoNotify(Request $request)
    {
        $request->validate([
            'approver_id'  => 'required|integer',
            'riesgo_nivel' => 'required|in:bajo,medio,alto,muy_alto',
            'folio'        => 'required|string|max:30',
        ]);

        // Solo aprobadores activos con permiso para ese nivel de riesgo (misma regla que un GV real)
        $aprobador = User::active()
            ->whereKey($request->approver_id)
            ->whereHas('directPermissions', fn($q) => $q->where('name', 'aprobar_gv_' . $request->riesgo_nivel))
            ->with('employee')
            ->first();

        if (! $aprobador || ! $aprobador->email) {
            return response()->json([
                'success' => false,
                'message' => 'El aprobador no tiene permiso para autorizar este nivel de riesgo.',
            ], 422);
        }

        try {
            $html = $this->htmlCorreoDemo($request->all(), $aprobador, Auth::user());

            Mail::html($html, function ($mensaje) use ($aprobador, $request) {
                $mensaje->to($aprobador->email)
                    ->subject('[DEMO · Práctica] Solicitud de Gerenciamiento ' . $request->folio);
            });

            return response()->json(['success' => true, 'message' => 'Correo de práctica enviado.']);
        } catch (\Exception $e) {
            Log::error('Error enviando correo DEMO GV: ' . $e->getMessage());
            return response()->json(['success' => false, 'message' => 'No se pudo enviar el correo de práctica.'], 500);
        }
    }

    /**
- Correo de práctica (HTML en línea para no crear archivos nuevos)
     */
    private function htmlCorreoDemo(array $d, $aprobador, $usuario): string
    {
        $e = fn($v) => e((string) ($v ?? '—'));
        $riesgos = ['bajo' => 'Bajo', 'medio' => 'Medio', 'alto' => 'Alto', 'muy_alto' => 'Muy Alto'];
        $nombreAprobador = $aprobador->employee->full_name ?? $aprobador->name;
        $solicitante = $d['solicitante'] ?? ($usuario->employee->full_name ?? $usuario->name ?? '—');

        $filasUnidades = '';
        foreach (array_slice($d['unidades'] ?? [], 0, 5) as $i => $u) {
            $filasUnidades .= '<tr><td style="padding:6px 10px;border-bottom:1px solid #e2e8f0;">' . ($i + 1) . '</td>'
                . '<td style="padding:6px 10px;border-bottom:1px solid #e2e8f0;"><b>' . $e($u['eco'] ?? '') . '</b></td>'
                . '<td style="padding:6px 10px;border-bottom:1px solid #e2e8f0;">' . $e($u['conductor'] ?? '') . '</td></tr>';
        }

        $fila = fn($label, $valor) => '<tr><td style="padding:6px 10px;background:#f4f6fa;color:#475569;font-size:12px;width:38%;border-bottom:1px solid #e2e8f0;"><b>'
            . $label . '</b></td><td style="padding:6px 10px;font-size:13px;border-bottom:1px solid #e2e8f0;">' . $valor . '</td></tr>';

        return '<!DOCTYPE html><html lang="es"><body style="margin:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#1f2937;">'
            . '<table width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:24px 0;"><tr><td align="center">'
            . '<table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:10px;overflow:hidden;border:1px solid #e2e8f0;">'
            . '<tr><td style="background:#334c95;color:#ffffff;padding:18px 24px;border-bottom:3px solid #f08a1f;">'
            . '<div style="font-size:18px;font-weight:bold;">Solicitud de Gerenciamiento de Viaje</div>'
            . '<div style="font-size:12px;opacity:.85;margin-top:2px;">Formato F-6.1-VINCO-04 · Folio ' . $e($d['folio']) . '</div></td></tr>'
            . '<tr><td style="padding:14px 24px 0;"><div style="background:#eef1fa;border:1px dashed #a2b0dc;border-radius:8px;padding:10px 14px;font-size:13px;color:#1e2f5e;">'
            . '<b>🎓 ESTO ES UNA PRÁCTICA (DEMO).</b> Se generó desde el modo de capacitación del sistema. '
            . 'No existe en el sistema y <b>no requiere ninguna acción</b>. Así es como te llegaría una solicitud real.</div></td></tr>'
            . '<tr><td style="padding:16px 24px 4px;font-size:14px;">Hola <b>' . $e($nombreAprobador) . '</b>, se generó una solicitud de gerenciamiento de práctica:</td></tr>'
            . '<tr><td style="padding:8px 24px;"><table width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e2e8f0;border-radius:6px;">'
            . $fila('Solicitante', $e($solicitante))
            . $fila('Área', $e($d['area'] ?? null))
            . $fila('Destino', $e($d['destino'] ?? null) . (! empty($d['destino_especifico']) ? ' · ' . $e($d['destino_especifico']) : ''))
            . $fila('Salida', $e($d['origen'] ?? null) . ' — ' . $e($d['fecha_inicio'] ?? null) . ' ' . $e($d['hora_inicio'] ?? null))
            . $fila('Llegada', $e($d['llegada'] ?? null) . ' — ' . $e($d['fecha_fin'] ?? null) . ' ' . $e($d['hora_fin'] ?? null))
            . $fila('Nivel de riesgo', '<b>' . $e($riesgos[$d['riesgo_nivel']] ?? $d['riesgo_nivel']) . '</b>')
            . '</table></td></tr>'
            . ($filasUnidades ? '<tr><td style="padding:8px 24px;"><div style="font-size:12px;font-weight:bold;color:#334c95;margin-bottom:4px;">UNIDADES</div>'
                . '<table width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e2e8f0;font-size:13px;">'
                . '<tr style="background:#1e2f5e;color:#fff;font-size:11px;"><td style="padding:6px 10px;">#</td><td style="padding:6px 10px;">No. económico</td><td style="padding:6px 10px;">Conductor</td></tr>'
                . $filasUnidades . '</table></td></tr>' : '')
            . '<tr><td style="padding:14px 24px 20px;font-size:11px;color:#64748b;">En modo demo la solicitud se aprueba automáticamente para practicar la bitácora de ruta. '
            . 'Este correo fue generado por el sistema VesDrive · Vinco Energy Services.</td></tr>'
            . '</table></td></tr></table></body></html>';
    }

    /**
- Crear el viaje principal
     */
    private function createJourney($data)
    {
        // Validar que tenemos el folio
        $folio = $this->generateFolio();
        // Determinar tipo de flota
        $fleetType = isset($data['unidades']) && count($data['unidades']) > 1
            ? 'Convoy de Unidades'
            : 'Unidad Única';

        // Parsear duración estimada
        $estimatedDuration = $this->calculateEstimatedDuration(
            $data['hora_inicio'] ?? '',
            $data['hora_fin'] ?? ''
        );

        $journey = Journey::create([
            'folio'                => $folio,
            'request_date'         => $data['fecha_solicitud'] ?? now()->format('Y-m-d'),
            'creator_name'         => $data['solicitante'] ?? Auth::user()->name,
            'area'                 => $data['area'] ?? '',
            'approval_status'      => 'pending',
            'journey_status'       => 'not_started',
            'destination_region'   => $data['destino_predefinido'] ?? '',
            'specific_destination' => $data['destino_especifico'] ?? '',
            'origin_address'       => $data['origen'] ?? '',
            'destination_address'  => $data['llegada'] ?? '',
            'start_date'           => $this->parseDate($data['fecha_inicio'] ?? ''),
            'end_date'             => $this->parseDate($data['fecha_fin'] ?? ''),
            'start_time'           => $data['hora_inicio'] ?? '',
            'end_time'             => $data['hora_fin'] ?? '',
            'estimated_duration'   => $estimatedDuration,
            'has_stops'            => ($data['tiene_paradas'] ?? 'no') === 'si',
            'planned_stops'        => $data['paradas'] ?? null,
            'total_units'          => count($data['unidades'] ?? []),
            'fleet_type'           => $fleetType,
            'risk_score'           => $data['riesgo_puntaje'] ?? null,
            'risk_level'           => $data['riesgo_nivel'] ?? null,
            'created_by'           => Auth::id(),
            'approver_id'          => $this->aprobadoresDelFormulario($data)[0],
        ]);

        // 👥 Aprobadores 1, 2 y 3 (asignación directa: no depende del $fillable del modelo)
        [$aprobador1, $aprobador2, $aprobador3] = $this->aprobadoresDelFormulario($data);
        $journey->first_approver_id  = $aprobador1;
        $journey->second_approver_id = $aprobador2;
        $journey->third_approver_id  = $aprobador3;
        $journey->save();

        return $journey;
    }

    /**
- Crear las unidades y sus inspecciones
     */
    private function createUnits($journey, $unidades)
    {
        foreach ($unidades as $index => $unidadData) {
            // Extraer datos del conductor
            $conductorData = $this->extractDriverData($unidadData);

            // Respaldo: si las vigencias llegaron vacías, se toman de las licencias del conductor
            $conductorData = $this->completarVigencias($conductorData, $unidadData);

            // Crear la unidad
            $journeyUnit = JourneyUnit::create([
                'journey_id'                       => $journey->id,
                'unit_type'                        => $unidadData['tipo_vehiculo'] ?? $this->determineUnitType($unidadData['vehiculo'] ?? ''),
                'economic_number'                  => $unidadData['vehiculo'] ?? '',
                'driver_id'                        => $conductorData['conductor_id'],
                'driver_name'                      => $conductorData['nombre'],
                'alcohol_pct'                      => $conductorData['alcohol_pct'],
                'blood_pressure'                   => $conductorData['presion_valor'],
                'takes_medication'                 => $conductorData['toma_medicamento'],
                'medication_name'                  => $conductorData['medicamento_nombre'],
                'state_license_validity'           => $conductorData['vigencia_lic'],
                'light_defensive_driving_validity' => $conductorData['vigencia_man'],
                'federal_license_validity'         => $conductorData['licencia_federal'] ?? null,
                'heavy_defensive_driving_validity' => $conductorData['curso_pesado'] ?? null,
                'sleep_at'                         => $conductorData['hora_dormir'],
                'wake_up_at'                       => $conductorData['hora_levantar'],
                'total_sleep_hours'                => $conductorData['total_dormidas'],
                'awake_hours_before'               => $conductorData['horas_despierto'],
                'journey_duration'                 => $conductorData['horas_viaje'],
                'total_active_hours'               => $conductorData['total_finalizar'],
                'passengers'                       => $this->extractPassengersData($unidadData),
            ]);

            // Si hay inspección ligera, guardarla
            if (isset($unidadData['inspeccion_ligera'])) {
                $this->createLightInspection($journeyUnit, $unidadData['inspeccion_ligera']);
            }

            // Si hay inspección pesada, guardarla
            if (isset($unidadData['inspeccion_pesada'])) {
                $this->createHeavyInspection($journeyUnit, $unidadData['inspeccion_pesada']);
            }
        }
    }

    /**
- Completar vigencias vacías con las licencias registradas del conductor
     */
    private function completarVigencias(array $conductorData, array $unidadData): array
    {
        // Vacío o con el texto de relleno de la vista ("No registrada") cuenta como faltante
        $vacia    = fn($v) => blank($v) || preg_match('/^no registrad[ao]$/i', trim((string) $v));
        $faltaLic = $vacia($conductorData['vigencia_lic']);
        $faltaMan = $vacia($conductorData['vigencia_man']);

        if ((!$faltaLic && !$faltaMan) || empty($conductorData['conductor_id'])) {
            return $conductorData;
        }

        $license = optional(Employee::with('license')->find($conductorData['conductor_id']))->license;
        if (!$license) {
            return $conductorData;
        }

        $fecha    = fn($f) => $f ? \Carbon\Carbon::parse($f)->format('j/n/Y') : null;
        $tipo     = $unidadData['tipo_vehiculo'] ?? $this->determineUnitType($unidadData['vehiculo'] ?? '');
        $esPesada = stripos((string) $tipo, 'pesada') !== false;

        if ($esPesada) {
            $lic = $fecha($license->federal_license_expires_at);
            $man = $fecha($license->heavy_defensive_course_expires_at);
        } else {
            $lic = $license->driver_license_is_permanent ? 'Permanente' : $fecha($license->driver_license_expires_at);
            $man = $fecha($license->light_defensive_course_expires_at);
        }

        if ($faltaLic && $lic) {
            $conductorData['vigencia_lic'] = $lic;
        }
        if ($faltaMan && $man) {
            $conductorData['vigencia_man'] = $man;
        }

        return $conductorData;
    }

    /**
- Extraer datos del conductor principal
     */
    private function extractDriverData($unidadData)
    {
        return [
            'conductor_id'       => $unidadData['conductor_id'] ?? null,
            'nombre'             => $unidadData['conductor'] ?? '',
            'alcohol_pct'        => $unidadData['alcohol_pct'] ?? 0.0,
            'presion_valor'      => $unidadData['presion_valor'] ?? '',
            'toma_medicamento'   => $unidadData['toma_medicamento'] ?? 'no',
            'medicamento_nombre' => $unidadData['medicamento_nombre'] ?? null,
            'vigencia_lic'       => $unidadData['vigencia_lic'] ?? '',
            'vigencia_man'       => $unidadData['vigencia_man'] ?? '',
            'licencia_federal'   => $unidadData['licencia_federal'] ?? null,
            'curso_pesado'       => $unidadData['curso_pesado'] ?? null,
            'hora_dormir'        => $unidadData['hora_dormir'] ?? null,
            'hora_levantar'      => $unidadData['hora_levantar'] ?? null,
            'total_dormidas'     => $unidadData['total_dormidas'] ?? '0:00',
            'horas_despierto'    => $unidadData['horas_despierto'] ?? '0:00',
            'horas_viaje'        => $unidadData['horas_viaje'] ?? '0:00',
            'total_finalizar'    => $unidadData['total_finalizar'] ?? '0:00',
        ];
    }

    /**
- Extraer datos de pasajeros
     */
    private function extractPassengersData($unidadData)
    {
        $passengers = [];

        if (isset($unidadData['pasajeros']) && is_array($unidadData['pasajeros'])) {
            foreach ($unidadData['pasajeros'] as $pasajeroData) {
                $isRelay = isset($pasajeroData['es_relevo']) && $pasajeroData['es_relevo'];

                $passenger = [
                    'Passenger' => count($passengers) + 1,
                    'id'        => $pasajeroData['id'] ?? null,
                    'name'      => $pasajeroData['nombre'] ?? '',
                    'is_relay'  => $isRelay,
                    'role'      => $isRelay ? 'second_driver' : 'passenger',
                ];

                // Si es relevo, incluir datos adicionales
                if ($isRelay) {
                    $passenger = array_merge($passenger, [
                        'alcohol_pct'         => $pasajeroData['alcohol_pct'] ?? 0.0,
                        'blood_pressure'      => $pasajeroData['presion_valor'] ?? '',
                        'takes_medication'    => $pasajeroData['medicamento'] ?? 'no',
                        'medication_name'     => $pasajeroData['medicamento_nombre'] ?? '',
                        'sleep_at'            => $pasajeroData['dormir'] ?? '',
                        'wake_up_at'          => $pasajeroData['levantar'] ?? '',
                        'total_sleep_hours'   => $pasajeroData['hrs_dormidas'] ?? '',
                        'awake_hours_before'  => $pasajeroData['hr_despierto'] ?? '',
                        'journey_duration'    => $pasajeroData['duracion_viaje'] ?? '',
                        'total_active_hours'  => $pasajeroData['total_hrs'] ?? '',
                        'state_license_val'   => $pasajeroData['vigencia_lic'] ?? '',
                        'federal_license_val' => $pasajeroData['licencia_federal'] ?? '',
                        'light_course_val'    => $pasajeroData['vigencia_man_ligera'] ?? '',
                        'heavy_course_val'    => $pasajeroData['curso_pesado'] ?? '',
                    ]);
                }

                $passengers[] = $passenger;
            }
        }

        return $passengers;
    }
/**
- Crear inspección ligera
 */
    private function createLightInspection($journeyUnit, $inspectionData)
    {
        // Procesar fotos si existen
        $photoPaths = $this->processPhotos($inspectionData['fotos'] ?? [], 'L', $journeyUnit->journey->folio);

        $inspection = LightInspection::create([
            'journey_unit_id'         => $journeyUnit->id,
            'fuel_level'              => $inspectionData['nivel_gasolina'] ?? '',
            'mileage'                 => isset($inspectionData['kilometraje']) ? (int) str_replace(',', '', $inspectionData['kilometraje']) : 0,

            // --- PASAMOS EL STRING DIRECTO, POR DEFECTO 'na' ---
            'doc_registration_card'   => $inspectionData['doc_tarjeta'] ?? 'na',
            'doc_insurance_policy'    => $inspectionData['doc_poliza'] ?? 'na',
            'doc_emergency_phones'    => $inspectionData['doc_tel_emergencia'] ?? 'na',
            'vis_first_aid_kit'       => $inspectionData['vis_botiquin'] ?? 'na',
            'vis_safety_triangles'    => $inspectionData['vis_triangulo'] ?? 'na',
            'vis_fire_extinguisher'   => $inspectionData['vis_extintor'] ?? 'na',
            'vis_jack_wrench'         => $inspectionData['vis_gato'] ?? 'na',
            'vis_jumper_cables'       => $inspectionData['vis_cables'] ?? 'na',
            'vis_basic_tools'         => $inspectionData['vis_herramientas'] ?? 'na',
            'vis_flashlight'          => $inspectionData['vis_linterna'] ?? 'na',
            'vis_mirrors'             => $inspectionData['vis_espejos'] ?? 'na',
            'vis_spare_tire'          => $inspectionData['vis_refaccion'] ?? 'na',
            'vis_tires_condition'     => $inspectionData['vis_neumaticos'] ?? 'na',
            'vis_paint_condition'     => $inspectionData['vis_pintura'] ?? 'na',
            'vis_windshield_wipers'   => $inspectionData['vis_parabrisas'] ?? 'na',
            'vis_bumpers'             => $inspectionData['vis_defensas'] ?? 'na',
            'vis_main_lights'         => $inspectionData['vis_luces_gral'] ?? 'na',
            'vis_stop_reverse_lights' => $inspectionData['vis_luces_stop'] ?? 'na',
            'vis_horn'                => $inspectionData['vis_claxon'] ?? 'na',
            'vis_reverse_alarm'       => $inspectionData['vis_alarma_reversa'] ?? 'na',
            'vis_reverse_camera'      => $inspectionData['vis_camara_reversa'] ?? 'na',
            'vis_company_logos'       => $inspectionData['vis_logos'] ?? 'na',
            'vis_seats_condition'     => $inspectionData['vis_asientos'] ?? 'na',
            'vis_dashboard_panel'     => $inspectionData['vis_panel'] ?? 'na',
            'vis_seatbelts'           => $inspectionData['vis_cinturones'] ?? 'na',
            'maint_leaks_check'       => $inspectionData['mant_fugas'] ?? 'na',
            'maint_fluid_levels'      => $inspectionData['mant_niveles'] ?? 'na',
            'maint_belts_condition'   => $inspectionData['mant_bandas'] ?? 'na',

            // --- ESTA SE QUEDA IGUAL (es la única booleana en la BD) ---
            'has_anomalies'           => ($inspectionData['anomalias_detectadas'] ?? 'no') === 'si',
            'anomaly_comments'        => $inspectionData['comentarios'] ?? null,
            'photo_evidence'          => $photoPaths,
        ]);

        // En edición: si la inspección no se rehízo, conservamos su fecha original
        $this->preservarFechaInspeccion($inspection, $inspectionData);
    }

/**
- Crear inspección pesada
 */
    private function createHeavyInspection($journeyUnit, $inspectionData)
    {
        // Procesar fotos si existen
        $photoPaths = $this->processPhotos($inspectionData['fotos'] ?? [], 'P', $journeyUnit->journey->folio);

        $inspection = HeavyInspection::create([
            'journey_unit_id'         => $journeyUnit->id,
            'fuel_level'              => $inspectionData['nivel_diesel'] ?? '',
            'mileage'                 => isset($inspectionData['kilometraje']) ? (int) str_replace(',', '', $inspectionData['kilometraje']) : 0,

            // --- PASAMOS EL STRING DIRECTO, POR DEFECTO 'na' ---
            'doc_registration_card'   => $inspectionData['doc_tarjeta'] ?? 'na',
            'doc_insurance_policy'    => $inspectionData['doc_poliza'] ?? 'na',
            'doc_cargo_permit'        => $inspectionData['doc_permiso_carga'] ?? 'na',
            'doc_emissions_cert'      => $inspectionData['doc_bajos_contam'] ?? 'na',
            'doc_mechanical_cert'     => $inspectionData['doc_fisico_mec'] ?? 'na',
            'doc_waybill'             => $inspectionData['doc_carta_porte'] ?? 'na',
            'doc_emergency_phones'    => $inspectionData['doc_tel_emergencia'] ?? 'na',
            'vis_first_aid_kit'       => $inspectionData['vis_botiquin'] ?? 'na',
            'vis_safety_cones'        => $inspectionData['vis_conos'] ?? 'na',
            'vis_fire_extinguisher'   => $inspectionData['vis_extintor'] ?? 'na',
            'vis_jack'                => $inspectionData['vis_gato'] ?? 'na',
            'vis_jumper_cables'       => $inspectionData['vis_cables'] ?? 'na',
            'vis_flashlight'          => $inspectionData['vis_linterna'] ?? 'na',
            'vis_mirrors'             => $inspectionData['vis_espejos'] ?? 'na',
            'vis_spare_tire'          => $inspectionData['vis_refaccion'] ?? 'na',
            'vis_tires_condition'     => $inspectionData['vis_llantas_estado'] ?? 'na',
            'vis_tires_calibrated'    => $inspectionData['vis_llantas_calib'] ?? 'na',
            'vis_doors_windows'       => $inspectionData['vis_puertas'] ?? 'na',
            'vis_body_dents'          => $inspectionData['vis_golpes'] ?? 'na',
            'vis_windshield_wipers'   => $inspectionData['vis_limpiaparabrisas'] ?? 'na',
            'vis_air_conditioning'    => $inspectionData['vis_aire_acond'] ?? 'na',
            'vis_springs_suspension'  => $inspectionData['vis_resortes'] ?? 'na',
            'vis_air_bags_suspension' => $inspectionData['vis_bolsas_aire'] ?? 'na',
            'vis_general_lights'      => $inspectionData['vis_luces_gral'] ?? 'na',
            'vis_horn'                => $inspectionData['vis_claxon'] ?? 'na',
            'vis_reverse_alarm'       => $inspectionData['vis_alarma_reversa'] ?? 'na',
            'vis_logos'               => $inspectionData['vis_logos'] ?? 'na',
            'vis_seats'               => $inspectionData['vis_asientos'] ?? 'na',
            'vis_seatbelts'           => $inspectionData['vis_cinturones'] ?? 'na',
            'vis_beacon_light'        => $inspectionData['vis_torreta'] ?? 'na',
            'maint_engine_start'      => $inspectionData['mant_encendido'] ?? 'na',
            'maint_oil_pressure'      => $inspectionData['mant_presion_aceite'] ?? 'na',
            'maint_engine_temp'       => $inspectionData['mant_temp_motor'] ?? 'na',
            'maint_air_pressure'      => $inspectionData['mant_presion_aire'] ?? 'na',
            'maint_fan_clutch'        => $inspectionData['mant_fan_clutch'] ?? 'na',
            'maint_batteries'         => $inspectionData['mant_baterias'] ?? 'na',
            'maint_speedometer'       => $inspectionData['mant_velocimetro'] ?? 'na',
            'maint_rpm_indicator'     => $inspectionData['mant_rpm'] ?? 'na',
            'maint_oil_level'         => $inspectionData['mant_nivel_aceite'] ?? 'na',
            'maint_coolant_level'     => $inspectionData['mant_nivel_anticongelante'] ?? 'na',
            'maint_hydraulic_level'   => $inspectionData['mant_nivel_hidraulico'] ?? 'na',
            'maint_diesel_level'      => $inspectionData['mant_nivel_diesel'] ?? 'na',
            'maint_engine_brake'      => $inspectionData['mant_freno_motor'] ?? 'na',
            'maint_parking_brake'     => $inspectionData['mant_freno_parqueo'] ?? 'na',
            'maint_belts'             => $inspectionData['mant_bandas'] ?? 'na',
            'maint_air_tank_purge'    => $inspectionData['mant_purgado'] ?? 'na',

            // --- ESTA SE QUEDA IGUAL ---
            'has_anomalies'           => ($inspectionData['anomalias_detectadas'] ?? 'no') === 'si',
            'anomaly_comments'        => $inspectionData['comentarios'] ?? null,
            'photo_evidence'          => $photoPaths,
        ]);

        // En edición: si la inspección no se rehízo, conservamos su fecha original
        $this->preservarFechaInspeccion($inspection, $inspectionData);
    }

    /**
- Si la inspección viene de la BD (modo edición) trae su created_at original:
- lo respetamos para no "mover" la fecha de inspección.
     */
    private function preservarFechaInspeccion($inspection, $inspectionData)
    {
        if ($inspection && ! empty($inspectionData['created_at'])) {
            try {
                $inspection->created_at = \Carbon\Carbon::parse($inspectionData['created_at']);
                $inspection->save();
            } catch (\Exception $e) {
                Log::warning('No se pudo conservar la fecha de inspección: ' . $e->getMessage());
            }
        }
    }

    /**
- Crear evaluación de riesgo
     */
    private function createRiskAssessment($journey, $riskData)
    {
        RiskAssessment::create([
            'journey_id'                => $journey->id,
            'defensive_driving_option'  => $riskData['defensive_driving_option'] ?? '',
            'defensive_driving_score'   => $riskData['defensive_driving_score'] ?? 0,
            'awake_hours_option'        => $riskData['awake_hours_option'] ?? '',
            'awake_hours_score'         => $riskData['awake_hours_score'] ?? 0,
            'fleet_composition_option'  => $riskData['fleet_composition_option'] ?? '',
            'fleet_composition_score'   => $riskData['fleet_composition_score'] ?? 0,
            'communication_option'      => $riskData['communication_option'] ?? '',
            'communication_score'       => $riskData['communication_score'] ?? 0,
            'weather_option'            => $riskData['weather_option'] ?? '',
            'weather_score'             => $riskData['weather_score'] ?? 0,
            'lighting_option'           => $riskData['lighting_option'] ?? '',
            'lighting_score'            => $riskData['lighting_score'] ?? 0,
            'road_condition_option'     => $riskData['road_condition_option'] ?? '',
            'road_condition_score'      => $riskData['road_condition_score'] ?? 0,
            'extra_road_hazards_option' => $riskData['extra_road_hazards_option'] ?? '',
            'extra_road_hazards_score'  => $riskData['extra_road_hazards_score'] ?? 0,
            'wildlife_activity_option'  => $riskData['wildlife_activity_option'] ?? '',
            'wildlife_activity_score'   => $riskData['wildlife_activity_score'] ?? 0,
            'route_security_option'     => $riskData['route_security_option'] ?? '',
            'route_security_score'      => $riskData['route_security_score'] ?? 0,
            'hazardous_material_option' => $riskData['hazardous_material_option'] ?? '',
            'hazardous_material_score'  => $riskData['hazardous_material_score'] ?? 0,
            'is_night_shift'            => $riskData['is_night_shift'] ?? false,
            'has_low_sleep'             => $riskData['has_low_sleep'] ?? false,
            'exceeds_midnight'          => $riskData['exceeds_midnight'] ?? false,
            'extreme_fatigue'           => $riskData['extreme_fatigue'] ?? false,
            'total_score'               => $riskData['total_score'] ?? 0,
            'risk_level'                => $riskData['risk_level'] ?? 'bajo',
        ]);
    }

    /**
- Crear reunión pre-convoy
     */
    private function createPreConvoyMeeting($journey, $meetingData)
    {

        PreConvoyMeeting::create([
            'journey_id'                  => $journey->id,
            // AHORA USAMOS EL ID QUE MANDÓ EL JAVASCRIPT DIRECTAMENTE
            'convoy_leader_id'            => $meetingData['lider_convoy_id'] ?? null,

            'understand_stopping_points'  => ($meetingData['puntos_parada'] ?? 'no') === 'si',
            'know_convoy_break_protocol'  => ($meetingData['ruptura_convoy'] ?? 'no') === 'si',
            'documents_verified'          => ($meetingData['doc_vigente'] ?? 'no') === 'si',
            'accident_prevention_aware'   => ($meetingData['prevencion_acc'] ?? 'no') === 'si',
            'has_emergency_contacts'      => ($meetingData['contactos_emerg'] ?? 'no') === 'si',
            'leader_commitment_confirmed' => ($meetingData['compromiso_lider'] ?? 'no') === 'si',
        ]);
    }

    /**
- Procesar fotos y guardarlas en storage
     */
/**
- Procesar fotos y guardarlas en carpetas organizadas por Folio
- @param array $fotos Arreglo de fotos en base64 o archivos
- @param string $typeSuffix 'L' para Ligera, 'P' para Pesada
- @param string $folio Folio del viaje (ej. GV-00001)
 */
    private function processPhotos($fotos, $typeSuffix, $folio)
    {
        $paths = [];

        if (isset($fotos) && is_array($fotos)) {
            foreach ($fotos as $index => $fotoData) {
                // Caso 1: Si es base64 (Cámara)
                if (isset($fotoData['base64'])) {
                    $path = $this->saveBase64Image($fotoData['base64'], $typeSuffix, $folio);
                    if ($path) {
                        $paths[] = $path;
                    }

                }
                // Caso 1.5: Foto que YA existía (modo edición) → conservamos la ruta guardada
                elseif (isset($fotoData['path']) && is_string($fotoData['path'])) {
                    $ruta = ltrim(str_replace('public/', '', $fotoData['path']), '/');
                    // Seguridad: solo rutas de evidencias de este módulo y sin saltos de carpeta
                    if (str_starts_with($ruta, 'qhse/management/') && ! str_contains($ruta, '..')
                        && Storage::disk('public')->exists($ruta)) {
                        $paths[] = $ruta;
                    }
                }
                // Caso 2: Si es archivo subido (Input file)
                elseif (isset($fotoData['file']) && $fotoData['file'] instanceof \Illuminate\Http\UploadedFile) {
                    $folder   = "qhse/management/anomalias{$typeSuffix}/{$folio}";
                    $fileName = 'anomalia_' . time() . '_' . ($index + 1) . '.' . $fotoData['file']->getClientOriginalExtension();
                    $path     = $fotoData['file']->storeAs($folder, $fileName, 'public');
                    $paths[]  = $path;
                }
            }
        }

        return $paths;
    }

/**
- Guardar imagen en base64 con nombre corto y carpeta de Folio
 */
    private function saveBase64Image($base64String, $typeSuffix, $folio)
    {
        try {
            $base64String = preg_replace('/^data:image\/(\w+);base64,/', '', $base64String);
            $extension    = 'jpg'; // O dinámica si extraes el mime

            $imageData = base64_decode($base64String);

            $fileName   = 'anomalia_' . str_replace(['.', ' '], '_', microtime(true)) . '.' . $extension;
            $folderPath = "qhse/management/anomalias{$typeSuffix}/{$folio}";
            $fullPath   = "{$folderPath}/{$fileName}";

            // --- ESTO EVITA EL ERROR 500 POR CARPETA NO EXISTENTE ---
            if (! Storage::disk('public')->exists($folderPath)) {
                Storage::disk('public')->makeDirectory($folderPath, 0755, true);
            }

            Storage::disk('public')->put($fullPath, $imageData);

            return $fullPath;
        } catch (\Exception $e) {
            Log::error('Error guardando imagen: ' . $e->getMessage());
            return null;
        }
    }

/**
- Generar folio único seguro
 */
    private function generateFolio()
    {
        // Buscamos el último viaje registrado
        $lastJourney = Journey::orderBy('id', 'desc')->first();

        // Extraemos el número (ej: de "GV-00005" saca el "5")
        $lastNumber = $lastJourney ? intval(substr($lastJourney->folio, 3)) : 0;

        // Bucle de seguridad: Garantiza que el folio no exista en la BD
        do {
            $lastNumber++;
            $folio = 'GV-' . str_pad($lastNumber, 5, '0', STR_PAD_LEFT);
        } while (Journey::where('folio', $folio)->exists());

        return $folio;
    }

    /**
- Calcular duración estimada
     */
    private function calculateEstimatedDuration($startTime, $endTime)
    {
        if (empty($startTime) || empty($endTime)) {
            return '0:00';
        }

        try {
            $start = \Carbon\Carbon::createFromFormat('H:i', $startTime);
            $end   = \Carbon\Carbon::createFromFormat('H:i', $endTime);

            if ($end->lessThan($start)) {
                $end->addDay();
            }

            $diff = $start->diff($end);
            return $diff->format('%H:%I');
        } catch (\Exception $e) {
            return '0:00';
        }
    }

    /**
- Parsear fecha de formato d/m/Y a Y-m-d para MySQL
     */
    private function parseDate($dateString)
    {
        if (empty($dateString)) {
            return null;
        }

        try {
            // Paso 1: Limpiar el string (eliminar escapes y espacios)
            $cleanDate = stripslashes(trim($dateString));

            // Paso 2: Registrar para depuración
            Log::info('Parseando fecha - Original: ' . $dateString . ' | Limpia: ' . $cleanDate);

            // Paso 3: Si ya está en formato YYYY-MM-DD, devolverlo directamente
            if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $cleanDate)) {
                return $cleanDate;
            }

            // Paso 4: Convertir de DD/MM/YYYY a YYYY-MM-DD
            if (preg_match('/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/', $cleanDate, $matches)) {
                $dia  = str_pad($matches[1], 2, '0', STR_PAD_LEFT);
                $mes  = str_pad($matches[2], 2, '0', STR_PAD_LEFT);
                $año = $matches[3];

                $fechaMySQL = $año . '-' . $mes . '-' . $dia;
                Log::info('Fecha convertida a MySQL: ' . $fechaMySQL);
                return $fechaMySQL;
            }

            // Paso 5: Intentar con Carbon como último recurso
            $date = \Carbon\Carbon::createFromFormat('d/m/Y', $cleanDate);
            if ($date) {
                return $date->format('Y-m-d');
            }

            Log::warning('No se pudo parsear la fecha: ' . $dateString);
            return null;

        } catch (\Exception $e) {
            Log::error('Error parseando fecha: ' . $e->getMessage() . ' - Fecha: ' . $dateString);
            return null;
        }
    }

    /**
- Determinar tipo de unidad por número económico
     */
    private function determineUnitType($economicNumber)
    {
                         // Aquí puedes implementar lógica para determinar si es ligera o pesada
                         // basado en el número económico
        return 'Ligera'; // Valor por defecto
    }

    /**
- Traduce las columnas de la BD al texto exacto que el usuario vio en la pantalla
     */
    private function translateInspectionField($field)
    {
        $labels = [
            // ================= I. DOCUMENTACIÓN =================
            'doc_registration_card'   => 'Tarjeta de circulación',
            'doc_insurance_policy'    => 'Póliza de seguro vigente',
            'doc_emergency_phones'    => 'Teléfonos Emergencia / Aseguradora',
            // Exclusivos Pesadas
            'doc_cargo_permit'        => 'Permiso de transporte de carga',
            'doc_emissions_cert'      => 'Certificado de bajos contaminantes',
            'doc_mechanical_cert'     => 'Certificado físico mecánico',
            'doc_waybill'             => 'Carta Porte',

            // ================= II. INSPECCIÓN VISUAL =================
            'vis_first_aid_kit'       => 'Kit de primeros auxilios',
            'vis_fire_extinguisher'   => 'Extintor (Cargado/Vigente)',
            'vis_jumper_cables'       => 'Cables pasa corrientes',
            'vis_flashlight'          => 'Linterna de mano',
            'vis_spare_tire'          => 'Llanta de refacción',
            'vis_tires_condition'     => 'Neumáticos en buen estado',
            'vis_horn'                => 'Claxon',
            'vis_seatbelts'           => 'Cinturones de seguridad',

            // Exclusivos Ligeras
            'vis_safety_triangles'    => 'Triángulos de seguridad',
            'vis_jack_wrench'         => 'Gato y Cruceta',
            'vis_basic_tools'         => 'Kit de herramientas básicas',
            'vis_mirrors'             => 'Espejos (Laterales/Retrovisor)',
            'vis_paint_condition'     => 'Laminación y pintura',
            'vis_windshield_wipers'   => 'Parabrisas y limpiadores',
            'vis_bumpers'             => 'Defensas',
            'vis_main_lights'         => 'Luces (Altas, Bajas, Direccionales)',
            'vis_stop_reverse_lights' => 'Luces de Stop y Reversa',
            'vis_reverse_camera'      => 'Revisión de cámara de reversa',
            'vis_company_logos'       => 'Logotipos (Compañía y No. Eco)',
            'vis_seats_condition'     => 'Estado de Asientos',
            'vis_dashboard_panel'     => 'Panel de control (Indicadores)',

            // Exclusivos Pesadas
            'vis_safety_cones'        => 'Conos reflejantes',
            'vis_jack'                => 'Gato hidráulico',
            'vis_tires_calibrated'    => 'Llantas calibradas',
            'vis_doors_windows'       => 'Puertas, vidrios y ventanas',
            'vis_body_dents'          => 'Golpes',
            'vis_air_conditioning'    => 'Funcionamiento Aire Acondicionado',
            'vis_springs_suspension'  => 'Resortes y muelles',
            'vis_air_bags_suspension' => 'Bolsas de aire de suspensión',
            'vis_general_lights'      => 'Luces en general',
            'vis_reverse_alarm'       => 'Revisión de alarma de reversa',
            'vis_logos'               => 'Logotipos (Compañía y Num. Económico)',
            'vis_seats'               => 'Asientos',
            'vis_beacon_light'        => 'Torreta',

            // ================= III. MANTENIMIENTO =================
            // Exclusivos Ligeras
            'maint_leaks_check'       => 'Revisión de fugas',
            'maint_fluid_levels'      => 'Niveles óptimos (Aceite, Líquido de Frenos, Agua)',
            'maint_belts_condition'   => 'Revisión de estado de bandas',

            // Exclusivos Pesadas
            'maint_engine_start'      => 'Encendido de motor',
            'maint_oil_pressure'      => 'Presión de aceite de motor',
            'maint_engine_temp'       => 'Temperatura del motor',
            'maint_air_pressure'      => 'Presión de Aire',
            'maint_fan_clutch'        => 'Fan clutch',
            'maint_batteries'         => 'Condiciones de baterías',
            'maint_speedometer'       => 'Velocímetro',
            'maint_rpm_indicator'     => 'Indicador de RPM',
            'maint_oil_level'         => 'Nivel Aceite de motor',
            'maint_coolant_level'     => 'Nivel Anticongelante',
            'maint_hydraulic_level'   => 'Nivel de aceite hidráulico',
            'maint_diesel_level'      => 'Nivel de diésel',
            'maint_engine_brake'      => 'Freno de motor',
            'maint_parking_brake'     => 'Freno de parqueo',
            'maint_belts'             => 'Bandas',
            'maint_air_tank_purge'    => 'Purgado de tanque de aire',
        ];

        return $labels[$field] ?? ucfirst(str_replace('_', ' ', $field));
    }
}
