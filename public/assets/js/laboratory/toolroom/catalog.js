/* ==========================================================
   TOOL ROOM · CATÁLOGO (categorías, equipos, parámetros y certificados)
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
            if (response.status === 413) throw new Error('El archivo es demasiado grande para el servidor (revisa el límite de subida)');
            const firstError = data.errors ? Object.values(data.errors)[0]?.[0] : null;
            throw new Error(firstError || data.message || `Error ${response.status}`);
        }
        return data;
    }

    /**
     * Bloquea el botón mientras se guarda y muestra "Guardando…" con un spinner,
     * para que se vea que algo está pasando. Al terminar regresa el texto original.
     */
    async function withBusy(button, task, label = 'Guardando…') {
        if (!button) return task();
        if (button.disabled) return undefined;

        const original = button.innerHTML;
        button.style.minWidth = `${button.offsetWidth}px`;   // el botón no cambia de tamaño
        button.disabled = true;
        button.classList.add('cat-is-busy');
        button.setAttribute('aria-busy', 'true');
        button.innerHTML = `<span class="cat-btn-spinner" aria-hidden="true"></span>${label}`;
        try {
            return await task();
        } finally {
            button.innerHTML = original;
            button.disabled = false;
            button.classList.remove('cat-is-busy');
            button.removeAttribute('aria-busy');
            button.style.minWidth = '';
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
            <tr class="cat-skeleton-row">
                ${Array.from({ length: columns }, (_, c) =>
                    `<td><span class="cat-skeleton" style="width: ${widths[(r + c) % widths.length]}%"></span></td>`).join('')}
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
                icon: ['error', 'warning', 'info'].includes(type) ? type : 'success',
                title: message,
                showConfirmButton: false,
                timer: type === 'success' ? 3000 : 4200,
                timerProgressBar: true,
                didOpen: (el) => {
                    el.addEventListener('mouseenter', window.Swal.stopTimer);
                    el.addEventListener('mouseleave', window.Swal.resumeTimer);
                },
            });
            return;
        }

        let container = document.getElementById('cat-toast-container');
        if (!container) {
            container = document.createElement('div');
            container.id = 'cat-toast-container';
            container.className = 'cat-toast-container';
            container.setAttribute('aria-live', 'polite');
            document.body.appendChild(container);
        }

        const item = document.createElement('div');
        item.className = `cat-toast${type === 'error' ? ' is-error' : ''}`;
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

    /**
     * Modales, paneles laterales y globos se mueven al <body> al cargar la vista.
     * Así quedan encima de TODO (incluido el nav del layout) y el fondo oscuro lo
     * cubre completo: dentro del contenido del módulo, el nav siempre quedaba encima.
     * Si la vista se vuelve a cargar, primero se quitan los que había movido antes.
     */
    (function moveOverlaysToBody() {
        document.querySelectorAll('body > [data-portal="cat-portal"]').forEach((el) => el.remove());
        document.querySelectorAll('.cat-modal-backdrop, .cat-drawer-backdrop, .cat-drawer, .cat-tooltip').forEach((el) => {
            if (el.parentElement === document.body) return;
            el.setAttribute('data-portal', 'cat-portal');
            document.body.appendChild(el);
        });
    })();

    /**
     * Conecta un modal: cierra con [data-modal-close], clic en el fondo o Escape.
     * Devuelve { open, close }.
     */
    function setupModal(backdropId) {
        const backdrop = document.getElementById(backdropId);

        function open() {
            backdrop.classList.add('is-open');
            document.body.style.overflow = 'hidden';
            const firstField = backdrop.querySelector('input, select, textarea');
            if (firstField) setTimeout(() => firstField.focus(), 50);
        }

        function close() {
            backdrop.classList.remove('is-open');
            // Solo libera el scroll si no queda otro modal o panel abierto
            if (!document.querySelector('.cat-modal-backdrop.is-open, .cat-drawer.is-open')) {
                document.body.style.overflow = '';
            }
        }

        backdrop.addEventListener('click', (event) => {
            if (event.target === backdrop || event.target.closest('[data-modal-close]')) close();
        });

        document.addEventListener('keydown', (event) => {
            if (event.key === 'Escape' && backdrop.classList.contains('is-open') && !swalOpen()) close();
        });

        return { open, close };
    }

    // ======================================================
    // DATOS (vienen del servidor: ToolCatalogController@data)
    // Después de cada guardado se vuelve a pedir todo con reload().
    // ======================================================
    const categories = [];
    const tools = [];
    const units = [];            // nombres (número económico) de las unidades elegidas
    const unitIds = {};          // nombre → id de toolroom_units
    const availableUnits = [];   // unidades de ves_units que aún no están en Tool Room

    const replaceAll = (target, list) => { target.splice(0, target.length, ...(list || [])); };

    function applyData(data) {
        replaceAll(categories, data.categories);
        replaceAll(tools, data.tools);
        replaceAll(units, (data.units || []).map((u) => u.name));
        Object.keys(unitIds).forEach((k) => delete unitIds[k]);
        (data.units || []).forEach((u) => { unitIds[u.name] = u.id; });
        replaceAll(availableUnits, data.availableUnits);
        if (data.permissions) Object.assign(can, data.permissions);
    }

    async function reload() {
        applyData(await api(document.getElementById('cat-page').dataset.dataUrl));
    }

    // ======================================================
    // CATÁLOGO
    // Pantalla 1: categorías  →  /catalog
    // Pantalla 2: equipos     →  /catalog?category=5
    // Panel lateral: información, parámetros y certificados
    // ======================================================

    // Estado de la herramienta (cómo se encuentra). Quién lo pone:
    //   Disponible / Dado de baja → aquí, en el formulario del equipo
    //   En uso        → aquí, en Ubicaciones, al asignarla a una unidad o cabina
    //   En operación  → el módulo de servicios, al seleccionarla y guardarla para un servicio
    //   Con falla / En mantenimiento → Mantenimientos (quien crea o atiende la solicitud)
    const STATUS_TONE = {
        'Disponible': 'ok',
        'En uso': 'use',
        'En operación': 'op',
        'Con falla': 'fail',
        'En mantenimiento': 'warn',
        'Dado de baja': 'out',
    };
    const STATUSES = Object.keys(STATUS_TONE);
    const MANUAL_STATUSES = ['Disponible', 'Dado de baja'];
    const MAINTENANCE = 'En mantenimiento';
    const FAIL = 'Con falla';
    const OUT = 'Dado de baja';
    const IN_USE = 'En uso';
    const TOOL_AVAILABLE_STATE = 'Disponible';
    const IN_OPERATION = 'En operación';
    // Proceso de reparación abierto: mientras exista, el estado lo deciden en Mantenimientos
    const OPEN_REPAIRS = ['Nueva solicitud', 'En revisión', 'En reparación', 'En espera'];
    const currentUser = document.getElementById('cat-page').dataset.userName || 'Usuario sin sesión';

    // Ubicaciones posibles: fijas + unidades / cabinas (pantalla Ubicaciones)
    const LOCATIONS = ['Base VES', 'Laboratorio', 'Rack Rojo'];

    // Semáforo de uso (corridas y horas): solo informativo, no genera solicitudes
    const USAGE_LABEL = { ok: 'Verde', warn: 'En aviso', fail: 'Llegó al máximo' };

    // Proceso de reparación (viene de Mantenimientos)
    const REPAIR_TONE = {
        'Nueva solicitud': 'lab',
        'En revisión': 'review',
        'En reparación': 'warn',
        'En espera': 'hold',
        'Reparado': 'ok',
        'Irreparable': 'fail',
        'Cancelado': 'neutral',
    };
    const REPAIR_STATUSES = Object.keys(REPAIR_TONE);

    const CERT_WARNING_DAYS = 30;   // días antes del vencimiento para marcar "Por vencer"
    const MAX_FILE_MB = 10;         // tamaño máximo de los PDF de especificaciones
    const MAX_CERT_MB = 35;         // los certificados pueden traer escaneos pesados
    const MAX_MANUAL_MB = 100;      // los manuales pueden ser muy pesados
    const VIEW_KEY = 'toolroom.catalog.view'; // vista preferida de categorías (lista | cuadros)

    // Íconos que se pueden elegir para una categoría (catálogo fijo de Font Awesome)
    const DEFAULT_CATEGORY_ICON = 'fa-toolbox';
    const ICON_OPTIONS = [
        ['fa-toolbox', 'Caja de herramientas'], ['fa-screwdriver-wrench', 'Herramientas'], ['fa-wrench', 'Llave'],
        ['fa-hammer', 'Martillo'], ['fa-gears', 'Engranes'], ['fa-gear', 'Engrane'],
        ['fa-microchip', 'Electrónica'], ['fa-memory', 'Tarjeta'], ['fa-computer', 'Computadora'],
        ['fa-laptop', 'Laptop'], ['fa-display', 'Monitor'], ['fa-server', 'Servidor'],
        ['fa-hard-drive', 'Disco / memoria'], ['fa-print', 'Impresora'], ['fa-keyboard', 'Teclado'],
        ['fa-tablet-screen-button', 'Tablet'], ['fa-bolt', 'Energía'], ['fa-car-battery', 'Batería'],
        ['fa-battery-full', 'Pila'], ['fa-plug', 'Conector'], ['fa-plug-circle-bolt', 'Alimentación'],
        ['fa-solar-panel', 'Panel solar'], ['fa-power-off', 'Encendido'], ['fa-charging-station', 'Cargador'],
        ['fa-gauge', 'Medidor'], ['fa-gauge-high', 'Voltaje'], ['fa-gauge-simple-high', 'Presión'],
        ['fa-temperature-half', 'Temperatura'], ['fa-temperature-high', 'Alta temperatura'], ['fa-stopwatch', 'Tiempo'],
        ['fa-clock', 'Horas de uso'], ['fa-scale-balanced', 'Calibración'], ['fa-ruler', 'Profundidad'],
        ['fa-ruler-vertical', 'Medición'], ['fa-ruler-combined', 'Dimensiones'], ['fa-compass', 'Orientación'],
        ['fa-weight-hanging', 'Carga / peso'], ['fa-magnet', 'Magnético'], ['fa-radiation', 'Radiación'],
        ['fa-atom', 'Nuclear'], ['fa-biohazard', 'Peligro'], ['fa-flask', 'Químicos'],
        ['fa-vial', 'Muestras'], ['fa-droplet', 'Fluidos'], ['fa-water', 'Agua'],
        ['fa-fire', 'Explosivos'], ['fa-fire-flame-simple', 'Llama'], ['fa-burst', 'Detonación'],
        ['fa-crosshairs', 'Disparo'], ['fa-bullseye', 'Objetivo'], ['fa-wave-square', 'Señal'],
        ['fa-chart-line', 'Registro'], ['fa-chart-area', 'Gráfica'], ['fa-signal', 'Comunicación'],
        ['fa-satellite-dish', 'Telemetría'], ['fa-tower-broadcast', 'Antena'], ['fa-wifi', 'Inalámbrico'],
        ['fa-network-wired', 'Red / cableado'], ['fa-ethernet', 'Ethernet'], ['fa-sliders', 'Panel de control'],
        ['fa-toggle-on', 'Interruptor'], ['fa-oil-well', 'Pozo'], ['fa-industry', 'Planta'],
        ['fa-truck', 'Unidad'], ['fa-truck-pickup', 'Camioneta'], ['fa-box', 'Cabina / caja'],
        ['fa-boxes-stacked', 'Almacén'], ['fa-warehouse', 'Bodega'], ['fa-anchor', 'Anclaje'],
        ['fa-ring', 'Collar'], ['fa-link', 'Cadena / unión'], ['fa-arrows-to-circle', 'Centralizador'],
        ['fa-arrows-up-down', 'Elevación'], ['fa-circle-nodes', 'Conexiones'], ['fa-cubes', 'Módulos'],
        ['fa-puzzle-piece', 'Accesorios'], ['fa-shield-halved', 'Protección'], ['fa-helmet-safety', 'Seguridad'],
        ['fa-camera', 'Cámara'], ['fa-eye', 'Inspección'],
        ['fa-magnifying-glass', 'Revisión'], ['fa-lightbulb', 'Iluminación'], ['fa-fan', 'Ventilación'],
    ];

    // Parámetros vacíos para un equipo nuevo (sin límites capturados)
    const EMPTY_PARAMS = Object.freeze({
        runs: null, runsWarn: null, runsNow: 0, hoursMax: null, hoursWarn: null,
        pm2Months: null, lastPm2: null, maxTemp: null, tempUnit: 'C', h2s: null, fishing: null, maxPressure: null,
    });

    const categoryIcon = (category) => category?.icon || DEFAULT_CATEGORY_ICON;

    const page = document.getElementById('cat-page');
    const urls = page.dataset;   // rutas que pasa el Blade (data-*-url)

    // Permisos del usuario (ToolRoomPermissions). El servidor también los valida:
    // aquí solo sirven para no mostrar botones que no puede usar.
    //   catalog   → categorías, equipos, certificados y manuales
    //   locations → agregar/quitar unidades y herramientas en Ubicaciones
    const can = (() => {
        try { return JSON.parse(page.dataset.permissions || '{}') || {}; } catch (error) { return {}; }
    })();

    const els = {
        // Pantallas
        viewCategories: document.getElementById('cat-view-categories'),
        viewTools: document.getElementById('cat-view-tools'),
        viewUnits: document.getElementById('cat-view-units'),

        // Ubicaciones
        btnUnits: document.getElementById('cat-btn-units'),
        unitsBack: document.getElementById('cat-units-back'),
        unitSearch: document.getElementById('cat-unit-search'),
        unitCount: document.getElementById('cat-unit-count'),
        board: document.getElementById('cat-board'),
        unitsNav: document.getElementById('cat-units-nav'),
        unitPanel: document.getElementById('cat-unit-panel'),
        assignForm: document.getElementById('cat-assign-form'),
        assignTitle: document.getElementById('cat-assign-title'),
        assignSearch: document.getElementById('cat-assign-search'),
        assignTool: document.getElementById('cat-assign-tool'),
        btnUnitAdd: document.getElementById('cat-btn-unit-add'),
        unitAddForm: document.getElementById('cat-unit-add-form'),
        unitAddSearch: document.getElementById('cat-unit-add-search'),
        unitAddSelect: document.getElementById('cat-unit-add-select'),

        // Categorías
        kpis: document.getElementById('cat-kpis'),
        grid: document.getElementById('cat-grid'),
        list: document.getElementById('cat-list'),
        listBody: document.getElementById('cat-list-body'),
        viewButtons: document.querySelectorAll('.cat-view-btn'),
        tooltip: document.getElementById('cat-tooltip'),
        search: document.getElementById('cat-search'),
        count: document.getElementById('cat-count'),
        btnNew: document.getElementById('cat-btn-new'),
        form: document.getElementById('cat-form'),
        name: document.getElementById('cat-name'),
        categoryModalTitle: document.getElementById('cat-modal-title'),
        categorySubmit: document.getElementById('cat-category-submit'),
        btnEditCategory: document.getElementById('cat-btn-edit-category'),
        categoryDescription: document.getElementById('cat-description'),
        iconPicker: document.getElementById('cat-icon-picker'),

        // Equipos
        backLink: document.getElementById('cat-back'),
        categoryName: document.getElementById('cat-category-name'),
        categoryDesc: document.getElementById('cat-category-desc'),
        toolKpis: document.getElementById('cat-tool-kpis'),
        toolSearch: document.getElementById('cat-tool-search'),
        filterStatus: document.getElementById('cat-filter-status'),
        filterRepair: document.getElementById('cat-filter-repair'),
        filterCert: document.getElementById('cat-filter-cert'),
        filterUsage: document.getElementById('cat-filter-usage'),
        toolBody: document.getElementById('cat-tool-body'),
        pageSize: document.getElementById('cat-page-size'),
        pageInfo: document.getElementById('cat-page-info'),
        pages: document.getElementById('cat-pages'),
        btnNewTool: document.getElementById('cat-btn-new-tool'),

        // Modal de equipo
        toolForm: document.getElementById('cat-tool-form'),
        toolModalTitle: document.getElementById('cat-tool-modal-title'),
        toolName: document.getElementById('cat-tool-name'),
        toolCategory: document.getElementById('cat-tool-category'),
        toolModel: document.getElementById('cat-tool-model'),
        toolDescription: document.getElementById('cat-tool-description'),
        toolSpec: document.getElementById('cat-tool-spec'),
        toolSpecHint: document.getElementById('cat-tool-spec-hint'),
        toolSerial: document.getElementById('cat-tool-serial'),
        toolLocation: document.getElementById('cat-tool-location'),
        toolSupplier: document.getElementById('cat-tool-supplier'),
        toolSupplierNew: document.getElementById('cat-tool-supplier-new'),
        supplierToggle: document.getElementById('cat-supplier-toggle'),
        supplierHint: document.getElementById('cat-supplier-hint'),
        toolStatus: document.getElementById('cat-tool-status'),
        toolStatusHint: document.getElementById('cat-tool-status-hint'),
        outGroup: document.getElementById('cat-out-group'),
        outDate: document.getElementById('cat-out-date'),
        outBy: document.getElementById('cat-out-by'),
        outReason: document.getElementById('cat-out-reason'),
        toolRepair: document.getElementById('cat-tool-repair'),
        toolManual: document.getElementById('cat-tool-manual'),
        toolManualHint: document.getElementById('cat-tool-manual-hint'),
        toolRequiresCert: document.getElementById('cat-tool-requires-cert'),
        sectionParams: document.getElementById('cat-section-params'),

        // Parámetros (formulario)
        paramRuns: document.getElementById('cat-param-runs'),
        paramRunsWarn: document.getElementById('cat-param-runs-warn'),
        paramRunsNow: document.getElementById('cat-param-runs-now'),
        paramHoursMax: document.getElementById('cat-param-hours-max'),
        paramHoursWarn: document.getElementById('cat-param-hours-warn'),
        paramHoursNow: document.getElementById('cat-param-hours-now'),
        paramPm2Months: document.getElementById('cat-param-pm2-months'),
        paramPm2: document.getElementById('cat-param-pm2'),
        paramPm2Date: document.getElementById('cat-param-pm2-date'),
        paramPm2Edit: document.getElementById('cat-param-pm2-edit'),
        paramPm2Next: document.getElementById('cat-param-pm2-next'),
        paramTemp: document.getElementById('cat-param-temp'),
        paramTempUnit: document.getElementById('cat-param-temp-unit'),
        paramPressure: document.getElementById('cat-param-pressure'),
        paramH2s: document.getElementById('cat-param-h2s'),
        paramFishing: document.getElementById('cat-param-fishing'),

        // Panel lateral
        drawer: document.getElementById('cat-drawer'),
        drawerBackdrop: document.getElementById('cat-drawer-backdrop'),
        drawerIcon: document.querySelector('.cat-drawer-icon i'),
        drawerCategory: document.getElementById('cat-drawer-category'),
        drawerTitle: document.getElementById('cat-drawer-title'),
        drawerSubtitle: document.getElementById('cat-drawer-subtitle'),
        drawerStatus: document.getElementById('cat-drawer-status'),
        drawerRepair: document.getElementById('cat-drawer-repair'),
        drawerCert: document.getElementById('cat-drawer-cert'),
        drawerCertCount: document.getElementById('cat-drawer-cert-count'),
        drawerTabs: document.querySelectorAll('.cat-tab'),
        drawerPanels: document.querySelectorAll('[data-panel]'),
        drawerDetails: document.getElementById('cat-drawer-details'),
        drawerManual: document.getElementById('cat-drawer-manual'),
        drawerParams: document.getElementById('cat-drawer-params'),
        paramsEdit: document.getElementById('cat-params-edit'),
        drawerEdit: document.getElementById('cat-drawer-edit'),
        drawerClose: document.getElementById('cat-drawer-close'),
        drawerCloseFooter: document.getElementById('cat-drawer-close-footer'),
        certSummary: document.getElementById('cat-cert-summary'),
        certHistory: document.getElementById('cat-cert-history'),
        certBtnAdd: document.getElementById('cat-cert-btn-add'),
        certForm: document.getElementById('cat-cert-form'),
        certFile: document.getElementById('cat-cert-file'),
        certIssue: document.getElementById('cat-cert-issue'),
        certExpiry: document.getElementById('cat-cert-expiry'),
        certNotes: document.getElementById('cat-cert-notes'),
        certRenews: document.getElementById('cat-cert-renews'),
        certRenewsHint: document.getElementById('cat-cert-renews-hint'),
        certCancel: document.getElementById('cat-cert-cancel'),
    };

    const state = {
        categoryId: null,
        search: '',
        toolSearch: '',
        status: 'all',
        repair: 'all',
        cert: 'all',
        usage: 'all',
        unitSearch: '',
        assignUnit: null,     // unidad a la que se agrega una herramienta
        unit: null,           // unidad que se está viendo en Ubicaciones
        view: readView(),
        page: 1,
        pageSize: Number(els.pageSize.value) || 10,
        drawerToolId: null,
        drawerTab: 'info',
        editingToolId: null,
    };

    /** Vista guardada en el navegador (si no se puede leer, lista) */
    function readView() {
        try {
            return localStorage.getItem(VIEW_KEY) === 'grid' ? 'grid' : 'list';
        } catch (error) {
            return 'list';
        }
    }

    const categoryModal = setupModal('cat-modal');
    const toolModal = setupModal('cat-tool-modal');
    const assignModal = setupModal('cat-assign-modal');
    const unitAddModal = setupModal('cat-unit-add-modal');

    // ── Helpers ─────────────────────────────────────────────
    const categoryById = (id) => categories.find((c) => c.id === id);
    const toolById = (id) => tools.find((t) => t.id === id);
    const plural = (n, one, many) => `${n.toLocaleString('es-MX')} ${n === 1 ? one : many}`;
    const number = (n, decimals = 0) => Number(n).toLocaleString('es-MX', { maximumFractionDigits: decimals });
    const isEmpty = (value) => value === null || value === undefined || value === '';
    const dash = (value) => (isEmpty(value) ? '<span class="cat-muted-dash">—</span>' : escapeHtml(value));

    /** Fecha de hoy YYYY-MM-DD (hora local) */
    function today() {
        const now = new Date();
        const pad = (n) => String(n).padStart(2, '0');
        return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    }

    /** Fecha ISO → "15 jun 2027" */
    function formatDate(iso) {
        if (!iso) return '—';
        const [year, month, day] = iso.split('-').map(Number);
        return new Date(year, month - 1, day)
            .toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' })
            .replace('.', '');
    }

    /** Suma meses a una fecha ISO sin pasarse de mes (31 ene + 1 mes → 28/29 feb) */
    function addMonthsIso(iso, months) {
        const [year, month, day] = iso.split('-').map(Number);
        const target = new Date(year, month - 1 + months, 1);
        const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
        target.setDate(Math.min(day, lastDay));
        const pad = (n) => String(n).padStart(2, '0');
        return `${target.getFullYear()}-${pad(target.getMonth() + 1)}-${pad(target.getDate())}`;
    }

    const daysUntil = (iso) => Math.round((Date.parse(iso) - Date.parse(today())) / 86400000);

    function formatHours(hours) {
        if (isEmpty(hours)) return '<span class="cat-muted-dash">—</span>';
        return Number(hours).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }

    const formatSize = (bytes) => (bytes < 1024 * 1024
        ? `${Math.max(1, Math.round(bytes / 1024))} KB`
        : `${(bytes / (1024 * 1024)).toFixed(1)} MB`);

    const badge = (label, tone) => `<span class="cat-badge is-${tone}">${escapeHtml(label)}</span>`;
    // Estado de la herramienta: etiqueta cuadrada con icono (la pastilla redonda es del proceso de reparación)
    const statusBadge = (status) => `<span class="cat-badge cat-tool-tag is-${STATUS_TONE[status] || 'neutral'}" title="Estado de la herramienta">
        <i class="fas fa-toolbox"></i>${escapeHtml(status)}</span>`;
    const repairBadge = (repair) => (repair
        ? badge(repair, REPAIR_TONE[repair] || 'neutral')
        : '<span class="cat-muted-dash">Sin proceso</span>');

    /** URL de un archivo: el subido en esta sesión o el de storage */
    const fileUrl = (folder, file) => file.url || '#';

    /** Certificado más reciente (por fecha de vencimiento) */
    const CERT_RANK = { expired: 0, soon: 1, valid: 2 };

    /** Estado de UN certificado según sus fechas: Vigente | Por vencer | Vencido */
    function certStatus(cert) {
        const days = daysUntil(cert.expiryDate);
        if (days < 0) return { key: 'expired', label: 'Vencido', tone: 'fail', days };
        if (days <= CERT_WARNING_DAYS) return { key: 'soon', label: 'Por vencer', tone: 'warn', days };
        return { key: 'valid', label: 'Vigente', tone: 'ok', days };
    }

    /** Activos = ni renovados por otro ni retirados (puede haber varios a la vez) */
    const activeCerts = (tool) => tool.certificates.filter((cert) => !cert.renewedById && !cert.retired);

    /** Solo se puede renovar un activo que está por vencer o ya venció */
    const renewableCerts = (tool) => activeCerts(tool).filter((cert) => certStatus(cert).key !== 'valid');

    /** Estado del certificado → key: valid | soon | expired | missing | na */
    function certInfo(tool) {
        if (!tool.requiresCert) return { key: 'na', label: 'No aplica', tone: 'neutral', cert: null };

        // Con varios activos manda el peor: si uno venció, la herramienta sale Vencido
        const active = activeCerts(tool)
            .map((cert) => ({ cert, ...certStatus(cert) }))
            .sort((a, b) => CERT_RANK[a.key] - CERT_RANK[b.key] || a.days - b.days);
        if (!active.length) return { key: 'missing', label: 'Sin certificado', tone: 'neutral', cert: null, active: [] };

        const worst = active[0];
        return { key: worst.key, label: worst.label, tone: worst.tone, cert: worst.cert, days: worst.days, active };
    }

    // ── Semáforo de uso ─────────────────────────────────────
    /** ok (verde) | warn (amarillo, llegó al aviso) | fail (rojo, llegó al máximo) | null (sin máximo) */
    function usageLevel(now, warn, max) {
        if (!max) return null;
        const value = Number(now) || 0;
        if (value >= max) return 'fail';
        if (warn && value >= warn) return 'warn';
        return 'ok';
    }

    /** Corridas y horas de una herramienta con su color */
    function usageItems(tool) {
        const p = tool.params;
        return [
            { key: 'runs', label: 'Corridas', unit: 'corridas', now: p.runsNow ?? 0, warn: p.runsWarn, max: p.runs },
            { key: 'hours', label: 'Horas', unit: 'h', now: tool.hours ?? 0, warn: p.hoursWarn, max: p.hoursMax },
        ].map((item) => ({ ...item, level: usageLevel(item.now, item.warn, item.max) }));
    }

    /** El color más alto de la herramienta (para filtros e indicadores) */
    function usageWorst(tool) {
        const levels = usageItems(tool).map((item) => item.level);
        return ['fail', 'warn', 'ok'].find((level) => levels.includes(level)) || 'none';
    }

    function usageCell(tool) {
        const items = usageItems(tool).filter((item) => item.level);
        if (!items.length) return '<span class="cat-muted-dash">—</span>';
        return `<div class="cat-usage-list">${items.map((item) => `
            <span class="cat-usage is-${item.level}" title="${USAGE_LABEL[item.level]}${item.warn ? ` · aviso en ${number(item.warn)}` : ''}">
                <span class="cat-dot is-${item.level}"></span>${item.label} ${number(item.now)}/${number(item.max)}
            </span>`).join('')}</div>`;
    }

    /** Totales de una lista de equipos */
    function summarize(list) {
        // ok = Disponible · broken = Con falla · maint = En mantenimiento · out = Dado de baja (cada uno por separado)
        const s = { total: list.length, ok: 0, use: 0, op: 0, maint: 0, broken: 0, out: 0, newRepair: 0, inRepair: 0, expired: 0, soon: 0, usageWarn: 0, usageFail: 0 };
        list.forEach((tool) => {
            if (tool.status === 'Disponible') s.ok++;
            if (tool.status === MAINTENANCE) s.maint++;
            if (tool.status === IN_USE) s.use++;
            if (tool.status === IN_OPERATION) s.op++;
            if (tool.status === FAIL) s.broken++;
            if (tool.status === 'Dado de baja') s.out++;
            if (tool.repair === 'Nueva solicitud' || tool.repair === 'En revisión') s.newRepair++;
            if (tool.repair === 'En reparación' || tool.repair === 'En espera') s.inRepair++;
            const cert = certInfo(tool).key;
            if (cert === 'expired') s.expired++;
            if (cert === 'soon') s.soon++;
            const usage = usageWorst(tool);
            if (usage === 'warn') s.usageWarn++;
            if (usage === 'fail') s.usageFail++;
        });
        return s;
    }

    const percent = (part, total) => (total ? `${Math.round((part / total) * 100)}% del total` : '');

    function kpiHtml({ label, value, icon, detail = '', tone = '' }) {
        return `
            <div class="cat-kpi-card ${tone ? `is-${tone}` : ''}">
                <span class="cat-kpi-icon"><i class="fas ${icon}"></i></span>
                <span class="cat-kpi-text">
                    <span class="cat-kpi-label" title="${label}">${label}</span>
                    <span class="cat-kpi-row">
                        <strong class="cat-kpi-value">${value.toLocaleString('es-MX')}</strong>
                        ${detail ? `<span class="cat-kpi-detail">${detail}</span>` : ''}
                    </span>
                </span>
            </div>`;
    }

    /** Indicadores comunes a ambas pantallas */
    /** [valor, nombre, tono] de cada estado de la herramienta (cada uno por separado) */
    const stateParts = (s) => [
        [s.ok, 'Disponible', 'ok'],
        [s.use, IN_USE, 'use'],
        [s.op, IN_OPERATION, 'op'],
        [s.broken, FAIL, 'fail'],
        [s.maint, MAINTENANCE, 'warn'],
        [s.out, OUT, 'out'],
    ];

    /** Barra con un tramo por estado */
    function stateBar(s, mini = false) {
        // Siempre van los 6 tramos (en 0% los vacíos): así al cambiar un número
        // solo se mueve el ancho del tramo, sin volver a dibujar la barra.
        const title = stateParts(s).map(([value, label]) => `${label}: ${value}`).join(' · ');
        return `<span class="cat-state-bar${mini ? ' is-mini' : ''}" title="${title}">
            ${stateParts(s).map(([value, , tone]) =>
                `<span class="is-${tone}" style="width: ${s.total ? (value / s.total) * 100 : 0}%"></span>`).join('')}
        </span>`;
    }

    /** Tarjeta ancha: estado de los equipos (barra + leyenda con cada estado) */
    function statesKpi(s) {
        return `
            <div class="cat-kpi-card cat-kpi-states">
                <div class="cat-kpi-states-head">
                    <span class="cat-kpi-label">Estado de los equipos</span>
                    ${stateBar(s)}
                </div>
                <div class="cat-state-legend">
                    ${stateParts(s).map(([value, label, tone]) => `
                        <span class="cat-state-item${value ? '' : ' is-zero'}">
                            <span class="cat-dot is-${tone}"></span>${label}<strong>${value}</strong>
                        </span>`).join('')}
                </div>
            </div>`;
    }

    function commonKpis(s) {
        return [
            statesKpi(s),
            kpiHtml({ label: 'Solicitudes', value: s.newRepair + s.inRepair, icon: 'fa-clipboard-list', detail: `${s.newRepair} nuevas · ${s.inRepair} en proceso`, tone: 'lab' }),
            kpiHtml({ label: 'Certificados', value: s.expired + s.soon, icon: 'fa-certificate', detail: `${s.expired} vencidos · ${s.soon} por vencer`, tone: 'warn' }),
            kpiHtml({ label: 'Semáforo', value: s.usageWarn + s.usageFail, icon: 'fa-traffic-light', detail: `${s.usageFail} rojo · ${s.usageWarn} amarillo`, tone: 'fail' }),
        ];
    }

    /** Números de página: 1 … 4 5 6 … 20 */
    function pageList(current, total) {
        const pages = [...new Set([1, current - 1, current, current + 1, total])]
            .filter((p) => p >= 1 && p <= total)
            .sort((a, b) => a - b);

        const list = [];
        pages.forEach((p, i) => {
            if (i && p - pages[i - 1] > 1) list.push('…');
            list.push(p);
        });
        return list;
    }

    // ======================================================
    // ZONAS PARA SUBIR ARCHIVOS (arrastrar y soltar)
    // ======================================================
    /**
     * Conecta un [data-dropzone]: clic para elegir, arrastrar y soltar,
     * vista del archivo elegido y botón para quitarlo.
     * Devuelve { getFile, reset }.
     */
    /**
     * Zona para subir un PDF. Puede mostrar el archivo que ya tiene el equipo
     * (setExisting): con la X se quita y queda vacía para subir otro o guardar sin archivo.
     * onChange avisa cuando cambia (para mostrar "se quitará al guardar").
     */
    function setupDropzone(input, maxMb = MAX_FILE_MB, onChange = () => {}) {
        const zone = input.closest('[data-dropzone]');
        const empty = zone.querySelector('.cat-dropzone-empty');
        const preview = zone.querySelector('.cat-dropzone-file');
        const nameEl = zone.querySelector('[data-file-name]');
        const sizeEl = zone.querySelector('[data-file-size]');
        const removeBtn = zone.querySelector('[data-file-remove]');
        let existing = null;       // { name, url } del archivo que ya tiene el equipo
        let removed = false;       // se presionó la X sobre el archivo actual

        function render() {
            const file = input.files[0];
            const showExisting = !file && existing && !removed;
            zone.classList.toggle('has-file', Boolean(file || showExisting));
            zone.classList.toggle('is-existing', Boolean(showExisting));
            empty.hidden = Boolean(file || showExisting);
            preview.hidden = !(file || showExisting);
            if (file) {
                nameEl.textContent = file.name;
                sizeEl.textContent = `${formatSize(file.size)} · PDF · nuevo`;
                removeBtn.title = 'Quitar este archivo';
            } else if (showExisting) {
                nameEl.innerHTML = `<a href="${existing.url || '#'}" target="_blank" rel="noopener">${escapeHtml(existing.name)}</a>`;
                sizeEl.textContent = 'Archivo actual · presiona la X para quitarlo o reemplazarlo';
                removeBtn.title = 'Quitar el archivo actual';
            }
        }

        function reset() {
            input.value = '';
            render();
        }

        /** Muestra el archivo que ya tiene el equipo (o nada si es nuevo) */
        function setExisting(file) {
            existing = file || null;
            removed = false;
            input.value = '';
            render();
        }

        /** Valida y asigna el archivo al input */
        function accept(file) {
            if (!file) return;
            if (!/\.pdf$/i.test(file.name)) {
                toast('Solo se permiten archivos PDF', 'error');
                reset();
                return;
            }
            if (file.size > maxMb * 1024 * 1024) {
                toast(`El archivo pesa más de ${maxMb} MB`, 'error');
                reset();
                return;
            }
            const transfer = new DataTransfer();
            transfer.items.add(file);
            input.files = transfer.files;
            render();
            onChange();
        }

        ['dragenter', 'dragover'].forEach((type) => zone.addEventListener(type, (event) => {
            event.preventDefault();
            zone.classList.add('is-dragover');
        }));

        zone.addEventListener('dragleave', (event) => {
            if (!zone.contains(event.relatedTarget)) zone.classList.remove('is-dragover');
        });

        zone.addEventListener('drop', (event) => {
            event.preventDefault();
            zone.classList.remove('is-dragover');
            accept(event.dataTransfer.files[0]);
        });

        input.addEventListener('change', () => accept(input.files[0]));

        removeBtn.addEventListener('click', (event) => {
            event.preventDefault();
            if (input.files[0]) {
                input.value = '';          // quita el archivo nuevo que se había elegido
            } else if (existing) {
                removed = true;            // quita el actual: al guardar se borra
            }
            render();
            onChange();
        });

        return {
            getFile: () => input.files[0] || null,
            reset,
            setExisting,
            /** El archivo actual se quitó y no se eligió otro → al guardar queda vacío */
            isRemoved: () => Boolean(existing && removed && !input.files[0]),
            undoRemove: () => { removed = false; render(); onChange(); },
        };
    }

    const manualDrop = setupDropzone(els.toolManual, MAX_MANUAL_MB, () => renderDocHint('manual'));
    const specDrop = setupDropzone(els.toolSpec, MAX_FILE_MB, () => renderDocHint('spec'));
    const certDrop = setupDropzone(els.certFile, MAX_CERT_MB);

    // ======================================================
    // PARÁMETROS DE MANTENIMIENTO
    // Aquí solo se muestran y guardan los valores; la lógica de
    // alertas se hará después en Mantenimientos.
    // ======================================================
    const tempLabel = (value, unit) => `${number(value)} °${unit}`;

    /** Tarjetas de los 6 parámetros de una herramienta */
    function paramCards(tool) {
        const p = tool.params;
        const card = (icon, label, value, detail, defined) => `
            <div class="cat-param-card is-${defined ? 'ok' : 'neutral'}">
                <div class="cat-param-head">
                    <span class="cat-param-title"><i class="fas ${icon}"></i>${label}</span>
                </div>
                <span class="cat-param-value">${value}</span>
                <span class="cat-param-detail">${detail}</span>
            </div>`;

        const pm2Value = p.pm2Months ? `Cada ${plural(p.pm2Months, 'mes', 'meses')}` : 'Sin definir';
        const pm2Base = p.lastPm2 || p.registeredAt;
        const pm2Detail = p.pm2Months && pm2Base
            ? `${p.lastPm2 ? `Último PM2: ${formatDate(p.lastPm2)}` : `Sin PM2 · alta: ${formatDate(p.registeredAt)}`} · siguiente: ${formatDate(addMonthsIso(pm2Base, p.pm2Months))}`
            : (p.lastPm2 ? `Último PM2: ${formatDate(p.lastPm2)}` : 'Sin fecha de último PM2');
        const fishing = p.fishing === null ? 'Sin definir' : p.fishing ? 'Sí, va a PM2 y se genera solicitud' : 'No aplica';

        /** Corridas / horas: valor actual contra el máximo, con barra del semáforo */
        const usageCard = (icon, item) => {
            if (!item.max) {
                return card(icon, item.label === 'Horas' ? 'Horas de uso' : item.label, 'Sin definir',
                    `Actual: ${number(item.now, 2)} ${item.unit}`, false);
            }
            const width = Math.min(100, Math.round((Number(item.now) / item.max) * 100));
            return `
                <div class="cat-param-card is-${item.level}">
                    <div class="cat-param-head">
                        <span class="cat-param-title"><i class="fas ${icon}"></i>${item.label === 'Horas' ? 'Horas de uso' : item.label}</span>
                        ${badge(USAGE_LABEL[item.level], item.level)}
                    </div>
                    <span class="cat-param-value">${number(item.now, 2)} de ${number(item.max)} ${item.unit}</span>
                    <div class="cat-progress"><span style="width: ${width}%"></span></div>
                    <span class="cat-param-detail">${item.warn ? `Aviso en ${number(item.warn)} ${item.unit}` : 'Sin aviso definido'} · máximo ${number(item.max)}</span>
                </div>`;
        };
        const [runsItem, hoursItem] = usageItems(tool);

        return [
            usageCard('fa-rotate', runsItem),
            usageCard('fa-clock', hoursItem),
            card('fa-calendar-days', 'Tiempo (PM2)', pm2Value, pm2Detail, Boolean(p.pm2Months)),
            card('fa-temperature-high', 'Temperatura', p.maxTemp ? `Máxima ${tempLabel(p.maxTemp, p.tempUnit)}` : 'Sin definir',
                'Capacidad máxima de la herramienta', Boolean(p.maxTemp)),
            card('fa-skull-crossbones', 'H2S', isEmpty(p.h2s) ? 'Pendiente por definir' : `${number(p.h2s, 2)} % permitido`,
                'Porcentaje de exposición permitido', !isEmpty(p.h2s)),
            card('fa-life-ring', 'Pesca', fishing, 'Si la herramienta queda atrapada se va a mantenimiento PM2', p.fishing !== null),
            card('fa-gauge-high', 'Presión', p.maxPressure ? `Máxima ${number(p.maxPressure)} psi` : 'Sin definir',
                'Capacidad máxima de la herramienta', Boolean(p.maxPressure)),
        ].join('');
    }

    // ======================================================
    // GLOBO FLOTANTE (texto completo de celdas recortadas)
    // ======================================================
    function showTooltip(target) {
        const text = target.dataset.full;
        if (!text || target.scrollWidth <= target.clientWidth) return; // solo si el texto está recortado

        const tip = els.tooltip;
        tip.textContent = text;
        tip.classList.add('is-visible');

        const box = target.getBoundingClientRect();
        const tipBox = tip.getBoundingClientRect();
        const left = Math.min(Math.max(8, box.left), window.innerWidth - tipBox.width - 8);
        const above = box.top - tipBox.height - 10 > 0;

        tip.style.left = `${left}px`;
        tip.style.top = `${above ? box.top - tipBox.height - 10 : box.bottom + 10}px`;
        tip.style.setProperty('--arrow-left', `${Math.min(Math.max(12, box.left - left + 16), tipBox.width - 24)}px`);
        tip.classList.toggle('is-above', above);
        tip.classList.toggle('is-below', !above);
    }

    function hideTooltip() {
        els.tooltip.classList.remove('is-visible');
    }

    /** Marca las celdas recortadas para mostrar el cursor de ayuda */
    function markTruncated(root) {
        root.querySelectorAll('[data-full]').forEach((cell) => {
            cell.classList.toggle('is-truncated', cell.scrollWidth > cell.clientWidth);
        });
    }

    // ======================================================
    // PANTALLA 1: CATEGORÍAS
    // ======================================================
    function renderCategoryKpis() {
        const s = summarize(tools);
        morph(els.kpis, [
            kpiHtml({ label: 'Categorías', value: categories.length, icon: 'fa-layer-group' }),
            kpiHtml({ label: 'Equipos', value: s.total, icon: 'fa-toolbox', detail: s.total ? `${Math.round((s.ok / s.total) * 100)}% disponibles` : '' }),
            ...commonKpis(s),
        ].join(''));
    }

    /** Coincidencia dentro de la categoría (nombre, modelo, serie o descripción) */
    const toolMatches = (tool, term) => normalize([tool.name, tool.model, tool.serial, tool.description].join(' ')).includes(term);

    function renderCategories() {
        renderCategoryKpis();

        const term = normalize(state.search);
        const list = categories
            .map((category) => {
                const categoryTools = tools.filter((t) => t.categoryId === category.id);
                const byName = !term || normalize(`${category.name} ${category.description}`).includes(term);
                const matches = term ? categoryTools.filter((t) => toolMatches(t, term)).length : 0;
                return { category, categoryTools, byName, matches };
            })
            .filter((item) => item.byName || item.matches)
            .sort((a, b) => a.category.name.localeCompare(b.category.name, 'es'));

        els.count.textContent = `${list.length} de ${categories.length} categorías`;

        // Vista activa
        const isList = state.view === 'list';
        els.list.hidden = !isList;
        els.grid.hidden = isList;
        els.viewButtons.forEach((button) => button.classList.toggle('is-active', button.dataset.view === state.view));

        if (!list.length) {
            const empty = '<div class="cat-empty"><i class="fas fa-folder-open"></i>No se encontraron categorías ni equipos</div>';
            morph(els.grid, empty);
            morph(els.listBody, `<tr><td colspan="6">${empty}</td></tr>`);
            return;
        }

        if (isList) {
            morph(els.listBody, list.map(categoryRowHtml).join(''));
            return;
        }

        morph(els.grid, list.map(({ category, categoryTools, byName, matches }) => {
            const s = summarize(categoryTools);
            const certCount = s.expired + s.soon;
            const viaTools = matches && !byName;

            const badges = [
                s.use ? `<span class="cat-badge is-use" title="En uso"><i class="fas fa-truck"></i>${s.use}</span>` : '',
                s.op ? `<span class="cat-badge is-op" title="En operación"><i class="fas fa-oil-well"></i>${s.op}</span>` : '',
                s.broken ? `<span class="cat-badge is-fail" title="Con falla"><i class="fas fa-triangle-exclamation"></i>${s.broken}</span>` : '',
                s.maint ? `<span class="cat-badge is-warn" title="En mantenimiento"><i class="fas fa-screwdriver-wrench"></i>${s.maint}</span>` : '',
                s.out ? `<span class="cat-badge is-out" title="Dados de baja"><i class="fas fa-ban"></i>${s.out}</span>` : '',
                certCount ? `<span class="cat-badge is-warn" title="Certificados vencidos o por vencer"><i class="fas fa-certificate"></i>${certCount}</span>` : '',
            ].join('');

            return `
                <a class="cat-tile" data-key="c${category.id}" href="?category=${category.id}" data-category-id="${category.id}"
                   data-search="${viaTools ? escapeHtml(state.search) : ''}">
                    ${can.catalog ? `<span class="cat-tile-actions">
                        <span class="cat-tile-edit" role="button" tabindex="0" data-edit-category="${category.id}" title="Editar categoría">
                            <i class="fas fa-pen"></i>
                        </span>
                        <span role="button" tabindex="0" ${trashAttrs(categoryDeleteLock(category), 'Eliminar categoría')} data-delete-category="${category.id}">
                            <i class="fas fa-trash-can"></i>
                        </span>
                    </span>` : ''}
                    <div class="cat-card-head">
                        <span class="cat-card-icon"><i class="fas ${categoryIcon(category)}"></i></span>
                        <span class="cat-card-title">
                            <span class="cat-card-name">${escapeHtml(category.name)}</span>
                            ${category.description ? `<span class="cat-card-desc">${escapeHtml(category.description)}</span>` : ''}
                        </span>
                        <span class="cat-card-badges">${badges}</span>
                    </div>
                    ${viaTools ? `<span class="cat-card-match"><i class="fas fa-magnifying-glass"></i> ${plural(matches, 'coincidencia', 'coincidencias')}</span>` : ''}
                    <div class="cat-card-stats">
                        <span><i class="fas fa-toolbox"></i>Equipos <strong>${s.total}</strong></span>
                        <span><i class="fas fa-circle-check"></i>Disponibles <strong>${s.ok}</strong></span>
                    </div>
                </a>`;
        }).join(''));
    }

    /** Barra pequeña + cantidad de cada estado que tenga equipos */
    const stateCell = (s) => `
        <div class="cat-state-cell">
            ${stateBar(s, true)}
            <span class="cat-state-counts">
                ${stateParts(s).filter(([value]) => value).map(([value, label, tone]) =>
                    `<span title="${label}"><span class="cat-dot is-${tone}"></span>${value}</span>`).join('')}
            </span>
        </div>`;

    /** Fila de la vista en lista */
    function categoryRowHtml({ category, categoryTools, byName, matches }) {
        const s = summarize(categoryTools);
        const certCount = s.expired + s.soon;
        const viaTools = matches && !byName;

        return `
            <tr class="cat-category-row" data-key="c${category.id}" data-category-id="${category.id}"
                data-search="${viaTools ? escapeHtml(state.search) : ''}">
                <td>
                    <span class="cat-category-cell">
                        <span class="cat-card-icon"><i class="fas ${categoryIcon(category)}"></i></span>
                        <span>
                            <strong>${escapeHtml(category.name)}</strong>
                            ${viaTools ? `<span class="cat-subtext"><i class="fas fa-magnifying-glass"></i> ${plural(matches, 'coincidencia', 'coincidencias')}</span>` : ''}
                        </span>
                    </span>
                </td>
                <td class="cat-category-desc">${dash(category.description)}</td>
                <td class="cat-num">${s.total}</td>
                <td>${stateCell(s)}</td>
                <td class="cat-num">${certCount ? badge(String(certCount), 'warn') : '<span class="cat-muted-dash">0</span>'}</td>
                <td class="cat-chevron">
                    ${can.catalog ? `<button type="button" class="cat-icon-btn cat-category-edit" data-edit-category="${category.id}" title="Editar categoría">
                        <i class="fas fa-pen"></i>
                    </button>
                    <button type="button" ${trashAttrs(categoryDeleteLock(category), 'Eliminar categoría')} data-delete-category="${category.id}">
                        <i class="fas fa-trash-can"></i>
                    </button>` : ''}
                    <i class="fas fa-chevron-right"></i>
                </td>
            </tr>`;
    }

    function setView(view) {
        state.view = view;
        try {
            localStorage.setItem(VIEW_KEY, view);
        } catch (error) {
            // Sin almacenamiento disponible: solo cambia en esta visita
        }
        renderCategories();
    }

    /** Abre una categoría desde la lista o los cuadros */
    function openCategory(element, event) {
        if (event.ctrlKey || event.metaKey) return; // Ctrl+clic abre otra pestaña (solo en cuadros)
        event.preventDefault();
        const id = Number(element.dataset.categoryId);
        const search = element.dataset.search || '';
        history.pushState(null, '', `?category=${id}${search ? `&search=${encodeURIComponent(search)}` : ''}`);
        showTools(id, search);
    }

    // ======================================================
    // PANTALLA 2: EQUIPOS DE UNA CATEGORÍA
    // ======================================================
    const categoryTools = () => tools.filter((t) => t.categoryId === state.categoryId);

    function renderToolKpis() {
        const s = summarize(categoryTools());
        morph(els.toolKpis, [
            kpiHtml({ label: 'Equipos', value: s.total, icon: 'fa-toolbox', detail: s.total ? `${Math.round((s.ok / s.total) * 100)}% disponibles` : '' }),
            ...commonKpis(s),
        ].join(''));
    }

    function getFilteredTools() {
        const term = normalize(state.toolSearch);
        return categoryTools()
            .filter((t) => state.status === 'all' || t.status === state.status)
            .filter((t) => state.repair === 'all' || (state.repair === 'none' ? !t.repair : t.repair === state.repair))
            .filter((t) => state.cert === 'all' || certInfo(t).key === state.cert)
            .filter((t) => state.usage === 'all' || usageWorst(t) === state.usage)
            .filter((t) => !term || normalize(
                [t.name, t.model, t.description, t.serial, t.location, t.supplier].join(' ')
            ).includes(term))
            .sort((a, b) => a.name.localeCompare(b.name, 'es') || a.serial.localeCompare(b.serial, 'es', { numeric: true }));
    }

    function certCell(tool) {
        const info = certInfo(tool);
        const date = info.cert
            ? `<span class="cat-subtext">${info.key === 'expired' ? 'Venció' : 'Hasta'} ${formatDate(info.cert.expiryDate)}</span>`
            : '';
        return badge(info.label, info.tone) + date;
    }

    function toolRowHtml(tool) {
        return `
            <tr class="cat-row" data-key="t${tool.id}" data-tool-id="${tool.id}">
                <td class="cat-cell-strong cat-nowrap">${escapeHtml(tool.name)}</td>
                <td class="cat-nowrap">${dash(tool.model)}</td>
                <td class="cat-nowrap">${escapeHtml(tool.serial)}</td>
                <td class="cat-nowrap">${dash(tool.supplier)}</td>
                <td class="cat-cell-desc" data-full="${escapeHtml(tool.description)}">${escapeHtml(tool.description)}</td>
                <td class="cat-nowrap">${tool.spec
                    ? `<a class="cat-spec-link" href="${fileUrl('specs', tool.spec)}" target="_blank" rel="noopener" title="${escapeHtml(tool.spec.name)}"><i class="fas fa-file-pdf"></i> Ver PDF</a>`
                    : '<span class="cat-muted-dash">—</span>'}</td>
                <td class="cat-nowrap">${dash(tool.location)}</td>
                <td>${statusBadge(tool.status)}</td>
                <td>${usageCell(tool)}</td>
                <td>${repairBadge(tool.repair)}</td>
                <td>${certCell(tool)}</td>
                <td class="cat-cell-actions">
                    <button type="button" class="cat-icon-btn" data-action="detail" title="Ver detalle">
                        <i class="fas fa-eye"></i>
                    </button>
                    ${can.catalog ? `<button type="button" class="cat-icon-btn" data-action="edit" title="Editar equipo">
                        <i class="fas fa-pen"></i>
                    </button>
                    <button type="button" ${trashAttrs(toolDeleteLock(tool), 'Eliminar equipo')} data-action="delete">
                        <i class="fas fa-trash-can"></i>
                    </button>` : ''}
                </td>
            </tr>`;
    }

    function renderPagination(total, totalPages, from, shown) {
        els.pageInfo.textContent = total ? `Mostrando ${from + 1}–${from + shown} de ${total}` : 'Sin resultados';

        const prev = `<button type="button" class="cat-page-btn" data-page="${state.page - 1}"
                        ${state.page <= 1 ? 'disabled' : ''} aria-label="Página anterior"><i class="fas fa-chevron-left"></i></button>`;
        const next = `<button type="button" class="cat-page-btn" data-page="${state.page + 1}"
                        ${state.page >= totalPages ? 'disabled' : ''} aria-label="Página siguiente"><i class="fas fa-chevron-right"></i></button>`;
        const numbers = pageList(state.page, totalPages).map((p) => {
            if (p === '…') return '<span class="cat-page-dots">…</span>';
            const current = p === state.page;
            return `<button type="button" class="cat-page-btn${current ? ' is-current' : ''}" data-page="${p}"
                        ${current ? 'aria-current="page"' : ''}>${p}</button>`;
        }).join('');

        morph(els.pages, prev + numbers + next);
    }

    function renderTools() {
        renderToolKpis();

        const list = getFilteredTools();
        const totalPages = Math.max(1, Math.ceil(list.length / state.pageSize));
        state.page = Math.min(Math.max(1, state.page), totalPages);

        const from = (state.page - 1) * state.pageSize;
        const pageItems = list.slice(from, from + state.pageSize);

        morph(els.toolBody, pageItems.length
            ? pageItems.map(toolRowHtml).join('')
            : `<tr><td colspan="12"><div class="cat-empty"><i class="fas fa-toolbox"></i>No hay equipos con estos filtros</div></td></tr>`);

        renderPagination(list.length, totalPages, from, pageItems.length);
        markTruncated(els.toolBody);
    }

    // ── Cambio de pantalla ──────────────────────────────────
    function resetToolFilters(search = '') {
        Object.assign(state, { toolSearch: search, status: 'all', repair: 'all', cert: 'all', usage: 'all', page: 1 });
        els.filterUsage.value = 'all';
        els.toolSearch.value = search;
        els.filterStatus.value = 'all';
        els.filterRepair.value = 'all';
        els.filterCert.value = 'all';
    }

    function showCategories() {
        state.categoryId = null;
        closeDrawer();
        els.viewTools.hidden = true;
        els.viewUnits.hidden = true;
        els.viewCategories.hidden = false;
        renderCategories();
    }

    function showTools(categoryId, search = '') {
        const category = categoryById(categoryId);
        if (!category) {
            toast('La categoría solicitada no existe', 'error');
            history.replaceState(null, '', window.location.pathname);
            showCategories();
            return;
        }

        state.categoryId = categoryId;
        resetToolFilters(search);
        els.categoryName.textContent = category.name;
        els.categoryDesc.textContent = category.description || '';
        els.categoryDesc.hidden = !category.description;

        els.viewCategories.hidden = true;
        els.viewUnits.hidden = true;
        els.viewTools.hidden = false;
        renderTools();
        window.scrollTo({ top: 0 });
    }

    /** Lee ?category= y ?search= de la URL */
    function syncFromUrl() {
        const params = new URLSearchParams(window.location.search);
        const id = Number(params.get('category'));
        if (params.get('view') === 'units') showUnits();
        else if (id) showTools(id, params.get('search') || '');
        else showCategories();
    }

    /** Repinta la pantalla visible después de un cambio */
    function refreshScreen() {
        if (state.categoryId) renderTools();
        if (!els.viewUnits.hidden) renderBoard();
    }

    // ======================================================
    // PANTALLA 3: UBICACIONES (UNIDADES Y CABINAS)
    // ======================================================
    function showUnits() {
        state.categoryId = null;
        closeDrawer();
        els.viewCategories.hidden = true;
        els.viewTools.hidden = true;
        els.viewUnits.hidden = false;
        renderBoard();
        window.scrollTo({ top: 0 });
    }

    const unitKind = (unit) => (/^CAB/i.test(unit) ? 'Cabina' : 'Unidad');
    const unitIcon = (unit) => (/^CAB/i.test(unit) ? 'fa-box' : 'fa-truck');

    const unitTools = (unit) => tools.filter((t) => t.location === unit)
        .sort((a, b) => a.name.localeCompare(b.name, 'es') || a.serial.localeCompare(b.serial, 'es', { numeric: true }));

    const unitToolMatches = (tool, term) => !term || normalize(
        [tool.name, tool.model, tool.serial, categoryById(tool.categoryId)?.name].join(' ')).includes(term);

    /** Barra por estado (un tramo por cada estado) */
    const unitMeter = (list) => stateBar(summarize(list), true);

    // ── Animaciones de Ubicaciones ──────────────────────────
    // flashKeys: filas recién agregadas (se ven entrar y se iluminan un momento)
    const flashKeys = new Set();
    const isFlash = (key) => (flashKeys.has(key) ? ' is-new' : '');

    function flash(...keys) {
        keys.forEach((key) => flashKeys.add(key));
        window.setTimeout(() => {
            keys.forEach((key) => flashKeys.delete(key));
            keys.forEach((key) => document.querySelectorAll(`[data-key="${CSS.escape(key)}"].is-new`)
                .forEach((el) => el.classList.remove('is-new')));
        }, 2800);
    }

    /** Hace salir un elemento (se desvanece) mientras el servidor responde */
    function leave(selector) {
        const el = document.querySelector(selector);
        if (el) el.classList.add('is-leaving');
        return new Promise((resolve) => window.setTimeout(resolve, 220));
    }

    /** Regresa el elemento si el guardado falló */
    function cancelLeave(selector) {
        document.querySelector(selector)?.classList.remove('is-leaving');
    }

    /** Al cambiar de unidad el panel entra suave (no aparece de golpe) */
    function animatePanel() {
        els.unitPanel.classList.remove('is-entering');
        void els.unitPanel.offsetWidth; // reinicia la animación
        els.unitPanel.classList.add('is-entering');
    }

    function unitRowHtml(tool) {
        const usage = usageWorst(tool);
        return `
            <div class="cat-unit-tool${isFlash(`t${tool.id}`)}" data-key="t${tool.id}" data-tool-id="${tool.id}" tabindex="0" title="Ver detalle">
                <span class="cat-unit-tool-name">
                    <strong>${escapeHtml(tool.name)}</strong>${tool.model ? ` <small>${escapeHtml(tool.model)}</small>` : ''}
                </span>
                <span class="cat-unit-tool-serial">S/N ${escapeHtml(tool.serial)}</span>
                <span class="cat-unit-tool-usage">
                    ${usage !== 'none' ? `<span class="cat-dot is-${usage}"></span>${USAGE_LABEL[usage]}` : ''}
                </span>
                <span>${statusBadge(tool.status)}</span>
                ${can.locations ? `<button type="button" class="cat-icon-btn cat-unit-remove" data-remove title="Quitar de la unidad (regresa a Base VES)">
                    <i class="fas fa-arrow-right-from-bracket"></i>
                </button>` : '<span></span>'}
            </div>`;
    }

    function renderUnitsNav(term) {
        morph(els.unitsNav, units.map((unit) => {
            const list = unitTools(unit);
            const matches = term ? list.filter((t) => unitToolMatches(t, term)).length : 0;
            const hit = !term || matches || normalize(unit).includes(term);
            const alert = list.some((t) => [FAIL, MAINTENANCE].includes(t.status) || usageWorst(t) === 'fail');
            const side = term
                ? `<span class="cat-unit-item-count${matches ? ' is-hit' : ''}">${matches}</span>`
                : alert ? '<span class="cat-dot is-fail" title="Tiene herramientas con falla, en mantenimiento o en rojo"></span>' : '';

            return `
                <button type="button" data-key="u${escapeHtml(unit)}" class="cat-unit-item${unit === state.unit ? ' is-active' : ''}${hit ? '' : ' is-dim'}${isFlash(`u${unit}`)}" data-unit="${escapeHtml(unit)}">
                    <span class="cat-unit-item-icon"><i class="fas ${unitIcon(unit)}"></i></span>
                    <span class="cat-unit-item-text">
                        <strong>${escapeHtml(unit)}</strong>
                        <small>${unitKind(unit)} · ${plural(list.length, 'herramienta', 'herramientas')}</small>
                        ${unitMeter(list)}
                    </span>
                    ${side}
                </button>`;
        }).join('') || `<div class="cat-unit-empty">Aún no hay unidades${can.locations ? ': usa «Agregar unidad»' : ''}</div>`);
    }

    function renderUnitPanel(term) {
        const unit = state.unit;
        if (!unit) {
            morph(els.unitPanel, `<div class="cat-empty"><i class="fas fa-truck"></i>No hay unidades en Ubicaciones.${can.locations ? ' Agrega las que quieras con «Agregar unidad».' : ''}</div>`);
            return;
        }

        const all = unitTools(unit);
        const list = all.filter((t) => unitToolMatches(t, term) || normalize(unit).includes(term));
        const ok = all.filter((t) => t.status === 'Disponible').length;
        const byState = summarize(all);
        const red = all.filter((t) => usageWorst(t) === 'fail').length;
        const yellow = all.filter((t) => usageWorst(t) === 'warn').length;

        // Agrupadas por categoría
        const groups = new Map();
        list.forEach((tool) => {
            const name = categoryById(tool.categoryId)?.name ?? 'Sin categoría';
            if (!groups.has(name)) groups.set(name, []);
            groups.get(name).push(tool);
        });
        const groupsHtml = [...groups.entries()].sort((a, b) => a[0].localeCompare(b[0], 'es')).map(([name, items]) => `
            <div class="cat-unit-group" data-key="g${escapeHtml(name)}">
                <div class="cat-unit-group-title">${escapeHtml(name)}<span>${items.length}</span></div>
                ${items.map(unitRowHtml).join('')}
            </div>`).join('');

        const empty = all.length
            ? '<div class="cat-unit-empty"><i class="fas fa-search"></i>Ninguna herramienta de esta unidad coincide con la búsqueda</div>'
            : `<div class="cat-unit-empty">
                   <i class="fas fa-box-open"></i>${unitKind(unit)} sin herramientas
                   ${can.locations ? `<button type="button" class="cat-btn cat-btn-secondary" data-add-unit="${escapeHtml(unit)}"><i class="fas fa-plus"></i> Agregar la primera</button>` : ''}
               </div>`;

        morph(els.unitPanel, `
            <div class="cat-unit-panel-head">
                <span class="cat-unit-panel-icon"><i class="fas ${unitIcon(unit)}"></i></span>
                <div class="cat-unit-panel-title">
                    <small>${unitKind(unit)}</small>
                    <h3>${escapeHtml(unit)}</h3>
                </div>
                ${all.length || !can.locations ? '' : `<button type="button" class="cat-btn cat-btn-secondary" data-remove-unit="${escapeHtml(unit)}" title="Quitar la unidad de Ubicaciones">
                    <i class="fas fa-trash-can"></i> Quitar unidad
                </button>`}
                ${can.locations ? `<button type="button" class="cat-btn cat-btn-primary" data-add-unit="${escapeHtml(unit)}">
                    <i class="fas fa-plus"></i> Agregar herramienta
                </button>` : ''}
            </div>
            <div class="cat-unit-stats">
                <span class="cat-unit-stat"><strong>${all.length}</strong> herramientas</span>
                <span class="cat-unit-stat is-use"><strong>${byState.use}</strong> en uso</span>
                <span class="cat-unit-stat is-fail"><strong>${byState.broken}</strong> con falla</span>
                <span class="cat-unit-stat is-warn"><strong>${byState.maint}</strong> en mantenimiento</span>
                <span class="cat-unit-stat is-out"><strong>${byState.out}</strong> de baja</span>
                <span class="cat-unit-stat"><span class="cat-dot is-fail"></span><strong>${red}</strong> en rojo</span>
                <span class="cat-unit-stat"><span class="cat-dot is-warn"></span><strong>${yellow}</strong> en amarillo</span>
            </div>
            <div class="cat-unit-list">${list.length ? groupsHtml : empty}</div>`);
    }

    function renderBoard() {
        const term = normalize(state.unitSearch);
        if (!units.includes(state.unit)) state.unit = units[0] || null;

        // Al buscar, si la unidad elegida no tiene coincidencias se pasa a la primera que sí tenga
        if (term && state.unit && !unitTools(state.unit).some((t) => unitToolMatches(t, term)) && !normalize(state.unit).includes(term)) {
            const first = units.find((u) => normalize(u).includes(term) || unitTools(u).some((t) => unitToolMatches(t, term)));
            if (first) state.unit = first;
        }

        renderUnitsNav(term);
        const changed = state.shownUnit !== state.unit;
        renderUnitPanel(term);
        if (changed) {
            state.shownUnit = state.unit;
            animatePanel();
        }

        const assigned = tools.filter((t) => units.includes(t.location)).length;
        els.unitCount.textContent = `${units.length} unidades · ${plural(assigned, 'herramienta asignada', 'herramientas asignadas')}`;
    }

    /** Lista del modal "Agregar herramienta": solo disponibles que no estén en esa unidad */
    function renderAssignOptions() {
        const term = normalize(els.assignSearch.value);
        const list = tools
            .filter((t) => [TOOL_AVAILABLE_STATE, IN_USE].includes(t.status) && t.location !== state.assignUnit)
            .filter((t) => !term || normalize([t.name, t.model, t.serial, categoryById(t.categoryId)?.name].join(' ')).includes(term))
            .sort((a, b) => a.name.localeCompare(b.name, 'es') || a.serial.localeCompare(b.serial, 'es', { numeric: true }))
            .slice(0, 200);

        els.assignTool.innerHTML = list.length
            ? list.map((t) => `<option value="${t.id}">${escapeHtml(t.name)}${t.model ? ` (${escapeHtml(t.model)})` : ''} · S/N ${escapeHtml(t.serial)} · ${escapeHtml(t.location)}</option>`).join('')
            : '<option value="" disabled>Sin herramientas disponibles con esta búsqueda</option>';
    }

    function openAssign(unit) {
        state.assignUnit = unit;
        els.assignForm.reset();
        els.assignTitle.textContent = `Agregar herramienta a ${unit}`;
        renderAssignOptions();
        assignModal.open();
    }

    async function handleAssignSubmit(event) {
        event.preventDefault();
        const tool = toolById(Number(els.assignTool.value));
        if (!tool) {
            toast('Selecciona una herramienta', 'error');
            return;
        }
        // Si ya va en otra unidad, se confirma el cambio
        if (units.includes(tool.location)) {
            const ok = await confirmAction({
                title: `¿Mover a ${state.assignUnit}?`,
                html: `<b>${escapeHtml(tool.name)}</b> S/N ${escapeHtml(tool.serial)} está en <b>${escapeHtml(tool.location)}</b>.<br>Saldrá de esa unidad y quedará en <b>${escapeHtml(state.assignUnit)}</b>.`,
                confirmText: 'Sí, mover',
                icon: 'warning',
            });
            if (!ok) return;
        }
        const button = els.assignForm.querySelector('[type="submit"]');
        await withBusy(button, async () => {
            try {
                const res = await api(urlFor(urls.locationUrl, tool.id), { method: 'POST', body: { unit_id: unitIds[state.assignUnit] } });
                await reload();
                assignModal.close();
                flash(`t${tool.id}`);
                renderBoard();
                notify(`Agregada a ${state.assignUnit}`, res.message);
            } catch (error) {
                toast(error.message, 'error');
            }
        });
    }

    async function removeFromUnit(toolId) {
        const tool = toolById(toolId);
        if (!tool) return;
        const ok = await confirmAction({
            title: `¿Quitar de ${tool.location}?`,
            html: `<b>${escapeHtml(tool.name)}</b> S/N ${escapeHtml(tool.serial)} regresará a <b>Base VES</b>.`,
            confirmText: 'Sí, quitar',
            icon: 'warning',
            danger: true,
        });
        if (!ok) return;
        const row = `#cat-unit-panel [data-key="t${tool.id}"]`;
        try {
            const from = tool.location;
            const [res] = await Promise.all([
                api(urlFor(urls.locationUrl, tool.id), { method: 'POST', body: { unit_id: null } }),
                leave(row),
            ]);
            await reload();
            renderBoard();
            notify(`Quitada de ${from}`, res.message);
        } catch (error) {
            cancelLeave(row);
            toast(error.message, 'error');
        }
    }

    // ---------- Unidades que aparecen en Ubicaciones (se eligen de ves_units) ----------
    function renderUnitOptions() {
        const term = normalize(els.unitAddSearch.value);
        const list = availableUnits
            .filter((u) => !term || normalize([u.name, u.detail, u.status].join(' ')).includes(term))
            .slice(0, 300);
        els.unitAddSelect.innerHTML = list.length
            ? list.map((u) => `<option value="${u.id}">${escapeHtml(u.name)}${u.detail ? ` · ${escapeHtml(u.detail)}` : ''}${u.status ? ` · ${escapeHtml(u.status)}` : ''}</option>`).join('')
            : '<option value="" disabled>No hay unidades por agregar</option>';
    }

    function openUnitAdd() {
        els.unitAddForm.reset();
        renderUnitOptions();
        unitAddModal.open();
    }

    async function handleUnitAddSubmit(event) {
        event.preventDefault();
        const id = Number(els.unitAddSelect.value);
        if (!id) {
            toast('Selecciona una unidad', 'error');
            return;
        }
        const button = els.unitAddForm.querySelector('[type="submit"]');
        await withBusy(button, async () => {
            try {
                const res = await api(urls.unitsStoreUrl, { method: 'POST', body: { vehicle_unit_id: id } });
                await reload();
                state.unit = res.unit?.name || state.unit;
                unitAddModal.close();
                flash(`u${state.unit}`);
                renderBoard();
                notify('Unidad agregada', res.message);
            } catch (error) {
                toast(error.message, 'error');
            }
        });
    }

    async function removeUnit(unit) {
        if (unitTools(unit).length) {
            toast('La unidad todavía tiene herramientas: quítalas primero', 'error');
            return;
        }
        const ok = await confirmAction({
            title: `¿Quitar ${unit} de Ubicaciones?`,
            html: 'La unidad deja de aparecer aquí. Puedes volver a agregarla cuando quieras.',
            confirmText: 'Sí, quitar',
            icon: 'warning',
            danger: true,
        });
        if (!ok) return;
        const item = `#cat-units-nav [data-key="${CSS.escape(`u${unit}`)}"]`;
        try {
            const [res] = await Promise.all([
                api(urlFor(urls.unitsDestroyUrl, unitIds[unit]), { method: 'DELETE' }),
                leave(item),
            ]);
            await reload();
            state.unit = units[0] || null;
            renderBoard();
            toast(res.message);
        } catch (error) {
            cancelLeave(item);
            toast(error.message, 'error');
        }
    }

    // ======================================================
    // PANEL LATERAL
    // ======================================================
    function setDrawerTab(tab) {
        state.drawerTab = tab;
        els.drawerTabs.forEach((button) => {
            const active = button.dataset.tab === tab;
            button.classList.toggle('is-active', active);
            button.setAttribute('aria-selected', String(active));
        });
        els.drawerPanels.forEach((panel) => { panel.hidden = panel.dataset.panel !== tab; });
    }

    function renderDrawer() {
        const tool = toolById(state.drawerToolId);
        if (!tool) return;

        const category = categoryById(tool.categoryId);
        const info = certInfo(tool);

        // Encabezado
        els.drawerIcon.className = `fas ${categoryIcon(category)}`;
        els.drawerCategory.textContent = category?.name ?? '';
        els.drawerTitle.textContent = tool.name;
        els.drawerSubtitle.textContent = `${tool.description} · Modelo ${tool.model || '—'} · S/N ${tool.serial}`;
        els.drawerStatus.innerHTML = statusBadge(tool.status);
        els.drawerRepair.innerHTML = repairBadge(tool.repair);
        els.drawerCert.innerHTML = badge(info.label, info.tone);
        els.drawerCertCount.textContent = tool.certificates.length;

        // Información
        const field = (icon, label, value, wide = false) => `
            <div class="cat-detail-item${wide ? ' is-wide' : ''}">
                <i class="fas ${icon}"></i>
                <div><dt>${label}</dt><dd>${value}</dd></div>
            </div>`;

        els.drawerDetails.innerHTML = [
            field('fa-tag', 'Nombre', escapeHtml(tool.name)),
            field('fa-barcode', 'Modelo', dash(tool.model)),
            field('fa-align-left', 'Descripción', escapeHtml(tool.description), true),
            field('fa-hashtag', 'No. serie', escapeHtml(tool.serial)),
            field('fa-location-dot', 'Ubicación', dash(tool.location)),
            field('fa-industry', 'Fabricante', dash(tool.supplier)),
            ...(tool.status === OUT ? [field('fa-ban', 'Baja', tool.decommission
                ? `${formatDate(tool.decommission.date)} · por ${escapeHtml(tool.decommission.by)}<br><small>${escapeHtml(tool.decommission.reason)}</small>`
                : '<span class="cat-muted-dash">Sin datos de la baja (registro anterior)</span>', true)] : []),
            field('fa-clock', 'Horas de uso acumuladas', formatHours(tool.hours)),
        ].join('');

        // Documentos: manual y especificaciones (PDF)
        const docCard = (file, label, folder, emptyText) => file
            ? `<div class="cat-doc">
                   <span class="cat-doc-icon"><i class="fas fa-file-pdf"></i></span>
                   <span class="cat-doc-name">${escapeHtml(file.name)}<small>${label}</small></span>
                   <a class="cat-btn cat-btn-secondary" href="${fileUrl(folder, file)}" target="_blank" rel="noopener">
                       <i class="fas fa-up-right-from-square"></i> Abrir
                   </a>
               </div>`
            : `<div class="cat-doc">
                   <span class="cat-doc-icon is-empty"><i class="fas fa-file"></i></span>
                   <span class="cat-doc-name">${emptyText}<small>${can.catalog ? 'Súbelo desde "Editar equipo"' : label}</small></span>
               </div>`;
        els.drawerManual.innerHTML = docCard(tool.manual, 'Manual del equipo', 'manuals', 'Sin manual')
            + docCard(tool.spec, 'Especificaciones del equipo', 'specs', 'Sin especificaciones');

        // Parámetros
        els.drawerParams.innerHTML = paramCards(tool);

        // Certificado actual
        if (els.certBtnAdd) els.certBtnAdd.hidden = !tool.requiresCert || !els.certForm.hidden;

        const daysText = (status, cert) => (status.days < 0
            ? `Venció el ${formatDate(cert.expiryDate)} (hace ${plural(Math.abs(status.days), 'día', 'días')})`
            : `Vence el ${formatDate(cert.expiryDate)} (${status.days === 0 ? 'hoy' : `faltan ${plural(status.days, 'día', 'días')}`})`);

        if (!tool.requiresCert) {
            els.certSummary.innerHTML = `
                <div class="cat-cert-current is-neutral">
                    <span class="cat-cert-current-text"><strong>No aplica</strong>Este equipo no requiere certificación.</span>
                    ${badge('No aplica', 'neutral')}
                </div>`;
        } else if (!info.active.length) {
            els.certSummary.innerHTML = `
                <div class="cat-cert-current is-neutral">
                    <span class="cat-cert-current-text"><strong>Sin certificado</strong>Agrega el primer certificado de este equipo.</span>
                    ${badge('Sin certificado', 'neutral')}
                </div>`;
        } else {
            // Todos los activos; el estado del equipo es el peor de ellos
            const note = info.active.length > 1
                ? `<p class="cat-cert-rule"><i class="fas fa-circle-info"></i>${info.active.length} certificados activos: el equipo toma el estado del peor (${escapeHtml(info.label)}).</p>`
                : '';
            els.certSummary.innerHTML = note + info.active.map(({ cert, ...status }) => `
                <div class="cat-cert-current is-${status.tone}">
                    <span class="cat-cert-current-text"><strong>${escapeHtml(cert.file.name)}</strong>${daysText(status, cert)}</span>
                    <span class="cat-cert-current-side">
                        ${badge(status.label, status.tone)}
                        ${can.catalog ? `<button type="button" class="cat-cert-retire" data-retire-cert="${cert.id}" title="Ya no se va a renovar: deja de contar y queda en el historial">
                            <i class="fas fa-box-archive"></i> Retirar
                        </button>` : ''}
                    </span>
                </div>`).join('');
        }

        // Historial (más reciente primero): cada uno con el estado de sus fechas
        const byId = new Map(tool.certificates.map((cert) => [cert.id, cert]));
        const history = [...tool.certificates].sort((a, b) => b.issueDate.localeCompare(a.issueDate));
        els.certHistory.innerHTML = history.length
            ? history.map((cert) => {
                const status = certStatus(cert);
                const renewedBy = cert.renewedById ? byId.get(cert.renewedById) : null;
                const retired = cert.retired;
                const inactive = Boolean(renewedBy || retired);
                return `
                <li class="cat-timeline-item${inactive ? ' is-renewed' : ' is-current'}">
                    <div class="cat-timeline-card">
                        <div class="cat-timeline-body">
                            <a class="cat-cert-file" href="${fileUrl('certificates', cert.file)}" target="_blank" rel="noopener">
                                <i class="fas fa-file-pdf"></i>${escapeHtml(cert.file.name)}
                            </a>
                            <div class="cat-cert-dates">
                                <span><i class="fas fa-calendar-check"></i> Certificado: ${formatDate(cert.issueDate)}</span>
                                <span><i class="fas fa-calendar-xmark"></i> Vence: ${formatDate(cert.expiryDate)}</span>
                            </div>
                            ${renewedBy ? `<div class="cat-cert-renewed"><i class="fas fa-arrow-rotate-right"></i>Renovado por ${escapeHtml(renewedBy.file.name)} · ya no cuenta para el estado</div>` : ''}
                            ${retired ? `<div class="cat-cert-renewed is-retired"><i class="fas fa-box-archive"></i>Retirado el ${formatDate(retired.date)}${retired.by ? ` por ${escapeHtml(retired.by)}` : ''} · ${escapeHtml(retired.reason || 'sin motivo')}</div>` : ''}
                            ${cert.notes ? `<div class="cat-cert-notes">${escapeHtml(cert.notes)}</div>` : ''}
                        </div>
                        ${retired ? badge('Retirado', 'neutral') : badge(status.label, renewedBy ? 'neutral' : status.tone)}
                    </div>
                </li>`;
            }).join('')
            : `<li class="cat-cert-empty"><i class="fas fa-folder-open"></i>Aún no hay certificados en el historial</li>`;
    }

    function openDrawer(toolId, tab = 'info') {
        state.drawerToolId = toolId;
        hideCertForm();
        setDrawerTab(tab);
        renderDrawer();
        els.drawer.classList.add('is-open');
        els.drawerBackdrop.classList.add('is-open');
        els.drawer.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
        els.drawerClose.focus();
    }

    function closeDrawer() {
        if (!els.drawer.classList.contains('is-open')) return;
        state.drawerToolId = null;
        els.drawer.classList.remove('is-open');
        els.drawerBackdrop.classList.remove('is-open');
        els.drawer.setAttribute('aria-hidden', 'true');
        if (!document.querySelector('.cat-modal-backdrop.is-open')) document.body.style.overflow = '';
    }

    /** Retirar un certificado que ya no se va a renovar (pide el motivo) */
    async function retireCertificate(certId) {
        const tool = toolById(state.drawerToolId);
        const cert = tool?.certificates.find((c) => c.id === certId);
        if (!cert || !window.Swal) return;

        const result = await window.Swal.fire({
            title: '¿Retirar este certificado?',
            html: `<b>${escapeHtml(cert.file.name)}</b> · vence ${formatDate(cert.expiryDate)}<br>
                   Deja de contar para el estado del equipo y se queda en el historial.`,
            icon: 'warning',
            input: 'text',
            inputLabel: 'Motivo *',
            inputPlaceholder: 'Ej. Ya no se va a recertificar, se cambió de proveedor...',
            inputAttributes: { maxlength: 200 },
            showCancelButton: true,
            confirmButtonText: 'Sí, retirar',
            cancelButtonText: 'Cancelar',
            confirmButtonColor: SWAL_DANGER,
            cancelButtonColor: '#8a9696',
            reverseButtons: true,
            showLoaderOnConfirm: true,
            allowOutsideClick: () => !window.Swal.isLoading(),
            inputValidator: (value) => (value.trim() ? undefined : 'Escribe el motivo'),
            preConfirm: async (reason) => {
                try {
                    return await api(urlFor(urls.certificatesRetireUrl, cert.id), { method: 'POST', body: { reason: reason.trim() } });
                } catch (error) {
                    window.Swal.showValidationMessage(error.message);
                    return false;
                }
            },
        });
        if (!result.isConfirmed) return;

        await reload();
        renderDrawer();
        refreshScreen();
        toast('Certificado retirado');
    }

    function showCertForm() {
        els.certForm.reset();
        certDrop.reset();
        els.certIssue.value = today();
        const tool = toolById(state.drawerToolId);
        // Solo se ofrecen los que están por vencer o vencidos
        const renewable = renewableCerts(tool);
        els.certRenews.innerHTML = option('', 'No, se suma como otro certificado')
            + renewable.map((cert) => {
                const status = certStatus(cert);
                return option(String(cert.id), `Sí, renueva a ${cert.file.name} (${status.label.toLowerCase()} · ${formatDate(cert.expiryDate)})`);
            }).join('');
        els.certRenews.disabled = !renewable.length;
        els.certRenewsHint.textContent = renewable.length
            ? 'Si lo renueva, el anterior queda en el historial y ya no cuenta. Si no, los dos quedan activos.'
            : activeCerts(tool).length
                ? `Los certificados vigentes todavía no se pueden renovar: solo los que vencen en ${CERT_WARNING_DAYS} días o menos, o ya vencidos.`
                : 'No hay certificados por renovar: este se agrega como activo.';
        els.certForm.hidden = false;
        if (els.certBtnAdd) els.certBtnAdd.hidden = true;
    }

    function hideCertForm() {
        els.certForm.hidden = true;
        els.certForm.reset();
        certDrop.reset();
        const tool = toolById(state.drawerToolId);
        if (els.certBtnAdd) els.certBtnAdd.hidden = !(tool && tool.requiresCert);
    }

    function handleCertSubmit(event) {
        event.preventDefault();
        const tool = toolById(state.drawerToolId);
        const file = certDrop.getFile();
        const issueDate = els.certIssue.value;
        const expiryDate = els.certExpiry.value;

        if (!tool) return;

        if (!file) {
            toast('Arrastra o selecciona el PDF del certificado', 'error');
            return;
        }

        if (expiryDate <= issueDate) {
            toast('La fecha de vencimiento debe ser posterior a la del certificado', 'error');
            els.certExpiry.focus();
            return;
        }

        const body = new FormData();
        body.append('file', file);
        body.append('issue_date', issueDate);
        body.append('expiry_date', expiryDate);
        body.append('notes', els.certNotes.value.trim());
        if (els.certRenews.value) body.append('renews_id', els.certRenews.value);

        const button = els.certForm.querySelector('[type="submit"]');
        withBusy(button, async () => {
            try {
                await api(urlFor(urls.certificatesStoreUrl, tool.id), { method: 'POST', body });
                await reload();
                hideCertForm();
                renderDrawer();
                refreshScreen();
                notify('Certificado guardado', `${tool.name} S/N ${tool.serial}`);
            } catch (error) {
                toast(error.message, 'error');
            }
        });
    }

    // ======================================================
    // MODAL: NUEVO / EDITAR EQUIPO
    // ======================================================
    const option = (value, label = value) => `<option value="${escapeHtml(value)}">${escapeHtml(label)}</option>`;

    function fillSelects() {
        els.filterStatus.insertAdjacentHTML('beforeend', STATUSES.map((s) => option(s)).join(''));
        els.filterRepair.insertAdjacentHTML('beforeend', REPAIR_STATUSES.map((s) => option(s)).join(''));
        els.toolStatus.innerHTML = MANUAL_STATUSES.map((s) => option(s)).join('');
        fillLocationSelect();
        fillSupplierSelect();
    }

    /**
     * Ubicación del formulario: Base VES, Laboratorio o Rack Rojo.
     * Las unidades y cabinas se asignan desde la pantalla Ubicaciones; si el equipo
     * ya va en una, se muestra esa opción para no perderla.
     */
    /** Datos de la baja: solo cuando se elige "Dado de baja" (o ya lo está) */
    function syncOutFields(tool = toolById(state.editingToolId)) {
        const out = els.toolStatus.value === OUT;
        els.outGroup.hidden = !out;
        els.outDate.required = out;
        els.outReason.required = out;
        if (!out) return;
        const info = tool?.status === OUT ? tool.decommission : null;
        els.outDate.value = info?.date || today();
        els.outReason.value = info?.reason || '';
        els.outBy.textContent = info?.by || currentUser;
    }

    function fillLocationSelect(current = null) {
        const unit = current && !LOCATIONS.includes(current) ? current : null;
        els.toolLocation.innerHTML = LOCATIONS.map((l) => option(l)).join('')
            + (unit ? `<optgroup label="Ubicación actual">${option(unit)}</optgroup>` : '');
    }

    /** Fabricantes ya registrados (se alimenta de la misma columna) */
    function fillSupplierSelect(selected = '') {
        const suppliers = [...new Set(tools.map((t) => t.supplier).filter(Boolean))]
            .sort((a, b) => a.localeCompare(b, 'es'));
        els.toolSupplier.innerHTML = option('', 'Sin fabricante') + suppliers.map((s) => option(s)).join('');
        els.toolSupplier.value = selected;
    }

    /** Cambia entre elegir de la lista y escribir uno nuevo */
    function setSupplierMode(mode) {
        const writing = mode === 'new';
        els.toolSupplier.hidden = writing;
        els.toolSupplierNew.hidden = !writing;
        els.supplierToggle.classList.toggle('is-active', writing);
        els.supplierToggle.innerHTML = `<i class="fas ${writing ? 'fa-list' : 'fa-plus'}"></i>`;
        els.supplierToggle.title = writing ? 'Volver a la lista de fabricantes' : 'Agregar un fabricante que no está en la lista';
        els.supplierHint.textContent = writing
            ? 'Escribe el nombre; presiona la lista para volver a elegir'
            : '¿No está en la lista? Presiona + para escribirlo';
        if (writing) {
            els.toolSupplierNew.value = '';
            els.toolSupplierNew.focus();
        }
    }

    /** Fabricante final: si lo escribieron y ya existe, usa el ya registrado */
    function supplierValue() {
        if (els.toolSupplierNew.hidden) return els.toolSupplier.value;
        const typed = els.toolSupplierNew.value.trim().replace(/\s+/g, ' ');
        const existing = tools.map((t) => t.supplier).find((s) => s && normalize(s) === normalize(typed));
        return existing || typed;
    }

    /** Abre el formulario; focus = 'params' baja directo a los parámetros */
    // ── Último PM2 y siguiente PM2 ─────────────────────────
    /** Activa / desactiva la captura manual del último PM2 */
    function setPm2Manual(on) {
        const tool = state.pm2Tool;
        state.pm2Manual = on;
        els.paramPm2.hidden = on;
        els.paramPm2.textContent = tool?.params.lastPm2 ? formatDate(tool.params.lastPm2) : 'Sin registro';
        els.paramPm2Date.hidden = !on;
        els.paramPm2Date.max = today();
        els.paramPm2Date.value = on ? (tool?.params.lastPm2 || '') : '';
        els.paramPm2Edit.innerHTML = on
            ? '<i class="fas fa-xmark"></i> Cancelar captura'
            : `<i class="fas fa-pen"></i> ${tool?.params.lastPm2 ? 'Corregir fecha previa' : 'Capturar fecha previa'}`;
        if (on) els.paramPm2Date.focus();
        renderPm2Next();
    }

    /** "Siguiente PM2: …" según el periodo y desde cuándo se cuenta */
    function renderPm2Next() {
        const months = Number(els.paramPm2Months.value) || 0;
        const tool = state.pm2Tool;
        if (!months) {
            els.paramPm2Next.innerHTML = '<i class="fas fa-circle-info"></i> Define cada cuántos meses para calcular el siguiente PM2.';
            return;
        }
        const manual = state.pm2Manual && els.paramPm2Date.value;
        const last = manual ? els.paramPm2Date.value : tool?.params.lastPm2;
        const base = last || tool?.params.registeredAt || today();
        const since = last
            ? `desde el último PM2 (${formatDate(last)})`
            : tool ? `desde su alta (${formatDate(base)}), porque no tiene PM2 registrado` : 'desde hoy, que se da de alta';
        els.paramPm2Next.innerHTML = `<i class="fas fa-calendar-check"></i> Siguiente PM2: <strong>${formatDate(addMonthsIso(base, months))}</strong> · ${since}`;
    }

    async function togglePm2Manual() {
        if (state.pm2Manual) {
            setPm2Manual(false);
            return;
        }
        const ok = await confirmAction({
            title: '¿Capturar la fecha del último PM2?',
            html: `Esta opción es <b>solo para herramientas que ya tuvieron un PM2 antes de usar el sistema</b>.<br><br>
                   Después, la fecha se actualiza sola cada vez que se cierra un PM2 como <b>Reparado</b> en Mantenimientos.
                   Si no la capturas, el PM2 se cuenta desde la fecha de alta.`,
            confirmText: 'Sí, capturar fecha',
            icon: 'warning',
        });
        if (ok) setPm2Manual(true);
    }

    // ── Manual y especificaciones: el archivo actual aparece en la zona ─────
    // Con la X se quita; al guardar queda vacío, salvo que se suba otro (lo reemplaza).
    function renderDocHint(type) {
        const drop = type === 'manual' ? manualDrop : specDrop;
        const hint = type === 'manual' ? els.toolManualHint : els.toolSpecHint;
        hint.innerHTML = drop.isRemoved()
            ? `<span class="cat-doc-current is-removing">
                   <i class="fas fa-trash-can"></i> Se quitará al guardar el equipo
                   <button type="button" class="cat-doc-action" data-doc-undo="${type}">Deshacer</button>
               </span>`
            : '';
    }

    function openToolModal(toolId = null, focus = null) {
        const tool = toolId ? toolById(toolId) : null;
        const p = tool?.params ?? EMPTY_PARAMS;
        state.editingToolId = tool ? tool.id : null;


        els.toolForm.reset();
        manualDrop.reset();
        specDrop.reset();
        els.toolModalTitle.textContent = tool ? 'Editar equipo' : 'Nuevo equipo';
        els.toolName.value = tool?.name ?? '';
        // La categoría no se cambia: es la que está abierta (o la del equipo)
        const category = categoryById(tool ? tool.categoryId : state.categoryId);
        els.toolCategory.innerHTML = `<i class="fas ${categoryIcon(category)}"></i>${escapeHtml(category?.name ?? '—')}<small>No se puede cambiar</small>`;
        els.toolModel.value = tool?.model ?? '';
        els.toolDescription.value = tool?.description ?? '';
        els.toolSerial.value = tool?.serial ?? '';
        fillLocationSelect(tool?.location);
        els.toolLocation.value = tool?.location || LOCATIONS[0];
        // En uso (unidad) o En operación (pozo): la ubicación se cambia desde Ubicaciones / servicios
        els.toolLocation.disabled = [IN_USE, IN_OPERATION].includes(tool?.status);
        fillSupplierSelect(tool?.supplier ?? '');
        setSupplierMode('list');
        // Con solicitud abierta el estado lo deciden en Mantenimientos.
        // Sin solicitud abierta: se mantiene, se pasa a Disponible o se da de baja (solo aquí).
        const current = tool?.status ?? 'Disponible';
        let lockReason = '';
        if (tool && OPEN_REPAIRS.includes(tool.repair)) lockReason = `Tiene una solicitud abierta (${tool.repair}): el estado se decide en Mantenimientos.`;
        else if (current === IN_USE) lockReason = `Está asignada a ${tool.location}: se libera desde Ubicaciones.`;
        else if (current === IN_OPERATION) lockReason = 'Está en un servicio: el estado lo controla el módulo de servicios.';
        const locked = Boolean(lockReason);
        const list = locked ? [current] : [...new Set([current, ...MANUAL_STATUSES])];
        els.toolStatus.innerHTML = list.map((s) => option(s)).join('');
        els.toolStatus.value = current;
        els.toolStatus.disabled = locked;
        els.toolStatusHint.hidden = !locked;
        els.toolStatusHint.textContent = lockReason;
        syncOutFields(tool);
        els.toolRequiresCert.checked = tool ? tool.requiresCert : true;
        els.toolRepair.innerHTML = tool?.repair
            ? `${repairBadge(tool.repair)}&nbsp; Se actualiza desde Mantenimientos`
            : 'Sin proceso · se actualiza desde Mantenimientos';
        // Documento actual: aparece ya cargado en su zona (X para quitarlo o reemplazarlo)
        manualDrop.setExisting(tool?.manual);
        specDrop.setExisting(tool?.spec);
        renderDocHint('manual');
        renderDocHint('spec');

        // Parámetros
        els.paramRuns.value = p.runs ?? '';
        els.paramRunsWarn.value = p.runsWarn ?? '';
        els.paramRunsNow.textContent = plural(p.runsNow ?? 0, 'corrida', 'corridas');
        els.paramHoursMax.value = p.hoursMax ?? '';
        els.paramHoursWarn.value = p.hoursWarn ?? '';
        els.paramHoursNow.textContent = `${number(tool?.hours ?? 0, 2)} h`;
        els.paramPm2Months.value = p.pm2Months ?? '';
        // Último PM2: solo lectura, lo actualiza Mantenimientos al cerrar un PM2.
        // Solo se captura a mano si ya tuvo PM2 antes del sistema (botón con advertencia).
        state.pm2Tool = tool;
        setPm2Manual(false);
        els.paramTemp.value = p.maxTemp ?? '';
        els.paramTempUnit.value = p.tempUnit || 'C';
        els.paramPressure.value = p.maxPressure ?? '';
        els.paramH2s.value = p.h2s ?? '';
        els.paramFishing.value = p.fishing === null ? '' : p.fishing ? '1' : '0';
        toolModal.open();
        if (focus === 'params') {
            setTimeout(() => {
                els.sectionParams.scrollIntoView({ block: 'start' });
                els.paramRuns.focus({ preventScroll: true });
            }, 80);
        }
    }

    const numberOrNull = (input) => (input.value.trim() === '' ? null : Number(input.value));

    async function handleToolSubmit(event) {
        event.preventDefault();

        const serial = els.toolSerial.value.trim();
        const model = els.toolModel.value.trim();
        const editing = state.editingToolId ? toolById(state.editingToolId) : null;

        const duplicated = tools.some((t) => t !== editing
            && normalize(t.serial) === normalize(serial) && normalize(t.model) === normalize(model));
        if (duplicated) {
            toast('Ya existe un equipo con ese modelo y número de serie', 'error');
            els.toolSerial.focus();
            return;
        }

        // Semáforo: el aviso necesita un máximo y debe ser menor
        const pairs = [
            [els.paramRunsWarn, els.paramRuns, 'corridas'],
            [els.paramHoursWarn, els.paramHoursMax, 'horas de uso'],
        ];
        for (const [warnInput, maxInput, label] of pairs) {
            const warn = numberOrNull(warnInput);
            const max = numberOrNull(maxInput);
            if (warn !== null && max === null) {
                toast(`Define el máximo de ${label} para usar el aviso`, 'error');
                maxInput.focus();
                return;
            }
            if (warn !== null && warn >= max) {
                toast(`El aviso de ${label} debe ser menor que el máximo`, 'error');
                warnInput.focus();
                return;
            }
        }

        const manualFile = manualDrop.getFile();
        const specFile = specDrop.getFile();
        const data = {
            name: els.toolName.value.trim(),
            categoryId: editing ? editing.categoryId : state.categoryId,
            model,
            description: els.toolDescription.value.trim(),
            serial,
            location: els.toolLocation.value,
            supplier: supplierValue(),
            hours: editing ? editing.hours : 0,   // horas acumuladas: vienen de los servicios
            status: els.toolStatus.disabled ? editing.status : els.toolStatus.value,
            requiresCert: els.toolRequiresCert.checked,
            params: {
                runs: numberOrNull(els.paramRuns),
                runsWarn: numberOrNull(els.paramRunsWarn),
                runsNow: editing ? editing.params.runsNow : 0,
                hoursMax: numberOrNull(els.paramHoursMax),
                hoursWarn: numberOrNull(els.paramHoursWarn),
                pm2Months: numberOrNull(els.paramPm2Months),
                lastPm2: state.pm2Manual && els.paramPm2Date.value ? els.paramPm2Date.value : (editing ? editing.params.lastPm2 : null),
                maxTemp: numberOrNull(els.paramTemp),
                tempUnit: els.paramTempUnit.value,
                h2s: numberOrNull(els.paramH2s),
                fishing: els.paramFishing.value === '' ? null : els.paramFishing.value === '1',
                maxPressure: numberOrNull(els.paramPressure),
            },
        };

        // Dar de baja es un cambio fuerte: se confirma
        // Baja: cuándo, por qué y quién
        if (data.status === OUT) {
            const reason = els.outReason.value.trim();
            if (!els.outDate.value || !reason) {
                toast('Captura la fecha y el motivo de la baja', 'error');
                (els.outDate.value ? els.outReason : els.outDate).focus();
                return;
            }
            data.decommission = editing?.status === OUT && editing.decommission
                ? { ...editing.decommission, date: els.outDate.value, reason }
                : { date: els.outDate.value, reason, by: currentUser };
        } else {
            data.decommission = null;
        }

        if (data.status === OUT && (!editing || editing.status !== OUT)) {
            const ok = await confirmAction({
                title: '¿Dar de baja este equipo?',
                html: `<b>${escapeHtml(data.name)}</b> S/N ${escapeHtml(serial)} quedará como <b>Dado de baja</b> y ya no aparecerá para generar solicitudes ni para asignarse a unidades.
                       <br><br>Fecha: <b>${formatDate(data.decommission.date)}</b> · Por: <b>${escapeHtml(currentUser)}</b><br>Motivo: ${escapeHtml(data.decommission.reason)}`,
                confirmText: 'Sí, dar de baja',
                icon: 'warning',
                danger: true,
            });
            if (!ok) return;
        }

        // Campos tal como los valida ToolCatalogController@validateTool
        const p = data.params;
        const fields = {
            category_id: data.categoryId,
            name: data.name,
            model: data.model,
            serial: data.serial,
            supplier: data.supplier,
            description: data.description,
            location: data.location,
            status: data.status,
            requires_certification: data.requiresCert ? 1 : 0,
            decommissioned_at: data.decommission?.date,
            decommission_reason: data.decommission?.reason,
            runs_max: p.runs,
            runs_warn: p.runsWarn,
            hours_max: p.hoursMax,
            hours_warn: p.hoursWarn,
            pm2_months: p.pm2Months,
            last_pm2: state.pm2Manual ? els.paramPm2Date.value : '',   // solo si se capturó a mano
            max_temp: p.maxTemp,
            temp_unit: p.tempUnit,
            h2s: p.h2s,
            fishing: p.fishing === null ? '' : (p.fishing ? 1 : 0),
            max_pressure: p.maxPressure,
        };
        const body = new FormData();
        Object.entries(fields).forEach(([key, value]) => body.append(key, isEmpty(value) ? '' : value));
        if (manualFile) body.append('manual', manualFile);
        if (specFile) body.append('spec', specFile);
        // Quitar sin reemplazar (si se subió otro archivo, se reemplaza y esto no aplica)
        if (manualDrop.isRemoved()) body.append('remove_manual', '1');
        if (specDrop.isRemoved()) body.append('remove_spec', '1');
        const button = els.toolForm.querySelector('[type="submit"]');
        await withBusy(button, async () => {
            try {
                const url = editing ? urlFor(urls.toolsUpdateUrl, editing.id) : urls.toolsStoreUrl;
                const res = await api(url, { method: 'POST', body });
                await reload();
                toolModal.close();
                refreshScreen();
                if (state.drawerToolId) renderDrawer();
                notify(editing ? 'Equipo actualizado' : 'Equipo agregado', res.message);
            } catch (error) {
                toast(error.message, 'error');
            }
        });
    }

    // ======================================================
    // CATEGORÍA NUEVA
    // ======================================================
    /** Selector de ícono de la categoría (radio buttons con vista previa) */
    function renderIconPicker(selected = DEFAULT_CATEGORY_ICON) {
        // Si la categoría tiene un ícono que no está en la lista, se agrega al inicio
        const options = ICON_OPTIONS.some(([icon]) => icon === selected) ? ICON_OPTIONS : [[selected, 'Ícono actual'], ...ICON_OPTIONS];
        els.iconPicker.innerHTML = options.map(([icon, label]) => `
            <label class="cat-icon-option" title="${label}">
                <input type="radio" name="cat-icon" value="${icon}" ${icon === selected ? 'checked' : ''}>
                <span><i class="fas ${icon}"></i></span>
            </label>`).join('');
    }

    /** Abre el modal de categoría: vacío para crear, lleno para editar */
    // ── Eliminar equipo / categoría ────────────────────────
    // Motivo por el que NO se puede eliminar (null = sí se puede)
    function toolDeleteLock(tool) {
        if (tool.repair) return 'Tiene solicitudes de mantenimiento: no se puede eliminar. Si ya no se usa, márcalo como Dado de baja.';
        if (['En uso', 'En operación'].includes(tool.status)) return 'Está En uso o En operación: quítalo primero de su unidad o servicio.';
        return null;
    }

    function categoryDeleteLock(category) {
        const count = tools.filter((t) => t.categoryId === category.id).length;
        return count ? `Tiene ${count} equipo(s): solo se puede eliminar cuando está vacía.` : null;
    }

    const trashAttrs = (lock, label) => `class="cat-icon-btn cat-delete-btn${lock ? ' is-locked' : ''}" aria-disabled="${lock ? 'true' : 'false'}" title="${escapeHtml(lock || label)}"`;

    async function deleteTool(id, button) {
        const tool = toolById(id);
        if (!tool) return;
        const lock = toolDeleteLock(tool);
        if (lock) { toast(lock, 'warning'); return; }
        const docs = [tool.manual && 'manual', tool.spec && 'especificaciones', tool.certificates.length && `${tool.certificates.length} certificado(s)`].filter(Boolean);
        const ok = await confirmAction({
            title: '¿Eliminar este equipo?',
            html: `<b>${escapeHtml(tool.name)}</b> S/N ${escapeHtml(tool.serial)} se borrará del inventario${docs.length ? `, junto con su ${docs.join(', ')}` : ''}.<br><br>
                   <b>Una vez eliminado no se podrá deshacer.</b><br>Úsalo solo para equipos capturados por error; si ya no se usa, márcalo como <b>Dado de baja</b>.`,
            confirmText: 'Sí, eliminar',
            icon: 'warning',
            danger: true,
        });
        if (!ok) return;
        await withBusy(button, async () => {
            try {
                const res = await api(urlFor(urls.toolsDestroyUrl, tool.id), { method: 'DELETE' });
                await reload();
                if (state.drawerToolId === tool.id) closeDrawer();
                refreshScreen();
                notify('Equipo eliminado', res.message);
            } catch (error) {
                toast(error.message, 'error');
            }
        }, '');
    }

    async function deleteCategory(id, button) {
        const category = categoryById(id);
        if (!category) return;
        const lock = categoryDeleteLock(category);
        if (lock) { toast(lock, 'warning'); return; }
        const ok = await confirmAction({
            title: '¿Eliminar esta categoría?',
            html: `<b>${escapeHtml(category.name)}</b> se borrará (no tiene equipos).<br><br><b>Una vez eliminada no se podrá deshacer.</b>`,
            confirmText: 'Sí, eliminar',
            icon: 'warning',
            danger: true,
        });
        if (!ok) return;
        await withBusy(button, async () => {
            try {
                const res = await api(urlFor(urls.categoriesDestroyUrl, category.id), { method: 'DELETE' });
                await reload();
                // Si estaba dentro de esa categoría, regresa a la lista
                if (state.categoryId === category.id) {
                    history.pushState(null, '', window.location.pathname);
                    showCategories();
                } else {
                    renderCategories();
                }
                notify('Categoría eliminada', res.message);
            } catch (error) {
                toast(error.message, 'error');
            }
        }, '');
    }

    function openCategoryModal(categoryId = null) {
        const category = categoryId ? categoryById(categoryId) : null;
        state.editingCategoryId = category ? category.id : null;
        els.form.reset();
        els.categoryModalTitle.textContent = category ? 'Editar categoría' : 'Nueva categoría';
        els.categorySubmit.textContent = category ? 'Guardar cambios' : 'Guardar';
        els.name.value = category?.name || '';
        els.categoryDescription.value = category?.description || '';
        renderIconPicker(category?.icon || DEFAULT_CATEGORY_ICON);
        categoryModal.open();
        els.name.focus();
    }

    function handleCategorySubmit(event) {
        event.preventDefault();
        const name = els.name.value.trim();
        const description = els.categoryDescription.value.trim();
        const icon = els.form.querySelector('input[name="cat-icon"]:checked')?.value || DEFAULT_CATEGORY_ICON;

        if (/[()]/.test(name)) {
            toast('Pon la información extra en la descripción, no entre paréntesis en el nombre', 'error');
            els.name.focus();
            return;
        }

        const editingId = state.editingCategoryId;
        if (categories.some((c) => c.id !== editingId && normalize(c.name) === normalize(name))) {
            toast('Ya existe una categoría con ese nombre', 'error');
            els.name.focus();
            return;
        }

        const button = els.form.querySelector('[type="submit"]');
        withBusy(button, async () => {
            try {
                const url = editingId ? urlFor(urls.categoriesUpdateUrl, editingId) : urls.categoriesStoreUrl;
                await api(url, { method: 'POST', body: { name, description, icon } });
                await reload();
                categoryModal.close();
                renderCategories();
                // Si está dentro de esa categoría, se actualiza el encabezado
                if (editingId && state.categoryId === editingId) {
                    els.categoryName.textContent = name;
                    els.categoryDesc.textContent = description;
                    els.categoryDesc.hidden = !description;
                    renderTools();
                }
                if (state.drawerToolId) renderDrawer();
                notify(editingId ? 'Categoría actualizada' : 'Categoría creada', name);
            } catch (error) {
                toast(error.message, 'error');
            }
        });
    }

    // ======================================================
    // EVENTOS
    // ======================================================
    // Clic en una categoría (cuadros o lista): cambia de pantalla sin recargar
    els.grid.addEventListener('click', (event) => {
        const del = event.target.closest('[data-delete-category]');
        if (del) {
            event.preventDefault();   // está dentro del cuadro (que es un enlace)
            if (can.catalog) deleteCategory(Number(del.dataset.deleteCategory), del);
            return;
        }
        const edit = event.target.closest('[data-edit-category]');
        if (edit) {
            event.preventDefault();   // el lápiz está dentro del cuadro (que es un enlace)
            if (can.catalog) openCategoryModal(Number(edit.dataset.editCategory));
            return;
        }
        const card = event.target.closest('.cat-tile');
        if (card) openCategory(card, event);
    });

    els.listBody.addEventListener('click', (event) => {
        const del = event.target.closest('[data-delete-category]');
        if (del) {
            if (can.catalog) deleteCategory(Number(del.dataset.deleteCategory), del);
            return;
        }
        const edit = event.target.closest('[data-edit-category]');
        if (edit) {
            if (can.catalog) openCategoryModal(Number(edit.dataset.editCategory));
            return;
        }
        const row = event.target.closest('.cat-category-row');
        if (row) openCategory(row, event);
    });

    els.viewButtons.forEach((button) => button.addEventListener('click', () => setView(button.dataset.view)));

    // Globo flotante de la descripción
    els.toolBody.addEventListener('mouseover', (event) => {
        const cell = event.target.closest('[data-full]');
        if (cell) showTooltip(cell);
    });
    els.toolBody.addEventListener('mouseout', (event) => {
        if (event.target.closest('[data-full]')) hideTooltip();
    });
    window.addEventListener('scroll', hideTooltip, true);

    els.backLink.addEventListener('click', (event) => {
        event.preventDefault();
        history.pushState(null, '', window.location.pathname);
        showCategories();
    });

    window.addEventListener('popstate', syncFromUrl);

    els.search.addEventListener('input', () => {
        state.search = els.search.value;
        renderCategories();
    });

    els.toolSearch.addEventListener('input', () => {
        state.toolSearch = els.toolSearch.value;
        state.page = 1;
        renderTools();
    });

    // Filtros de la tabla
    [
        [els.filterStatus, 'status'],
        [els.filterRepair, 'repair'],
        [els.filterCert, 'cert'],
        [els.filterUsage, 'usage'],
    ].forEach(([select, key]) => {
        select.addEventListener('change', () => {
            state[key] = select.value;
            state.page = 1;
            renderTools();
        });
    });

    els.pageSize.addEventListener('change', () => {
        state.pageSize = Number(els.pageSize.value);
        state.page = 1;
        renderTools();
    });

    els.pages.addEventListener('click', (event) => {
        const button = event.target.closest('.cat-page-btn');
        if (!button || button.disabled || button.classList.contains('is-current')) return;
        state.page = Number(button.dataset.page);
        renderTools();
    });

    // Tabla: clic en fila = detalle; botones = detalle o editar
    els.toolBody.addEventListener('click', (event) => {
        if (event.target.closest('a')) return;   // "Ver PDF" abre el archivo, no el panel
        const row = event.target.closest('.cat-row');
        if (!row) return;
        const id = Number(row.dataset.toolId);
        const action = event.target.closest('[data-action]')?.dataset.action;

        if (action === 'edit' && can.catalog) openToolModal(id);
        if (action === 'delete' && can.catalog) deleteTool(id, event.target.closest('[data-action]'));
        else openDrawer(id);
    });

    // Los botones con permiso pueden no existir (el Blade no los pinta): por eso el ?.
    els.btnNew?.addEventListener('click', () => openCategoryModal());
    els.btnEditCategory?.addEventListener('click', () => openCategoryModal(state.categoryId));


    els.btnNewTool?.addEventListener('click', () => openToolModal());
    els.toolStatus.addEventListener('change', () => syncOutFields());

    // Ubicaciones
    els.btnUnits.addEventListener('click', () => {
        history.pushState(null, '', '?view=units');
        showUnits();
    });
    els.unitsBack.addEventListener('click', (event) => {
        event.preventDefault();
        history.pushState(null, '', window.location.pathname);
        showCategories();
    });
    els.unitSearch.addEventListener('input', () => {
        state.unitSearch = els.unitSearch.value;
        renderBoard();
    });
    els.board.addEventListener('click', (event) => {
        const drop = event.target.closest('[data-remove-unit]');
        if (drop && can.locations) {
            removeUnit(drop.dataset.removeUnit);
            return;
        }
        const add = event.target.closest('[data-add-unit]');
        if (add && can.locations) {
            openAssign(add.dataset.addUnit);
            return;
        }
        const item = event.target.closest('.cat-unit-item');
        if (item) {
            state.unit = item.dataset.unit;
            renderBoard();
            return;
        }
        const card = event.target.closest('.cat-unit-tool');
        if (!card) return;
        const id = Number(card.dataset.toolId);
        if (event.target.closest('[data-remove]') && can.locations) removeFromUnit(id);
        else openDrawer(id);
    });
    els.board.addEventListener('keydown', (event) => {
        const card = event.target.closest('.cat-unit-tool');
        if (card && event.key === 'Enter') openDrawer(Number(card.dataset.toolId));
    });
    els.assignSearch.addEventListener('input', renderAssignOptions);
    els.assignForm.addEventListener('submit', handleAssignSubmit);
    els.btnUnitAdd?.addEventListener('click', openUnitAdd);
    els.unitAddSearch.addEventListener('input', renderUnitOptions);
    els.unitAddForm.addEventListener('submit', handleUnitAddSubmit);
    els.supplierToggle.addEventListener('click', () => setSupplierMode(els.toolSupplierNew.hidden ? 'new' : 'list'));

    // Panel lateral
    els.drawerTabs.forEach((button) => button.addEventListener('click', () => setDrawerTab(button.dataset.tab)));
    els.drawerClose.addEventListener('click', closeDrawer);
    els.drawerCloseFooter.addEventListener('click', closeDrawer);
    els.drawerBackdrop.addEventListener('click', closeDrawer);
    els.drawerEdit?.addEventListener('click', () => openToolModal(state.drawerToolId));
    els.paramsEdit?.addEventListener('click', () => openToolModal(state.drawerToolId, 'params'));
    els.paramPm2Edit.addEventListener('click', togglePm2Manual);
    // "Deshacer": regresa el archivo actual que se había quitado con la X
    [els.toolManualHint, els.toolSpecHint].forEach((hint) => hint.addEventListener('click', (event) => {
        const button = event.target.closest('[data-doc-undo]');
        if (button) (button.dataset.docUndo === 'manual' ? manualDrop : specDrop).undoRemove();
    }));
    els.paramPm2Months.addEventListener('input', renderPm2Next);
    els.paramPm2Date.addEventListener('input', renderPm2Next);
    els.certBtnAdd?.addEventListener('click', showCertForm);
    els.certSummary.addEventListener('click', (event) => {
        const button = event.target.closest('[data-retire-cert]');
        if (button && can.catalog) retireCertificate(Number(button.dataset.retireCert));
    });
    els.certCancel.addEventListener('click', hideCertForm);
    els.certIssue.addEventListener('change', () => { els.certExpiry.min = els.certIssue.value; });

    document.addEventListener('keydown', (event) => {
        // Escape cierra primero el modal; si no hay modal abierto, cierra el panel
        if (event.key === 'Escape' && !swalOpen() && !document.querySelector('.cat-modal-backdrop.is-open')) closeDrawer();
    }, true); // fase de captura: se revisa antes de que el modal se cierre

    els.form.addEventListener('submit', handleCategorySubmit);
    els.toolForm.addEventListener('submit', handleToolSubmit);
    els.certForm.addEventListener('submit', handleCertSubmit);

    // ── Inicio ──────────────────────────────────────────────
    // 1) Se pinta al momento la pantalla que pide la URL con sus tarjetas y
    //    filas grises de "cargando". 2) Llegan los datos y solo se rellenan
    //    los números, barras y filas (morph), sin volver a construir todo.
    function showSkeleton() {
        page.classList.add('is-loading');
        const params = new URLSearchParams(window.location.search);
        els.viewCategories.hidden = true;
        els.viewTools.hidden = true;
        els.viewUnits.hidden = true;

        if (params.get('view') === 'units') {
            els.viewUnits.hidden = false;
            els.unitCount.textContent = '';
            morph(els.unitsNav, Array.from({ length: 6 }, (_, i) => `
                <div class="cat-unit-item is-skeleton">
                    <span class="cat-unit-item-icon cat-skeleton"></span>
                    <span class="cat-unit-item-text">
                        <span class="cat-skeleton" style="width: ${[60, 72, 54, 66, 58, 70][i]}%"></span>
                        <span class="cat-skeleton" style="width: 42%"></span>
                        <span class="cat-skeleton is-bar"></span>
                    </span>
                </div>`).join(''));
            morph(els.unitPanel, `
                <div class="cat-unit-panel-head">
                    <span class="cat-unit-panel-icon cat-skeleton"></span>
                    <div class="cat-unit-panel-title">
                        <span class="cat-skeleton" style="width: 70px"></span>
                        <span class="cat-skeleton" style="width: 150px; height: 1.1em"></span>
                    </div>
                </div>
                <div class="cat-unit-stats">
                    ${Array.from({ length: 6 }, () => '<span class="cat-skeleton" style="width: 86px"></span>').join('')}
                </div>
                <div class="cat-unit-list">
                    ${Array.from({ length: 7 }, (_, i) => `
                        <div class="cat-unit-tool is-skeleton">
                            <span class="cat-skeleton" style="width: ${[70, 58, 80, 64, 52, 76, 60][i]}%"></span>
                            <span class="cat-skeleton" style="width: 60%"></span>
                            <span class="cat-skeleton" style="width: 70%"></span>
                            <span class="cat-skeleton" style="width: 80%"></span>
                            <span></span>
                        </div>`).join('')}
                </div>`);
            return;
        }
        if (Number(params.get('category'))) {
            els.viewTools.hidden = false;
            renderToolKpis();
            morph(els.toolBody, skeletonRows(12, 8));
            return;
        }
        els.viewCategories.hidden = false;
        renderCategoryKpis();
        const isList = state.view === 'list';
        els.list.hidden = !isList;
        els.grid.hidden = isList;
        els.viewButtons.forEach((button) => button.classList.toggle('is-active', button.dataset.view === state.view));
        morph(els.listBody, skeletonRows(6, 8));
        morph(els.grid, Array.from({ length: 8 }, () => `
            <div class="cat-tile is-skeleton">
                <div class="cat-card-head">
                    <span class="cat-card-icon cat-skeleton"></span>
                    <span class="cat-card-title"><span class="cat-skeleton" style="width: 70%"></span><span class="cat-skeleton" style="width: 45%"></span></span>
                </div>
                <div class="cat-card-stats"><span class="cat-skeleton" style="width: 40%"></span><span class="cat-skeleton" style="width: 40%"></span></div>
            </div>`).join(''));
    }

    showSkeleton();
    (async () => {
        try {
            await reload();
        } catch (error) {
            toast(error.message || 'No se pudo cargar el inventario', 'error');
        }
        fillSelects();
        syncFromUrl();
        page.classList.remove('is-loading');
    })();
})();
