/* ==========================================================
   TOOL ROOM · MANTENIMIENTOS (solicitudes, notificaciones y bitácora)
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
        button.classList.add('mnt-is-busy');
        button.setAttribute('aria-busy', 'true');
        button.innerHTML = `<span class="mnt-btn-spinner" aria-hidden="true"></span>${label}`;
        try {
            return await task();
        } finally {
            button.innerHTML = original;
            button.disabled = false;
            button.classList.remove('mnt-is-busy');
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
            <tr class="mnt-skeleton-row">
                ${Array.from({ length: columns }, (_, c) =>
                    `<td><span class="mnt-skeleton" style="width: ${widths[(r + c) % widths.length]}%"></span></td>`).join('')}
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

        let container = document.getElementById('mnt-toast-container');
        if (!container) {
            container = document.createElement('div');
            container.id = 'mnt-toast-container';
            container.className = 'mnt-toast-container';
            container.setAttribute('aria-live', 'polite');
            document.body.appendChild(container);
        }

        const item = document.createElement('div');
        item.className = `mnt-toast${type === 'error' ? ' is-error' : ''}`;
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
        document.querySelectorAll('body > [data-portal="mnt-portal"]').forEach((el) => el.remove());
        document.querySelectorAll('.mnt-modal-backdrop, .mnt-drawer-backdrop, .mnt-drawer, .mnt-tooltip').forEach((el) => {
            if (el.parentElement === document.body) return;
            el.setAttribute('data-portal', 'mnt-portal');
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
            if (!document.querySelector('.mnt-modal-backdrop.is-open, .mnt-drawer.is-open')) {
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
    // FECHAS
    // ======================================================
    /** Fecha ISO (YYYY-MM-DD) → "05 mar 2025" */
    function formatDate(iso) {
        if (!iso) return '—';
        const [year, month, day] = iso.split('-').map(Number);
        return new Date(year, month - 1, day)
            .toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' })
            .replace('.', '');
    }

    /** Fecha de hoy en formato YYYY-MM-DD (hora local) */
    function today() {
        const now = new Date();
        const pad = (n) => String(n).padStart(2, '0');
        return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    }

    function addDays(iso, days) {
        const date = new Date(`${iso}T00:00:00Z`);
        date.setUTCDate(date.getUTCDate() + days);
        return date.toISOString().slice(0, 10);
    }

    /** Suma meses respetando el fin de mes (31 ene + 1 mes = 28/29 feb) */
    function addMonths(iso, months) {
        const [year, month, day] = iso.split('-').map(Number);
        const target = new Date(Date.UTC(year, month - 1 + months, 1));
        const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
        target.setUTCDate(Math.min(day, lastDay));
        return target.toISOString().slice(0, 10);
    }

    const formatSize = (bytes) => (bytes < 1024 * 1024
        ? `${Math.max(1, Math.round(bytes / 1024))} KB`
        : `${(bytes / (1024 * 1024)).toFixed(1)} MB`);

    // ======================================================
    // DATOS (vienen del servidor: ToolMaintenanceQueryController@data)
    // Después de cada guardado se vuelve a pedir todo con reload().
    // ======================================================
    const categories = [];
    const tools = [];
    const maintenances = [];
    const notifications = [];
    const technicians = [];      // [{ id, name }] personal que puede recibir solicitudes
    const toolById = new Map();
    const categoryById = new Map();
    let currentUserId = null;

    const replaceAll = (target, list) => { target.splice(0, target.length, ...(list || [])); };

    function applyData(data) {
        replaceAll(categories, data.categories);
        replaceAll(tools, data.tools);
        replaceAll(maintenances, data.maintenances);
        replaceAll(notifications, data.notifications);
        replaceAll(technicians, data.technicians);
        toolById.clear();
        tools.forEach((tool) => toolById.set(tool.id, tool));
        categoryById.clear();
        categories.forEach((category) => categoryById.set(category.id, category));
        currentUserId = data.currentUserId ?? null;
        if (data.permissions) Object.assign(can, data.permissions);
    }

    async function reload() {
        applyData(await api(document.getElementById('mnt-page').dataset.dataUrl));
    }

    // ======================================================
    // REGLAS DE ESTATUS
    // ======================================================
    const STATUS_CLASS = {
        'Nueva solicitud': 'new',    // toda solicitud nace aquí
        'En revisión': 'review',     // automático al abrirla el personal asignado
        'En reparación': 'progress',
        'En espera': 'hold',         // pide motivo; se guarda en la bitácora
        'Reparado': 'done',          // la herramienta pasa a Disponible
        'Irreparable': 'unrepairable',
        'Cancelado': 'cancelled',
    };
    const STATUSES = Object.keys(STATUS_CLASS);
    const CLOSED_STATUSES = ['Reparado', 'Irreparable', 'Cancelado'];

    // En seguimiento el responsable solo mueve la solicitud a estos estatus
    // ("Nueva solicitud" y "En revisión" los pone el sistema)
    const MANAGE_STATUSES = ['En reparación', 'En espera', 'Reparado', 'Irreparable', 'Cancelado'];

    // Ubicaciones durante la reparación (Base VES solo cuando ya quedó reparada)
    const LAB = 'Laboratorio';
    const REPAIR_LOCATIONS = ['Laboratorio', 'Rack Rojo'];
    const RETURN_LOCATION = 'Base VES';
    const MAX_FILE_MB = 10;

    // ESTADO DE LA HERRAMIENTA (cómo está el equipo) ≠ ESTATUS DE REPARACIÓN (en qué va la solicitud).
    // El sistema no lo cambia solo: lo eligen las personas.
    //   · Al crear: quien crea (sugerido: Con falla si viene de un reporte de falla).
    //   · Al atender: quien atiende (Disponible, Con falla o En mantenimiento).
    //   · Al cerrar: se sugiere Disponible (Reparado) o Con falla (Irreparable); En mantenimiento ya no aplica.
    //   · "Dado de baja" solo se decide en el Catálogo.
    const TOOL_AVAILABLE = 'Disponible';
    const TOOL_FAIL = 'Con falla';
    const TOOL_MAINTENANCE = 'En mantenimiento';
    const TOOL_OUT = 'Dado de baja';
    const TOOL_IN_USE = 'En uso';              // asignada a unidad / cabina (lo pone Ubicaciones, en el Catálogo)
    const TOOL_IN_OPERATION = 'En operación';  // en un servicio (lo pone el módulo de servicios)
    const TOOL_STATES = [TOOL_AVAILABLE, TOOL_FAIL, TOOL_MAINTENANCE];      // los que se eligen aquí

    /** Opciones de estado: si está "En uso" se puede dejar así (sigue en su unidad) */
    const toolStateOptions = (tool, closing = false) => {
        const base = closing ? [TOOL_AVAILABLE, TOOL_FAIL] : TOOL_STATES;
        return tool.status === TOOL_IN_USE && !closing ? [TOOL_IN_USE, ...base] : base;
    };
    const TOOL_SUGGESTED = { 'Reparado': TOOL_AVAILABLE, 'Irreparable': TOOL_FAIL };

    const ORIGINS = {
        manual: { label: 'Captura manual', icon: 'fa-hand-pointer' },
        pm2: { label: 'PM2 por tiempo', icon: 'fa-calendar-days' },
        failure: { label: 'Reporte de falla', icon: 'fa-triangle-exclamation' },
        service: { label: 'Por uso en servicio', icon: 'fa-truck-ramp-box' },
        param: { label: 'Parámetro alcanzado', icon: 'fa-sliders' },
        warn: { label: 'Aviso de uso', icon: 'fa-traffic-light' },
    };


    // ======================================================
    // ELEMENTOS Y ESTADO
    // ======================================================
    const page = document.getElementById('mnt-page');
    const urls = page.dataset;   // rutas que pasa el Blade (data-*-url)

    // Permisos del usuario (ToolRoomPermissions). El servidor también los valida:
    // aquí solo sirven para no mostrar botones que no puede usar.
    //   attend → atiende las solicitudes que le asignan
    //   create → crea solicitudes (botón y notificaciones) y revisa avisos
    //   assign → interviene en TODAS las solicitudes
    const can = (() => {
        try { return JSON.parse(page.dataset.permissions || '{}') || {}; } catch (error) { return {}; }
    })();

    /** ¿Puede atender esta solicitud? Su asignado (con permiso) o quien asigna. Los demás solo la consultan. */
    const canManage = (item) => Boolean(can.assign || (can.attend && currentUserId && item.assignedToId === currentUserId));
    // "Creado por" = usuario que inicia sesión (Blade: auth()->user()->name)
    const currentUser = page.dataset.userName || 'Usuario sin sesión';

    const els = {
        kpis: document.querySelectorAll('.mnt-kpi-card'),
        search: document.getElementById('mnt-search'),
        filterStatus: document.getElementById('mnt-filter-status'),
        filterType: document.getElementById('mnt-filter-type'),
        tbody: document.getElementById('mnt-table-body'),
        pageSize: document.getElementById('mnt-page-size'),
        pageInfo: document.getElementById('mnt-page-info'),
        pages: document.getElementById('mnt-pages'),
        btnNew: document.getElementById('mnt-btn-new'),

        // Notificaciones
        btnNotifications: document.getElementById('mnt-btn-notifications'),
        bellCount: document.getElementById('mnt-bell-count'),
        drawer: document.getElementById('mnt-drawer'),
        drawerBackdrop: document.getElementById('mnt-drawer-backdrop'),
        drawerClose: document.getElementById('mnt-drawer-close'),
        drawerSubtitle: document.getElementById('mnt-drawer-subtitle'),
        notifTabs: document.querySelectorAll('.mnt-notif-tab'),
        notifList: document.getElementById('mnt-notif-list'),

        // Modal: nueva solicitud
        title: document.getElementById('mnt-request-title'),
        form: document.getElementById('mnt-request-form'),
        submit: document.getElementById('mnt-request-submit'),
        origin: document.getElementById('mnt-origin'),
        tool: document.getElementById('mnt-tool'),
        toolFixed: document.getElementById('mnt-tool-fixed'),
        toolCombo: document.getElementById('mnt-tool-combo'),
        toolSearch: document.getElementById('mnt-tool-search'),
        toolList: document.getElementById('mnt-tool-list'),
        toolClear: document.getElementById('mnt-tool-clear'),
        type: document.getElementById('mnt-type'),
        levelGroup: document.getElementById('mnt-level-group'),
        level: document.getElementById('mnt-level'),
        requestDate: document.getElementById('mnt-request-date'),
        createdBy: document.getElementById('mnt-created-by'),
        assignedTo: document.getElementById('mnt-assigned-to'),
        location: document.getElementById('mnt-location'),
        locationHint: document.getElementById('mnt-location-hint'),
        statusFixed: document.getElementById('mnt-status-fixed'),
        toolStateGroup: document.getElementById('mnt-tool-state-group'),
        toolState: document.getElementById('mnt-tool-state'),
        notes: document.getElementById('mnt-notes'),
        logList: document.getElementById('mnt-log-list'),
        logText: document.getElementById('mnt-log-text'),
        logAdd: document.getElementById('mnt-log-add'),

        // Modal: seguimiento
        mTitle: document.getElementById('mnt-manage-title'),
        mStatus: document.getElementById('mnt-manage-status'),
        mLock: document.getElementById('mnt-manage-lock'),
        mForm: document.getElementById('mnt-manage-form'),
        mSubmit: document.getElementById('mnt-manage-submit'),
        // Solo existe con permiso de asignar mantenimientos (el Blade no lo pinta si no)
        mAssigned: document.getElementById('mnt-manage-assigned'),
        mCancel: document.getElementById('mnt-manage-cancel'),
        mSummaryTool: document.getElementById('mnt-summary-tool'),
        mSummaryGrid: document.getElementById('mnt-summary-grid'),
        mSummaryNotes: document.getElementById('mnt-summary-notes'),
        mFields: document.getElementById('mnt-manage-fields'),
        mClosed: document.getElementById('mnt-closed-summary'),
        mEffect: document.getElementById('mnt-manage-effect'),
        repairStatus: document.getElementById('mnt-repair-status'),
        mLocation: document.getElementById('mnt-manage-location'),
        closeGroup: document.getElementById('mnt-close-group'),
        closeDate: document.getElementById('mnt-close-date'),
        mToolState: document.getElementById('mnt-manage-tool-state'),
        holdGroup: document.getElementById('mnt-hold-group'),
        holdComment: document.getElementById('mnt-hold-comment'),
        report: document.getElementById('mnt-report'),
        evidence: document.getElementById('mnt-evidence'),
        evidenceCurrent: document.getElementById('mnt-evidence-current'),
        // Reporte de falla: manual al crear y reemplazo al dar seguimiento
        failureBox: document.getElementById('mnt-failure-box'),
        isFailure: document.getElementById('mnt-is-failure'),
        failureFileGroup: document.getElementById('mnt-failure-file-group'),
        failureFile: document.getElementById('mnt-failure-file'),
        failureManage: document.getElementById('mnt-failure-manage'),
        failureCurrent: document.getElementById('mnt-failure-current'),
        failureReplace: document.getElementById('mnt-failure-replace'),
        reportCurrent: document.getElementById('mnt-report-current'),
        mLogList: document.getElementById('mnt-manage-log-list'),
        mComment: document.getElementById('mnt-manage-comment'),
        mLogText: document.getElementById('mnt-manage-log-text'),
        mLogAdd: document.getElementById('mnt-manage-log-add'),
    };

    // ?search=2302917 llega desde el catálogo
    const state = {
        search: new URLSearchParams(window.location.search).get('search') || '',
        status: 'all',
        type: 'all',
        page: 1,
        pageSize: Number(els.pageSize.value) || 10,
        notifKind: 'all',
        manageId: null,       // solicitud abierta en el modal de seguimiento
        source: null,         // { notificationId, itemIndex } cuando viene de una notificación
        originLocation: null, // de dónde viene la herramienta (pozo o su ubicación actual)
        pendingLog: [],       // comentarios escritos antes de guardar una solicitud nueva
    };

    const requestModal = setupModal('mnt-request-modal');
    const manageModal = setupModal('mnt-manage-modal');

    // ── Helpers ─────────────────────────────────────────────
    const toolLabel = (tool) => (tool ? tool.name : 'Equipo no encontrado');
    const typeLabel = (item) => (item.level ? `${item.type} · ${item.level}` : item.type);
    /** "Preventivo" + etiqueta PM1 / PM2 resaltada */
    const typeHtml = (item) => (item.level
        ? `${escapeHtml(item.type)} <span class="mnt-level is-${item.level.toLowerCase()}">${escapeHtml(item.level)}</span>`
        : escapeHtml(item.type));
    const statusBadge = (status) => `<span class="mnt-badge mnt-badge-${STATUS_CLASS[status]}">${escapeHtml(status)}</span>`;
    const fileUrl = (file) => file.url || '#';
    const option = (value, label = value) => `<option value="${escapeHtml(value)}">${escapeHtml(label)}</option>`;
    const findRequest = (id) => maintenances.find((m) => m.id === id);

    const TOOL_TONE = {
        [TOOL_AVAILABLE]: 'done', [TOOL_IN_USE]: 'use', [TOOL_IN_OPERATION]: 'op',
        [TOOL_FAIL]: 'unrepairable', [TOOL_MAINTENANCE]: 'progress', [TOOL_OUT]: 'cancelled',
    };
    const toolBadge = (status) => `<span class="mnt-tool-tag mnt-badge-${TOOL_TONE[status] || 'cancelled'}" title="Estado de la herramienta">
        <i class="fas fa-toolbox"></i>${escapeHtml(status)}</span>`;
    const toolStatusText = (tool) => toolBadge(tool.status);
    const isClosed = (item) => CLOSED_STATUSES.includes(item.status);

    /** Solicitud abierta de una herramienta (una herramienta solo puede tener una) */
    const openRequestFor = (toolId) => maintenances.find((m) => m.toolId === toolId && !isClosed(m));

    function searchText(item) {
        const tool = toolById.get(item.toolId);
        const category = tool ? categoryById.get(tool.categoryId) : null;
        return normalize([
            item.folio, toolLabel(tool), tool?.model, tool?.serial, category?.name, typeLabel(item), item.createdBy, item.assignedTo,
        ].join(' '));
    }

    /** Filtro de tipo: "Preventivo" = PM1 + PM2; "Preventivo|PM1" = solo PM1 */
    function matchesType(item) {
        if (state.type === 'all') return true;
        const [type, level] = state.type.split('|');
        return item.type === type && (!level || item.level === level);
    }

    function getFiltered() {
        const term = normalize(state.search);
        return maintenances.filter((item) =>
            (state.status === 'all' || item.status === state.status) &&
            matchesType(item) &&
            (!term || searchText(item).includes(term))
        );
    }

    /** Números de página a mostrar: 1 … 4 5 6 … 42 */
    function pageList(current, total) {
        const pages = [...new Set([1, current - 1, current, current + 1, total])]
            .filter((p) => p >= 1 && p <= total)
            .sort((a, b) => a - b);

        const list = [];
        pages.forEach((p, index) => {
            if (index && p - pages[index - 1] > 1) list.push('…');
            list.push(p);
        });
        return list;
    }

    // ======================================================
    // ZONA PARA SUBIR ARCHIVOS (arrastrar y soltar)
    // ======================================================
    /** Tipos de archivo: el reporte de falla es Excel (también se acepta PDF) */
    const PDF_ONLY = { exts: ['pdf'], label: 'PDF' };
    const EVIDENCE_FILES = { exts: ['pdf'], label: 'PDF', maxMb: 20 };
    const FAILURE_FILES = { exts: ['xlsx', 'xls', 'pdf'], label: 'Excel o PDF' };

    const isExcel = (name = '') => /\.(xlsx|xls)$/i.test(name);
    /** Ícono según el archivo (Excel o PDF) */
    const fileIcon = (name) => (isExcel(name) ? 'fa-file-excel' : 'fa-file-pdf');

    function setupDropzone(input, types = PDF_ONLY) {
        const zone = input.closest('[data-dropzone]');
        const empty = zone.querySelector('.mnt-dropzone-empty');
        const preview = zone.querySelector('.mnt-dropzone-file');
        const nameEl = zone.querySelector('[data-file-name]');
        const sizeEl = zone.querySelector('[data-file-size]');

        function render() {
            const file = input.files[0];
            zone.classList.toggle('has-file', Boolean(file));
            empty.hidden = Boolean(file);
            preview.hidden = !file;
            if (file) {
                nameEl.textContent = file.name;
                sizeEl.textContent = `${formatSize(file.size)} · ${isExcel(file.name) ? 'Excel' : 'PDF'}`;
                const icon = zone.querySelector('.mnt-dropzone-file-icon i');
                if (icon) icon.className = `fas ${fileIcon(file.name)}`;
            }
        }

        function reset() {
            input.value = '';
            render();
        }

        function accept(file) {
            if (!file) return;
            const extension = (file.name.split('.').pop() || '').toLowerCase();
            if (!types.exts.includes(extension)) {
                toast(`Solo se permiten archivos ${types.label}`, 'error');
                reset();
                return;
            }
            const maxMb = types.maxMb || MAX_FILE_MB;
            if (file.size > maxMb * 1024 * 1024) {
                toast(`El archivo pesa más de ${maxMb} MB`, 'error');
                reset();
                return;
            }
            const transfer = new DataTransfer();
            transfer.items.add(file);
            input.files = transfer.files;
            render();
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
        zone.querySelector('[data-file-remove]').addEventListener('click', (event) => {
            event.preventDefault();
            reset();
        });

        return { getFile: () => input.files[0] || null, reset };
    }

    const reportDrop = setupDropzone(els.report);
    const evidenceDrop = setupDropzone(els.evidence, EVIDENCE_FILES);
    const failureDrop = setupDropzone(els.failureFile, FAILURE_FILES);
    const failureReplaceDrop = setupDropzone(els.failureReplace, FAILURE_FILES);

    // ======================================================
    // TABLA
    // ======================================================
    function renderKpis() {
        const open = maintenances.filter((m) => !isClosed(m)).length;
        els.kpis.forEach((card) => {
            const status = card.dataset.status;
            const total = status === 'all' ? maintenances.length : maintenances.filter((m) => m.status === status).length;
            const percent = maintenances.length ? Math.round((total / maintenances.length) * 100) : 0;
            card.querySelector('.mnt-kpi-value').textContent = total.toLocaleString('es-MX');
            card.querySelector('.mnt-kpi-detail').textContent = status === 'all' ? `${open} abiertas` : `${percent}%`;
            card.classList.toggle('is-active', status === state.status);
        });
    }

    /** Abierta: "Atender" · Cerrada: "Ver" (solo lectura) */
    function actionButton(item) {
        if (isClosed(item)) {
            return `<button type="button" class="mnt-row-btn is-view" data-open-id="${item.id}" title="Ver solicitud cerrada">
                        <i class="fas fa-eye"></i><span>Ver</span>
                    </button>`;
        }
        // Abierta pero de otra persona: se puede consultar, no atender
        if (!canManage(item)) {
            return `<button type="button" class="mnt-row-btn is-view" data-open-id="${item.id}" title="Asignada a ${escapeHtml(item.assignedTo || 'otra persona')}: solo consulta">
                        <i class="fas fa-eye"></i><span>Ver</span>
                    </button>`;
        }
        return `<button type="button" class="mnt-row-btn" data-open-id="${item.id}" title="Atender solicitud">
                    <i class="fas fa-screwdriver-wrench"></i><span>Atender</span>
                </button>`;
    }

    function renderRows(rows) {
        if (!rows.length) {
            morph(els.tbody, `
                <tr><td colspan="11">
                    <div class="mnt-empty"><i class="fas fa-clipboard-list"></i>No hay solicitudes con estos filtros</div>
                </td></tr>`);
            return;
        }

        morph(els.tbody, rows.map((item) => {
            const tool = toolById.get(item.toolId);
            const category = tool ? categoryById.get(tool.categoryId) : null;
            const pdf = item.report
                ? `<a class="mnt-icon-btn is-pdf" href="${fileUrl(item.report)}" target="_blank" rel="noopener" title="Ver PDF: ${escapeHtml(item.report.name)}">
                       <i class="fas fa-file-pdf"></i>
                   </a>`
                : '';
            const evidence = item.evidence
                ? `<a class="mnt-icon-btn is-evidence" href="${fileUrl(item.evidence)}" target="_blank" rel="noopener" title="Ver evidencias: ${escapeHtml(item.evidence.name)}">
                       <i class="fas fa-images"></i>
                   </a>`
                : '';

            return `
                <tr data-key="m${item.id}">
                    <td class="mnt-folio">${escapeHtml(item.folio)}</td>
                    <td>${escapeHtml(toolLabel(tool))}</td>
                    <td class="mnt-nowrap">${escapeHtml(tool?.serial ?? '—')}</td>
                    <td>${escapeHtml(category?.name ?? '—')}</td>
                    <td class="mnt-nowrap">${typeHtml(item)}</td>
                    <td class="mnt-nowrap">${formatDate(item.requestDate)}</td>
                    <td class="mnt-nowrap">${formatDate(item.closeDate)}</td>
                    <td>${escapeHtml(item.createdBy)}</td>
                    <td>${escapeHtml(item.assignedTo)}</td>
                    <td>${statusBadge(item.status)}</td>
                    <td class="mnt-actions-cell">${pdf}${evidence}${actionButton(item)}</td>
                </tr>`;
        }).join(''));
    }

    function renderPagination(total, totalPages, from, shown) {
        els.pageInfo.textContent = total ? `Mostrando ${from + 1}–${from + shown} de ${total}` : 'Sin resultados';

        const prev = `<button type="button" class="mnt-page-btn" data-page="${state.page - 1}"
                        ${state.page <= 1 ? 'disabled' : ''} aria-label="Página anterior">
                        <i class="fas fa-chevron-left"></i></button>`;
        const next = `<button type="button" class="mnt-page-btn" data-page="${state.page + 1}"
                        ${state.page >= totalPages ? 'disabled' : ''} aria-label="Página siguiente">
                        <i class="fas fa-chevron-right"></i></button>`;
        const numbers = pageList(state.page, totalPages).map((p) => {
            if (p === '…') return '<span class="mnt-page-dots">…</span>';
            const current = p === state.page;
            return `<button type="button" class="mnt-page-btn${current ? ' is-current' : ''}"
                        data-page="${p}" ${current ? 'aria-current="page"' : ''}>${p}</button>`;
        }).join('');

        morph(els.pages, prev + numbers + next);
    }

    function renderTable() {
        const rows = getFiltered();
        const totalPages = Math.max(1, Math.ceil(rows.length / state.pageSize));
        state.page = Math.min(Math.max(1, state.page), totalPages);

        const from = (state.page - 1) * state.pageSize;
        const pageRows = rows.slice(from, from + state.pageSize);

        renderRows(pageRows);
        renderPagination(rows.length, totalPages, from, pageRows.length);
    }

    function render() {
        renderKpis();
        renderTable();
        renderBell();
    }

    // ======================================================
    // NOTIFICACIONES
    // ======================================================
    /**
     * Herramienta de una notificación que ya está en otra solicitud abierta:
     * no se puede generar otra (una herramienta = una solicitud abierta).
     */
    const busyRequest = (item) => (!item.requestId && !item.dismissed ? openRequestFor(item.toolId) : null);

    /** Herramientas de una notificación que aún esperan decisión */
    const pendingItems = (notification) => notification.items
        .filter((item) => !item.requestId && !item.dismissed && !busyRequest(item)).length;
    // Cada tipo de notificación va en su propia pestaña (Reporte de falla y Por uso ya no se juntan)
    const kindOf = (notification) => notification.kind;

    function renderBell() {
        const pending = notifications.reduce((sum, n) => sum + pendingItems(n), 0);
        els.bellCount.textContent = pending;
        els.bellCount.hidden = pending === 0;
    }

    function notificationAction(n, item, index) {
        const request = item.requestId ? findRequest(item.requestId) : null;
        const busy = busyRequest(item);
        const generate = `<button type="button" class="mnt-btn mnt-btn-primary" data-generate="${escapeHtml(n.id)}" data-index="${index}">
                              <i class="fas fa-plus"></i> Generar solicitud
                          </button>`;

        if (request && item.covered) return `<span class="mnt-notif-done"><i class="fas fa-check"></i> Cubierto por ${escapeHtml(request.folio)}</span>`;
        if (request) return `<span class="mnt-notif-done"><i class="fas fa-check"></i> Solicitud generada · ${escapeHtml(request.folio)}</span>`;
        if (item.dismissed) return '<span class="mnt-notif-done is-dismissed"><i class="fas fa-eye-slash"></i> Sin mantenimiento por ahora</span>';
        if (busy) {
            return `<span class="mnt-notif-done is-busy" title="Ya tiene una solicitud abierta; agrega la información en su bitácora">
                        <i class="fas fa-lock"></i> Ya está en ${escapeHtml(busy.folio)}
                    </span>`;
        }
        // Sin permiso de crear: solo se ve que está pendiente
        if (!can.create) return '<span class="mnt-notif-done is-pending"><i class="fas fa-hourglass-half"></i> Pendiente de solicitud</span>';
        if (n.kind === 'warn') {
            // Aviso: se decide si se manda a mantenimiento o no
            return `<span class="mnt-notif-actions">
                        <button type="button" class="mnt-btn mnt-btn-secondary" data-dismiss="${escapeHtml(n.id)}" data-index="${index}">No por ahora</button>
                        ${generate}
                    </span>`;
        }
        return generate;
    }

    function renderNotifications() {
        const counts = { all: 0, pm2: 0, failure: 0, service: 0, param: 0, warn: 0 };
        notifications.forEach((n) => {
            const pending = pendingItems(n);
            counts.all += pending;
            counts[kindOf(n)] += pending;
        });
        document.querySelectorAll('[data-count]').forEach((el) => { el.textContent = counts[el.dataset.count]; });
        els.notifTabs.forEach((tab) => tab.classList.toggle('is-active', tab.dataset.kind === state.notifKind));
        els.drawerSubtitle.textContent = counts.all
            ? `${counts.all} ${counts.all === 1 ? 'herramienta pendiente' : 'herramientas pendientes'} de solicitud`
            : 'Sin pendientes: todas tienen su solicitud';

        const list = notifications.filter((n) => state.notifKind === 'all' || kindOf(n) === state.notifKind);
        if (!list.length) {
            morph(els.notifList, '<div class="mnt-empty"><i class="fas fa-bell-slash"></i>No hay notificaciones</div>');
            return;
        }

        morph(els.notifList, list.map((n) => {
            const origin = ORIGINS[n.kind];
            const toolsHtml = n.items.map((item, index) => {
                const tool = toolById.get(item.toolId);
                const category = categoryById.get(tool.categoryId);
                return `
                    <li class="mnt-notif-tool">
                        <span class="mnt-notif-tool-info">
                            <strong>${escapeHtml(tool.name)}</strong> · S/N ${escapeHtml(tool.serial)}
                            <small>${escapeHtml(category?.name ?? '')} · ${escapeHtml(tool.model || '')}</small>
                        </span>
                        ${notificationAction(n, item, index)}
                    </li>`;
            }).join('');

            return `
                <article class="mnt-notif is-${n.kind}">
                    <div class="mnt-notif-head">
                        <span class="mnt-notif-icon"><i class="fas ${origin.icon}"></i></span>
                        <span class="mnt-notif-title">
                            <strong>${escapeHtml(n.title)}</strong>
                            <small>${formatDate(n.date)}</small>
                        </span>
                    </div>
                    <p class="mnt-notif-detail">${escapeHtml(n.detail)}</p>
                    ${n.reasons ? `<ul class="mnt-notif-reasons">${n.reasons.map((r) => `
                        <li><strong>${escapeHtml(r.label)}</strong> ${escapeHtml(r.text)}</li>`).join('')}</ul>` : ''}
                    ${n.file ? `<a class="mnt-notif-file" href="${fileUrl(n.file)}" target="_blank" rel="noopener">
                                    <i class="fas ${fileIcon(n.file.name)}"></i>${escapeHtml(n.file.name)}</a>` : ''}
                    <ul class="mnt-notif-tools">${toolsHtml}</ul>
                </article>`;
        }).join(''));
    }

    function openDrawer() {
        renderNotifications();
        els.drawer.classList.add('is-open');
        els.drawerBackdrop.classList.add('is-open');
        els.drawer.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
        els.drawerClose.focus();
    }

    function closeDrawer() {
        els.drawer.classList.remove('is-open');
        els.drawerBackdrop.classList.remove('is-open');
        els.drawer.setAttribute('aria-hidden', 'true');
        if (!document.querySelector('.mnt-modal-backdrop.is-open')) document.body.style.overflow = '';
    }

    /** "No por ahora": el aviso queda revisado y no se vuelve a mandar en este ciclo */
    async function dismissAviso(notificationId, index) {
        const notification = notifications.find((n) => n.id === notificationId);
        const tool = toolById.get(notification.items[index].toolId);
        const ok = await confirmAction({
            title: '¿Seguir usándola sin mantenimiento?',
            html: `<b>${escapeHtml(tool.name)}</b> S/N ${escapeHtml(tool.serial)} ya está en amarillo.<br>
                   El aviso queda como revisado y no se volverá a mandar en este ciclo.
                   Si llega al máximo, saldrá la notificación de <b>Parámetro alcanzado</b>.`,
            confirmText: 'Sí, no por ahora',
            icon: 'warning',
        });
        if (!ok) return;
        try {
            await api(urlFor(urls.dismissUrl, notification.items[index].id), { method: 'POST' });
            await reload();
            render();
            renderNotifications();
            toast('Aviso revisado: sin mantenimiento por ahora');
        } catch (error) {
            toast(error.message, 'error');
        }
    }

    // ======================================================
    // BITÁCORA (los dos modales)
    // ======================================================
    // Qué significa cada estatus (se muestra cuando el movimiento no trae texto propio)
    const STATUS_TEXT = {
        'Nueva solicitud': 'Solicitud creada',
        'En revisión': 'Solicitud abierta por el personal asignado',
        'En reparación': 'Se inició la reparación de la herramienta',
        'En espera': 'La reparación quedó en pausa',
        'Reparado': 'La herramienta se reparó correctamente',
        'Irreparable': 'No se logró reparar la herramienta',
        'Cancelado': 'La solicitud se canceló sin realizar trabajo',
    };

    /** Pinta los nombres de estado de la herramienta con su color (mismo tono que su etiqueta) */
    const TOOL_STATE_PATTERN = new RegExp(`(${[TOOL_MAINTENANCE, TOOL_IN_OPERATION, TOOL_IN_USE, TOOL_AVAILABLE, TOOL_FAIL, TOOL_OUT].join('|')})`, 'g');
    const colorToolStates = (html) => html.replace(TOOL_STATE_PATTERN,
        (name) => `<span class="mnt-state-text is-${TOOL_TONE[name]}">${name}</span>`);

    function logEntryHtml(entry, pending = false) {
        const classes = ['mnt-log-item'];
        if (entry.status) classes.push('is-status');
        else if (entry.system || entry.receipt) classes.push('is-system');
        if (pending) classes.push('is-pending');

        const kind = entry.status ? statusBadge(entry.status)
            : entry.receipt ? '<span class="mnt-log-kind"><i class="fas fa-box-open"></i> Recepción</span>'
                : entry.system ? '<span class="mnt-log-kind"><i class="fas fa-arrows-rotate"></i> Movimiento</span>'
                    : '<span class="mnt-log-kind"><i class="fas fa-comment"></i> Comentario</span>';

        return `
            <li class="${classes.join(' ')}">
                <div class="mnt-log-meta">
                    <span class="mnt-log-date">${formatDate(entry.date)}</span>
                    ${kind}
                </div>
                ${logText(entry)}
                ${entry.file ? `<a class="mnt-log-file" href="${fileUrl(entry.file)}" target="_blank" rel="noopener">
                                    <i class="fas ${fileIcon(entry.file.name)}"></i>${escapeHtml(entry.file.name)}</a>` : ''}
                <span class="mnt-log-user"><i class="fas fa-user"></i>${escapeHtml(entry.user || 'Sistema')}${pending ? ' · se guarda con la solicitud' : ''}</span>
            </li>`;
    }

    /** Texto del movimiento: el propio o la descripción del estatus; estados de herramienta en color */
    function logText(entry) {
        const text = entry.text || (entry.status ? STATUS_TEXT[entry.status] : '');
        if (!text) return '';
        const html = escapeHtml(text);
        return `<p class="mnt-log-text">${entry.system || entry.receipt ? colorToolStates(html) : html}</p>`;
    }

    function renderNewLog() {
        const preview = { date: els.requestDate.value || today(), status: 'Nueva solicitud', text: 'Solicitud creada · solo se registra lo que cambies', file: null, user: currentUser };
        els.logList.innerHTML = [...state.pendingLog].reverse().map((entry) => logEntryHtml(entry, true)).join('')
            + logEntryHtml(preview, true);
    }

    function renderManageLog(item) {
        els.mLogList.innerHTML = item.history.length
            ? [...item.history].reverse().map((entry) => logEntryHtml(entry)).join('')
            : '<li class="mnt-log-empty">Sin movimientos registrados</li>';
        els.mLogList.scrollTop = 0;
    }

    /** Comentario en una solicitud nueva: se guarda junto con la solicitud */
    function addNewComment() {
        const text = els.logText.value.trim();
        if (!text) {
            els.logText.focus();
            return;
        }
        state.pendingLog.push({ date: today(), status: null, text, file: null, user: currentUser });
        els.logText.value = '';
        renderNewLog();
    }

    /** Comentario en seguimiento: se guarda al momento */
    async function addManageComment() {
        const text = els.mLogText.value.trim();
        if (!text) {
            els.mLogText.focus();
            return;
        }
        await withBusy(els.mLogAdd, async () => {
            try {
                await api(urlFor(urls.commentUrl, state.manageId), { method: 'POST', body: { text } });
                await reload();
                els.mLogText.value = '';
                renderManageLog(findRequest(state.manageId));
                toast('Comentario agregado');
            } catch (error) {
                toast(error.message, 'error');
            }
        });
    }

    // ======================================================
    // SELECTORES
    // ======================================================
    function fillSelects() {
        els.filterStatus.insertAdjacentHTML('beforeend', STATUSES.map((s) => option(s)).join(''));
        const people = technicians.length
            ? option('', 'Selecciona al personal…') + technicians.map((t) => option(String(t.id), t.name)).join('')
            : option('', 'Nadie tiene el permiso de atender mantenimientos');
        els.assignedTo.innerHTML = people;
    }

    function fillLocations(select, list, selected) {
        const unique = [...new Set(list.filter(Boolean))];
        select.innerHTML = unique.map((l) => option(l)).join('');
        select.value = unique.includes(selected) ? selected : unique[0];
    }

    // ======================================================
    // BUSCADOR DE EQUIPO (nueva solicitud)
    // ======================================================
    const COMBO_LIMIT = 40;
    let comboResults = [];   // solo las que se pueden elegir
    let comboIndex = -1;

    /** Por qué no se puede crear una solicitud para esa herramienta (vacío = sí se puede) */
    function blockReason(tool) {
        const busy = openRequestFor(tool.id);
        if (busy) return `Ya está en ${busy.folio}`;
        if (tool.status === TOOL_IN_OPERATION) return 'En operación (en un servicio)';
        return '';
    }

    const toolText = (tool) => normalize([tool.name, tool.model, tool.serial, categoryById.get(tool.categoryId)?.name, tool.location].join(' '));

    function renderToolList() {
        const terms = normalize(els.toolSearch.value).split(/\s+/).filter(Boolean);
        const matches = tools.filter((t) => t.status !== TOOL_OUT)
            .filter((t) => terms.every((term) => toolText(t).includes(term)))
            .map((t) => ({ tool: t, busy: blockReason(t) }))
            .sort((a, b) => Number(Boolean(a.busy)) - Number(Boolean(b.busy)));   // disponibles primero

        const shown = matches.slice(0, COMBO_LIMIT);
        comboResults = shown.filter((m) => !m.busy).map((m) => m.tool);
        comboIndex = comboResults.length ? 0 : -1;

        els.toolList.innerHTML = shown.length
            ? shown.map(({ tool: t, busy }) => {
                const category = categoryById.get(t.categoryId);
                const active = !busy && comboResults[comboIndex] === t;
                return `
                    <li class="mnt-combo-option${busy ? ' is-disabled' : ''}${active ? ' is-active' : ''}" role="option"
                        data-tool-id="${t.id}" id="mnt-tool-option-${t.id}" aria-disabled="${busy ? 'true' : 'false'}">
                        <span class="mnt-combo-main">
                            <span class="mnt-combo-name"><strong>${escapeHtml(t.name)}</strong>${t.model ? ` <small>(${escapeHtml(t.model)})</small>` : ''}</span>
                            <span>S/N ${escapeHtml(t.serial)} · ${escapeHtml(category?.name ?? '')}</span>
                        </span>
                        <span class="mnt-combo-side">
                            ${busy
                                ? `<span class="mnt-combo-busy"><i class="fas fa-lock"></i>${escapeHtml(busy)}</span>`
                                : `<span class="mnt-combo-location"><i class="fas fa-location-dot"></i>${escapeHtml(t.location)}</span>`}
                            ${toolStatusText(t)}
                        </span>
                    </li>`;
            }).join('')
              + (matches.length > COMBO_LIMIT ? `<li class="mnt-combo-more">${matches.length - COMBO_LIMIT} más… escribe la serie o el modelo para acotar</li>` : '')
            : '<li class="mnt-combo-more">Sin equipos con esta búsqueda</li>';
        openToolList();
    }

    function openToolList() {
        els.toolList.hidden = false;
        els.toolSearch.setAttribute('aria-expanded', 'true');
    }

    function closeToolList() {
        els.toolList.hidden = true;
        els.toolSearch.setAttribute('aria-expanded', 'false');
    }

    /** Flechas: solo recorren los equipos que se pueden elegir */
    function highlightOption(index) {
        if (!comboResults.length) return;
        comboIndex = (index + comboResults.length) % comboResults.length;
        const id = comboResults[comboIndex].id;
        els.toolList.querySelectorAll('.mnt-combo-option').forEach((el) => {
            el.classList.toggle('is-active', Number(el.dataset.toolId) === id);
        });
        const active = document.getElementById(`mnt-tool-option-${id}`);
        active.scrollIntoView({ block: 'nearest' });
        els.toolSearch.setAttribute('aria-activedescendant', active.id);
    }

    /** Elige el equipo: trae su ubicación actual para asignarle la nueva */
    function selectTool(tool) {
        if (tool && blockReason(tool)) {
            toast(`${tool.name} S/N ${tool.serial}: ${blockReason(tool)}`, 'error');
            return;
        }
        els.tool.value = tool ? String(tool.id) : '';
        els.toolSearch.value = tool ? `${tool.name} — S/N ${tool.serial}` : '';
        els.toolCombo.classList.toggle('has-value', Boolean(tool));
        els.toolClear.hidden = !tool;
        closeToolList();
        syncNewLocation();
    }

    // ======================================================
    // MODAL: NUEVA SOLICITUD
    // ======================================================
    /** El nivel (PM1 / PM2) solo aparece cuando el tipo es Preventivo */
    function syncLevelField() {
        const isPreventive = els.type.value === 'Preventivo';
        els.levelGroup.hidden = !isPreventive;
        els.level.required = isPreventive;
        if (!isPreventive) els.level.value = '';
    }

    /**
     * Reporte de falla manual: pide el PDF. El tipo de mantenimiento NO se fija:
     * varía según la falla, así que lo elige quien crea la solicitud.
     */
    function syncFailureToggle() {
        const on = els.isFailure.checked;
        els.failureFileGroup.hidden = !on;
        if (!on) failureDrop.reset();
        // La herramienta se sugiere "Con falla"
        const tool = toolById.get(Number(els.tool.value));
        if (tool) syncToolState(tool);
    }

    function showTool(tool, fixed) {
        els.toolCombo.hidden = fixed;
        els.toolSearch.required = !fixed;
        els.toolFixed.hidden = !fixed;
        if (fixed && tool) {
            const category = categoryById.get(tool.categoryId);
            els.toolFixed.innerHTML = `<strong>${escapeHtml(tool.name)}</strong> · S/N ${escapeHtml(tool.serial)}
                <small>${escapeHtml(category?.name ?? '')} · ${escapeHtml(tool.location)} · ${toolStatusText(tool)}</small>`;
        }
    }

    /** Ubicación: de donde viene (pozo o la actual) o mandarla a Laboratorio */
    function syncNewLocation() {
        const tool = toolById.get(Number(els.tool.value));
        const origin = state.originLocation || tool?.location || '';
        if (tool) fillLocations(els.location, [origin, LAB], origin);
        else els.location.innerHTML = option('', 'Primero elige el equipo');
        els.location.disabled = !tool;
        els.locationHint.textContent = tool ? `Ubicación actual: ${origin}` : '';
        syncToolState(tool);
    }

    /** Quien crea elige el estado (sugerido: Con falla si viene de un reporte de falla) */
    function syncToolState(tool) {
        if (!tool) {
            els.toolState.innerHTML = option('', 'Primero elige el equipo');
            els.toolState.disabled = true;
            return;
        }
        const stateOptions = toolStateOptions(tool);
        els.toolState.innerHTML = stateOptions.map((s) => option(s)).join('');
        const fromFailure = els.isFailure.checked || (state.source
            && notifications.find((n) => n.id === state.source.notificationId)?.kind === 'failure');
        els.toolState.value = fromFailure ? TOOL_FAIL : (stateOptions.includes(tool.status) ? tool.status : TOOL_AVAILABLE);
        els.toolState.disabled = false;
    }


    /**
     * Abre el modal para una solicitud nueva.
     * source = { notificationId, itemIndex } cuando se genera desde una notificación.
     */
    function openNew(source = null) {
        state.source = source;
        state.pendingLog = [];

        const notification = source ? notifications.find((n) => n.id === source.notificationId) : null;
        const item = notification ? notification.items[source.itemIndex] : null;

        if (item) {
            const busy = openRequestFor(item.toolId);
            if (busy) {
                toast(`Esa herramienta ya está en la solicitud ${busy.folio}`, 'error');
                return;
            }
        }

        els.form.reset();
        failureDrop.reset();
        els.isFailure.checked = false;
        els.failureFileGroup.hidden = true;
        // El reporte de falla manual solo aplica a solicitudes sin notificación
        els.failureBox.hidden = Boolean(source);
        els.logText.value = '';
        els.requestDate.value = today();
        els.createdBy.value = currentUser;
        els.tool.value = '';
        els.toolSearch.value = '';
        els.toolClear.hidden = true;
        els.toolCombo.classList.remove('has-value');
        closeToolList();
        els.statusFixed.innerHTML = `${statusBadge('Nueva solicitud')} <small>Estatus inicial de toda solicitud</small>`;
        state.originLocation = item ? item.location : null;

        if (item) {
            const tool = toolById.get(item.toolId);
            els.tool.value = String(tool.id);
            showTool(tool, true);
            // Reporte de falla: el tipo varía según la falla, se elige a mano.
            // Las demás notificaciones (PM2 por tiempo, uso, parámetros) ya traen su tipo.
            const isFailureNotice = notification.kind === 'failure';
            els.type.value = isFailureNotice ? '' : item.type;
            syncLevelField();
            els.level.value = isFailureNotice ? '' : (item.level || '');
            els.notes.value = item.notes;
            els.origin.hidden = false;
            els.origin.innerHTML = `<i class="fas ${ORIGINS[notification.kind].icon}"></i>
                <span><strong>${escapeHtml(notification.title)}</strong> · ${escapeHtml(notification.detail)}${notification.file
                    ? ` · <a href="${fileUrl(notification.file)}" target="_blank" rel="noopener"><i class="fas ${fileIcon(notification.file.name)}"></i> ${escapeHtml(notification.file.name)}</a> <small>(se adjunta a la solicitud)</small>` : ''}</span>`;
        } else {
            showTool(null, false);
            syncLevelField();
            els.origin.hidden = true;
        }

        syncNewLocation();
        renderNewLog();
        requestModal.open();
    }

    // Regla de avisos: si la herramienta tiene un aviso pendiente y se le genera cualquier
    // solicitud, el servidor lo marca como "cubierto" por esa solicitud (ToolMaintenanceStoreController).

    async function handleCreate(event) {
        event.preventDefault();

        const tool = toolById.get(Number(els.tool.value));
        if (!tool) {
            toast('Busca y selecciona un equipo de la lista', 'error');
            els.toolSearch.focus();
            return;
        }
        if (blockReason(tool)) {
            toast(`${tool.name} S/N ${tool.serial}: ${blockReason(tool)}`, 'error');
            return;
        }
        if (!els.form.reportValidity()) return;

        const notification = state.source ? notifications.find((n) => n.id === state.source.notificationId) : null;
        const requestDate = els.requestDate.value;
        const location = els.location.value;
        // Estado de la herramienta: lo elige quien crea la solicitud
        const newToolState = els.toolState.value;

        const item = notification ? notification.items[state.source.itemIndex] : null;
        const isFailure = !notification && els.isFailure.checked;
        const failureFile = isFailure ? failureDrop.getFile() : null;
        if (isFailure && !failureFile) {
            toast('Adjunta el archivo del reporte de falla (Excel)', 'error');
            return;
        }
        const fields = {
            tool_id: tool.id,
            type: els.type.value,
            level: els.type.value === 'Preventivo' ? els.level.value : null,
            request_date: requestDate,
            assigned_to: Number(els.assignedTo.value),
            location,
            tool_state: newToolState,
            notes: els.notes.value.trim(),
            notification_item_id: item ? item.id : null,
            is_failure: isFailure ? 1 : 0,
        };
        // FormData porque puede llevar el archivo del reporte de falla (Excel o PDF)
        const body = new FormData();
        Object.entries(fields).forEach(([key, value]) => {
            if (value !== null && value !== undefined) body.append(key, value);
        });
        state.pendingLog.forEach((entry) => body.append('comments[]', entry.text));
        if (failureFile) body.append('failure_report', failureFile);

        const button = els.form.querySelector('[type="submit"]');
        await withBusy(button, async () => {
            try {
                const res = await api(urls.storeUrl, { method: 'POST', body });
                await reload();
                state.page = 1;
                requestModal.close();
                render();
                if (els.drawer.classList.contains('is-open')) renderNotifications();
                notify('Solicitud registrada', res.message || `${tool.name} S/N ${tool.serial}`);
            } catch (error) {
                toast(error.message, 'error');
            }
        });
    }

    // ======================================================
    // MODAL: SEGUIMIENTO (abierta) / VER (cerrada)
    // ======================================================
    const summaryItem = (label, value) => `<div><dt>${label}</dt><dd>${value}</dd></div>`;

    function renderSummary(item, tool) {
        const category = categoryById.get(tool.categoryId);
        const origin = ORIGINS[item.origin.kind] || ORIGINS.manual;

        els.mSummaryTool.innerHTML = `
            <span class="mnt-summary-icon"><i class="fas fa-toolbox"></i></span>
            <span class="mnt-summary-name">
                <span class="mnt-summary-title"><strong>${escapeHtml(tool.name)}</strong>${tool.model ? ` <small>${escapeHtml(tool.model)}</small>` : ''}</span>
                <span>S/N ${escapeHtml(tool.serial)} · ${escapeHtml(category?.name ?? '')}</span>
            </span>
`;

        const cells = [
            summaryItem('Tipo', typeHtml(item)),
            summaryItem('Solicitada', formatDate(item.requestDate)),
            summaryItem('Creado por', escapeHtml(item.createdBy)),
            summaryItem('Herramienta', toolBadge(tool.status)),
            summaryItem('Ubicación', `<i class="fas fa-location-dot"></i> ${escapeHtml(tool.location)}`),
            summaryItem(isClosed(item) ? 'Atendió' : 'Asignado a', escapeHtml(item.assignedTo)),
            // Origen: solo de dónde vino. El archivo del reporte está en la bitácora y en "Reporte de falla"
            summaryItem('Origen', `<i class="fas ${origin.icon}"></i> ${escapeHtml(originText(item, origin))}`),
            summaryItem('Cierre', isClosed(item) ? formatDate(item.closeDate) : '<span class="mnt-muted">Abierta</span>'),
        ];
        els.mSummaryGrid.innerHTML = cells.join('');

        els.mSummaryNotes.innerHTML = item.notes
            ? `<span>Observaciones</span><p title="${escapeHtml(item.notes)}">${escapeHtml(item.notes)}</p>`
            : '<span>Observaciones</span><p class="is-empty">Sin observaciones</p>';
    }

    /** "Reporte de falla · manual" o "Reporte de falla · notificación" (las demás, su nombre) */
    function originText(item, origin) {
        if (item.origin?.kind !== 'failure') return origin.label;
        return `${origin.label} · ${item.origin.notificationId ? 'notificación' : 'manual'}`;
    }

    function renderClosedSummary(item, tool) {
        const closing = [...item.history].reverse().find((h) => h.status === item.status);
        els.mClosed.innerHTML = `
            <div class="mnt-closed-banner is-${STATUS_CLASS[item.status]}">
                <i class="fas fa-lock"></i>
                <span>
                    <strong>Solicitud cerrada como ${escapeHtml(item.status)}</strong>
                    <small>El ${formatDate(item.closeDate)}${closing?.user ? ` por ${escapeHtml(closing.user)}` : ''} ·
                        herramienta: ${escapeHtml(closedToolState(item) || tool.status)}</small>
                </span>
            </div>
            ${item.report
                ? `<a class="mnt-log-file" href="${fileUrl(item.report)}" target="_blank" rel="noopener"><i class="fas fa-file-pdf"></i>${escapeHtml(item.report.name)}</a>`
                : '<p class="mnt-hint">Sin PDF del mantenimiento</p>'}
            ${item.evidence
                ? `<a class="mnt-log-file" href="${fileUrl(item.evidence)}" target="_blank" rel="noopener"><i class="fas fa-images"></i>${escapeHtml(item.evidence.name)}</a>`
                : '<p class="mnt-hint">Sin evidencias</p>'}`;
    }

    /** Estado con el que quedó la herramienta al cerrar (se guarda en la bitácora) */
    function closedToolState(item) {
        const entry = [...item.history].reverse().find((h) => h.toolAfter);
        return entry ? entry.toolAfter : null;
    }

    /** Abre la solicitud: si está abierta se atiende; si está cerrada solo se ve */
    async function openManage(id) {
        let item = findRequest(id);
        if (!item) return;

        // Al abrirla el personal asignado, una solicitud nueva pasa sola a "En revisión"
        // (el servidor lo hace solo si quien la abre es el asignado)
        if (item.status === 'Nueva solicitud' && can.attend && currentUserId && item.assignedToId === currentUserId) {
            try {
                const res = await api(urlFor(urls.openUrl, id), { method: 'POST' });
                if (res.changed) {
                    await reload();
                    render();
                    item = findRequest(id);
                }
            } catch (error) {
                toast(error.message, 'error');
            }
        }
        const tool = toolById.get(item.toolId);
        const closed = isClosed(item);
        const readOnly = closed || !canManage(item);

        state.manageId = id;
        els.mForm.reset();
        reportDrop.reset();
        evidenceDrop.reset();
        failureReplaceDrop.reset();
        // Reporte de falla: se ve el vigente y se puede reemplazar mientras esté abierta
        const hasFailure = Boolean(item.failureReport) || item.origin.kind === 'failure';
        els.failureManage.hidden = !hasFailure;
        els.failureCurrent.innerHTML = item.failureReport
            ? `<i class="fas ${fileIcon(item.failureReport.name)}"></i> Actual: <a href="${fileUrl(item.failureReport)}" target="_blank" rel="noopener">${escapeHtml(item.failureReport.name)}</a>`
            : '<span class="mnt-muted">Sin archivo del reporte</span>';
        els.mLogText.value = '';

        els.mTitle.textContent = `Solicitud ${item.folio}`;
        els.mStatus.innerHTML = statusBadge(item.status);
        els.mLock.hidden = !readOnly;
        els.mLock.innerHTML = closed
            ? '<i class="fas fa-lock"></i> Cerrada · solo lectura'
            : `<i class="fas fa-eye"></i> Asignada a ${escapeHtml(item.assignedTo || 'otra persona')} · solo consulta`;
        renderSummary(item, tool);

        els.mFields.hidden = readOnly;
        els.mClosed.hidden = !closed;
        els.mComment.hidden = readOnly;
        els.mSubmit.hidden = readOnly;
        els.mCancel.textContent = readOnly ? 'Cerrar' : 'Cancelar';

        if (closed) {
            renderClosedSummary(item, tool);
        } else if (!readOnly) {
            // Estatus de seguimiento ("Nueva solicitud" y "En revisión" los pone el sistema)
            const current = MANAGE_STATUSES.includes(item.status) ? [] : [item.status];
            els.repairStatus.innerHTML = current.map((s) => option(s)).join('') + MANAGE_STATUSES.map((s) => option(s)).join('');
            els.repairStatus.value = item.status;

            els.closeDate.min = item.requestDate;
            els.closeDate.value = '';
            delete els.mToolState.dataset.for;
            delete els.mToolState.dataset.locked;
            delete els.mToolState.dataset.beforeUnit;
            delete els.mLocation.dataset.for;
            els.mToolState.dataset.initial = toolStateOptions(tool).includes(tool.status) ? tool.status : TOOL_AVAILABLE;
            els.mLocation.innerHTML = '';
            // Responsable: quien asigna puede pasar la solicitud a otra persona
            if (els.mAssigned) {
                const people = technicians.some((t) => t.id === item.assignedToId) || !item.assignedToId
                    ? technicians
                    : [{ id: item.assignedToId, name: `${item.assignedTo} (sin permiso de atender)` }, ...technicians];
                els.mAssigned.innerHTML = people.map((t) => option(String(t.id), t.name)).join('');
                els.mAssigned.value = String(item.assignedToId ?? '');
            }
            els.reportCurrent.innerHTML = item.report
                ? `Actual: <a href="${fileUrl(item.report)}" target="_blank" rel="noopener">${escapeHtml(item.report.name)}</a> · arrastra otro para reemplazarlo`
                : '';
            els.evidenceCurrent.innerHTML = item.evidence
                ? `Actual: <a href="${fileUrl(item.evidence)}" target="_blank" rel="noopener">${escapeHtml(item.evidence.name)}</a> · arrastra otro para reemplazarlo (el anterior queda en la bitácora)`
                : '';
            syncManage();
        }

        renderManageLog(item);
        manageModal.open();
    }

    /** Ajusta los campos según el estatus elegido y explica qué le pasará a la herramienta */
    function syncManage() {
        const item = findRequest(state.manageId);
        const tool = toolById.get(item.toolId);
        const status = els.repairStatus.value;
        const closing = CLOSED_STATUSES.includes(status);

        // Fecha de cierre
        els.closeGroup.hidden = !closing;
        if (closing && !els.closeDate.value) els.closeDate.value = today();

        // Estado de la herramienta: al cerrar ya no puede quedar "En mantenimiento"
        const options = toolStateOptions(tool, closing);
        const keep = els.mToolState.dataset.for === undefined ? els.mToolState.dataset.initial : els.mToolState.value;
        els.mToolState.innerHTML = options.map((s) => option(s)).join('');
        if (els.mToolState.dataset.for !== status && TOOL_SUGGESTED[status]) {
            els.mToolState.value = TOOL_SUGGESTED[status];          // sugerencia al cambiar el estatus
        } else {
            els.mToolState.value = options.includes(keep) ? keep : options[0];
        }
        els.mToolState.dataset.for = status;

        // Motivo de la espera
        const hold = status === 'En espera' && item.status !== 'En espera';
        els.holdGroup.hidden = !hold;
        if (!hold) els.holdComment.value = '';

        // Ubicación: Laboratorio ↔ Rack Rojo; Base VES cuando vuelve a estar disponible.
        // Si salió de una unidad, al cerrar como Reparado puede regresar a esa unidad (queda En uso).
        const unit = returnUnit(item, tool, status);
        if (els.mToolState.dataset.locked && els.mLocation.dataset.for === status) {
            // Venía fijo en "En uso" por regresar a la unidad: se recupera el estado que tenía elegido
            const before = els.mToolState.dataset.beforeUnit;
            els.mToolState.value = options.includes(before) ? before : options[0];
        }
        const chosen = els.mToolState.value;
        const back = chosen === TOOL_AVAILABLE;
        const previous = els.mLocation.value || tool.location;
        fillLocations(els.mLocation, [tool.location, ...REPAIR_LOCATIONS, ...(back ? [RETURN_LOCATION] : [])], previous);
        if (!back && els.mLocation.value === RETURN_LOCATION && tool.location !== RETURN_LOCATION) els.mLocation.value = tool.location;
        if (unit) {
            els.mLocation.insertAdjacentHTML('afterbegin',
                `<option value="${escapeHtml(unit.name)}" title="Regresa a su unidad y queda En uso">↩ Regresar a ${escapeHtml(unit.name)}</option>`);
            // Al marcar Reparado se sugiere regresarla a su unidad
            if (els.mLocation.dataset.for !== status || previous === unit.name) els.mLocation.value = unit.name;
        }
        els.mLocation.dataset.for = status;

        // Regresa a la unidad → el estado queda fijo en "En uso"
        const returning = Boolean(unit) && els.mLocation.value === unit.name;
        if (returning) {
            els.mToolState.dataset.beforeUnit = chosen;
            els.mToolState.dataset.locked = '1';
            els.mToolState.innerHTML = option(TOOL_IN_USE);
            els.mToolState.value = TOOL_IN_USE;
        } else {
            delete els.mToolState.dataset.locked;
        }
        els.mToolState.disabled = returning;
        const after = els.mToolState.value;

        // Qué le pasa a la herramienta
        const pm2 = status === 'Reparado' && item.type === 'Preventivo' && item.level === 'PM2'
            ? ' · se actualiza el último PM2' : '';
        els.mEffect.className = `mnt-effect${closing ? ' is-closing' : ''}`;
        const change = after === tool.status
            ? `${toolBadge(tool.status)} sin cambio`
            : `${toolBadge(tool.status)} <i class="fas fa-arrow-right"></i> ${toolBadge(after)}`;
        els.mEffect.innerHTML = `<i class="fas fa-circle-info"></i>
            <span>Estado de la herramienta: ${change}${pm2}${returning ? ` · regresa a <b>${escapeHtml(unit.name)}</b>` : ''}
            ${closing ? '<small>Al guardar, la solicitud se cierra y queda solo para consulta. La baja se hace en Inventario.</small>' : ''}</span>`;
    }

    /** Unidad a la que puede regresar: salió de ella por esta solicitud y se cierra como Reparado */
    function returnUnit(item, tool, status) {
        const unit = item.originUnit;
        if (!unit || status !== 'Reparado' || tool.location === unit.name) return null;
        return unit;
    }

    /** Qué va a pasar al cerrar la solicitud (se muestra en la confirmación) */
    function closingEffects(item, tool, status, location) {
        const after = els.mToolState.value;
        const effects = [after === tool.status
            ? `Estado de la herramienta: <b>${after}</b> (sin cambio).`
            : `Estado de la herramienta: ${escapeHtml(tool.status)} → <b>${after}</b>.`];
        if (status === 'Reparado' && item.type === 'Preventivo' && item.level === 'PM2') effects.push('Se actualiza la fecha del <b>último PM2</b>.');
        if (item.originUnit && location === item.originUnit.name) {
            effects.push(`Regresa a la unidad <b>${escapeHtml(location)}</b> (sale de ${escapeHtml(tool.location)}).`);
        } else if (location !== tool.location) {
            effects.push(`Ubicación: ${escapeHtml(tool.location)} → <b>${escapeHtml(location)}</b>.`);
        }
        effects.push('La solicitud queda <b>cerrada</b> y solo se podrá consultar.');
        return effects;
    }

    async function handleManage(event) {
        event.preventDefault();
        const item = findRequest(state.manageId);
        const tool = toolById.get(item.toolId);
        const status = els.repairStatus.value;
        const closing = CLOSED_STATUSES.includes(status);
        const closeDate = closing ? els.closeDate.value : null;
        const file = reportDrop.getFile();
        const evidenceFile = evidenceDrop.getFile();
        const failureFile = els.failureManage.hidden ? null : failureReplaceDrop.getFile();
        const location = els.mLocation.value;
        const toolState = els.mToolState.value;
        const holdReason = els.holdComment.value.trim();
        const assignedTo = els.mAssigned ? Number(els.mAssigned.value) : item.assignedToId;
        const reassigning = Boolean(assignedTo) && assignedTo !== item.assignedToId;
        const newAssignee = reassigning ? technicians.find((t) => t.id === assignedTo)?.name : null;

        if (status === 'En espera' && item.status !== 'En espera' && !holdReason) {
            toast('Escribe el motivo de la espera', 'error');
            els.holdComment.focus();
            return;
        }
        if (closing && !closeDate) {
            toast('Indica la fecha de cierre', 'error');
            els.closeDate.focus();
            return;
        }
        if (closing && closeDate < item.requestDate) {
            toast('La fecha de cierre no puede ser anterior a la de solicitud', 'error');
            els.closeDate.focus();
            return;
        }
        if (status === item.status && !file && !evidenceFile && !failureFile && location === tool.location && toolState === tool.status && !reassigning) {
            toast('No hay cambios para guardar', 'error');
            return;
        }

        // Cerrar (Reparado, Irreparable, Cancelado) se confirma
        if (closing) {
            const effects = closingEffects(item, tool, status, location);
            const ok = await confirmAction({
                title: `¿Marcar ${item.folio} como ${status}?`,
                html: `${escapeHtml(tool.name)} S/N ${escapeHtml(tool.serial)}`
                    + `<ul class="mnt-swal-list">${effects.map((e) => `<li>${e}</li>`).join('')}</ul>`,
                confirmText: `Sí, marcar ${status}`,
                icon: status === 'Reparado' ? 'question' : 'warning',
                danger: status !== 'Reparado',
            });
            if (!ok) return;
        }

        const body = new FormData();
        body.append('status', status);
        if (closeDate) body.append('close_date', closeDate);
        body.append('tool_state', toolState);
        body.append('location', location);
        if (holdReason) body.append('hold_reason', holdReason);
        if (file) body.append('report', file);
        if (evidenceFile) body.append('evidence', evidenceFile);
        if (failureFile) body.append('failure_report', failureFile);
        if (reassigning) body.append('assigned_to', assignedTo);

        await withBusy(els.mSubmit, async () => {
            try {
                await api(urlFor(urls.statusUrl, item.id), { method: 'POST', body });
                await reload();
                manageModal.close();
                render();
                notify(closing ? `Solicitud ${status.toLowerCase()}` : (reassigning ? `Reasignada a ${newAssignee}` : 'Cambios guardados'),
                    `${item.folio} · ${tool.name} S/N ${tool.serial}${closing ? ` · herramienta ${toolState}` : ''}`);
            } catch (error) {
                toast(error.message, 'error');
            }
        });
    }

    // ======================================================
    // EVENTOS
    // ======================================================
    els.kpis.forEach((card) => {
        card.addEventListener('click', () => {
            state.status = card.dataset.status;
            state.page = 1;
            els.filterStatus.value = state.status;
            render();
        });
    });

    els.search.addEventListener('input', () => {
        state.search = els.search.value;
        state.page = 1;
        renderTable();
    });

    els.filterStatus.addEventListener('change', () => {
        state.status = els.filterStatus.value;
        state.page = 1;
        render();
    });

    els.filterType.addEventListener('change', () => {
        state.type = els.filterType.value;
        state.page = 1;
        renderTable();
    });

    els.pageSize.addEventListener('change', () => {
        state.pageSize = Number(els.pageSize.value);
        state.page = 1;
        renderTable();
    });

    els.pages.addEventListener('click', (event) => {
        const button = event.target.closest('.mnt-page-btn');
        if (!button || button.disabled || button.classList.contains('is-current')) return;
        state.page = Number(button.dataset.page);
        renderTable();
    });

    // Columna Acción: atender (abierta) o ver (cerrada)
    els.tbody.addEventListener('click', (event) => {
        const button = event.target.closest('[data-open-id]');
        if (button) openManage(Number(button.dataset.openId));
    });

    // Notificaciones
    els.btnNotifications.addEventListener('click', openDrawer);
    els.drawerClose.addEventListener('click', closeDrawer);
    els.drawerBackdrop.addEventListener('click', closeDrawer);
    els.notifTabs.forEach((tab) => tab.addEventListener('click', () => {
        state.notifKind = tab.dataset.kind;
        renderNotifications();
    }));
    els.notifList.addEventListener('click', (event) => {
        const button = event.target.closest('[data-generate]');
        if (button) {
            openNew({ notificationId: Number(button.dataset.generate), itemIndex: Number(button.dataset.index) });
            return;
        }
        const dismiss = event.target.closest('[data-dismiss]');
        if (dismiss) dismissAviso(Number(dismiss.dataset.dismiss), Number(dismiss.dataset.index));
    });

    document.addEventListener('keydown', (event) => {
        // Escape cierra primero el modal; si no hay modal abierto, el panel
        if (event.key === 'Escape' && !swalOpen() && !document.querySelector('.mnt-modal-backdrop.is-open')) closeDrawer();
    }, true);

    // Nueva solicitud
    // El botón solo existe si tiene permiso de crear (el Blade no lo pinta): por eso el ?.
    els.btnNew?.addEventListener('click', () => openNew());
    els.form.addEventListener('submit', handleCreate);
    els.type.addEventListener('change', syncLevelField);
    els.isFailure.addEventListener('change', syncFailureToggle);
    els.requestDate.addEventListener('change', renderNewLog);
    els.logAdd.addEventListener('click', addNewComment);

    // Buscador: se abre al escribir, con flechas o con clic (no solo por enfocar)
    els.toolSearch.addEventListener('input', () => {
        if (els.tool.value) {
            // Si escribe de nuevo, se quita el equipo elegido
            els.tool.value = '';
            els.toolCombo.classList.remove('has-value');
            els.toolClear.hidden = true;
            syncNewLocation();
        }
        renderToolList();
    });
    els.toolSearch.addEventListener('mousedown', () => {
        if (!els.tool.value && els.toolList.hidden) setTimeout(renderToolList, 0);
    });
    els.toolSearch.addEventListener('keydown', (event) => {
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            if (els.toolList.hidden) renderToolList();
            else highlightOption(comboIndex + (event.key === 'ArrowDown' ? 1 : -1));
        } else if (event.key === 'Enter' && !els.toolList.hidden) {
            event.preventDefault();
            if (comboResults[comboIndex]) selectTool(comboResults[comboIndex]);
        } else if (event.key === 'Escape' && !els.toolList.hidden) {
            event.stopPropagation();
            closeToolList();
        }
    });
    els.toolList.addEventListener('mousedown', (event) => {
        const optionEl = event.target.closest('[data-tool-id]');
        if (!optionEl) return;
        event.preventDefault();
        if (optionEl.classList.contains('is-disabled')) return;
        selectTool(toolById.get(Number(optionEl.dataset.toolId)));
    });
    els.toolClear.addEventListener('click', () => {
        selectTool(null);
        els.toolSearch.focus();
    });
    document.addEventListener('click', (event) => {
        if (!els.toolCombo.contains(event.target)) closeToolList();
    });

    // Seguimiento
    els.mForm.addEventListener('submit', handleManage);
    els.repairStatus.addEventListener('change', syncManage);
    els.mToolState.addEventListener('change', syncManage);
    els.mLocation.addEventListener('change', syncManage);
    els.mLogAdd.addEventListener('click', addManageComment);

    // ── Inicio ──────────────────────────────────────────────
    // Las tarjetas ya vienen en el Blade (con la página en "is-loading" los
    // números se ven grises) y la tabla muestra filas de "cargando".
    // Al llegar los datos solo se rellenan los números y las filas.
    els.search.value = state.search;
    page.classList.add('is-loading');
    morph(els.tbody, skeletonRows(11, 8));
    (async () => {
        try {
            await reload();
        } catch (error) {
            toast(error.message || 'No se pudieron cargar los mantenimientos', 'error');
        }
        fillSelects();
        render();
        page.classList.remove('is-loading');
    })();
})();
