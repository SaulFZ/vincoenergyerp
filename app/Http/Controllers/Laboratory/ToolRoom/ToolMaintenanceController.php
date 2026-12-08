<?php

namespace App\Http\Controllers\Laboratory\ToolRoom;

use App\Helpers\PermissionHelper;
use App\Http\Controllers\Controller;
use Illuminate\View\View;

class ToolMaintenanceController extends Controller
{
    /**
     * Muestra la vista de mantenimientos de Tool Room.
     * $permissions decide qué botones se pintan (crear solicitud, etc.).
     */
    public function index(): View
    {
        return view('modules.laboratory.toolroom.tool-maintenance', [
            'permissions' => $this->permissions(),
        ]);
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
