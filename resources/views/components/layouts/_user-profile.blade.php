@php
    // Ejemplo de cómo podrías pasar el conteo de notificaciones desde el backend
    $notificationCount = 3;

    // 🚨 LÓGICA DE DETECCIÓN DE GÉNERO
    $userGender = null;
    if (Auth::check() && Auth::user()->employee) {
        $gender = strtolower(Auth::user()->employee->gender ?? '');
        if (str_contains($gender, 'femenino') || $gender === 'f' || $gender === 'female') {
            $userGender = 'female';
        }
    }

    // Asegurarse de tener la variable $employee si está autenticado
    $employee = Auth::check() && Auth::user()->employee ? Auth::user()->employee : null;

    // Primer nombre (para el modal de cerrar sesión)
    $firstName = Auth::check() ? (explode(' ', trim((string) Auth::user()->name))[0] ?? '') : '';

    // ✅ LÓGICA DE DETECCIÓN INTELIGENTE (Esquivando el choque de nombres)
    $areaName = null;
    $departmentName = null;

    if ($employee) {
        // 1. Obtener Área
        if ($employee->area_id && $employee->area) {
            $areaName = $employee->area->name;
        }

        // 2. Obtener Departamento
        if ($employee->department_id) {
            $deptRelation = $employee->department()->first();
            $departmentName = $deptRelation ? $deptRelation->name : null;
        } else {
            $textoViejo = $employee->getAttributes()['department'] ?? null;
            if (!empty($textoViejo) && $textoViejo !== $areaName) {
                $departmentName = $textoViejo;
            }
        }
    }

    // Formatear fechas
    $hireDateFormatted = $employee && $employee->hire_date
        ? \Carbon\Carbon::parse($employee->hire_date)->format('d/m/Y')
        : 'No disponible';
    $birthDateFormatted = $employee && $employee->birth_date
        ? \Carbon\Carbon::parse($employee->birth_date)->format('d/m/Y')
        : 'No disponible';

    // Placeholder para el logo
    $companyLogoPath = 'assets/img/logo.png';
    $companyName = 'Vinco Energy';

    // Estado laboral
    $employmentStatus = $employee->employment_status ?? 'No disponible';
    $employmentStatusFormatted = (strtolower($employmentStatus) === 'active') ? 'Activo' : $employmentStatus;

    // Correos
    $corporateEmail = Auth::check() ? Auth::user()->email : null;
    $personalEmail = $employee ? $employee->personal_email : null;

    if (!empty($corporateEmail)) {
        $emailLabel = 'Correo Corporativo';
        $emailValue = $corporateEmail;
        $emailIcon = 'fas fa-envelope';
    } elseif (!empty($personalEmail)) {
        $emailLabel = 'Correo Personal';
        $emailValue = $personalEmail;
        $emailIcon = 'fas fa-envelope-open-text';
    } else {
        $emailLabel = 'Correo Electrónico';
        $emailValue = 'No disponible';
        $emailIcon = 'fas fa-envelope';
    }

    // ✅ FOTO: Consultando a través de la ruta segura del Controlador
 $photoUrl = null;
    if ($employee && $employee->photo) {
        // Asegúrate de usar 'media.file' si así llamaste a la ruta en web.php
        $photoUrl = route('media.file', ['path' => $employee->photo]);
    }
@endphp

<style>
    /* ==========================================================================
       ESTILOS BASE Y UTILITARIOS
     ========================================================================== */
    :root {
        --color-primary-male: #0f5db6;
        --color-primary-male-dark: #0756b0;
        --color-primary-female: #D81B60;
        --color-primary-female-dark: #AD1457;

        /* Fondo oscuro detrás de los modales (un solo tono, sin desenfoque) */
        --color-overlay: rgba(0, 0, 0, 0.55);
        --color-neutral-hover: #e9ecef;
        --color-neutral-text: #343a40;
        --color-online: #28a745;
        --color-secondary: #6c757d;
        --color-danger: #dc3545;
        --color-success: #28a745;
        --color-light: #f8f9fa;
        --color-dark: #343a40;
        --transicion: all 0.3s ease-in-out;
        --border-radius: 12px;
        --sombra: 0 4px 12px rgba(0, 0, 0, 0.1);
        --sombra-intensa: 0 8px 20px rgba(0, 0, 0, 0.15);
        --sombra-dropdown: 0 10px 30px rgba(0, 0, 0, 0.15);
    }

    .user-actions {
        display: flex;
        align-items: center;
        gap: 15px;
        position: relative;
        font-family: "Poppins", "Segoe UI", Tahoma, Geneva, Verdana, sans-serif;
    }

    /* --- Icono de Notificación --- */
    .notification-icon {
        width: 44px;
        height: 44px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        transition: var(--transicion);
        position: relative;
        background: white;
        color: var(--color-dark);
        font-size: 1.1rem;
        box-shadow: var(--sombra);
    }

    .notification-icon:hover {
        background: var(--color-light);
        color: var(--color-dark);
        transform: scale(1.05);
    }

    .notification-count {
        position: absolute;
        top: -5px;
        right: -5px;
        border-radius: 50%;
        width: 20px;
        height: 20px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 10px;
        font-weight: 700;
        background: var(--color-danger);
        color: white;
        border: 2px solid white;
        box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
        animation: pulse 2s infinite;
    }

    /* --- Perfil de Usuario --- */
    .user-profile {
        display: flex;
        align-items: center;
        gap: 10px;
        cursor: pointer;
        transition: var(--transicion);
        padding: 6px 15px 6px 6px;
        border-radius: 30px;
        background: white;
        box-shadow: var(--sombra);
        border: 1px solid #dee2e6;

        /* ✅ Evita que el contenedor crezca indefinidamente */
        min-width: 0;
        max-width: 220px;
    }

    .user-profile:hover {
        background: var(--color-light);
        box-shadow: var(--sombra-intensa);
    }

    .user-profile:focus-visible {
        outline: 2px solid var(--color-dark);
        outline-offset: 2px;
    }

    /* Contenedor para foto y estado */
    .user-photo-status-container {
        position: relative;
        width: 40px;
        height: 40px;
        flex-shrink: 0; /* ✅ La foto nunca se encoge */
    }

    .user-photo,
    .user-icon {
        width: 40px;
        height: 40px;
        border-radius: 50%;
        object-fit: cover;
        border: none;
        transition: var(--transicion);
        opacity: 0;
    }

    .user-icon {
        display: flex;
        align-items: center;
        justify-content: center;
        background: var(--color-secondary);
        color: white;
        font-size: 1.2rem;
        opacity: 1;
    }

    /* Punto de estado "En línea" */
    .status-dot {
        position: absolute;
        bottom: 0;
        right: 0;
        width: 10px;
        height: 10px;
        border-radius: 50%;
        border: 2px solid white;
        z-index: 5;
    }

    .status-dot.online {
        background-color: var(--color-online);
    }

    /* ✅ CLAVE: Nombre con ellipsis cuando es muy largo */
    .user-name {
        font-weight: 600;
        font-size: 0.95rem;
        color: var(--color-dark);
        max-width: 120px;
        overflow: hidden;
        white-space: nowrap;
        text-overflow: ellipsis;
        min-width: 0;
    }

    /* Flecha de la pastilla: gira cuando el menú está abierto */
    .user-caret {
        flex-shrink: 0;
        font-size: 0.7rem;
        color: var(--color-secondary);
        transition: transform 0.25s ease, color 0.25s ease;
    }

    .user-profile[aria-expanded="true"] .user-caret {
        transform: rotate(180deg);
        color: var(--color-dark);
    }

    /* --- Dropdown: blanco y negro (sirve igual en cualquier módulo);
           el rojo solo para "Cerrar sesión" --- */
    .user-dropdown {
        position: absolute;
        top: 100%;
        right: 0;
        z-index: 1001;
        width: 290px;
        margin-top: 12px;
        padding: 0;
        overflow: hidden;
        border: 1px solid #e5e7eb;
        border-radius: 16px;
        background: white;
        box-shadow: 0 18px 45px rgba(0, 0, 0, 0.14);
        color: var(--color-dark);
        opacity: 0;
        visibility: hidden;
        pointer-events: none;
        transform: translateY(-8px) scale(0.97);
        transform-origin: top right;
        transition: opacity 0.2s ease, transform 0.25s cubic-bezier(0.2, 0.7, 0.2, 1), visibility 0.2s;
    }

    .user-dropdown.active {
        opacity: 1;
        visibility: visible;
        pointer-events: auto;
        transform: translateY(0) scale(1);
    }

    .dropdown-header {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 16px 16px 14px;
        border-bottom: 1px solid #f1f3f5;
        background: white;
        color: var(--color-dark);
    }

    .dropdown-photo {
        flex-shrink: 0;
        width: 48px;
        height: 48px;
        border-radius: 50%;
        object-fit: cover;
        border: 2px solid white;
        box-shadow: 0 0 0 1px #e5e7eb, 0 4px 10px rgba(0, 0, 0, 0.1);
        opacity: 0;
    }

    .dropdown-icon {
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        width: 48px;
        height: 48px;
        border-radius: 50%;
        background: var(--color-secondary);
        color: white;
        font-size: 20px;
    }

    .dropdown-user-info {
        flex: 1;
        min-width: 0;
    }

    .dropdown-username {
        overflow: hidden;
        font-size: 14.5px;
        font-weight: 700;
        line-height: 1.3;
        color: #212529;
        white-space: nowrap;
        text-overflow: ellipsis;
    }

    .dropdown-email {
        overflow: hidden;
        margin-top: 2px;
        font-size: 12.5px;
        color: var(--color-secondary);
        white-space: nowrap;
        text-overflow: ellipsis;
    }

    .dropdown-menu-list {
        padding: 8px;
    }

    .dropdown-divider {
        height: 1px;
        margin: 6px 8px;
        background: #f1f3f5;
    }

    .dropdown-item {
        display: flex;
        align-items: center;
        gap: 12px;
        width: 100%;
        padding: 9px 10px;
        border: none;
        border-radius: 10px;
        background: none;
        color: var(--color-neutral-text);
        font-family: inherit;
        font-size: 14px;
        font-weight: 500;
        text-align: left;
        text-decoration: none;
        cursor: pointer;
        transition: background 0.2s ease, color 0.2s ease;
    }

    .dropdown-item-icon {
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        width: 34px;
        height: 34px;
        border-radius: 9px;
        background: #f1f3f5;
        color: var(--color-dark);
        font-size: 14px;
        transition: background 0.2s ease, color 0.2s ease, transform 0.2s ease;
    }

    .dropdown-item-text {
        flex: 1;
    }

    .dropdown-item-arrow {
        font-size: 11px;
        color: #adb5bd;
        opacity: 0;
        transform: translateX(-4px);
        transition: opacity 0.2s ease, transform 0.2s ease;
    }

    .dropdown-item:hover,
    .dropdown-item:focus-visible {
        outline: none;
        background: #f8f9fa;
        color: #212529;
    }

    .dropdown-item:hover .dropdown-item-icon,
    .dropdown-item:focus-visible .dropdown-item-icon {
        background: var(--color-dark);
        color: white;
    }

    .dropdown-item:hover .dropdown-item-arrow,
    .dropdown-item:focus-visible .dropdown-item-arrow {
        opacity: 1;
        transform: translateX(0);
    }

    /* Cerrar sesión: rojo */
    .dropdown-item.logout {
        color: var(--color-danger);
    }

    .dropdown-item.logout .dropdown-item-icon {
        background: rgba(220, 53, 69, 0.1);
        color: var(--color-danger);
    }

    .dropdown-item.logout:hover,
    .dropdown-item.logout:focus-visible {
        background: rgba(220, 53, 69, 0.07);
        color: #c82333;
    }

    .dropdown-item.logout:hover .dropdown-item-icon,
    .dropdown-item.logout:focus-visible .dropdown-item-icon {
        background: var(--color-danger);
        color: white;
        transform: translateX(2px);
    }

    /* ==========================================================================
       MODAL DE PERFIL DE EMPLEADO
     ========================================================================== */
    .profile-modal {
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        z-index: 1002;
        opacity: 0;
        visibility: hidden;
        display: none;
        transition: opacity 0.3s ease, visibility 0.3s ease;
        align-items: center;
        justify-content: center;
        padding: 20px;
        box-sizing: border-box;
        overflow-y: auto;
    }

    .profile-modal.active {
        opacity: 1;
        visibility: visible;
        display: flex !important;
    }

    .profile-modal-backdrop {
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background-color: var(--color-overlay);
    }

    .profile-modal-container {
        position: relative;
        z-index: 2;
        width: 100%;
        max-width: 950px;
        margin: auto;
        box-shadow: var(--sombra-intensa);
        border-radius: var(--border-radius);
    }

    .profile-modal.active .profile-modal-container {
        animation: modalFadeIn 0.3s forwards;
    }

    @keyframes modalFadeIn {
        from {
            transform: translateY(-20px) scale(0.98);
            opacity: 0;
        }
        to {
            transform: translateY(0) scale(1);
            opacity: 1;
        }
    }

    .profile-modal-content {
        background: white;
        border-radius: var(--border-radius);
        width: 100%;
        overflow: hidden;
        display: flex;
        max-height: 90vh;
        position: relative;
    }

    .profile-modal-close {
        position: absolute;
        top: 15px;
        right: 15px;
        background: var(--color-danger);
        border: none;
        color: white;
        width: 35px;
        height: 35px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        transition: var(--transicion);
        font-size: 1rem;
        z-index: 10;
        box-shadow: 0 4px 8px rgba(0, 0, 0, 0.2);
    }

    .profile-modal-close:hover {
        background: #c82333;
        transform: rotate(90deg) scale(1.1);
    }

    .profile-sidebar {
        width: 350px;
        background: linear-gradient(145deg, var(--color-primary-male) 0%, var(--color-primary-male-dark) 100%);
        color: white;
        padding: 20px 30px 40px 30px;
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
        justify-content: flex-start;
        box-sizing: border-box;
    }

    .company-header {
        display: flex;
        flex-direction: row;
        align-items: center;
        justify-content: center;
        gap: 12px;
        margin-bottom: 20px;
        width: 100%;
    }

    .company-logo {
        width: 45px;
        height: 45px;
        object-fit: contain;
        border-radius: 0;
        padding: 0;
        flex-shrink: 0;
        filter: brightness(0) invert(1);
    }

    .company-name {
        font-size: 1.1rem;
        font-weight: 700;
        color: white;
        text-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
    }

    .sidebar-title {
        font-size: 1rem;
        font-weight: 500;
        margin-bottom: 20px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.5);
        padding-bottom: 10px;
        width: 100%;
    }

    .profile-modal.theme-female .profile-sidebar {
        background: linear-gradient(145deg, var(--color-primary-female) 0%, var(--color-primary-female-dark) 100%);
    }

    .profile-photo-container {
        position: relative;
        margin-bottom: 15px;
        cursor: pointer;
    }

    .profile-photo-large {
        width: 150px;
        height: 150px;
        border-radius: 50%;
        object-fit: cover;
        border: 4px solid rgba(255, 255, 255, 0.9);
        box-shadow: 0 10px 20px rgba(0, 0, 0, 0.3);
        transition: var(--transicion);
        opacity: 0;
    }

    .profile-photo-placeholder {
        display: flex;
        align-items: center;
        justify-content: center;
        background: rgba(255, 255, 255, 0.2);
        color: white;
        font-size: 3.5rem;
        opacity: 1;
    }

    .profile-photo-container:hover .profile-photo-large {
        transform: scale(1.05);
        border-color: white;
    }

    .profile-photo-zoom {
        position: absolute;
        bottom: 5px;
        right: 5px;
        background: white;
        width: 35px;
        height: 35px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 0.9rem;
        box-shadow: 0 3px 10px rgba(0, 0, 0, 0.3);
        opacity: 0;
        transition: var(--transicion);
        color: var(--color-primary-male);
    }

    .profile-photo-container:hover .profile-photo-zoom {
        opacity: 1;
        transform: scale(1.1);
    }

    .profile-modal.theme-female .profile-photo-zoom {
        color: var(--color-primary-female);
    }

    .profile-name-large {
        font-size: 1.6rem;
        font-weight: 700;
        margin-bottom: 5px;
        line-height: 1.2;
    }

    .profile-position {
        font-size: 1rem;
        color: rgba(255, 255, 255, 0.9);
        margin-bottom: 5px;
        font-weight: 500;
    }

    .profile-department {
        font-size: 0.9rem;
        color: rgba(255, 255, 255, 0.9);
        font-weight: 500;
        padding: 6px 15px;
        background: rgba(255, 255, 255, 0.15);
        border-radius: 20px;
        display: inline-block;
        margin-bottom: 25px;
    }

    .profile-stats {
        display: flex;
        justify-content: space-around;
        width: 100%;
        margin-top: auto;
        padding-top: 20px;
        border-top: 1px solid rgba(255, 255, 255, 0.3);
        padding-bottom: 10px;
    }

    .profile-stat {
        flex: 1;
        padding: 0 10px;
    }

    .profile-stat-value {
        font-size: 1.5rem;
        font-weight: 700;
    }

    .profile-stat-label {
        font-size: 0.8rem;
        color: rgba(255, 255, 255, 0.9);
    }

    /* --- Columna derecha: Detalles laborales / Información personal --- */
    .profile-main {
        flex-grow: 1;
        padding: 34px 34px 30px;
        overflow-y: auto;
        max-height: 90vh;
        box-sizing: border-box;
        background: #fafbfc;
    }

    /* Título de sección: ícono en cuadrito + texto + línea */
    .profile-modal-title {
        display: flex;
        align-items: center;
        gap: 12px;
        margin: 28px 0 14px;
        padding: 0;
        border: none;
        font-size: 1.05rem;
        font-weight: 700;
        color: #212529;
    }

    .profile-main h2:first-child {
        margin-top: 0;
    }

    .profile-modal-title::after {
        content: '';
        flex: 1;
        height: 1px;
        margin-left: 4px;
        background: #e9ecef;
    }

    .profile-title-icon {
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        width: 36px;
        height: 36px;
        border-radius: 10px;
        background: rgba(15, 93, 182, 0.1);
        color: var(--color-primary-male);
        font-size: 0.95rem;
    }

    .profile-modal.theme-female .profile-title-icon {
        background: rgba(216, 27, 96, 0.1);
        color: var(--color-primary-female);
    }

    /* Tarjetas de datos */
    .profile-info-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 12px;
    }

    .profile-info-item {
        display: flex;
        align-items: center;
        gap: 12px;
        min-width: 0;
        padding: 12px 14px;
        border: 1px solid #edf0f3;
        border-radius: 12px;
        background: white;
        transition: border-color 0.2s ease, box-shadow 0.2s ease, transform 0.2s ease;
    }

    .profile-info-item:hover {
        border-color: rgba(15, 93, 182, 0.3);
        box-shadow: 0 6px 16px rgba(0, 0, 0, 0.06);
        transform: translateY(-1px);
    }

    .profile-modal.theme-female .profile-info-item:hover {
        border-color: rgba(216, 27, 96, 0.3);
    }

    .profile-info-item.full-width {
        grid-column: 1 / -1;
    }

    .profile-info-icon {
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        width: 38px;
        height: 38px;
        border-radius: 10px;
        background: #f4f6f9;
        color: var(--color-primary-male);
        font-size: 0.95rem;
    }

    .profile-modal.theme-female .profile-info-icon {
        color: var(--color-primary-female);
    }

    .profile-info-body {
        flex: 1;
        min-width: 0;
    }

    .profile-info-label {
        margin-bottom: 2px;
        font-size: 0.68rem;
        font-weight: 600;
        letter-spacing: 0.5px;
        text-transform: uppercase;
        color: var(--color-secondary);
    }

    .profile-info-value {
        overflow: hidden;
        font-size: 0.95rem;
        font-weight: 600;
        color: #212529;
        white-space: nowrap;
        text-overflow: ellipsis;
    }

    .profile-info-value.empty {
        font-weight: 500;
        font-style: italic;
        color: var(--color-secondary);
    }

    /* Estado laboral como insignia */
    .profile-status {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        padding: 3px 12px;
        border-radius: 999px;
        background: #f1f3f5;
        color: var(--color-secondary);
        font-size: 0.85rem;
        font-weight: 600;
        font-style: normal;
    }

    .profile-status.is-active {
        background: rgba(40, 167, 69, 0.12);
        color: #1e7e34;
    }

    .profile-status-dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: currentColor;
    }

    .profile-main-placeholder {
        display: flex;
        align-items: center;
        justify-content: center;
    }

    .profile-sidebar-placeholder {
        justify-content: center;
    }

    .info-placeholder {
        text-align: center;
        padding: 50px;
        color: var(--color-secondary);
    }

    .info-placeholder i {
        font-size: 3rem;
        margin-bottom: 15px;
        color: var(--color-primary-male);
    }

    .profile-sidebar-placeholder .info-placeholder i {
        color: var(--color-secondary);
    }

    .info-placeholder p {
        font-size: 1.1rem;
    }

    /* ==========================================================================
       MODAL DE FOTO AMPLIADA
     ========================================================================== */
    .photo-modal {
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        z-index: 1003;
        opacity: 0;
        visibility: hidden;
        display: none;
        transition: opacity 0.3s ease, visibility 0.3s ease;
        align-items: center;
        justify-content: center;
        padding: 20px;
        box-sizing: border-box;
    }

    .photo-modal.active {
        opacity: 1;
        visibility: visible;
        display: flex !important;
    }

    .photo-modal-backdrop {
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background-color: rgba(0, 0, 0, 0.9);
        z-index: 1;
    }

    .photo-modal-container {
        position: relative;
        z-index: 2;
        display: flex;
        align-items: center;
        justify-content: center;
    }

    .photo-modal-content {
        position: relative;
        max-width: 90%;
        max-height: 90%;
        transform: scale(0.8);
        transition: transform 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275);
    }

    .photo-modal.active .photo-modal-content {
        transform: scale(1);
    }

    .photo-modal-img {
        max-width: 100%;
        max-height: 90vh;
        border-radius: var(--border-radius);
        box-shadow: 0 25px 50px rgba(0, 0, 0, 0.5);
        opacity: 0;
        transition: opacity 0.3s ease;
    }

    .photo-modal-close {
        position: absolute;
        top: -50px;
        right: 0;
        background: none;
        border: none;
        color: white;
        font-size: 2rem;
        cursor: pointer;
        transition: transform 0.3s ease;
        text-shadow: 0 0 10px rgba(0, 0, 0, 0.5);
    }

    .photo-modal-close:hover {
        transform: scale(1.2);
    }

    /* ==========================================================================
       MODAL DE CERRAR SESIÓN (HTML propio, sin librería)
       Blanco y negro (sirve en cualquier módulo); rojo solo para la acción de salir
     ========================================================================== */
    .logout-modal {
        position: fixed;
        inset: 0;
        z-index: 1004;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 16px;
        opacity: 0;
        visibility: hidden;
        transition: opacity 0.25s ease, visibility 0.25s ease;
        font-family: "Poppins", "Segoe UI", Tahoma, Geneva, Verdana, sans-serif;
    }

    .logout-modal.active {
        opacity: 1;
        visibility: visible;
    }

    .logout-modal-backdrop {
        position: absolute;
        inset: 0;
        background: var(--color-overlay);
    }

    .logout-modal-card {
        position: relative;
        width: 100%;
        max-width: 420px;
        overflow: hidden;
        border-radius: 18px;
        background: white;
        text-align: left;
        box-shadow: 0 24px 60px rgba(0, 0, 0, 0.25), 0 0 0 1px rgba(0, 0, 0, 0.04);
        opacity: 0;
        transform: translateY(24px) scale(0.94);
        transition: transform 0.45s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.25s ease;
    }

    .logout-modal.active .logout-modal-card {
        opacity: 1;
        transform: translateY(0) scale(1);
    }

    /* Salida: se encoge y se desvanece */
    .logout-modal.active.is-closing {
        opacity: 0;
    }

    .logout-modal.active.is-closing .logout-modal-card {
        opacity: 0;
        transform: translateY(10px) scale(0.96);
        transition: transform 0.2s ease-in, opacity 0.2s ease-in;
    }

    /* --- Cuerpo --- */
    .logout-modal-body {
        padding: 26px 26px 22px;
    }

    .logout-modal-x {
        position: absolute;
        top: 16px;
        right: 16px;
        z-index: 2;
        display: flex;
        align-items: center;
        justify-content: center;
        width: 32px;
        height: 32px;
        border: none;
        border-radius: 50%;
        background: transparent;
        color: #868e96;
        font-size: 0.95rem;
        cursor: pointer;
        transition: background 0.2s ease, color 0.2s ease, transform 0.25s ease;
    }

    .logout-modal-x:hover {
        background: #f1f3f5;
        color: #212529;
        transform: rotate(90deg);
    }

    /* Ícono rojo de "salir" con una onda suave */
    .logout-modal-icon {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
        width: 52px;
        height: 52px;
        margin-bottom: 18px;
        border-radius: 14px;
        background: rgba(220, 53, 69, 0.1);
        color: var(--color-danger);
        font-size: 1.25rem;
        transition: background 0.3s ease, color 0.3s ease;
    }

    .logout-modal-icon::after {
        content: '';
        position: absolute;
        inset: 0;
        border: 2px solid rgba(220, 53, 69, 0.35);
        border-radius: 14px;
        opacity: 0;
    }

    .logout-modal.active .logout-modal-icon::after {
        animation: lmRipple 2s ease-out 0.6s infinite;
    }

    .logout-modal.active .logout-modal-icon i {
        animation: lmNudge 1.6s ease-in-out 1s infinite;
    }

    .logout-modal-title {
        margin: 0 0 6px;
        padding-right: 28px;
        font-size: 1.15rem;
        font-weight: 700;
        line-height: 1.35;
        color: #212529;
    }

    .logout-modal-text {
        margin: 0;
        font-size: 0.9rem;
        line-height: 1.6;
        color: var(--color-secondary);
    }

    /* --- Pie con los botones --- */
    .logout-modal-footer {
        position: relative;
        display: flex;
        justify-content: flex-end;
        gap: 10px;
        padding: 16px 26px;
        border-top: 1px solid #f1f3f5;
        background: #f8f9fa;
    }

    .logout-modal-footer button {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        min-height: 42px;
        padding: 0 18px;
        border-radius: 10px;
        font-family: inherit;
        font-size: 0.88rem;
        font-weight: 600;
        line-height: 1.2;
        white-space: nowrap;
        cursor: pointer;
        transition: background 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease, transform 0.15s ease, opacity 0.2s ease;
    }

    .logout-modal-footer button:active {
        transform: scale(0.97);
    }

    .logout-btn-cancel {
        border: 1px solid #dee2e6;
        background: white;
        color: #212529;
    }

    .logout-btn-cancel:hover {
        border-color: #ced4da;
        background: #f1f3f5;
    }

    .logout-btn-confirm {
        border: none;
        background: linear-gradient(135deg, #e04352 0%, #c82333 100%);
        color: white;
        box-shadow: 0 6px 16px rgba(220, 53, 69, 0.3);
    }

    .logout-btn-confirm:hover {
        box-shadow: 0 8px 20px rgba(220, 53, 69, 0.42);
        transform: translateY(-1px);
    }

    .logout-btn-cancel:focus-visible,
    .logout-modal-x:focus-visible {
        outline: 2px solid #212529;
        outline-offset: 2px;
    }

    .logout-btn-confirm:focus-visible {
        outline: 2px solid var(--color-danger);
        outline-offset: 2px;
    }

    /* Entrada escalonada: ícono, título, texto y pie */
    .logout-modal .lm-step {
        opacity: 0;
    }

    .logout-modal.active .lm-step {
        animation: lmFadeUp 0.4s cubic-bezier(0.2, 0.7, 0.2, 1) both;
    }

    .logout-modal.active .lm-step-1 { animation-delay: 0.08s; }
    .logout-modal.active .lm-step-2 { animation-delay: 0.14s; }
    .logout-modal.active .lm-step-3 { animation-delay: 0.2s; }
    .logout-modal.active .lm-step-4 { animation-delay: 0.26s; }

    /* --- Estado "cerrando sesión" --- */
    .logout-spinner {
        display: none;
        width: 16px;
        height: 16px;
        border: 2px solid rgba(255, 255, 255, 0.4);
        border-top-color: white;
        border-radius: 50%;
        animation: lmSpin 0.7s linear infinite;
    }

    .logout-modal.is-loading .logout-spinner {
        display: inline-block;
    }

    .logout-modal.is-loading .logout-confirm-icon {
        display: none;
    }

    .logout-modal.is-loading .logout-btn-cancel,
    .logout-modal.is-loading .logout-modal-x {
        opacity: 0.4;
        pointer-events: none;
    }

    .logout-modal.is-loading .logout-btn-confirm {
        pointer-events: none;
    }

    /* El ícono se pone rojo sólido y la flecha "sale" */
    .logout-modal.is-loading .logout-modal-icon {
        background: var(--color-danger);
        color: white;
    }

    .logout-modal.is-loading .logout-modal-icon i {
        animation: lmExit 0.5s ease-in forwards;
    }

    /* Cuando la flecha sale, aparece un spinner blanco en su lugar */
    .logout-icon-spinner {
        position: absolute;
        width: 22px;
        height: 22px;
        border: 2.5px solid rgba(255, 255, 255, 0.35);
        border-top-color: white;
        border-radius: 50%;
        opacity: 0;
    }

    .logout-modal.is-loading .logout-icon-spinner {
        animation: lmSpin 0.7s linear infinite, lmFadeIn 0.2s ease 0.4s forwards;
    }

    /* Barra de progreso en la orilla de arriba del pie */
    .logout-progress {
        position: absolute;
        top: -1px;
        left: 0;
        width: 100%;
        height: 3px;
        background: linear-gradient(90deg, #e04352 0%, #c82333 100%);
        transform: scaleX(0);
        transform-origin: left;
    }

    .logout-modal.is-loading .logout-progress {
        animation: lmProgress 0.9s cubic-bezier(0.4, 0, 0.2, 1) forwards;
    }

    /* Cambio de texto suave */
    .logout-modal-title.is-swapping,
    .logout-modal-text.is-swapping {
        animation: lmSwap 0.35s ease both;
    }

    @keyframes lmFadeUp {
        from { opacity: 0; transform: translateY(10px); }
        to { opacity: 1; transform: translateY(0); }
    }

    @keyframes lmRipple {
        0% { opacity: 0.7; transform: scale(1); }
        100% { opacity: 0; transform: scale(1.35); }
    }

    @keyframes lmNudge {
        0%, 60%, 100% { transform: translateX(0); }
        30% { transform: translateX(3px); }
    }

    @keyframes lmExit {
        0% { transform: translateX(0); opacity: 1; }
        45% { transform: translateX(-3px); opacity: 1; }
        100% { transform: translateX(24px); opacity: 0; }
    }

    @keyframes lmProgress {
        to { transform: scaleX(1); }
    }

    @keyframes lmSwap {
        0% { opacity: 0; transform: translateY(6px); }
        100% { opacity: 1; transform: translateY(0); }
    }

    @keyframes lmSpin {
        to { transform: rotate(360deg); }
    }

    @keyframes lmFadeIn {
        to { opacity: 1; }
    }

    /* Celular: botones a todo lo ancho, uno arriba del otro (salir primero) */
    @media (max-width: 480px) {
        .logout-modal-card {
            border-radius: 16px;
        }

        .logout-modal-body {
            padding: 22px 20px 18px;
        }

        .logout-modal-footer {
            display: grid;
            grid-template-columns: 1fr;
            gap: 8px;
            padding: 14px 20px 18px;
        }

        .logout-btn-confirm {
            order: -1;
        }

        .logout-modal-footer button {
            width: 100%;
            min-height: 48px;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .logout-modal,
        .logout-modal-card,
        .user-dropdown {
            transition: none !important;
        }

        .logout-modal *,
        .logout-modal *::before,
        .logout-modal *::after {
            animation: none !important;
        }

        .logout-modal .lm-step {
            opacity: 1;
            transform: none;
        }
    }

    /* ==========================================================================
       ANIMACIONES Y RESPONSIVE
     ========================================================================== */
    @keyframes pulse {
        0% { transform: scale(1); }
        50% { transform: scale(1.1); }
        100% { transform: scale(1); }
    }

    @media (max-width: 992px) {
        .profile-modal-content {
            flex-direction: column;
            max-height: 95vh;
            overflow-y: auto;
        }

        .profile-sidebar,
        .profile-main {
            width: 100%;
            padding: 30px;
        }

        .profile-sidebar {
            padding-bottom: 20px;
        }

        .profile-main {
            padding-top: 15px;
            overflow-y: visible;
            max-height: none;
        }

        .profile-stats {
            margin-top: 15px;
            padding-top: 15px;
            padding-bottom: 0;
        }

        .profile-modal-title {
            margin-top: 22px;
        }

        .profile-info-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 12px;
        }
    }

    @media (max-width: 768px) {
        .user-name,
        .user-caret { display: none; }
        .user-profile { padding: 4px 6px 4px 4px; }
        .user-dropdown {
            width: 90vw;
            max-width: 320px;
            right: 0;
        }
        .profile-modal { padding: 10px; }
        .profile-modal-container { width: 100%; }
        .profile-info-grid {
            grid-template-columns: 1fr;
            gap: 10px;
        }
    }

    @media (max-width: 480px) {
        .dropdown-header { padding: 16px; }
        .user-photo,
        .user-icon,
        .user-photo-status-container {
            width: 35px;
            height: 35px;
            font-size: 1rem;
        }
        .notification-icon {
            width: 40px;
            height: 40px;
        }
        .status-dot {
            width: 8px;
            height: 8px;
            border: 1px solid white;
        }
        .profile-sidebar,
        .profile-main {
            padding: 20px;
        }
    }
</style>

<div class="user-actions" data-gender="{{ $userGender }}">
    <div class="notification-icon" style="display: none;">
        <i class="fas fa-bell"></i>
        @if ($notificationCount > 0)
            <span class="notification-count">{{ $notificationCount }}</span>
        @endif
    </div>

    <div class="user-profile" id="userDropdownBtn" role="button" tabindex="0" aria-haspopup="true"
        aria-expanded="false" aria-controls="userDropdown" title="Mi cuenta">
        @auth
            <div class="user-photo-status-container">
                @if ($photoUrl)
                    <img src="{{ $photoUrl }}" alt="Foto de perfil" class="user-photo" onload="this.style.opacity='1'" />
                @else
                    <div class="user-icon">
                        <i class="fas fa-user"></i>
                    </div>
                @endif
                <span class="status-dot online"></span>
            </div>
            <div class="user-name">{{ Auth::user()->name }}</div>
        @else
            <div class="user-icon">
                <i class="fas fa-user"></i>
            </div>
            <div class="user-name">Usuario</div>
        @endauth
        <i class="fas fa-chevron-down user-caret" aria-hidden="true"></i>
    </div>

    <div class="user-dropdown" id="userDropdown">
        <div class="dropdown-header">
            @auth
                @if ($photoUrl)
                    <img src="{{ $photoUrl }}" alt="Foto de perfil" class="dropdown-photo" onload="this.style.opacity='1'" />
                @else
                    <div class="dropdown-icon">
                        <i class="fas fa-user-circle"></i>
                    </div>
                @endif
                <div class="dropdown-user-info">
                    <div class="dropdown-username">{{ $employee->full_name ?? Auth::user()->name }}</div>
                    <div class="dropdown-email">{{ $emailValue }}</div>
                </div>
            @else
                <div class="dropdown-icon">
                    <i class="fas fa-user-circle"></i>
                </div>
                <div class="dropdown-user-info">
                    <div class="dropdown-username">Usuario</div>
                    <div class="dropdown-email">No autenticado</div>
                </div>
            @endauth
        </div>

        <div class="dropdown-menu-list">
            <button type="button" class="dropdown-item" id="profileBtn">
                <span class="dropdown-item-icon"><i class="fas fa-user"></i></span>
                <span class="dropdown-item-text">Mi perfil</span>
                <i class="fas fa-chevron-right dropdown-item-arrow" aria-hidden="true"></i>
            </button>

            <div class="dropdown-divider"></div>

            <button type="button" class="dropdown-item logout" id="logoutBtn">
                <span class="dropdown-item-icon"><i class="fas fa-sign-out-alt"></i></span>
                <span class="dropdown-item-text">Cerrar sesión</span>
                <i class="fas fa-chevron-right dropdown-item-arrow" aria-hidden="true"></i>
            </button>
        </div>

        {{-- El formulario real: se envía al confirmar en el modal --}}
        <form id="logoutForm" action="{{ route('logout') }}" method="POST" class="logout-form">
            @csrf
        </form>
    </div>
</div>

{{-- MODAL DE CERRAR SESIÓN --}}
<div class="logout-modal" id="logoutModal" role="dialog" aria-modal="true" aria-hidden="true"
    aria-labelledby="logoutModalTitle" aria-describedby="logoutModalText">
    <div class="logout-modal-backdrop" data-logout-close></div>
    <div class="logout-modal-card">
        <button type="button" class="logout-modal-x" data-logout-close aria-label="Cerrar">
            <i class="fas fa-times"></i>
        </button>

        <div class="logout-modal-body">
            <div class="logout-modal-icon lm-step lm-step-1">
                <i class="fas fa-sign-out-alt"></i>
                <span class="logout-icon-spinner" aria-hidden="true"></span>
            </div>
            <h3 class="logout-modal-title lm-step lm-step-2" id="logoutModalTitle">
                ¿Cerrar sesión{{ $firstName ? ', ' . $firstName : '' }}?
            </h3>
            <p class="logout-modal-text lm-step lm-step-3" id="logoutModalText">
                Se cerrará tu sesión en este equipo y tendrás que volver a ingresar con tu usuario y contraseña.
            </p>
        </div>

        <div class="logout-modal-footer logout-modal-actions lm-step lm-step-4">
            <span class="logout-progress" aria-hidden="true"></span>
            <button type="button" class="logout-btn-cancel" data-logout-close>Cancelar</button>
            <button type="button" class="logout-btn-confirm" id="logoutConfirm">
                <span class="logout-spinner" aria-hidden="true"></span>
                <i class="fas fa-sign-out-alt logout-confirm-icon" aria-hidden="true"></i>
                <span class="logout-confirm-label">Cerrar sesión</span>
            </button>
        </div>
    </div>
</div>

<div class="profile-modal" id="profileModal" style="display: none !important;">
    <div class="profile-modal-backdrop"></div>
    <div class="profile-modal-container">
        <div class="profile-modal-content">
            <button class="profile-modal-close" id="profileModalClose">
                <i class="fas fa-times"></i>
            </button>

            @auth
                @if ($employee)
                    <div class="profile-sidebar">
                        <div class="company-header">
                            <img src="{{ asset($companyLogoPath) }}" alt="Logo de {{ $companyName }}" class="company-logo">
                            <div class="company-name">{{ $companyName }}</div>
                        </div>
                        <h2 class="sidebar-title">Información del Empleado</h2>

                        <div class="profile-photo-container" id="profilePhotoContainer">
                            @if ($photoUrl)
                                <img src="{{ $photoUrl }}" alt="Foto de perfil" class="profile-photo-large" id="profilePhoto" onload="this.style.opacity='1'" />
                            @else
                                <div class="profile-photo-large profile-photo-placeholder">
                                    <i class="fas fa-user"></i>
                                </div>
                            @endif
                            <div class="profile-photo-zoom">
                                <i class="fas fa-search-plus"></i>
                            </div>
                        </div>

                        <div class="profile-name-large">{{ $employee->full_name ?? Auth::user()->name }}</div>

                        @if ($employee->job_title)
                            <div class="profile-position">{{ $employee->job_title }}</div>
                        @endif

                        @if ($areaName || $departmentName)
                            <div class="profile-department" style="display: flex; align-items: center; justify-content: center; gap: 8px;">
                                @if($areaName)
                                    <span><i class="fas fa-building" style="margin-right: 4px;"></i> {{ $areaName }}</span>
                                @endif

                                @if($areaName && $departmentName)
                                    <span style="opacity: 0.5;">|</span>
                                @endif

                                @if($departmentName)
                                    <span><i class="fas fa-sitemap" style="margin-right: 4px; font-size: 0.9em;"></i> {{ $departmentName }}</span>
                                @endif
                            </div>
                        @endif

                        <div class="profile-stats">
                            <div class="profile-stat">
                                <div class="profile-stat-value">
                                    {{ $employee->employee_number ?? '-' }}
                                </div>
                                <div class="profile-stat-label">ID Empleado</div>
                            </div>
                            <div class="profile-stat">
                                <div class="profile-stat-value">
                                    {{ $employee->hire_date ? \Carbon\Carbon::parse($employee->hire_date)->format('Y') : '-' }}
                                </div>
                                <div class="profile-stat-label">Año Ingreso</div>
                            </div>
                        </div>
                    </div>

                    <div class="profile-main">
                        <h2 class="profile-modal-title">
                            <span class="profile-title-icon"><i class="fas fa-user-tie"></i></span>
                            Detalles laborales
                        </h2>

                        <div class="profile-info-grid">
                            <div class="profile-info-item full-width">
                                <span class="profile-info-icon"><i class="{{ $emailIcon }}"></i></span>
                                <div class="profile-info-body">
                                    <div class="profile-info-label">{{ $emailLabel }}</div>
                                    <div class="profile-info-value {{ $emailValue == 'No disponible' ? 'empty' : '' }}" title="{{ $emailValue }}">{{ $emailValue }}</div>
                                </div>
                            </div>

                            <div class="profile-info-item">
                                <span class="profile-info-icon"><i class="fas fa-phone"></i></span>
                                <div class="profile-info-body">
                                    <div class="profile-info-label">Teléfono</div>
                                    <div class="profile-info-value {{ !$employee->phone ? 'empty' : '' }}">{{ $employee->phone ?? 'No disponible' }}</div>
                                </div>
                            </div>

                            <div class="profile-info-item">
                                <span class="profile-info-icon"><i class="fas fa-id-badge"></i></span>
                                <div class="profile-info-body">
                                    <div class="profile-info-label">Número de empleado</div>
                                    <div class="profile-info-value {{ !$employee->employee_number ? 'empty' : '' }}">{{ $employee->employee_number ?? 'No disponible' }}</div>
                                </div>
                            </div>

                            <div class="profile-info-item">
                                <span class="profile-info-icon"><i class="fas fa-calendar-alt"></i></span>
                                <div class="profile-info-body">
                                    <div class="profile-info-label">Fecha de contratación</div>
                                    <div class="profile-info-value {{ !$employee->hire_date ? 'empty' : '' }}">{{ $hireDateFormatted }}</div>
                                </div>
                            </div>

                            <div class="profile-info-item">
                                <span class="profile-info-icon"><i class="fas fa-briefcase"></i></span>
                                <div class="profile-info-body">
                                    <div class="profile-info-label">Estado laboral</div>
                                    <div class="profile-info-value">
                                        <span class="profile-status {{ $employmentStatusFormatted === 'Activo' ? 'is-active' : '' }}">
                                            <span class="profile-status-dot"></span>
                                            {{ $employmentStatusFormatted }}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <h2 class="profile-modal-title">
                            <span class="profile-title-icon"><i class="fas fa-info-circle"></i></span>
                            Información personal
                        </h2>

                        <div class="profile-info-grid">
                            <div class="profile-info-item">
                                <span class="profile-info-icon"><i class="fas fa-venus-mars"></i></span>
                                <div class="profile-info-body">
                                    <div class="profile-info-label">Género</div>
                                    <div class="profile-info-value {{ !$employee->gender ? 'empty' : '' }}">{{ $employee->gender ?? 'No disponible' }}</div>
                                </div>
                            </div>

                            <div class="profile-info-item">
                                <span class="profile-info-icon"><i class="fas fa-birthday-cake"></i></span>
                                <div class="profile-info-body">
                                    <div class="profile-info-label">Fecha de nacimiento</div>
                                    <div class="profile-info-value {{ !$employee->birth_date ? 'empty' : '' }}">{{ $birthDateFormatted }}</div>
                                </div>
                            </div>

                            <div class="profile-info-item full-width">
                                <span class="profile-info-icon"><i class="fas fa-globe-americas"></i></span>
                                <div class="profile-info-body">
                                    <div class="profile-info-label">Nacionalidad</div>
                                    <div class="profile-info-value {{ !$employee->nationality ? 'empty' : '' }}">{{ $employee->nationality ?? 'No disponible' }}</div>
                                </div>
                            </div>
                        </div>
                    </div>
                @else
                    <div class="profile-sidebar profile-sidebar-placeholder">
                        <div class="company-header">
                            <img src="{{ asset($companyLogoPath) }}" alt="Logo de {{ $companyName }}" class="company-logo">
                            <div class="company-name">{{ $companyName }}</div>
                        </div>
                        <h2 class="sidebar-title">Información del Empleado</h2>
                        <div class="profile-photo-large profile-photo-placeholder">
                            <i class="fas fa-user"></i>
                        </div>
                        <div class="profile-name-large">{{ Auth::user()->name }}</div>
                        <div class="profile-position">Usuario</div>
                    </div>
                    <div class="profile-main profile-main-placeholder">
                        <div class="info-placeholder">
                            <i class="fas fa-exclamation-circle"></i>
                            <p>No hay información detallada de empleado disponible.</p>
                        </div>
                    </div>
                @endif
            @else
                <div class="profile-sidebar profile-sidebar-placeholder">
                    <div class="company-header">
                        <img src="{{ asset($companyLogoPath) }}" alt="Logo de {{ $companyName }}" class="company-logo">
                        <div class="company-name">{{ $companyName }}</div>
                    </div>
                    <h2 class="sidebar-title">Información del Empleado</h2>
                    <div class="profile-photo-large profile-photo-placeholder">
                        <i class="fas fa-user"></i>
                    </div>
                    <div class="profile-name-large">Usuario</div>
                    <div class="profile-position">No autenticado</div>
                </div>
                <div class="profile-main profile-main-placeholder">
                    <div class="info-placeholder">
                        <i class="fas fa-exclamation-triangle"></i>
                        <p>Debe iniciar sesión para ver los detalles del perfil.</p>
                    </div>
                </div>
            @endauth
        </div>
    </div>
</div>

<div class="photo-modal" id="photoModal" style="display: none !important;">
    <div class="photo-modal-backdrop"></div>
    <div class="photo-modal-container">
        <div class="photo-modal-content">
            <button class="photo-modal-close" id="photoModalClose">
                <i class="fas fa-times"></i>
            </button>
            @auth
                @if ($photoUrl)
                    <img src="{{ $photoUrl }}" alt="Foto de perfil ampliada" class="photo-modal-img" onload="this.style.opacity='1'" />
                @endif
            @endauth
        </div>
    </div>
</div>

<script>
    document.addEventListener('DOMContentLoaded', function() {
        const userDropdownBtn = document.getElementById('userDropdownBtn');
        const userDropdown = document.getElementById('userDropdown');
        const profileBtn = document.getElementById('profileBtn');
        const profileModal = document.getElementById('profileModal');
        const profileModalClose = document.getElementById('profileModalClose');
        const profilePhotoContainer = document.getElementById('profilePhotoContainer');
        const photoModal = document.getElementById('photoModal');
        const photoModalClose = document.getElementById('photoModalClose');
        const logoutModalEl = document.getElementById('logoutModal');

        // Los modales se mueven al <body>: así quedan encima de todo y el fondo
        // oscuro cubre la página completa (dentro del header quedaban "atrapados")
        [profileModal, photoModal, logoutModalEl].forEach((m) => {
            if (m && m.parentElement !== document.body) document.body.appendChild(m);
        });

        // LÓGICA DE GÉNERO DINÁMICO
        const userActions = document.querySelector('.user-actions');
        const gender = userActions ? userActions.getAttribute('data-gender') : null;

        if (profileModal && gender === 'female') {
            profileModal.classList.add('theme-female');
        }

        // DROPDOWN
        function setDropdown(open) {
            if (!userDropdown || !userDropdownBtn) return;
            userDropdown.classList.toggle('active', open);
            userDropdownBtn.setAttribute('aria-expanded', String(open));
        }

        if (userDropdownBtn && userDropdown) {
            userDropdownBtn.addEventListener('click', function(e) {
                e.stopPropagation();
                setDropdown(!userDropdown.classList.contains('active'));
            });

            // Con teclado: Enter o Espacio abren el menú
            userDropdownBtn.addEventListener('keydown', function(e) {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setDropdown(!userDropdown.classList.contains('active'));
                }
            });

            document.addEventListener('click', function(e) {
                if (!userDropdown.contains(e.target) && !userDropdownBtn.contains(e.target)) {
                    setDropdown(false);
                }
            });

            document.addEventListener('keydown', function(e) {
                if (e.key === 'Escape' && userDropdown.classList.contains('active')) {
                    setDropdown(false);
                }
            });
        }

        // CERRAR SESIÓN (modal propio, con los colores del home)
        const logoutForm = document.getElementById('logoutForm');
        const logoutBtn = document.getElementById('logoutBtn');
        const logoutModal = document.getElementById('logoutModal');
        const logoutConfirm = document.getElementById('logoutConfirm');

        let logoutCloseTimer;

        function openLogoutModal() {
            if (!logoutModal) return;
            setDropdown(false);
            clearTimeout(logoutCloseTimer);
            logoutModal.classList.remove('is-closing');
            logoutModal.classList.add('active');
            logoutModal.setAttribute('aria-hidden', 'false');
            document.body.style.overflow = 'hidden';
            // El foco va a "Cancelar" para que un Enter accidental no cierre la sesión
            setTimeout(() => logoutModal.querySelector('.logout-btn-cancel')?.focus(), 80);
        }

        function closeLogoutModal() {
            if (!logoutModal || !logoutModal.classList.contains('active')) return;
            if (logoutModal.classList.contains('is-loading')) return;
            // Animación de salida y luego se oculta
            logoutModal.classList.add('is-closing');
            logoutModal.setAttribute('aria-hidden', 'true');
            logoutCloseTimer = setTimeout(() => {
                logoutModal.classList.remove('active', 'is-closing');
                document.body.style.overflow = '';
            }, 230);
            userDropdownBtn?.focus();
        }

        function swapText(el, text) {
            el.classList.remove('is-swapping');
            void el.offsetWidth; // reinicia la animación
            el.textContent = text;
            el.classList.add('is-swapping');
        }

        function confirmLogout() {
            if (!logoutModal || !logoutForm || logoutModal.classList.contains('is-loading')) return;
            logoutModal.classList.add('is-loading');
            swapText(logoutModal.querySelector('.logout-modal-title'), 'Cerrando sesión...');
            swapText(logoutModal.querySelector('.logout-modal-text'), 'Un momento, por favor.');
            logoutModal.querySelector('.logout-confirm-label').textContent = 'Cerrando...';
            // Espera a que termine la barra de progreso y envía el formulario
            setTimeout(() => logoutForm.submit(), 900);
        }

        logoutBtn?.addEventListener('click', openLogoutModal);
        logoutConfirm?.addEventListener('click', confirmLogout);
        logoutModal?.querySelectorAll('[data-logout-close]').forEach(el => el.addEventListener('click', closeLogoutModal));

        // Escape cierra y Tab no se sale del modal
        document.addEventListener('keydown', function(e) {
            if (!logoutModal || !logoutModal.classList.contains('active')) return;
            if (e.key === 'Escape') {
                closeLogoutModal();
                return;
            }
            if (e.key === 'Tab') {
                const buttons = [...logoutModal.querySelectorAll('.logout-modal-x, .logout-modal-actions button')];
                const first = buttons[0];
                const last = buttons[buttons.length - 1];
                if (e.shiftKey && document.activeElement === first) {
                    e.preventDefault();
                    last.focus();
                } else if (!e.shiftKey && document.activeElement === last) {
                    e.preventDefault();
                    first.focus();
                }
            }
        });

        // Si regresan con "Atrás" después de cerrar sesión, el modal no se queda cargando
        window.addEventListener('pageshow', function(e) {
            if (e.persisted && logoutModal) {
                logoutModal.classList.remove('is-loading', 'active', 'is-closing');
                logoutModal.setAttribute('aria-hidden', 'true');
                document.body.style.overflow = '';
            }
        });

        function openProfileModal() {
            setDropdown(false);
            if (profileModal) {
                profileModal.style.display = '';
                profileModal.classList.add('active');
                document.body.style.overflow = 'hidden';
            }
        }

        if (profileBtn) {
            profileBtn.addEventListener('click', openProfileModal);
        }

        function closeProfileModal() {
            if (profileModal) {
                profileModal.classList.remove('active');
                document.body.style.overflow = '';
                setTimeout(() => {
                    if (!profileModal.classList.contains('active')) {
                        profileModal.style.display = 'none';
                    }
                }, 300);
            }
        }

        if (profileModalClose) {
            profileModalClose.addEventListener('click', closeProfileModal);
        }

        const profileModalBackdrop = profileModal ? profileModal.querySelector('.profile-modal-backdrop') : null;
        if (profileModalBackdrop) {
            profileModalBackdrop.addEventListener('click', closeProfileModal);
        }

        document.addEventListener('keydown', function(e) {
            if (e.key === 'Escape' && profileModal && profileModal.classList.contains('active')) {
                closeProfileModal();
            }
        });

        // Modal de foto
        if (profilePhotoContainer) {
            const profilePhoto = document.getElementById('profilePhoto');
            if (profilePhoto) {
                profilePhotoContainer.addEventListener('click', function() {
                    if (profilePhoto.src) {
                        if (photoModal) {
                            photoModal.style.display = '';
                            photoModal.classList.add('active');
                            document.body.style.overflow = 'hidden';
                        }
                    }
                });
            }
        }

        function closePhotoModal() {
            if (photoModal) {
                photoModal.classList.remove('active');
                setTimeout(() => {
                    if (!photoModal.classList.contains('active')) {
                        photoModal.style.display = 'none';
                    }
                }, 300);

                if (profileModal && !profileModal.classList.contains('active')) {
                    document.body.style.overflow = '';
                } else if (!profileModal) {
                    document.body.style.overflow = '';
                }
            }
        }

        if (photoModalClose) {
            photoModalClose.addEventListener('click', closePhotoModal);
        }

        const photoModalBackdrop = photoModal ? photoModal.querySelector('.photo-modal-backdrop') : null;
        if (photoModalBackdrop) {
            photoModalBackdrop.addEventListener('click', closePhotoModal);
        }

        document.addEventListener('keydown', function(e) {
            if (e.key === 'Escape' && photoModal && photoModal.classList.contains('active')) {
                closePhotoModal();
            }
        });

        const images = document.querySelectorAll('img');
        images.forEach(img => {
            if (img.complete) {
                img.style.opacity = '1';
            }
        });
    });

    window.closeModals = function() {
        document.querySelectorAll('.profile-modal, .photo-modal, .user-dropdown, .logout-modal').forEach(modal => {
            modal.classList.remove('active');
            if (modal.id === 'profileModal' || modal.id === 'photoModal') {
                modal.style.display = 'none';
            }
        });
        document.body.style.overflow = '';
    };
</script>
