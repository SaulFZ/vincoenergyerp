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
    }

    document.addEventListener('DOMContentLoaded', initModuleLayout);
})();
