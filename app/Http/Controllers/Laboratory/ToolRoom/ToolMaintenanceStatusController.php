<?php

namespace App\Http\Controllers\Laboratory\ToolRoom;

use App\Helpers\PermissionHelper;
use App\Http\Controllers\Controller;
use App\Models\Laboratory\ToolRoom\Tool;
use App\Models\Laboratory\ToolRoom\ToolMaintenance;
use App\Models\Laboratory\ToolRoom\ToolMaintenanceLog;
use App\Models\Laboratory\ToolRoom\ToolNotification;
use App\Models\Laboratory\ToolRoom\ToolNotificationItem;
use App\Models\Auth\User;
use App\Services\Laboratory\ToolRoom\ToolRoomFiles;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Mantenimientos · ESTATUS: atender la solicitud (seguimiento y cierre) y revisar avisos.
 */
class ToolMaintenanceStatusController extends Controller
{
    /**
     * Al abrirla el personal asignado, una solicitud nueva pasa sola a "En revisión".
     * (El estado de la herramienta NO cambia: lo decide quien atiende.)
     */
    public function open(ToolMaintenance $maintenance): JsonResponse
    {
        $changed = $maintenance->status === ToolMaintenance::STATUS_NEW
            && (int) $maintenance->assigned_to === (int) auth()->id()
            && PermissionHelper::hasDirectPermission('atender_mantenimientos_toolroom');

        if ($changed) {
            DB::transaction(function () use ($maintenance) {
                $maintenance->update(['status' => ToolMaintenance::STATUS_REVIEW]);
                $maintenance->log(ToolMaintenanceLog::KIND_STATUS, 'Solicitud abierta por el personal asignado', [
                    'status' => ToolMaintenance::STATUS_REVIEW,
                ]);
            });
        }

        return response()->json(['changed' => $changed, 'status' => $maintenance->status]);
    }

    /**
     * Seguimiento: estatus de reparación, estado y ubicación de la herramienta, PDF y cierre.
     */
    public function update(Request $request, ToolMaintenance $maintenance): JsonResponse
    {
        abort_unless($maintenance->canBeManagedBy(auth()->id()), 403, 'Solo el personal asignado o quien asigna mantenimientos puede atender esta solicitud.');

        if ($maintenance->isClosed()) {
            throw ValidationException::withMessages(['status' => 'La solicitud está cerrada: solo se puede consultar.']);
        }

        $tool = $maintenance->tool;
        $closing = in_array($request->input('status'), ToolMaintenance::CLOSED_STATUSES, true);

        // Estado de la herramienta: al cerrar ya no puede quedar "En mantenimiento"
        $toolStates = $closing
            ? [Tool::STATUS_AVAILABLE, Tool::STATUS_FAIL]
            : [Tool::STATUS_AVAILABLE, Tool::STATUS_FAIL, Tool::STATUS_MAINTENANCE];
        if (! $closing && $tool->status === Tool::STATUS_IN_USE) {
            $toolStates[] = Tool::STATUS_IN_USE;
        }

        // Ubicación: Laboratorio ↔ Rack Rojo; Base VES cuando queda Disponible
        $locations = [$tool->location, Tool::LOCATION_LAB, Tool::LOCATION_RACK];
        if ($request->input('tool_state') === Tool::STATUS_AVAILABLE) {
            $locations[] = Tool::LOCATION_BASE;
        }

        // Regresar a la unidad de la que salió: solo al cerrar como Reparado,
        // si la unidad sigue en Ubicaciones y la herramienta no está ya en una unidad.
        $returnUnit = $request->input('status') === ToolMaintenance::STATUS_REPAIRED && ! $tool->toolroom_unit_id
            ? $maintenance->originUnit()->with('vehicleUnit')->first()
            : null;
        if ($returnUnit) {
            $locations[] = $returnUnit->name;
            if ($request->input('location') === $returnUnit->name) {
                $toolStates[] = Tool::STATUS_IN_USE;   // regresa a la unidad = En uso
            }
        }
        $returning = $returnUnit && $request->input('location') === $returnUnit->name;

        $data = $request->validate([
            'status' => ['required', Rule::in(array_merge(ToolMaintenance::MANAGE_STATUSES, [$maintenance->status]))],
            'close_date' => [Rule::requiredIf($closing), 'nullable', 'date',
                'after_or_equal:' . $maintenance->request_date->toDateString(), 'before_or_equal:today'],
            'tool_state' => ['required', Rule::in($toolStates)],
            'location' => ['required', 'string', Rule::in(array_unique($locations))],
            'hold_reason' => [Rule::requiredIf($request->input('status') === ToolMaintenance::STATUS_ON_HOLD
                && $maintenance->status !== ToolMaintenance::STATUS_ON_HOLD), 'nullable', 'string', 'max:300'],
            'report' => ['nullable', 'file', 'mimes:pdf', 'max:10240'],
            'evidence' => ['nullable', 'file', 'mimes:pdf', 'max:20480'],
            'assigned_to' => ['nullable', 'integer'],
            // Reemplazar el reporte de falla (Excel o PDF; solo solicitudes abiertas que lo tienen)
            'failure_report' => ['nullable', 'file', 'extensions:xlsx,xls,pdf', 'max:10240'],
        ], [
            'close_date.required' => 'Indica la fecha de cierre.',
            'close_date.after_or_equal' => 'La fecha de cierre no puede ser anterior a la de solicitud.',
            'close_date.before_or_equal' => 'La fecha de cierre no puede ser futura.',
            'hold_reason.required' => 'Escribe el motivo de la espera.',
            'tool_state.in' => 'Ese estado de la herramienta no aplica aquí.',
            'location.in' => 'Ubicación no válida.',
            'report.mimes' => 'El archivo debe ser PDF.',
            'report.max' => 'El PDF pesa más de 10 MB.',
            'failure_report.extensions' => 'El reporte de falla debe ser Excel (.xlsx o .xls) o PDF.',
            'failure_report.max' => 'El reporte de falla pesa más de 10 MB.',
            'failure_report.uploaded' => 'El reporte de falla no se pudo subir: el servidor rechazó el archivo por su tamaño.',
            'report.uploaded' => 'El PDF no se pudo subir: el servidor rechazó el archivo por su tamaño (revisa upload_max_filesize de PHP).',
            'evidence.mimes' => 'Las evidencias deben ser un PDF.',
            'evidence.max' => 'El PDF de evidencias pesa más de 20 MB.',
            'evidence.uploaded' => 'Las evidencias no se pudieron subir: el servidor rechazó el archivo por su tamaño.',
        ]);

        // Cambio de responsable: solo quien tiene permiso de asignar mantenimientos,
        // y solo a alguien con permiso de atender mantenimientos.
        $newAssignee = null;
        if (! empty($data['assigned_to']) && (int) $data['assigned_to'] !== (int) $maintenance->assigned_to) {
            abort_unless(PermissionHelper::hasDirectPermission('asignar_mantenimientos_toolroom'), 403,
                'Solo quien tiene permiso de asignar mantenimientos puede cambiar al responsable.');

            $newAssignee = User::query()
                ->whereKey($data['assigned_to'])
                ->whereHas('directPermissions', fn ($query) => $query->where('name', 'atender_mantenimientos_toolroom'))
                ->first(['id', 'name']);
            if (! $newAssignee) {
                throw ValidationException::withMessages(['assigned_to' => 'Esa persona no tiene permiso para atender mantenimientos.']);
            }
        }

        $status = $data['status'];
        // Reemplazar el reporte de falla: solo si la solicitud tiene uno (abierta: ya se validó arriba)
        $replacingFailure = $request->hasFile('failure_report');
        if ($replacingFailure && ! $maintenance->failure_report_path && $maintenance->origin_kind !== 'failure') {
            throw ValidationException::withMessages(['failure_report' => 'Esta solicitud no es un reporte de falla.']);
        }

        $changes = $status !== $maintenance->status
            || $newAssignee
            || $replacingFailure
            || $request->hasFile('report')
            || $request->hasFile('evidence')
            || $data['tool_state'] !== $tool->status
            || $data['location'] !== $tool->location;
        if (! $changes) {
            throw ValidationException::withMessages(['status' => 'No hay cambios para guardar.']);
        }

        if ($returning && $data['tool_state'] !== Tool::STATUS_IN_USE) {
            throw ValidationException::withMessages(['tool_state' => 'Al regresar a la unidad la herramienta queda En uso.']);
        }

        DB::transaction(function () use ($request, $maintenance, $tool, $data, $status, $closing, $newAssignee, $returnUnit, $returning, $replacingFailure) {
            $date = $closing ? $data['close_date'] : now()->toDateString();

            // Reporte de falla reemplazado: el anterior NO se borra (queda en la bitácora para consulta)
            if ($replacingFailure) {
                $upload = $request->file('failure_report');
                $before = $maintenance->failure_report_name;
                $path = ToolRoomFiles::store($upload, ToolRoomFiles::failureReportFolder($maintenance->folio, $upload), 'reporte-falla');
                $name = $upload->getClientOriginalName();
                $maintenance->log(ToolMaintenanceLog::KIND_MOVEMENT,
                    $before ? "Reporte de falla reemplazado: {$before} → {$name}" : "Reporte de falla adjunto: {$name}",
                    ['file_path' => $path, 'file_name' => $name]);
                $maintenance->fill(['failure_report_path' => $path, 'failure_report_name' => $name]);
            }

            // Responsable (queda en la bitácora con quién hizo el cambio)
            if ($newAssignee) {
                $before = $maintenance->assignee?->name ?? 'sin asignar';
                $maintenance->log(ToolMaintenanceLog::KIND_MOVEMENT, "Responsable: {$before} → {$newAssignee->name}");
                $maintenance->assigned_to = $newAssignee->id;
            }

            // PDF del mantenimiento
            $file = null;
            if ($request->hasFile('report')) {
                $upload = $request->file('report');
                $file = [
                    'file_path' => ToolRoomFiles::store($upload, ToolRoomFiles::maintenanceFolder($maintenance->folio), $maintenance->folio),
                    'file_name' => $upload->getClientOriginalName(),
                ];
                $maintenance->fill(['report_path' => $file['file_path'], 'report_name' => $file['file_name']]);
            }

            // PDF de evidencias: el anterior NO se borra (queda en la bitácora para consulta)
            if ($request->hasFile('evidence')) {
                $upload = $request->file('evidence');
                $before = $maintenance->evidence_name;
                $evidence = [
                    'file_path' => ToolRoomFiles::store($upload, ToolRoomFiles::evidenceFolder($maintenance->folio), $maintenance->folio . '-evidencias'),
                    'file_name' => $upload->getClientOriginalName(),
                ];
                $maintenance->log(ToolMaintenanceLog::KIND_MOVEMENT,
                    $before ? "Evidencias reemplazadas: {$before} → {$evidence['file_name']}" : 'Evidencias del mantenimiento cargadas',
                    $evidence);
                $maintenance->fill(['evidence_path' => $evidence['file_path'], 'evidence_name' => $evidence['file_name']]);
            }

            // Estatus de reparación
            if ($status !== $maintenance->status) {
                $text = $status === ToolMaintenance::STATUS_ON_HOLD
                    ? 'La reparación quedó en pausa. Motivo: ' . trim($data['hold_reason'])
                    : null;
                $maintenance->log(ToolMaintenanceLog::KIND_STATUS, $text, array_merge(
                    ['status' => $status, 'logged_at' => $date],
                    $file ?? []
                ));
            } elseif ($file) {
                $maintenance->log(ToolMaintenanceLog::KIND_MOVEMENT, 'PDF del mantenimiento cargado', $file);
            }

            $maintenance->fill(['status' => $status, 'close_date' => $closing ? $data['close_date'] : null])->save();

            // Estado de la herramienta (lo eligió quien atiende)
            if ($data['tool_state'] !== $tool->status) {
                $maintenance->log(ToolMaintenanceLog::KIND_MOVEMENT, "Estado de la herramienta: {$tool->status} → {$data['tool_state']}", [
                    'logged_at' => $date,
                    'tool_status_after' => $closing ? $data['tool_state'] : null,
                ]);
            } elseif ($closing) {
                $maintenance->log(ToolMaintenanceLog::KIND_MOVEMENT, "Estado de la herramienta: {$tool->status} (sin cambio)", [
                    'logged_at' => $date,
                    'tool_status_after' => $tool->status,
                ]);
            }

            $toolChanges = ['status' => $data['tool_state']];

            // PM2 reparado → se recorre la fecha del último PM2
            if ($status === ToolMaintenance::STATUS_REPAIRED
                && $maintenance->type === ToolMaintenance::TYPE_PREVENTIVE
                && $maintenance->level === 'PM2') {
                $toolChanges['last_pm2'] = $data['close_date'];
                $next = $tool->pm2_months
                    ? ' · siguiente PM2: ' . \Illuminate\Support\Carbon::parse($data['close_date'])->addMonthsNoOverflow($tool->pm2_months)->format('d/m/Y')
                    : '';
                $maintenance->log(ToolMaintenanceLog::KIND_MOVEMENT,
                    'Último PM2 actualizado al ' . \Illuminate\Support\Carbon::parse($data['close_date'])->format('d/m/Y') . $next,
                    ['logged_at' => $date]);
            }

            // Ubicación
            if ($returning) {
                // Regresa a la unidad de la que salió y queda En uso (sin pasar por Ubicaciones)
                $maintenance->log(ToolMaintenanceLog::KIND_MOVEMENT, "Regresó a {$returnUnit->name}: {$tool->location} → {$returnUnit->name}", ['logged_at' => $date]);
                $toolChanges['location'] = $returnUnit->name;
                $toolChanges['toolroom_unit_id'] = $returnUnit->id;
            } elseif ($data['location'] !== $tool->location) {
                $maintenance->log(ToolMaintenanceLog::KIND_MOVEMENT, "Ubicación: {$tool->location} → {$data['location']}");
                $toolChanges['location'] = $data['location'];
                if ($tool->toolroom_unit_id) {
                    // Salió de su unidad durante el seguimiento: se recuerda para poder regresarla
                    if (! $maintenance->origin_unit_id) {
                        $maintenance->update(['origin_unit_id' => $tool->toolroom_unit_id]);
                    }
                    $toolChanges['toolroom_unit_id'] = null;
                }
            }

            $tool->update($toolChanges);
        });

        return response()->json([
            'message' => $closing ? "Solicitud {$maintenance->folio} cerrada como {$status}"
                : ($newAssignee ? "Solicitud {$maintenance->folio} reasignada a {$newAssignee->name}" : 'Cambios guardados'),
            'folio' => $maintenance->folio,
            'status' => $status,
        ]);
    }

    /**
     * "No por ahora" en un aviso de uso: queda revisado (con quién) y no se vuelve a mandar en el ciclo.
     */
    public function dismiss(ToolNotificationItem $item): JsonResponse
    {
        abort_unless(PermissionHelper::hasDirectPermission('crear_mantenimientos_toolroom'), 403, 'No tienes permiso para revisar avisos de mantenimiento.');

        $item->loadMissing('notification');

        if ($item->notification?->kind !== ToolNotification::KIND_WARN) {
            throw ValidationException::withMessages(['item' => 'Solo los avisos de uso se pueden dejar sin mantenimiento.']);
        }
        if (! $item->isPending()) {
            throw ValidationException::withMessages(['item' => 'Ese aviso ya tiene solicitud o ya se revisó.']);
        }

        $item->update(['dismissed_at' => now(), 'dismissed_by' => auth()->id()]);

        return response()->json(['message' => 'Aviso revisado: sin mantenimiento por ahora']);
    }
}
