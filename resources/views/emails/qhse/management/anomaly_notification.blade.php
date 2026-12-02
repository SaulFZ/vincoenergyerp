<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Solicitud de Viaje: {{ $journey->folio }} | VesDrive - VesCore</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f4f7f6; font-family: Arial, Helvetica, sans-serif; color: #333333; -webkit-font-smoothing: antialiased;">

    <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color: #f4f7f6; padding: 20px 0;">
        <tr>
            <td align="center">
                <table role="presentation" width="600" border="0" cellspacing="0" cellpadding="0" style="background-color: #ffffff; border-radius: 8px; border: 1px solid #eaeaea; overflow: hidden; box-shadow: 0 4px 10px rgba(0,0,0,0.05); max-width: 600px; width: 100%; margin: auto;">

                    <!-- Encabezado: Logo (blanco) a la izquierda, texto centrado -->
                    <tr>
                        <td bgcolor="#1e3a8a" style="padding: 18px 20px; background-color: #1e3a8a; border-bottom: 4px solid #1e40af;">
                            <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0">
                                <tr>
                                    <td width="60" style="vertical-align: middle; text-align: left;">
                                        <img src="{{ asset('assets/img/logob.png') }}"
                                             alt="VesCore"
                                             style="display: inline-block; vertical-align: middle; max-height: 32px; width: auto;">
                                    </td>
                                    <td style="vertical-align: middle; text-align: center;">
                                        <h1 style="margin: 0; font-size: 22px; font-weight: bold; color: #ffffff; font-family: Arial, Helvetica, sans-serif; letter-spacing: 1px;">
                                            VESCORE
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
                            <h2 style="margin: 0 0 15px 0; font-size: 18px; color: #1e3a8a; font-family: Arial, Helvetica, sans-serif;">
                                Solicitud de viaje por autorizar
                            </h2>
                            <p style="margin: 0 0 25px 0; font-size: 15px; line-height: 1.6; color: #555555; font-family: Arial, Helvetica, sans-serif;">
                                Se ha registrado un nuevo <strong>Gerenciamiento de Viaje</strong> en el sistema. Requiere su revisión y autorización.
                            </p>

                            @php
                                $nivel = strtolower((string) $journey->risk_level);
                                $riesgo = [
                                    'bajo'     => ['#c8e6c9', '#1b5e20', '#a5d6a7'],
                                    'medio'    => ['#fff9c4', '#7f6000', '#fff59d'],
                                    'alto'     => ['#ffe0b2', '#e65100', '#ffcc80'],
                                    'muy_alto' => ['#ffcdd2', '#b71c1c', '#ef9a9a'],
                                ][$nivel] ?? ['#c8e6c9', '#1b5e20', '#a5d6a7'];
                            @endphp

                            <!-- Tabla de Datos -->
                            <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px;">
                                <tr>
                                    <td style="padding: 12px 15px; border-bottom: 1px solid #e2e8f0; width: 35%; font-size: 13px; color: #64748b; font-weight: bold; font-family: Arial, Helvetica, sans-serif; vertical-align: middle;">Folio:</td>
                                    <td style="padding: 12px 15px; border-bottom: 1px solid #e2e8f0; font-size: 14px; color: #1e293b; font-family: 'Courier New', Courier, monospace; font-weight: bold;">
                                        {{ $journey->folio }}
                                    </td>
                                </tr>
                                <tr>
                                    <td style="padding: 12px 15px; border-bottom: 1px solid #e2e8f0; font-size: 13px; color: #64748b; font-weight: bold; font-family: Arial, Helvetica, sans-serif; vertical-align: middle;">Fecha de solicitud:</td>
                                    <td style="padding: 12px 15px; border-bottom: 1px solid #e2e8f0; font-size: 14px; color: #1e293b; font-family: Arial, Helvetica, sans-serif;">
                                        {{ $journey->request_date ? \Carbon\Carbon::parse($journey->request_date)->format('d/m/Y') : '-' }}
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
                                    <td style="padding: 12px 15px; border-bottom: 1px solid #e2e8f0; font-size: 13px; color: #64748b; font-weight: bold; font-family: Arial, Helvetica, sans-serif; vertical-align: middle;">Tipo de viaje:</td>
                                    <td style="padding: 12px 15px; border-bottom: 1px solid #e2e8f0; font-size: 14px; color: #1e293b; font-family: Arial, Helvetica, sans-serif;">
                                        {{ $journey->fleet_type ?: '-' }}
                                    </td>
                                </tr>
                                <tr>
                                    <td style="padding: 12px 15px; border-bottom: 1px solid #e2e8f0; font-size: 13px; color: #64748b; font-weight: bold; font-family: Arial, Helvetica, sans-serif; vertical-align: middle;">Destino:</td>
                                    <td style="padding: 12px 15px; border-bottom: 1px solid #e2e8f0; font-size: 14px; color: #1e293b; font-family: Arial, Helvetica, sans-serif; font-weight: bold;">
                                        {{ $journey->destination_region ?: '-' }}
                                        @if($journey->specific_destination)
                                            <br><span style="font-size: 12px; color: #64748b; font-weight: normal;">{{ $journey->specific_destination }}</span>
                                        @endif
                                    </td>
                                </tr>
                                <tr>
                                    <td style="padding: 12px 15px; font-size: 13px; color: #64748b; font-weight: bold; font-family: Arial, Helvetica, sans-serif; vertical-align: middle;">Nivel de riesgo:</td>
                                    <td style="padding: 12px 15px; font-family: Arial, Helvetica, sans-serif;">
                                        <span style="background-color: {{ $riesgo[0] }}; color: {{ $riesgo[1] }}; border: 1px solid {{ $riesgo[2] }}; padding: 5px 12px; border-radius: 20px; font-weight: bold; font-size: 12px; display: inline-block; text-transform: uppercase; letter-spacing: 0.5px;">
                                            {{ $journey->risk_level ? str_replace('_', ' ', strtoupper($journey->risk_level)) : 'SIN EVALUAR' }}
                                        </span>
                                    </td>
                                </tr>
                            </table>

                            <!-- Caja de Estado de Inspección -->
                            @if($hasAnomalies)
                                <div style="margin-top: 20px; padding: 15px; background-color: #fff3cd; border: 1px solid #ffeeba; border-left: 4px solid #856404; border-radius: 4px;">
                                    <p style="margin: 0 0 8px 0; font-size: 13px; color: #856404; font-weight: bold; font-family: Arial, Helvetica, sans-serif; text-transform: uppercase;">Atención: estado de la inspección</p>
                                    <p style="margin: 0; font-size: 14px; color: #1e293b; font-family: Arial, Helvetica, sans-serif; line-height: 1.5;">
                                        Se reportaron <strong>anomalías</strong> en una o más unidades. Revise la evidencia en el sistema antes de autorizar.
                                    </p>
                                </div>
                            @else
                                <div style="margin-top: 20px; padding: 15px; background-color: #d4edda; border: 1px solid #c3e6cb; border-left: 4px solid #155724; border-radius: 4px;">
                                    <p style="margin: 0 0 8px 0; font-size: 13px; color: #155724; font-weight: bold; font-family: Arial, Helvetica, sans-serif; text-transform: uppercase;">Estado de la inspección</p>
                                    <p style="margin: 0; font-size: 14px; color: #1e293b; font-family: Arial, Helvetica, sans-serif; line-height: 1.5;">
                                        Unidades en estado óptimo. Sin anomalías detectadas.
                                    </p>
                                </div>
                            @endif

                            <!-- Botón -->
                            <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="margin-top: 30px;">
                                <tr>
                                    <td align="center">
                                        <table role="presentation" border="0" cellspacing="0" cellpadding="0">
                                            <tr>
                                                <td align="center" bgcolor="#1e3a8a" style="border-radius: 6px;">
                                                    <a href="{{ route('management.journey') }}" target="_blank" style="font-size: 15px; font-family: Arial, Helvetica, sans-serif; color: #ffffff; text-decoration: none; border-radius: 6px; padding: 12px 25px; border: 1px solid #1e3a8a; display: inline-block; font-weight: bold;">
                                                        Revisar solicitud
                                                    </a>
                                                </td>
                                            </tr>
                                        </table>
                                        <p style="margin: 12px 0 0 0; font-size: 12px; color: #64748b; font-family: Arial, Helvetica, sans-serif;">
                                            Si no tienes una sesión abierta, primero se te pedirá iniciar sesión.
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
