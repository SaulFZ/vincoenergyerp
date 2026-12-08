/**
 * Inicialización de la Interfaz de Tool Room - Vinco Energy
 */
function initApp() {
    // 1. Actualizar año dinámico en el footer
    const yearSpan = document.getElementById('current-year');
    if (yearSpan) {
        yearSpan.textContent = new Date().getFullYear();
    }

    // 2. Lógica de Navegación Activa
    // /laboratory/toolroom/tool-maintenance → "tool-maintenance"
    const currentPath = window.location.pathname.split('/').pop() || 'tool-maintenance';

    // Seleccionamos todos los enlaces de navegación
    const navLinks = document.querySelectorAll('.nav-link');

    navLinks.forEach(link => {
        const linkRoute = link.getAttribute('data-route');

        // Si la ruta del link coincide con la URL actual, añadimos 'active'
        if (linkRoute === currentPath) {
            link.classList.add('active');
        } else {
            link.classList.remove('active');
        }

        // Manejador de clics para redirección limpia
        link.addEventListener('click', function (e) {
            e.preventDefault();
            const route = this.getAttribute('data-route');
            if (route) {
                // Ruta apuntando al módulo de Tool Room
                window.location.href = `/laboratory/toolroom/${route}`;
            }
        });
    });
}

// Ejecutar cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', initApp);
