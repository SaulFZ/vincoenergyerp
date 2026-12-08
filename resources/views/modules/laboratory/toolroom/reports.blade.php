@extends('modules.laboratory.toolroom.index')

@push('styles')
    <link rel="stylesheet" href="{{ asset('assets/css/laboratory/toolroom/reports.css') }}">
@endpush

@section('content')
<div class="rpt-page is-loading" id="rpt-page"
     data-data-url="{{ route('laboratory.toolroom.reports.data') }}">


    <!-- Indicadores (mismo diseño de tarjeta que Mantenimientos y Catálogo) -->
    <div class="rpt-kpi-grid">
        <div class="rpt-kpi-card">
            <span class="rpt-kpi-icon"><i class="fas fa-clipboard-list"></i></span>
            <span class="rpt-kpi-text">
                <span class="rpt-kpi-label">Total de solicitudes</span>
                <span class="rpt-kpi-row">
                    <strong class="rpt-kpi-value" id="rpt-total">0</strong>
                    <span class="rpt-kpi-detail" id="rpt-range"></span>
                </span>
            </span>
        </div>
        <div class="rpt-kpi-card is-open">
            <span class="rpt-kpi-icon"><i class="fas fa-screwdriver-wrench"></i></span>
            <span class="rpt-kpi-text">
                <span class="rpt-kpi-label">En curso</span>
                <span class="rpt-kpi-row">
                    <strong class="rpt-kpi-value" id="rpt-open">0</strong>
                    <span class="rpt-kpi-detail" id="rpt-open-detail"></span>
                </span>
            </span>
        </div>
        <div class="rpt-kpi-card is-time">
            <span class="rpt-kpi-icon"><i class="fas fa-stopwatch"></i></span>
            <span class="rpt-kpi-text">
                <span class="rpt-kpi-label">Tiempo promedio de cierre</span>
                <span class="rpt-kpi-row">
                    <strong class="rpt-kpi-value" id="rpt-avg-days">—</strong>
                    <span class="rpt-kpi-detail" id="rpt-avg-detail"></span>
                </span>
            </span>
        </div>
        <div class="rpt-kpi-card is-cat">
            <span class="rpt-kpi-icon"><i class="fas fa-layer-group"></i></span>
            <span class="rpt-kpi-text">
                <span class="rpt-kpi-label">Categoría con más solicitudes</span>
                <span class="rpt-kpi-row">
                    <strong class="rpt-kpi-value is-text" id="rpt-top-category">—</strong>
                    <span class="rpt-kpi-detail" id="rpt-top-category-count"></span>
                </span>
            </span>
        </div>
        <div class="rpt-kpi-card is-month">
            <span class="rpt-kpi-icon"><i class="fas fa-calendar-days"></i></span>
            <span class="rpt-kpi-text">
                <span class="rpt-kpi-label">Mes con más solicitudes</span>
                <span class="rpt-kpi-row">
                    <strong class="rpt-kpi-value is-text" id="rpt-peak-month">—</strong>
                    <span class="rpt-kpi-detail" id="rpt-peak-month-count"></span>
                </span>
            </span>
        </div>
    </div>

    <!-- Filtros -->
    <div class="rpt-toolbar">
        <div class="rpt-filters">
            <select id="rpt-filter-year" class="rpt-select">
                <option value="all">Todos los años</option>
                {{-- Años cargados por JS --}}
            </select>

            <select id="rpt-filter-status" class="rpt-select">
                <option value="all">Todos los estatus</option>
                <option value="Nueva solicitud">Nueva solicitud</option>
                <option value="En revisión">En revisión</option>
                <option value="En reparación">En reparación</option>
                <option value="En espera">En espera</option>
                <option value="Reparado">Reparado</option>
                <option value="Irreparable">Irreparable</option>
                <option value="Cancelado">Cancelado</option>
            </select>

            <select id="rpt-filter-type" class="rpt-select">
                <option value="all">Todos los tipos</option>
                <option value="Correctivo">Correctivo</option>
                <option value="Preventivo · PM1">Preventivo · PM1</option>
                <option value="Preventivo · PM2">Preventivo · PM2</option>
                <option value="Calibración">Calibración</option>
                <option value="Heat Test">Heat Test</option>
            </select>
        </div>

        <div class="rpt-actions">
            <button type="button" class="rpt-btn rpt-btn-secondary" id="rpt-btn-expand">
                <i class="fas fa-up-right-and-down-left-from-center"></i> Expandir todo
            </button>
            <button type="button" class="rpt-btn rpt-btn-secondary" id="rpt-btn-collapse">
                <i class="fas fa-down-left-and-up-right-to-center"></i> Contraer todo
            </button>
            <button type="button" class="rpt-btn rpt-btn-primary" id="rpt-btn-export">
                <i class="fas fa-file-csv"></i> Exportar CSV
            </button>
        </div>
    </div>

    <!-- Tabla dinámica -->
    <div class="rpt-card rpt-pivot-wrap">
        <table class="rpt-pivot" id="rpt-pivot">
            {{-- Renderizado por JS --}}
        </table>
        <div class="rpt-empty" id="rpt-empty" hidden>
            <i class="fas fa-chart-column"></i>
            No hay solicitudes con estos filtros
        </div>
    </div>
</div>
@endsection

@push('scripts')
    <script src="{{ asset('assets/js/laboratory/toolroom/reports.js') }}"></script>
@endpush
