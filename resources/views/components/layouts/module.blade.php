{{--
|--------------------------------------------------------------------------
| Layout padre único para los módulos de VesCore
| Ubicación: resources/views/components/layouts/module.blade.php
| CSS:       public/assets/css/layouts/module.css
| JS:        public/assets/js/layouts/module.js
|--------------------------------------------------------------------------
| El index.blade.php de cada módulo define:
|   En un bloque PHP arriba:
|     $moduleTitle → título de la pestaña
|     $moduleBase  → ruta base del módulo, ej. 'systems/user-management'
|     $moduleTheme → colores del :root del módulo (mismos nombres que
|                    module.css, sin el "--"). El que no pongas se queda
|                    con el color Vinco por defecto.
|     $moduleNav   → links del nav: route, label, icon y opcional default
--}}
@php
    $moduleTitle = $moduleTitle ?? 'VesCore - Vinco Energy Services';
    $moduleBase = trim($moduleBase ?? '', '/');
    $moduleTheme = $moduleTheme ?? [];
    $moduleNav = $moduleNav ?? [];

    // Colores del módulo como estilo en línea de <html>, ej. "--primary-dark: #152845; ..."
    // Así sobrescriben el :root de module.css sin poner un <style> en el head
    $moduleThemeStyle = collect($moduleTheme)
        ->map(fn ($value, $var) => "--{$var}: {$value}")
        ->implode('; ');

    // Link activo calculado en servidor: gana la ruta más específica
    $activeIndex = null;
    $bestLength = -1;

    foreach ($moduleNav as $i => $item) {
        $path = trim($moduleBase . '/' . trim($item['route'] ?? '', '/'), '/');
        $moduleNav[$i]['url'] = url($path);

        if ((request()->is($path) || request()->is($path . '/*')) && strlen($path) > $bestLength) {
            $activeIndex = $i;
            $bestLength = strlen($path);
        }
    }

    // Rutas del nav en orden (el script del head las usa para saber la dirección de la transición)
    $moduleNavPaths = collect($moduleNav)
        ->map(fn ($item) => rtrim(parse_url($item['url'], PHP_URL_PATH) ?: '/', '/'))
        ->values()
        ->all();

    // Si estás en la raíz del módulo, se marca el ítem 'default'
    if ($activeIndex === null && $moduleBase !== '' && request()->is($moduleBase)) {
        foreach ($moduleNav as $i => $item) {
            if (!empty($item['default'])) {
                $activeIndex = $i;
                break;
            }
        }
    }
@endphp
<!DOCTYPE html>
<html lang="es" style="{{ $moduleThemeStyle }}">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
    <title>{{ $moduleTitle }}</title>
    <link rel="shortcut icon" href="{{ asset('favicon.png') }}" type="image/x-icon">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    {{-- La primera pintura espera a que exista el contenido: así la transición lo encuentra --}}
    <link rel="expect" href="#main-content" blocking="render">

    {{-- Control de sesión (sessionTimer.js): duración y URLs que usa --}}
    <meta name="session-lifetime" content="{{ config('session.lifetime') }}">
    <meta name="login-url" content="{{ route('login') }}">
    <meta name="session-ping-url" content="{{ route('session.ping') }}">
    <meta name="session-end-url" content="{{ route('session.end') }}">

    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600;700;800;900&display=swap">
    <link href="https://unpkg.com/boxicons@2.1.4/css/boxicons.min.css" rel="stylesheet">
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/sweetalert2@11/dist/sweetalert2.min.css">
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/flatpickr/dist/flatpickr.min.css">
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/select2@4.1.0-rc.0/dist/css/select2.min.css">

    {{-- CSS del layout padre (trae los colores Vinco por defecto) --}}
    <link href="{{ asset('assets/css/layouts/module.css') }}" rel="stylesheet">

    {{-- CSS de cada vista hija --}}
    @stack('styles')

    {{-- Va después de los CSS: así el navegador lee a tiempo la transición --}}
    <script>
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

        // Dirección de la transición entre vistas del módulo:
        // si vas a una pestaña que está a la derecha en el nav, el contenido entra
        // desde la derecha (vc-forward); si está a la izquierda, desde la izquierda.
        (() => {
            const NAV = @json($moduleNavPaths);

            const navIndex = (url) => {
                try {
                    const path = new URL(url).pathname.replace(/\/+$/, '');
                    let best = -1;
                    let bestLength = -1;
                    NAV.forEach((navPath, i) => {
                        if ((path === navPath || path.startsWith(navPath + '/')) && navPath.length > bestLength) {
                            best = i;
                            bestLength = navPath.length;
                        }
                    });
                    return best;
                } catch (err) {
                    return -1;
                }
            };

            window.addEventListener('pagereveal', (e) => {
                const vt = e.viewTransition;
                const activation = window.navigation && window.navigation.activation;
                if (!vt || !vt.types || !activation || !activation.from || !activation.entry) return;

                const from = navIndex(activation.from.url);
                const to = navIndex(activation.entry.url);
                if (from >= 0 && to >= 0 && from !== to) {
                    vt.types.add(to > from ? 'vc-forward' : 'vc-backward');
                }
            });
        })();
    </script>
</head>

<body>
    <header class="header-main">
        <div class="logo-container">
            <a href="{{ route('home') }}" class="logo-wrapper" aria-label="Volver al inicio"
                data-tooltip="Volver al inicio">
                {{-- Flecha de regreso: en escritorio aparece al pasar el mouse, en móvil siempre --}}
                <span class="logo-back" aria-hidden="true"><i class="fas fa-arrow-left"></i></span>
                <span class="logo-img">
                    <img src="{{ asset('assets/img/logovinco1.png') }}" alt="Vinco Energy" class="logo-full">
                    {{-- Logo pequeño para pantallas pequeñas (el mismo del menú contraído del home) --}}
                    <img src="{{ asset('assets/img/logo.png') }}" alt="Vinco Energy" class="logo-mini">
                </span>
            </a>
        </div>

        <nav class="nav-main" aria-label="Menú del módulo">
            @foreach ($moduleNav as $i => $item)
                <a href="{{ $item['url'] }}" class="nav-link {{ $i === $activeIndex ? 'active' : '' }}"
                    title="{{ $item['label'] }}" aria-label="{{ $item['label'] }}"
                    @if ($i === $activeIndex) aria-current="page" @endif>
                    <span class="nav-link-bg" aria-hidden="true"></span>
                    <i class="fas {{ $item['icon'] ?? 'fa-circle' }}"></i> {{ $item['label'] }}
                </a>
            @endforeach
        </nav>

        @include('components.layouts._user-profile')
    </header>

    <main class="main-container" id="main-content">
        @yield('content')
    </main>

    {{-- Modales de las vistas hijas (fuera del main para que cubran toda la pantalla) --}}
    @yield('modals')

    <footer class="footer-main">
        <p>
            Vinco Energy © <span id="current-year">{{ now()->year }}</span> | Todos los derechos reservados
        </p>
    </footer>

    {{-- jQuery va primero: Select2 lo necesita --}}
    <script src="https://code.jquery.com/jquery-3.7.1.min.js"></script>
    <script src="https://cdn.jsdelivr.net/npm/sweetalert2@11"></script>
    <script src="https://cdn.jsdelivr.net/npm/flatpickr"></script>
    <script src="https://cdn.jsdelivr.net/npm/flatpickr/dist/l10n/es.js"></script>
    <script src="https://cdn.jsdelivr.net/npm/select2@4.1.0-rc.0/dist/js/select2.min.js"></script>
    <script src="{{ asset('assets/js/sessionTimer.js') }}"></script>

    @if (session('swal'))
        <script>
            document.addEventListener('DOMContentLoaded', function() {
                Swal.fire({
                    icon: @json(session('swal')['icon'] ?? 'info'),
                    title: @json(session('swal')['title'] ?? ''),
                    text: @json(session('swal')['text'] ?? ''),
                    timer: {{ (int) (session('swal')['timer'] ?? 4000) }},
                    showConfirmButton: false,
                    toast: true,
                    position: 'top-end',
                });
            });
        </script>
    @endif

    {{-- JS del layout padre --}}
    <script src="{{ asset('assets/js/layouts/module.js') }}"></script>

    {{-- JS de cada vista hija --}}
    @stack('scripts')

    {{-- Precarga: al dejar el mouse 200 ms sobre un link del nav o el logo, el navegador
         descarga esa página por adelantado y al dar clic abre casi al instante.
         Solo esos links y solo con intención real (mouse encima o dedo presionando). --}}
    <script type="speculationrules">
        {
            "prefetch": [{
                "where": { "selector_matches": ".header-main .nav-link[href], .header-main .logo-wrapper[href]" },
                "eagerness": "moderate"
            }]
        }
    </script>
</body>

</html>
