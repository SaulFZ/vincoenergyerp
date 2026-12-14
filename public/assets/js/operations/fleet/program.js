/**
 * Flota VES · Programa de Mantenimiento de Unidades y Cabinas
 * ------------------------------------------------------------------
 * Regla: cada servicio preventivo vence con LO QUE OCURRA PRIMERO
 *   - el tiempo (p. ej. cada 6 meses), o
 *   - el uso (p. ej. cada 10,000 km o 350 hrs).
 * Los parámetros se ajustan por tipo de unidad y, si hace falta,
 * por unidad. Con las lecturas (capturadas o de otros módulos) se
 * calcula el uso promedio y, si el límite de uso llega antes que la
 * fecha, el servicio se ADELANTA. Un servicio preventivo reinicia el
 * ciclo; un correctivo no.
 *
 * Datos iniciales: Excel "PROGRAMA MANTENIMIENTO 2026".
 * Mientras no exista backend, los cambios viven solo en memoria.
 */
(function () {
    'use strict';

    // ═══════════════════ CATÁLOGOS ═══════════════════
    const TYPES = {
        pesada: { label: 'Pesada', group: 'Unidades pesadas', icon: 'fa-truck', unit: 'hrs' },
        ligera: { label: 'Ligera', group: 'Unidades ligeras', icon: 'fa-car-side', unit: 'km' },
        cabina: { label: 'Cabina', group: 'Cabinas', icon: 'fa-house-chimney', unit: 'hrs' },
    };

    /** Parámetros editables desde el modal "Parámetros". */
    const PARAMS = {
        types: {
            pesada: { months: 6, interval: 350 },
            ligera: { months: 6, interval: 10000 },
            cabina: { months: 6, interval: 350 },
        },
        alertDays: 30, // avisar X días antes
        alertPct: 85,  // o al llegar a X % del uso
    };

    /** De dónde viene una lectura. Agregar aquí los módulos que reporten km/horas. */
    const SOURCES = {
        manual: { label: 'Captura manual', icon: 'fa-keyboard' },
        excel: { label: 'Programa 2026', icon: 'fa-file-excel' },
        vesdrive: { label: 'VesDrive', icon: 'fa-route' },
    };

    const STATUS = {
        ok: 'Al día',
        soon: 'Próximo',
        late: 'Vencido',
        shop: 'En taller',
        none: 'Sin registro',
    };

    const MONTHS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
    const MAX_PDF = 10 * 1024 * 1024;

    // ═══════════════════ DATOS ═══════════════════
    const UNITS = [
        {"id": "VH-201", "tipo": "pesada", "descripcion": "Plana", "serie": "3BKHLNOX5FF303330", "marca": "KENWORTH", "modelo": "2015", "placas": "CW-82790", "enTaller": false, "historial": [{"fecha": "2026-01-03", "lectura": 8411, "tipo": "Preventivo", "origen": "excel"}, {"fecha": "2026-08-13", "lectura": 8709, "tipo": "Preventivo", "origen": "excel"}]},
        {"id": "VH-202", "tipo": "pesada", "descripcion": "URE", "serie": "2NKMLN9X38M370006", "marca": "KENWORTH", "modelo": "2008", "placas": "327D-R3", "enTaller": false, "historial": [{"fecha": "2026-02-27", "lectura": 7400, "tipo": "Preventivo", "origen": "excel"}, {"fecha": "2026-06-10", "lectura": 7761, "tipo": "Preventivo", "origen": "excel"}, {"fecha": "2026-07-18", "lectura": 8111, "tipo": "Preventivo", "origen": "excel"}]},
        {"id": "VH-204", "tipo": "pesada", "descripcion": "Grua", "serie": "3BKDL00X72F606704", "marca": "KENWORTH", "modelo": "2002", "placas": "998DW9", "enTaller": true, "historial": []},
        {"id": "VH-206", "tipo": "pesada", "descripcion": "URE", "serie": "1NKDLU9X37J931790", "marca": "KENWORTH", "modelo": "2007", "placas": "LB-01-848", "enTaller": false, "historial": [{"fecha": "2026-02-19", "lectura": 25913, "tipo": "Preventivo", "origen": "excel"}, {"fecha": "2026-07-24", "lectura": 26014, "tipo": "Preventivo", "origen": "excel"}, {"fecha": "2026-10-21", "lectura": 26350, "tipo": "Preventivo", "origen": "excel"}]},
        {"id": "VH-207", "tipo": "pesada", "descripcion": "Plana", "serie": "3BKHLN9XXLF318713", "marca": "KENWORTH", "modelo": "2020", "placas": "40AJ7K", "enTaller": false, "historial": [{"fecha": "2026-02-28", "lectura": 8870, "tipo": "Preventivo", "origen": "excel"}, {"fecha": "2026-08-28", "lectura": 9067, "tipo": "Preventivo", "origen": "excel"}]},
        {"id": "VH-208", "tipo": "pesada", "descripcion": "Plana", "serie": "3BKHLN9XXLF320138", "marca": "KENWORTH", "modelo": "2020", "placas": "14-AN-2D", "enTaller": false, "historial": [{"fecha": "2026-02-23", "lectura": 6860, "tipo": "Preventivo", "origen": "excel"}, {"fecha": "2026-07-16", "lectura": 7340, "tipo": "Preventivo", "origen": "excel"}]},
        {"id": "VH-209", "tipo": "pesada", "descripcion": "URE", "serie": "2NKMLN9XX8M231992", "marca": "KENWORTH", "modelo": "2008", "placas": "CV-2155-B", "enTaller": false, "historial": [{"fecha": "2026-04-20", "lectura": 2830, "tipo": "Preventivo", "origen": "excel"}, {"fecha": "2026-09-18", "lectura": 3211, "tipo": "Preventivo", "origen": "excel"}]},
        {"id": "VH-210", "tipo": "pesada", "descripcion": "Grua", "serie": "3ALHCYCS3ADAR5238", "marca": "FREIGHTLINER", "modelo": "2010", "placas": "PENDIENTE", "enTaller": false, "historial": [{"fecha": "2026-01-14", "lectura": 14614, "tipo": "Preventivo", "origen": "excel"}, {"fecha": "2026-05-02", "lectura": 14964, "tipo": "Preventivo", "origen": "excel"}, {"fecha": "2026-08-22", "lectura": 15340, "tipo": "Preventivo", "origen": "excel"}]},
        {"id": "VH-211", "tipo": "pesada", "descripcion": "URE", "serie": "2NKHLN9X1CM312602", "marca": "KENWORTH", "modelo": "2012", "placas": "CV-2704-D", "enTaller": false, "historial": [{"fecha": "2026-06-06", "lectura": 30365, "tipo": "Preventivo", "origen": "excel"}, {"fecha": "2026-09-29", "lectura": 30715, "tipo": "Preventivo", "origen": "excel"}]},
        {"id": "VH-212", "tipo": "pesada", "descripcion": "URE", "serie": "1NKDL70X9CJ336676", "marca": "KENWORTH", "modelo": "2012", "placas": "VS4020B", "enTaller": false, "historial": [{"fecha": "2026-03-31", "lectura": 23791, "tipo": "Preventivo", "origen": "excel"}, {"fecha": "2026-07-17", "lectura": 24140, "tipo": "Preventivo", "origen": "excel"}, {"fecha": "2026-10-05", "lectura": 24490, "tipo": "Preventivo", "origen": "excel"}]},
        {"id": "VH-203", "tipo": "pesada", "descripcion": "Montacarga 20T", "serie": "HWIGGINSWLN001095", "marca": "CATERPILLAR", "modelo": "W460Y", "placas": "2OT", "enTaller": false, "historial": [{"fecha": "2026-01-08", "lectura": 9789, "tipo": "Preventivo", "origen": "excel"}, {"fecha": "2026-10-14", "lectura": 9628, "tipo": "Preventivo", "origen": "excel"}]},
        {"id": "VH-105", "tipo": "ligera", "descripcion": "Ligera", "serie": "MR0EX8DD4K0183369", "marca": "TOYOTA", "modelo": "2019", "placas": "VM-3287-B", "enTaller": false, "historial": [{"fecha": "2026-04-24", "lectura": 280000, "tipo": "Preventivo", "origen": "excel"}, {"fecha": "2026-08-19", "lectura": 290000, "tipo": "Preventivo", "origen": "excel"}]},
        {"id": "VH-106", "tipo": "ligera", "descripcion": "Ligera", "serie": "MR0EX8DD3K0263262", "marca": "TOYOTA", "modelo": "2019", "placas": "VM-3284-B", "enTaller": false, "historial": [{"fecha": "2026-05-04", "lectura": 250000, "tipo": "Preventivo", "origen": "excel"}, {"fecha": "2026-09-23", "lectura": 260000, "tipo": "Preventivo", "origen": "excel"}]},
        {"id": "VH-107", "tipo": "ligera", "descripcion": "Ligera", "serie": "MR0EX3DDXL0082129", "marca": "TOYOTA", "modelo": "2020", "placas": "VM3291-B", "enTaller": false, "historial": [{"fecha": "2026-02-04", "lectura": 250000, "tipo": "Preventivo", "origen": "excel"}, {"fecha": "2026-06-13", "lectura": 260000, "tipo": "Preventivo", "origen": "excel"}, {"fecha": "2026-08-07", "lectura": 270000, "tipo": "Preventivo", "origen": "excel"}]},
        {"id": "VH-108", "tipo": "ligera", "descripcion": "Ligera", "serie": "MROCX3DD6M1418135", "marca": "TOYOTA", "modelo": "2021", "placas": "VN3804-B", "enTaller": false, "historial": [{"fecha": "2026-04-22", "lectura": 210000, "tipo": "Preventivo", "origen": "excel"}, {"fecha": "2026-08-12", "lectura": 220000, "tipo": "Preventivo", "origen": "excel"}]},
        {"id": "VH-109", "tipo": "ligera", "descripcion": "Ligera", "serie": "MROCX3DD7N1324508", "marca": "TOYOTA", "modelo": "2022", "placas": "VP-0392-B", "enTaller": false, "historial": [{"fecha": "2026-03-27", "lectura": 180000, "tipo": "Preventivo", "origen": "excel"}, {"fecha": "2026-07-27", "lectura": 190000, "tipo": "Preventivo", "origen": "excel"}]},
        {"id": "VH-111", "tipo": "ligera", "descripcion": "Ligera", "serie": "MR0CX3DD4N1330881", "marca": "TOYOTA", "modelo": "2022", "placas": "VP-3340-B", "enTaller": false, "historial": [{"fecha": "2026-05-14", "lectura": 170000, "tipo": "Preventivo", "origen": "excel"}, {"fecha": "2026-09-02", "lectura": 180000, "tipo": "Preventivo", "origen": "excel"}]},
        {"id": "VH-112", "tipo": "ligera", "descripcion": "Ligera", "serie": "MHFAB1BY8P3048740", "marca": "TOYOTA", "modelo": "2023", "placas": "WRU 001 B", "enTaller": false, "historial": [{"fecha": "2026-04-09", "lectura": 87000, "tipo": "Preventivo", "origen": "excel"}]},
        {"id": "VH-115", "tipo": "ligera", "descripcion": "Ligera", "serie": "MR0CX3DD7R1350287", "marca": "TOYOTA", "modelo": "2024", "placas": "VT2185B", "enTaller": false, "historial": [{"fecha": "2026-07-21", "lectura": 40148, "tipo": "Preventivo", "origen": "excel"}]},
        {"id": "VH-110", "tipo": "ligera", "descripcion": "Ligera", "serie": "MR0CX3DD6N1329733", "marca": "TOYOTA", "modelo": "2022", "placas": "UP-1590-B", "enTaller": false, "historial": [{"fecha": "2026-01-10", "lectura": 170000, "tipo": "Preventivo", "origen": "excel"}, {"fecha": "2026-04-13", "lectura": 180000, "tipo": "Preventivo", "origen": "excel"}, {"fecha": "2026-09-18", "lectura": 190000, "tipo": "Preventivo", "origen": "excel"}]},
        {"id": "VH-113", "tipo": "ligera", "descripcion": "Ligera", "serie": "MR0CX3DD4P1341527", "marca": "TOYOTA", "modelo": "2023", "placas": "VS-5974-B", "enTaller": false, "historial": [{"fecha": "2026-03-04", "lectura": 100000, "tipo": "Preventivo", "origen": "excel"}]},
        {"id": "VH-114", "tipo": "ligera", "descripcion": "Ligera", "serie": "MR0CX3DD0P1422198", "marca": "TOYOTA", "modelo": "2023", "placas": "V55973B", "enTaller": false, "historial": [{"fecha": "2026-01-30", "lectura": 105000, "tipo": "Preventivo", "origen": "excel"}, {"fecha": "2026-03-23", "lectura": 116000, "tipo": "Preventivo", "origen": "excel"}, {"fecha": "2026-06-01", "lectura": 126000, "tipo": "Preventivo", "origen": "excel"}, {"fecha": "2026-08-05", "lectura": 136000, "tipo": "Preventivo", "origen": "excel"}]},
        {"id": "VH-116", "tipo": "ligera", "descripcion": "Ligera", "serie": "MR0CX3DDXR1424317", "marca": "TOYOTA", "modelo": "2024", "placas": "VT3267B", "enTaller": false, "historial": [{"fecha": "2026-08-07", "lectura": 59548, "tipo": "Preventivo", "origen": "excel"}]},
        {"id": "RAV-4", "tipo": "ligera", "descripcion": "Ligera", "serie": "WMX735B", "marca": "TOYOTA", "modelo": "2019", "placas": "WMX73B", "enTaller": false, "historial": [{"fecha": "2026-10-28", "lectura": 140000, "tipo": "Preventivo", "origen": "excel"}]},
        {"id": "VS-CABINA 01", "tipo": "cabina", "descripcion": "Cabina de operación", "serie": null, "marca": null, "modelo": null, "placas": null, "enTaller": false, "historial": [{"fecha": "2026-02-28", "lectura": 430, "tipo": "Preventivo", "origen": "excel"}, {"fecha": "2026-08-28", "lectura": 780, "tipo": "Preventivo", "origen": "excel"}]},
        {"id": "VS-CABINA 02", "tipo": "cabina", "descripcion": "Cabina de operación", "serie": null, "marca": null, "modelo": null, "placas": null, "enTaller": false, "historial": [{"fecha": "2026-05-14", "lectura": 1438, "tipo": "Preventivo", "origen": "excel"}]},
        {"id": "VS-CABINA 04", "tipo": "cabina", "descripcion": "Cabina de operación", "serie": null, "marca": null, "modelo": null, "placas": null, "enTaller": true, "historial": []}
    ];

    UNITS.forEach((u) => {
        u.lecturas = [];
        u.params = null; // { months, interval } cuando la unidad tiene parámetros propios
    });

    /**
     * LECTURAS DE OTROS MÓDULOS
     * ------------------------------------------------------------------
     * Punto de conexión para los módulos que reportan km u horas
     * (p. ej. VesDrive al cerrar un viaje). Cuando exista el endpoint:
     *
     *   const res = await fetch(`/operations/fleet/units/${encodeURIComponent(unitId)}/external-readings`,
     *       { headers: { Accept: 'application/json' } });
     *   return res.ok ? res.json() : [];
     *
     * Debe resolver un arreglo, del más reciente al más antiguo:
     *   [{ origen: 'vesdrive', fecha: 'YYYY-MM-DD', lectura: 123456, referencia: 'GV-0123' }]
     */
    async function fetchExternalReadings(unitId) { // eslint-disable-line no-unused-vars
        return [];
    }

    // ═══════════════════ ESTADO DE LA VISTA ═══════════════════
    const state = {
        search: '',
        type: 'all',
        status: 'all',
        view: 'status',
        year: new Date().getFullYear(),
        detailId: null,
        detailEditParams: false,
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
    const fmtSize = (b) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.ceil(b / 1024)} KB`);
    const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

    const relDays = (days) => {
        if (days === 0) return 'hoy';
        if (days > 0) return `en ${plural(days, 'día', 'días')}`;
        return `hace ${plural(-days, 'día', 'días')}`;
    };

    const clamp = (n, min = 0, max = 1) => Math.min(max, Math.max(min, n));
    const findUnit = (id) => UNITS.find((u) => u.id === id);

    const toast = (icon, title, timer = 2400) =>
        Swal.fire({ toast: true, position: 'top-end', icon, title, showConfirmButton: false, timer });

    /** Alerta al centro sin botón (acciones importantes). */
    const notify = (icon, title, html, timer = 2600) =>
        Swal.fire({ icon, title, html, showConfirmButton: false, timer });

    // ═══════════════════ REGLAS Y MOTOR DE CÁLCULO ═══════════════════

    /** Regla efectiva: tipo + parámetros (del tipo o propios de la unidad). */
    function ruleFor(u) {
        const p = u.params || PARAMS.types[u.tipo];
        return { ...TYPES[u.tipo], months: p.months, interval: p.interval, custom: !!u.params };
    }

    const ruleText = (r) => `Cada ${plural(r.months, 'mes', 'meses')} o ${fmtRead(r.interval, r.unit)}`;

    function readingPoints(u, extra = []) {
        return [...u.historial, ...u.lecturas, ...extra]
            .filter((p) => p.lectura != null)
            .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.lectura - b.lectura);
    }

    /** Uso promedio diario con los tramos en que la lectura crece. */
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

    /** Lectura máxima registrada hasta una fecha (para validar capturas). */
    const minReadingAt = (u, iso) => readingPoints(u)
        .filter((p) => p.fecha <= iso)
        .reduce((max, p) => Math.max(max, p.lectura), 0);

    /** Siguiente servicio desde una base: fecha límite, lectura límite y cuál llega primero. */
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

        const byUse = !!(projDate && projDate < limitDate);
        return {
            limitDate,
            limitRead,
            projDate,
            remaining,
            due: byUse ? projDate : limitDate,
            reason: byUse ? 'use' : 'date',
        };
    }

    /** Estado completo de una unidad. `extra` permite simular lecturas sin guardarlas. */
    function compute(u, extra = []) {
        const rule = ruleFor(u);
        const points = readingPoints(u, extra);
        const current = points.length ? points[points.length - 1] : null;
        const rate = dailyRate(points);
        const preventives = u.historial
            .filter((h) => h.tipo !== 'Correctivo')
            .sort((a, b) => a.fecha.localeCompare(b.fecha));
        const last = preventives[preventives.length - 1] || null;
        const now = today();

        const base = { u, rule, current, rate, last };
        if (!last) return { ...base, status: u.enTaller ? 'shop' : 'none' };

        const next = nextFrom(rule, last.fecha, last.lectura, current, rate);
        const daysLeft = diffDays(now, next.due);
        const lateByRead = next.remaining != null && next.remaining <= 0;
        const lateByDate = now > next.limitDate;

        // Lectura estimada a hoy (última real + uso promedio × días transcurridos)
        const daysSinceRead = current ? Math.max(0, diffDays(toDate(current.fecha), now)) : 0;
        const estimated = !!(current && rate && daysSinceRead > 0);
        const estRead = current ? current.lectura + (estimated ? rate * daysSinceRead : 0) : null;
        const estRemaining = next.limitRead != null && estRead != null ? next.limitRead - estRead : null;
        const lateByEstimate = !lateByRead && !lateByDate && daysLeft < 0;
        const soonUse = rule.interval * (1 - PARAMS.alertPct / 100);

        let status = 'ok';
        if (lateByRead || lateByDate || lateByEstimate) status = 'late';
        else if (daysLeft <= PARAMS.alertDays) status = 'soon';
        else if (estRemaining != null && estRemaining <= soonUse) status = 'soon';
        if (u.enTaller) status = 'shop';

        const totalDays = diffDays(toDate(last.fecha), next.limitDate) || 1;
        const pctTime = clamp(diffDays(toDate(last.fecha), now) / totalDays, 0, 1.5);
        const pctUse = estRemaining != null ? clamp((rule.interval - estRemaining) / rule.interval, 0, 1.5) : null;

        return {
            ...base, ...next, daysLeft, lateByRead, lateByDate, lateByEstimate,
            estimated, estRead, estRemaining, status, pctTime, pctUse,
        };
    }

    /** Servicios proyectados hasta una fecha (para el calendario). */
    function projectedServices(c, until) {
        if (!c.last || c.status === 'shop' || !c.due) return [];
        const { rule, rate } = c;
        const list = [{ date: c.due, reason: c.reason, first: true }];
        let base = c.due < today() ? today() : c.due;

        while (list.length < 60) {
            const byDate = addMonths(base, rule.months);
            const byUse = rate ? addDays(base, rule.interval / rate) : null;
            const useWins = !!(byUse && byUse < byDate);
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
            .map((u) => compute(u));
    }

    const byStatus = (c) => state.status === 'all'
        || c.status === state.status
        || (state.status === 'shop' && c.status === 'none');

    const groupByType = (list) => Object.keys(TYPES)
        .map((type) => ({ type, items: list.filter((c) => c.u.tipo === type) }))
        .filter((g) => g.items.length);

    // ═══════════════════ PIEZAS DE UI ═══════════════════
    const badge = (status) => `<span class="fp-badge fp-badge--${status}">${STATUS[status]}</span>`;

    function unitBlock(u, { withBadge = false } = {}) {
        const c = withBadge ? compute(u) : null;
        const sub = [u.descripcion, u.placas].filter(Boolean).map(esc).join(' · ');
        return `
            <div class="fp-unit">
                <span class="fp-unit__ico"><i class="fas ${TYPES[u.tipo].icon}"></i></span>
                <div><strong>${esc(u.id)}${u.params ? '<span class="fp-custom-tag" title="Parámetros propios">P</span>' : ''}</strong><small>${sub}</small></div>
            </div>
            ${c ? badge(c.status) : ''}`;
    }

    function bar(label, pct) {
        if (pct == null) return '';
        const cls = pct >= 1 ? 'is-late' : pct >= PARAMS.alertPct / 100 ? 'is-soon' : '';
        return `
            <div class="fp-bar">
                <span>${label}</span>
                <div class="fp-bar__track"><div class="fp-bar__fill ${cls}" style="width:${Math.min(pct, 1) * 100}%"></div></div>
                <b>${Math.round(pct * 100)}%</b>
            </div>`;
    }

    function nextCell(c) {
        if (!c.last) return '<span class="fp-sub">Registrar primer servicio</span>';

        const why = c.reason === 'use'
            ? '<span class="fp-why fp-why--use"><i class="fas fa-gauge-high"></i> Por uso</span>'
            : '<span class="fp-why"><i class="far fa-calendar"></i> Por fecha</span>';

        let sub;
        if (c.lateByRead) sub = `Excedido ${fmtRead(-c.remaining, c.rule.unit)}`;
        else if (c.lateByEstimate) sub = `Estimado ${relDays(c.daysLeft)} · actualiza la lectura`;
        else if (c.estRemaining != null) sub = `${relDays(c.daysLeft)} · faltan ${c.estimated ? '≈ ' : ''}${fmtRead(Math.max(0, c.estRemaining), c.rule.unit)}`;
        else sub = relDays(c.daysLeft);

        return `<span class="fp-num">${fmtDate(c.due)}</span>${why}<span class="fp-sub">${sub}</span>`;
    }

    // ═══════════════════ RENDER: KPIs ═══════════════════
    function renderKpis(list) {
        const count = { all: list.length, ok: 0, soon: 0, late: 0, shop: 0 };
        list.forEach((c) => { count[c.status === 'none' ? 'shop' : c.status]++; });
        Object.entries(count).forEach(([k, v]) => {
            const el = $(`[data-kpi="${k}"]`);
            if (el) el.textContent = v;
        });
    }

    // ═══════════════════ RENDER: VISTA ESTADO ═══════════════════
    function renderStatus(list) {
        const rows = list.filter(byStatus);
        let html = '';

        groupByType(rows).forEach(({ type, items }) => {
            html += `<tr class="fp-group"><td colspan="8"><i class="fas ${TYPES[type].icon}"></i>${TYPES[type].group} · ${items.length}</td></tr>`;
            items.forEach((c) => {
                const u = c.u;
                const unitLabel = c.rule.unit === 'km' ? 'Km' : 'Horas';
                html += `
                    <tr class="fp-row" data-id="${esc(u.id)}">
                        <td class="c-unit">${unitBlock(u)}</td>
                        <td class="col-brand">${esc(u.marca || '—')}<span class="fp-sub">${esc(u.modelo || '')}</span></td>
                        <td class="c-read ta-r" data-label="Lectura actual">
                            <span class="fp-num">${fmtRead(c.current?.lectura, c.rule.unit)}</span>
                            <span class="fp-sub">${c.current ? fmtDate(c.current.fecha) : ''}</span>
                            ${c.estimated ? `<span class="fp-sub fp-est" title="Estimada con el uso promedio">≈ ${fmtRead(c.estRead, c.rule.unit)} hoy</span>` : ''}
                        </td>
                        <td class="c-last" data-label="Último preventivo">
                            ${c.last ? `<span class="fp-num">${fmtDate(c.last.fecha)}</span><span class="fp-sub">${fmtRead(c.last.lectura, c.rule.unit)}</span>` : '<span class="fp-sub">—</span>'}
                        </td>
                        <td class="c-next" data-label="Próximo servicio">${nextCell(c)}</td>
                        <td class="c-prog col-progress" data-label="Avance del ciclo">
                            <div class="fp-bars">
                                ${c.last ? bar('Tiempo', c.pctTime) + bar(unitLabel, c.pctUse) : '<span class="fp-sub">—</span>'}
                            </div>
                        </td>
                        <td class="c-status">${badge(c.status)}</td>
                        <td class="c-act ta-c">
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
        const until = new Date(state.year, 11, 31);
        const curMonth = (i) => (isThisYear && i === now.getMonth() ? 'is-current' : '');

        $('#fp-year-label').textContent = state.year;
        $('#fp-year-today').hidden = isThisYear;
        $('#fp-cal-months').innerHTML = '<th class="fp-cal-unit">Unidad</th>'
            + MONTHS.map((m, i) => `<th class="fp-cal-month ${curMonth(i)}">${m}</th>`).join('');

        let html = '';
        groupByType(rows).forEach(({ type, items }) => {
            html += `<tr class="fp-group"><td class="fp-cal-unit"><i class="fas ${TYPES[type].icon}"></i>${TYPES[type].group}</td><td colspan="12"></td></tr>`;

            items.forEach((c) => {
                const cells = MONTHS.map(() => []);

                c.u.historial.forEach((h) => {
                    const d = toDate(h.fecha);
                    if (d.getFullYear() !== state.year) return;
                    cells[d.getMonth()].push(
                        `<span class="fp-chip fp-chip--done" title="Realizado · ${esc(h.tipo)}"><b>${String(d.getDate()).padStart(2, '0')}</b>${h.lectura != null ? fmtNum(h.lectura) : esc(h.tipo)}</span>`
                    );
                });

                projectedServices(c, until).forEach((p) => {
                    if (p.date.getFullYear() !== state.year) return;
                    const cls = !p.first ? 'proj' : c.status === 'late' ? 'late' : c.status === 'soon' ? 'soon' : 'ok';
                    const why = p.reason === 'use' ? 'por uso' : 'por fecha';
                    cells[p.date.getMonth()].push(
                        `<span class="fp-chip fp-chip--${cls}" title="${p.first ? 'Próximo servicio' : 'Proyectado'} (${why})"><b>${String(p.date.getDate()).padStart(2, '0')}</b>${why}</span>`
                    );
                });

                html += `
                    <tr class="fp-row" data-id="${esc(c.u.id)}">
                        <td class="fp-cal-unit">
                            <div class="fp-unit">
                                <div><strong>${esc(c.u.id)}</strong><small>${esc(c.u.descripcion)} · ${badge(c.status)}</small></div>
                            </div>
                        </td>
                        ${cells.map((chips, i) => `<td class="fp-cal-cell ${curMonth(i)}">${chips.join('')}</td>`).join('')}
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
        if (state.detailId && isOpen('modal-detail')) renderDetail();
    }

    // ═══════════════════ MODALES (base) ═══════════════════
    const isOpen = (id) => $(`#${id}`).classList.contains('is-open');

    function openModal(id) {
        const modal = $(`#${id}`);
        modal.style.zIndex = 2000 + $$('.fp-modal.is-open').length * 10;
        modal.classList.add('is-open');
        modal.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
    }

    function closeModal(id) {
        const modal = $(`#${id}`);
        modal.classList.remove('is-open');
        modal.setAttribute('aria-hidden', 'true');
        $$('.fp-picker.is-open', modal).forEach((p) => p.picker?.close());
        if (!$$('.fp-modal.is-open').length) document.body.style.overflow = '';
        if (id === 'modal-detail') {
            state.detailId = null;
            state.detailEditParams = false;
        }
    }

    function fieldError(input, message) {
        input.classList.toggle('is-invalid', !!message);
        const hint = $(`[data-error-for="${input.id}"]`);
        if (hint) hint.textContent = message || '';
    }

    function setUnitLabel(scope, u) {
        $$('[data-unit-label]', scope).forEach((el) => { el.textContent = u ? TYPES[u.tipo].unit : '—'; });
    }

    // ═══════════════════ SELECTOR DE UNIDAD (con búsqueda) ═══════════════════
    function createPicker(root, onChange) {
        let value = '';
        let focusIdx = -1;

        root.innerHTML = `
            <button type="button" class="fp-picker__trigger" aria-haspopup="listbox" aria-expanded="false"></button>
            <div class="fp-picker__panel" hidden>
                <div class="fp-picker__search">
                    <input type="search" class="fp-input" placeholder="Buscar por no. económico, placas o tipo..." autocomplete="off">
                </div>
                <ul class="fp-picker__list" role="listbox"></ul>
            </div>`;

        const trigger = $('.fp-picker__trigger', root);
        const panel = $('.fp-picker__panel', root);
        const input = $('input', panel);
        const listEl = $('.fp-picker__list', panel);

        const options = () => $$('.fp-picker__option', listEl);

        function paintTrigger() {
            const u = findUnit(value);
            trigger.innerHTML = u
                ? `${unitBlock(u, { withBadge: true })}<i class="fas fa-chevron-down fp-picker__caret"></i>`
                : '<i class="fas fa-magnifying-glass fp-picker__caret"></i><span class="fp-picker__placeholder">Selecciona o busca una unidad</span><i class="fas fa-chevron-down fp-picker__caret"></i>';
        }

        function paintList() {
            const q = input.value.trim().toLowerCase();
            let html = '';
            Object.keys(TYPES).forEach((type) => {
                const items = UNITS.filter((u) => u.tipo === type)
                    .filter((u) => !q || [u.id, u.descripcion, u.placas, u.marca, TYPES[type].label]
                        .join(' ').toLowerCase().includes(q));
                if (!items.length) return;
                html += `<li class="fp-picker__group">${TYPES[type].group}</li>`;
                html += items.map((u) => `
                    <li class="fp-picker__option ${u.id === value ? 'is-selected' : ''}" role="option" data-value="${esc(u.id)}">
                        ${unitBlock(u, { withBadge: true })}
                    </li>`).join('');
            });
            listEl.innerHTML = html || '<li class="fp-picker__empty">Sin coincidencias</li>';
            focusIdx = -1;
        }

        function focusOption(i) {
            const opts = options();
            if (!opts.length) return;
            focusIdx = (i + opts.length) % opts.length;
            opts.forEach((o, k) => o.classList.toggle('is-focus', k === focusIdx));
            opts[focusIdx].scrollIntoView({ block: 'nearest' });
        }

        const api = {
            get value() { return value; },
            set(id, silent = false) {
                value = id || '';
                root.classList.remove('is-invalid');
                paintTrigger();
                if (!silent) onChange(findUnit(value));
            },
            open() {
                root.classList.add('is-open');
                trigger.setAttribute('aria-expanded', 'true');
                panel.hidden = false;
                input.value = '';
                paintList();
                setTimeout(() => input.focus(), 30);
            },
            close() {
                root.classList.remove('is-open');
                trigger.setAttribute('aria-expanded', 'false');
                panel.hidden = true;
            },
            invalid(on) { root.classList.toggle('is-invalid', on); },
        };

        trigger.addEventListener('click', () => (panel.hidden ? api.open() : api.close()));
        input.addEventListener('input', paintList);
        input.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); focusOption(focusIdx + 1); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); focusOption(focusIdx - 1); }
            else if (e.key === 'Enter') {
                e.preventDefault();
                const opt = options()[focusIdx] || (options().length === 1 ? options()[0] : null);
                if (opt) { api.set(opt.dataset.value); api.close(); trigger.focus(); }
            }
        });
        listEl.addEventListener('click', (e) => {
            const opt = e.target.closest('.fp-picker__option');
            if (!opt) return;
            api.set(opt.dataset.value);
            api.close();
        });
        document.addEventListener('mousedown', (e) => {
            if (!root.contains(e.target)) api.close();
        });

        root.picker = api;
        paintTrigger();
        return api;
    }

    // ═══════════════════ ATAJOS DE LECTURA (fuentes) ═══════════════════
    /**
     * Pinta los atajos para llenar la lectura: última registrada, estimada
     * y las que reporten otros módulos. Al hacer clic llenan el campo y
     * guardan el origen de la lectura.
     */
    async function renderSources(box, u, form) {
        if (!u) { box.innerHTML = ''; return; }
        const c = compute(u);
        const unit = c.rule.unit;
        const chips = [];

        if (c.current) {
            chips.push({ origen: 'manual', lectura: c.current.lectura, fecha: null, icon: 'fa-clock-rotate-left', text: `Última: <b>${fmtRead(c.current.lectura, unit)}</b>` });
        }
        if (c.estimated) {
            chips.push({ origen: 'manual', lectura: Math.round(c.estRead), fecha: null, icon: 'fa-wand-magic-sparkles', text: `Estimada hoy: <b>≈ ${fmtRead(c.estRead, unit)}</b>` });
        }

        const paint = (ext, loading) => {
            box.innerHTML = [...chips, ...ext].map((s, i) => `
                <button type="button" class="fp-source ${s.ext ? 'fp-source--ext' : ''}" data-i="${i}">
                    <i class="fas ${s.icon}"></i><span>${s.text}</span>
                </button>`).join('')
                + (loading ? '<span class="fp-source fp-source--ext"><i class="fas fa-spinner fa-spin"></i> Consultando otros módulos…</span>' : '');
            box.onclick = (e) => {
                const b = e.target.closest('.fp-source[data-i]');
                if (!b) return;
                const s = [...chips, ...ext][Number(b.dataset.i)];
                form.reading.value = s.lectura;
                if (s.fecha) form.date.value = s.fecha;
                form.origin = s.origen;
                $$('.fp-source', box).forEach((x) => x.classList.toggle('is-active', x === b));
                fieldError(form.reading, '');
                form.onInput();
            };
        };

        paint([], true);
        let ext = [];
        try {
            const res = await fetchExternalReadings(u.id);
            ext = (res || []).slice(0, 3).map((r) => ({
                ...r,
                ext: true,
                icon: SOURCES[r.origen]?.icon || 'fa-plug',
                text: `${esc(SOURCES[r.origen]?.label || r.origen)}: <b>${fmtRead(r.lectura, unit)}</b> · ${fmtDate(r.fecha)}${r.referencia ? ' · ' + esc(r.referencia) : ''}`,
            }));
        } catch (e) {
            ext = [];
        }
        if (form.unitId() === u.id) paint(ext, false);
    }

    // ═══════════════════ MODAL: REGISTRAR MANTENIMIENTO ═══════════════════
    const svc = {
        picker: null,
        origin: 'manual',
        type: 'Preventivo',
        file: null,
        get date() { return $('#svc-date'); },
        get reading() { return $('#svc-reading'); },
        unitId: () => svc.picker.value,
        onInput: () => renderServiceSummary(),
    };

    function pdfError(file) {
        if (!file) return null;
        const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
        if (!isPdf) return 'El formato debe ser un archivo PDF.';
        if (file.size > MAX_PDF) return `El PDF pesa ${fmtSize(file.size)}; el máximo es 10 MB.`;
        return null;
    }

    const toPdf = (file) => ({ name: file.name, size: file.size, url: URL.createObjectURL(file) });

    function setServiceFile(file) {
        const err = pdfError(file);
        if (err) { toast('error', err, 3000); return; }
        svc.file = file || null;
        $('#svc-drop').hidden = !!svc.file;
        $('#svc-file-chip').hidden = !svc.file;
        if (svc.file) {
            $('#svc-file-chip [data-file-name]').textContent = svc.file.name;
            $('#svc-file-chip [data-file-size]').textContent = fmtSize(svc.file.size);
        }
        $('#svc-file').value = '';
    }

    function setServiceType(type) {
        svc.type = type;
        $$('#svc-type button').forEach((b) => {
            const on = b.dataset.value === type;
            b.classList.toggle('active', on);
            b.setAttribute('aria-checked', String(on));
        });
        renderServiceSummary();
    }

    function openService(unitId = '') {
        $('#form-service').reset();
        svc.origin = 'manual';
        setServiceFile(null);
        setServiceType('Preventivo');
        svc.date.value = toISO(today());
        svc.date.max = toISO(today());
        fieldError(svc.reading, '');
        fieldError(svc.date, '');
        svc.picker.set(unitId);
        openModal('modal-service');
        if (!unitId) setTimeout(() => svc.picker.open(), 150);
        else setTimeout(() => svc.reading.focus(), 150);
    }

    function onServiceUnit(u) {
        setUnitLabel($('#form-service'), u);
        svc.origin = 'manual';
        const c = u ? compute(u) : null;
        // No se prellena: la lectura del servicio debe ser real (usa los atajos o captúrala)
        svc.reading.value = '';
        svc.reading.placeholder = c?.current ? `Última: ${fmtNum(c.current.lectura)}` : '0';
        fieldError(svc.reading, '');
        renderSources($('#svc-sources'), u, svc);
        renderServiceSummary();
    }

    function renderServiceSummary() {
        const box = $('#svc-summary');
        const u = findUnit(svc.picker.value);

        if (!u) {
            box.innerHTML = '<div class="fp-sum-empty"><i class="fas fa-truck-fast"></i>Elige una unidad para ver su información y cómo queda el siguiente servicio.</div>';
            return;
        }

        const c = compute(u);
        const r = c.rule;
        const dateISO = svc.date.value;
        const read = svc.reading.value === '' ? null : Number(svc.reading.value);

        let next = '';
        if (svc.type === 'Correctivo') {
            next = `
                <div class="fp-sum-block fp-sum-next">
                    <h5>Siguiente preventivo</h5>
                    <div class="fp-sum-option is-winner"><span>${c.last ? (c.reason === 'use' ? 'Por uso' : 'Por fecha') : '—'}</span><b>${c.last ? fmtDate(c.due) : 'Sin preventivo'}</b></div>
                    <p class="fp-sum-note">Un correctivo no reinicia el ciclo: el próximo preventivo se mantiene.</p>
                </div>`;
        } else if (dateISO) {
            const extra = read != null ? [{ fecha: dateISO, lectura: read }] : [];
            const rate = dailyRate(readingPoints(u, extra));
            const n = nextFrom(r, dateISO, read, read != null ? { fecha: dateISO, lectura: read } : null, rate);
            const byUseText = n.limitRead != null
                ? `${fmtRead(n.limitRead, r.unit)}${n.projDate ? `<br><small>≈ ${fmtDate(n.projDate)}</small>` : ''}`
                : '—';
            next = `
                <div class="fp-sum-block fp-sum-next">
                    <h5>Siguiente servicio</h5>
                    <div class="fp-sum-option ${n.reason === 'date' ? 'is-winner' : ''}"><span><i class="far fa-calendar"></i> Por fecha</span><b>${fmtDate(n.limitDate)}</b></div>
                    <div class="fp-sum-option ${n.reason === 'use' ? 'is-winner' : ''}"><span><i class="fas fa-gauge-high"></i> Por ${r.unit === 'km' ? 'km' : 'horas'}</span><b style="text-align:right">${byUseText}</b></div>
                    <p class="fp-sum-note">Se programa con lo que ocurra primero${n.reason === 'use' ? ': el uso llega antes que la fecha.' : '.'}</p>
                </div>`;
        }

        box.innerHTML = `
            <div class="fp-sum-block">
                <h5>Unidad ${badge(c.status)}</h5>
                <div class="fp-sum-row"><span>Lectura actual</span><b>${fmtRead(c.current?.lectura, r.unit)}</b></div>
                ${c.estimated ? `<div class="fp-sum-row"><span>Estimada hoy</span><b class="fp-est">≈ ${fmtRead(c.estRead, r.unit)}</b></div>` : ''}
                <div class="fp-sum-row"><span>Último preventivo</span><b>${c.last ? fmtDate(c.last.fecha) : '—'}</b></div>
                <div class="fp-sum-row"><span>Uso promedio</span><b>${c.rate ? `${c.rate.toFixed(r.unit === 'km' ? 0 : 1)} ${r.unit}/día` : '—'}</b></div>
            </div>
            <div class="fp-sum-block">
                <h5>Parámetros ${r.custom ? '<span class="fp-custom-tag">Propios</span>' : ''}<button type="button" class="fp-link" data-edit-params="${esc(u.id)}">Cambiar</button></h5>
                <div class="fp-sum-row"><span>Tiempo</span><b>Cada ${plural(r.months, 'mes', 'meses')}</b></div>
                <div class="fp-sum-row"><span>Uso</span><b>Cada ${fmtRead(r.interval, r.unit)}</b></div>
            </div>
            ${next}`;
    }

    function submitService(e) {
        e.preventDefault();
        const u = findUnit(svc.picker.value);
        const dateISO = svc.date.value;
        const read = svc.reading.value === '' ? null : Number(svc.reading.value);
        let ok = true;

        svc.picker.invalid(!u);
        if (!u) ok = false;

        if (!dateISO || dateISO > toISO(today())) {
            fieldError(svc.date, 'La fecha no puede ser futura.');
            ok = false;
        } else fieldError(svc.date, '');

        if (u) {
            const min = minReadingAt(u, dateISO);
            if (read == null || read < 0) { fieldError(svc.reading, 'Captura la lectura del servicio.'); ok = false; }
            else if (read < min) { fieldError(svc.reading, `No puede ser menor a ${fmtRead(min, TYPES[u.tipo].unit)} (ya registrada a esa fecha).`); ok = false; }
            else fieldError(svc.reading, '');
        }

        if (!ok) { toast('warning', 'Revisa los campos marcados'); return; }

        u.historial.push({
            fecha: dateISO,
            lectura: read,
            tipo: svc.type,
            origen: svc.origin,
            realizo: $('#svc-by').value.trim(),
            obs: $('#svc-notes').value.trim(),
            pdf: svc.file ? toPdf(svc.file) : null,
        });
        if (svc.type === 'Preventivo') u.enTaller = false;
        svc.file = null;

        const c = compute(u);
        closeModal('modal-service');
        render();

        notify('success', 'Mantenimiento registrado', svc.type === 'Preventivo'
            ? `Siguiente servicio de <b>${esc(u.id)}</b>:<br><b>${fmtDate(c.due)}</b> ${c.reason === 'use' ? '(por uso)' : `o a los <b>${fmtRead(c.limitRead, c.rule.unit)}</b>`}`
            : `Se registró el correctivo de <b>${esc(u.id)}</b>. El ciclo preventivo no cambia.`);
    }

    // ═══════════════════ MODAL: ACTUALIZAR LECTURA ═══════════════════
    const rd = {
        picker: null,
        origin: 'manual',
        get date() { return $('#rd-date'); },
        get reading() { return $('#rd-reading'); },
        unitId: () => rd.picker.value,
        onInput: () => updateReadingAlert(),
    };

    function openReading(unitId = '') {
        $('#form-reading').reset();
        rd.origin = 'manual';
        rd.date.value = toISO(today());
        rd.date.max = toISO(today());
        fieldError(rd.reading, '');
        fieldError(rd.date, '');
        rd.picker.set(unitId);
        openModal('modal-reading');
        if (!unitId) setTimeout(() => rd.picker.open(), 150);
        else setTimeout(() => rd.reading.focus(), 150);
    }

    function onReadingUnit(u) {
        setUnitLabel($('#form-reading'), u);
        rd.origin = 'manual';
        rd.reading.value = '';
        fieldError(rd.reading, '');
        renderSources($('#rd-sources'), u, rd);
        updateReadingAlert();
    }

    function updateReadingAlert() {
        const u = findUnit(rd.picker.value);
        const dateISO = rd.date.value;
        const read = rd.reading.value === '' ? null : Number(rd.reading.value);
        const box = $('#rd-alert');

        if (!u) { box.hidden = true; return; }

        const r = ruleFor(u);
        if (read == null || !dateISO) {
            box.className = 'fp-alert fp-alert--info';
            box.innerHTML = `<i class="fas fa-circle-info"></i><div>${esc(u.id)}: ${ruleText(r).toLowerCase()}, lo que ocurra primero. Captura la lectura para ver cómo queda el siguiente servicio.</div>`;
            box.hidden = false;
            return;
        }

        const c = compute(u, [{ fecha: dateISO, lectura: read }]);
        if (!c.last || c.limitRead == null) { box.hidden = true; return; }

        let cls;
        let icon;
        let msg;
        if (c.lateByRead) {
            cls = 'late'; icon = 'fa-triangle-exclamation';
            msg = `Superó el límite de <b>${fmtRead(c.limitRead, r.unit)}</b> por ${fmtRead(-c.remaining, r.unit)}. <b>Hay que hacer el mantenimiento ya.</b>`;
        } else if (c.status === 'soon' || c.status === 'late') {
            cls = 'soon'; icon = 'fa-clock';
            msg = `Faltan <b>${fmtRead(c.remaining, r.unit)}</b>. Próximo servicio ${c.reason === 'use' ? '<b>adelantado</b> al' : 'el'} <b>${fmtDate(c.due)}</b>.`;
        } else {
            cls = 'ok'; icon = 'fa-circle-check';
            msg = `Faltan <b>${fmtRead(c.remaining, r.unit)}</b>. Próximo servicio: <b>${fmtDate(c.due)}</b> (${c.reason === 'use' ? 'por uso' : 'por fecha'}).`;
        }

        box.className = `fp-alert fp-alert--${cls}`;
        box.innerHTML = `<i class="fas ${icon}"></i><div>${msg}</div>`;
        box.hidden = false;
    }

    function submitReading(e) {
        e.preventDefault();
        const u = findUnit(rd.picker.value);
        const dateISO = rd.date.value;
        const read = rd.reading.value === '' ? null : Number(rd.reading.value);
        let ok = true;

        rd.picker.invalid(!u);
        if (!u) ok = false;

        if (!dateISO || dateISO > toISO(today())) { fieldError(rd.date, 'La fecha no puede ser futura.'); ok = false; }
        else fieldError(rd.date, '');

        if (u) {
            const min = minReadingAt(u, dateISO);
            if (read == null || read <= 0) { fieldError(rd.reading, 'Captura la lectura.'); ok = false; }
            else if (read < min) { fieldError(rd.reading, `No puede ser menor a ${fmtRead(min, TYPES[u.tipo].unit)}.`); ok = false; }
            else fieldError(rd.reading, '');
        }

        if (!ok) { toast('warning', 'Revisa los campos marcados'); return; }

        u.lecturas.push({ fecha: dateISO, lectura: read, origen: rd.origin });
        const c = compute(u);
        closeModal('modal-reading');
        render();

        if (c.status === 'late' && c.lateByRead) {
            Swal.fire({
                icon: 'warning',
                title: 'Mantenimiento vencido por uso',
                html: `<b>${esc(u.id)}</b> superó los <b>${fmtRead(c.limitRead, c.rule.unit)}</b>. ¿Registrar el mantenimiento ahora?`,
                showCancelButton: true,
                confirmButtonText: 'Registrar mantenimiento',
                cancelButtonText: 'Después',
                confirmButtonColor: '#1f3350',
                cancelButtonColor: '#7a8699',
                reverseButtons: true,
            }).then((res) => { if (res.isConfirmed) openService(u.id); });
        } else {
            toast('success', c.reason === 'use' && c.last
                ? `Lectura guardada · servicio adelantado al ${fmtDate(c.due)}`
                : 'Lectura guardada', 2800);
        }
    }

    // ═══════════════════ MODAL: PARÁMETROS ═══════════════════
    function openParams() {
        $('#params-types').innerHTML = Object.entries(TYPES).map(([type, t]) => `
            <div class="fp-param">
                <div class="fp-param__name">
                    <span class="fp-unit__ico"><i class="fas ${t.icon}"></i></span>
                    <div><strong>${t.group}</strong><small>${plural(UNITS.filter((u) => u.tipo === type).length, 'unidad', 'unidades')}</small></div>
                </div>
                <div class="fp-input-group">
                    <input type="number" class="fp-input" min="1" max="60" step="1" data-param="${type}" data-key="months" value="${PARAMS.types[type].months}" aria-label="Meses ${t.group}">
                    <span class="fp-input-group__suffix">meses</span>
                </div>
                <span class="fp-param__or">o</span>
                <div class="fp-input-group">
                    <input type="number" class="fp-input" min="1" step="1" data-param="${type}" data-key="interval" value="${PARAMS.types[type].interval}" aria-label="Intervalo ${t.group}">
                    <span class="fp-input-group__suffix">${t.unit}</span>
                </div>
            </div>`).join('');

        $('#prm-days').value = PARAMS.alertDays;
        $('#prm-pct').value = PARAMS.alertPct;
        renderCustomList();
        openModal('modal-params');
    }

    function renderCustomList() {
        const custom = UNITS.filter((u) => u.params);
        $('#params-custom').innerHTML = custom.length ? `
            <h6>Unidades con parámetros propios</h6>
            ${custom.map((u) => `
                <div class="fp-custom-item">
                    <span><b>${esc(u.id)}</b> · ${ruleText(ruleFor(u)).toLowerCase()}</span>
                    <button type="button" class="fp-link" data-reset-params="${esc(u.id)}">Usar los del tipo</button>
                </div>`).join('')}` : '';
    }

    function submitParams(e) {
        e.preventDefault();
        let ok = true;
        const next = {};

        $$('[data-param]', $('#form-params')).forEach((input) => {
            const v = Number(input.value);
            const bad = !Number.isInteger(v) || v < 1 || (input.dataset.key === 'months' && v > 60);
            input.classList.toggle('is-invalid', bad);
            if (bad) ok = false;
            next[input.dataset.param] = { ...(next[input.dataset.param] || {}), [input.dataset.key]: v };
        });

        const days = Number($('#prm-days').value);
        const pct = Number($('#prm-pct').value);
        const badDays = !Number.isInteger(days) || days < 1 || days > 180;
        const badPct = !Number.isInteger(pct) || pct < 50 || pct > 99;
        $('#prm-days').classList.toggle('is-invalid', badDays);
        $('#prm-pct').classList.toggle('is-invalid', badPct);
        if (badDays || badPct) ok = false;

        if (!ok) { toast('warning', 'Revisa los valores marcados'); return; }

        Object.assign(PARAMS.types, next);
        PARAMS.alertDays = days;
        PARAMS.alertPct = pct;

        closeModal('modal-params');
        render();
        if (isOpen('modal-service')) renderServiceSummary();
        notify('success', 'Parámetros guardados', 'Los próximos servicios se recalcularon.');
    }

    // ═══════════════════ MODAL: DETALLE ═══════════════════
    function openDetail(id) {
        state.detailId = id;
        state.detailEditParams = false;
        renderDetail();
        openModal('modal-detail');
    }

    function renderDetail() {
        const u = findUnit(state.detailId);
        if (!u) return;
        const c = compute(u);
        const r = c.rule;
        const unit = r.unit;

        $('#modal-detail-title').textContent = `${u.id} · ${u.descripcion}`;
        $('#dt-subtitle').textContent = `Unidad ${r.label.toLowerCase()}`;
        $('#dt-icon').innerHTML = `<i class="fas ${r.icon}"></i>`;
        $('#dt-badge').className = `fp-badge fp-badge--${c.status}`;
        $('#dt-badge').textContent = STATUS[c.status];
        $('#dt-shop').checked = !!u.enTaller;

        const info = [
            ['Tipo', r.label],
            ['Marca', u.marca || '—'],
            ['Modelo', u.modelo || '—'],
            ['Placas', u.placas || '—'],
            ['No. de serie', u.serie || '—'],
        ];

        const nextTxt = c.last
            ? `<strong>${fmtDate(c.due)}</strong><span>${c.reason === 'use' ? 'Adelantado por uso' : 'Por fecha'} · ${relDays(c.daysLeft)}${c.lateByEstimate ? ' (estimado)' : ''}</span>`
            : '<strong>—</strong><span>Registrar primer servicio</span>';

        const params = state.detailEditParams ? `
            <div class="fp-dt-params">
                <div class="fp-dt-params__edit">
                    <span>Cada</span>
                    <div class="fp-input-group"><input type="number" class="fp-input" id="dt-p-months" min="1" max="60" value="${r.months}"><span class="fp-input-group__suffix">meses</span></div>
                    <span>o cada</span>
                    <div class="fp-input-group"><input type="number" class="fp-input" id="dt-p-interval" min="1" value="${r.interval}"><span class="fp-input-group__suffix">${unit}</span></div>
                    <button type="button" class="fp-btn fp-btn--primary fp-btn--sm" data-dt="params-save">Guardar</button>
                    <button type="button" class="fp-btn fp-btn--cancel fp-btn--sm" data-dt="params-cancel">Cancelar</button>
                </div>
            </div>` : `
            <div class="fp-dt-params">
                <span><b>${ruleText(r)}</b>, lo que ocurra primero · ${r.custom ? '<span class="fp-custom-tag">Propios de la unidad</span>' : `<span class="fp-sub" style="display:inline">del tipo ${r.label.toLowerCase()}</span>`}</span>
                <span>
                    ${r.custom ? '<button type="button" class="fp-link" data-dt="params-reset">Usar los del tipo</button> · ' : ''}
                    <button type="button" class="fp-link" data-dt="params-edit">Personalizar</button>
                </span>
            </div>`;

        const events = [
            ...u.historial.map((h, idx) => ({ ...h, kind: 'service', idx })),
            ...u.lecturas.map((l) => ({ ...l, kind: 'reading' })),
        ].sort((a, b) => b.fecha.localeCompare(a.fecha));

        const origin = (o) => {
            const s = SOURCES[o] || SOURCES.manual;
            return `<span class="fp-origin"><i class="fas ${s.icon}"></i>${s.label}</span>`;
        };

        $('#dt-body').innerHTML = `
            <div class="fp-dt-info">
                ${info.map(([k, v]) => `<div><small>${k}</small><strong>${esc(v)}</strong></div>`).join('')}
            </div>

            <div class="fp-dt-stats">
                <div class="fp-dt-stat">
                    <small>Lectura actual</small>
                    <strong>${fmtRead(c.current?.lectura, unit)}</strong>
                    <span>${c.current ? fmtDate(c.current.fecha) : 'Sin lecturas'}${c.estimated ? ` · ≈ ${fmtRead(c.estRead, unit)} hoy` : ''}</span>
                </div>
                <div class="fp-dt-stat">
                    <small>Próximo servicio</small>
                    ${nextTxt}
                </div>
                <div class="fp-dt-stat">
                    <small>Uso promedio</small>
                    <strong>${c.rate ? `${c.rate.toFixed(unit === 'km' ? 0 : 1)} ${unit}/día` : '—'}</strong>
                    <span>${c.rate ? 'Calculado con el historial' : 'Faltan lecturas para calcularlo'}</span>
                </div>
            </div>

            <div class="fp-dt-section">
                <h4><span><i class="fas fa-sliders"></i> Parámetros de mantenimiento</span></h4>
                ${params}
            </div>

            ${c.last ? `
            <div class="fp-dt-section">
                <h4><span><i class="fas fa-bars-progress"></i> Avance del ciclo actual</span></h4>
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
                <h4><span><i class="fas fa-clock-rotate-left"></i> Historial</span></h4>
                <div class="fp-dt-table">
                    <table class="fp-table">
                        <thead><tr><th>Fecha</th><th>Registro</th><th class="ta-r">Lectura</th><th>Origen</th><th>Realizó</th><th>Observaciones</th><th class="ta-c">Formato</th></tr></thead>
                        <tbody>
                            ${events.length ? events.map((e) => `
                                <tr>
                                    <td class="fp-num">${fmtDate(e.fecha)}</td>
                                    <td>${e.kind === 'reading'
                                        ? '<span class="fp-tag fp-tag--read">Lectura</span>'
                                        : `<span class="fp-tag ${e.tipo === 'Correctivo' ? 'fp-tag--corr' : ''}">${esc(e.tipo)}</span>`}</td>
                                    <td class="ta-r fp-num">${fmtRead(e.lectura, unit)}</td>
                                    <td>${origin(e.origen)}</td>
                                    <td>${esc(e.realizo || '—')}</td>
                                    <td class="fp-wrap">${esc(e.obs || '—')}</td>
                                    <td class="ta-c">${e.kind !== 'service' ? '<span class="fp-sub">—</span>'
                                        : e.pdf
                                            ? `<a class="fp-pdf-link" href="${e.pdf.url}" target="_blank" rel="noopener" title="${esc(e.pdf.name)}"><i class="fas fa-file-pdf"></i> Ver</a>`
                                            : `<button type="button" class="fp-pdf-link fp-pdf-up" data-upload="${e.idx}"><i class="fas fa-upload"></i> Subir</button>`}</td>
                                </tr>`).join('')
                                : '<tr><td colspan="7" class="ta-c fp-sub">Sin registros</td></tr>'}
                        </tbody>
                    </table>
                </div>
            </div>`;
    }

    function saveUnitParams(u, months, interval) {
        const bad = (v, max) => !Number.isInteger(v) || v < 1 || (max && v > max);
        if (bad(months, 60) || bad(interval)) {
            toast('warning', 'Captura valores enteros mayores a cero');
            return false;
        }
        const t = PARAMS.types[u.tipo];
        u.params = months === t.months && interval === t.interval ? null : { months, interval };
        return true;
    }

    // ═══════════════════ EVENTOS ═══════════════════
    function bindEvents() {
        let t;
        $('#fp-search').addEventListener('input', (e) => {
            clearTimeout(t);
            t = setTimeout(() => { state.search = e.target.value; render(); }, 150);
        });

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

        $('#fp-kpis').addEventListener('click', (e) => {
            const k = e.target.closest('.fp-kpi');
            if (!k) return;
            $$('#fp-kpis .fp-kpi').forEach((x) => x.classList.toggle('active', x === k));
            state.status = k.dataset.status;
            render();
        });

        $('#fp-year-prev').addEventListener('click', () => { state.year--; render(); });
        $('#fp-year-next').addEventListener('click', () => { state.year++; render(); });
        $('#fp-year-today').addEventListener('click', () => { state.year = today().getFullYear(); render(); });

        $$('[data-open]').forEach((b) => b.addEventListener('click', () => {
            if (b.dataset.open === 'service') openService();
            else if (b.dataset.open === 'reading') openReading();
            else openParams();
        }));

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
            const picker = $('.fp-picker.is-open');
            if (picker) { picker.picker.close(); return; }
            const open = $$('.fp-modal.is-open').sort((a, b) => (+a.style.zIndex) - (+b.style.zIndex));
            if (open.length) closeModal(open[open.length - 1].id);
        });

        // ── Registrar mantenimiento
        svc.picker = createPicker($('[data-picker="service"]'), onServiceUnit);
        $('#svc-type').addEventListener('click', (e) => {
            const b = e.target.closest('button');
            if (b) setServiceType(b.dataset.value);
        });
        svc.date.addEventListener('change', () => { fieldError(svc.date, ''); renderServiceSummary(); });
        svc.reading.addEventListener('input', () => {
            svc.origin = 'manual';
            $$('#svc-sources .fp-source').forEach((x) => x.classList.remove('is-active'));
            fieldError(svc.reading, '');
            renderServiceSummary();
        });
        $('#form-service').addEventListener('submit', submitService);
        $('#svc-summary').addEventListener('click', (e) => {
            const b = e.target.closest('[data-edit-params]');
            if (!b) return;
            openDetail(b.dataset.editParams);
            state.detailEditParams = true;
            renderDetail();
        });

        // PDF: clic, arrastrar y soltar, quitar
        const drop = $('#svc-drop');
        $('#svc-file').addEventListener('change', (e) => setServiceFile(e.target.files[0]));
        ['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('is-over'); }));
        ['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('is-over'); }));
        drop.addEventListener('drop', (e) => setServiceFile(e.dataTransfer.files[0]));
        $('#svc-file-remove').addEventListener('click', () => setServiceFile(null));

        // ── Actualizar lectura
        rd.picker = createPicker($('[data-picker="reading"]'), onReadingUnit);
        rd.date.addEventListener('change', () => { fieldError(rd.date, ''); updateReadingAlert(); });
        rd.reading.addEventListener('input', () => {
            rd.origin = 'manual';
            $$('#rd-sources .fp-source').forEach((x) => x.classList.remove('is-active'));
            fieldError(rd.reading, '');
            updateReadingAlert();
        });
        $('#form-reading').addEventListener('submit', submitReading);

        // ── Parámetros
        $('#form-params').addEventListener('submit', submitParams);
        $('#params-custom').addEventListener('click', (e) => {
            const b = e.target.closest('[data-reset-params]');
            if (!b) return;
            findUnit(b.dataset.resetParams).params = null;
            renderCustomList();
            render();
            toast('success', `${b.dataset.resetParams} usa de nuevo los parámetros del tipo`);
        });

        // ── Detalle
        let uploadIdx = null;
        $('#dt-body').addEventListener('click', (e) => {
            const u = findUnit(state.detailId);
            if (!u) return;

            const up = e.target.closest('[data-upload]');
            if (up) { uploadIdx = Number(up.dataset.upload); $('#dt-file').click(); return; }

            const act = e.target.closest('[data-dt]')?.dataset.dt;
            if (act === 'params-edit') { state.detailEditParams = true; renderDetail(); $('#dt-p-months')?.focus(); }
            if (act === 'params-cancel') { state.detailEditParams = false; renderDetail(); }
            if (act === 'params-reset') {
                u.params = null;
                render();
                toast('success', 'La unidad usa los parámetros del tipo');
            }
            if (act === 'params-save') {
                if (!saveUnitParams(u, Number($('#dt-p-months').value), Number($('#dt-p-interval').value))) return;
                state.detailEditParams = false;
                render();
                if (isOpen('modal-service')) renderServiceSummary();
                notify('success', 'Parámetros actualizados', `${esc(u.id)}: ${ruleText(ruleFor(u)).toLowerCase()}.`, 2200);
            }
        });

        $('#dt-file').addEventListener('change', (e) => {
            const file = e.target.files[0];
            e.target.value = '';
            const u = findUnit(state.detailId);
            if (!file || !u || uploadIdx == null) return;
            const err = pdfError(file);
            if (err) { toast('error', err, 3000); return; }
            u.historial[uploadIdx].pdf = toPdf(file);
            uploadIdx = null;
            renderDetail();
            toast('success', 'Formato cargado');
        });

        $('#dt-service').addEventListener('click', () => openService(state.detailId));
        $('#dt-reading').addEventListener('click', () => openReading(state.detailId));
        $('#dt-shop').addEventListener('change', (e) => {
            const u = findUnit(state.detailId);
            if (!u) return;
            u.enTaller = e.target.checked;
            render();
            toast('info', u.enTaller ? `${u.id} marcada en taller` : `${u.id} de vuelta en operación`);
        });
    }

    // ═══════════════════ INIT ═══════════════════
    document.addEventListener('DOMContentLoaded', () => {
        bindEvents();
        render();
    });
})();
