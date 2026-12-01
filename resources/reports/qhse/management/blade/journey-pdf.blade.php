{{-- ===================================================================== --}}
{{-- PDF: GERENCIAMIENTO DE VIAJE (F-6.1-VINCO-04)                          --}}
{{-- Ruta: resources/reports/qhse/management/blade/journey-pdf.blade.php    --}}
{{-- Lo genera JourneyQueryController@pdf con dompdf.                        --}}
{{-- Nota: dompdf no soporta flex/grid → todo el acomodo es con tablas.      --}}
{{-- ===================================================================== --}}
@php
    $riesgoColores = [
        'bajo' => ['#2e7d32', '#e8f5e9'],
        'medio' => ['#9a7b0a', '#fff8e1'],
        'alto' => ['#e65100', '#fff3e0'],
        'muy_alto' => ['#c62828', '#ffebee'],
    ];
    $estadoColores = [
        'pending' => ['#b45309', '#fff7ed'],
        'approved' => ['#2e7d32', '#e8f5e9'],
        'rejected' => ['#c62828', '#ffebee'],
        'cancelled' => ['#475569', '#f1f5f9'],
    ];
    $rc = $riesgoColores[$doc['riesgo']['nivel']] ?? $riesgoColores['bajo'];
    $ec = $estadoColores[$doc['estado_gv_clave']] ?? $estadoColores['pending'];

    // Inspección en 2 columnas: [[item, item], [item, item], ...]
    $enPares = fn($items) => array_chunk($items, 2);

    $marca = function ($valor, $columna) {
        if ($valor !== $columna) {
            return '';
        }
        return ['si' => '&#10004;', 'no' => '&#10008;', 'na' => '&#8212;'][$columna];
    };

    // Encabezado: va SOLO en la primera hoja de cada formato (no se repite)
    $encabezado = function ($titulo, $subtitulo) use ($doc) {
        $logo = $doc['logo']
            ? '<img src="' . $doc['logo'] . '" alt="Vinco">'
            : '<strong style="font-size: 14pt;">VINCO</strong>';

        return '<div class="encabezado"><table><tr>' .
            '<td class="banda logo">' .
            $logo .
            '</td>' .
            '<td class="banda titulo"><div class="t1">' .
            e($titulo) .
            '</div>' .
            '<div class="t2">' .
            e($subtitulo) .
            '</div></td>' .
            '<td class="banda folio"><div class="lbl">N° de Gerenciamiento</div>' .
            '<div class="num">' .
            e($doc['folio']) .
            '</div></td>' .
            '</tr></table><div class="linea"></div></div>';
    };

    // Hoja de anomalías solo para unidades con anomalías o evidencia adjunta
    $unidadesConAnomalias = array_filter(
        $doc['unidades'],
        fn($u) => $u['inspeccion'] &&
            ($u['inspeccion']['tiene_anomalias'] ||
                count($u['inspeccion']['fotos']) ||
                count($u['inspeccion']['archivos'])),
    );
@endphp
<!DOCTYPE html>
<html lang="es">

<head>
    <meta charset="UTF-8">
    <title>{{ $doc['folio'] }} · Gerenciamiento de Viaje</title>
    <style>
        @page {
            margin: 30px 34px 52px 34px;
        }

        * {
            box-sizing: border-box;
        }

        body {
            font-family: 'DejaVu Sans', sans-serif;
            font-size: 8.4pt;
            color: #1f2937;
            line-height: 1.35;
            margin: 0;
        }

        /* ── Encabezado (solo al inicio de cada formato) y pie fijo ────── */
        .encabezado {
            margin-bottom: 12px;
        }

        .encabezado table {
            width: 100%;
            border-collapse: collapse;
        }

        .encabezado .banda {
            background: #334c95;
            color: #ffffff;
            height: 62px;
            padding: 0 14px;
            vertical-align: middle;
        }

        .encabezado .logo {
            width: 120px;
            border-right: 1px solid #5b70b0;
        }

        .encabezado .logo img {
            height: 38px;
        }

        .encabezado .titulo {
            padding-left: 14px;
        }

        .encabezado .titulo .t1 {
            font-size: 12.5pt;
            font-weight: bold;
            letter-spacing: 0.3px;
        }

        .encabezado .titulo .t2 {
            font-size: 7.5pt;
            color: #d6ddf2;
            margin-top: 2px;
        }

        .encabezado .folio {
            width: 150px;
            text-align: right;
        }

        .encabezado .folio .lbl {
            font-size: 6.5pt;
            color: #d6ddf2;
            text-transform: uppercase;
            letter-spacing: 0.6px;
        }

        .encabezado .folio .num {
            display: inline-block;
            margin-top: 3px;
            background: #f08a1f;
            color: #ffffff;
            font-size: 12pt;
            font-weight: bold;
            padding: 3px 10px;
            border-radius: 4px;
        }

        .encabezado .linea {
            height: 3px;
            background: #f08a1f;
        }

        #pie {
            position: fixed;
            bottom: -36px;
            left: 0;
            right: 0;
            height: 24px;
            border-top: 1px solid #d9dee8;
            padding-top: 6px;
            font-size: 6.8pt;
            color: #64748b;
        }

        /* ── Estructura ──────────────────────────────────────────────── */
        .hoja-nueva {
            page-break-before: always;
        }

        .no-cortar {
            page-break-inside: avoid;
        }

        .titulo-hoja {
            margin: 0 0 10px;
            padding-bottom: 5px;
            border-bottom: 1px solid #d9dee8;
        }

        .titulo-hoja .h {
            font-size: 10pt;
            font-weight: bold;
            color: #1e2f5e;
        }

        .titulo-hoja .s {
            font-size: 7.5pt;
            color: #64748b;
            margin-top: 1px;
        }

        .seccion {
            margin: 12px 0 6px;
            font-size: 8.6pt;
            font-weight: bold;
            color: #334c95;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            border-left: 3px solid #f08a1f;
            padding-left: 7px;
        }

        /* ── Tablas de datos ─────────────────────────────────────────── */
        table.datos {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 4px;
        }

        table.datos td,
        table.datos th {
            border: 1px solid #d9dee8;
            padding: 4px 7px;
            vertical-align: top;
        }

        table.datos .lbl {
            background: #f4f6fa;
            color: #475569;
            font-size: 7pt;
            font-weight: bold;
            text-transform: uppercase;
            letter-spacing: 0.3px;
            width: 15%;
        }

        table.datos .val {
            font-weight: normal;
        }

        table.datos th {
            background: #1e2f5e;
            color: #ffffff;
            font-size: 7pt;
            text-transform: uppercase;
            letter-spacing: 0.4px;
            text-align: left;
        }

        table.datos .sub {
            background: #e8edf7;
            color: #1e2f5e;
            font-weight: bold;
            font-size: 7.6pt;
        }

        .centro {
            text-align: center;
        }

        .derecha {
            text-align: right;
        }

        .muted {
            color: #64748b;
        }

        .negrita {
            font-weight: bold;
        }

        .chip {
            display: inline-block;
            padding: 1px 7px;
            border-radius: 9px;
            font-size: 7pt;
            font-weight: bold;
        }

        .alerta {
            color: #c62828;
            font-weight: bold;
        }

        /* ── Ruta (salida → llegada) ─────────────────────────────────── */
        table.ruta {
            width: 100%;
            border-collapse: collapse;
        }

        table.ruta td.punto {
            width: 46%;
            border: 1px solid #d9dee8;
            padding: 0;
            vertical-align: top;
        }

        table.ruta .cab {
            padding: 4px 8px;
            color: #ffffff;
            font-size: 7pt;
            font-weight: bold;
            text-transform: uppercase;
            letter-spacing: 0.6px;
        }

        table.ruta .cuerpo {
            padding: 6px 8px;
        }

        table.ruta .lugar {
            font-size: 9.2pt;
            font-weight: bold;
            color: #1e2f5e;
        }

        table.ruta td.flecha {
            width: 8%;
            text-align: center;
            vertical-align: middle;
            color: #94a3b8;
            font-size: 14pt;
        }

        /* ── Checklist de inspección ─────────────────────────────────── */
        table.check {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 6px;
        }

        table.check th {
            background: #1e2f5e;
            color: #ffffff;
            font-size: 6.3pt;
            padding: 2px 4px;
            text-transform: uppercase;
            border: 1px solid #1e2f5e;
        }

        table.check td {
            border: 1px solid #d9dee8;
            padding: 1px 5px;
            font-size: 7pt;
            line-height: 1.2;
        }

        table.check td.m {
            width: 24px;
            text-align: center;
            font-size: 7pt;
            padding: 1px 0;
        }

        /* Hoja de inspección: más compacta para que quepa completa en una hoja */
        table.datos.compacta td {
            padding: 3px 6px;
        }

        .seccion.compacta {
            margin: 6px 0 4px;
        }

        table.check td.sep {
            width: 8px;
            border: none;
        }

        td.m-si {
            background: #e8f5e9;
            color: #2e7d32;
            font-weight: bold;
        }

        td.m-no {
            background: #ffebee;
            color: #c62828;
            font-weight: bold;
        }

        td.m-na {
            background: #f1f5f9;
            color: #64748b;
        }

        tr.falla td.txt {
            color: #c62828;
            font-weight: bold;
        }

        /* ── Cajas de texto y fotos ──────────────────────────── */
        .caja {
            border: 1px solid #d9dee8;
            background: #fafbfd;
            padding: 8px 10px;
            min-height: 40px;
        }

        .caja-alerta {
            border: 1px solid #f5b5b5;
            background: #fff5f5;
            padding: 8px 10px;
        }

        .compromiso {
            margin-top: 8px;
            border: 1px dashed #b8c3dd;
            background: #f4f6fa;
            padding: 7px 10px;
            font-size: 7.6pt;
            color: #334155;
        }

        table.fotos {
            width: 100%;
            border-collapse: collapse;
        }

        table.fotos td {
            width: 50%;
            padding: 6px;
            vertical-align: top;
            text-align: center;
        }

        .foto-marco {
            border: 1px solid #d9dee8;
            padding: 5px;
            background: #ffffff;
        }

        .foto-pie {
            margin-top: 4px;
            font-size: 6.6pt;
            color: #64748b;
        }

        .resultado {
            width: 100%;
            border-collapse: collapse;
            margin-top: 10px;
        }

        .resultado td {
            border: 1px solid #d9dee8;
            padding: 8px 10px;
            vertical-align: middle;
        }
    </style>
</head>

<body>

    {{-- ════════════════ PIE (todas las hojas) ════════════════ --}}
    <div id="pie">
        Documento generado el {{ $doc['generado'] }} por {{ $doc['generado_por'] }} · Uso interno QHSE
    </div>

    {{-- ═══════════════════════ HOJA 1: SOLICITUD ═══════════════════════ --}}
    {!! $encabezado(
        'Solicitud de Gerenciamiento de Viaje',
        'Formato F-6.1-VINCO-04 · Vinco Energy Services, S.A. de C.V.',
    ) !!}
    <div class="titulo-hoja">
        <div class="h">Datos generales, trayecto, unidades y autorización</div>
    </div>

    <table class="datos">
        <tr>
            <td class="lbl">Fecha de solicitud</td>
            <td class="val">{{ $doc['fecha_solicitud'] }}</td>
            <td class="lbl">Estatus GV</td>
            <td class="val">
                <span class="chip"
                    style="color: {{ $ec[0] }}; background: {{ $ec[1] }};">{{ $doc['estado_gv'] }}</span>
            </td>
            <td class="lbl">Estatus viaje</td>
            <td class="val">{{ $doc['estado_viaje'] }}</td>
        </tr>
        <tr>
            <td class="lbl">Solicitante</td>
            <td class="val negrita" colspan="3">{{ $doc['solicitante'] }}</td>
            <td class="lbl">Área</td>
            <td class="val">{{ $doc['area'] }}</td>
        </tr>
        <tr>
            <td class="lbl">Tipo de viaje</td>
            <td class="val">{{ $doc['tipo_flota'] }} ({{ $doc['total_unidades'] }}
                {{ $doc['total_unidades'] == 1 ? 'unidad' : 'unidades' }})</td>
            <td class="lbl">Nivel de riesgo</td>
            <td class="val">
                <span class="chip"
                    style="color: {{ $rc[0] }}; background: {{ $rc[1] }};">{{ $doc['riesgo']['texto'] }}</span>
            </td>
            <td class="lbl">Puntaje</td>
            <td class="val centro muted">-</td>
        </tr>
    </table>

    <div class="seccion">Destino y trayecto</div>
    <table class="datos">
        <tr>
            <td class="lbl">Destino</td>
            <td class="val negrita">{{ $doc['destino_region'] }}</td>
            <td class="lbl">Destino específico</td>
            <td class="val">{{ $doc['destino_especifico'] }}</td>
        </tr>
    </table>
    <table class="ruta">
        <tr>
            <td class="punto">
                <div class="cab" style="background: #334c95;">Salida</div>
                <div class="cuerpo">
                    <div class="lugar">{{ $doc['origen'] }}</div>
                    <div class="muted" style="margin-top: 3px;">
                        Fecha: <strong style="color:#1f2937">{{ $doc['fecha_inicio'] }}</strong>
                        &nbsp;·&nbsp; Hora: <strong style="color:#1f2937">{{ $doc['hora_inicio'] }}</strong>
                    </div>
                </div>
            </td>
            <td class="flecha">&#8594;</td>
            <td class="punto">
                <div class="cab" style="background: #f08a1f;">Llegada</div>
                <div class="cuerpo">
                    <div class="lugar">{{ $doc['llegada'] }}</div>
                    <div class="muted" style="margin-top: 3px;">
                        Fecha: <strong style="color:#1f2937">{{ $doc['fecha_fin'] }}</strong>
                        &nbsp;·&nbsp; Hora: <strong style="color:#1f2937">{{ $doc['hora_fin'] }}</strong>
                    </div>
                </div>
            </td>
        </tr>
    </table>
    <div class="muted" style="margin-top: 4px; font-size: 7.4pt;">Duración estimada del trayecto: <strong
            style="color:#1f2937">{{ $doc['duracion'] }} hrs</strong></div>

    <div class="seccion">Eventos programados en ruta</div>
    @if (count($doc['eventos']))
        <table class="datos">
            <tr>
                <th style="width: 6%;" class="centro">#</th>
                <th style="width: 40%;">Motivo</th>
                <th>Lugar</th>
            </tr>
            @foreach ($doc['eventos'] as $e)
                <tr>
                    <td class="centro">{{ $e['numero'] }}</td>
                    <td>{{ $e['motivo'] }}</td>
                    <td>{{ $e['lugar'] }}</td>
                </tr>
            @endforeach
        </table>
    @else
        <div class="muted">El viaje no contempla eventos programados.</div>
    @endif

    <div class="seccion">Conductores y unidades</div>
    @foreach ($doc['unidades'] as $u)
        <table class="datos no-cortar" style="margin-bottom: 8px;">
            <tr>
                <td class="sub" colspan="6">
                    Unidad {{ $u['numero'] }} · {{ $u['eco'] }}
                    <span class="muted" style="font-weight: normal;">
                        &nbsp;|&nbsp; {{ $u['tipo'] }} &nbsp;|&nbsp; Marca: {{ $u['marca'] }} &nbsp;|&nbsp;
                        {{ $u['propiedad'] }}
                    </span>
                </td>
            </tr>
            <tr>
                <td class="lbl">Conductor</td>
                <td class="val negrita" colspan="5">{{ $u['conductor'] }}</td>
            </tr>
            <tr>
                <td class="lbl">Alcoholimetría</td>
                <td class="val">{{ $u['alcohol'] }} %</td>
                <td class="lbl">Presión arterial</td>
                <td class="val">{{ $u['presion'] }}</td>
                <td class="lbl">Medicamento</td>
                <td class="val">{{ $u['medicamento'] }}</td>
            </tr>
            <tr>
                <td class="lbl">{{ $u['vig_lic_label'] }}</td>
                <td class="val">{{ $u['vig_lic'] }}</td>
                <td class="lbl">{{ $u['vig_man_label'] }}</td>
                <td class="val" colspan="3">{{ $u['vig_man'] }}</td>
            </tr>
            <tr>
                <td class="lbl">Hora que durmió</td>
                <td class="val">{{ $u['durmio'] }}</td>
                <td class="lbl">Hora que despertó</td>
                <td class="val">{{ $u['desperto'] }}</td>
                <td class="lbl">Hrs dormidas</td>
                <td class="val negrita">{{ $u['hrs_dormidas'] }}</td>
            </tr>
            <tr>
                <td class="lbl">Hrs despierto</td>
                <td class="val">{{ $u['hrs_despierto'] }}</td>
                <td class="lbl">Duración viaje</td>
                <td class="val">{{ $u['duracion'] }}</td>
                <td class="lbl">Total hrs activo</td>
                <td class="val {{ $u['excede'] ? 'alerta' : 'negrita' }}">
                    {{ $u['total'] }}{{ $u['excede'] ? ' (excede 16 hrs)' : '' }}
                </td>
            </tr>
            <tr>
                <td class="lbl">Pasajeros</td>
                <td class="val" colspan="5">
                    @forelse ($u['pasajeros'] as $p)
                        @if ($p['relevo'])
                            <div style="margin-bottom: 2px;">
                                <strong>{{ $p['nombre'] }}</strong>
                                <span class="chip" style="color:#2e7d32; background:#e8f5e9;">Segundo
                                    conductor</span>
                                <div class="muted" style="font-size: 7pt;">
                                    Alcoholimetría {{ $p['datos']['alcohol'] }}% · Presión
                                    {{ $p['datos']['presion'] }} ·
                                    Medicamento {{ $p['datos']['medicamento'] }} · Durmió {{ $p['datos']['durmio'] }}
                                    /
                                    Despertó {{ $p['datos']['desperto'] }} ({{ $p['datos']['hrs_dormidas'] }} hrs) ·
                                    Total activo {{ $p['datos']['total'] }} · Licencia {{ $p['datos']['vig_lic'] }} ·
                                    Man. def. {{ $p['datos']['vig_man'] }}
                                </div>
                            </div>
                        @else
                            <div>{{ $p['nombre'] }}</div>
                        @endif
                    @empty
                        <span class="muted">Sin pasajeros (solo conductor)</span>
                    @endforelse
                </td>
            </tr>
        </table>
    @endforeach

    <div class="no-cortar">
        <div class="seccion">Autorización</div>
        <table class="datos">
            <tr>
                <td class="lbl">Aprobador asignado</td>
                <td class="val negrita">{{ $doc['aprobacion']['aprobador'] }}</td>
                <td class="lbl">Fecha de aprobación</td>
                <td class="val">{{ $doc['aprobacion']['fecha'] ?? 'Pendiente de aprobación' }}</td>
            </tr>
            <tr>
                <td class="lbl">Puesto</td>
                <td class="val">{{ $doc['aprobacion']['puesto'] }}</td>
                <td class="lbl">Solicitud registrada</td>
                <td class="val">{{ $doc['creado'] }}</td>
            </tr>
        </table>


    </div>

    {{-- ═════════════════ HOJAS: INSPECCIÓN POR UNIDAD ═════════════════ --}}
    @foreach ($doc['unidades'] as $u)
        <div class="hoja-nueva"></div>
        {!! $encabezado(
            'Inspección de Unidad ' . ($u['inspeccion']['tipo'] ?? $u['tipo']),
            'Unidad ' . $u['numero'] . ' de ' . count($doc['unidades']) . ' · No. económico ' . $u['eco'],
        ) !!}

        @if (!$u['inspeccion'])
            <div class="caja muted">Esta unidad no tiene inspección registrada.</div>
        @else
            @php $ins = $u['inspeccion']; @endphp

            <table class="datos compacta">
                <tr>
                    <td class="lbl">Conductor</td>
                    <td class="val negrita" colspan="3">{{ $u['conductor'] }}</td>
                    <td class="lbl">Fecha inspección</td>
                    <td class="val">{{ $ins['fecha'] }}</td>
                </tr>
                <tr>
                    <td class="lbl">No. económico</td>
                    <td class="val negrita">{{ $u['eco'] }}</td>
                    <td class="lbl">Marca</td>
                    <td class="val">{{ $u['marca'] }}</td>
                    <td class="lbl">VES / Rentada</td>
                    <td class="val">{{ $u['propiedad'] }}</td>
                </tr>
                <tr>
                    <td class="lbl">{{ $ins['combustible_label'] }}</td>
                    <td class="val">{{ $ins['combustible'] }}</td>
                    <td class="lbl">Kilometraje</td>
                    <td class="val">{{ $ins['kilometraje'] }}</td>
                    <td class="lbl">Resultado</td>
                    <td class="val">
                        @if (count($ins['fallas']) || $ins['tiene_anomalias'])
                            <span class="chip" style="color:#c62828; background:#ffebee;">Con observaciones</span>
                        @else
                            <span class="chip" style="color:#2e7d32; background:#e8f5e9;">Sin observaciones</span>
                        @endif
                    </td>
                </tr>
            </table>

            @foreach ($ins['secciones'] as $sec)
                <div class="seccion compacta">{{ $sec['titulo'] }}</div>
                <table class="check">
                    <tr>
                        <th style="text-align:left;">Punto de revisión</th>
                        <th>Sí</th>
                        <th>No</th>
                        <th>N/A</th>
                        <th class="sep" style="background:#fff; border:none;"></th>
                        <th style="text-align:left;">Punto de revisión</th>
                        <th>Sí</th>
                        <th>No</th>
                        <th>N/A</th>
                    </tr>
                    @foreach ($enPares($sec['items']) as $par)
                        <tr>
                            @foreach ([0, 1] as $k)
                                @if ($k === 1)
                                    <td class="sep"></td>
                                @endif
                                @if (isset($par[$k]))
                                    @php $it = $par[$k]; @endphp
                                    <td class="txt"
                                        style="{{ $it['valor'] === 'no' ? 'color:#c62828; font-weight:bold;' : '' }}">
                                        {{ $it['label'] }}</td>
                                    <td class="m {{ $it['valor'] === 'si' ? 'm-si' : '' }}">{!! $marca($it['valor'], 'si') !!}
                                    </td>
                                    <td class="m {{ $it['valor'] === 'no' ? 'm-no' : '' }}">{!! $marca($it['valor'], 'no') !!}
                                    </td>
                                    <td class="m {{ $it['valor'] === 'na' ? 'm-na' : '' }}">{!! $marca($it['valor'], 'na') !!}
                                    </td>
                                @else
                                    <td style="border:none;"></td>
                                    <td style="border:none;"></td>
                                    <td style="border:none;"></td>
                                    <td style="border:none;"></td>
                                @endif
                            @endforeach
                        </tr>
                    @endforeach
                </table>
            @endforeach

            {{-- IV + compromiso van juntos: nunca se separan en otra hoja --}}
            <div class="no-cortar">
                <div class="seccion compacta">IV. Anomalías y evidencia</div>
                <table class="datos compacta">
                    <tr>
                        <td class="lbl" style="width: 30%;">¿Anomalías, golpes o fallas?</td>
                        <td class="val">
                            @if ($ins['tiene_anomalias'])
                                <strong class="alerta">Sí</strong>
                                <span class="muted">— Ver hoja "Reporte de Anomalías" de esta unidad.</span>
                            @else
                                <strong style="color:#2e7d32;">No</strong>
                            @endif
                        </td>
                    </tr>
                </table>

                <div class="compromiso" style="margin-top: 5px; padding: 5px 9px; font-size: 7.2pt;">
                    Yo, conductor, me comprometo a realizar a conciencia la inspección de la unidad vehicular con la
                    finalidad de asegurar que está en condiciones de realizar un viaje seguro.
                </div>
            </div>
        @endif
    @endforeach

    {{-- ═════════════ HOJAS: REPORTE DE ANOMALÍAS (con fotos) ═════════════ --}}
    @foreach ($unidadesConAnomalias as $u)
        @php $ins = $u['inspeccion']; @endphp
        <div class="hoja-nueva"></div>
        {!! $encabezado(
            'Reporte de Anomalías',
            'Unidad ' .
                $u['numero'] .
                ' · No. económico ' .
                $u['eco'] .
                ' · ' .
                $ins['tipo'] .
                ' · Inspección del ' .
                $ins['fecha'],
        ) !!}

        <table class="datos">
            <tr>
                <td class="lbl">Conductor</td>
                <td class="val negrita">{{ $u['conductor'] }}</td>
                <td class="lbl">Marca / Propiedad</td>
                <td class="val">{{ $u['marca'] }} · {{ $u['propiedad'] }}</td>
            </tr>
        </table>

        <div class="seccion">Puntos con falla en la inspección</div>
        @if (count($ins['fallas']))
            <div class="caja-alerta">
                @foreach ($ins['fallas'] as $f)
                    <div>&#10008;&nbsp; {{ $f }}</div>
                @endforeach
            </div>
        @else
            <div class="caja muted">No se marcaron puntos en "No" durante la inspección.</div>
        @endif

        <div class="seccion">Comentarios del conductor</div>
        <div class="caja">{!! nl2br(e($ins['comentarios'] ?? 'Sin comentarios.')) !!}</div>

        <div class="seccion">Evidencia fotográfica ({{ count($ins['fotos']) }})</div>
        @if (count($ins['fotos']))
            <table class="fotos">
                @foreach (array_chunk($ins['fotos'], 2) as $iFila => $fila)
                    <tr class="no-cortar">
                        @foreach ($fila as $idx => $foto)
                            <td>
                                <div class="foto-marco no-cortar">
                                    <img src="{{ $foto['src'] }}" width="{{ $foto['w'] }}"
                                        height="{{ $foto['h'] }}" alt="Evidencia">
                                    <div class="foto-pie">Foto {{ $iFila * 2 + $idx + 1 }} · {{ $foto['nombre'] }}
                                    </div>
                                </div>
                            </td>
                        @endforeach
                        @if (count($fila) === 1)
                            <td></td>
                        @endif
                    </tr>
                @endforeach
            </table>
        @else
            <div class="caja muted">No se adjuntaron fotografías.</div>
        @endif

        @if (count($ins['archivos']))
            <div class="seccion">Otros archivos adjuntos</div>
            <div class="caja">
                @foreach ($ins['archivos'] as $a)
                    <div>&#8226; {{ $a }}</div>
                @endforeach
                <div class="muted" style="margin-top: 4px; font-size: 7pt;">Los archivos PDF se consultan desde el
                    sistema.</div>
            </div>
        @endif
    @endforeach

    {{-- ═══════════════════ HOJA: EVALUACIÓN DE RIESGO ═══════════════════ --}}
    <div class="hoja-nueva"></div>
    {!! $encabezado(
        'Evaluación de Riesgos del Viaje',
        'Valoración por categoría y factores adicionales' .
            ($doc['evaluacion'] ? ' · Registrada el ' . $doc['evaluacion']['fecha'] : ''),
    ) !!}

    @if (!$doc['evaluacion'])
        <div class="caja muted">Este GV no tiene evaluación de riesgo registrada.</div>
    @else
        @php
            $ev = $doc['evaluacion'];
            $erc = $riesgoColores[$ev['nivel']] ?? $riesgoColores['bajo'];
        @endphp
        <table class="datos">
            <tr>
                <th style="width: 5%;" class="centro">#</th>
                <th style="width: 30%;">Categoría</th>
                <th>Opción seleccionada</th>
                <th style="width: 11%;" class="centro">Puntaje</th>
            </tr>
            @foreach ($ev['items'] as $it)
                <tr>
                    <td class="centro muted">{{ $it['numero'] }}</td>
                    <td class="negrita">{{ $it['categoria'] }}</td>
                    <td>
                        @foreach ($it['opciones'] as $op)
                            <div>{{ $op }}</div>
                        @endforeach
                    </td>
                    <td class="centro muted">-</td>
                </tr>
            @endforeach
        </table>

        <div class="seccion">Factores adicionales de riesgo</div>
        <table class="check">
            @foreach ($ev['factores'] as $f)
                <tr>
                    <td class="txt" style="{{ $f['activo'] ? 'color:#c62828; font-weight:bold;' : '' }}">
                        {{ $f['label'] }}</td>
                    <td class="m {{ $f['activo'] ? 'm-no' : 'm-na' }}" style="width: 70px;">
                        {!! $f['activo'] ? '&#10004; Aplica' : 'No aplica' !!}
                    </td>
                </tr>
            @endforeach
        </table>

        <table class="resultado no-cortar">
            <tr>
                <td style="width: 50%; background:#f4f6fa;">
                    <div class="muted" style="font-size: 7pt; text-transform: uppercase; letter-spacing: 0.5px;">
                        Puntaje total</div>
                    <div style="font-size: 20pt; font-weight: bold; color:#1e2f5e;">{{ $ev['total'] }}</div>
                </td>
                <td style="background: {{ $erc[1] }};">
                    <div class="muted" style="font-size: 7pt; text-transform: uppercase; letter-spacing: 0.5px;">
                        Nivel de riesgo</div>
                    <div style="font-size: 20pt; font-weight: bold; color: {{ $erc[0] }};">
                        {{ strtoupper($ev['texto']) }}</div>
                </td>
            </tr>
        </table>

        <div class="compromiso">
            El nivel de riesgo determina el nivel de autorización requerido para el viaje. Autorizado por:
            <strong>{{ $doc['aprobacion']['aprobador'] }}</strong>
            {{ $doc['aprobacion']['fecha'] ? '(' . $doc['aprobacion']['fecha'] . ')' : '(pendiente)' }}.
        </div>
    @endif

    {{-- ═══════════════════ HOJA: REUNIÓN PRE-CONVOY ═══════════════════ --}}
    @if ($doc['preconvoy'])
        @php $pc = $doc['preconvoy']; @endphp
        <div class="hoja-nueva"></div>
        {!! $encabezado('Reunión Pre-convoy', 'Checklist de seguridad del convoy · Registrada el ' . $pc['fecha']) !!}

        <table class="datos">
            <tr>
                <td class="lbl">Líder de convoy</td>
                <td class="val negrita">{{ $pc['lider'] }}</td>
                <td class="lbl">Unidades</td>
                <td class="val">{{ count($pc['unidades']) }}</td>
            </tr>
        </table>

        <div class="seccion">Unidades del convoy</div>
        <table class="datos">
            <tr>
                <th style="width: 8%;" class="centro">#</th>
                <th style="width: 22%;">No. económico</th>
                <th style="width: 18%;">Tipo</th>
                <th>Conductor</th>
            </tr>
            @foreach ($pc['unidades'] as $pu)
                <tr>
                    <td class="centro">{{ $pu['numero'] }}</td>
                    <td class="negrita">{{ $pu['eco'] }}</td>
                    <td>{{ $pu['tipo'] }}</td>
                    <td>{{ $pu['conductor'] }}</td>
                </tr>
            @endforeach
        </table>

        <div class="seccion">Checklist de seguridad</div>
        <table class="check">
            <tr>
                <th style="text-align:left;">Punto</th>
                <th>Sí</th>
                <th>No</th>
            </tr>
            @foreach ($pc['items'] as $it)
                <tr>
                    <td class="txt" style="{{ !$it['valor'] ? 'color:#c62828; font-weight:bold;' : '' }}">
                        {{ $it['label'] }}</td>
                    <td class="m {{ $it['valor'] ? 'm-si' : '' }}">{!! $it['valor'] ? '&#10004;' : '' !!}</td>
                    <td class="m {{ !$it['valor'] ? 'm-no' : '' }}">{!! !$it['valor'] ? '&#10008;' : '' !!}</td>
                </tr>
            @endforeach
        </table>

    @endif

</body>

</html>
