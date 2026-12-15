<?php

namespace App\Http\Controllers\Systems\Tickets;

use App\Http\Controllers\Controller;
use App\Helpers\PermissionHelper;

class TicketController extends Controller
{
    /** Vista principal: Gestión de Tickets */
    public function index()
    {
        // Variables que usa la vista (filtros, estadísticas y botón Atender).
        // El menú ya no las necesita: el index del módulo revisa el permiso solo.
        $canSeeFiltersAndStats = PermissionHelper::hasDirectPermission('ver_estadisticas_tickets');
        $canAttendTickets = PermissionHelper::hasDirectPermission('atender_tickets');

        return view('modules.systems.tickets.tickets_management', compact(
            'canSeeFiltersAndStats',
            'canAttendTickets'
        ));
    }

    /** Vista de Estadísticas */
    public function stats()
    {
        abort_unless(
            PermissionHelper::hasDirectPermission('ver_estadisticas_tickets'),
            403,
            'Acceso Denegado. No tienes permiso para ver las estadísticas de tickets.'
        );

        return view('modules.systems.tickets.stats');
    }
}
