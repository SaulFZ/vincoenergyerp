/* ==========================================================
   TOOL ROOM · REPORTES (solicitudes por categoría y mes)
   ========================================================== */
(function () {
    'use strict';

    // ======================================================
    // UTILIDADES
    // ======================================================
    const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

    /** Escapa texto antes de meterlo en innerHTML */
    function escapeHtml(value) {
        return String(value ?? '').replace(/[&<>"']/g, (char) => HTML_ESCAPES[char]);
    }

    /** Minúsculas y sin acentos, para búsquedas */
    function normalize(value) {
        return String(value ?? '')
            .normalize('NFD')
            .replace(/[̀-ͯ]/g, '')
            .toLowerCase()
            .trim();
    }

    // ======================================================
    // API (Laravel): CSRF, JSON y errores de validación
    // ======================================================
    const csrfToken = () => document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';

    /** Rutas con parámetro: el Blade manda la ruta con __ID__ y aquí se reemplaza */
    const urlFor = (template, id) => template.replace('__ID__', encodeURIComponent(id));

    /**
     * fetch al backend. body puede ser FormData (archivos) u objeto (JSON).
     * Si Laravel responde con error, lanza un Error con el primer mensaje de validación.
     */
    async function api(url, { method = 'GET', body = null } = {}) {
        const options = {
            method,
            credentials: 'same-origin',
            headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        };
        if (method !== 'GET') options.headers['X-CSRF-TOKEN'] = csrfToken();
        if (body instanceof FormData) {
            options.body = body;
        } else if (body) {
            options.headers['Content-Type'] = 'application/json';
            options.body = JSON.stringify(body);
        }

        let response;
        try {
            response = await fetch(url, options);
        } catch (error) {
            throw new Error('No hay conexión con el servidor');
        }

        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
            if (response.status === 419) throw new Error('La sesión expiró: recarga la página');
            const firstError = data.errors ? Object.values(data.errors)[0]?.[0] : null;
            throw new Error(firstError || data.message || `Error ${response.status}`);
        }
        return data;
    }

    /** Desactiva el botón mientras se guarda (evita doble clic) */
    async function withBusy(button, task) {
        if (button?.disabled) return undefined;
        if (button) button.disabled = true;
        try {
            return await task();
        } finally {
            if (button) button.disabled = false;
        }
    }

    // ======================================================
    // PINTADO SIN PARPADEO
    // morph() compara el HTML nuevo con lo que ya está en pantalla y solo
    // cambia lo diferente (un número, el ancho de una barra, una fila).
    // Las tarjetas y tablas no se vuelven a construir completas.
    // ======================================================
    function morph(target, html) {
        const template = document.createElement('template');
        template.innerHTML = html.trim();
        patchChildren(target, template.content);
    }

    function patchChildren(current, next) {
        const oldNodes = [...current.childNodes];
        const newNodes = [...next.childNodes];

        newNodes.forEach((newNode, index) => {
            const oldNode = oldNodes[index];
            if (!oldNode) {
                current.appendChild(newNode);
                return;
            }
            const sameKind = oldNode.nodeType === newNode.nodeType && oldNode.nodeName === newNode.nodeName
                && (oldNode.nodeType !== 1 || oldNode.dataset.key === newNode.dataset.key);
            if (!sameKind) {
                current.replaceChild(newNode, oldNode);
                return;
            }
            if (oldNode.nodeType !== 1) {
                if (oldNode.nodeValue !== newNode.nodeValue) oldNode.nodeValue = newNode.nodeValue;
                return;
            }
            patchAttributes(oldNode, newNode);
            patchChildren(oldNode, newNode);
        });

        for (let i = newNodes.length; i < oldNodes.length; i++) oldNodes[i].remove();
    }

    function patchAttributes(element, source) {
        [...element.attributes].forEach(({ name }) => {
            if (!source.hasAttribute(name)) element.removeAttribute(name);
        });
        [...source.attributes].forEach(({ name, value }) => {
            if (element.getAttribute(name) !== value) element.setAttribute(name, value);
        });
    }

    /** Filas grises de "cargando" mientras llegan los datos */
    function skeletonRows(columns, rows = 6) {
        const widths = [70, 55, 85, 45, 65, 50, 75, 40];
        return Array.from({ length: rows }, (_, r) => `
            <tr class="rpt-skeleton-row">
                ${Array.from({ length: columns }, (_, c) =>
                    `<td><span class="rpt-skeleton" style="width: ${widths[(r + c) % widths.length]}%"></span></td>`).join('')}
            </tr>`).join('');
    }

    // ======================================================
    // ALERTAS (SweetAlert2 del layout padre; si no cargó, se usa la versión simple)
    // ======================================================
    const cssVar = (name, fallback) =>
        getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
    const SWAL_PRIMARY = () => cssVar('--primary-dark', '#2f4a4a');
    const SWAL_DANGER = '#c43c3d';

    /** true mientras hay una alerta abierta (Escape debe cerrar solo la alerta) */
    const swalOpen = () => Boolean(window.Swal && window.Swal.isVisible());

    /** Aviso pequeño arriba a la derecha (éxito o error) */
    function toast(message, type = 'success') {
        if (window.Swal) {
            window.Swal.fire({
                toast: true,
                position: 'top-end',
                icon: type === 'error' ? 'error' : 'success',
                title: message,
                showConfirmButton: false,
                timer: type === 'error' ? 4200 : 3000,
                timerProgressBar: true,
                didOpen: (el) => {
                    el.addEventListener('mouseenter', window.Swal.stopTimer);
                    el.addEventListener('mouseleave', window.Swal.resumeTimer);
                },
            });
            return;
        }

        let container = document.getElementById('rpt-toast-container');
        if (!container) {
            container = document.createElement('div');
            container.id = 'rpt-toast-container';
            container.className = 'rpt-toast-container';
            container.setAttribute('aria-live', 'polite');
            document.body.appendChild(container);
        }

        const item = document.createElement('div');
        item.className = `rpt-toast${type === 'error' ? ' is-error' : ''}`;
        item.textContent = message;
        container.appendChild(item);

        setTimeout(() => {
            item.classList.add('is-leaving');
            setTimeout(() => item.remove(), 260);
        }, 3200);
    }

    /**
     * Alerta al centro, sin botón, que se cierra sola.
     * Para acciones importantes ya hechas: guardar una solicitud, un equipo, un certificado...
     */
    function notify(title, text = '', icon = 'success') {
        if (!window.Swal) {
            toast(text ? `${title}. ${text}` : title, icon === 'error' ? 'error' : 'success');
            return;
        }
        window.Swal.fire({
            icon,
            title,
            text: text || undefined,
            showConfirmButton: false,
            timer: 2000,
            timerProgressBar: true,
        });
    }

    /**
     * Pide confirmación antes de una acción importante.
     * Regresa una promesa con true (confirmó) o false (canceló).
     */
    async function confirmAction({ title, text = '', html = '', confirmText = 'Sí, continuar', icon = 'question', danger = false }) {
        if (!window.Swal) return window.confirm(`${title}\n\n${text}`);

        const result = await window.Swal.fire({
            title,
            text: html ? undefined : text,
            html: html || undefined,
            icon,
            showCancelButton: true,
            confirmButtonText: confirmText,
            cancelButtonText: 'Cancelar',
            confirmButtonColor: danger ? SWAL_DANGER : SWAL_PRIMARY(),
            cancelButtonColor: '#8a9696',
            reverseButtons: true,
            focusCancel: danger,
        });
        return result.isConfirmed;
    }

    // ======================================================
    // REPORTES
    // Filas = categorías (expandibles por tipo), columnas = meses,
    // valor = número de solicitudes
    // ======================================================
    // Datos del servidor (ToolReportController@data): { categories, tools, maintenances }
    const data = { categories: [], tools: [], maintenances: [], types: [] };
    const TYPES = ['Correctivo', 'Preventivo · PM1', 'Preventivo · PM2', 'Calibración', 'Heat Test'];

    const els = {
        year: document.getElementById('rpt-filter-year'),
        status: document.getElementById('rpt-filter-status'),
        type: document.getElementById('rpt-filter-type'),
        btnExpand: document.getElementById('rpt-btn-expand'),
        btnCollapse: document.getElementById('rpt-btn-collapse'),
        btnExport: document.getElementById('rpt-btn-export'),
        table: document.getElementById('rpt-pivot'),
        empty: document.getElementById('rpt-empty'),
        total: document.getElementById('rpt-total'),
        range: document.getElementById('rpt-range'),
        open: document.getElementById('rpt-open'),
        openDetail: document.getElementById('rpt-open-detail'),
        avgDays: document.getElementById('rpt-avg-days'),
        avgDetail: document.getElementById('rpt-avg-detail'),
        topCategory: document.getElementById('rpt-top-category'),
        topCategoryCount: document.getElementById('rpt-top-category-count'),
        peakMonth: document.getElementById('rpt-peak-month'),
        peakMonthCount: document.getElementById('rpt-peak-month-count'),
    };

    const toolById = new Map();
    const categoryById = new Map();

    async function loadData() {
        const response = await api(document.getElementById('rpt-page').dataset.dataUrl);
        data.categories = response.categories || [];
        data.tools = response.tools || [];
        data.maintenances = response.maintenances || [];
        // Tipos conocidos primero; si llega uno nuevo se agrega al final
        data.types = [...new Set([...TYPES, ...data.maintenances.map((m) => m.type)])];
        data.tools.forEach((t) => toolById.set(t.id, t));
        data.categories.forEach((c) => categoryById.set(c.id, c));
    }

    const state = { year: 'all', status: 'all', type: 'all', expanded: new Set() };
    let pivot = null;

    // ── Meses ───────────────────────────────────────────────
    const monthFormat = new Intl.DateTimeFormat('es-MX', { month: 'short', timeZone: 'UTC' });

    function monthLabel(key) {
        const [year, month] = key.split('-').map(Number);
        const name = monthFormat.format(new Date(Date.UTC(year, month - 1, 1))).replace('.', '');
        return { name: name.charAt(0).toUpperCase() + name.slice(1), year };
    }

    /** Todos los meses entre el primero y el último (incluye meses sin datos) */
    function monthRange(first, last) {
        const months = [];
        let [year, month] = first.split('-').map(Number);
        const [lastYear, lastMonth] = last.split('-').map(Number);

        while (year < lastYear || (year === lastYear && month <= lastMonth)) {
            months.push(`${year}-${String(month).padStart(2, '0')}`);
            month++;
            if (month > 12) { month = 1; year++; }
        }
        return months;
    }

    const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
    const OPEN_STATUSES = ['Nueva solicitud', 'En revisión', 'En reparación', 'En espera'];

    // ── Cálculo ─────────────────────────────────────────────
    function buildPivot() {
        const rows = data.maintenances.filter((m) =>
            (state.year === 'all' || m.requestDate.startsWith(state.year)) &&
            (state.status === 'all' || m.status === state.status) &&
            (state.type === 'all' || m.type === state.type)
        );

        if (!rows.length) return null;

        const monthKeys = rows.map((m) => m.requestDate.slice(0, 7)).sort();
        const months = monthRange(monthKeys[0], monthKeys[monthKeys.length - 1]);

        const groups = new Map();
        const columnTotals = new Map(months.map((k) => [k, 0]));

        rows.forEach((m) => {
            const tool = toolById.get(m.toolId);
            const categoryId = tool ? tool.categoryId : 0;
            const month = m.requestDate.slice(0, 7);

            if (!groups.has(categoryId)) {
                groups.set(categoryId, {
                    id: categoryId,
                    name: categoryById.get(categoryId)?.name ?? 'Sin categoría',
                    total: 0,
                    cells: new Map(),
                    types: new Map(),
                });
            }

            const group = groups.get(categoryId);
            group.total++;
            group.cells.set(month, (group.cells.get(month) || 0) + 1);

            if (!group.types.has(m.type)) group.types.set(m.type, { total: 0, cells: new Map() });
            const typeRow = group.types.get(m.type);
            typeRow.total++;
            typeRow.cells.set(month, (typeRow.cells.get(month) || 0) + 1);

            columnTotals.set(month, columnTotals.get(month) + 1);
        });

        const sortedGroups = [...groups.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'es'));
        const maxCell = Math.max(...sortedGroups.flatMap((g) => [...g.cells.values()]));

        // Indicadores: solicitudes abiertas y días promedio de cierre
        const openCount = rows.filter((m) => OPEN_STATUSES.includes(m.status)).length;
        const closed = rows.filter((m) => m.closeDate);
        const avgDays = closed.length
            ? closed.reduce((sum, m) => sum + (Date.parse(m.closeDate) - Date.parse(m.requestDate)) / 86400000, 0) / closed.length
            : null;

        return {
            months, groups: sortedGroups, columnTotals, grandTotal: rows.length, maxCell,
            openCount, closedCount: closed.length, avgDays,
        };
    }

    // ── Render ──────────────────────────────────────────────
    function cellHtml(count, maxCell) {
        if (!count) return '<td class="rpt-cell is-zero"></td>';
        if (!maxCell) return `<td class="rpt-cell">${count}</td>`;

        // Intensidad según el valor (mapa de calor con el color primario)
        const alpha = (0.05 + (count / maxCell) * 0.3).toFixed(3);
        return `<td class="rpt-cell" style="background-color: rgba(56, 74, 73, ${alpha})">${count}</td>`;
    }

    function renderSummary() {
        if (!pivot) {
            els.total.textContent = '0';
            els.range.textContent = '—';
            els.open.textContent = '0';
            els.openDetail.textContent = '—';
            els.avgDays.textContent = '—';
            els.avgDetail.textContent = '—';
            els.topCategory.textContent = '—';
            els.topCategoryCount.textContent = '—';
            els.peakMonth.textContent = '—';
            els.peakMonthCount.textContent = '—';
            return;
        }

        const first = monthLabel(pivot.months[0]);
        const last = monthLabel(pivot.months[pivot.months.length - 1]);
        const top = pivot.groups[0];
        const [peakKey, peakCount] = [...pivot.columnTotals.entries()].reduce((a, b) => (b[1] > a[1] ? b : a));
        const peak = monthLabel(peakKey);

        els.total.textContent = pivot.grandTotal.toLocaleString('es-MX');
        els.range.textContent = `${first.name} ${first.year} – ${last.name} ${last.year}`;
        els.open.textContent = pivot.openCount.toLocaleString('es-MX');
        els.openDetail.textContent = `${Math.round((pivot.openCount / pivot.grandTotal) * 100)}% del total`;
        els.avgDays.textContent = pivot.avgDays === null ? '—' : `${pivot.avgDays.toFixed(1)} días`;
        els.avgDetail.textContent = `Sobre ${plural(pivot.closedCount, 'solicitud cerrada', 'solicitudes cerradas')}`;
        els.topCategory.textContent = top.name;
        els.topCategoryCount.textContent = plural(top.total, 'solicitud', 'solicitudes');
        els.peakMonth.textContent = `${peak.name} ${peak.year}`;
        els.peakMonthCount.textContent = plural(peakCount, 'solicitud', 'solicitudes');
    }

    function renderTable() {
        if (!pivot) {
            els.table.innerHTML = '';
            els.table.hidden = true;
            els.empty.hidden = false;
            return;
        }

        els.table.hidden = false;
        els.empty.hidden = true;

        const { months, groups, columnTotals, grandTotal, maxCell } = pivot;

        const head = `
            <thead>
                <tr>
                    <th class="rpt-sticky-col">Categoría</th>
                    ${months.map((key) => {
                        const label = monthLabel(key);
                        return `<th><span class="rpt-month">${label.name}</span><span class="rpt-year">${label.year}</span></th>`;
                    }).join('')}
                    <th class="rpt-total-col">Total</th>
                </tr>
            </thead>`;

        const body = groups.map((group) => {
            const expanded = state.expanded.has(group.id);

            const groupRow = `
                <tr class="rpt-row-group" data-key="g${group.id}">
                    <td class="rpt-sticky-col">
                        <button type="button" class="rpt-toggle${expanded ? ' is-expanded' : ''}"
                                data-category-id="${group.id}" aria-expanded="${expanded}">
                            <i class="fas fa-chevron-right"></i>${escapeHtml(group.name)}
                        </button>
                    </td>
                    ${months.map((key) => cellHtml(group.cells.get(key), maxCell)).join('')}
                    <td class="rpt-total-col">${group.total}</td>
                </tr>`;

            if (!expanded) return groupRow;

            const typeRows = data.types
                .filter((type) => group.types.has(type))
                .map((type) => {
                    const row = group.types.get(type);
                    return `
                        <tr class="rpt-row-child" data-key="g${group.id}-${escapeHtml(type)}">
                            <td class="rpt-sticky-col">${escapeHtml(type)}</td>
                            ${months.map((key) => cellHtml(row.cells.get(key), 0)).join('')}
                            <td class="rpt-total-col">${row.total}</td>
                        </tr>`;
                }).join('');

            return groupRow + typeRows;
        }).join('');

        const foot = `
            <tfoot>
                <tr>
                    <td class="rpt-sticky-col">Total</td>
                    ${months.map((key) => `<td>${columnTotals.get(key) || ''}</td>`).join('')}
                    <td class="rpt-total-col">${grandTotal}</td>
                </tr>
            </tfoot>`;

        morph(els.table, `${head}<tbody>${body}</tbody>${foot}`);
    }

    function render() {
        pivot = buildPivot();
        renderSummary();
        renderTable();
        els.btnExport.disabled = !pivot;
        els.btnExpand.disabled = !pivot;
        els.btnCollapse.disabled = !pivot;
    }

    // ── Exportar CSV ────────────────────────────────────────
    function exportCsv() {
        if (!pivot) return;

        const quote = (value) => `"${String(value).replace(/"/g, '""')}"`;
        const header = ['Categoría', 'Tipo', ...pivot.months.map((k) => {
            const label = monthLabel(k);
            return `${label.name} ${label.year}`;
        }), 'Total'];

        const lines = [header.map(quote).join(',')];

        pivot.groups.forEach((group) => {
            lines.push([group.name, 'Todos', ...pivot.months.map((k) => group.cells.get(k) || 0), group.total].map(quote).join(','));
            data.types.filter((t) => group.types.has(t)).forEach((type) => {
                const row = group.types.get(type);
                lines.push([group.name, type, ...pivot.months.map((k) => row.cells.get(k) || 0), row.total].map(quote).join(','));
            });
        });

        lines.push(['Total', '', ...pivot.months.map((k) => pivot.columnTotals.get(k) || 0), pivot.grandTotal].map(quote).join(','));

        // BOM para que Excel respete los acentos
        const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `reporte-mantenimientos-${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(link.href);

        toast('Reporte exportado');
    }

    // ── Filtros ─────────────────────────────────────────────
    function fillYears() {
        const years = [...new Set(data.maintenances.map((m) => m.requestDate.slice(0, 4)))].sort().reverse();
        els.year.insertAdjacentHTML('beforeend', years.map((y) => `<option value="${y}">${y}</option>`).join(''));
    }

    els.year.addEventListener('change', () => { state.year = els.year.value; render(); });
    els.status.addEventListener('change', () => { state.status = els.status.value; render(); });
    els.type.addEventListener('change', () => { state.type = els.type.value; render(); });

    els.table.addEventListener('click', (event) => {
        const toggle = event.target.closest('.rpt-toggle');
        if (!toggle) return;

        const id = Number(toggle.dataset.categoryId);
        if (state.expanded.has(id)) state.expanded.delete(id);
        else state.expanded.add(id);
        renderTable();
    });

    els.btnExpand.addEventListener('click', () => {
        if (!pivot) return;
        pivot.groups.forEach((g) => state.expanded.add(g.id));
        renderTable();
    });

    els.btnCollapse.addEventListener('click', () => {
        state.expanded.clear();
        renderTable();
    });

    els.btnExport.addEventListener('click', exportCsv);

    // ── Inicio ──────────────────────────────────────────────
    // Las tarjetas ya vienen en el Blade (con "is-loading" los números se ven
    // grises) y la tabla muestra filas de "cargando". Al llegar los datos
    // solo se rellenan los números y las celdas.
    const page = document.getElementById('rpt-page');
    page.classList.add('is-loading');
    els.table.hidden = false;
    els.empty.hidden = true;
    morph(els.table, `<tbody>${skeletonRows(8, 7)}</tbody>`);
    (async () => {
        try {
            await loadData();
        } catch (error) {
            toast(error.message || 'No se pudieron cargar los reportes', 'error');
        }
        fillYears();
        render();
        page.classList.remove('is-loading');
    })();
})();
