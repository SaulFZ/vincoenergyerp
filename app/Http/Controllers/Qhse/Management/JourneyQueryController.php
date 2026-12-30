<?php
namespace App\Http\Controllers\Qhse\Management;

use App\Helpers\PermissionHelper;
use App\Http\Controllers\Controller;
use App\Models\Auth\User;
use App\Models\Qhse\Management\Journey;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\Response;

class JourneyQueryController extends Controller
{

/**
- Obtener lista de viajes con filtros y paginación
 */
    public function index(Request $request)
    {
        try {
            $user       = auth()->user();
            $employeeId = $user->employee_id;
            $canSeeAll  = $this->puedeVerTodos();

            $perPage        = $request->get('per_page', 10);
            $search         = $request->get('search', '');
            $statusGv       = $request->get('status_gv', 'all');
            $statusViaje    = $request->get('status_viaje', 'all');
            $riskLevel      = $request->get('risk_level', 'all');
            $destination    = $request->get('destination', 'all');
            $fechaSolicitud = $request->get('fecha_solicitud', '');

            $query = Journey::with([
                'creator',
                'approver.employee',
                'units',
                // Solo los eventos que dicen quién aprobó, rechazó o canceló (columna Aprobador)
                'logs' => fn ($q) => $q->whereIn('event_type', ['approved', 'rejected', 'cancelled'])
                    ->select('id', 'journey_id', 'user_id', 'event_type', 'created_at')
                    ->orderBy('created_at')->orderBy('id'),
            ])
                ->withCount('logs') // <--- NUEVO: Cuenta los eventos automáticamente
                ->orderBy('created_at', 'desc');

            // Solo los GV que el usuario puede ver (misma regla que los contadores)
            $this->soloVisibles($query, $user);

            if (! empty($search)) {
                $query->where(function ($q) use ($search) {
                    $q->where('folio', 'like', "%{$search}%")
                        ->orWhere('creator_name', 'like', "%{$search}%")
                        ->orWhere('area', 'like', "%{$search}%")
                        ->orWhere('destination_region', 'like', "%{$search}%")
                        ->orWhere('specific_destination', 'like', "%{$search}%");
                });
            }

            if ($statusGv !== 'all') {
                if (in_array($statusGv, ['pending', 'approved', 'rejected', 'cancelled'])) {
                    $query->where('approval_status', $statusGv);
                }
            }

            if ($statusViaje !== 'all') {
                if ($statusViaje === 'in_progress') {
                    // "En Curso" incluye las unidades detenidas (siguen en ruta)
                    $query->whereIn('journey_status', ['in_progress', 'stopped']);
                } elseif (in_array($statusViaje, ['not_started', 'completed', 'cancelled', 'dismissed'])) {
                    $query->where('journey_status', $statusViaje);
                }
            }

            if ($request->filled('fecha_solicitud')) {
                $query->whereDate('request_date', $request->input('fecha_solicitud'));
            }

            if ($riskLevel !== 'all') {
                $query->where('risk_level', $riskLevel);
            }

            if ($destination !== 'all' && $destination !== '') {
                if ($destination === 'OTRO') {
                    $query->whereNotIn('destination_region', ['Coatzacoalcos, Ver.', 'Paraíso, Tab.', 'Ciudad del Carmen, Camp.']);
                } elseif ($destination === 'COA') {
                    $query->where('destination_region', 'like', '%Coatzacoalcos%');
                } elseif ($destination === 'TAB') {
                    $query->where('destination_region', 'like', '%Paraíso%');
                } elseif ($destination === 'CAR') {
                    $query->where('destination_region', 'like', '%Ciudad del Carmen%');
                } else {
                    $query->where('destination_region', 'like', "%{$destination}%");
                }
            }

            if (! empty($fechaSolicitud)) {
                try {
                    $fechaParts = explode('/', $fechaSolicitud);
                    if (count($fechaParts) === 3) {
                        $fechaMySQL = $fechaParts[2] . '-' . $fechaParts[1] . '-' . $fechaParts[0];
                        $query->whereDate('request_date', $fechaMySQL);
                    }
                } catch (\Exception $e) {
                    Log::warning('Error parsing fecha solicitud: ' . $e->getMessage());
                }
            }

            $journeys = $query->paginate($perPage);

            // 👥 Aprobadores de toda la página en una sola consulta
            $idsAprobadores = collect($journeys->items())
                ->flatMap(fn ($j) => JourneyStoreController::idsAprobadores($j))
                ->unique()
                ->values();
            $usuariosAprobadores = User::with('employee')->whereIn('id', $idsAprobadores)->get()->keyBy('id');

            $formattedJourneys = collect($journeys->items())->map(
                function ($journey) use ($user, $employeeId, $canSeeAll, $usuariosAprobadores) {

                    // ✅ DETECTAR PARTICIPACIÓN COMPARANDO CONTRA employee_id
                    $isParticipant = false;

                    if ($employeeId) {
                        $isParticipant = $journey->units->contains(
                            function ($unit) use ($employeeId) {
                                // Es conductor principal
                                if ($unit->driver_id == $employeeId) {
                                    return true;
                                }

                                // Es pasajero o segundo conductor en el JSON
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
                            }
                        );
                    }

                    return [
                        'id'                 => $journey->id,
                        'folio'              => $journey->folio,
                        'solicitante'        => $journey->creator_name,
                        'area'               => $journey->area,
                        'destino'            => $journey->destination_region,
                        'destino_especifico' => $journey->specific_destination,
                        'fechas'             => $this->formatDates($journey),
                        'fecha_solicitud'    => $journey->request_date
                            ? \Carbon\Carbon::parse($journey->request_date)->format('d/m/Y')
                            : '',
                        'tipo_viaje'         => $journey->fleet_type ?? 'Unidad Única',
                        // 👤 Nombre del aprobador asignado (nombre del empleado o, si no tiene, el del usuario)
                        'aprobador'          => $journey->approver
                            ? ($journey->approver->employee->full_name ?? $journey->approver->name)
                            : null,
                        // 👥 Aprobadores elegidos (1 a 3) con su estado
                        'aprobadores'        => JourneyStoreController::infoAprobadores($journey, $usuariosAprobadores),
                        'riesgo'             => [
                            'nivel' => $journey->risk_level ?? 'bajo',
                            'texto' => $this->getRiskText($journey->risk_level),
                            'clase' => $this->getRiskClass($journey->risk_level),
                        ],
                        'estado_gv'          => [
                            'texto' => $this->getApprovalStatusText($journey->approval_status),
                            'clase' => $this->getStatusClass($journey->approval_status),
                        ],
                        'estado_viaje'       => [
                            'texto' => $this->getJourneyStatusText($journey->journey_status),
                            'clase' => $this->getStatusClass($journey->journey_status),
                        ],
                        'is_creator'         => $journey->created_by === $user->id,
                        'can_approve'        => $journey->approval_status === 'pending'
                            && JourneyStoreController::esAprobadorDelGv($journey, $user),
                        'is_approver'        => JourneyStoreController::esAprobadorDelGv($journey, $user),
                        'can_see_history'    => $canSeeAll,
                        'is_participant'     => $isParticipant, // ✅ Basado en employee_id
                        // ✏️ NUEVO: Pendiente → solicitante/pasajeros | Aprobado → solo el aprobador
                        'can_edit'           => JourneyStoreController::userCanEdit($journey, $user),
                        'logs_count'         => $journey->logs_count ?? 0,
                    ];
                }
            );

            return response()->json([
                'success'    => true,
                'data'       => $formattedJourneys,
                'pagination' => [
                    'current_page' => $journeys->currentPage(),
                    'last_page'    => $journeys->lastPage(),
                    'per_page'     => $journeys->perPage(),
                    'total'        => $journeys->total(),
                    'from'         => $journeys->firstItem(),
                    'to'           => $journeys->lastItem(),
                ],
            ]);

        } catch (\Exception $e) {
            Log::error('Error cargando viajes: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Error al cargar los viajes: ' . $e->getMessage(),
            ], 500);
        }
    }
    public function getNextFolio()
    {
        try {
            $lastJourney = Journey::orderBy('id', 'desc')->first();
            if (! $lastJourney) {
                $nextFolio = 'GV-00001';
            } else {
                $lastNumber = intval(substr($lastJourney->folio, 3));
                $nextNumber = $lastNumber + 1;
                $nextFolio  = 'GV-' . str_pad($nextNumber, 5, '0', STR_PAD_LEFT);
            }
            return response()->json(['success' => true, 'next_folio' => $nextFolio]);
        } catch (\Exception $e) {
            return response()->json(['success' => false, 'message' => 'Error al generar folio'], 500);
        }
    }

/**
- Obtener la fecha de la última inspección de un vehículo específico
 */
    public function getLastInspectionDate(Request $request, $economic_number)
    {
        try {
            // Obtenemos la fecha exacta del contexto.
            // Si viene del frontend (modo lectura), usamos esa.
            // Si no viene nada (viaje nuevo), usamos el momento actual.
            $contextDate = $request->get('context_date')
                ? \Carbon\Carbon::parse($request->get('context_date'))
                : now();

            $lastUnit = \App\Models\Qhse\Management\JourneyUnit::with(['lightInspection', 'heavyInspection'])
                ->where('economic_number', $economic_number)
                ->whereHas('journey', function ($q) use ($contextDate) {
                    // REGLA DE ORO: La fecha del viaje debe ser estrictamente MENOR (<) a la fecha de contexto.
                    // Así evitamos que la inspección actual se encuentre a sí misma.
                    $q->where('request_date', '<', $contextDate->format('Y-m-d'))
                        ->orWhere(function ($subQ) use ($contextDate) {
                            // Si es el mismo día, nos aseguramos que el ID del viaje sea menor
                            // para garantizar que fue un viaje anterior.
                            $subQ->where('request_date', '=', $contextDate->format('Y-m-d'))
                                ->where('created_at', '<', $contextDate);
                        });
                })
                ->where(function ($query) {
                    $query->has('lightInspection')->orHas('heavyInspection');
                })
                ->orderBy('created_at', 'desc')
                ->first();

            if ($lastUnit) {
                $fechaInspeccion = $lastUnit->lightInspection
                    ? $lastUnit->lightInspection->created_at
                    : $lastUnit->heavyInspection->created_at;

                if ($fechaInspeccion) {
                    return response()->json([
                        'success' => true,
                        'date'    => $fechaInspeccion->format('d/m/Y'),
                    ]);
                }
            }

            return response()->json(['success' => false, 'message' => 'Sin registros previos']);
        } catch (\Exception $e) {
            Log::error('Error en getLastInspectionDate: ' . $e->getMessage());
            return response()->json(['success' => false, 'message' => 'Error al buscar']);
        }
    }

public function showEvidence($path)
{
    // 1. Decodificar la ruta de forma segura
    $decodedPath = base64_decode(str_replace(['-', '_'], ['+', '/'], $path));

    // 2. IMPORTANTE: Si la ruta empieza con 'public/', hay que quitarlo
    // porque el Storage ya apunta a esa carpeta base.
    $decodedPath = str_replace('public/', '', $decodedPath);

    // 3. Verificar si el archivo existe en el disco public
    if (!Storage::disk('public')->exists($decodedPath)) {
        Log::error("Archivo no encontrado: " . $decodedPath);
        abort(404, 'La evidencia no fue encontrada.');
    }

    $file = Storage::disk('public')->path($decodedPath);
    $mimeType = Storage::disk('public')->mimeType($decodedPath);

    return response()->file($file, [
        'Content-Type' => $mimeType,
        'Content-Disposition' => 'inline',
    ]);
}

    public function show($id)
    {
        try {
            $journey = Journey::with([
                'units',
                'units.lightInspection',
                'units.heavyInspection',
                'riskAssessment',
                'preConvoyMeeting',
                'creator',
                'approver',
                'logs'      => function ($q) {
                    $q->orderBy('created_at', 'asc')->orderBy('id', 'asc');
                },
                'logs.user.employee', // 👈 NUEVO: para saber QUIÉN hizo cada acción
            ])->findOrFail($id);

            // 👇 NUEVO: Nombre de quien hizo cada evento del historial (sin exponer todo el usuario)
            $journey->logs->each(function ($log) {
                $log->setAttribute(
                    'user_name',
                    $log->user
                        ? ($log->user->employee->full_name ?? $log->user->name)
                        : 'Sistema'
                );
                $log->unsetRelation('user');
            });

            // Formatear fotos de inspecciones
            $journey->units->transform(function ($unit) {
                // INSPECCIÓN LIGERA
                if ($unit->lightInspection && ! empty($unit->lightInspection->photo_evidence)) {
                    $photos = is_string($unit->lightInspection->photo_evidence)
                        ? json_decode($unit->lightInspection->photo_evidence, true)
                        : $unit->lightInspection->photo_evidence;

                    $unit->lightInspection->formatted_photos = collect($photos)
                        ->map(function ($path) {
                            return [
                                'id'   => uniqid('photo_'),
                                'path' => $path, // 👈 NUEVO: para conservar la foto al editar el GV
                                'name' => basename($path),
                                // AQUÍ ESTÁ EL CAMBIO PRINCIPAL 👇
                                'url'  => route('management.evidencia', [
                                    'path' => str_replace(['+', '/'], ['-', '_'], base64_encode($path)),
                                ]),
                                'type' => str_ends_with(strtolower($path), '.pdf')
                                    ? 'application/pdf'
                                    : 'image/jpeg',
                            ];
                        })->toArray();
                }

                // INSPECCIÓN PESADA
                if ($unit->heavyInspection && ! empty($unit->heavyInspection->photo_evidence)) {
                    $photos = is_string($unit->heavyInspection->photo_evidence)
                        ? json_decode($unit->heavyInspection->photo_evidence, true)
                        : $unit->heavyInspection->photo_evidence;

                    $unit->heavyInspection->formatted_photos = collect($photos)
                        ->map(function ($path) {
                            return [
                                'id'   => uniqid('photo_'),
                                'path' => $path, // 👈 NUEVO: para conservar la foto al editar el GV
                                'name' => basename($path),
                                // AQUÍ ESTÁ EL CAMBIO PRINCIPAL 👇
                                'url'  => route('management.evidencia', [
                                    'path' => str_replace(['+', '/'], ['-', '_'], base64_encode($path)),
                                ]), 'type' => str_ends_with(strtolower($path), '.pdf')
                                    ? 'application/pdf'
                                    : 'image/jpeg',
                            ];
                        })->toArray();
                }

                return $unit;
            });

            $user       = auth()->user();
            $employeeId = $user->employee_id; // ✅ Usamos employee_id
            $isCreator  = $journey->created_by === $user->id;

            // ✅ DETECTAR PARTICIPACIÓN COMPARANDO CONTRA employee_id
            $isParticipant = false;

            if ($employeeId) {
                $isParticipant = $journey->units->contains(
                    function ($unit) use ($employeeId) {
                        // Es conductor principal
                        if ($unit->driver_id == $employeeId) {
                            return true;
                        }

                        // Es pasajero o segundo conductor en el JSON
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
                    }
                );
            }

            // 👥 Aprobadores (1 a 3) con su estado, para el modo lectura
            $journey->setAttribute('aprobadores', JourneyStoreController::infoAprobadores($journey));

            // Evaluar permiso de aprobación (cualquiera de los elegidos mientras esté pendiente)
            $canApprove = false;
            if ($journey->approval_status === 'pending' && JourneyStoreController::esAprobadorDelGv($journey, $user)) {
                $riskLevel = $journey->risk_level ?? 'bajo';
                if ($riskLevel === 'bajo' && PermissionHelper::hasDirectPermission('aprobar_gv_bajo')) {
                    $canApprove = true;
                } elseif ($riskLevel === 'medio' && PermissionHelper::hasDirectPermission('aprobar_gv_medio')) {
                    $canApprove = true;
                } elseif ($riskLevel === 'alto' && PermissionHelper::hasDirectPermission('aprobar_gv_alto')) {
                    $canApprove = true;
                } elseif ($riskLevel === 'muy_alto' && PermissionHelper::hasDirectPermission('aprobar_gv_muy_alto')) {
                    $canApprove = true;
                }
            }

            return response()->json([
                'success' => true,
                'data'    => $journey,
                'auth'    => [
                    'is_creator'     => $isCreator,
                    'can_approve'    => $canApprove,
                    // 👥 Es uno de los aprobadores (pendiente: 1 a 3 | resuelto: quien aprobó)
                    'is_approver'    => JourneyStoreController::esAprobadorDelGv($journey, $user),
                    'is_participant' => $isParticipant, // ✅ Basado en employee_id
                    'can_edit'       => JourneyStoreController::userCanEdit($journey, $user), // ✏️ NUEVO
                ],
            ]);

        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Viaje no encontrado: ' . $e->getMessage(),
            ], 404);
        }
    }
    /**
     * Contadores del encabezado. Usan la MISMA regla de visibilidad que la tabla,
     * así lo que dice cada tarjeta coincide con lo que aparece al filtrar por ella.
     *  - por_iniciar : aprobados que todavía no salen
     *  - activos     : en curso (incluye detenidos)
     *  - pendientes  : en espera de aprobación
     *  - completados : finalizados
     */
    public function getStats()
    {
        try {
            $query = Journey::query();
            $this->soloVisibles($query, auth()->user());

            $stats = [
                'por_iniciar'     => (clone $query)->where('approval_status', 'approved')
                    ->where('journey_status', 'not_started')->count(),
                'activos'         => (clone $query)->whereIn('journey_status', ['in_progress', 'stopped'])->count(),
                'pendientes'      => (clone $query)->where('approval_status', 'pending')->count(),
                'completados'     => (clone $query)->where('journey_status', 'completed')->count(),
                'total'           => (clone $query)->count(),
                'riesgo_bajo'     => (clone $query)->where('risk_level', 'bajo')->count(),
                'riesgo_medio'    => (clone $query)->where('risk_level', 'medio')->count(),
                'riesgo_alto'     => (clone $query)->where('risk_level', 'alto')->count(),
                'riesgo_muy_alto' => (clone $query)->where('risk_level', 'muy_alto')->count(),
            ];
            return response()->json(['success' => true, 'data' => $stats]);
        } catch (\Exception $e) {
            return response()->json(['success' => false, 'message' => 'Error al obtener estadísticas'], 500);
        }
    }

    /**
     * ¿Puede ver todos los GV? (permiso de ver todo o de aprobar algún nivel)
     */
    private function puedeVerTodos(): bool
    {
        return PermissionHelper::hasDirectPermission('ver_gv_todos') ||
            PermissionHelper::hasDirectPermission('aprobar_gv_bajo') ||
            PermissionHelper::hasDirectPermission('aprobar_gv_medio') ||
            PermissionHelper::hasDirectPermission('aprobar_gv_alto') ||
            PermissionHelper::hasDirectPermission('aprobar_gv_muy_alto');
    }

    /**
     * Limita la consulta a los GV que el usuario puede ver: los suyos, los que aprueba
     * y en los que viaja (conductor, relevo o pasajero). Con permiso de ver todo, no filtra.
     */
    private function soloVisibles($query, $user): void
    {
        if ($this->puedeVerTodos()) {
            return;
        }

        $employeeId = $user->employee_id;

        $query->where(function ($q) use ($user, $employeeId) {
            // Es el creador del viaje
            $q->where('created_by', $user->id)
            // O es uno de los aprobadores (1, 2, 3 o quien lo aprobó)
                ->orWhere('approver_id', $user->id)
                ->orWhere('first_approver_id', $user->id)
                ->orWhere('second_approver_id', $user->id)
                ->orWhere('third_approver_id', $user->id);

            // O es conductor principal (driver_id guarda employee_id)
            if ($employeeId) {
                $q->orWhereHas('units', function ($uq) use ($employeeId) {
                    $uq->where('driver_id', $employeeId)
                    // O es pasajero/segundo conductor en el JSON
                        ->orWhereRaw(
                            "JSON_SEARCH(passengers, 'one', ?) IS NOT NULL",
                            [(string) $employeeId]
                        );
                });
            }
        });
    }

    public function getDestinations()
    {
        try {
            $destinations = Journey::select('destination_region')
                ->whereNotNull('destination_region')
                ->distinct()
                ->orderBy('destination_region')
                ->pluck('destination_region');
            return response()->json(['success' => true, 'data' => $destinations]);
        } catch (\Exception $e) {
            return response()->json(['success' => false, 'message' => 'Error al obtener destinos'], 500);
        }
    }

    // =====================================================================
    // 📄 PDF DEL GV (F-6.1-VINCO-04)
    //   Hoja 1: Solicitud de Gerenciamiento
    //   Hoja por unidad: Formato de inspección (ligera / pesada)
    //   Hoja por unidad con anomalías: Reporte de anomalías + fotos
    //   Hoja: Evaluación de riesgo
    //   Hoja: Reunión pre-convoy (solo convoy)
    //   Plantilla: resources/reports/qhse/management/blade/journey-pdf.blade.php
    // =====================================================================
    public function pdf($id)
    {
        $user = auth()->user();

        $journey = Journey::with([
            'units.lightInspection',
            'units.heavyInspection',
            'riskAssessment',
            'preConvoyMeeting',
            'creator.employee',
            'approver.employee',
            'logs',
        ])->findOrFail($id);

        // Misma regla de visibilidad que la lista de viajes
        $canSeeAll = PermissionHelper::hasDirectPermission('ver_gv_todos') ||
        PermissionHelper::hasDirectPermission('aprobar_gv_bajo') ||
        PermissionHelper::hasDirectPermission('aprobar_gv_medio') ||
        PermissionHelper::hasDirectPermission('aprobar_gv_alto') ||
        PermissionHelper::hasDirectPermission('aprobar_gv_muy_alto');

        $involucrado = (int) $journey->created_by === (int) $user->id
            || (int) $journey->approver_id === (int) $user->id
            || in_array((int) $user->id, JourneyStoreController::idsAprobadores($journey), true)
            || JourneyStoreController::isParticipant($journey, $user->employee_id);

        if (! $canSeeAll && ! $involucrado) {
            abort(403, 'No tienes permiso para ver este GV.');
        }

        // Fotos pesadas: dar margen de memoria y tiempo al render
        @ini_set('memory_limit', '512M');
        @set_time_limit(120);

        $doc = $this->armarDatosPdf($journey, $user);

        $html = view()->file(
            resource_path('reports/qhse/management/blade/journey-pdf.blade.php'),
            ['doc' => $doc]
        )->render();

        $pdf = app('dompdf.wrapper');
        $pdf->loadHTML($html)->setPaper('letter', 'portrait');
        $pdf->render();

        // Numeración "Página X de Y" en todas las hojas
        $dompdf = $pdf->getDomPDF();
        $canvas = $dompdf->getCanvas();
        $fuente = $dompdf->getFontMetrics()->getFont('DejaVu Sans');
        $canvas->page_text(
            $canvas->get_width() - 112,
            $canvas->get_height() - 30,
            'Página {PAGE_NUM} de {PAGE_COUNT}',
            $fuente,
            7,
            [0.39, 0.45, 0.55]
        );

        return $pdf->stream($journey->folio . '.pdf');
    }

    /**
- Prepara TODO lo que la plantilla necesita (textos ya listos para imprimir)
     */
    private function armarDatosPdf(Journey $journey, $user): array
    {
        $fecha = fn($v) => $v ? \Carbon\Carbon::parse($v)->format('d/m/Y') : '—';
        // Los campos de hora pueden venir como "22:00" o "2026-11-27 22:00:00": se toma solo HH:MM
        $hora  = fn($v) => $this->soloHora($v);
        $txt   = fn($v) => ($v === null || $v === '') ? '—' : (string) $v;

        // Vehículos (marca y propiedad VES / Rentada)
        $vehiculos = \App\Models\Core\VehicleUnit::whereIn('economic_number', $journey->units->pluck('economic_number'))
            ->get(['economic_number', 'brand', 'ownership'])
            ->keyBy('economic_number');

        // ── Eventos programados ─────────────────────────────────────────
        $paradas = is_array($journey->planned_stops)
            ? $journey->planned_stops
            : (json_decode($journey->planned_stops ?? '[]', true) ?? []);

        $eventos = collect($paradas)->map(fn($p, $i) => [
            'numero' => $i + 1,
            'motivo' => $txt($p['motivo'] ?? null),
            'lugar'  => $txt($p['lugar'] ?? null),
        ])->values()->all();

        // ── Unidades ────────────────────────────────────────────────────
        $unidades = [];
        foreach ($journey->units->values() as $i => $unit) {
            $esPesada     = stripos((string) $unit->unit_type, 'pesad') !== false;
            $esParticular = stripos((string) $unit->unit_type, 'particular') !== false;
            $vehiculo = $vehiculos->get($unit->economic_number);

            $pasajeros = is_array($unit->passengers)
                ? $unit->passengers
                : (json_decode($unit->passengers ?? '[]', true) ?? []);

            $listaPasajeros = collect($pasajeros)->map(function ($p) use ($txt, $esPesada) {
                $relevo = ! empty($p['is_relay']);
                return [
                    'nombre' => $txt($p['name'] ?? null),
                    'relevo' => $relevo,
                    'datos'  => $relevo ? [
                        'alcohol'     => $txt($p['alcohol_pct'] ?? null),
                        'presion'     => $txt($p['blood_pressure'] ?? null),
                        'medicamento' => ($p['takes_medication'] ?? 'no') === 'si'
                            ? 'Sí' . (! empty($p['medication_name']) ? ' (' . $p['medication_name'] . ')' : '')
                            : 'No',
                        'vig_lic'     => $txt($esPesada ? ($p['federal_license_val'] ?? $p['state_license_val'] ?? null) : ($p['state_license_val'] ?? null)),
                        'vig_man'     => $txt($esPesada ? ($p['heavy_course_val'] ?? $p['light_course_val'] ?? null) : ($p['light_course_val'] ?? null)),
                        'durmio'      => $this->soloHora($p['sleep_at'] ?? null),
                        'desperto'    => $this->soloHora($p['wake_up_at'] ?? null),
                        'hrs_dormidas'=> $txt($p['total_sleep_hours'] ?? null),
                        'total'       => $txt($p['total_active_hours'] ?? null),
                    ] : null,
                ];
            })->all();

            $totalMin = $this->minutosDeHora($unit->total_active_hours);

            $unidades[] = [
                'numero'       => $i + 1,
                'eco'          => $txt($unit->economic_number),
                'tipo'         => $esPesada ? 'Pesada' : ($esParticular ? 'Particular' : 'Ligera'),
                'es_pesada'    => $esPesada,
                'marca'        => $txt($vehiculo->brand ?? null),
                'propiedad'    => $txt($vehiculo->ownership ?? null),
                'conductor'    => $txt($unit->driver_name),
                'alcohol'      => $txt($unit->alcohol_pct),
                'presion'      => $txt($unit->blood_pressure),
                'medicamento'  => $unit->takes_medication === 'si'
                    ? 'Sí' . ($unit->medication_name ? ' (' . $unit->medication_name . ')' : '')
                    : 'No',
                'vig_lic_label' => $esPesada ? 'Licencia federal' : 'Licencia estatal',
                'vig_lic'      => $txt($esPesada ? ($unit->federal_license_validity ?: $unit->state_license_validity) : $unit->state_license_validity),
                'vig_man_label' => $esPesada ? 'Man. defensivo pesado' : 'Man. defensivo ligero',
                'vig_man'      => $txt($esPesada ? ($unit->heavy_defensive_driving_validity ?: $unit->light_defensive_driving_validity) : $unit->light_defensive_driving_validity),
                'durmio'       => $hora($unit->sleep_at),
                'desperto'     => $hora($unit->wake_up_at),
                'hrs_dormidas' => $txt($unit->total_sleep_hours),
                'hrs_despierto'=> $txt($unit->awake_hours_before),
                'duracion'     => $txt($unit->journey_duration),
                'total'        => $txt($unit->total_active_hours),
                'excede'       => $totalMin !== null && $totalMin >= 16 * 60,
                'pasajeros'    => $listaPasajeros,
                'inspeccion'   => $this->armarInspeccionPdf($unit, $esPesada),
            ];
        }

        // ── Autorización ────────────────────────────────────────────────
        $logAprobacion = $journey->logs->where('event_type', 'approved')->sortByDesc('event_time')->first();
        $aprobador     = $journey->approver;

        $riesgoTextos = ['bajo' => 'Bajo', 'medio' => 'Medio', 'alto' => 'Alto', 'muy_alto' => 'Muy Alto'];
        $nivel        = $journey->risk_level ?: 'bajo';

        return [
            'logo'             => $this->logoBlancoPdf(public_path('assets/img/logovinco1.png')),
            'folio'            => $journey->folio,
            'fecha_solicitud'  => $fecha($journey->request_date),
            'solicitante'      => $txt($journey->creator_name),
            'area'             => $txt($journey->area),
            'estado_gv'        => $this->getApprovalStatusText($journey->approval_status),
            'estado_gv_clave'  => $journey->approval_status,
            'estado_viaje'     => $this->getJourneyStatusText($journey->journey_status),
            'tipo_flota'       => $txt($journey->fleet_type),
            'total_unidades'   => $journey->units->count(),
            'riesgo'           => [
                'nivel'   => $nivel,
                'texto'   => $riesgoTextos[$nivel] ?? ucfirst($nivel),
                'puntaje' => $journey->risk_score ?? ($journey->riskAssessment->total_score ?? '—'),
            ],
            'destino_region'     => $txt($journey->destination_region),
            'destino_especifico' => $txt($journey->specific_destination),
            'origen'             => $txt($journey->origin_address),
            'llegada'            => $txt($journey->destination_address),
            'fecha_inicio'       => $fecha($journey->start_date),
            'hora_inicio'        => $hora($journey->start_time),
            'fecha_fin'          => $fecha($journey->end_date),
            'hora_fin'           => $hora($journey->end_time),
            'duracion'           => $txt($journey->estimated_duration),
            'eventos'            => $journey->has_stops ? $eventos : [],
            'unidades'           => $unidades,
            'aprobacion'         => [
                'aprobador' => $aprobador ? ($aprobador->employee->full_name ?? $aprobador->name) : 'Sin asignar',
                'puesto'    => $aprobador && $aprobador->employee
                    ? ($aprobador->employee->position ?? $aprobador->employee->job_title ?? 'Aprobador')
                    : 'Aprobador',
                'fecha'     => $logAprobacion ? \Carbon\Carbon::parse($logAprobacion->event_time)->format('d/m/Y H:i') : null,
            ],
            'creado'           => $journey->created_at ? $journey->created_at->format('d/m/Y H:i') : '—',
            'evaluacion'       => $this->armarEvaluacionPdf($journey),
            'preconvoy'        => $this->armarPreConvoyPdf($journey),
            'generado'         => now()->format('d/m/Y H:i'),
            'generado_por'     => $user->employee->full_name ?? $user->name,
        ];
    }

    /**
- Inspección de una unidad: secciones con Sí / No / N/A, anomalías y fotos
     */
    private function armarInspeccionPdf($unit, bool $esPesada): ?array
    {
        $insp = $esPesada ? ($unit->heavyInspection ?: $unit->lightInspection) : ($unit->lightInspection ?: $unit->heavyInspection);
        if (! $insp) {
            return null;
        }

        $esPesadaInsp = $insp instanceof \App\Models\Qhse\Management\HeavyInspection;
        $mapa         = $esPesadaInsp ? self::INSPECCION_PESADA : self::INSPECCION_LIGERA;

        $secciones = [];
        $fallas    = [];
        foreach ($mapa as $titulo => $campos) {
            $items = [];
            foreach ($campos as $campo => $label) {
                $valor = strtolower((string) ($insp->{$campo} ?? 'na'));
                if (! in_array($valor, ['si', 'no', 'na'])) {
                    $valor = 'na';
                }
                $items[] = ['label' => $label, 'valor' => $valor];
                if ($valor === 'no') {
                    $fallas[] = $label;
                }
            }
            $secciones[] = ['titulo' => $titulo, 'items' => $items];
        }

        // Evidencias
        $rutas = is_string($insp->photo_evidence)
            ? (json_decode($insp->photo_evidence, true) ?? [])
            : ($insp->photo_evidence ?? []);

        $fotos    = [];
        $archivos = [];
        foreach ($rutas as $ruta) {
            if (str_ends_with(strtolower($ruta), '.pdf')) {
                $archivos[] = basename($ruta);
                continue;
            }
            $img = $this->imagenPdf($ruta);
            if ($img) {
                // Se acomoda dentro de un recuadro de 320 x 235 px sin deformarse
                $escala   = min(320 / max(1, $img['w']), 235 / max(1, $img['h']), 1);
                $fotos[] = [
                    'src'    => $img['src'],
                    'w'      => (int) round($img['w'] * $escala),
                    'h'      => (int) round($img['h'] * $escala),
                    'nombre' => basename($ruta),
                ];
            } else {
                $archivos[] = basename($ruta) . ' (no disponible)';
            }
        }

        return [
            'tipo'          => $esPesadaInsp ? 'Pesada' : 'Ligera',
            'fecha'         => $insp->created_at ? $insp->created_at->format('d/m/Y H:i') : '—',
            'combustible_label' => $esPesadaInsp ? 'Nivel de diésel' : 'Nivel de gasolina',
            'combustible'   => $insp->fuel_level ?: '—',
            'kilometraje'   => $insp->mileage ? number_format((int) $insp->mileage) . ' km' : '—',
            'secciones'     => $secciones,
            'fallas'        => $fallas,
            'tiene_anomalias' => (bool) $insp->has_anomalies,
            'comentarios'   => $insp->anomaly_comments ?: null,
            'fotos'         => $fotos,
            'archivos'      => $archivos,
        ];
    }

    private function armarEvaluacionPdf(Journey $journey): ?array
    {
        $ev = $journey->riskAssessment;
        if (! $ev) {
            return null;
        }

        $categorias = [
            'defensive_driving'  => 'Curso de manejo defensivo',
            'awake_hours'        => 'Horas despierto',
            'fleet_composition'  => 'Núm. de vehículos y pasajeros',
            'communication'      => 'Comunicación',
            'weather'            => 'Condiciones del clima',
            'lighting'           => 'Condiciones de iluminación',
            'road_condition'     => 'Condiciones de la carretera',
            'extra_road_hazards' => 'Otras condiciones de la carretera',
            'wildlife_activity'  => 'Animales de la zona',
            'route_security'     => 'Seguridad de la ruta',
            'hazardous_material' => 'Viaje cumple con',
        ];

        $items = [];
        $n     = 1;
        foreach ($categorias as $clave => $label) {
            $opcion   = trim((string) ($ev->{$clave . '_option'} ?? ''));
            $items[] = [
                'numero'    => $n++,
                'categoria' => $label,
                'opciones'  => $opcion !== '' ? array_map('trim', explode('|', $opcion)) : ['Sin respuesta'],
                'puntaje'   => (int) ($ev->{$clave . '_score'} ?? 0),
            ];
        }

        $factores = [
            ['label' => 'Viaje después de las 21:00 hrs hasta la medianoche', 'activo' => (bool) $ev->is_night_shift],
            ['label' => 'Personal con 6 hrs o menos de sueño', 'activo' => (bool) $ev->has_low_sleep],
            ['label' => 'Continuidad del viaje que rebasa la medianoche', 'activo' => (bool) $ev->exceeds_midnight],
            ['label' => 'Conductor(es) con más de 16 hrs despierto(s)', 'activo' => (bool) $ev->extreme_fatigue],
        ];

        $textos = ['bajo' => 'Bajo', 'medio' => 'Medio', 'alto' => 'Alto', 'muy_alto' => 'Muy Alto'];
        $nivel  = $ev->risk_level ?: ($journey->risk_level ?: 'bajo');

        return [
            'items'    => $items,
            'factores' => $factores,
            'subtotal' => collect($items)->sum('puntaje'),
            'total'    => $ev->total_score ?? collect($items)->sum('puntaje'),
            'nivel'    => $nivel,
            'texto'    => $textos[$nivel] ?? ucfirst($nivel),
            'fecha'    => $ev->created_at ? $ev->created_at->format('d/m/Y H:i') : '—',
        ];
    }

    private function armarPreConvoyPdf(Journey $journey): ?array
    {
        $m = $journey->preConvoyMeeting;
        if (! $m) {
            return null;
        }

        // El líder se guarda con el employee_id del conductor (o su nombre como respaldo)
        $liderId = $m->convoy_leader_id;
        $lider   = optional($journey->units->firstWhere('driver_id', $liderId))->driver_name;
        if (! $lider && is_numeric($liderId)) {
            $lider = optional(\App\Models\Employee::find($liderId))->full_name;
        }
        $lider = $lider ?: ($liderId ?: '—');

        $preguntas = [
            'understand_stopping_points'  => '¿Todos los conductores comprenden dónde serán los puntos de parada o reporte?',
            'know_convoy_break_protocol'  => '¿Todos los conductores saben qué hacer en caso de ruptura del convoy?',
            'documents_verified'          => 'Se asegura que todos los conductores verificaron la documentación vigente (tarjeta, póliza, permisos).',
            'accident_prevention_aware'   => 'Se asegura que los conductores sean conscientes de aplicar las medidas y controles para prevenir accidentes o incidentes.',
            'has_emergency_contacts'      => 'Todos los conductores tienen y llevan consigo los contactos de emergencia / PRE.',
            'leader_commitment_confirmed' => 'Como líder de convoy manifiesta tener el compromiso y liderazgo para guiar este viaje.',
        ];

        return [
            'lider'     => $lider,
            'fecha'     => $m->created_at ? $m->created_at->format('d/m/Y H:i') : '—',
            'items'     => collect($preguntas)->map(fn($label, $campo) => [
                'label' => $label,
                'valor' => (bool) $m->{$campo},
            ])->values()->all(),
            'unidades'  => $journey->units->values()->map(fn($u, $i) => [
                'numero'    => $i + 1,
                'eco'       => $u->economic_number,
                'conductor' => $u->driver_name,
                'tipo'      => $u->unit_type,
            ])->all(),
        ];
    }

    /**
- Imagen del disco "public" (o ruta absoluta) como data URI, reducida para el PDF.
- Regresa ['src' => data URI, 'w' => ancho px, 'h' => alto px] o null.
     */
    private function imagenPdf(string $ruta, int $maxLado = 1100, bool $esAbsoluta = false): ?array
    {
        try {
            if ($esAbsoluta) {
                if (! is_file($ruta)) {
                    return null;
                }
                $contenido = file_get_contents($ruta);
            } else {
                $ruta  = ltrim(str_replace('public/', '', $ruta), '/');
                $disco = Storage::disk('public');
                if (! $disco->exists($ruta)) {
                    return null;
                }
                $contenido = $disco->get($ruta);
            }

            // Si hay GD, reducimos tamaño para que el PDF no pese ni tarde de más
            if (function_exists('imagecreatefromstring')) {
                $img = @imagecreatefromstring($contenido);
                if ($img) {
                    $ancho = imagesx($img);
                    $alto  = imagesy($img);
                    $escala = min(1, $maxLado / max($ancho, $alto));
                    $esPng  = str_starts_with($contenido, "\x89PNG");

                    if ($escala < 1) {
                        $nuevo = imagecreatetruecolor((int) ($ancho * $escala), (int) ($alto * $escala));
                        if ($esPng) {
                            imagealphablending($nuevo, false);
                            imagesavealpha($nuevo, true);
                        }
                        imagecopyresampled($nuevo, $img, 0, 0, 0, 0, imagesx($nuevo), imagesy($nuevo), $ancho, $alto);
                        imagedestroy($img);
                        $img = $nuevo;
                    }

                    $w = imagesx($img);
                    $h = imagesy($img);

                    ob_start();
                    $esPng ? imagepng($img) : imagejpeg($img, null, 75);
                    $salida = ob_get_clean();
                    imagedestroy($img);

                    return [
                        'src' => 'data:image/' . ($esPng ? 'png' : 'jpeg') . ';base64,' . base64_encode($salida),
                        'w'   => $w,
                        'h'   => $h,
                    ];
                }
            }

            $mime   = (new \finfo(FILEINFO_MIME_TYPE))->buffer($contenido) ?: 'image/jpeg';
            $medida = @getimagesizefromstring($contenido) ?: [800, 600];

            return [
                'src' => 'data:' . $mime . ';base64,' . base64_encode($contenido),
                'w'   => $medida[0],
                'h'   => $medida[1],
            ];
        } catch (\Throwable $e) {
            Log::warning('PDF GV: no se pudo cargar la imagen ' . $ruta . ' → ' . $e->getMessage());
            return null;
        }
    }

    /**
- Logo convertido a blanco (conserva la forma) para ir sobre la banda azul del encabezado
     */
    private function logoBlancoPdf(string $ruta): ?string
    {
        if (! is_file($ruta)) {
            return null;
        }
        if (! function_exists('imagecreatefromstring')) {
            return 'data:image/png;base64,' . base64_encode(file_get_contents($ruta));
        }

        try {
            $origen = @imagecreatefromstring(file_get_contents($ruta));
            if (! $origen) {
                return null;
            }

            // Reducir a un tamaño razonable para el PDF
            $ancho  = imagesx($origen);
            $alto   = imagesy($origen);
            $escala = min(1, 500 / max($ancho, $alto));
            $w      = max(1, (int) ($ancho * $escala));
            $h      = max(1, (int) ($alto * $escala));

            $img = imagecreatetruecolor($w, $h);
            imagealphablending($img, false);
            imagesavealpha($img, true);
            imagefill($img, 0, 0, imagecolorallocatealpha($img, 0, 0, 0, 127));
            imagecopyresampled($img, $origen, 0, 0, 0, 0, $w, $h, $ancho, $alto);
            imagedestroy($origen);

            // ¿El logo tiene transparencia? (si no, se usa el fondo claro como transparente)
            $tieneAlfa = false;
            for ($x = 0; $x < $w && ! $tieneAlfa; $x += 4) {
                for ($y = 0; $y < $h; $y += 4) {
                    if (((imagecolorat($img, $x, $y) >> 24) & 0x7F) > 0) {
                        $tieneAlfa = true;
                        break;
                    }
                }
            }

            for ($x = 0; $x < $w; $x++) {
                for ($y = 0; $y < $h; $y++) {
                    $c = imagecolorat($img, $x, $y);
                    $a = ($c >> 24) & 0x7F;
                    if (! $tieneAlfa) {
                        // Más oscuro = más visible; fondo blanco = transparente
                        $lum = (0.299 * (($c >> 16) & 0xFF) + 0.587 * (($c >> 8) & 0xFF) + 0.114 * ($c & 0xFF)) / 255;
                        $a   = (int) round(max(0, min(1, ($lum - 0.6) / 0.35)) * 127);
                    }
                    imagesetpixel($img, $x, $y, imagecolorallocatealpha($img, 255, 255, 255, $a));
                }
            }

            ob_start();
            imagepng($img);
            $png = ob_get_clean();
            imagedestroy($img);

            return 'data:image/png;base64,' . base64_encode($png);
        } catch (\Throwable $e) {
            Log::warning('PDF GV: no se pudo preparar el logo → ' . $e->getMessage());
            return null;
        }
    }

    private function soloHora($valor): string
    {
        if ($valor === null || $valor === '') {
            return '—';
        }
        if ($valor instanceof \DateTimeInterface) {
            return $valor->format('H:i');
        }
        if (preg_match('/(\d{1,2}):(\d{2})/', (string) $valor, $m)) {
            return str_pad($m[1], 2, '0', STR_PAD_LEFT) . ':' . $m[2];
        }
        return (string) $valor;
    }

    private function minutosDeHora($valor): ?int
    {
        if (! $valor || ! str_contains((string) $valor, ':')) {
            return null;
        }
        [$h, $m] = array_map('intval', explode(':', (string) $valor) + [0, 0]);
        return $h * 60 + $m;
    }

    // Puntos de inspección en el mismo orden y con el mismo texto del formulario
    private const INSPECCION_LIGERA = [
        'I. Documentación' => [
            'doc_registration_card' => 'Tarjeta de circulación (original)',
            'doc_insurance_policy'  => 'Póliza de seguro vigente (copia)',
            'doc_emergency_phones'  => 'Teléfonos de emergencia / aseguradora',
        ],
        'II. Inspección visual' => [
            'vis_first_aid_kit'       => 'Kit de primeros auxilios',
            'vis_safety_triangles'    => 'Triángulos de seguridad',
            'vis_fire_extinguisher'   => 'Extintor (cargado / vigente)',
            'vis_jack_wrench'         => 'Gato y cruceta',
            'vis_jumper_cables'       => 'Cables pasa corriente',
            'vis_basic_tools'         => 'Kit de herramientas básicas',
            'vis_flashlight'          => 'Linterna de mano',
            'vis_mirrors'             => 'Espejos (laterales / retrovisor)',
            'vis_spare_tire'          => 'Llanta de refacción',
            'vis_tires_condition'     => 'Neumáticos en buen estado',
            'vis_paint_condition'     => 'Laminación y pintura',
            'vis_windshield_wipers'   => 'Parabrisas y limpiadores',
            'vis_bumpers'             => 'Defensas',
            'vis_main_lights'         => 'Luces (altas, bajas, direccionales)',
            'vis_stop_reverse_lights' => 'Luces de stop y reversa',
            'vis_horn'                => 'Claxon',
            'vis_reverse_alarm'       => 'Revisión de alarma de reversa',
            'vis_reverse_camera'      => 'Revisión de cámara de reversa',
            'vis_company_logos'       => 'Logotipos (compañía y No. económico)',
            'vis_seats_condition'     => 'Asientos',
            'vis_dashboard_panel'     => 'Panel de control (indicadores)',
            'vis_seatbelts'           => 'Cinturones de seguridad',
        ],
        'III. Mantenimiento' => [
            'maint_leaks_check'     => 'Revisión de fugas',
            'maint_fluid_levels'    => 'Niveles óptimos (aceite, líquido de frenos, agua)',
            'maint_belts_condition' => 'Revisión de estado de bandas',
        ],
    ];

    private const INSPECCION_PESADA = [
        'I. Documentación' => [
            'doc_registration_card' => 'Tarjeta de circulación',
            'doc_insurance_policy'  => 'Póliza de seguro vigente',
            'doc_cargo_permit'      => 'Permiso de transporte de carga',
            'doc_emissions_cert'    => 'Certificado de bajos contaminantes',
            'doc_mechanical_cert'   => 'Certificado físico mecánico',
            'doc_waybill'           => 'Carta porte',
            'doc_emergency_phones'  => 'Teléfonos de emergencia / aseguradora',
        ],
        'II. Inspección visual' => [
            'vis_first_aid_kit'       => 'Kit de primeros auxilios',
            'vis_safety_cones'        => 'Conos reflejantes',
            'vis_fire_extinguisher'   => 'Extintor vigente',
            'vis_jack'                => 'Gato',
            'vis_jumper_cables'       => 'Cables pasa corriente',
            'vis_flashlight'          => 'Linterna de mano',
            'vis_mirrors'             => 'Espejos',
            'vis_spare_tire'          => 'Llanta de refacción',
            'vis_tires_condition'     => 'Llantas en buen estado',
            'vis_tires_calibrated'    => 'Llantas calibradas',
            'vis_doors_windows'       => 'Puertas, vidrios y ventanas',
            'vis_body_dents'          => 'Golpes',
            'vis_windshield_wipers'   => 'Limpiaparabrisas',
            'vis_air_conditioning'    => 'Funcionamiento de aire acondicionado',
            'vis_springs_suspension'  => 'Resortes y muelles',
            'vis_air_bags_suspension' => 'Bolsas de aire de suspensión',
            'vis_general_lights'      => 'Luces en general',
            'vis_horn'                => 'Claxon',
            'vis_reverse_alarm'       => 'Revisión de alarma de reversa',
            'vis_logos'               => 'Logotipos (compañía y No. económico)',
            'vis_seats'               => 'Asientos',
            'vis_seatbelts'           => 'Cinturones de seguridad en buen estado',
            'vis_beacon_light'        => 'Torreta',
        ],
        'III. Mantenimiento' => [
            'maint_engine_start'    => 'Encendido de motor',
            'maint_oil_pressure'    => 'Presión de aceite de motor',
            'maint_engine_temp'     => 'Temperatura del motor',
            'maint_air_pressure'    => 'Presión de aire',
            'maint_fan_clutch'      => 'Fan clutch',
            'maint_batteries'       => 'Condiciones de baterías',
            'maint_speedometer'     => 'Velocímetro',
            'maint_rpm_indicator'   => 'Indicador de RPM',
            'maint_oil_level'       => 'Nivel de aceite de motor',
            'maint_coolant_level'   => 'Nivel de anticongelante',
            'maint_hydraulic_level' => 'Nivel de aceite hidráulico',
            'maint_diesel_level'    => 'Nivel de diésel',
            'maint_engine_brake'    => 'Freno de motor',
            'maint_parking_brake'   => 'Freno de parqueo',
            'maint_belts'           => 'Bandas',
            'maint_air_tank_purge'  => 'Purgado de tanque de aire',
        ],
    ];

    // Funciones auxiliares
    private function formatDates($journey)
    {
        if (! $journey->start_date || ! $journey->end_date) {
            return 'Fechas no disponibles';
        }

        $start = \Carbon\Carbon::parse($journey->start_date);
        $end   = \Carbon\Carbon::parse($journey->end_date);
        return $start->format('d M') . ' al ' . $end->format('d M Y');
    }

    private function getRiskText($level)
    {
        $levels = ['bajo' => 'Bajo', 'medio' => 'Medio', 'alto' => 'Alto', 'muy_alto' => 'Muy Alto'];
        return $levels[$level] ?? 'No definido';
    }

    private function getRiskClass($level)
    {
        $classes = ['bajo' => 'status-riesgo-bajo', 'medio' => 'status-riesgo-medio', 'alto' => 'status-riesgo-alto', 'muy_alto' => 'status-riesgo-muy-alto'];
        return $classes[$level] ?? 'status-riesgo-bajo';
    }

    private function getApprovalStatusText($status)
    {
        $statuses = ['pending' => 'Pendiente', 'approved' => 'Aprobado', 'rejected' => 'Rechazado', 'cancelled' => 'Cancelado'];
        return $statuses[$status] ?? 'Pendiente';
    }

    private function getJourneyStatusText($status)
    {
        $statuses = [
            'not_started' => 'Por Iniciar',
            'in_progress' => 'En Curso',
            'stopped'     => 'Detenido', // 👈 NUEVO
            'completed'   => 'Finalizado',
            'cancelled'   => 'Cancelado',
            'dismissed'  => 'No Procede',
        ];
        return $statuses[$status] ?? 'Por Iniciar';
    }

    private function getStatusClass($status)
    {
        $classes = [
            'pending'     => 'status-pendiente',
            'approved'    => 'status-aprobado',
            'rejected'    => 'status-rechazado',
            'cancelled'   => 'status-cancelado',
            'not_started' => 'status-poriniciar',
            'in_progress' => 'status-encurso',
            'stopped'     => 'status-detenido', // 👈 NUEVO
            'completed'   => 'status-finalizado',
            'dismissed'  => 'status-noprocede',
        ];
        return $classes[$status] ?? 'status-pendiente';
    }
}
