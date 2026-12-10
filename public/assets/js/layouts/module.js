/**
 * Layout padre de módulos - VesCore (Vinco Energy)
 * Ubicación: public/assets/js/layouts/module.js
 *
 * El link activo y el año ya vienen calculados desde Blade.
 * Aquí va solo el comportamiento común a todos los módulos.
 */
(function () {
    function initModuleLayout() {
        // En móvil el nav hace scroll horizontal: centra el link activo
        const active = document.querySelector('.nav-main .nav-link.active');
        if (active && window.matchMedia('(max-width: 768px)').matches) {
            active.scrollIntoView({ block: 'nearest', inline: 'center' });
        }

        initPageTransitions();
    }

    function initPageTransitions() {
        /* ========== TRANSICIONES AL NAVEGAR (barra de carga + respaldo Firefox) ========== */
        (() => {
            const root = document.documentElement;
            const supportsVT = 'CSSViewTransitionRule' in window;
            const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            // Links que descargan o abren archivos: no llevan transición
            const FILE_LINK = /\/(pdf|report|file|manual|download|export)(\/|$)|\.(pdf|xlsx?|csv|zip|docx?)$/i;

            const bar = document.createElement('div');
            bar.className = 'vc-progress';
            document.body.appendChild(bar);

            let barTimer, safetyTimer;
            const reset = () => {
                clearTimeout(barTimer);
                clearTimeout(safetyTimer);
                bar.classList.remove('is-loading');
                root.classList.remove('vc-leaving');
            };

            document.addEventListener('click', (e) => {
                if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                const a = e.target.closest('a[href]');
                if (!a) return;
                const href = a.getAttribute('href');
                if (!href || href.startsWith('#') || href.startsWith('javascript:')) return;
                if ((a.target && a.target !== '_self') || a.hasAttribute('download') || a.hasAttribute('data-no-transition')) return;

                const url = new URL(a.href, location.href);
                if (url.origin !== location.origin) return;
                if (url.pathname === location.pathname && url.search === location.search) return;
                if (FILE_LINK.test(url.pathname)) return;

                // Barra: solo aparece si la página tarda más de 150 ms
                clearTimeout(barTimer);
                barTimer = setTimeout(() => bar.classList.add('is-loading'), 150);
                // Si a los 10 s seguimos aquí (descarga, error, etc.), se limpia todo
                clearTimeout(safetyTimer);
                safetyTimer = setTimeout(reset, 10000);

                // Navegadores sin View Transitions: desvanece el contenido y luego navega
                if (!supportsVT && !reduceMotion) {
                    e.preventDefault();
                    root.classList.add('vc-leaving');
                    setTimeout(() => { location.href = url.href; }, 180);
                }
            });

            // Al volver con "Atrás" el navegador restaura la página tal cual: la limpiamos
            window.addEventListener('pageshow', reset);
        })();
    }

    document.addEventListener('DOMContentLoaded', initModuleLayout);
})();
