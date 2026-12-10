<!DOCTYPE html>
<html lang="es">

<head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Vinco - Iniciando...</title>
    <link rel="shortcut icon" href="{{ asset('favicon.png') }}" type="image/x-icon">

    <link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@300;400;500;600;700&display=swap" rel="stylesheet">
    <style>
        /* Misma paleta y nombres que home.css */
        :root {
            /* ── TONOS PRINCIPALES (Azul marino predominante) ── */
            --primary-darker: #111c42;                      /* Más oscuro que #1a2a5f (hovers profundos) */
            --primary-dark: #1a2a5f;                        /* Azul oscuro (títulos, textos principales) */
            --primary-mid: #2c4285;                         /* Azul medio (botones, iconos activos) */
            --primary-bright: #3b57bd;                      /* Azul claro (focus, resaltados) */
            --primary-light: #f4f7fe;                       /* Fondo claro */

            /* ── TONOS SECUNDARIOS (Naranja institucional) ── */
            --secondary-dark: #b4641b;                      /* Naranja oscuro */
            --secondary-medium: #d67e29;                    /* Naranja principal */
            --secondary-light: #e59a50;                     /* Naranja claro */
            --secondary-lighter: #f9ecdf;                   /* Naranja muy claro */

            /* ── SUPERFICIES Y BORDES ── */
            --surface: #ffffff;                             /* Blanco */
            --surface-alt: #f4f7fe;                         /* Fondos alternos e inputs */
            --surface-muted: #e2e8f0;                       /* Bordes y divisores */
            --surface-dark: #1a2a5f;                        /* Superficies oscuras */
        }

        * { margin: 0; padding: 0; box-sizing: border-box; }

        body, html {
            height: 100%;
            width: 100%;
            font-family: 'Montserrat', sans-serif;
            overflow: hidden;
            background-color: var(--surface);
        }

        /* === FONDO CON TEXTURA SUTIL === */
        .splash-wrapper {
            width: 100%;
            height: 100%;
            display: flex;
            flex-direction: column;
            justify-content: center;
            align-items: center;
            background-color: var(--surface);
            position: relative;
        }

        /* Círculos decorativos de fondo */
        .bg-circle {
            position: absolute;
            border-radius: 50%;
            pointer-events: none;
        }

        .bg-circle-1 {
            width: 500px;
            height: 500px;
            top: -180px;
            right: -160px;
            background: radial-gradient(circle, rgba(51, 76, 149, 0.07) 0%, transparent 70%);
        }

        .bg-circle-2 {
            width: 400px;
            height: 400px;
            bottom: -140px;
            left: -120px;
            background: radial-gradient(circle, rgba(26, 42, 95, 0.06) 0%, transparent 70%);
        }

        .bg-circle-3 {
            width: 180px;
            height: 180px;
            top: 20%;
            left: 10%;
            background: radial-gradient(circle, rgba(91, 127, 212, 0.05) 0%, transparent 70%);
        }

        /* === LÍNEA DECORATIVA SUPERIOR === */
        .top-accent {
            position: absolute;
            top: 0;
            left: 0;
            width: 100%;
            height: 3px;
            background: linear-gradient(90deg, transparent 0%, var(--primary-mid) 30%, var(--primary-bright) 60%, transparent 100%);
            opacity: 0;
        }

        /* === LOGO === */
        .logo-container {
            margin-bottom: 52px;
            opacity: 0;
            transform: translateY(30px) scale(0.9);
            position: relative;
        }

        /* Halo sutil detrás del logo */
        .logo-container::before {
            content: '';
            position: absolute;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            width: 260px;
            height: 90px;
            background: radial-gradient(ellipse, rgba(51, 76, 149, 0.08) 0%, transparent 70%);
            border-radius: 50%;
            pointer-events: none;
        }

        .logo-img {
            width: 220px;
            height: auto;
            display: block;
            position: relative;
            z-index: 1;
        }

        /* === LOADER === */
        .loader-wrapper {
            width: 360px;
            text-align: center;
            opacity: 0;
            transform: translateY(20px);
        }

        /* === BARRA DE PROGRESO === */
        .progress-track {
            width: 100%;
            height: 6px;
            background-color: #e8edf8;
            border-radius: 10px;
            overflow: hidden;
            position: relative;
            margin-bottom: 22px;
            box-shadow: inset 0 1px 3px rgba(26, 42, 95, 0.08);
        }

        .progress-fill {
            height: 100%;
            width: 0%;
            /* Solo azules: del azul oscuro al azul claro/brillante */
            background: linear-gradient(
                90deg,
                var(--primary-dark) 0%,
                var(--primary-mid) 40%,
                var(--primary-bright) 75%,
                #7fa4f2 100%
            );
            border-radius: 10px;
            position: relative;
        }

        /* Shimmer animado sobre la barra */
        .progress-fill::after {
            content: '';
            position: absolute;
            top: 0; left: 0; bottom: 0; right: 0;
            background: linear-gradient(
                90deg,
                transparent 0%,
                rgba(255, 255, 255, 0.45) 50%,
                transparent 100%
            );
            transform: translateX(-100%);
            animation: shimmer 1.8s infinite;
        }

        /* Punto luminoso al final de la barra */
        .progress-fill::before {
            content: '';
            position: absolute;
            top: 50%;
            right: 0;
            transform: translateY(-50%);
            width: 10px;
            height: 10px;
            border-radius: 50%;
            background: #7fa4f2;
            box-shadow: 0 0 8px 3px rgba(127, 164, 242, 0.6);
            opacity: 0;
            transition: opacity 0.3s ease;
        }

        .progress-fill.active::before {
            opacity: 1;
        }

        @keyframes shimmer { 100% { transform: translateX(100%); } }

        /* === TEXTOS === */
        .text-container {
            height: 54px;
        }

        .status-text {
            font-size: 16px;
            font-weight: 700;
            color: var(--primary-dark);
            margin-bottom: 6px;
            display: block;
            letter-spacing: -0.2px;
        }

        .sub-status {
            font-size: 12px;
            color: #64748b;
            font-weight: 500;
            letter-spacing: 0.3px;
            display: block;
        }

        /* === PUNTOS INDICADORES === */
        .dots-row {
            display: flex;
            justify-content: center;
            gap: 6px;
            margin-top: 28px;
            opacity: 0;
        }

        .dot {
            width: 5px;
            height: 5px;
            border-radius: 50%;
            background-color: #e8edf8;
            transition: background-color 0.4s ease, transform 0.4s ease;
        }

        .dot.active {
            background-color: var(--primary-mid);
            transform: scale(1.3);
        }

        .dot.done {
            background-color: var(--primary-bright);
        }

        /* === FOOTER === */
        .splash-footer {
            position: absolute;
            bottom: 30px;
            font-size: 11px;
            font-weight: 600;
            color: #1a3b8a;
            letter-spacing: 1.5px;
            opacity: 0;
        }

        /* ==========================================================
           TRANSICIONES ENTRE PÁGINAS (login · splash · home · módulos)
           Este bloque va IGUAL en login.css, splash, home.css y module.css.
           Chrome/Edge 126+ y Safari 18.2+. En Firefox se navega normal.

           Nombres que "viajan" entre páginas:
             vc-logo        → logo (login → splash → home ↔ módulos)
             vc-header      → barra superior (home ↔ módulos)
             vc-sidebar     → menú lateral (solo home)
             vc-module-nav  → nav de los módulos (solo módulos)
           ========================================================== */
        @view-transition {
            navigation: auto;
        }

        /* Duración base de todo lo que viaja */
        ::view-transition-group(*) {
            animation-duration: 0.38s;
            animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
        }

        /* Contenido: la página vieja se va rápido y la nueva sube suave */
        ::view-transition-old(root) {
            animation: vc-fade-out 0.16s ease-in both;
        }

        ::view-transition-new(root) {
            animation: vc-fade-up 0.32s cubic-bezier(0.2, 0.7, 0.2, 1) 0.06s both;
        }

        /* Logo: viaja un poco más lento para que se note, sin deformarse */
        ::view-transition-group(vc-logo) {
            animation-duration: 0.55s;
        }

        ::view-transition-old(vc-logo),
        ::view-transition-new(vc-logo) {
            width: 100%;
            height: 100%;
            object-fit: contain;
        }

        /* Header: baja desde arriba si la página anterior no tenía (splash) */
        ::view-transition-new(vc-header):only-child {
            animation: vc-slide-down 0.42s cubic-bezier(0.2, 0.7, 0.2, 1) both;
        }

        ::view-transition-old(vc-header):only-child {
            animation: vc-fade-out 0.2s ease-in both;
        }

        /* Menú lateral del home: sale y entra por la izquierda */
        ::view-transition-old(vc-sidebar):only-child {
            animation: vc-slide-out-left 0.26s cubic-bezier(0.4, 0, 1, 1) both;
        }

        ::view-transition-new(vc-sidebar):only-child {
            animation: vc-slide-in-left 0.38s cubic-bezier(0.2, 0.7, 0.2, 1) both;
        }

        /* Nav de los módulos: aparece deslizándose desde el logo */
        ::view-transition-old(vc-module-nav):only-child {
            animation: vc-fade-out 0.14s ease-in both;
        }

        ::view-transition-new(vc-module-nav):only-child {
            animation: vc-nav-in 0.34s cubic-bezier(0.2, 0.7, 0.2, 1) 0.1s both;
        }

        @keyframes vc-fade-out {
            to { opacity: 0; }
        }

        @keyframes vc-fade-up {
            from { opacity: 0; transform: translateY(10px); }
        }

        @keyframes vc-slide-down {
            from { transform: translateY(-100%); }
        }

        @keyframes vc-slide-out-left {
            to { transform: translateX(-100%); }
        }

        @keyframes vc-slide-in-left {
            from { transform: translateX(-100%); }
        }

        @keyframes vc-nav-in {
            from { opacity: 0; transform: translateX(-16px); }
        }

        /* Accesibilidad: sin animaciones si el usuario lo pide */
        @media (prefers-reduced-motion: reduce) {
            ::view-transition-group(*),
            ::view-transition-old(*),
            ::view-transition-new(*) {
                animation: none !important;
            }
        }

        /* --- Nombres de transición (solo splash) --- */
        .logo-img {
            view-transition-name: vc-logo;
        }

        /* Llegó desde el login con transición: el logo ya está en su lugar */
        .vt-arrived .logo-container {
            opacity: 1;
            transform: none;
        }
    </style>

    {{-- Los scripts van DESPUÉS de los estilos: así el navegador lee a tiempo la transición --}}
    <script src="https://code.jquery.com/jquery-3.6.4.min.js"></script>
    <script src="https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.2/gsap.min.js"></script>

    <script>
        // Si se llegó con transición desde el login, el logo ya viene "volando":
        // se muestra de inmediato en lugar de hacer su animación de entrada
        window.addEventListener('pagereveal', (e) => {
            if (e.viewTransition) document.documentElement.classList.add('vt-arrived');
        });

        // Si el navegador cancela una transición entre páginas, la página carga normal
        // sin animación: evitamos que ese aviso salga como error rojo en la consola
        window.addEventListener('unhandledrejection', (e) => {
            const r = e.reason;
            if (r && r.name === 'InvalidStateError' && /Transition was aborted/.test(r.message)) e.preventDefault();
        });
        ['pageswap', 'pagereveal'].forEach((type) => window.addEventListener(type, (e) => {
            const vt = e.viewTransition;
            if (vt) [vt.ready, vt.finished, vt.updateCallbackDone].forEach((p) => p && p.catch(() => {}));
        }));
    </script>
</head>

<body>
    <div class="splash-wrapper">

        <!-- Fondo decorativo -->
        <div class="bg-circle bg-circle-1"></div>
        <div class="bg-circle bg-circle-2"></div>
        <div class="bg-circle bg-circle-3"></div>
        <div class="top-accent"></div>

        <!-- Logo -->
        <div class="logo-container">
            <img src="{{ asset('assets/img/logovinco2.png') }}" alt="Vinco Energy" class="logo-img">
        </div>

        <!-- Loader -->
        <div class="loader-wrapper">
            <div class="progress-track">
                <div class="progress-fill"></div>
            </div>
            <div class="text-container">
                <span class="status-text" id="mainText">Iniciando sistema</span>
                <span class="sub-status" id="subText">Cargando configuraciones...</span>
            </div>

            <!-- Indicadores de paso -->
            <div class="dots-row" id="dotsRow">
                <div class="dot active" data-step="0"></div>
                <div class="dot" data-step="1"></div>
                <div class="dot" data-step="2"></div>
                <div class="dot" data-step="3"></div>
            </div>
        </div>

        <div class="splash-footer">Vinco Energy Services &copy; {{ date('Y') }}</div>
    </div>

    <script>
        $(document).ready(function () {
            const userName = @json(Auth::check() ? Auth::user()->name : 'Usuario');
            const homeRoute = @json(route('home'));

            const steps = [
                { main: "Iniciando sistema",       sub: "Cargando configuraciones..." },
                { main: "Verificando sesión",       sub: "Autenticación exitosa..." },
                { main: "Preparando módulos",       sub: "Cargando datos del panel..." },
                { main: "¡Listo!",                  sub: "Accediendo al panel principal" },
            ];

            // Activar punto luminoso al iniciar
            $(".progress-fill").addClass("active");

            const tl = gsap.timeline();

            // 1. Acento superior
            tl.to(".top-accent", {
                duration: 0.8,
                opacity: 1,
                ease: "power2.out"
            })

            // 2. Logo entra
            .to(".logo-container", {
                duration: 1,
                opacity: 1,
                y: 0,
                scale: 1,
                ease: "back.out(1.2)"
            }, "-=0.4")

            // 3. Loader entra
            .to(".loader-wrapper", {
                duration: 0.8,
                opacity: 1,
                y: 0,
                ease: "power3.out"
            }, "-=0.6")

            // 4. Dots aparecen
            .to("#dotsRow", {
                duration: 0.5,
                opacity: 1,
                ease: "power2.out"
            }, "-=0.3")

            // 5. Footer aparece
            .to(".splash-footer", {
                duration: 1,
                opacity: 1,
                ease: "power2.out"
            }, "-=0.4");

            // 6. Progreso de carga con cambios de texto
            let lastStep = -1;
            tl.to(".progress-fill", {
                duration: 2.4,
                width: "100%",
                ease: "power1.inOut",
                onUpdate: function () {
                    const p = this.progress();
                    let stepIndex = 0;
                    if (p >= 0.75) stepIndex = 3;
                    else if (p >= 0.5) stepIndex = 2;
                    else if (p >= 0.25) stepIndex = 1;

                    if (stepIndex !== lastStep) {
                        lastStep = stepIndex;

                        // Actualizar texto con fade
                        gsap.to(["#mainText", "#subText"], {
                            opacity: 0, y: -6, duration: 0.2,
                            onComplete: () => {
                                $("#mainText").text(steps[stepIndex].main);
                                $("#subText").text(steps[stepIndex].sub);
                                gsap.to(["#mainText", "#subText"], { opacity: 1, y: 0, duration: 0.3 });
                            }
                        });

                        // Actualizar dots
                        $(".dot").each(function (i) {
                            if (i < stepIndex) {
                                $(this).removeClass("active").addClass("done");
                            } else if (i === stepIndex) {
                                $(this).addClass("active").removeClass("done");
                            } else {
                                $(this).removeClass("active done");
                            }
                        });
                    }
                }
            });

            // 7. Saludo final
            tl.to(["#mainText", "#subText"], {
                duration: 0.3, y: -10, opacity: 0, ease: "power2.in",
                onComplete: () => {
                    $("#mainText").text("¡Bienvenido, " + userName + "!")
                                  .css("color", "var(--primary-mid)");
                    $("#subText").text("Accediendo al panel principal");
                }
            })
            .to(["#mainText", "#subText"], {
                duration: 0.5, y: 0, opacity: 1, ease: "back.out(1.5)"
            });

            // 8. Salida hacia home
            if ('CSSViewTransitionRule' in window) {
                // Con transición: todo se desvanece menos el logo,
                // que "vuela" al header del home
                tl.to([".top-accent", ".bg-circle", ".loader-wrapper", ".splash-footer"], {
                    duration: 0.45,
                    opacity: 0,
                    ease: "power2.in",
                    delay: 0.6,
                    onComplete: () => {
                        window.location.href = homeRoute;
                    }
                });
            } else {
                // Sin transición (Firefox): salida de siempre
                tl.to(".splash-wrapper", {
                    duration: 0.9,
                    opacity: 0,
                    scale: 1.04,
                    ease: "power2.inOut",
                    delay: 0.6,
                    onComplete: () => {
                        window.location.href = homeRoute;
                    }
                });
            }
        });
    </script>
</body>
</html>
