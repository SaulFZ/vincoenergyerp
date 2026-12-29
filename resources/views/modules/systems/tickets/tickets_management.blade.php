@extends('modules.systems.tickets.index')

@push('styles')
    {{-- Fuente mono para folios y números --}}
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@500;600;700&display=swap">
    <style>
    /* ─── TOKENS DE COLOR POR ESTADO Y PRIORIDAD ──────────────────────── */
    /* Los colores de la interfaz salen del $moduleTheme del index de Tickets */
    :root {
        --s-new-text: #0c2d5e;
        --s-new-bg: #d4e4f7;
        --s-new-border: #2e6db4;
        --s-new-dot: #1a5fb4;
        --s-open-text: #0b4a52;
        --s-open-bg: #c8edf3;
        --s-open-border: #1a8fa3;
        --s-open-dot: #0e7a8c;
        --s-wait-text: #7a2c00;
        --s-wait-bg: #fddbc7;
        --s-wait-border: #c15a00;
        --s-wait-dot: #c15a00;
        --s-pend-text: #6b3b00;
        --s-pend-bg: #fde8ab;
        --s-pend-border: #c47d00;
        --s-pend-dot: #c47d00;
        --s-done-text: #0d4a1e;
        --s-done-bg: #bbf0cc;
        --s-done-border: #1a8c38;
        --s-done-dot: #15722d;
        --s-cancel-text: #6b0c0c;
        --s-cancel-bg: #fcc8c8;
        --s-cancel-border: #b91c1c;
        --s-cancel-dot: #9b1111;
    }

    /* ─── BASE ────────────────────────────────────────────────────────── */
    * {
        box-sizing: border-box;
    }

    .content.active {
        padding: 12px;
    }

    /* ─── ESTADÍSTICAS ────────────────────────────────────────────────── */
    .stats-row {
        display: grid;
        grid-template-columns: repeat(7, 1fr);
        gap: 10px;
        padding: 4px 0 14px;
    }

    .stat-card {
        background: var(--surface);
        border: 1px solid var(--surface-muted);
        border-radius: 14px;
        padding: 12px 14px;
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
        min-height: 72px;
        text-align: left;
        font-family: inherit;
        box-shadow: 0 4px 6px -1px rgba(38, 54, 64, 0.02);
        transition: transform .3s ease, box-shadow .3s ease;
        position: relative;
        overflow: hidden;
    }

    .stat-card::before {
        content: '';
        position: absolute;
        bottom: 0;
        left: 0;
        right: 0;
        height: 4px;
        border-radius: 0 0 16px 16px;
        transition: opacity .3s;
        opacity: 0.85;
    }

    /* Las tarjetas filtran la tabla solo si el usuario puede ver los filtros */
    .stat-card:not(:disabled) {
        cursor: pointer;
    }

    .stat-card:not(:disabled):hover {
        transform: translateY(-2px);
        box-shadow: 0 12px 24px -8px rgba(38, 54, 64, 0.12);
    }

    .stat-card:not(:disabled):hover::before {
        opacity: 1;
    }

    .stat-card.on {
        border-color: var(--primary-dark);
        box-shadow: 0 0 0 2px var(--primary-dark);
    }

    .stat-card:focus-visible,
    .btn:focus-visible,
    .pager-btn:focus-visible,
    .status-btn:focus-visible,
    .tbl-actions button:focus-visible {
        outline: 2px solid var(--primary-dark);
        outline-offset: 2px;
    }

    .stat-card.c-main {
        background: var(--primary-dark);
        border: none;
    }

    .stat-card.c-main::before {
        display: none;
    }

    .stat-card.c-new::before {
        background: var(--s-new-border);
    }
    .stat-card.c-open::before {
        background: var(--s-open-border);
    }
    .stat-card.c-wait::before {
        background: var(--s-wait-border);
    }
    .stat-card.c-pend::before {
        background: var(--s-pend-border);
    }
    .stat-card.c-done::before {
        background: var(--s-done-border);
    }
    .stat-card.c-cancel::before {
        background: var(--s-cancel-border);
    }

    .stat-info {
        display: flex;
        flex-direction: column;
        gap: 2px;
    }

    .stat-label {
        font-size: .68rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: .04em;
        color: var(--secondary-medium);
    }

    .c-main .stat-label {
        color: rgba(255, 255, 255, .7);
    }

    .stat-value {
        font-size: 1.6rem;
        font-weight: 700;
        color: var(--primary-darker);
        line-height: 1;
        font-family: 'IBM Plex Mono', monospace;
    }

    .c-main .stat-value {
        color: var(--surface);
    }

    .stat-sub {
        font-size: .7rem;
        color: var(--secondary-medium);
        font-weight: 500;
    }

    .c-main .stat-sub {
        color: rgba(255, 255, 255, .7);
    }

    .stat-icon {
        width: 36px;
        height: 36px;
        border-radius: 10px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 1rem;
        flex-shrink: 0;
    }

    .c-main .stat-icon {
        background: rgba(255, 255, 255, .1);
        color: var(--surface);
    }
    .c-new .stat-icon {
        background: var(--s-new-bg);
        color: var(--s-new-text);
    }
    .c-open .stat-icon {
        background: var(--s-open-bg);
        color: var(--s-open-text);
    }
    .c-wait .stat-icon {
        background: var(--s-wait-bg);
        color: var(--s-wait-text);
    }
    .c-pend .stat-icon {
        background: var(--s-pend-bg);
        color: var(--s-pend-text);
    }
    .c-done .stat-icon {
        background: var(--s-done-bg);
        color: var(--s-done-text);
    }
    .c-cancel .stat-icon {
        background: var(--s-cancel-bg);
        color: var(--s-cancel-text);
    }

    /* ─── TABLA PRINCIPAL ─────────────────────────────────────────────── */
    .data-section {
        background: var(--surface);
        padding: 16px;
        border-radius: 16px;
        border: 1px solid var(--surface-muted);
        box-shadow: 0 4px 6px -1px rgba(38, 54, 64, 0.02);
        width: 100%;
    }

    .table-controls {
        display: flex;
        gap: 10px;
        margin-bottom: 16px;
        flex-wrap: wrap;
        align-items: center;
    }

    .search-wrap {
        flex-grow: 1;
        position: relative;
        min-width: 160px;
    }

    .search-wrap i {
        position: absolute;
        left: 12px;
        top: 50%;
        transform: translateY(-50%);
        color: var(--secondary-light);
        font-size: .8rem;
    }

    .search-wrap input {
        width: 100%;
        padding: 8px 12px 8px 34px;
        border: 1px solid var(--secondary-lighter);
        border-radius: 8px;
        background: var(--primary-light);
        font-size: .85rem;
        transition: all .2s;
    }

    .search-wrap input:focus {
        border-color: var(--primary-dark);
        background: var(--surface);
        outline: none;
        box-shadow: 0 0 0 3px rgba(52, 73, 85, .1);
    }

    select.f-sel {
        border: 1px solid var(--secondary-lighter);
        border-radius: 8px;
        padding: 8px 12px;
        outline: none;
        background: var(--primary-light);
        color: var(--primary-darker);
        font-size: .8rem;
        font-weight: 500;
        transition: all .2s;
        cursor: pointer;
    }

    select.f-sel:focus,
    select.f-sel:hover {
        border-color: var(--primary-dark);
        background: var(--surface);
    }

    .table-responsive {
        overflow-x: auto;
        width: 100%;
        -webkit-overflow-scrolling: touch; /* Scroll suave en iOS */
    }

    .main-table {
        width: 100%;
        border-collapse: separate;
        border-spacing: 0;
        min-width: 650px;
    }

    .main-table th {
        background: var(--primary-dark);
        color: var(--surface);
        padding: 10px 14px;
        text-align: left;
        white-space: nowrap;
        font-size: .7rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: .06em;
        border-bottom: 2px solid var(--primary-darker);
    }

    .main-table th:first-child {
        border-top-left-radius: 10px;
    }
    .main-table th:last-child {
        border-top-right-radius: 10px;
    }

    .main-table td {
        padding: 10px 14px;
        border-bottom: 1px solid var(--surface-alt);
        color: var(--primary-dark);
        font-size: .8rem;
        vertical-align: middle;
        transition: background .2s;
    }

    .main-table tr:hover td {
        background: var(--primary-light);
    }
    .main-table tr:last-child td {
        border-bottom: none;
    }

    .main-table .col-asunto {
        min-width: 200px;
        overflow-wrap: anywhere;
    }

    .main-table .row-msg {
        text-align: center;
        padding: 28px 14px;
        color: var(--secondary-medium);
    }

    .main-table .row-msg .btn {
        margin-left: 8px;
    }

    .tk-num, .tk-folio {
        font-family: 'IBM Plex Mono', monospace;
        font-size: .8rem;
        white-space: nowrap;
    }

    .tk-num {
        font-weight: 600;
        color: var(--primary-darker);
    }
    .tk-folio {
        font-weight: 700;
        color: var(--primary-mid);
    }

    @keyframes rowIn {
        from {
            opacity: 0;
            transform: translateY(12px);
        }
        to {
            opacity: 1;
            transform: translateY(0);
        }
    }

    /* Solo en la primera carga: si se anima en cada tecla del buscador, parpadea */
    .main-table tbody.animar tr {
        animation: rowIn .4s cubic-bezier(.16, 1, .3, 1) both;
    }

    /* ─── STATUS TAGS ─────────────────────────────────────────────────── */
    .stag {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 4px 8px;
        border-radius: 6px;
        font-size: .68rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: .05em;
        white-space: nowrap;
    }

    .stag::before {
        content: '';
        width: 5px;
        height: 5px;
        border-radius: 50%;
        flex-shrink: 0;
    }

    .stag.nuevo {
        background: var(--s-new-bg);
        color: var(--s-new-text);
        border: 1px solid var(--s-new-border);
    }
    .stag.nuevo::before {
        background: var(--s-new-dot);
    }

    .stag.abierto {
        background: var(--s-open-bg);
        color: var(--s-open-text);
        border: 1px solid var(--s-open-border);
    }
    .stag.abierto::before {
        background: var(--s-open-dot);
    }

    .stag.en-espera {
        background: var(--s-wait-bg);
        color: var(--s-wait-text);
        border: 1px solid var(--s-wait-border);
    }
    .stag.en-espera::before {
        background: var(--s-wait-dot);
    }

    .stag.por-concluir {
        background: var(--s-pend-bg);
        color: var(--s-pend-text);
        border: 1px solid var(--s-pend-border);
    }
    .stag.por-concluir::before {
        background: var(--s-pend-dot);
    }

    .stag.realizado {
        background: var(--s-done-bg);
        color: var(--s-done-text);
        border: 1px solid var(--s-done-border);
    }
    .stag.realizado::before {
        background: var(--s-done-dot);
    }

    .stag.cancelado {
        background: var(--s-cancel-bg);
        color: var(--s-cancel-text);
        border: 1px solid var(--s-cancel-border);
    }
    .stag.cancelado::before {
        background: var(--s-cancel-dot);
    }

    .ptag {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 3px 7px;
        border-radius: 5px;
        white-space: nowrap;
        font-size: .68rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: .05em;
    }

    .ptag.alta {
        background: var(--s-cancel-bg);
        color: var(--s-cancel-text);
        border: 1px solid var(--s-cancel-border);
    }
    .ptag.media {
        background: var(--s-pend-bg);
        color: var(--s-pend-text);
        border: 1px solid var(--s-pend-border);
    }
    .ptag.baja {
        background: var(--s-done-bg);
        color: var(--s-done-text);
        border: 1px solid var(--s-done-border);
    }
    .ptag.sin-clasificar {
        background: var(--primary-light);
        color: var(--secondary-medium);
        border: 1px solid var(--secondary-lighter);
    }

    /* ─── CAMPOS DE FORMULARIO COMUNES ────────────────────────────────── */
    .form-group {
        margin-bottom: 12px;
    }

    .form-row {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 12px;
    }

    .form-divider {
        height: 1px;
        background: var(--surface-muted);
        margin: 14px 0;
        border: none;
    }

    .form-group label {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: .7rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: .05em;
        color: var(--primary-mid);
        margin-bottom: 6px;
    }

    .field-wrap {
        position: relative;
        display: flex;
        align-items: center;
        transition: all .2s;
    }

    .field-icon {
        position: absolute;
        left: 12px;
        font-size: .75rem;
        pointer-events: none;
        color: var(--secondary-light);
        transition: color .2s;
    }

    .ctrl {
        width: 100%;
        padding: 8px 12px 8px 34px;
        background: var(--surface);
        border: 1px solid var(--secondary-lighter);
        border-radius: 8px;
        font-size: .8rem;
        color: var(--primary-darker);
        transition: all .2s;
    }

    .ctrl.no-icon {
        padding-left: 12px;
    }

    .ctrl:focus {
        outline: none;
        border-color: var(--primary-dark);
        box-shadow: 0 0 0 3px rgba(52, 73, 85, .1);
    }

    textarea.ctrl {
        resize: none;
        overflow: hidden;
        min-height: 38px;
        line-height: 1.5;
    }

    /* ─── COLORES DINÁMICOS DE ESTADO Y PRIORIDAD ─────────────────────── */
    .ctrl.bg-s-nuevo {
        background: var(--s-new-bg) !important;
        color: var(--s-new-text) !important;
        border-color: var(--s-new-border) !important;
        font-weight: 700;
        -webkit-text-fill-color: var(--s-new-text) !important;
        opacity: 1 !important;
    }
    .ctrl.bg-s-abierto {
        background: var(--s-open-bg) !important;
        color: var(--s-open-text) !important;
        border-color: var(--s-open-border) !important;
        font-weight: 700;
        -webkit-text-fill-color: var(--s-open-text) !important;
        opacity: 1 !important;
    }
    .ctrl.bg-s-en-espera {
        background: var(--s-wait-bg) !important;
        color: var(--s-wait-text) !important;
        border-color: var(--s-wait-border) !important;
        font-weight: 700;
        -webkit-text-fill-color: var(--s-wait-text) !important;
        opacity: 1 !important;
    }
    .ctrl.bg-s-por-concluir {
        background: var(--s-pend-bg) !important;
        color: var(--s-pend-text) !important;
        border-color: var(--s-pend-border) !important;
        font-weight: 700;
        -webkit-text-fill-color: var(--s-pend-text) !important;
        opacity: 1 !important;
    }
    .ctrl.bg-s-realizado {
        background: var(--s-done-bg) !important;
        color: var(--s-done-text) !important;
        border-color: var(--s-done-border) !important;
        font-weight: 700;
        -webkit-text-fill-color: var(--s-done-text) !important;
        opacity: 1 !important;
    }
    .ctrl.bg-s-cancelado {
        background: var(--s-cancel-bg) !important;
        color: var(--s-cancel-text) !important;
        border-color: var(--s-cancel-border) !important;
        font-weight: 700;
        -webkit-text-fill-color: var(--s-cancel-text) !important;
        opacity: 1 !important;
    }

    .ctrl.bg-p-alta {
        background: var(--s-cancel-bg) !important;
        color: var(--s-cancel-text) !important;
        border-color: var(--s-cancel-border) !important;
        font-weight: 700;
        -webkit-text-fill-color: var(--s-cancel-text) !important;
        opacity: 1 !important;
    }
    .ctrl.bg-p-media {
        background: var(--s-pend-bg) !important;
        color: var(--s-pend-text) !important;
        border-color: var(--s-pend-border) !important;
        font-weight: 700;
        -webkit-text-fill-color: var(--s-pend-text) !important;
        opacity: 1 !important;
    }
    .ctrl.bg-p-baja {
        background: var(--s-done-bg) !important;
        color: var(--s-done-text) !important;
        border-color: var(--s-done-border) !important;
        font-weight: 700;
        -webkit-text-fill-color: var(--s-done-text) !important;
        opacity: 1 !important;
    }
    .ctrl.bg-p-sin-clasificar {
        background: var(--primary-light) !important;
        color: var(--secondary-medium) !important;
        border-color: var(--secondary-lighter) !important;
        font-weight: 700;
        -webkit-text-fill-color: var(--secondary-medium) !important;
        opacity: 1 !important;
    }

    .ctrl[readonly],
    .ctrl:disabled:not([class*="bg-"]) {
        background: var(--primary-light);
        cursor: default;
        border-color: var(--surface-muted);
        color: var(--primary-mid);
        opacity: 1;
        -webkit-text-fill-color: var(--primary-mid);
    }

    /* ─── MODALES FLOTANTES REDISEÑADOS ───────────────────────────────── */
    /* SweetAlert usa z-index 1060: sin esto las alertas salen detrás del modal */
    .swal2-container {
        z-index: 3000;
    }

    .modal-overlay {
        position: fixed;
        inset: 0;
        background: rgba(38, 54, 64, .75);
        backdrop-filter: blur(5px);
        z-index: 2000;
        display: flex;
        align-items: center;
        justify-content: center;
        opacity: 0;
        visibility: hidden;
        transition: all .3s cubic-bezier(0.4, 0, 0.2, 1);
        padding: 12px;
    }

    .modal-overlay.open {
        opacity: 1;
        visibility: visible;
    }

    .modal-box {
        background: var(--surface);
        border-radius: 16px;
        width: 100%;
        max-width: 580px;
        max-height: 92vh;
        display: flex;
        flex-direction: column;
        box-shadow: 0 25px 50px -12px rgba(38, 54, 64, 0.35);
        transform: scale(.95) translateY(20px);
        transition: transform .4s cubic-bezier(.16, 1, .3, 1);
        position: relative;
        overflow: hidden;
        border: 1px solid rgba(255, 255, 255, 0.1);
    }

    .modal-overlay.open .modal-box {
        transform: scale(1) translateY(0);
    }

    #modal-ticket .modal-box {
        max-width: 950px;
    }

    .modal-head {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 14px 18px;
        background: var(--primary-darker);
        color: var(--surface);
        flex-shrink: 0;
    }

    .modal-head h3 {
        margin: 0;
        font-size: 1rem;
        font-weight: 700;
        display: flex;
        align-items: center;
        gap: 8px;
    }

    .modal-head .sub {
        font-size: .7rem;
        font-weight: 500;
        color: var(--secondary-lighter);
        margin-top: 4px;
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        align-items: center;
    }

    .modal-body {
        padding: 16px;
        overflow-y: auto;
        overscroll-behavior: contain;
        background: var(--surface);
        flex-grow: 1;
        position: relative;
    }

    .modal-body::-webkit-scrollbar {
        width: 6px;
    }
    .modal-body::-webkit-scrollbar-thumb {
        background: var(--secondary-lighter);
        border-radius: 10px;
        border: 2px solid var(--surface);
    }
    .modal-body::-webkit-scrollbar-thumb:hover {
        background: var(--secondary-light);
    }

    .modal-foot {
        background: var(--primary-light);
        padding: 14px 18px;
        border-top: 1px solid var(--surface-muted);
        display: flex;
        justify-content: space-between;
        align-items: center;
        flex-shrink: 0;
        border-radius: 0 0 16px 16px;
        flex-wrap: wrap;
        gap: 10px;
    }

    /* ─── INTELIGENCIA DEL MODAL DE TICKET ─────────────────────────────── */
    .modal-overlay.mode-view .modal-foot {
        display: none !important;
    }

    .modal-overlay.mode-view .modal-body {
        border-radius: 0 0 16px 16px;
        padding-bottom: 24px;
    }

    .modal-overlay.mode-view .ts-left .ctrl:not([class*="bg-"]) {
        background: var(--primary-light);
        border: 1px dashed var(--secondary-lighter);
        color: var(--primary-dark);
        box-shadow: none;
        cursor: default;
    }

    .modal-overlay.mode-view .ts-left .field-icon:not(.bg-icon) {
        color: var(--secondary-light);
    }

    .modal-overlay.mode-view .ts-left select.ctrl {
        appearance: none;
        -webkit-appearance: none;
    }

    /* ─── GRID INTERNO DEL MODAL DE TICKET ────────────────────────────── */
    .ticket-split-view {
        display: grid;
        grid-template-columns: 1fr 340px;
        gap: 24px;
        align-items: start;
    }

    .ts-left {
        display: flex;
        flex-direction: column;
        gap: 4px;
    }

    .ts-right {
        background: var(--primary-light);
        border: 1px solid var(--surface-muted);
        border-radius: 14px;
        padding: 16px;
        max-height: 500px;
        overflow-y: auto;
        box-shadow: inset 0 2px 4px rgba(38, 54, 64, 0.01);
    }

    /* ─── META STRIP EN MODAL ─────────────────────────────────────────── */
    .meta-strip {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 1px;
        background: var(--surface-muted);
        border: 1px solid var(--secondary-lighter);
        border-radius: 10px;
        overflow: hidden;
        margin-bottom: 16px;
    }

    .meta-cell {
        background: var(--surface);
        padding: 10px 12px;
        display: flex;
        flex-direction: column;
        gap: 2px;
    }

    .meta-lbl {
        font-size: .68rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: .05em;
        color: var(--secondary-medium);
        display: flex;
        align-items: center;
        gap: 4px;
    }

    .meta-val {
        font-size: .8rem;
        font-weight: 700;
        color: var(--primary-darker);
        display: flex;
        align-items: center;
        gap: 6px;
    }

    /* ─── BOTONERA DE ESTADOS (FOOTER) ────────────────────────────────── */
    .status-actions {
        display: flex;
        flex-direction: column;
        gap: 8px;
        flex-grow: 1;
    }

    .status-bar-label {
        font-size: .7rem;
        font-weight: 700;
        color: var(--primary-mid);
        text-transform: uppercase;
        letter-spacing: .05em;
    }

    .status-bar {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
    }

    .status-btn {
        flex: 1;
        min-width: 65px;
        padding: 8px 10px;
        font-size: .7rem;
        font-weight: 700;
        text-transform: uppercase;
        border-radius: 8px;
        border: 1px solid var(--secondary-lighter);
        background: var(--surface);
        color: var(--secondary-medium);
        cursor: pointer;
        transition: all .2s;
        text-align: center;
    }

    .status-btn:hover {
        background: var(--surface-alt);
        color: var(--primary-dark);
        border-color: var(--secondary-light);
    }

    .status-btn.on[data-v="en-espera"] {
        background: var(--s-wait-bg);
        color: var(--s-wait-text);
        border-color: var(--s-wait-border);
        box-shadow: 0 3px 6px rgba(193, 90, 0, .15);
    }
    .status-btn.on[data-v="por-concluir"] {
        background: var(--s-pend-bg);
        color: var(--s-pend-text);
        border-color: var(--s-pend-border);
        box-shadow: 0 3px 6px rgba(196, 125, 0, .15);
    }
    .status-btn.on[data-v="realizado"] {
        background: var(--s-done-bg);
        color: var(--s-done-text);
        border-color: var(--s-done-border);
        box-shadow: 0 3px 6px rgba(26, 140, 56, .15);
    }
    .status-btn.on[data-v="cancelado"] {
        background: var(--s-cancel-bg);
        color: var(--s-cancel-text);
        border-color: var(--s-cancel-border);
        box-shadow: 0 3px 6px rgba(185, 28, 28, .15);
    }

    .btn-save {
        margin-left: 20px;
        padding: 12px 24px;
    }

    /* ─── BOTONES GENERALES ───────────────────────────────────────────── */
    .btn {
        padding: 8px 16px;
        border-radius: 8px;
        cursor: pointer;
        border: none;
        font-weight: 600;
        font-size: .8rem;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        transition: all .2s;
        justify-content: center;
    }

    .btn-primary {
        background: var(--primary-dark);
        color: var(--surface);
        box-shadow: 0 2px 4px rgba(52, 73, 85, .15);
    }

    .btn-primary:hover {
        background: var(--primary-darker);
        transform: translateY(-1px);
        box-shadow: 0 4px 12px rgba(52, 73, 85, .25);
    }

    .btn-secondary {
        background: var(--surface);
        color: var(--primary-dark);
        border: 1px solid var(--secondary-lighter);
    }

    .btn-secondary:hover {
        background: var(--surface-alt);
        border-color: var(--secondary-light);
    }

    .tbl-actions {
        display: flex;
        gap: 6px;
        justify-content: center;
    }

    .tbl-actions button {
        width: 30px;
        height: 30px;
        border-radius: 8px;
        border: 1px solid transparent;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        transition: .2s;
        font-size: .75rem;
    }

    .btn-view {
        background: var(--surface-alt);
        color: var(--primary-dark);
        border-color: var(--secondary-lighter);
    }

    .btn-attend {
        background: var(--primary-dark);
        color: var(--surface);
        border-color: var(--primary-dark);
    }

    .btn-view:hover,
    .btn-attend:hover {
        transform: translateY(-2px);
        box-shadow: 0 4px 8px rgba(38, 54, 64, .08);
    }

    .btn-close-modal {
        background: rgba(255, 255, 255, .1);
        border: 1px solid rgba(255, 255, 255, .2);
        color: var(--surface);
        width: 30px;
        height: 30px;
        border-radius: 50%;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        transition: all .25s;
        flex-shrink: 0;
        font-size: .85rem;
    }

    .btn-close-modal:hover {
        background: var(--s-cancel-border);
        border-color: var(--s-cancel-border);
        transform: rotate(90deg);
    }

    /* ─── BLOQUE DE COMENTARIO ────────────────────────────────────────── */
    /* Siempre visible al atender; ámbar o rojo cuando es obligatorio */
    .comment-block {
        background: var(--primary-light);
        border: 1px solid var(--secondary-lighter);
        border-radius: 10px;
        padding: 12px 14px;
        margin-top: 8px;
        transition: background .2s, border-color .2s;
    }

    .modal-overlay.mode-view .comment-block {
        display: none;
    }

    .comment-block.required {
        background: #fffbeb;
        border-color: var(--s-pend-border);
    }

    .comment-block.danger {
        background: #fef2f2;
        border-color: var(--s-cancel-border);
    }

    .comment-block.danger label {
        color: var(--s-cancel-text);
    }
    .comment-block.danger .ctrl {
        border-color: #fca5a5;
        background: var(--surface);
    }

    /* ─── TIMELINE ────────────────────────────────────────────────────── */
    .timeline-title {
        font-size: .7rem;
        font-weight: 700;
        color: var(--primary-mid);
        text-transform: uppercase;
        margin-bottom: 16px;
        display: flex;
        align-items: center;
        gap: 6px;
        padding-bottom: 10px;
        border-bottom: 1px solid var(--secondary-lighter);
        letter-spacing: .05em;
    }

    .tl-item {
        margin-bottom: 14px;
        padding-left: 16px;
        border-left: 2px solid var(--primary-dark);
        position: relative;
    }

    .tl-item::before {
        content: '';
        position: absolute;
        left: -6px;
        top: 3px;
        width: 10px;
        height: 10px;
        border-radius: 50%;
        background: var(--primary-dark);
        border: 2px solid var(--primary-light);
        box-shadow: 0 0 0 2px var(--secondary-lighter);
    }

    .tl-date {
        font-size: .7rem;
        color: var(--secondary-medium);
        font-weight: 700;
        margin-bottom: 2px;
        font-family: 'IBM Plex Mono', monospace;
    }

    .tl-user {
        font-size: .75rem;
        font-weight: 700;
        color: var(--primary-darker);
        margin-bottom: 4px;
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 6px;
    }

    .tl-badge {
        font-size: .65rem;
        padding: 2px 6px;
        border-radius: 4px;
        background: var(--surface-muted);
        color: var(--primary-mid);
        text-transform: uppercase;
        letter-spacing: .03em;
    }

    .tl-msg {
        font-size: .75rem;
        color: var(--primary-dark);
        background: var(--surface);
        padding: 10px 12px;
        border-radius: 8px;
        border: 1px solid var(--surface-muted);
        line-height: 1.5;
        white-space: pre-line;
        overflow-wrap: anywhere;
        box-shadow: 0 1px 2px rgba(38, 54, 64, 0.02);
    }

    .tl-empty {
        text-align: center;
        padding: 30px 10px;
        color: var(--secondary-light);
        font-size: .8rem;
        font-weight: 500;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 8px;
    }

    .tl-empty i {
        font-size: 1.6rem;
        color: var(--secondary-lighter);
    }

    /* ─── LOADER ──────────────────────────────────────────────────────── */
    .modal-loader {
        position: absolute;
        inset: 0;
        background: rgba(255, 255, 255, .9);
        backdrop-filter: blur(3px);
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        z-index: 50;
        border-radius: 0 0 16px 16px;
        transition: opacity .3s;
    }

    .loader-spin {
        width: 40px;
        height: 40px;
        border: 3px solid var(--surface-muted);
        border-top-color: var(--primary-dark);
        border-radius: 50%;
        animation: spin .8s cubic-bezier(.4, 0, .2, 1) infinite;
        margin-bottom: 12px;
    }

    .modal-loader p {
        font-size: .8rem;
        font-weight: 600;
        color: var(--primary-mid);
        letter-spacing: .05em;
        text-transform: uppercase;
    }

    @keyframes spin {
        to {
            transform: rotate(360deg);
        }
    }

    /* ─── PAGINACIÓN ──────────────────────────────────────────────────── */
    .pager {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-top: 16px;
        padding-top: 14px;
        border-top: 1px solid var(--surface-muted);
        flex-wrap: wrap;
        gap: 10px;
    }

    .pager-info {
        font-size: .8rem;
        color: var(--secondary-medium);
        font-weight: 600;
    }

    .pager-btns {
        display: flex;
        gap: 4px;
        flex-wrap: wrap;
    }

    .pager-btn {
        background: var(--surface);
        border: 1px solid var(--secondary-lighter);
        color: var(--primary-dark);
        width: 32px;
        height: 32px;
        border-radius: 8px;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: .8rem;
        font-weight: 600;
        transition: all .2s;
    }

    .pager-btn:hover:not(:disabled) {
        background: var(--primary-light);
        border-color: var(--primary-dark);
        color: var(--primary-dark);
    }

    .pager-btn.on {
        background: var(--primary-dark);
        color: var(--surface);
        border-color: var(--primary-dark);
        box-shadow: 0 2px 4px rgba(52, 73, 85, .2);
    }

    .pager-btn:disabled {
        opacity: .5;
        cursor: not-allowed;
    }

    /* ─── RESPONSIVE ──────────────────────────────────────────────────── */

    /* Pantallas grandes */
    @media (min-width: 1025px) {
        .ticket-split-view {
            grid-template-columns: 1fr 360px;
            gap: 28px;
        }

        .ts-right {
            max-height: 550px;
            padding: 20px;
        }
    }

    /* Tablets horizontales y pantallas medianas */
    @media (max-width: 1024px) {
        .stats-row {
            grid-template-columns: repeat(4, 1fr);
        }

        .stat-card.c-main {
            grid-column: span 2;
        }

        .main-table th,
        .main-table td {
            padding: 9px 8px;
        }

        .main-table .col-asunto {
            min-width: 150px;
        }

        .ticket-split-view {
            grid-template-columns: 1fr 280px;
            gap: 18px;
        }

        .ts-right {
            max-height: 400px;
            padding: 14px;
        }
    }

    /* Tablets verticales y móviles: la tabla pasa a tarjetas */
    @media (max-width: 768px) {
        .content.active {
            padding: 8px;
        }

        .stats-row {
            grid-template-columns: repeat(3, 1fr);
            gap: 8px;
            padding: 2px 0 10px;
        }

        .stat-card {
            padding: 10px 12px;
            min-height: 60px;
        }

        .stat-card.c-main {
            grid-column: 1 / -1;
        }

        .stat-card:not(.c-main) .stat-icon,
        .stat-card:not(.c-main) .stat-sub {
            display: none;
        }

        .stat-value {
            font-size: 1.35rem;
        }

        .data-section {
            padding: 12px;
        }

        /* 16px evita que el iPhone haga zoom al tocar un campo */
        .ctrl,
        .search-wrap input,
        select.f-sel {
            font-size: 16px;
        }

        .search-wrap {
            flex-basis: 100%;
        }

        .table-controls .btn,
        select.f-sel {
            flex: 1 1 calc(50% - 5px);
            min-width: 0;
            min-height: 40px;
        }

        .main-table {
            min-width: 0;
        }

        .main-table,
        .main-table tbody,
        .main-table tr {
            display: block;
        }

        .main-table thead {
            display: none;
        }

        .main-table tbody tr {
            border: 1px solid var(--surface-muted);
            border-radius: 12px;
            padding: 8px 12px;
            margin-bottom: 10px;
        }

        .main-table td {
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 14px;
            padding: 6px 0;
            border-bottom: none;
            text-align: right;
            font-size: .85rem;
        }

        .main-table td[data-label]::before {
            content: attr(data-label);
            flex-shrink: 0;
            font-size: .7rem;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: .04em;
            color: var(--secondary-medium);
        }

        .main-table tr:hover td {
            background: none;
        }

        .main-table .col-asunto {
            min-width: 0;
            font-weight: 600;
        }

        .main-table td.row-msg {
            display: block;
            text-align: center;
        }

        .tbl-actions {
            width: 100%;
            padding-top: 6px;
        }

        .tbl-actions button {
            flex: 1;
            height: 40px;
            font-size: .9rem;
        }

        .ticket-split-view {
            grid-template-columns: 1fr;
            gap: 16px;
        }

        .ts-right {
            max-height: none;
        }

        .btn-close-modal {
            width: 38px;
            height: 38px;
        }

        .modal-foot {
            flex-direction: column;
            align-items: stretch;
        }

        .status-btn {
            flex: 1 1 calc(50% - 6px);
            min-height: 40px;
        }

        .btn-save {
            margin-left: 0;
        }

        .pager {
            flex-direction: column;
        }

        .pager-btn {
            width: 38px;
            height: 38px;
        }
    }

    /* Móviles: modal a pantalla completa */
    @media (max-width: 480px) {
        .modal-overlay {
            padding: 0;
        }

        .modal-box {
            height: 100vh;
            height: 100dvh;
            max-height: none;
            border-radius: 0;
            border: none;
        }

        .modal-foot {
            border-radius: 0;
        }

        .form-row {
            grid-template-columns: 1fr;
            gap: 0;
        }

        .meta-cell {
            padding: 8px 10px;
        }

        .meta-val {
            font-size: .72rem;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .main-table tbody.animar tr {
            animation: none;
        }
    }
    </style>
@endpush

@section('content')

    <div class="content active">

        {{-- ── ESTADÍSTICAS ────────────────────────────────────────────────── --}}
        @if ($canAttendTickets)
            {{-- Cada tarjeta filtra la tabla por su estado --}}
            <div class="stats-row">
                <button type="button" class="stat-card c-main" data-status="" {{ $canSeeFiltersAndStats ? '' : 'disabled' }}>
                    <span class="stat-info">
                        <span class="stat-label">Total Tickets</span>
                        <span class="stat-value" id="stat-total">0</span>
                        <span class="stat-sub">Histórico global</span>
                    </span>
                    <span class="stat-icon"><i class="fas fa-ticket-alt"></i></span>
                </button>
                <button type="button" class="stat-card c-new" data-status="nuevo" {{ $canSeeFiltersAndStats ? '' : 'disabled' }}>
                    <span class="stat-info">
                        <span class="stat-label">Nuevos</span>
                        <span class="stat-value" id="stat-nuevo">0</span>
                        <span class="stat-sub">Sin atender</span>
                    </span>
                    <span class="stat-icon"><i class="fas fa-inbox"></i></span>
                </button>
                <button type="button" class="stat-card c-open" data-status="abierto" {{ $canSeeFiltersAndStats ? '' : 'disabled' }}>
                    <span class="stat-info">
                        <span class="stat-label">Abiertos</span>
                        <span class="stat-value" id="stat-abierto">0</span>
                        <span class="stat-sub">En atención</span>
                    </span>
                    <span class="stat-icon"><i class="fas fa-folder-open"></i></span>
                </button>
                <button type="button" class="stat-card c-wait" data-status="en-espera" {{ $canSeeFiltersAndStats ? '' : 'disabled' }}>
                    <span class="stat-info">
                        <span class="stat-label">En Espera</span>
                        <span class="stat-value" id="stat-en-espera">0</span>
                        <span class="stat-sub">Pausados</span>
                    </span>
                    <span class="stat-icon"><i class="fas fa-clock"></i></span>
                </button>
                <button type="button" class="stat-card c-pend" data-status="por-concluir" {{ $canSeeFiltersAndStats ? '' : 'disabled' }}>
                    <span class="stat-info">
                        <span class="stat-label">Por Concluir</span>
                        <span class="stat-value" id="stat-por-concluir">0</span>
                        <span class="stat-sub">Pendiente cierre</span>
                    </span>
                    <span class="stat-icon"><i class="fas fa-exclamation-triangle"></i></span>
                </button>
                <button type="button" class="stat-card c-done" data-status="realizado" {{ $canSeeFiltersAndStats ? '' : 'disabled' }}>
                    <span class="stat-info">
                        <span class="stat-label">Realizados</span>
                        <span class="stat-value" id="stat-realizado">0</span>
                        <span class="stat-sub">Completados</span>
                    </span>
                    <span class="stat-icon"><i class="fas fa-check-circle"></i></span>
                </button>
                <button type="button" class="stat-card c-cancel" data-status="cancelado" {{ $canSeeFiltersAndStats ? '' : 'disabled' }}>
                    <span class="stat-info">
                        <span class="stat-label">Cancelados</span>
                        <span class="stat-value" id="stat-cancelado">0</span>
                        <span class="stat-sub">No concluidos</span>
                    </span>
                    <span class="stat-icon"><i class="fas fa-ban"></i></span>
                </button>
            </div>
        @endif

        {{-- ── TABLA PRINCIPAL ────────────────────────────────────────────── --}}
        <section class="data-section">
            <div class="table-controls">
                <button type="button" class="btn btn-primary" onclick="openNewModal()">
                    <i class="fas fa-plus"></i> Nuevo Ticket
                </button>

                <div class="search-wrap">
                    <i class="fas fa-search"></i>
                    <input type="text" id="buscador" placeholder="Buscar folio, No. ticket, usuario o asunto..." aria-label="Buscar tickets">
                </div>

                <select id="mostrar" class="f-sel" aria-label="Registros por página">
                    <option value="7" selected>Mostrar: 7</option>
                    <option value="15">Mostrar: 15</option>
                    <option value="30">Mostrar: 30</option>
                    <option value="todos">Mostrar: Todos</option>
                </select>

                @if ($canSeeFiltersAndStats)
                    <select id="fil-estado" class="f-sel" aria-label="Filtrar por estado">
                        <option value="">Estado: Todos</option>
                        <option value="nuevo">Nuevo</option>
                        <option value="abierto">Abierto</option>
                        <option value="en-espera">En Espera</option>
                        <option value="por-concluir">Por Concluir</option>
                        <option value="realizado">Realizado</option>
                        <option value="cancelado">Cancelado</option>
                    </select>

                    <select id="fil-prioridad" class="f-sel" aria-label="Filtrar por prioridad">
                        <option value="">Prioridad: Todas</option>
                        <option value="sin clasificar">Sin Clasificar</option>
                        <option value="alta">Alta</option>
                        <option value="media">Media</option>
                        <option value="baja">Baja</option>
                    </select>

                    <button type="button" class="btn btn-secondary" onclick="exportarTabla()">
                        <i class="fas fa-file-export"></i> Exportar
                    </button>
                @endif
            </div>

            <div class="table-responsive">
                <table class="main-table" id="tabla-tickets">
                    <thead>
                        <tr>
                            <th>No.</th>
                            <th>Folio</th>
                            <th>Fecha</th>
                            <th>Asunto</th>
                            <th>Usuario</th>
                            <th>Dpto.</th>
                            <th>Prioridad</th>
                            <th>Estado</th>
                            <th style="text-align:center;">Acciones</th>
                        </tr>
                    </thead>
                    <tbody id="tickets-body" class="animar">
                        <tr>
                            <td colspan="9" class="row-msg"><i class="fas fa-spinner fa-spin"></i> Cargando tickets...</td>
                        </tr>
                    </tbody>
                </table>
            </div>

            <div class="pager" id="pager" style="display:none;">
                <div class="pager-info" id="pager-info">Mostrando 0 a 0 de 0</div>
                <div class="pager-btns" id="pager-btns"></div>
            </div>
        </section>
    </div>
@endsection

@section('modals')
    {{-- ── MODAL FLOTANTE — NUEVO TICKET ───────────────────────────────────── --}}
    <div class="modal-overlay" id="modal-new">
        <div class="modal-box">
            <div class="modal-head">
                <div>
                    <h3><i class="fas fa-plus-circle"></i> Apertura de Nuevo Ticket</h3>
                    <p class="sub">Complete los datos para registrar la incidencia</p>
                </div>
                <button type="button" class="btn-close-modal" aria-label="Cerrar" onclick="closeNewModal()"><i class="fas fa-times"></i></button>
            </div>

            <div class="modal-body">
                <div class="meta-strip">
                    <div class="meta-cell">
                        <span class="meta-lbl"><i class="far fa-calendar-alt"></i> Fecha Emisión</span>
                        <span class="meta-val" id="modal-date">Cargando...</span>
                    </div>
                    <div class="meta-cell">
                        <span class="meta-lbl"><i class="fas fa-ticket-alt"></i> No. de Ticket</span>
                        <span class="meta-val mono tk-num">TK-AUTO</span>
                    </div>
                    <div class="meta-cell">
                        <span class="meta-lbl"><i class="fas fa-hashtag"></i> Folio del Área</span>
                        <span class="meta-val mono tk-folio">TK-AUTO</span>
                    </div>
                </div>

                <form id="form-new">
                    @csrf
                    <div class="form-row">
                        <div class="form-group">
                            <label><i class="fas fa-building"></i> Área del Solicitante</label>
                            <div class="field-wrap">
                                <i class="field-icon fas fa-building"></i>
                                <input type="text" class="ctrl"
                                    value="{{ auth()->user()->employee->area->name ?? 'Área No Asignada' }}" disabled>
                                <input type="hidden" id="n-area"
                                    value="{{ auth()->user()->employee->area->code ?? 'SIS' }}">
                            </div>
                        </div>
                        <div class="form-group">
                            <label><i class="fas fa-user"></i> Solicitante</label>
                            <div class="field-wrap">
                                <i class="field-icon fas fa-user"></i>
                                <input type="text" class="ctrl"
                                    value="{{ auth()->user()->name ?? 'Usuario Actual' }}" disabled>
                            </div>
                        </div>
                    </div>

                    <hr class="form-divider">

                    <div class="form-group">
                        <label><i class="fas fa-heading"></i> Asunto Breve *</label>
                        <div class="field-wrap">
                            <i class="field-icon fas fa-heading"></i>
                            <input type="text" id="n-asunto" class="ctrl"
                                placeholder="Ej: Falla en el acceso al servidor..." maxlength="255" required>
                        </div>
                    </div>

                    <div class="form-group" style="margin-bottom: 0;">
                        <label><i class="fas fa-align-left"></i> Descripción Detallada *</label>
                        <textarea id="n-desc" class="ctrl no-icon" rows="3"
                            placeholder="Proporcione los detalles de la falla o solicitud..." required></textarea>
                    </div>
                </form>
            </div>

            <div class="modal-foot" style="justify-content: flex-end; gap: 12px;">
                <button type="button" class="btn btn-secondary" onclick="closeNewModal()">
                    <i class="fas fa-times"></i> Cancelar
                </button>
                <button type="submit" form="form-new" class="btn btn-primary" id="btn-new-submit">
                    <i class="fas fa-paper-plane"></i> Generar Ticket
                </button>
            </div>
        </div>
    </div>

    {{-- ── MODAL FLOTANTE AMPLIO — VER/ATENDER TICKET ──────────────────────── --}}
    <div class="modal-overlay" id="modal-ticket">
        <div class="modal-box">

            <div class="modal-head">
                <div>
                    <h3 id="modal-ticket-title"><i class="fas fa-ticket-alt"></i> Detalles del Ticket</h3>
                    <p class="sub" id="modal-ticket-sub">
                        <span><i class="fas fa-user"></i> ---</span>
                        <span><i class="fas fa-building"></i> ---</span>
                    </p>
                </div>
                <button type="button" class="btn-close-modal" aria-label="Cerrar" onclick="closeTicketModal()"><i class="fas fa-times"></i></button>
            </div>

            <form id="ticket-form" style="display: flex; flex-direction: column; flex-grow: 1; min-height: 0; overflow: hidden;">
                @csrf
                <input type="hidden" id="p-id">

                <div class="modal-body">
                    {{-- Loader Interno --}}
                    <div id="modal-ticket-loader" class="modal-loader" style="display:none;">
                        <div class="loader-spin"></div>
                        <p>Obteniendo información...</p>
                    </div>

                    <div class="ticket-split-view">
                        {{-- Lado Izquierdo: Formulario --}}
                        <div class="ts-left">
                            <div class="meta-strip" style="margin-bottom: 16px;">
                                <div class="meta-cell">
                                    <span class="meta-lbl"><i class="far fa-calendar-alt"></i> Fecha</span>
                                    <span class="meta-val" id="p-fecha">--</span>
                                </div>
                                <div class="meta-cell">
                                    <span class="meta-lbl"><i class="fas fa-ticket-alt"></i> Ticket</span>
                                    <span class="meta-val mono tk-num" id="p-num">--</span>
                                </div>
                                <div class="meta-cell">
                                    <span class="meta-lbl"><i class="fas fa-hashtag"></i> Folio</span>
                                    <span class="meta-val mono tk-folio" id="p-folio">--</span>
                                </div>
                            </div>

                            <div class="form-row">
                                <div class="form-group">
                                    <label><i class="fas fa-tasks"></i> Estado Actual</label>
                                    <div class="field-wrap">
                                        <i class="field-icon bg-icon fas fa-circle" style="font-size:.6rem;"></i>
                                        <select id="p-estado" class="ctrl" disabled>
                                            <option value="nuevo">1. Nuevo</option>
                                            <option value="abierto">2. Abierto</option>
                                            <option value="en-espera">3. En Espera</option>
                                            <option value="por-concluir">4. Por Concluir</option>
                                            <option value="realizado">5. Realizado</option>
                                            <option value="cancelado">6. Cancelado</option>
                                        </select>
                                    </div>
                                </div>
                                <div class="form-group">
                                    <label><i class="fas fa-flag"></i> Prioridad</label>
                                    <div class="field-wrap">
                                        <i class="field-icon bg-icon fas fa-flag"></i>
                                        <select id="p-prioridad" class="ctrl" disabled
                                            onchange="setSelectColor(this,'p')">
                                            <option value="sin clasificar">Sin Clasificar</option>
                                            <option value="alta">Alta</option>
                                            <option value="media">Media</option>
                                            <option value="baja">Baja</option>
                                        </select>
                                    </div>
                                </div>
                            </div>

                            <div class="form-group">
                                <label><i class="fas fa-heading"></i> Asunto Breve</label>
                                <div class="field-wrap">
                                    <i class="field-icon fas fa-heading"></i>
                                    <input type="text" id="p-asunto" class="ctrl" readonly>
                                </div>
                            </div>

                            <div class="form-group">
                                <label><i class="fas fa-align-left"></i> Descripción Detallada</label>
                                <textarea id="p-desc" class="ctrl no-icon" rows="2" readonly></textarea>
                            </div>

                            {{-- Comentario de la gestión (obligatorio en Por Concluir y Cancelado) --}}
                            <div class="comment-block" id="p-comment-block">
                                <div class="form-group" style="margin-bottom:0;">
                                    <label for="p-comment"><i class="fas fa-comment-dots"></i> <span
                                            id="p-comment-label">Comentario (opcional)</span></label>
                                    <textarea id="p-comment" class="ctrl no-icon" rows="2"></textarea>
                                </div>
                            </div>
                        </div>

                        {{-- Lado Derecho: Timeline --}}
                        <div class="ts-right">
                            <h4 class="timeline-title"><i class="fas fa-history"></i> Historial de Gestiones</h4>
                            <div id="p-timeline-items"></div>
                        </div>
                    </div>
                </div>

                <div class="modal-foot" id="p-footer">
                    <div class="status-actions">
                        <span class="status-bar-label"><i class="fas fa-random"></i> Modificar Estado:</span>
                        <div class="status-bar" id="p-status-bar">
                            <button type="button" class="status-btn" data-v="en-espera"
                                onclick="pickStatus('en-espera')">En Espera</button>
                            <button type="button" class="status-btn" data-v="por-concluir"
                                onclick="pickStatus('por-concluir')">Por Concluir</button>
                            <button type="button" class="status-btn" data-v="realizado"
                                onclick="pickStatus('realizado')">Realizado</button>
                            <button type="button" class="status-btn" data-v="cancelado"
                                onclick="pickStatus('cancelado')">Cancelado</button>
                        </div>
                    </div>
                    <button type="submit" class="btn btn-primary btn-save" id="btn-save">
                        <i class="fas fa-save"></i> Guardar Gestión
                    </button>
                </div>
            </form>
        </div>
    </div>
@endsection

@push('scripts')
    <script>
        /* ── CONSTANTES Y PERMISOS ──────────────────────────────────────────────── */
        const CSRF = document.querySelector('meta[name="csrf-token"]')?.content ||
            document.querySelector('input[name="_token"]').value;
        const H = {
            'Content-Type': 'application/json',
            'X-CSRF-TOKEN': CSRF,
            'Accept': 'application/json'
        };

        // Variable JS para saber si pintar o no el botón de atender
        const CAN_ATTEND = @json($canAttendTickets);

        // Color del botón de SweetAlert: primary-dark del $moduleTheme
        const THEME_DARK = getComputedStyle(document.documentElement)
            .getPropertyValue('--primary-dark').trim() || '#344955';

        const STATUS_COLORS = {
            nuevo: 'var(--s-new-text)',
            abierto: 'var(--s-open-text)',
            'en-espera': 'var(--s-wait-text)',
            'por-concluir': 'var(--s-pend-text)',
            realizado: 'var(--s-done-text)',
            cancelado: 'var(--s-cancel-text)',
        };
        const PRIO_COLORS = {
            alta: 'var(--s-cancel-text)',
            media: 'var(--s-pend-text)',
            baja: 'var(--s-done-text)',
            'sin-clasificar': 'var(--secondary-medium)',
        };
        const FINALIZADOS = ['realizado', 'cancelado'];

        // Comentario según el estado elegido (obligatorio solo si el estado cambia)
        const COMMENT_RULES = {
            'en-espera': {
                label: 'Motivo de la espera',
                placeholder: 'Qué se está esperando: refacción, proveedor, usuario...'
            },
            'por-concluir': {
                label: 'Justificación técnica de "Por Concluir"',
                placeholder: 'Detalle qué impide el cierre...',
                required: true
            },
            realizado: {
                label: 'Solución aplicada',
                placeholder: 'Describa cómo se resolvió...'
            },
            cancelado: {
                label: 'Motivo de cancelación',
                placeholder: 'Explique el motivo de la cancelación...',
                required: true,
                danger: true
            },
        };

        let allTickets = [],
            filteredTickets = [],
            page = 1,
            originalStatus = '',
            originalPriority = '',
            ticketRequest = 0, // identifica la última apertura del modal
            closeTimer = null;

        /* ── HELPERS ────────────────────────────────────────────────────────────── */
        function cap(s) {
            s = String(s ?? '');
            return s.charAt(0).toUpperCase() + s.slice(1);
        }

        function fmtStatus(s) {
            return (s || '').split('-').map(cap).join(' ');
        }

        function prioOf(t) {
            return t.priority || 'sin clasificar';
        }

        // Quita acentos y mayúsculas para que "conexion" encuentre "Conexión"
        function norm(s) {
            return String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
        }

        // Todo texto que venga de la BD pasa por aquí antes de entrar a innerHTML
        function esc(s) {
            return String(s ?? '').replace(/[&<>"']/g, c => ({
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                '"': '&quot;',
                "'": '&#39;'
            })[c]);
        }

        // El historial trae <strong> del sistema: se conserva el formato y se descarta lo demás
        function safeMessage(html) {
            const walk = node => [...node.childNodes].map(n => {
                if (n.nodeType === Node.TEXT_NODE) return esc(n.textContent);
                if (n.nodeType !== Node.ELEMENT_NODE) return '';
                const tag = n.tagName.toLowerCase();
                if (tag === 'br') return '<br>';
                return ['strong', 'b', 'em', 'i'].includes(tag) ? `<${tag}>${walk(n)}</${tag}>` : walk(n);
            }).join('');
            const doc = new DOMParser().parseFromString(String(html ?? ''), 'text/html');
            return walk(doc.body).replace(/<br>\r?\n/g, '<br>');
        }

        // Una sola función para hablar con el servidor, con errores entendibles
        async function api(url, options = {}) {
            let r;
            try {
                r = await fetch(url, {
                    headers: H,
                    ...options
                });
            } catch {
                throw new Error('No hay conexión con el servidor. Revisa tu red e intenta de nuevo.');
            }
            if (r.status === 401 || r.status === 419)
                throw new Error('Tu sesión venció. Recarga la página e inicia sesión de nuevo.');

            const data = await r.json().catch(() => null);
            if (!r.ok || !data || data.success === false) {
                const validation = data?.errors ? Object.values(data.errors).flat()[0] : null;
                throw new Error(validation || data?.message || 'El servidor no pudo completar la operación.');
            }
            return data;
        }

        function toast(text, icon = 'warning') {
            Swal.fire({
                toast: true,
                position: 'top-end',
                icon,
                title: text,
                showConfirmButton: false,
                timer: 4000,
                timerProgressBar: true
            });
        }

        function alertOk(title, text, timer = 2200) {
            Swal.fire({
                title,
                text,
                icon: 'success',
                showConfirmButton: false,
                timer
            });
        }

        function alertError(text) {
            Swal.fire({
                title: 'Error',
                text,
                icon: 'error',
                confirmButtonColor: THEME_DARK
            });
        }

        /* ── INIT ───────────────────────────────────────────────────────────────── */
        document.addEventListener('DOMContentLoaded', () => {
            document.getElementById('modal-date').innerText =
                new Date().toLocaleDateString('es-ES', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric'
                });
            loadTickets();
            setupAutoResize();
        });

        /* ── AUTO-RESIZE TEXTAREAS ──────────────────────────────────────────────── */
        function resizeTextarea(ta) {
            ta.style.height = 'auto';
            ta.style.height = ta.scrollHeight + 'px';
        }

        function setupAutoResize() {
            document.querySelectorAll('textarea').forEach(ta => {
                ta.addEventListener('input', () => resizeTextarea(ta));
            });
        }

        function forceResizeTextareas() {
            setTimeout(() => {
                document.querySelectorAll('.modal-overlay.open textarea').forEach(resizeTextarea);
            }, 50);
        }

        function resetTextareas() {
            document.querySelectorAll('textarea').forEach(ta => ta.style.height = 'auto');
        }

        /* ── CARGA DE TICKETS Y ESTADÍSTICAS ────────────────────────────────────── */
        async function loadTickets() {
            try {
                allTickets = await api('{{ route('systems.tickets.get') }}');
                updateStats(allTickets);
                applyFilters(); // conserva la página en la que estaba el usuario
            } catch (err) {
                if (!allTickets.length) {
                    document.getElementById('tickets-body').innerHTML =
                        `<tr><td colspan="9" class="row-msg">No se pudieron cargar los tickets.
                        <button type="button" class="btn btn-secondary" onclick="loadTickets()"><i class="fas fa-redo"></i> Reintentar</button></td></tr>`;
                }
                alertError(err.message);
            }
        }

        function updateStats(data) {
            // Las tarjetas solo existen si el usuario tiene permiso
            if (!document.getElementById('stat-total')) return;

            document.getElementById('stat-total').innerText = data.length;
            Object.keys(STATUS_COLORS).forEach(st => {
                document.getElementById(`stat-${st}`).innerText = data.filter(t => t.status === st).length;
            });
        }

        /* ── FILTRADO Y TABLA ───────────────────────────────────────────────────── */
        const filEstado = document.getElementById('fil-estado');
        const filPrioridad = document.getElementById('fil-prioridad');
        let searchTimer = null;

        function filter() {
            page = 1;
            applyFilters();
        }

        document.getElementById('buscador').addEventListener('input', () => {
            clearTimeout(searchTimer);
            searchTimer = setTimeout(filter, 200);
        });

        document.getElementById('mostrar').addEventListener('change', () => {
            page = 1;
            renderTable();
        });

        // Los filtros y las tarjetas dependen de los permisos del usuario
        filEstado?.addEventListener('change', filter);
        filPrioridad?.addEventListener('change', filter);

        if (filEstado) {
            document.querySelectorAll('.stat-card').forEach(card => {
                card.addEventListener('click', () => {
                    // Un segundo clic en la misma tarjeta quita el filtro
                    filEstado.value = filEstado.value === card.dataset.status ? '' : card.dataset.status;
                    filter();
                });
            });
        }

        function applyFilters() {
            const q = norm(document.getElementById('buscador').value.trim());
            const est = filEstado?.value || '';
            const pri = filPrioridad?.value || '';

            filteredTickets = allTickets.filter(t => {
                if (q && !norm(`${t.display_id} ${t.folio} ${t.subject} ${t.user_name}`).includes(q))
                    return false;
                if (est && t.status !== est) return false;
                if (pri && prioOf(t) !== pri) return false;
                return true;
            });

            document.querySelectorAll('.stat-card').forEach(card => {
                card.classList.toggle('on', !!est && card.dataset.status === est);
            });
            renderTable();
        }

        function renderTable() {
            const tbody = document.getElementById('tickets-body');

            if (!filteredTickets.length) {
                tbody.innerHTML = `<tr><td colspan="9" class="row-msg">${allTickets.length ?
                    'No hay tickets que coincidan.' : 'Aún no hay tickets registrados.'}</td></tr>`;
                document.getElementById('pager').style.display = 'none';
                return;
            }

            const mostrar = document.getElementById('mostrar').value;
            const perPage = mostrar === 'todos' ? filteredTickets.length : parseInt(mostrar);
            const totalPages = Math.max(1, Math.ceil(filteredTickets.length / perPage));
            if (page > totalPages) page = totalPages;

            const start = (page - 1) * perPage;
            tbody.innerHTML = filteredTickets.slice(start, start + perPage).map((t, i) => {
                const prio = prioOf(t);
                const btnAttend = CAN_ATTEND && !FINALIZADOS.includes(t.status) ?
                    `<button type="button" class="btn-attend" title="Atender Ticket" aria-label="Atender ticket ${esc(t.display_id)}" onclick="openTicketModal('atender',${t.id})"><i class="fas fa-tools"></i></button>` :
                    '';

                return `
            <tr style="animation-delay:${Math.min(i, 15) * .04}s">
                <td data-label="No."><span class="tk-num">${esc(t.display_id)}</span></td>
                <td data-label="Folio"><span class="tk-folio">${esc(t.folio)}</span></td>
                <td data-label="Fecha">${esc(t.created_at)}</td>
                <td data-label="Asunto" class="col-asunto">${esc(t.subject)}</td>
                <td data-label="Usuario">${esc(t.user_name)}</td>
                <td data-label="Dpto.">${esc(t.department_name)}</td>
                <td data-label="Prioridad"><span class="ptag ${esc(prio.replace(' ', '-'))}">${esc(cap(prio))}</span></td>
                <td data-label="Estado"><span class="stag ${esc(t.status)}">${esc(fmtStatus(t.status))}</span></td>
                <td>
                    <div class="tbl-actions">
                        <button type="button" class="btn-view" title="Ver Detalles" aria-label="Ver ticket ${esc(t.display_id)}" onclick="openTicketModal('ver',${t.id})"><i class="fas fa-eye"></i></button>
                        ${btnAttend}
                    </div>
                </td>
            </tr>`;
            }).join('');

            // La animación de entrada solo corre la primera vez
            setTimeout(() => tbody.classList.remove('animar'), 1000);

            renderPager(totalPages, start, Math.min(start + perPage, filteredTickets.length));
        }

        /* ── EXPORTAR (CSV QUE ABRE EN EXCEL) ───────────────────────────────────── */
        function exportarTabla() {
            if (!filteredTickets.length) {
                toast('No hay tickets para exportar con los filtros actuales.', 'info');
                return;
            }

            // El apóstrofo evita que Excel ejecute como fórmula un texto que empiece con = + - @
            const cell = v => {
                let s = String(v ?? '');
                if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
                return `"${s.replace(/"/g, '""')}"`;
            };
            const rows = [
                ['No.', 'Folio', 'Fecha', 'Asunto', 'Usuario', 'Departamento', 'Prioridad', 'Estado'],
                ...filteredTickets.map(t => [
                    t.display_id, t.folio, t.created_at, t.subject, t.user_name, t.department_name,
                    cap(prioOf(t)), fmtStatus(t.status)
                ])
            ];

            // \ufeff (BOM) hace que Excel respete los acentos
            const blob = new Blob(['\ufeff' + rows.map(r => r.map(cell).join(',')).join('\r\n')], {
                type: 'text/csv;charset=utf-8'
            });
            const hoy = new Date();
            const fecha = [hoy.getFullYear(), hoy.getMonth() + 1, hoy.getDate()]
                .map(n => String(n).padStart(2, '0')).join('-');
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = `tickets_${fecha}.csv`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        }

        /* ── PAGINACIÓN ─────────────────────────────────────────────────────────── */
        function renderPager(totalPages, start, end) {
            const pager = document.getElementById('pager');
            if (totalPages <= 1) {
                pager.style.display = 'none';
                return;
            }
            pager.style.display = 'flex';

            document.getElementById('pager-info').innerText =
                `Mostrando ${start + 1} a ${end} de ${filteredTickets.length} registros`;

            const btns = document.getElementById('pager-btns');
            btns.innerHTML = '';

            const addBtn = (content, label, disabled, active, onClick) => {
                const b = document.createElement('button');
                b.type = 'button';
                b.className = `pager-btn${active ? ' on' : ''}`;
                b.innerHTML = content;
                b.setAttribute('aria-label', label);
                b.disabled = disabled;
                b.onclick = onClick;
                btns.appendChild(b);
            };

            addBtn('<i class="fas fa-chevron-left"></i>', 'Página anterior', page === 1, false, () => {
                page--;
                renderTable();
            });
            for (let i = 1; i <= totalPages; i++) {
                if (totalPages > 7 && Math.abs(i - page) > 1 && i > 2 && i < totalPages - 1) {
                    if (btns.lastChild?.innerText !== '...') {
                        const dots = document.createElement('span');
                        dots.style.padding = '5px';
                        dots.innerText = '...';
                        btns.appendChild(dots);
                    }
                    continue;
                }
                addBtn(i, `Página ${i}`, false, i === page, () => {
                    page = i;
                    renderTable();
                });
            }
            addBtn('<i class="fas fa-chevron-right"></i>', 'Página siguiente', page === totalPages, false, () => {
                page++;
                renderTable();
            });
        }

        /* ── COLORES DINÁMICOS DE SELECTS ───────────────────────────────────────── */
        function setSelectColor(el, type) {
            el.className = el.className.replace(/bg-[sp]-[\w-]+/g, '').trim();
            const v = el.value.replace(' ', '-');
            el.classList.add(type === 's' ? `bg-s-${v}` : `bg-p-${v}`);

            const icon = el.closest('.field-wrap')?.querySelector('.field-icon');
            if (icon) icon.style.color = type === 's' ? STATUS_COLORS[el.value] : PRIO_COLORS[v];
        }

        /* ── MODAL — NUEVO TICKET ───────────────────────────────────────────────── */
        function openNewModal() {
            document.getElementById('modal-new').classList.add('open');
            forceResizeTextareas();
        }

        function closeNewModal() {
            document.getElementById('modal-new').classList.remove('open');
            document.getElementById('form-new').reset();
            resetTextareas();
        }

        document.getElementById('form-new').addEventListener('submit', async e => {
            e.preventDefault();
            const btn = document.getElementById('btn-new-submit');
            const payload = {
                area_code: document.getElementById('n-area').value,
                subject: document.getElementById('n-asunto').value.trim(),
                description: document.getElementById('n-desc').value.trim()
            };

            if (!payload.subject || !payload.description) {
                toast('Escribe el asunto y la descripción del ticket.');
                return;
            }

            try {
                btn.disabled = true;
                btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Generando...';
                const res = await api('{{ route('systems.tickets.store') }}', {
                    method: 'POST',
                    body: JSON.stringify(payload)
                });
                closeNewModal();
                page = 1;
                loadTickets();
                alertOk('¡Ticket Generado!', `Folio asignado: ${res.folio}.`, 3500);
            } catch (err) {
                alertError(err.message);
            } finally {
                btn.disabled = false;
                btn.innerHTML = '<i class="fas fa-paper-plane"></i> Generar Ticket';
            }
        });

        /* ── MODAL INTELIGENTE — VER / ATENDER TICKET ───────────────────────────── */
        async function fetchTicket(id) {
            return (await api(`{{ url('/systems/tickets/show') }}/${id}`)).ticket;
        }

        function updateTicket(id, payload) {
            return api(`{{ url('/systems/tickets/update-status') }}/${id}`, {
                method: 'PUT',
                body: JSON.stringify(payload)
            });
        }

        function setModalMode(action) {
            const modal = document.getElementById('modal-ticket');
            modal.classList.toggle('mode-view', action === 'ver');
            modal.classList.toggle('mode-edit', action !== 'ver');
            document.getElementById('modal-ticket-title').innerHTML = action === 'ver' ?
                '<i class="fas fa-eye"></i> Detalles del Ticket' :
                '<i class="fas fa-tools"></i> Atendiendo Ticket';
        }

        function resetTicketModal() {
            document.getElementById('ticket-form').reset();
            document.getElementById('p-estado').className = 'ctrl';
            document.getElementById('p-prioridad').className = 'ctrl';
            document.querySelector('#modal-ticket .modal-body').scrollTop = 0;
            resetTextareas();
        }

        async function openTicketModal(action, id) {
            const modal = document.getElementById('modal-ticket');
            const loader = document.getElementById('modal-ticket-loader');

            // Si se abre otro ticket o se cierra el modal, esta apertura deja de ser válida
            const request = ++ticketRequest;
            clearTimeout(closeTimer);
            resetTicketModal();

            setModalMode(action);
            loader.style.display = 'flex';
            modal.classList.add('open');

            try {
                let d = await fetchTicket(id);
                if (request !== ticketRequest) return;

                // Alguien más pudo cerrarlo mientras la tabla seguía abierta
                if (action === 'atender' && FINALIZADOS.includes(d.status)) {
                    action = 'ver';
                    setModalMode(action);
                    toast('Este ticket ya fue cerrado; se muestra solo para consulta.', 'info');
                    loadTickets();
                }

                // Lógica de "Tomar Ticket" automático
                if (action === 'atender' && d.status === 'nuevo') {
                    await updateTicket(id, {
                        status: 'abierto',
                        priority: prioOf(d),
                        comentario: 'El ticket ha sido tomado para su atención.'
                    });
                    loadTickets();
                    d = await fetchTicket(id); // trae el historial real que guardó el servidor
                    if (request !== ticketRequest) return;
                }

                fillTicketModal(d, action);
                loader.style.display = 'none';
            } catch (err) {
                if (request !== ticketRequest) return;
                closeTicketModal();
                alertError(err.message);
            }
        }

        function fillTicketModal(d, action) {
            // Guardamos el estado y prioridad para comparar cambios después
            originalStatus = d.status;
            originalPriority = prioOf(d);

            document.getElementById('p-id').value = d.id;
            document.getElementById('p-folio').innerText = d.folio;
            document.getElementById('p-num').innerText = d.display_id;
            document.getElementById('p-fecha').innerText = d.created_at;
            document.getElementById('p-asunto').value = d.subject;
            document.getElementById('p-desc').value = d.description;

            const selPri = document.getElementById('p-prioridad');
            selPri.value = originalPriority;
            selPri.disabled = action === 'ver'; // lo demás ya viene bloqueado desde el HTML
            setSelectColor(selPri, 'p');

            document.getElementById('modal-ticket-sub').innerHTML =
                `<span><i class="fas fa-user"></i> ${esc(d.user_name)}</span>
                 <span><i class="fas fa-building"></i> ${esc(d.department_name)}</span>`;

            // Un ticket "Por Concluir" solo puede pasar a Realizado o Cancelado
            document.querySelectorAll('.status-btn').forEach(b => {
                b.style.display = d.status === 'por-concluir' && !FINALIZADOS.includes(b.dataset.v) ? 'none' : '';
            });

            showStatus(d.status);
            renderTimeline(d.trackings);
            forceResizeTextareas();
        }

        function closeTicketModal() {
            ticketRequest++;
            document.getElementById('modal-ticket').classList.remove('open');
            clearTimeout(closeTimer);
            closeTimer = setTimeout(resetTicketModal, 300);
        }

        /* ── BOTONES DE ESTADO ──────────────────────────────────────────────────── */
        function pickStatus(val) {
            // Un segundo clic en el botón marcado regresa al estado original
            const current = document.getElementById('p-estado').value;
            showStatus(current === val ? originalStatus : val);
        }

        function showStatus(val) {
            const sel = document.getElementById('p-estado');
            sel.value = val;
            setSelectColor(sel, 's');

            document.querySelectorAll('.status-btn').forEach(b => {
                b.classList.toggle('on', b.dataset.v === val);
            });
            updateCommentBlock(val);
        }

        function isCommentRequired(val) {
            return !!COMMENT_RULES[val]?.required && val !== originalStatus;
        }

        function updateCommentBlock(val) {
            const changed = val !== originalStatus;
            const rule = (changed && COMMENT_RULES[val]) || {
                label: 'Comentario',
                placeholder: 'Agregue un avance o nota para el historial...'
            };
            const required = isCommentRequired(val);
            const block = document.getElementById('p-comment-block');

            block.classList.toggle('required', required);
            block.classList.toggle('danger', required && !!rule.danger);
            document.getElementById('p-comment-label').textContent = `${rule.label} ${required ? '*' : '(opcional)'}`;
            document.getElementById('p-comment').placeholder = rule.placeholder;
        }

        /* ── GUARDAR GESTIÓN DE TICKET ──────────────────────────────────────────── */
        document.getElementById('ticket-form').addEventListener('submit', async e => {
            e.preventDefault();
            const id = document.getElementById('p-id').value;
            const estado = document.getElementById('p-estado').value;
            const prioridad = document.getElementById('p-prioridad').value;
            const comentario = document.getElementById('p-comment').value.trim();

            if (prioridad === 'sin clasificar') {
                toast('Asigna una prioridad: Alta, Media o Baja.');
                document.getElementById('p-prioridad').focus();
                return;
            }

            if (estado === originalStatus && prioridad === originalPriority && !comentario) {
                toast('No has cambiado el estado, la prioridad ni agregado un comentario.', 'info');
                return;
            }

            if (isCommentRequired(estado) && !comentario) {
                toast('Escribe la justificación para cambiar a este estado.');
                document.getElementById('p-comment').focus();
                return;
            }

            const btn = document.getElementById('btn-save');
            try {
                btn.disabled = true;
                btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Guardando...';
                const res = await updateTicket(id, {
                    status: estado,
                    priority: prioridad,
                    comentario
                });
                closeTicketModal();
                loadTickets();
                alertOk('¡Gestión guardada!', res.message);
            } catch (err) {
                alertError(err.message);
            } finally {
                btn.disabled = false;
                btn.innerHTML = '<i class="fas fa-save"></i> Guardar Gestión';
            }
        });

        /* ── TIMELINE ───────────────────────────────────────────────────────────── */
        function renderTimeline(trackings) {
            const content = document.getElementById('p-timeline-items');
            const items = (trackings || []).filter(t => t.message?.trim());

            if (!items.length) {
                content.innerHTML = `
                    <div class="tl-empty">
                        <i class="fas fa-comment-dots" style="opacity:0.3"></i>
                        <span>No hay historial registrado aún.</span>
                    </div>`;
                return;
            }

            content.innerHTML = items.map(t => {
                const date = new Date(t.created_at || Date.now())
                    .toLocaleString('es-ES', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                    });
                return `
                <div class="tl-item">
                    <div class="tl-date">${date}</div>
                    <div class="tl-user">${esc(t.user?.name ?? 'Sistema')} <span class="tl-badge">${esc(fmtStatus(t.status_after))}</span></div>
                    <div class="tl-msg">${safeMessage(t.message)}</div>
                </div>`;
            }).join('');
        }
    </script>
@endpush
