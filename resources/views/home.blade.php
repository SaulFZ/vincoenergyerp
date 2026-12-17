<!DOCTYPE html>
<html lang="es">

<head>
    <meta charset="UTF-8" />

    <link rel="shortcut icon" href="{{ asset('favicon.png') }}" type="image/x-icon">
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="csrf-token" content="{{ csrf_token() }}">

    {{-- Control de sesión (sessionTimer.js): duración y URLs que usa --}}
    <meta name="session-lifetime" content="{{ config('session.lifetime') }}">
    <meta name="login-url" content="{{ route('login') }}">
    <meta name="session-ping-url" content="{{ route('session.ping') }}">
    <meta name="session-end-url" content="{{ route('session.end') }}">

    <title>Vinco Energy Services</title>

    {{-- FontAwesome --}}
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css" />
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600;700&display=swap">

    {{-- CSS Principal: va antes de cualquier script para que el navegador lea a tiempo la transición --}}
    <link href="{{ asset('assets/css/home.css') }}" rel="stylesheet">
    @stack('styles')

    <script>
        // Aplica el estado del menú antes de pintar (evita parpadeo)
        try {
            if (localStorage.getItem('vh.sidebarMin') === '1' && window.innerWidth > 768) {
                document.documentElement.classList.add('sidebar-minimized');
            }
        } catch (e) {}

        // Si el navegador cancela una transición entre páginas, la página carga normal
        // sin animación: evitamos que ese aviso salga como error rojo en la consola
        window.addEventListener('unhandledrejection', (e) => {
            const r = e.reason;
            if (r && r.name === 'InvalidStateError' && /Transition was aborted/.test(r.message)) e.preventDefault();
        });
        ['pageswap', 'pagereveal'].forEach((type) => window.addEventListener(type, (e) => {
            const vt = e.viewTransition;
            if (vt)[vt.ready, vt.finished, vt.updateCallbackDone].forEach((p) => p && p.catch(() => {}));
        }));
    </script>

</head>

<body>
    <div class="dashboard">

        <div class="sidebar-overlay" id="sidebarOverlay"></div>

        {{-- HEADER --}}
        <header class="header">
            <div class="header-left">
                <button class="menu-toggle" id="menuToggle" type="button" aria-label="Abrir menú"
                    aria-controls="sidebar" aria-expanded="false">
                    <i class="fas fa-bars"></i>
                </button>
                {{-- El logo siempre regresa al inicio --}}
                <a href="{{ route('home') }}" class="brand-container" title="Ir al inicio" aria-label="Ir al inicio">
                    <img src="{{ asset('assets/img/logovinco1.png') }}" alt="Vinco Hub"
                        class="brand-logo brand-logo--full" />
                    <img src="{{ asset('assets/img/logo.png') }}" alt="Vinco Hub" class="brand-logo brand-logo--mini" />
                </a>
            </div>
            <div class="header-right">
                @include('components.layouts._user-profile')
            </div>
        </header>

        {{-- SIDEBAR --}}
        <aside class="sidebar" id="sidebar" aria-label="Menú principal">
            @php
                $userPermissions = Auth::check()
                    ? \App\Models\Systems\UserManagement\UserPermission::getUserPermissions(Auth::id())
                    : [];

                // Definición del menú: grupo => título, icono e ítems (key = permiso)
                $menu = [
                    'administration' => [
                        'title' => 'Administración',
                        'icon' => 'fa-building-columns',
                        'items' => [
                            [
                                'key' => 'expense-claims',
                                'route' => '/administration/expense-claims',
                                'label' => 'Reembolsos',
                                'icon' => 'fa-hand-holding-dollar',
                            ],
                            [
                                'key' => 'facturacion',
                                'route' => '/administration',
                                'label' => 'Facturación',
                                'icon' => 'fa-file-invoice-dollar',
                            ],
                        ],
                    ],
                    'rh' => [
                        'title' => 'Recursos Humanos',
                        'icon' => 'fa-users',
                        'items' => [
                            [
                                'key' => 'loadchart',
                                'route' => '/rh/loadchart',
                                'label' => 'Mi LoadChart',
                                'icon' => 'fa-chart-column',
                            ],
                            [
                                'key' => 'orgmanagement',
                                'route' => '/rh/orgmanagement',
                                'label' => 'Empleados',
                                'icon' => 'fa-address-card',
                            ],
                        ],
                    ],
                    'qhse' => [
                        'title' => 'QHSE',
                        'icon' => 'fa-shield-halved',
                        'items' => [
                            [
                                'key' => 'management',
                                'route' => '/qhse/management',
                                'label' => 'VesDrive',
                                'icon' => 'fa-route',
                            ],
                            [
                                'key' => 'incidents',
                                'route' => '/qhse/incidents',
                                'label' => 'Mis Incidencias',
                                'icon' => 'fa-triangle-exclamation',
                            ],
                            [
                                'key' => 'vescap',
                                'route' => '/qhse/vescap',
                                'label' => 'VesCap',
                                'icon' => 'fa-helmet-safety',
                            ],
                        ],
                    ],
                    'systems' => [
                        'title' => 'Sistemas',
                        'icon' => 'fa-network-wired',
                        'items' => [
                            [
                                'key' => 'user-management',
                                'route' => '/systems/user-management',
                                'label' => 'Roles y Permisos',
                                'icon' => 'fa-user-lock',
                            ],
                            [
                                'key' => 'inventory-it',
                                'route' => '/systems/inventory-it',
                                'label' => 'Inventario TI',
                                'icon' => 'fa-boxes-stacked',
                            ],
                            [
                                'key' => 'tickets',
                                'route' => '/systems/tickets',
                                'label' => 'Mis Tickets',
                                'icon' => 'fa-headset',
                            ],
                        ],
                    ],
                    'operations' => [
                        'title' => 'Operaciones',
                        'icon' => 'fa-gears',
                        'items' => [
                            [
                                'key' => 'wells',
                                'route' => '/operations/wells',
                                'label' => 'Pozos',
                                'icon' => 'fa-oil-well',
                            ],
                            ['key' => 'sgc', 'route' => '/operations/sgc', 'label' => 'SGC', 'icon' => 'fa-award'],
                            [
                                'key' => 'fleet',
                                'route' => '/operations/fleet',
                                'label' => 'Flota VES',
                                'icon' => 'fa-truck-moving',
                            ],
                            [
                                'key' => 'ecp',
                                'route' => '/operations/ecp/certification',
                                'label' => 'Control ECP',
                                'icon' => 'fa-gauge-high',
                            ],
                        ],
                    ],
                    'laboratory' => [
                        'title' => 'Laboratorio',
                        'icon' => 'fa-flask-vial',
                        'items' => [
                            [
                                'key' => 'toolroom',
                                'route' => '/laboratory/toolroom',
                                'label' => 'Mantenimiento de Herramientas',
                                'icon' => 'fa-toolbox',
                            ],
                        ],
                    ],
                ];
            @endphp

            <nav class="sidebar-nav" id="sidebarNav">

                @foreach ($menu as $groupKey => $group)
                    @if (isset($userPermissions[$groupKey]))
                        @php $allowed = $userPermissions[$groupKey]; @endphp
                        <div class="nav-group" data-group="{{ $groupKey }}">
                            <button type="button" class="nav-header" aria-expanded="true"
                                aria-controls="nav-{{ $groupKey }}">
                                <span class="nav-header-title">
                                    <i class="fas {{ $group['icon'] }}"></i>
                                    <span>{{ $group['title'] }}</span>
                                </span>
                                <i class="fas fa-chevron-down arrow-icon"></i>
                            </button>
                            <div class="nav-collapse" id="nav-{{ $groupKey }}">
                                <ul class="nav-list">
                                    @foreach ($group['items'] as $item)
                                        @if (in_array($item['key'], $allowed) || empty($allowed))
                                            <li>
                                                <a class="nav-item" href="{{ url($item['route']) }}"
                                                    data-route="{{ $item['route'] }}"
                                                    data-name="{{ $item['label'] }}">
                                                    <i class="fas {{ $item['icon'] }} nav-icon"></i>
                                                    <span class="nav-text">{{ $item['label'] }}</span>
                                                </a>
                                            </li>
                                        @endif
                                    @endforeach
                                </ul>
                            </div>
                        </div>
                    @endif
                @endforeach
            </nav>

            {{-- Contraer / expandir el menú (solo escritorio) --}}
            <div class="sidebar-footer">
                <button type="button" class="nav-item sidebar-collapse" id="sidebarCollapse" data-name="Contraer menú"
                    aria-label="Contraer menú">
                    <i class="fas fa-angles-left nav-icon"></i>
                    <span class="nav-text">Contraer menú</span>
                </button>
            </div>
        </aside>


        {{-- MAIN CONTENT
        <main class="main-content">
            <div class="content-wrapper">

                @hasSection('content')
                @yield('content')
                @else

                @php
                /*
                |--------------------------------------------------------------------------
                | Datos de ejemplo (reemplazar por tu consulta real: $posts del controlador)
                |--------------------------------------------------------------------------
                */
                $initials = Auth::check()
                ? collect(explode(' ', trim((string) (Auth::user()->name ?? ''))))->filter()->take(2)
                ->map(fn ($w) => mb_strtoupper(mb_substr($w, 0, 1)))->implode('')
                : '';
                $initials = $initials ?: 'VH';

                $tipos = [
                'aviso' => ['label' => 'Aviso', 'icon' => 'fa-circle-exclamation', 'plural' => 'Avisos'],
                'noticia' => ['label' => 'Noticia', 'icon' => 'fa-newspaper', 'plural' => 'Noticias'],
                'folleto' => ['label' => 'Folleto', 'icon' => 'fa-file-pdf', 'plural' => 'Folletos'],
                'video' => ['label' => 'Video', 'icon' => 'fa-circle-play', 'plural' => 'Videos'],
                ];

                $posts = [
                [
                'type' => 'aviso',
                'area' => 'Dirección General',
                'initials' => 'DG',
                'accent' => true,
                'author' => 'Ing. Carlos Mendoza',
                'time' => 'Hace 2 horas',
                'pinned' => true,
                'icon' => 'fa-wrench',
                'title' => 'Mantenimiento programado – VesDrive',
                'excerpt' => 'El próximo <strong>sábado 15 de julio</strong> de 22:00 a 04:00 hrs se realizará mantenimiento a <strong>VesDrive</strong>. El servicio no estará disponible. Planifique sus registros con anticipación.',
                'media' => null,
                'likes' => 15,
                'liked' => false,
                'likers' => ['JD', 'MR'],
                ],
                [
                'type' => 'noticia',
                'area' => 'Recursos Humanos',
                'initials' => 'RH',
                'accent' => false,
                'author' => 'Lic. Ana Lucía Rojas',
                'time' => 'Ayer a las 16:30',
                'pinned' => false,
                'icon' => 'fa-heart-circle-check',
                'title' => 'Nuevo Programa de Bienestar Laboral 2026',
                'excerpt' => 'Lanzamos <strong>"Vinco Vital"</strong>, programa integral de bienestar con horarios flexibles, mindfulness y gimnasios afiliados. Disfruta de las nuevas áreas renovadas. Inscripciones abiertas desde el próximo lunes.',
                'media' => [
                'kind' => 'gallery',
                'extra' => 2,
                'images' => [
                'https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=800&q=80',
                'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?w=400&q=80',
                'https://images.unsplash.com/photo-1542744173-8e7e53415bb0?w=400&q=80',
                ],
                ],
                'likes' => 37,
                'liked' => true,
                'likers' => ['AL', 'CG'],
                ],
                [
                'type' => 'video',
                'area' => 'QHSE',
                'initials' => 'QH',
                'accent' => true,
                'author' => 'Ing. Luis Paredes',
                'time' => 'Hace 3 días',
                'pinned' => false,
                'icon' => 'fa-shield-halved',
                'title' => 'Protocolo de Respuesta a Emergencias – Simulacro 2026',
                'excerpt' => 'Revive el simulacro de emergencia. Conoce protocolos actualizados, tiempos de respuesta y mejores prácticas.',
                'media' => [
                'kind' => 'video',
                'url' => 'https://www.youtube.com/embed/dQw4w9WgXcQ?autoplay=1',
                'thumb' => 'https://images.unsplash.com/photo-1581092160562-40aa08e78837?w=800&h=450&fit=crop',
                'duration' => '04:32',
                ],
                'likes' => 11,
                'liked' => false,
                'likers' => ['LP', 'FT'],
                ],
                [
                'type' => 'folleto',
                'area' => 'Operaciones',
                'initials' => 'OP',
                'accent' => false,
                'author' => 'Ing. Ricardo Muñoz',
                'time' => 'Hace 5 días',
                'pinned' => false,
                'icon' => 'fa-book-open',
                'title' => 'Manual de Operaciones – Actualización Q2 2026',
                'excerpt' => 'Nueva versión del Manual con procedimientos actualizados, seguridad operativa y eficiencia energética.',
                'media' => [
                'kind' => 'file',
                'name' => 'Manual_Operaciones_Q2_2026.pdf',
                'meta' => '4.2 MB · 128 páginas',
                ],
                'likes' => 8,
                'liked' => false,
                'likers' => ['RM'],
                ],
                [
                'type' => 'noticia',
                'area' => 'Dirección General',
                'initials' => 'DG',
                'accent' => true,
                'author' => 'Mtro. Jorge Salinas',
                'time' => 'Hace 1 semana',
                'pinned' => false,
                'icon' => 'fa-solar-panel',
                'title' => 'Vinco Energy invertirá $12M en energía solar para 2027',
                'excerpt' => 'Inversión histórica en parques solares que abastecerán el 40% de nuestras operaciones para finales de 2027.',
                'media' => [
                'kind' => 'image',
                'src' => 'https://images.unsplash.com/photo-1466611653911-95081537e5b7?w=800&h=400&fit=crop',
                'alt' => 'Energía renovable',
                ],
                'likes' => 55,
                'liked' => false,
                'likers' => ['JS', 'MG'],
                ],
                ];

                // Fijados primero
                $posts = collect($posts)->sortByDesc(fn ($p) => !empty($p['pinned']) ? 1 : 0)->values()->all();

                $areas = [
                ['name' => 'Dirección General', 'initials' => 'DG', 'accent' => true],
                ['name' => 'Recursos Humanos', 'initials' => 'RH', 'accent' => false],
                ['name' => 'QHSE', 'initials' => 'QH', 'accent' => true],
                ['name' => 'Operaciones', 'initials' => 'OP', 'accent' => false],
                ];
                @endphp

                <div class="social-feed-wrapper">

                    <div class="feed-page-head">
                        <div class="feed-page-title">
                            <div class="feed-brand-icon">
                                <img src="{{ asset('assets/img/logo.png') }}" alt="Vinco Energy" />
                            </div>
                            <div>
                                <h1>Vinco Energy Service</h1>
                                <p>Comunicados, noticias y recursos de toda la organización</p>
                            </div>
                        </div>
                        <div class="feed-head-actions">
                            <span class="feed-date" id="feedDate"><i class="far fa-calendar"></i> <span></span></span>
                            <button class="btn-publicar" id="btnAbrirModalPublicar" type="button">
                                <i class="fas fa-pen-to-square"></i> Nueva publicación
                            </button>
                        </div>
                    </div>

                    <div class="feed-layout">

                        <section class="feed-main" aria-label="Publicaciones">

                            <div class="feed-composer">
                                <div class="composer-top">
                                    <div class="post-avatar composer-avatar">{{ $initials }}</div>
                                    <button type="button" class="composer-input" data-compose="">
                                        ¿Qué quieres compartir con el equipo?
                                    </button>
                                </div>
                                <div class="composer-actions">
                                    @foreach ($tipos as $clave => $tipo)
                                    <button type="button" class="composer-chip" data-compose="{{ $clave }}">
                                        <i class="fas {{ $tipo['icon'] }} type-color-{{ $clave }}"></i>
                                        {{ $tipo['label'] }}
                                    </button>
                                    @endforeach
                                </div>
                            </div>

                            <div class="feed-toolbar">
                                <div class="feed-search">
                                    <i class="fas fa-magnifying-glass"></i>
                                    <input type="search" id="feedSearch" placeholder="Buscar por título, área o contenido..."
                                        aria-label="Buscar publicaciones" autocomplete="off" />
                                </div>

                                <div class="feed-filters" id="feedFilters" role="tablist"
                                    aria-label="Filtrar por tipo">
                                    <button class="feed-filter-chip active" data-filter="all" type="button"
                                        role="tab" aria-selected="true">
                                        <i class="fas fa-border-all"></i> Todo
                                        <span class="chip-count" data-count-for="all">0</span>
                                    </button>
                                    @foreach ($tipos as $clave => $tipo)
                                    <button class="feed-filter-chip" data-filter="{{ $clave }}" type="button"
                                        role="tab" aria-selected="false">
                                        <i class="fas {{ $tipo['icon'] }}"></i> {{ $tipo['plural'] }}
                                        <span class="chip-count" data-count-for="{{ $clave }}">0</span>
                                    </button>
                                    @endforeach
                                </div>
                            </div>

                            <div class="feed-grid" id="feedGrid">
                                @foreach ($posts as $post)
                                @php
                                $tipo = $tipos[$post['type']];
                                $media = $post['media'];
                                $extraLikers = max(0, $post['likes'] - count($post['likers']));
                                @endphp

                                <article class="post-card {{ !empty($post['pinned']) ? 'is-pinned' : '' }}"
                                    data-type="{{ $post['type'] }}" data-area="{{ $post['area'] }}">

                                    <div class="pin-flag"><i class="fas fa-thumbtack"></i> Publicación fijada</div>

                                    <div class="post-card-header">
                                        <div class="post-avatar {{ $post['accent'] ? 'avatar-naranja' : '' }}">
                                            {{ $post['initials'] }}</div>
                                        <div class="post-meta">
                                            <div class="post-area">{{ $post['area'] }}</div>
                                            <div class="post-author">{{ $post['author'] }}</div>
                                            <div class="post-time">
                                                <span><i class="far fa-clock"></i> {{ $post['time'] }}</span>
                                                <span class="dot-separator"></span>
                                                <span class="inline-tag tag-{{ $post['type'] }}">
                                                    <i class="fas {{ $tipo['icon'] }}"></i> {{ $tipo['label'] }}
                                                </span>
                                            </div>
                                        </div>

                                        <div class="post-options">
                                            <button class="btn-options" type="button" aria-label="Opciones"
                                                aria-haspopup="true" aria-expanded="false">
                                                <i class="fas fa-ellipsis-v"></i>
                                            </button>
                                            <div class="post-dropdown" role="menu">
                                                <ul>
                                                    <li><button type="button" role="menuitem" data-action="edit"><i
                                                                class="fas fa-pen"></i> Editar</button></li>
                                                    <li><button type="button" role="menuitem" data-action="pin"><i
                                                                class="fas fa-thumbtack"></i>
                                                            <span
                                                                class="pin-label">{{ !empty($post['pinned']) ? 'Quitar fijado' : 'Fijar' }}</span></button>
                                                    </li>
                                                    <li class="menu-divider" role="separator"></li>
                                                    <li><button type="button" role="menuitem"
                                                            class="delete-option" data-action="delete"><i
                                                                class="fas fa-trash-can"></i> Eliminar</button></li>
                                                </ul>
                                            </div>
                                        </div>
                                    </div>

                                    <div class="post-card-body">
                                        <h3 class="post-title">
                                            <i class="fas {{ $post['icon'] }} type-color-{{ $post['type'] }}"></i>
                                            <span>{{ $post['title'] }}</span>
                                        </h3>
                                        <p class="post-excerpt">{!! $post['excerpt'] !!}</p>

                                        @if ($media && $media['kind'] === 'file')
                                        <div class="post-folleto-card" role="button" tabindex="0">
                                            <div class="folleto-icon-box"><i class="fas fa-file-pdf"></i></div>
                                            <div class="folleto-info">
                                                <strong>{{ $media['name'] }}</strong>
                                                <span>{{ $media['meta'] }}</span>
                                            </div>
                                            <div class="folleto-download"><i class="fas fa-download"></i></div>
                                        </div>
                                        @endif
                                    </div>

                                    @if ($media && $media['kind'] === 'image')
                                    <div class="post-media" data-lightbox>
                                        <img src="{{ $media['src'] }}" alt="{{ $media['alt'] }}" loading="lazy" />
                                        <div class="post-media-overlay"><i class="fas fa-expand"></i></div>
                                    </div>
                                    @elseif ($media && $media['kind'] === 'gallery')
                                    @php $total = count($media['images']); @endphp
                                    <div class="post-media-gallery gallery-{{ $total }}">
                                        @foreach ($media['images'] as $idx => $src)
                                        <div class="gallery-item" data-lightbox>
                                            <img src="{{ $src }}" alt="Imagen {{ $idx + 1 }}" loading="lazy" />
                                            @if ($loop->last && !empty($media['extra']))
                                            <div class="overlay-more">+{{ $media['extra'] }}</div>
                                            @endif
                                        </div>
                                        @endforeach
                                    </div>
                                    @elseif ($media && $media['kind'] === 'video')
                                    <div class="post-video-wrapper" data-video-url="{{ $media['url'] }}" role="button"
                                        tabindex="0" aria-label="Reproducir video">
                                        <img src="{{ $media['thumb'] }}" alt="Miniatura del video" loading="lazy" />
                                        <div class="video-play-overlay">
                                            <div class="play-circle"><i class="fas fa-play"></i></div>
                                        </div>
                                        <span class="video-duration">{{ $media['duration'] }}</span>
                                    </div>
                                    @endif

                                    <div class="post-card-footer">
                                        <div class="post-likes-info">
                                            <div class="post-likes-avatars">
                                                @foreach ($post['likers'] as $liker)
                                                <span class="like-avatar-mini">{{ $liker }}</span>
                                                @endforeach
                                                @if ($extraLikers > 0)
                                                <span class="like-avatar-mini more">+{{ $extraLikers }}</span>
                                                @endif
                                            </div>
                                            <span class="likes-text">{{ $post['likes'] }} personas</span>
                                        </div>
                                        <button type="button"
                                            class="btn-like {{ $post['liked'] ? 'liked' : '' }}"
                                            aria-pressed="{{ $post['liked'] ? 'true' : 'false' }}">
                                            <i class="{{ $post['liked'] ? 'fas' : 'far' }} fa-thumbs-up"></i>
                                            <span class="like-label">{{ $post['liked'] ? 'Te gusta' : 'Me gusta' }}</span>
                                        </button>
                                    </div>
                                </article>
                                @endforeach
                            </div>

                            <div class="feed-empty" id="feedEmpty">
                                <i class="fas fa-inbox"></i>
                                <h3>Sin resultados</h3>
                                <p>No encontramos publicaciones con ese filtro o búsqueda.</p>
                            </div>

                            <div class="feed-load-more">
                                <button class="btn-load-more" id="btnLoadMore" type="button">
                                    <i class="fas fa-chevron-down"></i> Ver más publicaciones
                                </button>
                            </div>
                        </section>

                        <aside class="feed-aside" aria-label="Resumen">
                            <div class="aside-card">
                                <h2><i class="fas fa-chart-simple"></i> Resumen</h2>
                                <div class="stats-grid">
                                    <div class="stat-tile"><strong id="statPosts">0</strong><span>Publicaciones</span>
                                    </div>
                                    <div class="stat-tile"><strong id="statAvisos">0</strong><span>Avisos</span></div>
                                    <div class="stat-tile"><strong id="statLikes">0</strong><span>Reacciones</span>
                                    </div>
                                </div>
                            </div>

                            <div class="aside-card">
                                <h2><i class="fas fa-building"></i> Áreas que publican</h2>
                                <ul class="area-list">
                                    @foreach ($areas as $area)
                                    <li>
                                        <span class="area-dot {{ $area['accent'] ? 'naranja' : '' }}">{{ $area['initials'] }}</span>
                                        <span class="area-name">{{ $area['name'] }}</span>
                                        <span class="area-count" data-area-count="{{ $area['name'] }}">0</span>
                                    </li>
                                    @endforeach
                                </ul>
                            </div>
                        </aside>
                    </div>
                </div>

                <div class="lightbox-overlay" id="lightboxOverlay" role="dialog" aria-modal="true"
                    aria-label="Visor multimedia">
                    <button class="lightbox-close" id="lightboxClose" type="button" aria-label="Cerrar">
                        <i class="fas fa-times"></i>
                    </button>
                    <div class="lightbox-content" id="lightboxContent"></div>
                </div>

                <div class="modal-publicar-overlay" id="modalPublicarOverlay">
                    <div class="modal-publicar" role="dialog" aria-modal="true" aria-labelledby="modalTitulo">
                        <div class="modal-head">
                            <h3 id="modalTitulo"><i class="fas fa-pen-to-square"></i> Nueva publicación</h3>
                            <button type="button" class="modal-x" id="btnCerrarModal" aria-label="Cerrar">
                                <i class="fas fa-times"></i>
                            </button>
                        </div>
                        <form id="formPublicar" novalidate>
                            <div class="form-row">
                                <div class="form-group">
                                    <label for="postTipo">Tipo de publicación</label>
                                    <select id="postTipo" required>
                                        <option value="">Selecciona un tipo...</option>
                                        @foreach ($tipos as $clave => $tipo)
                                        <option value="{{ $clave }}">{{ $tipo['label'] }}</option>
                                        @endforeach
                                    </select>
                                </div>
                                <div class="form-group">
                                    <label for="postArea">Área</label>
                                    <select id="postArea" required>
                                        <option value="">Selecciona tu área...</option>
                                        <option value="Dirección General">Dirección General</option>
                                        <option value="Recursos Humanos">Recursos Humanos</option>
                                        <option value="QHSE">QHSE</option>
                                        <option value="Operaciones">Operaciones</option>
                                        <option value="Tecnología">Tecnología</option>
                                        <option value="Marketing">Marketing</option>
                                    </select>
                                </div>
                            </div>
                            <div class="form-group">
                                <label for="postTitulo">Título</label>
                                <input type="text" id="postTitulo" placeholder="Escribe un título claro y conciso"
                                    required />
                            </div>
                            <div class="form-group">
                                <label for="postContenido">Contenido</label>
                                <textarea id="postContenido" rows="4" placeholder="Describe tu publicación aquí..."
                                    required></textarea>
                            </div>
                            <div class="form-group">
                                <label for="postArchivo">Adjuntar archivos (opcional)</label>
                                <input type="file" id="postArchivo" multiple accept="image/*,video/*,.pdf,.doc,.docx" />
                                <span class="form-hint" id="archivoHint">Puedes seleccionar más de una imagen.</span>
                            </div>
                            <div class="form-actions">
                                <button type="button" class="btn-cancelar" id="btnCancelarPublicacion">Cancelar</button>
                                <button type="submit" class="btn-enviar">
                                    <i class="fas fa-paper-plane"></i> Publicar
                                </button>
                            </div>
                        </form>
                    </div>
                </div>

                <div class="like-toast" id="likeToast" role="status" aria-live="polite">
                    <i class="fas fa-thumbs-up"></i> <span id="likeToastMsg"></span>
                </div>
                @endif

            </div>
        </main>
        --}}

        {{-- MAIN CONTENT (temporal, con logo de fondo) --}}
        <main class="main-content">
            <div class="main-watermark" aria-hidden="true"></div>
            <div class="content-wrapper">
                @yield('content')
            </div>
        </main>
    </div>

    {{-- SCRIPTS --}}
    <script src="{{ asset('assets/js/sessionTimer.js') }}"></script>
    <script src="https://cdn.jsdelivr.net/npm/sweetalert2@11"></script>

    @if (session('swal'))
        <script>
            document.addEventListener('DOMContentLoaded', () => {
                const swal = @json(session('swal'));
                Swal.fire({
                    icon: swal.icon,
                    title: swal.title,
                    text: swal.text,
                    timer: swal.timer ?? 4000,
                    showConfirmButton: false,
                    toast: true,
                    position: 'top-end',
                });
            });
        </script>
    @endif

    <script>
        document.addEventListener('DOMContentLoaded', () => {

            /* ========== SIDEBAR + HEADER ========== */
            const root = document.documentElement;
            const sidebar = document.getElementById('sidebar');
            const sidebarOverlay = document.getElementById('sidebarOverlay');
            const menuToggle = document.getElementById('menuToggle');
            const collapseBtn = document.getElementById('sidebarCollapse');
            const isDesktop = () => window.innerWidth > 768;
            const store = {
                get: (k) => {
                    try {
                        return localStorage.getItem(k);
                    } catch (e) {
                        return null;
                    }
                },
                set: (k, v) => {
                    try {
                        localStorage.setItem(k, v);
                    } catch (e) {}
                }
            };

            /* --- Tooltip flotante (modo contraído) --- */
            const tip = document.createElement('div');
            tip.className = 'sidebar-tooltip';
            tip.setAttribute('role', 'tooltip');
            document.body.appendChild(tip);

            const hideTip = () => tip.classList.remove('show');
            const showTip = (el) => {
                if (!isDesktop() || !root.classList.contains('sidebar-minimized')) return;
                const r = el.getBoundingClientRect();
                tip.textContent = el.dataset.name || '';
                tip.style.top = (r.top + r.height / 2) + 'px';
                tip.style.left = (r.right + 12) + 'px';
                tip.classList.add('show');
            };

            sidebar.addEventListener('mouseover', (e) => {
                const el = e.target.closest('[data-name]');
                el ? showTip(el) : hideTip();
            });
            sidebar.addEventListener('mouseleave', hideTip);
            sidebar.addEventListener('focusin', (e) => {
                const el = e.target.closest('[data-name]');
                if (el) showTip(el);
            });
            sidebar.addEventListener('focusout', hideTip);
            sidebar.addEventListener('scroll', hideTip, true);

            /* --- Contraer / expandir (escritorio) --- */
            function setMinimized(min) {
                [root, document.body].forEach(el => el.classList.toggle('sidebar-minimized', min));
                store.set('vh.sidebarMin', min ? '1' : '0');
                if (collapseBtn) {
                    const label = min ? 'Expandir menú' : 'Contraer menú';
                    collapseBtn.setAttribute('aria-label', label);
                    collapseBtn.dataset.name = label;
                    collapseBtn.querySelector('.nav-text').textContent = label;
                }
                hideTip();
            }

            if (store.get('vh.sidebarMin') === '1' && isDesktop()) setMinimized(true);

            // El botón al pie del menú lo contrae/expande (solo escritorio)
            collapseBtn?.addEventListener('click', () => {
                if (isDesktop()) setMinimized(!root.classList.contains('sidebar-minimized'));
            });

            /* --- Drawer móvil --- */
            function setDrawer(open) {
                sidebar.classList.toggle('open', open);
                sidebarOverlay.classList.toggle('show', open);
                menuToggle.setAttribute('aria-expanded', String(open));
                menuToggle.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
                menuToggle.querySelector('i').className = open ? 'fas fa-xmark' : 'fas fa-bars';
                document.body.style.overflow = open ? 'hidden' : '';
            }

            // El botón del header solo se muestra en móvil (abre/cierra el drawer)
            menuToggle?.addEventListener('click', () => setDrawer(!sidebar.classList.contains('open')));
            sidebarOverlay?.addEventListener('click', () => setDrawer(false));
            window.addEventListener('resize', () => {
                if (isDesktop() && sidebar.classList.contains('open')) setDrawer(false);
            });

            /* --- Grupos colapsables (siempre inician abiertos) --- */
            try {
                localStorage.removeItem('vh.navGroups');
            } catch (e) {}

            const setGroup = (group, collapsed) => {
                group.classList.toggle('is-collapsed', collapsed);
                group.querySelector('.nav-header').setAttribute('aria-expanded', String(!collapsed));
            };

            document.querySelectorAll('.nav-group').forEach(group => {
                setGroup(group, false);
                group.querySelector('.nav-header').addEventListener('click', () => {
                    setGroup(group, !group.classList.contains('is-collapsed'));
                });
            });

            /* --- Ítem activo: gana la ruta más específica --- */
            const path = window.location.pathname.replace(/\/+$/, '') || '/';
            let best = null;
            document.querySelectorAll('.nav-item[data-route]').forEach(item => {
                const route = item.dataset.route;
                const match = route === '/' ? path === '/' : (path === route || path.startsWith(route +
                    '/'));
                if (match && (!best || route.length > best.dataset.route.length)) best = item;
            });
            if (best) {
                best.classList.add('active');
                best.setAttribute('aria-current', 'page');
                const group = best.closest('.nav-group');
                if (group) setGroup(group, false);
            }

            /* --- Cerrar drawer al navegar / con Escape --- */
            sidebar.addEventListener('click', (e) => {
                if (e.target.closest('.nav-item') && !isDesktop()) setDrawer(false);
            });
            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape' && sidebar.classList.contains('open')) setDrawer(false);
            });

            /* ========== TRANSICIONES AL NAVEGAR (barra de carga + respaldo Firefox) ========== */
            (() => {
                const root = document.documentElement;
                const supportsVT = 'CSSViewTransitionRule' in window;
                const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                // Links que descargan o abren archivos: no llevan transición
                const FILE_LINK =
                    /\/(pdf|report|file|manual|download|export)(\/|$)|\.(pdf|xlsx?|csv|zip|docx?)$/i;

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
                    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey ||
                        e.altKey) return;
                    const a = e.target.closest('a[href]');
                    if (!a) return;
                    const href = a.getAttribute('href');
                    if (!href || href.startsWith('#') || href.startsWith('javascript:')) return;
                    if ((a.target && a.target !== '_self') || a.hasAttribute('download') || a
                        .hasAttribute('data-no-transition')) return;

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
                        setTimeout(() => {
                            location.href = url.href;
                        }, 180);
                    }
                });

                // Al volver con "Atrás" el navegador restaura la página tal cual: la limpiamos
                window.addEventListener('pageshow', reset);
            })();

            /* ========== FEED ========== */
            const feedGrid = document.getElementById('feedGrid');
            if (!feedGrid) return; // La vista está usando @section('content')

            const feedEmpty = document.getElementById('feedEmpty');
            const feedSearch = document.getElementById('feedSearch');
            const filterChips = document.querySelectorAll('.feed-filter-chip');
            const state = {
                filter: 'all',
                query: ''
            };

            const getPosts = () => Array.from(feedGrid.querySelectorAll('.post-card'));
            const normalize = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

            /* --- Toast --- */
            const likeToast = document.getElementById('likeToast');
            const likeToastMsg = document.getElementById('likeToastMsg');
            let toastTimer;

            function showToast(message, active = true) {
                likeToastMsg.textContent = message;
                likeToast.classList.toggle('is-off', !active);
                likeToast.querySelector('i').className = active ? 'fas fa-thumbs-up' : 'far fa-thumbs-up';
                likeToast.classList.add('show');
                clearTimeout(toastTimer);
                toastTimer = setTimeout(() => likeToast.classList.remove('show'), 1800);
            }

            /* --- Contadores (chips, resumen, áreas) --- */
            function updateCounts() {
                const posts = getPosts();
                const byType = {};
                const byArea = {};
                let likes = 0;

                posts.forEach(p => {
                    byType[p.dataset.type] = (byType[p.dataset.type] || 0) + 1;
                    byArea[p.dataset.area] = (byArea[p.dataset.area] || 0) + 1;
                    likes += parseInt(p.querySelector('.btn-like')?.dataset.total || p.querySelector(
                        '.likes-text')?.textContent.match(/\d+/)?.[0] || 0, 10);
                });

                document.querySelectorAll('[data-count-for]').forEach(el => {
                    const key = el.dataset.countFor;
                    el.textContent = key === 'all' ? posts.length : (byType[key] || 0);
                });
                document.querySelectorAll('[data-area-count]').forEach(el => {
                    el.textContent = byArea[el.dataset.areaCount] || 0;
                });

                const set = (id, val) => {
                    const el = document.getElementById(id);
                    if (el) el.textContent = val;
                };
                set('statPosts', posts.length);
                set('statAvisos', byType['aviso'] || 0);
                set('statLikes', likes);
            }

            /* --- Filtros + búsqueda --- */
            function applyFilters() {
                const q = normalize(state.query.trim());
                let visible = 0;

                getPosts().forEach(post => {
                    const matchType = state.filter === 'all' || post.dataset.type === state.filter;
                    const matchText = !q || normalize(post.textContent).includes(q);
                    const show = matchType && matchText;

                    post.style.display = show ? '' : 'none';
                    if (show) {
                        post.style.animation = `feedFadeIn 0.4s ease-out ${visible * 0.05}s both`;
                        visible++;
                    } else {
                        post.style.animation = '';
                    }
                });

                feedEmpty.classList.toggle('show', visible === 0);
            }

            filterChips.forEach(chip => {
                chip.addEventListener('click', function() {
                    filterChips.forEach(c => {
                        c.classList.remove('active');
                        c.setAttribute('aria-selected', 'false');
                    });
                    this.classList.add('active');
                    this.setAttribute('aria-selected', 'true');
                    state.filter = this.dataset.filter;
                    applyFilters();
                });
            });

            let searchTimer;
            feedSearch?.addEventListener('input', function() {
                clearTimeout(searchTimer);
                searchTimer = setTimeout(() => {
                    state.query = this.value;
                    applyFilters();
                }, 160);
            });

            /* --- Menú de opciones --- */
            function closeAllMenus(except = null) {
                document.querySelectorAll('.post-dropdown.show').forEach(menu => {
                    if (menu === except) return;
                    menu.classList.remove('show');
                    menu.previousElementSibling?.setAttribute('aria-expanded', 'false');
                });
            }

            document.addEventListener('click', (e) => {
                const optionsBtn = e.target.closest('.btn-options');
                if (optionsBtn) {
                    const dropdown = optionsBtn.nextElementSibling;
                    closeAllMenus(dropdown);
                    const isOpen = dropdown.classList.toggle('show');
                    optionsBtn.setAttribute('aria-expanded', String(isOpen));
                    return;
                }

                const actionBtn = e.target.closest('.post-dropdown [data-action]');
                if (actionBtn) {
                    handleMenuAction(actionBtn);
                }
                closeAllMenus();
            });

            function handleMenuAction(btn) {
                const card = btn.closest('.post-card');
                const action = btn.dataset.action;

                if (action === 'edit') {
                    showToast('Edición disponible próximamente', true);
                }

                if (action === 'pin') {
                    const pinned = card.classList.toggle('is-pinned');
                    btn.querySelector('.pin-label').textContent = pinned ? 'Quitar fijado' : 'Fijar';
                    if (pinned) feedGrid.prepend(card);
                    showToast(pinned ? 'Publicación fijada' : 'Publicación desfijada', pinned);
                }

                if (action === 'delete') {
                    Swal.fire({
                        title: '¿Eliminar publicación?',
                        text: 'Esta acción no se puede deshacer.',
                        icon: 'warning',
                        showCancelButton: true,
                        confirmButtonText: 'Sí, eliminar',
                        cancelButtonText: 'Cancelar',
                        confirmButtonColor: '#dc2626',
                        cancelButtonColor: '#64748b',
                        reverseButtons: true,
                    }).then(result => {
                        if (!result.isConfirmed) return;
                        card.classList.add('is-removing');
                        setTimeout(() => {
                            card.remove();
                            updateCounts();
                            applyFilters();
                        }, 250);
                    });
                }
            }

            /* --- Likes --- */
            feedGrid.addEventListener('click', (e) => {
                const btn = e.target.closest('.btn-like');
                if (!btn) return;

                const liked = btn.classList.toggle('liked');
                btn.setAttribute('aria-pressed', String(liked));
                btn.querySelector('i').className = (liked ? 'fas' : 'far') + ' fa-thumbs-up';
                btn.querySelector('.like-label').textContent = liked ? 'Te gusta' : 'Me gusta';

                const text = btn.closest('.post-card-footer').querySelector('.likes-text');
                const current = parseInt(text.textContent.match(/\d+/)?.[0] || 0, 10);
                text.textContent = Math.max(0, current + (liked ? 1 : -1)) + ' personas';

                showToast(liked ? '¡Te gusta esta publicación!' : 'Has quitado tu like', liked);
                updateCounts();
            });

            /* --- Lightbox --- */
            const lightboxOverlay = document.getElementById('lightboxOverlay');
            const lightboxContent = document.getElementById('lightboxContent');
            const lightboxClose = document.getElementById('lightboxClose');

            function openLightbox(html) {
                lightboxContent.innerHTML = html;
                lightboxOverlay.classList.add('active');
                document.body.style.overflow = 'hidden';
                lightboxClose.focus();
            }

            function cerrarLightbox() {
                lightboxOverlay.classList.remove('active');
                document.body.style.overflow = '';
                setTimeout(() => {
                    lightboxContent.innerHTML = '';
                }, 300);
            }

            feedGrid.addEventListener('click', (e) => {
                const media = e.target.closest('[data-lightbox]');
                if (media) {
                    const img = media.querySelector('img');
                    if (img) openLightbox(`<img src="${img.src}" alt="${img.alt || 'Imagen'}" />`);
                    return;
                }
                const video = e.target.closest('.post-video-wrapper');
                if (video?.dataset.videoUrl) {
                    openLightbox(
                        `<iframe src="${video.dataset.videoUrl}" allowfullscreen allow="autoplay; encrypted-media"></iframe>`
                    );
                }
            });

            feedGrid.addEventListener('keydown', (e) => {
                if (e.key !== 'Enter' && e.key !== ' ') return;
                const target = e.target.closest('.post-video-wrapper, .post-folleto-card');
                if (target) {
                    e.preventDefault();
                    target.click();
                }
            });

            lightboxClose.addEventListener('click', cerrarLightbox);
            lightboxOverlay.addEventListener('click', (e) => {
                if (e.target === lightboxOverlay) cerrarLightbox();
            });

            /* --- Folleto --- */
            feedGrid.addEventListener('click', (e) => {
                const folleto = e.target.closest('.post-folleto-card');
                if (!folleto) return;
                const name = folleto.querySelector('.folleto-info strong')?.textContent.trim() ||
                    'documento';
                Swal.fire({
                    title: 'Descarga iniciada',
                    text: `El archivo "${name}" se descargaría ahora.`,
                    icon: 'success',
                    timer: 2000,
                    showConfirmButton: false,
                    toast: true,
                    position: 'top-end',
                });
            });

            /* --- Ver más --- */
            const btnLoadMore = document.getElementById('btnLoadMore');
            btnLoadMore?.addEventListener('click', function() {
                this.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Cargando...';
                this.disabled = true;
                setTimeout(() => {
                    this.innerHTML = '<i class="fas fa-check"></i> No hay más publicaciones';
                    this.classList.add('is-done');
                    setTimeout(() => {
                        this.innerHTML =
                            '<i class="fas fa-chevron-down"></i> Ver más publicaciones';
                        this.disabled = false;
                        this.classList.remove('is-done');
                    }, 2000);
                }, 1200);
            });

            /* --- Modal publicar --- */
            const modalOverlay = document.getElementById('modalPublicarOverlay');
            const formPublicar = document.getElementById('formPublicar');
            const archivoInput = document.getElementById('postArchivo');
            const archivoHint = document.getElementById('archivoHint');
            const hintDefault = archivoHint.textContent;

            function abrirModal() {
                modalOverlay.classList.add('active');
                document.body.style.overflow = 'hidden';
                setTimeout(() => document.getElementById('postTipo').focus(), 150);
            }

            function cerrarModal() {
                modalOverlay.classList.remove('active');
                document.body.style.overflow = '';
                formPublicar.reset();
                archivoHint.textContent = hintDefault;
            }

            document.getElementById('btnAbrirModalPublicar')?.addEventListener('click', abrirModal);
            document.getElementById('btnCancelarPublicacion')?.addEventListener('click', cerrarModal);
            document.getElementById('btnCerrarModal')?.addEventListener('click', cerrarModal);
            modalOverlay.addEventListener('click', (e) => {
                if (e.target === modalOverlay) cerrarModal();
            });

            archivoInput.addEventListener('change', function() {
                const n = this.files.length;
                archivoHint.textContent = n ?
                    (n === 1 ? this.files[0].name : `${n} archivos seleccionados`) :
                    hintDefault;
            });

            formPublicar.addEventListener('submit', function(e) {
                e.preventDefault();
                const tipo = document.getElementById('postTipo').value;
                const area = document.getElementById('postArea').value;
                const titulo = document.getElementById('postTitulo').value.trim();
                const contenido = document.getElementById('postContenido').value.trim();

                if (!tipo || !area || !titulo || !contenido) {
                    Swal.fire({
                        icon: 'warning',
                        title: 'Campos incompletos',
                        text: 'Por favor completa todos los campos requeridos.',
                        confirmButtonColor: '#d67e29',
                    });
                    return;
                }

                Swal.fire({
                    icon: 'success',
                    title: 'Publicación enviada',
                    text: 'Tu publicación ha sido enviada para revisión.',
                    timer: 2500,
                    showConfirmButton: false,
                    toast: true,
                    position: 'top-end',
                });
                cerrarModal();
            });

            /* --- Composer rápido: abre el modal con el tipo preseleccionado --- */
            document.querySelectorAll('[data-compose]').forEach(btn => {
                btn.addEventListener('click', () => {
                    abrirModal();
                    if (btn.dataset.compose) document.getElementById('postTipo').value = btn.dataset
                        .compose;
                });
            });

            /* --- Fecha de hoy --- */
            const feedDate = document.querySelector('#feedDate span');
            if (feedDate) {
                const txt = new Date().toLocaleDateString('es-MX', {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long'
                });
                feedDate.textContent = txt.charAt(0).toUpperCase() + txt.slice(1);
            }

            /* --- Escape cierra lo que esté abierto --- */
            document.addEventListener('keydown', (e) => {
                if (e.key !== 'Escape') return;
                closeAllMenus();
                if (lightboxOverlay.classList.contains('active')) cerrarLightbox();
                if (modalOverlay.classList.contains('active')) cerrarModal();
            });

            /* --- Init --- */
            updateCounts();
            applyFilters();
        });
    </script>

    @stack('scripts')
</body>

</html>
