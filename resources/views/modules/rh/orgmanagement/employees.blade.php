@extends('modules.rh.orgmanagement.index')

@push('styles')
    <link href="{{ asset('assets/css/rh/orgmanagement/employees.css') }}" rel="stylesheet">
@endpush

@section('content')
    <div class="employees-page">

        {{-- Resumen (también filtra por estado) --}}
        <div class="emp-stats" role="group" aria-label="Filtrar por estado">
            <button type="button" class="stat-tile is-active" data-status="">
                <span class="stat-icon"><i class="fas fa-users"></i></span>
                <span class="stat-text"><strong id="statTotal">0</strong><span>Total</span></span>
            </button>
            <button type="button" class="stat-tile tile-active" data-status="active">
                <span class="stat-icon"><i class="fas fa-user-check"></i></span>
                <span class="stat-text"><strong id="statActive">0</strong><span>Activos</span></span>
            </button>
            <button type="button" class="stat-tile tile-inactive" data-status="inactive">
                <span class="stat-icon"><i class="fas fa-user-slash"></i></span>
                <span class="stat-text"><strong id="statInactive">0</strong><span>Inactivos</span></span>
            </button>
        </div>

        {{-- Filtros --}}
        <div class="filters-bar">
            <div class="search-box">
                <i class="fas fa-search"></i>
                <input type="text" id="searchInput" placeholder="Buscar por nombre o número de empleado..."
                    autocomplete="off">
                <button type="button" class="search-clear" id="btnClearSearch" aria-label="Limpiar búsqueda" hidden>
                    <i class="fas fa-xmark"></i>
                </button>
            </div>

            <select id="filterArea" class="filter-select" aria-label="Filtrar por área">
                <option value="">Todas las áreas</option>
            </select>

            <select id="filterStatus" class="filter-select" aria-label="Filtrar por estado">
                <option value="">Todos los estados</option>
                <option value="active">Activo</option>
                <option value="inactive">Inactivo</option>
            </select>

            <button type="button" class="btn btn-primary btn-new" id="btnNuevaAlta">
                <i class="fas fa-user-plus"></i> Nueva alta
            </button>
        </div>

        {{-- Tabla --}}
        <div class="table-card">
            <div class="table-wrapper">
                <table class="employees-table" id="employeesTable">
                    <thead>
                        <tr>
                            <th class="col-photo"></th>
                            <th>Empleado</th>
                            <th>Puesto</th>
                            <th>Área</th>
                            <th>Estado</th>
                            <th>Fecha de ingreso</th>
                            <th class="col-actions">Acciones</th>
                        </tr>
                    </thead>
                    <tbody id="employeesTableBody"></tbody>
                </table>

                <div class="empty-state" id="emptyState" hidden>
                    <i class="fas fa-users-slash"></i>
                    <h3>No se encontraron empleados</h3>
                    <p>Ajusta la búsqueda o los filtros, o da de alta un nuevo empleado.</p>
                    <button type="button" class="btn btn-secondary btn-sm" id="btnClearFilters">
                        <i class="fas fa-rotate-left"></i> Limpiar filtros
                    </button>
                </div>
            </div>

            <div class="table-footer">
                <div class="footer-info">
                    <span id="resultsSummary">Mostrando 0 de 0 empleados</span>
                    <select id="perPageSelect" class="filter-select per-page-select" aria-label="Empleados por página">
                        <option value="6" selected>6 por página</option>
                        <option value="12">12 por página</option>
                        <option value="999999">Todos</option>
                    </select>
                </div>
                <div class="pagination" id="pagination"></div>
                <div></div>
            </div>
        </div>
    </div>
@endsection

@section('modals')
    {{-- Ficha del empleado --}}
    <div class="modal-overlay" id="viewModalOverlay" hidden>
        <div class="modal-view" role="dialog" aria-modal="true" aria-labelledby="viewModalTitle">
            <button type="button" class="vf-close" id="btnCloseViewModal" aria-label="Cerrar">
                <i class="fas fa-xmark"></i>
            </button>

            <div class="modal-body vf-body" id="viewContent"></div>

            <div class="modal-footer">
                <span class="vf-footnote" id="viewFootnote"></span>
                <div class="footer-spacer"></div>
                <button type="button" class="btn btn-secondary" id="btnCloseViewBtn">Cerrar</button>
                <button type="button" class="btn btn-primary" id="btnEditEmployee">
                    <i class="fas fa-pen"></i> Editar datos
                </button>
            </div>
        </div>
    </div>

    {{-- Alta / edición (asistente de 5 pasos) --}}
    <div class="modal-overlay" id="altaModalOverlay" hidden>
        <div class="modal-alta" role="dialog" aria-modal="true" aria-labelledby="altaModalTitle">
            <div class="modal-header">
                <h2 id="altaModalTitle"><i class="fas fa-user-plus"></i> Nueva alta de empleado</h2>
                <button type="button" class="btn-icon" id="btnCloseModal" aria-label="Cerrar">
                    <i class="fas fa-xmark"></i>
                </button>
            </div>

            <div class="steps-indicator" id="stepsIndicator">
                <div class="step-item active" data-step="1"><span class="step-circle">1</span><span
                        class="step-label">Identificación</span></div>
                <div class="step-item" data-step="2"><span class="step-circle">2</span><span class="step-label">Datos
                        personales</span></div>
                <div class="step-item" data-step="3"><span class="step-circle">3</span><span class="step-label">Puesto /
                        Estructura</span></div>
                <div class="step-item" data-step="4"><span class="step-circle">4</span><span class="step-label">Contacto /
                        Legal</span></div>
                <div class="step-item" data-step="5"><span class="step-circle">5</span><span
                        class="step-label">Confirmar</span></div>
            </div>

            <form id="formAlta" class="form-alta" novalidate>
                {{-- PASO 1 --}}
                <section class="form-step active" data-step="1">
                    <h3 class="step-title is-centered">Identificación y foto</h3>
                    <div class="photo-upload">
                        <div class="photo-preview" id="photoPreview" role="button" tabindex="0"
                            aria-label="Subir foto"><i class="fas fa-user"></i></div>
                        <div class="photo-actions">
                            <label for="photoInput" class="btn btn-secondary btn-sm"><i class="fas fa-camera"></i>
                                Subir foto</label>
                            <input type="file" id="photoInput" name="photo" accept="image/jpeg,image/png,image/webp"
                                hidden>
                            <button type="button" class="btn btn-ghost btn-sm" id="btnRemovePhoto" hidden>Quitar
                                foto</button>
                        </div>
                    </div>
                    <div class="field-group employee-number-field">
                        <label for="employeeNumber">Número de empleado <span class="req">*</span></label>
                        <input type="text" id="employeeNumber" name="employee_number" placeholder="Ej. VIN-001"
                            maxlength="50" autocomplete="off" required>
                        <p class="field-hint" id="employeeNumberHint">Debe ser único. Se guarda en mayúsculas.</p>
                        <p class="field-error"></p>
                    </div>
                </section>

                {{-- PASO 2 --}}
                <section class="form-step" data-step="2">
                    <h3 class="step-title">Datos personales</h3>
                    <div class="field-row">
                        <div class="field-group">
                            <label for="firstName">Primer nombre <span class="req">*</span></label>
                            <input type="text" id="firstName" name="first_name" placeholder="Ej. Juan" required>
                            <p class="field-error"></p>
                        </div>
                        <div class="field-group">
                            <label for="secondName">Segundo nombre</label>
                            <input type="text" id="secondName" name="second_name" placeholder="Ej. Carlos">
                        </div>
                    </div>
                    <div class="field-row">
                        <div class="field-group">
                            <label for="firstSurname">Primer apellido <span class="req">*</span></label>
                            <input type="text" id="firstSurname" name="first_surname" placeholder="Ej. Pérez" required>
                            <p class="field-error"></p>
                        </div>
                        <div class="field-group">
                            <label for="secondSurname">Segundo apellido</label>
                            <input type="text" id="secondSurname" name="second_surname" placeholder="Ej. López">
                        </div>
                    </div>
                    <div class="field-group">
                        <label for="fullName">Nombre completo</label>
                        <input type="text" id="fullName" placeholder="Se genera automáticamente" disabled>
                    </div>
                    <div class="field-row">
                        <div class="field-group">
                            <label for="gender">Género <span class="req">*</span></label>
                            <select id="gender" name="gender" required>
                                <option value="">Selecciona...</option>
                                <option value="Masculino">Masculino</option>
                                <option value="Femenino">Femenino</option>
                            </select>
                            <p class="field-error"></p>
                        </div>
                        <div class="field-group">
                            <label for="birthDate">Fecha de nacimiento <span class="req">*</span></label>
                            <input type="text" id="birthDate" name="birth_date" placeholder="dd/mm/aaaa" required>
                            <p class="field-error"></p>
                        </div>
                    </div>
                    <div class="field-row">
                        <div class="field-group">
                            <label for="nationality">Nacionalidad <span class="req">*</span></label>
                            <select id="nationality" name="nationality" required>
                                <option value="">Selecciona...</option>
                            </select>
                            <p class="field-hint">El texto se ajusta según el género.</p>
                            <p class="field-error"></p>
                        </div>
                        <div class="field-group">
                            <label for="secondNationality">Segunda nacionalidad (opcional)</label>
                            <select id="secondNationality" name="second_nationality">
                                <option value="">Ninguna</option>
                            </select>
                        </div>
                    </div>
                </section>

                {{-- PASO 3 --}}
                <section class="form-step" data-step="3">
                    <h3 class="step-title">Datos laborales y estructura</h3>
                    <div class="field-row">
                        <div class="field-group">
                            <label for="position">Puesto <span class="req">*</span></label>
                            <div class="input-group">
                                <input type="text" id="position" name="position" placeholder="Buscar puesto..."
                                    required autocomplete="off">
                                <button type="button" class="btn-icon" id="btnNewPosition"
                                    title="Escribir un puesto nuevo" aria-pressed="false"><i
                                        class="fas fa-pen-to-square"></i></button>
                            </div>
                            <div class="autocomplete-list" id="positionList" hidden></div>
                            <p class="field-error"></p>
                        </div>

                        <div class="field-group">
                            <label for="jobTitle">Título del puesto</label>
                            <div class="input-group">
                                <input type="text" id="jobTitle" name="job_title" placeholder="Buscar título..."
                                    autocomplete="off">
                                <button type="button" class="btn-icon" id="btnNewJobTitle"
                                    title="Escribir un título nuevo" aria-pressed="false"><i
                                        class="fas fa-pen-to-square"></i></button>
                            </div>
                            <div class="autocomplete-list" id="jobTitleList" hidden></div>
                        </div>
                    </div>
                    <div class="field-row">
                        <div class="field-group">
                            <label for="hireDate">Fecha de ingreso <span class="req">*</span></label>
                            <input type="text" id="hireDate" name="hire_date" placeholder="dd/mm/aaaa" required>
                            <p class="field-error"></p>
                        </div>
                        <div class="field-group">
                            <label for="employmentStatus">Estado <span class="req">*</span></label>
                            <select id="employmentStatus" name="employment_status" required>
                                <option value="active" selected>Activo</option>
                                <option value="inactive">Inactivo</option>
                            </select>
                            <p class="field-error"></p>
                        </div>
                    </div>
                    <div class="field-row">
                        <div class="field-group">
                            <label for="area">Área <span class="req">*</span></label>
                            <select id="area" name="area_id" required>
                                <option value="">Selecciona un área...</option>
                            </select>
                            <p class="field-error"></p>
                        </div>
                        <div class="field-group">
                            <label for="department">Departamento</label>
                            <select id="department" name="department_id" disabled>
                                <option value="">Selecciona un área primero...</option>
                            </select>
                        </div>
                    </div>
                    <div class="field-group">
                        <label for="managerSearch">Jefe directo</label>
                        <input type="text" id="managerSearch" placeholder="Buscar empleado por nombre..."
                            autocomplete="off">
                        <input type="hidden" id="manager" name="manager_id">
                        <div class="autocomplete-list" id="managerList" hidden></div>
                        <p class="field-error"></p>
                    </div>
                </section>

                {{-- PASO 4 --}}
                <section class="form-step" data-step="4">
                    <h3 class="step-title">Contacto, documentación y salud</h3>
                    <div class="field-row">
                        <div class="field-group">
                            <label for="phone">Teléfono</label>
                            <input type="tel" id="phone" name="phone" maxlength="20" placeholder="Ej. 55 1234 5678">
                        </div>
                        <div class="field-group">
                            <label for="personalEmail">Correo personal</label>
                            <input type="email" id="personalEmail" name="personal_email"
                                placeholder="Ej. juan.perez@correo.com">
                            <p class="field-error"></p>
                        </div>
                    </div>
                    <div class="field-row">
                        <div class="field-group">
                            <label for="rfc">RFC</label>
                            <input type="text" id="rfc" name="rfc" maxlength="13" placeholder="Ej. XAXX010101000">
                        </div>
                        <div class="field-group">
                            <label for="curp">CURP</label>
                            <input type="text" id="curp" name="unique_population_code" maxlength="18"
                                placeholder="Ej. ABC12345678901234">
                        </div>
                    </div>
                    <div class="field-row">
                        <div class="field-group">
                            <label for="nss">NSS</label>
                            <input type="text" id="nss" name="social_security_number" maxlength="11"
                                placeholder="Ej. 12345678901">
                        </div>
                        <div class="field-group">
                            <label for="bloodType">Tipo de sangre</label>
                            <select id="bloodType" name="blood_type">
                                <option value="">Selecciona...</option>
                                <option>O+</option>
                                <option>O-</option>
                                <option>A+</option>
                                <option>A-</option>
                                <option>B+</option>
                                <option>B-</option>
                                <option>AB+</option>
                                <option>AB-</option>
                            </select>
                        </div>
                    </div>
                    <div class="field-group">
                        <label for="medicalHistory">Antecedentes médicos relevantes</label>
                        <textarea id="medicalHistory" name="medical_history" rows="3"
                            placeholder="Alergias, padecimientos crónicos, etc. (opcional)"></textarea>
                    </div>
                </section>

                {{-- PASO 5 --}}
                <section class="form-step" data-step="5">
                    <h3 class="step-title">Revisa los datos antes de guardar</h3>
                    <div class="summary-grid" id="summaryGrid"></div>
                </section>
            </form>

            <div class="modal-footer">
                <button type="button" class="btn btn-ghost" id="btnPrevStep" hidden>
                    <i class="fas fa-arrow-left"></i> Atrás
                </button>
                <div class="footer-spacer"></div>
                <button type="button" class="btn btn-secondary" id="btnCancelAlta">Cancelar</button>
                <button type="button" class="btn btn-primary" id="btnNextStep">
                    Siguiente <i class="fas fa-arrow-right"></i>
                </button>
                <button type="button" class="btn btn-primary" id="btnSubmitAlta" hidden>
                    <i class="fas fa-check"></i> Guardar empleado
                </button>
            </div>
        </div>
    </div>
@endsection

@push('scripts')
    {{-- Datos iniciales: vienen con la página y la tabla se pinta sin esperar otra petición --}}
    @isset($bootstrap)
        <script type="application/json" id="employeesBootstrap">@json($bootstrap)</script>
    @endisset
    <script>
        (function() {
            'use strict';

            /* ======================================================================
               1. ESTADO Y CATÁLOGOS
            ====================================================================== */
            const URLS = {
                data: '/rh/orgmanagement/employees/data',
                store: '/rh/orgmanagement/employees',
                update: (id) => `/rh/orgmanagement/employees/${id}`,
            };
            const MAX_PHOTO_MB = 2;

            let employees = [];
            let areas = [];
            let managers = [];
            let positionList = [];
            let jobTitleList = [];
            let currentEditingId = null;
            let originalEmployeeNumber = '';

            const NATIONALITIES = [
                { m: 'Mexicano', f: 'Mexicana' },
                { m: 'Venezolano', f: 'Venezolana' },
                { m: 'Colombiano', f: 'Colombiana' },
                { m: 'Argentino', f: 'Argentina' },
                { m: 'Chileno', f: 'Chilena' },
                { m: 'Guatemalteco', f: 'Guatemalteca' },
                { m: 'Salvadoreño', f: 'Salvadoreña' },
                { m: 'Dominicano', f: 'Dominicana' },
                { m: 'Español', f: 'Española' },
                { m: 'Estadounidense', f: 'Estadounidense' },
            ];

            const STATUS_LABEL = { active: 'Activo', inactive: 'Inactivo' };
            const STATUS_BADGE_CLASS = { active: 'badge-active', inactive: 'badge-inactive' };

            const state = {
                search: '', filterArea: '', filterStatus: '',
                page: 1, perPage: 6, currentStep: 1, totalSteps: 5,
            };

            /* ======================================================================
               2. AYUDANTES
            ====================================================================== */
            const $ = (id) => document.getElementById(id);

            // Color de los botones de SweetAlert: primary-dark del tema del módulo
            const THEME_DARK = getComputedStyle(document.documentElement)
                .getPropertyValue('--primary-dark').trim() || '#35506b';
            const DANGER = '#dc2626';

            // Todo texto que viene de la base de datos se escapa antes de pintarlo
            function escapeHtml(value) {
                return String(value ?? '').replace(/[&<>"']/g, (c) => ({
                    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
                })[c]);
            }

            function escapeRegExp(text) {
                return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            }

            const normalizeNumber = (value) => String(value ?? '').trim().toUpperCase();

            function getInitials(name) {
                const parts = String(name ?? '').trim().split(/\s+/);
                return ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase();
            }

            function formatDate(isoDate) {
                if (!isoDate) return '—';
                const [y, m, d] = String(isoDate).substring(0, 10).split('-');
                return `${d}/${m}/${y}`;
            }

            function getImageUrl(path) {
                if (!path) return '';
                const cleanPath = path.replace('/storage/', '').replace('storage/', '');
                if (cleanPath.startsWith('data:') || cleanPath.startsWith('http')) return cleanPath;
                if (cleanPath.startsWith('assets/')) return `/${cleanPath}`;
                if (cleanPath.startsWith('rh/')) return `/systems/user-management/photo/${cleanPath}`;
                return `/${cleanPath}`;
            }

            const getCsrfToken = () => document.querySelector('meta[name="csrf-token"]').getAttribute('content');

            const toast = (icon, title) => Swal.fire({
                toast: true, position: 'top-end', icon, title,
                showConfirmButton: false, timer: 2600, timerProgressBar: true,
            });

            async function getJson(url) {
                const res = await fetch(url, { headers: { 'Accept': 'application/json' } });
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                return res.json();
            }

            /* --- Errores por campo --- */
            function setFieldError(field, message) {
                const group = field?.closest('.field-group');
                if (!group) return;
                group.classList.add('invalid');
                let error = group.querySelector('.field-error');
                if (!error) {
                    error = document.createElement('p');
                    error.className = 'field-error';
                    group.appendChild(error);
                }
                error.textContent = message;
            }

            function clearFieldError(field) {
                const group = field?.closest('.field-group');
                if (!group) return;
                group.classList.remove('invalid');
                const error = group.querySelector('.field-error');
                if (error) error.textContent = '';
            }

            /* ======================================================================
               3. CARGA DE DATOS
            ====================================================================== */
            /* Lista única y ordenada de un campo (puestos, títulos) */
            const uniqueSorted = (list, key) =>
                [...new Set(list.map((e) => (e[key] || '').trim()).filter(Boolean))]
                    .sort((a, b) => a.localeCompare(b, 'es'));

            /* Quita acentos y pasa a minúsculas: "mendez" encuentra "Méndez" */
            const searchKey = (text) => String(text ?? '')
                .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

            /* Recibe la lista del servidor y calcula una sola vez lo que se usa al filtrar.
               Jefes, puestos y títulos salen de la misma lista: no hace falta pedirlos aparte. */
            function setEmployees(list) {
                employees = (list || []).map((e) => ({
                    ...e,
                    _search: searchKey(`${e.full_name} ${e.employee_number}`),
                }));
                managers = employees.filter((e) => e.employment_status === 'active');
                positionList = uniqueSorted(employees, 'position');
                jobTitleList = uniqueSorted(employees, 'job_title');
            }

            function readBootstrap() {
                const node = $('employeesBootstrap');
                if (!node) return null;
                try {
                    return JSON.parse(node.textContent);
                } catch (error) {
                    return null;
                }
            }

            async function loadInitialData() {
                try {
                    // 1) Si la página ya trae los datos, se pintan al momento (0 peticiones extra)
                    let data = readBootstrap();
                    // 2) Si no, una sola petición con empleados y áreas
                    if (!data) {
                        showTableLoading();
                        data = await getJson(URLS.data + '?with=areas');
                    }

                    areas = data.areas || [];
                    setEmployees(Array.isArray(data) ? data : data.employees);

                    renderFilterOptions();
                    renderAreaOptions();
                    renderTable(true);
                } catch (error) {
                    console.error('Error al cargar los catálogos:', error);
                    showTableError();
                    Swal.fire({
                        icon: 'error',
                        title: 'No se pudieron cargar los datos',
                        text: 'Revisa tu conexión y recarga la página.',
                        confirmButtonColor: THEME_DARK,
                    });
                }
            }

            async function reloadEmployees() {
                try {
                    // Solo la lista de empleados; jefes, puestos y títulos se recalculan de ella
                    const data = await getJson(URLS.data);
                    setEmployees(Array.isArray(data) ? data : data.employees);
                    renderTable();
                } catch (error) {
                    console.error('Error al recargar empleados:', error);
                }
            }

            /* ======================================================================
               4. TABLA, RESUMEN Y PAGINACIÓN
            ====================================================================== */
            function showTableLoading() {
                $('emptyState').hidden = true;
                $('employeesTableBody').innerHTML = `
                    <tr><td colspan="7">
                        <div class="loader-container">
                            <div class="spinner"></div>
                            <span>Cargando empleados...</span>
                        </div>
                    </td></tr>`;
            }

            function showTableError() {
                $('employeesTableBody').innerHTML = `
                    <tr><td colspan="7">
                        <div class="empty-state">
                            <i class="fas fa-triangle-exclamation"></i>
                            <h3>No se pudo cargar la lista</h3>
                            <p>Recarga la página para intentarlo de nuevo.</p>
                        </div>
                    </td></tr>`;
            }

            function renderFilterOptions() {
                const select = $('filterArea');
                select.innerHTML = '<option value="">Todas las áreas</option>';
                areas.forEach((area) => select.add(new Option(area.name, area.id)));
            }

            function updateStats() {
                let active = 0;
                let inactive = 0;
                employees.forEach((e) => {
                    if (e.employment_status === 'active') active++;
                    else if (e.employment_status === 'inactive') inactive++;
                });
                $('statTotal').textContent = employees.length;
                $('statActive').textContent = active;
                $('statInactive').textContent = inactive;
                document.querySelectorAll('.stat-tile').forEach((tile) => {
                    tile.classList.toggle('is-active', tile.dataset.status === state.filterStatus);
                });
            }

            function getFilteredEmployees() {
                return employees.filter((emp) => {
                    const matchesSearch = state.search === '' || emp._search.includes(state.search);
                    const matchesArea = state.filterArea === '' || emp.area_id === Number(state.filterArea);
                    const matchesStatus = state.filterStatus === '' || emp.employment_status === state.filterStatus;
                    return matchesSearch && matchesArea && matchesStatus;
                });
            }

            function renderTable(animate = false) {
                const filtered = getFilteredEmployees();
                const totalPages = Math.max(1, Math.ceil(filtered.length / state.perPage));
                state.page = Math.min(state.page, totalPages);

                const start = (state.page - 1) * state.perPage;
                const pageItems = filtered.slice(start, start + state.perPage);

                const tbody = $('employeesTableBody');
                const fragment = document.createDocumentFragment();
                pageItems.forEach((emp, i) => fragment.appendChild(buildRow(emp, i, animate)));
                tbody.replaceChildren(fragment);
                $('emptyState').hidden = pageItems.length > 0;

                $('resultsSummary').textContent =
                    `Mostrando ${pageItems.length} de ${filtered.length} empleado${filtered.length === 1 ? '' : 's'}`;
                renderPagination(totalPages);
                updateStats();
            }

            function avatarHtml(emp) {
                return emp.photo
                    ? `<img src="${escapeHtml(getImageUrl(emp.photo))}" alt="${escapeHtml(emp.full_name)}" width="40" height="40" loading="lazy" decoding="async">`
                    : escapeHtml(getInitials(emp.full_name));
            }

            function buildRow(emp, index, animate) {
                const tr = document.createElement('tr');
                if (animate) {
                    tr.className = 'row-animate';
                    tr.style.animationDelay = `${index * 0.02}s`;
                }

                tr.innerHTML = `
                    <td class="col-photo"><div class="avatar">${avatarHtml(emp)}</div></td>
                    <td>
                        <div class="cell-employee">
                            <strong>${escapeHtml(emp.full_name)}</strong>
                            <span class="emp-number">${escapeHtml(emp.employee_number)}</span>
                        </div>
                    </td>
                    <td>${escapeHtml(emp.position || '—')}</td>
                    <td class="cell-muted">${escapeHtml(emp.area ? emp.area.name : '—')}</td>
                    <td><span class="badge ${STATUS_BADGE_CLASS[emp.employment_status] || ''}">${STATUS_LABEL[emp.employment_status] || '—'}</span></td>
                    <td class="cell-muted">${formatDate(emp.hire_date)}</td>
                    <td>
                        <div class="row-actions">
                            <button type="button" class="btn-icon view-btn" title="Ver ficha" aria-label="Ver ficha"><i class="fas fa-eye"></i></button>
                            <button type="button" class="btn-icon edit-btn" title="Editar" aria-label="Editar"><i class="fas fa-pen"></i></button>
                        </div>
                    </td>`;

                tr.querySelector('.view-btn').addEventListener('click', () => viewEmployee(emp.id));
                tr.querySelector('.edit-btn').addEventListener('click', () => editEmployee(emp.id));
                return tr;
            }

            function renderPagination(totalPages) {
                const container = $('pagination');
                container.innerHTML = '';
                const maxVisible = 5;

                const addButton = (html, disabled, active, onClick, label) => {
                    const btn = document.createElement('button');
                    btn.type = 'button';
                    btn.innerHTML = html;
                    btn.disabled = disabled;
                    if (label) btn.setAttribute('aria-label', label);
                    if (active) {
                        btn.classList.add('active');
                        btn.setAttribute('aria-current', 'page');
                    }
                    btn.addEventListener('click', onClick);
                    container.appendChild(btn);
                };

                addButton('<i class="fas fa-chevron-left"></i>', state.page === 1, false, () => {
                    state.page--;
                    renderTable();
                }, 'Página anterior');

                let startPage = Math.max(1, state.page - Math.floor(maxVisible / 2));
                let endPage = startPage + maxVisible - 1;
                if (endPage > totalPages) {
                    endPage = totalPages;
                    startPage = Math.max(1, endPage - maxVisible + 1);
                }

                for (let i = startPage; i <= endPage; i++) {
                    addButton(String(i), false, i === state.page, () => {
                        state.page = i;
                        renderTable();
                    });
                }

                addButton('<i class="fas fa-chevron-right"></i>', state.page === totalPages, false, () => {
                    state.page++;
                    renderTable();
                }, 'Página siguiente');
            }

            /* ======================================================================
               5. FICHA DEL EMPLEADO
            ====================================================================== */
            /* Fecha 'aaaa-mm-dd...' a Date local (sin desfase de zona horaria) */
            function parseDate(value) {
                if (!value) return null;
                const [y, m, d] = String(value).substring(0, 10).split('-').map(Number);
                return y && m && d ? new Date(y, m - 1, d) : null;
            }

            /* Años y meses completos entre dos fechas */
            function diffYearsMonths(from, to = new Date()) {
                let months = (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth());
                if (to.getDate() < from.getDate()) months--;
                return { years: Math.floor(months / 12), months: months % 12, total: months };
            }

            const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

            function seniorityText(hireDate) {
                const date = parseDate(hireDate);
                if (!date) return null;
                if (date > new Date()) return 'Aún no ingresa';
                const { years, months, total } = diffYearsMonths(date);
                if (total < 1) return 'Menos de 1 mes';
                if (years === 0) return plural(months, 'mes', 'meses');
                return months ? `${plural(years, 'año', 'años')} ${plural(months, 'mes', 'meses')}` : plural(years, 'año', 'años');
            }

            function ageText(birthDate) {
                const date = parseDate(birthDate);
                if (!date) return null;
                const { years } = diffYearsMonths(date);
                return years >= 0 ? plural(years, 'año', 'años') : null;
            }

            const longDate = (value) => {
                const date = parseDate(value);
                return date ? date.toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' }) : null;
            };

            /* Un dato de la ficha. Si está vacío se muestra "Sin registrar" en gris. */
            function vfItem(label, value, opts = {}) {
                const empty = value === null || value === undefined || String(value).trim() === '';
                let body = empty ? '<span class="vf-empty">Sin registrar</span>' : escapeHtml(value);
                if (!empty && opts.href) {
                    body = `<a href="${escapeHtml(opts.href)}">${body}</a>`;
                }
                const copy = !empty && opts.copy
                    ? `<button type="button" class="vf-copy" data-copy="${escapeHtml(value)}" title="Copiar ${escapeHtml(label)}" aria-label="Copiar ${escapeHtml(label)}"><i class="far fa-copy"></i></button>`
                    : '';
                return `
                    <div class="vf-item${opts.wide ? ' is-wide' : ''}">
                        <dt>${label}</dt>
                        <dd class="${opts.mono && !empty ? 'is-mono' : ''}">${body}${copy}</dd>
                    </div>`;
            }

            function vfSection(icon, title, items, wide = false) {
                return `
                    <section class="vf-section${wide ? ' is-wide' : ''}">
                        <h3><i class="fas ${icon}"></i>${title}</h3>
                        <dl class="vf-list">${items.join('')}</dl>
                    </section>`;
            }

            function viewEmployee(id) {
                const emp = employees.find((e) => e.id === id);
                if (!emp) return;

                const statusClass = STATUS_BADGE_CLASS[emp.employment_status] || '';
                const statusLabel = STATUS_LABEL[emp.employment_status] || 'Sin estado';
                const areaName = emp.area ? emp.area.name : '';
                const deptName = emp.department ? emp.department.name : '';
                const managerName = emp.manager ? emp.manager.full_name : '';
                const role = [emp.position, areaName].filter(Boolean).map(escapeHtml).join('<span class="vf-dot">·</span>');

                const photo = emp.photo
                    ? `<img src="${escapeHtml(getImageUrl(emp.photo))}" alt="${escapeHtml(emp.full_name)}" decoding="async">`
                    : `<span>${escapeHtml(getInitials(emp.full_name))}</span>`;

                const seniority = seniorityText(emp.hire_date);
                const age = ageText(emp.birth_date);
                const fact = (icon, label, value, sub) => `
                    <div class="vf-fact">
                        <span class="vf-fact-icon"><i class="fas ${icon}"></i></span>
                        <div>
                            <span class="vf-fact-label">${label}</span>
                            <strong>${value ? escapeHtml(value) : '<span class="vf-empty">Sin registrar</span>'}</strong>
                            ${sub ? `<small>${escapeHtml(sub)}</small>` : ''}
                        </div>
                    </div>`;

                const phoneHref = emp.phone ? `tel:${String(emp.phone).replace(/[^\d+]/g, '')}` : null;
                const mailHref = emp.personal_email ? `mailto:${emp.personal_email}` : null;

                $('viewContent').innerHTML = `
                    <header class="vf-hero">
                        <div class="vf-photo">${photo}</div>
                        <div class="vf-identity">
                            <span class="vf-eyebrow">Ficha del empleado</span>
                            <h2 id="viewModalTitle">${escapeHtml(emp.full_name)}</h2>
                            ${role ? `<p class="vf-role">${role}</p>` : ''}
                            <div class="vf-tags">
                                <button type="button" class="vf-number" data-copy="${escapeHtml(emp.employee_number)}" title="Copiar número de empleado">
                                    <i class="fas fa-hashtag"></i>${escapeHtml(emp.employee_number)}<i class="far fa-copy"></i>
                                </button>
                                <span class="badge ${statusClass}">${statusLabel}</span>
                            </div>
                        </div>
                    </header>

                    <div class="vf-facts">
                        ${fact('fa-calendar-check', 'Antigüedad', seniority, emp.hire_date ? `Desde ${formatDate(emp.hire_date)}` : '')}
                        ${fact('fa-cake-candles', 'Edad', age, emp.birth_date ? `Nació ${formatDate(emp.birth_date)}` : '')}
                        ${fact('fa-user-tie', 'Jefe directo', managerName, emp.manager?.employee_number || '')}
                        ${fact('fa-droplet', 'Tipo de sangre', emp.blood_type, '')}
                    </div>

                    <div class="vf-sections">
                        ${vfSection('fa-briefcase', 'Datos laborales', [
                            vfItem('Puesto', emp.position),
                            vfItem('Título del puesto', emp.job_title),
                            vfItem('Área', areaName),
                            vfItem('Departamento', deptName),
                            vfItem('Fecha de ingreso', emp.hire_date ? formatDate(emp.hire_date) : ''),
                            vfItem('Estado', statusLabel),
                        ])}
                        ${vfSection('fa-user', 'Datos personales', [
                            vfItem('Nombre(s)', [emp.first_name, emp.second_name].filter(Boolean).join(' ')),
                            vfItem('Apellidos', [emp.first_surname, emp.second_surname].filter(Boolean).join(' ')),
                            vfItem('Género', emp.gender),
                            vfItem('Fecha de nacimiento', emp.birth_date ? formatDate(emp.birth_date) : ''),
                            vfItem('Nacionalidad', emp.nationality, { wide: true }),
                        ])}
                        ${vfSection('fa-address-book', 'Contacto', [
                            vfItem('Teléfono', emp.phone, { href: phoneHref, copy: true, wide: true }),
                            vfItem('Correo personal', emp.personal_email, { href: mailHref, copy: true, wide: true }),
                        ])}
                        ${vfSection('fa-file-contract', 'Documentos', [
                            vfItem('RFC', emp.rfc, { mono: true, copy: true }),
                            vfItem('CURP', emp.unique_population_code, { mono: true, copy: true }),
                            vfItem('NSS', emp.social_security_number, { mono: true, copy: true }),
                        ])}
                        <section class="vf-section is-wide">
                            <h3><i class="fas fa-notes-medical"></i>Antecedentes médicos</h3>
                            <p class="vf-note${emp.medical_history ? '' : ' is-empty'}">${escapeHtml(emp.medical_history || 'Sin antecedentes registrados.')}</p>
                        </section>
                    </div>`;

                $('viewFootnote').textContent = emp.created_at ? `Registrado el ${longDate(emp.created_at)}` : '';

                $('btnEditEmployee').onclick = () => {
                    closeViewModal();
                    editEmployee(id);
                };
                $('viewContent').scrollTop = 0;
                $('viewModalOverlay').hidden = false;
                $('btnCloseViewBtn').focus();
            }

            /* Botones de copiar dentro de la ficha */
            async function copyFromFicha(event) {
                const btn = event.target.closest('[data-copy]');
                if (!btn) return;
                try {
                    await navigator.clipboard.writeText(btn.dataset.copy);
                    toast('success', 'Copiado');
                } catch (error) {
                    toast('info', 'No se pudo copiar; selecciónalo a mano.');
                }
            }

            function closeViewModal() {
                $('viewModalOverlay').hidden = true;
            }

            /* ======================================================================
               6. ALTA / EDICIÓN
            ====================================================================== */
            function setNumberHint() {
                const hint = $('employeeNumberHint');
                if (currentEditingId) {
                    hint.innerHTML = `<i class="fas fa-circle-info"></i>Número actual: <strong>${escapeHtml(originalEmployeeNumber)}</strong>. Puedes cambiarlo; no debe repetirse.`;
                } else {
                    hint.textContent = 'Debe ser único. Se guarda en mayúsculas.';
                }
            }

            function openModal() {
                currentEditingId = null;
                originalEmployeeNumber = '';
                resetForm();
                $('altaModalTitle').innerHTML = '<i class="fas fa-user-plus"></i> Nueva alta de empleado';
                $('btnSubmitAlta').innerHTML = '<i class="fas fa-check"></i> Guardar empleado';
                setNumberHint();
                goToStep(1);
                $('altaModalOverlay').hidden = false;
                setTimeout(() => $('employeeNumber').focus(), 80);
            }

            function editEmployee(id) {
                const emp = employees.find((e) => e.id === id);
                if (!emp) return;

                resetForm();
                currentEditingId = id;
                originalEmployeeNumber = emp.employee_number || '';

                // El número de empleado SÍ se puede cambiar al editar
                $('employeeNumber').value = emp.employee_number || '';
                $('firstName').value = emp.first_name || '';
                $('secondName').value = emp.second_name || '';
                $('firstSurname').value = emp.first_surname || '';
                $('secondSurname').value = emp.second_surname || '';
                $('fullName').value = emp.full_name || '';
                $('gender').value = emp.gender || '';

                renderNationalityOptions(emp.gender);
                const nats = emp.nationality ? emp.nationality.split(', ') : [];
                $('nationality').value = nats[0] || '';
                $('secondNationality').value = nats[1] || '';

                if (emp.birth_date && $('birthDate')._flatpickr) {
                    $('birthDate')._flatpickr.setDate(formatDate(emp.birth_date), true, 'd/m/Y');
                }
                if (emp.hire_date && $('hireDate')._flatpickr) {
                    $('hireDate')._flatpickr.setDate(formatDate(emp.hire_date), true, 'd/m/Y');
                }

                $('position').value = emp.position || '';
                $('jobTitle').value = emp.job_title || '';
                $('employmentStatus').value = emp.employment_status || 'active';
                $('area').value = emp.area_id || '';
                fillDepartments(emp.area_id, emp.department_id);

                $('managerSearch').value = emp.manager ? emp.manager.full_name : '';
                $('manager').value = emp.manager_id || '';
                $('phone').value = emp.phone || '';
                $('personalEmail').value = emp.personal_email || '';
                $('rfc').value = emp.rfc || '';
                $('curp').value = emp.unique_population_code || '';
                $('nss').value = emp.social_security_number || '';
                $('bloodType').value = emp.blood_type || '';
                $('medicalHistory').value = emp.medical_history || '';

                if (emp.photo) {
                    $('photoPreview').innerHTML = `<img src="${escapeHtml(getImageUrl(emp.photo))}" alt="">`;
                    $('btnRemovePhoto').hidden = true; // la foto guardada solo se reemplaza subiendo otra
                }

                $('altaModalTitle').innerHTML = '<i class="fas fa-pen"></i> Editar empleado';
                $('btnSubmitAlta').innerHTML = '<i class="fas fa-save"></i> Guardar cambios';
                setNumberHint();
                goToStep(1);
                $('altaModalOverlay').hidden = false;
            }

            function closeModal() {
                $('altaModalOverlay').hidden = true;
                resetForm();
                currentEditingId = null;
                originalEmployeeNumber = '';
            }

            function confirmClose() {
                Swal.fire({
                    title: currentEditingId ? '¿Salir sin guardar los cambios?' : '¿Cancelar el alta?',
                    text: 'Lo que capturaste se perderá.',
                    icon: 'warning',
                    showCancelButton: true,
                    confirmButtonText: 'Sí, salir',
                    cancelButtonText: 'Seguir editando',
                    confirmButtonColor: DANGER,
                    cancelButtonColor: THEME_DARK,
                    reverseButtons: true,
                }).then((result) => {
                    if (result.isConfirmed) closeModal();
                });
            }

            function goToStep(step) {
                state.currentStep = step;
                document.querySelectorAll('.form-step').forEach((section) => {
                    section.classList.toggle('active', Number(section.dataset.step) === step);
                });
                document.querySelectorAll('.step-item').forEach((item) => {
                    const itemStep = Number(item.dataset.step);
                    item.classList.toggle('active', itemStep === step);
                    item.classList.toggle('completed', itemStep < step);
                });
                $('btnPrevStep').hidden = step === 1;
                $('btnNextStep').hidden = step === state.totalSteps;
                $('btnSubmitAlta').hidden = step !== state.totalSteps;
                $('formAlta').scrollTop = 0;
                if (step === state.totalSteps) buildSummary();
            }

            /* --- Número de empleado: obligatorio y sin repetir --- */
            function checkEmployeeNumber() {
                const field = $('employeeNumber');
                const value = normalizeNumber(field.value);

                if (!value) {
                    setFieldError(field, 'El número de empleado es obligatorio.');
                    return false;
                }

                const duplicate = employees.find((e) =>
                    normalizeNumber(e.employee_number) === value && e.id !== currentEditingId);
                if (duplicate) {
                    setFieldError(field, `Ese número ya lo tiene ${duplicate.full_name}.`);
                    return false;
                }

                clearFieldError(field);
                return true;
            }

            function validateStep(step) {
                const section = document.querySelector(`.form-step[data-step="${step}"]`);
                let firstInvalid = null;

                section.querySelectorAll('[required]').forEach((field) => {
                    if (field.id === 'employeeNumber') return;
                    if (!String(field.value || '').trim()) {
                        setFieldError(field, 'Este campo es obligatorio.');
                        firstInvalid = firstInvalid || field;
                    } else {
                        clearFieldError(field);
                    }
                });

                if (step === 1 && !checkEmployeeNumber()) {
                    firstInvalid = firstInvalid || $('employeeNumber');
                }

                if (step === 3) {
                    // Si escribieron un jefe pero no lo eligieron de la lista
                    if ($('managerSearch').value.trim() && !$('manager').value) {
                        setFieldError($('managerSearch'), 'Elige al jefe directo de la lista.');
                        firstInvalid = firstInvalid || $('managerSearch');
                    } else {
                        clearFieldError($('managerSearch'));
                    }
                }

                if (step === 4) {
                    const email = $('personalEmail');
                    if (email.value.trim() && !email.checkValidity()) {
                        setFieldError(email, 'El correo no es válido.');
                        firstInvalid = firstInvalid || email;
                    } else {
                        clearFieldError(email);
                    }
                }

                if (firstInvalid) {
                    firstInvalid.focus();
                    toast('warning', 'Revisa los campos marcados en rojo');
                    return false;
                }
                return true;
            }

            /* ======================================================================
               7. FORMULARIO
            ====================================================================== */
            function updateFullName() {
                $('fullName').value = ['firstName', 'secondName', 'firstSurname', 'secondSurname']
                    .map((id) => $(id).value.trim()).filter(Boolean).join(' ');
            }

            function renderNationalityOptions(gender) {
                const select1 = $('nationality');
                const select2 = $('secondNationality');
                const val1 = select1.value;
                const val2 = select2.value;

                select1.innerHTML = '<option value="">Selecciona...</option>';
                select2.innerHTML = '<option value="">Ninguna</option>';

                NATIONALITIES.forEach((nat) => {
                    const text = gender === 'Masculino' ? nat.m : (gender === 'Femenino' ? nat.f : `${nat.m} / ${nat.f}`);
                    select1.add(new Option(text, text));
                    select2.add(new Option(text, text));
                });

                // Si cambió el género, se busca la misma nacionalidad en su otra forma
                const match = (value) => {
                    if (!value) return '';
                    const nat = NATIONALITIES.find((n) => [n.m, n.f, `${n.m} / ${n.f}`].includes(value));
                    if (!nat) return value;
                    return gender === 'Masculino' ? nat.m : (gender === 'Femenino' ? nat.f : `${nat.m} / ${nat.f}`);
                };
                select1.value = match(val1);
                select2.value = match(val2);
            }

            function renderAreaOptions() {
                const select = $('area');
                select.innerHTML = '<option value="">Selecciona un área...</option>';
                areas.forEach((area) => select.add(new Option(area.name, area.id)));
            }

            function fillDepartments(areaId, selectedId = '') {
                const deptSelect = $('department');
                const area = areas.find((a) => a.id === Number(areaId));

                if (!area) {
                    deptSelect.innerHTML = '<option value="">Selecciona un área primero...</option>';
                    deptSelect.disabled = true;
                    return;
                }
                if (!area.departments || area.departments.length === 0) {
                    deptSelect.innerHTML = '<option value="">Esta área no tiene departamentos</option>';
                    deptSelect.disabled = true;
                    return;
                }

                deptSelect.innerHTML = '<option value="">Selecciona un departamento...</option>';
                area.departments.forEach((dept) => deptSelect.add(new Option(dept.name, dept.id)));
                deptSelect.disabled = false;
                deptSelect.value = selectedId || '';
            }

            /* --- Autocompletado de puesto y título --- */
            function bindTextAutocomplete(inputId, listId, getData, btnNewId, placeholderSearch, placeholderWrite) {
                const input = $(inputId);
                const list = $(listId);
                const btnNew = $(btnNewId);
                input.placeholder = placeholderSearch;

                function showSuggestions() {
                    if (btnNew.classList.contains('active-mode')) return;

                    const term = input.value.trim().toLowerCase();
                    const data = getData();
                    const matches = (term ? data.filter((item) => item && item.toLowerCase().includes(term)) : data)
                        .slice(0, 10);

                    list.innerHTML = '';
                    if (matches.length === 0) {
                        list.innerHTML =
                            '<div class="autocomplete-empty"><i class="fas fa-search-minus"></i> Sin coincidencias. Usa el botón del lápiz para escribir uno nuevo.</div>';
                        list.hidden = false;
                        return;
                    }

                    const regex = term ? new RegExp(`(${escapeRegExp(term)})`, 'gi') : null;
                    matches.forEach((item) => {
                        const div = document.createElement('div');
                        const safe = escapeHtml(item);
                        div.innerHTML = regex ? safe.replace(regex, '<strong>$1</strong>') : safe;
                        div.addEventListener('mousedown', (e) => {
                            e.preventDefault();
                            input.value = item;
                            list.hidden = true;
                            clearFieldError(input);
                        });
                        list.appendChild(div);
                    });
                    list.hidden = false;
                }

                input.addEventListener('input', showSuggestions);
                input.addEventListener('focus', showSuggestions);
                input.addEventListener('blur', () => setTimeout(() => { list.hidden = true; }, 120));

                btnNew.addEventListener('click', () => {
                    const writing = btnNew.classList.toggle('active-mode');
                    btnNew.setAttribute('aria-pressed', String(writing));
                    btnNew.title = writing ? 'Volver a buscar en la lista' : btnNew.dataset.titleSearch;
                    input.placeholder = writing ? placeholderWrite : placeholderSearch;
                    if (writing) {
                        input.value = '';
                        list.hidden = true;
                    }
                    input.focus();
                });
                btnNew.dataset.titleSearch = btnNew.title;
            }

            /* --- Autocompletado de jefe directo --- */
            function bindManagerAutocomplete() {
                const input = $('managerSearch');
                const list = $('managerList');

                input.addEventListener('input', () => {
                    $('manager').value = ''; // si cambia el texto, hay que volver a elegir
                    const term = input.value.trim().toLowerCase();
                    list.innerHTML = '';
                    if (term.length < 2) {
                        list.hidden = true;
                        return;
                    }

                    const matches = managers
                        .filter((m) => m.id !== currentEditingId) // no puede ser su propio jefe
                        .filter((m) => String(m.full_name ?? '').toLowerCase().includes(term) ||
                            String(m.employee_number ?? '').toLowerCase().includes(term))
                        .slice(0, 6);

                    if (matches.length === 0) {
                        list.innerHTML = '<div class="autocomplete-empty">Sin coincidencias</div>';
                        list.hidden = false;
                        return;
                    }

                    matches.forEach((m) => {
                        const item = document.createElement('div');
                        item.innerHTML = `${escapeHtml(m.full_name)}<span class="autocomplete-sub">${escapeHtml(m.employee_number || '')} · ${escapeHtml(m.position || 'Sin puesto')}</span>`;
                        item.addEventListener('mousedown', (e) => {
                            e.preventDefault();
                            input.value = m.full_name;
                            $('manager').value = m.id;
                            list.hidden = true;
                            clearFieldError(input);
                        });
                        list.appendChild(item);
                    });
                    list.hidden = false;
                });

                input.addEventListener('blur', () => setTimeout(() => { list.hidden = true; }, 120));
            }

            /* --- Foto --- */
            function bindPhotoUpload() {
                const input = $('photoInput');
                const preview = $('photoPreview');
                const removeBtn = $('btnRemovePhoto');

                preview.addEventListener('click', () => input.click());
                preview.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        input.click();
                    }
                });

                input.addEventListener('change', () => {
                    const file = input.files[0];
                    if (!file) return;

                    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
                        input.value = '';
                        toast('error', 'La foto debe ser JPG, PNG o WEBP');
                        return;
                    }
                    if (file.size > MAX_PHOTO_MB * 1024 * 1024) {
                        input.value = '';
                        toast('error', `La foto no puede pesar más de ${MAX_PHOTO_MB} MB`);
                        return;
                    }

                    const reader = new FileReader();
                    reader.onload = (e) => {
                        preview.innerHTML = `<img src="${e.target.result}" alt="Vista previa">`;
                        removeBtn.hidden = false;
                    };
                    reader.readAsDataURL(file);
                });

                removeBtn.addEventListener('click', () => {
                    input.value = '';
                    removeBtn.hidden = true;
                    // Al editar, se vuelve a mostrar la foto que ya tenía
                    const emp = currentEditingId ? employees.find((e) => e.id === currentEditingId) : null;
                    preview.innerHTML = emp && emp.photo
                        ? `<img src="${escapeHtml(getImageUrl(emp.photo))}" alt="">`
                        : '<i class="fas fa-user"></i>';
                });
            }

            function initDatePickers() {
                if (typeof flatpickr === 'undefined') return;
                const config = {
                    dateFormat: 'd/m/Y',
                    maxDate: 'today',
                    allowInput: true,
                    locale: (flatpickr.l10ns && flatpickr.l10ns.es) ? flatpickr.l10ns.es : { firstDayOfWeek: 1 },
                    onChange: (dates, str, instance) => clearFieldError(instance.input),
                };
                flatpickr('#birthDate', config);
                flatpickr('#hireDate', config);
            }

            function buildSummary() {
                const nat1 = $('nationality').value;
                const nat2 = $('secondNationality').value;
                const areaOpt = $('area').selectedOptions[0];
                const deptOpt = $('department').selectedOptions[0];
                const number = normalizeNumber($('employeeNumber').value);
                const numberChanged = currentEditingId && number !== normalizeNumber(originalEmployeeNumber);

                const items = [
                    ['Número de empleado', number, numberChanged ? `Antes: ${originalEmployeeNumber}` : ''],
                    ['Nombre completo', $('fullName').value],
                    ['Género', $('gender').value],
                    ['Nacionalidad', [nat1, nat2].filter(Boolean).join(', ')],
                    ['Fecha de nacimiento', $('birthDate').value],
                    ['Puesto', $('position').value],
                    ['Título del puesto', $('jobTitle').value],
                    ['Área', $('area').value ? areaOpt?.textContent : ''],
                    ['Departamento', $('department').value ? deptOpt?.textContent : ''],
                    ['Fecha de ingreso', $('hireDate').value],
                    ['Estado', STATUS_LABEL[$('employmentStatus').value]],
                    ['Jefe directo', $('manager').value ? $('managerSearch').value : 'Sin jefe directo'],
                    ['Teléfono', $('phone').value],
                    ['Correo personal', $('personalEmail').value],
                ];

                $('summaryGrid').innerHTML = items.map(([label, value, note]) => `
                    <div class="summary-item ${note ? 'is-changed' : ''}">
                        <span>${label}</span>
                        <strong>${escapeHtml(value || '—')}</strong>
                        ${note ? `<small>${escapeHtml(note)}</small>` : ''}
                    </div>`).join('');
            }

            /* ======================================================================
               8. GUARDAR
            ====================================================================== */
            // Campo del formulario que corresponde a cada error del servidor
            const SERVER_FIELD = {
                employee_number: ['employeeNumber', 1],
                first_name: ['firstName', 2],
                first_surname: ['firstSurname', 2],
                gender: ['gender', 2],
                birth_date: ['birthDate', 2],
                nationality: ['nationality', 2],
                position: ['position', 3],
                hire_date: ['hireDate', 3],
                employment_status: ['employmentStatus', 3],
                area_id: ['area', 3],
                manager_id: ['managerSearch', 3],
                personal_email: ['personalEmail', 4],
            };

            async function submitAlta() {
                // Repaso final de todos los pasos antes de enviar
                for (let step = 1; step < state.totalSteps; step++) {
                    if (!validateStep(step)) {
                        goToStep(step);
                        validateStep(step);
                        return;
                    }
                }

                const btn = $('btnSubmitAlta');
                const originalText = btn.innerHTML;
                btn.disabled = true;
                btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Guardando...';

                const formData = new FormData($('formAlta'));
                formData.set('employee_number', normalizeNumber($('employeeNumber').value));
                // Un select deshabilitado no se envía: si el área no tiene departamentos, se manda vacío
                if ($('department').disabled) formData.set('department_id', '');
                if (currentEditingId) formData.append('_method', 'PUT');

                try {
                    const response = await fetch(currentEditingId ? URLS.update(currentEditingId) : URLS.store, {
                        method: 'POST',
                        headers: { 'X-CSRF-TOKEN': getCsrfToken(), 'Accept': 'application/json' },
                        body: formData,
                    });
                    const result = await response.json().catch(() => ({}));

                    if (response.status === 422 && result.errors) {
                        let firstStep = null;
                        Object.entries(result.errors).forEach(([key, messages]) => {
                            const target = SERVER_FIELD[key];
                            if (!target) return;
                            setFieldError($(target[0]), messages[0]);
                            firstStep = firstStep === null ? target[1] : Math.min(firstStep, target[1]);
                        });
                        if (result.errors.photo) firstStep = 1; // la foto está en el paso 1
                        if (firstStep !== null) goToStep(firstStep);

                        Swal.fire({
                            icon: 'warning',
                            title: 'Revisa los datos',
                            html: Object.values(result.errors).flat().map(escapeHtml).join('<br>'),
                            confirmButtonColor: THEME_DARK,
                        });
                        return;
                    }

                    if (!response.ok || result.success === false) {
                        throw new Error(result.message || 'No se pudo guardar. Intenta de nuevo.');
                    }

                    const wasEditing = Boolean(currentEditingId);
                    closeModal();
                    await reloadEmployees();
                    toast('success', wasEditing ? 'Cambios guardados' : 'Empleado registrado');
                } catch (error) {
                    Swal.fire({
                        icon: 'error',
                        title: 'No se pudo guardar',
                        text: error.message,
                        confirmButtonColor: THEME_DARK,
                    });
                } finally {
                    btn.disabled = false;
                    btn.innerHTML = originalText;
                }
            }

            function resetSearchModes() {
                [['btnNewPosition', 'position', 'Buscar puesto...'], ['btnNewJobTitle', 'jobTitle', 'Buscar título...']]
                .forEach(([btnId, inputId, placeholder]) => {
                    const btn = $(btnId);
                    btn.classList.remove('active-mode');
                    btn.setAttribute('aria-pressed', 'false');
                    if (btn.dataset.titleSearch) btn.title = btn.dataset.titleSearch;
                    $(inputId).placeholder = placeholder;
                });
            }

            function resetForm() {
                $('formAlta').reset();
                resetSearchModes();

                $('fullName').value = '';
                $('photoPreview').innerHTML = '<i class="fas fa-user"></i>';
                $('btnRemovePhoto').hidden = true;
                $('photoInput').value = '';
                fillDepartments('');
                $('manager').value = '';
                $('managerSearch').value = '';
                ['positionList', 'jobTitleList', 'managerList'].forEach((id) => { $(id).hidden = true; });

                renderNationalityOptions('');
                document.querySelectorAll('#formAlta .field-group.invalid').forEach((group) => {
                    group.classList.remove('invalid');
                });

                if ($('birthDate')._flatpickr) $('birthDate')._flatpickr.clear();
                if ($('hireDate')._flatpickr) $('hireDate')._flatpickr.clear();
            }

            /* ======================================================================
               9. EVENTOS
            ====================================================================== */
            function setStatusFilter(value) {
                state.filterStatus = value;
                state.page = 1;
                $('filterStatus').value = value;
                renderTable();
            }

            function clearFilters() {
                state.search = '';
                state.filterArea = '';
                $('searchInput').value = '';
                $('filterArea').value = '';
                $('btnClearSearch').hidden = true;
                setStatusFilter('');
            }

            function bindEvents() {
                let searchTimer;
                $('searchInput').addEventListener('input', (e) => {
                    $('btnClearSearch').hidden = !e.target.value;
                    clearTimeout(searchTimer);
                    searchTimer = setTimeout(() => {
                        state.search = searchKey(e.target.value.trim());
                        state.page = 1;
                        renderTable();
                    }, 150);
                });
                $('btnClearSearch').addEventListener('click', () => {
                    $('searchInput').value = '';
                    $('btnClearSearch').hidden = true;
                    state.search = '';
                    state.page = 1;
                    renderTable();
                    $('searchInput').focus();
                });
                $('filterArea').addEventListener('change', (e) => {
                    state.filterArea = e.target.value;
                    state.page = 1;
                    renderTable();
                });
                $('filterStatus').addEventListener('change', (e) => setStatusFilter(e.target.value));
                document.querySelectorAll('.stat-tile').forEach((tile) => {
                    tile.addEventListener('click', () => setStatusFilter(tile.dataset.status));
                });
                $('perPageSelect').addEventListener('change', (e) => {
                    state.perPage = Number(e.target.value);
                    state.page = 1;
                    renderTable();
                });
                $('btnClearFilters').addEventListener('click', clearFilters);

                // Modales
                $('btnNuevaAlta').addEventListener('click', openModal);
                $('btnCloseModal').addEventListener('click', confirmClose);
                $('btnCancelAlta').addEventListener('click', confirmClose);
                $('altaModalOverlay').addEventListener('click', (e) => {
                    if (e.target.id === 'altaModalOverlay') confirmClose();
                });

                $('btnCloseViewModal').addEventListener('click', closeViewModal);
                $('viewContent').addEventListener('click', copyFromFicha);
                $('btnCloseViewBtn').addEventListener('click', closeViewModal);
                $('viewModalOverlay').addEventListener('click', (e) => {
                    if (e.target.id === 'viewModalOverlay') closeViewModal();
                });

                document.addEventListener('keydown', (e) => {
                    if (e.key !== 'Escape' || document.querySelector('.swal2-container')) return;
                    if (!$('viewModalOverlay').hidden) closeViewModal();
                    else if (!$('altaModalOverlay').hidden) confirmClose();
                });

                // Asistente
                $('btnNextStep').addEventListener('click', () => {
                    if (validateStep(state.currentStep) && state.currentStep < state.totalSteps) {
                        goToStep(state.currentStep + 1);
                    }
                });
                $('btnPrevStep').addEventListener('click', () => {
                    if (state.currentStep > 1) goToStep(state.currentStep - 1);
                });
                $('btnSubmitAlta').addEventListener('click', submitAlta);

                // Enter en un campo = "Siguiente" (no envía el formulario)
                $('formAlta').addEventListener('submit', (e) => e.preventDefault());
                $('formAlta').addEventListener('keydown', (e) => {
                    if (e.key !== 'Enter' || e.target.tagName === 'TEXTAREA') return;
                    e.preventDefault();
                    if (state.currentStep < state.totalSteps) $('btnNextStep').click();
                });

                // Número de empleado: se revisa al salir del campo
                $('employeeNumber').addEventListener('input', () => clearFieldError($('employeeNumber')));
                $('employeeNumber').addEventListener('blur', () => {
                    if ($('employeeNumber').value.trim()) checkEmployeeNumber();
                });

                // Quitar el error en cuanto el campo se llena
                $('formAlta').addEventListener('input', (e) => {
                    if (e.target.matches('[required]') && String(e.target.value).trim()) clearFieldError(e.target);
                });
                $('formAlta').addEventListener('change', (e) => {
                    if (e.target.matches('[required]') && String(e.target.value).trim()) clearFieldError(e.target);
                });

                ['firstName', 'secondName', 'firstSurname', 'secondSurname'].forEach((id) => {
                    $(id).addEventListener('input', updateFullName);
                });
                $('gender').addEventListener('change', (e) => renderNationalityOptions(e.target.value));
                $('area').addEventListener('change', (e) => fillDepartments(e.target.value));

                bindManagerAutocomplete();
                bindPhotoUpload();
                bindTextAutocomplete('position', 'positionList', () => positionList, 'btnNewPosition',
                    'Buscar puesto...', 'Escribe el puesto nuevo...');
                bindTextAutocomplete('jobTitle', 'jobTitleList', () => jobTitleList, 'btnNewJobTitle',
                    'Buscar título...', 'Escribe el título nuevo...');
            }

            /* ======================================================================
               10. INICIO
            ====================================================================== */
            async function init() {
                initDatePickers();
                renderNationalityOptions('');
                bindEvents();
                await loadInitialData();
            }

            if (document.readyState === 'loading') {
                document.addEventListener('DOMContentLoaded', init);
            } else {
                init();
            }
        })();
    </script>
@endpush
