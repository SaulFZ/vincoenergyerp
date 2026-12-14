<?php
namespace App\Http\Controllers\Qhse\Management;

use App\Http\Controllers\Controller;
use App\Models\Qhse\Management\Journey;
use App\Models\Qhse\Management\JourneyLog;
use App\Mail\Qhse\Management\JourneyApprovalMail;
use App\Models\Auth\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

class JourneyStatusController extends Controller
{

    /**
     * 1. Actualizar estado de aprobación (Aprobar/Rechazar/Cancelar)
     */
    public function updateApprovalStatus(Request $request, $id)
    {
        try {
            $request->validate([
                'approval_status' => 'required|string|in:approved,rejected,cancelled',
                'motivo'          => 'nullable|string|max:500',
            ]);

            // ── APROBAR / RECHAZAR: con 2 aprobadores, el primero que actúa se queda con el GV ──
            if (in_array($request->approval_status, ['approved', 'rejected'])) {
                return $this->resolverAprobacion($request->approval_status, $id);
            }

            $journey = Journey::findOrFail($id);

            // ── Reglas para CANCELAR (doble confirmación en pantalla + validación aquí) ──
            if ($request->approval_status === 'cancelled') {
                if (in_array($journey->journey_status, ['completed', 'cancelled', 'dismissed'])) {
                    return response()->json([
                        'success' => false,
                        'message' => 'Este viaje ya está cerrado y no se puede cancelar.',
                    ], 422);
                }

                $user          = auth()->user();
                $esCreador     = (int) $journey->created_by === (int) $user->id;
                $esAprobador   = JourneyStoreController::esAprobadorDelGv($journey, $user);
                $esParticipante = $user->employee_id
                    ? JourneyStoreController::isParticipant($journey->loadMissing('units'), $user->employee_id)
                    : false;

                if (! $esCreador && ! $esAprobador && ! $esParticipante) {
                    return response()->json([
                        'success' => false,
                        'message' => 'Solo el solicitante, el aprobador o los participantes pueden cancelar este viaje.',
                    ], 403);
                }

                if (! trim((string) $request->motivo)) {
                    return response()->json([
                        'success' => false,
                        'message' => 'Indica el motivo de la cancelación.',
                    ], 422);
                }
            }

            // Estado operativo antes del cambio (para dejarlo en el historial)
            $estadoPrevio = [
                'in_progress' => 'en ruta',
                'stopped'     => 'con la unidad detenida',
            ][$journey->journey_status] ?? ($journey->approval_status === 'approved' ? 'aprobado, antes de iniciar' : 'pendiente de aprobación');

            // Si cancela uno de los aprobadores de un GV pendiente, queda como responsable
            // (igual que cuando aprueba o rechaza). Si cancela el solicitante o un participante, no cambia.

            // 👥 Si cancela uno de los aprobadores con el GV pendiente, queda en approver_id
            // (igual que cuando aprueba o rechaza)
            if ($journey->approval_status === 'pending'
                && in_array((int) auth()->id(), JourneyStoreController::idsAprobadores($journey), true)) {
                $journey->approver_id = auth()->id();
            }

            $journey->approval_status = $request->approval_status;

            // Textos para el historial
            $titulo      = "";
            $descripcion = "";

            if ($request->approval_status === 'cancelled') {
                $titulo      = "Viaje Cancelado";
                $quienCancela = auth()->user();
                $descripcion  = 'Cancelado por ' . ($quienCancela->employee->full_name ?? $quienCancela->name)
                    . '. Motivo: ' . trim((string) $request->motivo) . '. Cancelado con el viaje ' . $estadoPrevio . '.';

                // 👇 NUEVO: Sincronizar el estado del viaje a "cancelled"
                $journey->journey_status = 'cancelled';
            }

            $journey->save();

            // Guardar en Historial
            JourneyLog::create([
                'journey_id'  => $journey->id,
                'user_id'     => auth()->id(),
                'event_type'  => $request->approval_status,
                'title'       => $titulo,
                'description' => $descripcion,
                'event_time'  => now(),
            ]);

            return response()->json(['success' => true, 'message' => 'Estado actualizado']);
        } catch (\Exception $e) {
            Log::error('Error actualizando estado GV: ' . $e->getMessage());
            return response()->json(['success' => false, 'message' => 'Error al actualizar'], 500);
        }
    }
    /**
     * Aprobar o rechazar un GV.
     *  - Solo pueden hacerlo los aprobadores elegidos (1 a 3) mientras está Pendiente.
     *  - Se bloquea el registro: si los dos aprueban al mismo tiempo, solo cuenta el primero.
     *  - Quien aprueba/rechaza queda en approver_id.
     */
    private function resolverAprobacion(string $estado, $id)
    {
        $user = auth()->user();

        return DB::transaction(function () use ($estado, $id, $user) {
            $journey = Journey::lockForUpdate()->findOrFail($id);

            if ($journey->approval_status !== 'pending') {
                $quien = User::with('employee')->find($journey->approver_id);
                $nombre = $quien ? ($quien->employee->full_name ?? $quien->name) : 'otro aprobador';
                $accion = $journey->approval_status === 'approved' ? 'aprobado' : 'atendido';

                return response()->json([
                    'success' => false,
                    'message' => "Este GV ya fue {$accion} por {$nombre}.",
                ], 409);
            }

            if (! JourneyStoreController::esAprobadorDelGv($journey, $user)) {
                return response()->json([
                    'success' => false,
                    'message' => 'Solo los aprobadores asignados pueden aprobar o rechazar este GV.',
                ], 403);
            }

            $nombre = $user->employee->full_name ?? $user->name;

            $journey->approval_status = $estado;
            $journey->approver_id     = $user->id;

            if ($estado === 'approved') {
                $titulo      = 'Solicitud Aprobada';
                $descripcion = "Aprobado por {$nombre}. El viaje está listo para iniciar.";
            } else {
                $titulo                  = 'Solicitud Rechazada';
                $descripcion             = "Rechazado por {$nombre}.";
                $journey->journey_status = 'dismissed';
            }

            $journey->save();

            JourneyLog::create([
                'journey_id'  => $journey->id,
                'user_id'     => $user->id,
                'event_type'  => $estado,
                'title'       => $titulo,
                'description' => $descripcion,
                'event_time'  => now(),
            ]);

            return response()->json(['success' => true, 'message' => 'Estado actualizado']);
        });
    }

    /**
     * Cambiar los aprobadores de un viaje (solo si está pendiente y lo solicita el creador)
     * Recibe approver_id (aprobador 1, obligatorio), second_approver_id y third_approver_id (opcionales).
     */
    public function changeApprover(Request $request, $id)
    {
        try {
            $journey = Journey::findOrFail($id);

            // Validaciones de seguridad
            if ((int) $journey->created_by !== (int) auth()->id()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Solo el creador del viaje puede cambiar los aprobadores.',
                ], 403);
            }

            if ($journey->approval_status !== 'pending') {
                return response()->json([
                    'success' => false,
                    'message' => 'Solo se puede cambiar el aprobador cuando el GV está Pendiente.',
                ], 422);
            }

            $request->validate([
                'approver_id'        => 'required|exists:users,id',
                'second_approver_id' => 'nullable|exists:users,id|different:approver_id',
                'third_approver_id'  => 'nullable|exists:users,id|different:approver_id|different:second_approver_id',
            ], [
                'second_approver_id.different' => 'El aprobador 2 debe ser distinto al aprobador 1.',
                'third_approver_id.different'  => 'El aprobador 3 debe ser distinto a los aprobadores 1 y 2.',
            ]);

            // Se recorren los vacíos: si solo se eligió el 3, pasa a ser el 2
            $elegidos = array_values(array_filter([
                (int) $request->approver_id,
                (int) $request->second_approver_id,
                (int) $request->third_approver_id,
            ]));
            [$nuevo1, $nuevo2, $nuevo3] = [$elegidos[0], $elegidos[1] ?? null, $elegidos[2] ?? null];

            $antes = JourneyStoreController::idsAprobadores($journey);
            if ($antes === $elegidos) {
                return response()->json([
                    'success' => false,
                    'message' => 'Los aprobadores elegidos son los mismos que ya tiene el GV.',
                ], 422);
            }

            $journey->approver_id        = $nuevo1;
            $journey->first_approver_id  = $nuevo1;
            $journey->second_approver_id = $nuevo2;
            $journey->third_approver_id  = $nuevo3;
            $journey->save();

            $nombres = collect(JourneyStoreController::infoAprobadores($journey))->pluck('nombre')->implode(' / ');

            // Registrar en bitácora
            JourneyLog::create([
                'journey_id'  => $journey->id,
                'user_id'     => auth()->id(),
                'event_type'  => 'approver_changed',
                'title'       => 'Aprobadores Reasignados',
                'description' => 'El solicitante reasignó los aprobadores del viaje: ' . $nombres . '.',
                'event_time'  => now(),
            ]);

            // Correo solo a los aprobadores que se agregaron
            try {
                $nuevos = array_diff(JourneyStoreController::idsAprobadores($journey), $antes);
                foreach (User::whereIn('id', $nuevos)->get() as $aprobador) {
                    if ($aprobador->email) {
                        Mail::to($aprobador->email)->send(new JourneyApprovalMail($journey));
                    }
                }
            } catch (\Exception $mailEx) {
                Log::error('Error enviando correo cambio aprobador: ' . $mailEx->getMessage());
            }

            return response()->json([
                'success' => true,
                'message' => 'Aprobadores actualizados correctamente.',
            ]);

        } catch (\Exception $e) {
            \Illuminate\Support\Facades\Log::error('Error cambiando aprobador: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Error al cambiar aprobador: ' . $e->getMessage(),
            ], 500);
        }
    }
    /**
     * 2. Actualizar estado del viaje operativo (Iniciar / Finalizar)
     */
    // En JourneyStatusController.php, método updateJourneyStatus
    public function updateJourneyStatus(Request $request, $id)
    {
        try {
            $journey = Journey::findOrFail($id);
            $request->validate(['journey_status' => 'required|string']);

            $journey->journey_status = $request->journey_status;
            $journey->save();

            // Guardar en Historial
            $titulo = $request->journey_status === 'in_progress' ? 'Viaje Iniciado' : 'Viaje Finalizado';
            $desc   = $request->journey_status === 'in_progress'
                ? 'La unidad ha comenzado la ruta operativa.'
                : 'El viaje ha concluido y la unidad llegó a su destino.';

            JourneyLog::create([
                'journey_id'  => $journey->id,
                'user_id'     => auth()->id(),
                'event_type'  => $request->journey_status,
                'title'       => $titulo,
                'description' => $desc,
                'event_time'  => now(),
            ]);

            return response()->json(['success' => true]);
        } catch (\Exception $e) {
            Log::error('Error actualizando estado Ruta: ' . $e->getMessage());
            return response()->json(['success' => false, 'message' => $e->getMessage()], 500);
        }
    }
    /**
     * 3. Registrar eventos manuales (Paradas, Relevos, Detenciones)
     */
    public function logEvent(Request $request, $id)
    {
        try {
            $journey = Journey::findOrFail($id);
            $request->validate([
                'event_type'  => 'required|string',
                'title'       => 'required|string',
                'description' => 'required|string',
            ]);

            // 1. Guardar el evento en la bitácora
            $log = JourneyLog::create([
                'journey_id'  => $journey->id,
                'user_id'     => auth()->id(),
                'event_type'  => $request->event_type,
                'title'       => $request->title,
                'description' => $request->description,
                'event_time'  => now(),
            ]);

            // 2. 👇 NUEVO: Actualizar el estado del viaje si es detención o reanudación
            if ($request->event_type === 'detencion') {
                $journey->journey_status = 'stopped';
                $journey->save();
            } elseif ($request->event_type === 'reanudacion') {
                $journey->journey_status = 'in_progress';
                $journey->save();
            }

            return response()->json(['success' => true, 'data' => $log]);
        } catch (\Exception $e) {
            Log::error('Error registrando evento: ' . $e->getMessage());
            return response()->json(['success' => false], 500);
        }
    }
}
