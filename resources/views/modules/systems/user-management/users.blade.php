@extends('modules.systems.user-management.index')

@push('styles')
    <link href="{{ asset('assets/css/systems/user-management/users.css') }}" rel="stylesheet">
@endpush

@section('content')
    @php
        $totalSubmodules = array_sum(array_map(fn ($m) => count($m['permissions']), $modules));
    @endphp

    <div class="um-page" id="usersApp"
        data-users-url="{{ route('systems.users.index') }}"
        data-store-url="{{ route('systems.users.store') }}"
        data-update-url="{{ route('systems.users.update', '__ID__') }}"
        data-destroy-url="{{ route('systems.users.destroy', '__ID__') }}"
        data-permissions-url="{{ route('systems.users.permissions') }}"
        data-search-url="{{ route('systems.users.search') }}"
        data-photo-base="{{ url('systems/user-management/photo') }}"
        data-default-photo="{{ asset('assets/img/fotouser.png') }}">

        {{-- ═════════ INDICADORES ═════════ --}}
        <section class="um-stats">
            <article class="um-stat">
                <span class="um-stat-icon"><i class="fas fa-users"></i></span>
                <div>
                    <strong id="statTotal">—</strong>
                    <span>Usuarios registrados</span>
                </div>
            </article>
            <article class="um-stat">
                <span class="um-stat-icon is-success"><i class="fas fa-user-check"></i></span>
                <div>
                    <strong id="statActive">—</strong>
                    <span>Activos</span>
                </div>
            </article>
            <article class="um-stat">
                <span class="um-stat-icon is-danger"><i class="fas fa-user-slash"></i></span>
                <div>
                    <strong id="statInactive">—</strong>
                    <span>Inactivos</span>
                </div>
            </article>
            <article class="um-stat">
                <span class="um-stat-icon is-neutral"><i class="fas fa-cubes"></i></span>
                <div>
                    <strong>{{ count($modules) }}</strong>
                    <span>Módulos · {{ $totalSubmodules }} accesos</span>
                </div>
            </article>
        </section>

        {{-- ═════════ TABLA ═════════ --}}
        <section class="um-panel">
            <div class="um-toolbar">
                <div class="um-toolbar-left">
                    <div class="um-search">
                        <i class="fas fa-search"></i>
                        <input type="search" id="userSearch" placeholder="Buscar por nombre, usuario, correo o módulo…"
                            autocomplete="off">
                    </div>

                    <select id="filterStatus" class="um-select" aria-label="Filtrar por estado">
                        <option value="">Todos los estados</option>
                        <option value="active">Activos</option>
                        <option value="inactive">Inactivos</option>
                    </select>
                </div>

                <div class="um-toolbar-right">
                    <button type="button" class="btn btn-export" id="btnExport" title="Exportar a CSV">
                        <i class="fas fa-file-csv"></i> <span>Exportar</span>
                    </button>
                    <button type="button" class="btn btn-primary" id="btnNewUser">
                        <i class="fas fa-user-plus"></i> <span>Nuevo usuario</span>
                    </button>
                </div>
            </div>

            <div class="um-table-wrap">
                <table class="um-table">
                    <thead>
                        <tr>
                            <th>Usuario</th>
                            <th>Correo</th>
                            <th>Módulos</th>
                            <th>Estado</th>
                            <th class="ta-right">Acciones</th>
                        </tr>
                    </thead>
                    <tbody id="usersBody">
                        <tr class="um-row-loading">
                            <td colspan="5"><span class="um-spinner"></span> Cargando usuarios…</td>
                        </tr>
                    </tbody>
                </table>

                <div class="um-empty" id="usersEmpty" hidden>
                    <i class="fas fa-user-slash"></i>
                    <p>Sin usuarios que coincidan</p>
                    <span>Ajusta la búsqueda o el filtro de estado.</span>
                </div>
            </div>

            <div class="um-pagination">
                <span class="um-page-info" id="pageInfo">—</span>
                <div class="um-page-controls">
                    <button type="button" class="um-page-btn" data-page="first" title="Primera"><i class="fas fa-angle-double-left"></i></button>
                    <button type="button" class="um-page-btn" data-page="prev" title="Anterior"><i class="fas fa-angle-left"></i></button>
                    <span class="um-page-current" id="pageCurrent">1</span>
                    <button type="button" class="um-page-btn" data-page="next" title="Siguiente"><i class="fas fa-angle-right"></i></button>
                    <button type="button" class="um-page-btn" data-page="last" title="Última"><i class="fas fa-angle-double-right"></i></button>
                </div>
            </div>
        </section>
    </div>

    {{-- ═════════════════════════════════════════════
         MODAL: VER USUARIO
         ═════════════════════════════════════════════ --}}
    <div class="um-modal" id="viewModal" aria-hidden="true">
        <div class="um-modal-box um-modal-box--view" role="dialog" aria-modal="true" aria-labelledby="vName">

            <header class="uv-head">
                <div class="uv-avatar" id="vAvatar"></div>
                <div class="uv-ident">
                    <h2 id="vName">—</h2>
                    <div class="uv-ident-sub">
                        <span id="vUsername">—</span>
                        <span class="um-status" id="vStatus"></span>
                    </div>
                </div>
                <button type="button" class="um-icon-btn" data-close-view aria-label="Cerrar">
                    <i class="fas fa-times"></i>
                </button>
            </header>

            <div class="uv-body">
                <dl class="uv-info">
                    <div>
                        <dt><i class="fas fa-envelope"></i> Correo</dt>
                        <dd id="vEmail">—</dd>
                    </div>
                    <div>
                        <dt><i class="fas fa-user-tag"></i> Rol</dt>
                        <dd id="vRole">—</dd>
                    </div>
                    <div>
                        <dt><i class="fas fa-id-badge"></i> Empleado</dt>
                        <dd id="vEmployee">—</dd>
                    </div>
                    <div>
                        <dt><i class="fas fa-calendar"></i> Fecha de alta</dt>
                        <dd id="vCreated">—</dd>
                    </div>
                </dl>

                <section class="uv-section">
                    <h3>Accesos por módulo <span id="vCountModules">0</span></h3>
                    <div id="vModules"></div>
                </section>

                <section class="uv-section">
                    <h3>Permisos directos <span id="vCountDirect">0</span></h3>
                    <div id="vDirect"></div>
                </section>
            </div>

            <footer class="um-modal-foot um-modal-foot--end">
                <button type="button" class="btn btn-cancel" data-close-view>Cerrar</button>
                <button type="button" class="btn btn-edit" id="btnViewEdit">
                    <i class="fas fa-pen"></i> Editar usuario
                </button>
            </footer>
        </div>
    </div>

    {{-- ═════════════════════════════════════════════
         MODAL: CREAR / EDITAR USUARIO
         ═════════════════════════════════════════════ --}}
    <div class="um-modal" id="userModal" aria-hidden="true">
        <div class="um-modal-box" role="dialog" aria-modal="true" aria-labelledby="userModalTitle">

            <header class="um-modal-head">
                <div class="um-modal-title">
                    <span class="um-modal-icon"><i class="fas fa-user-plus" id="userModalIcon"></i></span>
                    <div>
                        <small id="userModalSub">Gestión de accesos</small>
                        <h2 id="userModalTitle">Nuevo usuario</h2>
                    </div>
                </div>
                <button type="button" class="um-icon-btn" data-close-modal aria-label="Cerrar">
                    <i class="fas fa-times"></i>
                </button>
            </header>

            <nav class="um-tabs" role="tablist">
                <button type="button" class="um-tab is-active" data-tab="tabData" role="tab">
                    <span class="um-tab-step">1</span> Datos del usuario
                </button>
                <button type="button" class="um-tab" data-tab="tabModules" role="tab">
                    <span class="um-tab-step">2</span> Accesos por módulo
                    <span class="um-tab-badge is-zero" id="badgeModules">0</span>
                </button>
                <button type="button" class="um-tab" data-tab="tabDirect" role="tab">
                    <span class="um-tab-step">3</span> Permisos directos
                    <span class="um-tab-badge is-zero" id="badgeDirect">0</span>
                </button>
            </nav>

            <form id="userForm" class="um-modal-body" autocomplete="off" novalidate>

                {{-- ─────────── PESTAÑA 1: DATOS ─────────── --}}
                <section class="um-pane is-active" id="tabData" role="tabpanel">
                    <div class="um-data-grid">

                        {{-- Foto --}}
                        <aside class="um-photo-col">
                            <div class="um-photo is-disabled" id="photoBox">
                                <img id="photoPreview" src="{{ asset('assets/img/fotouser.png') }}" alt="Foto del empleado">
                                <button type="button" class="um-photo-overlay" id="photoPick" title="Cambiar foto">
                                    <i class="fas fa-camera"></i>
                                </button>
                            </div>
                            <input type="file" id="photoInput" accept="image/jpeg,image/png,image/webp" hidden>
                            <div class="um-photo-actions">
                                <button type="button" class="btn btn-ghost btn-sm" id="photoChange" disabled>
                                    <i class="fas fa-upload"></i> Cambiar foto
                                </button>
                                <button type="button" class="btn btn-ghost btn-sm btn-danger-ghost" id="photoRemove"
                                    title="Quitar foto" hidden>
                                    <i class="fas fa-trash"></i>
                                </button>
                            </div>
                            <p class="um-hint" id="photoHint">Elige un empleado de la lista para poder asignar foto.</p>
                        </aside>

                        {{-- Campos --}}
                        <div class="um-fields">
                            <div class="um-field um-field--full um-autocomplete">
                                <label for="fName">Nombre completo <em>*</em></label>
                                <div class="um-input-icon">
                                    <i class="fas fa-user"></i>
                                    <input type="text" id="fName" name="name" maxlength="255"
                                        placeholder="Escribe para buscar al empleado…" required>
                                    <span class="um-linked-flag" id="linkedFlag" title="Empleado vinculado" hidden>
                                        <i class="fas fa-circle-check"></i>
                                    </span>
                                </div>
                                <div class="um-suggestions" id="employeeSuggestions" role="listbox" hidden></div>
                                <input type="hidden" id="fEmployeeId" name="employee_id">
                                <small class="um-error" data-error-for="name"></small>
                            </div>

                            <div class="um-field">
                                <label for="fUsername">Usuario <em>*</em></label>
                                <div class="um-input-icon">
                                    <i class="fas fa-at"></i>
                                    <input type="text" id="fUsername" name="username" maxlength="255"
                                        placeholder="nombre.apellido" required>
                                </div>
                                <small class="um-error" data-error-for="username"></small>
                            </div>

                            <div class="um-field">
                                <label for="fEmail">Correo institucional <em>*</em></label>
                                <div class="um-input-icon">
                                    <i class="fas fa-envelope"></i>
                                    <input type="email" id="fEmail" name="email" maxlength="255"
                                        placeholder="correo@vincoenergy.com" required>
                                </div>
                                <small class="um-error" data-error-for="email"></small>
                            </div>

                            <div class="um-field">
                                <label for="fPassword">Contraseña <em id="pwdRequiredMark">*</em></label>
                                <div class="um-input-icon um-input-actions">
                                    <i class="fas fa-lock"></i>
                                    <input type="password" id="fPassword" name="password" minlength="8"
                                        placeholder="Mínimo 8 caracteres" autocomplete="new-password">
                                    <button type="button" class="um-inline-btn" id="btnPwdToggle" title="Mostrar / ocultar">
                                        <i class="fas fa-eye"></i>
                                    </button>
                                    <button type="button" class="um-inline-btn" id="btnPwdGenerate" title="Generar contraseña segura">
                                        <i class="fas fa-wand-magic-sparkles"></i>
                                    </button>
                                </div>
                                <small class="um-hint" id="pwdHint">Usa la varita para generar una contraseña segura.</small>
                                <small class="um-error" data-error-for="password"></small>
                            </div>

                            <div class="um-field">
                                <label for="fRole">Rol <em>*</em></label>
                                <div class="um-input-icon">
                                    <i class="fas fa-user-tag"></i>
                                    <select id="fRole" name="role_id" required>
                                        <option value="" disabled selected>Seleccionar rol</option>
                                        @foreach ($roles as $roleId => $roleName)
                                            <option value="{{ $roleId }}">{{ $roleName }}</option>
                                        @endforeach
                                    </select>
                                </div>
                                <small class="um-error" data-error-for="role_id"></small>
                            </div>

                            <div class="um-field um-field--full">
                                <label>Estado de la cuenta</label>
                                <div class="um-segmented">
                                    <label>
                                        <input type="radio" name="status" value="active" checked>
                                        <span><i class="fas fa-check-circle"></i> Activo</span>
                                    </label>
                                    <label>
                                        <input type="radio" name="status" value="inactive">
                                        <span><i class="fas fa-ban"></i> Inactivo</span>
                                    </label>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {{-- ─────────── PESTAÑA 2: MÓDULOS ─────────── --}}
                <section class="um-pane" id="tabModules" role="tabpanel">
                    <div class="um-pane-toolbar">
                        <div class="um-search um-search--sm">
                            <i class="fas fa-search"></i>
                            <input type="search" id="moduleSearch" placeholder="Buscar módulo o acceso…">
                        </div>
                        <div class="um-pane-actions">
                            <button type="button" class="btn btn-ghost btn-sm" id="modulesAll">
                                <i class="fas fa-check-double"></i> Marcar todo
                            </button>
                            <button type="button" class="btn btn-ghost btn-sm" id="modulesNone">
                                <i class="fas fa-eraser"></i> Limpiar
                            </button>
                        </div>
                    </div>

                    <p class="um-hint um-hint--block">
                        Activa el interruptor para dar acceso a todo el módulo, o marca solo los submódulos necesarios.
                    </p>

                    <div class="um-modules" id="modulesGrid">
                        @foreach ($modules as $moduleKey => $module)
                            <article class="um-module" data-module="{{ $moduleKey }}"
                                data-search="{{ mb_strtolower($module['label'] . ' ' . implode(' ', $module['permissions'])) }}">
                                <header class="um-module-head">
                                    <span class="um-module-icon"><i class="fas {{ $module['icon'] }}"></i></span>
                                    <div class="um-module-name">
                                        <strong>{{ $module['label'] }}</strong>
                                        <small><span class="js-count">0</span> de {{ count($module['permissions']) }} accesos</small>
                                    </div>
                                    <label class="um-switch" title="Todo el módulo">
                                        <input type="checkbox" class="js-module-master" data-module="{{ $moduleKey }}">
                                        <span class="um-switch-track"><span class="um-switch-thumb"></span></span>
                                    </label>
                                </header>
                                <div class="um-module-body">
                                    @foreach ($module['permissions'] as $permKey => $permLabel)
                                        <label class="um-check">
                                            <input type="checkbox" class="js-module-perm"
                                                name="permissions[{{ $moduleKey }}][{{ $permKey }}]"
                                                data-module="{{ $moduleKey }}" data-perm="{{ $permKey }}" value="1">
                                            <span class="um-check-box"><i class="fas fa-check"></i></span>
                                            <span class="um-check-label">{{ $permLabel }}</span>
                                        </label>
                                    @endforeach
                                </div>
                            </article>
                        @endforeach
                    </div>
                </section>

                {{-- ─────────── PESTAÑA 3: PERMISOS DIRECTOS ─────────── --}}
                <section class="um-pane" id="tabDirect" role="tabpanel">
                    <div class="um-pane-toolbar">
                        <div class="um-search um-search--sm">
                            <i class="fas fa-search"></i>
                            <input type="search" id="directSearch" placeholder="Buscar permiso…">
                        </div>
                        <div class="um-pane-actions">
                            <button type="button" class="btn btn-ghost btn-sm" id="directExpand">
                                <i class="fas fa-up-right-and-down-left-from-center"></i> Expandir
                            </button>
                            <button type="button" class="btn btn-ghost btn-sm" id="directNone">
                                <i class="fas fa-eraser"></i> Limpiar
                            </button>
                        </div>
                    </div>

                    <p class="um-hint um-hint--block">
                        Permisos puntuales (aprobar, exportar, eliminar…) agrupados por el módulo al que pertenecen.
                    </p>

                    <div class="um-direct" id="directGroups">
                        <div class="um-loading"><span class="um-spinner"></span> Cargando permisos…</div>
                    </div>
                </section>
            </form>

            <footer class="um-modal-foot">
                <div class="um-summary" id="accessSummary">
                    <i class="fas fa-shield-halved"></i> Sin accesos asignados
                </div>
                <div class="um-foot-actions">
                    <button type="button" class="btn btn-cancel" data-close-modal>Cancelar</button>
                    <button type="button" class="btn btn-ghost" id="btnNext">
                        Siguiente <i class="fas fa-arrow-right"></i>
                    </button>
                    <button type="submit" class="btn btn-save" form="userForm" id="btnSave">
                        <i class="fas fa-save"></i> Guardar usuario
                    </button>
                </div>
            </footer>
        </div>
    </div>

    {{-- Catálogo de módulos para el JS (nombres, íconos y agrupación de permisos directos) --}}
    <script type="application/json" id="modulesCatalog">@json($modules)</script>
@endsection

@push('scripts')
    <script src="{{ asset('assets/js/systems/user-management/users.js') }}"></script>
@endpush
