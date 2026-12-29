@extends('modules.laboratory.toolroom.index')

@push('styles')
    <link rel="stylesheet" href="{{ asset('assets/css/laboratory/toolroom/tool-maintenance.css') }}">
@endpush

@section('content')
<div class="mnt-page is-loading" id="mnt-page"
     data-permissions='@json($permissions ?? [])'
     data-user-name="{{ auth()->user()->name ?? '' }}"
     data-data-url="{{ route('laboratory.toolroom.maintenance.data') }}"
     data-store-url="{{ route('laboratory.toolroom.maintenance.store') }}"
     data-comment-url="{{ route('laboratory.toolroom.maintenance.comment', '__ID__') }}"
     data-open-url="{{ route('laboratory.toolroom.maintenance.open', '__ID__') }}"
     data-status-url="{{ route('laboratory.toolroom.maintenance.status', '__ID__') }}"
     data-dismiss-url="{{ route('laboratory.toolroom.maintenance.dismiss', '__ID__') }}">

    <!-- KPIs por estatus (también filtran la tabla) -->
    <div class="mnt-kpi-grid">
        <button type="button" class="mnt-kpi-card is-total is-active" data-status="all">
            <span class="mnt-kpi-icon"><i class="fas fa-clipboard-list"></i></span>
            <span class="mnt-kpi-text">
                <span class="mnt-kpi-label">Solicitudes</span>
                <span class="mnt-kpi-row">
                    <strong class="mnt-kpi-value">0</strong>
                    <span class="mnt-kpi-detail"></span>
                </span>
            </span>
        </button>
        <button type="button" class="mnt-kpi-card is-new" data-status="Nueva solicitud">
            <span class="mnt-kpi-icon"><i class="fas fa-inbox"></i></span>
            <span class="mnt-kpi-text">
                <span class="mnt-kpi-label">Nueva solicitud</span>
                <span class="mnt-kpi-row">
                    <strong class="mnt-kpi-value">0</strong>
                    <span class="mnt-kpi-detail"></span>
                </span>
            </span>
        </button>
        <button type="button" class="mnt-kpi-card is-review" data-status="En revisión">
            <span class="mnt-kpi-icon"><i class="fas fa-magnifying-glass"></i></span>
            <span class="mnt-kpi-text">
                <span class="mnt-kpi-label">En revisión</span>
                <span class="mnt-kpi-row">
                    <strong class="mnt-kpi-value">0</strong>
                    <span class="mnt-kpi-detail"></span>
                </span>
            </span>
        </button>
        <button type="button" class="mnt-kpi-card is-progress" data-status="En reparación">
            <span class="mnt-kpi-icon"><i class="fas fa-screwdriver-wrench"></i></span>
            <span class="mnt-kpi-text">
                <span class="mnt-kpi-label">En reparación</span>
                <span class="mnt-kpi-row">
                    <strong class="mnt-kpi-value">0</strong>
                    <span class="mnt-kpi-detail"></span>
                </span>
            </span>
        </button>
        <button type="button" class="mnt-kpi-card is-hold" data-status="En espera">
            <span class="mnt-kpi-icon"><i class="fas fa-pause"></i></span>
            <span class="mnt-kpi-text">
                <span class="mnt-kpi-label">En espera</span>
                <span class="mnt-kpi-row">
                    <strong class="mnt-kpi-value">0</strong>
                    <span class="mnt-kpi-detail"></span>
                </span>
            </span>
        </button>
        <button type="button" class="mnt-kpi-card is-done" data-status="Reparado">
            <span class="mnt-kpi-icon"><i class="fas fa-circle-check"></i></span>
            <span class="mnt-kpi-text">
                <span class="mnt-kpi-label">Reparado</span>
                <span class="mnt-kpi-row">
                    <strong class="mnt-kpi-value">0</strong>
                    <span class="mnt-kpi-detail"></span>
                </span>
            </span>
        </button>
        <button type="button" class="mnt-kpi-card is-unrepairable" data-status="Irreparable">
            <span class="mnt-kpi-icon"><i class="fas fa-ban"></i></span>
            <span class="mnt-kpi-text">
                <span class="mnt-kpi-label">Irreparable</span>
                <span class="mnt-kpi-row">
                    <strong class="mnt-kpi-value">0</strong>
                    <span class="mnt-kpi-detail"></span>
                </span>
            </span>
        </button>
        <button type="button" class="mnt-kpi-card is-cancelled" data-status="Cancelado">
            <span class="mnt-kpi-icon"><i class="fas fa-xmark"></i></span>
            <span class="mnt-kpi-text">
                <span class="mnt-kpi-label">Cancelado</span>
                <span class="mnt-kpi-row">
                    <strong class="mnt-kpi-value">0</strong>
                    <span class="mnt-kpi-detail"></span>
                </span>
            </span>
        </button>
    </div>

    <!-- Filtros + acciones -->
    <div class="mnt-toolbar">
        <div class="mnt-filters">
            <div class="mnt-search">
                <i class="fas fa-search"></i>
                <input type="text" id="mnt-search" class="mnt-input" placeholder="Buscar por folio, equipo, serie o técnico...">
            </div>

            <select id="mnt-filter-status" class="mnt-select">
                <option value="all">Todos los estatus</option>
                {{-- Opciones cargadas por JS --}}
            </select>

            <select id="mnt-filter-type" class="mnt-select">
                <option value="all">Todos los tipos</option>
                <option value="Correctivo">Correctivo</option>
                <option value="Preventivo">Preventivo (PM1 y PM2)</option>
                <option value="Preventivo|PM1">Preventivo · PM1</option>
                <option value="Preventivo|PM2">Preventivo · PM2</option>
                <option value="Calibración">Calibración</option>
                <option value="Heat Test">Heat Test</option>
            </select>
        </div>

        <div class="mnt-actions">
            <button type="button" class="mnt-btn mnt-btn-secondary mnt-bell" id="mnt-btn-notifications" title="Notificaciones">
                <i class="fas fa-bell"></i> Notificaciones
                <span class="mnt-bell-count" id="mnt-bell-count" hidden>0</span>
            </button>
            @if (!empty($permissions['create']))
                <button type="button" class="mnt-btn mnt-btn-primary" id="mnt-btn-new">
                    <i class="fas fa-plus"></i> Nueva solicitud
                </button>
            @endif
        </div>
    </div>

    <!-- Tabla + paginador -->
    <div class="mnt-card">
        <div class="mnt-table-wrap">
            <table class="mnt-table">
                <thead>
                    <tr>
                        <th>Folio</th>
                        <th>Equipo</th>
                        <th>Serie</th>
                        <th>Categoría</th>
                        <th>Tipo</th>
                        <th>Fecha solicitud</th>
                        <th>Fecha cierre</th>
                        <th>Creado por</th>
                        <th>Asignado a</th>
                        <th>Estatus</th>
                        <th class="mnt-actions-cell">Acción</th>
                    </tr>
                </thead>
                <tbody id="mnt-table-body">
                    {{-- Renderizado por JS --}}
                </tbody>
            </table>
        </div>

        <div class="mnt-pagination">
            <div class="mnt-page-size">
                <label for="mnt-page-size">Mostrar</label>
                <select id="mnt-page-size" class="mnt-select">
                    <option value="10" selected>10</option>
                    <option value="25">25</option>
                    <option value="50">50</option>
                    <option value="100">100</option>
                </select>
                <span id="mnt-page-info"></span>
            </div>
            <nav class="mnt-pages" id="mnt-pages" aria-label="Paginación">
                {{-- Renderizado por JS --}}
            </nav>
        </div>
    </div>
</div>

<!-- ===================== PANEL LATERAL: NOTIFICACIONES ===================== -->
<div class="mnt-drawer-backdrop" id="mnt-drawer-backdrop"></div>
<aside class="mnt-drawer" id="mnt-drawer" aria-labelledby="mnt-drawer-title" aria-hidden="true">
    <div class="mnt-drawer-header">
        <div class="mnt-drawer-top">
            <div>
                <h3 class="mnt-drawer-title" id="mnt-drawer-title">Notificaciones</h3>
                <p class="mnt-drawer-subtitle" id="mnt-drawer-subtitle"></p>
            </div>
            <button type="button" class="mnt-drawer-close" id="mnt-drawer-close" aria-label="Cerrar">&times;</button>
        </div>

        <div class="mnt-notif-tabs" role="tablist">
            <button type="button" class="mnt-notif-tab is-active" data-kind="all">Todas <span data-count="all">0</span></button>
            <button type="button" class="mnt-notif-tab" data-kind="pm2" title="PM2 programado por tiempo (cada cuántos meses)">PM2 por tiempo <span data-count="pm2">0</span></button>
            <button type="button" class="mnt-notif-tab" data-kind="failure" title="Herramientas que fallaron en un servicio (con reporte PDF)">Reporte de falla <span data-count="failure">0</span></button>
            <button type="button" class="mnt-notif-tab" data-kind="service" title="Herramientas usadas en un servicio sin falla">Por uso <span data-count="service">0</span></button>
            <button type="button" class="mnt-notif-tab" data-kind="param">Parámetros <span data-count="param">0</span></button>
            <button type="button" class="mnt-notif-tab" data-kind="warn" title="Herramientas en amarillo del semáforo de uso">Avisos <span data-count="warn">0</span></button>
        </div>
    </div>

    <div class="mnt-drawer-body" id="mnt-notif-list">
        {{-- Renderizado por JS --}}
    </div>
</aside>

<!-- ===================== MODAL: SOLICITUD (nueva / seguimiento) ===================== -->
<div class="mnt-modal-backdrop" id="mnt-request-modal">
    <div class="mnt-modal mnt-modal-xl" role="dialog" aria-modal="true" aria-labelledby="mnt-request-title">
        <div class="mnt-modal-header">
            <h3 id="mnt-request-title">Nueva solicitud de mantenimiento</h3>
            <button type="button" class="mnt-modal-close" data-modal-close aria-label="Cerrar">&times;</button>
        </div>

        <div class="mnt-split">
            {{-- ── Columna izquierda: campos ── --}}
            <form id="mnt-request-form" class="mnt-split-main">
                <div class="mnt-modal-body">
                    <div class="mnt-form-grid">
                        <h4 class="mnt-form-section"><i class="fas fa-clipboard-list"></i> Datos de la solicitud</h4>

                        {{-- De dónde viene (notificación) --}}
                        <div class="mnt-col-2 mnt-origin" id="mnt-origin" hidden></div>

                        {{-- Reporte de falla manual (sin notificación): lleva su archivo (Excel); el tipo lo elige quien la crea --}}
                        <div class="mnt-col-2 mnt-failure-box" id="mnt-failure-box">
                            <label class="mnt-failure-toggle">
                                <input type="checkbox" id="mnt-is-failure">
                                <span class="mnt-failure-toggle-text">
                                    <strong><i class="fas fa-triangle-exclamation"></i> Es un reporte de falla</strong>
                                    <small>Adjunta el reporte (Excel) y la herramienta se sugiere Con falla. El tipo de mantenimiento lo eliges tú según la falla.</small>
                                </span>
                            </label>
                            <div class="mnt-form-group" id="mnt-failure-file-group" hidden>
                                <label for="mnt-failure-file">Reporte de falla (Excel) *</label>
                                <div class="mnt-dropzone is-compact" data-dropzone>
                                    <input type="file" id="mnt-failure-file" class="mnt-dropzone-input" accept=".xlsx,.xls,.pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,application/pdf">
                                    <div class="mnt-dropzone-empty">
                                        <span class="mnt-dropzone-icon"><i class="fas fa-cloud-arrow-up"></i></span>
                                        <span><strong>Arrastra el reporte aquí</strong> o <span class="mnt-dropzone-link">haz clic para seleccionarlo</span></span>
                                        <small>Excel (.xlsx, .xls) o PDF · máx. 10 MB</small>
                                    </div>
                                    <div class="mnt-dropzone-file" hidden>
                                        <span class="mnt-dropzone-file-icon"><i class="fas fa-file-pdf"></i></span>
                                        <span class="mnt-dropzone-file-info"><strong data-file-name></strong><small data-file-size></small></span>
                                        <button type="button" class="mnt-dropzone-remove" data-file-remove aria-label="Quitar archivo">
                                            <i class="fas fa-xmark"></i>
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div class="mnt-form-group mnt-col-2">
                            <label for="mnt-tool-search">Equipo *</label>
                            {{-- Buscador: nombre, modelo, serie o categoría --}}
                            <div class="mnt-combo" id="mnt-tool-combo">
                                <i class="fas fa-search mnt-combo-icon"></i>
                                <input type="text" id="mnt-tool-search" class="mnt-input" autocomplete="off"
                                       placeholder="Busca por nombre, modelo, serie o categoría"
                                       role="combobox" aria-expanded="false" aria-controls="mnt-tool-list" aria-autocomplete="list">
                                <button type="button" class="mnt-combo-clear" id="mnt-tool-clear" title="Quitar equipo" hidden>
                                    <i class="fas fa-xmark"></i>
                                </button>
                                <input type="hidden" id="mnt-tool">
                                <ul class="mnt-combo-list" id="mnt-tool-list" role="listbox" hidden></ul>
                            </div>
                            <div class="mnt-fixed-field" id="mnt-tool-fixed" hidden></div>
                        </div>

                        <div class="mnt-form-group">
                            <label for="mnt-type">Tipo de mantenimiento *</label>
                            <select id="mnt-type" class="mnt-select" required>
                                {{-- Sin tipo por defecto: en un reporte de falla varía, se elige a mano --}}
                                <option value="" disabled selected>Selecciona el tipo…</option>
                                <option value="Correctivo">Correctivo</option>
                                <option value="Preventivo">Preventivo</option>
                                <option value="Calibración">Calibración</option>
                                <option value="Heat Test">Heat Test</option>
                            </select>
                        </div>

                        <div class="mnt-form-group" id="mnt-level-group" hidden>
                            <label for="mnt-level">Nivel de preventivo *</label>
                            <select id="mnt-level" class="mnt-select">
                                <option value="">Selecciona el nivel…</option>
                                <option value="PM1">PM1</option>
                                <option value="PM2">PM2</option>
                            </select>
                        </div>

                        <div class="mnt-form-group">
                            <label for="mnt-request-date">Fecha de solicitud *</label>
                            <input type="date" id="mnt-request-date" class="mnt-input" required>
                        </div>

                        <div class="mnt-form-group">
                            <label for="mnt-created-by">Creado por</label>
                            {{-- Se llena con el usuario que inicia sesión --}}
                            <input type="text" id="mnt-created-by" class="mnt-input" readonly tabindex="-1">
                        </div>

                        <div class="mnt-form-group">
                            <label for="mnt-assigned-to">Asignado a *</label>
                            <select id="mnt-assigned-to" class="mnt-select" required>
                                {{-- Opciones cargadas por JS: personal de laboratorio --}}
                            </select>
                        </div>

                        <div class="mnt-form-group">
                            <label for="mnt-location">Ubicación de la herramienta *</label>
                            <select id="mnt-location" class="mnt-select" required>
                                {{-- Opciones cargadas por JS según el momento de la solicitud --}}
                            </select>
                            <span class="mnt-hint" id="mnt-location-hint"></span>
                        </div>

                        {{-- Quien crea decide: p. ej. en Base se detecta una falla al probarla --}}
                        <div class="mnt-form-group" id="mnt-tool-state-group">
                            <label for="mnt-tool-state">Estado de la herramienta *</label>
                            <select id="mnt-tool-state" class="mnt-select">
                                {{-- Opciones cargadas por JS: su estado actual o "Con falla" --}}
                            </select>
                            <span class="mnt-hint">Quien atienda la solicitud podrá cambiarlo.</span>
                        </div>

                        <div class="mnt-form-group">
                            <label>Estatus</label>
                            <div class="mnt-fixed-field" id="mnt-status-fixed"></div>
                        </div>

                        <div class="mnt-form-group mnt-col-2">
                            <label for="mnt-notes">Observaciones / falla reportada</label>
                            <textarea id="mnt-notes" class="mnt-textarea" rows="3" placeholder="Detalles técnicos del servicio..."></textarea>
                        </div>
                    </div>
                </div>

                <div class="mnt-modal-footer">
                    <button type="button" class="mnt-btn mnt-btn-secondary" data-modal-close>Cancelar</button>
                    <button type="submit" class="mnt-btn mnt-btn-primary" id="mnt-request-submit">Guardar solicitud</button>
                </div>
            </form>

            {{-- ── Columna derecha: bitácora ── --}}
            <aside class="mnt-log" aria-label="Bitácora">
                <div class="mnt-log-head"><i class="fas fa-clock-rotate-left"></i> Bitácora</div>
                <ul class="mnt-log-list" id="mnt-log-list">
                    {{-- Renderizado por JS --}}
                </ul>
                <div class="mnt-log-comment">
                    <label for="mnt-log-text" class="mnt-hint">Agregar comentario</label>
                    <textarea id="mnt-log-text" class="mnt-textarea" rows="2" maxlength="300" placeholder="Escribe un comentario..."></textarea>
                    <button type="button" class="mnt-btn mnt-btn-secondary" id="mnt-log-add">
                        <i class="fas fa-comment"></i> Comentar
                    </button>
                </div>
            </aside>
        </div>
    </div>
</div>

<!-- ===================== MODAL: SEGUIMIENTO DE UNA SOLICITUD ===================== -->
{{-- Más ancho y de alto fijo: los datos caben sin scroll y solo la bitácora se desplaza --}}
<div class="mnt-modal-backdrop" id="mnt-manage-modal">
    <div class="mnt-modal mnt-modal-manage" role="dialog" aria-modal="true" aria-labelledby="mnt-manage-title">
        <div class="mnt-modal-header">
            <div class="mnt-manage-heading">
                <h3 id="mnt-manage-title">Solicitud</h3>
                <span id="mnt-manage-status"></span>
                <span class="mnt-manage-lock" id="mnt-manage-lock" hidden>
                    <i class="fas fa-lock"></i> Cerrada · solo lectura
                </span>
            </div>
            <button type="button" class="mnt-modal-close" data-modal-close aria-label="Cerrar">&times;</button>
        </div>

        <div class="mnt-manage-body">
            {{-- ── Izquierda: resumen + seguimiento ── --}}
            <form id="mnt-manage-form" class="mnt-manage-main" novalidate>
                <div class="mnt-manage-content">
                    {{-- Resumen (solo lectura) --}}
                    <section class="mnt-summary">
                        <div class="mnt-summary-tool" id="mnt-summary-tool"></div>
                        <dl class="mnt-summary-grid" id="mnt-summary-grid"></dl>
                        <div class="mnt-summary-notes" id="mnt-summary-notes"></div>
                    </section>

                    {{-- Seguimiento (solo solicitudes abiertas) --}}
                    <section class="mnt-manage-section" id="mnt-manage-fields">
                        <h4 class="mnt-form-section"><i class="fas fa-screwdriver-wrench"></i> Seguimiento</h4>

                        <div class="mnt-manage-grid">
                            <div class="mnt-form-group">
                                <label for="mnt-repair-status">Estatus de reparación *</label>
                                <select id="mnt-repair-status" class="mnt-select">
                                    {{-- Opciones cargadas por JS --}}
                                </select>
                            </div>

                            {{-- Lo decide quien atiende (la baja se hace solo en Inventario) --}}
                            <div class="mnt-form-group">
                                <label for="mnt-manage-tool-state">Estado de la herramienta *</label>
                                <select id="mnt-manage-tool-state" class="mnt-select">
                                    {{-- Disponible / Con falla / En mantenimiento --}}
                                </select>
                            </div>

                            <div class="mnt-form-group">
                                <label for="mnt-manage-location">Ubicación de la herramienta *</label>
                                <select id="mnt-manage-location" class="mnt-select">
                                    {{-- Laboratorio / Rack Rojo; Base VES solo al quedar Reparado --}}
                                </select>
                            </div>

                            <div class="mnt-form-group" id="mnt-close-group" hidden>
                                <label for="mnt-close-date">Fecha de cierre *</label>
                                <input type="date" id="mnt-close-date" class="mnt-input">
                            </div>

                            {{-- Cambio de responsable: solo con permiso de asignar mantenimientos --}}
                            @if (!empty($permissions['assign']))
                                <div class="mnt-form-group" id="mnt-reassign-group">
                                    <label for="mnt-manage-assigned"><i class="fas fa-user-gear"></i> Responsable *</label>
                                    <select id="mnt-manage-assigned" class="mnt-select">
                                        {{-- Personal con permiso de atender mantenimientos (cargado por JS) --}}
                                    </select>
                                </div>
                            @endif

                            {{-- Solo con "En espera": abajo, a lo ancho; se guarda en la bitácora al guardar los cambios --}}
                            <div class="mnt-form-group mnt-span-all mnt-hold-group" id="mnt-hold-group" hidden>
                                <label for="mnt-hold-comment"><i class="fas fa-pause"></i> Motivo de la espera *</label>
                                <input type="text" id="mnt-hold-comment" class="mnt-input" maxlength="300"
                                       placeholder="Ej. Esperando refacción, en espera de autorización...">
                            </div>

                            {{-- Reporte de falla: se puede reemplazar mientras la solicitud esté abierta (queda en la bitácora) --}}
                            <div class="mnt-form-group mnt-span-all" id="mnt-failure-manage" hidden>
                                <label for="mnt-failure-replace"><i class="fas fa-triangle-exclamation"></i> Reporte de falla</label>
                                <div class="mnt-failure-current" id="mnt-failure-current"></div>
                                <div class="mnt-dropzone is-compact" data-dropzone>
                                    <input type="file" id="mnt-failure-replace" class="mnt-dropzone-input" accept=".xlsx,.xls,.pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,application/pdf">
                                    <div class="mnt-dropzone-empty">
                                        <span class="mnt-dropzone-icon"><i class="fas fa-cloud-arrow-up"></i></span>
                                        <span><strong>Arrastra el nuevo archivo para reemplazarlo</strong> o <span class="mnt-dropzone-link">haz clic para seleccionarlo</span></span>
                                        <small>Excel (.xlsx, .xls) o PDF · máx. 10 MB</small>
                                    </div>
                                    <div class="mnt-dropzone-file" hidden>
                                        <span class="mnt-dropzone-file-icon"><i class="fas fa-file-pdf"></i></span>
                                        <span class="mnt-dropzone-file-info"><strong data-file-name></strong><small data-file-size></small></span>
                                        <button type="button" class="mnt-dropzone-remove" data-file-remove aria-label="Quitar archivo">
                                            <i class="fas fa-xmark"></i>
                                        </button>
                                    </div>
                                </div>
                                <span class="mnt-hint">El anterior no se borra: queda en la bitácora para consulta.</span>
                            </div>

                            {{-- PDF del mantenimiento y evidencias: lado a lado --}}
                            <div class="mnt-form-group mnt-span-2">
                                <label for="mnt-report"><i class="fas fa-file-pdf"></i> PDF del mantenimiento</label>
                                <div class="mnt-dropzone is-compact" data-dropzone>
                                    <input type="file" id="mnt-report" class="mnt-dropzone-input" accept="application/pdf,.pdf">
                                    <div class="mnt-dropzone-empty">
                                        <span class="mnt-dropzone-icon"><i class="fas fa-cloud-arrow-up"></i></span>
                                        <span><strong>Arrastra el PDF aquí</strong> o <span class="mnt-dropzone-link">haz clic para seleccionarlo</span></span>
                                        <small>Solo PDF · máx. 10 MB</small>
                                    </div>
                                    <div class="mnt-dropzone-file" hidden>
                                        <span class="mnt-dropzone-file-icon"><i class="fas fa-file-pdf"></i></span>
                                        <span class="mnt-dropzone-file-info"><strong data-file-name></strong><small data-file-size></small></span>
                                        <button type="button" class="mnt-dropzone-remove" data-file-remove aria-label="Quitar archivo">
                                            <i class="fas fa-xmark"></i>
                                        </button>
                                    </div>
                                </div>
                                <span class="mnt-hint" id="mnt-report-current"></span>
                            </div>

                            <div class="mnt-form-group mnt-span-2">
                                <label for="mnt-evidence"><i class="fas fa-images"></i> Evidencias (PDF)</label>
                                <div class="mnt-dropzone is-compact" data-dropzone>
                                    <input type="file" id="mnt-evidence" class="mnt-dropzone-input" accept="application/pdf,.pdf">
                                    <div class="mnt-dropzone-empty">
                                        <span class="mnt-dropzone-icon"><i class="fas fa-cloud-arrow-up"></i></span>
                                        <span><strong>Arrastra el PDF aquí</strong> o <span class="mnt-dropzone-link">haz clic para seleccionarlo</span></span>
                                        <small>Fotos del trabajo · máx. 20 MB</small>
                                    </div>
                                    <div class="mnt-dropzone-file" hidden>
                                        <span class="mnt-dropzone-file-icon"><i class="fas fa-file-pdf"></i></span>
                                        <span class="mnt-dropzone-file-info"><strong data-file-name></strong><small data-file-size></small></span>
                                        <button type="button" class="mnt-dropzone-remove" data-file-remove aria-label="Quitar archivo">
                                            <i class="fas fa-xmark"></i>
                                        </button>
                                    </div>
                                </div>
                                <span class="mnt-hint" id="mnt-evidence-current"></span>
                            </div>
                        </div>

                        {{-- Qué le pasa a la herramienta con el estatus elegido --}}
                        <div class="mnt-effect" id="mnt-manage-effect"></div>
                    </section>

                    {{-- Solicitud cerrada --}}
                    <section class="mnt-closed" id="mnt-closed-summary" hidden></section>
                </div>

                <div class="mnt-modal-footer">
                    <button type="button" class="mnt-btn mnt-btn-secondary" data-modal-close id="mnt-manage-cancel">Cancelar</button>
                    <button type="submit" class="mnt-btn mnt-btn-primary" id="mnt-manage-submit">Guardar cambios</button>
                </div>
            </form>

            {{-- ── Derecha: bitácora (lo único que hace scroll) ── --}}
            <aside class="mnt-log" aria-label="Bitácora">
                <div class="mnt-log-head"><i class="fas fa-clock-rotate-left"></i> Bitácora</div>
                <ul class="mnt-log-list" id="mnt-manage-log-list">
                    {{-- Renderizado por JS --}}
                </ul>
                <div class="mnt-log-comment" id="mnt-manage-comment">
                    <label for="mnt-manage-log-text" class="mnt-hint">Agregar comentario</label>
                    <textarea id="mnt-manage-log-text" class="mnt-textarea" rows="2" maxlength="300" placeholder="Escribe un comentario..."></textarea>
                    <button type="button" class="mnt-btn mnt-btn-secondary" id="mnt-manage-log-add">
                        <i class="fas fa-comment"></i> Comentar
                    </button>
                </div>
            </aside>
        </div>
    </div>
</div>
@endsection

@push('scripts')
    <script src="{{ asset('assets/js/laboratory/toolroom/tool-maintenance.js') }}"></script>
@endpush
