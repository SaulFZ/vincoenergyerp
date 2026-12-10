<?php

namespace App\Http\Controllers\Operations\Fleet;

use App\Http\Controllers\Controller;
use Illuminate\View\View;

class FleetController extends Controller
{
    /**
     * Programa de mantenimiento de Unidades y Cabinas.
     */
    public function index()
    {
        return view('modules.operations.fleet.program');
    }
}
