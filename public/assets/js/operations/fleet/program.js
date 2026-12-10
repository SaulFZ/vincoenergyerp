/**
 * Flota VES · Programa de Mantenimiento de Unidades y Cabinas
 * ------------------------------------------------------------------
 * Regla: el servicio vence con lo que ocurra primero
 *   - Ligeras:          10,000 km  o 6 meses
 *   - Pesadas/Cabinas:     350 hrs o 6 meses
 * Con cada lectura de odómetro/horómetro se calcula el uso promedio
 * diario y, si la lectura límite llega antes que la fecha límite,
 * el servicio se ADELANTA. Al registrar un servicio se reprograma
 * automáticamente el siguiente.
 *
 * Datos iniciales tomados del Excel "PROGRAMA MANTENIMIENTO 2026".
 * Mientras no exista backend, los cambios viven solo en memoria.
 */
(function () {
    'use strict';

    // ═══════════════════ CONFIGURACIÓN ═══════════════════
    const RULES = {
        pesada: { label: 'Pesada', group: 'Unidades pesadas', icon: 'fa-truck', unit: 'hrs', interval: 350, months: 6 },
        ligera: { label: 'Ligera', group: 'Unidades ligeras', icon: 'fa-car-side', unit: 'km', interval: 10000, months: 6 },
        cabina: { label: 'Cabina', group: 'Cabinas', icon: 'fa-house-chimney', unit: 'hrs', interval: 350, months: 6 },
    };

    const SOON_DAYS = 30;       // días para considerar "próximo"
    const SOON_USAGE = 0.15;    // 15 % restante del intervalo = "próximo"

    const STATUS = {
        ok: 'Al día',
        soon: 'Próximo',
        late: 'Vencido',
        shop: 'En taller',
        none: 'Sin registro',
    };

    const MONTHS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

    // ═══════════════════ DATOS ═══════════════════
    const UNITS = [
        {"id": "VH-201", "tipo": "pesada", "descripcion": "Plana", "serie": "3BKHLNOX5FF303330", "marca": "KENWORTH", "modelo": "2015", "placas": "CW-82790", "enTaller": false, "historial": [{"fecha": "2026-01-03", "lectura": 8411, "tipo": "Preventivo"}, {"fecha": "2026-08-13", "lectura": 8709, "tipo": "Preventivo"}]},
        {"id": "VH-202", "tipo": "pesada", "descripcion": "URE", "serie": "2NKMLN9X38M370006", "marca": "KENWORTH", "modelo": "2008", "placas": "327D-R3", "enTaller": false, "historial": [{"fecha": "2026-02-27", "lectura": 7400, "tipo": "Preventivo"}, {"fecha": "2026-06-10", "lectura": 7761, "tipo": "Preventivo"}, {"fecha": "2026-07-18", "lectura": 8111, "tipo": "Preventivo"}]},
        {"id": "VH-204", "tipo": "pesada", "descripcion": "Grua", "serie": "3BKDL00X72F606704", "marca": "KENWORTH", "modelo": "2002", "placas": "998DW9", "enTaller": true, "historial": []},
        {"id": "VH-206", "tipo": "pesada", "descripcion": "URE", "serie": "1NKDLU9X37J931790", "marca": "KENWORTH", "modelo": "2007", "placas": "LB-01-848", "enTaller": false, "historial": [{"fecha": "2026-02-19", "lectura": 25913, "tipo": "Preventivo"}, {"fecha": "2026-07-24", "lectura": 26014, "tipo": "Preventivo"}, {"fecha": "2026-10-21", "lectura": 26350, "tipo": "Preventivo"}]},
        {"id": "VH-207", "tipo": "pesada", "descripcion": "Plana", "serie": "3BKHLN9XXLF318713", "marca": "KENWORTH", "modelo": "2020", "placas": "40AJ7K", "enTaller": false, "historial": [{"fecha": "2026-02-28", "lectura": 8870, "tipo": "Preventivo"}, {"fecha": "2026-08-28", "lectura": 9067, "tipo": "Preventivo"}]},
        {"id": "VH-208", "tipo": "pesada", "descripcion": "Plana", "serie": "3BKHLN9XXLF320138", "marca": "KENWORTH", "modelo": "2020", "placas": "14-AN-2D", "enTaller": false, "historial": [{"fecha": "2026-02-23", "lectura": 6860, "tipo": "Preventivo"}, {"fecha": "2026-07-16", "lectura": 7340, "tipo": "Preventivo"}]},
        {"id": "VH-209", "tipo": "pesada", "descripcion": "URE", "serie": "2NKMLN9XX8M231992", "marca": "KENWORTH", "modelo": "2008", "placas": "CV-2155-B", "enTaller": false, "historial": [{"fecha": "2026-04-20", "lectura": 2830, "tipo": "Preventivo"}, {"fecha": "2026-09-18", "lectura": 3211, "tipo": "Preventivo"}]},
        {"id": "VH-210", "tipo": "pesada", "descripcion": "Grua", "serie": "3ALHCYCS3ADAR5238", "marca": "FREIGHTLINER", "modelo": "2010", "placas": "PENDIENTE", "enTaller": false, "historial": [{"fecha": "2026-01-14", "lectura": 14614, "tipo": "Preventivo"}, {"fecha": "2026-05-02", "lectura": 14964, "tipo": "Preventivo"}, {"fecha": "2026-08-22", "lectura": 15340, "tipo": "Preventivo"}]},
        {"id": "VH-211", "tipo": "pesada", "descripcion": "URE", "serie": "2NKHLN9X1CM312602", "marca": "KENWORTH", "modelo": "2012", "placas": "CV-2704-D", "enTaller": false, "historial": [{"fecha": "2026-06-06", "lectura": 30365, "tipo": "Preventivo"}, {"fecha": "2026-09-29", "lectura": 30715, "tipo": "Preventivo"}]},
        {"id": "VH-212", "tipo": "pesada", "descripcion": "URE", "serie": "1NKDL70X9CJ336676", "marca": "KENWORTH", "modelo": "2012", "placas": "VS4020B", "enTaller": false, "historial": [{"fecha": "2026-03-31", "lectura": 23791, "tipo": "Preventivo"}, {"fecha": "2026-07-17", "lectura": 24140, "tipo": "Preventivo"}, {"fecha": "2026-10-05", "lectura": 24490, "tipo": "Preventivo"}]},
        {"id": "VH-203", "tipo": "pesada", "descripcion": "Montacarga 20T", "serie": "HWIGGINSWLN001095", "marca": "CATERPILLAR", "modelo": "W460Y", "placas": "2OT", "enTaller": false, "historial": [{"fecha": "2026-01-08", "lectura": 9789, "tipo": "Preventivo"}, {"fecha": "2026-10-14", "lectura": 9628, "tipo": "Preventivo"}]},
        {"id": "VH-105", "tipo": "ligera", "descripcion": "Ligera", "serie": "MR0EX8DD4K0183369", "marca": "TOYOTA", "modelo": "2019", "placas": "VM-3287-B", "enTaller": false, "historial": [{"fecha": "2026-04-24", "lectura": 280000, "tipo": "Preventivo"}, {"fecha": "2026-08-19", "lectura": 290000, "tipo": "Preventivo"}]},
        {"id": "VH-106", "tipo": "ligera", "descripcion": "Ligera", "serie": "MR0EX8DD3K0263262", "marca": "TOYOTA", "modelo": "2019", "placas": "VM-3284-B", "enTaller": false, "historial": [{"fecha": "2026-05-04", "lectura": 250000, "tipo": "Preventivo"}, {"fecha": "2026-09-23", "lectura": 260000, "tipo": "Preventivo"}]},
        {"id": "VH-107", "tipo": "ligera", "descripcion": "Ligera", "serie": "MR0EX3DDXL0082129", "marca": "TOYOTA", "modelo": "2020", "placas": "VM3291-B", "enTaller": false, "historial": [{"fecha": "2026-02-04", "lectura": 250000, "tipo": "Preventivo"}, {"fecha": "2026-06-13", "lectura": 260000, "tipo": "Preventivo"}, {"fecha": "2026-08-07", "lectura": 270000, "tipo": "Preventivo"}]},
        {"id": "VH-108", "tipo": "ligera", "descripcion": "Ligera", "serie": "MROCX3DD6M1418135", "marca": "TOYOTA", "modelo": "2021", "placas": "VN3804-B", "enTaller": false, "historial": [{"fecha": "2026-04-22", "lectura": 210000, "tipo": "Preventivo"}, {"fecha": "2026-08-12", "lectura": 220000, "tipo": "Preventivo"}]},
        {"id": "VH-109", "tipo": "ligera", "descripcion": "Ligera", "serie": "MROCX3DD7N1324508", "marca": "TOYOTA", "modelo": "2022", "placas": "VP-0392-B", "enTaller": false, "historial": [{"fecha": "2026-03-27", "lectura": 180000, "tipo": "Preventivo"}, {"fecha": "2026-07-27", "lectura": 190000, "tipo": "Preventivo"}]},
        {"id": "VH-111", "tipo": "ligera", "descripcion": "Ligera", "serie": "MR0CX3DD4N1330881", "marca": "TOYOTA", "modelo": "2022", "placas": "VP-3340-B", "enTaller": false, "historial": [{"fecha": "2026-05-14", "lectura": 170000, "tipo": "Preventivo"}, {"fecha": "2026-09-02", "lectura": 180000, "tipo": "Preventivo"}]},
        {"id": "VH-112", "tipo": "ligera", "descripcion": "Ligera", "serie": "MHFAB1BY8P3048740", "marca": "TOYOTA", "modelo": "2023", "placas": "WRU 001 B", "enTaller": false, "historial": [{"fecha": "2026-04-09", "lectura": 87000, "tipo": "Preventivo"}]},
        {"id": "VH-115", "tipo": "ligera", "descripcion": "Ligera", "serie": "MR0CX3DD7R1350287", "marca": "TOYOTA", "modelo": "2024", "placas": "VT2185B", "enTaller": false, "historial": [{"fecha": "2026-07-21", "lectura": 40148, "tipo": "Preventivo"}]},
        {"id": "VH-110", "tipo": "ligera", "descripcion": "Ligera", "serie": "MR0CX3DD6N1329733", "marca": "TOYOTA", "modelo": "2022", "placas": "UP-1590-B", "enTaller": false, "historial": [{"fecha": "2026-01-10", "lectura": 170000, "tipo": "Preventivo"}, {"fecha": "2026-04-13", "lectura": 180000, "tipo": "Preventivo"}, {"fecha": "2026-09-18", "lectura": 190000, "tipo": "Preventivo"}]},
        {"id": "VH-113", "tipo": "ligera", "descripcion": "Ligera", "serie": "MR0CX3DD4P1341527", "marca": "TOYOTA", "modelo": "2023", "placas": "VS-5974-B", "enTaller": false, "historial": [{"fecha": "2026-03-04", "lectura": 100000, "tipo": "Preventivo"}]},
        {"id": "VH-114", "tipo": "ligera", "descripcion": "Ligera", "serie": "MR0CX3DD0P1422198", "marca": "TOYOTA", "modelo": "2023", "placas": "V55973B", "enTaller": false, "historial": [{"fecha": "2026-01-30", "lectura": 105000, "tipo": "Preventivo"}, {"fecha": "2026-03-23", "lectura": 116000, "tipo": "Preventivo"}, {"fecha": "2026-06-01", "lectura": 126000, "tipo": "Preventivo"}, {"fecha": "2026-08-05", "lectura": 136000, "tipo": "Preventivo"}]},
        {"id": "VH-116", "tipo": "ligera", "descripcion": "Ligera", "serie": "MR0CX3DDXR1424317", "marca": "TOYOTA", "modelo": "2024", "placas": "VT3267B", "enTaller": false, "historial": [{"fecha": "2026-08-07", "lectura": 59548, "tipo": "Preventivo"}]},
        {"id": "RAV-4", "tipo": "ligera", "descripcion": "Ligera", "serie": "WMX735B", "marca": "TOYOTA", "modelo": "2019", "placas": "WMX73B", "enTaller": false, "historial": [{"fecha": "2026-10-28", "lectura": 140000, "tipo": "Preventivo"}]},
        {"id": "VS-CABINA 01", "tipo": "cabina", "descripcion": "Cabina de operación", "serie": null, "marca": null, "modelo": null, "placas": null, "enTaller": false, "historial": [{"fecha": "2026-02-28", "lectura": 430, "tipo": "Preventivo"}, {"fecha": "2026-08-28", "lectura": 780, "tipo": "Preventivo"}]},
        {"id": "VS-CABINA 02", "tipo": "cabina", "descripcion": "Cabina de operación", "serie": null, "marca": null, "modelo": null, "placas": null, "enTaller": false, "historial": [{"fecha": "2026-05-14", "lectura": 1438, "tipo": "Preventivo"}]},
        {"id": "VS-CABINA 04", "tipo": "cabina", "descripcion": "Cabina de operación", "serie": null, "marca": null, "modelo": null, "placas": null, "enTaller": true, "historial": []}
    ];

    UNITS.forEach((u) => { u.lecturas = []; });

    // ═══════════════════ ESTADO DE LA VISTA ═══════════════════
    const state = {
        search: '',
        type: 'all',
        status: 'all',
        view: 'status',
        year: new Date().getFullYear(),
        detailId: null,
    };

    // ═══════════════════ UTILIDADES ═══════════════════
    const $ = (sel, ctx = document) => ctx.querySelector(sel);
    const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));

    const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => (
        { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
    ));

    const DAY = 86400000;

    const today = () => {
        const d = new Date();
        return new Date(d.getFullYear(), d.getMonth(), d.getDate());
    };

    const toDate = (iso) => {
        if (!iso) return null;
        const [y, m, d] = iso.split('-').map(Number);
        return new Date(y, m - 1, d);
    };

    const toISO = (date) => {
        const p = (n) => String(n).padStart(2, '0');
        return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
    };

    const addMonths = (date, n) => {
        const r = new Date(date.getFullYear(), date.getMonth() + n, 1);
        const last = new Date(r.getFullYear(), r.getMonth() + 1, 0).getDate();
        r.setDate(Math.min(date.getDate(), last));
        return r;
    };

    const addDays = (date, n) => new Date(date.getTime() + Math.round(n) * DAY);
    const diffDays = (a, b) => Math.round((b - a) / DAY);

    const fmtDate = (date) => {
        if (!date) return '—';
        const d = date instanceof Date ? date : toDate(date);
        return `${String(d.getDate()).padStart(2, '0')} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
    };

    const fmtNum = (n) => (n == null || Number.isNaN(n) ? '—' : Math.round(n).toLocaleString('es-MX'));
    const fmtRead = (n, unit) => (n == null ? '—' : `${fmtNum(n)} ${unit}`);

    const relDays = (days) => {
        if (days === 0) return 'hoy';
        if (days > 0) return `en ${days} día${days === 1 ? '' : 's'}`;
        return `hace ${-days} día${days === -1 ? '' : 's'}`;
    };

    const clamp = (n, min = 0, max = 1) => Math.min(max, Math.max(min, n));

    const findUnit = (id) => UNITS.find((u) => u.id === id);

    // ═══════════════════ MOTOR DE CÁLCULO ═══════════════════

    /** Todos los puntos con lectura (servicios + lecturas), ordenados por fecha. */
    function readingPoints(u) {
        return [...u.historial, ...u.lecturas]
            .filter((p) => p.lectura != null)
            .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.lectura - b.lectura);
    }

    /** Uso promedio diario (km/día u hrs/día) con los tramos que crecen. */
    function dailyRate(points) {
        let sumDiff = 0;
        let sumDays = 0;
        for (let i = 1; i < points.length; i++) {
            const diff = points[i].lectura - points[i - 1].lectura;
            const days = diffDays(toDate(points[i - 1].fecha), toDate(points[i].fecha));
            if (diff > 0 && days > 0) {
                sumDiff += diff;
                sumDays += days;
            }
        }
        return sumDays >= 15 ? sumDiff / sumDays : null;
    }

    /** Máxima lectura registrada hasta una fecha (para validar). */
    function minReadingAt(u, iso) {
        return readingPoints(u)
            .filter((p) => p.fecha <= iso)
            .reduce((max, p) => Math.max(max, p.lectura), 0);
    }

    /**
     * Calcula el siguiente servicio a partir de un servicio base.
     * Devuelve fecha límite, lectura límite, fecha proyectada por uso
     * y cuál de las dos aplica (la que llegue primero).
     */
    function nextFrom(rule, baseISO, baseRead, current, rate) {
        const limitDate = addMonths(toDate(baseISO), rule.months);
        const limitRead = baseRead != null ? baseRead + rule.interval : null;

        let projDate = null;
        let remaining = null;

        if (limitRead != null) {
            const ref = current && current.lectura >= baseRead ? current : { fecha: baseISO, lectura: baseRead };
            remaining = limitRead - ref.lectura;
            if (remaining <= 0) projDate = toDate(ref.fecha);
            else if (rate) projDate = addDays(toDate(ref.fecha), remaining / rate);
        }

        const byUse = projDate && projDate < limitDate;
        return {
            limitDate,
            limitRead,
            projDate,
            remaining,
            due: byUse ? projDate : limitDate,
            reason: byUse ? 'use' : 'date',
        };
    }

    /** Estado completo de una unidad. */
    function compute(u) {
        const rule = RULES[u.tipo];
        const points = readingPoints(u);
        const current = points.length ? points[points.length - 1] : null;
        const rate = dailyRate(points);
        const services = [...u.historial].sort((a, b) => a.fecha.localeCompare(b.fecha));
        const last = services[services.length - 1] || null;
        const now = today();

        const base = { u, rule, current, rate, last };

        if (!last) {
            return { ...base, status: u.enTaller ? 'shop' : 'none' };
        }

        const next = nextFrom(rule, last.fecha, last.lectura, current, rate);
        const daysLeft = diffDays(now, next.due);
        const lateByRead = next.remaining != null && next.remaining <= 0;
        const lateByDate = now > next.limitDate;

        // Lectura estimada a hoy (última lectura real + uso promedio × días transcurridos)
        const daysSinceRead = current ? Math.max(0, diffDays(toDate(current.fecha), now)) : 0;
        const estimated = !!(current && rate && daysSinceRead > 0);
        const estRead = current ? current.lectura + (estimated ? rate * daysSinceRead : 0) : null;
        const estRemaining = next.limitRead != null && estRead != null ? next.limitRead - estRead : null;
        const lateByEstimate = !lateByRead && !lateByDate && daysLeft < 0;

        let status = 'ok';
        if (lateByRead || lateByDate || lateByEstimate) status = 'late';
        else if (daysLeft <= SOON_DAYS || (next.remaining != null && next.remaining <= rule.interval * SOON_USAGE)) status = 'soon';
        else if (estRemaining != null && estRemaining <= rule.interval * SOON_USAGE) status = 'soon';
        if (u.enTaller) status = 'shop';

        const totalDays = diffDays(toDate(last.fecha), next.limitDate) || 1;
        const pctTime = clamp(diffDays(toDate(last.fecha), now) / totalDays, 0, 1.5);
        const pctUse = estRemaining != null ? clamp((rule.interval - estRemaining) / rule.interval, 0, 1.5) : null;

        return {
            ...base, ...next, daysLeft, lateByRead, lateByDate, lateByEstimate,
            estimated, estRead, estRemaining, status, pctTime, pctUse,
        };
    }

    /**
     * Proyecta los servicios futuros hasta una fecha (para el calendario).
     * El primero es el próximo calculado; los siguientes se encadenan con
     * la misma regla (6 meses o el intervalo según el uso promedio).
     * Si el próximo ya está vencido, los siguientes se cuentan desde hoy.
     */
    function projectedServices(c, until) {
        if (!c.last || c.status === 'shop' || !c.due) return [];
        const { rule, rate } = c;
        const list = [{ date: c.due, reason: c.reason, first: true }];
        let base = c.due < today() ? today() : c.due;

        while (list.length < 60) {
            const byDate = addMonths(base, rule.months);
            const byUse = rate ? addDays(base, rule.interval / rate) : null;
            const useWins = byUse && byUse < byDate;
            const next = useWins ? byUse : byDate;
            if (next > until) break;
            list.push({ date: next, reason: useWins ? 'use' : 'date', first: false });
            base = next;
        }
        return list;
    }

    // ═══════════════════ FILTROS ═══════════════════
    function filtered() {
        const q = state.search.trim().toLowerCase();
        return UNITS
            .filter((u) => state.type === 'all' || u.tipo === state.type)
            .filter((u) => !q || [u.id, u.descripcion, u.serie, u.marca, u.modelo, u.placas]
                .join(' ').toLowerCase().includes(q))
            .map(compute);
    }

    const byStatus = (c) => state.status === 'all'
        || c.status === state.status
        || (state.status === 'shop' && c.status === 'none');

    const groupByType = (list) => Object.keys(RULES)
        .map((type) => ({ type, items: list.filter((c) => c.u.tipo === type) }))
        .filter((g) => g.items.length);

    // ═══════════════════ RENDER: KPIs ═══════════════════
    function renderKpis(list) {
        const count = { all: list.length, ok: 0, soon: 0, late: 0, shop: 0 };
        list.forEach((c) => {
            if (c.status === 'none') count.shop++;
            else count[c.status]++;
        });
        Object.entries(count).forEach(([k, v]) => {
            const el = $(`[data-kpi="${k}"]`);
            if (el) el.textContent = v;
        });
    }

    // ═══════════════════ RENDER: PIEZAS ═══════════════════
    const badge = (status) => `<span class="fp-badge fp-badge--${status}">${STATUS[status]}</span>`;

    function bar(label, pct) {
        if (pct == null) return '';
        const cls = pct >= 1 ? 'is-late' : pct >= 1 - SOON_USAGE ? 'is-soon' : '';
        return `
            <div class="fp-bar">
                <span>${label}</span>
                <div class="fp-bar__track"><div class="fp-bar__fill ${cls}" style="width:${Math.min(pct, 1) * 100}%"></div></div>
                <b>${Math.round(pct * 100)}%</b>
            </div>`;
    }

    function nextCell(c) {
        if (!c.last) {
            return '<span class="fp-sub">Registrar primer servicio</span>';
        }
        const why = c.reason === 'use'
            ? `<span class="fp-why fp-why--use"><i class="fas fa-gauge-high"></i> Por uso</span>`
            : `<span class="fp-why"><i class="far fa-calendar"></i> Por fecha</span>`;

        let sub;
        if (c.lateByRead) sub = `Excedido ${fmtRead(-c.remaining, c.rule.unit)}`;
        else if (c.lateByEstimate) sub = `Estimado ${relDays(c.daysLeft)} · actualizar lectura`;
        else if (c.estRemaining != null) sub = `${relDays(c.daysLeft)} · faltan ${c.estimated ? '≈ ' : ''}${fmtRead(Math.max(0, c.estRemaining), c.rule.unit)}`;
        else sub = relDays(c.daysLeft);

        return `<span class="fp-num">${fmtDate(c.due)}</span>${why}<span class="fp-sub">${sub}</span>`;
    }

    // ═══════════════════ RENDER: VISTA ESTADO ═══════════════════
    function renderStatus(list) {
        const rows = list.filter(byStatus);
        let html = '';

        groupByType(rows).forEach(({ type, items }) => {
            html += `<tr class="fp-group"><td colspan="9"><i class="fas ${RULES[type].icon}"></i>${RULES[type].group} · ${items.length}</td></tr>`;
            items.forEach((c) => {
                const u = c.u;
                html += `
                    <tr class="fp-row" data-id="${esc(u.id)}">
                        <td>
                            <div class="fp-unit">
                                <span class="fp-unit__ico"><i class="fas ${c.rule.icon}"></i></span>
                                <div><strong>${esc(u.id)}</strong><small>${esc(u.descripcion)}</small></div>
                            </div>
                        </td>
                        <td>${esc(u.marca || '—')}<span class="fp-sub">${esc(u.modelo || '')}</span></td>
                        <td class="fp-mono">${esc(u.placas || '—')}</td>
                        <td class="ta-r">
                            <span class="fp-num">${fmtRead(c.current?.lectura, c.rule.unit)}</span>
                            <span class="fp-sub">${c.current ? fmtDate(c.current.fecha) : ''}</span>
                            ${c.estimated ? `<span class="fp-sub fp-est" title="Estimada con el uso promedio">≈ ${fmtRead(c.estRead, c.rule.unit)} hoy</span>` : ''}
                        </td>
                        <td>
                            ${c.last ? `<span class="fp-num">${fmtDate(c.last.fecha)}</span><span class="fp-sub">${fmtRead(c.last.lectura, c.rule.unit)}</span>` : '<span class="fp-sub">—</span>'}
                        </td>
                        <td>${nextCell(c)}</td>
                        <td>
                            <div class="fp-bars">
                                ${c.last ? bar('Tiempo', c.pctTime) + bar(c.rule.unit === 'km' ? 'Km' : 'Horas', c.pctUse) : '<span class="fp-sub">—</span>'}
                            </div>
                        </td>
                        <td>${badge(c.status)}</td>
                        <td class="ta-c">
                            <div class="fp-actions">
                                <button type="button" class="fp-icon-btn" data-act="service" title="Registrar mantenimiento"><i class="fas fa-wrench"></i></button>
                                <button type="button" class="fp-icon-btn" data-act="reading" title="Actualizar lectura"><i class="fas fa-gauge-high"></i></button>
                                <button type="button" class="fp-icon-btn" data-act="detail" title="Ver detalle"><i class="fas fa-eye"></i></button>
                            </div>
                        </td>
                    </tr>`;
            });
        });

        $('#fp-status-body').innerHTML = html;
        $('#fp-empty-status').hidden = rows.length > 0;
    }

    // ═══════════════════ RENDER: VISTA CALENDARIO ═══════════════════
    function renderCalendar(list) {
        const rows = list.filter(byStatus);
        const now = today();
        const isThisYear = now.getFullYear() === state.year;

        $('#fp-year-label').textContent = state.year;
        $('#fp-cal-months').innerHTML = '<th class="fp-cal-unit">Unidad</th>' + MONTHS.map((m, i) =>
            `<th class="fp-cal-month ${isThisYear && i === now.getMonth() ? 'is-current' : ''}">${m}</th>`
        ).join('');

        let html = '';
        groupByType(rows).forEach(({ type, items }) => {
            html += `<tr class="fp-group"><td class="fp-cal-unit" colspan="1"><i class="fas ${RULES[type].icon}"></i>${RULES[type].group}</td><td colspan="12"></td></tr>`;

            items.forEach((c) => {
                const cells = MONTHS.map(() => []);

                c.u.historial.forEach((h) => {
                    const d = toDate(h.fecha);
                    if (d.getFullYear() !== state.year) return;
                    cells[d.getMonth()].push(
                        `<span class="fp-chip fp-chip--done" title="Realizado · ${esc(h.tipo)}"><b>${String(d.getDate()).padStart(2, '0')}</b>${h.lectura != null ? fmtNum(h.lectura) : ''}</span>`
                    );
                });

                projectedServices(c, new Date(state.year, 11, 31)).forEach((p) => {
                    if (p.date.getFullYear() !== state.year) return;
                    const cls = !p.first ? 'proj' : c.status === 'late' ? 'late' : c.status === 'soon' ? 'soon' : 'ok';
                    const why = p.reason === 'use' ? 'por uso' : 'por fecha';
                    const title = p.first ? `Próximo servicio (${why})` : `Proyectado (${why})`;
                    cells[p.date.getMonth()].push(
                        `<span class="fp-chip fp-chip--${cls}" title="${title}"><b>${String(p.date.getDate()).padStart(2, '0')}</b>${why}</span>`
                    );
                });

                html += `
                    <tr class="fp-row" data-id="${esc(c.u.id)}">
                        <td class="fp-cal-unit">
                            <div class="fp-unit">
                                <div><strong>${esc(c.u.id)}</strong><small>${esc(c.u.descripcion)} · ${badge(c.status)}</small></div>
                            </div>
                        </td>
                        ${cells.map((chips, i) =>
                            `<td class="fp-cal-cell ${isThisYear && i === now.getMonth() ? 'is-current' : ''}">${chips.join('') || ''}</td>`
                        ).join('')}
                    </tr>`;
            });
        });

        $('#fp-cal-body').innerHTML = html;
        $('#fp-empty-calendar').hidden = rows.length > 0;
    }

    // ═══════════════════ RENDER GENERAL ═══════════════════
    function render() {
        const list = filtered();
        renderKpis(list);
        if (state.view === 'status') renderStatus(list);
        else renderCalendar(list);
        if (state.detailId && isOpen('modal-detail')) renderDetail(state.detailId);
    }

    // ═══════════════════ MODALES (base) ═══════════════════
    const isOpen = (id) => $(`#${id}`).classList.contains('is-open');

    function openModal(id) {
        const modal = $(`#${id}`);
        modal.style.zIndex = 2000 + $$('.fp-modal.is-open').length * 10; // apila sobre el que ya está abierto
        modal.classList.add('is-open');
        modal.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
        setTimeout(() => $('input:not([type=hidden]), select', modal)?.focus(), 120);
    }

    function closeModal(id) {
        const modal = $(`#${id}`);
        modal.classList.remove('is-open');
        modal.setAttribute('aria-hidden', 'true');
        if (!$$('.fp-modal.is-open').length) document.body.style.overflow = '';
        if (id === 'modal-detail') state.detailId = null;
    }

    function fillUnitSelect(select, selectedId) {
        select.innerHTML = '<option value="">Selecciona una unidad...</option>' + Object.keys(RULES).map((type) => `
            <optgroup label="${RULES[type].group}">
                ${UNITS.filter((u) => u.tipo === type).map((u) =>
                    `<option value="${esc(u.id)}" ${u.id === selectedId ? 'selected' : ''}>${esc(u.id)} · ${esc(u.descripcion)}${u.placas ? ' · ' + esc(u.placas) : ''}</option>`
                ).join('')}
            </optgroup>`).join('');
    }

    function setUnitLabel(form, u) {
        $$('[data-unit-label]', form).forEach((el) => { el.textContent = u ? RULES[u.tipo].unit : '—'; });
    }

    function setFieldError(input, hint, message) {
        input.classList.toggle('is-invalid', !!message);
        if (hint) {
            hint.classList.toggle('is-error', !!message);
            if (message) hint.textContent = message;
        }
    }

    // ═══════════════════ MODAL: REGISTRAR MANTENIMIENTO ═══════════════════
    const svc = {
        form: () => $('#form-service'),
        unit: () => $('#svc-unit'),
        date: () => $('#svc-date'),
        reading: () => $('#svc-reading'),
        hint: () => $('#svc-reading-hint'),
    };

    // --- Formato PDF ---
    const MAX_PDF = 10 * 1024 * 1024;
    let svcFile = null;

    const fmtSize = (bytes) => (bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.ceil(bytes / 1024)} KB`);

    /** Valida que sea PDF y no exceda el tamaño. Devuelve mensaje de error o null. */
    function pdfError(file) {
        if (!file) return null;
        const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
        if (!isPdf) return 'El formato debe ser un archivo PDF.';
        if (file.size > MAX_PDF) return `El PDF pesa ${fmtSize(file.size)}; el máximo es 10 MB.`;
        return null;
    }

    function setServiceFile(file) {
        const err = pdfError(file);
        if (err) {
            $('#svc-drop').classList.add('is-invalid');
            Swal.fire({ toast: true, position: 'top-end', icon: 'error', title: err, showConfirmButton: false, timer: 2800 });
            return;
        }
        svcFile = file || null;
        $('#svc-drop').classList.remove('is-invalid');
        $('#svc-drop').hidden = !!svcFile;
        $('#svc-file-chip').hidden = !svcFile;
        if (svcFile) {
            $('#svc-file-chip [data-file-name]').textContent = svcFile.name;
            $('#svc-file-chip [data-file-size]').textContent = fmtSize(svcFile.size);
        }
        $('#svc-file').value = '';
    }

    const toPdf = (file) => ({ name: file.name, size: file.size, url: URL.createObjectURL(file) });

    function openService(unitId = '') {
        const form = svc.form();
        form.reset();
        setServiceFile(null);
        fillUnitSelect(svc.unit(), unitId);
        svc.date().value = toISO(today());
        svc.date().max = toISO(today());
        $$('.is-invalid', form).forEach((el) => el.classList.remove('is-invalid'));
        onServiceUnitChange(true);
        openModal('modal-service');
    }

    function onServiceUnitChange(prefill = false) {
        const u = findUnit(svc.unit().value);
        setUnitLabel(svc.form(), u);
        if (u) {
            const c = compute(u);
            if (prefill || !svc.reading().value) svc.reading().value = c.current?.lectura ?? '';
            svc.hint().textContent = c.current
                ? `Última lectura: ${fmtRead(c.current.lectura, c.rule.unit)} (${fmtDate(c.current.fecha)})`
                : 'Sin lecturas registradas';
        } else {
            svc.reading().value = '';
            svc.hint().textContent = '';
        }
        setFieldError(svc.reading(), null, '');
        svc.hint().classList.remove('is-error');
        updateServicePreview();
    }

    function updateServicePreview() {
        const u = findUnit(svc.unit().value);
        const dateISO = svc.date().value;
        const read = svc.reading().value === '' ? null : Number(svc.reading().value);
        const box = $('#svc-preview');
        const set = (k, v) => { $(`[data-pv="${k}"]`, box).textContent = v; };

        $$('.is-winner', box).forEach((el) => el.classList.remove('is-winner'));

        if (!u || !dateISO) {
            ['date', 'reading', 'projected'].forEach((k) => set(k, '—'));
            return;
        }

        const rule = RULES[u.tipo];
        const rate = dailyRate([...readingPoints(u), ...(read != null ? [{ fecha: dateISO, lectura: read }] : [])]
            .sort((a, b) => a.fecha.localeCompare(b.fecha)));
        const n = nextFrom(rule, dateISO, read, { fecha: dateISO, lectura: read ?? 0 }, rate);

        set('date', fmtDate(n.limitDate));
        set('reading', fmtRead(n.limitRead, rule.unit));
        set('projected', n.projDate ? fmtDate(n.projDate) : 'Sin datos de uso');

        const winner = n.reason === 'use' ? 'projected' : 'date';
        $(`[data-pv="${winner}"]`, box).parentElement.classList.add('is-winner');
    }

    function submitService(e) {
        e.preventDefault();
        const u = findUnit(svc.unit().value);
        const dateISO = svc.date().value;
        const read = svc.reading().value === '' ? null : Number(svc.reading().value);

        let valid = true;
        svc.unit().classList.toggle('is-invalid', !u);
        svc.date().classList.toggle('is-invalid', !dateISO || dateISO > toISO(today()));
        if (!u || !dateISO || dateISO > toISO(today())) valid = false;

        if (u) {
            const min = minReadingAt(u, dateISO);
            if (read == null || read < 0) {
                setFieldError(svc.reading(), svc.hint(), 'Captura la lectura del servicio.');
                valid = false;
            } else if (read < min) {
                setFieldError(svc.reading(), svc.hint(), `No puede ser menor a ${fmtRead(min, RULES[u.tipo].unit)} (registrada a esa fecha).`);
                valid = false;
            } else {
                setFieldError(svc.reading(), null, '');
            }
        }

        if (!valid) {
            Swal.fire({ toast: true, position: 'top-end', icon: 'warning', title: 'Revisa los campos marcados', showConfirmButton: false, timer: 2200 });
            return;
        }

        u.historial.push({
            fecha: dateISO,
            lectura: read,
            tipo: $('#svc-type').value,
            realizo: $('#svc-by').value.trim(),
            obs: $('#svc-notes').value.trim(),
            pdf: svcFile ? toPdf(svcFile) : null,
        });
        svcFile = null;
        u.enTaller = false;

        const c = compute(u);
        closeModal('modal-service');
        render();

        Swal.fire({
            icon: 'success',
            title: 'Mantenimiento registrado',
            html: `Siguiente servicio de <b>${esc(u.id)}</b>:<br><b>${fmtDate(c.due)}</b> o a los <b>${fmtRead(c.limitRead, c.rule.unit)}</b>`,
            showConfirmButton: false,
            timer: 2600,
        });
    }

    // ═══════════════════ MODAL: ACTUALIZAR LECTURA ═══════════════════
    const rd = {
        form: () => $('#form-reading'),
        unit: () => $('#rd-unit'),
        date: () => $('#rd-date'),
        reading: () => $('#rd-reading'),
        hint: () => $('#rd-reading-hint'),
        alert: () => $('#rd-alert'),
    };

    function openReading(unitId = '') {
        const form = rd.form();
        form.reset();
        fillUnitSelect(rd.unit(), unitId);
        rd.date().value = toISO(today());
        rd.date().max = toISO(today());
        $$('.is-invalid', form).forEach((el) => el.classList.remove('is-invalid'));
        onReadingUnitChange();
        openModal('modal-reading');
    }

    function onReadingUnitChange() {
        const u = findUnit(rd.unit().value);
        setUnitLabel(rd.form(), u);
        rd.reading().value = '';
        if (u) {
            const c = compute(u);
            rd.reading().placeholder = c.current ? fmtNum(c.current.lectura).replace(/,/g, '') : '0';
            rd.hint().textContent = c.current
                ? `Última: ${fmtRead(c.current.lectura, c.rule.unit)} (${fmtDate(c.current.fecha)})`
                : 'Sin lecturas registradas';
        } else {
            rd.hint().textContent = '';
        }
        rd.hint().classList.remove('is-error');
        updateReadingAlert();
    }

    /** Simula el cálculo con la lectura capturada para avisar si se adelanta. */
    function simulate(u, dateISO, read) {
        const clone = { ...u, lecturas: [...u.lecturas, { fecha: dateISO, lectura: read }] };
        return compute(clone);
    }

    function updateReadingAlert() {
        const u = findUnit(rd.unit().value);
        const dateISO = rd.date().value;
        const read = rd.reading().value === '' ? null : Number(rd.reading().value);
        const box = rd.alert();

        if (!u || !dateISO || read == null) { box.hidden = true; return; }

        const c = simulate(u, dateISO, read);
        if (!c.last || c.limitRead == null) { box.hidden = true; return; }

        let cls, icon, msg;
        if (c.lateByRead) {
            cls = 'late'; icon = 'fa-triangle-exclamation';
            msg = `Ya superó el límite de <b>${fmtRead(c.limitRead, c.rule.unit)}</b> por ${fmtRead(-c.remaining, c.rule.unit)}. El servicio <b>debe adelantarse</b>.`;
        } else if (c.status === 'soon' || c.status === 'late') {
            cls = 'soon'; icon = 'fa-clock';
            msg = `Faltan <b>${fmtRead(c.remaining, c.rule.unit)}</b>. Próximo servicio ${c.reason === 'use' ? '<b>adelantado</b> al' : 'el'} <b>${fmtDate(c.due)}</b>.`;
        } else {
            cls = 'ok'; icon = 'fa-circle-check';
            msg = `Faltan <b>${fmtRead(c.remaining, c.rule.unit)}</b>. Próximo servicio estimado: <b>${fmtDate(c.due)}</b> (${c.reason === 'use' ? 'por uso' : 'por fecha'}).`;
        }

        box.className = `fp-alert fp-alert--${cls}`;
        box.innerHTML = `<i class="fas ${icon}"></i><div>${msg}</div>`;
        box.hidden = false;
    }

    function submitReading(e) {
        e.preventDefault();
        const u = findUnit(rd.unit().value);
        const dateISO = rd.date().value;
        const read = rd.reading().value === '' ? null : Number(rd.reading().value);

        let valid = true;
        rd.unit().classList.toggle('is-invalid', !u);
        rd.date().classList.toggle('is-invalid', !dateISO || dateISO > toISO(today()));
        if (!u || !dateISO || dateISO > toISO(today())) valid = false;

        if (u) {
            const min = minReadingAt(u, dateISO);
            if (read == null || read <= 0) {
                setFieldError(rd.reading(), rd.hint(), 'Captura la lectura.');
                valid = false;
            } else if (read < min) {
                setFieldError(rd.reading(), rd.hint(), `No puede ser menor a ${fmtRead(min, RULES[u.tipo].unit)}.`);
                valid = false;
            } else {
                setFieldError(rd.reading(), null, '');
            }
        }

        if (!valid) {
            Swal.fire({ toast: true, position: 'top-end', icon: 'warning', title: 'Revisa los campos marcados', showConfirmButton: false, timer: 2200 });
            return;
        }

        u.lecturas.push({ fecha: dateISO, lectura: read });
        const c = compute(u);
        closeModal('modal-reading');
        render();

        if (c.status === 'late' && c.lateByRead) {
            Swal.fire({
                icon: 'warning',
                title: 'Servicio vencido por uso',
                html: `<b>${esc(u.id)}</b> superó los <b>${fmtRead(c.limitRead, c.rule.unit)}</b>. ¿Registrar el mantenimiento ahora?`,
                showCancelButton: true,
                confirmButtonText: 'Registrar mantenimiento',
                cancelButtonText: 'Después',
                confirmButtonColor: '#1f3350',
                cancelButtonColor: '#7a8699',
                reverseButtons: true,
            }).then((r) => { if (r.isConfirmed) openService(u.id); });
        } else {
            Swal.fire({
                toast: true,
                position: 'top-end',
                icon: 'success',
                title: c.reason === 'use' && c.last
                    ? `Lectura guardada · servicio adelantado al ${fmtDate(c.due)}`
                    : 'Lectura guardada',
                showConfirmButton: false,
                timer: 2600,
            });
        }
    }

    // ═══════════════════ MODAL: DETALLE ═══════════════════
    function openDetail(id) {
        state.detailId = id;
        renderDetail(id);
        openModal('modal-detail');
    }

    function renderDetail(id) {
        const u = findUnit(id);
        if (!u) return;
        const c = compute(u);
        const unit = c.rule.unit;

        $('#modal-detail-title').textContent = `${u.id} · ${u.descripcion}`;
        $('#dt-subtitle').textContent = `Unidad ${c.rule.label.toLowerCase()}`;
        $('#dt-icon').innerHTML = `<i class="fas ${c.rule.icon}"></i>`;
        $('#dt-badge').className = `fp-badge fp-badge--${c.status}`;
        $('#dt-badge').textContent = STATUS[c.status];
        $('#dt-shop').checked = !!u.enTaller;

        const info = [
            ['Tipo', c.rule.label],
            ['Marca', u.marca || '—'],
            ['Modelo', u.modelo || '—'],
            ['Placas', u.placas || '—'],
            ['No. de serie', u.serie || '—'],
        ];

        const nextTxt = c.last
            ? `<strong>${fmtDate(c.due)}</strong><span>${c.reason === 'use' ? 'Adelantado por uso' : 'Por fecha'} · ${relDays(c.daysLeft)}${c.lateByEstimate ? ' (estimado)' : ''}</span>`
            : '<strong>—</strong><span>Registrar primer servicio</span>';

        const events = [
            ...u.historial.map((h, idx) => ({ ...h, kind: 'service', idx })),
            ...u.lecturas.map((l) => ({ ...l, kind: 'reading' })),
        ].sort((a, b) => b.fecha.localeCompare(a.fecha));

        $('#dt-body').innerHTML = `
            <div class="fp-dt-info">
                ${info.map(([k, v]) => `<div><small>${k}</small><strong>${esc(v)}</strong></div>`).join('')}
            </div>

            <div class="fp-dt-stats">
                <div class="fp-dt-stat">
                    <small>Lectura actual</small>
                    <strong>${fmtRead(c.current?.lectura, unit)}</strong>
                    <span>${c.current ? fmtDate(c.current.fecha) : 'Sin lecturas'}${c.estimated ? ` · ≈ ${fmtRead(c.estRead, unit)} estimada hoy` : ''}</span>
                </div>
                <div class="fp-dt-stat">
                    <small>Próximo servicio</small>
                    ${nextTxt}
                </div>
                <div class="fp-dt-stat">
                    <small>Uso promedio</small>
                    <strong>${c.rate ? `${c.rate.toFixed(unit === 'km' ? 0 : 1)} ${unit}/día` : '—'}</strong>
                    <span>Regla: ${fmtNum(c.rule.interval)} ${unit} o ${c.rule.months} meses</span>
                </div>
            </div>

            ${c.last ? `
            <div class="fp-dt-section">
                <h4><i class="fas fa-bars-progress"></i> Avance del ciclo actual</h4>
                <div class="fp-bars">
                    ${bar('Tiempo', c.pctTime)}
                    ${bar(unit === 'km' ? 'Km' : 'Horas', c.pctUse)}
                </div>
                <span class="fp-sub" style="margin-top:6px">
                    Límite por fecha: <b>${fmtDate(c.limitDate)}</b> · Límite por lectura: <b>${fmtRead(c.limitRead, unit)}</b>
                    ${c.estRemaining != null ? ` · ${c.estRemaining > 0 ? 'Faltan' : 'Excedido'} ${c.estimated ? '≈ ' : ''}${fmtRead(Math.abs(c.estRemaining), unit)}` : ''}
                </span>
            </div>` : ''}

            <div class="fp-dt-section">
                <h4><i class="fas fa-clock-rotate-left"></i> Historial</h4>
                <div class="fp-dt-table">
                    <table class="fp-table">
                        <thead><tr><th>Fecha</th><th>Registro</th><th class="ta-r">Lectura</th><th>Realizó</th><th>Observaciones</th><th class="ta-c">Formato</th></tr></thead>
                        <tbody>
                            ${events.length ? events.map((e) => `
                                <tr>
                                    <td class="fp-num">${fmtDate(e.fecha)}</td>
                                    <td>${e.kind === 'reading'
                                        ? '<span class="fp-tag fp-tag--read">Lectura</span>'
                                        : `<span class="fp-tag ${e.tipo === 'Correctivo' ? 'fp-tag--corr' : ''}">${esc(e.tipo)}</span>`}</td>
                                    <td class="ta-r fp-num">${fmtRead(e.lectura, unit)}</td>
                                    <td>${esc(e.realizo || '—')}</td>
                                    <td class="fp-wrap">${esc(e.obs || '—')}</td>
                                    <td class="ta-c">${e.kind !== 'service' ? '<span class="fp-sub">—</span>'
                                        : e.pdf
                                            ? `<a class="fp-pdf-link" href="${e.pdf.url}" target="_blank" rel="noopener" title="${esc(e.pdf.name)}"><i class="fas fa-file-pdf"></i> Ver</a>`
                                            : `<button type="button" class="fp-pdf-link fp-pdf-up" data-upload="${e.idx}"><i class="fas fa-upload"></i> Subir</button>`}</td>
                                </tr>`).join('')
                                : '<tr><td colspan="6" class="ta-c fp-sub">Sin registros</td></tr>'}
                        </tbody>
                    </table>
                </div>
            </div>`;
    }

    // ═══════════════════ EVENTOS ═══════════════════
    function bindEvents() {
        // Búsqueda
        let t;
        $('#fp-search').addEventListener('input', (e) => {
            clearTimeout(t);
            t = setTimeout(() => { state.search = e.target.value; render(); }, 150);
        });

        // Segmentos (tipo / vista)
        $('#fp-type').addEventListener('click', (e) => {
            const b = e.target.closest('button');
            if (!b) return;
            $$('#fp-type button').forEach((x) => x.classList.toggle('active', x === b));
            state.type = b.dataset.type;
            render();
        });

        $('#fp-view').addEventListener('click', (e) => {
            const b = e.target.closest('button');
            if (!b) return;
            $$('#fp-view button').forEach((x) => x.classList.toggle('active', x === b));
            state.view = b.dataset.view;
            $('#fp-view-status').hidden = state.view !== 'status';
            $('#fp-view-calendar').hidden = state.view !== 'calendar';
            render();
        });

        // KPIs como filtro
        $('#fp-kpis').addEventListener('click', (e) => {
            const k = e.target.closest('.fp-kpi');
            if (!k) return;
            $$('#fp-kpis .fp-kpi').forEach((x) => x.classList.toggle('active', x === k));
            state.status = k.dataset.status;
            render();
        });

        // Año del calendario
        $('#fp-year-prev').addEventListener('click', () => { state.year--; render(); });
        $('#fp-year-next').addEventListener('click', () => { state.year++; render(); });

        // Botones del encabezado
        $$('[data-open]').forEach((b) => b.addEventListener('click', () => {
            if (b.dataset.open === 'service') openService();
            else openReading();
        }));

        // Filas y acciones
        ['#fp-status-body', '#fp-cal-body'].forEach((sel) => {
            $(sel).addEventListener('click', (e) => {
                const row = e.target.closest('tr[data-id]');
                if (!row) return;
                const act = e.target.closest('[data-act]')?.dataset.act;
                if (act === 'service') openService(row.dataset.id);
                else if (act === 'reading') openReading(row.dataset.id);
                else openDetail(row.dataset.id);
            });
        });

        // Cerrar modales
        $$('.fp-modal').forEach((m) => {
            m.addEventListener('mousedown', (e) => { if (e.target === m) closeModal(m.id); });
            $$('[data-close]', m).forEach((b) => b.addEventListener('click', () => closeModal(m.id)));
        });

        document.addEventListener('keydown', (e) => {
            if (e.key !== 'Escape' || Swal.isVisible?.()) return;
            const open = $$('.fp-modal.is-open');
            if (open.length) closeModal(open[open.length - 1].id);
        });

        // Formulario de servicio
        svc.unit().addEventListener('change', () => onServiceUnitChange(true));
        svc.date().addEventListener('change', updateServicePreview);
        svc.reading().addEventListener('input', () => { setFieldError(svc.reading(), null, ''); svc.hint().classList.remove('is-error'); updateServicePreview(); });
        svc.form().addEventListener('submit', submitService);

        // Formato PDF (clic, arrastrar y soltar, quitar)
        const drop = $('#svc-drop');
        $('#svc-file').addEventListener('change', (e) => setServiceFile(e.target.files[0]));
        ['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => {
            e.preventDefault();
            drop.classList.add('is-over');
        }));
        ['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => {
            e.preventDefault();
            drop.classList.remove('is-over');
        }));
        drop.addEventListener('drop', (e) => setServiceFile(e.dataTransfer.files[0]));
        $('#svc-file-remove').addEventListener('click', () => setServiceFile(null));

        // Formulario de lectura
        rd.unit().addEventListener('change', onReadingUnitChange);
        rd.date().addEventListener('change', updateReadingAlert);
        rd.reading().addEventListener('input', () => { setFieldError(rd.reading(), null, ''); rd.hint().classList.remove('is-error'); updateReadingAlert(); });
        rd.form().addEventListener('submit', submitReading);

        // Detalle: subir formato a un servicio ya registrado
        let uploadIdx = null;
        $('#dt-body').addEventListener('click', (e) => {
            const b = e.target.closest('[data-upload]');
            if (!b) return;
            uploadIdx = Number(b.dataset.upload);
            $('#dt-file').click();
        });
        $('#dt-file').addEventListener('change', (e) => {
            const file = e.target.files[0];
            e.target.value = '';
            const u = findUnit(state.detailId);
            if (!file || !u || uploadIdx == null) return;
            const err = pdfError(file);
            if (err) {
                Swal.fire({ toast: true, position: 'top-end', icon: 'error', title: err, showConfirmButton: false, timer: 2800 });
                return;
            }
            u.historial[uploadIdx].pdf = toPdf(file);
            uploadIdx = null;
            renderDetail(u.id);
            Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Formato cargado', showConfirmButton: false, timer: 2000 });
        });

        // Detalle
        $('#dt-service').addEventListener('click', () => openService(state.detailId));
        $('#dt-reading').addEventListener('click', () => openReading(state.detailId));
        $('#dt-shop').addEventListener('change', (e) => {
            const u = findUnit(state.detailId);
            if (!u) return;
            u.enTaller = e.target.checked;
            render();
            Swal.fire({
                toast: true, position: 'top-end', icon: 'info', showConfirmButton: false, timer: 2000,
                title: u.enTaller ? `${u.id} marcada en taller` : `${u.id} de vuelta en operación`,
            });
        });
    }

    // ═══════════════════ INIT ═══════════════════
    document.addEventListener('DOMContentLoaded', () => {
        bindEvents();
        render();
    });
})();
