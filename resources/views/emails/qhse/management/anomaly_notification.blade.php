<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Alerta de Anomalía: {{ $journey->folio }} | VesDrive - VesCore</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f4f7f6; font-family: Arial, Helvetica, sans-serif; color: #333333; -webkit-font-smoothing: antialiased;">

    <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color: #f4f7f6; padding: 20px 0;">
        <tr>
            <td align="center">
                <table role="presentation" width="600" border="0" cellspacing="0" cellpadding="0" style="background-color: #ffffff; border-radius: 8px; border: 1px solid #eaeaea; overflow: hidden; box-shadow: 0 4px 10px rgba(0,0,0,0.05); max-width: 600px; width: 100%; margin: auto;">

                    <!-- Encabezado: Logo (blanco) a la izquierda, texto centrado -->
                    <tr>
                        <td bgcolor="#d32f2f" style="padding: 18px 20px; background-color: #d32f2f; border-bottom: 4px solid #b71c1c;">
                            <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0">
                                <tr>
                                    <td width="60" style="vertical-align: middle; text-align: left;">
                                        <img src="{{ asset('assets/img/logob.png') }}"
                                             alt="VesCore"
                                             style="display: inline-block; vertical-align: middle; max-height: 32px; width: auto;">
                                    </td>
                                    <td style="vertical-align: middle; text-align: center;">
                                        <h1 style="margin: 0; font-size: 22px; font-weight: bold; color: #ffffff; font-family: Arial, Helvetica, sans-serif; letter-spacing: 1px;">
                                            VesCore
                                        </h1>
                                    </td>
                                    <td width="60" style="vertical-align: middle; text-align: right;">
                                        <!-- Espacio vacío para equilibrar -->
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>

                    <!-- Contenido -->
                    <tr>
                        <td style="padding: 30px 25px;">
                            <p style="margin: 0 0 10px 0;">
                                <span style="display: inline-block; background-color: #ffebee; color: #d32f2f; border: 1px solid #ef9a9a; padding: 4px 10px; border-radius: 20px; font-size: 11px; font-weight: bold; font-family: Arial, Helvetica, sans-serif; letter-spacing: 0.5px; text-transform: uppercase;">
                                    Atención inmediata
                                </span>
                            </p>
                            <h2 style="margin: 0 0 15px 0; font-size: 18px; color: #d32f2f; font-family: Arial, Helvetica, sans-serif;">
                                Reporte de anomalías vehiculares
                            </h2>
                            <p style="margin: 0 0 25px 0; font-size: 15px; line-height: 1.6; color: #555555; font-family: Arial, Helvetica, sans-serif;">
                                El <strong>Gerenciamiento de Viaje {{ $journey->folio }}</strong> reportó anomalías durante la inspección pre-viaje. Requiere su revisión y atención.
                            </p>

                            <!-- Tabla de Datos del viaje -->
                            <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px;">
                                <tr>
                                    <td style="padding: 12px 15px; border-bottom: 1px solid #e2e8f0; width: 35%; font-size: 13px; color: #64748b; font-weight: bold; font-family: Arial, Helvetica, sans-serif; vertical-align: middle;">Folio:</td>
                                    <td style="padding: 12px 15px; border-bottom: 1px solid #e2e8f0; font-size: 14px; color: #1e293b; font-family: 'Courier New', Courier, monospace; font-weight: bold;">
                                        {{ $journey->folio }}
                                    </td>
                                </tr>
                                <tr>
                                    <td style="padding: 12px 15px; border-bottom: 1px solid #e2e8f0; font-size: 13px; color: #64748b; font-weight: bold; font-family: Arial, Helvetica, sans-serif; vertical-align: middle;">Solicitante:</td>
                                    <td style="padding: 12px 15px; border-bottom: 1px solid #e2e8f0; font-size: 14px; color: #1e293b; font-family: Arial, Helvetica, sans-serif;">
                                        {{ $journey->creator_name ?? 'Usuario del sistema' }}
                                    </td>
                                </tr>
                                <tr>
                                    <td style="padding: 12px 15px; border-bottom: 1px solid #e2e8f0; font-size: 13px; color: #64748b; font-weight: bold; font-family: Arial, Helvetica, sans-serif; vertical-align: middle;">Área:</td>
                                    <td style="padding: 12px 15px; border-bottom: 1px solid #e2e8f0; font-size: 14px; color: #1e293b; font-family: Arial, Helvetica, sans-serif;">
                                        {{ $journey->area ?: '-' }}
                                    </td>
                                </tr>
                                <tr>
                                    <td style="padding: 12px 15px; font-size: 13px; color: #64748b; font-weight: bold; font-family: Arial, Helvetica, sans-serif; vertical-align: middle;">Unidades afectadas:</td>
                                    <td style="padding: 12px 15px; font-size: 14px; color: #d32f2f; font-family: Arial, Helvetica, sans-serif; font-weight: bold;">
                                        {{ count($anomaliesList) }}
                                    </td>
                                </tr>
                            </table>

                            <!-- Detalle por unidad -->
                            @foreach($anomaliesList as $anomaly)
                                <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="margin-top: 20px; border: 1px solid #ffeeba; border-left: 5px solid #f08a1f; border-radius: 6px; background-color: #fffaf0;">
                                    <tr>
                                        <td style="padding: 12px 15px; background-color: #fff3e0; border-bottom: 1px solid #ffeeba;">
                                            <span style="font-size: 16px; color: #b75200; font-weight: bold; font-family: Arial, Helvetica, sans-serif;">
                                                Unidad: {{ $anomaly['unidad'] }}
                                            </span>
                                            @if(! empty($anomaly['tipo']))
                                                <span style="font-size: 13px; color: #888888; font-family: Arial, Helvetica, sans-serif;">
                                                    &nbsp;|&nbsp; {{ $anomaly['tipo'] }}
                                                </span>
                                            @endif
                                        </td>
                                    </tr>
                                    <tr>
                                        <td style="padding: 15px;">
                                            @if(count($anomaly['puntos_fallidos']) > 0)
                                                <p style="margin: 0 0 8px 0; font-size: 13px; color: #333333; font-weight: bold; font-family: Arial, Helvetica, sans-serif; text-transform: uppercase;">
                                                    Puntos de inspección marcados con "No" ({{ count($anomaly['puntos_fallidos']) }}):
                                                </p>
                                                <ul style="margin: 0 0 15px 0; padding-left: 20px; color: #d32f2f; font-size: 14px; font-family: Arial, Helvetica, sans-serif; line-height: 1.6;">
                                                    @foreach($anomaly['puntos_fallidos'] as $punto)
                                                        <li><span style="color: #333333;">{{ $punto }}</span></li>
                                                    @endforeach
                                                </ul>
                                            @endif

                                            <div style="padding: 12px 15px; background-color: #ffffff; border: 1px dashed #f08a1f; border-radius: 4px;">
                                                <p style="margin: 0 0 6px 0; font-size: 13px; color: #333333; font-weight: bold; font-family: Arial, Helvetica, sans-serif; text-transform: uppercase;">Comentarios del conductor:</p>
                                                <p style="margin: 0; font-size: 14px; color: #555555; font-family: Arial, Helvetica, sans-serif; line-height: 1.5; font-style: italic;">
                                                    "{{ $anomaly['comentarios'] }}"
                                                </p>
                                            </div>
                                        </td>
                                    </tr>
                                </table>
                            @endforeach

                            <!-- Botón -->
                            <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="margin-top: 30px;">
                                <tr>
                                    <td align="center">
                                        <table role="presentation" border="0" cellspacing="0" cellpadding="0">
                                            <tr>
                                                <td align="center" bgcolor="#d32f2f" style="border-radius: 6px;">
                                                    <a href="https://vescore.tech/login" target="_blank" style="font-size: 15px; font-family: Arial, Helvetica, sans-serif; color: #ffffff; text-decoration: none; border-radius: 6px; padding: 12px 25px; border: 1px solid #d32f2f; display: inline-block; font-weight: bold;">
                                                        Ver en el sistema
                                                    </a>
                                                </td>
                                            </tr>
                                        </table>
                                        <p style="margin: 12px 0 0 0; font-size: 12px; color: #64748b; font-family: Arial, Helvetica, sans-serif;">
                                            Serás redirigido al sistema para revisar la evidencia de la inspección.
                                        </p>
                                    </td>
                                </tr>
                            </table>

                        </td>
                    </tr>

                    <!-- Pie de página -->
                    <tr>
                        <td align="center" style="background-color: #f8fafc; padding: 20px; border-top: 1px solid #e2e8f0;">
                            <p style="margin: 0 0 8px 0; font-size: 12px; color: #64748b; font-family: Arial, Helvetica, sans-serif; line-height: 1.5;">
                                Este es un mensaje automático generado por el módulo de <strong>VesDrive</strong> (Gerenciamiento de Viaje) en el sistema <strong>VesCore</strong>.
                            </p>
                            <p style="margin: 0; font-size: 12px; color: #64748b; font-family: Arial, Helvetica, sans-serif;">
                                Por favor, no respondas a este correo.
                            </p>
                        </td>
                    </tr>

                </table>
            </td>
        </tr>
    </table>

</body>
</html>
