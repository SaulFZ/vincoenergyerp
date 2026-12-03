/* ══════════════════════════════════════════════
   GESTIÓN DE USUARIOS — Vista: Credenciales QR
   ══════════════════════════════════════════════ */
(function () {
    'use strict';

    const app = document.getElementById('cardsApp');
    if (!app) return;

    const URLS = {
        list: app.dataset.listUrl,
        generate: id => app.dataset.generateUrl.replace('__ID__', id),
        toggle: id => app.dataset.toggleUrl.replace('__ID__', id),
        publicCard: token => `${app.dataset.publicBase}/${token}`,
    };

    const PER_PAGE = 10;          // colaboradores por página
    const QR_DARK = '#00223f';
    const STATE_INFO = {
        active:   { label: 'QR activo',         cls: 'is-active' },
        paused:   { label: 'QR pausado',        cls: 'is-paused' },
        none:     { label: 'Sin QR',            cls: 'is-none' },
        inactive: { label: 'Empleado inactivo', cls: 'is-inactive' },
    };

    const state = {
        employees: [],
        filter: '',
        page: 1,
        currentId: null,
        busy: false,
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
        return String(value ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    }

    function initials(name) {
        const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
        if (!parts.length) return '?';
        return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
    }

    function cardState(emp) {
        if (!emp.qr_token) return 'none';
        if (emp.employment_status && emp.employment_status !== 'active') return 'inactive';
        return emp.qr_enabled ? 'active' : 'paused';
    }

    const Toast = Swal.mixin({
        toast: true,
        position: 'top-end',
        showConfirmButton: false,
        timer: 2400,
        timerProgressBar: true,
    });

    const toast = (icon, title) => Toast.fire({ icon, title });

    async function post(url) {
        const res = await fetch(url, {
            method: 'POST',
            headers: { Accept: 'application/json', 'X-CSRF-TOKEN': csrf(), 'X-Requested-With': 'XMLHttpRequest' },
        });
        let data = null;
        try { data = await res.json(); } catch (e) { /* sin JSON */ }
        if (!res.ok || data?.success === false) throw new Error(data?.message || `Error HTTP ${res.status}`);
        return data;
    }

    // ══════════════════════════════════════════════
    // LISTADO
    // ══════════════════════════════════════════════
    const tbody = $('#cardsBody');

    async function loadEmployees() {
        try {
            const res = await fetch(URLS.list, { headers: { Accept: 'application/json' } });
            if (!res.ok) throw new Error();
            const data = await res.json();
            state.employees = data.employees || [];
            updateStats();
            renderTable();
        } catch (e) {
            tbody.innerHTML = `<tr class="ec-row-msg"><td colspan="4">No se pudieron cargar los colaboradores.</td></tr>`;
            toast('error', 'Error al cargar colaboradores');
        }
    }

    function updateStats() {
        const counts = { active: 0, paused: 0, none: 0, inactive: 0 };
        state.employees.forEach(e => counts[cardState(e)]++);
        $('#stTotal').textContent = state.employees.length;
        $('#stActive').textContent = counts.active;
        $('#stPaused').textContent = counts.paused;
        $('#stNone').textContent = counts.none;
    }

    function filteredList() {
        const q = normalize($('#cardSearch').value.trim());
        return state.employees.filter(emp => {
            if (state.filter && cardState(emp) !== state.filter) return false;
            if (!q) return true;
            return normalize(`${emp.full_name} ${emp.employee_number} ${emp.position || ''}`).includes(q);
        });
    }

    function renderTable() {
        const all = filteredList();
        const pages = Math.max(1, Math.ceil(all.length / PER_PAGE));
        state.page = Math.min(Math.max(1, state.page), pages);
        const start = (state.page - 1) * PER_PAGE;
        const list = all.slice(start, start + PER_PAGE);

        if (!list.length) {
            tbody.innerHTML = `<tr class="ec-row-msg"><td colspan="4">Sin colaboradores que coincidan.</td></tr>`;
        } else {
            tbody.innerHTML = list.map(emp => {
                const st = STATE_INFO[cardState(emp)];
                return `
                <tr data-id="${emp.id}">
                    <td>
                        <div class="ec-person">
                            <span class="ec-initials">${escapeHtml(initials(emp.full_name))}</span>
                            <div>
                                <strong>${escapeHtml(emp.full_name)}</strong>
                                <small>No. ${escapeHtml(emp.employee_number || '—')}</small>
                            </div>
                        </div>
                    </td>
                    <td class="ec-muted">${escapeHtml(emp.position || '—')}</td>
                    <td><span class="ec-badge ${st.cls}">${st.label}</span></td>
                    <td class="ta-right">
                        <button type="button" class="btn btn-ghost btn-sm" data-open>
                            <i class="fas fa-qrcode"></i> ${emp.qr_token ? 'Gestionar QR' : 'Generar QR'}
                        </button>
                    </td>
                </tr>`;
            }).join('');
        }

        const from = all.length ? start + 1 : 0;
        const to = Math.min(start + PER_PAGE, all.length);
        $('#cardsCount').innerHTML = `Mostrando <b>${from}</b>–<b>${to}</b> de <b>${all.length}</b> colaboradores`;
        $('#cardsPage').textContent = `${state.page} / ${pages}`;

        $('[data-page="first"]').disabled = state.page <= 1;
        $('[data-page="prev"]').disabled = state.page <= 1;
        $('[data-page="next"]').disabled = state.page >= pages;
        $('[data-page="last"]').disabled = state.page >= pages;
    }

    function goToPage(action) {
        if (action === 'first') state.page = 1;
        if (action === 'prev') state.page -= 1;
        if (action === 'next') state.page += 1;
        if (action === 'last') state.page = Number.MAX_SAFE_INTEGER; // renderTable lo ajusta a la última
        renderTable();
    }

    // ══════════════════════════════════════════════
    // MODAL QR
    // ══════════════════════════════════════════════
    const modal = $('#qrModal');

    function currentEmployee() {
        return state.employees.find(e => e.id === state.currentId);
    }

    function openModal(id) {
        const emp = state.employees.find(e => e.id === id);
        if (!emp) return;
        state.currentId = id;

        $('#qrEmpName').textContent = emp.full_name;
        $('#qrEmpMeta').textContent = `No. ${emp.employee_number || '—'} · ${emp.position || 'Sin puesto'}`;
        renderQr(emp);

        modal.classList.add('is-open');
        modal.setAttribute('aria-hidden', 'false');
    }

    function closeModal() {
        modal.classList.remove('is-open');
        modal.setAttribute('aria-hidden', 'true');
        state.currentId = null;
    }

    function renderQr(emp) {
        const frame = $('#qrFrame');
        const canvas = $('#qrCanvas');
        const st = cardState(emp);
        const info = STATE_INFO[st];

        canvas.innerHTML = '';
        $('#qrStateBadge').innerHTML = `<span class="ec-badge ${info.cls}">${info.label}</span>`;

        frame.classList.toggle('is-empty', !emp.qr_token);
        frame.classList.toggle('is-paused', !!emp.qr_token && !emp.qr_enabled);

        $('#btnGenerate').innerHTML = emp.qr_token
            ? '<i class="fas fa-rotate"></i> Regenerar'
            : '<i class="fas fa-qrcode"></i> Generar QR';
        $('#btnDownload').hidden = !emp.qr_token;
        $('#btnToggle').hidden = !emp.qr_token;
        $('#qrUrlBox').hidden = !emp.qr_token;

        if (!emp.qr_token) return;

        const url = URLS.publicCard(emp.qr_token);
        $('#qrUrl').value = url;
        $('#btnOpenUrl').href = url;
        $('#btnToggle').innerHTML = emp.qr_enabled
            ? '<i class="fas fa-pause"></i> Pausar'
            : '<i class="fas fa-play"></i> Activar';
        $('#btnToggle').classList.toggle('is-activate', !emp.qr_enabled);

        new QRCode(canvas, {
            text: url,
            width: 180,
            height: 180,
            colorDark: QR_DARK,
            colorLight: '#ffffff',
            correctLevel: QRCode.CorrectLevel.H,
        });
    }

    function setBusy(btn, busy, html) {
        state.busy = busy;
        btn.disabled = busy;
        if (busy) {
            btn.dataset.original = btn.innerHTML;
            btn.innerHTML = `<span class="ec-spinner"></span> ${html}`;
        } else if (btn.dataset.original) {
            btn.innerHTML = btn.dataset.original;
        }
    }

    async function generateQr() {
        const emp = currentEmployee();
        if (!emp || state.busy) return;

        if (emp.qr_token) {
            const r = await Swal.fire({
                icon: 'warning',
                title: '¿Regenerar código QR?',
                html: 'El QR actual <b>dejará de funcionar</b> y habrá que reimprimir la credencial.',
                showCancelButton: true,
                confirmButtonText: 'Sí, regenerar',
                cancelButtonText: 'Cancelar',
                reverseButtons: true,
                customClass: { confirmButton: 'swal-warning' },
            });
            if (!r.isConfirmed) return;
        }

        const btn = $('#btnGenerate');
        setBusy(btn, true, 'Generando…');
        try {
            const data = await post(URLS.generate(emp.id));
            emp.qr_token = data.qr_token;
            emp.qr_enabled = data.qr_enabled;
            setBusy(btn, false);
            renderQr(emp);
            updateStats();
            renderTable();
            Swal.fire({ icon: 'success', title: data.message || 'Código QR generado', showConfirmButton: false, timer: 1500 });
        } catch (err) {
            setBusy(btn, false);
            Swal.fire({ icon: 'error', title: 'No se pudo generar', text: err.message });
        }
    }

    async function toggleQr() {
        const emp = currentEmployee();
        if (!emp || state.busy) return;

        const btn = $('#btnToggle');
        setBusy(btn, true, emp.qr_enabled ? 'Pausando…' : 'Activando…');
        try {
            const data = await post(URLS.toggle(emp.id));
            emp.qr_enabled = data.qr_enabled;
            setBusy(btn, false);
            renderQr(emp);
            updateStats();
            renderTable();
            toast('success', data.message || 'Estado actualizado');
        } catch (err) {
            setBusy(btn, false);
            toast('error', err.message);
        }
    }

    /** Descarga un PNG listo para imprimir: QR en alta resolución + nombre y número. */
    function downloadPng() {
        const emp = currentEmployee();
        if (!emp?.qr_token) return;

        const temp = document.createElement('div');
        new QRCode(temp, {
            text: URLS.publicCard(emp.qr_token),
            width: 720,
            height: 720,
            colorDark: QR_DARK,
            colorLight: '#ffffff',
            correctLevel: QRCode.CorrectLevel.H,
        });

        const qrCanvas = temp.querySelector('canvas');
        if (!qrCanvas) {
            toast('error', 'Tu navegador no permite generar la imagen');
            return;
        }

        const pad = 60;
        const out = document.createElement('canvas');
        out.width = 720 + pad * 2;
        out.height = 720 + pad * 2 + 110;
        const ctx = out.getContext('2d');

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, out.width, out.height);
        ctx.drawImage(qrCanvas, pad, pad);

        ctx.textAlign = 'center';
        ctx.fillStyle = '#1f2d3d';
        ctx.font = '600 34px Poppins, Arial, sans-serif';
        ctx.fillText(emp.full_name, out.width / 2, 720 + pad + 55, out.width - pad * 2);
        ctx.fillStyle = '#003563';
        ctx.font = '500 24px Poppins, Arial, sans-serif';
        ctx.fillText(`Vinco Energy · No. ${emp.employee_number || ''}`, out.width / 2, 720 + pad + 95);

        const a = document.createElement('a');
        a.href = out.toDataURL('image/png');
        a.download = `QR_Institucional_${emp.employee_number || emp.id}.png`;
        a.click();
    }

    async function copyUrl() {
        const value = $('#qrUrl').value;
        try {
            await navigator.clipboard.writeText(value);
            toast('success', 'Enlace copiado');
        } catch (e) {
            $('#qrUrl').select();
            toast('info', 'Selecciona y copia el enlace manualmente');
        }
    }

    // ══════════════════════════════════════════════
    // EVENTOS
    // ══════════════════════════════════════════════
    function bindEvents() {
        let t;
        $('#cardSearch').addEventListener('input', () => {
            clearTimeout(t);
            t = setTimeout(() => { state.page = 1; renderTable(); }, 180);
        });

        $$('#cardFilter .ec-chip').forEach(chip => {
            chip.addEventListener('click', () => {
                $$('#cardFilter .ec-chip').forEach(c => c.classList.toggle('is-active', c === chip));
                state.filter = chip.dataset.filter;
                state.page = 1;
                renderTable();
            });
        });

        tbody.addEventListener('click', e => {
            if (!e.target.closest('[data-open]')) return;
            openModal(Number(e.target.closest('tr').dataset.id));
        });

        $$('[data-page]').forEach(b => b.addEventListener('click', () => goToPage(b.dataset.page)));

        $$('[data-close-qr]').forEach(b => b.addEventListener('click', closeModal));
        modal.addEventListener('mousedown', e => { if (e.target === modal) closeModal(); });
        document.addEventListener('keydown', e => {
            if (e.key === 'Escape' && modal.classList.contains('is-open') && !Swal.isVisible()) closeModal();
        });

        $('#btnGenerate').addEventListener('click', generateQr);
        $('#btnToggle').addEventListener('click', toggleQr);
        $('#btnDownload').addEventListener('click', downloadPng);
        $('#btnCopyUrl').addEventListener('click', copyUrl);
    }

    document.addEventListener('DOMContentLoaded', () => {
        bindEvents();
        loadEmployees();
    });
})();
