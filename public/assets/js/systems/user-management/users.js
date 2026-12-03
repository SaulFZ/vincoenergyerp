/* ══════════════════════════════════════════════
   GESTIÓN DE USUARIOS — Vista: Usuarios y permisos
   ══════════════════════════════════════════════ */
(function () {
    'use strict';

    const app = document.getElementById('usersApp');
    if (!app) return;

    // ─────────── Configuración ───────────
    const URLS = {
        users: app.dataset.usersUrl,
        store: app.dataset.storeUrl,
        update: id => app.dataset.updateUrl.replace('__ID__', id),
        destroy: id => app.dataset.destroyUrl.replace('__ID__', id),
        permissions: app.dataset.permissionsUrl,
        search: app.dataset.searchUrl,
        photoBase: app.dataset.photoBase,
        defaultPhoto: app.dataset.defaultPhoto,
    };

    let MODULES = {};
    try {
        MODULES = JSON.parse(document.getElementById('modulesCatalog')?.textContent || '{}');
    } catch (e) {
        console.error('Catálogo de módulos inválido', e);
    }

    const PER_PAGE = 10;                                   // usuarios por página (fijo)
    const TABS = ['tabData', 'tabModules', 'tabDirect'];
    const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
    const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

    const state = {
        users: [],            // en el orden que envía el servidor (del primero al último registrado)
        filtered: [],
        page: 1,
        editingId: null,
        viewingId: null,
        directPermissions: [],
        directLoaded: false,
        pendingDirect: [],
        employee: null,       // { id, full_name, employee_number, photo }
        hadPhoto: false,
        photoRemoved: false,
        dirty: false,
        saving: false,
        searchSeq: 0,
    };

    // ─────────── Utilidades ───────────
    const $ = (sel, ctx = document) => ctx.querySelector(sel);
    const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
    const csrf = () => document.querySelector('meta[name="csrf-token"]').content;

    function escapeHtml(value) {
        return String(value ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    function normalize(value) {
        return String(value ?? '')
            .toLowerCase()
            .normalize('NFD')
            .replace(/[̀-ͯ]/g, '');
    }

    function debounce(fn, wait = 250) {
        let t;
        return (...args) => {
            clearTimeout(t);
            t = setTimeout(() => fn(...args), wait);
        };
    }

    function initials(name) {
        const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
        if (!parts.length) return '?';
        return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
    }

    function photoUrl(path) {
        if (!path) return null;
        if (/^(https?:|data:)/.test(path)) return path;
        const clean = path.replace(/^\/?storage\//, '').replace(/^\//, '');
        if (clean.startsWith('assets/')) return `/${clean}`;
        return `${URLS.photoBase}/${clean}`;
    }

    /** Avatar con foto; si la imagen falla (o no hay), muestra las iniciales. */
    function avatarHtml(name, photo) {
        const url = photoUrl(photo);
        const ini = escapeHtml(initials(name));
        return url
            ? `<span class="um-avatar"><img src="${escapeHtml(url)}" alt="" loading="lazy" data-initials="${ini}"></span>`
            : `<span class="um-avatar">${ini}</span>`;
    }

    function moduleLabel(key) {
        return MODULES[key]?.label || (key ? key.charAt(0).toUpperCase() + key.slice(1) : 'General');
    }

    function moduleIcon(key) {
        return MODULES[key]?.icon || 'fa-layer-group';
    }

    function permLabel(moduleKey, permKey) {
        return MODULES[moduleKey]?.permissions?.[permKey] || permKey;
    }

    /** Devuelve { modulo: [submodulos] } solo con módulos que tengan algo asignado, en el orden del catálogo. */
    function userModuleMap(user) {
        const raw = user?.permissions?.permissions || {};
        const found = {};
        Object.entries(raw).forEach(([mod, perms]) => {
            const keys = Array.isArray(perms) ? perms : (perms && typeof perms === 'object' ? Object.keys(perms) : []);
            if (keys.length) found[mod] = keys;
        });

        const ordered = {};
        Object.keys(MODULES).forEach(mod => { if (found[mod]) ordered[mod] = found[mod]; });
        Object.keys(found).forEach(mod => { if (!ordered[mod]) ordered[mod] = found[mod]; });
        return ordered;
    }

    function formatDate(value) {
        if (!value) return '—';
        const d = new Date(value);
        return Number.isNaN(d.getTime())
            ? '—'
            : d.toLocaleDateString('es-MX', { year: 'numeric', month: 'short', day: 'numeric' });
    }

    const Toast = Swal.mixin({
        toast: true,
        position: 'top-end',
        showConfirmButton: false,
        timer: 2600,
        timerProgressBar: true,
    });

    function toast(icon, title) {
        Toast.fire({ icon, title });
    }

    /** Alerta al centro, sin botón, para acciones importantes (guardar / eliminar). */
    function bigNotice(icon, title, text = '') {
        return Swal.fire({ icon, title, text, showConfirmButton: false, timer: 1700, timerProgressBar: true });
    }

    async function request(url, options = {}) {
        const res = await fetch(url, {
            ...options,
            headers: {
                Accept: 'application/json',
                'X-CSRF-TOKEN': csrf(),
                'X-Requested-With': 'XMLHttpRequest',
                ...(options.headers || {}),
            },
        });

        let data = null;
        try { data = await res.json(); } catch (e) { /* respuesta sin JSON */ }

        if (!res.ok) {
            const error = new Error(data?.message || `Error HTTP ${res.status}`);
            error.status = res.status;
            error.data = data;
            throw error;
        }
        return data;
    }

    function showModal(el) {
        el.classList.add('is-open');
        el.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
    }

    function hideModal(el) {
        el.classList.remove('is-open');
        el.setAttribute('aria-hidden', 'true');
        if (!$('.um-modal.is-open')) document.body.style.overflow = '';
    }

    // ══════════════════════════════════════════════
    // LISTADO
    // ══════════════════════════════════════════════
    const tbody = $('#usersBody');
    const emptyState = $('#usersEmpty');

    async function loadUsers() {
        try {
            const data = await request(URLS.users);
            state.users = data?.users || [];
            updateStats();
            applyFilters(true);
        } catch (err) {
            tbody.innerHTML = `<tr class="um-row-loading"><td colspan="5">No se pudieron cargar los usuarios.</td></tr>`;
            toast('error', err.message || 'No se pudieron cargar los usuarios');
        }
    }

    function updateStats() {
        const total = state.users.length;
        const active = state.users.filter(u => u.status === 'active').length;
        $('#statTotal').textContent = total;
        $('#statActive').textContent = active;
        $('#statInactive').textContent = total - active;
    }

    function totalPages() {
        return Math.max(1, Math.ceil(state.filtered.length / PER_PAGE));
    }

    function applyFilters(keepPage = false) {
        const q = normalize($('#userSearch').value.trim());
        const status = $('#filterStatus').value;

        state.filtered = state.users.filter(user => {
            if (status && user.status !== status) return false;
            if (!q) return true;

            const modules = Object.keys(userModuleMap(user)).map(moduleLabel).join(' ');
            return normalize([
                user.name, user.username, user.email, user.role_name, user.employee_name, modules,
            ].join(' ')).includes(q);
        });

        state.page = keepPage ? Math.min(state.page, totalPages()) : 1;
        renderTable();
    }

    function renderTable() {
        const start = (state.page - 1) * PER_PAGE;
        const slice = state.filtered.slice(start, start + PER_PAGE);

        if (!slice.length) {
            tbody.innerHTML = '';
            emptyState.hidden = false;
        } else {
            emptyState.hidden = true;
            tbody.innerHTML = slice.map(rowHtml).join('');
        }

        renderPagination();
    }

    function rowHtml(user) {
        const mods = Object.keys(userModuleMap(user));
        const visible = mods.slice(0, 4);
        const rest = mods.length - visible.length;
        const directCount = user.direct_permissions?.length || 0;

        let tags = visible.map(m =>
            `<span class="um-tag"><i class="fas ${escapeHtml(moduleIcon(m))}"></i>${escapeHtml(moduleLabel(m))}</span>`
        ).join('');
        if (rest > 0) {
            tags += `<span class="um-tag um-tag--more" title="${escapeHtml(mods.slice(4).map(moduleLabel).join(', '))}">+${rest}</span>`;
        }
        if (directCount) {
            tags += `<span class="um-tag um-tag--none" title="Permisos directos"><i class="fas fa-key"></i>${directCount}</span>`;
        }
        if (!mods.length && !directCount) tags = `<span class="um-tag um-tag--none">Sin accesos</span>`;

        const isActive = user.status === 'active';

        return `
        <tr data-id="${user.id}">
            <td>
                <div class="um-user">
                    ${avatarHtml(user.name, user.employee_photo)}
                    <div>
                        <div class="um-user-name">${escapeHtml(user.name || 'Sin nombre')}</div>
                        <div class="um-user-sub">@${escapeHtml(user.username || '—')}</div>
                    </div>
                </div>
            </td>
            <td class="um-muted">${escapeHtml(user.email || '—')}</td>
            <td><div class="um-tags">${tags}</div></td>
            <td><span class="um-status ${isActive ? 'is-active' : 'is-inactive'}">${isActive ? 'Activo' : 'Inactivo'}</span></td>
            <td>
                <div class="um-actions">
                    <button type="button" class="um-icon-btn is-view" data-action="view" title="Ver detalle"><i class="fas fa-eye"></i></button>
                    <button type="button" class="um-icon-btn is-edit" data-action="edit" title="Editar"><i class="fas fa-pen"></i></button>
                    <button type="button" class="um-icon-btn is-delete" data-action="delete" title="Eliminar"><i class="fas fa-trash"></i></button>
                </div>
            </td>
        </tr>`;
    }

    function renderPagination() {
        const total = state.filtered.length;
        const pages = totalPages();
        const start = total ? (state.page - 1) * PER_PAGE + 1 : 0;
        const end = Math.min(state.page * PER_PAGE, total);

        $('#pageInfo').innerHTML = `Mostrando <b>${start}</b>–<b>${end}</b> de <b>${total}</b> usuarios`;
        $('#pageCurrent').textContent = `${state.page} / ${pages}`;

        $('[data-page="first"]').disabled = state.page <= 1;
        $('[data-page="prev"]').disabled = state.page <= 1;
        $('[data-page="next"]').disabled = state.page >= pages;
        $('[data-page="last"]').disabled = state.page >= pages;
    }

    function goToPage(action) {
        const pages = totalPages();
        if (action === 'first') state.page = 1;
        if (action === 'prev') state.page = Math.max(1, state.page - 1);
        if (action === 'next') state.page = Math.min(pages, state.page + 1);
        if (action === 'last') state.page = pages;
        renderTable();
    }

    function exportCsv() {
        if (!state.filtered.length) {
            toast('info', 'No hay usuarios para exportar');
            return;
        }

        const headers = ['Nombre', 'Usuario', 'Correo', 'Rol', 'Estado', 'Empleado vinculado', 'Módulos y accesos', 'Permisos directos', 'Creado'];
        const rows = state.filtered.map(u => {
            const modules = Object.entries(userModuleMap(u))
                .map(([m, perms]) => `${moduleLabel(m)}: ${perms.map(p => permLabel(m, p)).join(', ')}`)
                .join(' | ');
            const direct = (u.direct_permissions || []).map(p => p.display_name).join(', ');
            return [
                u.name, u.username, u.email, u.role_name || '', u.status === 'active' ? 'Activo' : 'Inactivo',
                u.employee_name || '', modules, direct,
                u.created_at ? new Date(u.created_at).toLocaleDateString('es-MX') : '',
            ];
        });

        const csv = [headers, ...rows]
            .map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
            .join('\r\n');

        const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `usuarios_vescore_${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        URL.revokeObjectURL(a.href);
        toast('success', 'Archivo exportado');
    }

    // ══════════════════════════════════════════════
    // MODAL VER USUARIO
    // ══════════════════════════════════════════════
    const viewModal = $('#viewModal');

    function openView(id) {
        const user = state.users.find(u => u.id === id);
        if (!user) return;
        state.viewingId = id;

        const modEntries = Object.entries(userModuleMap(user));
        const groups = groupDirect(user.direct_permissions || []);
        const isActive = user.status === 'active';

        $('#vAvatar').innerHTML = avatarHtml(user.name, user.employee_photo);
        $('#vName').textContent = user.name || 'Sin nombre';
        $('#vUsername').textContent = `@${user.username || '—'}`;
        $('#vStatus').className = `um-status ${isActive ? 'is-active' : 'is-inactive'}`;
        $('#vStatus').textContent = isActive ? 'Activo' : 'Inactivo';

        $('#vEmail').textContent = user.email || '—';
        $('#vRole').textContent = user.role_name || 'Sin rol';
        $('#vEmployee').textContent = user.employee_name || 'Sin vincular';
        $('#vCreated').textContent = formatDate(user.created_at);

        $('#vCountModules').textContent = modEntries.length;
        $('#vCountDirect').textContent = user.direct_permissions?.length || 0;

        $('#vModules').innerHTML = modEntries.length
            ? `<div class="uv-grid">${modEntries.map(([m, perms]) => viewCard(moduleIcon(m), moduleLabel(m), perms.map(p => permLabel(m, p)))).join('')}</div>`
            : `<p class="uv-empty">Este usuario no tiene acceso a ningún módulo.</p>`;

        $('#vDirect').innerHTML = groups.length
            ? `<div class="uv-grid">${groups.map(g => viewCard(g.icon, g.label, g.items.map(p => p.display_name))).join('')}</div>`
            : `<p class="uv-empty">Sin permisos directos asignados.</p>`;

        $('.uv-body', viewModal).scrollTop = 0;
        showModal(viewModal);
    }

    function viewCard(icon, label, items) {
        return `
            <div class="uv-mod">
                <div class="uv-mod-head"><i class="fas ${escapeHtml(icon)}"></i>${escapeHtml(label)}</div>
                <div class="uv-perms">${items.map(t => `<span class="um-tag">${escapeHtml(t)}</span>`).join('')}</div>
            </div>`;
    }

    function closeView() {
        hideModal(viewModal);
        state.viewingId = null;
    }

    // ══════════════════════════════════════════════
    // ELIMINAR
    // ══════════════════════════════════════════════
    async function deleteUser(id) {
        const user = state.users.find(u => u.id === id);
        if (!user) return;

        const confirm = await Swal.fire({
            icon: 'warning',
            title: '¿Eliminar usuario?',
            html: `Se eliminará la cuenta de <b>${escapeHtml(user.name)}</b> y todos sus permisos.<br>Esta acción no se puede deshacer.`,
            showCancelButton: true,
            confirmButtonText: 'Sí, eliminar',
            cancelButtonText: 'Cancelar',
            reverseButtons: true,
            focusCancel: true,
            customClass: { confirmButton: 'swal-danger' },
        });
        if (!confirm.isConfirmed) return;

        try {
            const data = await request(URLS.destroy(id), { method: 'DELETE' });
            await bigNotice('success', data?.message || 'Usuario eliminado');
            loadUsers();
        } catch (err) {
            Swal.fire({ icon: 'error', title: 'No se pudo eliminar', text: err.message });
        }
    }

    // ══════════════════════════════════════════════
    // MODAL CREAR / EDITAR
    // ══════════════════════════════════════════════
    const modal = $('#userModal');
    const form = $('#userForm');
    const nameInput = $('#fName');
    const passwordInput = $('#fPassword');
    const photoInput = $('#photoInput');
    const photoPreview = $('#photoPreview');

    function openModal(user = null) {
        resetForm();
        state.editingId = user ? user.id : null;

        $('#userModalTitle').textContent = user ? 'Editar usuario' : 'Nuevo usuario';
        $('#userModalSub').textContent = user ? `@${user.username || ''} · ${user.email || ''}` : 'Gestión de accesos';
        $('#userModalIcon').className = user ? 'fas fa-user-pen' : 'fas fa-user-plus';
        $('#btnSave').innerHTML = user
            ? '<i class="fas fa-save"></i> Guardar cambios'
            : '<i class="fas fa-save"></i> Guardar usuario';
        $('#pwdRequiredMark').hidden = !!user;
        passwordInput.placeholder = user ? 'Dejar vacío para mantener la actual' : 'Mínimo 8 caracteres';
        $('#pwdHint').textContent = user
            ? 'Solo escribe una contraseña si deseas cambiarla.'
            : 'Usa la varita para generar una contraseña segura.';

        if (user) {
            nameInput.value = user.name || '';
            $('#fUsername').value = user.username || '';
            $('#fEmail').value = user.email || '';
            if (user.role_id) $('#fRole').value = String(user.role_id);
            const statusRadio = form.querySelector(`input[name="status"][value="${user.status === 'active' ? 'active' : 'inactive'}"]`);
            if (statusRadio) statusRadio.checked = true;

            if (user.employee_id) {
                // Se vincula sin tocar el nombre que ya tiene el usuario
                linkEmployee({
                    id: user.employee_id,
                    full_name: user.employee_name || user.name,
                    employee_number: null,
                    photo: user.employee_photo,
                }, { keepName: true, markDirty: false });
            }

            Object.entries(userModuleMap(user)).forEach(([mod, perms]) => {
                perms.forEach(p => {
                    const cb = form.querySelector(`.js-module-perm[data-module="${CSS.escape(mod)}"][data-perm="${CSS.escape(p)}"]`);
                    if (cb) cb.checked = true;
                });
            });
            Object.keys(MODULES).forEach(syncModule);

            setDirectSelection((user.direct_permissions || []).map(p => Number(p.id)));
        } else {
            setDirectSelection([]);
        }

        updateSummary();
        setTab('tabData');
        state.dirty = false;

        showModal(modal);
        form.scrollTop = 0;
        setTimeout(() => nameInput.focus(), 60);
    }

    async function closeModal(force = false) {
        if (!force && state.dirty) {
            const r = await Swal.fire({
                icon: 'question',
                title: '¿Descartar cambios?',
                text: 'Hay cambios sin guardar en el formulario.',
                showCancelButton: true,
                confirmButtonText: 'Descartar',
                cancelButtonText: 'Seguir editando',
                reverseButtons: true,
                customClass: { confirmButton: 'swal-danger' },
            });
            if (!r.isConfirmed) return;
        }
        hideModal(modal);
        state.editingId = null;
        state.dirty = false;
        hideSuggestions();
    }

    function resetForm() {
        form.reset();
        clearErrors();
        clearEmployee(false);
        passwordInput.type = 'password';
        $('#btnPwdToggle i').className = 'fas fa-eye';
        $$('.js-module-perm, .js-module-master', form).forEach(cb => { cb.checked = false; cb.indeterminate = false; });
        Object.keys(MODULES).forEach(syncModule);
        $('#moduleSearch').value = '';
        filterModules('');
        $('#directSearch').value = '';
        filterDirect('');
        const active = form.querySelector('input[name="status"][value="active"]');
        if (active) active.checked = true;
    }

    function setTab(id) {
        $$('.um-tab').forEach(t => t.classList.toggle('is-active', t.dataset.tab === id));
        $$('.um-pane').forEach(p => p.classList.toggle('is-active', p.id === id));
        $('#btnNext').hidden = id === TABS[TABS.length - 1];
        form.scrollTop = 0;
    }

    function nextTab() {
        const current = $('.um-tab.is-active')?.dataset.tab || TABS[0];
        const index = TABS.indexOf(current);
        if (index < TABS.length - 1) setTab(TABS[index + 1]);
    }

    // ─────────── Errores de validación ───────────
    function clearErrors() {
        $$('.um-field.is-invalid', form).forEach(f => f.classList.remove('is-invalid'));
        $$('.um-error', form).forEach(e => { e.textContent = ''; });
        $$('.um-tab').forEach(t => t.classList.remove('has-error'));
    }

    function setFieldError(field, message) {
        const holder = form.querySelector(`[data-error-for="${field}"]`);
        if (!holder) return false;
        holder.textContent = message;
        holder.closest('.um-field')?.classList.add('is-invalid');
        $('.um-tab[data-tab="tabData"]').classList.add('has-error');
        return true;
    }

    function validateClient() {
        clearErrors();
        const errors = [];
        const email = $('#fEmail').value.trim();
        const pwd = passwordInput.value;

        if (!nameInput.value.trim()) errors.push(['name', 'Escribe el nombre completo.']);
        if (!$('#fUsername').value.trim()) errors.push(['username', 'Escribe el nombre de usuario.']);
        if (!email) errors.push(['email', 'Escribe el correo institucional.']);
        else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push(['email', 'El correo no tiene un formato válido.']);
        if (!$('#fRole').value) errors.push(['role_id', 'Selecciona un rol.']);
        if (!state.editingId && !pwd) errors.push(['password', 'La contraseña es obligatoria.']);
        else if (pwd && pwd.length < 8) errors.push(['password', 'Debe tener al menos 8 caracteres.']);

        errors.forEach(([field, message]) => setFieldError(field, message));

        if (errors.length) {
            setTab('tabData');
            form.querySelector('.um-field.is-invalid input, .um-field.is-invalid select')?.focus();
            toast('warning', 'Revisa los campos marcados');
        }
        return errors.length === 0;
    }

    // ─────────── Empleado vinculado + autocompletado ───────────
    const suggestions = $('#employeeSuggestions');
    let suggestionItems = [];
    let highlighted = -1;

    function linkEmployee(emp, { keepName = false, markDirty = true } = {}) {
        state.employee = emp;
        $('#fEmployeeId').value = emp.id;
        if (!keepName && emp.full_name) nameInput.value = emp.full_name;
        $('#linkedFlag').hidden = false;
        $('#linkedFlag').title = `Empleado vinculado: ${emp.full_name || ''}`;

        state.hadPhoto = !!emp.photo;
        state.photoRemoved = false;
        photoInput.value = '';
        setPhotoPreview(photoUrl(emp.photo));
        setPhotoEnabled(true);
        hideSuggestions();
        if (markDirty) state.dirty = true;
    }

    function clearEmployee(markDirty = true) {
        state.employee = null;
        state.hadPhoto = false;
        state.photoRemoved = false;
        $('#fEmployeeId').value = '';
        $('#linkedFlag').hidden = true;
        photoInput.value = '';
        setPhotoPreview(null);
        setPhotoEnabled(false);
        if (markDirty) state.dirty = true;
    }

    const searchEmployees = debounce(async q => {
        const seq = ++state.searchSeq;
        try {
            const res = await fetch(`${URLS.search}?query=${encodeURIComponent(q)}`, {
                headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
            });
            const list = res.ok ? await res.json() : [];
            // Se descarta si ya hubo otra búsqueda o el campo perdió el foco
            if (seq !== state.searchSeq || document.activeElement !== nameInput) return;
            renderSuggestions(Array.isArray(list) ? list : []);
        } catch (e) {
            hideSuggestions();
        }
    }, 250);

    function renderSuggestions(list) {
        suggestionItems = list;
        highlighted = -1;

        suggestions.innerHTML = list.length
            ? list.map((emp, i) => `
                <div class="um-suggestion" data-index="${i}" role="option">
                    ${avatarHtml(emp.full_name, emp.photo)}
                    <div>
                        <strong>${escapeHtml(emp.full_name)}</strong>
                        <small>${escapeHtml([emp.employee_number ? 'No. ' + emp.employee_number : '', emp.position].filter(Boolean).join(' · ') || 'Empleado')}</small>
                    </div>
                </div>`).join('')
            : `<div class="um-suggestion-empty">Sin coincidencias. Puedes crear el usuario sin vincular empleado.</div>`;
        suggestions.hidden = false;
    }

    function hideSuggestions() {
        state.searchSeq++;
        suggestions.hidden = true;
        suggestionItems = [];
        highlighted = -1;
    }

    function moveHighlight(delta) {
        const nodes = $$('.um-suggestion', suggestions);
        if (!nodes.length) return;
        highlighted = (highlighted + delta + nodes.length) % nodes.length;
        nodes.forEach((n, i) => n.classList.toggle('is-highlighted', i === highlighted));
        nodes[highlighted].scrollIntoView({ block: 'nearest' });
    }

    // ─────────── Foto ───────────
    function setPhotoPreview(url) {
        photoPreview.src = url || URLS.defaultPhoto;
        $('#photoRemove').hidden = !url;
    }

    function setPhotoEnabled(enabled) {
        $('#photoBox').classList.toggle('is-disabled', !enabled);
        $('#photoChange').disabled = !enabled;
        $('#photoHint').textContent = enabled
            ? 'JPG, PNG o WEBP · máx. 10 MB. Se guarda en el expediente del empleado.'
            : 'Elige un empleado de la lista para poder asignar foto.';
    }

    function pickPhoto() {
        if (!state.employee) {
            toast('info', 'Primero elige un empleado de la lista');
            return;
        }
        photoInput.click();
    }

    function onPhotoSelected() {
        const file = photoInput.files[0];
        if (!file) return;

        if (!PHOTO_TYPES.includes(file.type)) {
            toast('warning', 'Formato no permitido (usa JPG, PNG o WEBP)');
            photoInput.value = '';
            return;
        }
        if (file.size > MAX_PHOTO_BYTES) {
            toast('warning', 'La foto supera el límite de 10 MB');
            photoInput.value = '';
            return;
        }

        const reader = new FileReader();
        reader.onload = e => setPhotoPreview(e.target.result);
        reader.readAsDataURL(file);
        state.photoRemoved = false;
        state.dirty = true;
    }

    function removePhoto() {
        photoInput.value = '';
        setPhotoPreview(null);
        state.photoRemoved = state.hadPhoto;
        state.dirty = true;
    }

    // ─────────── Contraseña ───────────
    function togglePassword() {
        const show = passwordInput.type === 'password';
        passwordInput.type = show ? 'text' : 'password';
        $('#btnPwdToggle i').className = show ? 'fas fa-eye-slash' : 'fas fa-eye';
    }

    async function generatePassword() {
        const sets = ['ABCDEFGHJKLMNPQRSTUVWXYZ', 'abcdefghijkmnpqrstuvwxyz', '23456789', '@#$%&*!?'];
        const all = sets.join('');
        const rnd = n => {
            const arr = new Uint32Array(1);
            crypto.getRandomValues(arr);
            return arr[0] % n;
        };
        const chars = sets.map(s => s[rnd(s.length)]);
        while (chars.length < 12) chars.push(all[rnd(all.length)]);
        for (let i = chars.length - 1; i > 0; i--) {
            const j = rnd(i + 1);
            [chars[i], chars[j]] = [chars[j], chars[i]];
        }

        const pwd = chars.join('');
        passwordInput.value = pwd;
        passwordInput.type = 'text';
        $('#btnPwdToggle i').className = 'fas fa-eye-slash';
        state.dirty = true;

        try {
            await navigator.clipboard.writeText(pwd);
            toast('success', 'Contraseña generada y copiada');
        } catch (e) {
            toast('success', 'Contraseña generada; cópiala antes de guardar');
        }
    }

    // ─────────── Accesos por módulo ───────────
    function syncModule(mod) {
        const card = form.querySelector(`.um-module[data-module="${CSS.escape(mod)}"]`);
        if (!card) return;
        const perms = $$('.js-module-perm', card);
        const checked = perms.filter(p => p.checked).length;
        const master = $('.js-module-master', card);

        master.checked = perms.length > 0 && checked === perms.length;
        master.indeterminate = checked > 0 && checked < perms.length;
        card.classList.toggle('is-on', checked > 0);
        $('.js-count', card).textContent = checked;
    }

    function setAllModules(value) {
        $$('.js-module-perm', form).forEach(cb => { cb.checked = value; });
        Object.keys(MODULES).forEach(syncModule);
        updateSummary();
        state.dirty = true;
    }

    function filterModules(q) {
        const term = normalize(q.trim());
        $$('.um-module', form).forEach(card => {
            card.hidden = !!term && !normalize(card.dataset.search).includes(term);
        });
    }

    // ─────────── Permisos directos agrupados ───────────
    /** Agrupa permisos por system_name respetando el orden del catálogo de módulos. */
    function groupDirect(perms) {
        const order = Object.keys(MODULES);
        const groups = {};

        perms.forEach(p => {
            const key = p.system_name || '_general';
            if (!groups[key]) {
                groups[key] = {
                    key,
                    label: key === '_general' ? 'Generales' : moduleLabel(key),
                    icon: key === '_general' ? 'fa-key' : moduleIcon(key),
                    items: [],
                };
            }
            groups[key].items.push(p);
        });

        return Object.values(groups).sort((a, b) => {
            if (a.key === '_general') return 1;
            if (b.key === '_general') return -1;
            const ia = order.indexOf(a.key);
            const ib = order.indexOf(b.key);
            if (ia !== -1 || ib !== -1) return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
            return a.label.localeCompare(b.label, 'es');
        });
    }

    async function loadDirectPermissions() {
        const container = $('#directGroups');
        try {
            const data = await request(URLS.permissions);
            state.directPermissions = data?.permissions || [];
            state.directLoaded = true;
            renderDirect();
            setDirectSelection(state.pendingDirect);
        } catch (err) {
            container.innerHTML = `<div class="um-direct-empty">No se pudieron cargar los permisos. Recarga la página.</div>`;
        }
    }

    function renderDirect() {
        const container = $('#directGroups');
        const groups = groupDirect(state.directPermissions);

        if (!groups.length) {
            container.innerHTML = `<div class="um-direct-empty">No hay permisos directos registrados.</div>`;
            return;
        }

        container.innerHTML = groups.map(g => `
            <section class="um-group is-collapsed" data-group="${escapeHtml(g.key)}">
                <header class="um-group-head">
                    <span class="um-module-icon"><i class="fas ${escapeHtml(g.icon)}"></i></span>
                    <div class="um-group-title">
                        <strong>${escapeHtml(g.label)}</strong>
                        <small><span class="js-gcount">0</span> de ${g.items.length} seleccionados</small>
                    </div>
                    <label class="um-group-all" title="Seleccionar todos los de este módulo">
                        <input type="checkbox" class="js-group-all"> Todos
                    </label>
                    <i class="fas fa-chevron-down um-group-chevron"></i>
                </header>
                <div class="um-group-body">
                    ${g.items.map(p => `
                        <label class="um-check" data-search="${escapeHtml(normalize(`${p.display_name} ${p.name} ${p.description || ''}`))}">
                            <input type="checkbox" class="js-direct" name="direct_permissions[]" value="${Number(p.id)}">
                            <span class="um-check-box"><i class="fas fa-check"></i></span>
                            <span class="um-check-label">
                                ${escapeHtml(p.display_name)}
                                ${p.description ? `<small>${escapeHtml(p.description)}</small>` : ''}
                            </span>
                        </label>`).join('')}
                </div>
            </section>`).join('');
    }

    function syncGroup(group) {
        const boxes = $$('.js-direct', group);
        const checked = boxes.filter(b => b.checked).length;
        const all = $('.js-group-all', group);
        all.checked = boxes.length > 0 && checked === boxes.length;
        all.indeterminate = checked > 0 && checked < boxes.length;
        group.classList.toggle('has-selection', checked > 0);
        $('.js-gcount', group).textContent = checked;
    }

    function setDirectSelection(ids) {
        if (!state.directLoaded) {
            state.pendingDirect = ids;
            return;
        }
        const set = new Set(ids.map(Number));
        $$('.js-direct', form).forEach(cb => { cb.checked = set.has(Number(cb.value)); });
        $$('.um-group', form).forEach(g => {
            syncGroup(g);
            // Los grupos con permisos asignados se muestran abiertos
            g.classList.toggle('is-collapsed', !g.classList.contains('has-selection'));
        });
        state.pendingDirect = [];
        syncExpandButton();
        updateSummary();
    }

    function filterDirect(q) {
        const term = normalize(q.trim());
        $$('.um-group', form).forEach(group => {
            let visible = 0;
            $$('.um-check', group).forEach(item => {
                const match = !term || item.dataset.search.includes(term);
                item.hidden = !match;
                if (match) visible++;
            });
            group.hidden = visible === 0;
            if (term) group.classList.toggle('is-collapsed', visible === 0);
        });
        syncExpandButton();
    }

    function syncExpandButton() {
        const anyCollapsed = $$('.um-group', form).some(g => g.classList.contains('is-collapsed'));
        $('#directExpand').innerHTML = anyCollapsed
            ? '<i class="fas fa-up-right-and-down-left-from-center"></i> Expandir'
            : '<i class="fas fa-down-left-and-up-right-to-center"></i> Contraer';
    }

    function toggleExpandAll() {
        const groups = $$('.um-group', form);
        const anyCollapsed = groups.some(g => g.classList.contains('is-collapsed'));
        groups.forEach(g => g.classList.toggle('is-collapsed', !anyCollapsed));
        syncExpandButton();
    }

    // ─────────── Resumen y contadores ───────────
    function updateSummary() {
        const modulesOn = $$('.um-module.is-on', form).length;
        const perms = $$('.js-module-perm:checked', form).length;
        const direct = $$('.js-direct:checked', form).length;

        const bm = $('#badgeModules');
        const bd = $('#badgeDirect');
        bm.textContent = perms;
        bd.textContent = direct;
        bm.classList.toggle('is-zero', perms === 0);
        bd.classList.toggle('is-zero', direct === 0);

        $('#accessSummary').innerHTML = (modulesOn || direct)
            ? `<i class="fas fa-shield-halved"></i> <span><b>${modulesOn}</b> módulo${modulesOn === 1 ? '' : 's'} · <b>${perms}</b> acceso${perms === 1 ? '' : 's'} · <b>${direct}</b> permiso${direct === 1 ? '' : 's'} directo${direct === 1 ? '' : 's'}</span>`
            : `<i class="fas fa-shield-halved"></i> Sin accesos asignados`;
    }

    // ─────────── Guardar ───────────
    function buildFormData() {
        const fd = new FormData();
        fd.append('name', nameInput.value.trim());
        fd.append('username', $('#fUsername').value.trim());
        fd.append('email', $('#fEmail').value.trim());
        fd.append('status', form.querySelector('input[name="status"]:checked')?.value || 'active');
        fd.append('employee_id', $('#fEmployeeId').value || '');
        fd.append('role_id', $('#fRole').value);

        if (passwordInput.value) fd.append('password', passwordInput.value);

        if (state.employee && photoInput.files.length) {
            fd.append('photo', photoInput.files[0]);
        } else if (state.photoRemoved) {
            fd.append('remove_photo', '1');
        }

        $$('.js-module-perm:checked', form).forEach(cb => {
            fd.append(`permissions[${cb.dataset.module}][${cb.dataset.perm}]`, '1');
        });

        $$('.js-direct:checked', form).forEach(cb => fd.append('direct_permissions[]', cb.value));

        if (state.editingId) fd.append('_method', 'PUT');
        return fd;
    }

    async function submitForm(e) {
        e.preventDefault();
        if (state.saving || !validateClient()) return;

        const btn = $('#btnSave');
        const original = btn.innerHTML;
        state.saving = true;
        btn.disabled = true;
        btn.innerHTML = '<span class="um-spinner"></span> Guardando…';

        try {
            const url = state.editingId ? URLS.update(state.editingId) : URLS.store;
            const data = await request(url, { method: 'POST', body: buildFormData() });

            await closeModal(true);
            bigNotice('success', data?.message || 'Usuario guardado');
            loadUsers();
        } catch (err) {
            if (err.status === 422 && err.data?.errors) {
                const pending = [];
                Object.entries(err.data.errors).forEach(([field, msgs]) => {
                    if (!setFieldError(field, msgs[0])) pending.push(msgs[0]);
                });
                setTab('tabData');
                Swal.fire({
                    icon: 'error',
                    title: 'Revisa el formulario',
                    html: pending.length
                        ? `<ul style="text-align:left;margin:0;padding-left:18px;">${pending.map(m => `<li>${escapeHtml(m)}</li>`).join('')}</ul>`
                        : 'Hay campos con errores marcados en rojo.',
                });
            } else if (err.status === 413) {
                Swal.fire({ icon: 'error', title: 'Archivo muy grande', text: 'El servidor rechazó la foto. Intenta con una más ligera.' });
            } else {
                Swal.fire({ icon: 'error', title: 'No se pudo guardar', text: err.message });
            }
        } finally {
            state.saving = false;
            btn.disabled = false;
            btn.innerHTML = original;
        }
    }

    // ══════════════════════════════════════════════
    // EVENTOS
    // ══════════════════════════════════════════════
    function bindEvents() {
        // Listado
        $('#userSearch').addEventListener('input', debounce(() => applyFilters(), 200));
        $('#filterStatus').addEventListener('change', () => applyFilters());
        $$('[data-page]').forEach(b => b.addEventListener('click', () => goToPage(b.dataset.page)));
        $('#btnExport').addEventListener('click', exportCsv);
        $('#btnNewUser').addEventListener('click', () => openModal());

        tbody.addEventListener('click', e => {
            const btn = e.target.closest('[data-action]');
            if (!btn) return;
            const id = Number(btn.closest('tr').dataset.id);
            if (btn.dataset.action === 'view') openView(id);
            if (btn.dataset.action === 'edit') openModal(state.users.find(u => u.id === id));
            if (btn.dataset.action === 'delete') deleteUser(id);
        });

        // Si una foto no carga, se sustituye por las iniciales
        document.addEventListener('error', e => {
            const img = e.target;
            if (img instanceof HTMLImageElement && img.dataset.initials) {
                img.replaceWith(document.createTextNode(img.dataset.initials));
            }
        }, true);

        // Modal ver
        $$('[data-close-view]').forEach(b => b.addEventListener('click', closeView));
        viewModal.addEventListener('mousedown', e => { if (e.target === viewModal) closeView(); });
        $('#btnViewEdit').addEventListener('click', () => {
            const user = state.users.find(u => u.id === state.viewingId);
            closeView();
            if (user) openModal(user);
        });

        // Modal crear / editar
        $$('[data-close-modal]').forEach(b => b.addEventListener('click', () => closeModal()));
        modal.addEventListener('mousedown', e => { if (e.target === modal) closeModal(); });
        document.addEventListener('keydown', e => {
            if (e.key !== 'Escape' || Swal.isVisible()) return;
            if (viewModal.classList.contains('is-open')) closeView();
            else if (modal.classList.contains('is-open')) {
                if (!suggestions.hidden) hideSuggestions();
                else closeModal();
            }
        });
        $$('.um-tab').forEach(t => t.addEventListener('click', () => setTab(t.dataset.tab)));
        $('#btnNext').addEventListener('click', nextTab);
        form.addEventListener('input', () => { state.dirty = true; });
        form.addEventListener('change', () => { state.dirty = true; });
        form.addEventListener('submit', submitForm);

        // Autocompletado de empleado: al elegir uno de la lista queda vinculado;
        // si se borra el nombre, se quita el vínculo.
        nameInput.addEventListener('input', () => {
            const q = nameInput.value.trim();
            if (q.length < 2) {
                hideSuggestions();
                if (state.employee) clearEmployee();
                return;
            }
            searchEmployees(q);
        });
        nameInput.addEventListener('keydown', e => {
            if (suggestions.hidden) return;
            if (e.key === 'ArrowDown') { e.preventDefault(); moveHighlight(1); }
            if (e.key === 'ArrowUp') { e.preventDefault(); moveHighlight(-1); }
            if (e.key === 'Enter' && highlighted >= 0) {
                e.preventDefault();
                linkEmployee(suggestionItems[highlighted]);
            }
        });
        suggestions.addEventListener('mousedown', e => {
            const item = e.target.closest('.um-suggestion');
            if (!item) return;
            e.preventDefault();
            linkEmployee(suggestionItems[Number(item.dataset.index)]);
        });
        nameInput.addEventListener('blur', () => setTimeout(hideSuggestions, 120));

        // Foto
        $('#photoPick').addEventListener('click', pickPhoto);
        $('#photoChange').addEventListener('click', pickPhoto);
        $('#photoRemove').addEventListener('click', removePhoto);
        photoInput.addEventListener('change', onPhotoSelected);

        // Contraseña
        $('#btnPwdToggle').addEventListener('click', togglePassword);
        $('#btnPwdGenerate').addEventListener('click', generatePassword);

        // Módulos y permisos directos
        form.addEventListener('change', e => {
            const t = e.target;
            if (t.classList.contains('js-module-master')) {
                const card = t.closest('.um-module');
                $$('.js-module-perm', card).forEach(cb => { cb.checked = t.checked; });
                syncModule(t.dataset.module);
                updateSummary();
            } else if (t.classList.contains('js-module-perm')) {
                syncModule(t.dataset.module);
                updateSummary();
            } else if (t.classList.contains('js-group-all')) {
                const group = t.closest('.um-group');
                $$('.js-direct', group).forEach(cb => {
                    if (!cb.closest('.um-check').hidden) cb.checked = t.checked;
                });
                syncGroup(group);
                updateSummary();
            } else if (t.classList.contains('js-direct')) {
                syncGroup(t.closest('.um-group'));
                updateSummary();
            }
        });
        $('#modulesAll').addEventListener('click', () => setAllModules(true));
        $('#modulesNone').addEventListener('click', () => setAllModules(false));
        $('#moduleSearch').addEventListener('input', e => filterModules(e.target.value));

        $('#directGroups').addEventListener('click', e => {
            const head = e.target.closest('.um-group-head');
            if (!head || e.target.closest('.um-group-all')) return;
            head.parentElement.classList.toggle('is-collapsed');
            syncExpandButton();
        });
        $('#directSearch').addEventListener('input', debounce(e => filterDirect(e.target.value), 150));
        $('#directExpand').addEventListener('click', toggleExpandAll);
        $('#directNone').addEventListener('click', () => {
            $$('.js-direct', form).forEach(cb => { cb.checked = false; });
            $$('.um-group', form).forEach(syncGroup);
            updateSummary();
            state.dirty = true;
        });
    }

    document.addEventListener('DOMContentLoaded', () => {
        bindEvents();
        setPhotoEnabled(false);
        loadUsers();
        loadDirectPermissions();
    });
})();
