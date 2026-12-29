<?php

namespace App\Http\Controllers\Laboratory\ToolRoom;

use App\Helpers\PermissionHelper;
use App\Http\Controllers\Controller;
use App\Models\Laboratory\ToolRoom\Tool;
use App\Models\Laboratory\ToolRoom\ToolCategory;
use App\Models\Laboratory\ToolRoom\ToolMaintenance;
use App\Models\Laboratory\ToolRoom\ToolMaintenanceLog;
use App\Models\Laboratory\ToolRoom\ToolNotification;
use App\Models\Auth\User;
use App\Services\Laboratory\ToolRoom\ToolRoomFiles;
use Illuminate\Http\JsonResponse;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Mantenimientos · CONSULTAS: datos de la vista y descarga de PDFs.
 */
class ToolMaintenanceQueryController extends Controller
{
    /** Meses de notificaciones que se muestran en el panel de la campana */
    private const NOTIFICATION_MONTHS = 6;

    /**
     * Todo lo que necesita la vista: herramientas, solicitudes con su bitácora,
     * notificaciones y el personal al que se puede asignar.
     */
    public function data(): JsonResponse
    {
        $categories = ToolCategory::query()->orderBy('name')->get(['id', 'name', 'description', 'icon']);

        $tools = Tool::query()
            ->with('latestMaintenance')
            ->orderBy('name')
            ->orderBy('serial')
            ->get();

        $maintenances = ToolMaintenance::query()
            ->with(['creator:id,name', 'assignee:id,name', 'logs.user:id,name', 'originUnit.vehicleUnit'])
            ->orderByDesc('request_date')
            ->orderByDesc('id')
            ->get();

        $notifications = ToolNotification::query()
            ->with('items')
            ->whereDate('notified_at', '>=', now()->subMonths(self::NOTIFICATION_MONTHS))
            ->orderByDesc('notified_at')
            ->orderByDesc('id')
            ->get();

        // Solo aparece en "Asignado a" quien tiene el permiso de atender mantenimientos
        $technicians = User::query()
            ->active()
            ->whereHas('directPermissions', fn ($query) => $query->where('name', 'atender_mantenimientos_toolroom'))
            ->orderBy('name')
            ->get(['id', 'name']);

        return response()->json([
            'categories' => $categories->map->toFrontend()->values(),
            'tools' => $tools->map->toMaintenance()->values(),
            'maintenances' => $maintenances->map->toFrontend()->values(),
            'notifications' => $notifications->map->toFrontend()->values(),
            'technicians' => $technicians->map(fn (User $user) => ['id' => $user->id, 'name' => $user->name])->values(),
            'currentUserId' => auth()->id(),
            'permissions' => $this->permissions(),
        ]);
    }

    /** PDF del mantenimiento */
    public function report(ToolMaintenance $maintenance): StreamedResponse
    {
        return ToolRoomFiles::response($maintenance->report_path, $maintenance->report_name);
    }

    /** PDF de evidencias del mantenimiento */
    public function evidence(ToolMaintenance $maintenance): StreamedResponse
    {
        return ToolRoomFiles::response($maintenance->evidence_path, $maintenance->evidence_name);
    }

    /** PDF del reporte de falla de la solicitud (el vigente) */
    public function failureReport(ToolMaintenance $maintenance): StreamedResponse
    {
        return ToolRoomFiles::response($maintenance->failure_report_path, $maintenance->failure_report_name);
    }

    /** PDF que quedó en un movimiento de la bitácora (incluye reportes de falla anteriores) */
    public function logFile(ToolMaintenanceLog $log): StreamedResponse
    {
        return ToolRoomFiles::response($log->file_path, $log->file_name);
    }

    /** Reporte de falla de una notificación */
    public function notificationFile(ToolNotification $notification): StreamedResponse
    {
        return ToolRoomFiles::response($notification->file_path, $notification->file_name);
    }

    /** Permisos de Mantenimientos para mostrar u ocultar botones en la vista */
    private function permissions(): array
    {
        $names = PermissionHelper::getDirectPermissions();

        return [
            'attend' => in_array('atender_mantenimientos_toolroom', $names, true),
            'create' => in_array('crear_mantenimientos_toolroom', $names, true),
            'assign' => in_array('asignar_mantenimientos_toolroom', $names, true),
        ];
    }
}
