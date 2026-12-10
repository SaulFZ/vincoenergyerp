@extends('modules.operations.fleet.index')

@push('styles')
    <link href="{{ asset('assets/css/operations/fleet/program.css') }}" rel="stylesheet">
@endpush

@section('content')
    <section class="fp">

        {{-- ═════════ ENCABEZADO ═════════ --}}
        <div class="fp-head">
            <div class="fp-head__title">
                <span class="fp-head__icon"><i class="fas fa-truck-moving"></i></span>
                <h1>Programa de Mantenimiento</h1>
            </div>
            <div class="fp-head__actions">
                <button type="button" class="fp-btn fp-btn--ghost" data-open="reading">
                    <i class="fas fa-gauge-high"></i> Actualizar lectura
                </button>
                <button type="button" class="fp-btn fp-btn--primary" data-open="service">
                    <i class="fas fa-plus"></i> Registrar mantenimiento
                </button>
            </div>
        </div>

        {{-- ═════════ INDICADORES (clic = filtro) ═════════ --}}
        <div class="fp-kpis" id="fp-kpis">
            <button type="button" class="fp-kpi active" data-status="all">
                <i class="fas fa-layer-group"></i>
                <div><strong data-kpi="all">0</strong><span>Total</span></div>
            </button>
            <button type="button" class="fp-kpi fp-kpi--ok" data-status="ok">
                <i class="fas fa-circle-check"></i>
                <div><strong data-kpi="ok">0</strong><span>Al día</span></div>
            </button>
            <button type="button" class="fp-kpi fp-kpi--soon" data-status="soon">
                <i class="fas fa-clock"></i>
                <div><strong data-kpi="soon">0</strong><span>Próximos (30 días)</span></div>
            </button>
            <button type="button" class="fp-kpi fp-kpi--late" data-status="late">
                <i class="fas fa-triangle-exclamation"></i>
                <div><strong data-kpi="late">0</strong><span>Vencidos</span></div>
            </button>
            <button type="button" class="fp-kpi fp-kpi--shop" data-status="shop">
                <i class="fas fa-screwdriver-wrench"></i>
                <div><strong data-kpi="shop">0</strong><span>En taller / sin registro</span></div>
            </button>
        </div>

        {{-- ═════════ TOOLBAR ═════════ --}}
        <div class="fp-toolbar">
            <div class="fp-search">
                <i class="fas fa-magnifying-glass"></i>
                <input type="search" id="fp-search" placeholder="Buscar no. económico, placas, serie o marca..."
                    autocomplete="off">
            </div>

            <div class="fp-seg" id="fp-type">
                <button type="button" class="active" data-type="all">Todas</button>
                <button type="button" data-type="pesada"><i class="fas fa-truck"></i> Pesadas</button>
                <button type="button" data-type="ligera"><i class="fas fa-car-side"></i> Ligeras</button>
                <button type="button" data-type="cabina"><i class="fas fa-house-chimney"></i> Cabinas</button>
            </div>

            <div class="fp-seg fp-seg--view" id="fp-view">
                <button type="button" class="active" data-view="status" title="Estado de la flota">
                    <i class="fas fa-list-check"></i> Estado
                </button>
                <button type="button" data-view="calendar" title="Calendario anual">
                    <i class="fas fa-calendar-days"></i> Calendario
                </button>
            </div>
        </div>

        {{-- ═════════ VISTA: ESTADO ═════════ --}}
        <div class="fp-card" id="fp-view-status">
            <div class="fp-scroll">
                <table class="fp-table">
                    <thead>
                        <tr>
                            <th>Unidad</th>
                            <th>Marca / Modelo</th>
                            <th>Placas</th>
                            <th class="ta-r">Lectura actual</th>
                            <th>Último servicio</th>
                            <th>Próximo servicio</th>
                            <th class="fp-th-progress">Avance del ciclo</th>
                            <th>Estado</th>
                            <th class="ta-c">Acciones</th>
                        </tr>
                    </thead>
                    <tbody id="fp-status-body"></tbody>
                </table>
            </div>
            <div class="fp-empty" id="fp-empty-status" hidden>
                <i class="fas fa-truck-ramp-box"></i>
                <p>No hay unidades con los filtros aplicados.</p>
            </div>
        </div>

        {{-- ═════════ VISTA: CALENDARIO ═════════ --}}
        <div class="fp-card" id="fp-view-calendar" hidden>
            <div class="fp-cal-head">
                <div class="fp-year">
                    <button type="button" id="fp-year-prev" aria-label="Año anterior"><i class="fas fa-chevron-left"></i></button>
                    <strong id="fp-year-label">2026</strong>
                    <button type="button" id="fp-year-next" aria-label="Año siguiente"><i class="fas fa-chevron-right"></i></button>
                </div>
                <div class="fp-legend">
                    <span><i class="fp-dot fp-dot--done"></i> Realizado</span>
                    <span><i class="fp-dot fp-dot--ok"></i> Próximo programado</span>
                    <span><i class="fp-dot fp-dot--soon"></i> Próximo (≤ 30 días)</span>
                    <span><i class="fp-dot fp-dot--late"></i> Vencido</span>
                    <span><i class="fp-dot fp-dot--proj"></i> Proyectado</span>
                </div>
            </div>
            <div class="fp-scroll">
                <table class="fp-table fp-cal">
                    <thead>
                        <tr id="fp-cal-months"></tr>
                    </thead>
                    <tbody id="fp-cal-body"></tbody>
                </table>
            </div>
            <div class="fp-empty" id="fp-empty-calendar" hidden>
                <i class="fas fa-calendar-xmark"></i>
                <p>No hay unidades con los filtros aplicados.</p>
            </div>
        </div>
    </section>

    {{-- ═════════ MODAL: REGISTRAR MANTENIMIENTO ═════════ --}}
    <div class="fp-modal" id="modal-service" aria-hidden="true">
        <div class="fp-modal__box" role="dialog" aria-modal="true" aria-labelledby="modal-service-title">
            <div class="fp-modal__head">
                <div class="fp-modal__title">
                    <span class="fp-modal__icon"><i class="fas fa-screwdriver-wrench"></i></span>
                    <div>
                        <small>Programa de mantenimiento</small>
                        <h3 id="modal-service-title">Registrar mantenimiento</h3>
                    </div>
                </div>
                <button type="button" class="fp-modal__close" data-close aria-label="Cerrar"><i class="fas fa-xmark"></i></button>
            </div>

            <form id="form-service" class="fp-modal__body" novalidate>
                <div class="fp-form-grid">
                    <div class="fp-field fp-field--full">
                        <label for="svc-unit">Unidad</label>
                        <select id="svc-unit" class="fp-input" data-unit-select required></select>
                    </div>
                    <div class="fp-field">
                        <label for="svc-date">Fecha del servicio</label>
                        <input type="date" id="svc-date" class="fp-input" required>
                    </div>
                    <div class="fp-field">
                        <label for="svc-reading">Lectura al servicio <span class="fp-unit-label" data-unit-label>km</span></label>
                        <input type="number" id="svc-reading" class="fp-input" min="0" step="1" placeholder="0" required>
                        <small class="fp-hint" id="svc-reading-hint"></small>
                    </div>
                    <div class="fp-field">
                        <label for="svc-type">Tipo de servicio</label>
                        <select id="svc-type" class="fp-input">
                            <option value="Preventivo">Preventivo</option>
                            <option value="Correctivo">Correctivo</option>
                        </select>
                    </div>
                    <div class="fp-field">
                        <label for="svc-by">Realizó</label>
                        <input type="text" id="svc-by" class="fp-input" placeholder="Mecánico o proveedor">
                    </div>
                    <div class="fp-field fp-field--full">
                        <label for="svc-notes">Observaciones</label>
                        <textarea id="svc-notes" class="fp-input" rows="2" placeholder="Trabajos realizados, refacciones, etc."></textarea>
                    </div>
                    <div class="fp-field fp-field--full">
                        <label>Formato de mantenimiento <span class="fp-unit-label">PDF</span></label>
                        <label class="fp-drop" id="svc-drop" for="svc-file">
                            <input type="file" id="svc-file" accept="application/pdf,.pdf" hidden>
                            <i class="fas fa-file-arrow-up"></i>
                            <span class="fp-drop__text"><b>Arrastra el PDF aquí</b> o haz clic para seleccionarlo</span>
                            <small>Solo PDF · máximo 10 MB</small>
                        </label>
                        <div class="fp-file" id="svc-file-chip" hidden>
                            <i class="fas fa-file-pdf"></i>
                            <div><strong data-file-name></strong><small data-file-size></small></div>
                            <button type="button" class="fp-icon-btn" id="svc-file-remove" title="Quitar archivo"><i class="fas fa-xmark"></i></button>
                        </div>
                    </div>
                </div>

                <div class="fp-preview" id="svc-preview">
                    <div class="fp-preview__title"><i class="fas fa-rotate"></i> Siguiente servicio (se reprograma automáticamente)</div>
                    <div class="fp-preview__grid">
                        <div><small>Por fecha</small><strong data-pv="date">—</strong></div>
                        <div><small>Por lectura</small><strong data-pv="reading">—</strong></div>
                        <div><small>Estimado por uso</small><strong data-pv="projected">—</strong></div>
                    </div>
                </div>

                <div class="fp-modal__foot">
                    <button type="button" class="fp-btn fp-btn--cancel" data-close>Cancelar</button>
                    <button type="submit" class="fp-btn fp-btn--primary"><i class="fas fa-floppy-disk"></i> Guardar servicio</button>
                </div>
            </form>
        </div>
    </div>

    {{-- ═════════ MODAL: ACTUALIZAR LECTURA ═════════ --}}
    <div class="fp-modal" id="modal-reading" aria-hidden="true">
        <div class="fp-modal__box fp-modal__box--sm" role="dialog" aria-modal="true" aria-labelledby="modal-reading-title">
            <div class="fp-modal__head">
                <div class="fp-modal__title">
                    <span class="fp-modal__icon"><i class="fas fa-gauge-high"></i></span>
                    <div>
                        <small>Odómetro / horómetro</small>
                        <h3 id="modal-reading-title">Actualizar lectura</h3>
                    </div>
                </div>
                <button type="button" class="fp-modal__close" data-close aria-label="Cerrar"><i class="fas fa-xmark"></i></button>
            </div>

            <form id="form-reading" class="fp-modal__body" novalidate>
                <div class="fp-form-grid">
                    <div class="fp-field fp-field--full">
                        <label for="rd-unit">Unidad</label>
                        <select id="rd-unit" class="fp-input" data-unit-select required></select>
                    </div>
                    <div class="fp-field">
                        <label for="rd-date">Fecha</label>
                        <input type="date" id="rd-date" class="fp-input" required>
                    </div>
                    <div class="fp-field">
                        <label for="rd-reading">Lectura <span class="fp-unit-label" data-unit-label>km</span></label>
                        <input type="number" id="rd-reading" class="fp-input" min="0" step="1" placeholder="0" required>
                        <small class="fp-hint" id="rd-reading-hint"></small>
                    </div>
                </div>

                <div class="fp-alert" id="rd-alert" hidden></div>

                <div class="fp-modal__foot">
                    <button type="button" class="fp-btn fp-btn--cancel" data-close>Cancelar</button>
                    <button type="submit" class="fp-btn fp-btn--primary"><i class="fas fa-floppy-disk"></i> Guardar lectura</button>
                </div>
            </form>
        </div>
    </div>

    {{-- ═════════ MODAL: DETALLE DE UNIDAD ═════════ --}}
    <div class="fp-modal" id="modal-detail" aria-hidden="true">
        <div class="fp-modal__box fp-modal__box--lg" role="dialog" aria-modal="true" aria-labelledby="modal-detail-title">
            <div class="fp-modal__head">
                <div class="fp-modal__title">
                    <span class="fp-modal__icon" id="dt-icon"><i class="fas fa-truck"></i></span>
                    <div>
                        <small id="dt-subtitle">Unidad</small>
                        <h3 id="modal-detail-title">—</h3>
                    </div>
                    <span class="fp-badge" id="dt-badge"></span>
                </div>
                <button type="button" class="fp-modal__close" data-close aria-label="Cerrar"><i class="fas fa-xmark"></i></button>
            </div>

            <div class="fp-modal__body" id="dt-body"></div>
            <input type="file" id="dt-file" accept="application/pdf,.pdf" hidden>

            <div class="fp-modal__foot fp-modal__foot--split">
                <label class="fp-switch">
                    <input type="checkbox" id="dt-shop">
                    <span class="fp-switch__track"><span class="fp-switch__thumb"></span></span>
                    <span>Unidad en taller (fuera de operación)</span>
                </label>
                <div class="fp-modal__foot-actions">
                    <button type="button" class="fp-btn fp-btn--ghost" id="dt-reading"><i class="fas fa-gauge-high"></i> Actualizar lectura</button>
                    <button type="button" class="fp-btn fp-btn--primary" id="dt-service"><i class="fas fa-plus"></i> Registrar mantenimiento</button>
                </div>
            </div>
        </div>
    </div>
@endsection

@push('scripts')
    <script src="{{ asset('assets/js/operations/fleet/program.js') }}"></script>
@endpush
