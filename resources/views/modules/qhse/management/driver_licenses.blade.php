@extends('modules.qhse.management.index')
@push('styles')
    <link href="{{ asset('assets/css/qhse/management/driver_licenses.css') }}" rel="stylesheet">
@endpush



@section('content')
    <div class="lic-page">

        {{-- ═════════════ TARJETAS (fuera de lic-wrap) ═════════════ --}}
        <div class="lc-stats" id="licStats">
            @php
                $cards = [
                    ['key' => 'total',        'status' => '',             'label' => 'Total conductores', 'hint' => 'Personal activo',      'icon' => 'fa-users',              'c' => '#1d4ed8', 'soft' => '#eff6ff'],
                    ['key' => 'vigente',      'status' => 'vigente',      'label' => 'Vigentes',          'hint' => 'Más de 60 días',       'icon' => 'fa-check-circle',       'c' => '#16a34a', 'soft' => '#dcfce7'],
                    ['key' => 'proxima',      'status' => 'proxima',      'label' => 'Próximas a vencer', 'hint' => '31 a 60 días',         'icon' => 'fa-exclamation-triangle','c' => '#d97706', 'soft' => '#fef3c7'],
                    ['key' => 'critica',      'status' => 'critica',      'label' => 'Críticas',          'hint' => '30 días o menos',      'icon' => 'fa-exclamation-circle', 'c' => '#ea580c', 'soft' => '#ffedd5'],
                    ['key' => 'vencida',      'status' => 'vencida',      'label' => 'Vencidas',          'hint' => 'Requieren renovación', 'icon' => 'fa-times-circle',       'c' => '#dc2626', 'soft' => '#fee2e2'],
                    ['key' => 'sin_registro', 'status' => 'sin_registro', 'label' => 'Sin registro',      'hint' => 'Sin fechas capturadas','icon' => 'fa-minus-circle',       'c' => '#64748b', 'soft' => '#f1f5f9'],
                ];
            @endphp

            @foreach ($cards as $card)
                <div class="lc-card {{ $card['status'] === '' ? 'active' : '' }}" role="button" tabindex="0"
                    data-status="{{ $card['status'] }}" data-key="{{ $card['key'] }}"
                    aria-pressed="{{ $card['status'] === '' ? 'true' : 'false' }}"
                    title="{{ $card['label'] }} · {{ $card['hint'] }}"
                    style="--c: {{ $card['c'] }}; --c-soft: {{ $card['soft'] }};">
                    <div class="lc-top">
                        <span class="lc-icon"><i class="fas {{ $card['icon'] }}"></i></span>
                        <span class="lc-label">{{ $card['label'] }}</span>
                        <span class="lc-check"><i class="fas fa-check"></i></span>
                    </div>
                    <span class="lc-value" data-count>{{ $payload['stats'][$card['key']] ?? 0 }}</span>
                    <span class="lc-bar"><span></span></span>
                    <div class="lc-foot"><span>{{ $card['hint'] }}</span><b data-pct></b></div>
                </div>
            @endforeach
        </div>

        {{-- ═════════════ TABLA ═════════════ --}}
        <div class="lic-wrap">
            <div class="lic-header">
                <div class="lic-header-title">
                    <div class="lic-header-icon"><i class="fas fa-id-card-alt"></i></div>
                    <div>
                        <h2>Control de Licencias y Cursos</h2>
                        <p>Gestión de vigencias por conductor</p>
                    </div>
                </div>

                <div class="lic-controls">
                    <div style="display:flex;align-items:center;gap:8px;font-size:.85rem;color:var(--gray-400);">
                        <span>Mostrar</span>
                        <select id="per_page" class="ctrl-select">
                            @foreach ([5, 10, 15, 20, 25, 30, 50, 100] as $n)
                                <option value="{{ $n }}" {{ $perPage == $n ? 'selected' : '' }}>{{ $n }}</option>
                            @endforeach
                        </select>
                    </div>
                    <div class="ctrl-search-wrap">
                        <i class="fas fa-search"></i>
                        <input type="text" id="searchInput" class="ctrl-search" placeholder="Buscar conductor o área..." autocomplete="off">
                    </div>
                    <select id="typeSelect" class="ctrl-select" title="Tipo de credencial">
                        <option value="">Todas las credenciales</option>
                        <option value="driver_license">Lic. Conductor (Ligera)</option>
                        <option value="light_course">Curso Man. Def. (Ligera)</option>
                        <option value="federal_license">Lic. Federal (Pesada)</option>
                        <option value="heavy_course">Curso Man. Def. (Pesada)</option>
                    </select>
                </div>
            </div>

            <div class="filter-bar" id="filterBar">
                <span>Filtros activos:</span>
                <span id="filterChips"></span>
                <button type="button" class="link-clear" id="btnClearFilters">Limpiar todo</button>
            </div>

            <div class="tbl-scroll" id="tblContainer">
                <table class="tbl-licencias" id="tblMain">
                    <thead>
                        <tr>
                            <th>Empleado</th>
                            <th class="th-left">Área</th>
                            <th data-col="driver_license">Lic. Conductor <small>(Ligera)</small></th>
                            <th data-col="light_course">Curso Man. Def. <small>(Ligera)</small></th>
                            <th data-col="federal_license">Lic. Federal <small>(Pesada)</small></th>
                            <th data-col="heavy_course">Curso Man. Def. <small>(Pesada)</small></th>
                            <th>Acciones</th>
                        </tr>
                    </thead>
                    <tbody id="tblBody"></tbody>
                </table>
            </div>

            <div class="tbl-foot">
                <div class="pag-info" id="pagInfo"></div>
                <ul class="pag" id="pagLinks"></ul>
            </div>
        </div>
    </div>
@endsection

@section('modals')
    <div class="modal-lic" id="modalLic">
        <div class="modal-box" role="dialog" aria-modal="true" aria-labelledby="modalTitle">
            <div class="modal-head">
                <div class="modal-head-info">
                    <h3 id="modalTitle">Actualizar Credenciales</h3>
                    <p id="modalSubtitle">Modifica las fechas de vigencia</p>
                </div>
                <button type="button" class="modal-close" id="btnCloseModal" title="Cerrar"><i class="fas fa-times"></i></button>
            </div>

            <div class="changes-summary" id="changesSummary">
                <p class="changes-summary-title"><i class="fas fa-exclamation-triangle"></i> Cambios pendientes de guardar</p>
                <div id="changesDetail"></div>
            </div>

            <form id="formLic">
                @csrf
                <input type="hidden" id="emp_id">

                <div class="modal-grid">
                    <div class="modal-card light-v">
                        <p class="modal-card-title"><i class="fas fa-car"></i> Unidades Ligeras</p>
                        <div class="fg">
                            <label for="f_lic">Vigencia Lic. Conductor</label>
                            <div class="fg-input-wrap">
                                <input type="text" id="f_lic" class="flatpickr-date" placeholder="Seleccionar fecha...">
                                <i class="far fa-calendar-alt"></i>
                            </div>
                            <span class="change-tag" id="tag_f_lic">Campo modificado</span>
                        </div>
                        <div class="fg">
                            <label for="f_curso_lig">Vigencia Curso Man. Defensivo</label>
                            <div class="fg-input-wrap">
                                <input type="text" id="f_curso_lig" class="flatpickr-date" placeholder="Seleccionar fecha...">
                                <i class="far fa-calendar-alt"></i>
                            </div>
                            <span class="change-tag" id="tag_f_curso_lig">Campo modificado</span>
                        </div>
                    </div>

                    <div class="modal-card heavy-v">
                        <p class="modal-card-title"><i class="fas fa-truck"></i> Unidades Pesadas</p>
                        <div class="fg">
                            <label for="f_fed">Vigencia Lic. Federal</label>
                            <div class="fg-input-wrap">
                                <input type="text" id="f_fed" class="flatpickr-date" placeholder="Seleccionar fecha...">
                                <i class="far fa-calendar-alt"></i>
                            </div>
                            <span class="change-tag" id="tag_f_fed">Campo modificado</span>
                        </div>
                        <div class="fg">
                            <label for="f_curso_pes">Vigencia Curso Man. Def. Pesada</label>
                            <div class="fg-input-wrap">
                                <input type="text" id="f_curso_pes" class="flatpickr-date" placeholder="Seleccionar fecha...">
                                <i class="far fa-calendar-alt"></i>
                            </div>
                            <span class="change-tag" id="tag_f_curso_pes">Campo modificado</span>
                        </div>
                    </div>
                </div>

                <div class="modal-foot">
                    <button type="button" class="btn-cancel" id="btnCancel">Cancelar</button>
                    <button type="submit" class="btn-save" id="btnSave" disabled>
                        <i class="fas fa-save"></i> Guardar
                        <span class="save-badge" id="saveBadge" style="display:none">0</span>
                    </button>
                </div>
            </form>
        </div>
    </div>
@endsection

@push('scripts')
    <script src="https://cdn.jsdelivr.net/npm/sweetalert2@11"></script>
    <script src="https://cdn.jsdelivr.net/npm/flatpickr"></script>
    <script src="https://cdn.jsdelivr.net/npm/flatpickr/dist/l10n/es.js"></script>

    <script>
    (() => {
        // ══════════════ CONFIG ══════════════
        const INITIAL    = @json($payload);
        const LIST_URL   = @json(route('management.licenses'));
        const UPDATE_URL = id => `/qhse/management/empleados/${id}/actualizar-licencias`;

        const COLS = ['driver_license', 'light_course', 'federal_license', 'heavy_course'];
        const TYPE_LABELS = {
            driver_license: 'Lic. Conductor', light_course: 'Curso Man. Def. Ligera',
            federal_license: 'Lic. Federal', heavy_course: 'Curso Man. Def. Pesada',
        };
        const STATUS_META = {
            vigente:      { label: 'Vigentes',          color: '#16a34a' },
            proxima:      { label: 'Próximas a vencer', color: '#d97706' },
            critica:      { label: 'Críticas',          color: '#ea580c' },
            vencida:      { label: 'Vencidas',          color: '#dc2626' },
            sin_registro: { label: 'Sin registro',      color: '#64748b' },
        };
        const RANK = { sin_registro: 0, vigente: 1, proxima: 2, critica: 3, vencida: 4 };

        // Campo del modal → llave del registro
        const FIELD_MAP = { f_lic: 'driver_license', f_curso_lig: 'light_course', f_fed: 'federal_license', f_curso_pes: 'heavy_course' };
        const FIELD_LABELS = {
            f_lic: 'Licencia Conductor (Ligera)', f_curso_lig: 'Curso Man. Def. (Ligera)',
            f_fed: 'Licencia Federal (Pesada)',   f_curso_pes: 'Curso Man. Def. (Pesada)',
        };

        // ══════════════ ESTADO ══════════════
        const state = {
            page: INITIAL.pagination.current_page,
            status: '',
            type: '',
        };
        let rowsById = new Map();
        let originals = { f_lic: '', f_curso_lig: '', f_fed: '', f_curso_pes: '' };
        let searchTimer = null;
        let abortCtrl = null;

        const $ = id => document.getElementById(id);
        const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

        // ══════════════ FECHAS / BADGES ══════════════
        function daysUntil(d) {
            const [y, m, day] = d.split('-').map(Number);
            const now = new Date(); now.setHours(0, 0, 0, 0);
            return Math.round((new Date(y, m - 1, day) - now) / 86400000);
        }

        function statusOf(d) {
            if (!d) return 'sin_registro';
            const n = daysUntil(d);
            if (n < 0) return 'vencida';
            if (n <= 30) return 'critica';
            if (n <= 60) return 'proxima';
            return 'vigente';
        }

        function fmtDisplay(raw) {
            if (!raw) return 'Sin fecha';
            const [y, m, d] = raw.split('-');
            return `${d}/${m}/${y}`;
        }

        function badge(d) {
            const st = statusOf(d);
            if (st === 'sin_registro') return '<span class="bdg bdg-none"><i class="fas fa-minus"></i> No registrado</span>';
            const n = daysUntil(d);
            const cfg = {
                vencida: ['bdg-danger', 'fa-times-circle', `Vencida hace ${Math.abs(n)} día${Math.abs(n) === 1 ? '' : 's'}`],
                critica: ['bdg-orange', 'fa-exclamation-circle', n === 0 ? 'Vence hoy' : `Vence en ${n} día${n === 1 ? '' : 's'}`],
                proxima: ['bdg-warn', 'fa-exclamation-triangle', `Vence en ${n} días`],
                vigente: ['bdg-ok', 'fa-check-circle', `Vigente · ${n} días`],
            }[st];
            return `<span class="bdg ${cfg[0]}" data-tip="${cfg[2]}"><i class="fas ${cfg[1]}"></i> ${fmtDisplay(d)}</span>`;
        }

        function worstStatus(row) {
            const cols = state.type ? [state.type] : COLS;
            return cols.map(c => statusOf(row[c])).reduce((a, b) => RANK[b] > RANK[a] ? b : a, 'sin_registro');
        }

        // ══════════════ RENDER: TARJETAS ══════════════
        function animateCount(el, to) {
            const from = parseInt(el.textContent, 10) || 0;
            if (from === to) { el.textContent = to; return; }
            const t0 = performance.now(), dur = 450;
            const step = t => {
                const p = Math.min((t - t0) / dur, 1);
                el.textContent = Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3)));
                if (p < 1) requestAnimationFrame(step);
            };
            requestAnimationFrame(step);
        }

        function renderStats(stats) {
            const total = stats.total || 0;
            document.querySelectorAll('#licStats .lc-card').forEach(card => {
                const key = card.dataset.key;
                const val = stats[key] ?? 0;
                const pct = key === 'total' ? (total ? 100 : 0) : (total ? Math.round(val / total * 100) : 0);
                animateCount(card.querySelector('[data-count]'), val);
                card.querySelector('.lc-bar span').style.width = pct + '%';
                card.querySelector('[data-pct]').textContent = pct + '%';
            });
        }

        function syncFilterUI() {
            document.querySelectorAll('#licStats .lc-card').forEach(card => {
                const on = card.dataset.status === state.status;
                card.classList.toggle('active', on);
                card.setAttribute('aria-pressed', on ? 'true' : 'false');
            });
            $('typeSelect').value = state.type;

            document.querySelectorAll('#tblMain thead th[data-col]').forEach(th =>
                th.classList.toggle('col-focus', !!state.type && th.dataset.col === state.type));

            const chips = [];
            if (state.status) {
                const m = STATUS_META[state.status];
                chips.push(`<span class="lc-chip"><span class="lc-chip-dot" style="background:${m.color}"></span>${m.label}<button type="button" data-clear="status" title="Quitar"><i class="fas fa-times"></i></button></span>`);
            }
            if (state.type) {
                chips.push(`<span class="lc-chip"><i class="fas fa-id-card" style="color:var(--gray-400)"></i>${TYPE_LABELS[state.type]}<button type="button" data-clear="type" title="Quitar"><i class="fas fa-times"></i></button></span>`);
            }
            $('filterChips').innerHTML = chips.join(' ');
            $('filterBar').classList.toggle('visible', chips.length > 0);
        }

        // ══════════════ RENDER: TABLA ══════════════
        function renderSkeleton() {
            const rows = Math.min(parseInt($('per_page').value, 10) || 5, 8);
            $('tblBody').innerHTML = Array.from({ length: rows }).map(() => `
                <tr>
                    <td><div class="emp-cell"><span class="sk sk-avatar"></span><span class="sk" style="width:160px"></span></div></td>
                    <td class="td-left"><span class="sk" style="width:110px;height:22px"></span></td>
                    ${COLS.map(() => '<td><span class="sk" style="width:96px;height:24px"></span></td>').join('')}
                    <td><span class="sk" style="width:100px;height:32px"></span></td>
                </tr>`).join('');
        }

        function areaPill(area) {
            const none = !area || area === 'Sin área';
            return `<span class="area-pill ${none ? 'none' : ''}" title="${esc(area || 'Sin área')}"><i class="fas fa-sitemap"></i><span>${esc(none ? 'Sin área' : area)}</span></span>`;
        }

        function renderRows(data) {
            rowsById = new Map(data.map(e => [String(e.id), e]));
            const tbody = $('tblBody');

            if (!data.length) {
                const filtered = state.status || state.type || $('searchInput').value.trim();
                tbody.innerHTML = `
                    <tr><td colspan="7"><div class="empty-cell">
                        <i class="fas ${filtered ? 'fa-filter' : 'fa-users'}"></i>
                        <p>${filtered ? 'No hay conductores que coincidan con los filtros.' : 'No hay empleados registrados.'}</p>
                    </div></td></tr>`;
                return;
            }

            tbody.innerHTML = data.map(e => {
                const avatar = e.photo
                    ? `<img src="${esc(e.photo)}" alt="" loading="lazy">`
                    : '<i class="fas fa-user-tie"></i>';
                const cells = COLS.map(c => {
                    const cls = state.type ? (c === state.type ? 'col-focus' : 'col-dim') : '';
                    return `<td class="${cls}">${badge(e[c])}</td>`;
                }).join('');
                return `
                    <tr data-worst="${worstStatus(e)}">
                        <td>
                            <div class="emp-cell">
                                <div class="emp-avatar">${avatar}</div>
                                <p class="emp-name">${esc(e.name)}</p>
                            </div>
                        </td>
                        <td class="td-left">${areaPill(e.area)}</td>
                        ${cells}
                        <td><button type="button" class="btn-upd" data-id="${esc(e.id)}"><i class="fas fa-edit"></i> Actualizar</button></td>
                    </tr>`;
            }).join('');
        }

        function renderPag(p) {
            const el = $('pagLinks');
            $('pagInfo').innerHTML = p.total
                ? `Mostrando <b>${p.from}–${p.to}</b> de <b>${p.total}</b> conductores`
                : '';

            const cur = p.current_page, last = p.last_page;
            if (last <= 1) { el.innerHTML = ''; return; }

            const item = (page, label, cls = '') => `<li class="page-item ${cls}"><a class="page-link" data-page="${page}">${label}</a></li>`;
            const dots = '<li class="page-item disabled"><span class="page-link">…</span></li>';

            let s = Math.max(1, cur - 2), e = Math.min(last, cur + 2);
            if (cur <= 3) e = Math.min(last, 5);
            if (cur >= last - 2) s = Math.max(1, last - 4);

            let html = item(cur - 1, '<i class="fas fa-chevron-left"></i>', cur === 1 ? 'disabled' : '');
            if (s > 1) { html += item(1, 1); if (s > 2) html += dots; }
            for (let i = s; i <= e; i++) html += item(i, i, i === cur ? 'active' : '');
            if (e < last) { if (e < last - 1) html += dots; html += item(last, last); }
            html += item(cur + 1, '<i class="fas fa-chevron-right"></i>', cur === last ? 'disabled' : '');

            el.innerHTML = html;
        }

        function renderAll(payload) {
            state.page = payload.pagination.current_page;
            renderStats(payload.stats);
            renderRows(payload.data);
            renderPag(payload.pagination);
            syncFilterUI();
        }

        // ══════════════ FETCH ══════════════
        async function fetchData(page = 1) {
            abortCtrl?.abort();
            abortCtrl = new AbortController();

            const params = new URLSearchParams({
                page,
                per_page: $('per_page').value,
                search: $('searchInput').value.trim(),
            });
            if (state.status) params.set('status', state.status);
            if (state.type) params.set('type', state.type);

            renderSkeleton();
            syncFilterUI();
            $('licStats').classList.add('loading');

            try {
                const res = await fetch(`${LIST_URL}?${params}`, {
                    headers: { 'X-Requested-With': 'XMLHttpRequest', 'Accept': 'application/json' },
                    signal: abortCtrl.signal,
                });
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                renderAll(await res.json());
            } catch (err) {
                if (err.name === 'AbortError') return;
                $('tblBody').innerHTML = `
                    <tr><td colspan="7"><div class="empty-cell">
                        <i class="fas fa-exclamation-triangle" style="color:var(--red)"></i>
                        <p>Error de conexión al cargar datos.</p>
                    </div></td></tr>`;
            } finally {
                $('licStats').classList.remove('loading');
            }
        }

        // ══════════════ EVENTOS: FILTROS ══════════════
        function toggleCard(card) {
            const st = card.dataset.status;
            state.status = (st && st === state.status) ? '' : st; // volver a pulsar = quitar filtro
            fetchData(1);
        }

        $('licStats').addEventListener('click', e => {
            const card = e.target.closest('.lc-card');
            if (card) toggleCard(card);
        });

        $('licStats').addEventListener('keydown', e => {
            const card = e.target.closest('.lc-card');
            if (card && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); toggleCard(card); }
        });

        $('typeSelect').addEventListener('change', e => {
            state.type = e.target.value;
            fetchData(1);
        });

        $('filterChips').addEventListener('click', e => {
            const btn = e.target.closest('[data-clear]');
            if (!btn) return;
            state[btn.dataset.clear] = '';
            fetchData(1);
        });

        $('btnClearFilters').addEventListener('click', () => {
            state.status = ''; state.type = '';
            $('searchInput').value = '';
            fetchData(1);
        });

        $('searchInput').addEventListener('input', () => {
            clearTimeout(searchTimer);
            searchTimer = setTimeout(() => fetchData(1), 380);
        });

        $('per_page').addEventListener('change', () => fetchData(1));

        $('pagLinks').addEventListener('click', e => {
            const a = e.target.closest('.page-link[data-page]');
            if (!a) return;
            const li = a.parentElement;
            if (li.classList.contains('disabled') || li.classList.contains('active')) return;
            fetchData(parseInt(a.dataset.page, 10));
            $('tblContainer').scrollTo({ top: 0, behavior: 'smooth' });
        });

        $('tblBody').addEventListener('click', e => {
            const btn = e.target.closest('.btn-upd');
            if (btn) openModal(rowsById.get(btn.dataset.id));
        });

        // ══════════════ MODAL ══════════════
        function getRawVal(id) {
            const fp = $(id)?._flatpickr;
            return fp && fp.selectedDates[0] ? fp.formatDate(fp.selectedDates[0], 'Y-m-d') : '';
        }

        const changedFields = () => Object.keys(originals).filter(k => getRawVal(k) !== originals[k]);
        const hasChanges = () => changedFields().length > 0;

        function openModal(emp) {
            if (!emp) return;
            $('emp_id').value = emp.id;
            $('modalTitle').textContent = emp.name;
            $('modalSubtitle').textContent = `${emp.area || 'Sin área'} · Modifica las fechas de vigencia`;

            originals = {};
            Object.entries(FIELD_MAP).forEach(([field, key]) => {
                originals[field] = emp[key] || '';
                $(field)._flatpickr?.setDate(emp[key] || null, false);
            });

            resetChangeUI();
            $('modalLic').classList.add('open');
            document.body.style.overflow = 'hidden';
        }

        function forceClose() {
            $('modalLic').classList.remove('open');
            document.body.style.overflow = '';
            Object.keys(FIELD_MAP).forEach(f => $(f)._flatpickr?.clear(false));
            resetChangeUI();
        }

        function requestClose() {
            if (!hasChanges()) return forceClose();
            Swal.fire({
                title: 'Tienes cambios sin guardar',
                text: '¿Seguro que deseas cerrar? Se perderán los cambios.',
                icon: 'warning', showCancelButton: true,
                confirmButtonText: 'Sí, descartar', cancelButtonText: 'Seguir editando',
                confirmButtonColor: '#dc2626', cancelButtonColor: '#1d4ed8',
            }).then(r => { if (r.isConfirmed) forceClose(); });
        }

        function detectChanges() {
            const changed = changedFields();

            Object.keys(originals).forEach(k => {
                const isChanged = changed.includes(k);
                $(k)._flatpickr?.altInput?.classList.toggle('changed', isChanged);
                $('tag_' + k)?.classList.toggle('visible', isChanged);
            });

            $('btnSave').disabled = !changed.length;
            $('saveBadge').style.display = changed.length ? 'inline' : 'none';
            $('saveBadge').textContent = changed.length;
            $('changesSummary').classList.toggle('visible', changed.length > 0);

            $('changesDetail').innerHTML = changed.map(k => `
                <div class="change-item">
                    <i class="fas fa-arrow-right" style="color:var(--gray-400);font-size:.7rem;"></i>
                    <strong>${FIELD_LABELS[k]}:</strong>
                    <span class="old-val">${fmtDisplay(originals[k])}</span>
                    <i class="fas fa-long-arrow-alt-right" style="font-size:.7rem;color:var(--gray-400)"></i>
                    <span class="new-val">${fmtDisplay(getRawVal(k))}</span>
                </div>`).join('');
        }

        function resetChangeUI() {
            Object.keys(FIELD_MAP).forEach(k => {
                $(k)._flatpickr?.altInput?.classList.remove('changed');
                $('tag_' + k)?.classList.remove('visible');
            });
            $('changesSummary').classList.remove('visible');
            $('btnSave').disabled = true;
            $('saveBadge').style.display = 'none';
        }

        $('btnCloseModal').addEventListener('click', requestClose);
        $('btnCancel').addEventListener('click', requestClose);
        $('modalLic').addEventListener('click', e => { if (e.target === $('modalLic')) requestClose(); });
        document.addEventListener('keydown', e => {
            if (e.key === 'Escape' && $('modalLic').classList.contains('open') && !Swal.isVisible()) requestClose();
        });

        // ══════════════ GUARDAR ══════════════
        $('formLic').addEventListener('submit', async e => {
            e.preventDefault();
            if (!hasChanges()) return;

            const id = $('emp_id').value;
            const token = document.querySelector('#formLic input[name="_token"]').value;
            const body = {
                driver_license_expires_at:         getRawVal('f_lic') || null,
                light_defensive_course_expires_at: getRawVal('f_curso_lig') || null,
                federal_license_expires_at:        getRawVal('f_fed') || null,
                heavy_defensive_course_expires_at: getRawVal('f_curso_pes') || null,
            };

            Swal.fire({ title: 'Guardando...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });

            try {
                const res = await fetch(UPDATE_URL(id), {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': token, 'Accept': 'application/json' },
                    body: JSON.stringify(body),
                });
                const result = await res.json().catch(() => ({}));

                if (res.status === 422) {
                    const first = Object.values(result.errors || {})[0];
                    throw new Error(first ? first[0] : 'Datos inválidos.');
                }
                if (!res.ok || !result.success) throw new Error(result.message || `Error HTTP ${res.status}`);

                await Swal.fire({
                    icon: 'success', title: '¡Guardado!', text: 'Las credenciales se actualizaron correctamente.',
                    confirmButtonColor: '#1d4ed8', timer: 2200, timerProgressBar: true,
                });
                forceClose();
                fetchData(state.page);
            } catch (err) {
                Swal.fire({ icon: 'error', title: 'Error', text: err.message, confirmButtonColor: '#dc2626' });
            }
        });

        // ══════════════ INIT ══════════════
        document.addEventListener('DOMContentLoaded', () => {
            flatpickr('.flatpickr-date', {
                dateFormat: 'Y-m-d', altInput: true, altFormat: 'd/m/Y',
                locale: 'es', allowInput: true, disableMobile: true,
                onChange: detectChanges, onClose: detectChanges,
            });
            renderAll(INITIAL);
        });
    })();
    </script>
@endpush
