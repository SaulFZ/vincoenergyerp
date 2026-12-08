<?php

namespace App\Http\Controllers\Laboratory\ToolRoom;

use App\Http\Controllers\Controller;
use App\Models\Laboratory\ToolRoom\Tool;
use App\Models\Laboratory\ToolRoom\ToolCategory;
use App\Models\Laboratory\ToolRoom\ToolMaintenance;
use Illuminate\Http\JsonResponse;
use Illuminate\View\View;

/**
 * Reportes de Tool Room (tabla dinámica de solicitudes por categoría y mes).
 * Toda la vista se gestiona desde este controlador.
 */
class ToolReportController extends Controller
{
    /**
     * Muestra los reportes de Tool Room.
     */
    public function index(): View
    {
        return view('modules.laboratory.toolroom.reports');
    }

    /**
     * Datos del reporte. El tipo ya viene con su nivel ("Preventivo · PM2")
     * para poder filtrar y agrupar igual que en Mantenimientos.
     */
    public function data(): JsonResponse
    {
        $categories = ToolCategory::query()->orderBy('name')->get(['id', 'name']);
        $tools = Tool::query()->get(['id', 'category_id', 'name', 'serial']);

        $maintenances = ToolMaintenance::query()
            ->orderBy('request_date')
            ->get(['id', 'folio', 'tool_id', 'type', 'level', 'status', 'request_date', 'close_date']);

        return response()->json([
            'categories' => $categories->map(fn (ToolCategory $c) => ['id' => $c->id, 'name' => $c->name])->values(),
            'tools' => $tools->map(fn (Tool $t) => [
                'id' => $t->id,
                'categoryId' => $t->category_id,
                'name' => $t->name,
                'serial' => $t->serial,
            ])->values(),
            'maintenances' => $maintenances->map(fn (ToolMaintenance $m) => [
                'id' => $m->id,
                'folio' => $m->folio,
                'toolId' => $m->tool_id,
                'type' => $m->level ? "{$m->type} · {$m->level}" : $m->type,
                'status' => $m->status,
                'requestDate' => $m->request_date?->toDateString(),
                'closeDate' => $m->close_date?->toDateString(),
            ])->values(),
        ]);
    }
}
