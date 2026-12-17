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
 * Mantenimientos · ALTAS: nueva solicitud (manual o desde una notificación) y comentarios.
 */
class ToolMaintenanceStoreController extends Controller
{
    /**
     * Crea la solicitud. En la bitácora solo queda lo que cambió quien asigna
     * (estado o ubicación de la herramienta); si no cambió nada, solo "Solicitud creada".
     */
    public function store(Request $request): JsonResponse
    {
        abort_unless(PermissionHelper::hasDirectPermission('crear_mantenimientos_toolroom'), 403, 'No tienes permiso para crear solicitudes de mantenimiento.');

        $data = $request->validate([
            'tool_id' => ['required', 'integer', 'exists:toolroom_tools,id'],
            'type' => ['required', Rule::in(ToolMaintenance::TYPES)],
            'level' => ['nullable', 'required_if:type,' . ToolMaintenance::TYPE_PREVENTIVE, Rule::in(ToolMaintenance::LEVELS)],
            'request_date' => ['required', 'date', 'before_or_equal:today'],
            'assigned_to' => ['required', 'integer', 'exists:users,id'],
            'location' => ['required', 'string', 'max:120'],
            'tool_state' => ['required', Rule::in([Tool::STATUS_AVAILABLE, Tool::STATUS_IN_USE, Tool::STATUS_FAIL, Tool::STATUS_MAINTENANCE])],
            'notes' => ['nullable', 'string', 'max:2000'],
            'notification_item_id' => ['nullable', 'integer', 'exists:toolroom_notification_items,id'],
            'comments' => ['nullable', 'array', 'max:20'],
            'comments.*' => ['string', 'max:300'],
            // Reporte de falla manual: se marca y se adjunta el PDF
            'is_failure' => ['nullable', 'boolean'],
            // El reporte de falla es Excel (también se acepta PDF)
            'failure_report' => ['nullable', 'required_if:is_failure,1', 'file', 'extensions:xlsx,xls,pdf', 'max:10240'],
        ], [
            'failure_report.required_if' => 'Adjunta el archivo del reporte de falla (Excel).',
            'failure_report.extensions' => 'El reporte de falla debe ser Excel (.xlsx o .xls) o PDF.',
            'failure_report.max' => 'El reporte de falla pesa más de 10 MB.',
            'failure_report.uploaded' => 'El reporte de falla no se pudo subir: el servidor rechazó el archivo por su tamaño.',
            'level.required_if' => 'Elige el nivel del preventivo (PM1 o PM2).',
            'request_date.before_or_equal' => 'La fecha de solicitud no puede ser futura.',
        ]);

        // Solo se puede asignar a quien tiene el permiso de atender mantenimientos
        $assignable = User::query()
            ->whereKey($data['assigned_to'])
            ->whereHas('directPermissions', fn ($query) => $query->where('name', 'atender_mantenimientos_toolroom'))
            ->exists();
        if (! $assignable) {
            throw ValidationException::withMessages(['assigned_to' => 'Esa persona no tiene permiso para atender mantenimientos.']);
        }

        $tool = Tool::findOrFail($data['tool_id']);
        $item = isset($data['notification_item_id'])
            ? ToolNotificationItem::with('notification')->findOrFail($data['notification_item_id'])
            : null;

        $this->guardTool($tool, $item, $data);

        // Reporte de falla manual (sin notificación). El tipo de mantenimiento NO se fuerza:
        // lo elige quien lo crea (Correctivo, Preventivo PM1/PM2, Calibración...), igual que desde la notificación.
        $manualFailure = ! $item && $request->boolean('is_failure');

        $maintenance = DB::transaction(function () use ($request, $data, $tool, $item, $manualFailure) {
            $notification = $item?->notification;
            $assignee = User::find($data['assigned_to']);
            $origin = $item?->location ?: $tool->location;

            $maintenance = ToolMaintenance::create([
                'folio' => ToolMaintenance::nextFolio(),
                'tool_id' => $tool->id,
                'type' => $data['type'],
                'level' => $data['type'] === ToolMaintenance::TYPE_PREVENTIVE ? $data['level'] : null,
                'status' => ToolMaintenance::STATUS_NEW,
                'request_date' => $data['request_date'],
                'created_by' => auth()->id(),
                'assigned_to' => $assignee?->id,
                'notes' => $data['notes'] ?? null,
                'origin_kind' => $notification?->kind ?? ($manualFailure ? ToolNotification::KIND_FAILURE : 'manual'),
                'notification_id' => $notification?->id,
            ]);

            // Reporte de falla: el de la notificación (mismo archivo) o el que se subió a mano
            $failureFile = null;
            if ($manualFailure) {
                $file = $request->file('failure_report');
                $failureFile = [
                    'path' => ToolRoomFiles::store($file, ToolRoomFiles::failureReportFolder($maintenance->folio, $file), 'reporte-falla'),
                    'name' => $file->getClientOriginalName(),
                ];
            } elseif ($notification?->kind === ToolNotification::KIND_FAILURE && $notification->file_path) {
                $failureFile = ['path' => $notification->file_path, 'name' => $notification->file_name];
            }
            if ($failureFile) {
                $maintenance->update(['failure_report_path' => $failureFile['path'], 'failure_report_name' => $failureFile['name']]);
            }

            // ── Bitácora ──
            $created = $notification
                ? "Solicitud creada desde la notificación: {$notification->title}"
                : ($manualFailure ? 'Reporte de falla creado manualmente' : 'Solicitud creada');
            $maintenance->log(ToolMaintenanceLog::KIND_STATUS, "{$created} y asignada a {$assignee?->name}", [
                'status' => ToolMaintenance::STATUS_NEW,
                'logged_at' => $data['request_date'],
            ]);
            if ($failureFile) {
                $maintenance->log(ToolMaintenanceLog::KIND_MOVEMENT, "Reporte de falla adjunto: {$failureFile['name']}", [
                    'file_path' => $failureFile['path'],
                    'file_name' => $failureFile['name'],
                    'logged_at' => $data['request_date'],
                ]);
            }

            if ($data['tool_state'] !== $tool->status) {
                $maintenance->log(ToolMaintenanceLog::KIND_MOVEMENT, "Estado de la herramienta: {$tool->status} → {$data['tool_state']}");
            }
            if ($data['location'] !== $origin) {
                $maintenance->log(ToolMaintenanceLog::KIND_MOVEMENT, "Ubicación: {$origin} → {$data['location']}");
            }
            foreach ($data['comments'] ?? [] as $comment) {
                if (trim($comment) !== '') {
                    $maintenance->log(ToolMaintenanceLog::KIND_COMMENT, trim($comment));
                }
            }

            // ── Avisos de uso pendientes de esta herramienta: quedan cubiertos ──
            $covered = ToolNotificationItem::query()
                ->where('tool_id', $tool->id)
                ->whereNull('maintenance_id')
                ->whereNull('dismissed_at')
                ->when($item, fn ($query) => $query->whereKeyNot($item->id))
                ->whereHas('notification', fn ($query) => $query->where('kind', ToolNotification::KIND_WARN))
                ->update(['maintenance_id' => $maintenance->id, 'covered' => true]);
            if ($covered) {
                $maintenance->log(ToolMaintenanceLog::KIND_MOVEMENT, 'El aviso de uso de esta herramienta quedó cubierto por esta solicitud');
            }

            $item?->update(['maintenance_id' => $maintenance->id]);

            // ── Herramienta: estado y ubicación que eligió quien asigna ──
            $toolChanges = ['status' => $data['tool_state'], 'location' => $data['location']];
            if ($tool->toolroom_unit_id && $data['location'] !== $tool->location) {
                // Salió de su unidad: se recuerda para poder regresarla al cerrar como Reparado
                $maintenance->update(['origin_unit_id' => $tool->toolroom_unit_id]);
                $toolChanges['toolroom_unit_id'] = null;
            }
            $tool->update($toolChanges);

            return $maintenance;
        });

        return response()->json([
            'message' => "{$maintenance->folio} · {$tool->name} S/N {$tool->serial} · {$tool->status}",
            'folio' => $maintenance->folio,
            'id' => $maintenance->id,
        ], 201);
    }

    /** Comentario en la bitácora (se guarda al momento) */
    public function comment(Request $request, ToolMaintenance $maintenance): JsonResponse
    {
        abort_unless($maintenance->canBeManagedBy(auth()->id()), 403, 'Solo el personal asignado o quien asigna mantenimientos puede atender esta solicitud.');

        $data = $request->validate(['text' => ['required', 'string', 'max:300']]);

        if ($maintenance->isClosed()) {
            throw ValidationException::withMessages(['text' => 'La solicitud está cerrada: solo se puede consultar.']);
        }

        $maintenance->log(ToolMaintenanceLog::KIND_COMMENT, trim($data['text']));

        return response()->json(['message' => 'Comentario agregado'], 201);
    }

    /** Reglas antes de crear: herramienta usable, sin otra solicitud abierta y notificación vigente */
    private function guardTool(Tool $tool, ?ToolNotificationItem $item, array $data): void
    {
        if ($tool->status === Tool::STATUS_OUT) {
            throw ValidationException::withMessages(['tool_id' => 'La herramienta está dada de baja.']);
        }
        if ($tool->status === Tool::STATUS_IN_OPERATION) {
            throw ValidationException::withMessages(['tool_id' => 'La herramienta está en operación (en un servicio).']);
        }
        if ($open = $tool->openMaintenance()) {
            throw ValidationException::withMessages(['tool_id' => "La herramienta ya está en la solicitud {$open->folio}."]);
        }
        if ($data['tool_state'] === Tool::STATUS_IN_USE && $tool->status !== Tool::STATUS_IN_USE) {
            throw ValidationException::withMessages(['tool_state' => 'Solo se puede dejar "En uso" si ya está en una unidad.']);
        }

        // Ubicación: de donde viene (pozo o la actual) o Laboratorio
        $origin = $item?->location ?: $tool->location;
        if (! in_array($data['location'], [$origin, Tool::LOCATION_LAB], true)) {
            throw ValidationException::withMessages(['location' => 'Ubicación no válida para una nueva solicitud.']);
        }

        if ($item) {
            if ($item->tool_id !== $tool->id) {
                throw ValidationException::withMessages(['notification_item_id' => 'La notificación no corresponde a esa herramienta.']);
            }
            if (! $item->isPending()) {
                throw ValidationException::withMessages(['notification_item_id' => 'Esa notificación ya tiene solicitud o se revisó.']);
            }
        }
    }
}
