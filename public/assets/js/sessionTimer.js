/**
 * Control de sesión por inactividad - VesCore (Vinco Energy)
 * Ubicación: public/assets/js/sessionTimer.js
 *
 * Cómo funciona:
 * - El conteo SOLO corre cuando no hay actividad: la pantalla está sin usar,
 *   la pestaña está en segundo plano o está cerrada. Mientras el usuario
 *   mueve el mouse, escribe, hace clic o navega, el conteo se reinicia.
 * - Al llegar al límite (1 hora) se cierra la sesión y sale "Tu sesión
 *   expiró" encima de todo (otros modales o SweetAlert incluidos).
 * - Si cerró la pestaña y regresa después del límite, se le manda directo
 *   al login.
 * - NO usa /logout: la sesión se cierra en el servidor con POST /session-end
 *   (responde JSON, nunca redirige) y luego se va al login.
 * - Solo corre en páginas con sesión iniciada: las que traen
 *   <meta name="session-lifetime"> (module y home). El login no la trae.
 * - Ping al servidor: solo si el usuario está activo y el sistema no ha hecho
 *   ninguna otra petición en 10 min. Sin actividad, cero pings.
 * - Todos los tiempos se calculan con el reloj real y se comparten entre las
 *   pestañas abiertas (localStorage).
 * - Si alguna petición responde 401 o 419, sale "Tu sesión expiró" en lugar
 *   del error de token inválido.
 *
 * La duración se lee de <meta name="session-lifetime"> (config/session.php).
 * Las URLs se leen de <meta name="login-url">, <meta name="session-ping-url">
 * y <meta name="session-end-url"> (si no están: /login, /session-ping y /session-end).
 * Inactividad permitida = SESSION_LIFETIME - 10 min de margen para el ping.
 * Con SESSION_LIFETIME=70 → 1 hora de inactividad.
 */
(function () {
    'use strict';

    if (window.__vhSessionTimer) return;
    window.__vhSessionTimer = true;

    // ====== PÁGINAS DONDE NO APLICA ======
    // Solo corre donde hay sesión iniciada: esas páginas traen <meta name="session-lifetime">.
    // El login y las páginas públicas no la traen, así que aquí no se hace nada.
    const lifetimeMeta = document.querySelector('meta[name="session-lifetime"]');
    const isLoginPage = document.querySelector('#loginForm, #forgotPasswordLink, .toggle-password') !== null;
    if (!lifetimeMeta || isLoginPage) return;

    // ====== CONFIGURACIÓN ======
    const MIN = 60 * 1000;
    const LIFETIME_MIN = Math.max(4, parseInt(lifetimeMeta ? lifetimeMeta.content : '', 10) || 70);
    const LIFETIME_MS = LIFETIME_MIN * MIN;                     // lo que dura la sesión en el servidor
    const PING_EVERY_MS = Math.min(10 * MIN, LIFETIME_MS / 4);   // con actividad: máximo 1 ping cada 10 min
    const IDLE_MS = LIFETIME_MS - PING_EVERY_MS;                 // inactividad permitida (70 - 10 = 60 min)
    const IDLE_MIN = Math.round(IDLE_MS / MIN);
    const WARNING_MS = Math.min(2 * MIN, IDLE_MS / 4);           // aviso 2 min antes de cerrar
    const RETRY_MS = MIN;                                        // si un ping falla, no reintenta antes de 1 min
    const SAVE_EVERY_MS = 10 * 1000;                             // la actividad se comparte cada 10 s

    // URLs desde el layout (route() de Laravel): funcionan aunque el sistema viva en una subcarpeta
    const metaUrl = (name, fallback) => {
        const meta = document.querySelector(`meta[name="${name}"]`);
        return (meta && meta.content) || fallback;
    };
    const PING_URL = metaUrl('session-ping-url', '/session-ping');
    const END_URL = metaUrl('session-end-url', '/session-end');  // cierra la sesión (JSON, sin redirigir)
    const LOGIN_URL = metaUrl('login-url', '/login');
    const STORE_KEY = 'vh.session';

    // ====== ESTADO ======
    // token: identifica la sesión (cambia al iniciar sesión de nuevo)
    // activity: última vez que el usuario usó el sistema
    // touch: último contacto con el servidor (carga, fetch, AJAX o ping)
    // dead: momento en que se detectó la sesión cerrada
    const now0 = Date.now();
    const session = { token: csrfToken(), activity: now0, touch: now0, dead: 0 };

    let state = 'active'; // active | warning | expired
    let pinging = false;
    let lastPingFail = 0;
    let lastSave = 0;

    const nativeFetch = window.fetch ? window.fetch.bind(window) : null;

    function csrfToken() {
        const meta = document.querySelector('meta[name="csrf-token"]');
        return meta ? meta.getAttribute('content') || '' : '';
    }

    // ====== TIEMPO COMPARTIDO ENTRE PESTAÑAS ======
    function readStore() {
        try { return JSON.parse(localStorage.getItem(STORE_KEY)) || null; } catch (e) { return null; }
    }

    function writeStore() {
        try { localStorage.setItem(STORE_KEY, JSON.stringify(session)); } catch (e) { /* sin localStorage */ }
    }

    // Trae lo que otras pestañas de la MISMA sesión hayan registrado
    function sync() {
        const saved = readStore();
        if (!saved || !session.token || saved.token !== session.token) return;
        session.activity = Math.max(session.activity, saved.activity || 0);
        session.touch = Math.max(session.touch, saved.touch || 0);
        session.dead = Math.max(session.dead, saved.dead || 0);
    }

    function save() {
        sync();
        writeStore();
        lastSave = Date.now();
    }

    function touch() {
        session.touch = Date.now();
        save();
    }

    // ====== CSRF: se actualiza con el token que devuelve el ping ======
    function updateCsrf(token) {
        if (!token) return;
        const meta = document.querySelector('meta[name="csrf-token"]');
        if (meta) meta.setAttribute('content', token);
        document.querySelectorAll('input[name="_token"]').forEach((input) => { input.value = token; });
        if (window.jQuery && window.jQuery.ajaxSetup) {
            window.jQuery.ajaxSetup({ headers: { 'X-CSRF-TOKEN': token } });
        }
        if (window.axios && window.axios.defaults) {
            window.axios.defaults.headers.common['X-CSRF-TOKEN'] = token;
        }
    }

    // ====== PING AL SERVIDOR ======
    // Devuelve 'ok', 'expired' o 'error' (sin red, error 500, etc.)
    async function ping() {
        if (!nativeFetch || pinging) return 'error';
        pinging = true;
        try {
            const resp = await nativeFetch(PING_URL + (PING_URL.includes('?') ? '&' : '?') + '_=' + Date.now(), {
                method: 'GET',
                credentials: 'same-origin',
                cache: 'no-store',
                headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
            });
            if (resp.status === 401 || resp.status === 419 || resp.redirected) return 'expired';
            if (!resp.ok) return 'error';

            const data = await resp.json().catch(() => null);
            if (!data || data.status !== 'ok') return 'error';

            if (data.csrf && data.csrf !== session.token) {
                session.token = data.csrf;
                updateCsrf(data.csrf);
            }
            touch();
            return 'ok';
        } catch (e) {
            return 'error';
        } finally {
            pinging = false;
        }
    }

    // ====== RESPUESTAS DEL SISTEMA (fetch y AJAX) ======
    function isSameOrigin(url) {
        try { return new URL(url, window.location.href).origin === window.location.origin; } catch (e) { return false; }
    }

    function pathOf(url) {
        try { return new URL(url, window.location.href).pathname.toLowerCase(); } catch (e) { return ''; }
    }

    function onServerResponse(finalUrl, status, requestedUrl) {
        if (!status || !isSameOrigin(finalUrl || requestedUrl)) return;
        if (pathOf(requestedUrl) === pathOf(END_URL)) return;

        // 401 = sin sesión · 419 = token/sesión vencidos
        if (status === 401 || status === 419) {
            expire(false);
            return;
        }

        // Una petición que terminó redirigida al login también es sesión cerrada
        if (finalUrl && pathOf(finalUrl) === pathOf(LOGIN_URL) && pathOf(requestedUrl) !== pathOf(LOGIN_URL)) {
            expire(false);
            return;
        }

        // Cualquier otra respuesta del servidor renovó la sesión (cuenta como ping)
        if (status < 500) touch();
    }

    if (nativeFetch) {
        window.fetch = function (input, init) {
            const requestedUrl = typeof input === 'string' ? input : (input && input.url) || '';
            return nativeFetch(input, init).then((resp) => {
                onServerResponse(resp.url, resp.status, requestedUrl);
                return resp;
            });
        };
    }

    const originalOpen = XMLHttpRequest.prototype.open;
    const originalSend = XMLHttpRequest.prototype.send;

    XMLHttpRequest.prototype.open = function (method, url) {
        this.__vhUrl = url;
        return originalOpen.apply(this, arguments);
    };

    XMLHttpRequest.prototype.send = function () {
        this.addEventListener('loadend', () => {
            onServerResponse(this.responseURL, this.status, this.__vhUrl || '');
        });
        return originalSend.apply(this, arguments);
    };

    // ====== ESTILOS DEL MODAL ======
    const STYLES = `
        .vh-session-overlay {
            --vs-primary: var(--primary-dark, var(--azul-oscuro, #1a2a5f));
            --vs-primary-hover: var(--primary-darker, #111c42);
            --vs-border: var(--surface-muted, #e2e8f0);
            --vs-text: #1e293b;
            --vs-muted: #64748b;
            --vs-accent: #d97706;
            --vs-accent-bg: #fef3c7;
            position: fixed;
            inset: 0;
            z-index: 30000;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 16px;
            background: rgba(15, 23, 42, 0.6);
            backdrop-filter: blur(4px);
            -webkit-backdrop-filter: blur(4px);
            font-family: "Poppins", "Segoe UI", system-ui, sans-serif;
            animation: vhSessionFade 0.2s ease;
        }

        .vh-session-overlay[hidden],
        .vh-session-overlay [hidden] {
            display: none !important;
        }

        .vh-session-overlay.is-expired {
            --vs-accent: #dc2626;
            --vs-accent-bg: #fee2e2;
        }

        .vh-session-card {
            width: 100%;
            max-width: 420px;
            background: #ffffff;
            border-radius: 16px;
            border-top: 4px solid var(--vs-accent);
            box-shadow: 0 25px 50px rgba(15, 23, 42, 0.25);
            padding: 28px 26px 22px;
            text-align: center;
            animation: vhSessionUp 0.25s ease;
        }

        .vh-session-icon {
            width: 56px;
            height: 56px;
            margin: 0 auto 14px;
            border-radius: 50%;
            background: var(--vs-accent-bg);
            color: var(--vs-accent);
            display: flex;
            align-items: center;
            justify-content: center;
        }

        .vh-session-icon svg {
            width: 26px;
            height: 26px;
        }

        .vh-session-title {
            margin: 0 0 6px;
            font-size: 1.15rem;
            font-weight: 700;
            color: var(--vs-text);
            line-height: 1.3;
        }

        .vh-session-text {
            margin: 0;
            font-size: 0.9rem;
            line-height: 1.55;
            color: var(--vs-muted);
        }

        .vh-session-countdown {
            margin: 18px 0 10px;
            display: flex;
            flex-direction: column;
            align-items: center;
        }

        .vh-session-time {
            font-size: 2.4rem;
            font-weight: 800;
            line-height: 1;
            color: var(--vs-primary);
            font-variant-numeric: tabular-nums;
        }

        .vh-session-overlay.is-urgent .vh-session-time {
            color: #dc2626;
        }

        .vh-session-countdown small {
            margin-top: 6px;
            font-size: 0.72rem;
            font-weight: 600;
            letter-spacing: 1px;
            text-transform: uppercase;
            color: var(--vs-muted);
        }

        .vh-session-bar {
            height: 6px;
            border-radius: 99px;
            background: var(--vs-border);
            overflow: hidden;
        }

        .vh-session-bar span {
            display: block;
            height: 100%;
            width: 100%;
            background: var(--vs-accent);
            border-radius: 99px;
            transition: width 1s linear;
        }

        .vh-session-error {
            margin: 12px 0 0;
            font-size: 0.8rem;
            color: #b91c1c;
        }

        .vh-session-actions {
            display: flex;
            gap: 10px;
            margin-top: 22px;
        }

        .vh-session-btn {
            flex: 1;
            height: 44px;
            padding: 0 16px;
            border-radius: 10px;
            font-family: inherit;
            font-size: 0.9rem;
            font-weight: 600;
            cursor: pointer;
            transition: background-color 0.2s ease, color 0.2s ease, border-color 0.2s ease;
        }

        .vh-session-btn:disabled {
            opacity: 0.7;
            cursor: wait;
        }

        .vh-session-btn-primary {
            border: none;
            background: var(--vs-primary);
            color: #ffffff;
        }

        .vh-session-btn-primary:hover:not(:disabled) {
            background: var(--vs-primary-hover);
        }

        .vh-session-btn-secondary {
            border: 1px solid var(--vs-border);
            background: #ffffff;
            color: var(--vs-muted);
        }

        .vh-session-btn-secondary:hover:not(:disabled) {
            background: #f8fafc;
            color: var(--vs-text);
        }

        .vh-session-btn:focus-visible {
            outline: 2px solid var(--vs-primary);
            outline-offset: 2px;
        }

        html.vh-session-lock,
        html.vh-session-lock body {
            overflow: hidden !important;
        }

        @keyframes vhSessionFade {
            from { opacity: 0; }
            to { opacity: 1; }
        }

        @keyframes vhSessionUp {
            from { opacity: 0; transform: translateY(12px); }
            to { opacity: 1; transform: translateY(0); }
        }

        @media (max-width: 480px) {
            .vh-session-card {
                padding: 24px 18px 18px;
            }

            .vh-session-time {
                font-size: 2.1rem;
            }

            .vh-session-actions {
                flex-direction: column-reverse;
            }

            .vh-session-btn {
                flex: none;
                width: 100%;
            }
        }

        @media (prefers-reduced-motion: reduce) {
            .vh-session-overlay,
            .vh-session-card {
                animation: none;
            }

            .vh-session-bar span {
                transition: none;
            }
        }
    `;

    const ICON_CLOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path></svg>';
    const ICON_LOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"></rect><path d="M8 11V7a4 4 0 0 1 8 0v4"></path></svg>';

    // ====== MODAL ======
    let modal = null;

    function buildModal() {
        if (modal) return modal;

        const style = document.createElement('style');
        style.id = 'vhSessionStyles';
        style.textContent = STYLES;
        document.head.appendChild(style);

        const overlay = document.createElement('div');
        overlay.className = 'vh-session-overlay';
        overlay.hidden = true;
        overlay.innerHTML = `
            <div class="vh-session-card" role="alertdialog" aria-modal="true"
                aria-labelledby="vhSessionTitle" aria-describedby="vhSessionText">
                <div class="vh-session-icon"></div>
                <h2 class="vh-session-title" id="vhSessionTitle"></h2>
                <p class="vh-session-text" id="vhSessionText"></p>
                <div class="vh-session-countdown" aria-live="polite">
                    <span class="vh-session-time">--:--</span>
                    <small>minutos restantes</small>
                </div>
                <div class="vh-session-bar"><span></span></div>
                <p class="vh-session-error" hidden></p>
                <div class="vh-session-actions"></div>
            </div>
        `;
        document.body.appendChild(overlay);

        // Tab se queda dentro del modal
        overlay.addEventListener('keydown', (e) => {
            if (e.key !== 'Tab') return;
            const buttons = Array.from(overlay.querySelectorAll('button:not([disabled])'));
            if (!buttons.length) return;
            const first = buttons[0];
            const last = buttons[buttons.length - 1];
            if (e.shiftKey && document.activeElement === first) {
                e.preventDefault();
                last.focus();
            } else if (!e.shiftKey && document.activeElement === last) {
                e.preventDefault();
                first.focus();
            }
        });

        modal = {
            overlay,
            icon: overlay.querySelector('.vh-session-icon'),
            title: overlay.querySelector('.vh-session-title'),
            text: overlay.querySelector('.vh-session-text'),
            countdown: overlay.querySelector('.vh-session-countdown'),
            time: overlay.querySelector('.vh-session-time'),
            bar: overlay.querySelector('.vh-session-bar'),
            barFill: overlay.querySelector('.vh-session-bar span'),
            error: overlay.querySelector('.vh-session-error'),
            actions: overlay.querySelector('.vh-session-actions'),
        };
        return modal;
    }

    function lifetimeText() {
        if (IDLE_MIN % 60 === 0) {
            const hours = IDLE_MIN / 60;
            return hours === 1 ? '1 hora' : `${hours} horas`;
        }
        return `${IDLE_MIN} minutos`;
    }

    function makeButton(label, variant, onClick) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `vh-session-btn vh-session-btn-${variant}`;
        btn.textContent = label;
        btn.addEventListener('click', onClick);
        return btn;
    }

    function openModal() {
        const m = buildModal();
        m.overlay.hidden = false;
        document.documentElement.classList.add('vh-session-lock');
        const primary = m.actions.querySelector('.vh-session-btn-primary');
        if (primary) setTimeout(() => primary.focus(), 50);
    }

    function hideModal() {
        state = 'active';
        if (!modal) return;
        modal.overlay.hidden = true;
        modal.overlay.classList.remove('is-urgent', 'is-expired');
        document.documentElement.classList.remove('vh-session-lock');
    }

    function showWarning() {
        state = 'warning';
        const m = buildModal();

        m.overlay.classList.remove('is-expired');
        m.icon.innerHTML = ICON_CLOCK;
        m.title.textContent = 'Tu sesión está por cerrarse';
        m.text.textContent = `No has usado el sistema en un rato. Por seguridad, la sesión se cierra después de ${lifetimeText()} sin actividad. ¿Quieres seguir trabajando?`;
        m.countdown.hidden = false;
        m.bar.hidden = false;
        m.error.hidden = true;

        m.actions.innerHTML = '';
        m.actions.appendChild(makeButton('Cerrar sesión', 'secondary', goToLogin));
        m.actions.appendChild(makeButton('Seguir trabajando', 'primary', keepWorking));

        openModal();
    }

    function updateCountdown(msLeft) {
        if (!modal) return;
        const total = Math.max(0, Math.ceil(msLeft / 1000));
        const minutes = Math.floor(total / 60);
        const seconds = total % 60;
        modal.time.textContent = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
        modal.barFill.style.width = `${Math.max(0, Math.min(100, (msLeft / WARNING_MS) * 100))}%`;
        modal.overlay.classList.toggle('is-urgent', total <= 30);
    }

    function showExpired() {
        state = 'expired';
        const m = buildModal();

        m.overlay.classList.remove('is-urgent');
        m.overlay.classList.add('is-expired');
        m.icon.innerHTML = ICON_LOCK;
        m.title.textContent = 'Tu sesión expiró';
        m.text.textContent = `Pasaron más de ${lifetimeText()} sin actividad y, por seguridad, cerramos tu sesión. Inicia sesión de nuevo para continuar.`;
        m.countdown.hidden = true;
        m.bar.hidden = true;
        m.error.hidden = true;

        m.actions.innerHTML = '';
        m.actions.appendChild(makeButton('Iniciar sesión', 'primary', goToLogin));

        openModal();
    }

    function showError(message) {
        if (!modal) return;
        modal.error.textContent = message;
        modal.error.hidden = false;
    }

    // ====== CERRAR LA SESIÓN ======
    // POST /session-end: cierra la sesión en el servidor y responde JSON (no redirige).
    // Si la sesión ya había vencido (419/401) o la ruta no existe, no pasa nada:
    // de todos modos se termina en el login.
    function endServerSession() {
        if (!nativeFetch) return Promise.resolve();
        return nativeFetch(END_URL, {
            method: 'POST',
            credentials: 'same-origin',
            keepalive: true,
            cache: 'no-store',
            headers: {
                'X-CSRF-TOKEN': csrfToken(),
                'X-Requested-With': 'XMLHttpRequest',
                Accept: 'application/json',
            },
        }).then(() => {}).catch(() => {});
    }

    function clearStore() {
        try { localStorage.removeItem(STORE_KEY); } catch (e) { /* sin localStorage */ }
    }

    // Cerrar sesión e ir al login (botones del modal o pestaña que regresó tarde).
    // Se borra el registro guardado ANTES de salir: así, al volver a entrar,
    // home nunca encuentra un registro viejo que lo mande a cerrar sesión otra vez.
    let leaving = false;
    function goToLogin() {
        if (leaving) return;
        leaving = true;
        clearStore();

        const go = () => window.location.replace(LOGIN_URL);
        const fallback = setTimeout(go, 2500); // si el servidor no responde, igual se va
        endServerSession().finally(() => {
            clearTimeout(fallback);
            go();
        });
    }

    // closeServer: true cuando el cierre lo decide este script (por inactividad)
    function expire(closeServer) {
        if (state === 'expired') return;
        session.dead = Date.now();
        save();
        showExpired();
        if (closeServer) endServerSession();
    }

    // ====== ACCIONES DE LOS BOTONES ======
    async function keepWorking(e) {
        const btn = e.currentTarget;
        btn.disabled = true;
        btn.textContent = 'Conectando...';

        const result = await ping();

        if (result === 'ok') {
            session.activity = Date.now();
            save();
            hideModal();
            return;
        }
        if (result === 'expired') {
            expire(false);
            return;
        }

        btn.disabled = false;
        btn.textContent = 'Seguir trabajando';
        showError('No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.');
    }

    // ====== REVISIÓN PRINCIPAL (solo cálculos locales, sin peticiones) ======
    function msLeft() {
        // Lo que pase primero: el límite de inactividad o el vencimiento en el servidor
        const idleEnd = session.activity + IDLE_MS;
        const serverEnd = session.touch + LIFETIME_MS;
        return Math.min(idleEnd, serverEnd) - Date.now();
    }

    function check() {
        sync();
        if (state === 'expired') return;

        // Otra pestaña ya detectó la sesión cerrada
        if (session.dead > session.activity) {
            showExpired();
            return;
        }

        const left = msLeft();

        if (left <= 0) {
            expire(true);
        } else if (left <= WARNING_MS) {
            if (state !== 'warning') showWarning();
            updateCountdown(left);
        } else if (state === 'warning') {
            // Hubo actividad en otra pestaña
            hideModal();
        }
    }

    // ====== ACTIVIDAD DEL USUARIO ======
    function onActivity() {
        if (state !== 'active' || document.hidden) return;

        const now = Date.now();
        session.activity = now;

        // Se comparte con las otras pestañas cada 10 s, no en cada movimiento
        if (now - lastSave < SAVE_EVERY_MS) return;
        save();

        // Ping solo si el sistema lleva 10 min sin hablar con el servidor
        if (pinging || now - session.touch < PING_EVERY_MS || now - lastPingFail < RETRY_MS) return;
        ping().then((result) => {
            if (result === 'expired') expire(false);
            if (result === 'error') lastPingFail = Date.now();
        });
    }

    // ====== OTRAS PESTAÑAS ======
    function onStorage(e) {
        if (e.key !== STORE_KEY) return;

        // Se volvió a iniciar sesión en otra pestaña: esta se reactiva sola
        const saved = readStore();
        if (state === 'expired' && saved && saved.token !== session.token && saved.dead < saved.activity) {
            ping().then((result) => {
                if (result !== 'ok') return;
                session.activity = Date.now();
                session.dead = 0;
                save();
                hideModal();
            });
            return;
        }

        check();
    }

    // ====== INICIO ======
    function init() {
        // ¿Cerró la pestaña y regresó después del límite? → directo al login
        // (solo si la página trae su token: sin <meta name="csrf-token"> no se puede
        // saber si el registro guardado es de esta sesión o de una anterior)
        const saved = readStore();
        if (saved && session.token && saved.token === session.token) {
            const stillValid = Date.now() < Math.min(saved.activity + IDLE_MS, saved.touch + LIFETIME_MS);
            if (!stillValid || saved.dead > saved.activity) {
                goToLogin();
                return;
            }
        }

        // Abrir una página cuenta como actividad y como contacto con el servidor
        session.activity = Date.now();
        session.touch = Date.now();
        session.dead = 0;
        writeStore();
        lastSave = Date.now();

        ['mousemove', 'mousedown', 'keydown', 'scroll', 'wheel', 'touchstart'].forEach((evt) => {
            document.addEventListener(evt, onActivity, { passive: true, capture: true });
        });

        window.addEventListener('storage', onStorage);

        // Al volver a la pestaña o a la ventana: se revisa de inmediato
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden) check();
        });
        window.addEventListener('focus', check);

        // Página restaurada con el botón "atrás": si ya venció, directo al login
        window.addEventListener('pageshow', (e) => {
            if (!e.persisted) return;
            sync();
            if (msLeft() <= 0 || session.dead > session.activity) goToLogin();
        });

        // Revisión local cada segundo (no hace peticiones)
        setInterval(check, 1000);
        check();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
