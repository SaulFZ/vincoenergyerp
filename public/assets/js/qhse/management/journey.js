// ====================================================================
// 🎓 DEMO GV (MODO PRÁCTICA) — TODO VIVE EN MEMORIA DEL NAVEGADOR
// --------------------------------------------------------------------
// • Nada se guarda en la base de datos ni afecta el conteo de GV.
// • Los GV demo usan id NEGATIVO (-1, -2, ...) y folio "GV-DEMO-01".
// • Un "servidor simulado" responde las llamadas fetch de esos GV,
//   así el formulario, modo lectura, bitácora de ruta e historial
//   funcionan igual que con un GV real.
// • Lo único que sí va al servidor real:
//     - La lista de aprobadores (misma regla que un GV real: según el nivel de riesgo)
//     - El correo de aviso al aprobador (POST /journeys/demo/notify)
// • Al recargar o salir de la página, todo lo demo desaparece.
// ====================================================================
const DEMO = {
    activo: false, // true mientras el formulario está en modo demo
    abriendo: false, // evita que limpiarFormulario apague el modo al abrir
    viajes: [], // GV demo creados en esta sesión de la página
    siguienteId: -1,
    consecutivo: 1,
    aprobadores: [], // última lista de aprobadores consultada (según el nivel de riesgo)
};

const _fetchReal = window.fetch.bind(window);

function _demoRespuesta(obj, status = 200) {
    return new Response(JSON.stringify(obj), {
        status,
        headers: { "Content-Type": "application/json" },
    });
}

function _demoAhora() {
    return new Date().toISOString();
}

function _demoFolio() {
    return `GV-DEMO-${String(DEMO.consecutivo).padStart(2, "0")}`;
}

function _demoUsuario() {
    return document.getElementById("solicitante")?.value || "Usuario demo";
}

window.fetch = async function (input, init = {}) {
    const url = typeof input === "string" ? input : input.url;
    const metodo = (init.method || "GET").toUpperCase();

    try {
        // 1. Lista de viajes → se agregan los GV demo en la página 1
        if (metodo === "GET" && /\/qhse\/management\/journeys\?/.test(url)) {
            const resp = await _fetchReal(input, init);
            if (!DEMO.viajes.length || !resp.ok) return resp;
            const data = await resp.json();
            const params = new URL(url, location.origin).searchParams;
            if (data.success && (params.get("page") || "1") === "1") {
                data.data = [..._demoFilasLista(params), ...(data.data || [])];
            }
            return _demoRespuesta(data, resp.status);
        }

        // 2. Formulario en modo demo
        if (DEMO.activo) {
            if (/\/journeys\/next-folio$/.test(url)) {
                return _demoRespuesta({ success: true, next_folio: _demoFolio() });
            }
            if (/\/qhse\/management\/autorizadores\//.test(url)) {
                const resp = await _fetchReal(url);
                const data = await resp.json().catch(() => ({ success: false, data: [] }));
                if (data?.success) DEMO.aprobadores = data.data || [];
                return _demoRespuesta(data, resp.status || 200);
            }
            if (/\/journeys\/store$/.test(url) && metodo === "POST") {
                return _demoRespuesta(await _demoCrear(JSON.parse(init.body || "{}")));
            }
        }

        // 3. Acciones sobre un GV demo (id negativo)
        const m = url.match(/\/qhse\/management\/journeys\/(-\d+)(?:\/([a-z-]+))?/);
        if (m) {
            const viaje = DEMO.viajes.find((v) => v.id === parseInt(m[1], 10));
            if (!viaje) {
                return _demoRespuesta({ success: false, message: "El GV demo ya no existe (se borra al recargar la página)." }, 404);
            }
            const body = init.body ? JSON.parse(init.body) : {};
            return _demoRespuesta(_demoAccion(viaje, m[2] || "", metodo, body));
        }
    } catch (e) {
        console.error("DEMO GV:", e);
        return _demoRespuesta({ success: false, message: "Error en modo demo: " + e.message }, 500);
    }

    return _fetchReal(input, init);
};

// ── Abrir el Demo GV: primero se explica qué es, luego se abre el formulario ──
function abrirDemoGV() {
    Swal.fire({
        title: '<span style="color:#1e2f5e;">¿Qué es el Demo GV?</span>',
        iconHtml: '<i class="fas fa-graduation-cap"></i>',
        icon: "info",
        customClass: { icon: "demo-intro-icon", popup: "demo-intro-popup", title: "demo-intro-title" },
        width: 560,
        html: `
            <div class="demo-intro">
                <p class="demo-intro-lead">
                    Es un <strong>modo de práctica</strong> para aprender a llenar una Solicitud de
                    Gerenciamiento de Viaje <strong>sin crear un registro real</strong>.
                </p>

                <div class="demo-intro-bloque demo-intro-si">
                    <div class="demo-intro-titulo"><i class="fas fa-check-circle"></i> Lo que puedes practicar</div>
                    <ul>
                        <li>Llenar el formulario completo: unidades, inspección, evaluación y pre-convoy.</li>
                        <li>Elegir de 1 a 3 aprobadores según el nivel de riesgo (les llegará un correo marcado como <em>práctica</em>).</li>
                        <li>Usar la <strong>Bitácora de Ruta</strong> y el <strong>Historial</strong>.</li>
                    </ul>
                </div>

                <div class="demo-intro-bloque demo-intro-aprob">
                    <div class="demo-intro-titulo"><i class="fas fa-user-check"></i> Aprobación automática</div>
                    <p>
                        Al crear el demo queda <strong>Aprobado</strong> de inmediato para que puedas practicar la ruta.
                        En un <strong>GV normal</strong> esto no pasa: la solicitud queda <strong>Pendiente</strong>
                        hasta que el aprobador seleccionado la revise y la autorice.
                    </p>
                </div>

                <div class="demo-intro-bloque demo-intro-no">
                    <div class="demo-intro-titulo"><i class="fas fa-shield-alt"></i> Lo que NO afecta</div>
                    <ul>
                        <li>No se guarda en la base de datos ni consume folios reales.</li>
                        <li>No cuenta en las estadísticas ni en el seguimiento de los GV.</li>
                        <li>Las fotos se quedan en tu navegador; no se guardan en la base de datos.</li>
                    </ul>
                </div>

                <div class="demo-intro-aviso">
                    <i class="fas fa-clock"></i>
                    <span>El registro es <strong>temporal</strong>: se borra solo al recargar o salir de la página.</span>
                </div>

            </div>`,
        showCancelButton: true,
        confirmButtonText: '<i class="fas fa-play"></i> Comenzar práctica',
        cancelButtonText: "Cancelar",
        confirmButtonColor: "#334c95",
        cancelButtonColor: "#94a3b8",
        reverseButtons: true,
        focusConfirm: true,
    }).then((r) => {
        if (r.isConfirmed) _iniciarDemoGV();
    });
}

// Abre el formulario en modo demo (lo llama abrirDemoGV al confirmar)
function _iniciarDemoGV() {
    modoLectura = false;
    DEMO.activo = true;
    DEMO.abriendo = true;
    gestionarModalFormulario(true);
    DEMO.abriendo = false;

    const modal = document.getElementById("modalFormulario");
    modal?.classList.add("modo-demo");

    const subtitulo = modal?.querySelector(".form-header-title p");
    if (subtitulo) {
        if (!subtitulo.dataset.textoOriginal) subtitulo.dataset.textoOriginal = subtitulo.textContent;
        subtitulo.innerHTML =
            'Formato F-6.1-VINCO-04 · <span class="badge-demo-header"><i class="fas fa-graduation-cap"></i> MODO DEMO · NO SE GUARDA</span>';
    }

    const btnEnviar = document.getElementById("btnEnviarSolicitud");
    if (btnEnviar) btnEnviar.innerHTML = '<i class="fas fa-graduation-cap"></i> Crear GV Demo';
}

// Lo llama limpiarFormulario: apaga el modo demo al cerrar el formulario
function _salirModoDemoUI() {
    if (!DEMO.abriendo) DEMO.activo = false;
    document.getElementById("modalFormulario")?.classList.remove("modo-demo");
}

// ── Crear el GV demo (equivalente a JourneyStoreController@store) ───
async function _demoCrear(d) {
    const id = DEMO.siguienteId--;
    const folio = _demoFolio();
    DEMO.consecutivo++;

    const usuario = d.solicitante || _demoUsuario();
    const aprobador = DEMO.aprobadores.find((a) => String(a.id) === String(d.autorizador_id));
    const aprobador2 = DEMO.aprobadores.find((a) => String(a.id) === String(d.autorizador2_id));
    const aprobador3 = DEMO.aprobadores.find((a) => String(a.id) === String(d.autorizador3_id));
    const ahora = _demoAhora();

    const unidades = (d.unidades || []).map((u, i) => _demoUnidad(u, i, folio));

    const viaje = {
        id,
        es_demo: true,
        folio,
        request_date: d.fecha_solicitud || ahora.slice(0, 10),
        creator_name: usuario,
        area: d.area || "",
        approval_status: "approved", // ✅ Se aprueba solo para poder practicar la ruta
        journey_status: "not_started",
        destination_region: d.destino_predefinido || "",
        specific_destination: d.destino_especifico || "",
        origin_address: d.origen || "",
        destination_address: d.llegada || "",
        start_date: d.fecha_inicio || null,
        end_date: d.fecha_fin || null,
        start_time: d.hora_inicio || "",
        end_time: d.hora_fin || "",
        has_stops: d.tiene_paradas === "si",
        planned_stops: d.tiene_paradas === "si" ? d.paradas || [] : [],
        total_units: unidades.length,
        fleet_type: unidades.length > 1 ? "Convoy de Unidades" : "Unidad Única",
        risk_score: d.riesgo_puntaje || 0,
        risk_level: d.riesgo_nivel || "bajo",
        approver_id: d.autorizador_id ? parseInt(d.autorizador_id, 10) : null,
        approver: aprobador
            ? { id: aprobador.id, name: aprobador.nombre, employee: { full_name: aprobador.nombre, position: aprobador.puesto } }
            : null,
        // 👥 En demo se aprueba en automático a nombre del aprobador 1
        aprobadores: [aprobador, aprobador2, aprobador3].filter(Boolean).map((a, k) => ({
            id: a.id,
            orden: k + 1,
            nombre: a.nombre,
            puesto: a.puesto,
            estado: k === 0 ? "aprobo" : "no_intervino",
        })),
        units: unidades,
        risk_assessment: d.evaluacion_riesgo ? { ...d.evaluacion_riesgo, created_at: ahora } : null,
        pre_convoy_meeting: d.reunion_pre_convoy
            ? {
                convoy_leader_id: d.reunion_pre_convoy.lider_convoy_id,
                understand_stopping_points: d.reunion_pre_convoy.puntos_parada === "si",
                know_convoy_break_protocol: d.reunion_pre_convoy.ruptura_convoy === "si",
                documents_verified: d.reunion_pre_convoy.doc_vigente === "si",
                accident_prevention_aware: d.reunion_pre_convoy.prevencion_acc === "si",
                has_emergency_contacts: d.reunion_pre_convoy.contactos_emerg === "si",
                leader_commitment_confirmed: d.reunion_pre_convoy.compromiso_lider === "si",
                created_at: ahora,
            }
            : null,
        created_at: ahora,
        logs: [],
    };

    _demoLog(viaje, "created", "Solicitud Creada (DEMO)", "GV de práctica registrado. No se guarda en el sistema.", usuario);
    _demoLog(
        viaje,
        "approved",
        "Solicitud Aprobada (DEMO)",
        "Aprobación automática del modo demo para poder practicar la bitácora de ruta.",
        aprobador ? aprobador.nombre : "Sistema"
    );

    DEMO.viajes.unshift(viaje);

    // 📧 Único envío real: correo de aviso a cada aprobador elegido (marcado como DEMO)
    let correo = "";
    try {
        const idsCorreo = [d.autorizador_id, d.autorizador2_id, d.autorizador3_id].filter(Boolean);
        const respuestas = await Promise.all(idsCorreo.map((idAprobador) => _fetchReal("/qhse/management/journeys/demo/notify", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Accept: "application/json",
                "X-CSRF-TOKEN": document.querySelector('meta[name="csrf-token"]')?.content,
            },
            body: JSON.stringify({
                folio,
                approver_id: parseInt(idAprobador, 10),
                riesgo_nivel: viaje.risk_level,
                solicitante: usuario,
                area: viaje.area,
                destino: viaje.destination_region,
                destino_especifico: viaje.specific_destination,
                origen: viaje.origin_address,
                llegada: viaje.destination_address,
                fecha_inicio: formatearFechaDMA(viaje.start_date),
                hora_inicio: viaje.start_time,
                fecha_fin: formatearFechaDMA(viaje.end_date),
                hora_fin: viaje.end_time,
                unidades: unidades.map((u) => ({ eco: u.economic_number, conductor: u.driver_name })),
            }),
        })));
        const resultados = await Promise.all(respuestas.map((r) => r.json().catch(() => ({}))));
        const enviados = resultados.filter((r) => r.success).length;
        const error = resultados.find((r) => !r.success);
        correo = enviados
            ? `<br><small style="color:#2e7d32;"><i class="fas fa-envelope"></i> Se envió el correo de práctica ${enviados > 1 ? `a los ${enviados} aprobadores` : "al aprobador"}.</small>`
            : `<br><small style="color:#b45309;">No se pudo enviar el correo de práctica: ${error?.message || "error"}</small>`;
    } catch (e) {
        correo = `<br><small style="color:#b45309;">No se pudo enviar el correo de práctica.</small>`;
    }

    return {
        success: true,
        message:
            "GV de práctica creado y <b>aprobado automáticamente</b>. Ya puedes practicar la bitácora de ruta." +
            correo +
            '<br><small style="color:#6c757d;">Se borrará al recargar o salir de la página.</small>',
        journey_id: id,
        folio,
    };
}

function _demoUnidad(u, i, folio) {
    const ligera = u.inspeccion_ligera ? _demoInspeccion(u.inspeccion_ligera, _DEMO_CAMPOS_LIGERA, "nivel_gasolina") : null;
    const pesada = u.inspeccion_pesada ? _demoInspeccion(u.inspeccion_pesada, _DEMO_CAMPOS_PESADA, "nivel_diesel") : null;

    return {
        id: -(i + 1),
        unit_type: u.tipo_vehiculo || "Ligera",
        economic_number: u.vehiculo || "",
        driver_id: u.conductor_id || null,
        driver_name: u.conductor || "",
        alcohol_pct: u.alcohol_pct ?? "0.0",
        blood_pressure: u.presion_valor || "",
        takes_medication: u.toma_medicamento || "no",
        medication_name: u.medicamento_nombre || null,
        state_license_validity: u.vigencia_lic || "",
        light_defensive_driving_validity: u.vigencia_man || "",
        federal_license_validity: u.licencia_federal || null,
        heavy_defensive_driving_validity: u.curso_pesado || null,
        sleep_at: u.hora_dormir || null,
        wake_up_at: u.hora_levantar || null,
        total_sleep_hours: u.total_dormidas || "0:00",
        awake_hours_before: u.horas_despierto || "0:00",
        journey_duration: u.horas_viaje || "0:00",
        total_active_hours: u.total_finalizar || "0:00",
        passengers: (u.pasajeros || []).map((p, k) => {
            const relevo = !!p.es_relevo;
            const base = {
                Passenger: k + 1,
                id: p.id || null,
                name: p.nombre || "",
                is_relay: relevo,
                role: relevo ? "second_driver" : "passenger",
            };
            return relevo
                ? {
                    ...base,
                    alcohol_pct: p.alcohol_pct ?? "0.0",
                    blood_pressure: p.presion_valor || "",
                    takes_medication: p.medicamento || "no",
                    medication_name: p.medicamento_nombre || "",
                    sleep_at: p.dormir || "",
                    wake_up_at: p.levantar || "",
                    total_sleep_hours: p.hrs_dormidas || "",
                    awake_hours_before: p.hr_despierto || "",
                    journey_duration: p.duracion_viaje || "",
                    total_active_hours: p.total_hrs || "",
                    state_license_val: p.vigencia_lic || "",
                    light_course_val: p.vigencia_man || "",
                }
                : base;
        }),
        light_inspection: ligera,
        heavy_inspection: pesada,
    };
}

// Columnas de la BD ← campos del formulario (igual que JourneyStoreController)
const _DEMO_CAMPOS_LIGERA = {
    doc_registration_card: "doc_tarjeta", doc_insurance_policy: "doc_poliza", doc_emergency_phones: "doc_tel_emergencia",
    vis_first_aid_kit: "vis_botiquin", vis_safety_triangles: "vis_triangulo", vis_fire_extinguisher: "vis_extintor",
    vis_jack_wrench: "vis_gato", vis_jumper_cables: "vis_cables", vis_basic_tools: "vis_herramientas",
    vis_flashlight: "vis_linterna", vis_mirrors: "vis_espejos", vis_spare_tire: "vis_refaccion",
    vis_tires_condition: "vis_neumaticos", vis_paint_condition: "vis_pintura", vis_windshield_wipers: "vis_parabrisas",
    vis_bumpers: "vis_defensas", vis_main_lights: "vis_luces_gral", vis_stop_reverse_lights: "vis_luces_stop",
    vis_horn: "vis_claxon", vis_reverse_alarm: "vis_alarma_reversa", vis_reverse_camera: "vis_camara_reversa",
    vis_company_logos: "vis_logos", vis_seats_condition: "vis_asientos",
    vis_dashboard_panel: "vis_panel", vis_seatbelts: "vis_cinturones", maint_leaks_check: "mant_fugas",
    maint_fluid_levels: "mant_niveles", maint_belts_condition: "mant_bandas",
};

const _DEMO_CAMPOS_PESADA = {
    doc_registration_card: "doc_tarjeta", doc_insurance_policy: "doc_poliza", doc_cargo_permit: "doc_permiso_carga",
    doc_emissions_cert: "doc_bajos_contam", doc_mechanical_cert: "doc_fisico_mec", doc_waybill: "doc_carta_porte",
    doc_emergency_phones: "doc_tel_emergencia", vis_first_aid_kit: "vis_botiquin", vis_safety_cones: "vis_conos",
    vis_fire_extinguisher: "vis_extintor", vis_jack: "vis_gato", vis_jumper_cables: "vis_cables",
    vis_flashlight: "vis_linterna", vis_mirrors: "vis_espejos", vis_spare_tire: "vis_refaccion",
    vis_tires_condition: "vis_llantas_estado", vis_tires_calibrated: "vis_llantas_calib", vis_doors_windows: "vis_puertas",
    vis_body_dents: "vis_golpes", vis_windshield_wipers: "vis_limpiaparabrisas", vis_air_conditioning: "vis_aire_acond",
    vis_springs_suspension: "vis_resortes", vis_air_bags_suspension: "vis_bolsas_aire", vis_general_lights: "vis_luces_gral",
    vis_horn: "vis_claxon", vis_reverse_alarm: "vis_alarma_reversa", vis_logos: "vis_logos", vis_seats: "vis_asientos",
    vis_seatbelts: "vis_cinturones", vis_beacon_light: "vis_torreta", maint_engine_start: "mant_encendido",
    maint_oil_pressure: "mant_presion_aceite", maint_engine_temp: "mant_temp_motor", maint_air_pressure: "mant_presion_aire",
    maint_fan_clutch: "mant_fan_clutch", maint_batteries: "mant_baterias", maint_speedometer: "mant_velocimetro",
    maint_rpm_indicator: "mant_rpm", maint_oil_level: "mant_nivel_aceite", maint_coolant_level: "mant_nivel_anticongelante",
    maint_hydraulic_level: "mant_nivel_hidraulico", maint_diesel_level: "mant_nivel_diesel", maint_engine_brake: "mant_freno_motor",
    maint_parking_brake: "mant_freno_parqueo", maint_belts: "mant_bandas", maint_air_tank_purge: "mant_purgado",
};

function _demoInspeccion(datos, campos, campoCombustible) {
    const insp = {
        fuel_level: datos[campoCombustible] || "",
        mileage: parseInt(String(datos.kilometraje || "0").replace(/,/g, ""), 10) || 0,
        has_anomalies: (datos.anomalias_detectadas || "no") === "si",
        anomaly_comments: datos.comentarios || null,
        created_at: datos.created_at || _demoAhora(),
    };
    Object.entries(campos).forEach(([col, campo]) => {
        insp[col] = datos[campo] || "na";
    });

    // Las fotos se quedan en el navegador (base64), nunca se suben
    const fotos = (datos.fotos || []).filter((f) => f.base64);
    insp.photo_evidence = [];
    insp.formatted_photos = fotos.map((f, i) => ({
        id: `demo_foto_${Date.now()}_${i}`,
        name: `evidencia_${i + 1}.jpg`,
        url: f.base64,
        type: "image/jpeg",
    }));
    return insp;
}

function _demoLog(viaje, tipo, titulo, descripcion, usuario, extra = {}) {
    const ahora = _demoAhora();
    const log = {
        id: viaje.logs.length + 1,
        journey_id: viaje.id,
        event_type: tipo,
        title: titulo,
        description: descripcion,
        event_time: ahora,
        created_at: ahora,
        user_name: usuario || _demoUsuario(),
        ...extra,
    };
    viaje.logs.push(log);
    return log;
}

// ── Acciones sobre un GV demo (show, ruta, historial, cancelar) ──────
function _demoAccion(viaje, accion, metodo, body) {
    const usuario = _demoUsuario();

    if (accion === "" && metodo === "GET") {
        return {
            success: true,
            data: viaje,
            auth: { is_creator: true, can_approve: false, is_participant: true, can_edit: false },
        };
    }

    if (accion === "journey-status") {
        viaje.journey_status = body.journey_status;
        const inicio = body.journey_status === "in_progress";
        _demoLog(
            viaje,
            body.journey_status,
            inicio ? "Viaje Iniciado" : "Viaje Finalizado",
            inicio ? "La unidad ha comenzado la ruta operativa." : "El viaje ha concluido y la unidad llegó a su destino.",
            usuario
        );
        return { success: true };
    }

    if (accion === "log-event") {
        const log = _demoLog(viaje, body.event_type, body.title, body.description, usuario, {
            delay_minutes: body.delay_minutes ?? null,
        });
        if (body.event_type === "detencion") viaje.journey_status = "stopped";
        if (body.event_type === "reanudacion") viaje.journey_status = "in_progress";
        return { success: true, data: log };
    }

    if (accion === "approval-status") {
        viaje.approval_status = body.approval_status;
        const textos = {
            approved: ["Solicitud Aprobada", "El viaje ha sido autorizado y está listo para iniciar."],
            rejected: ["Solicitud Rechazada", "El viaje ha sido rechazado."],
            cancelled: ["Viaje Cancelado", "La solicitud ha sido cancelada."],
        };
        if (body.approval_status === "rejected") viaje.journey_status = "dismissed";
        if (body.approval_status === "cancelled") viaje.journey_status = "cancelled";
        let [t, dsc] = textos[body.approval_status] || ["Estado actualizado", ""];
        if (body.approval_status === "cancelled" && body.motivo) dsc = `Motivo: ${body.motivo}`;
        _demoLog(viaje, body.approval_status, t, dsc, usuario);
        return { success: true, message: "Estado actualizado" };
    }

    return { success: false, message: "Esta acción no está disponible en un GV demo." };
}

// ── Filas de la tabla para los GV demo (mismo formato que el index) ──
function _demoFilasLista(params) {
    const meses = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const fmt = (iso, conAnio) => {
        if (!iso) return "";
        const [y, m, d] = iso.split("T")[0].split("-");
        return `${d} ${meses[parseInt(m, 10) - 1]}${conAnio ? " " + y : ""}`;
    };
    const riesgoTxt = { bajo: "Bajo", medio: "Medio", alto: "Alto", muy_alto: "Muy Alto" };
    const riesgoCls = { bajo: "status-riesgo-bajo", medio: "status-riesgo-medio", alto: "status-riesgo-alto", muy_alto: "status-riesgo-muy-alto" };
    const gvTxt = { pending: "Pendiente", approved: "Aprobado", rejected: "Rechazado", cancelled: "Cancelado" };
    const viajeTxt = { not_started: "Por Iniciar", in_progress: "En Curso", stopped: "Detenido", completed: "Finalizado", cancelled: "Cancelado", dismissed: "No Procede" };
    const cls = {
        pending: "status-pendiente", approved: "status-aprobado", rejected: "status-rechazado", cancelled: "status-cancelado",
        not_started: "status-poriniciar", in_progress: "status-encurso", stopped: "status-detenido", completed: "status-finalizado", dismissed: "status-noprocede",
    };

    const fGv = params.get("status_gv");
    const fViaje = params.get("status_viaje");
    const fRiesgo = params.get("risk_level");
    const fBusca = (params.get("search") || "").toLowerCase();

    return DEMO.viajes
        .filter((v) => !fGv || fGv === "all" || v.approval_status === fGv)
        .filter((v) => !fViaje || fViaje === "all" || v.journey_status === fViaje)
        .filter((v) => !fRiesgo || fRiesgo === "all" || v.risk_level === fRiesgo)
        .filter((v) => !fBusca || [v.folio, v.creator_name, v.area, v.destination_region, v.specific_destination].join(" ").toLowerCase().includes(fBusca))
        .map((v) => ({
            id: v.id,
            es_demo: true,
            aprobador: v.approver?.employee?.full_name || v.approver?.name || "",
            folio: v.folio,
            solicitante: v.creator_name,
            area: v.area,
            destino: v.destination_region,
            destino_especifico: v.specific_destination,
            fechas: v.start_date && v.end_date ? `${fmt(v.start_date)} al ${fmt(v.end_date, true)}` : "Fechas no disponibles",
            fecha_solicitud: formatearFechaDMA(v.request_date),
            tipo_viaje: v.fleet_type,
            riesgo: { nivel: v.risk_level, texto: riesgoTxt[v.risk_level] || "No definido", clase: riesgoCls[v.risk_level] || "status-riesgo-bajo" },
            estado_gv: { texto: gvTxt[v.approval_status] || "Pendiente", clase: cls[v.approval_status] || "status-pendiente" },
            estado_viaje: { texto: viajeTxt[v.journey_status] || "Por Iniciar", clase: cls[v.journey_status] || "status-pendiente" },
            is_creator: true,
            can_approve: false,
            can_see_history: true,
            is_participant: true,
            can_edit: false,
            logs_count: v.logs.length,
        }));
}


// ====================================================================
// VARIABLES Y CONFIGURACIÓN GLOBAL
// ====================================================================
let cacheEstadoViajes = {};
let codigoViaje = 1;
let contadorUnidades = 0;
const MAX_UNIDADES = 5;
const MAX_PASAJEROS = 4;
const MAX_PARADAS = 4;

const datosInspeccionLigera = {};
const datosInspeccionPesada = {};
let datosReunionConvoy = {};
let reunionPreConvoyGuardada = false;
let contadorParadas = 0;
let evaluacionRiesgoGuardada = false;
let puntajeRiesgoTotal = 0;

let clasificacionVehiculos = {};
let vehiculosLigeros = [];
let vehiculosPesados = [];
let vehiculosParticulares = [];

// Las unidades "Particular" (autos particulares) se inspeccionan y validan
// igual que una unidad Ligera (licencia estatal, man. defensivo ligero).
function _tipoInspeccionDe(tipo) {
    const t = (tipo || "").toLowerCase();
    if (t.includes("pesada")) return "Pesada";
    if (t.includes("ligera") || t.includes("particular")) return "Ligera";
    return "";
}
function _iconoTipoVehiculo(tipo) {
    const t = (tipo || "").toLowerCase();
    if (t.includes("pesada")) return "fa-truck";
    if (t.includes("particular")) return "fa-car-side";
    return "fa-car";
}
let conductoresGlobales = [];
let datosConductoresGlobales = {};
let datosDestinosGlobal = [];

let unidadEnInspeccion = null;
let tipoVehiculoInspeccion = null;
let streamCamara = null;
let tipoActualCamara = null; // 'ligera' o 'pesada'
let usarCamaraFrontal = false; // false = Trasera (Default), true = Frontal
let fotosSubidas = { ligera: [], pesada: [] };

// ====================================================================
// 🕒 SELECTOR DE HORA 24H (reemplaza a flatpickr en los campos de hora)
// --------------------------------------------------------------------
// • Guarda siempre "HH:MM" en formato 24 h (lo que espera el backend).
// • Muestra a. m. / p. m. solo como referencia visual.
// • Dos columnas (horas y minutos), botón "Ahora" y escritura directa:
//   "730" → 07:30, "14" → 14:00, "1415" → 14:15.
// • Un solo panel flotante compartido; funciona dentro de modales y tablas.
// • Uso: iniciarHora24(input). Se puede llamar varias veces sin duplicar.
// ====================================================================
const Hora24 = {
    panel: null,
    input: null, // campo que tiene el panel abierto
    hora: null,
    minuto: null,
    PASO_MINUTOS: 5,

    pad(n) {
        return String(n).padStart(2, "0");
    },

    esValida(v) {
        return /^([01]\d|2[0-3]):([0-5]\d)$/.test(v);
    },

    // Texto de referencia: "2:30 p. m."
    textoAmPm(v) {
        if (!this.esValida(v)) return "";
        let [h, m] = v.split(":").map(Number);
        const sufijo = h < 12 ? "a. m." : "p. m.";
        h = h % 12 || 12;
        return `${h}:${this.pad(m)} ${sufijo}`;
    },

    // Completa lo escrito: "7" → 07:00 · "730" → 07:30 · "1415" → 14:15
    normalizar(v) {
        const limpio = String(v || "").trim();
        if (!limpio) return "";
        if (this.esValida(limpio)) return limpio;
        const d = limpio.replace(/\D/g, "");
        let h, m;
        if (d.length <= 2) {
            h = +d;
            m = 0;
        } else if (d.length === 3) {
            h = +d.slice(0, 1);
            m = +d.slice(1);
        } else {
            h = +d.slice(0, 2);
            m = +d.slice(2, 4);
        }
        if (h > 23 || m > 59 || isNaN(h) || isNaN(m)) return null;
        return `${this.pad(h)}:${this.pad(m)}`;
    },

    crearPanel() {
        if (this.panel) return;
        const panel = document.createElement("div");
        panel.className = "h24-panel";
        panel.setAttribute("role", "dialog");
        panel.setAttribute("aria-label", "Seleccionar hora");

        let horas = "";
        for (let h = 0; h < 24; h++) {
            horas += `<button type="button" class="h24-opcion" data-h="${h}">
                          ${this.pad(h)}<small>${h < 12 ? "am" : "pm"}</small>
                      </button>`;
        }
        let minutos = "";
        for (let m = 0; m < 60; m += this.PASO_MINUTOS) {
            minutos += `<button type="button" class="h24-opcion" data-m="${m}">${this.pad(m)}</button>`;
        }

        panel.innerHTML = `
            <div class="h24-cabecera">
                <span class="h24-valor" data-ref="valor">--:--</span>
                <span class="h24-ampm" data-ref="ampm">Formato 24 h</span>
            </div>
            <div class="h24-titulos"><span>Hora</span><span>Minutos</span></div>
            <div class="h24-columnas">
                <div class="h24-col" data-ref="horas">${horas}</div>
                <div class="h24-col" data-ref="minutos">${minutos}</div>
            </div>
            <div class="h24-acciones">
                <button type="button" class="h24-btn" data-accion="ahora">Ahora</button>
                <button type="button" class="h24-btn" data-accion="limpiar">Limpiar</button>
                <button type="button" class="h24-btn principal" data-accion="aceptar">Aceptar</button>
            </div>`;
        document.body.appendChild(panel);
        this.panel = panel;
        this.ref = (n) => panel.querySelector(`[data-ref="${n}"]`);

        // Que un clic dentro del panel no quite el foco del campo
        panel.addEventListener("mousedown", (e) => e.preventDefault());

        panel.addEventListener("click", (e) => {
            const opcion = e.target.closest(".h24-opcion");
            const accion = e.target.closest("[data-accion]")?.dataset.accion;

            if (opcion?.dataset.h !== undefined) {
                this.hora = +opcion.dataset.h;
                if (this.minuto === null) this.minuto = 0;
                this.aplicar();
            } else if (opcion?.dataset.m !== undefined) {
                this.minuto = +opcion.dataset.m;
                if (this.hora === null) this.hora = new Date().getHours();
                this.aplicar();
            } else if (accion === "ahora") {
                const ahora = new Date();
                this.hora = ahora.getHours();
                this.minuto = ahora.getMinutes();
                this.aplicar();
                this.centrarActivos();
            } else if (accion === "limpiar") {
                this.hora = this.minuto = null;
                this.escribir("");
                this.cerrar();
            } else if (accion === "aceptar") {
                this.cerrar();
            }
        });

        // Cerrar al hacer clic fuera, con Escape o al cambiar el tamaño de la ventana
        document.addEventListener("mousedown", (e) => {
            if (!this.input) return;
            if (this.panel.contains(e.target) || e.target === this.input) return;
            if (e.target.closest(".datetime-input-wrapper") === this.input.closest(".datetime-input-wrapper")) return;
            this.cerrar();
        });
        document.addEventListener("keydown", (e) => {
            if (e.key === "Escape" && this.input) this.cerrar();
        });
        window.addEventListener("resize", () => this.input && this.posicionar());
        // Si se desplaza el contenido (modal con scroll), el panel sigue al campo
        document.addEventListener("scroll", (e) => {
            if (this.input && !this.panel.contains(e.target)) this.posicionar();
        }, true);
    },

    abrir(input) {
        if (input.disabled || input.readOnly) return;
        this.crearPanel();
        if (this.input && this.input !== input) this.cerrar();
        this.input = input;
        this.leerDelCampo();
        this.panel.classList.add("abierto");
        this.posicionar();
        this.centrarActivos();
    },

    cerrar() {
        if (!this.panel || !this.input) return;
        const campo = this.input;
        this.input = null;
        this.panel.classList.remove("abierto");
        this.validarCampo(campo);
    },

    posicionar() {
        const r = this.input.getBoundingClientRect();
        // El campo salió de la pantalla (scroll): se cierra
        if (r.bottom < 0 || r.top > window.innerHeight) return this.cerrar();

        const p = this.panel;
        const ancho = p.offsetWidth;
        const alto = p.offsetHeight;
        let left = Math.min(Math.max(8, r.left), window.innerWidth - ancho - 8);
        let top = r.bottom + 6;
        if (top + alto > window.innerHeight - 8 && r.top - alto - 6 > 8) top = r.top - alto - 6; // abre hacia arriba
        p.style.left = `${left}px`;
        p.style.top = `${Math.max(8, top)}px`;
    },

    leerDelCampo() {
        const v = this.input.value.trim();
        if (this.esValida(v)) {
            [this.hora, this.minuto] = v.split(":").map(Number);
        } else {
            this.hora = this.minuto = null;
        }
        this.pintar();
    },

    aplicar() {
        this.escribir(`${this.pad(this.hora)}:${this.pad(this.minuto)}`);
        this.pintar();
    },

    // Escribe el valor y avisa a la lógica existente (cálculo de horas, etc.)
    escribir(valor) {
        const campo = this.input;
        if (!campo) return;
        campo.value = valor;
        campo.classList.remove("h24-invalido");
        campo.dispatchEvent(new Event("input", { bubbles: true }));
        campo.dispatchEvent(new Event("change", { bubbles: true }));
    },

    pintar() {
        if (!this.panel) return;
        const valor = this.hora === null ? "--:--" : `${this.pad(this.hora)}:${this.pad(this.minuto ?? 0)}`;
        this.ref("valor").textContent = valor;
        this.ref("ampm").textContent = this.textoAmPm(valor) || "Formato 24 h";
        this.ref("horas").querySelectorAll(".h24-opcion").forEach((b) =>
            b.classList.toggle("activo", +b.dataset.h === this.hora)
        );
        this.ref("minutos").querySelectorAll(".h24-opcion").forEach((b) =>
            b.classList.toggle("activo", +b.dataset.m === this.minuto)
        );
    },

    centrarActivos() {
        ["horas", "minutos"].forEach((col) => {
            const c = this.ref(col);
            // Sin selección, las horas empiezan en la mañana (07) y los minutos arriba
            const objetivo = c.querySelector(".activo") || (col === "horas" ? c.querySelector('[data-h="7"]') : null);
            if (!objetivo) return (c.scrollTop = 0);
            const delta = objetivo.getBoundingClientRect().top - c.getBoundingClientRect().top;
            c.scrollTop += objetivo.classList.contains("activo")
                ? delta - c.clientHeight / 2 + objetivo.offsetHeight / 2
                : delta - 6;
        });
    },

    // Al salir del campo: completa lo escrito o lo marca en rojo
    validarCampo(campo) {
        const v = campo.value.trim();
        if (!v) return campo.classList.remove("h24-invalido");
        const normal = this.normalizar(v);
        if (normal === null) {
            campo.classList.add("h24-invalido");
            campo.title = "Hora no válida. Usa formato 24 h (00:00 a 23:59)";
            return;
        }
        campo.classList.remove("h24-invalido");
        campo.title = "";
        if (normal !== v) {
            campo.value = normal;
            campo.dispatchEvent(new Event("input", { bubbles: true }));
            campo.dispatchEvent(new Event("change", { bubbles: true }));
        }
    },
};

// Conecta un campo de texto al selector 24 h (idempotente)
function iniciarHora24(input) {
    if (!input) return;
    if (input._flatpickr) input._flatpickr.destroy();
    if (input._hora24) return input._hora24.refrescar();

    input.setAttribute("autocomplete", "off");
    input.setAttribute("inputmode", "numeric");
    input.setAttribute("maxlength", "5");
    if (!input.placeholder) input.placeholder = "HH:MM";
    input.classList.add("h24-campo");

    // Etiqueta decorativa a. m. / p. m. dentro del campo
    const contenedor = input.closest(".datetime-input-wrapper");
    let etiqueta = null;
    if (contenedor) {
        etiqueta = document.createElement("span");
        etiqueta.className = "h24-etiqueta";
        if (contenedor.querySelector("i")) etiqueta.classList.add("con-icono");
        contenedor.appendChild(etiqueta);
    }

    const refrescar = () => {
        if (!etiqueta) return;
        const v = input.value.trim();
        etiqueta.textContent = Hora24.esValida(v) ? (+v.slice(0, 2) < 12 ? "a. m." : "p. m.") : "";
    };

    // Cualquier asignación por código (modo edición/lectura) actualiza la etiqueta
    const desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
    Object.defineProperty(input, "value", {
        configurable: true,
        get() {
            return desc.get.call(this);
        },
        set(v) {
            desc.set.call(this, v);
            refrescar();
        },
    });

    input.addEventListener("focus", () => Hora24.abrir(input));
    input.addEventListener("click", () => Hora24.abrir(input));

    // Escritura directa con auto-formato
    input.addEventListener("input", (e) => {
        if (!e.isTrusted) return refrescar();
        const d = input.value.replace(/\D/g, "").slice(0, 4);
        input.value = d.length >= 3 ? `${d.slice(0, 2)}:${d.slice(2)}` : d;
        input.classList.remove("h24-invalido");
        if (Hora24.input === input && Hora24.esValida(input.value)) Hora24.leerDelCampo();
    });

    input.addEventListener("blur", () => {
        if (Hora24.input !== input) Hora24.validarCampo(input);
    });

    input.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === "Tab") {
            if (Hora24.input === input) Hora24.cerrar();
            if (e.key === "Enter") e.preventDefault();
        }
    });

    input._hora24 = { refrescar };
    refrescar();
}


// Modificar el DOMContentLoaded para incluir la fecha
document.addEventListener("DOMContentLoaded", async function () {
    await Promise.all([
        cargarVehiculosDesdeBD(),
        cargarConductoresDesdeBD(),
        obtenerDestinosBackend(),
    ]);
solicitarPermisoNotificaciones();
    configurarEventosAnomalias();
    inicializarFlatpickr();
    inicializarInputsFotos();
    configurarEventosGlobales();
    cargarFolioEstimado();
    actualizarBotonReunionConvoy();
    actualizarBotonEvaluacion();

    configurarLimitesEvaluacion(); // <--- ¡NUEVA LÍNEA AQUÍ!

    mostrarFechaActual();

    // 🔗 Si se entró desde un enlace compartido (?gv=ID), abrir ese GV
    _abrirGVDesdeEnlace();
});

// Función para pedir permiso al navegador
function solicitarPermisoNotificaciones() {
    if ("Notification" in window) {
        if (Notification.permission === "default") {
            Notification.requestPermission();
        }
    }
}

// ====================================================================
// VARIABLES GLOBALES PARA PAGINACIÓN Y FILTROS
// ====================================================================
let currentPage = 1;
let currentPerPage = 7;
let currentSearch = "";
let currentStatusGv = "all"; // NUEVO: Variable para estado GV
let currentStatusViaje = "all"; // NUEVO: Variable para estado Viaje
let currentRiskLevel = "all";
let currentDestination = "all";
let currentFechaSolicitud = "";

// ====================================================================
// CARGA DINÁMICA DE LA TABLA DE VIAJES (CON RECARGA SILENCIOSA MODERNA)
// ====================================================================
// Cada carga lleva un turno: si llega la respuesta de una carga vieja (p. ej. el
// refresco automático) después de una más nueva (p. ej. un filtro), se descarta.
let _turnoCargaViajes = 0;
let _cargasViajesEnCurso = 0;

async function cargarViajes(page = 1, isSilent = false) {
    // El refresco automático no se encima con una carga que ya está en camino
    if (isSilent && _cargasViajesEnCurso > 0) return;
    const turno = ++_turnoCargaViajes;

    const container = document.getElementById("tablaViajesContainer");
    const paginationContainer = document.getElementById("paginationContainer");
    const wrapper = container.parentElement;

    currentPage = page;
    actualizarIndicadorFiltros();
    _marcarTarjetaActiva();

    // 1. Instanciar el Spinner Moderno (Secundario) si no existe
    let spinner = document.getElementById("modernSpinnerOverlay");
    if (!spinner) {
        spinner = document.createElement("div");
        spinner.id = "modernSpinnerOverlay";
        spinner.className = "modern-spinner-container";
        spinner.innerHTML = `
            <div class="modern-spinner"></div>
            <div class="modern-spinner-text">Actualizando...</div>
        `;
        spinner.style.display = "none";
        wrapper.appendChild(spinner);
    }

    // 2. Control Visual (Blade vs JS)
    if (!isSilent) {
        // Si la tabla está vacía (Carga Principal), usamos tu loader original de Blade
        if (container.innerHTML.trim() === "") {
            container.innerHTML = document.getElementById("loaderTemplate").innerHTML;
        }
        // Si ya hay datos (Carga Secundaria por filtros/páginas), aplicamos el efecto Cristal
        else if (!container.innerHTML.includes("custom-loader")) {
            wrapper.classList.add("is-loading-table");
            spinner.style.display = "flex";
        }
    }

    _cargasViajesEnCurso++;
    try {
        let url = `/qhse/management/journeys?page=${currentPage}&per_page=${currentPerPage}`;

        if (currentSearch) url += `&search=${encodeURIComponent(currentSearch)}`;
        if (currentStatusGv !== "all") url += `&status_gv=${currentStatusGv}`;
        if (currentStatusViaje !== "all") url += `&status_viaje=${currentStatusViaje}`;
        if (currentRiskLevel !== "all") url += `&risk_level=${currentRiskLevel}`;
        if (currentDestination !== "all") url += `&destination=${currentDestination}`;
        if (currentFechaSolicitud) url += `&fecha_solicitud=${encodeURIComponent(currentFechaSolicitud)}`;

        const response = await fetch(url, { headers: { Accept: "application/json" } });
        const result = await response.json();

        // Llegó tarde: ya hay una carga más nueva, esta respuesta no se pinta
        if (turno !== _turnoCargaViajes) return;

        // 3. Quitar efecto visual al terminar
        if (!isSilent) {
            wrapper.classList.remove("is-loading-table");
            spinner.style.display = "none";
        }

        if (result.success) {
            verificarNotificacionesNuevas(result.data);
            if (result.data.length === 0) {
                container.innerHTML = document.getElementById("emptyTemplate").innerHTML;
                paginationContainer.innerHTML = "";
            } else {
                renderTablaViajes(result.data, container);
                if (result.pagination && result.pagination.total > 0) {
                    renderPaginacion(result.pagination, paginationContainer);
                }
            }
            actualizarEstadisticas();
        } else {
            if (!isSilent) mostrarError(result.message || "Error al cargar los datos");
        }
    } catch (error) {
        if (turno !== _turnoCargaViajes) return;
        if (!isSilent) {
            wrapper.classList.remove("is-loading-table");
            if (spinner) spinner.style.display = "none";
            mostrarError("Error de conexión al servidor");
        }
        console.error("Error silencioso:", error);
    } finally {
        _cargasViajesEnCurso--;
    }
}

// ====================================================================
// 🔢 TARJETAS DE CONTADORES COMO FILTRO
// --------------------------------------------------------------------
// Clic en una tarjeta → filtra la tabla con ese estado.
// Clic otra vez en la misma → quita el filtro.
// Si se cambian los filtros a mano, la tarjeta se marca/desmarca sola.
// ====================================================================
const FILTROS_TARJETA = {
    por_iniciar: { gv: "approved", viaje: "not_started" },
    activos: { gv: "all", viaje: "in_progress" },
    pendientes: { gv: "pending", viaje: "all" },
    completados: { gv: "all", viaje: "completed" },
};

function _tarjetaDelFiltroActual() {
    return (
        Object.keys(FILTROS_TARJETA).find(
            (k) => FILTROS_TARJETA[k].gv === currentStatusGv && FILTROS_TARJETA[k].viaje === currentStatusViaje
        ) || null
    );
}

function _marcarTarjetaActiva() {
    const activa = _tarjetaDelFiltroActual();
    document.querySelectorAll(".stat-card[data-filtro]").forEach((card) => {
        const on = card.dataset.filtro === activa;
        card.classList.toggle("stat-activa", on);
        card.setAttribute("aria-pressed", on ? "true" : "false");
    });
}

function filtrarPorTarjeta(clave) {
    const filtro = FILTROS_TARJETA[clave];
    if (!filtro) return;

    // Segundo clic en la misma tarjeta → se quita el filtro
    const destino = _tarjetaDelFiltroActual() === clave ? { gv: "all", viaje: "all" } : filtro;

    currentStatusGv = destino.gv;
    currentStatusViaje = destino.viaje;

    const selGv = document.getElementById("status-gv-filter");
    const selViaje = document.getElementById("status-viaje-filter");
    if (selGv) selGv.value = destino.gv;
    if (selViaje) selViaje.value = destino.viaje;

    currentPage = 1;
    cargarViajes(1);
}

document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll(".stat-card[data-filtro]").forEach((card) => {
        card.addEventListener("click", () => filtrarPorTarjeta(card.dataset.filtro));
        card.addEventListener("keydown", (e) => {
            if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                filtrarPorTarjeta(card.dataset.filtro);
            }
        });
    });
});
// ====================================================================
// 📱 FILTROS EN CELULAR: se muestran / ocultan con el botón "Filtros"
// ====================================================================
function toggleFiltrosMovil() {
    const seccion = document.querySelector(".filters-section");
    const boton = document.getElementById("btnToggleFiltros");
    if (!seccion) return;
    const abierto = seccion.classList.toggle("filtros-abiertos");
    if (boton) boton.setAttribute("aria-expanded", abierto ? "true" : "false");
}

// Marca el botón "Filtros" cuando hay algún filtro aplicado (para que se note en celular)
function actualizarIndicadorFiltros() {
    const boton = document.getElementById("btnToggleFiltros");
    if (!boton) return;
    const activos = [
        currentSearch,
        currentFechaSolicitud,
        currentStatusGv !== "all",
        currentStatusViaje !== "all",
        currentRiskLevel !== "all",
        currentDestination !== "all",
    ].filter(Boolean).length;
    const badge = boton.querySelector(".filtros-badge");
    if (badge) {
        badge.textContent = activos;
        badge.style.display = activos > 0 ? "inline-flex" : "none";
    }
}

function mostrarError(mensaje) {
    const container = document.getElementById("tablaViajesContainer");
    const errorTemplate = document.getElementById("errorTemplate").innerHTML;
    container.innerHTML = errorTemplate;
    document.getElementById("errorMensaje").textContent = mensaje;
}

function renderTablaViajes(viajes, container) {
    let html = `
        <table class="table-viajes">
            <thead>
                <tr>
                    <th class="th-codigo">N°</th>
                    <th class="th-nombre">Solicitante</th>
                    <th class="th-area">Área</th>
                    <th class="th-destino">Destino</th>
                    <th class="th-tipo" style="text-align: center;">Tipo</th>
                    <th class="th-fechas">Fechas de Viaje</th>
                    <th class="th-riesgo">Riesgo</th>
                    <th class="th-aprobador">Aprobador</th>
                    <th class="th-estado">Estado GV</th>
                    <th class="th-estado">Estado Viaje</th>
                    <th class="th-acciones" style="text-align: center;">Acciones</th>
                </tr>
            </thead>
            <tbody>
    `;

    viajes.forEach((viaje) => {
        let badgeTipoViaje = "";
        if (viaje.tipo_viaje === "Convoy de Unidades") {
            badgeTipoViaje = `<span style="background: #fff4ed; color: #e85d04; border: 1px solid #fed7aa; padding: 2px 8px; border-radius: 6px; font-size: 11px; font-weight: 600; display: inline-block; white-space: nowrap;" title="Múltiples vehículos asignados">Convoy</span>`;
        } else {
            badgeTipoViaje = `<span style="background: #f0f7ff; color: #0056b3; border: 1px solid #cce1ff; padding: 2px 8px; border-radius: 6px; font-size: 11px; font-weight: 600; display: inline-block; white-space: nowrap;" title="Solo un vehículo asignado">Única</span>`;
        }

        let claseBotonVer = "btn-view";
        let iconoBotonVer = "fa-eye";
        let tituloBotonVer = "Ver detalle del viaje";

        if (viaje.estado_gv.texto === "Pendiente" && viaje.can_approve) {
            claseBotonVer = "btn-review";
            iconoBotonVer = "fa-clipboard-check";
            tituloBotonVer = "Revisar y Autorizar solicitud";
        }

        let botonesAccion = `
            <div style="display: flex; gap: 8px; justify-content: center;">
                <button class="btn-action-small ${claseBotonVer}" onclick="abrirModalViaje(${viaje.id})" title="${tituloBotonVer}">
                    <i class="fas ${iconoBotonVer}"></i>
                </button>
        `;

        // --- BOTÓN RUTA (Para Conductores y Creadores) ---
        if (
            viaje.estado_gv.texto === "Aprobado" &&
            (viaje.estado_viaje.texto === "En Curso" ||
                viaje.estado_viaje.texto === "Por Iniciar" ||
                viaje.estado_viaje.texto === "Detenido")
        ) {
            if (viaje.is_creator || viaje.is_participant) {
                botonesAccion += `
                    <button class="btn-action-small btn-tracking"
                            onclick="abrirModalRuta(${viaje.id}, '${viaje.folio}')"
                            title="Ruta Operativa">
                        <i class="fas fa-route"></i> Ruta
                    </button>
                `;
            }
        }

        // --- BOTÓN ACTIVIDAD / HISTORIAL (Para Aprobadores) ---
        let badgeNotificacion = "";
        if (viaje.logs_count > 0) {
            // Por defecto, color Verde y estático (para Finalizado/Cancelado)
            let bgBadge = "#28a745";
            let animBadge = "none";

            // Si el viaje sigue vivo, cambiamos a Rojo y parpadeante
            if (viaje.estado_viaje.texto === "En Curso" || viaje.estado_viaje.texto === "Detenido") {
                bgBadge = "#dc3545";
                animBadge = "pulse-red 1.5s infinite";
            }

            badgeNotificacion = `
                <span style="position: absolute; top: -6px; right: -6px; background: ${bgBadge}; color: white; border-radius: 50%; width: 18px; height: 18px; display: flex; align-items: center; justify-content: center; font-size: 10px; font-weight: bold; border: 2px solid white; box-shadow: 0 2px 4px rgba(0,0,0,0.2); animation: ${animBadge};">
                    ${viaje.logs_count}
                </span>`;
        }

        // Se muestra en cualquier estado (las ediciones ocurren desde que el GV está Pendiente)
        if (viaje.logs_count > 0) {
            if (viaje.can_see_history) {
                botonesAccion += `
                    <button class="btn-action-small btn-history"
                            style="position: relative; overflow: visible;"
                            onclick="abrirModalHistorial(${viaje.id}, '${viaje.folio}')"
                            title="Ver Historial de Actividad" aria-label="Ver Historial de Actividad">
                        <i class="fas fa-bell"></i>
                        ${badgeNotificacion}
                    </button>
                `;
            }
        }

        // --- BOTÓN COMPARTIR GV (enlace + imagen) — en todos los estados, cancelado incluido (también en demo) ---
        botonesAccion += `
            <button class="btn-action-small btn-share"
                    onclick="compartirGV(${viaje.id})"
                    title="Compartir GV" aria-label="Compartir GV">
                <i class="fas fa-share-nodes"></i>
            </button>
        `;

        botonesAccion += `</div>`;

        // data-label: en celular cada fila se muestra como tarjeta con su etiqueta
        const badgeDemo = viaje.es_demo
            ? ` <span class="badge-demo" title="GV de práctica: no se guarda y se borra al recargar la página">DEMO</span>`
            : "";
        html += `
            <tr class="${viaje.es_demo ? "fila-demo" : ""}">
                <td class="td-folio" data-label="Folio"><strong>${viaje.folio}</strong>${badgeDemo}</td>
                <td class="td-nombre" data-label="Solicitante">${viaje.solicitante}</td>
                <td class="td-area" data-label="Área">${viaje.area}</td>
                <td class="td-destino" data-label="Destino">${viaje.destino}</td>
                <td class="td-tipo" data-label="Tipo" style="text-align: center;">${badgeTipoViaje}</td>
                <td class="td-fechas" data-label="Fechas">${viaje.fechas}</td>
                <td class="td-riesgo" data-label="Riesgo"><span class="badge-riesgo ${viaje.riesgo.clase}">${viaje.riesgo.texto}</span></td>
                <td class="td-aprobador" data-label="Aprobador">${_celdaAprobadores(viaje)}</td>
                <td class="td-estado-gv" data-label="Estado GV"><span class="badge-status ${viaje.estado_gv.clase}">${viaje.estado_gv.texto}</span></td>
                <td class="td-estado-viaje" data-label="Estado Viaje"><span class="badge-status ${viaje.estado_viaje.clase}">${viaje.estado_viaje.texto}</span></td>
                <td class="td-acciones" data-label="Acciones">${botonesAccion}</td>
            </tr>
        `;
    });

    html += `</tbody></table>`;
    container.innerHTML = html;
}
// Estados en los que un aprobador ya atendió el GV (aprobó, rechazó o canceló)
const _ESTADOS_RESUELTOS = ["aprobo", "rechazo", "cancelo", "aprobo_cancelo"];

// Celda "Aprobador" de la tabla:
//  - Pendiente: los elegidos (1 a 3), uno por renglón
//  - Resuelto: solo quien aprobó / rechazó
function _celdaAprobadores(viaje) {
    const lista = Array.isArray(viaje.aprobadores) ? viaje.aprobadores : [];
    const resolvio = lista.find((a) => _ESTADOS_RESUELTOS.includes(a.estado));

    if (resolvio) {
        return `<span class="aprobador-nombre"><i class="fas fa-user-check"></i> ${_escaparHtml(resolvio.nombre)}</span>`;
    }
    if (lista.length) {
        return lista
            .map(
                (a) =>
                    `<span class="aprobador-nombre${lista.length > 1 ? " varios" : ""}"><i class="fas fa-user-clock"></i> ${_escaparHtml(a.nombre)}</span>`
            )
            .join("");
    }
    return viaje.aprobador
        ? `<span class="aprobador-nombre"><i class="fas fa-user-check"></i> ${_escaparHtml(viaje.aprobador)}</span>`
        : `<span class="aprobador-vacio">Sin asignar</span>`;
}

// ====================================================================
// 🔗 COMPARTIR GV — enlace directo + imagen tipo tarjeta + mensaje corto
// --------------------------------------------------------------------
// • El enlace abre el módulo y el GV en automático (?gv=ID).
//   Si no hay sesión, Laravel manda al login y luego regresa al GV.
// • En celular usa el menú nativo de compartir (WhatsApp, correo, etc.)
//   con la imagen + el mensaje. En computadora: copiar / descargar.
// ====================================================================
// Según el estado del GV cambia el título, el ícono y a quién se menciona (siempre el aprobador)
function _infoCompartirGV(viaje) {
    const gv = viaje.approval_status;
    const vj = viaje.journey_status;

    // Aprobadores: si alguno ya aprobó/rechazó/canceló, solo se menciona a esa persona
    const lista = _aprobadoresDeViaje(viaje);
    const resolvio = lista.find((a) => _ESTADOS_RESUELTOS.includes(a.estado));
    const nombres = resolvio ? [resolvio.nombre] : lista.map((a) => a.nombre);

    // Quién canceló (del historial): puede ser el solicitante, un participante o un aprobador
    const logCancelado = (viaje.logs || []).filter((l) => l.event_type === "cancelled").pop();
    const canceladoPor = logCancelado?.user_name || "";

    // color: encabezado de la imagen | insignia: ícono pequeño sobre el documento
    const base = { nombres: nombres.length ? nombres : ["Sin aprobador asignado"], separador: "o" };

    if (gv === "pending")
        return { ...base, titulo: "Solicitud de Aprobación", etiqueta: "En espera de aprobación de", color: "#1e3a8a", insignia: { tipo: "reloj", color: "#f08a1f" } };
    if (gv === "rejected" || vj === "dismissed")
        return { ...base, titulo: "Solicitud Rechazada", etiqueta: "Rechazado por", color: "#b91c1c", insignia: { tipo: "x", color: "#ef4444" } };
    if (gv === "cancelled" || vj === "cancelled")
        return {
            ...base,
            separador: "y",
            titulo: "Viaje Cancelado",
            nombres: canceladoPor ? [canceladoPor] : base.nombres,
            etiqueta: canceladoPor ? "Cancelado por" : nombres.length > 1 ? "Aprobadores asignados" : "Aprobador asignado",
            color: "#b91c1c",
            insignia: { tipo: "x", color: "#ef4444" },
        };
    if (vj === "in_progress")
        return { ...base, titulo: "Viaje en Curso", etiqueta: "Aprobado por", color: "#1e3a8a", insignia: { tipo: "play", color: "#2563eb" } };
    if (vj === "stopped")
        return { ...base, titulo: "Unidad Detenida", etiqueta: "Aprobado por", color: "#b91c1c", insignia: { tipo: "!", color: "#f59e0b" } };
    if (vj === "completed")
        return { ...base, titulo: "Viaje Finalizado", etiqueta: "Aprobado por", color: "#166534", insignia: { tipo: "check", color: "#22c55e" } };
    return { ...base, titulo: "Viaje Aprobado", etiqueta: "Aprobado por", color: "#15803d", insignia: { tipo: "check", color: "#22c55e" } };
}

let _compartirActual = null; // { archivo, mensaje, enlace, folio }

// "A", "A o B", "A, B o C" (separador: "o" / "y")
function _unirNombres(nombres, separador) {
    if (nombres.length <= 1) return nombres.join("");
    return `${nombres.slice(0, -1).join(", ")} ${separador} ${nombres[nombres.length - 1]}`;
}

function _enlaceGV(id) {
    return `${window.location.origin}${window.location.pathname}?gv=${id}`;
}

async function compartirGV(id) {
    Swal.fire({
        title: "Preparando GV...",
        html: "Generando enlace e imagen",
        allowOutsideClick: false,
        didOpen: () => Swal.showLoading(),
    });

    try {
        const response = await fetch(`/qhse/management/journeys/${id}`);
        const result = await response.json();
        if (!result.success) throw new Error(result.message || "No se pudo cargar el GV");
        const viaje = result.data;

        // En demo no hay enlace: el GV de práctica no existe en el sistema
        const demo = !!viaje.es_demo;
        const enlace = demo ? "" : _enlaceGV(viaje.id);
        const info = _infoCompartirGV(viaje);
        if (demo) info.subtitulo = "Gerenciamiento de Viaje · DEMO";

        // Mensaje corto: estado, folio, aprobador(es) y el enlace
        const mensaje =
            `*${info.titulo}*${demo ? " (DEMO)" : ""}\n` +
            `Gerenciamiento de Viaje\n` +
            `Folio: *${viaje.folio}*\n` +
            `${info.etiqueta}: ${_unirNombres(info.nombres.map((n) => `*${n}*`), info.separador)}` +
            (enlace ? `\nVer GV: ${enlace}` : "");

        const blob = await _generarImagenGV(viaje, info);
        const archivo = new File([blob], `${viaje.folio}.png`, { type: "image/png" });
        _compartirActual = { archivo, mensaje, enlace, folio: viaje.folio };

        _mostrarModalCompartir(URL.createObjectURL(blob));
    } catch (error) {
        Swal.fire("Error", error.message || "No se pudo preparar el GV para compartir.", "error");
    }
}

function _mostrarModalCompartir(urlImagen) {
    const c = _compartirActual;
    const puedeCompartir =
        !!navigator.share && !!navigator.canShare && navigator.canShare({ files: [c.archivo] });
    const puedeCopiarImagen = !!(navigator.clipboard && window.ClipboardItem);

    Swal.fire({
        title: `Compartir ${_escaparHtml(c.folio)}`,
        html: `
            <div class="compartir-gv">
                <img src="${urlImagen}" alt="Tarjeta del ${_escaparHtml(c.folio)}" class="compartir-gv-img">
                <div class="compartir-gv-mensaje">${_escaparHtml(c.mensaje).replace(/\n/g, "<br>")}</div>
                <div class="compartir-gv-acciones">
                    ${
                        puedeCompartir
                            ? `<button type="button" class="compartir-btn principal" onclick="_compartirNativo()">
                                   <i class="fas fa-share-nodes"></i> Compartir
                               </button>`
                            : `<button type="button" class="compartir-btn whatsapp" onclick="_compartirWhatsApp()">
                                   <i class="fab fa-whatsapp"></i> WhatsApp
                               </button>`
                    }
                    <button type="button" class="compartir-btn" onclick="_copiarMensajeGV(this)">
                        <i class="fas fa-copy"></i> Copiar mensaje
                    </button>
                    ${
                        puedeCopiarImagen
                            ? `<button type="button" class="compartir-btn" onclick="_copiarImagenGV(this)">
                                   <i class="fas fa-image"></i> Copiar imagen
                               </button>`
                            : ""
                    }
                    <button type="button" class="compartir-btn" onclick="_descargarImagenGV()">
                        <i class="fas fa-download"></i> Descargar imagen
                    </button>
                </div>
                ${
                    puedeCompartir
                        ? ""
                        : `<p class="compartir-gv-nota"><i class="fas fa-circle-info"></i>
                               En WhatsApp Web pega primero la imagen (Copiar imagen) y después el mensaje.</p>`
                }
            </div>`,
        showConfirmButton: false,
        showCloseButton: true,
        width: 460,
        didClose: () => URL.revokeObjectURL(urlImagen),
    });
}

async function _compartirNativo() {
    const c = _compartirActual;
    if (!c) return;
    try {
        await navigator.share({ files: [c.archivo], title: c.folio, text: c.mensaje });
        Swal.close();
    } catch (error) {
        if (error.name === "AbortError") return; // el usuario cerró el menú
        // Algunas apps no aceptan imagen + texto: se comparte solo el texto con el enlace
        try {
            await navigator.share({ title: c.folio, text: c.mensaje });
            Swal.close();
        } catch (e) {
            if (e.name !== "AbortError") _toastRuta("error", "No se pudo abrir el menú de compartir");
        }
    }
}

function _compartirWhatsApp() {
    if (!_compartirActual) return;
    window.open(`https://wa.me/?text=${encodeURIComponent(_compartirActual.mensaje)}`, "_blank");
}

async function _copiarMensajeGV(boton) {
    try {
        await navigator.clipboard.writeText(_compartirActual.mensaje);
        _marcarCopiado(boton, "Mensaje copiado");
    } catch (e) {
        _toastRuta("error", "No se pudo copiar el mensaje");
    }
}

async function _copiarImagenGV(boton) {
    try {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": _compartirActual.archivo })]);
        _marcarCopiado(boton, "Imagen copiada");
    } catch (e) {
        _toastRuta("error", "Tu navegador no permite copiar imágenes; usa Descargar");
    }
}

function _descargarImagenGV() {
    const c = _compartirActual;
    if (!c) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(c.archivo);
    a.download = `${c.folio}.png`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
        URL.revokeObjectURL(a.href);
        a.remove();
    }, 500);
}

function _marcarCopiado(boton, texto) {
    if (!boton) return;
    const original = boton.innerHTML;
    boton.innerHTML = `<i class="fas fa-check"></i> ${texto}`;
    boton.classList.add("ok");
    setTimeout(() => {
        boton.innerHTML = original;
        boton.classList.remove("ok");
    }, 1800);
}

// ── Imagen tipo tarjeta (estilo de las alertas del módulo) ────────────
// info.filas (opcional): [{ icono, etiqueta, valor: [líneas], detalle }] — por defecto aprobador(es) + destino
// info.subtitulo / info.iconoEncabezado ("documento" | "pin") también son opcionales
async function _generarImagenGV(viaje, info) {
    const destino = viaje.specific_destination || viaje.destination_region || "No especificado";
    const filas = info.filas || [
        { icono: "persona", etiqueta: info.etiqueta, valor: info.nombres },
        { icono: "ubicacion", etiqueta: "Destino", valor: [destino] },
    ];
    const altoFila = (f) => 118 + (f.valor.length - 1) * 40 + (f.detalle ? 34 : 0);

    const W = 900;
    // La imagen crece si hay más renglones (p. ej. 3 aprobadores o la ruta)
    const H = Math.max(900, 453 + filas.reduce((t, f) => t + altoFila(f) + 22, 0) + 120);
    const AZUL = info.color || "#1e3a8a";
    const FUENTE = '"Poppins", "Segoe UI", Arial, sans-serif';

    const canvas = document.createElement("canvas");
    const escala = 2; // nitidez en pantallas de alta densidad
    canvas.width = W * escala;
    canvas.height = H * escala;
    const ctx = canvas.getContext("2d");
    ctx.scale(escala, escala);

    // Fondo
    ctx.fillStyle = "#f4f7f6";
    ctx.fillRect(0, 0, W, H);

    // Tarjeta
    const cx = 40, cy = 40, cw = W - 80, ch = H - 80;
    ctx.save();
    ctx.shadowColor = "rgba(15, 23, 42, 0.12)";
    ctx.shadowBlur = 30;
    ctx.shadowOffsetY = 8;
    _rectRedondo(ctx, cx, cy, cw, ch, 28);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.restore();

    // ── Encabezado azul con ícono, título y subtítulo ──
    const headerH = 330;
    ctx.save();
    _rectRedondo(ctx, cx, cy, cw, ch, 28);
    ctx.clip();
    ctx.fillStyle = AZUL;
    ctx.fillRect(cx, cy, cw, headerH);
    // detalle decorativo suave
    ctx.fillStyle = "rgba(255, 255, 255, 0.06)";
    ctx.beginPath();
    ctx.arc(cx + cw - 40, cy + 30, 150, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Ícono: documento (solicitud) o pin (ruta)
    const icX = W / 2, icY = cy + 100;
    ctx.fillStyle = "rgba(255, 255, 255, 0.15)";
    ctx.beginPath();
    ctx.arc(icX, icY, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 5;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    const dx = icX - 20, dy = icY - 28, dw = 40, dh = 54, dobl = 12;
    if (info.iconoEncabezado === "pin") {
        // pin de ubicación
        ctx.beginPath();
        ctx.arc(icX, icY - 8, 19, Math.PI, 0);
        ctx.quadraticCurveTo(icX + 19, icY + 10, icX, icY + 28);
        ctx.quadraticCurveTo(icX - 19, icY + 10, icX - 19, icY - 8);
        ctx.closePath();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(icX, icY - 8, 6, 0, Math.PI * 2);
        ctx.stroke();
    } else {
        // hoja con esquina doblada
        ctx.beginPath();
        ctx.moveTo(dx, dy);
        ctx.lineTo(dx + dw - dobl, dy);
        ctx.lineTo(dx + dw, dy + dobl);
        ctx.lineTo(dx + dw, dy + dh);
        ctx.lineTo(dx, dy + dh);
        ctx.closePath();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(dx + dw - dobl, dy);
        ctx.lineTo(dx + dw - dobl, dy + dobl);
        ctx.lineTo(dx + dw, dy + dobl);
        ctx.stroke();
        // renglones
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(dx + 9, dy + 22);
        ctx.lineTo(dx + dw - 9, dy + 22);
        ctx.moveTo(dx + 9, dy + 32);
        ctx.lineTo(dx + dw - 15, dy + 32);
        ctx.stroke();
    }
    // Insignia según el estado (reloj, palomita, play, alerta o tache)
    const bx = dx + dw + 4, by = dy + dh - 2;
    const insignia = info.insignia || { tipo: "reloj", color: "#f08a1f" };
    ctx.fillStyle = insignia.color;
    ctx.beginPath();
    ctx.arc(bx, by, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.fillStyle = "#ffffff";
    ctx.lineWidth = 3;
    ctx.beginPath();
    if (insignia.tipo === "reloj") {
        ctx.moveTo(bx, by - 8);
        ctx.lineTo(bx, by);
        ctx.lineTo(bx + 6, by + 4);
        ctx.stroke();
    } else if (insignia.tipo === "check") {
        ctx.moveTo(bx - 7, by);
        ctx.lineTo(bx - 2, by + 5);
        ctx.lineTo(bx + 7, by - 5);
        ctx.stroke();
    } else if (insignia.tipo === "x") {
        ctx.moveTo(bx - 5, by - 5);
        ctx.lineTo(bx + 5, by + 5);
        ctx.moveTo(bx + 5, by - 5);
        ctx.lineTo(bx - 5, by + 5);
        ctx.stroke();
    } else if (insignia.tipo === "play") {
        ctx.moveTo(bx - 4, by - 7);
        ctx.lineTo(bx + 7, by);
        ctx.lineTo(bx - 4, by + 7);
        ctx.closePath();
        ctx.fill();
    } else {
        ctx.moveTo(bx, by - 8);
        ctx.lineTo(bx, by + 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(bx, by + 7, 2, 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#ffffff";
    ctx.font = `700 42px ${FUENTE}`;
    ctx.fillText(_recortarTexto(ctx, info.titulo, cw - 80), W / 2, cy + 215);
    ctx.fillStyle = "rgba(255, 255, 255, 0.8)";
    ctx.font = `400 26px ${FUENTE}`;
    ctx.fillText(info.subtitulo || "Gerenciamiento de Viaje", W / 2, cy + 258);

    // ── Folio (insignia centrada que monta sobre el encabezado) ──
    const etiqueta = "Folio: ";
    ctx.font = `400 30px ${FUENTE}`;
    const anchoEtiqueta = ctx.measureText(etiqueta).width;
    ctx.font = `700 34px ${FUENTE}`;
    const anchoFolio = ctx.measureText(viaje.folio).width;
    const pillW = anchoEtiqueta + anchoFolio + 70, pillH = 66;
    const pillX = W / 2 - pillW / 2, pillY = cy + headerH - pillH / 2;
    ctx.save();
    ctx.shadowColor = "rgba(15, 23, 42, 0.15)";
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 4;
    _rectRedondo(ctx, pillX, pillY, pillW, pillH, pillH / 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.restore();
    _rectRedondo(ctx, pillX, pillY, pillW, pillH, pillH / 2);
    ctx.strokeStyle = "#dbe3f3";
    ctx.lineWidth = 2;
    ctx.stroke();
    const textoX = pillX + 35;
    ctx.textAlign = "left";
    ctx.fillStyle = "#64748b";
    ctx.font = `400 30px ${FUENTE}`;
    ctx.fillText(etiqueta, textoX, pillY + 44);
    ctx.fillStyle = AZUL;
    ctx.font = `700 34px ${FUENTE}`;
    ctx.fillText(viaje.folio, textoX + anchoEtiqueta, pillY + 45);

    // ── Filas de información ──
    let fy = pillY + pillH + 50;
    const fx = 100, fw = W - 200;
    filas.forEach((f) => {
        const fh = altoFila(f);
        _rectRedondo(ctx, fx, fy, fw, fh, 16);
        ctx.fillStyle = "#f8fafc";
        ctx.fill();
        ctx.strokeStyle = "#e2e8f0";
        ctx.lineWidth = 2;
        ctx.stroke();

        // cuadro del ícono
        const qx = fx + 24, qy = fy + (fh - 64) / 2;
        _rectRedondo(ctx, qx, qy, 64, 64, 14);
        ctx.fillStyle = _colorSuave(AZUL, 0.1);
        ctx.fill();
        _dibujarIconoFila(ctx, f.icono, qx + 32, qy + 32, AZUL);

        // textos
        const tx = qx + 64 + 22, anchoTexto = fw - (tx - fx) - 24;
        ctx.textAlign = "left";
        ctx.fillStyle = "#64748b";
        ctx.font = `700 18px ${FUENTE}`;
        ctx.fillText(f.etiqueta.toUpperCase(), tx, fy + 46);
        f.valor.forEach((linea, k) => {
            const y = fy + 86 + k * 40;
            let x = tx;
            // Nombres 2 y 3: "o Nombre" (pendiente) / "y Nombre" (cancelado sin aprobar)
            if (k > 0) {
                ctx.fillStyle = "#94a3b8";
                ctx.font = `600 22px ${FUENTE}`;
                ctx.fillText(info.separador, x, y);
                x += ctx.measureText(info.separador).width + 10;
            }
            ctx.fillStyle = "#1e293b";
            ctx.font = `700 ${f.valor.length > 1 ? 26 : 28}px ${FUENTE}`;
            ctx.fillText(_recortarTexto(ctx, linea, anchoTexto - (x - tx)), x, y);
        });
        if (f.detalle) {
            ctx.fillStyle = "#64748b";
            ctx.font = `500 22px ${FUENTE}`;
            ctx.fillText(_recortarTexto(ctx, f.detalle, anchoTexto), tx, fy + 86 + (f.valor.length - 1) * 40 + 34);
        }

        fy += fh + 22;
    });

    // Pie
    ctx.textAlign = "center";
    ctx.fillStyle = "#94a3b8";
    ctx.font = `600 20px ${FUENTE}`;
    ctx.fillText("VesDrive  ·  VESCORE", W / 2, H - 75);

    return await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}

// Íconos simples dibujados (no dependen de fuentes externas)
function _dibujarIconoFila(ctx, tipo, x, y, color) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    if (tipo === "persona") {
        ctx.beginPath();
        ctx.arc(x, y - 9, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(x - 17, y + 18);
        ctx.quadraticCurveTo(x - 16, y + 3, x, y + 3);
        ctx.quadraticCurveTo(x + 16, y + 3, x + 17, y + 18);
        ctx.closePath();
        ctx.fill();
    } else if (tipo === "reloj") {
        ctx.lineWidth = 4;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(x, y, 17, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x, y - 9);
        ctx.lineTo(x, y);
        ctx.lineTo(x + 7, y + 5);
        ctx.stroke();
    } else if (tipo === "bandera") {
        ctx.lineWidth = 4;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(x - 12, y + 20);
        ctx.lineTo(x - 12, y - 18);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x - 12, y - 18);
        ctx.lineTo(x + 16, y - 10);
        ctx.lineTo(x - 12, y - 1);
        ctx.closePath();
        ctx.fill();
    } else {
        // pin de ubicación
        ctx.beginPath();
        ctx.arc(x, y - 6, 13, Math.PI, 0);
        ctx.quadraticCurveTo(x + 13, y + 6, x, y + 20);
        ctx.quadraticCurveTo(x - 13, y + 6, x - 13, y - 6);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(x, y - 6, 5, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();
}

function _rectRedondo(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
}

function _recortarTexto(ctx, texto, anchoMax) {
    if (ctx.measureText(texto).width <= anchoMax) return texto;
    let t = texto;
    while (t.length > 1 && ctx.measureText(t + "…").width > anchoMax) t = t.slice(0, -1);
    return t + "…";
}

function _colorSuave(hex, alfa) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alfa})`;
}

// ── Abrir el GV cuando se entra con ?gv=ID ────────────────────────────
function _abrirGVDesdeEnlace() {
    const params = new URLSearchParams(window.location.search);
    const id = parseInt(params.get("gv"), 10);
    if (!id || id < 1) return;

    // Se limpia la URL para que al recargar no se vuelva a abrir
    params.delete("gv");
    const resto = params.toString();
    window.history.replaceState({}, "", window.location.pathname + (resto ? `?${resto}` : ""));

    abrirModalViaje(id);
}

// ====================================================================
// RENDERIZADO DEL PAGINADOR CORREGIDO
// ====================================================================
function renderPaginacion(pagination, container) {
    if (!pagination) return;

    let html = `
        <div class="pagination-container">
            <div class="pagination-left-group">
                <div class="pagination-info">
                    Mostrando ${pagination.from || 0} a ${pagination.to || 0
        } de ${pagination.total} registros
                </div>

                <div class="pagination-limit">
                    <label for="reg-limit">Ver:</label>
                    <select id="reg-limit" name="reg-limit" onchange="cambiarLimiteRegistros(this.value)">
    `;

    [7, 10, 15, 25, 50].forEach((limit) => {
        html += `<option value="${limit}" ${pagination.per_page == limit ? "selected" : ""
            }>${limit}</option>`;
    });

    html += `
                    </select>
                </div>
            </div>
            <div class="pagination-controls">
    `;

    // Botón Anterior
    let prevDisabled = pagination.current_page === 1 ? "disabled" : "";
    let prevOnClick =
        pagination.current_page === 1
            ? ""
            : `onclick="cambiarPagina(${pagination.current_page - 1})"`;
    html += `
                <button class="page-btn page-btn-nav" ${prevDisabled} ${prevOnClick} title="Anterior">
                    <i class="fas fa-chevron-left"></i> <span class="page-btn-text">Anterior</span>
                </button>
    `;

    // Lógica de números de página con puntos suspensivos
    let lastPage = pagination.last_page;
    let currPage = pagination.current_page;

    for (let i = 1; i <= lastPage; i++) {
        if (i === 1 || i === lastPage || (i >= currPage - 1 && i <= currPage + 1)) {
            let activeClass = i === currPage ? "active" : "";
            html += `<button class="page-btn ${activeClass}" onclick="cambiarPagina(${i})">${i}</button>`;
        } else if (i === currPage - 2 || i === currPage + 2) {
            html += `<span class="page-dots">...</span>`;
        }
    }

    // Botón Siguiente
    let nextDisabled = currPage === lastPage ? "disabled" : "";
    let nextOnClick =
        currPage === lastPage ? "" : `onclick="cambiarPagina(${currPage + 1})"`;
    html += `
                <button class="page-btn page-btn-nav" ${nextDisabled} ${nextOnClick} title="Siguiente">
                    <span class="page-btn-text">Siguiente</span> <i class="fas fa-chevron-right"></i>
                </button>
            </div>
        </div>
    `;

    container.innerHTML = html;
}

function cambiarPagina(page) {
    cargarViajes(page);
}

function cambiarLimiteRegistros(limit) {
    currentPerPage = parseInt(limit);
    currentPage = 1; // Regresa a la pág 1 al cambiar límite
    cargarViajes(1);
}

// ====================================================================
// MODO LECTURA — VER DETALLE DE VIAJE (REUTILIZA MODAL FORMULARIO)
// ====================================================================

let modoLectura = false;

// ── PUNTO DE ENTRADA ─────────────────────────────────────────────────
async function abrirModalViaje(idViaje) {
    Swal.fire({
        title: "Cargando información",
        html: "Obteniendo los detalles del viaje...<br><b style='color:#0056b3;'>Por favor espere.</b>",
        allowOutsideClick: false,
        showConfirmButton: false,
        didOpen: () => {
            Swal.showLoading();
        },
    });

    try {
        const response = await fetch(`/qhse/management/journeys/${idViaje}`);
        const result = await response.json();

        if (!result.success) {
            Swal.fire(
                "Error",
                result.message || "No se pudo cargar el viaje",
                "error"
            );
            return;
        }
        Swal.close();

        // ¡NUEVO! Pasamos result.auth junto con result.data
        await cargarModalEnModoLectura(result.data, result.auth);
    } catch (e) {
        Swal.fire("Error de conexión", e.message, "error");
    }
}
// ── CARGA Y BLOQUEO COMPLETO ──────────────────────────────────────────
async function cargarModalEnModoLectura(viaje, authData, esEdicion = false) {
    limpiarFormulario();
    modoLectura = true; // En edición también arrancamos así para suprimir alertas mientras se inyectan los datos

    const modal = document.getElementById("modalFormulario");
    if (!modal) return;
    modal.classList.add("active");
    document.body.style.overflow = "hidden";

    // ── DATOS GENERALES ───────────────────────────────────────────────
    const codigoEl = document.getElementById("codigoViaje");
    if (codigoEl) codigoEl.innerHTML = viaje.folio || "SIN FOLIO";

    const fechaDisplay = document.getElementById("fechaSolicitudDisplay");
    const fechaHidden = document.getElementById("fechaSolicitudHidden");
    const fechaFmt = formatearFechaDMA(viaje.request_date);
    if (fechaDisplay) fechaDisplay.textContent = fechaFmt;
    if (fechaHidden) fechaHidden.value = fechaFmt;

    const elSolicitante = document.getElementById("solicitante");
    const elArea = document.getElementById("area");
    if (elSolicitante) elSolicitante.value = viaje.creator_name || "";
    if (elArea) elArea.value = viaje.area || "";

    const inputDestinoHidden = document.getElementById("inputDestinoHidden");
    const labelDestino = document.getElementById("labelDestinoSeleccionado");
    if (inputDestinoHidden) inputDestinoHidden.value = viaje.destination_region || "";
    if (labelDestino) {
        labelDestino.textContent = viaje.destination_region || "Sin destino";
        labelDestino.style.color = "#212529";
    }

    const elDestinoEsp = document.getElementById("destinoEspecifico");
    if (elDestinoEsp) elDestinoEsp.value = viaje.specific_destination || "";

    const elOrigen = modal.querySelector('input[name="origen"]');
    const elLlegada = modal.querySelector('input[name="llegada"]');
    if (elOrigen) elOrigen.value = viaje.origin_address || "";
    if (elLlegada) elLlegada.value = viaje.destination_address || "";

    _setFlatpickrValor("fechaInicioViaje", formatearFechaDMA(viaje.start_date));
    _setFlatpickrValor("fechaFinViaje", formatearFechaDMA(viaje.end_date));
    _setFlatpickrValor("horaInicioViaje", formatearHora(viaje.start_time));
    _setFlatpickrValor("horaFinViaje", formatearHora(viaje.end_time));

    // ── PARADAS (CON CHECKS DE HISTORIAL) ─────────────────────────────
    const tieneParadas = !!viaje.has_stops;
    const radioParadasSi = modal.querySelector('input[name="tiene_paradas"][value="si"]');
    const radioParadasNo = modal.querySelector('input[name="tiene_paradas"][value="no"]');
    if (tieneParadas && radioParadasSi) radioParadasSi.checked = true;
    else if (radioParadasNo) radioParadasNo.checked = true;

    if (tieneParadas && Array.isArray(viaje.planned_stops) && viaje.planned_stops.length) {
        toggleSeccionParadas(true);
        const listaParadas = document.getElementById("listaParadas");
        if (listaParadas) listaParadas.innerHTML = "";
        contadorParadas = 0;

        // Extraemos los eventos de la base de datos para comparar
        const logs = viaje.logs || [];

        viaje.planned_stops.forEach((p, i) => {
            agregarParada();
            const paradaEl = document.getElementById(`parada-${i + 1}`);
            if (!paradaEl) return;
            const sel = paradaEl.querySelector("select");
            const inp = paradaEl.querySelector('input[type="text"]');
            if (sel) sel.value = p.motivo || "";
            if (inp) inp.value = p.lugar || "";

            // En modo edición la parada se queda editable (con su botón de eliminar)
            if (esEdicion) return;

            // 🔥 LÓGICA: PINTAR CHECK SI YA SE REALIZÓ 🔥
            const isCompleted = logs.some(l => l.event_type === "parada" && l.description.includes(p.lugar));
            const headerParada = paradaEl.querySelector(".parada-header");

            if (headerParada) {
                const btnEliminar = headerParada.querySelector(".btn-remove-parada-compact");
                if (btnEliminar) btnEliminar.remove(); // Quitamos la basurita en modo lectura

                if (isCompleted) {
                    headerParada.style.background = "#e8f5e9";
                    headerParada.innerHTML += `<span style="color: #28a745; font-size: 11px; font-weight: bold; position: absolute; right: 10px;"><i class="fas fa-check-double"></i> Realizado</span>`;
                } else {
                    headerParada.style.background = "#f8f9fa";
                    headerParada.innerHTML += `<span style="color: #6c757d; font-size: 11px; font-weight: bold; position: absolute; right: 10px;"><i class="fas fa-clock"></i> Pendiente</span>`;
                }
            }
        });
    }

    // ── UNIDADES ──────────────────────────────────────────────────────
    const unidades = viaje.units || [];
    for (let idx = 0; idx < unidades.length; idx++) {
        const u = unidades[idx];
        const num = idx + 1;
        agregarUnidad();

        const vHidden = document.getElementById(`vehicle-hidden-${num}`);
        const vTrigger = document.getElementById(`vehicle-trigger-${num}`);
        if (vHidden) vHidden.value = u.economic_number || "";
        if (vTrigger && u.economic_number) {
            const tipo = clasificacionVehiculos[u.economic_number] || "";
            const icono = _iconoTipoVehiculo(tipo);
            vTrigger.innerHTML = `<i class="fas ${icono}"></i> ${u.economic_number}`;
            vTrigger.style.color = "#495057";
            vTrigger.style.fontWeight = "600";
        }
        actualizarTipoVehiculoCustom(num, u.economic_number || "");

        const conductorInput = document.getElementById(`conductor-${num}`);
        if (conductorInput) {
            conductorInput.value = u.driver_name || "";
            conductorInput.classList.remove("conductor-sin-validar");
            const conductorBD = buscarConductorExacto(u.driver_name);
            const idConductor = u.driver_id || conductorBD?.id;
            if (idConductor) conductorInput.dataset.conductorId = idConductor;
            else delete conductorInput.dataset.conductorId;
            if (u.driver_name) conductorInput.dataset.conductorSeleccionado = u.driver_name; // guardado: cuenta como elegido
        }

        _setVal(`alcohol-pct-${num}`, u.alcohol_pct || "0.0");
        _setVal(`presion-valor-${num}`, u.blood_pressure || "");

        const medSel = document.getElementById(`medicamento-${num}`);
        if (medSel) {
            medSel.value = u.takes_medication || "no";
            toggleMedicamentoDetalle(num);
        }
        _setVal(`medicamento-nombre-${num}`, u.medication_name || "");

        const esPesada = (clasificacionVehiculos[u.economic_number] || "").toLowerCase().includes("pesada");
        const labelLic = document.querySelector(`#vigencia-lic-${num}`)?.closest(".hour-input-group")?.querySelector("label");
        const labelMan = document.querySelector(`#vigencia-man-${num}`)?.closest(".hour-input-group")?.querySelector("label");

        if (labelLic) {
            labelLic.innerHTML = esPesada ? `<i class="fas fa-id-card"></i> Vigencia Licencia Federal` : `<i class="fas fa-id-card"></i> Vigencia Licencia`;
            labelLic.style.color = esPesada ? "#f08a1f" : "";
        }
        if (labelMan) {
            labelMan.innerHTML = esPesada ? `<i class="fas fa-calendar-alt"></i> Vigencia Man. Def. Pesada` : `<i class="fas fa-calendar-alt"></i> Vigencia Man. Def. Ligera`;
            labelMan.style.color = "";
        }

        const inputLic = document.getElementById(`vigencia-lic-${num}`);
        const inputMan = document.getElementById(`vigencia-man-${num}`);
        if (inputLic) {
            inputLic.value = u.state_license_validity || u.federal_license_validity || "No registrada";
            inputLic.style.backgroundColor = "#e9ecef";
            inputLic.style.color = "#495057";
            inputLic.style.fontWeight = "bold";
        }
        if (inputMan) {
            inputMan.value = u.light_defensive_driving_validity || u.heavy_defensive_driving_validity || "No registrado";
            inputMan.style.backgroundColor = "#e9ecef";
            inputMan.style.color = "#495057";
            inputMan.style.fontWeight = "bold";
        }

        // Al editar, si el GV se guardó sin vigencias se recuperan de las licencias del conductor
        if (esEdicion && (_vigenciaVacia(inputLic?.value) || _vigenciaVacia(inputMan?.value))) {
            const vig = vigenciasDelConductor(u.driver_name, esPesada);
            if (vig) {
                if (inputLic && _vigenciaVacia(inputLic.value)) inputLic.value = vig.lic;
                if (inputMan && _vigenciaVacia(inputMan.value)) inputMan.value = vig.man;
            }
        }

        _setFlatpickrValor(`dormir-${num}`, u.sleep_at || "");
        _setFlatpickrValor(`levantar-${num}`, u.wake_up_at || "");
        _setVal(`total-hrs-dormidas-${num}`, u.total_sleep_hours || "0:00");
        _setVal(`horas-despierto-${num}`, u.awake_hours_before || "0:00");
        _setVal(`horas-viaje-${num}`, u.journey_duration || "0:00");
        _setVal(`total-hrs-finalizar-${num}`, u.total_active_hours || "0:00");

        const pasajeros = Array.isArray(u.passengers) ? u.passengers : [];
        pasajeros.forEach((p, pIdx) => {
            if (pIdx > 0) agregarPasajero(num);
            const pInput = document.getElementById(`p-nombre-${num}-${pIdx + 1}`);
            if (!pInput) return;
            pInput.value = p.name || p.nombre || "";
            if (p.id || p.driver_id) pInput.dataset.conductorId = p.id || p.driver_id;
            if (pInput.value) pInput.dataset.conductorSeleccionado = pInput.value; // guardado: no se pierde al editar

            const esRelevo = p.is_relay || p.role === "second_driver";
            if (esRelevo) {
                const fila = document.getElementById(`fila-p-${num}-${pIdx + 1}`);
                if (fila) {
                    Object.assign(fila.dataset, {
                        alcoholPct: p.alcohol_pct || "0.0",
                        presionValor: p.blood_pressure || "",
                        medicamento: p.takes_medication || "no",
                        medicamentoNombre: p.medication_name || "",
                        dormir: p.sleep_at || "",
                        levantar: p.wake_up_at || "",
                        hrsDormidas: p.total_sleep_hours || "",
                        hrDespierto: p.awake_hours_before || "",
                        duracionViaje: p.journey_duration || "",
                        totalHrs: p.total_active_hours || "",
                        vigenciaLic: p.state_license_val || "",
                        vigenciaMan: p.light_course_val || "",
                    });
                    actualizarIconoPasajero(fila, pIdx + 1, num);
                    actualizarBotonVerConductor2(num);
                }
            }
        });

        const tieneInsp = u.light_inspection || u.heavy_inspection;
        const btnInsp = document.getElementById(`btn-inspeccion-${num}`);
        if (btnInsp && tieneInsp) {
            btnInsp.dataset.realizada = "true";
            let mappedData = null;

            if (u.light_inspection) {
                mappedData = _mapearInspeccionLigera(u.light_inspection);
                datosInspeccionLigera[num] = mappedData;
            }
            if (u.heavy_inspection) {
                mappedData = _mapearInspeccionPesada(u.heavy_inspection);
                datosInspeccionPesada[num] = mappedData;
            }

            const tieneNos = _inspeccionTieneNos(mappedData);
            btnInsp.className = tieneNos ? "btn-inspeccion-realizada-warning" : "btn-inspeccion-realizada-ok";
            btnInsp.innerHTML = tieneNos ? '<i class="fas fa-exclamation-circle"></i> Realizado' : '<i class="fas fa-check-circle"></i> Realizado';
            btnInsp.dataset.tieneNos = tieneNos ? "true" : "false";
            btnInsp.setAttribute("onclick", `abrirInspeccionLectura(${num})`);
            btnInsp.disabled = false;
            btnInsp.style.pointerEvents = "auto";
            btnInsp.style.cursor = "pointer";
        }
    }

    // ── EVALUACIÓN DE RIESGO ──────────────────────────────────────────
    if (viaje.risk_level || viaje.risk_assessment) {
        evaluacionRiesgoGuardada = true;
        puntajeRiesgoTotal = viaje.risk_score || viaje.risk_assessment?.total_score || 0;
        const nivel = viaje.risk_level || viaje.risk_assessment?.risk_level || "bajo";
        const mapaClase = { bajo: "btn-riesgo-bajo", medio: "btn-riesgo-medio", alto: "btn-riesgo-alto", muy_alto: "btn-riesgo-muy-alto" };
        const mapaTexto = { bajo: "Bajo", medio: "Medio", alto: "Alto", muy_alto: "Muy Alto" };
        const btnEval = document.getElementById("btnEvaluacionRiesgo");
        if (btnEval) {
            btnEval.className = `btn-evaluacion evaluacion-completada ${mapaClase[nivel] || "btn-riesgo-bajo"}`;
            btnEval.innerHTML = `<i class="fas fa-shield-alt"></i> Evaluación: Riesgo ${mapaTexto[nivel] || "Bajo"}`;
            btnEval.disabled = false;
            btnEval.style.pointerEvents = "auto";
            btnEval.style.opacity = "1";
            btnEval.setAttribute("onclick", "abrirEvaluacionLectura()");
        }
        if (viaje.risk_assessment) llenarModalEvaluacionLectura(viaje.risk_assessment);
    }

    // ── REUNIÓN PRE-CONVOY ────────────────────────────────────────────
    if (viaje.pre_convoy_meeting) {
        const m = viaje.pre_convoy_meeting;
        reunionPreConvoyGuardada = true;
        datosReunionConvoy = {
            lider_convoy_id: m.convoy_leader_id,
            puntos_parada: m.understand_stopping_points ? "si" : "no",
            ruptura_convoy: m.know_convoy_break_protocol ? "si" : "no",
            doc_vigente: m.documents_verified ? "si" : "no",
            prevencion_acc: m.accident_prevention_aware ? "si" : "no",
            contactos_emerg: m.has_emergency_contacts ? "si" : "no",
            compromiso_lider: m.leader_commitment_confirmed ? "si" : "no",
        };
        actualizarBotonReunionConvoy();
        const btnReunion = document.getElementById("btnReunionPreConvoy");
        if (btnReunion) {
            btnReunion.disabled = false;
            btnReunion.style.pointerEvents = "auto";
            btnReunion.style.opacity = "1";
            btnReunion.setAttribute("onclick", "abrirReunionLectura()");
        }
    }

    // ── MODO EDICIÓN: se desbloquea todo y se termina aquí ───────────
    if (esEdicion) {
        await _prepararModoEdicion(viaje, authData);
        return;
    }

    // ── APROBADORES (1 a 3) ───────────────────────────────────────────
    _pintarAprobadoresLectura(viaje);

    _bloquearTodo(modal);
    _reemplazarFooter(modal, viaje, authData);
}
// Aprobadores de un GV (1 a 3). Si el backend no los manda (p. ej. demo antiguo) se arma con approver.
function _aprobadoresDeViaje(viaje) {
    if (Array.isArray(viaje.aprobadores) && viaje.aprobadores.length) return viaje.aprobadores;
    if (!viaje.approver_id) return [];
    const estado =
        viaje.approval_status === "approved" ? "aprobo" : viaje.approval_status === "rejected" ? "rechazo" : "pendiente";
    return [
        {
            id: viaje.approver_id,
            orden: 1,
            nombre: viaje.approver?.employee?.full_name || viaje.approver?.name || `Aprobador #${viaje.approver_id}`,
            puesto: viaje.approver?.employee?.position || "Aprobador",
            estado,
        },
    ];
}

// Modo lectura: tarjetas de los aprobadores con quién aprobó y quién no intervino
function _pintarAprobadoresLectura(viaje) {
    const lista = _aprobadoresDeViaje(viaje);
    if (!lista.length) return;

    const seccion = document.getElementById("seccionDestinatario");
    const grid = document.getElementById("gridAutorizadores");

    if (seccion) {
        seccion.style.display = "block";
        const tituloH3 = seccion.querySelector(".form-section-title");
        if (tituloH3)
            tituloH3.innerHTML = `<i class="fas fa-user-check"></i> ${lista.length > 1 ? "Aprobadores Asignados" : "Aprobador Asignado"}`;
        const subtituloP = seccion.querySelector(".destinatario-subtitle");
        if (subtituloP) subtituloP.style.display = "none";
    }
    if (!grid) return;
    grid.style.display = "";

    const ESTADOS = {
        pendiente: { texto: "En espera", icono: "fa-hourglass-half", clase: "pendiente" },
        aprobo: { texto: "Aprobado por él", icono: "fa-circle-check", clase: "aprobo" },
        rechazo: { texto: "Rechazado por él", icono: "fa-circle-xmark", clase: "rechazo" },
        cancelo: { texto: "Cancelado por él", icono: "fa-ban", clase: "rechazo" },
        aprobo_cancelo: { texto: "Aprobó y canceló", icono: "fa-ban", clase: "rechazo" },
        no_intervino: { texto: "No intervino", icono: "fa-minus", clase: "no-intervino" },
    };

    grid.innerHTML = lista
        .map((a) => {
            const e = ESTADOS[a.estado] || ESTADOS.pendiente;
            return `
                <div class="aprobador-lectura ${e.clase}">
                    <div class="aprobador-lectura-avatar"><i class="fas fa-user-tie"></i></div>
                    <div class="aprobador-lectura-info">
                        <small>Aprobador ${a.orden}</small>
                        <strong>${_escaparHtml(a.nombre)}</strong>
                        <span>${_escaparHtml(a.puesto || "Aprobador")}</span>
                    </div>
                    <span class="aprobador-lectura-estado"><i class="fas ${e.icono}"></i> ${e.texto}</span>
                </div>`;
        })
        .join("");
}

function formatearHora(horaStr) {
    if (!horaStr) return "";
    // Si la hora viene como "14:30:00", la divide por los ":" y toma solo "14:30"
    const partes = horaStr.split(":");
    if (partes.length >= 2) {
        return `${partes[0]}:${partes[1]}`;
    }
    return horaStr;
}
// ====================================================================
// INSPECCIÓN EN MODO LECTURA
// ====================================================================
function abrirInspeccionLectura(num) {
    const veh = document.getElementById(`vehicle-hidden-${num}`)?.value || "";
    const tipo = _tipoInspeccionDe(clasificacionVehiculos[veh]);

    if (tipo === "Ligera") {
        gestionarModalInspeccionLigera(true, num);
    } else if (tipo === "Pesada") {
        gestionarModalInspeccionPesada(true, num);
    } else {
        Swal.fire("Sin datos", "No hay inspección registrada.", "info");
        return;
    }

    // Bloquear el modal de inspección después de que se renderice
    const idModal =
        tipo === "Ligera" ? "modalInspeccionLigera" : "modalInspeccionPesada";
    setTimeout(() => _bloquearModalInspeccion(idModal, tipo), 60);
}

function _bloquearModalInspeccion(idModal, tipo) {
    const modal = document.getElementById(idModal);
    if (!modal) return;

    // Bloquear todos los controles
    modal.querySelectorAll("input, select, textarea").forEach((el) => {
        el.disabled = true;
        el.style.pointerEvents = "none";
    });

    // Ocultar sección de cámara/fotos (no se puede agregar fotos)
    const seccFotos = modal.querySelector(
        '[id^="dropZone"], [id^="evidenciaInspeccion"]'
    );
    if (seccFotos)
        seccFotos.closest(".fotos-section, .evidence-section, .form-group")
            ?.style &&
            seccFotos
                .closest(".form-group")
                ?.setAttribute("style", "pointer-events:none;opacity:0.5");

    // Botones de cámara y limpiar → ocultar
    modal
        .querySelectorAll('[onclick*="abrirCamara"], [onclick*="limpiarFotos"]')
        .forEach((btn) => {
            btn.style.display = "none";
        });

    // Ocultar los botones de Guardar/Realizar y Cancelar
    modal.querySelectorAll("button").forEach((btn) => {
        const txt = btn.textContent.toLowerCase();
        const oc = btn.getAttribute("onclick") || "";

        if (
            txt.includes("guardar") ||
            txt.includes("realizar") ||
            txt.includes("save") ||
            oc.includes("guardarInspeccion")
        ) {
            btn.style.display = "none";
        }
        if (txt.includes("cancelar")) {
            btn.style.display = "none";
        }
    });
}

// ====================================================================
// EVALUACIÓN DE RIESGO EN MODO LECTURA
// ====================================================================
function abrirEvaluacionLectura() {
    gestionarModalEvaluacion(true);
    setTimeout(() => {
        const modal = document.getElementById("modalEvaluacion");
        if (!modal) return;

        // Bloquear inputs para que no se editen
        modal.querySelectorAll("input, select").forEach((el) => {
            el.disabled = true;
            el.style.pointerEvents = "none";
        });

        // Ocultar los botones de Guardar y Cancelar
        modal.querySelectorAll("button").forEach((btn) => {
            const txt = btn.textContent.toLowerCase();
            const oc = btn.getAttribute("onclick") || "";

            if (
                txt.includes("guardar") ||
                txt.includes("calcular") ||
                oc.includes("guardarEvaluacion") ||
                txt.includes("cancelar")
            ) {
                btn.style.display = "none"; // Lo ocultamos
                btn.classList.add("btn-guardar-oculto"); // Le ponemos una marca para restaurarlo después
            }
        });

        // Ya no inyectamos el botón Cerrar extra aquí
    }, 60);
}
// ====================================================================
// REUNIÓN PRE-CONVOY EN MODO LECTURA
// ====================================================================
function abrirReunionLectura() {
    gestionarModalPreConvoy(true);
    setTimeout(() => {
        const modal = document.getElementById("modalPreConvoy");
        if (!modal) return;

        modal.querySelectorAll("input, select").forEach((el) => {
            el.disabled = true;
            el.style.pointerEvents = "none";
        });

        // Ocultar botones Guardar/Confirmar y Cancelar
        modal.querySelectorAll("button").forEach((btn) => {
            const txt = btn.textContent.toLowerCase();

            if (
                txt.includes("guardar") ||
                txt.includes("confirmar") ||
                txt.includes("save") ||
                txt.includes("cancelar")
            ) {
                btn.style.display = "none";
            }
        });
    }, 60);
}

// ====================================================================
// CERRAR MODAL MODO LECTURA
// ====================================================================
function cerrarModalLectura() {
    console.log("Cerrando modo lectura...");

    const modal = document.getElementById("modalFormulario");
    if (modal) {
        modal.classList.remove("active");
        document.body.style.overflow = "auto";
    }

    // Restaurar footer inmediatamente visualmente
    const footerOriginal = document.getElementById("_footerOriginal");
    const footerLectura = document.getElementById("_footerLectura");

    if (footerOriginal) {
        footerOriginal.style.display = "";
        footerOriginal.id = ""; // Restaurar ID por si acaso
    }
    if (footerLectura) {
        footerLectura.remove();
    }

    // LLAMADA CLAVE: Limpiar todo el rastro de datos
    limpiarFormulario();
}

// ====================================================================
// HELPERS PRIVADOS
// ====================================================================

function _setVal(id, valor) {
    const el = document.getElementById(id);
    if (el) el.value = valor;
}

function _setFlatpickrValor(id, valor) {
    const el = document.getElementById(id);
    if (!el) return;
    if (el._flatpickr) el._flatpickr.destroy();
    el.value = valor;
}

function formatearFechaDMA(fechaISO) {
    if (!fechaISO) return "";
    try {
        const s = fechaISO.split("T")[0].split("-");
        if (s.length === 3) return `${s[2]}/${s[1]}/${s[0]}`;
    } catch (e) { }
    return fechaISO;
}

function _bloquearTodo(modal) {
    // 1. Todos los inputs, selects, textareas → disabled
    modal.querySelectorAll("input, select, textarea").forEach((el) => {
        el.disabled = true;
        el.style.pointerEvents = "none";
        el.removeAttribute("required");
    });

    // 2. Todos los botones internos → disabled, excepto los de inspección/conductor2/evaluación/reunión
    modal.querySelectorAll("button").forEach((btn) => {
        const id = btn.id || "";
        const oc = btn.getAttribute("onclick") || "";
        const preservar =
            id.startsWith("btn-inspeccion-") ||
            btn.classList.contains("btn-ver-conductor2") ||
            oc.includes("abrirInspeccionLectura") ||
            oc.includes("abrirEvaluacionLectura") ||
            oc.includes("abrirReunionLectura") ||
            id === "btnEvaluacionRiesgo" ||
            id === "btnReunionPreConvoy";

        if (!preservar) {
            btn.disabled = true;
            btn.style.pointerEvents = "none";
            btn.style.opacity = "0.35";
        }
    });

    // 3. Triggers de vehículo y destino → no clickeables
    modal
        .querySelectorAll('[id^="vehicle-trigger-"], #wrapperDestino')
        .forEach((el) => {
            el.style.pointerEvents = "none";
            el.style.cursor = "default";
        });

    // 4. Ocultar botón "Agregar Unidad" y "Agregar Parada"
    const btnAgregar = document.getElementById("btnAgregarUnidad");
    if (btnAgregar) btnAgregar.style.display = "none";

    modal.querySelectorAll('[onclick*="agregarParada"]').forEach((btn) => {
        btn.style.display = "none";
    });

    // ====================================================================
    // 5. Ocultar botones eliminar unidad, pasajero y paradas (¡CORREGIDO!)
    // ====================================================================
    modal
        .querySelectorAll(
            '.btn-accion.eliminar, .btn-remove-pasajero, .btn-add-pasajero, [id^="btn-add-pasajero-"], .btn-remove-parada-compact'
        )
        .forEach((el) => {
            el.style.display = "none";
        });

    // 6. Ocultar icono de asignar rol pasajero (para no confundir)
    modal.querySelectorAll('[onclick*="gestionarRolPasajero"]').forEach((el) => {
        el.style.pointerEvents = "none";
        el.style.opacity = "0.4";
        el.style.cursor = "default";
    });
}

// ── FOOTER DINÁMICO E INTELIGENTE ────────────────────────────────────
function _reemplazarFooter(modal, viaje, authData) {
    let footer =
        modal.querySelector(".modal-footer") ||
        modal.querySelector(".form-footer") ||
        modal.querySelector(".footer-actions") ||
        document.getElementById("btnEnviarSolicitud")?.parentElement;

    if (!footer) return;

    footer.id = "_footerOriginal";
    footer.style.display = "none";

    const nuevoFooter = document.createElement("div");
    nuevoFooter.id = "_footerLectura";
    nuevoFooter.style.cssText = `
        display: flex;
        justify-content: center;
        padding: 16px 24px;
        border-top: 1px solid #dee2e6;
        background: #f8f9fa;
        position: sticky;
        bottom: 0;
        z-index: 10;
        gap: 15px;
        flex-wrap: wrap;
    `;

    let botonesHTML = "";

    // Solo bloqueamos botones de acción si el viaje ya es historia (Completado, Cancelado, No Procede)
    const viajeFinalizado = [
        "completed",
        "cancelled",
        "dismissed",
    ].includes(viaje.journey_status);

    const viajeEnProgreso = viaje.journey_status === "in_progress" || viaje.journey_status === "stopped";

    if (!viajeFinalizado) {

        // ── BOTONES DEL APROBADOR ────────────────────────────────────
        // Si está pendiente y NO ha iniciado, puede Aprobar o Rechazar
        if (authData.can_approve && viaje.approval_status === "pending" && !viajeEnProgreso) {
            botonesHTML += `
                <button onclick="gestionarEstadoViaje(${viaje.id}, 'aprobado')"
                    style="background: #28a745; color: white; border: none; padding: 10px 24px; border-radius: 8px; font-size: 14px; font-weight: 600; cursor: pointer; display: flex; align-items: center; gap: 8px;"
                    onmouseover="this.style.background='#218838'" onmouseout="this.style.background='#28a745'">
                    <i class="fas fa-check-circle"></i> Aprobar
                </button>
                <button onclick="gestionarEstadoViaje(${viaje.id}, 'rechazado')"
                    style="background: #dc3545; color: white; border: none; padding: 10px 24px; border-radius: 8px; font-size: 14px; font-weight: 600; cursor: pointer; display: flex; align-items: center; gap: 8px;"
                    onmouseover="this.style.background='#c82333'" onmouseout="this.style.background='#dc3545'">
                    <i class="fas fa-times-circle"></i> Rechazar
                </button>
            `;
        }

        // ── BOTONES DEL CREADOR (Cambiar Aprobador) ──────────────────
        if (authData.is_creator && !authData.can_approve && viaje.approval_status === "pending") {
            botonesHTML += `
                <button onclick="abrirModalCambiarAprobador(${viaje.id}, '${viaje.risk_level || "bajo"}', ${JSON.stringify(_aprobadoresDeViaje(viaje).map((a) => a.id))})"
                    style="background: #0056b3; color: white; border: none; padding: 10px 24px; border-radius: 8px; font-size: 14px; font-weight: 600; cursor: pointer; display: flex; align-items: center; gap: 8px;"
                    onmouseover="this.style.background='#003d80'" onmouseout="this.style.background='#0056b3'">
                    <i class="fas fa-user-edit"></i> Cambiar Aprobadores
                </button>
            `;
        }

        // ── ✏️ BOTÓN EDITAR GV ───────────────────────────────────────
        if (authData.can_edit) {
            const textoEditar =
                viaje.approval_status === "approved" ? "Modificar GV" : "Editar GV";
            botonesHTML += `
                <button onclick="editarDesdeLectura(${viaje.id})"
                    style="background: #0f766e; color: white; border: none; padding: 10px 24px; border-radius: 8px; font-size: 14px; font-weight: 600; cursor: pointer; display: flex; align-items: center; gap: 8px;"
                    onmouseover="this.style.background='#115e59'" onmouseout="this.style.background='#0f766e'">
                    <i class="fas fa-pen-to-square"></i> ${textoEditar}
                </button>
            `;
        }

        // ── BOTÓN CANCELAR ───────────────────────────────────────────
        // Con el GV aprobado, la cancelación vive dentro de la Ruta Operativa.
        // Aquí solo aparece si está Pendiente, o si el usuario (p. ej. el aprobador)
        // no tiene acceso a la Ruta. Siempre con doble confirmación.
        const puedeIrARuta = authData.is_creator || authData.is_participant;
        const involucrado = authData.can_approve || authData.is_approver || authData.is_creator || authData.is_participant;
        const cancelarAqui =
            viaje.approval_status === "pending" ||
            (viaje.approval_status === "approved" && !puedeIrARuta);
        if (involucrado && cancelarAqui) {
            const estadoCancel = _estadoRutaDesdeBD(viaje.journey_status);
            botonesHTML += `
                <button onclick="cancelarViajeConConfirmacion(${viaje.id}, '${_escaparHtml(viaje.folio || "")}', { estado: '${estadoCancel}' })"
                    style="background: #fd7e14; color: white; border: none; padding: 10px 24px; border-radius: 8px; font-size: 14px; font-weight: 600; cursor: pointer; display: flex; align-items: center; gap: 8px;"
                    onmouseover="this.style.background='#e86e12'" onmouseout="this.style.background='#fd7e14'">
                    <i class="fas fa-ban"></i> Cancelar Viaje
                </button>
            `;
        }

        // ── BOTÓN IR A RUTA (Participantes y creador) ────────────────
        if (
            (authData.is_participant || authData.is_creator) &&
            viaje.approval_status === "approved"
        ) {
            botonesHTML += `
                <button onclick="cerrarModalLectura(); setTimeout(() => abrirModalRuta(${viaje.id}, '${viaje.folio}'), 350);"
                    style="background: #1e3c72; color: white; border: none; padding: 10px 24px; border-radius: 8px; font-size: 14px; font-weight: 600; cursor: pointer; display: flex; align-items: center; gap: 8px;"
                    onmouseover="this.style.background='#152d56'" onmouseout="this.style.background='#1e3c72'">
                    <i class="fas fa-route"></i> Ir a Ruta Operativa
                </button>
            `;
        }
    }

    // ── 📄 BOTÓN PDF DEL GV (cualquier estado; los GV demo no tienen PDF) ──
    if (!viaje.es_demo) botonesHTML += `
        <button onclick="descargarPdfGV(${viaje.id})"
            style="background: white; color: #c62828; border: 1px solid #f5b5b5; padding: 10px 20px; border-radius: 8px; font-size: 14px; font-weight: 600; cursor: pointer; display: flex; align-items: center; gap: 8px;"
            onmouseover="this.style.background='#fff5f5'" onmouseout="this.style.background='white'">
            <i class="fas fa-file-pdf"></i> PDF
        </button>
    `;

    // ── BOTÓN CERRAR (siempre visible) ───────────────────────────────
    botonesHTML += `
        <button onclick="cerrarModalLectura()"
            style="background: #6c757d; color: white; border: none; padding: 10px 24px; border-radius: 8px; font-size: 14px; font-weight: 600; cursor: pointer; display: flex; align-items: center; gap: 8px;"
            onmouseover="this.style.background='#5a6268'" onmouseout="this.style.background='#6c757d'">
            <i class="fas fa-sign-out-alt"></i> Cerrar
        </button>
    `;

    nuevoFooter.innerHTML = botonesHTML;
    footer.parentNode.insertBefore(nuevoFooter, footer.nextSibling);
}
// Cambiar aprobadores (solo el creador y con el GV Pendiente): aprobador 1 obligatorio, 2 y 3 opcionales
async function abrirModalCambiarAprobador(viajeId, nivelRiesgo, actuales = []) {
    Swal.fire({
        title: "Cargando aprobadores...",
        allowOutsideClick: false,
        didOpen: () => Swal.showLoading(),
    });

    let aprobadores = [];
    try {
        const response = await fetch(`/qhse/management/autorizadores/${nivelRiesgo}`);
        const result = await response.json();
        if (result.success) aprobadores = result.data;
    } catch (e) {
        Swal.fire("Error", "No se pudo cargar la lista de aprobadores.", "error");
        return;
    }

    if (aprobadores.length === 0) {
        Swal.fire("Sin aprobadores", "No hay aprobadores disponibles para este nivel de riesgo.", "warning");
        return;
    }

    const opciones = (seleccionado) =>
        aprobadores
            .map(
                (a) =>
                    `<option value="${a.id}" ${String(a.id) === String(seleccionado) ? "selected" : ""}>${_escaparHtml(a.nombre)} — ${_escaparHtml(a.puesto)}</option>`
            )
            .join("");

    const { value: elegidos, isConfirmed } = await Swal.fire({
        title: '<i class="fas fa-user-edit" style="color:#0056b3"></i> Cambiar Aprobadores',
        html: `
            <p style="color:#6c757d; margin-bottom:12px; font-size:14px;">
                Elige de 1 a 3 aprobadores. El primero que apruebe quedará como responsable.<br>
                Los aprobadores nuevos recibirán un correo.
            </p>
            <label for="swal-aprobador-1" style="display:block; text-align:left; font-weight:600; font-size:13px; margin:8px 0 4px;">Aprobador 1 <span style="color:#dc3545">*</span></label>
            <select id="swal-aprobador-1" class="swal2-select" style="width:100%; margin:0; font-size:14px;">
                <option value="">-- Selecciona un aprobador --</option>
                ${opciones(actuales[0])}
            </select>
            <label for="swal-aprobador-2" style="display:block; text-align:left; font-weight:600; font-size:13px; margin:12px 0 4px;">Aprobador 2 <small style="color:#64748b; font-weight:400;">(opcional)</small></label>
            <select id="swal-aprobador-2" class="swal2-select" style="width:100%; margin:0; font-size:14px;">
                <option value="">-- Sin segundo aprobador --</option>
                ${opciones(actuales[1])}
            </select>
            <label for="swal-aprobador-3" style="display:block; text-align:left; font-weight:600; font-size:13px; margin:12px 0 4px;">Aprobador 3 <small style="color:#64748b; font-weight:400;">(opcional)</small></label>
            <select id="swal-aprobador-3" class="swal2-select" style="width:100%; margin:0; font-size:14px;">
                <option value="">-- Sin tercer aprobador --</option>
                ${opciones(actuales[2])}
            </select>
        `,
        focusConfirm: false,
        showCancelButton: true,
        confirmButtonText: '<i class="fas fa-save"></i> Confirmar Cambio',
        confirmButtonColor: "#0056b3",
        cancelButtonText: "Cancelar",
        cancelButtonColor: "#6c757d",
        preConfirm: () => {
            const uno = document.getElementById("swal-aprobador-1").value;
            const dos = document.getElementById("swal-aprobador-2").value;
            const tres = document.getElementById("swal-aprobador-3").value;
            if (!uno) {
                Swal.showValidationMessage("Selecciona al aprobador 1.");
                return false;
            }
            if (dos && dos === uno) {
                Swal.showValidationMessage("El aprobador 2 debe ser distinto al aprobador 1.");
                return false;
            }
            if (tres && (tres === uno || tres === dos)) {
                Swal.showValidationMessage("El aprobador 3 debe ser distinto a los aprobadores 1 y 2.");
                return false;
            }
            return { uno, dos, tres };
        },
    });

    if (!isConfirmed || !elegidos) return;

    Swal.fire({
        title: "Guardando cambio...",
        allowOutsideClick: false,
        didOpen: () => Swal.showLoading(),
    });

    try {
        const response = await fetch(`/qhse/management/journeys/${viajeId}/change-approver`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json",
                Accept: "application/json",
                "X-CSRF-TOKEN": document.querySelector('meta[name="csrf-token"]').content,
            },
            body: JSON.stringify({
                approver_id: elegidos.uno,
                second_approver_id: elegidos.dos || null,
                third_approver_id: elegidos.tres || null,
            }),
        });

        const result = await response.json();

        if (result.success) {
            Swal.fire({
                icon: "success",
                title: "¡Aprobadores Actualizados!",
                text: "Los aprobadores nuevos fueron notificados por correo.",
                confirmButtonColor: "#0056b3",
            }).then(() => {
                cerrarModalLectura();
                cargarViajes(currentPage);
            });
        } else {
            Swal.fire("Error", result.message || "No se pudieron cambiar los aprobadores.", "error");
        }
    } catch (e) {
        Swal.fire("Error de red", e.message, "error");
    }
}
// ====================================================================
// ✏️ MODO EDICIÓN DE GV (REUTILIZA EL MISMO MODAL DEL FORMULARIO)
//   - Pendiente: lo editan el Solicitante y los Pasajeros/Conductores
//   - Aprobado : solo lo modifica el Aprobador (el aprobador no cambia)
// ====================================================================
let viajeEnEdicion = null;

// Desde el botón de la tabla
async function abrirModalEdicion(idViaje) {
    Swal.fire({
        title: "Cargando GV",
        html: "Preparando el formulario para edición...<br><b style='color:#0f766e;'>Por favor espere.</b>",
        allowOutsideClick: false,
        showConfirmButton: false,
        didOpen: () => Swal.showLoading(),
    });

    try {
        const response = await fetch(`/qhse/management/journeys/${idViaje}`);
        const result = await response.json();

        if (!result.success) {
            Swal.fire("Error", result.message || "No se pudo cargar el viaje", "error");
            return;
        }

        if (!result.auth || !result.auth.can_edit) {
            const msg =
                result.data.approval_status === "approved"
                    ? "Este GV ya fue aprobado. Solo el aprobador asignado puede modificarlo."
                    : "Mientras está Pendiente, el GV lo pueden editar el solicitante, los pasajeros y el aprobador asignado.";
            Swal.fire("Sin permiso", msg, "warning");
            return;
        }

        Swal.close();
        await cargarModalEnModoLectura(result.data, result.auth, true);
    } catch (e) {
        Swal.fire("Error de conexión", e.message, "error");
    }
}

// 📄 Abre el PDF del GV en otra pestaña (lo genera JourneyQueryController@pdf)
function descargarPdfGV(idViaje) {
    window.open(`/qhse/management/journeys/${idViaje}/pdf`, "_blank");
}

// Desde el botón "Editar GV" del modo lectura
function editarDesdeLectura(idViaje) {
    cerrarModalLectura();
    setTimeout(() => abrirModalEdicion(idViaje), 300);
}

// Se ejecuta al final de cargarModalEnModoLectura(..., true)
async function _prepararModoEdicion(viaje, authData) {
    const esAprobado = viaje.approval_status === "approved";

    viajeEnEdicion = {
        id: viaje.id,
        folio: viaje.folio,
        approval_status: viaje.approval_status,
        approver_id: viaje.approver_id,
        aprobadores_ids: _aprobadoresDeViaje(viaje).map((a) => String(a.id)),
        bloquearAprobador: esAprobado,
        approver_nombre:
            viaje.approver?.employee?.full_name ||
            viaje.approver?.name ||
            (viaje.approver_id ? `Autorizador #${viaje.approver_id}` : "Sin aprobador"),
        approver_puesto: viaje.approver?.employee?.position || "Aprobador",
    };

    const modal = document.getElementById("modalFormulario");

    // 1. Volver a crear los calendarios/relojes que se destruyeron al inyectar valores
    //    (sin minDate para no borrar fechas que ya pasaron en un GV aprobado)
    const configFechaEdicion = {
        dateFormat: "d/m/Y",
        locale: "es",
        disableMobile: true,
        allowInput: true,
        clickOpens: true,
        nextArrow: '<i class="fas fa-chevron-right"></i>',
        prevArrow: '<i class="fas fa-chevron-left"></i>',
    };
    ["fechaInicioViaje", "fechaFinViaje"].forEach((id) => {
        const el = document.getElementById(id);
        if (!el) return;
        if (el._flatpickr) el._flatpickr.destroy();
        flatpickr(el, { ...configFechaEdicion, defaultDate: el.value || null });
    });
    ["horaInicioViaje", "horaFinViaje"].forEach((id) => iniciarHora24(document.getElementById(id)));

    for (let i = 1; i <= contadorUnidades; i++) {
        [`dormir-${i}`, `levantar-${i}`].forEach((id) => iniciarHora24(document.getElementById(id)));

        // 2. Los botones de inspección vuelven a abrir la inspección EDITABLE
        const btnInsp = document.getElementById(`btn-inspeccion-${i}`);
        if (btnInsp) btnInsp.setAttribute("onclick", `abrirInspeccion(${i})`);
    }

    // 3. Evaluación y Reunión Pre-convoy en modo editable
    const btnEval = document.getElementById("btnEvaluacionRiesgo");
    if (btnEval) {
        btnEval.setAttribute("onclick", "gestionarModalEvaluacion(true)");
        btnEval.disabled = false;
    }
    const btnReunion = document.getElementById("btnReunionPreConvoy");
    if (btnReunion) btnReunion.setAttribute("onclick", "gestionarModalPreConvoy(true)");

    // Quitar el "gris" que deja el llenado de evaluación en modo lectura
    document.querySelectorAll("#modalEvaluacion label").forEach((lbl) => {
        lbl.style.opacity = "1";
        lbl.style.color = "";
        lbl.style.fontWeight = "";
    });

    // 4. Ya no estamos en lectura: a partir de aquí todo es editable
    modoLectura = false;
    actualizarBotonReunionConvoy();
    actualizarBotonEvaluacion();
    actualizarBotonAgregar();

    // 5. Aprobador (pendiente: puede cambiarlo | aprobado: queda fijo)
    await cargarAutorizadores(viaje.risk_level || "bajo");

    // 6. Señales visuales del modo edición
    const subtitulo = modal?.querySelector(".form-header-title p");
    if (subtitulo) {
        if (!subtitulo.dataset.textoOriginal) subtitulo.dataset.textoOriginal = subtitulo.textContent;
        subtitulo.innerHTML = `Formato F-6.1-VINCO-04 · <span style="background:#0f766e; color:#fff; padding:2px 8px; border-radius:10px; font-size:11px; font-weight:700;"><i class="fas fa-pen-to-square"></i> ${esAprobado ? "MODIFICANDO COMO APROBADOR" : "EDITANDO GV"}</span>`;
    }

    const btnEnviar = document.getElementById("btnEnviarSolicitud");
    if (btnEnviar) {
        btnEnviar.innerHTML = '<i class="fas fa-save"></i> Guardar Cambios';
        btnEnviar.title = "Guardar los cambios del GV";
    }
}

// Aprobador fijo (GV aprobado en edición). Lleva un radio oculto marcado para pasar la validación
function _renderAprobadorFijo() {
    const grid = document.getElementById("gridAutorizadores");
    const seccion = document.getElementById("seccionDestinatario");
    if (!grid || !viajeEnEdicion) return;

    if (seccion) {
        seccion.style.display = "block";
        const tituloH3 = seccion.querySelector(".form-section-title");
        if (tituloH3) tituloH3.innerHTML = '<i class="fas fa-user-check"></i> Aprobador Asignado (no cambia)';
        const subtituloP = seccion.querySelector(".destinatario-subtitle");
        if (subtituloP) subtituloP.style.display = "none";
    }

    grid.innerHTML = `
        <input type="radio" name="autorizador_id" value="${viajeEnEdicion.approver_id}" checked style="display:none;">
        <div style="display: flex; align-items: center; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px 18px; width: 100%; max-width: 420px;">
            <div style="width: 42px; height: 42px; background: #f0f4ff; color: #334c95; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 18px; margin-right: 15px; flex-shrink: 0;">
                <i class="fas fa-user-tie"></i>
            </div>
            <div style="flex-grow: 1; line-height: 1.4; overflow: hidden;">
                <div style="font-weight: 600; font-size: 0.95rem; color: #1e293b;">${_escaparHtml(viajeEnEdicion.approver_nombre)}</div>
                <div style="font-size: 0.8rem; color: #64748b;">${_escaparHtml(viajeEnEdicion.approver_puesto)}</div>
            </div>
            <span style="background: #ecfdf5; color: #059669; border: 1px solid #a7f3d0; padding: 5px 12px; border-radius: 20px; font-size: 0.7rem; font-weight: 600;">
                <i class="fas fa-check-circle"></i> Aprobado
            </span>
        </div>`;
    grid.style.display = "flex";
}

// Restaura textos y variable global al salir del modo edición (lo llama limpiarFormulario)
function _salirModoEdicionUI() {
    viajeEnEdicion = null;

    const subtitulo = document.querySelector("#modalFormulario .form-header-title p");
    if (subtitulo && subtitulo.dataset.textoOriginal) {
        subtitulo.textContent = subtitulo.dataset.textoOriginal;
    }

    const btnEnviar = document.getElementById("btnEnviarSolicitud");
    if (btnEnviar) {
        btnEnviar.innerHTML = '<i class="fas fa-paper-plane"></i> Enviar Solicitud';
    }
}

// Evita inyectar HTML desde textos guardados en la BD
function _escaparHtml(texto) {
    return String(texto ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

// ====== VARIABLES PARA SEGUIMIENTO DE RUTA ======
let viajeRutaActivoId = null;
// ====================================================================
// GESTIÓN DE ESTADOS DEL VIAJE (APROBAR/RECHAZAR/CANCELAR)
// ====================================================================
function gestionarEstadoViaje(viajeId, accion) {
    if (!viajeId) return;

    // La cancelación siempre pasa por la doble confirmación
    if (accion === "cancelado") return cancelarViajeConConfirmacion(viajeId, "", {});

    let titulo = "";
    let texto = "";
    let icono = "";
    let colorConf = "";

    if (accion === "aprobado") {
        titulo = "¿Aprobar viaje?";
        texto =
            "Este viaje pasará a estado 'Aprobado' y estará listo para iniciar.";
        icono = "success";
        colorConf = "#28a745";
    } else if (accion === "rechazado") {
        titulo = "¿Rechazar viaje?";
        texto =
            "El viaje será marcado como rechazado. El solicitante será notificado.";
        icono = "error";
        colorConf = "#dc3545";
    } else if (accion === "cancelado") {
        titulo = "¿Cancelar viaje?";
        texto = "El viaje se cancelará de forma permanente.";
        icono = "warning";
        colorConf = "#fd7e14";
    }

    const backendStatus = {
        aprobado: "approved",
        rechazado: "rejected",
        cancelado: "cancelled",
    }[accion];

    Swal.fire({
        title: titulo,
        text: texto,
        icon: icono,
        showCancelButton: true,
        confirmButtonColor: colorConf,
        cancelButtonColor: "#6c757d",
        confirmButtonText: `Sí, ${accion}`,
        cancelButtonText: "Regresar",
        showLoaderOnConfirm: true, // Activa la animación de carga en el botón
        allowOutsideClick: () => !Swal.isLoading(), // Evita cerrar si está cargando
        preConfirm: async () => {
            try {
                // El fetch se hace aquí adentro para bloquear el botón
                const response = await fetch(
                    `/qhse/management/journeys/${viajeId}/approval-status`,
                    {
                        method: "PUT",
                        headers: {
                            "Content-Type": "application/json",
                            Accept: "application/json",
                            "X-CSRF-TOKEN": document.querySelector('meta[name="csrf-token"]')
                                .content,
                        },
                        body: JSON.stringify({ approval_status: backendStatus }),
                    }
                );
                if (!response.ok) {
                    // Ej. 409: "Este GV ya fue aprobado por (el otro aprobador)."
                    const err = await response.json().catch(() => ({}));
                    throw new Error(err.message || "No se pudo actualizar el estado.");
                }
                return await response.json();
            } catch (error) {
                Swal.showValidationMessage(error.message || String(error));
            }
        },
    }).then((result) => {
        if (result.isConfirmed && result.value && result.value.success) {
            Swal.fire(
                "¡Acción completada!",
                `El viaje ha sido ${accion} con éxito.`,
                "success"
            ).then(() => {
                cerrarModalLectura();
                cargarViajes(currentPage);
            });
        } else if (result.isConfirmed && (!result.value || !result.value.success)) {
            Swal.fire("Error", "No se pudo actualizar el estado.", "error");
        }
    });
}
// ── MAPEO DE INSPECCIÓN LIGERA (BD → objeto JS que espera el modal) ──
function _mapearInspeccionLigera(insp) {
    if (!insp) return {};

    return {
        created_at: insp.created_at || null,
        kilometraje: insp.mileage || "0",
        nivel_gasolina: insp.fuel_level || "",

        // I. Documentación
        doc_tarjeta: insp.doc_registration_card || "na",
        doc_poliza: insp.doc_insurance_policy || "na",
        doc_tel_emergencia: insp.doc_emergency_phones || "na",

        // II. Inspección Visual
        vis_botiquin: insp.vis_first_aid_kit || "na",
        vis_triangulo: insp.vis_safety_triangles || "na",
        vis_extintor: insp.vis_fire_extinguisher || "na",
        vis_gato: insp.vis_jack_wrench || "na",
        vis_cables: insp.vis_jumper_cables || "na",
        vis_herramientas: insp.vis_basic_tools || "na",
        vis_linterna: insp.vis_flashlight || "na",
        vis_espejos: insp.vis_mirrors || "na",
        vis_refaccion: insp.vis_spare_tire || "na",
        vis_neumaticos: insp.vis_tires_condition || "na",
        vis_pintura: insp.vis_paint_condition || "na",
        vis_parabrisas: insp.vis_windshield_wipers || "na",
        vis_defensas: insp.vis_bumpers || "na",
        vis_luces_gral: insp.vis_main_lights || "na",
        vis_luces_stop: insp.vis_stop_reverse_lights || "na",
        vis_claxon: insp.vis_horn || "na",
        vis_alarma_reversa: insp.vis_reverse_alarm || "na",
        vis_camara_reversa: insp.vis_reverse_camera || "na",
        vis_logos: insp.vis_company_logos || "na",
        vis_asientos: insp.vis_seats_condition || "na",
        vis_panel: insp.vis_dashboard_panel || "na",
        vis_cinturones: insp.vis_seatbelts || "na",

        // III. Mantenimiento
        mant_fugas: insp.maint_leaks_check || "na",
        mant_niveles: insp.maint_fluid_levels || "na",
        mant_bandas: insp.maint_belts_condition || "na",

        // IV. Anomalías (Esta sigue siendo booleana en la BD, por lo que la convertimos)
        anomalias_detectadas: insp.has_anomalies ? "si" : "no",
        comentarios: insp.anomaly_comments || "",
        fotos_originales: insp.formatted_photos || [],
        // Fotos ya guardadas: al editar se mandan por ruta para conservarlas
        fotos: (insp.formatted_photos || [])
            .filter((f) => f.path)
            .map((f) => ({ path: f.path })),
    };
}

// ── MAPEO DE INSPECCIÓN PESADA (BD → objeto JS que espera el modal) ──
function _mapearInspeccionPesada(insp) {
    if (!insp) return {};

    return {
        created_at: insp.created_at || null,
        kilometraje: insp.mileage || "0",
        nivel_diesel: insp.fuel_level || "",

        // I. Documentación
        doc_tarjeta: insp.doc_registration_card || "na",
        doc_poliza: insp.doc_insurance_policy || "na",
        doc_permiso_carga: insp.doc_cargo_permit || "na",
        doc_bajos_contam: insp.doc_emissions_cert || "na",
        doc_fisico_mec: insp.doc_mechanical_cert || "na",
        doc_carta_porte: insp.doc_waybill || "na",
        doc_tel_emergencia: insp.doc_emergency_phones || "na",

        // II. Inspección Visual
        vis_botiquin: insp.vis_first_aid_kit || "na",
        vis_conos: insp.vis_safety_cones || "na",
        vis_extintor: insp.vis_fire_extinguisher || "na",
        vis_gato: insp.vis_jack || "na",
        vis_cables: insp.vis_jumper_cables || "na",
        vis_linterna: insp.vis_flashlight || "na",
        vis_espejos: insp.vis_mirrors || "na",
        vis_refaccion: insp.vis_spare_tire || "na",
        vis_llantas_estado: insp.vis_tires_condition || "na",
        vis_llantas_calib: insp.vis_tires_calibrated || "na",
        vis_puertas: insp.vis_doors_windows || "na",
        vis_golpes: insp.vis_body_dents || "na",
        vis_limpiaparabrisas: insp.vis_windshield_wipers || "na",
        vis_aire_acond: insp.vis_air_conditioning || "na",
        vis_resortes: insp.vis_springs_suspension || "na",
        vis_bolsas_aire: insp.vis_air_bags_suspension || "na",
        vis_luces_gral: insp.vis_general_lights || "na",
        vis_claxon: insp.vis_horn || "na",
        vis_alarma_reversa: insp.vis_reverse_alarm || "na",
        vis_logos: insp.vis_logos || "na",
        vis_asientos: insp.vis_seats || "na",
        vis_cinturones: insp.vis_seatbelts || "na",
        vis_torreta: insp.vis_beacon_light || "na",

        // III. Mantenimiento
        mant_encendido: insp.maint_engine_start || "na",
        mant_presion_aceite: insp.maint_oil_pressure || "na",
        mant_temp_motor: insp.maint_engine_temp || "na",
        mant_presion_aire: insp.maint_air_pressure || "na",
        mant_fan_clutch: insp.maint_fan_clutch || "na",
        mant_baterias: insp.maint_batteries || "na",
        mant_velocimetro: insp.maint_speedometer || "na",
        mant_rpm: insp.maint_rpm_indicator || "na",
        mant_nivel_aceite: insp.maint_oil_level || "na",
        mant_nivel_anticongelante: insp.maint_coolant_level || "na",
        mant_nivel_hidraulico: insp.maint_hydraulic_level || "na",
        mant_nivel_diesel: insp.maint_diesel_level || "na",
        mant_freno_motor: insp.maint_engine_brake || "na",
        mant_freno_parqueo: insp.maint_parking_brake || "na",
        mant_bandas: insp.maint_belts || "na",
        mant_purgado: insp.maint_air_tank_purge || "na",

        // IV. Anomalías
        anomalias_detectadas: insp.has_anomalies ? "si" : "no",
        comentarios: insp.anomaly_comments || "",
        fotos_originales: insp.formatted_photos || [],
        // Fotos ya guardadas: al editar se mandan por ruta para conservarlas
        fotos: (insp.formatted_photos || [])
            .filter((f) => f.path)
            .map((f) => ({ path: f.path })),
    };
}
function _inspeccionTieneNos(mappedInsp) {
    if (!mappedInsp) return false;

    // 1. Si el usuario marcó explícitamente que SÍ detectó anomalías generales
    if (mappedInsp.anomalias_detectadas === "si") return true;

    // 2. Revisar si hay algún "no" en el resto de los puntos de inspección.
    for (const [key, value] of Object.entries(mappedInsp)) {
        // Ignoramos los campos donde "no" es algo bueno, o que no son de revisión (textos, arrays, etc.)
        if (
            key === "anomalias_detectadas" ||
            key === "comentarios" ||
            key === "fotos_originales" ||
            key === "kilometraje" ||
            key === "nivel_gasolina" ||
            key === "nivel_diesel" ||
            key === "created_at"
        ) {
            continue;
        }

        // Si encontramos un "no" en los documentos, luces, llantas, etc., disparamos la alerta naranja
        if (value === "no") {
            return true;
        }
    }

    // Si pasó todas las pruebas, todo está en orden (Botón Verde)
    return false;
}

// ── PARCHAR gestionarModalFormulario para no mostrar confirm en lectura ──
const __gestionarOriginal = gestionarModalFormulario;
gestionarModalFormulario = function (abrir) {
    if (!abrir && modoLectura) {
        cerrarModalLectura();
        return;
    }
    __gestionarOriginal(abrir);
};

function llenarModalEvaluacionLectura(assessment) {
    const form = document.getElementById("formEvaluacionRiesgo");
    if (!form || !assessment) return;

    form.reset();

    // Ahora mapeamos el TEXTO GUARDADO, ya no el puntaje, para separar los concatenados ("Opcion 1 | Opcion 2")
    const mapeoTextos = {
        defensive_driving_option: "ev_manejo",
        awake_hours_option: "ev_horas",
        fleet_composition_option: "ev_vehiculos",
        communication_option: "ev_comunicacion",
        weather_option: "ev_clima",
        lighting_option: "ev_iluminacion",
        road_condition_option: "ev_carretera",
        extra_road_hazards_option: "ev_otras",
        wildlife_activity_option: "ev_animales",
        route_security_option: "ev_seguridad",
        hazardous_material_option: "ev_radiactivo",
    };

    for (const [dbOpt, frontName] of Object.entries(mapeoTextos)) {
        if (assessment[dbOpt] !== undefined && assessment[dbOpt] !== null) {
            // Dividimos por el separador que usamos al guardar
            const opcionesSeleccionadas = assessment[dbOpt].split(" | ");
            const inputs = form.querySelectorAll(`input[name="${frontName}"]`);

            inputs.forEach((input) => {
                const labelTexto = input.parentElement.textContent
                    .replace(/\s+/g, " ")
                    .trim();

                if (opcionesSeleccionadas.includes(labelTexto)) {
                    input.checked = true;
                    if (input.parentElement) input.parentElement.style.opacity = "1";
                } else {
                    if (input.parentElement) input.parentElement.style.opacity = "0.5";
                }
            });
        }
    }

    // Llenar Checkboxes Críticos (Esto se queda igual)
    const checks = {
        ev_horario_nocturno: assessment.is_night_shift,
        ev_horas_dormidas: assessment.has_low_sleep,
        ev_rebase_medianoche: assessment.exceeds_midnight,
        ev_16hrs_despierto: assessment.extreme_fatigue,
    };

    for (const [frontName, state] of Object.entries(checks)) {
        const check = form.querySelector(`input[name="${frontName}"]`);
        if (check) {
            check.checked = !!state;
            if (state && check.parentElement) {
                check.parentElement.style.color = "#dc3545";
                check.parentElement.style.fontWeight = "bold";
                check.parentElement.style.opacity = "1";
            } else if (check.parentElement) {
                check.parentElement.style.color = "";
                check.parentElement.style.fontWeight = "normal";
                check.parentElement.style.opacity = "0.5";
            }
        }
    }
}
let _turnoEstadisticas = 0;

async function actualizarEstadisticas() {
    const turno = ++_turnoEstadisticas;
    try {
        const response = await fetch("/qhse/management/journeys/stats", { headers: { Accept: "application/json" } });
        const result = await response.json();

        // Solo se pinta la respuesta más reciente
        if (turno !== _turnoEstadisticas) return;

        if (result.success) {
            document.getElementById("not-started-count").textContent =
                result.data.por_iniciar || 0;
            document.getElementById("active-count").textContent =
                result.data.activos || 0;
            document.getElementById("pending-count").textContent =
                result.data.pendientes || 0;
            document.getElementById("completed-count").textContent =
                result.data.completados || 0;
        }
    } catch (error) {
        console.error("Error cargando estadísticas:", error);
    }
}

// ====================================================================
// CONFIGURACIÓN DE EVENTOS (FILTROS)
// ====================================================================
document.addEventListener("DOMContentLoaded", function () {
    // Configuración flatpickr (FILTRO DE FECHA)
    if (document.getElementById("solicitud-date")) {
        flatpickr("#solicitud-date", {
            dateFormat: "d/m/Y",
            locale: "es",
            disableMobile: true,
            allowInput: true,
            onChange: function (selectedDates, dateStr, instance) {
                // Usamos tu función para transformar "DD/MM/YYYY" a "YYYY-MM-DD"
                currentFechaSolicitud = dateStr ? convertirFechaParaMySQL(dateStr) : "";
                currentPage = 1;
                cargarViajes(1);
            },
        });
    }

    // Buscador...
    const searchInput = document.getElementById("searchViajes");
    if (searchInput) {
        let timeout = null;
        searchInput.addEventListener("input", function () {
            clearTimeout(timeout);
            timeout = setTimeout(() => {
                currentSearch = this.value;
                currentPage = 1;
                cargarViajes(1);
            }, 500);
        });
    }

    // EVENTOS PARA LOS NUEVOS FILTROS
    const statusGvFilter = document.getElementById("status-gv-filter");
    if (statusGvFilter) {
        statusGvFilter.addEventListener("change", function () {
            currentStatusGv = this.value;
            currentPage = 1;
            cargarViajes(1);
        });
    }

    const statusViajeFilter = document.getElementById("status-viaje-filter");
    if (statusViajeFilter) {
        statusViajeFilter.addEventListener("change", function () {
            currentStatusViaje = this.value;
            currentPage = 1;
            cargarViajes(1);
        });
    }

    const destinoFilter = document.getElementById("destino-filter");
    if (destinoFilter) {
        destinoFilter.addEventListener("change", function () {
            currentDestination = this.value;
            currentPage = 1;
            cargarViajes(1);
        });
    }

    const riesgoFilter = document.getElementById("riesgo-filter");
    if (riesgoFilter) {
        riesgoFilter.addEventListener("change", function () {
            currentRiskLevel = this.value;
            currentPage = 1;
            cargarViajes(1);
        });
    }

    // BOTÓN LIMPIAR FILTROS (ACTUALIZADO)
    const clearFilters = document.getElementById("clear-filters");
    if (clearFilters) {
        clearFilters.addEventListener("click", function () {
            // 1. Limpiar Input de Búsqueda
            const searchInput = document.getElementById("searchViajes");
            if (searchInput) searchInput.value = "";

            // 2. Limpiar Selects Nativos
            const statusGvFilter = document.getElementById("status-gv-filter");
            if (statusGvFilter) statusGvFilter.value = "all";

            const statusViajeFilter = document.getElementById("status-viaje-filter");
            if (statusViajeFilter) statusViajeFilter.value = "all";

            const riesgoFilter = document.getElementById("riesgo-filter");
            if (riesgoFilter) riesgoFilter.value = "all";

            // 3. Limpiar Select Personalizado de Destino
            const inputDestinoHidden = document.getElementById(
                "inputDestinoFiltroHidden"
            );
            if (inputDestinoHidden) inputDestinoHidden.value = "all";

            const labelDestino = document.getElementById(
                "labelDestinoFiltroSeleccionado"
            );
            if (labelDestino) labelDestino.textContent = "Todos los Destinos";

            // Quitar clase active de las opciones del menú de destino si alguna estaba abierta
            document
                .querySelectorAll("#listaOpcionesDestinoFiltro .option-group")
                .forEach((el) => {
                    el.classList.remove("active");
                    const icon = el.querySelector(".option-group-header i");
                    if (icon) icon.className = "fas fa-chevron-right";
                });

            // 4. Limpiar Fecha (Flatpickr)
            const fechaInput = document.getElementById("solicitud-date");
            if (fechaInput && fechaInput._flatpickr) {
                fechaInput._flatpickr.clear();
            }

            // 5. Reiniciar Variables Globales
            currentSearch = "";
            currentStatusGv = "all";
            currentStatusViaje = "all";
            currentRiskLevel = "all";
            currentDestination = "all";
            currentFechaSolicitud = "";
            currentPage = 1;

            // 6. Recargar datos limpios
            cargarViajes(1);
        });
    }

    // Carga inicial
    cargarViajes();
});

// ====================================================================
// OBTENER FOLIO ESTIMADO DESDE LA BD
// ====================================================================
async function cargarFolioEstimado() {
    try {
        const response = await fetch("/qhse/management/journeys/next-folio");
        const data = await response.json();

        if (data.success) {
            const codigoElement = document.getElementById("codigoViaje");
            if (codigoElement) {
                // Mostramos el folio real de la BD con el aviso de estimado
                codigoElement.innerHTML = `${data.next_folio}`;
            }
        }
    } catch (error) {
        // Respaldo en caso de error de red
        document.getElementById("codigoViaje").innerHTML = `GV-PENDIENTE`;
    }
}

function configurarEventosGlobales() {
    const horaInicioViaje = document.getElementById("horaInicioViaje");
    const horaFinViaje = document.getElementById("horaFinViaje");

    if (horaInicioViaje) {
        horaInicioViaje.addEventListener("change", function () {
            calcularHorasViajeParaTodasUnidades();
            actualizarBotonReunionConvoy();
        });
    }

    if (horaFinViaje) {
        horaFinViaje.addEventListener("change", function () {
            calcularHorasViajeParaTodasUnidades();
            actualizarBotonReunionConvoy();
        });
    }

    document.addEventListener("click", function (e) {
        // Cierra el menú del formulario si se clica afuera
        const wrapperDestino = document.getElementById("wrapperDestino");
        if (wrapperDestino && !wrapperDestino.contains(e.target)) {
            wrapperDestino.classList.remove("open");
        }

        // Cierra el menú del filtro si se clica afuera
        const wrapperDestinoFiltro = document.getElementById(
            "wrapperDestinoFiltro"
        );
        if (wrapperDestinoFiltro && !wrapperDestinoFiltro.contains(e.target)) {
            wrapperDestinoFiltro.classList.remove("open");
        }
    });

    document.addEventListener("keydown", function (e) {
        if (e.key === "Escape") cerrarCamara();
    });

    const modalFormulario = document.getElementById("modalFormulario");
    if (modalFormulario) {
        modalFormulario.addEventListener("click", function (e) {
            if (e.target === this) gestionarModalFormulario(false);
        });
    }

    const formViaje = document.getElementById("formViaje");
    if (formViaje) {
        formViaje.addEventListener("submit", (e) => e.preventDefault());
    }

    document.querySelectorAll(".nav-link-viajes").forEach((link) => {
        link.addEventListener("click", function (e) {
            e.preventDefault();
            document
                .querySelectorAll(".nav-link-viajes")
                .forEach((item) => item.classList.remove("active"));
            this.classList.add("active");
        });
    });

    // ====================================================================
    // 🔥 NUEVO: SINCRONIZAR "ESPECIFIQUE DESTINO" CON "LLEGANDO A"
    // ====================================================================
    const destinoEspecifico = document.getElementById("destinoEspecifico");
    const llegadaInput = document.querySelector('input[name="llegada"]');

    if (destinoEspecifico) {
        destinoEspecifico.required = true;
        destinoEspecifico.style.display = "block";

        // Cuando el usuario escribe en "Especifique Destino", se copia a "Llegando a"
        if (llegadaInput) {
            destinoEspecifico.addEventListener("input", function () {
                llegadaInput.value = this.value;
            });
        }
    }
}


// ====================================================================
// 🔥 AUTO-FORMATEO ESTRICTO (Mayúsculas, Minúsculas y Siglas Máx 3)
// ====================================================================
document.addEventListener("input", function (e) {

    // 1. APLICAR A INPUTS CORTOS (Nombres, Lugares, Destinos)
    if (e.target.matches('input[type="text"]:not([readonly])')) {
        const id = e.target.id || "";
        const name = e.target.name || "";

        // Excluimos campos donde NO queremos aplicar el formato (fechas, horas, códigos, búsquedas)
        const ignorar = ["fecha", "hora", "presion", "kilometraje", "search", "solicitud-date"];
        if (ignorar.some(palabra => id.toLowerCase().includes(palabra) || name.toLowerCase().includes(palabra))) {
            return;
        }

        // Guardamos la posición del cursor para UX
        const cursorPosition = e.target.selectionStart;
        const oldVal = e.target.value;

        // Aplicamos formato
        const newVal = formatearTituloInteligente(oldVal);

        // Si el texto cambió, lo actualizamos y regresamos el cursor a donde estaba
        if (oldVal !== newVal) {
            e.target.value = newVal;
            e.target.setSelectionRange(cursorPosition, cursorPosition);
        }
    }

    // 2. APLICAR A ÁREAS DE TEXTO Y NOTAS (Comentarios, Incidencias)
    if (e.target.matches('textarea') || e.target.id === 'notasDetencion') {
        const cursorPosition = e.target.selectionStart;
        const oldVal = e.target.value;
        const newVal = formatearOracionInteligente(oldVal);

        if (oldVal !== newVal) {
            e.target.value = newVal;
            e.target.setSelectionRange(cursorPosition, cursorPosition);
        }
    }
});

// ====================================================================
// FORMATEO INTELIGENTE DE TEXTOS (Lógica de Siglas Máximo 3 letras)
// ====================================================================
function formatearTituloInteligente(texto) {
    if (!texto) return "";
    // Palabras que deben ir en minúscula siempre (salvo que sean la primera palabra)
    const excepciones = ['y', 'e', 'o', 'u', 'de', 'del', 'la', 'las', 'el', 'los', 'en', 'por', 'para', 'con', 'a', 'sin'];

    return texto.split(/\s+/).map((palabra, index) => {
        if (palabra.length === 0) return "";

        // Regla 1: Si la palabra contiene números (ej. UN2911, Pozo-45), la pasamos a Mayúscula cerrada
        if (/\d/.test(palabra) && /[a-zA-Z]/.test(palabra)) {
            return palabra.toUpperCase();
        }

        // Regla 2: Proteger SIGLAS de máximo 3 letras (Ej. CFE, SAT)
        const soloLetras = palabra.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑ]/g, '');
        if (soloLetras.length >= 2 && soloLetras.length <= 3 && palabra === palabra.toUpperCase()) {
            // Evitamos dejar en mayúscula conectores si los escribieron gritando (ej. "LA", "DE")
            if (!excepciones.includes(palabra.toLowerCase())) {
                return palabra; // La respetamos en mayúsculas
            }
        }

        // Regla 3: Si tiene 4 o más letras, o es minúscula, le aplicamos Title Case
        palabra = palabra.toLowerCase();
        if (index !== 0 && excepciones.includes(palabra)) {
            return palabra;
        }
        return palabra.charAt(0).toUpperCase() + palabra.slice(1);
    }).join(' ');
}

function formatearOracionInteligente(texto) {
    if (!texto) return "";

    // Convertimos a minúsculas, pero protegiendo las siglas de 2 o 3 letras
    let palabrasFormateadas = texto.split(/\s+/).map(palabra => {
        const soloLetras = palabra.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑ]/g, '');
        // Si es una sigla de 2 o 3 letras en mayúsculas, la salvamos
        if (soloLetras.length >= 2 && soloLetras.length <= 3 && palabra === palabra.toUpperCase()) {
            return palabra;
        }
        return palabra.toLowerCase();
    }).join(' ');

    // Capitaliza la primera letra de toda la caja de texto y la letra después de cada punto.
    return palabrasFormateadas.replace(/(^\s*\w|[\.\!\?]\s*\w)/g, c => c.toUpperCase());
}


function inicializarFlatpickr() {
    flatpickr.localize(flatpickr.l10ns.es);

    // Configuración para fechas
    const configFecha = {
        dateFormat: "d/m/Y",
        locale: "es",
        minDate: "today",
        disableMobile: true,
        allowInput: true,
        clickOpens: true,
        nextArrow: '<i class="fas fa-chevron-right"></i>',
        prevArrow: '<i class="fas fa-chevron-left"></i>',
    };

    // Configuración para fechas sin restricción de "today" (para solicitudes)
    const configFechaSolicitud = {
        dateFormat: "d/m/Y",
        locale: "es",
        disableMobile: true,
        allowInput: true,
        clickOpens: true,
        nextArrow: '<i class="fas fa-chevron-right"></i>',
        prevArrow: '<i class="fas fa-chevron-left"></i>',
        // Sin minDate para permitir fechas pasadas
    };

    // Fechas de viaje
    const fechaInicioViaje = document.getElementById("fechaInicioViaje");
    const fechaFinViaje = document.getElementById("fechaFinViaje");
    if (fechaInicioViaje) flatpickr(fechaInicioViaje, configFecha);
    if (fechaFinViaje) flatpickr(fechaFinViaje, configFecha);

    // HORAS (selector 24 h propio)
    iniciarHora24(document.getElementById("horaInicioViaje"));
    iniciarHora24(document.getElementById("horaFinViaje"));

    // NUEVO: Fecha de solicitud de viaje
    // const solicitudDate = document.getElementById("solicitud-date");
    //if (solicitudDate) flatpickr(solicitudDate, configFechaSolicitud);
}

// ====================================================================
// FUNCIÓN PARA MOSTRAR FECHA ACTUAL
// ====================================================================
function mostrarFechaActual() {
    const fechaDisplay = document.getElementById("fechaSolicitudDisplay");
    const fechaHidden = document.getElementById("fechaSolicitudHidden");

    if (fechaDisplay && fechaHidden) {
        const hoy = new Date();
        const dia = String(hoy.getDate()).padStart(2, "0");
        const mes = String(hoy.getMonth() + 1).padStart(2, "0");
        const año = hoy.getFullYear();

        const fechaFormateada = `${dia}/${mes}/${año}`;
        fechaDisplay.textContent = fechaFormateada;
        fechaHidden.value = fechaFormateada;
    }
}

// ====================================================================
// FUNCIONES DE CARGA DE DATOS
// ====================================================================
let detallesVehiculos = {}; // Aquí guardaremos marcas y propiedad

async function cargarVehiculosDesdeBD() {
    try {
        const response = await fetch("/qhse/management/vehicles");
        if (!response.ok) throw new Error("Error al cargar vehículos");

        const data = await response.json();
        if (data.success) {
            vehiculosLigeros = data.ligeras || [];
            vehiculosPesados = data.pesadas || [];
            vehiculosParticulares = data.particulares || [];
            clasificacionVehiculos = data.clasificacion || {};

            // AQUI GUARDAMOS LOS DETALLES QUE VIENEN DEL PHP
            detallesVehiculos = data.detalles || {};
        } else {
            throw new Error(data.message || "Error del servidor");
        }
    } catch (error) {
        console.error("Error cargando vehículos:", error);
        vehiculosLigeros = [];
        vehiculosPesados = [];
        vehiculosParticulares = [];
        clasificacionVehiculos = {};
        detallesVehiculos = {}; // Reiniciar en caso de error
        Swal.fire(
            "Error de Conexión",
            "No se pudieron cargar los vehículos.",
            "error"
        );
    }
}

async function cargarConductoresDesdeBD() {
    try {
        const response = await fetch("/qhse/management/conductores");
        if (!response.ok) throw new Error("Error al cargar conductores");

        const data = await response.json();
        if (data.success) {
            conductoresGlobales = data.conductores || [];
            datosConductoresGlobales = data.datosConductores || {};
        } else {
            throw new Error(data.message || "Error en la respuesta del servidor");
        }
    } catch (error) {
        console.error("Error cargando conductores:", error);
        conductoresGlobales = [];
        datosConductoresGlobales = {};
        Swal.fire(
            "Error de Conexión",
            "No se pudieron cargar los conductores.",
            "error"
        );
    }
}

async function obtenerDestinosBackend() {
    try {
        const response = await fetch("/qhse/management/get-destinations");
        const data = await response.json();
        if (data.success) {
            datosDestinosGlobal = data.data;
            construirMenuDestinos(); // Construye el del formulario
            construirMenuDestinosFiltro(); // NUEVO: Construye el del filtro
        }
    } catch (error) {
        console.error("Error cargando destinos:", error);
    }
}
// ====================================================================
// FUNCIONES DE CÁLCULO DE HORAS
// ====================================================================
function parseTimeForCalculation(timeStr) {
    if (!timeStr?.trim()) return null;
    timeStr = timeStr.trim().toUpperCase();

    const simple24h = timeStr.match(/^(\d{1,2}):(\d{2})$/);
    if (simple24h) {
        const h = parseInt(simple24h[1]);
        const m = parseInt(simple24h[2]);
        if (h >= 0 && h <= 23 && m >= 0 && m <= 59) return h * 60 + m;
    }

    const ampm = timeStr.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (ampm) {
        let h = parseInt(ampm[1]);
        const m = parseInt(ampm[2]);
        const meridiem = ampm[3].toUpperCase();
        if (h === 12) h = meridiem === "AM" ? 0 : 12;
        else if (meridiem === "PM") h += 12;
        if (h >= 0 && h <= 23 && m >= 0 && m <= 59) return h * 60 + m;
    }
    return null;
}

function minutosAStringHora(totalMinutos) {
    if (!totalMinutos || isNaN(totalMinutos)) return "0:00";
    const horas = Math.floor(totalMinutos / 60);
    const minutos = totalMinutos % 60;
    return `${horas}:${minutos.toString().padStart(2, "0")}`;
}

function stringHoraAMinutos(timeStr) {
    if (!timeStr) return 0;
    const partes = timeStr.split(":");
    return (parseInt(partes[0]) || 0) * 60 + (parseInt(partes[1]) || 0);
}

function calcularDiferenciaHoras(hora1, hora2) {
    if (!hora1?.trim() || !hora2?.trim()) return "0:00";

    const minutos1 = parseTimeForCalculation(hora1);
    const minutos2 = parseTimeForCalculation(hora2);
    if (minutos1 === null || minutos2 === null) return "0:00";

    let diferencia = minutos2 - minutos1;
    if (diferencia < 0) diferencia += 24 * 60;
    return minutosAStringHora(diferencia);
}

function calcularHorasDormidas(unidadNumero) {
    const dormir = document.getElementById(`dormir-${unidadNumero}`)?.value;
    let levantar = document.getElementById(`levantar-${unidadNumero}`)?.value;
    const totalDormidasInput = document.getElementById(
        `total-hrs-dormidas-${unidadNumero}`
    );

    const minutosDormir = parseTimeForCalculation(dormir);
    let minutosLevantar = parseTimeForCalculation(levantar);

    if (minutosDormir !== null && minutosLevantar !== null) {
        if (minutosLevantar <= minutosDormir) minutosLevantar += 24 * 60;
        const duracionMinutos = minutosLevantar - minutosDormir;
        if (totalDormidasInput)
            totalDormidasInput.value = minutosAStringHora(duracionMinutos);
    } else if (totalDormidasInput) {
        totalDormidasInput.value = "0:00";
    }
}

function calcularHorasViaje(unidadNumero) {
    const horaInicioViaje = document.getElementById("horaInicioViaje")?.value;
    const horaFinViaje = document.getElementById("horaFinViaje")?.value;
    const horaLevantar = document.getElementById(
        `levantar-${unidadNumero}`
    )?.value;

    if (horaLevantar && horaInicioViaje) {
        const horasDespiertoStr = calcularDiferenciaHoras(
            horaLevantar,
            horaInicioViaje
        );
        const inputDespierto = document.getElementById(
            `horas-despierto-${unidadNumero}`
        );
        if (inputDespierto) inputDespierto.value = horasDespiertoStr;
    }

    if (horaInicioViaje && horaFinViaje) {
        const duracionViajeStr = calcularDiferenciaHoras(
            horaInicioViaje,
            horaFinViaje
        );
        const inputDuracion = document.getElementById(
            `horas-viaje-${unidadNumero}`
        );
        if (inputDuracion) inputDuracion.value = duracionViajeStr;
    }

    calcularTotalHoras(unidadNumero);
}

function calcularTotalHoras(unidadNumero) {
    const inputDespierto = document.getElementById(
        `horas-despierto-${unidadNumero}`
    );
    const inputDuracion = document.getElementById(`horas-viaje-${unidadNumero}`);
    const totalInput = document.getElementById(
        `total-hrs-finalizar-${unidadNumero}`
    );

    if (inputDespierto && inputDuracion && totalInput) {
        const valDespierto = inputDespierto.value || "0:00";
        const valViaje = inputDuracion.value || "0:00";

        const minutosDespierto = stringHoraAMinutos(valDespierto);
        const minutosViaje = stringHoraAMinutos(valViaje);
        const totalMinutos = minutosDespierto + minutosViaje;
        const totalHorasStr = minutosAStringHora(totalMinutos);

        totalInput.value = totalHorasStr;

        // CAMBIO: Validar contra 960 minutos (16 horas exactas)
        if (totalMinutos >= 960) {
            totalInput.style.backgroundColor = "#dc3545"; // Rojo crítico
            totalInput.style.color = "#ffffff";

            if (!totalInput.dataset.warningShown) {
                Swal.fire({
                    title: "¡Alerta Crítica de Fatiga!",
                    html: `La Unidad <strong>${unidadNumero}</strong> alcanzará <strong>${totalHorasStr} horas</strong> despierto.<br>Excede el límite máximo de seguridad (16 hrs).`,
                    icon: "error",
                    confirmButtonColor: "#dc3545",
                });
                totalInput.dataset.warningShown = "true";
            }
        } else {
            totalInput.style.backgroundColor = "#e9ecef";
            totalInput.style.color = "#495057";
            delete totalInput.dataset.warningShown;
        }
    }
}

function calcularHorasViajeParaTodasUnidades() {
    for (let i = 1; i <= contadorUnidades; i++) calcularHorasViaje(i);
}

// ====================================================================
// VALIDACIÓN DE DOCUMENTACIÓN
// ====================================================================
function validarDocumentacionConductor(data, esPesada) {
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);

    const resultado = {
        licencia: {
            valida: false,
            mensaje: "",
            estilo: "invalid",
            fecha: null,
        },
        curso: { valida: false, mensaje: "", estilo: "invalid", fecha: null },
    };

    if (esPesada) {
        const fechaFederal = data.federalVigencia;
        if (!fechaFederal) {
            resultado.licencia.mensaje = "No registrada";
            resultado.licencia.estilo = "missing";
        } else {
            const fechaLic = new Date(fechaFederal + "T00:00:00");
            resultado.licencia.fecha = fechaLic.toLocaleDateString("es-ES");
            resultado.licencia.mensaje = resultado.licencia.fecha;
            const diasLic = Math.ceil((fechaLic - hoy) / (1000 * 60 * 60 * 24));

            if (diasLic < 0) resultado.licencia.estilo = "expired";
            else if (diasLic <= 30) {
                resultado.licencia.valida = true;
                resultado.licencia.estilo = "orange";
            } else if (diasLic <= 60) {
                resultado.licencia.valida = true;
                resultado.licencia.estilo = "warning";
            } else {
                resultado.licencia.valida = true;
                resultado.licencia.estilo = "ok";
            }
        }
    } else {
        const esPermanente =
            data.permanente === true ||
            data.permanente === 1 ||
            data.permanente === "1";
        const fechaNormal = data.vigencia;

        if (esPermanente) {
            resultado.licencia.valida = true;
            resultado.licencia.mensaje = "Permanente";
            resultado.licencia.estilo = "ok";
        } else if (!fechaNormal) {
            resultado.licencia.mensaje = "No registrada";
            resultado.licencia.estilo = "missing";
        } else {
            const fechaLic = new Date(fechaNormal + "T00:00:00");
            resultado.licencia.fecha = fechaLic.toLocaleDateString("es-ES");
            resultado.licencia.mensaje = resultado.licencia.fecha;
            const diasLic = Math.ceil((fechaLic - hoy) / (1000 * 60 * 60 * 24));

            if (diasLic < 0) resultado.licencia.estilo = "expired";
            else if (diasLic <= 30) {
                resultado.licencia.valida = true;
                resultado.licencia.estilo = "orange";
            } else if (diasLic <= 60) {
                resultado.licencia.valida = true;
                resultado.licencia.estilo = "warning";
            } else {
                resultado.licencia.valida = true;
                resultado.licencia.estilo = "ok";
            }
        }
    }

    const fechaCursoRaw = esPesada
        ? data.cursoPesadoVigencia
        : data.manDefVigencia;
    if (!fechaCursoRaw) {
        resultado.curso.mensaje = "No registrado";
        resultado.curso.estilo = "missing";
    } else {
        const fechaCurso = new Date(fechaCursoRaw + "T00:00:00");
        resultado.curso.fecha = fechaCurso.toLocaleDateString("es-ES");
        resultado.curso.mensaje = resultado.curso.fecha;
        const diasCurso = Math.ceil((fechaCurso - hoy) / (1000 * 60 * 60 * 24));

        if (diasCurso < 0) resultado.curso.estilo = "expired";
        else if (diasCurso <= 30) {
            resultado.curso.valida = true;
            resultado.curso.estilo = "orange";
        } else if (diasCurso <= 60) {
            resultado.curso.valida = true;
            resultado.curso.estilo = "warning";
        } else {
            resultado.curso.valida = true;
            resultado.curso.estilo = "ok";
        }
    }

    return resultado;
}

function aplicarEstiloPorValidacion(input, estado) {
    if (!input) return;
    input.style.fontWeight = "bold";

    switch (estado) {
        case "ok":
            input.style.backgroundColor = "#28a745";
            input.style.color = "#ffffff";
            input.title = "Vigente";
            break;
        case "orange":
            input.style.backgroundColor = "#fd7e14";
            input.style.color = "#ffffff";
            input.title = "Vence pronto (≤ 30 días)";
            break;
        case "warning":
            input.style.backgroundColor = "#ffc107";
            input.style.color = "#212529";
            input.title = "Precaución (≤ 60 días)";
            break;
        case "expired":
            input.style.backgroundColor = "#dc3545";
            input.style.color = "#ffffff";
            input.title = "VENCIDO";
            break;
        case "missing":
            input.style.backgroundColor = "#e9ecef";
            input.style.color = "#6c757d";
            input.title = "No registrado";
            break;
        default:
            input.style.backgroundColor = "#e9ecef";
            input.style.color = "#495057";
            input.title = "";
    }
}

function aplicarEstiloGris(input) {
    if (!input) return;
    input.style.backgroundColor = "#e9ecef";
    input.style.color = "#6c757d";
    input.style.fontWeight = "normal";
    input.title = "";
}
// ====================================================================
// MENÚ DE DESTINOS (VERSIÓN FILTRO DE BÚSQUEDA)
// ====================================================================
function toggleMenuDestinoFiltro() {
    const wrapper = document.getElementById("wrapperDestinoFiltro");
    if (wrapper) wrapper.classList.toggle("open");
}

function construirMenuDestinosFiltro() {
    const lista = document.getElementById("listaOpcionesDestinoFiltro");
    if (!lista) return;

    lista.innerHTML = "";

    // 1. Opción "Todos los Destinos" (Exclusiva del filtro)
    const divTodos = document.createElement("div");
    divTodos.className = "option-group-header";
    divTodos.innerHTML = `<span><i class="fas fa-globe"></i> Todos los Destinos</span>`;
    divTodos.onclick = (e) => {
        e.stopPropagation();
        finalizarSeleccionFiltro("all", "Todos los Destinos");
    };
    lista.appendChild(divTodos);

    // 2. Mapeo de Estados y Municipios
    datosDestinosGlobal.forEach((estado) => {
        const grupoDiv = document.createElement("div");
        grupoDiv.className = "option-group";

        const header = document.createElement("div");
        header.className = "option-group-header";
        header.innerHTML = `<span>${estado.name}</span><i class="fas fa-chevron-right"></i>`;
        header.onclick = (e) => {
            e.stopPropagation();
            document
                .querySelectorAll("#listaOpcionesDestinoFiltro .option-group")
                .forEach((el) => {
                    if (el !== grupoDiv) {
                        el.classList.remove("active");
                        const icon = el.querySelector(".option-group-header i");
                        if (icon) icon.className = "fas fa-chevron-right";
                    }
                });
            grupoDiv.classList.toggle("active");
            const icon = header.querySelector("i");
            icon.className = grupoDiv.classList.contains("active")
                ? "fas fa-chevron-down"
                : "fas fa-chevron-right";
        };

        const childrenDiv = document.createElement("div");
        childrenDiv.className = "option-group-children";

        if (estado.children?.length > 0) {
            estado.children.forEach((municipio) => {
                const item = document.createElement("div");
                item.className = "option-child";
                item.textContent = municipio.name;
                item.onclick = (e) => {
                    e.stopPropagation();
                    // Al hacer click, mandamos el municipio para que el LIKE del PHP lo encuentre
                    finalizarSeleccionFiltro(
                        `${municipio.name}`,
                        `${municipio.name}, ${estado.name}`
                    );
                };
                childrenDiv.appendChild(item);
            });
        } else {
            const empty = document.createElement("div");
            empty.className = "option-child";
            empty.style.color = "#999";
            empty.textContent = "Sin datos";
            childrenDiv.appendChild(empty);
        }

        grupoDiv.appendChild(header);
        grupoDiv.appendChild(childrenDiv);
        lista.appendChild(grupoDiv);
    });

    // 3. Opción "Otro"
    const divOtro = document.createElement("div");
    divOtro.className = "option-group-header";
    divOtro.innerHTML = `<span>Otro Destino...</span>`;
    divOtro.style.borderTop = "1px solid #dee2e6";
    divOtro.onclick = (e) => {
        e.stopPropagation();
        finalizarSeleccionFiltro("OTRO", "Otro Destino");
    };
    lista.appendChild(divOtro);
}

function finalizarSeleccionFiltro(valorReal, textoVisual) {
    // Actualizar los inputs visuales y ocultos
    const inputHidden = document.getElementById("inputDestinoFiltroHidden");
    if (inputHidden) inputHidden.value = valorReal;

    const label = document.getElementById("labelDestinoFiltroSeleccionado");
    if (label) {
        label.textContent = textoVisual;
        label.style.color = "#212529";
    }

    // Cerrar el menú
    const wrapper = document.getElementById("wrapperDestinoFiltro");
    if (wrapper) wrapper.classList.remove("open");

    // DISPARAR LA RECARGA DE LA TABLA (Equivalente al antiguo 'change' event)
    currentDestination = valorReal;
    currentPage = 1;
    cargarViajes(1);
}
// ====================================================================
// MENÚ DE DESTINOS
// ====================================================================
function toggleMenuDestino() {
    const wrapper = document.getElementById("wrapperDestino");
    if (wrapper) wrapper.classList.toggle("open");
}

function construirMenuDestinos() {
    const lista = document.getElementById("listaOpcionesDestino");
    if (!lista) return;

    lista.innerHTML = "";
    datosDestinosGlobal.forEach((estado) => {
        const grupoDiv = document.createElement("div");
        grupoDiv.className = "option-group";

        const header = document.createElement("div");
        header.className = "option-group-header";
        header.innerHTML = `<span>${estado.name}</span><i class="fas fa-chevron-right"></i>`;
        header.onclick = (e) => {
            e.stopPropagation();
            document.querySelectorAll(".option-group").forEach((el) => {
                if (el !== grupoDiv) {
                    el.classList.remove("active");
                    const icon = el.querySelector(".option-group-header i");
                    if (icon) icon.className = "fas fa-chevron-right";
                }
            });
            grupoDiv.classList.toggle("active");
            const icon = header.querySelector("i");
            icon.className = grupoDiv.classList.contains("active")
                ? "fas fa-chevron-down"
                : "fas fa-chevron-right";
        };

        const childrenDiv = document.createElement("div");
        childrenDiv.className = "option-group-children";

        if (estado.children?.length > 0) {
            estado.children.forEach((municipio) => {
                const item = document.createElement("div");
                item.className = "option-child";
                item.textContent = municipio.name;
                item.onclick = (e) => {
                    e.stopPropagation();
                    finalizarSeleccion(
                        `${municipio.name}, ${estado.name}`,
                        `${municipio.name}, ${estado.name}`
                    );
                };
                childrenDiv.appendChild(item);
            });
        } else {
            const empty = document.createElement("div");
            empty.className = "option-child";
            empty.style.color = "#999";
            empty.textContent = "Sin datos";
            childrenDiv.appendChild(empty);
        }

        grupoDiv.appendChild(header);
        grupoDiv.appendChild(childrenDiv);
        lista.appendChild(grupoDiv);
    });

    const divOtro = document.createElement("div");
    divOtro.className = "option-group-header";
    divOtro.innerHTML = `<span>Otro...</span>`;
    divOtro.style.borderTop = "1px solid #dee2e6";
    divOtro.onclick = (e) => {
        e.stopPropagation();
        finalizarSeleccion("Otro", "Otro");
    };
    lista.appendChild(divOtro);
}

function finalizarSeleccion(valorReal, textoVisual) {
    const inputHidden = document.getElementById("inputDestinoHidden");
    if (inputHidden) inputHidden.value = valorReal;

    const label = document.getElementById("labelDestinoSeleccionado");
    if (label) {
        label.textContent = textoVisual;
        label.style.color = "#212529";
    }

    const wrapper = document.getElementById("wrapperDestino");
    if (wrapper) wrapper.classList.remove("open");
}

// ====================================================================
// FUNCIONES DE UNIDADES
// ===================================================================

// ====================================================================
// FUNCIONES DE UNIDADES
// ===================================================================

function agregarUnidad() {
    if (contadorUnidades >= MAX_UNIDADES) {
        // Validación de límite máximo, se suprime visualmente en modo lectura
        // ya que el botón no existe, pero protege la lógica interna.
        if (!modoLectura) {
            Swal.fire(
                "Límite alcanzado",
                `Solo puedes agregar hasta ${MAX_UNIDADES} unidades.`,
                "warning"
            );
        }
        return;
    }

    contadorUnidades++;
    const numeroUnidad = contadorUnidades;

    // Supresión categórica de la alerta de Convoy cuando estamos en modo lectura.
    // Previene interrupciones en la experiencia de usuario (UX) mientras
    // el sistema inyecta dinámicamente las unidades del viaje desde la base de datos.
    if (numeroUnidad === 2 && !modoLectura) {
        Swal.fire({
            title: "¡Convoy de Unidades!",
            html: "Has agregado una segunda unidad. Se gestionará como Convoy.",
            icon: "info",
            confirmButtonColor: "#0056b3",
        });
    }

    const nuevaFila = document.createElement("tr");
    nuevaFila.id = `unidad-${numeroUnidad}`;
    nuevaFila.innerHTML = generarHTMLUnidad(numeroUnidad);

    const cuerpoTablaUnidades = document.getElementById("cuerpoTablaUnidades");
    if (cuerpoTablaUnidades) cuerpoTablaUnidades.appendChild(nuevaFila);

    inicializarControlesUnidad(numeroUnidad, nuevaFila);

    agregarPasajero(numeroUnidad);
    actualizarContadorUnidades();
    actualizarLabelTipoUnidad();
    actualizarBotonAgregar();
    actualizarBotonReunionConvoy();
    actualizarBotonEvaluacion();
}
function generarHTMLUnidad(numeroUnidad) {
    const botonEliminarHTML =
        numeroUnidad === 1
            ? `<button type="button" class="btn-accion eliminar" style="opacity: 0.3; pointer-events: none;" title="La primera unidad es obligatoria y no se puede eliminar">
            <i class="fas fa-trash"></i>
                </button>`
            : `<button type="button" class="btn-accion eliminar" onclick="eliminarUnidad(${numeroUnidad})" title="Eliminar unidad">
            <i class="fas fa-trash"></i>
            </button>`;

    return `
    <td>
        <div id="tipo-vehiculo-${numeroUnidad}" class="tipo-vehiculo-text"></div>
        <div class="input-wrapper" style="position: relative;">
            <input type="hidden" id="vehicle-hidden-${numeroUnidad}" name="unidad[${numeroUnidad}][vehiculo]" required>
            <div id="vehicle-trigger-${numeroUnidad}" class="vehicle-select-trigger">
                <span>Vehículo</span>
            </div>
        </div>
        <button type="button" class="btn-inspeccion" id="btn-inspeccion-${numeroUnidad}"
                data-realizada="false" data-tiene-nos="false"
                onclick="abrirInspeccion(${numeroUnidad})"
                title="Realizar Inspección Pre-Viaje">
            <i class="fas fa-clipboard-list"></i> Inspeccion
        </button>
    </td>
    <td>
        <div class="conductor-completo-group">
            <div class="hour-input-group" style="align-items: center;">
                <div style="display: flex; align-items: center; justify-content: center; width: 100%; margin-bottom: 5px;">
                    <label style="margin: 0;"><i class="fas fa-user-circle"></i> Nombre Conductor</label>
                </div>
                <div class="conductor-input-group input-wrapper">
                    <i class="fas fa-user field-icon conductor-main"></i>
                    <input type="text" class="table-input large unidad-conductor has-icon" id="conductor-${numeroUnidad}" name="unidad[${numeroUnidad}][conductor]" data-es-principal="true" placeholder="Nombre completo" required autocomplete="off">
                    <i class="fas fa-star badge-principal" id="badge-principal-${numeroUnidad}" style="display:none;"></i>
                    <div class="autocomplete-list" id="autocomplete-list-${numeroUnidad}"></div>
                </div>
                <button type="button" class="btn-ver-conductor2" onclick="mostrarInfoConductor2(${numeroUnidad})" style="display: none;">
                    <i class="fas fa-eye"></i> Ver Conductor 2
                </button>
            </div>
            <div class="hour-input-group" style="display: none;">
                <input type="hidden" id="licencia-num-${numeroUnidad}" name="unidad[${numeroUnidad}][licencia_num]">
                <input type="hidden" id="vigencia-lic-hidden-${numeroUnidad}" name="unidad[${numeroUnidad}][vigencia_lic_hidden]">
            </div>
        </div>
    </td>
    <td>
        <div class="hour-input-group">
            <label><i class="fas fa-wind"></i> Alcoholimetría</label>
            <div class="input-group-row" style="justify-content: center; display: flex; align-items: center;">
                <input type="number" step="0.1" class="table-input input-porcentaje unidad-alcoholimetria" id="alcohol-pct-${numeroUnidad}" name="unidad[${numeroUnidad}][alcohol_pct]" placeholder="0.0" value="0.0" required onblur="formatearPorcentaje(this)" onchange="actualizarBotonReunionConvoy()">
            </div>
        </div>
        <div class="hour-input-group">
            <label><i class="fas fa-heartbeat"></i> Presión Arterial</label>
            <div class="input-group-row" style="justify-content: center; display: flex; align-items: center;">
                <input type="text" class="table-input" id="presion-valor-${numeroUnidad}" name="unidad[${numeroUnidad}][presion_valor]" placeholder="Ej: 120/80" style="width: 70px;" required>
            </div>
        </div>
        <div class="hour-input-group">
            <label><i class="fas fa-pills"></i> Toma Medicamento</label>
            <div class="input-group-row" style="justify-content: center; display: flex; align-items: center;">
                <select class="table-input medicina-select"
                        id="medicamento-${numeroUnidad}"
                        name="unidad[${numeroUnidad}][toma_medicamento]"
                        required
                        onchange="toggleMedicamentoDetalle(${numeroUnidad})">
                    <option value="">...</option>
                    <option value="si">Sí</option>
                    <option value="no">No</option>
                </select>
            </div>
            <div id="medicamento-detalle-${numeroUnidad}" class="medicina-hidden-container" style="display: none;">
                <label class="medicina-label-detail">
                    <i class="fas fa-prescription"></i> ¿Cuál?
                </label>
                <input type="text"
                       class="table-input medicina-input-nombre"
                       id="medicamento-nombre-${numeroUnidad}"
                       name="unidad[${numeroUnidad}][medicamento_nombre]"
                       placeholder="Nombre..."
                       autocomplete="off">
            </div>
        </div>
    </td>
    <td>
        <div class="hour-input-group">
            <label><i class="fas fa-id-card"></i> Vigencia Licencia</label>
            <input type="text" class="table-input" id="vigencia-lic-${numeroUnidad}" name="unidad[${numeroUnidad}][vigencia_lic]" placeholder="dd/mm/aaaa" required readonly>
        </div>
        <div class="hour-input-group" style="margin-top: 5px;">
            <label><i class="fas fa-calendar-alt"></i> Vigencia Man. Def.</label>
            <input type="text" class="table-input" id="vigencia-man-${numeroUnidad}" name="unidad[${numeroUnidad}][vigencia_man]" placeholder="dd/mm/aaaa" required readonly>
        </div>
    </td>
    <td>
        <div class="hour-input-group">
            <label><i class="fas fa-bed"></i> Hr que Durmió</label>
            <div class="datetime-input-wrapper">
                <input type="text" class="table-input small unidad-hora-dormir" id="dormir-${numeroUnidad}" name="unidad[${numeroUnidad}][hora_dormir]" placeholder="HH:MM" required>
            </div>
        </div>
        <div class="hour-input-group">
            <label><i class="fas fa-sun"></i> Hr que Despertó</label>
            <div class="datetime-input-wrapper">
                <input type="text" class="table-input small unidad-hora-levantar" id="levantar-${numeroUnidad}" name="unidad[${numeroUnidad}][hora_levantar]" placeholder="HH:MM" required>
            </div>
        </div>
        <div class="hour-input-group" style="margin-top: 5px;">
            <label style="font-weight: 700;"><i class="fas fa-hourglass-half"></i> Hrs Dormidas</label>
            <input type="text" class="table-input small unidad-total-dormidas hour-input-result" id="total-hrs-dormidas-${numeroUnidad}" name="unidad[${numeroUnidad}][total_dormidas]" placeholder="0:00" readonly>
        </div>
    </td>
    <td class="td-horas-conduccion">
        <div class="hour-inputs-group-combined-vertical">
            <div class="hour-input-group">
                <label><i class="fas fa-bed"></i> Hr Despierto</label>
                <input type="text" class="table-input small unidad-horas-despierto" id="horas-despierto-${numeroUnidad}" name="unidad[${numeroUnidad}][horas_despierto]" placeholder="0:00" required onchange="calcularTotalHoras(${numeroUnidad}); actualizarBotonReunionConvoy()" readonly>
            </div>
            <div class="hour-input-group">
                <label><i class="fas fa-route"></i> Duración Viaje</label>
                <input type="text" class="table-input small unidad-horas-viaje" id="horas-viaje-${numeroUnidad}" name="unidad[${numeroUnidad}][horas_viaje]" placeholder="0:00" required onchange="calcularTotalHoras(${numeroUnidad}); actualizarBotonReunionConvoy()" readonly>
            </div>
            <div class="hour-input-group" style="margin-top: 5px;">
                <label style="font-weight: 700;"><i class="fas fa-clock"></i> Total Hrs</label>
                <input type="text" class="table-input small unidad-total-finalizar hour-input-result" id="total-hrs-finalizar-${numeroUnidad}" name="unidad[${numeroUnidad}][total_finalizar]" placeholder="0:00" readonly>
            </div>
        </div>
    </td>
    <td class="td-pasajeros">
        <div id="pasajeros-unidad-${numeroUnidad}" class="pasajero-container"></div>
        <button type="button" class="btn-add-pasajero" id="btn-add-pasajero-${numeroUnidad}" onclick="agregarPasajero(${numeroUnidad})" title="Agregar pasajero">
            <i class="fas fa-user-plus"></i>
        </button>
    </td>
    <td class="acciones-td">
        ${botonEliminarHTML}
    </td>`;
}

function inicializarControlesUnidad(numeroUnidad, fila) {
    const unidadHoraDormir = fila.querySelector(".unidad-hora-dormir");
    const unidadHoraLevantar = fila.querySelector(".unidad-hora-levantar");

    if (unidadHoraDormir) {
        iniciarHora24(unidadHoraDormir);
        unidadHoraDormir.addEventListener("change", () => {
            calcularHorasDormidas(numeroUnidad);
            calcularHorasViaje(numeroUnidad);
            actualizarBotonReunionConvoy();
        });
    }

    if (unidadHoraLevantar) {
        iniciarHora24(unidadHoraLevantar);
        unidadHoraLevantar.addEventListener("change", () => {
            calcularHorasDormidas(numeroUnidad);
            calcularHorasViaje(numeroUnidad);
            actualizarBotonReunionConvoy();
        });
    }

    inicializarSelectorVehiculo(numeroUnidad);
    inicializarAutocompleteConductor(numeroUnidad, false, null);
}

function eliminarUnidad(numero) {
    if (numero === 1) {
        Swal.fire({
            title: "Acción No Permitida",
            text: "La primera unidad no puede ser eliminada. El viaje requiere al menos un vehículo.",
            icon: "error",
            confirmButtonColor: "#0056b3",
        });
        return;
    }

    Swal.fire({
        title: "¿Eliminar unidad?",
        text: "Se eliminarán todos los datos de esta unidad y sus pasajeros.",
        icon: "warning",
        showCancelButton: true,
        confirmButtonText: "Sí, eliminar",
        cancelButtonText: "Cancelar",
        confirmButtonColor: "#dc3545",
        cancelButtonColor: "#0056b3",
    }).then((result) => {
        if (result.isConfirmed) {
            const fila = document.getElementById(`unidad-${numero}`);
            if (fila) fila.remove();
            delete datosInspeccionLigera[numero];
            delete datosInspeccionPesada[numero];
            contadorUnidades--;
            actualizarContadorUnidades();
            actualizarLabelTipoUnidad();
            actualizarBotonAgregar();
            reordenarNumerosUnidades();
            actualizarBotonReunionConvoy();
            actualizarBotonEvaluacion();
        }
    });
}

function reordenarNumerosUnidades() {
    const filas = document.querySelectorAll("#cuerpoTablaUnidades tr");
    contadorUnidades = 0;
    const nuevosDatosInspeccionLigera = {};
    const nuevosDatosInspeccionPesada = {};

    filas.forEach((fila, index) => {
        const numeroAnterior = parseInt(fila.id.split("-")[1]);
        const nuevoNumero = index + 1;
        contadorUnidades = nuevoNumero;

        fila.id = `unidad-${nuevoNumero}`;

        if (datosInspeccionLigera[numeroAnterior]) {
            nuevosDatosInspeccionLigera[nuevoNumero] =
                datosInspeccionLigera[numeroAnterior];
            delete datosInspeccionLigera[numeroAnterior];
        }
        if (datosInspeccionPesada[numeroAnterior]) {
            nuevosDatosInspeccionPesada[nuevoNumero] =
                datosInspeccionPesada[numeroAnterior];
            delete datosInspeccionPesada[numeroAnterior];
        }

        const elementos = [
            "licencia-num",
            "vigencia-lic",
            "vigencia-man",
            "conductor",
            "autocomplete-list",
            "dormir",
            "levantar",
            "total-hrs-dormidas",
            "horas-despierto",
            "horas-viaje",
            "total-hrs-finalizar",
            "tipo-vehiculo",
            "medicamento",
            "medicamento-nombre",
            "medicamento-detalle",
            "alcohol-pct",
            "presion-valor",
            "btn-inspeccion",
            "vehicle-hidden",
            "vehicle-trigger",
            "badge-principal",
            "btn-add-pasajero",
            "pasajeros-unidad",
        ];

        elementos.forEach((el) => {
            const oldEl = fila.querySelector(`#${el}-${numeroAnterior}`);
            if (oldEl) oldEl.id = `${el}-${nuevoNumero}`;
        });

        const btnInspeccion = fila.querySelector(`#btn-inspeccion-${nuevoNumero}`);
        if (btnInspeccion) {
            btnInspeccion.setAttribute("onclick", `abrirInspeccion(${nuevoNumero})`);

            if (btnInspeccion.dataset.realizada === "true") {
                if (btnInspeccion.dataset.tieneNos === "true") {
                    btnInspeccion.className = "btn-inspeccion-realizada-warning";
                    btnInspeccion.innerHTML =
                        '<i class="fas fa-exclamation-triangle"></i> Realizado';
                } else {
                    btnInspeccion.className = "btn-inspeccion-realizada-ok";
                    btnInspeccion.innerHTML =
                        '<i class="fas fa-check-circle"></i> Realizado';
                }
            } else {
                btnInspeccion.className = "btn-inspeccion";
                btnInspeccion.innerHTML =
                    '<i class="fas fa-clipboard-list"></i> Realizar';
            }
        }

        const btnEliminar = fila.querySelector(".btn-accion.eliminar");
        if (btnEliminar) {
            if (nuevoNumero === 1) {
                btnEliminar.style.opacity = "0.3";
                btnEliminar.style.pointerEvents = "none";
                btnEliminar.removeAttribute("onclick");
                btnEliminar.title =
                    "La primera unidad es obligatoria y no se puede eliminar";
            } else {
                btnEliminar.style.opacity = "1";
                btnEliminar.style.pointerEvents = "auto";
                btnEliminar.setAttribute("onclick", `eliminarUnidad(${nuevoNumero})`);
                btnEliminar.title = "Eliminar unidad";
            }
        }

        const btnAddPasajero = fila.querySelector(
            `#btn-add-pasajero-${nuevoNumero}`
        );
        if (btnAddPasajero)
            btnAddPasajero.setAttribute("onclick", `agregarPasajero(${nuevoNumero})`);

        const medicamentoSelect = fila.querySelector(`#medicamento-${nuevoNumero}`);
        if (medicamentoSelect) {
            medicamentoSelect.setAttribute(
                "onchange",
                `toggleMedicamentoDetalle(${nuevoNumero})`
            );
        }

        if (fila.querySelector(".unidad-hora-dormir")) {
            fila
                .querySelector(".unidad-hora-dormir")
                .addEventListener("change", function () {
                    calcularHorasDormidas(nuevoNumero);
                    calcularHorasViaje(nuevoNumero);
                    actualizarBotonReunionConvoy();
                });
        }

        if (fila.querySelector(".unidad-hora-levantar")) {
            fila
                .querySelector(".unidad-hora-levantar")
                .addEventListener("change", function () {
                    calcularHorasDormidas(nuevoNumero);
                    calcularHorasViaje(nuevoNumero);
                    actualizarBotonReunionConvoy();
                });
        }

        inicializarAutocompleteConductor(nuevoNumero, false, null);
        calcularHorasViaje(nuevoNumero);

        const inputs = fila.querySelectorAll("input, select");
        inputs.forEach((input) => {
            const name = input.getAttribute("name");
            if (name?.startsWith("unidad")) {
                const newName = name.replace(/unidad\[\d+\]/, `unidad[${nuevoNumero}]`);
                input.setAttribute("name", newName);
            }
        });

        const pasajeroContainer = fila.querySelector(
            `#pasajeros-unidad-${nuevoNumero}`
        );
        if (pasajeroContainer) {
            pasajeroContainer
                .querySelectorAll(".pasajero-input-group")
                .forEach((group, pIndex) => {
                    const newIndex = pIndex + 1;
                    const input = group.querySelector("input");
                    const removeBtn = group.querySelector(".btn-remove-pasajero");

                    group.id = `fila-p-${nuevoNumero}-${newIndex}`;
                    group.dataset.index = newIndex;

                    if (input) {
                        input.id = `p-nombre-${nuevoNumero}-${newIndex}`;
                        input.setAttribute(
                            "name",
                            `unidad[${nuevoNumero}][pasajeros][p${newIndex}][nombre]`
                        );
                    }

                    if (removeBtn && newIndex > 1) {
                        removeBtn.setAttribute(
                            "onclick",
                            `eliminarPasajero(${nuevoNumero}, ${newIndex})`
                        );
                    }

                    const icon = fila.querySelector(
                        `#p-icon-${nuevoNumero}-${numeroAnterior}`
                    );
                    if (icon) icon.id = `p-icon-${nuevoNumero}-${newIndex}`;

                    const badge = fila.querySelector(
                        `#p-badge-${nuevoNumero}-${numeroAnterior}`
                    );
                    if (badge) badge.id = `p-badge-${nuevoNumero}-${newIndex}`;

                    const autocomplete = fila.querySelector(
                        `#p-autocomplete-${nuevoNumero}-${numeroAnterior}`
                    );
                    if (autocomplete)
                        autocomplete.id = `p-autocomplete-${nuevoNumero}-${newIndex}`;

                    inicializarAutocompleteConductor(nuevoNumero, true, newIndex);
                    actualizarIconoPasajero(group, newIndex, nuevoNumero);
                });
            actualizarBotonesPasajeros(nuevoNumero);
            actualizarBotonVerConductor2(nuevoNumero);
        }
    });

    Object.assign(datosInspeccionLigera, nuevosDatosInspeccionLigera);
    Object.assign(datosInspeccionPesada, nuevosDatosInspeccionPesada);

    actualizarContadorUnidades();
    actualizarLabelTipoUnidad();
    actualizarBotonAgregar();
    actualizarBotonReunionConvoy();
}

function actualizarContadorUnidades() {
    const contadorUnidadesElement = document.getElementById("contadorUnidades");
    if (contadorUnidadesElement)
        contadorUnidadesElement.textContent = contadorUnidades;
}

function actualizarLabelTipoUnidad() {
    const labelElement = document.getElementById("label-tipo-unidad");
    if (!labelElement) return;

    if (contadorUnidades === 1) {
        labelElement.textContent = " (Unidad Única)";
        labelElement.classList.remove("convoy");
    } else if (contadorUnidades > 1) {
        labelElement.textContent = " (Convoy de Unidades)";
        labelElement.classList.add("convoy");
    } else {
        labelElement.textContent = "";
        labelElement.classList.remove("convoy");
    }
}

function actualizarBotonAgregar() {
    const boton = document.getElementById("btnAgregarUnidad");
    if (!boton) return;

    if (contadorUnidades >= MAX_UNIDADES) {
        boton.disabled = true;
        boton.textContent = `Límite de ${MAX_UNIDADES} Unidades Alcanzado`;
    } else {
        // ✅ Se vuelve a habilitar cuando hay espacio (ej. después de eliminar una unidad)
        boton.disabled = false;
        const restantes = MAX_UNIDADES - contadorUnidades;
        boton.innerHTML = `<i class="fas fa-plus-circle"></i> Agregar Unidad (${restantes} restante${restantes !== 1 ? "s" : ""
            })`;
    }
}

function formatearPorcentaje(input) {
    if (input.value !== "") input.value = parseFloat(input.value).toFixed(1);
}

function toggleMedicamentoDetalle(unidadNumero) {
    const select = document.getElementById(`medicamento-${unidadNumero}`);
    const detalleDiv = document.getElementById(
        `medicamento-detalle-${unidadNumero}`
    );
    if (select && detalleDiv) {
        if (select.value === "si") {
            detalleDiv.style.display = "block";
        } else {
            detalleDiv.style.display = "none";
            const medicamentoNombre = document.getElementById(
                `medicamento-nombre-${unidadNumero}`
            );
            if (medicamentoNombre) medicamentoNombre.value = "";
        }
    }
}

// ====================================================================
// VALIDACIÓN DE DUPLICADOS EN PERSONAL
// ====================================================================
function validarPersonaDuplicada(inputActual, nombreSeleccionado) {
    if (!nombreSeleccionado) return false;

    let esDuplicado = false;

    const conductores = document.querySelectorAll(".unidad-conductor");
    const pasajeros = document.querySelectorAll('input[id^="p-nombre-"]');
    const todosLosInputs = [...conductores, ...pasajeros];

    for (let i = 0; i < todosLosInputs.length; i++) {
        const otroInput = todosLosInputs[i];
        if (
            otroInput !== inputActual &&
            otroInput.value.trim().toUpperCase() ===
            nombreSeleccionado.trim().toUpperCase()
        ) {
            esDuplicado = true;
            break;
        }
    }

    if (esDuplicado) {
        Swal.fire({
            title: "Personal Duplicado",
            text: `La persona "${nombreSeleccionado}" ya ha sido agregada a este viaje en otra posición o unidad.`,
            icon: "error",
            confirmButtonColor: "#dc3545",
        });
        return true;
    }

    return false;
}

// ====================================================================
// AUTOCOMPLETE DE CONDUCTORES
// ====================================================================
// ====================================================================
// CONDUCTOR: búsqueda tolerante (sin importar acentos, mayúsculas ni espacios dobles)
// ====================================================================
function _normalizarNombre(texto) {
    return (texto || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/\s+/g, " ")
        .trim()
        .toUpperCase();
}

function buscarConductorExacto(nombre) {
    const buscado = _normalizarNombre(nombre);
    if (!buscado) return null;
    return conductoresGlobales.find((c) => _normalizarNombre(c.nombre) === buscado) || null;
}

// El conductor solo cuenta si se eligió de la lista (o es el que ya venía guardado en el GV)
function conductorValidado(unidadNumero) {
    const input = document.getElementById(`conductor-${unidadNumero}`);
    return !!(
        input &&
        input.value.trim() &&
        input.dataset.conductorSeleccionado === input.value &&
        !input.classList.contains("conductor-sin-validar")
    );
}

// Vigencias que corresponden al conductor (desde sus licencias), sin mostrar alertas
function vigenciasDelConductor(nombre, esPesada) {
    const c = buscarConductorExacto(nombre);
    const datos = c ? datosConductoresGlobales[c.nombre] : null;
    if (!datos) return null;
    const val = validarDocumentacionConductor(datos, esPesada);
    return { lic: val.licencia.mensaje, man: val.curso.mensaje };
}

function _vigenciaVacia(valor) {
    const v = (valor || "").trim();
    return !v || /^no registrad[ao]$/i.test(v);
}

function inicializarAutocompleteConductor(
    unidadNumero,
    esPasajero = false,
    pasajeroIndex = null
) {
    const inputId = esPasajero
        ? `p-nombre-${unidadNumero}-${pasajeroIndex}`
        : `conductor-${unidadNumero}`;
    const listId = esPasajero
        ? `p-autocomplete-${unidadNumero}-${pasajeroIndex}`
        : `autocomplete-list-${unidadNumero}`;

    const input = document.getElementById(inputId);
    let listContainer = document.getElementById(listId);

    if (!input || !listContainer) return;

    document.body.appendChild(listContainer);
    let currentFocus = -1;

    const positionList = () => {
        if (listContainer.style.display === "none") return;
        const rect = input.getBoundingClientRect();
        listContainer.style.width = rect.width + "px";
        listContainer.style.left = rect.left + "px";
        listContainer.style.top = rect.bottom + 5 + "px";
    };

    window.addEventListener(
        "scroll",
        () => {
            if (listContainer.innerHTML !== "") positionList();
        },
        true
    );

    window.addEventListener("resize", () => {
        if (listContainer.innerHTML !== "") positionList();
    });

    const updateList = () => {
        const val = input.value;
        document.querySelectorAll(".autocomplete-list").forEach((el) => {
            if (el !== listContainer) el.innerHTML = "";
        });

        currentFocus = -1;
        input.classList.remove("conductor-sin-validar");
        input.title = "";

        // Lo que se teclea solo sirve para buscar: si cambia el nombre elegido, deja de contar
        if (input.dataset.conductorSeleccionado && input.dataset.conductorSeleccionado !== val) {
            delete input.dataset.conductorSeleccionado;
            delete input.dataset.conductorId;
            if (!esPasajero) actualizarDatosConductor(unidadNumero, "");
        }

        if (!val) {
            listContainer.style.display = "none";
            listContainer.innerHTML = "";
            if (!esPasajero) actualizarDatosConductor(unidadNumero, "");
            delete input.dataset.conductorSeleccionado;
            delete input.dataset.conductorId; // Limpiamos el ID
            return;
        }

        // Filtramos sin importar acentos ni mayúsculas
        const buscado = _normalizarNombre(val);
        const filtered = conductoresGlobales.filter((c) =>
            _normalizarNombre(c.nombre).includes(buscado)
        );


        listContainer.style.display = "block";
        listContainer.innerHTML = "";

        if (filtered.length === 0) {
            // Si es el conductor ya guardado (aunque ya no esté en la lista) no se tocan sus vigencias
            if (!esPasajero && !input.dataset.conductorSeleccionado) actualizarDatosConductor(unidadNumero, "");
            listContainer.innerHTML = `<div class="autocomplete-item" style="color: red; cursor: default;">No encontrado</div>`;
        } else {
            filtered.forEach((c) => {
                const item = document.createElement("div");
                item.classList.add("autocomplete-item");
                item.innerHTML = c.nombre;

                item.addEventListener("mousedown", function (e) {
                    e.preventDefault();

                    if (validarPersonaDuplicada(input, c.nombre)) {
                        listContainer.innerHTML = "";
                        listContainer.style.display = "none";
                        input.value = "";
                        return;
                    }

                    // GUARDAMOS EL ID Y EL NOMBRE
                    input.value = c.nombre;
                    input.dataset.conductorId = c.id;
                    input.dataset.conductorSeleccionado = c.nombre;

                    listContainer.innerHTML = "";
                    listContainer.style.display = "none";
                    if (!esPasajero) {
                        setTimeout(() => {
                            actualizarDatosConductor(unidadNumero, c.nombre);
                            actualizarBotonReunionConvoy();
                            actualizarBotonEvaluacion();
                        }, 10);
                    }
                });
                listContainer.appendChild(item);
            });
        }
        positionList();
    };

    input.addEventListener("input", updateList);
    input.addEventListener("focus", () => {
        if (input.value.trim() !== "") updateList();
    });

    input.addEventListener("keydown", function (e) {
        let items = listContainer.getElementsByClassName("autocomplete-item");
        if (e.key === "ArrowDown") {
            currentFocus++;
            addActive(items);
        } else if (e.key === "ArrowUp") {
            currentFocus--;
            addActive(items);
        } else if (e.key === "Enter" || e.key === "Tab") {
            if (currentFocus > -1 && items) {
                e.preventDefault();
                const event = new MouseEvent("mousedown", {
                    bubbles: true,
                    cancelable: true,
                    view: window,
                });
                items[currentFocus].dispatchEvent(event);
            } else if (e.key === "Enter") {
                // El nombre solo se llena eligiéndolo: Enter marca el primero de la lista
                e.preventDefault();
                if (items.length && !items[0].textContent.includes("No encontrado")) {
                    currentFocus = 0;
                    addActive(items);
                }
            }
        }
    });

    input.addEventListener("blur", function () {
        const val = input.value.trim();
        const elegido = !!val && input.dataset.conductorSeleccionado === input.value;

        if (!val || elegido) {
            if (!esPasajero) {
                input.classList.remove("conductor-sin-validar");
                input.title = "";
            }
        } else if (esPasajero) {
            // Pasajero escrito sin elegirlo de la lista: se borra
            input.value = "";
            delete input.dataset.conductorId;
        } else {
            // Conductor escrito sin elegirlo: se deja lo tecleado en rojo para que lo elija de la lista
            delete input.dataset.conductorId;
            input.classList.add("conductor-sin-validar");
            input.title = "Elija el conductor de la lista";
        }

        setTimeout(() => {
            listContainer.style.display = "none";
            listContainer.innerHTML = "";
        }, 200);
    });

    function addActive(x) {
        if (!x?.length) return;
        removeActive(x);
        if (currentFocus >= x.length) currentFocus = 0;
        if (currentFocus < 0) currentFocus = x.length - 1;
        x[currentFocus].classList.add("selected");
        x[currentFocus].scrollIntoView({ block: "nearest" });
    }

    function removeActive(x) {
        for (let i = 0; i < x.length; i++) x[i].classList.remove("selected");
    }
}
function actualizarDatosConductor(unidadNumero, nombreConductor) {
    const inputVigenciaLic = document.getElementById(
        `vigencia-lic-${unidadNumero}`
    );
    const inputVigenciaMan = document.getElementById(
        `vigencia-man-${unidadNumero}`
    );
    const tipoVehiculoDiv = document.getElementById(
        `tipo-vehiculo-${unidadNumero}`
    );

    const esPesada =
        tipoVehiculoDiv?.textContent.includes("Pesada") ||
        tipoVehiculoDiv?.classList.contains("tipo-pesada") ||
        false;

    const labelLicenciaContainer = inputVigenciaLic?.closest(".hour-input-group");
    const labelLicenciaElement = labelLicenciaContainer?.querySelector("label");
    const labelCursoContainer = inputVigenciaMan?.closest(".hour-input-group");
    const labelCursoElement = labelCursoContainer?.querySelector("label");

    if (labelLicenciaElement) {
        if (esPesada) {
            labelLicenciaElement.innerHTML = `<i class="fas fa-id-card"></i> Vigencia Licencia Federal`;
            labelLicenciaElement.style.color = "#f08a1f";
        } else {
            labelLicenciaElement.innerHTML = `<i class="fas fa-id-card"></i> Vigencia Licencia`;
            labelLicenciaElement.style.color = "";
        }
    }

    if (labelCursoElement) {
        if (esPesada) {
            labelCursoElement.innerHTML = `<i class="fas fa-calendar-alt"></i> Vigencia Man. Def. Pesada`;
        } else {
            labelCursoElement.innerHTML = `<i class="fas fa-calendar-alt"></i> Vigencia Man. Def. Ligera`;
        }
        labelCursoElement.style.color = "";
    }

    limpiarInputsVigencia(inputVigenciaLic);
    limpiarInputsVigencia(inputVigenciaMan);

    if (!nombreConductor || !datosConductoresGlobales[nombreConductor]) {
        aplicarEstiloGris(inputVigenciaLic);
        aplicarEstiloGris(inputVigenciaMan);
        return;
    }

    const data = datosConductoresGlobales[nombreConductor];
    const validacion = validarDocumentacionConductor(data, esPesada);

    inputVigenciaLic.value = validacion.licencia.mensaje;
    aplicarEstiloPorValidacion(inputVigenciaLic, validacion.licencia.estilo);

    inputVigenciaMan.value = validacion.curso.mensaje;
    aplicarEstiloPorValidacion(inputVigenciaMan, validacion.curso.estilo);

    const problemasDocumentacion = [];
    if (
        validacion.licencia.estilo === "expired" ||
        validacion.licencia.estilo === "missing"
    ) {
        const tipoLic = esPesada ? "Licencia Federal" : "Licencia";
        const estadoTexto =
            validacion.licencia.estilo === "expired" ? "VENCIDA" : "NO REGISTRADA";
        problemasDocumentacion.push(`${tipoLic} (${estadoTexto})`);
    }

    if (
        validacion.curso.estilo === "expired" ||
        validacion.curso.estilo === "missing"
    ) {
        const tipoCurso = esPesada
            ? "Curso Man. Def. Pesada"
            : "Curso Man. Def. Ligera";
        const estadoTexto =
            validacion.curso.estilo === "expired" ? "VENCIDO" : "NO REGISTRADO";
        problemasDocumentacion.push(`${tipoCurso} (${estadoTexto})`);
    }

    if (problemasDocumentacion.length > 0) {
        const inputConductor = document.getElementById(`conductor-${unidadNumero}`);
        Swal.fire({
            title: "¡PROBLEMAS DE DOCUMENTACIÓN!",
            html: `
                <div style="text-align: left;">
                    El conductor <strong>${nombreConductor}</strong> no puede ser asignado.<br><br>
                    Se detectaron los siguientes problemas:
                    <ul style="color: #dc3545; font-weight: bold; margin-top: 10px; text-align: left;">
                        ${problemasDocumentacion
                    .map((prob) => `<li>${prob}</li>`)
                    .join("")}
                    </ul>
                    <br>
                    <i class="fas fa-ban"></i> <strong>ACCIÓN REQUERIDA:</strong><br>
                    Cambie de conductor o actualice sus documentos.
                </div>
            `,
            icon: "error",
            confirmButtonText: "Entendido",
            confirmButtonColor: "#dc3545",
            allowOutsideClick: false,
        }).then(() => {
            if (inputConductor) {
                inputConductor.value = "";
                delete inputConductor.dataset.conductorSeleccionado;
            }
            actualizarDatosConductor(unidadNumero, "");
            actualizarBotonReunionConvoy();
            actualizarBotonEvaluacion();
        });
    }
}

function limpiarInputsVigencia(input) {
    if (!input) return;
    input.value = "";
    input.style.backgroundColor = "";
    input.style.color = "";
    input.style.fontWeight = "normal";
    input.title = "";
}

// ====================================================================
// SELECTOR DE VEHÍCULOS
// ====================================================================
function inicializarSelectorVehiculo(unidadNumero) {
    const triggerId = `vehicle-trigger-${unidadNumero}`;
    const hiddenInputId = `vehicle-hidden-${unidadNumero}`;
    const listId = `vehicle-list-${unidadNumero}`;

    const trigger = document.getElementById(triggerId);
    const hiddenInput = document.getElementById(hiddenInputId);

    let listContainer = document.getElementById(listId);
    if (!listContainer) {
        listContainer = document.createElement("div");
        listContainer.id = listId;
        listContainer.className = "vehicle-dropdown-list";
        document.body.appendChild(listContainer);
    }

    const construirLista = () => {
        let htmlContent = "";
        if (vehiculosLigeros.length === 0 && vehiculosPesados.length === 0 && vehiculosParticulares.length === 0) {
            htmlContent = `<div style="padding:10px; color:red;">Cargando datos... o sin vehículos.</div>`;
        } else {
            if (vehiculosLigeros.length > 0) {
                htmlContent += `<div class="vehicle-group-title"><i class="fas fa-car"></i> Unidades Ligeras</div>`;
                vehiculosLigeros.forEach((v) => {
                    htmlContent += `<div class="vehicle-option" data-value="${v}">
                                        <i class="fas fa-car" style="color: #0056b3;"></i> ${v}
                                    </div>`;
                });
            }
            if (vehiculosPesados.length > 0) {
                htmlContent += `<div class="vehicle-group-title"><i class="fas fa-truck"></i> Unidades Pesadas</div>`;
                vehiculosPesados.forEach((v) => {
                    htmlContent += `<div class="vehicle-option" data-value="${v}">
                                        <i class="fas fa-truck" style="color: #f08a1f;"></i> ${v}
                                    </div>`;
                });
            }
            if (vehiculosParticulares.length > 0) {
                htmlContent += `<div class="vehicle-group-title vehicle-group-particular"><i class="fas fa-car-side"></i> Unidades Particulares</div>`;
                vehiculosParticulares.forEach((v) => {
                    htmlContent += `<div class="vehicle-option" data-value="${v}">
                                        <i class="fas fa-car-side" style="color: #0d9488;"></i> ${v}
                                    </div>`;
                });
            }
        }
        listContainer.innerHTML = htmlContent;
    };

    const positionDropdown = () => {
        if (!trigger || listContainer.style.display === "none") return;
        const rect = trigger.getBoundingClientRect();
        listContainer.style.width = rect.width + "px";
        listContainer.style.left = rect.left + "px";
        listContainer.style.top = rect.bottom + 5 + "px";
    };

    if (trigger) {
        trigger.onclick = (e) => {
            e.stopPropagation();
            document.querySelectorAll(".vehicle-dropdown-list").forEach((el) => {
                if (el.id !== listId) el.style.display = "none";
            });

            if (listContainer.style.display === "block") {
                listContainer.style.display = "none";
            } else {
                construirLista();
                listContainer.style.display = "block";
                positionDropdown();
            }
        };
    }

    listContainer.onclick = (e) => {
        e.stopPropagation();
        const option = e.target.closest(".vehicle-option");
        if (option) {
            const valor = option.dataset.value;
            const iconoElement = option.querySelector("i");
            const iconoHTML = iconoElement ? iconoElement.outerHTML : "";

            trigger.innerHTML = `<span>${iconoHTML} ${valor}</span>`;
            trigger.style.color = "#495057";
            trigger.style.fontWeight = "600";

            hiddenInput.value = valor;

            actualizarTipoVehiculoCustom(unidadNumero, valor);
            actualizarBotonReunionConvoy();

            listContainer.style.display = "none";
        }
    };

    document.addEventListener("click", (e) => {
        if (
            trigger &&
            listContainer &&
            !trigger.contains(e.target) &&
            !listContainer.contains(e.target)
        ) {
            listContainer.style.display = "none";
        }
    });

    window.addEventListener(
        "scroll",
        () => {
            if (listContainer.style.display === "block") positionDropdown();
        },
        true
    );

    window.addEventListener("resize", () => {
        if (listContainer.style.display === "block") positionDropdown();
    });
}

function actualizarTipoVehiculoCustom(unidadNumero, valorVehiculo) {
    const labelTipo = document.getElementById(`tipo-vehiculo-${unidadNumero}`);
    const inputVigenciaLic = document.getElementById(
        `vigencia-lic-${unidadNumero}`
    );

    if (!labelTipo) return;

    const tipo = clasificacionVehiculos[valorVehiculo] || "";
    const esPesada = tipo === "Pesada";

    labelTipo.textContent = tipo ? `Unidad ${tipo}` : "";
    labelTipo.className = "tipo-vehiculo-text";

    if (tipo.toLowerCase().includes("ligera")) {
        labelTipo.classList.add("tipo-ligera");
    } else if (tipo.toLowerCase().includes("pesada")) {
        labelTipo.classList.add("tipo-pesada");
    } else if (tipo.toLowerCase().includes("particular")) {
        labelTipo.classList.add("tipo-particular");
    }

    const containerLicencia = inputVigenciaLic?.closest(".hour-input-group");
    const labelLicencia = containerLicencia?.querySelector("label");

    if (labelLicencia) {
        if (esPesada) {
            labelLicencia.innerHTML = `<i class="fas fa-id-card"></i> Vigencia Licencia Federal`;
            labelLicencia.style.color = "#f08a1f";
        } else {
            labelLicencia.innerHTML = `<i class="fas fa-id-card"></i> Vigencia Licencia`;
            labelLicencia.style.color = "";
        }
    }

    const inputConductor = document.getElementById(`conductor-${unidadNumero}`);
    const conductorLista = conductorValidado(unidadNumero) ? buscarConductorExacto(inputConductor.value) : null;
    if (conductorLista) {
        actualizarDatosConductor(unidadNumero, conductorLista.nombre);
    }
}

// ====================================================================
// GESTIÓN DE PASAJEROS Y CONDUCTOR 2
// ====================================================================
function agregarPasajero(unidadNumero) {
    const container = document.getElementById(`pasajeros-unidad-${unidadNumero}`);
    if (!container) return;

    const currentPasajeros = container.querySelectorAll(
        ".pasajero-input-group"
    ).length;
    if (currentPasajeros >= MAX_PASAJEROS) {
        Swal.fire(
            "Límite",
            `Solo se permiten ${MAX_PASAJEROS} pasajeros.`,
            "warning"
        );
        return;
    }

    const index = currentPasajeros + 1;
    const div = document.createElement("div");
    div.classList.add("pasajero-input-group");
    div.dataset.index = index;
    div.id = `fila-p-${unidadNumero}-${index}`;
    div.dataset.alcoholPct = "0.0";
    div.dataset.dormir = "";
    div.dataset.levantar = "";
    div.dataset.presionValor = "";
    div.dataset.medicamento = "";
    div.dataset.medicamentoNombre = "";
    div.dataset.esPrincipal = "false";

    const botonEliminarHTML =
        index === 1
            ? `<button type="button" class="btn-remove-pasajero" style="margin-left: 5px; opacity: 0.3; pointer-events: none;" title="El primer pasajero no se puede eliminar">
               <i class="fas fa-trash"></i>
           </button>`
            : `<button type="button" class="btn-remove-pasajero" onclick="eliminarPasajero(${unidadNumero}, ${index})" style="margin-left: 5px;" title="Eliminar pasajero">
               <i class="fas fa-trash"></i>
           </button>`;

    div.innerHTML = `
        <div class="pasajero-nombre-container input-wrapper" style="flex-grow: 1;">
            <i class="fa-solid fa-people-arrows field-icon pasajero"
                id="p-icon-${unidadNumero}-${index}"
                title="Clic para asignar como Segundo Conductor"
                onclick="gestionarRolPasajero(${unidadNumero}, ${index})"></i>
            <input type="text" class="table-input has-icon"
                name="unidad[${unidadNumero}][pasajeros][p${index}][nombre]"
                id="p-nombre-${unidadNumero}-${index}"
                placeholder="Pasajero ${index}" autocomplete="off">
            <i class="fas fa-star badge-principal" id="p-badge-${unidadNumero}-${index}" style="display:none; position: absolute; right: 5px; top: 10px;"></i>
            <div class="autocomplete-list" id="p-autocomplete-${unidadNumero}-${index}"></div>
        </div>
        ${botonEliminarHTML}
    `;

    container.appendChild(div);
    inicializarAutocompleteConductor(unidadNumero, true, index);
    actualizarBotonesPasajeros(unidadNumero);

    const btnAddPasajero = document.getElementById(
        `btn-add-pasajero-${unidadNumero}`
    );
    if (btnAddPasajero && currentPasajeros + 1 >= MAX_PASAJEROS) {
        btnAddPasajero.disabled = true;
    }
}

function eliminarPasajero(unidadNumero, pasajeroIndex) {
    if (pasajeroIndex === 1) {
        Swal.fire({
            title: "Acción No Permitida",
            text: "El primer pasajero no puede ser eliminado.",
            icon: "error",
            confirmButtonColor: "#0056b3",
        });
        return;
    }

    const fila = document.getElementById(
        `fila-p-${unidadNumero}-${pasajeroIndex}`
    );
    if (fila?.dataset.esPrincipal === "true") {
        Swal.fire({
            title: "Acción No Permitida",
            text: "No puedes eliminar al Conductor Principal de la lista.",
            icon: "error",
        });
        return;
    }

    const container = document.getElementById(`pasajeros-unidad-${unidadNumero}`);
    if (container?.querySelectorAll(".pasajero-input-group").length <= 1) return;

    if (fila) fila.remove();

    const remainingPasajeros = container.querySelectorAll(
        ".pasajero-input-group"
    );
    remainingPasajeros.forEach((group, idx) => {
        const newIndex = idx + 1;
        const input = group.querySelector("input");
        const removeBtn = group.querySelector(".btn-remove-pasajero");

        group.id = `fila-p-${unidadNumero}-${newIndex}`;
        group.dataset.index = newIndex;

        if (input) {
            input.id = `p-nombre-${unidadNumero}-${newIndex}`;
            input.placeholder = `Pasajero ${newIndex}`;
            input.setAttribute(
                "name",
                `unidad[${unidadNumero}][pasajeros][p${newIndex}][nombre]`
            );
        }

        if (removeBtn) {
            if (newIndex === 1) {
                removeBtn.style.opacity = "0.3";
                removeBtn.style.pointerEvents = "none";
                removeBtn.removeAttribute("onclick");
                removeBtn.title = "El primer pasajero no se puede eliminar";
            } else {
                removeBtn.style.opacity = "1";
                removeBtn.style.pointerEvents = "auto";
                removeBtn.setAttribute(
                    "onclick",
                    `eliminarPasajero(${unidadNumero}, ${newIndex})`
                );
                removeBtn.title = "Eliminar pasajero";
            }
        }

        const icon = group.querySelector(".field-icon");
        if (icon) {
            icon.id = `p-icon-${unidadNumero}-${newIndex}`;
            icon.setAttribute(
                "onclick",
                `gestionarRolPasajero(${unidadNumero}, ${newIndex})`
            );
        }
        const badge = group.querySelector(".badge-principal");
        if (badge) badge.id = `p-badge-${unidadNumero}-${newIndex}`;
        const autocomplete = group.querySelector(".autocomplete-list");
        if (autocomplete)
            autocomplete.id = `p-autocomplete-${unidadNumero}-${newIndex}`;

        inicializarAutocompleteConductor(unidadNumero, true, newIndex);
    });

    if (remainingPasajeros.length < MAX_PASAJEROS) {
        const btnAdd = document.getElementById(`btn-add-pasajero-${unidadNumero}`);
        if (btnAdd) btnAdd.disabled = false;
    }

    actualizarBotonVerConductor2(unidadNumero);
}

function gestionarRolPasajero(unidad, index) {
    const fila = document.getElementById(`fila-p-${unidad}-${index}`);
    if (!fila) return;

    const nombre = document.getElementById(`p-nombre-${unidad}-${index}`)?.value;
    if (!nombre) {
        Swal.fire(
            "Falta Nombre",
            "Escriba el nombre del pasajero antes de asignarle un rol.",
            "info"
        );
        return;
    }

    if (fila.classList.contains("es-relevo")) {
        Swal.fire({
            title: "¿Quitar asignación de Conductor?",
            text: `¿Desea que ${nombre} deje de ser Conductor? Sus datos serán borrados.`,
            icon: "question",
            showCancelButton: true,
            confirmButtonText: "Sí, degradar a Pasajero",
            cancelButtonText: "Cancelar",
            confirmButtonColor: "#d33",
        }).then((result) => {
            if (result.isConfirmed) {
                fila.dataset.alcoholPct = "0.0";
                fila.dataset.dormir = "";
                fila.dataset.levantar = "";
                fila.dataset.presionValor = "";
                fila.dataset.medicamento = "";
                fila.dataset.medicamentoNombre = "";
                fila.dataset.vigenciaLic = "";
                fila.dataset.vigenciaMan = "";
                fila.dataset.hrsDormidas = "";
                fila.dataset.hrDespierto = "";
                fila.dataset.duracionViaje = "";
                fila.dataset.totalHrs = "";
                actualizarIconoPasajero(fila, index, unidad);
                actualizarBotonVerConductor2(unidad);
                Swal.fire("Actualizado", "El usuario ahora es Pasajero.", "success");
            }
        });
        return;
    }

    const container = document.getElementById(`pasajeros-unidad-${unidad}`);
    if (container) {
        const relevosExistentes = container.querySelectorAll(".es-relevo").length;
        if (relevosExistentes >= 1) {
            Swal.fire({
                title: "Límite de Conductores Alcanzado",
                html: `Ya existe un Segundo Conductor asignado.<br>Solo se permiten 2 conductores por unidad.`,
                icon: "warning",
                confirmButtonColor: "#f08a1f",
            });
            return;
        }
    }

    const tipoVehiculoDiv = document.getElementById(`tipo-vehiculo-${unidad}`);
    const esPesada =
        tipoVehiculoDiv?.textContent.includes("Pesada") ||
        tipoVehiculoDiv?.classList.contains("tipo-pesada") ||
        false;

    const horaInicioViaje = document.getElementById("horaInicioViaje")?.value;
    const horaFinViaje = document.getElementById("horaFinViaje")?.value;
    const duracionViajeStr = calcularDiferenciaHoras(
        horaInicioViaje,
        horaFinViaje
    );

    const labelLicenciaModal = esPesada
        ? "Licencia Federal"
        : "Vigencia Licencia";
    const labelCursoModal = esPesada
        ? "Man. Defensivo (Pesada)"
        : "Man. Defensivo (Ligera)";

    // ✨ Ahora se usa un modal HTML propio (#modalRelevo) en lugar de un SweetAlert
    abrirModalRelevo({
        unidad,
        index,
        nombre,
        esPesada,
        horaInicioViaje,
        duracionViajeStr,
        soloLectura: false,
    });
}

// ====================================================================
// 👥 MODAL DE SEGUNDO CONDUCTOR (RELEVO) — HTML propio
//   - Modo asignar: captura los datos y los guarda en el dataset de la fila
//   - Modo ver: muestra los datos guardados sin poder editarlos
// ====================================================================
let relevoContexto = null;

function _relevoEl(id) {
    return document.getElementById(id);
}

function abrirModalRelevo(ctx) {
    const modal = _relevoEl("modalRelevo");
    if (!modal) return;
    relevoContexto = ctx;

    const fila = document.getElementById(`fila-p-${ctx.unidad}-${ctx.index}`);
    const datos = ctx.soloLectura && fila ? fila.dataset : {};

    // Encabezado
    _relevoEl("relevoTitulo").textContent = ctx.soloLectura
        ? "Segundo Conductor"
        : "Asignar Segundo Conductor";
    _relevoEl("relevoNombre").textContent = ctx.nombre || "—";
    _relevoEl("relevoUnidad").textContent = `Unidad ${ctx.unidad} · ${ctx.esPesada ? "Pesada" : "Ligera"}`;
    _relevoEl("relevoLabelLic").textContent = ctx.esPesada ? "Licencia Federal" : "Vigencia Licencia";
    _relevoEl("relevoLabelMan").textContent = ctx.esPesada
        ? "Man. Defensivo (Pesada)"
        : "Man. Defensivo (Ligera)";

    // Limpiar mensaje de error
    const alerta = _relevoEl("relevoError");
    alerta.style.display = "none";
    alerta.innerHTML = "";

    // Valores
    _relevoEl("rel-alcohol").value = datos.alcoholPct || "0.0";
    _relevoEl("rel-presion").value = datos.presionValor || "";
    _relevoEl("rel-medicamento").value = datos.medicamento || "";
    _relevoEl("rel-medicamento-nombre").value = datos.medicamentoNombre || "";
    _relevoEl("rel-dormir").value = datos.dormir || "";
    _relevoEl("rel-levantar").value = datos.levantar || "";
    _relevoEl("rel-hrs-dormidas").value = datos.hrsDormidas || "0:00";
    _relevoEl("rel-hr-despierto").value = datos.hrDespierto || "0:00";
    _relevoEl("rel-duracion").value = datos.duracionViaje || ctx.duracionViajeStr || "0:00";
    _relevoEl("rel-total").value = datos.totalHrs || "0:00";
    _toggleRelevoMedicamento();

    // Documentación
    const licInput = _relevoEl("rel-vigencia-lic");
    const manInput = _relevoEl("rel-vigencia-man");
    licInput.removeAttribute("style");
    manInput.removeAttribute("style");

    if (ctx.soloLectura) {
        licInput.value = datos.vigenciaLic || "No registrada";
        manInput.value = datos.vigenciaMan || "No registrada";
        _relevoEl("rel-lic-status").value = "ok";
        _relevoEl("rel-man-status").value = "ok";
    } else {
        const data = datosConductoresGlobales[ctx.nombre];
        if (data) {
            const validacion = validarDocumentacionConductor(data, ctx.esPesada);
            licInput.value = validacion.licencia.mensaje;
            _relevoEl("rel-lic-status").value = validacion.licencia.estilo;
            aplicarEstiloPorValidacion(licInput, validacion.licencia.estilo);
            manInput.value = validacion.curso.mensaje;
            _relevoEl("rel-man-status").value = validacion.curso.estilo;
            aplicarEstiloPorValidacion(manInput, validacion.curso.estilo);
        } else {
            licInput.value = "Conductor no encontrado";
            manInput.value = "Conductor no encontrado";
            aplicarEstiloGris(licInput);
            aplicarEstiloGris(manInput);
            _relevoEl("rel-lic-status").value = "missing";
            _relevoEl("rel-man-status").value = "missing";
        }
    }

    // Relojes 24 h (en modo ver el campo está deshabilitado y el selector no abre)
    ["rel-dormir", "rel-levantar"].forEach((id) => iniciarHora24(_relevoEl(id)));

    // Bloqueo en modo ver
    modal.querySelectorAll(".relevo-editable").forEach((el) => {
        el.disabled = !!ctx.soloLectura;
    });
    _relevoEl("btnGuardarRelevo").style.display = ctx.soloLectura ? "none" : "";
    _relevoEl("btnCancelarRelevo").innerHTML = ctx.soloLectura
        ? '<i class="fas fa-times"></i> Cerrar'
        : '<i class="fas fa-times"></i> Cancelar';
    modal.classList.toggle("relevo-solo-lectura", !!ctx.soloLectura);

    if (!ctx.soloLectura) _actualizarHorasRelevo();
    else _pintarTotalRelevo(stringHoraAMinutos(_relevoEl("rel-total").value));

    modal.classList.add("active");
    const cuerpo = modal.querySelector(".modal-inspeccion-body");
    if (cuerpo) cuerpo.scrollTop = 0;
}

function cerrarModalRelevo() {
    const modal = _relevoEl("modalRelevo");
    if (modal) modal.classList.remove("active");
    relevoContexto = null;
}

function _toggleRelevoMedicamento() {
    const sel = _relevoEl("rel-medicamento");
    const cont = _relevoEl("rel-medicamento-detalle");
    if (!sel || !cont) return;
    const si = sel.value === "si";
    cont.style.display = si ? "" : "none";
    if (!si && !(relevoContexto && relevoContexto.soloLectura)) {
        _relevoEl("rel-medicamento-nombre").value = "";
    }
}

function _pintarTotalRelevo(totalMinutos) {
    const total = _relevoEl("rel-total");
    const aviso = _relevoEl("rel-aviso");
    const excede = totalMinutos >= 960; // 16 horas
    total.classList.toggle("relevo-excede", excede);
    total.dataset.excede = excede ? "true" : "false";
    aviso.style.display = excede ? "flex" : "none";
}

function _actualizarHorasRelevo() {
    if (!relevoContexto) return;
    const dormir = _relevoEl("rel-dormir").value;
    const levantar = _relevoEl("rel-levantar").value;
    const horaInicioViaje = relevoContexto.horaInicioViaje;

    const minDormir = parseTimeForCalculation(dormir);
    let minLevantar = parseTimeForCalculation(levantar);

    if (minDormir !== null && minLevantar !== null) {
        if (minLevantar <= minDormir) minLevantar += 24 * 60;
        _relevoEl("rel-hrs-dormidas").value = minutosAStringHora(minLevantar - minDormir);
    } else {
        _relevoEl("rel-hrs-dormidas").value = "0:00";
    }

    const minDesperto = parseTimeForCalculation(levantar);
    const minInicio = parseTimeForCalculation(horaInicioViaje);
    if (minDesperto !== null && minInicio !== null) {
        let diferencia = minInicio - minDesperto;
        if (diferencia < 0) diferencia += 24 * 60;
        _relevoEl("rel-hr-despierto").value = minutosAStringHora(diferencia);
    } else {
        _relevoEl("rel-hr-despierto").value = "0:00";
    }

    const totalMinutos =
        stringHoraAMinutos(_relevoEl("rel-hr-despierto").value) +
        stringHoraAMinutos(_relevoEl("rel-duracion").value);
    _relevoEl("rel-total").value = minutosAStringHora(totalMinutos);
    _pintarTotalRelevo(totalMinutos);
}

function _errorRelevo(mensaje) {
    const alerta = _relevoEl("relevoError");
    alerta.innerHTML = `<i class="fas fa-exclamation-circle"></i><div>${mensaje}</div>`;
    alerta.style.display = "flex";
    const cuerpo = _relevoEl("modalRelevo").querySelector(".modal-inspeccion-body");
    if (cuerpo) cuerpo.scrollTo({ top: 0, behavior: "smooth" });
}

function guardarRelevo() {
    const ctx = relevoContexto;
    if (!ctx || ctx.soloLectura) return;

    const alcoholPct = _relevoEl("rel-alcohol").value;
    const dormir = _relevoEl("rel-dormir").value;
    const levantar = _relevoEl("rel-levantar").value;
    const medicamento = _relevoEl("rel-medicamento").value;
    const medicamentoNombre = _relevoEl("rel-medicamento-nombre").value.trim();

    if (!alcoholPct) return _errorRelevo("Ingrese el porcentaje de alcoholimetría.");
    if (parseFloat(alcoholPct) > 0.4) return _errorRelevo("Alcoholimetría no apta (mayor a 0.4%).");
    if (!dormir || !levantar) return _errorRelevo("Complete la hora en que durmió y la hora en que despertó.");
    if (!Hora24.esValida(dormir) || !Hora24.esValida(levantar))
        return _errorRelevo("Las horas deben tener formato 24 h válido (00:00 a 23:59).");
    if (!medicamento) return _errorRelevo("Indique si toma medicamento.");
    if (medicamento === "si" && !medicamentoNombre)
        return _errorRelevo("Especifique el nombre del medicamento.");

    const licStatus = _relevoEl("rel-lic-status").value;
    const manStatus = _relevoEl("rel-man-status").value;
    const erroresDocs = [];
    if (licStatus === "expired" || licStatus === "missing") {
        erroresDocs.push(
            `${ctx.esPesada ? "Licencia Federal" : "Licencia"} (${licStatus === "expired" ? "VENCIDA" : "NO REGISTRADA"})`
        );
    }
    if (manStatus === "expired" || manStatus === "missing") {
        erroresDocs.push(
            `${ctx.esPesada ? "Curso Man. Def. Pesada" : "Curso Man. Def. Ligera"} (${manStatus === "expired" ? "VENCIDO" : "NO REGISTRADO"})`
        );
    }
    if (erroresDocs.length > 0) {
        return _errorRelevo(`<strong>No se puede asignar:</strong><br>• ${erroresDocs.join("<br>• ")}`);
    }

    const fila = document.getElementById(`fila-p-${ctx.unidad}-${ctx.index}`);
    if (!fila) return cerrarModalRelevo();

    Object.assign(fila.dataset, {
        alcoholPct,
        dormir,
        levantar,
        presionValor: _relevoEl("rel-presion").value,
        medicamento,
        medicamentoNombre,
        vigenciaLic: _relevoEl("rel-vigencia-lic").value,
        vigenciaMan: _relevoEl("rel-vigencia-man").value,
        hrsDormidas: _relevoEl("rel-hrs-dormidas").value,
        hrDespierto: _relevoEl("rel-hr-despierto").value,
        duracionViaje: _relevoEl("rel-duracion").value,
        totalHrs: _relevoEl("rel-total").value,
    });

    actualizarIconoPasajero(fila, ctx.index, ctx.unidad);
    actualizarBotonVerConductor2(ctx.unidad);
    cerrarModalRelevo();

    Swal.fire({
        toast: true,
        position: "top-end",
        icon: "success",
        title: "Segundo Conductor asignado correctamente",
        showConfirmButton: false,
        timer: 3000,
    });
}

// Eventos del modal de relevo (se registran una sola vez)
document.addEventListener("DOMContentLoaded", () => {
    _relevoEl("rel-medicamento")?.addEventListener("change", _toggleRelevoMedicamento);
    _relevoEl("rel-dormir")?.addEventListener("change", _actualizarHorasRelevo);
    _relevoEl("rel-levantar")?.addEventListener("change", _actualizarHorasRelevo);
});

function mostrarInfoConductor2(unidadNumero) {
    const container = document.getElementById(`pasajeros-unidad-${unidadNumero}`);
    const filaRelevo = container?.querySelector(".pasajero-input-group.es-relevo");

    if (!filaRelevo) {
        Swal.fire({
            title: "No hay Segundo Conductor",
            text: "No se ha asignado un Segundo Conductor para esta unidad.",
            icon: "info",
            confirmButtonColor: "#f08a1f",
        });
        return;
    }

    const tipoVehiculoDiv = document.getElementById(`tipo-vehiculo-${unidadNumero}`);
    const esPesada =
        tipoVehiculoDiv?.textContent.includes("Pesada") ||
        tipoVehiculoDiv?.classList.contains("tipo-pesada") ||
        false;
    const pIdx = filaRelevo.dataset.index;

    abrirModalRelevo({
        unidad: unidadNumero,
        index: pIdx,
        nombre: document.getElementById(`p-nombre-${unidadNumero}-${pIdx}`)?.value || "",
        esPesada,
        horaInicioViaje: document.getElementById("horaInicioViaje")?.value,
        duracionViajeStr: filaRelevo.dataset.duracionViaje || "0:00",
        soloLectura: true,
    });
}

function actualizarBotonVerConductor2(unidadNumero) {
    const filaUnidad = document.getElementById(`unidad-${unidadNumero}`);
    if (!filaUnidad) return;

    const btnVer = filaUnidad.querySelector(".btn-ver-conductor2");
    if (!btnVer) return;

    const container = document.getElementById(`pasajeros-unidad-${unidadNumero}`);
    const hayRelevo = container?.querySelector(".es-relevo");

    btnVer.style.display = hayRelevo ? "inline-flex" : "none";
}

function actualizarIconoPasajero(fila, index, unidad) {
    const icon = document.getElementById(`p-icon-${unidad}-${index}`);
    const badgeStar = document.getElementById(`p-badge-${unidad}-${index}`);

    if (fila.dataset.alcoholPct && fila.dataset.dormir) {
        if (icon) {
            icon.className = "fa-solid fa-truck-front field-icon relevo";
            icon.title = "Conductor Relevo (Clic para ver/quitar)";
        }
        fila.classList.add("es-relevo");
    } else {
        if (icon) {
            // ¡AQUÍ ESTÁ EL CAMBIO! Se restaura con fa-people-arrows
            icon.className = "fa-solid fa-people-arrows field-icon pasajero";
            icon.title = "Clic para ascender a Segundo Conductor (Relevo)";
        }
        fila.classList.remove("es-relevo");
    }

    if (badgeStar) {
        badgeStar.style.display =
            fila.dataset.esPrincipal === "true" ? "inline-block" : "none";
        if (fila.dataset.esPrincipal === "true")
            badgeStar.title = "Conductor Principal (Descansando)";
    }
}

function actualizarBotonesPasajeros(unidadNumero) {
    const container = document.getElementById(`pasajeros-unidad-${unidadNumero}`);
    if (!container) return;

    const grupos = container.querySelectorAll(".pasajero-input-group");
    grupos.forEach((grupo, index) => {
        const btn = grupo.querySelector(".btn-remove-pasajero");
        if (!btn) return;

        if (index === 0) {
            btn.style.opacity = "0.3";
            btn.style.pointerEvents = "none";
        } else {
            btn.style.opacity = "1";
            btn.style.pointerEvents = "auto";
        }
    });
}

// ====================================================================
// MODALES DE INSPECCIÓN
// ====================================================================
function abrirInspeccion(unidadNumero) {
    const inputConductor = document.getElementById(`conductor-${unidadNumero}`);
    const nombreConductor = inputConductor ? inputConductor.value.trim() : "";

    if (!nombreConductor) {
        Swal.fire({
            title: "Falta Conductor",
            text: "Por favor, seleccione el Conductor de la unidad antes de realizar la inspección.",
            icon: "warning",
            confirmButtonColor: "#0056b3",
        });
        if (inputConductor) inputConductor.focus();
        return;
    }

    if (!conductorValidado(unidadNumero)) {
        Swal.fire({
            title: "Verifique el Conductor",
            html: `El conductor se debe <strong>elegir de la lista</strong>.<br>Escriba parte del nombre y selecciónelo antes de realizar la inspección.`,
            icon: "warning",
            confirmButtonColor: "#0056b3",
        }).then(() => inputConductor?.focus());
        return;
    }

    const hiddenInput = document.getElementById(`vehicle-hidden-${unidadNumero}`);
    const vehiculo = hiddenInput?.value || "";

    if (!vehiculo?.trim()) {
        Swal.fire({
            title: "Seleccione un vehículo",
            text: "Primero seleccione un vehículo para saber qué tipo de inspección realizar.",
            icon: "warning",
            confirmButtonColor: "#0056b3",
        });
        return;
    }

    const tipo = _tipoInspeccionDe(clasificacionVehiculos[vehiculo]);
    if (tipo === "Ligera") {
        gestionarModalInspeccionLigera(true, unidadNumero);
    } else if (tipo === "Pesada") {
        gestionarModalInspeccionPesada(true, unidadNumero);
    } else {
        Swal.fire({
            title: "Tipo de vehículo no reconocido",
            text: "El vehículo seleccionado no está clasificado como ligero, pesado o particular.",
            icon: "warning",
            confirmButtonColor: "#0056b3",
        });
    }
}

function configurarEventosAnomalias() {
    const radiosLigera = document.getElementsByName("anomalias_ligera");
    radiosLigera.forEach((radio) => {
        radio.addEventListener("change", function () {
            const container = document.getElementById("evidenceContainerLigera");
            if (this.value === "si") {
                container.style.display = "block";
            } else {
                container.style.display = "none";
            }
        });
    });

    const radiosPesada = document.getElementsByName("anomalias_pesada");
    radiosPesada.forEach((radio) => {
        radio.addEventListener("change", function () {
            const container = document.getElementById("evidenceContainerPesada");
            if (this.value === "si") {
                container.style.display = "block";
            } else {
                container.style.display = "none";
            }
        });
    });
}

// ====================================================================
// FORMATEO DE KILOMETRAJE CON COMAS
// ====================================================================
function formatearKilometraje(input) {
    // 1. Quitar cualquier cosa que no sea un número (letras, símbolos, o comas previas)
    let valorLimpio = input.value.replace(/\D/g, "");

    // 2. Si está vacío, no hacer nada
    if (valorLimpio === "") {
        input.value = "";
        return;
    }

    // 3. Formatear con comas para los miles
    input.value = parseInt(valorLimpio, 10).toLocaleString("en-US");
}

// ====================================================================
// FUNCIÓN PARA CONVERTIR FOTOS A BASE64
// ====================================================================
// ====================================================================
// 📷 COMPRESIÓN DE FOTOS ANTES DE ENVIAR
// Evita el error "The POST data is too large": una foto de celular
// (3–8 MB) queda en ~200–400 KB, suficiente para evidencia.
// ====================================================================
const FOTO_MAX_LADO = 1600; // px del lado más largo
const FOTO_CALIDAD = 0.72; // calidad JPEG (0 a 1)

function _leerComoDataURL(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve(reader.result);
        reader.onerror = (error) => reject(error);
    });
}

function _comprimirImagen(file) {
    return new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const img = new Image();

        img.onload = () => {
            try {
                let { naturalWidth: ancho, naturalHeight: alto } = img;
                const escala = Math.min(1, FOTO_MAX_LADO / Math.max(ancho, alto));
                ancho = Math.round(ancho * escala);
                alto = Math.round(alto * escala);

                const canvas = document.createElement("canvas");
                canvas.width = ancho;
                canvas.height = alto;
                const ctx = canvas.getContext("2d");
                // Fondo blanco por si la imagen es PNG con transparencia
                ctx.fillStyle = "#ffffff";
                ctx.fillRect(0, 0, ancho, alto);
                ctx.drawImage(img, 0, 0, ancho, alto);

                resolve(canvas.toDataURL("image/jpeg", FOTO_CALIDAD));
            } catch (e) {
                reject(e);
            } finally {
                URL.revokeObjectURL(url);
            }
        };

        img.onerror = (e) => {
            URL.revokeObjectURL(url);
            reject(e);
        };

        img.src = url;
    });
}

async function convertirArchivoABase64(file) {
    // Solo se comprimen imágenes; los PDF se mandan tal cual
    if (file && file.type && file.type.startsWith("image/")) {
        try {
            return await _comprimirImagen(file);
        } catch (e) {
            console.warn("No se pudo comprimir la imagen, se envía original:", e);
        }
    }
    return _leerComoDataURL(file);
}

// ====================================================================
// FUNCIÓN PARA OBTENER LA ÚLTIMA FECHA DE INSPECCIÓN DESDE LA BD
// ====================================================================
async function cargarFechaUltimaInspeccion(
    numeroEconomico,
    tipo,
    fechaHistorica = null
) {
    const headerElement = document.getElementById(
        tipo === "ligera"
            ? "headerUltimaInspeccionLigera"
            : "headerUltimaInspeccionPesada"
    );

    if (!headerElement) return;

    // Estado de carga mientras busca
    headerElement.textContent = "Buscando...";
    headerElement.style.color = "#f08a1f"; // Color de advertencia mientras carga

    if (!numeroEconomico) {
        headerElement.textContent = "--/--/----";
        headerElement.style.color = "";
        return;
    }

    // Determinar la fecha de contexto para buscar hacia atrás.
    // Si pasamos una fecha histórica (modo lectura), usamos esa.
    // De lo contrario, usamos la fecha de hoy.
    let fechaISO = "";
    if (fechaHistorica) {
        // La fecha histórica viene en formato ISO directo de la BD (ej. 2026-02-24T10:30:00.000000Z)
        fechaISO = fechaHistorica;
    } else {
        // Si es un viaje nuevo, tomamos la fecha actual del formulario y la convertimos
        const fechaContexto =
            document.getElementById("fechaSolicitudHidden")?.value || "";
        fechaISO = convertirFechaParaMySQL(fechaContexto);
    }

    try {
        // Enviamos la fecha como parámetro de consulta
        const response = await fetch(
            `/qhse/management/journeys/last-inspection/${encodeURIComponent(
                numeroEconomico
            )}?context_date=${encodeURIComponent(fechaISO)}`
        );
        const result = await response.json();

        if (result.success && result.date) {
            headerElement.textContent = result.date;
            headerElement.style.color = "#f08a1f"; // Naranja para resaltar
        } else {
            headerElement.textContent = "Primera vez"; // O puedes poner "Sin registros"
            headerElement.style.color = "#6c757d"; // Gris
        }
    } catch (error) {
        console.error("Error al obtener última inspección:", error);
        headerElement.textContent = "--/--/----";
        headerElement.style.color = "";
    }
}

function gestionarModalInspeccionLigera(
    abrir,
    unidadNumero = null,
    guardadoExitoso = false
) {
    const modal = document.getElementById("modalInspeccionLigera");

    if (abrir && unidadNumero !== null) {
        unidadEnInspeccion = unidadNumero;
        tipoVehiculoInspeccion = "ligera";

        const savedData = datosInspeccionLigera[unidadNumero] || {};
        if (savedData.fotos_originales) {
            fotosSubidas.ligera = [...savedData.fotos_originales];
        } else {
            fotosSubidas.ligera = [];
        }
        actualizarVistaPrevia("ligera");

        const inputConductorPrincipal = document.getElementById(
            `conductor-${unidadNumero}`
        );
        const nombreConductor = inputConductorPrincipal
            ? inputConductorPrincipal.value
            : "";

        const hiddenInput = document.getElementById(
            `vehicle-hidden-${unidadNumero}`
        );
        const numeroEconomico = hiddenInput?.value || "";

        // =========================================================
        // LÓGICA CONDICIONAL DE FECHAS: MODO LECTURA VS MODO EDICIÓN
        // =========================================================
        const spanFechaInspeccion = document.getElementById(
            "fechaActualInspeccionLigera"
        );

        if (modoLectura) {
            // MODO LECTURA: Mostrar la fecha en que se creó la inspección actual
            if (savedData.created_at) {
                const fechaCreacionFmt = formatearFechaDMA(savedData.created_at);
                if (spanFechaInspeccion) {
                    spanFechaInspeccion.textContent = fechaCreacionFmt;
                }
                // ¡NUEVO! Pasamos la fecha exacta de creación para buscar hacia atrás
                cargarFechaUltimaInspeccion(
                    numeroEconomico,
                    "ligera",
                    savedData.created_at
                );
            } else {
                if (spanFechaInspeccion) spanFechaInspeccion.textContent = "Sin fecha";
                cargarFechaUltimaInspeccion(numeroEconomico, "ligera");
            }
        } else {
            // MODO EDICIÓN: Restauramos la fecha de la inspección actual a "hoy"
            if (spanFechaInspeccion) {
                const hoy = new Date();
                spanFechaInspeccion.textContent = `${String(hoy.getDate()).padStart(
                    2,
                    "0"
                )}/${String(hoy.getMonth() + 1).padStart(2, "0")}/${hoy.getFullYear()}`;
            }
            // Buscamos hacia atrás desde hoy
            cargarFechaUltimaInspeccion(numeroEconomico, "ligera");
        }
        // =========================================================
        const nombreMostrar = numeroEconomico || "Unidad " + unidadNumero;
        let marca = "";
        let propiedad = "";

        if (numeroEconomico && detallesVehiculos[numeroEconomico]) {
            marca = detallesVehiculos[numeroEconomico].marca || "Sin Marca";
            propiedad = detallesVehiculos[numeroEconomico].propiedad || "Desconocido";
        }

        document.getElementById("inputNombreConductorLigera").value =
            nombreConductor;
        document.getElementById("inputNoEconomicoLigera").value = nombreMostrar;
        document.getElementById("inputMarcaLigera").value = marca;
        document.getElementById("inputVesRentadaLigera").value = propiedad;
        document.getElementById("inspeccionUnidadIndexLigera").value = unidadNumero;

        const allRadios = modal.querySelectorAll('input[type="radio"]');
        allRadios.forEach((r) => (r.checked = false));

        const inputKm = document.querySelector(
            '#modalInspeccionLigera input[name="kilometraje"]'
        );
        if (inputKm) {
            inputKm.value = savedData.kilometraje || "";
            // NUEVO: Forzar el formateo inmediatamente después de asignar el valor
            formatearKilometraje(inputKm);
        }

        const selectGas = document.querySelector(
            '#modalInspeccionLigera select[name="nivel_gasolina"]'
        );
        if (selectGas) selectGas.value = savedData.nivel_gasolina || "";

        const allItems = [
            "doc_tarjeta",
            "doc_poliza",
            "doc_tel_emergencia",
            "vis_botiquin",
            "vis_triangulo",
            "vis_extintor",
            "vis_gato",
            "vis_cables",
            "vis_herramientas",
            "vis_linterna",
            "vis_espejos",
            "vis_refaccion",
            "vis_neumaticos",
            "vis_pintura",
            "vis_parabrisas",
            "vis_defensas",
            "vis_luces_gral",
            "vis_luces_stop",
            "vis_claxon",
            "vis_alarma_reversa",
            "vis_camara_reversa",
            "vis_logos",
            "vis_asientos",
            "vis_panel",
            "vis_cinturones",
            "mant_fugas",
            "mant_niveles",
            "mant_bandas",
        ];

        allItems.forEach((item) => {
            if (savedData[item]) {
                const radio = document.querySelector(
                    `#modalInspeccionLigera input[name="${item}"][value="${savedData[item]}"]`
                );
                if (radio) radio.checked = true;
            }
        });

        const containerEvidencia = document.getElementById(
            "evidenceContainerLigera"
        );
        if (savedData.anomalias_detectadas) {
            const radioAnomalia = document.querySelector(
                `#modalInspeccionLigera input[name="anomalias_ligera"][value="${savedData.anomalias_detectadas}"]`
            );
            if (radioAnomalia) radioAnomalia.checked = true;
            containerEvidencia.style.display =
                savedData.anomalias_detectadas === "si" ? "block" : "none";
        } else {
            containerEvidencia.style.display = "none";
        }

        const comentariosInput = document.getElementById(
            "comentariosInspeccionLigera"
        );
        if (comentariosInput) comentariosInput.value = savedData.comentarios || "";

        if (modal) {
            modal.classList.add("active");
            document.body.style.overflow = "hidden";
        }
    } else if (!abrir) {
        if (guardadoExitoso) {
            if (modal) modal.classList.remove("active");
            document.body.style.overflow = "auto";

            unidadEnInspeccion = null;
            tipoVehiculoInspeccion = null;
            fotosSubidas.ligera = [];
            const comentariosInput = document.getElementById(
                "comentariosInspeccionLigera"
            );
            if (comentariosInput) comentariosInput.value = "";
            const fileInput = document.getElementById("evidenciaInspeccionLigera");
            if (fileInput) fileInput.value = "";

            return;
        }

        const comentarios =
            document.getElementById("comentariosInspeccionLigera")?.value.trim() ||
            "";
        const hayFotos = fotosSubidas.ligera.length > 0;

        if (comentarios || hayFotos) {
            limpiarFotosAlCerrarModal("ligera");
        } else {
            if (modal) modal.classList.remove("active");
            document.body.style.overflow = "auto";
            unidadEnInspeccion = null;
            tipoVehiculoInspeccion = null;
        }
    }
}

// Al reiniciar un formulario se quitan las marcas rojas de validación
document.addEventListener(
    "reset",
    (e) => e.target?.querySelectorAll?.(".campo-requerido-error").forEach((c) => c.classList.remove("campo-requerido-error")),
    true
);

// Valida Nivel de combustible y Kilometraje (datos generales de la inspección)
function _validarDatosGeneralesInspeccion(form, nombreNivel, etiquetaNivel) {
    const selectNivel = form.querySelector(`select[name="${nombreNivel}"]`);
    const inputKm = form.querySelector('input[name="kilometraje"]');
    const faltantes = [];

    [selectNivel, inputKm].forEach((campo) => {
        if (!campo) return;
        campo.classList.remove("campo-requerido-error");
        if (!campo.dataset.validacionLista) {
            campo.dataset.validacionLista = "1";
            ["input", "change"].forEach((ev) =>
                campo.addEventListener(ev, () => campo.classList.remove("campo-requerido-error"))
            );
        }
    });

    if (selectNivel && !selectNivel.value) {
        faltantes.push(etiquetaNivel);
        selectNivel.classList.add("campo-requerido-error");
    }

    const km = parseInt(String(inputKm?.value || "").replace(/[^\d]/g, ""), 10);
    if (inputKm && (!km || km <= 0)) {
        faltantes.push("Kilometraje actual");
        inputKm.classList.add("campo-requerido-error");
    }

    if (faltantes.length) {
        const primero = form.querySelector(".campo-requerido-error");
        if (primero) {
            primero.scrollIntoView({ behavior: "smooth", block: "center" });
            setTimeout(() => primero.focus({ preventScroll: true }), 300);
        }
        Swal.fire({
            icon: "warning",
            title: "Datos generales incompletos",
            html: `Captura los siguientes datos de la unidad antes de guardar:<br><br><b>${faltantes.join("<br>")}</b>`,
            confirmButtonColor: "#1e3a8a",
        });
        return false;
    }
    return true;
}

function guardarInspeccionLigera() {
    const form = document.getElementById("formInspeccionLigera");

    if (!_validarDatosGeneralesInspeccion(form, "nivel_gasolina", "Nivel de gasolina")) return;

    const anomaliasRadio = form.querySelector(
        'input[name="anomalias_ligera"]:checked'
    );
    if (!anomaliasRadio) {
        Swal.fire(
            "Atención",
            "Debe indicar si detectó anomalías (Sí o No).",
            "warning"
        );
        return;
    }

    const hayAnomalias = anomaliasRadio.value === "si";
    const comentarios =
        document.getElementById("comentariosInspeccionLigera")?.value.trim() || "";
    const tieneFotos = fotosSubidas.ligera.length > 0;

    if (hayAnomalias) {
        if (comentarios === "") {
            Swal.fire(
                "Comentario Requerido",
                "Debe describir las anomalías detectadas.",
                "warning"
            );
            return;
        }
        if (!tieneFotos) {
            Swal.fire({
                title: "¿Sin evidencia fotográfica?",
                text: "Reportó anomalías sin fotos. ¿Desea continuar?",
                icon: "warning",
                showCancelButton: true,
                confirmButtonText: "Continuar",
                cancelButtonText: "Agregar fotos",
                confirmButtonColor: "#0056b3",
                cancelButtonColor: "#dc3545",
            }).then((result) => {
                if (result.isConfirmed) procederGuardadoLigera(comentarios, "si");
            });
            return;
        }
        procederGuardadoLigera(comentarios, "si");
    } else {
        procederGuardadoLigera(comentarios, "no");
    }
}

async function procederGuardadoLigera(comentarios, anomaliasValor) {
    const form = document.getElementById("formInspeccionLigera");
    const unidadNumero = parseInt(
        document.getElementById("inspeccionUnidadIndexLigera")?.value
    );

    const kilometrajeRaw =
        form.querySelector('input[name="kilometraje"]')?.value || "0";
    const kilometraje = kilometrajeRaw.replace(/,/g, "");
    const nivelGasolina = form.querySelector(
        'select[name="nivel_gasolina"]'
    )?.value;

    const docItems = ["doc_tarjeta", "doc_poliza", "doc_tel_emergencia"];
    const visualItems = [
        "vis_botiquin",
        "vis_triangulo",
        "vis_extintor",
        "vis_gato",
        "vis_cables",
        "vis_herramientas",
        "vis_linterna",
        "vis_espejos",
        "vis_refaccion",
        "vis_neumaticos",
        "vis_pintura",
        "vis_parabrisas",
        "vis_defensas",
        "vis_luces_gral",
        "vis_luces_stop",
        "vis_claxon",
        "vis_alarma_reversa",
        "vis_camara_reversa",
        "vis_logos",
        "vis_asientos",
        "vis_panel",
        "vis_cinturones",
    ];
    const mantItems = ["mant_fugas", "mant_niveles", "mant_bandas"];

    const data = {};
    let tieneItemsNo = false;

    docItems.forEach((item) => {
        const input = form.querySelector(`input[name="${item}"]:checked`);
        if (input) {
            data[item] = input.value;
            if (input.value === "no") tieneItemsNo = true;
        }
    });
    visualItems.forEach((item) => {
        const input = form.querySelector(`input[name="${item}"]:checked`);
        if (input) {
            data[item] = input.value;
            if (input.value === "no") tieneItemsNo = true;
        }
    });
    mantItems.forEach((item) => {
        const input = form.querySelector(`input[name="${item}"]:checked`);
        if (input) {
            data[item] = input.value;
            if (input.value === "no") tieneItemsNo = true;
        }
    });

    data.kilometraje = kilometraje;
    data.nivel_gasolina = nivelGasolina;
    data.anomalias_detectadas = anomaliasValor;
    data.comentarios = comentarios;

    const arrayFotosBase64 = [];
    for (let i = 0; i < fotosSubidas.ligera.length; i++) {
        let foto = fotosSubidas.ligera[i];

        // ✏️ Foto que ya estaba guardada en el servidor (modo edición): se conserva por su ruta
        if (!foto.file && foto.path) {
            arrayFotosBase64.push({ path: foto.path });
            continue;
        }
        if (!foto.file) continue;

        let base64String = await convertirArchivoABase64(foto.file);
        arrayFotosBase64.push({
            nombre: foto.name,
            tamaño: foto.size,
            tipo: foto.type,
            base64: base64String,
        });
    }

    data.fotos = arrayFotosBase64;
    // --- CORRECCIÓN: GUARDAR RESPALDO DE FOTOS PARA LA VISTA ---
    data.fotos_originales = [...fotosSubidas.ligera];
    // -----------------------------------------------------------

    datosInspeccionLigera[unidadNumero] = data;

    const btnInspeccion = document.getElementById(
        `btn-inspeccion-${unidadNumero}`
    );
    if (btnInspeccion) {
        btnInspeccion.dataset.realizada = "true";
        if (tieneItemsNo || anomaliasValor === "si") {
            btnInspeccion.classList.remove(
                "btn-inspeccion",
                "btn-inspeccion-realizada-ok"
            );
            btnInspeccion.classList.add("btn-inspeccion-realizada-warning");
            btnInspeccion.innerHTML =
                '<i class="fas fa-exclamation-triangle"></i> Realizado';
            btnInspeccion.dataset.tieneNos = "true";
            btnInspeccion.title = "Inspección realizada con observaciones";
        } else {
            btnInspeccion.classList.remove(
                "btn-inspeccion",
                "btn-inspeccion-realizada-warning"
            );
            btnInspeccion.classList.add("btn-inspeccion-realizada-ok");
            btnInspeccion.innerHTML = '<i class="fas fa-check-circle"></i> Realizado';
            btnInspeccion.dataset.tieneNos = "false";
            btnInspeccion.title = "Inspección realizada sin observaciones";
        }
    }

    Swal.fire({
        title: "Inspección Realizada",
        html: `Unidad ${unidadNumero} inspeccionada.<br><small>Anomalías reportadas: <b>${anomaliasValor.toUpperCase()}</b></small>`,
        icon: "success",
        confirmButtonColor: "#0056b3",
    }).then(() => {
        gestionarModalInspeccionLigera(false, null, true);
        if (typeof actualizarBotonReunionConvoy === "function")
            actualizarBotonReunionConvoy();
        if (typeof actualizarBotonEvaluacion === "function")
            actualizarBotonEvaluacion();
    });
}

function gestionarModalInspeccionPesada(
    abrir,
    unidadNumero = null,
    guardadoExitoso = false
) {
    const modal = document.getElementById("modalInspeccionPesada");

    if (abrir && unidadNumero !== null) {
        unidadEnInspeccion = unidadNumero;
        tipoVehiculoInspeccion = "pesada";

        const savedData = datosInspeccionPesada[unidadNumero] || {};
        if (savedData.fotos_originales) {
            fotosSubidas.pesada = [...savedData.fotos_originales];
        } else {
            fotosSubidas.pesada = [];
        }
        actualizarVistaPrevia("pesada");

        const inputConductorPrincipal = document.getElementById(
            `conductor-${unidadNumero}`
        );
        const nombreConductor = inputConductorPrincipal
            ? inputConductorPrincipal.value
            : "";

        const hiddenInput = document.getElementById(
            `vehicle-hidden-${unidadNumero}`
        );
        const numeroEconomico = hiddenInput?.value || "";

        // =========================================================
        // LÓGICA CONDICIONAL DE FECHAS: MODO LECTURA VS MODO EDICIÓN
        // =========================================================
        const spanFechaInspeccion = document.getElementById(
            "fechaActualInspeccionPesada"
        );

        if (modoLectura) {
            // MODO LECTURA: Mostrar la fecha en que se creó la inspección actual
            if (savedData.created_at) {
                const fechaCreacionFmt = formatearFechaDMA(savedData.created_at);
                if (spanFechaInspeccion) {
                    spanFechaInspeccion.textContent = fechaCreacionFmt;
                }
                // ¡NUEVO! Pasamos la fecha exacta de creación para buscar hacia atrás
                cargarFechaUltimaInspeccion(
                    numeroEconomico,
                    "pesada",
                    savedData.created_at
                );
            } else {
                if (spanFechaInspeccion) spanFechaInspeccion.textContent = "Sin fecha";
                cargarFechaUltimaInspeccion(numeroEconomico, "pesada");
            }
        } else {
            // MODO EDICIÓN: Restauramos la fecha de la inspección actual a "hoy"
            if (spanFechaInspeccion) {
                const hoy = new Date();
                spanFechaInspeccion.textContent = `${String(hoy.getDate()).padStart(
                    2,
                    "0"
                )}/${String(hoy.getMonth() + 1).padStart(2, "0")}/${hoy.getFullYear()}`;
            }
            // Buscamos hacia atrás desde hoy
            cargarFechaUltimaInspeccion(numeroEconomico, "pesada");
        }
        // =========================================================

        const nombreMostrar = numeroEconomico || "Unidad " + unidadNumero;
        let marca = "";
        let propiedad = "";

        if (numeroEconomico && detallesVehiculos[numeroEconomico]) {
            marca = detallesVehiculos[numeroEconomico].marca || "Sin Marca";
            propiedad = detallesVehiculos[numeroEconomico].propiedad || "Desconocido";
        }

        document.getElementById("inputNombreConductorPesada").value =
            nombreConductor;
        document.getElementById("inputNoEconomicoPesada").value = nombreMostrar;
        document.getElementById("inputMarcaPesada").value = marca;
        document.getElementById("inputVesRentadaPesada").value = propiedad;
        document.getElementById("inspeccionUnidadIndexPesada").value = unidadNumero;

        const allRadios = modal.querySelectorAll('input[type="radio"]');
        allRadios.forEach((r) => (r.checked = false));

        const inputKm = document.querySelector(
            '#modalInspeccionPesada input[name="kilometraje"]'
        );
        if (inputKm) {
            inputKm.value = savedData.kilometraje || "";
            // NUEVO: Forzar el formateo inmediatamente después de asignar el valor
            formatearKilometraje(inputKm);
        }

        const selectDiesel = document.querySelector(
            '#modalInspeccionPesada select[name="nivel_diesel"]'
        );
        if (selectDiesel) selectDiesel.value = savedData.nivel_diesel || "";
        const allItems = [
            "doc_tarjeta",
            "doc_poliza",
            "doc_permiso_carga",
            "doc_bajos_contam",
            "doc_fisico_mec",
            "doc_carta_porte",
            "doc_tel_emergencia",
            "vis_botiquin",
            "vis_conos",
            "vis_extintor",
            "vis_gato",
            "vis_cables",
            "vis_linterna",
            "vis_espejos",
            "vis_refaccion",
            "vis_llantas_estado",
            "vis_llantas_calib",
            "vis_puertas",
            "vis_golpes",
            "vis_limpiaparabrisas",
            "vis_aire_acond",
            "vis_resortes",
            "vis_bolsas_aire",
            "vis_luces_gral",
            "vis_claxon",
            "vis_alarma_reversa",
            "vis_logos",
            "vis_asientos",
            "vis_cinturones",
            "vis_torreta",
            "mant_encendido",
            "mant_presion_aceite",
            "mant_temp_motor",
            "mant_presion_aire",
            "mant_fan_clutch",
            "mant_baterias",
            "mant_velocimetro",
            "mant_rpm",
            "mant_nivel_aceite",
            "mant_nivel_anticongelante",
            "mant_nivel_hidraulico",
            "mant_nivel_diesel",
            "mant_freno_motor",
            "mant_freno_parqueo",
            "mant_bandas",
            "mant_purgado",
        ];

        allItems.forEach((item) => {
            if (savedData[item]) {
                const radio = document.querySelector(
                    `#modalInspeccionPesada input[name="${item}"][value="${savedData[item]}"]`
                );
                if (radio) radio.checked = true;
            }
        });

        const containerEvidencia = document.getElementById(
            "evidenceContainerPesada"
        );
        if (savedData.anomalias_detectadas) {
            const radioAnomalia = document.querySelector(
                `#modalInspeccionPesada input[name="anomalias_pesada"][value="${savedData.anomalias_detectadas}"]`
            );
            if (radioAnomalia) radioAnomalia.checked = true;
            containerEvidencia.style.display =
                savedData.anomalias_detectadas === "si" ? "block" : "none";
        } else {
            containerEvidencia.style.display = "none";
        }

        const comentariosInput = document.getElementById(
            "comentariosInspeccionPesada"
        );
        if (comentariosInput) comentariosInput.value = savedData.comentarios || "";

        if (modal) {
            modal.classList.add("active");
            document.body.style.overflow = "hidden";
        }
    } else if (!abrir) {
        if (guardadoExitoso) {
            if (modal) modal.classList.remove("active");
            document.body.style.overflow = "auto";

            unidadEnInspeccion = null;
            tipoVehiculoInspeccion = null;
            fotosSubidas.pesada = [];
            const comentariosInput = document.getElementById(
                "comentariosInspeccionPesada"
            );
            if (comentariosInput) comentariosInput.value = "";
            const fileInput = document.getElementById("evidenciaInspeccionPesada");
            if (fileInput) fileInput.value = "";

            return;
        }

        const comentarios =
            document.getElementById("comentariosInspeccionPesada")?.value.trim() ||
            "";
        const hayFotos = fotosSubidas.pesada.length > 0;

        if (comentarios || hayFotos) {
            limpiarFotosAlCerrarModal("pesada");
        } else {
            if (modal) modal.classList.remove("active");
            document.body.style.overflow = "auto";
            unidadEnInspeccion = null;
            tipoVehiculoInspeccion = null;
        }
    }
}
function guardarInspeccionPesada() {
    const form = document.getElementById("formInspeccionPesada");

    if (!_validarDatosGeneralesInspeccion(form, "nivel_diesel", "Nivel de diesel")) return;

    const anomaliasRadio = form.querySelector(
        'input[name="anomalias_pesada"]:checked'
    );
    if (!anomaliasRadio) {
        Swal.fire(
            "Atención",
            "Debe indicar si detectó anomalías (Sí o No).",
            "warning"
        );
        return;
    }

    const hayAnomalias = anomaliasRadio.value === "si";
    const comentarios =
        document.getElementById("comentariosInspeccionPesada")?.value.trim() || "";
    const tieneFotos = fotosSubidas.pesada.length > 0;

    if (hayAnomalias) {
        if (comentarios === "") {
            Swal.fire(
                "Comentario Requerido",
                "Debe describir las anomalías detectadas.",
                "warning"
            );
            return;
        }
        if (!tieneFotos) {
            Swal.fire({
                title: "¿Sin evidencia fotográfica?",
                text: "Reportó anomalías sin fotos. ¿Desea continuar?",
                icon: "warning",
                showCancelButton: true,
                confirmButtonText: "Continuar",
                cancelButtonText: "Agregar fotos",
                confirmButtonColor: "#0056b3",
                cancelButtonColor: "#dc3545",
            }).then((result) => {
                if (result.isConfirmed) procederGuardadoPesada(comentarios, "si");
            });
            return;
        }
        procederGuardadoPesada(comentarios, "si");
    } else {
        procederGuardadoPesada(comentarios, "no");
    }
}

async function procederGuardadoPesada(comentarios, anomaliasValor) {
    const form = document.getElementById("formInspeccionPesada");
    const unidadNumero = parseInt(
        document.getElementById("inspeccionUnidadIndexPesada")?.value
    );

    const kilometrajeRaw =
        form.querySelector('input[name="kilometraje"]')?.value || "0";
    const kilometraje = kilometrajeRaw.replace(/,/g, "");
    const nivelDiesel = form.querySelector('select[name="nivel_diesel"]')?.value;

    const docItems = [
        "doc_tarjeta",
        "doc_poliza",
        "doc_permiso_carga",
        "doc_bajos_contam",
        "doc_fisico_mec",
        "doc_carta_porte",
        "doc_tel_emergencia",
    ];
    const visualItems = [
        "vis_botiquin",
        "vis_conos",
        "vis_extintor",
        "vis_gato",
        "vis_cables",
        "vis_linterna",
        "vis_espejos",
        "vis_refaccion",
        "vis_llantas_estado",
        "vis_llantas_calib",
        "vis_puertas",
        "vis_golpes",
        "vis_limpiaparabrisas",
        "vis_aire_acond",
        "vis_resortes",
        "vis_bolsas_aire",
        "vis_luces_gral",
        "vis_claxon",
        "vis_alarma_reversa",
        "vis_logos",
        "vis_asientos",
        "vis_cinturones",
        "vis_torreta",
    ];
    const mantItems = [
        "mant_encendido",
        "mant_presion_aceite",
        "mant_temp_motor",
        "mant_presion_aire",
        "mant_fan_clutch",
        "mant_baterias",
        "mant_velocimetro",
        "mant_rpm",
        "mant_nivel_aceite",
        "mant_nivel_anticongelante",
        "mant_nivel_hidraulico",
        "mant_nivel_diesel",
        "mant_freno_motor",
        "mant_freno_parqueo",
        "mant_bandas",
        "mant_purgado",
    ];

    const data = {};
    let tieneItemsNo = false;

    docItems.forEach((item) => {
        const input = form.querySelector(`input[name="${item}"]:checked`);
        if (input) {
            data[item] = input.value;
            if (input.value === "no") tieneItemsNo = true;
        }
    });
    visualItems.forEach((item) => {
        const input = form.querySelector(`input[name="${item}"]:checked`);
        if (input) {
            data[item] = input.value;
            if (input.value === "no") tieneItemsNo = true;
        }
    });
    mantItems.forEach((item) => {
        const input = form.querySelector(`input[name="${item}"]:checked`);
        if (input) {
            data[item] = input.value;
            if (input.value === "no") tieneItemsNo = true;
        }
    });

    data.kilometraje = kilometraje;
    data.nivel_diesel = nivelDiesel;
    data.anomalias_detectadas = anomaliasValor;
    data.comentarios = comentarios;

    const arrayFotosBase64 = [];
    for (let i = 0; i < fotosSubidas.pesada.length; i++) {
        let foto = fotosSubidas.pesada[i];

        // ✏️ Foto que ya estaba guardada en el servidor (modo edición): se conserva por su ruta
        if (!foto.file && foto.path) {
            arrayFotosBase64.push({ path: foto.path });
            continue;
        }
        if (!foto.file) continue;

        let base64String = await convertirArchivoABase64(foto.file);
        arrayFotosBase64.push({
            nombre: foto.name,
            tamaño: foto.size,
            tipo: foto.type,
            base64: base64String,
        });
    }

    data.fotos = arrayFotosBase64;
    // --- CORRECCIÓN: GUARDAR RESPALDO DE FOTOS PARA LA VISTA ---
    data.fotos_originales = [...fotosSubidas.pesada];
    // -----------------------------------------------------------

    datosInspeccionPesada[unidadNumero] = data;

    const btnInspeccion = document.getElementById(
        `btn-inspeccion-${unidadNumero}`
    );
    if (btnInspeccion) {
        btnInspeccion.dataset.realizada = "true";
        if (tieneItemsNo || anomaliasValor === "si") {
            btnInspeccion.classList.remove(
                "btn-inspeccion",
                "btn-inspeccion-realizada-ok"
            );
            btnInspeccion.classList.add("btn-inspeccion-realizada-warning");
            btnInspeccion.innerHTML =
                '<i class="fas fa-exclamation-triangle"></i> Realizado';
            btnInspeccion.dataset.tieneNos = "true";
            btnInspeccion.title = "Inspección realizada con observaciones";
        } else {
            btnInspeccion.classList.remove(
                "btn-inspeccion",
                "btn-inspeccion-realizada-warning"
            );
            btnInspeccion.classList.add("btn-inspeccion-realizada-ok");
            btnInspeccion.innerHTML = '<i class="fas fa-check-circle"></i> Realizado';
            btnInspeccion.dataset.tieneNos = "false";
            btnInspeccion.title = "Inspección realizada sin observaciones";
        }
    }

    Swal.fire({
        title: "Inspección Realizada",
        html: `Unidad ${unidadNumero} inspeccionada.<br><small>Anomalías reportadas: <b>${anomaliasValor.toUpperCase()}</b></small>`,
        icon: "success",
        confirmButtonColor: "#0056b3",
    }).then(() => {
        gestionarModalInspeccionPesada(false, null, true);
        if (typeof actualizarBotonReunionConvoy === "function")
            actualizarBotonReunionConvoy();
        if (typeof actualizarBotonEvaluacion === "function")
            actualizarBotonEvaluacion();
    });
}

// ====================================================================
// GESTIÓN DE FOTOS Y CÁMARA
// ====================================================================
function inicializarInputsFotos() {
    const tipos = ["ligera", "pesada"];
    tipos.forEach((tipo) => {
        const input = document.getElementById(
            `evidenciaInspeccion${tipo.charAt(0).toUpperCase() + tipo.slice(1)}`
        );
        const dropZone = document.getElementById(
            `dropZone${tipo.charAt(0).toUpperCase() + tipo.slice(1)}`
        );

        if (input && dropZone) {
            input.addEventListener("change", (e) =>
                manejarSeleccionArchivos(e, tipo)
            );

            dropZone.addEventListener("dragover", (e) => {
                e.preventDefault();
                dropZone.style.borderColor = "#0056b3";
                dropZone.style.backgroundColor = "#f0f7ff";
            });

            dropZone.addEventListener("dragleave", (e) => {
                e.preventDefault();
                dropZone.style.borderColor = "#ccc";
                dropZone.style.backgroundColor = "#ffffff";
            });

            dropZone.addEventListener("drop", (e) => {
                e.preventDefault();
                dropZone.style.borderColor = "#ccc";
                dropZone.style.backgroundColor = "#ffffff";
                if (e.dataTransfer.files.length > 0) {
                    input.files = e.dataTransfer.files;
                    manejarSeleccionArchivos({ target: input }, tipo);
                }
            });
        }
    });
}

function manejarSeleccionArchivos(event, tipo) {
    const input = event.target;
    const maxFiles = parseInt(input.dataset.maxFiles) || 6;
    let files = Array.from(input.files);

    if (files.length > maxFiles) {
        Swal.fire({
            title: "Demasiadas fotos",
            text: `Solo puedes subir un máximo de ${maxFiles} fotos. Se seleccionarán las primeras ${maxFiles}.`,
            icon: "warning",
            confirmButtonColor: "#0056b3",
        });
        files = files.slice(0, maxFiles);
    }

    const tiposPermitidos = [
        "image/jpeg",
        "image/png",
        "image/jpg",
        "application/pdf",
    ];
    const archivosValidos = files.filter(
        (file) =>
            tiposPermitidos.includes(file.type) ||
            file.name.toLowerCase().endsWith(".pdf")
    );

    if (archivosValidos.length === 0) {
        Swal.fire({
            title: "Formato no válido",
            text: "Solo se permiten archivos JPG, PNG o PDF.",
            icon: "error",
            confirmButtonColor: "#0056b3",
        });
        input.value = "";
        return;
    }

    archivosValidos.forEach((file) => agregarFotoALista(file, tipo));
    actualizarVistaPrevia(tipo);
}

function agregarFotoALista(file, tipo) {
    if (
        fotosSubidas[tipo].some(
            (foto) => foto.name === file.name && foto.size === file.size
        )
    )
        return;

    if (fotosSubidas[tipo].length >= 6) {
        Swal.fire({
            title: "Límite alcanzado",
            text: "Ya tienes 6 fotos. Elimina alguna antes de agregar más.",
            icon: "warning",
            confirmButtonColor: "#0056b3",
        });
        return;
    }

    fotosSubidas[tipo].push({
        id: Date.now() + Math.random().toString(36).substr(2, 9),
        file: file,
        name: file.name,
        size: file.size,
        type: file.type,
        url: URL.createObjectURL(file),
    });
}

function eliminarFoto(id, tipo) {
    fotosSubidas[tipo] = fotosSubidas[tipo].filter((foto) => foto.id !== id);
    actualizarVistaPrevia(tipo);
}

function actualizarVistaPrevia(tipo) {
    const tipoCapitalizado = tipo.charAt(0).toUpperCase() + tipo.slice(1);
    const container = document.getElementById(
        `previewContainer${tipoCapitalizado}`
    );
    const placeholder = document.getElementById(`placeholder${tipoCapitalizado}`);
    const grid = document.getElementById(`previewGrid${tipoCapitalizado}`);
    const countSpan = document.getElementById(`previewCount${tipoCapitalizado}`);
    const input = document.getElementById(
        `evidenciaInspeccion${tipoCapitalizado}`
    );

    if (!grid || !countSpan) return;

    if (fotosSubidas[tipo].length > 0) {
        container.style.display = "block";
        if (placeholder) placeholder.style.display = "none";
    } else {
        container.style.display = "none";
        if (placeholder) placeholder.style.display = "flex";
    }

    countSpan.textContent = `${fotosSubidas[tipo].length} ${fotosSubidas[tipo].length === 1 ? "foto" : "fotos"
        } seleccionada${fotosSubidas[tipo].length === 1 ? "" : "s"}`;
    grid.innerHTML = "";

    fotosSubidas[tipo].forEach((foto) => {
        const item = document.createElement("div");
        item.className = "preview-item";
        item.dataset.id = foto.id;

        // Renderizado condicional del botón de eliminar según si estamos en modo lectura o no
        const btnEliminarHtml = modoLectura
            ? ""
            : `<button type="button" class="btn-preview-action btn-preview-delete" onclick="eliminarFoto('${foto.id}', '${tipo}')" title="Eliminar"><i class="fas fa-trash"></i></button>`;

        if (
            foto.type === "application/pdf" ||
            foto.name.toLowerCase().endsWith(".pdf")
        ) {
            item.innerHTML = `
                <div class="preview-file-icon">
                    <i class="fas fa-file-pdf"></i>
                    <span>${foto.name.length > 15
                    ? foto.name.substring(0, 12) + "..."
                    : foto.name
                }</span>
                </div>
                <div class="preview-overlay">
                    <div class="preview-actions">
                        <button type="button" class="btn-preview-action btn-preview-view" onclick="verArchivo('${tipo}', '${foto.id
                }')" title="Ver PDF"><i class="fas fa-eye"></i></button>
                        ${btnEliminarHtml}
                    </div>
                </div>
            `;
        } else {
            item.innerHTML = `
                <img src="${foto.url}" alt="${foto.name}" class="preview-image">
                <div class="preview-overlay">
                    <div class="preview-actions">
                        <button type="button" class="btn-preview-action btn-preview-view" onclick="verArchivo('${tipo}', '${foto.id}')" title="Ver imagen"><i class="fas fa-eye"></i></button>
                        ${btnEliminarHtml}
                    </div>
                </div>
            `;
        }
        grid.appendChild(item);
    });

    // ==========================================
    // ESTA ES LA PARTE CORREGIDA DEL DATA TRANSFER
    // ==========================================
    if (input) {
        const dataTransfer = new DataTransfer();
        fotosSubidas[tipo].forEach((foto) => {
            // VERIFICACIÓN ESTRICTA: Solo añadir si 'foto.file' existe y es del tipo 'File' (Archivo físico)
            if (foto.file && foto.file instanceof File) {
                dataTransfer.items.add(foto.file);
            }
        });
        input.files = dataTransfer.files;
    }
}

function limpiarFotos(tipo) {
    Swal.fire({
        title: "¿Eliminar todas las fotos?",
        text: "Esta acción no se puede deshacer.",
        icon: "warning",
        showCancelButton: true,
        confirmButtonText: "Sí, eliminar",
        cancelButtonText: "Cancelar",
        confirmButtonColor: "#dc3545",
        cancelButtonColor: "#0056b3",
    }).then((result) => {
        if (result.isConfirmed) {
            fotosSubidas[tipo] = [];
            const input = document.getElementById(
                `evidenciaInspeccion${tipo.charAt(0).toUpperCase() + tipo.slice(1)}`
            );
            if (input) input.value = "";
            actualizarVistaPrevia(tipo);
        }
    });
}

function verArchivo(tipo, id) {
    const foto = fotosSubidas[tipo].find((f) => f.id === id);
    if (!foto) return;

    // --- AGREGA ESTO PARA DEPURAR ---
    console.log("Tipo:", tipo, "ID:", id);
    console.log("URL generada:", foto.url);
    // --------------------------------

    if (
        foto.type === "application/pdf" ||
        foto.name.toLowerCase().endsWith(".pdf")
    ) {
        window.open(foto.url, "_blank");
    } else {
        Swal.fire({
            imageUrl: foto.url,
            imageAlt: foto.name,
            // --- AGREGA ESTO POR SI EL TAMAÑO ES EL PROBLEMA ---
            imageWidth: "auto",
            imageHeight: "auto",
            // ---------------------------------------------------
            showConfirmButton: false,
            showCloseButton: true,
            width: "80%",
            padding: "0",
        });
    }
}

async function abrirCamara(tipo) {
    tipoActualCamara = tipo;
    const modal = document.getElementById("modalCamara");
    const video = document.getElementById("videoCamara");

    if (!modal || !video) return;

    modal.classList.add("active");
    document.body.style.overflow = "hidden";

    video.setAttribute("autoplay", "");
    video.setAttribute("muted", "");
    video.setAttribute("playsinline", "");

    await iniciarStream();
}

async function iniciarStream() {
    const video = document.getElementById("videoCamara");

    if (streamCamara) {
        streamCamara.getTracks().forEach((track) => track.stop());
    }

    const facingMode = usarCamaraFrontal ? "user" : "environment";

    const constraints = {
        audio: false,
        video: {
            facingMode: { ideal: facingMode },
            width: { ideal: 1280 },
            height: { ideal: 720 },
        },
    };

    try {
        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        streamCamara = stream;
        video.srcObject = stream;

        video.onloadedmetadata = () => {
            video.play();
        };
    } catch (error) {
        console.error("Error cámara:", error);

        let titulo = "Error";
        let mensaje = "No se pudo acceder a la cámara.";

        if (
            error.name === "NotAllowedError" ||
            error.name === "PermissionDeniedError"
        ) {
            titulo = "Permiso Denegado";
            mensaje =
                "Por favor, permite el acceso a la cámara en la configuración de tu navegador.";
        } else if (error.name === "NotFoundError") {
            mensaje = "No se encontró ninguna cámara en este dispositivo.";
        }

        Swal.fire({
            title: titulo,
            text: mensaje,
            icon: "error",
            confirmButtonColor: "#0056b3",
        }).then(() => cerrarCamara());
    }
}

function alternarCamara() {
    usarCamaraFrontal = !usarCamaraFrontal;
    iniciarStream();
}

function cerrarCamara() {
    const modal = document.getElementById("modalCamara");
    const video = document.getElementById("videoCamara");

    if (modal) modal.classList.remove("active");
    document.body.style.overflow = "auto";

    if (streamCamara) {
        streamCamara.getTracks().forEach((track) => track.stop());
        streamCamara = null;
    }

    if (video) {
        video.srcObject = null;
    }

    tipoActualCamara = null;
}

function capturarFoto() {
    const video = document.getElementById("videoCamara");
    const canvas = document.getElementById("canvasCamara");

    if (!video || !canvas || !tipoActualCamara) return;

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const context = canvas.getContext("2d");

    if (usarCamaraFrontal) {
        context.translate(canvas.width, 0);
        context.scale(-1, 1);
    }

    context.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
        (blob) => {
            if (!blob) return;

            const file = new File(
                [blob],
                `foto_${tipoActualCamara}_${Date.now()}.jpg`,
                {
                    type: "image/jpeg",
                    lastModified: Date.now(),
                }
            );

            agregarFotoALista(file, tipoActualCamara);
            actualizarVistaPrevia(tipoActualCamara);

            Swal.fire({
                icon: "success",
                title: "Foto capturada",
                showConfirmButton: false,
                timer: 800,
                position: "center",
                background: "rgba(0,0,0,0.8)",
                color: "#fff",
            });
        },
        "image/jpeg",
        0.9
    );
}

function limpiarFotosAlCerrarModal(tipo) {
    Swal.fire({
        title: "¿Cerrar sin guardar?",
        text: "Tienes fotos o comentarios sin guardar. ¿Deseas descartarlos y salir?",
        icon: "warning",
        showCancelButton: true,
        confirmButtonText: "Sí, descartar y salir",
        cancelButtonText: "No, seguir editando",
        confirmButtonColor: "#dc3545",
        cancelButtonColor: "#0056b3",
    }).then((result) => {
        if (result.isConfirmed) {
            fotosSubidas[tipo] = [];

            const tipoCap = tipo.charAt(0).toUpperCase() + tipo.slice(1);

            const comentariosInput = document.getElementById(
                `comentariosInspeccion${tipoCap}`
            );
            if (comentariosInput) comentariosInput.value = "";

            const fileInput = document.getElementById(
                `evidenciaInspeccion${tipoCap}`
            );
            if (fileInput) fileInput.value = "";

            actualizarVistaPrevia(tipo);

            if (tipo === "ligera") {
                gestionarModalInspeccionLigera(false, null, true);
            } else {
                gestionarModalInspeccionPesada(false, null, true);
            }
        }
    });
}

// ====================================================================
// EVALUACIÓN DE RIESGO
// ====================================================================
function actualizarBotonEvaluacion() {
    const btn = document.getElementById("btnEvaluacionRiesgo");
    if (btn) btn.disabled = contadorUnidades === 0;
    actualizarBotonEnviarSolicitud();
}

function calcularAutomarcadoEvaluacion() {
    const form = document.getElementById("formEvaluacionRiesgo");
    if (!form) return;

    let maxTotalMinutos = 0; // Trabajaremos en minutos para mayor precisión
    let hayManejoVencido = false;
    let hayManejoNoTiene = false;
    let hayPasajeros = false;
    let minMinutosDormidos = 1440; // Inicializado en 24h (máximo posible)

    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);

    for (let i = 1; i <= contadorUnidades; i++) {
        // --- A. DATOS DEL CONDUCTOR PRINCIPAL ---
        const inputConductor = document.getElementById(`conductor-${i}`);
        const nombreConductor = inputConductor ? inputConductor.value : "";
        const tipoVehiculoDiv = document.getElementById(`tipo-vehiculo-${i}`);
        const esPesada =
            tipoVehiculoDiv?.textContent.includes("Pesada") ||
            tipoVehiculoDiv?.classList.contains("tipo-pesada");

        // 1. Validación de Cursos (Manejo Defensivo)
        if (nombreConductor && datosConductoresGlobales[nombreConductor]) {
            const data = datosConductoresGlobales[nombreConductor];
            const fechaCursoRaw = esPesada
                ? data.cursoPesadoVigencia
                : data.manDefVigencia;

            if (!fechaCursoRaw) {
                hayManejoNoTiene = true;
            } else {
                const fechaCurso = new Date(fechaCursoRaw + "T00:00:00");
                if (fechaCurso < hoy) hayManejoVencido = true;
            }
        } else if (nombreConductor) {
            hayManejoNoTiene = true;
        }

        // 2. Cálculo de Horas Totales (Despierto + Viaje)
        const inputTotalHoras = document.getElementById(`total-hrs-finalizar-${i}`);
        if (inputTotalHoras && inputTotalHoras.value) {
            const minsTotales = stringHoraAMinutos(inputTotalHoras.value);
            if (minsTotales > maxTotalMinutos) maxTotalMinutos = minsTotales;
        }

        // 3. Mínimo de Horas Dormidas
        const inputDormidas = document.getElementById(`total-hrs-dormidas-${i}`);
        if (inputDormidas && inputDormidas.value) {
            const minsDormidos = stringHoraAMinutos(inputDormidas.value);
            if (minsDormidos < minMinutosDormidos) minMinutosDormidos = minsDormidos;
        }

        // --- B. DATOS DE PASAJEROS Y SEGUNDO CONDUCTOR (RELEVO) ---
        const containerPasajeros = document.getElementById(`pasajeros-unidad-${i}`);
        if (containerPasajeros) {
            const filasPasajeros = containerPasajeros.querySelectorAll(
                ".pasajero-input-group"
            );
            filasPasajeros.forEach((fila) => {
                const inp = fila.querySelector('input[name*="[nombre]"]');
                if (inp && inp.value.trim() !== "") {
                    hayPasajeros = true;

                    // ¡NUEVO! Si este pasajero es Segundo Conductor (Relevo), extraemos sus datos
                    if (fila.classList.contains("es-relevo")) {
                        const nombreRelevo = inp.value.trim();

                        // Validar Curso de Manejo Defensivo del Relevo
                        if (nombreRelevo && datosConductoresGlobales[nombreRelevo]) {
                            const dataRel = datosConductoresGlobales[nombreRelevo];
                            const fechaCursoRawRel = esPesada
                                ? dataRel.cursoPesadoVigencia
                                : dataRel.manDefVigencia;

                            if (!fechaCursoRawRel) {
                                hayManejoNoTiene = true;
                            } else {
                                const fechaCursoRel = new Date(fechaCursoRawRel + "T00:00:00");
                                if (fechaCursoRel < hoy) hayManejoVencido = true;
                            }
                        } else {
                            hayManejoNoTiene = true;
                        }

                        // Validar Horas Totales del Relevo (Despierto + Viaje)
                        if (fila.dataset.totalHrs) {
                            const minsTotalesRel = stringHoraAMinutos(fila.dataset.totalHrs);
                            if (minsTotalesRel > maxTotalMinutos)
                                maxTotalMinutos = minsTotalesRel;
                        }

                        // Validar Mínimo de Horas Dormidas del Relevo
                        if (fila.dataset.hrsDormidas) {
                            const minsDormidosRel = stringHoraAMinutos(
                                fila.dataset.hrsDormidas
                            );
                            if (minsDormidosRel < minMinutosDormidos)
                                minMinutosDormidos = minsDormidosRel;
                        }
                    }
                }
            });
        }
    }

    // --- ASIGNACIÓN DE PUNTAJES ---

    // Manejo Defensivo (Si cualquier conductor o relevo falla, afecta el puntaje)
    let valorManejo = "5";
    if (hayManejoNoTiene) valorManejo = "15";
    else if (hayManejoVencido) valorManejo = "10";
    seleccionarYBloquearRadio(form, "ev_manejo", valorManejo);

    // Horas de Jornada (Puntaje por rangos usando la peor jornada de ambos)
    let valorHoras = "5";
    if (maxTotalMinutos <= 480) valorHoras = "5";
    // <= 8h
    else if (maxTotalMinutos <= 720) valorHoras = "10";
    // <= 12h
    else valorHoras = "15"; // > 12h
    seleccionarYBloquearRadio(form, "ev_horas", valorHoras);

    // Composición de Flota (Convoy vs Única)
    const esConvoy = contadorUnidades > 1;
    let indiceRadioVehiculo = 0;
    if (!esConvoy) indiceRadioVehiculo = hayPasajeros ? 0 : 1;
    else indiceRadioVehiculo = hayPasajeros ? 2 : 3;
    marcarRadioPorIndiceYBloquear(form, "ev_vehiculos", indiceRadioVehiculo);

    // --- FACTORES DE RIESGO CRÍTICOS (CHECKBOXES) ---

    const horaInicioStr =
        document.getElementById("horaInicioViaje")?.value || "00:00";
    const horaFinStr = document.getElementById("horaFinViaje")?.value || "00:00";
    const minInicio = stringHoraAMinutos(horaInicioStr);
    const minFin = stringHoraAMinutos(horaFinStr);

    // A) Horario Nocturno (Si termina después de las 9:00 PM o empieza después de las 9:00 PM)
    const factorNocturno = minFin > 1260 || minInicio >= 1260;

    // B) Horas Dormidas (Menos de 6 horas es crítico para cualquiera de los conductores)
    const factorPocoSueno = minMinutosDormidos < 360;

    // C) Rebase de Medianoche (Si la hora de fin es menor a la de inicio, cruzó el día)
    const factorMedianoche = minFin < minInicio && minFin !== 0;

    // D) !!! CRÍTICO: MÁS DE 16 HORAS DESPIERTO !!! (Para cualquier conductor)
    const factor16Horas = maxTotalMinutos >= 960;

    manejarCheckboxFactor(form, "ev_horario_nocturno", factorNocturno);
    manejarCheckboxFactor(form, "ev_horas_dormidas", factorPocoSueno);
    manejarCheckboxFactor(form, "ev_rebase_medianoche", factorMedianoche);
    manejarCheckboxFactor(form, "ev_16hrs_despierto", factor16Horas);
}
function manejarCheckboxFactor(form, name, estado) {
    const check = form.querySelector(`input[name="${name}"]`);
    if (check) {
        check.checked = estado;
        check.disabled = true;
        check.parentElement.style.opacity = estado ? "1" : "0.5";
        if (estado) {
            check.parentElement.style.color = "#dc3545";
            check.parentElement.style.fontWeight = "bold";
        } else {
            check.parentElement.style.color = "";
            check.parentElement.style.fontWeight = "normal";
        }
    }
}

function seleccionarYBloquearRadio(form, groupName, value) {
    const radios = form.querySelectorAll(`input[name="${groupName}"]`);
    radios.forEach((radio) => {
        if (radio.value === value) radio.checked = true;
        radio.disabled = true;
        radio.parentElement.style.opacity = radio.checked ? "1" : "0.6";
        radio.parentElement.style.pointerEvents = "none";
    });
}

function marcarRadioPorIndiceYBloquear(form, groupName, index) {
    const radios = form.querySelectorAll(`input[name="${groupName}"]`);
    radios.forEach((radio, i) => {
        if (i === index) radio.checked = true;
        else radio.checked = false;
        radio.disabled = true;
        radio.parentElement.style.opacity = i === index ? "1" : "0.6";
        radio.parentElement.style.pointerEvents = "none";
    });
}

function gestionarModalEvaluacion(abrir) {
    const modal = document.getElementById("modalEvaluacion");
    if (!modal) return;

    if (abrir) {
        // SOLUCIÓN: Solo hace el cálculo automático si NO estamos en modo lectura
        if (!modoLectura) {
            calcularAutomarcadoEvaluacion();
        }
        modal.classList.add("active");
        document.body.style.overflow = "hidden";
    } else {
        modal.classList.remove("active");
        document.body.style.overflow = "auto";
    }
}

// ====================================================================
// 👥 APROBADORES: se eligen de 1 a 3. El primero que apruebe se queda con el GV.
// ====================================================================
const MAX_APROBADORES = 3;
let _aprobadoresElegidos = []; // ids en el orden en que se seleccionaron

// IDs elegidos en orden [aprobador 1, aprobador 2, aprobador 3]
function _idsAprobadoresElegidos() {
    const marcados = Array.from(
        document.querySelectorAll('#gridAutorizadores input[name="autorizador_id"]:checked')
    ).map((i) => String(i.value));
    const enOrden = _aprobadoresElegidos.filter((id) => marcados.includes(id));
    marcados.forEach((id) => {
        if (!enOrden.includes(id)) enOrden.push(id);
    });
    return enOrden.slice(0, MAX_APROBADORES);
}

// Etiqueta "Aprobador 1 / 2 / 3" en las tarjetas elegidas
function _pintarOrdenAprobadores() {
    const ids = _idsAprobadoresElegidos();
    document.querySelectorAll("#gridAutorizadores .destinatario-card").forEach((card) => {
        const input = card.querySelector('input[name="autorizador_id"]');
        const pos = ids.indexOf(String(input?.value));
        const badge = card.querySelector(".aprobador-orden");
        card.classList.toggle("elegido", pos >= 0);
        if (badge) badge.textContent = pos >= 0 ? `Aprobador ${pos + 1}` : "";
    });
    const contador = document.getElementById("contadorAprobadores");
    if (contador) contador.textContent = `${ids.length}/${MAX_APROBADORES} seleccionados`;
}

function _alCambiarAprobador(input) {
    const id = String(input.value);
    if (input.checked) {
        const marcados = document.querySelectorAll('#gridAutorizadores input[name="autorizador_id"]:checked').length;
        if (marcados > MAX_APROBADORES) {
            input.checked = false;
            Swal.fire({
                toast: true,
                position: "top-end",
                icon: "info",
                title: `Máximo ${MAX_APROBADORES} aprobadores`,
                showConfirmButton: false,
                timer: 2200,
            });
            return;
        }
        _aprobadoresElegidos = _aprobadoresElegidos.filter((x) => x !== id).concat(id);
    } else {
        _aprobadoresElegidos = _aprobadoresElegidos.filter((x) => x !== id);
    }
    _pintarOrdenAprobadores();
}

async function cargarAutorizadores(nivelRiesgo) {
    const seccion = document.getElementById("seccionDestinatario");
    const grid = document.getElementById("gridAutorizadores");

    seccion.style.display = "block";
    grid.style.display = "";

    // ✏️ GV APROBADO EN EDICIÓN: el aprobador no cambia, se muestra fijo
    if (viajeEnEdicion && viajeEnEdicion.bloquearAprobador) {
        _renderAprobadorFijo();
        return;
    }
    grid.innerHTML =
        '<p style="padding: 15px; color: #6c757d; font-style: italic;">Buscando personal autorizado...</p>';

    try {
        const response = await fetch(
            `/qhse/management/autorizadores/${nivelRiesgo}`
        );
        const result = await response.json();

        if (!result.success || result.data.length === 0) {
            grid.innerHTML = `
                <div style="padding: 15px; color: #dc3545; background: #f8d7da; border-radius: 8px; width: 100%;">
                    <i class="fas fa-exclamation-triangle"></i>
                    No hay personal activo configurado para autorizar un riesgo <b>${nivelRiesgo.toUpperCase()}</b>.
                    Por favor, contacte a sistemas.
                </div>`;
            return;
        }

        // Se conservan los que ya estaban elegidos (si siguen en la lista de este nivel)
        const disponibles = result.data.map((u) => String(u.id));
        const previos = viajeEnEdicion?.aprobadores_ids?.length
            ? viajeEnEdicion.aprobadores_ids.map(String)
            : _aprobadoresElegidos;
        _aprobadoresElegidos = previos.filter((id) => disponibles.includes(id)).slice(0, MAX_APROBADORES);

        grid.innerHTML = `
            <div class="aprobadores-ayuda">
                <i class="fas fa-circle-info"></i>
                <span>Puedes elegir <b>de 1 a 3 aprobadores</b>. El primero que apruebe quedará como responsable del GV.</span>
                <span class="aprobadores-contador" id="contadorAprobadores">0/${MAX_APROBADORES} seleccionados</span>
            </div>`;

        result.data.forEach((user) => {
            const elegido = _aprobadoresElegidos.includes(String(user.id));
            grid.insertAdjacentHTML(
                "beforeend",
                `
                <label class="destinatario-card">
                    <input type="checkbox" name="autorizador_id" value="${user.id}" ${elegido ? "checked" : ""}
                        onchange="_alCambiarAprobador(this)">
                    <div class="card-content">
                        <div class="destinatario-avatar">
                            <i class="fas fa-user-tie"></i>
                        </div>
                        <div class="destinatario-info">
                            <h4>${user.nombre}</h4>
                            <span>${user.puesto}</span>
                            <small class="aprobador-orden"></small>
                        </div>
                        <div class="check-icon">
                            <i class="fas fa-check-circle"></i>
                        </div>
                    </div>
                </label>`
            );
        });

        _pintarOrdenAprobadores();
    } catch (error) {
        console.error("Error al obtener autorizadores:", error);
        grid.innerHTML =
            '<p style="color: red; padding: 15px;">Error de red al cargar autorizadores.</p>';
    }
}

// ====================================================================
// LÍMITES PARA CHECKBOXES DE EVALUACIÓN
// ====================================================================
function configurarLimitesEvaluacion() {
    // Límite para pregunta 7 (ev_carretera) - Máximo 2
    const carreteraChecks = document.querySelectorAll(
        'input[name="ev_carretera"]'
    );
    carreteraChecks.forEach((check) => {
        check.addEventListener("change", function () {
            const seleccionados = document.querySelectorAll(
                'input[name="ev_carretera"]:checked'
            );
            if (seleccionados.length > 2) {
                this.checked = false; // Desmarcamos el intento de sobrepasar el límite
                Swal.fire({
                    toast: true,
                    position: "top-end",
                    icon: "warning",
                    title: "Máximo 2 opciones permitidas",
                    showConfirmButton: false,
                    timer: 2000,
                });
            }
        });
    });

    // Límite para pregunta 8 (ev_otras) - Máximo 3 + Lógica "No aplica"
    const otrasChecks = document.querySelectorAll('input[name="ev_otras"]');
    otrasChecks.forEach((check) => {
        check.addEventListener("change", function () {
            const esNoAplica = this.parentElement.textContent.includes("No aplica");

            // Si marcó "No aplica", desmarcamos todas las demás
            if (this.checked && esNoAplica) {
                otrasChecks.forEach((c) => {
                    if (c !== this) c.checked = false;
                });
            }
            // Si marcó otra opción, quitamos la marca de "No aplica"
            else if (this.checked) {
                otrasChecks.forEach((c) => {
                    if (c.parentElement.textContent.includes("No aplica"))
                        c.checked = false;
                });
            }

            // Validar límite de 3
            const nuevosSeleccionados = document.querySelectorAll(
                'input[name="ev_otras"]:checked'
            );
            if (nuevosSeleccionados.length > 3) {
                this.checked = false;
                Swal.fire({
                    toast: true,
                    position: "top-end",
                    icon: "warning",
                    title: "Máximo 3 opciones permitidas",
                    showConfirmButton: false,
                    timer: 2000,
                });
            }
        });
    });
}

function guardarEvaluacion() {
    const form = document.getElementById("formEvaluacionRiesgo");
    if (!form) return;

    const categorias = [
        "ev_manejo",
        "ev_horas",
        "ev_vehiculos",
        "ev_comunicacion",
        "ev_clima",
        "ev_iluminacion",
        "ev_carretera",
        "ev_otras",
        "ev_animales",
        "ev_seguridad",
    ];

    let completo = true;
    let totalPuntos = 0;

    for (let cat of categorias) {
        // Usamos querySelectorAll para detectar múltiples checkboxes
        const seleccionados = form.querySelectorAll(`input[name="${cat}"]:checked`);
        if (seleccionados.length === 0) {
            completo = false;
            break;
        }
        // Sumamos todos los puntos de la categoría
        seleccionados.forEach((sel) => {
            totalPuntos += parseInt(sel.value) || 0;
        });
    }

    const radiactivoSeleccionado = form.querySelector(
        'input[name="ev_radiactivo"]:checked'
    );
    if (!radiactivoSeleccionado) completo = false;

    if (!completo) {
        Swal.fire({
            title: "Evaluación Incompleta",
            text: "Por favor seleccione al menos una opción para cada categoría.",
            icon: "warning",
            confirmButtonColor: "#0056b3",
        });
        return;
    }

    // Identificamos qué opción se seleccionó (0, 1, 2 o 3)
    const radiosRadiactivos = Array.from(
        form.querySelectorAll('input[name="ev_radiactivo"]')
    );
    const indexRadiactivo = radiosRadiactivos.indexOf(radiactivoSeleccionado);

    const esEquipoPesado = indexRadiactivo === 1;
    const esMaterialPeligroso = indexRadiactivo === 2 || indexRadiactivo === 3;

    const factorNocturno = form.querySelector(
        'input[name="ev_horario_nocturno"]'
    ).checked;
    const factorPocoSueno = form.querySelector(
        'input[name="ev_horas_dormidas"]'
    ).checked;
    const factorMedianoche = form.querySelector(
        'input[name="ev_rebase_medianoche"]'
    ).checked;
    const factor16Horas = form.querySelector(
        'input[name="ev_16hrs_despierto"]'
    ).checked;

    // =========================================================
    // PASO 1: EVALUAR RIESGO POR PUNTOS (NUEVOS RANGOS)
    // =========================================================
    let nivelPuntos = 1;

    if (totalPuntos <= 95) {
        nivelPuntos = 1; // BAJO
    } else if (totalPuntos <= 155) {
        nivelPuntos = 2; // MEDIO
    } else {
        nivelPuntos = 3; // ALTO (156 o superior)
    }

    // =========================================================
    // PASO 2: EVALUAR RIESGO POR FACTORES CRÍTICOS (PUNTO 11)
    // =========================================================
    let nivelFactores = 1;
    let motivoFactor = "";

    if (factorMedianoche || factor16Horas) {
        nivelFactores = 4; // MUY ALTO
        motivoFactor = "Factores Críticos (Medianoche o >16h despierto)";
    } else if (esMaterialPeligroso || factorNocturno || factorPocoSueno) {
        nivelFactores = 3; // ALTO
        motivoFactor = "Material Peligroso, Horario Nocturno o Fatiga";
    } else if (esEquipoPesado) {
        nivelFactores = 1; // BAJO
        motivoFactor = "Transporte de Equipo/Maquinaria";
    }

    // =========================================================
    // PASO 3: TOMAR EL RIESGO MÁS ALTO (PRIORIDAD ESTRICTA)
    // =========================================================
    let nivelFinal = Math.max(nivelPuntos, nivelFactores);
    let esRiesgoForzado = nivelFactores > nivelPuntos;

    let nivelInterno = "";
    let nivelRiesgoTexto = "";
    let cssClassBtn = "";
    let iconoSwal = "";
    let btnConfirmColor = "";
    let iconoBadge = "";
    let mensajeAdicional = "";

    switch (nivelFinal) {
        case 1:
            nivelInterno = "bajo";
            nivelRiesgoTexto = "Riesgo Bajo";
            cssClassBtn = "btn-riesgo-bajo";
            iconoSwal = "success";
            btnConfirmColor = "#28a745";
            iconoBadge = '<i class="fas fa-check-circle"></i>';
            mensajeAdicional = "El viaje puede proceder normalmente.";
            break;
        case 2:
            nivelInterno = "medio";
            nivelRiesgoTexto = "Riesgo Medio";
            cssClassBtn = "btn-riesgo-medio";
            iconoSwal = "warning";
            btnConfirmColor = "#ffc107";
            iconoBadge = '<i class="fas fa-exclamation-circle"></i>';
            mensajeAdicional = esRiesgoForzado
                ? `Se requieren precauciones adicionales. (Detectado por: ${motivoFactor})`
                : "Se requieren precauciones adicionales.";
            break;
        case 3:
            nivelInterno = "alto";
            nivelRiesgoTexto = "Riesgo Alto";
            cssClassBtn = "btn-riesgo-alto";
            iconoSwal = "warning";
            btnConfirmColor = "#fd7e14";
            iconoBadge = '<i class="fas fa-exclamation-triangle"></i>';
            mensajeAdicional = esRiesgoForzado
                ? `Se requiere aprobación especial y medidas de seguridad. (Detectado por: ${motivoFactor})`
                : "Se requiere aprobación especial y medidas de seguridad.";
            break;
        case 4:
            nivelInterno = "muy_alto";
            nivelRiesgoTexto = "Riesgo Muy Alto";
            cssClassBtn = "btn-riesgo-muy-alto";
            iconoSwal = "error";
            btnConfirmColor = "#dc3545";
            iconoBadge = '<i class="fas fa-ban"></i>';
            mensajeAdicional = esRiesgoForzado
                ? `Se recomienda mucha precaución. Requiere autorización de gerencia. (Detectado por: ${motivoFactor})`
                : "Se recomienda mucha precaución. Requiere autorización de gerencia.";
            break;
    }

    puntajeRiesgoTotal = totalPuntos;
    evaluacionRiesgoGuardada = true;

    cargarAutorizadores(nivelInterno);

    const btn = document.getElementById("btnEvaluacionRiesgo");
    if (btn) {
        btn.innerHTML = `<i class="fas fa-check-circle"></i> Evaluación: ${nivelRiesgoTexto} <br><small>(Clic para editar)</small>`;
        btn.classList.remove(
            "btn-riesgo-bajo",
            "btn-riesgo-medio",
            "btn-riesgo-alto",
            "btn-riesgo-muy-alto"
        );
        btn.classList.add("evaluacion-completada", cssClassBtn);
        btn.style = "";
    }

    gestionarModalEvaluacion(false);
    actualizarBotonEnviarSolicitud();

    Swal.fire({
        title: "Evaluación Guardada",
        html: `
            <div style="display: flex; flex-direction: column; align-items: center;">
                <div class="resultado-titulo">Nivel de Riesgo:</div>
                <div class="riesgo-badge ${cssClassBtn.replace(
            "btn-",
            "status-"
        )}">
                    ${iconoBadge} ${nivelRiesgoTexto}
                </div>
                <div class="resultado-mensaje">${mensajeAdicional}</div>
            </div>
        `,
        icon: iconoSwal,
        confirmButtonColor: btnConfirmColor,
        confirmButtonText: "Entendido",
        width: 500,
    });
}
// ====================================================================
// REUNIÓN PRE-CONVOY
// ====================================================================
function actualizarBotonReunionConvoy() {
    const btn = document.getElementById("btnReunionPreConvoy");
    if (!btn) return;

    if (contadorUnidades < 2) {
        btn.disabled = true;
        btn.classList.remove("btn-submit", "btn-secondary-convoy-completed");
        btn.classList.add("btn-secondary-convoy");
        btn.title = "Se requiere un mínimo de 2 unidades para un Convoy";
        btn.innerHTML = '<i class="fas fa-handshake"></i> Reunión Pre-convoy';
        return;
    }

    let conductoresCompletos = true;
    for (let i = 1; i <= contadorUnidades; i++) {
        const inputConductor = document.getElementById(`conductor-${i}`);
        if (!inputConductor || inputConductor.value.trim() === "") {
            conductoresCompletos = false;
            break;
        }
    }

    if (conductoresCompletos) {
        btn.disabled = false;
        btn.title = "Realizar o ver la reunión de convoy.";

        if (reunionPreConvoyGuardada) {
            btn.classList.add("btn-secondary-convoy-completed");
            btn.classList.remove("btn-secondary-convoy", "btn-submit");
            btn.innerHTML = '<i class="fas fa-check-circle"></i> Reunión Confirmada';
        } else {
            btn.classList.add("btn-secondary-convoy");
            btn.classList.remove("btn-submit", "btn-secondary-convoy-completed");
            btn.innerHTML = '<i class="fas fa-handshake"></i> Reunión Pre-convoy';
        }
    } else {
        btn.disabled = true;
        btn.classList.remove("btn-submit", "btn-secondary-convoy-completed");
        btn.classList.add("btn-secondary-convoy");
        btn.innerHTML = '<i class="fas fa-handshake"></i> Reunión Pre-convoy';
        btn.title =
            "Debe asignar el Nombre del Conductor en todas las unidades para activar la Reunión.";
    }

    actualizarBotonEnviarSolicitud();
}

function gestionarModalPreConvoy(abrir) {
    const modal = document.getElementById("modalPreConvoy");
    const liderSelect = document.getElementById("liderConvoy");

    if (abrir) {
        const conductoresDisponibles = obtenerConductoresUnidades();

        if (liderSelect) {
            liderSelect.innerHTML =
                '<option value="">Seleccione un conductor como Líder</option>';

            conductoresDisponibles.forEach((c) => {
                const option = document.createElement("option");
                // EL VALUE AHORA ES EL ID (O EL NOMBRE SI EL ID FALLA COMO RESPALDO)
                option.value = c.id || c.nombre;
                option.textContent = c.nombre;

                // Mantenemos la selección si ya había uno guardado
                if (datosReunionConvoy.lider_convoy_id == c.id) {
                    option.selected = true;
                }
                liderSelect.appendChild(option);
            });
        }

        const checklistItems = [
            "puntos_parada",
            "ruptura_convoy",
            "doc_vigente",
            "prevencion_acc",
            "contactos_emerg",
            "compromiso_lider",
        ];

        checklistItems.forEach((item) => {
            const savedValue = datosReunionConvoy[item];
            if (savedValue) {
                const radio = document.querySelector(
                    `input[name="checklist_${item}"][value="${savedValue}"]`
                );
                if (radio) radio.checked = true;
            }
        });

        if (modal) modal.classList.add("active");
        document.body.style.overflow = "hidden";
    } else {
        if (modal) modal.classList.remove("active");
        document.body.style.overflow = "auto";
    }
}
function obtenerConductoresUnidades() {
    const conductoresList = [];
    for (let i = 1; i <= contadorUnidades; i++) {
        const inputConductor = document.getElementById(`conductor-${i}`);
        if (inputConductor && inputConductor.value.trim() !== "") {
            conductoresList.push({
                id: inputConductor.dataset.conductorId || null,
                nombre: inputConductor.value.trim(),
            });
        }
    }
    return conductoresList;
}

function obtenerConductoresUnidades() {
    const conductoresList = [];
    for (let i = 1; i <= contadorUnidades; i++) {
        const inputConductor = document.getElementById(`conductor-${i}`);
        if (inputConductor && inputConductor.value.trim() !== "") {
            conductoresList.push({
                id: inputConductor.dataset.conductorId || null,
                nombre: inputConductor.value.trim(),
            });
        }
    }
    return conductoresList;
}

function gestionarModalPreConvoy(abrir) {
    const modal = document.getElementById("modalPreConvoy");
    const liderSelect = document.getElementById("liderConvoy");

    if (abrir) {
        const conductoresDisponibles = obtenerConductoresUnidades();

        if (liderSelect) {
            liderSelect.innerHTML =
                '<option value="">Seleccione un conductor como Líder</option>';

            conductoresDisponibles.forEach((c) => {
                const option = document.createElement("option");
                // EL VALUE AHORA ES EL ID (O EL NOMBRE SI EL ID FALLA COMO RESPALDO)
                option.value = c.id || c.nombre;
                option.textContent = c.nombre;

                // Mantenemos la selección si ya había uno guardado
                if (datosReunionConvoy.lider_convoy_id == c.id) {
                    option.selected = true;
                }
                liderSelect.appendChild(option);
            });
        }

        const checklistItems = [
            "puntos_parada",
            "ruptura_convoy",
            "doc_vigente",
            "prevencion_acc",
            "contactos_emerg",
            "compromiso_lider",
        ];

        checklistItems.forEach((item) => {
            const savedValue = datosReunionConvoy[item];
            if (savedValue) {
                const radio = document.querySelector(
                    `input[name="checklist_${item}"][value="${savedValue}"]`
                );
                if (radio) radio.checked = true;
            }
        });

        if (modal) modal.classList.add("active");
        document.body.style.overflow = "hidden";
    } else {
        if (modal) modal.classList.remove("active");
        document.body.style.overflow = "auto";
    }
}

function guardarPreConvoy() {
    const form = document.getElementById("formPreConvoy");
    const liderSelect = document.getElementById("liderConvoy");

    if (liderSelect?.value.trim() === "") {
        Swal.fire({
            title: "Líder No Seleccionado",
            text: "Debe seleccionar un conductor como Líder de Convoy.",
            icon: "warning",
            confirmButtonColor: "#0056b3",
        });
        return;
    }

    const checklistItems = [
        "puntos_parada",
        "ruptura_convoy",
        "doc_vigente",
        "prevencion_acc",
        "contactos_emerg",
        "compromiso_lider",
    ];

    const nombresChecklist = {
        puntos_parada: "Puntos de parada acordados",
        ruptura_convoy: "Procedimiento por ruptura de convoy",
        doc_vigente: "Documentación vigente",
        prevencion_acc: "Prevención de accidentes",
        contactos_emerg: "Contactos de emergencia",
        compromiso_lider: "Compromiso del líder",
    };

    let checklistCompleto = true;

    // AQUÍ ESTÁ EL CAMBIO: Guardamos el ID del líder, y también el nombre para validaciones visuales
    const data = {
        lider_convoy_id: liderSelect.value,
        lider_convoy_nombre: liderSelect.options[liderSelect.selectedIndex].text,
    };

    checklistItems.forEach((item) => {
        const checked = form.querySelector(
            `input[name="checklist_${item}"]:checked`
        );
        if (!checked) checklistCompleto = false;
        else data[item] = checked.value;
    });

    if (!checklistCompleto) {
        Swal.fire({
            title: "Checklist Incompleto",
            text: "Debe responder sí o no a todos los elementos del checklist de seguridad.",
            icon: "warning",
            confirmButtonColor: "#0056b3",
        });
        return;
    }

    let noAprobado = false;
    let noItemsHTML = "";

    for (const key in data) {
        // Excluimos las llaves del líder para que no interfieran con la validación de los "no"
        if (
            key !== "lider_convoy_id" &&
            key !== "lider_convoy_nombre" &&
            data[key] === "no"
        ) {
            noAprobado = true;
            noItemsHTML += `<li>${nombresChecklist[key] || key}</li>`;
        }
    }

    if (noAprobado) {
        Swal.fire({
            title: "Puntos sin confirmar",
            html: `Se marcaron con <strong>NO</strong> los siguientes puntos:<br><br>
                   <ul style="text-align: left; display: inline-block;">${noItemsHTML}</ul><br><br>
                   ¿Estás de acuerdo con esto? Recomendamos verificar nuevamente los puntos.`,
            icon: "warning",
            showCancelButton: true,
            confirmButtonText: "Sí, estoy de acuerdo",
            cancelButtonText: "Verificar nuevamente",
            confirmButtonColor: "#0056b3",
            cancelButtonColor: "#6c757d",
        }).then((result) => {
            if (result.isConfirmed) finalizarGuardadoPreConvoy(data, false);
        });
    } else {
        finalizarGuardadoPreConvoy(data, true);
    }
}

function finalizarGuardadoPreConvoy(data, todoAprobado) {
    datosReunionConvoy = data;
    reunionPreConvoyGuardada = true;
    gestionarModalPreConvoy(false);
    actualizarBotonReunionConvoy();

    Swal.fire({
        title: todoAprobado
            ? "Reunión Confirmada"
            : "Reunión Guardada con Observaciones",
        text: todoAprobado
            ? "La Reunión Pre-convoy ha sido registrada. La solicitud está lista para ser enviada."
            : "La Reunión Pre-convoy ha sido registrada con algunos puntos marcados en 'NO'.",
        icon: todoAprobado ? "success" : "info",
        confirmButtonColor: "#0056b3",
    });
}

// ====================================================================
// GESTIÓN DE PARADAS
// ====================================================================
function toggleSeccionParadas(mostrar) {
    const contenedor = document.getElementById("contenedorParadas");
    const lista = document.getElementById("listaParadas");

    if (contenedor) {
        if (mostrar) {
            contenedor.classList.remove("hidden");
            if (lista?.children.length === 0) agregarParada();
        } else {
            contenedor.classList.add("hidden");
            if (lista) lista.innerHTML = "";
            contadorParadas = 0;
        }
    }
}

function agregarParada() {
    if (contadorParadas >= MAX_PARADAS) {
        Swal.fire({
            title: "Límite de Paradas Alcanzado",
            text: `Solo se permiten hasta ${MAX_PARADAS} eventos por viaje.`,
            icon: "warning",
            confirmButtonColor: "#0056b3",
        });
        return;
    }

    contadorParadas++;
    const lista = document.getElementById("listaParadas");
    if (!lista) return;

    const paradasActuales = lista.querySelectorAll(".parada-item").length;
    if (paradasActuales % 4 === 0) {
        const nuevaFila = document.createElement("div");
        nuevaFila.classList.add("paradas-fila");
        nuevaFila.id = `paradas-fila-${Math.ceil((paradasActuales + 1) / 4)}`;
        lista.appendChild(nuevaFila);
    }

    const filas = lista.querySelectorAll(".paradas-fila");
    const ultimaFila = filas[filas.length - 1];
    const paradaDiv = document.createElement("div");
    paradaDiv.classList.add("parada-item");
    paradaDiv.id = `parada-${contadorParadas}`;
    paradaDiv.innerHTML = `
        <div class="parada-header">
            <span class="parada-titulo">Evento ${contadorParadas}</span>
            <button type="button" class="btn-remove-parada-compact" onclick="eliminarParada(${contadorParadas})" title="Eliminar Parada">
                <i class="fas fa-trash"></i>
            </button>
        </div>
        <div class="parada-body-compact">
            <div>
                <label class="parada-label-small">Propósito</label>
                <select name="paradas[${contadorParadas}][motivo]" class="form-control form-control-sm" required>
                    <option value="">Seleccione...</option>
                    <option value="Carga de Combustible">Combustible</option>
                    <option value="Alimentos">Alimentos</option>
                    <option value="Aseguramiento de Carga">Aseguramiento de Carga</option>
                    <option value="Notificacion de Reporte">Notificacion de Reporte</option>
                    <option value="Cambio de Conductor">Cambio de Conductor</option>
                </select>
            </div>
            <div>
                <label class="parada-label-small">Ubicación</label>
                <input type="text" name="paradas[${contadorParadas}][lugar]" class="form-control form-control-sm" placeholder="Lugar / Ciudad" required>
            </div>
        </div>`;

    ultimaFila.appendChild(paradaDiv);
    reorganizarParadas();
}

function eliminarParada(id) {
    const elemento = document.getElementById(`parada-${id}`);
    if (elemento) {
        elemento.remove();
        contadorParadas--;
        reorganizarParadas();

        const lista = document.getElementById("listaParadas");
        if (lista?.children.length === 0) {
            const inputNo = document.querySelector(
                'input[name="tiene_paradas"][value="no"]'
            );
            if (inputNo) inputNo.checked = true;
            toggleSeccionParadas(false);
        }
    }
}

function reorganizarParadas() {
    const lista = document.getElementById("listaParadas");
    if (!lista) return;

    const todasParadas = lista.querySelectorAll(".parada-item");
    const filas = lista.querySelectorAll(".paradas-fila");
    filas.forEach((fila) => fila.remove());

    if (todasParadas.length === 0) {
        contadorParadas = 0;
        return;
    }

    let contadorGlobal = 0;
    todasParadas.forEach((parada, index) => {
        contadorGlobal++;
        if (index % 4 === 0) {
            const nuevaFila = document.createElement("div");
            nuevaFila.classList.add("paradas-fila");
            nuevaFila.id = `paradas-fila-${Math.floor(index / 4) + 1}`;
            lista.appendChild(nuevaFila);
        }

        const filasActuales = lista.querySelectorAll(".paradas-fila");
        const ultimaFila = filasActuales[filasActuales.length - 1];

        const paradaTitulo = parada.querySelector(".parada-titulo");
        if (paradaTitulo) paradaTitulo.textContent = `Evento ${contadorGlobal}`;

        const select = parada.querySelector("select");
        const input = parada.querySelector('input[type="text"]');
        const btnEliminar = parada.querySelector(".btn-remove-parada-compact");

        if (select)
            select.setAttribute("name", `paradas[${contadorGlobal}][motivo]`);
        if (input) input.setAttribute("name", `paradas[${contadorGlobal}][lugar]`);
        if (btnEliminar) {
            btnEliminar.setAttribute("onclick", `eliminarParada(${contadorGlobal})`);
            btnEliminar.setAttribute("title", `Eliminar Evento ${contadorGlobal}`);
        }

        parada.id = `parada-${contadorGlobal}`;
        ultimaFila.appendChild(parada);
    });

    contadorParadas = contadorGlobal;
}

// ====================================================================
// GESTIÓN DE FORMULARIO PRINCIPAL
// ====================================================================
function gestionarModalFormulario(abrir) {
    const modal = document.getElementById("modalFormulario");

    if (abrir) {
        if (modal) {
            limpiarFormulario();

            // BLOQUE CORREGIDO: Solo buscar folio nuevo si vamos a ESCRIBIR uno nuevo
            if (!modoLectura) {
                cargarFolioEstimado();
            }

            modal.classList.add("active");
            document.body.style.overflow = "hidden";

            if (contadorUnidades === 0) agregarUnidad();
        }
    } else {
        // AL CERRAR
        Swal.fire({
            title: "¿Desea cerrar el formulario?",
            text: "Se perderán los datos no guardados de la solicitud actual.",
            icon: "warning",
            showCancelButton: true,
            confirmButtonText: "Sí, cerrar y limpiar",
            cancelButtonText: "Continuar editando",
            confirmButtonColor: "#dc3545",
            cancelButtonColor: "#0056b3",
        }).then((result) => {
            if (result.isConfirmed) {
                if (modal) modal.classList.remove("active");
                document.body.style.overflow = "auto";

                // LIMPIEZA PROFUNDA
                limpiarFormulario();
            }
        });
    }
}

// ====================================================================
// LIMPIEZA TOTAL DEL FORMULARIO Y VARIABLES GLOBALES
// ====================================================================
function limpiarFormulario() {
    console.log("Limpiando y restaurando formulario completo...");

    // 1. Resetear el formulario HTML nativo
    const formViaje = document.getElementById("formViaje");
    if (formViaje) formViaje.reset();

    // 2. Limpiar tabla de unidades
    const cuerpoTablaUnidades = document.getElementById("cuerpoTablaUnidades");
    if (cuerpoTablaUnidades) cuerpoTablaUnidades.innerHTML = "";

    // 3. Resetear contadores y estados lógicos
    contadorUnidades = 0;
    contadorParadas = 0;
    modoLectura = false;
    _salirModoEdicionUI(); // ✏️ Quita el modo edición (textos, botón y variable global)
    _salirModoDemoUI(); // 🎓 Quita el modo demo (si estaba activo)
    reunionPreConvoyGuardada = false;
    evaluacionRiesgoGuardada = false;
    puntajeRiesgoTotal = 0;
    unidadEnInspeccion = null;
    tipoVehiculoInspeccion = null;

    // 4. VACIAR OBJETOS GLOBALES DE DATOS
    Object.keys(datosInspeccionLigera).forEach(
        (key) => delete datosInspeccionLigera[key]
    );
    Object.keys(datosInspeccionPesada).forEach(
        (key) => delete datosInspeccionPesada[key]
    );
    datosReunionConvoy = {};
    fotosSubidas = { ligera: [], pesada: [] };

    // 5. Limpiar sección de Paradas
    const listaParadas = document.getElementById("listaParadas");
    if (listaParadas) listaParadas.innerHTML = "";
    toggleSeccionParadas(false);

    // 6. Limpiar UI general (Destino, Autorizadores, Fechas)
    const labelDestino = document.getElementById("labelDestinoSeleccionado");
    if (labelDestino) {
        labelDestino.textContent = "Seleccione Destino...";
        labelDestino.style.color = "#6c757d";
    }
    const inputDestinoHidden = document.getElementById("inputDestinoHidden");
    if (inputDestinoHidden) inputDestinoHidden.value = "";

    const gridAut = document.getElementById("gridAutorizadores");
    if (gridAut) gridAut.innerHTML = "";
    const secDest = document.getElementById("seccionDestinatario");
    if (secDest) secDest.style.display = "none";

    // 7. Limpiar Modales de Inspección y Evaluación
    document.getElementById("formInspeccionLigera")?.reset();
    document.getElementById("formInspeccionPesada")?.reset();
    document.getElementById("formEvaluacionRiesgo")?.reset();
    if (document.getElementById("comentariosInspeccionLigera"))
        document.getElementById("comentariosInspeccionLigera").value = "";
    if (document.getElementById("comentariosInspeccionPesada"))
        document.getElementById("comentariosInspeccionPesada").value = "";

    if (document.getElementById("previewContainerLigera"))
        document.getElementById("previewContainerLigera").style.display = "none";
    if (document.getElementById("previewContainerPesada"))
        document.getElementById("previewContainerPesada").style.display = "none";

    // 8. RESTAURAR ABSOLUTAMENTE TODOS LOS BLOQUEOS Y ESTILOS
    restaurarModoEscritura();

    // 9. RE-INICIALIZAR COMPONENTES (Fundamental para las fechas)
    inicializarFlatpickr(); // Vuelve a crear los calendarios que se destruyeron en modo lectura
    mostrarFechaActual();
    //cargarFolioEstimado();

    // 10. Restaurar Botones Base
    actualizarContadorUnidades();
    actualizarLabelTipoUnidad();
    actualizarBotonAgregar();
    actualizarBotonReunionConvoy();

    const btnEval = document.getElementById("btnEvaluacionRiesgo");
    if (btnEval) {
        btnEval.className = "btn-evaluacion";
        btnEval.innerHTML =
            '<i class="fas fa-list-check"></i> Realizar Evaluación del Viaje (Requerido)';
        btnEval.disabled = true;
        btnEval.style.opacity = "1";
        // RESTAURAR LA FUNCIÓN ORIGINAL DE EDICIÓN
        btnEval.setAttribute("onclick", "gestionarModalEvaluacion(true)");
    }

    // AÑADIR ESTO PARA PREVENIR EL MISMO ERROR EN LA REUNIÓN PRE-CONVOY
    const btnReunion = document.getElementById("btnReunionPreConvoy");
    if (btnReunion) {
        btnReunion.setAttribute("onclick", "gestionarModalPreConvoy(true)");
    }
}

// ====================================================================
// FUNCIÓN PARA QUITAR BLOQUEOS Y VOLVER AL MODO EDICIÓN
// ====================================================================
function restaurarModoEscritura() {
    // 1. Desbloquear Formulario Principal
    const modalPrincipal = document.getElementById("modalFormulario");
    if (modalPrincipal) {
        modalPrincipal
            .querySelectorAll("input, select, textarea, button")
            .forEach((el) => {
                el.disabled = false;
                el.style.pointerEvents = "auto";
                el.style.opacity = "1";
                el.style.cursor = "";
            });

        // Restaurar triggers visuales
        modalPrincipal
            .querySelectorAll('[id^="vehicle-trigger-"], #wrapperDestino')
            .forEach((el) => {
                el.style.pointerEvents = "auto";
                el.style.cursor = "pointer";
            });

        // Asegurar que el botón agregar unidad sea visible
        const btnAgregar = document.getElementById("btnAgregarUnidad");
        if (btnAgregar) btnAgregar.style.display = "";
    }
    // Asegurar que el botón agregar unidad sea visible
    const btnAgregar = document.getElementById("btnAgregarUnidad");
    if (btnAgregar) btnAgregar.style.display = "";

    // NUEVO: Asegurar que el botón agregar parada sea visible
    modalPrincipal
        .querySelectorAll('[onclick*="agregarParada"]')
        .forEach((btn) => {
            btn.style.display = "";
        });
    // 2. Desbloquear Modales de Inspección (Ligera y Pesada)
    const modalesInspeccion = ["modalInspeccionLigera", "modalInspeccionPesada"];
    modalesInspeccion.forEach((id) => {
        const mod = document.getElementById(id);
        if (mod) {
            mod.querySelectorAll("input, select, textarea, button").forEach((el) => {
                el.disabled = false;
                el.style.pointerEvents = "auto";
                el.style.opacity = "1";
                // ¡AQUÍ ESTÁ LA MAGIA! Si es un botón, lo volvemos a mostrar
                if (el.tagName === "BUTTON") {
                    el.style.display = "";
                }
            });
            // Reactivar zona para arrastrar fotos
            const seccFotos = mod.querySelector(
                '[id^="dropZone"], [id^="evidenciaInspeccion"]'
            );
            if (seccFotos && seccFotos.closest(".form-group")) {
                seccFotos.closest(".form-group").setAttribute("style", "");
            }
        }
    });

    // 3. Desbloquear Modal Evaluación de Riesgo
    const modEval = document.getElementById("modalEvaluacion");
    if (modEval) {
        // Habilitar inputs y restaurar botones
        modEval.querySelectorAll("input, select, button").forEach((el) => {
            el.disabled = false;
            el.style.pointerEvents = "auto";
            el.style.opacity = "1";

            // Si es botón, lo volvemos a mostrar
            if (el.tagName === "BUTTON") {
                el.style.display = "";
            }

            // Desbloquear también al elemento padre (los div/label que envuelven los radios)
            if (el.parentElement) {
                el.parentElement.style.pointerEvents = "auto";
                el.parentElement.style.opacity = "1";
            }
        });

        // Quitar estilos de bloqueo de las etiquetas (labels)
        modEval.querySelectorAll("label").forEach((lbl) => {
            lbl.style.opacity = "1";
            lbl.style.color = "";
            lbl.style.fontWeight = "";
            lbl.style.pointerEvents = "auto";
        });

        // Limpiar marcas de botones ocultos
        modEval.querySelectorAll(".btn-guardar-oculto").forEach((btn) => {
            btn.classList.remove("btn-guardar-oculto");
        });
    }

    // 4. Desbloquear Modal Pre-Convoy
    const modConvoy = document.getElementById("modalPreConvoy");
    if (modConvoy) {
        modConvoy.querySelectorAll("input, select, button").forEach((el) => {
            el.disabled = false;
            el.style.pointerEvents = "auto";
            el.style.opacity = "1";
            // Volver a mostrar los botones
            if (el.tagName === "BUTTON") {
                el.style.display = "";
            }
        });
    }

    // 5. Restaurar Footer Original
    const footerOriginal = document.getElementById("_footerOriginal");
    const footerLectura = document.getElementById("_footerLectura");
    if (footerOriginal) {
        footerOriginal.style.display = "";
        footerOriginal.id = ""; // Se quita el ID temporal
    }
    if (footerLectura) footerLectura.remove(); // Se elimina el botón "Cerrar" del modo lectura

    // 6. Restaurar textos de la sección del Autorizador (Blade original)
    _aprobadoresElegidos = [];
    const seccionDestinatario = document.getElementById("seccionDestinatario");
    if (seccionDestinatario) {
        const tituloH3 = seccionDestinatario.querySelector(".form-section-title");
        if (tituloH3) {
            tituloH3.innerHTML =
                '<i class="fas fa-paper-plane"></i> Enviar solicitud a: <span class="required">*</span>';
        }
        const subtituloP = seccionDestinatario.querySelector(
            ".destinatario-subtitle"
        );
        if (subtituloP) {
            subtituloP.style.display = "block"; // Volver a mostrar las instrucciones
        }
    }
}
// ====================================================================
// FUNCIÓN DE VALIDACIÓN COMPLETA PARA ENVÍO DE SOLICITUD
// ====================================================================
function validarSolicitudCompleta() {
    const form = document.getElementById("formViaje");

    // =========================================================
    // 1. VALIDACIÓN DEL DESTINO DEL VIAJE
    // =========================================================
    const destinoHidden = document.getElementById("inputDestinoHidden");
    const destinoEspecifico = document.getElementById("destinoEspecifico");
    const wrapperDestino = document.getElementById("wrapperDestino");

    if (!destinoHidden || destinoHidden.value.trim() === "") {
        mostrarError({
            titulo: "Región de Destino Faltante",
            texto:
                "Abra el menú desplegable y seleccione el Estado y Municipio al que se dirige el viaje.",
            elementoScroll: wrapperDestino,
            claseAnimacion: "error-shake",
        });
        return false;
    }

    if (!destinoEspecifico || destinoEspecifico.value.trim() === "") {
        mostrarError({
            titulo: "Dirección Exacta Faltante",
            texto:
                "Escriba el nombre de la instalación, pozo, empresa o la dirección específica a donde se dirige.",
            elementoFocus: destinoEspecifico,
            elementoScroll: destinoEspecifico,
            claseAnimacion: "error-shake",
        });
        return false;
    }

    // =========================================================
    // 2. VALIDACIÓN DETALLES DEL TRAYECTO
    // =========================================================
    const origen = form.querySelector('input[name="origen"]');
    if (!origen || origen.value.trim() === "") {
        mostrarError({
            titulo: "Lugar de Salida Faltante",
            texto: "Indique la ciudad, instalación o base de donde partirá el viaje.",
            elementoFocus: origen,
            elementoScroll: origen,
            claseAnimacion: "error-shake",
        });
        return false;
    }

    const llegada = form.querySelector('input[name="llegada"]');
    if (!llegada || llegada.value.trim() === "") {
        mostrarError({
            titulo: "Lugar de Llegada Faltante",
            texto: "Indique el destino final exacto al que llegará el viaje.",
            elementoFocus: llegada,
            elementoScroll: llegada,
            claseAnimacion: "error-shake",
        });
        return false;
    }

    const fechaInicio = document.getElementById("fechaInicioViaje");
    if (!fechaInicio || fechaInicio.value.trim() === "") {
        mostrarError({
            titulo: "Fecha de Salida Faltante",
            texto:
                "Seleccione en el calendario la fecha programada para iniciar el viaje.",
            elementoFocus: fechaInicio,
            elementoScroll: fechaInicio,
        });
        return false;
    }

    const fechaFin = document.getElementById("fechaFinViaje");
    if (!fechaFin || fechaFin.value.trim() === "") {
        mostrarError({
            titulo: "Fecha de Retorno Faltante",
            texto:
                "Seleccione en el calendario la fecha estimada en la que concluirá el viaje.",
            elementoFocus: fechaFin,
            elementoScroll: fechaFin,
        });
        return false;
    }

    const horaInicio = document.getElementById("horaInicioViaje");
    if (!horaInicio || horaInicio.value.trim() === "") {
        mostrarError({
            titulo: "Hora de Salida Faltante",
            texto:
                "Indique la hora exacta a la que el vehículo comenzará el trayecto.",
            elementoFocus: horaInicio,
            elementoScroll: horaInicio,
        });
        return false;
    }

    const horaFin = document.getElementById("horaFinViaje");
    if (!horaFin || horaFin.value.trim() === "") {
        mostrarError({
            titulo: "Hora de Término Faltante",
            texto: "Indique la hora estimada a la que terminará el viaje.",
            elementoFocus: horaFin,
            elementoScroll: horaFin,
        });
        return false;
    }

    // =========================================================
    // 3. VALIDACIÓN EXHAUSTIVA DE PARADAS INTERMEDIAS
    // =========================================================
    const tieneParadas = document.querySelector(
        'input[name="tiene_paradas"]:checked'
    )?.value;
    let requiereCambioConductor = false; // Variable para rastrear si se seleccionó cambio de conductor
    let selectCambioConductor = null; // Para hacer focus si hay error

    if (tieneParadas === "si") {
        const listaParadas = document.getElementById("listaParadas");
        if (!listaParadas || listaParadas.children.length === 0) {
            mostrarError({
                titulo: "Bloque de Paradas Vacío",
                texto:
                    "Usted indicó que realizará evento, pero no ha registrado ninguna en el sistema.",
                elementoScroll: document.querySelector(".radio-group-paradas"),
            });
            return false;
        }

        const itemsParadas = listaParadas.querySelectorAll(".parada-item");
        for (let i = 0; i < itemsParadas.length; i++) {
            const parada = itemsParadas[i];
            const select = parada.querySelector("select");
            const inputLugar = parada.querySelector('input[type="text"]');

            if (!select?.value) {
                mostrarError({
                    titulo: `Motivo Faltante en Evento #${i + 1}`,
                    texto:
                        "Seleccione la razón o propósito por el cual se detendrá en esta ubicación.",
                    elementoFocus: select,
                    elementoScroll: parada,
                    claseAnimacion: "error-shake",
                });
                return false;
            }

            // NUEVO: Detectar si el motivo es "Cambio de Conductor"
            if (select.value === "Cambio de Conductor") {
                requiereCambioConductor = true;
                selectCambioConductor = select; // Guardamos el select para hacerle focus en caso de error
            }

            if (!inputLugar?.value.trim()) {
                mostrarError({
                    titulo: `Ubicación Faltante en Evento #${i + 1}`,
                    texto:
                        "Escriba el nombre del lugar, gasolinera o punto de control donde realizará esta parada.",
                    elementoFocus: inputLugar,
                    elementoScroll: parada,
                    claseAnimacion: "error-shake",
                });
                return false;
            }
        }
    }

    // =========================================================
    // 3.5. VALIDACIÓN DE CAMBIO DE CONDUCTOR VS RELEVOS
    // =========================================================
    if (requiereCambioConductor) {
        // Contamos cuántos pasajeros tienen la clase 'es-relevo' en todo el formulario
        const relevosAsignados = document.querySelectorAll(
            ".pasajero-input-group.es-relevo"
        ).length;

        if (relevosAsignados === 0) {
            mostrarError({
                titulo: "Falta Segundo Conductor",
                texto:
                    "Has programado un envento por <strong>Cambio de Conductor</strong>, pero no has asignado a ningún Segundo Conductor (Relevo) en las unidades.<br><br>Por favor, asigna un relevo dando clic en el icono de usuario <i class='fas fa-people-arrows' style='color:#334c95;'></i> de algún pasajero, o cambia el motivo de la parada.",
                icono: "error",
                color: "#dc3545", // Rojo para indicar error crítico
                elementoFocus: selectCambioConductor,
                elementoScroll: selectCambioConductor,
                claseAnimacion: "error-shake",
            });
            return false;
        }
    }
    // =========================================================
    // 4. VALIDACIÓN ESTRUCTURAL DE UNIDADES VEHICULARES
    // =========================================================
    if (contadorUnidades === 0) {
        Swal.fire({
            title: "Registro Sin Unidades",
            text: "Debe agregar al menos un vehículo y asignar a su respectivo conductor para poder procesar el gerenciamiento.",
            icon: "warning",
            confirmButtonColor: "#0056b3",
        });
        return false;
    }

    // =========================================================
    // 5. VALIDACIÓN INDIVIDUAL DE CADA UNIDAD ASIGNADA
    // =========================================================
    for (let i = 1; i <= contadorUnidades; i++) {
        const fila = document.getElementById(`unidad-${i}`);
        if (!fila) continue;

        // 5A. Selección de Vehículo
        const vehiculoHidden = document.getElementById(`vehicle-hidden-${i}`);
        if (!vehiculoHidden?.value) {
            mostrarError({
                titulo: `Vehículo Faltante en Unidad #${i}`,
                texto:
                    "Despliegue el menú de vehículos y asigne qué equipo se utilizará en esta posición.",
                elementoScroll: fila,
                claseAnimacion: "error-shake",
            });
            return false;
        }

        // 5B. Estado de la Inspección Vehicular
        const btnInspeccion = document.getElementById(`btn-inspeccion-${i}`);
        if (!btnInspeccion || btnInspeccion.dataset.realizada !== "true") {
            mostrarError({
                titulo: `Inspección Vehicular Pendiente`,
                texto: `Es indispensable realizar y guardar el registro de la inspección pre-viaje para la <strong>Unidad #${i}</strong>.`,
                icono: "error",
                color: "#dc3545",
                elementoScroll: btnInspeccion,
                claseAnimacion: "pulse-animation",
            });
            return false;
        }

        // 5C. Asignación del Conductor Principal
        const conductorInput = document.getElementById(`conductor-${i}`);
        if (!conductorInput?.value.trim()) {
            mostrarError({
                titulo: `Conductor Faltante en Unidad #${i}`,
                texto: `Busque y asigne el nombre del conductor principal responsable de operar este vehículo.`,
                elementoFocus: conductorInput,
                elementoScroll: fila,
            });
            return false;
        }

        if (!conductorValidado(i)) {
            mostrarError({
                titulo: `Verifique el Conductor de la Unidad #${i}`,
                texto: `El conductor se debe elegir de la lista. Escriba parte del nombre y selecciónelo.`,
                elementoFocus: conductorInput,
                elementoScroll: fila,
            });
            return false;
        }

        // 5C-2. Vigencias del conductor (licencia y manejo defensivo)
        const vigLic = document.getElementById(`vigencia-lic-${i}`);
        const vigMan = document.getElementById(`vigencia-man-${i}`);
        if (_vigenciaVacia(vigLic?.value) || _vigenciaVacia(vigMan?.value)) {
            // Se intentan cargar de nuevo desde las licencias del conductor
            const conductorLista = buscarConductorExacto(conductorInput.value);
            if (conductorLista) {
                actualizarDatosConductor(i, conductorLista.nombre);
                if (Swal.isVisible()) return false; // salió la alerta de documentación vencida/no registrada
            }

            if (_vigenciaVacia(vigLic?.value) || _vigenciaVacia(vigMan?.value)) {
                mostrarError({
                    titulo: `Vigencias sin cargar en Unidad #${i}`,
                    texto: `No se pudieron cargar las vigencias de licencia y manejo defensivo del conductor. Vuelva a elegirlo de la lista.`,
                    elementoFocus: conductorInput,
                    elementoScroll: fila,
                });
                return false;
            }
        }

        // 5D. Registro de Alcoholimetría
        const alcoholPct = document.getElementById(`alcohol-pct-${i}`);
        if (!alcoholPct?.value.trim()) {
            mostrarError({
                titulo: `Registro de Alcoholimetría Faltante`,
                texto: `Debe ingresar el resultado numérico de la prueba de alcoholimetría aplicada al conductor de la Unidad #${i}.`,
                elementoFocus: alcoholPct,
                elementoScroll: fila,
            });
            return false;
        } else if (parseFloat(alcoholPct.value) > 0.4) {
            mostrarError({
                titulo: `Conductor Fuera de Norma`,
                texto: `El nivel de alcohol registrado (${alcoholPct.value}%) en la Unidad #${i} excede el límite máximo permitido de 0.4%. El conductor no es apto para el viaje.`,
                icono: "error",
                color: "#dc3545",
                elementoFocus: alcoholPct,
                elementoScroll: fila,
            });
            return false;
        }

        // 5E. Registro de Presión Arterial
        const presionValor = document.getElementById(`presion-valor-${i}`);
        if (!presionValor?.value.trim()) {
            mostrarError({
                titulo: `Presión Arterial Faltante`,
                texto: `Ingrese los valores sistólicos y diastólicos (ej. 120/80) del conductor en la Unidad #${i}.`,
                elementoFocus: presionValor,
                elementoScroll: fila,
            });
            return false;
        }

        // 5F. Control Médico
        const medicamentoSelect = document.getElementById(`medicamento-${i}`);
        if (!medicamentoSelect?.value) {
            mostrarError({
                titulo: `Control de Medicamentos Faltante`,
                texto: `Especifique seleccionando 'Sí' o 'No' respecto al consumo actual de medicamentos del conductor en la Unidad #${i}.`,
                elementoFocus: medicamentoSelect,
                elementoScroll: fila,
            });
            return false;
        }

        const medicamentoNombre = document.getElementById(
            `medicamento-nombre-${i}`
        );
        if (
            medicamentoSelect.value === "si" &&
            (!medicamentoNombre || !medicamentoNombre.value.trim())
        ) {
            mostrarError({
                titulo: `Sustancia Activa No Especificada`,
                texto: `Debido a que marcó consumo médico activo en la Unidad #${i}, es estrictamente necesario redactar el nombre del medicamento.`,
                elementoFocus: medicamentoNombre,
                elementoScroll: fila,
            });
            return false;
        }

        // 5G. Gestión de Sueño
        const dormir = document.getElementById(`dormir-${i}`);
        const levantar = document.getElementById(`levantar-${i}`);
        if (!dormir?.value.trim()) {
            mostrarError({
                titulo: `Inicio de Descanso Faltante`,
                texto: `Establezca la hora exacta en la que el conductor de la Unidad #${i} comenzó su ciclo de sueño.`,
                elementoFocus: dormir,
                elementoScroll: fila,
            });
            return false;
        }
        if (!levantar?.value.trim()) {
            mostrarError({
                titulo: `Fin de Descanso Faltante`,
                texto: `Establezca la hora exacta en la que el conductor de la Unidad #${i} finalizó su ciclo de sueño.`,
                elementoFocus: levantar,
                elementoScroll: fila,
            });
            return false;
        }
    }

    // =========================================================
    // 6. VALIDACIÓN DE CONVOY (MÚLTIPLES UNIDADES)
    // =========================================================
    const btnReunionPreConvoy = document.getElementById("btnReunionPreConvoy");
    if (contadorUnidades > 1 && !reunionPreConvoyGuardada) {
        mostrarError({
            titulo: "Protocolo Pre-Convoy Incompleto",
            texto:
                "El sistema detecta múltiples unidades. Por normatividad, debe ejecutar y respaldar la lista de verificación en la Reunión Pre-Convoy.",
            icono: "warning",
            color: "#f08a1f",
            elementoScroll: btnReunionPreConvoy,
            claseAnimacion: "pulse-animation",
        });
        return false;
    }

    // =========================================================
    // 7. CERTIFICACIÓN DE LA EVALUACIÓN DE RIESGOS
    // =========================================================
    const btnEvaluacionRiesgo = document.getElementById("btnEvaluacionRiesgo");
    if (!evaluacionRiesgoGuardada) {
        mostrarError({
            titulo: "Matriz de Riesgo Faltante",
            texto:
                "Antes de someter este gerenciamiento a escrutinio, es indispensable ponderar y calcular el nivel de riesgo del trayecto empleando el módulo de Evaluación.",
            elementoScroll: btnEvaluacionRiesgo,
            claseAnimacion: "pulse-animation",
        });
        return false;
    }

    // =========================================================
    // 8. VALIDACIÓN DEL AUTORIZADOR
    // =========================================================
    const autorizadorSeleccionado = document.querySelector(
        'input[name="autorizador_id"]:checked'
    );
    if (!autorizadorSeleccionado) {
        const seccionDestinatario = document.getElementById("seccionDestinatario");
        mostrarError({
            titulo: "Aprobador No Seleccionado",
            texto:
                "Debe designar a la autoridad correspondiente que será responsable de revisar y emitir la aprobación final de esta solicitud.",
            elementoScroll: seccionDestinatario,
            claseAnimacion: "pulseWarning",
        });
        return false;
    }

    return true; // Todas las validaciones pasaron
}

// ====================================================================
// FUNCIÓN MAESTRA PARA MOSTRAR ERRORES Y SCROLL SIN REBOTES
// ====================================================================
function mostrarError(config) {
    if (config.elementoScroll) {
        config.elementoScroll.scrollIntoView({
            behavior: "smooth",
            block: "center",
        });

        if (config.claseAnimacion) {
            config.elementoScroll.classList.add(config.claseAnimacion);
            setTimeout(
                () => config.elementoScroll.classList.remove(config.claseAnimacion),
                2000
            );
        }
    }

    Swal.fire({
        title: config.titulo,
        html: config.texto,
        icon: config.icono || "warning",
        confirmButtonColor: config.color || "#0056b3",
        returnFocus: false,
    }).then(() => {
        if (config.elementoFocus) {
            config.elementoFocus.focus({ preventScroll: true });
        }
    });
}

// AÑADE ESTA FUNCIÓN AL INICIO DE TU ARCHIVO
function convertirFechaParaMySQL(fechaDMA) {
    if (!fechaDMA) return "";

    // Limpiar caracteres de escape
    fechaDMA = fechaDMA.replace(/\\/g, "");

    // Si ya está en formato YYYY-MM-DD, devolverlo
    if (/^\d{4}-\d{2}-\d{2}$/.test(fechaDMA)) {
        return fechaDMA;
    }

    // Convertir de DD/MM/YYYY a YYYY-MM-DD
    const partes = fechaDMA.split(/[\/\-]/);
    if (partes.length === 3) {
        const dia = partes[0].padStart(2, "0");
        const mes = partes[1].padStart(2, "0");
        const año = partes[2];
        const fechaMySQL = `${año}-${mes}-${dia}`;
        console.log("Fecha convertida:", fechaDMA, "->", fechaMySQL);
        return fechaMySQL;
    }

    return fechaDMA;
}

// ====================================================================
// FUNCIÓN PARA ENVIAR SOLICITUD AL BACKEND
// ====================================================================
function enviarSolicitudAJAX() {
    const esEdicion = !!(viajeEnEdicion && viajeEnEdicion.id);
    const esDemo = DEMO.activo;

    Swal.fire({
        title: esEdicion ? "Guardando cambios..." : "Guardando solicitud...",
        text: "Por favor espere",
        allowOutsideClick: false,
        didOpen: () => {
            Swal.showLoading();
        },
    });

    const fechaSolicitud = convertirFechaParaMySQL(
        document.getElementById("fechaSolicitudHidden")?.value || ""
    );
    const fechaInicio = convertirFechaParaMySQL(
        document.getElementById("fechaInicioViaje")?.value || ""
    );
    const fechaFin = convertirFechaParaMySQL(
        document.getElementById("fechaFinViaje")?.value || ""
    );

    const data = {
        fecha_solicitud: fechaSolicitud,
        solicitante: document.getElementById("solicitante")?.value || "",
        area: document.getElementById("area")?.value || "", // Cambio aquí
        destino_predefinido:
            document.getElementById("inputDestinoHidden")?.value || "",
        destino_especifico:
            document.getElementById("destinoEspecifico")?.value || "",
        origen: document.querySelector('input[name="origen"]')?.value || "",
        llegada: document.querySelector('input[name="llegada"]')?.value || "",
        fecha_inicio: fechaInicio,
        fecha_fin: fechaFin,
        hora_inicio: document.getElementById("horaInicioViaje")?.value || "",
        hora_fin: document.getElementById("horaFinViaje")?.value || "",
        tiene_paradas:
            document.querySelector('input[name="tiene_paradas"]:checked')?.value ||
            "no",
        autorizador_id: _idsAprobadoresElegidos()[0] || "",
        autorizador2_id: _idsAprobadoresElegidos()[1] || "",
        autorizador3_id: _idsAprobadoresElegidos()[2] || "",
        riesgo_puntaje: puntajeRiesgoTotal || 0,
        riesgo_nivel: document
            .getElementById("btnEvaluacionRiesgo")
            ?.textContent.includes("Bajo")
            ? "bajo"
            : document
                .getElementById("btnEvaluacionRiesgo")
                ?.textContent.includes("Medio")
                ? "medio"
                : document
                    .getElementById("btnEvaluacionRiesgo")
                    ?.textContent.includes("Muy Alto")
                    ? "muy_alto"
                    : "alto",
        // --------------------------------------
    };

    // Recolectar paradas
    data.paradas = [];
    if (data.tiene_paradas === "si") {
        const paradas = document.querySelectorAll(".parada-item");
        paradas.forEach((parada, index) => {
            const select = parada.querySelector("select");
            const input = parada.querySelector('input[type="text"]');
            data.paradas.push({
                index: index + 1,
                motivo: select?.value || "",
                lugar: input?.value || "",
            });
        });
    }

    // Recolectar unidades
    data.unidades = [];
    for (let i = 1; i <= contadorUnidades; i++) {
        const unidad = recolectarUnidad(i);
        if (unidad) data.unidades.push(unidad);
    }

    // Recolectar evaluación de riesgo
    if (evaluacionRiesgoGuardada) {
        data.evaluacion_riesgo = recolectarEvaluacionRiesgo();
    }

    // Recolectar reunión pre-convoy
    if (reunionPreConvoyGuardada) {
        data.reunion_pre_convoy = datosReunionConvoy;
    }

    const urlGuardado = esEdicion
        ? `/qhse/management/journeys/${viajeEnEdicion.id}/update`
        : "/qhse/management/journeys/store";

    fetch(urlGuardado, {
        method: esEdicion ? "PUT" : "POST",
        headers: {
            "Content-Type": "application/json",
            "X-CSRF-TOKEN": document.querySelector('meta[name="csrf-token"]')
                ?.content,
            Accept: "application/json",
        },
        body: JSON.stringify(data),
    })
        .then(async (response) => {
            // 1. Leemos LA RESPUESTA CRUDA COMO TEXTO
            const text = await response.text();

            // 2. Buscamos dónde empieza realmente el JSON ignorando la basura de PHP
            const jsonStartIndex = text.indexOf("{");

            if (jsonStartIndex === -1) {
                throw new Error(
                    "El servidor no devolvió un JSON válido. Respuesta: " +
                    text.substring(0, 100)
                );
            }

            // 3. Recortamos el texto para quedarnos solo con lo que importa
            const jsonString = text.substring(jsonStartIndex);

            try {
                // 4. Convertimos a JSON seguro
                return JSON.parse(jsonString);
            } catch (e) {
                throw new Error(
                    "Error al parsear el JSON limpio. Respuesta: " +
                    jsonString.substring(0, 100)
                );
            }
        })
        .then((result) => {
            // SI LLEGÓ AQUÍ, EL JSON ES VÁLIDO (AUNQUE PHP HAYA LLORADO)
            if (result.success) {
                Swal.fire({
                    title: esDemo ? "¡GV Demo creado!" : esEdicion ? "¡GV Actualizado!" : "¡Viaje Registrado!",
                    html: esEdicion
                        ? `${result.message}<br><br><span style="font-size: 1.2em;">Folio: <strong>${result.folio}</strong></span><br><small style="color:#6c757d;">El cambio quedó registrado en el Historial de Actividad.</small>`
                        : `${result.message}<br><br><span style="font-size: 1.2em;">Folio${esDemo ? " de práctica" : " asignado"}: <strong>${result.folio}</strong></span>`,
                    icon: "success",
                    confirmButtonColor: "#0056b3",
                }).then(() => {
                    document
                        .getElementById("modalFormulario")
                        ?.classList.remove("active");
                    document.body.style.overflow = "auto";
                    limpiarFormulario(); // <-- ESTO CERRARÁ TU FORMULARIO
                    if (typeof cargarViajes === "function") cargarViajes(currentPage);
                });
            } else {
                Swal.fire(
                    "Error",
                    result.message || "Error al guardar el viaje",
                    "error"
                );
            }
        })
        .catch((error) => {
            console.error("Error de Red/Parseo:", error);
            Swal.fire({
                title: "Error procesando solicitud",
                text: esEdicion
                    ? "Los cambios pudieron haberse guardado, pero la respuesta del servidor falló. Recarga la página para verificar."
                    : "El viaje pudo haberse guardado, pero la respuesta del servidor falló. Recarga la página para verificar.",
                icon: "warning",
                confirmButtonColor: "#dc3545",
            }).then(() => {
                // Por seguridad, recargamos la tabla para que veas si se guardó
                if (typeof cargarViajes === "function") cargarViajes(currentPage);
            });
        });
}

// ====================================================================
// FUNCIÓN AUXILIAR PARA RECOLECTAR UNA UNIDAD
// ====================================================================
function recolectarUnidad(numero) {
    const unidad = {};

    unidad.vehiculo =
        document.getElementById(`vehicle-hidden-${numero}`)?.value || "";
    unidad.tipo_vehiculo =
        document.getElementById(`tipo-vehiculo-${numero}`)?.textContent || "";

    const conductorInput = document.getElementById(`conductor-${numero}`);
    unidad.conductor = conductorInput?.value || "";
    const conductorBD = buscarConductorExacto(unidad.conductor);
    unidad.conductor_id = conductorInput?.dataset.conductorId || conductorBD?.id || null;

    unidad.alcohol_pct =
        document.getElementById(`alcohol-pct-${numero}`)?.value || "0.0";
    unidad.presion_valor =
        document.getElementById(`presion-valor-${numero}`)?.value || "";
    unidad.toma_medicamento =
        document.getElementById(`medicamento-${numero}`)?.value || "";
    unidad.medicamento_nombre =
        document.getElementById(`medicamento-nombre-${numero}`)?.value || "";

    unidad.vigencia_lic =
        document.getElementById(`vigencia-lic-${numero}`)?.value || "";
    unidad.vigencia_man =
        document.getElementById(`vigencia-man-${numero}`)?.value || "";

    // Respaldo: si por algún flujo el campo quedó vacío, se toman de los datos del conductor
    if (_vigenciaVacia(unidad.vigencia_lic) || _vigenciaVacia(unidad.vigencia_man)) {
        const vig = vigenciasDelConductor(unidad.conductor, unidad.tipo_vehiculo.includes("Pesada"));
        if (vig) {
            if (_vigenciaVacia(unidad.vigencia_lic)) unidad.vigencia_lic = vig.lic;
            if (_vigenciaVacia(unidad.vigencia_man)) unidad.vigencia_man = vig.man;
        }
    }

    unidad.hora_dormir = document.getElementById(`dormir-${numero}`)?.value || "";
    unidad.hora_levantar =
        document.getElementById(`levantar-${numero}`)?.value || "";
    unidad.total_dormidas =
        document.getElementById(`total-hrs-dormidas-${numero}`)?.value || "0:00";
    unidad.horas_despierto =
        document.getElementById(`horas-despierto-${numero}`)?.value || "0:00";
    unidad.horas_viaje =
        document.getElementById(`horas-viaje-${numero}`)?.value || "0:00";
    unidad.total_finalizar =
        document.getElementById(`total-hrs-finalizar-${numero}`)?.value || "0:00";

    unidad.pasajeros = [];
    const containerPasajeros = document.getElementById(
        `pasajeros-unidad-${numero}`
    );
    if (containerPasajeros) {
        const filas = containerPasajeros.querySelectorAll(".pasajero-input-group");
        filas.forEach((fila) => {
            const index = fila.dataset.index;
            const input = fila.querySelector("input");
            if (input && input.value.trim()) {
                const pasajero = {
                    // AQUÍ CAPTURAMOS EL ID DEL PASAJERO/RELEVO
                    id: input.dataset.conductorId || null,
                    nombre: input.value,
                    es_relevo: fila.classList.contains("es-relevo"),
                };

                if (pasajero.es_relevo) {
                    pasajero.alcohol_pct = fila.dataset.alcoholPct;
                    pasajero.presion_valor = fila.dataset.presionValor;
                    pasajero.medicamento = fila.dataset.medicamento;
                    pasajero.medicamento_nombre = fila.dataset.medicamentoNombre;
                    pasajero.dormir = fila.dataset.dormir;
                    pasajero.levantar = fila.dataset.levantar;
                    pasajero.hrs_dormidas = fila.dataset.hrsDormidas;
                    pasajero.hr_despierto = fila.dataset.hrDespierto;
                    pasajero.duracion_viaje = fila.dataset.duracionViaje;
                    pasajero.total_hrs = fila.dataset.totalHrs;
                    pasajero.vigencia_lic = fila.dataset.vigenciaLic;
                    pasajero.vigencia_man = fila.dataset.vigenciaMan;
                }

                unidad.pasajeros.push(pasajero);
            }
        });
    }

    if (datosInspeccionLigera[numero]) {
        unidad.inspeccion_ligera = datosInspeccionLigera[numero];
    }
    if (datosInspeccionPesada[numero]) {
        unidad.inspeccion_pesada = datosInspeccionPesada[numero];
    }

    return unidad;
}
// ====================================================================
// FUNCIÓN AUXILIAR PARA RECOLECTAR EVALUACIÓN DE RIESGO
// ====================================================================
function recolectarEvaluacionRiesgo() {
    const form = document.getElementById("formEvaluacionRiesgo");
    if (!form) return null;

    const evaluacion = {};

    const mapeoCampos = {
        ev_manejo: "defensive_driving",
        ev_horas: "awake_hours",
        ev_vehiculos: "fleet_composition",
        ev_comunicacion: "communication",
        ev_clima: "weather",
        ev_iluminacion: "lighting",
        ev_carretera: "road_condition",
        ev_otras: "extra_road_hazards",
        ev_animales: "wildlife_activity",
        ev_seguridad: "route_security",
        ev_radiactivo: "hazardous_material",
    };

    for (const [campoFront, campoBD] of Object.entries(mapeoCampos)) {
        // OBTENEMOS TODOS LOS SELECCIONADOS
        const seleccionados = form.querySelectorAll(
            `input[name="${campoFront}"]:checked`
        );
        if (seleccionados.length > 0) {
            let textos = [];
            let score = 0;

            seleccionados.forEach((sel) => {
                textos.push(sel.parentElement.textContent.replace(/\s+/g, " ").trim());
                score += parseInt(sel.value) || 0;
            });

            // CONCATENAMOS CON " | " LOS TEXTOS, Y SUMAMOS EL SCORE
            evaluacion[`${campoBD}_option`] = textos.join(" | ");
            evaluacion[`${campoBD}_score`] = score;
        }
    }

    evaluacion.is_night_shift =
        form.querySelector('input[name="ev_horario_nocturno"]')?.checked || false;
    evaluacion.has_low_sleep =
        form.querySelector('input[name="ev_horas_dormidas"]')?.checked || false;
    evaluacion.exceeds_midnight =
        form.querySelector('input[name="ev_rebase_medianoche"]')?.checked || false;
    evaluacion.extreme_fatigue =
        form.querySelector('input[name="ev_16hrs_despierto"]')?.checked || false;
    evaluacion.total_score = puntajeRiesgoTotal || 0;

    evaluacion.risk_level = document
        .getElementById("btnEvaluacionRiesgo")
        ?.textContent.includes("Bajo")
        ? "bajo"
        : document
            .getElementById("btnEvaluacionRiesgo")
            ?.textContent.includes("Medio")
            ? "medio"
            : document
                .getElementById("btnEvaluacionRiesgo")
                ?.textContent.includes("Muy Alto")
                ? "muy_alto"
                : "alto";

    return evaluacion;
}
// ====================================================================
// FUNCIÓN PRINCIPAL DE ENVÍO DE SOLICITUD
// ====================================================================
// Revisa que todas las horas capturadas tengan formato 24 h válido (HH:MM)
function _horasValidasEn(contenedor) {
    const invalidas = Array.from(contenedor.querySelectorAll(".h24-campo")).filter((campo) => {
        const v = campo.value.trim();
        if (!v) return false; // los vacíos los revisa la validación de obligatorios
        const normal = Hora24.normalizar(v);
        if (normal && normal !== v) campo.value = normal; // completa "730" → 07:30
        const ok = !!normal;
        campo.classList.toggle("h24-invalido", !ok);
        return !ok;
    });

    if (invalidas.length) {
        invalidas[0].scrollIntoView({ behavior: "smooth", block: "center" });
        Swal.fire({
            icon: "warning",
            title: "Hora no válida",
            text: "Revisa los campos de hora marcados en rojo. Usa formato 24 h (00:00 a 23:59).",
            confirmButtonColor: "#1e3a8a",
        });
        return false;
    }
    return true;
}

function enviarSolicitud() {
    if (!_horasValidasEn(document.getElementById("formViaje"))) return;

    if (!validarSolicitudCompleta()) {
        return;
    }

    enviarSolicitudAJAX();
}

function actualizarBotonEnviarSolicitud() {
    const btnEnviar = document.getElementById("btnEnviarSolicitud");
    if (!btnEnviar) return;

    if (!evaluacionRiesgoGuardada) {
        btnEnviar.title = "⚠️ Falta completar la Evaluación de Riesgo";
        btnEnviar.style.opacity = "1";
        btnEnviar.style.pointerEvents = "auto";
    } else if (contadorUnidades <= 1) {
        btnEnviar.title = "Enviar Solicitud";
    } else if (contadorUnidades > 1 && !reunionPreConvoyGuardada) {
        btnEnviar.title = "⚠️ Falta completar la Reunión Pre-convoy";
    } else {
        btnEnviar.title = "Enviar Solicitud";
    }

    btnEnviar.disabled = false;
}

// ====================================================================
// RUTA OPERATIVA — estado, progreso del trayecto, movimientos y cancelación
// ====================================================================
let estadoViajeActual = "Por Iniciar";
let viajeRutaActual = null; // viaje completo abierto en el modal de Ruta
let authRutaActual = {};
let _paradasRuta = []; // paradas programadas con su estado (registrada / pendiente)

const _ESTADOS_RUTA = {
    "Por Iniciar": { clave: "por-iniciar", texto: "ESPERANDO SALIDA", dot: "status-dot-ruta", clase: "status-value text-gray-500" },
    "En Curso": { clave: "en-curso", texto: "EN RUTA", dot: "status-dot-ruta pulsing-green", clase: "status-value text-green" },
    "Detenido": { clave: "detenido", texto: "UNIDAD DETENIDA", dot: "status-dot-ruta pulsing-red", clase: "status-value text-red" },
    "Finalizado": { clave: "finalizado", texto: "VIAJE FINALIZADO", dot: "status-dot-ruta", clase: "status-value text-green" },
};

function _estadoRutaDesdeBD(journeyStatus) {
    if (journeyStatus === "in_progress") return "En Curso";
    if (journeyStatus === "stopped") return "Detenido";
    if (journeyStatus === "completed") return "Finalizado";
    return "Por Iniciar";
}

// Fecha segura para "2026-12-01 10:30:00" y para ISO (Safari no acepta el espacio)
function _fechaRuta(valor) {
    if (!valor) return null;
    const d = new Date(String(valor).replace(" ", "T"));
    return isNaN(d.getTime()) ? null : d;
}

function _fechaLogRuta(log) {
    return _fechaRuta(log.event_time || log.created_at);
}

function _horaRuta(fecha) {
    if (!fecha) return "";
    return fecha.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit", hour12: false });
}

function _fechaDMARuta(valor) {
    const m = String(valor || "").match(/(\d{4})-(\d{2})-(\d{2})/);
    return m ? `${m[3]}/${m[2]}/${m[1]}` : "";
}

function _horaTextoRuta(valor) {
    const m = String(valor || "").match(/(\d{1,2}):(\d{2})/);
    return m ? `${m[1].padStart(2, "0")}:${m[2]}` : "";
}

function _logsOrdenadosRuta(logs) {
    return (Array.isArray(logs) ? logs.slice() : []).sort((a, b) => {
        const fa = _fechaLogRuta(a)?.getTime() || 0;
        const fb = _fechaLogRuta(b)?.getTime() || 0;
        return fa - fb;
    });
}

// ── Carga de datos ────────────────────────────────────────────────────
async function _obtenerViajeRuta(idViaje) {
    const response = await fetch(`/qhse/management/journeys/${idViaje}`);
    const result = await response.json();
    if (!result.success) throw new Error(result.message || "No se pudo cargar la información");
    return { viaje: result.data, auth: result.auth || {} };
}

async function abrirModalRuta(idViaje, folioViaje) {
    Swal.fire({
        title: "Cargando ruta...",
        html: "Sincronizando estado...",
        allowOutsideClick: false,
        didOpen: () => Swal.showLoading(),
    });

    try {
        const { viaje, auth } = await _obtenerViajeRuta(idViaje);
        _renderRuta(viaje, auth, folioViaje);

        Swal.close();
        const modal = document.getElementById("modalSeguimientoRuta");
        if (modal) {
            modal.style.display = "flex";
            setTimeout(() => modal.classList.add("active"), 10);
            const body = modal.querySelector(".ruta-body");
            if (body) body.scrollTop = 0;
        }
    } catch (error) {
        Swal.fire("Error", error.message, "error");
    }
}

// Vuelve a pedir el viaje y repinta todo (después de cada acción)
async function _refrescarRuta() {
    if (!viajeRutaActivoId) return;
    try {
        const { viaje, auth } = await _obtenerViajeRuta(viajeRutaActivoId);
        _renderRuta(viaje, auth);
    } catch (error) {
        console.error("Error refrescando ruta:", error);
    }
}

function _renderRuta(viaje, auth, folioViaje) {
    viajeRutaActual = viaje;
    authRutaActual = auth || {};
    viajeRutaActivoId = viaje.id;

    const logs = _logsOrdenadosRuta(viaje.logs);

    const lblRutaViaje = document.getElementById("lblRutaViaje");
    if (lblRutaViaje) lblRutaViaje.innerText = viaje.folio || folioViaje || "";

    estadoViajeActual = _estadoRutaDesdeBD(viaje.journey_status);

    _pintarResumenRuta(viaje);
    _pintarEstadoRuta();
    actualizarBotonPrincipalRuta();
    renderizarParadasRuta(viaje, logs);
    _pintarCompartirIncidencia(logs);
    renderizarConductoresRuta(viaje, logs);
    _pintarZonaCancelar(viaje, authRutaActual);
}

// ── 1. Resumen: Salida → Llegada y unidades ───────────────────────────
function _pintarResumenRuta(viaje) {
    const cont = document.getElementById("rutaResumen");
    if (!cont) return;

    const origen = viaje.origin_address || "Origen no especificado";
    const destino =
        viaje.destination_address || viaje.specific_destination || viaje.destination_region || "Destino no especificado";
    const salida = [_fechaDMARuta(viaje.start_date), _horaTextoRuta(viaje.start_time)].filter(Boolean).join(" · ");
    const llegada = [_fechaDMARuta(viaje.end_date), _horaTextoRuta(viaje.end_time)].filter(Boolean).join(" · ");

    const unidades = (viaje.units || [])
        .map((u) => {
            const tipo = (u.unit_type || "").toLowerCase();
            const icono = tipo.includes("pesada") ? "fa-truck" : tipo.includes("particular") ? "fa-car-side" : "fa-car";
            return `<span class="ruta-chip"><i class="fas ${icono}"></i> ${_escaparHtml(u.economic_number || "S/N")}
                        <small>${_escaparHtml(u.driver_name || "Sin conductor")}</small></span>`;
        })
        .join("");

    cont.innerHTML = `
        <div class="ruta-resumen-trayecto">
            <div class="ruta-resumen-punto">
                <span class="ruta-resumen-tag tag-salida"><i class="fas fa-circle-dot"></i> Salida</span>
                <strong>${_escaparHtml(origen)}</strong>
                ${salida ? `<small><i class="far fa-clock"></i> ${salida}</small>` : ""}
            </div>
            <div class="ruta-resumen-flecha" aria-hidden="true"><i class="fas fa-arrow-right"></i></div>
            <div class="ruta-resumen-punto">
                <span class="ruta-resumen-tag tag-llegada"><i class="fas fa-flag-checkered"></i> Llegada</span>
                <strong>${_escaparHtml(destino)}</strong>
                ${llegada ? `<small><i class="far fa-clock"></i> ${llegada}</small>` : ""}
            </div>
        </div>
        ${unidades ? `<div class="ruta-resumen-unidades">${unidades}</div>` : ""}
    `;
}

// ── 2. Estado actual + botones de incidencia ──────────────────────────
function _pintarEstadoRuta() {
    const cfg = _ESTADOS_RUTA[estadoViajeActual] || _ESTADOS_RUTA["Por Iniciar"];
    const card = document.getElementById("rutaEstadoCard");
    const dot = document.getElementById("dotEstado");
    const txt = document.getElementById("txtEstadoActual");
    const btnDetener = document.getElementById("btnDetenerMarcha");
    const btnReanudar = document.getElementById("btnReanudarMarcha");
    const formDetencion = document.getElementById("formDetencion");
    const btnMain = document.getElementById("btnMainViaje");

    if (card) card.dataset.estado = cfg.clave;
    if (dot) {
        dot.className = cfg.dot;
        dot.style.backgroundColor = estadoViajeActual === "Por Iniciar" ? "#64748b" : "";
    }
    if (txt) {
        txt.innerText = cfg.texto;
        txt.className = cfg.clase;
    }
    if (formDetencion) formDetencion.style.display = "none";

    const finalizado = estadoViajeActual === "Finalizado";
    if (btnMain) btnMain.style.display = finalizado ? "none" : "flex";

    if (btnDetener) {
        btnDetener.style.display = estadoViajeActual === "Detenido" || finalizado ? "none" : "flex";
        btnDetener.classList.toggle("ruta-btn-bloqueado", estadoViajeActual === "Por Iniciar");
    }
    if (btnReanudar) btnReanudar.style.display = estadoViajeActual === "Detenido" ? "flex" : "none";
}

function actualizarBotonPrincipalRuta() {
    const btnMain = document.getElementById("btnMainViaje");
    if (!btnMain) return;
    if (estadoViajeActual === "Por Iniciar") {
        btnMain.innerHTML = '<i class="fas fa-play"></i> Iniciar Viaje';
        btnMain.style.background = "var(--primary-mid)";
    } else {
        btnMain.innerHTML = '<i class="fas fa-flag-checkered"></i> Finalizar Viaje';
        btnMain.style.background = "#166534";
    }
}

// ── 5. Progreso del trayecto: Salida → eventos programados → Llegada ──
function renderizarParadasRuta(viaje, logs) {
    const contenedor = document.getElementById("contenedorParadasProgramadas");
    if (!contenedor) return;
    logs = _logsOrdenadosRuta(logs);

    let paradas = [];
    try {
        paradas = viaje.planned_stops
            ? typeof viaje.planned_stops === "string"
                ? JSON.parse(viaje.planned_stops)
                : viaje.planned_stops
            : [];
    } catch (e) {
        paradas = [];
    }
    if (!Array.isArray(paradas)) paradas = [];

    // Cada registro de parada en la bitácora se asigna a UNA parada (sirve si hay lugares repetidos)
    const logsParada = logs.filter((l) => l.event_type === "parada");
    _paradasRuta = paradas.map((p, idx) => {
        const lugar = p.lugar || `Evento ${idx + 1}`;
        const pos = logsParada.findIndex((l) => (l.description || "").includes(lugar));
        const log = pos >= 0 ? logsParada.splice(pos, 1)[0] : null;
        return { idx, lugar, motivo: p.motivo || "", log, hecho: !!log };
    });

    const iniciado = estadoViajeActual !== "Por Iniciar";
    const finalizado = estadoViajeActual === "Finalizado";

    const items = [
        {
            tipo: "salida",
            titulo: "Salida",
            lugar: viaje.origin_address || "Origen",
            hecho: iniciado,
            icono: "fa-play",
        },
        ..._paradasRuta.map((p) => ({
            tipo: "parada",
            idx: p.idx,
            titulo: p.motivo || "Evento programado",
            lugar: p.lugar,
            hecho: p.hecho,
            icono: _iconoParadaRuta(p.motivo),
        })),
        {
            tipo: "llegada",
            titulo: "Llegada",
            lugar: viaje.destination_address || viaje.specific_destination || viaje.destination_region || "Destino",
            hecho: finalizado,
            icono: "fa-flag-checkered",
        },
    ];

    const siguiente = items.findIndex((it) => !it.hecho);
    const hechos = items.filter((it) => it.hecho).length;

    contenedor.innerHTML = items
        .map((it, i) => {
            const clases = ["ruta-tl-item", `tl-${it.tipo}`];
            if (it.hecho) clases.push("hecho");
            if (i === siguiente && iniciado && !finalizado) clases.push("siguiente");

            // Pendiente: Registrar | Ya registrado: compartir ese evento (solo ícono)
            let boton = "";
            if (it.tipo === "parada" && !it.hecho && !finalizado)
                boton = `<button type="button" class="btn-tl-registrar" onclick="marcarParada(${it.idx}, this)">
                           <i class="fas fa-check"></i> Registrar
                       </button>`;
            else if (it.hecho) {
                const opcion = it.tipo === "parada" ? `{ tipo: 'parada', idx: ${it.idx} }` : `{ tipo: '${it.tipo}' }`;
                boton = `<button type="button" class="btn-tl-compartir" onclick="compartirRuta(${opcion})"
                             title="Compartir ${_escaparHtml(it.titulo)}" aria-label="Compartir ${_escaparHtml(it.titulo)}">
                           <i class="fas fa-share-nodes"></i>
                       </button>`;
            }

            return `
                <div class="${clases.join(" ")}">
                    <div class="ruta-tl-marca"><i class="fas ${it.hecho ? "fa-check" : it.icono}"></i></div>
                    <div class="ruta-tl-cuerpo">
                        <div class="ruta-tl-titulo">${_escaparHtml(it.titulo)}</div>
                        <div class="ruta-tl-lugar"><i class="fas fa-map-marker-alt"></i> ${_escaparHtml(it.lugar)}</div>
                    </div>
                    ${boton}
                </div>`;
        })
        .join("");

    if (_paradasRuta.length === 0) {
        contenedor.insertAdjacentHTML(
            "beforeend",
            `<p class="ruta-vacio"><i class="fas fa-info-circle"></i> Este viaje no tiene eventos programados en ruta.</p>`
        );
    }

    const badge = document.getElementById("rutaProgresoBadge");
    const barra = document.getElementById("rutaProgresoBarra");
    if (badge) {
        const paradasHechas = _paradasRuta.filter((p) => p.hecho).length;
        badge.innerText = _paradasRuta.length ? `${paradasHechas}/${_paradasRuta.length} eventos` : "";
    }
    if (barra) barra.style.width = `${Math.round((hechos / items.length) * 100)}%`;
}

// ── 5.1 Compartir ruta ───────────────────────────────────────────────
//  · Cada evento registrado (salida, eventos programados, llegada) tiene su botón.
//  · La detención y la reanudación se comparten desde la alerta al registrarlas.
// Última ubicación registrada: el último evento programado o la llegada
// (si el viaje no tiene eventos programados, la salida cuenta como ubicación).
function _ultimaUbicacionRuta(viaje, logs) {
    let ultima = null;
    logs.forEach((l) => {
        if (l.event_type === "parada") {
            const p = _paradasRuta.find((x) => x.log === l);
            if (p) ultima = { lugar: p.lugar, motivo: p.motivo || "Evento programado", fecha: _fechaLogRuta(l) };
        } else if (l.event_type === "completed") {
            ultima = { lugar: _destinoRuta(viaje), motivo: "Llegada al destino", fecha: _fechaLogRuta(l) };
        }
    });
    if (!ultima && !_paradasRuta.length && estadoViajeActual !== "Por Iniciar") {
        const salida = logs.find((l) => l.event_type === "in_progress");
        ultima = { lugar: viaje.origin_address || "Origen", motivo: "Salida", fecha: salida ? _fechaLogRuta(salida) : null };
    }
    return ultima;
}

function _destinoRuta(viaje) {
    return viaje.destination_address || viaje.specific_destination || viaje.destination_region || "Destino";
}

function _fechaHoraRuta(fecha) {
    if (!fecha) return "";
    const d = fecha.toLocaleDateString("es-MX", { day: "2-digit", month: "2-digit", year: "numeric" });
    return `${d} ${_horaRuta(fecha)}`;
}

function _motivoDetencionRuta(log) {
    return (log?.description || "").split(" - Notas:")[0] || "Sin motivo";
}

// Quién va manejando la unidad 1 (con relevo: número impar de cambios = el relevo)
function _conductorAlVolanteRuta(viaje, logs) {
    const unidad1 = viaje.units?.[0];
    if (!unidad1) return null;
    let pasajeros = unidad1.passengers || [];
    if (typeof pasajeros === "string") {
        try {
            pasajeros = JSON.parse(pasajeros);
        } catch (e) {
            pasajeros = [];
        }
    }
    const relevo = Array.isArray(pasajeros) ? pasajeros.find((p) => p.is_relay || p.role === "second_driver") : null;
    const cambios = logs.filter((l) => l.event_type === "relevo").length;
    const nombre = relevo && cambios % 2 !== 0 ? relevo.name || "Relevo" : unidad1.driver_name || "Sin conductor";
    return { nombre, unidad: unidad1.economic_number || "" };
}

// Arma la tarjeta según lo que se comparte:
//   { tipo: "parada", idx } | { tipo: "salida" } | { tipo: "llegada" } | { tipo: "detencion" } | { tipo: "reanudacion" }
function _infoCompartirRuta(viaje, logs, opcion) {
    const destino = viaje.specific_destination || viaje.destination_region || viaje.destination_address || "No especificado";
    const hechos = _paradasRuta.filter((p) => p.hecho).length;
    const progreso = _paradasRuta.length
        ? { icono: "reloj", etiqueta: "Progreso", valor: [`${hechos} de ${_paradasRuta.length} eventos registrados`] }
        : null;
    const conductor = _conductorAlVolanteRuta(viaje, logs);
    const filaConductor = conductor
        ? { icono: "persona", etiqueta: "Al volante", valor: [conductor.nombre], detalle: conductor.unidad ? `Unidad ${conductor.unidad}` : "" }
        : null;
    const filaDestino = { icono: "bandera", etiqueta: "Destino", valor: [destino] };
    const AZUL = "#1e3a8a", ROJO = "#b91c1c", VERDE = "#166534";

    let info = null;
    let lineas = []; // renglones del mensaje (sin título, folio ni enlace)

    if (opcion.tipo === "parada") {
        const p = _paradasRuta.find((x) => x.idx === opcion.idx);
        if (!p || !p.log) return null;
        const cuando = _fechaHoraRuta(_fechaLogRuta(p.log));
        info = {
            titulo: "Evento Registrado",
            color: AZUL,
            insignia: { tipo: "check", color: "#22c55e" },
            filas: [
                { icono: "ubicacion", etiqueta: p.motivo || "Evento programado", valor: [p.lugar], detalle: cuando },
                progreso,
                filaConductor,
                filaDestino,
            ],
        };
        lineas = [`Evento: *${p.motivo || "Evento programado"}*`, `Ubicación: *${p.lugar}*`, cuando && `Hora: ${cuando}`, progreso && `Progreso: ${hechos} de ${_paradasRuta.length} eventos`, conductor && `Al volante: *${conductor.nombre}*`];
    } else if (opcion.tipo === "salida" || opcion.tipo === "llegada") {
        const esSalida = opcion.tipo === "salida";
        const log = logs.find((l) => l.event_type === (esSalida ? "in_progress" : "completed"));
        const cuando = log ? _fechaHoraRuta(_fechaLogRuta(log)) : "";
        const lugar = esSalida ? viaje.origin_address || "Origen" : _destinoRuta(viaje);
        info = {
            titulo: esSalida ? "Viaje Iniciado" : "Viaje Finalizado",
            color: esSalida ? AZUL : VERDE,
            insignia: esSalida ? { tipo: "play", color: "#2563eb" } : { tipo: "check", color: "#22c55e" },
            filas: [
                { icono: "ubicacion", etiqueta: esSalida ? "Salida" : "Llegada", valor: [lugar], detalle: cuando },
                esSalida ? filaConductor : progreso,
                esSalida ? filaDestino : null,
            ],
        };
        lineas = [`${esSalida ? "Salida" : "Llegada"}: *${lugar}*`, cuando && `Hora: ${cuando}`, esSalida && conductor && `Al volante: *${conductor.nombre}*`];
    } else {
        // Detención / reanudación: se toma el último registro de ese tipo
        const esDetencion = opcion.tipo === "detencion";
        const log = logs.filter((l) => l.event_type === opcion.tipo).pop();
        if (!log) return null;
        const cuando = _fechaHoraRuta(_fechaLogRuta(log));
        const ultima = _ultimaUbicacionRuta(viaje, logs);
        const filaUbicacion = ultima
            ? {
                  icono: "ubicacion",
                  etiqueta: "Última ubicación registrada",
                  valor: [ultima.lugar],
                  detalle: [ultima.motivo, _fechaHoraRuta(ultima.fecha)].filter(Boolean).join(" · "),
              }
            : null;

        if (esDetencion) {
            const motivo = _motivoDetencionRuta(log);
            info = {
                titulo: "Unidad Detenida",
                color: ROJO,
                insignia: { tipo: "!", color: "#f59e0b" },
                filas: [{ icono: "reloj", etiqueta: "Detenida por", valor: [motivo], detalle: `Desde ${cuando}` }, filaUbicacion, filaConductor, filaDestino],
            };
            lineas = [`Detenida por: *${motivo}*`, `Desde: ${cuando}`];
        } else {
            // Motivo de la detención anterior a esta reanudación
            const pos = logs.indexOf(log);
            const det = logs.slice(0, pos).filter((l) => l.event_type === "detencion").pop();
            const motivo = det ? _motivoDetencionRuta(det) : "";
            info = {
                titulo: "Ruta Reanudada",
                color: AZUL,
                insignia: { tipo: "play", color: "#22c55e" },
                filas: [
                    { icono: "reloj", etiqueta: "Reanudada", valor: [cuando], detalle: motivo ? `Estuvo detenida por: ${motivo}` : "" },
                    filaUbicacion,
                    filaConductor,
                    filaDestino,
                ],
            };
            lineas = [`Reanudada: ${cuando}`, motivo && `Estuvo detenida por: ${motivo}`];
        }
        if (ultima) lineas.push(`Última ubicación: *${ultima.lugar}*`);
        if (conductor) lineas.push(`Al volante: *${conductor.nombre}*`);
    }

    info.filas = info.filas.filter(Boolean);
    lineas.push(`Destino: ${destino}`);
    return { info, lineas: lineas.filter(Boolean) };
}

async function compartirRuta(opcion) {
    const viaje = viajeRutaActual;
    if (!viaje || !opcion) return;
    const logs = _logsOrdenadosRuta(viaje.logs);
    const datos = _infoCompartirRuta(viaje, logs, opcion);
    if (!datos) return Swal.fire("Sin registro", "No se encontró el registro para compartir.", "info");

    Swal.fire({ title: "Preparando...", html: "Generando imagen", allowOutsideClick: false, didOpen: () => Swal.showLoading() });

    try {
        const demo = !!viaje.es_demo;
        // En demo no hay enlace: el GV de práctica no existe en el sistema
        const enlace = demo ? "" : _enlaceGV(viaje.id);
        const mensaje =
            `*${datos.info.titulo}*${demo ? " (DEMO)" : ""}\n` +
            `Seguimiento de Ruta\n` +
            `Folio: *${viaje.folio}*\n` +
            datos.lineas.join("\n") +
            (enlace ? `\nVer GV: ${enlace}` : "");

        const blob = await _generarImagenGV(viaje, {
            ...datos.info,
            subtitulo: demo ? "Seguimiento de Ruta · DEMO" : "Seguimiento de Ruta",
            iconoEncabezado: "pin",
        });
        const archivo = new File([blob], `${viaje.folio}-${opcion.tipo}.png`, { type: "image/png" });
        _compartirActual = { archivo, mensaje, enlace, folio: viaje.folio };

        _mostrarModalCompartir(URL.createObjectURL(blob));
    } catch (error) {
        Swal.fire("Error", error.message || "No se pudo preparar la información para compartir.", "error");
    }
}

// Botón debajo de Notificar Detención / Reanudar Ruta: comparte la última incidencia
//   Detenido → "Compartir detención" | Ya reanudó → "Compartir reanudación"
function _pintarCompartirIncidencia(logs) {
    const btn = document.getElementById("btnCompartirIncidencia");
    if (!btn) return;
    const ultima = logs.filter((l) => l.event_type === "detencion" || l.event_type === "reanudacion").pop();
    const formAbierto = document.getElementById("formDetencion")?.style.display === "block";
    if (!ultima || formAbierto) {
        btn.style.display = "none";
        return;
    }
    const esDetencion = ultima.event_type === "detencion";
    btn.className = `btn-ruta-action btn-compartir-incidencia ${esDetencion ? "detencion" : "reanudacion"}`;
    btn.innerHTML = `<i class="fas fa-share-nodes"></i> ${esDetencion ? "Compartir detención" : "Compartir reanudación"}`;
    btn.onclick = () => compartirRuta({ tipo: ultima.event_type });
    btn.style.display = "flex";
}

// Alerta después de notificar una detención o reanudar la ruta: se puede compartir o cerrar
async function _alertaCompartirRuta(tipo) {
    const esDetencion = tipo === "detencion";
    const { isConfirmed } = await Swal.fire({
        icon: esDetencion ? "warning" : "success",
        title: esDetencion ? "Detención notificada" : "Ruta reanudada",
        text: esDetencion
            ? "¿Quieres compartir el aviso de la unidad detenida?"
            : "¿Quieres compartir que la unidad retomó su trayecto?",
        showCloseButton: true,
        showCancelButton: true,
        confirmButtonText: '<i class="fas fa-share-nodes"></i> Compartir',
        cancelButtonText: "Cerrar",
        confirmButtonColor: esDetencion ? "#b91c1c" : "#1e3a8a",
        cancelButtonColor: "#6c757d",
    });
    if (isConfirmed) compartirRuta({ tipo });
}

function _iconoParadaRuta(motivo) {
    const m = (motivo || "").toLowerCase();
    if (m.includes("alimento")) return "fa-utensils";
    if (m.includes("combustible")) return "fa-gas-pump";
    if (m.includes("aseguramiento")) return "fa-shield-alt";
    if (m.includes("descanso")) return "fa-bed";
    return "fa-map-pin";
}

function marcarParada(idx, botonElemento) {
    if (estadoViajeActual === "Por Iniciar")
        return Swal.fire("Aviso", "Debes iniciar el viaje para registrar eventos.", "info");
    if (estadoViajeActual === "Detenido")
        return Swal.fire(
            "Viaje Detenido",
            "No puedes registrar eventos mientras la unidad tenga una incidencia. Reanuda la ruta primero.",
            "warning"
        );

    const parada = _paradasRuta.find((p) => p.idx === idx);
    if (!parada || parada.hecho) return;

    Swal.fire({
        title: "¿Confirmar evento?",
        html: `Se registrará <b>${_escaparHtml(parada.motivo || "el evento")}</b> en <b>${_escaparHtml(parada.lugar)}</b>.`,
        icon: "question",
        showCancelButton: true,
        confirmButtonColor: "#1e3c72",
        cancelButtonColor: "#6c757d",
        confirmButtonText: "Sí, registrar",
        cancelButtonText: "Regresar",
        showLoaderOnConfirm: true,
        allowOutsideClick: () => !Swal.isLoading(),
        preConfirm: async () => {
            try {
                return await guardarEventoBackend(
                    "parada",
                    "Evento Realizado",
                    `Ubicación: ${parada.lugar} | Motivo: ${parada.motivo}`
                );
            } catch (error) {
                Swal.showValidationMessage(`Error: ${error.message || error}`);
            }
        },
    }).then(async (result) => {
        if (!result.isConfirmed) return;
        if (botonElemento) botonElemento.disabled = true;
        cargarViajes(currentPage, true);
        await _refrescarRuta();
        _toastRuta("success", "Evento registrado");
    });
}

// ── 6. Relevo de conductor (unidad 1) ─────────────────────────────────
function renderizarConductoresRuta(viaje, logs) {
    const seccionRelevo = document.getElementById("seccionRelevoRuta");
    const contenedor = document.getElementById("contenedorRelevoConductor");
    if (!seccionRelevo || !contenedor) return;
    contenedor.innerHTML = "";

    const unidad1 = viaje.units && viaje.units.length > 0 ? viaje.units[0] : null;
    let passengers = unidad1?.passengers || [];
    if (typeof passengers === "string") {
        try {
            passengers = JSON.parse(passengers);
        } catch (e) {
            passengers = [];
        }
    }
    const relevoOriginal = Array.isArray(passengers)
        ? passengers.find((p) => p.is_relay || p.role === "second_driver")
        : null;

    if (!unidad1 || !relevoOriginal || estadoViajeActual === "Finalizado") {
        seccionRelevo.style.display = "none";
        return;
    }

    seccionRelevo.style.display = "block";

    // Número impar de cambios = va manejando el relevo; par = el conductor principal
    const cambios = (logs || []).filter((l) => l.event_type === "relevo");
    const conductorOriginal = unidad1.driver_name || "Conductor";
    let alVolante = conductorOriginal;
    let descansando = relevoOriginal.name || "Relevo";
    if (cambios.length % 2 !== 0) {
        alVolante = descansando;
        descansando = conductorOriginal;
    }

    contenedor.innerHTML = `
        <div class="conductor-swap-box" id="cajaRelevoActivo">
            <div class="driver-info">
                <span>Al volante</span>
                <strong id="lblConductorAlVolante">${_escaparHtml(alVolante)}</strong>
            </div>
            <button type="button" class="btn-swap" onclick="ejecutarRelevo()"><i class="fas fa-exchange-alt"></i> Cambiar</button>
            <div class="driver-info">
                <span>Descansando</span>
                <strong id="lblConductorDescansando">${_escaparHtml(descansando)}</strong>
            </div>
        </div>
        <div class="ruta-relevo-meta">
            ${cambios.length ? `${cambios.length} relevo(s) registrado(s)` : "Aún no se registran relevos"}
        </div>
        ${_avisoRelevoRuta()}
    `;
    const btnSwap = contenedor.querySelector(".btn-swap");
    if (btnSwap) btnSwap.classList.toggle("bloqueado", !!contenedor.querySelector(".ruta-relevo-aviso"));
}

// El cambio de conductor solo se permite después de registrar un evento en ruta.
// Regla: desde el último relevo (o desde la salida) debe existir al menos un evento registrado.
// Si ya no quedan eventos pendientes (o el viaje no tiene eventos programados) se permite.
function _validarRelevoRuta() {
    const logs = _logsOrdenadosRuta(viajeRutaActual?.logs);
    let desde = -1;
    logs.forEach((l, i) => {
        if (l.event_type === "relevo" || l.event_type === "in_progress") desde = i;
    });
    const eventoDesde = logs.slice(desde + 1).some((l) => l.event_type === "parada");
    const pendiente = _paradasRuta.find((p) => !p.hecho) || null;
    return { permitido: eventoDesde || !pendiente, pendiente };
}

function _avisoRelevoRuta() {
    if (estadoViajeActual !== "En Curso") return "";
    const { permitido, pendiente } = _validarRelevoRuta();
    if (permitido) return "";
    return `<div class="ruta-relevo-aviso"><i class="fas fa-circle-info"></i>
                <span>Registra el evento <b>${_escaparHtml(pendiente.lugar)}</b> para habilitar el cambio de conductor.</span></div>`;
}

function ejecutarRelevo() {
    if (estadoViajeActual === "Por Iniciar")
        return Swal.fire("Aviso", "Inicia el viaje para registrar el relevo.", "info");
    if (estadoViajeActual === "Detenido")
        return Swal.fire("Viaje Detenido", "No puedes cambiar de conductor mientras la unidad esté detenida.", "warning");

    const validacion = _validarRelevoRuta();
    if (!validacion.permitido) {
        const ev = validacion.pendiente;
        return Swal.fire({
            icon: "info",
            title: "Primero registra el evento",
            html: `El cambio de conductor se hace en un evento de la ruta.<br><br>
                   Registra primero <b>${_escaparHtml(ev.motivo || "el evento")}</b> en <b>${_escaparHtml(ev.lugar)}</b>
                   y después realiza el cambio de conductor.`,
            confirmButtonColor: "#1e3c72",
            confirmButtonText: "Entendido",
        });
    }

    const lblDescansando = document.getElementById("lblConductorDescansando");
    const proximoConductor = lblDescansando ? lblDescansando.innerText : "";

    Swal.fire({
        title: "¿Confirmar cambio?",
        html: `Se registrará que <b>${_escaparHtml(proximoConductor)}</b> toma el volante.`,
        icon: "question",
        showCancelButton: true,
        confirmButtonColor: "#d67e29",
        cancelButtonColor: "#6c757d",
        confirmButtonText: "Sí, cambiar",
        cancelButtonText: "Regresar",
        showLoaderOnConfirm: true,
        allowOutsideClick: () => !Swal.isLoading(),
        preConfirm: async () => {
            try {
                return await guardarEventoBackend(
                    "relevo",
                    "Cambio de Conductor",
                    `El conductor ${proximoConductor} ha tomado el volante.`
                );
            } catch (error) {
                Swal.showValidationMessage(`Error: ${error.message || error}`);
            }
        },
    }).then(async (result) => {
        if (!result.isConfirmed) return;
        cargarViajes(currentPage, true);
        await _refrescarRuta();
        _toastRuta("success", "Relevo registrado");
    });
}

// ── 7. Zona de cancelación ────────────────────────────────────────────
function _pintarZonaCancelar(viaje, auth) {
    const zona = document.getElementById("rutaZonaCancelar");
    if (!zona) return;
    const vivo = !["completed", "cancelled", "dismissed"].includes(viaje.journey_status);
    const involucrado = auth.is_creator || auth.is_participant || auth.can_approve || auth.is_approver;
    zona.style.display = viaje.approval_status === "approved" && vivo && involucrado ? "flex" : "none";
}

function cancelarViajeDesdeRuta() {
    if (!viajeRutaActual) return;
    cancelarViajeConConfirmacion(viajeRutaActual.id, viajeRutaActual.folio, {
        desdeRuta: true,
        estado: estadoViajeActual,
    });
}

function cerrarModalRuta() {
    const modal = document.getElementById("modalSeguimientoRuta");
    if (!modal) return;
    modal.classList.remove("active");
    setTimeout(() => {
        modal.style.display = "none";
        viajeRutaActual = null;
        // RECARGAR LA TABLA HASTA QUE SE CIERRA EL MODAL
        cargarViajes(currentPage);
    }, 300);
}

function _toastRuta(icono, titulo) {
    Swal.fire({
        toast: true,
        position: "top-end",
        icon: icono,
        title: titulo,
        showConfirmButton: false,
        timer: 2000,
    });
}

// ====================================================================
// CANCELAR VIAJE — DOBLE CONFIRMACIÓN (motivo + escribir CANCELAR)
// Se usa desde la Ruta y desde el modal de lectura (GV pendiente)
// ====================================================================
const MOTIVOS_CANCELACION = [
    "Operación cancelada por el cliente",
    "Operación suspendida",
    "Operación reprogramada",
    "Cambio de planes operativos",
    "Unidad no disponible",
    "Falla mecánica",
    "Personal no disponible",
    "Condiciones climáticas adversas",
    "Condiciones de seguridad en la ruta",
    "Otro",
];

async function cancelarViajeConConfirmacion(viajeId, folio, opciones = {}) {
    if (!viajeId) return;
    const enRuta = opciones.estado === "En Curso" || opciones.estado === "Detenido";
    const folioTxt = folio ? `<b>${_escaparHtml(folio)}</b>` : "este GV";

    // ── PASO 1: motivo ──
    const paso1 = await Swal.fire({
        title: "Cancelar viaje",
        icon: "warning",
        html: `
            <div class="swal-cancelar">
                <p class="swal-cancelar-intro">
                    Vas a cancelar ${folioTxt}.
                    ${enRuta ? `<br><span class="swal-cancelar-alerta"><i class="fas fa-exclamation-triangle"></i> El viaje está <b>en ruta</b>: se cerrará la bitácora.</span>` : ""}
                </p>
                <label for="swalMotivoCancelar">Motivo de la cancelación <span>*</span></label>
                <select id="swalMotivoCancelar" class="swal-cancelar-campo">
                    <option value="">-- Selecciona un motivo --</option>
                    ${MOTIVOS_CANCELACION.map((m) => `<option value="${m}">${m}</option>`).join("")}
                </select>
                <label for="swalDetalleCancelar">Detalle <small>(obligatorio si eliges "Otro")</small></label>
                <textarea id="swalDetalleCancelar" class="swal-cancelar-campo" rows="3" maxlength="300"
                    placeholder="Describe brevemente qué pasó"></textarea>
            </div>`,
        showCancelButton: true,
        confirmButtonText: "Continuar",
        cancelButtonText: "Regresar",
        confirmButtonColor: "#c62828",
        cancelButtonColor: "#6c757d",
        focusConfirm: false,
        preConfirm: () => {
            const motivo = document.getElementById("swalMotivoCancelar").value;
            const detalle = document.getElementById("swalDetalleCancelar").value.trim();
            if (!motivo) {
                Swal.showValidationMessage("Selecciona el motivo de la cancelación.");
                return false;
            }
            if (motivo === "Otro" && detalle.length < 10) {
                Swal.showValidationMessage("Describe el motivo (mínimo 10 caracteres).");
                return false;
            }
            return { motivo, detalle };
        },
    });
    if (!paso1.isConfirmed) return;

    const { motivo, detalle } = paso1.value;
    const textoMotivo = detalle ? (motivo === "Otro" ? detalle : `${motivo} — ${detalle}`) : motivo;

    // ── PASO 2: confirmación final escribiendo CANCELAR ──
    const paso2 = await Swal.fire({
        title: "Confirmación final",
        icon: "error",
        html: `
            <div class="swal-cancelar">
                <div class="swal-cancelar-resumen">
                    <div><span>GV</span><b>${folio ? _escaparHtml(folio) : "—"}</b></div>
                    <div><span>Motivo</span><b>${_escaparHtml(textoMotivo)}</b></div>
                </div>
                <p class="swal-cancelar-intro">Esta acción <b>no se puede deshacer</b>. Escribe <b>CANCELAR</b> para confirmar.</p>
            </div>`,
        input: "text",
        inputPlaceholder: "CANCELAR",
        inputAttributes: { autocapitalize: "characters", autocomplete: "off", autocorrect: "off", spellcheck: "false" },
        showCancelButton: true,
        confirmButtonText: "Sí, cancelar definitivamente",
        cancelButtonText: "No, regresar",
        confirmButtonColor: "#c62828",
        cancelButtonColor: "#6c757d",
        showLoaderOnConfirm: true,
        allowOutsideClick: () => !Swal.isLoading(),
        inputValidator: (valor) =>
            (valor || "").trim().toUpperCase() !== "CANCELAR" ? "Escribe CANCELAR para confirmar." : undefined,
        preConfirm: async () => {
            try {
                const response = await fetch(`/qhse/management/journeys/${viajeId}/approval-status`, {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json",
                        Accept: "application/json",
                        "X-CSRF-TOKEN": document.querySelector('meta[name="csrf-token"]').content,
                    },
                    body: JSON.stringify({ approval_status: "cancelled", motivo: textoMotivo }),
                });
                const data = await response.json().catch(() => ({}));
                if (!response.ok || data.success === false) {
                    throw new Error(data.message || "No se pudo cancelar el viaje.");
                }
                return data;
            } catch (error) {
                Swal.showValidationMessage(error.message || String(error));
            }
        },
    });
    if (!paso2.isConfirmed) return;

    await Swal.fire({
        icon: "success",
        title: "Viaje cancelado",
        text: "Quedó registrado en el historial con el motivo indicado.",
        confirmButtonColor: "#1e3c72",
    });

    if (opciones.desdeRuta) {
        cerrarModalRuta(); // ya recarga la tabla al cerrar
    } else {
        cerrarModalLectura();
        cargarViajes(currentPage);
    }
}

async function guardarEventoBackend(tipo, titulo, descripcion) {
    if (!viajeRutaActivoId) throw new Error("Sin viaje activo");

    const response = await fetch(
        `/qhse/management/journeys/${viajeRutaActivoId}/log-event`,
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "X-CSRF-TOKEN": document.querySelector('meta[name="csrf-token"]')
                    .content,
            },
            body: JSON.stringify({
                event_type: tipo,
                title: titulo,
                description: descripcion,
            }),
        }
    );

    if (!response.ok) {
        throw new Error("Error guardando evento en la Base de Datos");
    }
    return await response.json();
}
// ====================================================================
// HISTORIAL DE ACTIVIDAD — resumen, filtros y eventos agrupados por día
// ====================================================================
const _HIST_TIPOS = {
    created: { icono: "fa-file-signature", color: "#1d4ed8", grupo: "solicitud" },
    approved: { icono: "fa-check", color: "#15803d", grupo: "solicitud" },
    rejected: { icono: "fa-xmark", color: "#b91c1c", grupo: "solicitud" },
    cancelled: { icono: "fa-ban", color: "#b91c1c", grupo: "solicitud" },
    approver_changed: { icono: "fa-user-pen", color: "#1d4ed8", grupo: "solicitud" },
    edited: { icono: "fa-pen-to-square", color: "#0f766e", grupo: "solicitud" },
    in_progress: { icono: "fa-play", color: "#1e3a8a", grupo: "ruta" },
    parada: { icono: "fa-location-dot", color: "#d67e29", grupo: "ruta" },
    relevo: { icono: "fa-arrows-rotate", color: "#4f46e5", grupo: "ruta" },
    completed: { icono: "fa-flag-checkered", color: "#166534", grupo: "ruta" },
    detencion: { icono: "fa-hand", color: "#c62828", grupo: "incidencias" },
    reanudacion: { icono: "fa-play", color: "#4d7c0f", grupo: "incidencias" },
};

let _histLogs = [];

async function abrirModalHistorial(folioViaje) {
    const idViaje = arguments.length > 1 ? arguments[0] : folioViaje;
    const folioReal = arguments.length > 1 ? arguments[1] : folioViaje;

    const modal = document.getElementById("modalHistorialActividad");
    const lista = document.getElementById("timelineHistorialGlobal");
    const resumen = document.getElementById("historialResumen");

    document.getElementById("lblHistorialViaje").innerText = folioReal;
    // Mientras carga: siluetas del resumen y de los movimientos (no se ve el modal vacío)
    resumen.innerHTML = _esqueletoResumenHistorial();
    lista.innerHTML = _esqueletoListaHistorial();
    modal.querySelector(".hist-body")?.setAttribute("aria-busy", "true");
    modal.style.display = "flex";
    setTimeout(() => modal.classList.add("active"), 10);

    try {
        const response = await fetch(`/qhse/management/journeys/${idViaje}`);
        const result = await response.json();
        if (!result.success) throw new Error(result.message || "Sin datos");

        const viaje = result.data;
        _histLogs = _logsOrdenadosRuta(viaje.logs);

        _pintarResumenHistorial(viaje, _histLogs);

        if (!_histLogs.length) {
            lista.innerHTML = `<div class="hist-vacio"><i class="far fa-folder-open"></i> No hay eventos registrados en este viaje.</div>`;
            return;
        }

        _pintarListaHistorial();
    } catch (e) {
        console.error(e);
        resumen.innerHTML = "";
        lista.innerHTML = `<div class="hist-vacio hist-error"><i class="fas fa-triangle-exclamation"></i> Error al cargar el historial.</div>`;
    } finally {
        modal.querySelector(".hist-body")?.removeAttribute("aria-busy");
    }
}

// Siluetas de carga del historial
function _esqueletoResumenHistorial() {
    return `
        <div class="hist-esq-fila">
            <div class="hist-esq hist-esq-caja"></div>
            <div class="hist-esq hist-esq-caja"></div>
        </div>
        <div class="hist-esq hist-esq-barra"></div>
        <div class="hist-esq hist-esq-bloque"></div>`;
}

function _esqueletoListaHistorial() {
    const item = `
        <div class="hist-esq-item">
            <div class="hist-esq hist-esq-punto"></div>
            <div class="hist-esq-tarjeta">
                <div class="hist-esq hist-esq-linea corta"></div>
                <div class="hist-esq hist-esq-linea"></div>
                <div class="hist-esq hist-esq-linea mini"></div>
            </div>
        </div>`;
    return `<div class="hist-esq-lista" aria-label="Cargando historial">${item.repeat(5)}</div>`;
}

function _pintarResumenHistorial(viaje, logs) {
    const cont = document.getElementById("historialResumen");
    if (!cont) return;

    const gv = {
        pending: ["Pendiente", "pendiente", "fa-hourglass-half"],
        approved: ["Aprobado", "aprobado", "fa-circle-check"],
        rejected: ["Rechazado", "rechazado", "fa-circle-xmark"],
        cancelled: ["Cancelado", "rechazado", "fa-ban"],
    }[viaje.approval_status] || ["—", "neutro", "fa-circle"];

    const estadoViaje = viaje.journey_status || "not_started";
    const vj = {
        not_started: ["Por iniciar", "neutro", "fa-clock"],
        in_progress: ["En curso", "aprobado", "fa-truck-moving"],
        stopped: ["Detenido", "rechazado", "fa-hand"],
        completed: ["Finalizado", "finalizado", "fa-flag-checkered"],
        cancelled: ["Cancelado", "rechazado", "fa-ban"],
        dismissed: ["No procede", "rechazado", "fa-ban"],
    }[estadoViaje] || ["Por iniciar", "neutro", "fa-clock"];

    const incidencias = logs.filter((l) => l.event_type === "detencion").length;
    const eventos = logs.filter((l) => l.event_type === "parada").length;
    const relevos = logs.filter((l) => l.event_type === "relevo").length;

    // ── Trayectoria: programado vs real ──
    const logInicio = logs.find((l) => l.event_type === "in_progress");
    const logFin = logs.slice().reverse().find((l) => l.event_type === "completed");
    const inicioReal = logInicio ? _fechaLogRuta(logInicio) : null;
    const finReal = logFin ? _fechaLogRuta(logFin) : null;

    const fechaHora = (fecha) => {
        if (!fecha) return "";
        const dd = String(fecha.getDate()).padStart(2, "0");
        const mm = String(fecha.getMonth() + 1).padStart(2, "0");
        return `${dd}/${mm}/${fecha.getFullYear()} · ${_horaRuta(fecha)}`;
    };
    const programada = (f, h) => [_fechaDMARuta(f), _horaTextoRuta(h)].filter(Boolean).join(" · ") || "—";

    const partes = String(viaje.estimated_duration || "").split(":");
    const minutosEstimados = viaje.estimated_duration ? (parseInt(partes[0]) || 0) * 60 + (parseInt(partes[1]) || 0) : null;
    const minutosReales = inicioReal && finReal ? Math.max(0, Math.floor((finReal - inicioReal) / 60000)) : null;

    // ── Lo que realmente pasó (sin maquillar) ──
    const TOLERANCIA_MIN = 15; // minutos de gracia antes de marcar algo como tarde
    const salidaProg = _fechaProgramadaHist(viaje.start_date, viaje.start_time);
    const llegadaProg = _fechaProgramadaHist(viaje.end_date, viaje.end_time);
    const minutosEntre = (a, b) => Math.floor((b - a) / 60000);

    const retrasoSalida = salidaProg && inicioReal ? minutosEntre(salidaProg, inicioReal) : null;
    const retrasoLlegada = llegadaProg && finReal ? minutosEntre(llegadaProg, finReal) : null;
    const salidaTarde = retrasoSalida !== null && retrasoSalida > TOLERANCIA_MIN;
    const llegadaTarde = retrasoLlegada !== null && retrasoLlegada > TOLERANCIA_MIN;

    // Aún sin iniciar y ya pasó la hora programada
    const sinIniciarTarde =
        !inicioReal && salidaProg && ["not_started"].includes(estadoViaje) && viaje.approval_status === "approved"
            ? minutosEntre(salidaProg, new Date())
            : null;

    // ── Viaje en curso: ¿ya debió llegar? ¿cuándo fue el último reporte? ──
    const ahora = new Date();
    const enCurso = ["in_progress", "stopped"].includes(estadoViaje) && !!inicioReal && !finReal;
    const minutosTranscurridos = enCurso ? Math.max(0, minutosEntre(inicioReal, ahora)) : null;
    const retrasoSinCerrar = enCurso && llegadaProg ? minutosEntre(llegadaProg, ahora) : null;
    const sinCerrar = retrasoSinCerrar !== null && retrasoSinCerrar > TOLERANCIA_MIN;

    const ultimoLog = logs.length ? logs[logs.length - 1] : null;
    const fechaUltimo = ultimoLog ? _fechaLogRuta(ultimoLog) : null;
    const minutosSinReporte = enCurso && fechaUltimo ? minutosEntre(fechaUltimo, ahora) : null;
    const LIMITE_SIN_REPORTE = 60; // minutos en curso sin ningún movimiento
    const sinReportes = minutosSinReporte !== null && minutosSinReporte > LIMITE_SIN_REPORTE;

    // Eventos del camino reportados juntos (varios en el mismo par de minutos)
    const fechasEventos = logs
        .filter((l) => ["parada", "detencion", "relevo"].includes(l.event_type))
        .map(_fechaLogRuta)
        .filter(Boolean)
        .sort((x, y) => x - y);
    let rafaga = { cantidad: 0, fecha: null };
    for (let i = 0; i < fechasEventos.length; i++) {
        let j = i;
        while (j + 1 < fechasEventos.length && fechasEventos[j + 1] - fechasEventos[i] <= 2 * 60000) j++;
        const cantidad = j - i + 1;
        if (cantidad > rafaga.cantidad) rafaga = { cantidad, fecha: fechasEventos[i] };
    }
    const eventosJuntos = rafaga.cantidad >= 2;

    // Todo reportado de golpe: inicio, eventos y cierre en un par de minutos
    const reporteDeGolpe = minutosReales !== null && minutosReales <= 2;
    // Duración que no es creíble frente a lo estimado
    const duracionIrreal =
        minutosReales !== null && minutosEstimados ? minutosReales < Math.max(15, minutosEstimados * 0.25) : false;

    const avisos = [];
    if (reporteDeGolpe) {
        avisos.push({
            clase: "irregular",
            icono: "fa-triangle-exclamation",
            texto: `Registro irregular: ${eventos ? "el inicio, los eventos y el cierre" : "el inicio y el cierre"} se reportaron al mismo tiempo (${_horaRuta(inicioReal)})`,
        });
    } else if (duracionIrreal) {
        avisos.push({
            clase: "irregular",
            icono: "fa-triangle-exclamation",
            texto: `Duración no creíble: el viaje se cerró en ${_duracionHist(minutosReales)} y se estimaban ${_duracionHist(minutosEstimados)}`,
        });
    }
    if (sinCerrar) {
        avisos.push({
            clase: "irregular",
            icono: "fa-flag-checkered",
            texto: `Sin cerrar: debió llegar el ${fechaHora(llegadaProg)} y lleva ${_duracionHist(retrasoSinCerrar)} de retraso`,
        });
    }
    if (sinReportes) {
        avisos.push({
            clase: "atencion",
            icono: "fa-tower-broadcast",
            texto: `Sin reportes desde hace ${_duracionHist(minutosSinReporte)} (último: ${fechaHora(fechaUltimo)})`,
        });
    }
    if (eventosJuntos && !reporteDeGolpe) {
        avisos.push({
            clase: "atencion",
            icono: "fa-layer-group",
            texto: `${rafaga.cantidad} eventos se reportaron al mismo tiempo (${fechaHora(rafaga.fecha)}): posiblemente no se reportaron a tiempo`,

        });
    }
    if (salidaTarde) {
        avisos.push({ clase: "retraso", icono: "fa-clock", texto: `Inició ${_duracionHist(retrasoSalida)} después de lo programado` });
    }
    if (llegadaTarde && !reporteDeGolpe && !duracionIrreal) {
        avisos.push({ clase: "retraso", icono: "fa-flag-checkered", texto: `Llegó ${_duracionHist(retrasoLlegada)} después de lo programado` });
    }
    if (sinIniciarTarde !== null && sinIniciarTarde > TOLERANCIA_MIN) {
        avisos.push({ clase: "retraso", icono: "fa-hourglass-half", texto: `Sin iniciar: lleva ${_duracionHist(sinIniciarTarde)} de retraso` });
    }
    const avisosHtml = avisos.map((a) => `<div class="hist-diferencia ${a.clase}"><i class="fas ${a.icono}"></i> ${a.texto}</div>`).join("");

    let comparativa = "";
    if (minutosEstimados && minutosReales !== null) {
        const diferencia = minutosReales - minutosEstimados;
        let clase = "exacto", texto = "Llegó en el tiempo estimado", icono = "fa-circle-check";
        if (reporteDeGolpe || duracionIrreal) {
            // No se puede decir que "llegó antes": los tiempos no se reportaron en el momento
            clase = "irregular";
            texto = "";
        } else if (diferencia < -5) {
            clase = "anticipado";
            texto = `Llegó ${_duracionHist(Math.abs(diferencia))} antes de lo estimado`;
            icono = "fa-gauge-high";
        } else if (diferencia > 5) {
            clase = "retraso";
            texto = `Tardó ${_duracionHist(diferencia)} más de lo estimado`;
            icono = "fa-clock";
        }
        const pct = Math.min(100, Math.round((minutosReales / Math.max(minutosEstimados, minutosReales)) * 100));
        const pctEst = Math.min(100, Math.round((minutosEstimados / Math.max(minutosEstimados, minutosReales)) * 100));
        comparativa = `
            <div class="hist-duracion">
                <div class="hist-duracion-fila">
                    <span>Estimado</span>
                    <div class="hist-barra"><i style="width:${pctEst}%"></i></div>
                    <b>${_duracionHist(minutosEstimados)}</b>
                </div>
                <div class="hist-duracion-fila real ${clase}">
                    <span>Real</span>
                    <div class="hist-barra"><i style="width:${pct}%"></i></div>
                    <b>${_duracionHist(minutosReales)}</b>
                </div>
                ${texto ? `<div class="hist-diferencia ${clase}"><i class="fas ${icono}"></i> ${texto}</div>` : ""}
                ${avisosHtml}
            </div>`;
    } else if (minutosEstimados && minutosTranscurridos !== null) {
        // En curso: lo que lleva contra lo estimado
        const excedido = minutosTranscurridos > minutosEstimados;
        const tope = Math.max(minutosEstimados, minutosTranscurridos);
        comparativa = `
            <div class="hist-duracion">
                <div class="hist-duracion-fila">
                    <span>Estimado</span>
                    <div class="hist-barra"><i style="width:${Math.round((minutosEstimados / tope) * 100)}%"></i></div>
                    <b>${_duracionHist(minutosEstimados)}</b>
                </div>
                <div class="hist-duracion-fila real ${excedido ? "retraso" : ""}">
                    <span>Lleva</span>
                    <div class="hist-barra"><i style="width:${Math.round((minutosTranscurridos / tope) * 100)}%"></i></div>
                    <b>${_duracionHist(minutosTranscurridos)}</b>
                </div>
                ${avisosHtml}
            </div>`;
    } else if (minutosEstimados) {
        comparativa = `<div class="hist-duracion-nota"><i class="far fa-clock"></i> Duración estimada: <b>${_duracionHist(minutosEstimados)}</b></div>
            ${avisosHtml ? `<div class="hist-duracion">${avisosHtml}</div>` : ""}`;
    } else if (avisosHtml) {
        comparativa = `<div class="hist-duracion">${avisosHtml}</div>`;
    }

    // Color de la hora real: verde a tiempo, rojo si fue tarde o el registro es irregular
    const claseSalida = !inicioReal ? "pend" : salidaTarde || reporteDeGolpe ? "tarde" : "ok";
    const claseLlegada = !finReal ? (sinCerrar ? "tarde" : "pend") : llegadaTarde || reporteDeGolpe || duracionIrreal ? "tarde" : "ok";
    const textoLlegada = finReal
        ? fechaHora(finReal)
        : !inicioReal
          ? "—"
          : sinCerrar
            ? "Sin cerrar"
            : estadoViaje === "stopped"
              ? "Detenido"
              : "En camino";

    cont.innerHTML = `
        <div class="hist-estados">
            <div class="hist-estado ${gv[1]}">
                <span class="hist-estado-icono"><i class="fas ${gv[2]}"></i></span>
                <div><small>Estado del GV</small><b>${gv[0]}</b></div>
            </div>
            <div class="hist-estado ${vj[1]}">
                <span class="hist-estado-icono"><i class="fas ${vj[2]}"></i></span>
                <div><small>Estado del viaje</small><b>${vj[0]}</b></div>
            </div>
        </div>

        <div class="hist-contadores">
            <div><b>${logs.length}</b><span>Movimientos</span></div>
            <div><b>${eventos}</b><span>Eventos</span></div>
            <div><b>${relevos}</b><span>Relevos</span></div>
            <div class="${incidencias ? "alerta" : ""}"><b>${incidencias}</b><span>Incidencias</span></div>
        </div>

        <div class="hist-trayectoria">
            <div class="hist-trayectoria-titulo"><i class="fas fa-route"></i> Trayectoria</div>
            <div class="hist-tray-grid">
                <div class="hist-tray-punto">
                    <span class="hist-tray-tag salida"><i class="fas fa-circle-dot"></i> Salida</span>
                    <div class="hist-tray-linea"><small>Programada</small><b>${programada(viaje.start_date, viaje.start_time)}</b></div>
                    <div class="hist-tray-linea"><small>Real</small><b class="${claseSalida}">${inicioReal ? fechaHora(inicioReal) : "Sin iniciar"}</b></div>
                </div>
                <div class="hist-tray-punto">
                    <span class="hist-tray-tag llegada"><i class="fas fa-flag-checkered"></i> Llegada</span>
                    <div class="hist-tray-linea"><small>Programada</small><b>${programada(viaje.end_date, viaje.end_time)}</b></div>
                    <div class="hist-tray-linea"><small>Real</small><b class="${claseLlegada}">${textoLlegada}</b></div>
                </div>
            </div>
            ${comparativa}
        </div>
    `;
}

// Duración para el historial: con días cuando pasa de 24 h (ej. "11d 2h 34m")
function _duracionHist(totalMinutos) {
    if (isNaN(totalMinutos) || totalMinutos < 0) return "0m";
    const dias = Math.floor(totalMinutos / 1440);
    const horas = Math.floor((totalMinutos % 1440) / 60);
    const minutos = totalMinutos % 60;
    const r = [];
    if (dias) r.push(`${dias}d`);
    if (horas) r.push(`${horas}h`);
    if (minutos || !r.length) r.push(`${minutos}m`);
    return r.join(" ");
}

// Fecha + hora programada del GV como Date (start_date "AAAA-MM-DD" y start_time "HH:MM")
function _fechaProgramadaHist(fecha, hora) {
    const f = String(fecha || "").match(/(\d{4})-(\d{2})-(\d{2})/);
    const h = String(hora || "").match(/(\d{1,2}):(\d{2})/);
    if (!f || !h) return null;
    return new Date(+f[1], +f[2] - 1, +f[3], +h[1], +h[2]);
}

function _diaHistorial(fecha) {
    if (!fecha) return "Sin fecha";
    const hoy = new Date();
    const ayer = new Date();
    ayer.setDate(hoy.getDate() - 1);
    const mismoDia = (a, b) => a.toDateString() === b.toDateString();
    if (mismoDia(fecha, hoy)) return "Hoy";
    if (mismoDia(fecha, ayer)) return "Ayer";
    const txt = fecha.toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    return txt.charAt(0).toUpperCase() + txt.slice(1);
}

function _descripcionHistorial(log) {
    const desc = String(log.description || "").trim();
    if (!desc) return "";
    const lineas = desc.split(/\n+/).map((l) => l.trim()).filter(Boolean);
    if (lineas.length > 1) {
        const encabezado = lineas[0].endsWith(":") ? lineas.shift() : "";
        return `${encabezado ? `<p class="hist-desc">${_escaparHtml(encabezado)}</p>` : ""}
            <ul class="hist-cambios">${lineas.map((l) => `<li>${_escaparHtml(l.replace(/^[-•]\s*/, ""))}</li>`).join("")}</ul>`;
    }
    return `<p class="hist-desc">${_escaparHtml(desc)}</p>`;
}

function _pintarListaHistorial() {
    const lista = document.getElementById("timelineHistorialGlobal");
    if (!lista) return;

    const visibles = _histLogs;

    let html = "";
    let diaActual = null;
    visibles.forEach((log) => {
        const fecha = _fechaLogRuta(log);
        const dia = _diaHistorial(fecha);
        if (dia !== diaActual) {
            if (diaActual !== null) html += `</div>`;
            html += `<div class="hist-dia"><div class="hist-dia-titulo">${dia}</div>`;
            diaActual = dia;
        }
        const tipo = _HIST_TIPOS[log.event_type] || { icono: "fa-circle-info", color: "#64748b" };
        html += `
            <div class="hist-item">
                <span class="hist-icono" style="background:${tipo.color}"><i class="fas ${tipo.icono}"></i></span>
                <div class="hist-card" style="--hist-color:${tipo.color}">
                    <div class="hist-card-top">
                        <strong>${_escaparHtml(log.title || "Movimiento")}</strong>
                        <span class="hist-hora">${_horaRuta(fecha)}</span>
                    </div>
                    ${_descripcionHistorial(log)}
                    <span class="hist-usuario"><i class="fas fa-user"></i> ${_escaparHtml(log.user_name || "Sistema")}</span>
                </div>
            </div>`;
    });
    if (diaActual !== null) html += `</div>`;

    lista.innerHTML = html || `<div class="hist-vacio">No hay movimientos registrados.</div>`;
}

function formatearMinutosAString(totalMinutos) {
    if (isNaN(totalMinutos) || totalMinutos < 0) return "0m";
    const horas = Math.floor(totalMinutos / 60);
    const minutos = totalMinutos % 60;

    let resultado = [];
    if (horas > 0) resultado.push(`${horas}h`);
    if (minutos > 0 || horas === 0) resultado.push(`${minutos}m`);

    return resultado.join(" ");
}
function cerrarModalHistorial() {
    const modal = document.getElementById("modalHistorialActividad");
    modal.classList.remove("active");
    setTimeout(() => {
        modal.style.display = "none";
    }, 300);
}
// ====== LÓGICA DEL BOTÓN: INICIAR / FINALIZAR VIAJE ======
function toggleEstadoViaje() {
    const esInicio = estadoViajeActual === "Por Iniciar";
    if (!esInicio && estadoViajeActual === "Detenido") {
        return Swal.fire({
            title: "Unidad Detenida",
            text: "No puedes finalizar el viaje mientras exista una incidencia activa. Debes reanudar la marcha antes.",
            icon: "warning",
            confirmButtonColor: "#f08a1f",
        });
    }

    // Al finalizar, avisar si quedaron eventos programados sin registrar
    const pendientes = _paradasRuta.filter((p) => !p.hecho);
    let textoFinal = "La bitácora se cerrará y el viaje pasará al Historial.";
    if (!esInicio && pendientes.length) {
        textoFinal = `Hay <b>${pendientes.length}</b> evento(s) programado(s) sin registrar: ${pendientes
            .map((p) => _escaparHtml(p.lugar))
            .join(", ")}.<br><br>Si finalizas, quedarán sin registro en la bitácora.`;
    }

    Swal.fire({
        title: esInicio ? "¿Quieres iniciar el viaje?" : "¿Finalizar viaje?",
        html: esInicio ? "El estado pasará a <b>En Curso</b> y la unidad estará en ruta." : textoFinal,
        icon: esInicio ? "question" : "warning",
        showCancelButton: true,
        confirmButtonColor: esInicio ? "#1e3c72" : "#166534",
        cancelButtonColor: "#6c757d",
        confirmButtonText: esInicio ? "Sí, iniciar" : "Sí, finalizar",
        cancelButtonText: "Regresar",
        showLoaderOnConfirm: true,
        allowOutsideClick: () => !Swal.isLoading(),
        preConfirm: async () => {
            try {
                const response = await fetch(`/qhse/management/journeys/${viajeRutaActivoId}/journey-status`, {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json",
                        "X-CSRF-TOKEN": document.querySelector('meta[name="csrf-token"]').content,
                    },
                    body: JSON.stringify({ journey_status: esInicio ? "in_progress" : "completed" }),
                });
                if (!response.ok) throw new Error("Error actualizando estado");
                return await response.json();
            } catch (error) {
                Swal.showValidationMessage(`Fallo de red: ${error.message || error}`);
            }
        },
    }).then(async (result) => {
        if (!result.isConfirmed) return;
        cargarViajes(currentPage, true);

        if (esInicio) {
            await _refrescarRuta();
            _toastRuta("success", "Viaje iniciado");
        } else {
            Swal.fire("¡Finalizado!", "El viaje ha terminado exitosamente.", "success").then(() => cerrarModalRuta());
        }
    });
}

// ====== LÓGICA DE DETENCIÓN E INCIDENCIAS ======
function abrirFormularioDetencion() {
    if (estadoViajeActual === "Por Iniciar") {
        return Swal.fire("Aviso", "Debes iniciar el viaje antes de poder registrar incidencias.", "info");
    }
    document.getElementById("btnDetenerMarcha").style.display = "none";
    document.getElementById("formDetencion").style.display = "block";
    const btnCompartir = document.getElementById("btnCompartirIncidencia");
    if (btnCompartir) btnCompartir.style.display = "none";

    // "Otro" hace obligatorias las notas
    const ayuda = document.getElementById("notasDetencionAyuda");
    document.querySelectorAll('input[name="motivoDetencion"]').forEach((radio) => {
        radio.onchange = () => {
            if (ayuda) ayuda.textContent = radio.value === "Otro" ? "(obligatorio)" : "(opcional)";
        };
    });
}

function cancelarDetencion() {
    document.getElementById("formDetencion").style.display = "none";
    if (estadoViajeActual !== "Detenido" && estadoViajeActual !== "Finalizado") {
        document.getElementById("btnDetenerMarcha").style.display = "flex";
    }
    document.querySelectorAll('input[name="motivoDetencion"]').forEach((r) => (r.checked = false));
    document.getElementById("notasDetencion").value = "";
    const ayuda = document.getElementById("notasDetencionAyuda");
    if (ayuda) ayuda.textContent = "(opcional)";
    if (viajeRutaActual) _pintarCompartirIncidencia(_logsOrdenadosRuta(viajeRutaActual.logs));
}

function confirmarDetencion() {
    const motivo = document.querySelector('input[name="motivoDetencion"]:checked')?.value || "";
    const notas = document.getElementById("notasDetencion").value.trim();
    if (!motivo)
        return Swal.fire({ icon: "warning", title: "Atención", text: "Selecciona el motivo de la detención." });
    if (motivo === "Otro" && !notas)
        return Swal.fire({ icon: "warning", title: "Atención", text: "Describe el motivo en las notas." });

    Swal.fire({
        title: "¿Notificar incidencia?",
        html: `Se registrará una alerta por: <b>${_escaparHtml(motivo)}</b>`,
        icon: "warning",
        showCancelButton: true,
        confirmButtonColor: "#d32f2f",
        cancelButtonColor: "#6c757d",
        confirmButtonText: "Sí, notificar",
        cancelButtonText: "Regresar",
        showLoaderOnConfirm: true,
        allowOutsideClick: () => !Swal.isLoading(),
        preConfirm: async () => {
            try {
                const textoDescripcion = notas ? `${motivo} - Notas: ${notas}` : motivo;
                return await guardarEventoBackend("detencion", "Incidencia / Unidad Detenida", textoDescripcion);
            } catch (error) {
                Swal.showValidationMessage(`Error: ${error.message || error}`);
            }
        },
    }).then(async (result) => {
        if (!result.isConfirmed) return;
        cargarViajes(currentPage, true);
        estadoViajeActual = "Detenido";
        cancelarDetencion();
        await _refrescarRuta();
        _alertaCompartirRuta("detencion");
    });
}

function confirmarReanudacion() {
    Swal.fire({
        title: "¿Reanudar marcha?",
        text: "La unidad continuará su trayecto.",
        icon: "question",
        showCancelButton: true,
        confirmButtonColor: "#28a745",
        cancelButtonColor: "#6c757d",
        confirmButtonText: "Sí, reanudar",
        cancelButtonText: "Regresar",
        showLoaderOnConfirm: true,
        allowOutsideClick: () => !Swal.isLoading(),
        preConfirm: async () => {
            try {
                return await guardarEventoBackend("reanudacion", "Ruta Reanudada", "La unidad ha retomado su trayecto.");
            } catch (error) {
                Swal.showValidationMessage(`Error: ${error.message || error}`);
            }
        },
    }).then(async (result) => {
        if (!result.isConfirmed) return;
        cargarViajes(currentPage, true);
        await _refrescarRuta();
        _alertaCompartirRuta("reanudacion");
    });
}

// ====================================================================
// SMART POLLING: AUTO-RECARGA INTELIGENTE (Optimizado)
// ====================================================================
// • Cada 30 s, programado en cadena (setTimeout): el siguiente refresco se agenda
//   al terminar el anterior, así nunca se enciman.
// • Si están escribiendo en la búsqueda o llenando el formulario no se recarga la
//   tabla, pero los contadores SÍ se actualizan.
// • Al regresar a la pestaña se refresca al momento.
const POLLING_MS = 30000;
let pollingTimer = null;

async function _refrescoAutomatico() {
    const searchInput = document.getElementById("searchViajes");
    const escribiendo = searchInput && document.activeElement === searchInput;

    const modalForm = document.getElementById("modalFormulario");
    const llenandoFormulario = modalForm && modalForm.classList.contains("active") && !modoLectura;

    if (escribiendo || llenandoFormulario) {
        await actualizarEstadisticas(); // la tabla espera, los números no
    } else {
        await cargarViajes(currentPage, true); // también actualiza los contadores
    }
}

function iniciarPolling() {
    clearTimeout(pollingTimer);
    pollingTimer = setTimeout(async () => {
        try {
            await _refrescoAutomatico();
        } finally {
            iniciarPolling();
        }
    }, POLLING_MS);
}

// Al regresar a la pestaña: refresco inmediato y se reinicia el conteo de 30 s
document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
        _refrescoAutomatico();
        iniciarPolling();
    }
});

// Arrancamos el motor
iniciarPolling();
// ====================================================================
// NOTIFICACIONES PUSH EN EL NAVEGADOR
// ====================================================================
function verificarNotificacionesNuevas(viajes) {
    if (!("Notification" in window) || Notification.permission !== "granted") return;

    viajes.forEach(viaje => {
        const id = viaje.id;
        const estadoActual = viaje.estado_gv.texto; // "Aprobado", "Rechazado", "Pendiente", etc.

        // Si ya teníamos registrado este viaje en caché
        if (cacheEstadoViajes[id]) {
            const estadoAnterior = cacheEstadoViajes[id];

            // Comparamos si cambió de Pendiente a Aprobado o Rechazado
            if (estadoAnterior === "Pendiente" && (estadoActual === "Aprobado" || estadoActual === "Rechazado")) {
                // Solo notificar si el usuario actual es el CREADOR de la solicitud
                if (viaje.is_creator) {
                    enviarNotificacionPush(
                        `Actualización de GV: ${viaje.folio}`,
                        `Tu solicitud ha sido ${estadoActual.toUpperCase()} por el autorizador.`
                    );
                }
            }
        }

        // Actualizamos el caché con el estado actual para la próxima recarga
        cacheEstadoViajes[id] = estadoActual;
    });
}

function enviarNotificacionPush(titulo, mensaje) {
    const options = {
        body: mensaje,
        icon: 'https://cdn-icons-png.flaticon.com/512/1055/1055644.png', // Opcional: Cambia esto por la URL del logo de VesCore
        requireInteraction: true // Hace que la notificación no desaparezca sola rápido
    };

    const notif = new Notification(titulo, options);

    notif.onclick = () => {
        window.focus(); // Trae la pestaña de VesCore al frente si le dan clic
        notif.close();
    };
}
