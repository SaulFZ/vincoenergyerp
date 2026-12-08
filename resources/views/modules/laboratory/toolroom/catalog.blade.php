@extends('modules.laboratory.toolroom.index')

@push('styles')
    <link rel="stylesheet" href="{{ asset('assets/css/laboratory/toolroom/catalog.css') }}">
@endpush

@section('content')
    <div class="cat-page is-loading" id="cat-page" data-permissions='@json($permissions ?? [])'
        data-user-name="{{ auth()->user()->name ?? '' }}" data-data-url="{{ route('laboratory.toolroom.catalog.data') }}"
        data-categories-store-url="{{ route('laboratory.toolroom.catalog.categories.store') }}"
        data-tools-store-url="{{ route('laboratory.toolroom.catalog.tools.store') }}"
        data-tools-update-url="{{ route('laboratory.toolroom.catalog.tools.update', '__ID__') }}"
        data-location-url="{{ route('laboratory.toolroom.catalog.tools.location', '__ID__') }}"
        data-certificates-store-url="{{ route('laboratory.toolroom.catalog.certificates.store', '__ID__') }}"
        data-units-store-url="{{ route('laboratory.toolroom.catalog.units.store') }}"
        data-units-destroy-url="{{ route('laboratory.toolroom.catalog.units.destroy', '__ID__') }}">

        {{-- ===================== PANTALLA 1: CATEGORÍAS ===================== --}}
        <section id="cat-view-categories">
            <!-- Indicadores generales -->
            <div class="cat-kpi-grid" id="cat-kpis">
                {{-- Renderizado por JS --}}
            </div>

            <!-- Filtros + acciones -->
            <div class="cat-toolbar">
                <div class="cat-search">
                    <i class="fas fa-search"></i>
                    <input type="text" id="cat-search" class="cat-input"
                        placeholder="Buscar categoría, nombre, modelo o serie...">
                </div>

                <div class="cat-actions">
                    <div class="cat-view-toggle" role="group" aria-label="Vista">
                        <button type="button" class="cat-view-btn is-active" data-view="list" title="Ver en lista">
                            <i class="fas fa-list"></i> Lista
                        </button>
                        <button type="button" class="cat-view-btn" data-view="grid" title="Ver en cuadros">
                            <i class="fas fa-grip"></i> Cuadros
                        </button>
                    </div>
                    <button type="button" class="cat-btn cat-btn-secondary" id="cat-btn-units"
                        title="Herramientas en unidades y cabinas">
                        <i class="fas fa-truck"></i> Ubicaciones
                    </button>
                    <span class="cat-count" id="cat-count"></span>
                    @if (!empty($permissions['catalog']))
                        <button type="button" class="cat-btn cat-btn-primary" id="cat-btn-new">
                            <i class="fas fa-plus"></i> Nueva categoría
                        </button>
                    @endif
                </div>
            </div>

            <!-- Vista en lista (predeterminada) -->
            <div class="cat-card" id="cat-list">
                <div class="cat-table-wrap">
                    <table class="cat-category-table">
                        <thead>
                            <tr>
                                <th>Categoría</th>
                                <th>Descripción</th>
                                <th class="cat-num">Equipos</th>
                                <th>Estado de los equipos</th>
                                <th class="cat-num">Cert. por atender</th>
                                <th></th>
                            </tr>
                        </thead>
                        <tbody id="cat-list-body">
                            {{-- Renderizado por JS --}}
                        </tbody>
                    </table>
                </div>
            </div>

            <!-- Vista en cuadros -->
            <div class="cat-grid" id="cat-grid" hidden>
                {{-- Renderizado por JS --}}
            </div>
        </section>

        {{-- ===================== PANTALLA 2: EQUIPOS ===================== --}}
        <section id="cat-view-tools" hidden>
            <!-- Ruta -->
            <nav class="cat-breadcrumb" aria-label="Ruta">
                <a href="{{ route('laboratory.toolroom.catalog') }}" id="cat-back">Categorías de equipamiento</a>
                <i class="fas fa-chevron-right"></i>
                <span class="cat-breadcrumb-current" id="cat-category-name"></span>
            </nav>
            <p class="cat-category-desc" id="cat-category-desc"></p>

            <!-- Indicadores de la categoría -->
            <div class="cat-kpi-grid" id="cat-tool-kpis">
                {{-- Renderizado por JS --}}
            </div>

            <!-- Filtros + acciones -->
            <div class="cat-toolbar">
                <div class="cat-filters">
                    <div class="cat-search">
                        <i class="fas fa-search"></i>
                        <input type="text" id="cat-tool-search" class="cat-input"
                            placeholder="Buscar nombre, modelo, serie, fabricante...">
                    </div>

                    <select id="cat-filter-status" class="cat-select">
                        <option value="all">Todos los estados</option>
                        {{-- Opciones cargadas por JS --}}
                    </select>

                    <select id="cat-filter-repair" class="cat-select">
                        <option value="all">Todo proceso de reparación</option>
                        <option value="none">Sin proceso</option>
                        {{-- Opciones cargadas por JS --}}
                    </select>


                    <select id="cat-filter-usage" class="cat-select">
                        <option value="all">Todo semáforo de uso</option>
                        <option value="fail">Rojo · llegó al máximo</option>
                        <option value="warn">Amarillo · en aviso</option>
                        <option value="ok">Verde</option>
                        <option value="none">Sin semáforo</option>
                    </select>

                    <select id="cat-filter-cert" class="cat-select">
                        <option value="all">Todos los certificados</option>
                        <option value="valid">Vigente</option>
                        <option value="soon">Por vencer</option>
                        <option value="expired">Vencido</option>
                        <option value="missing">Sin certificado</option>
                        <option value="na">No aplica</option>
                    </select>
                </div>

                <div class="cat-actions">
                    @if (!empty($permissions['catalog']))
                        <button type="button" class="cat-btn cat-btn-primary" id="cat-btn-new-tool">
                            <i class="fas fa-plus"></i> Nuevo equipo
                        </button>
                    @endif
                </div>
            </div>

            <!-- Tabla + paginador -->
            <div class="cat-card">
                <div class="cat-table-wrap">
                    <table class="cat-table">
                        <thead>
                            <tr>
                                <th>Nombre</th>
                                <th>Modelo</th>
                                <th>No. serie</th>
                                <th>Fabricante</th>
                                <th>Descripción</th>
                                <th>Especificación</th>
                                <th>Ubicación</th>
                                <th>Estado</th>
                                <th>Semáforo de uso</th>
                                <th>Proceso de reparación</th>
                                <th>Certificado</th>
                                <th></th>
                            </tr>
                        </thead>
                        <tbody id="cat-tool-body">
                            {{-- Renderizado por JS --}}
                        </tbody>
                    </table>
                </div>

                <div class="cat-pagination">
                    <div class="cat-page-size">
                        <label for="cat-page-size">Mostrar</label>
                        <select id="cat-page-size" class="cat-select">
                            <option value="10" selected>10</option>
                            <option value="25">25</option>
                            <option value="50">50</option>
                            <option value="100">100</option>
                        </select>
                        <span id="cat-page-info"></span>
                    </div>
                    <nav class="cat-pages" id="cat-pages" aria-label="Paginación">
                        {{-- Renderizado por JS --}}
                    </nav>
                </div>
            </div>
        </section>

        {{-- ===================== PANTALLA 3: UBICACIONES (UNIDADES Y CABINAS) ===================== --}}
        <section id="cat-view-units" hidden>
            <nav class="cat-breadcrumb" aria-label="Ruta">
                <a href="{{ route('laboratory.toolroom.catalog') }}" id="cat-units-back">Categorías de equipamiento</a>
                <i class="fas fa-chevron-right"></i>
                <span class="cat-breadcrumb-current">Ubicaciones</span>
            </nav>
            <p class="cat-category-desc">Elige una unidad o cabina para ver y administrar las herramientas que lleva.</p>

            <div class="cat-toolbar">
                <div class="cat-filters">
                    <div class="cat-search">
                        <i class="fas fa-search"></i>
                        <input type="text" id="cat-unit-search" class="cat-input"
                            placeholder="Buscar unidad o herramienta (nombre, modelo, serie)...">
                    </div>
                </div>
                <div class="cat-actions">
                    <span class="cat-count" id="cat-unit-count"></span>
                    @if (!empty($permissions['locations']))
                        <button type="button" class="cat-btn cat-btn-primary" id="cat-btn-unit-add"
                            title="Elegir qué unidades aparecen en Ubicaciones">
                            <i class="fas fa-truck"></i> Agregar unidad
                        </button>
                    @endif
                </div>
            </div>

            {{-- Izquierda: unidades y cabinas · Derecha: herramientas de la unidad elegida --}}
            <div class="cat-units" id="cat-board">
                <nav class="cat-units-nav" id="cat-units-nav" aria-label="Unidades"></nav>
                <section class="cat-unit-panel" id="cat-unit-panel" aria-live="polite"></section>
            </div>
        </section>
    </div>

    <!-- ===================== PANEL LATERAL: DETALLE, PARÁMETROS Y CERTIFICADOS ===================== -->
    <div class="cat-drawer-backdrop" id="cat-drawer-backdrop"></div>
    <aside class="cat-drawer" id="cat-drawer" aria-labelledby="cat-drawer-title" aria-hidden="true">
        <div class="cat-drawer-header">
            <div class="cat-drawer-top">
                <span class="cat-drawer-icon"><i class="fas fa-screwdriver-wrench"></i></span>
                <div class="cat-drawer-heading">
                    <span class="cat-drawer-category" id="cat-drawer-category"></span>
                    <h3 class="cat-drawer-title" id="cat-drawer-title"></h3>
                    <p class="cat-drawer-subtitle" id="cat-drawer-subtitle"></p>
                </div>
                <button type="button" class="cat-drawer-close" id="cat-drawer-close"
                    aria-label="Cerrar">&times;</button>
            </div>

            <!-- Resumen de estados -->
            <div class="cat-drawer-stats">
                <div class="cat-drawer-stat">
                    <span class="cat-drawer-stat-label">Estado</span>
                    <span id="cat-drawer-status"></span>
                </div>
                <div class="cat-drawer-stat">
                    <span class="cat-drawer-stat-label">Reparación</span>
                    <span id="cat-drawer-repair"></span>
                </div>
                <div class="cat-drawer-stat">
                    <span class="cat-drawer-stat-label">Certificado</span>
                    <span id="cat-drawer-cert"></span>
                </div>
            </div>

            <!-- Pestañas -->
            <div class="cat-tabs" role="tablist">
                <button type="button" class="cat-tab is-active" data-tab="info" role="tab">
                    <i class="fas fa-circle-info"></i> Información
                </button>
                <button type="button" class="cat-tab" data-tab="params" role="tab">
                    <i class="fas fa-sliders"></i> Parámetros
                </button>
                <button type="button" class="cat-tab" data-tab="certs" role="tab">
                    <i class="fas fa-certificate"></i> Certificados
                    <span class="cat-tab-count" id="cat-drawer-cert-count">0</span>
                </button>
            </div>
        </div>

        <div class="cat-drawer-body">
            {{-- Pestaña: Información --}}
            <div data-panel="info">
                <section class="cat-section">
                    <div class="cat-section-head">
                        <h4 class="cat-section-title"><i class="fas fa-list-ul"></i> Datos del equipo</h4>
                    </div>
                    <dl class="cat-detail-grid" id="cat-drawer-details">
                        {{-- Renderizado por JS --}}
                    </dl>
                </section>

                <section class="cat-section">
                    <div class="cat-section-head">
                        <h4 class="cat-section-title"><i class="fas fa-book"></i> Manual</h4>
                    </div>
                    <div id="cat-drawer-manual">
                        {{-- Renderizado por JS --}}
                    </div>
                </section>
            </div>

            {{-- Pestaña: Parámetros de mantenimiento --}}
            <div data-panel="params" hidden>
                <section class="cat-section">
                    <div class="cat-section-head">
                        <h4 class="cat-section-title"><i class="fas fa-sliders"></i> Parámetros de mantenimiento</h4>
                        @if (!empty($permissions['catalog']))
                            <button type="button" class="cat-btn cat-btn-secondary" id="cat-params-edit">
                                <i class="fas fa-pen"></i> Editar
                            </button>
                        @endif
                    </div>
                    <p class="cat-param-note">Valores establecidos para el mantenimiento de esta herramienta.</p>
                    <div class="cat-param-grid" id="cat-drawer-params">
                        {{-- Renderizado por JS --}}
                    </div>
                </section>
            </div>

            {{-- Pestaña: Certificados --}}
            <div data-panel="certs" hidden>
                <section class="cat-section">
                    <div class="cat-section-head">
                        <h4 class="cat-section-title"><i class="fas fa-shield-halved"></i> Certificados activos</h4>
                        @if (!empty($permissions['catalog']))
                            <button type="button" class="cat-btn cat-btn-secondary" id="cat-cert-btn-add">
                                <i class="fas fa-plus"></i> Agregar certificado
                            </button>
                        @endif
                    </div>

                    <div id="cat-cert-summary">
                        {{-- Renderizado por JS --}}
                    </div>

                    <form class="cat-cert-form" id="cat-cert-form" hidden>
                        <div class="cat-form-grid">
                            <div class="cat-form-group cat-col-2">
                                <label for="cat-cert-file">Certificado PDF *</label>
                                <div class="cat-dropzone" data-dropzone>
                                    <input type="file" id="cat-cert-file" class="cat-dropzone-input"
                                        accept="application/pdf,.pdf">
                                    <div class="cat-dropzone-empty">
                                        <span class="cat-dropzone-icon"><i class="fas fa-cloud-arrow-up"></i></span>
                                        <strong>Arrastra el certificado aquí</strong>
                                        <span>o <span class="cat-dropzone-link">haz clic para seleccionarlo</span></span>
                                        <small>Solo PDF · máximo 10 MB</small>
                                    </div>
                                    <div class="cat-dropzone-file" hidden>
                                        <span class="cat-dropzone-file-icon"><i class="fas fa-file-pdf"></i></span>
                                        <span class="cat-dropzone-file-info"><strong data-file-name></strong><small
                                                data-file-size></small></span>
                                        <button type="button" class="cat-dropzone-remove" data-file-remove
                                            aria-label="Quitar archivo">
                                            <i class="fas fa-xmark"></i>
                                        </button>
                                    </div>
                                </div>
                            </div>
                            <div class="cat-form-group">
                                <label for="cat-cert-issue">Fecha del certificado *</label>
                                <input type="date" id="cat-cert-issue" class="cat-input" required>
                            </div>
                            <div class="cat-form-group">
                                <label for="cat-cert-expiry">Fecha de vencimiento *</label>
                                <input type="date" id="cat-cert-expiry" class="cat-input" required>
                            </div>
                            <div class="cat-form-group cat-col-2">
                                <label for="cat-cert-notes">Notas</label>
                                <input type="text" id="cat-cert-notes" class="cat-input" maxlength="160"
                                    placeholder="Ej. Laboratorio que certifica, No. de informe...">
                            </div>
                            <div class="cat-form-group cat-col-2">
                                <label for="cat-cert-renews">¿Renueva a un certificado activo?</label>
                                <select id="cat-cert-renews" class="cat-select">
                                    {{-- Opciones cargadas por JS: los certificados activos del equipo --}}
                                </select>
                                <span class="cat-hint">Si lo renueva, el anterior queda en el historial y ya no cuenta. Si
                                    no, los dos quedan activos.</span>
                            </div>
                        </div>
                        <div class="cat-modal-footer">
                            <button type="button" class="cat-btn cat-btn-secondary"
                                id="cat-cert-cancel">Cancelar</button>
                            <button type="submit" class="cat-btn cat-btn-primary">Guardar certificado</button>
                        </div>
                    </form>
                </section>

                <section class="cat-section">
                    <div class="cat-section-head">
                        <h4 class="cat-section-title"><i class="fas fa-clock-rotate-left"></i> Historial</h4>
                    </div>
                    <ul class="cat-timeline" id="cat-cert-history">
                        {{-- Renderizado por JS --}}
                    </ul>
                </section>
            </div>
        </div>

        <div class="cat-drawer-footer">
            <button type="button" class="cat-btn cat-btn-secondary" id="cat-drawer-close-footer">Cerrar</button>
            @if (!empty($permissions['catalog']))
                <button type="button" class="cat-btn cat-btn-primary" id="cat-drawer-edit">
                    <i class="fas fa-pen"></i> Editar equipo
                </button>
            @endif
        </div>
    </aside>

    <!-- ===================== MODAL: NUEVA CATEGORÍA ===================== -->
    <div class="cat-modal-backdrop" id="cat-modal">
        <div class="cat-modal cat-modal-sm" role="dialog" aria-modal="true" aria-labelledby="cat-modal-title">
            <div class="cat-modal-header">
                <h3 id="cat-modal-title">Nueva categoría</h3>
                <button type="button" class="cat-modal-close" data-modal-close aria-label="Cerrar">&times;</button>
            </div>
            <form id="cat-form" class="cat-modal-body">
                <div class="cat-form-grid">
                    <div class="cat-form-group cat-col-2">
                        <label for="cat-name">Nombre *</label>
                        <input type="text" id="cat-name" class="cat-input" maxlength="60" placeholder="Ej. IMPC"
                            required>
                    </div>
                    <div class="cat-form-group cat-col-2">
                        <label for="cat-description">Descripción</label>
                        <textarea id="cat-description" class="cat-textarea" rows="2" maxlength="160"
                            placeholder="Ej. Computadoras de adquisición (CPU)"></textarea>
                    </div>
                    <div class="cat-form-group cat-col-2">
                        <label>Ícono *</label>
                        <div class="cat-icon-picker" id="cat-icon-picker" role="radiogroup"
                            aria-label="Ícono de la categoría">
                            {{-- Opciones cargadas por JS (catálogo de íconos) --}}
                        </div>
                        <span class="cat-hint">Se muestra en la lista, en los cuadros y en el detalle de cada
                            equipo.</span>
                    </div>
                </div>

                <div class="cat-modal-footer">
                    <button type="button" class="cat-btn cat-btn-secondary" data-modal-close>Cancelar</button>
                    <button type="submit" class="cat-btn cat-btn-primary">Guardar</button>
                </div>
            </form>
        </div>
    </div>

    <!-- ===================== MODAL: NUEVO / EDITAR EQUIPO ===================== -->
    <div class="cat-modal-backdrop" id="cat-tool-modal">
        <div class="cat-modal cat-modal-wide" role="dialog" aria-modal="true" aria-labelledby="cat-tool-modal-title">
            <div class="cat-modal-header">
                <h3 id="cat-tool-modal-title">Nuevo equipo</h3>
                <button type="button" class="cat-modal-close" data-modal-close aria-label="Cerrar">&times;</button>
            </div>
            <form id="cat-tool-form" class="cat-modal-body cat-tool-form-wide">
                {{-- Ancho en lugar de largo: dos columnas, cada una con su propio scroll --}}
                <div class="cat-tool-layout">
                    {{-- Izquierda: datos generales + certificación y documentos --}}
                    <div class="cat-tool-col">
                        <div class="cat-form-grid">
                            {{-- ── Datos generales ── --}}
                            <h4 class="cat-form-section" id="cat-section-general"><i class="fas fa-list-ul"></i> Datos
                                generales</h4>

                            <div class="cat-form-group">
                                <label for="cat-tool-name">Nombre *</label>
                                <input type="text" id="cat-tool-name" class="cat-input" maxlength="60"
                                    placeholder="Ej. Generador, Telemetría, Detector" required>
                            </div>

                            <div class="cat-form-group">
                                <label>Categoría</label>
                                <div class="cat-fixed-field" id="cat-tool-category">
                                    {{-- Renderizado por JS: categoría actual (no se puede cambiar) --}}
                                </div>
                            </div>

                            <div class="cat-form-group">
                                <label for="cat-tool-model">Modelo *</label>
                                <input type="text" id="cat-tool-model" class="cat-input" maxlength="60"
                                    placeholder="Ej. 1198.0000" required>
                            </div>

                            <div class="cat-form-group">
                                <label for="cat-tool-serial">No. serie *</label>
                                <input type="text" id="cat-tool-serial" class="cat-input" maxlength="60"
                                    placeholder="Ej. 845203" required>
                            </div>

                            <div class="cat-form-group cat-col-2">
                                <label for="cat-tool-description">Descripción *</label>
                                <input type="text" id="cat-tool-description" class="cat-input" maxlength="160"
                                    placeholder="Ej. DGN GENERADOR 1-11/16" required>
                            </div>

                            <div class="cat-form-group">
                                <label for="cat-tool-spec">Especificación</label>
                                <input type="text" id="cat-tool-spec" class="cat-input" maxlength="60"
                                    placeholder='Ej. 1-11/16"'>
                            </div>

                            <div class="cat-form-group">
                                <label for="cat-tool-location">Ubicación *</label>
                                <select id="cat-tool-location" class="cat-select" required>
                                    {{-- Opciones cargadas por JS: Base VES, Laboratorio, Rack Rojo y las unidades --}}
                                </select>
                            </div>

                            <div class="cat-form-group">
                                <label for="cat-tool-supplier">Fabricante</label>
                                <div class="cat-input-unit cat-combo">
                                    <select id="cat-tool-supplier" class="cat-select">
                                        {{-- Opciones cargadas por JS con los fabricantes ya registrados --}}
                                    </select>
                                    <input type="text" id="cat-tool-supplier-new" class="cat-input" maxlength="60"
                                        placeholder="Escribe el fabricante nuevo" hidden>
                                    <button type="button" class="cat-unit cat-unit-btn" id="cat-supplier-toggle"
                                        title="Agregar un fabricante que no está en la lista">
                                        <i class="fas fa-plus"></i>
                                    </button>
                                </div>
                                <span class="cat-hint" id="cat-supplier-hint">¿No está en la lista? Presiona + para
                                    escribirlo</span>
                            </div>

                            <div class="cat-form-group">
                                <label for="cat-tool-status">Estado *</label>
                                <select id="cat-tool-status" class="cat-select" required>
                                    {{-- Opciones cargadas por JS: Disponible / Dado de baja --}}
                                </select>
                                <span class="cat-hint" id="cat-tool-status-hint" hidden></span>
                            </div>

                            {{-- Solo al dar de baja: queda registrado cuándo, por qué y quién --}}
                            <div class="cat-form-group cat-col-2 cat-out-box" id="cat-out-group" hidden>
                                <div class="cat-out-head"><i class="fas fa-ban"></i> Datos de la baja</div>
                                <div class="cat-out-grid">
                                    <div class="cat-form-group">
                                        <label for="cat-out-date">Fecha de baja *</label>
                                        <input type="date" id="cat-out-date" class="cat-input">
                                    </div>
                                    <div class="cat-form-group">
                                        <label>Dado de baja por</label>
                                        <div class="cat-readonly" id="cat-out-by"></div>
                                    </div>
                                    <div class="cat-form-group cat-col-2">
                                        <label for="cat-out-reason">Motivo *</label>
                                        <input type="text" id="cat-out-reason" class="cat-input" maxlength="200"
                                            placeholder="Ej. Irreparable según MNT-0154, daño en carcasa...">
                                    </div>
                                </div>
                            </div>

                            <div class="cat-form-group">
                                <label>Proceso de reparación</label>
                                <div class="cat-readonly" id="cat-tool-repair">Se actualiza desde Mantenimientos</div>
                            </div>

                            {{-- ── Documentos ── --}}
                            <h4 class="cat-form-section"><i class="fas fa-folder-open"></i> Certificación y documentos
                            </h4>

                            <div class="cat-form-group cat-col-2">
                                <label class="cat-switch-card" for="cat-tool-requires-cert">
                                    <span class="cat-switch-icon"><i class="fas fa-certificate"></i></span>
                                    <span class="cat-switch-text">
                                        <strong>Este equipo requiere certificación</strong>
                                        Si está activo, el equipo lleva control de certificados y su vigencia.
                                    </span>
                                    <span class="cat-switch">
                                        <input type="checkbox" id="cat-tool-requires-cert" checked>
                                        <span class="cat-switch-track"></span>
                                    </span>
                                </label>
                            </div>

                            <div class="cat-form-group cat-col-2">
                                <label for="cat-tool-manual">Manual PDF</label>
                                <div class="cat-dropzone" data-dropzone>
                                    <input type="file" id="cat-tool-manual" class="cat-dropzone-input"
                                        accept="application/pdf,.pdf">
                                    <div class="cat-dropzone-empty">
                                        <span class="cat-dropzone-icon"><i class="fas fa-cloud-arrow-up"></i></span>
                                        <strong>Arrastra el manual aquí</strong>
                                        <span>o <span class="cat-dropzone-link">haz clic para seleccionarlo</span></span>
                                        <small>Solo PDF · máximo 10 MB</small>
                                    </div>
                                    <div class="cat-dropzone-file" hidden>
                                        <span class="cat-dropzone-file-icon"><i class="fas fa-file-pdf"></i></span>
                                        <span class="cat-dropzone-file-info"><strong data-file-name></strong><small
                                                data-file-size></small></span>
                                        <button type="button" class="cat-dropzone-remove" data-file-remove
                                            aria-label="Quitar archivo">
                                            <i class="fas fa-xmark"></i>
                                        </button>
                                    </div>
                                </div>
                                <span class="cat-hint" id="cat-tool-manual-hint"></span>
                            </div>

                        </div>
                    </div>

                    {{-- Derecha: parámetros de mantenimiento --}}
                    <div class="cat-tool-col">
                        <div class="cat-form-grid">
                            {{-- ── Parámetros de mantenimiento ── --}}
                            <h4 class="cat-form-section" id="cat-section-params"><i class="fas fa-sliders"></i>
                                Parámetros de mantenimiento</h4>

                            <div class="cat-param-rows cat-col-2">
                                {{-- 1. Corridas --}}
                                <div class="cat-param-row">
                                    <div class="cat-param-label">
                                        <span class="cat-param-num">1</span>
                                        <span><strong>Corridas</strong><small>Semáforo: amarillo al llegar al aviso, rojo al
                                                máximo</small></span>
                                    </div>
                                    <div class="cat-param-fields is-3">
                                        <div class="cat-param-field">
                                            <label>Actuales</label>
                                            <div class="cat-readonly" id="cat-param-runs-now"
                                                title="Se suma con los servicios">0 corridas</div>
                                        </div>
                                        <div class="cat-param-field">
                                            <label for="cat-param-runs-warn"><span class="cat-dot is-warn"></span>
                                                Aviso</label>
                                            <input type="number" id="cat-param-runs-warn" class="cat-input"
                                                min="1" step="1" placeholder="Ej. 7">
                                        </div>
                                        <div class="cat-param-field">
                                            <label for="cat-param-runs"><span class="cat-dot is-fail"></span>
                                                Máximo</label>
                                            <input type="number" id="cat-param-runs" class="cat-input" min="1"
                                                step="1" placeholder="Ej. 10">
                                        </div>
                                    </div>
                                </div>

                                {{-- 2. Horas de uso --}}
                                <div class="cat-param-row">
                                    <div class="cat-param-label">
                                        <span class="cat-param-num">2</span>
                                        <span><strong>Horas de uso</strong><small>Generadores y herramientas que se
                                                controlan por horas</small></span>
                                    </div>
                                    <div class="cat-param-fields is-3">
                                        <div class="cat-param-field">
                                            <label>Acumuladas</label>
                                            <div class="cat-readonly" id="cat-param-hours-now"
                                                title="Sumatoria de las horas de los servicios">0 h</div>
                                        </div>
                                        <div class="cat-param-field">
                                            <label for="cat-param-hours-warn"><span class="cat-dot is-warn"></span>
                                                Aviso</label>
                                            <div class="cat-input-unit">
                                                <input type="number" id="cat-param-hours-warn" class="cat-input"
                                                    min="1" step="1" placeholder="Ej. 400">
                                                <span class="cat-unit">h</span>
                                            </div>
                                        </div>
                                        <div class="cat-param-field">
                                            <label for="cat-param-hours-max"><span class="cat-dot is-fail"></span>
                                                Máximo</label>
                                            <div class="cat-input-unit">
                                                <input type="number" id="cat-param-hours-max" class="cat-input"
                                                    min="1" step="1" placeholder="Ej. 500">
                                                <span class="cat-unit">h</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {{-- 3. Tiempo (los dos campos en la misma fila) --}}
                                <div class="cat-param-row">
                                    <div class="cat-param-label">
                                        <span class="cat-param-num">3</span>
                                        <span><strong>Tiempo (PM2)</strong><small>Periodo propio de cada
                                                herramienta</small></span>
                                    </div>
                                    <div class="cat-param-fields">
                                        <div class="cat-param-field">
                                            <label for="cat-param-pm2-months">Cada cuánto</label>
                                            <div class="cat-input-unit">
                                                <input type="number" id="cat-param-pm2-months" class="cat-input"
                                                    min="1" step="1" placeholder="Ej. 3, 6, 12">
                                                <span class="cat-unit">meses</span>
                                            </div>
                                        </div>
                                        <div class="cat-param-field">
                                            <label>Último PM2</label>
                                            <div class="cat-readonly" id="cat-param-pm2"
                                                title="Se actualiza al cerrar un PM2 en Mantenimientos">
                                                Sin registro
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {{-- 4. Temperatura --}}
                                <div class="cat-param-row">
                                    <div class="cat-param-label">
                                        <span class="cat-param-num">4</span>
                                        <span><strong>Temperatura</strong><small>Capacidad máxima de la
                                                herramienta</small></span>
                                    </div>
                                    <div class="cat-param-fields">
                                        <div class="cat-param-field">
                                            <label for="cat-param-temp">Máxima</label>
                                            <div class="cat-input-unit">
                                                <input type="number" id="cat-param-temp" class="cat-input"
                                                    min="0" step="1" placeholder="Ej. 177">
                                                <select id="cat-param-temp-unit" class="cat-select"
                                                    aria-label="Unidad de temperatura">
                                                    <option value="C">°C</option>
                                                    <option value="F">°F</option>
                                                </select>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {{-- 5. H2S --}}
                                <div class="cat-param-row">
                                    <div class="cat-param-label">
                                        <span class="cat-param-num">5</span>
                                        <span><strong>H2S</strong><small>Porcentaje de exposición permitido</small></span>
                                    </div>
                                    <div class="cat-param-fields">
                                        <div class="cat-param-field">
                                            <label for="cat-param-h2s">Permitido</label>
                                            <div class="cat-input-unit">
                                                <input type="number" id="cat-param-h2s" class="cat-input"
                                                    min="0" max="100" step="0.01"
                                                    placeholder="Pendiente por definir">
                                                <span class="cat-unit">%</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {{-- 6. Pesca --}}
                                <div class="cat-param-row">
                                    <div class="cat-param-label">
                                        <span class="cat-param-num">6</span>
                                        <span><strong>Pesca</strong><small>Si la herramienta queda atrapada se va a
                                                mantenimiento PM2 y se genera solicitud</small></span>
                                    </div>
                                    <div class="cat-param-fields">
                                        <div class="cat-param-field">
                                            <label for="cat-param-fishing">Aplica</label>
                                            <select id="cat-param-fishing" class="cat-select">
                                                <option value="">Sin definir</option>
                                                <option value="1">Sí, va a PM2 y se genera solicitud</option>
                                                <option value="0">No aplica</option>
                                            </select>
                                        </div>
                                    </div>
                                </div>

                                {{-- 7. Presión --}}
                                <div class="cat-param-row">
                                    <div class="cat-param-label">
                                        <span class="cat-param-num">7</span>
                                        <span><strong>Presión</strong><small>Capacidad máxima de la
                                                herramienta</small></span>
                                    </div>
                                    <div class="cat-param-fields">
                                        <div class="cat-param-field">
                                            <label for="cat-param-pressure">Máxima</label>
                                            <div class="cat-input-unit">
                                                <input type="number" id="cat-param-pressure" class="cat-input"
                                                    min="0" step="1" placeholder="Ej. 15000">
                                                <span class="cat-unit">psi</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>

                        </div>
                    </div>
                </div>

                <div class="cat-modal-footer">
                    <button type="button" class="cat-btn cat-btn-secondary" data-modal-close>Cancelar</button>
                    <button type="submit" class="cat-btn cat-btn-primary">Guardar equipo</button>
                </div>
            </form>
        </div>
    </div>
    <!-- ===================== MODAL: AGREGAR HERRAMIENTA A UNA UNIDAD ===================== -->
    <div class="cat-modal-backdrop" id="cat-assign-modal">
        <div class="cat-modal" role="dialog" aria-modal="true" aria-labelledby="cat-assign-title">
            <div class="cat-modal-header">
                <h3 id="cat-assign-title">Agregar herramienta</h3>
                <button type="button" class="cat-modal-close" data-modal-close aria-label="Cerrar">&times;</button>
            </div>
            <form id="cat-assign-form" class="cat-modal-body">
                <div class="cat-form-group">
                    <label for="cat-assign-search">Buscar</label>
                    <input type="text" id="cat-assign-search" class="cat-input"
                        placeholder="Nombre, modelo, serie o categoría">
                </div>
                <div class="cat-form-group">
                    <label for="cat-assign-tool">Herramienta *</label>
                    <select id="cat-assign-tool" class="cat-select cat-assign-list" size="9" required>
                        {{-- Opciones cargadas por JS: solo herramientas disponibles --}}
                    </select>
                    <span class="cat-hint">Solo herramientas Disponibles. Si está en otra unidad, se mueve a esta.</span>
                </div>
                <div class="cat-modal-footer">
                    <button type="button" class="cat-btn cat-btn-secondary" data-modal-close>Cancelar</button>
                    <button type="submit" class="cat-btn cat-btn-primary">Agregar a la unidad</button>
                </div>
            </form>
        </div>
    </div>

    <!-- ===================== MODAL: AGREGAR UNIDAD A UBICACIONES ===================== -->
    <div class="cat-modal-backdrop" id="cat-unit-add-modal">
        <div class="cat-modal" role="dialog" aria-modal="true" aria-labelledby="cat-unit-add-title">
            <div class="cat-modal-header">
                <h3 id="cat-unit-add-title">Agregar unidad a Ubicaciones</h3>
                <button type="button" class="cat-modal-close" data-modal-close aria-label="Cerrar">&times;</button>
            </div>
            <form id="cat-unit-add-form" class="cat-modal-body">
                <div class="cat-form-group">
                    <label for="cat-unit-add-search">Buscar</label>
                    <input type="text" id="cat-unit-add-search" class="cat-input"
                        placeholder="Número económico, tipo, marca o placas">
                </div>
                <div class="cat-form-group">
                    <label for="cat-unit-add-select">Unidad *</label>
                    <select id="cat-unit-add-select" class="cat-select cat-assign-list" size="9" required>
                        {{-- Opciones cargadas por JS: unidades vehiculares que aún no están en Ubicaciones --}}
                    </select>
                    <span class="cat-hint">Solo aparecen aquí las unidades que agregues. Puedes quitar una unidad cuando ya
                        no tenga herramientas.</span>
                </div>
                <div class="cat-modal-footer">
                    <button type="button" class="cat-btn cat-btn-secondary" data-modal-close>Cancelar</button>
                    <button type="submit" class="cat-btn cat-btn-primary">Agregar unidad</button>
                </div>
            </form>
        </div>
    </div>

    <!-- Globo flotante con el texto completo -->
    <div class="cat-tooltip" id="cat-tooltip" role="tooltip"></div>
@endsection

@push('scripts')
    <script src="{{ asset('assets/js/laboratory/toolroom/catalog.js') }}"></script>
@endpush
