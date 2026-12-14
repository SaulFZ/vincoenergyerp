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
                <button type="button" class="fp-btn fp-btn--ghost fp-btn--icon-sm" data-open="params" title="Parámetros de mantenimiento">
                    <i class="fas fa-sliders"></i><span>Parámetros</span>
                </button>
                <button type="button" class="fp-btn fp-btn--ghost" data-open="reading">
                    <i class="fas fa-gauge-high"></i><span>Actualizar lectura</span>
                </button>
                <button type="button" class="fp-btn fp-btn--primary" data-open="service">
                    <i class="fas fa-plus"></i><span>Registrar mantenimiento</span>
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
                <div><strong data-kpi="soon">0</strong><span>Próximos</span></div>
            </button>
            <button type="button" class="fp-kpi fp-kpi--late" data-status="late">
                <i class="fas fa-triangle-exclamation"></i>
                <div><strong data-kpi="late">0</strong><span>Vencidos</span></div>
            </button>
            <button type="button" class="fp-kpi fp-kpi--shop" data-status="shop">
                <i class="fas fa-screwdriver-wrench"></i>
                <div><strong data-kpi="shop">0</strong><span>Taller / sin registro</span></div>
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
                <button type="button" data-type="pesada"><i class="fas fa-truck"></i><span>Pesadas</span></button>
                <button type="button" data-type="ligera"><i class="fas fa-car-side"></i><span>Ligeras</span></button>
                <button type="button" data-type="cabina"><i class="fas fa-house-chimney"></i><span>Cabinas</span></button>
            </div>

            <div class="fp-seg fp-seg--view" id="fp-view">
                <button type="button" class="active" data-view="status" title="Estado de la flota">
                    <i class="fas fa-list-check"></i><span>Estado</span>
                </button>
                <button type="button" data-view="calendar" title="Calendario anual">
                    <i class="fas fa-calendar-days"></i><span>Calendario</span>
                </button>
            </div>
        </div>

        {{-- ═════════ VISTA: ESTADO ═════════ --}}
        <div class="fp-card" id="fp-view-status">
            <div class="fp-scroll">
                <table class="fp-table fp-table--status">
                    <thead>
                        <tr>
                            <th>Unidad</th>
                            <th class="col-brand">Marca / Modelo</th>
                            <th class="ta-r">Lectura actual</th>
                            <th>Último preventivo</th>
                            <th>Próximo servicio</th>
                            <th class="col-progress">Avance del ciclo</th>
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
                    <button type="button" class="fp-year__today" id="fp-year-today">Año actual</button>
                </div>
                <div class="fp-legend">
                    <span><i class="fp-dot fp-dot--done"></i> Realizado</span>
                    <span><i class="fp-dot fp-dot--ok"></i> Próximo</span>
                    <span><i class="fp-dot fp-dot--soon"></i> Por vencer</span>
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

    {{-- ═══════════════════════════════════════════════════════════
         MODAL: REGISTRAR MANTENIMIENTO
         ═══════════════════════════════════════════════════════════ --}}
    <div class="fp-modal" id="modal-service" aria-hidden="true">
        <div class="fp-modal__box fp-modal__box--xl" role="dialog" aria-modal="true" aria-labelledby="modal-service-title">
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

            <form id="form-service" class="fp-reg" novalidate>
                <div class="fp-reg__main">

                    {{-- Paso 1 --}}
                    <div class="fp-step">
                        <div class="fp-step__head"><span>1</span> Unidad</div>
                        <div class="fp-picker" data-picker="service"></div>
                    </div>

                    {{-- Paso 2 --}}
                    <div class="fp-step">
                        <div class="fp-step__head"><span>2</span> Datos del servicio</div>

                        <div class="fp-pills" id="svc-type" role="radiogroup" aria-label="Tipo de servicio">
                            <button type="button" class="active" data-value="Preventivo" role="radio" aria-checked="true">
                                <i class="fas fa-shield-halved"></i> Preventivo
                                <small>Reinicia el ciclo</small>
                            </button>
                            <button type="button" data-value="Correctivo" role="radio" aria-checked="false">
                                <i class="fas fa-wrench"></i> Correctivo
                                <small>No reinicia el ciclo</small>
                            </button>
                        </div>

                        <div class="fp-form-grid">
                            <div class="fp-field">
                                <label for="svc-date">Fecha del servicio</label>
                                <input type="date" id="svc-date" class="fp-input" required>
                            </div>
                            <div class="fp-field">
                                <label for="svc-reading">Lectura al servicio</label>
                                <div class="fp-input-group">
                                    <input type="number" id="svc-reading" class="fp-input" min="0" step="1" inputmode="numeric" placeholder="0" required>
                                    <span class="fp-input-group__suffix" data-unit-label>km</span>
                                </div>
                                <small class="fp-hint" data-error-for="svc-reading"></small>
                            </div>
                        </div>

                        <div class="fp-sources" id="svc-sources"></div>

                        <div class="fp-field">
                            <label for="svc-by">Realizó <span class="fp-optional">opcional</span></label>
                            <input type="text" id="svc-by" class="fp-input" placeholder="Mecánico, taller o proveedor">
                        </div>
                    </div>

                    {{-- Paso 3 --}}
                    <div class="fp-step">
                        <div class="fp-step__head"><span>3</span> Evidencia</div>

                        <label class="fp-drop" id="svc-drop" for="svc-file">
                            <input type="file" id="svc-file" accept="application/pdf,.pdf" hidden>
                            <i class="fas fa-file-arrow-up"></i>
                            <span class="fp-drop__text"><b>Formato de mantenimiento (PDF)</b> Arrastra el archivo o haz clic · máx. 10 MB</span>
                        </label>
                        <div class="fp-file" id="svc-file-chip" hidden>
                            <i class="fas fa-file-pdf"></i>
                            <div><strong data-file-name></strong><small data-file-size></small></div>
                            <button type="button" class="fp-icon-btn" id="svc-file-remove" title="Quitar archivo"><i class="fas fa-xmark"></i></button>
                        </div>

                        <div class="fp-field">
                            <label for="svc-notes">Observaciones <span class="fp-optional">opcional</span></label>
                            <textarea id="svc-notes" class="fp-input" rows="2" placeholder="Trabajos realizados, refacciones, etc."></textarea>
                        </div>
                    </div>
                </div>

                {{-- Resumen lateral --}}
                <aside class="fp-reg__side" id="svc-summary"></aside>

                <div class="fp-modal__foot">
                    <button type="button" class="fp-btn fp-btn--cancel" data-close>Cancelar</button>
                    <button type="submit" class="fp-btn fp-btn--primary"><i class="fas fa-floppy-disk"></i> Guardar servicio</button>
                </div>
            </form>
        </div>
    </div>

    {{-- ═══════════════════════════════════════════════════════════
         MODAL: ACTUALIZAR LECTURA
         ═══════════════════════════════════════════════════════════ --}}
    <div class="fp-modal" id="modal-reading" aria-hidden="true">
        <div class="fp-modal__box fp-modal__box--md" role="dialog" aria-modal="true" aria-labelledby="modal-reading-title">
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
                <div class="fp-picker" data-picker="reading"></div>

                <div class="fp-form-grid">
                    <div class="fp-field">
                        <label for="rd-date">Fecha</label>
                        <input type="date" id="rd-date" class="fp-input" required>
                    </div>
                    <div class="fp-field">
                        <label for="rd-reading">Lectura</label>
                        <div class="fp-input-group">
                            <input type="number" id="rd-reading" class="fp-input" min="0" step="1" inputmode="numeric" placeholder="0" required>
                            <span class="fp-input-group__suffix" data-unit-label>km</span>
                        </div>
                        <small class="fp-hint" data-error-for="rd-reading"></small>
                    </div>
                </div>

                <div class="fp-sources" id="rd-sources"></div>

                <div class="fp-alert" id="rd-alert" hidden></div>

                <div class="fp-modal__foot">
                    <button type="button" class="fp-btn fp-btn--cancel" data-close>Cancelar</button>
                    <button type="submit" class="fp-btn fp-btn--primary"><i class="fas fa-floppy-disk"></i> Guardar lectura</button>
                </div>
            </form>
        </div>
    </div>

    {{-- ═══════════════════════════════════════════════════════════
         MODAL: PARÁMETROS DE MANTENIMIENTO
         ═══════════════════════════════════════════════════════════ --}}
    <div class="fp-modal" id="modal-params" aria-hidden="true">
        <div class="fp-modal__box fp-modal__box--md" role="dialog" aria-modal="true" aria-labelledby="modal-params-title">
            <div class="fp-modal__head">
                <div class="fp-modal__title">
                    <span class="fp-modal__icon"><i class="fas fa-sliders"></i></span>
                    <div>
                        <small>Configuración</small>
                        <h3 id="modal-params-title">Parámetros de mantenimiento</h3>
                    </div>
                </div>
                <button type="button" class="fp-modal__close" data-close aria-label="Cerrar"><i class="fas fa-xmark"></i></button>
            </div>

            <form id="form-params" class="fp-modal__body" novalidate>
                <div class="fp-rule-note">
                    <i class="fas fa-circle-info"></i>
                    <span>El servicio vence con <b>lo que ocurra primero</b>: el tiempo o el kilometraje / horas.</span>
                </div>

                <div class="fp-params" id="params-types"></div>

                <div class="fp-step__head fp-step__head--plain">Alertas</div>
                <div class="fp-form-grid">
                    <div class="fp-field">
                        <label for="prm-days">Avisar con anticipación</label>
                        <div class="fp-input-group">
                            <input type="number" id="prm-days" class="fp-input" min="1" max="180" step="1">
                            <span class="fp-input-group__suffix">días</span>
                        </div>
                    </div>
                    <div class="fp-field">
                        <label for="prm-pct">o al alcanzar el</label>
                        <div class="fp-input-group">
                            <input type="number" id="prm-pct" class="fp-input" min="50" max="99" step="1">
                            <span class="fp-input-group__suffix">% del uso</span>
                        </div>
                    </div>
                </div>

                <div class="fp-custom-list" id="params-custom"></div>

                <div class="fp-modal__foot">
                    <button type="button" class="fp-btn fp-btn--cancel" data-close>Cancelar</button>
                    <button type="submit" class="fp-btn fp-btn--primary"><i class="fas fa-floppy-disk"></i> Guardar parámetros</button>
                </div>
            </form>
        </div>
    </div>

    {{-- ═══════════════════════════════════════════════════════════
         MODAL: DETALLE DE UNIDAD
         ═══════════════════════════════════════════════════════════ --}}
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
                    <span>En taller (fuera de operación)</span>
                </label>
                <div class="fp-modal__foot-actions">
                    <button type="button" class="fp-btn fp-btn--ghost" id="dt-reading"><i class="fas fa-gauge-high"></i><span>Actualizar lectura</span></button>
                    <button type="button" class="fp-btn fp-btn--primary" id="dt-service"><i class="fas fa-plus"></i><span>Registrar mantenimiento</span></button>
                </div>
            </div>
        </div>
    </div>
@endsection

@push('scripts')
    <script src="{{ asset('assets/js/operations/fleet/program.js') }}"></script>
@endpush
