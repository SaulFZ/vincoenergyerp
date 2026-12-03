@extends('modules.systems.user-management.index')

@push('styles')
    <link href="{{ asset('assets/css/systems/user-management/employee-cards.css') }}" rel="stylesheet">
@endpush

@section('content')
    <div class="ec-page" id="cardsApp"
        data-list-url="{{ route('systems.employee-cards.data') }}"
        data-generate-url="{{ route('systems.employees.qr.generate', '__ID__') }}"
        data-toggle-url="{{ route('systems.employees.qr.toggle', '__ID__') }}"
        data-public-base="{{ url('tarjeta') }}">

        {{-- ═════════ INDICADORES ═════════ --}}
        <section class="ec-stats">
            <article class="ec-stat">
                <span class="ec-stat-icon"><i class="fas fa-id-card"></i></span>
                <div><strong id="stTotal">—</strong><span>Colaboradores</span></div>
            </article>
            <article class="ec-stat">
                <span class="ec-stat-icon is-success"><i class="fas fa-qrcode"></i></span>
                <div><strong id="stActive">—</strong><span>QR activos</span></div>
            </article>
            <article class="ec-stat">
                <span class="ec-stat-icon is-warning"><i class="fas fa-pause-circle"></i></span>
                <div><strong id="stPaused">—</strong><span>QR pausados</span></div>
            </article>
            <article class="ec-stat">
                <span class="ec-stat-icon is-neutral"><i class="fas fa-circle-question"></i></span>
                <div><strong id="stNone">—</strong><span>Sin QR</span></div>
            </article>
        </section>

        {{-- ═════════ TABLA ═════════ --}}
        <section class="ec-panel">
            <div class="ec-toolbar">
                <div class="ec-search">
                    <i class="fas fa-search"></i>
                    <input type="search" id="cardSearch" placeholder="Buscar por nombre, número o puesto…" autocomplete="off">
                </div>
                <div class="ec-chips" id="cardFilter" role="group" aria-label="Filtrar por estado del QR">
                    <button type="button" class="ec-chip is-active" data-filter="">Todos</button>
                    <button type="button" class="ec-chip" data-filter="active">Activos</button>
                    <button type="button" class="ec-chip" data-filter="paused">Pausados</button>
                    <button type="button" class="ec-chip" data-filter="none">Sin QR</button>
                </div>
            </div>

            <div class="ec-table-wrap">
                <table class="ec-table">
                    <thead>
                        <tr>
                            <th>Colaborador</th>
                            <th>Puesto</th>
                            <th>Estado QR</th>
                            <th class="ta-right">Acciones</th>
                        </tr>
                    </thead>
                    <tbody id="cardsBody">
                        <tr class="ec-row-msg"><td colspan="4"><span class="ec-spinner"></span> Cargando colaboradores…</td></tr>
                    </tbody>
                </table>
            </div>

            <div class="ec-pagination">
                <span class="ec-page-info" id="cardsCount">—</span>
                <div class="ec-page-controls">
                    <button type="button" class="ec-page-btn" data-page="first" title="Primera"><i class="fas fa-angle-double-left"></i></button>
                    <button type="button" class="ec-page-btn" data-page="prev" title="Anterior"><i class="fas fa-angle-left"></i></button>
                    <span class="ec-page-current" id="cardsPage">1</span>
                    <button type="button" class="ec-page-btn" data-page="next" title="Siguiente"><i class="fas fa-angle-right"></i></button>
                    <button type="button" class="ec-page-btn" data-page="last" title="Última"><i class="fas fa-angle-double-right"></i></button>
                </div>
            </div>
        </section>
    </div>

    {{-- ═════════ MODAL QR ═════════ --}}
    <div class="ec-modal" id="qrModal" aria-hidden="true">
        <div class="ec-modal-box" role="dialog" aria-modal="true" aria-labelledby="qrEmpName">
            <header class="ec-modal-head">
                <div class="ec-modal-title">
                    <span class="ec-modal-icon"><i class="fas fa-qrcode"></i></span>
                    <div>
                        <small>Credencial digital</small>
                        <h2 id="qrEmpName">—</h2>
                    </div>
                </div>
                <button type="button" class="ec-icon-btn" data-close-qr aria-label="Cerrar"><i class="fas fa-times"></i></button>
            </header>

            <div class="ec-modal-body">
                <p class="ec-meta" id="qrEmpMeta"></p>
                <div id="qrStateBadge"></div>

                <div class="ec-qr-frame" id="qrFrame">
                    <div id="qrCanvas"></div>
                    <div class="ec-qr-empty" id="qrEmpty">
                        <i class="fas fa-qrcode"></i>
                        <span>Este colaborador aún no tiene código QR.</span>
                    </div>
                </div>

                <div class="ec-url" id="qrUrlBox">
                    <input type="text" id="qrUrl" readonly aria-label="Enlace público">
                    <button type="button" class="ec-icon-btn" id="btnCopyUrl" title="Copiar enlace"><i class="fas fa-copy"></i></button>
                    <a class="ec-icon-btn" id="btnOpenUrl" target="_blank" rel="noopener" title="Abrir tarjeta"><i class="fas fa-up-right-from-square"></i></a>
                </div>
            </div>

            <footer class="ec-modal-foot">
                <button type="button" class="btn btn-primary" id="btnGenerate"><i class="fas fa-qrcode"></i> Generar QR</button>
                <button type="button" class="btn btn-download" id="btnDownload"><i class="fas fa-download"></i> Descargar PNG</button>
                <button type="button" class="btn btn-toggle" id="btnToggle"><i class="fas fa-pause"></i> Pausar</button>
            </footer>
        </div>
    </div>
@endsection

@push('scripts')
    <script src="https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js"></script>
    <script src="{{ asset('assets/js/systems/user-management/employee-cards.js') }}"></script>
@endpush
