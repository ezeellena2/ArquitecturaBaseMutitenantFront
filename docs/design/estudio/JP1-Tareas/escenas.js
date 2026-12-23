// JP1 · Prototipo local. La fecha, los resultados y los permisos son ficticios.
function abrirTareas() {
    const root = document.querySelector("#dc-root .jp");
    if (!root || root.dataset.state.includes("{")) return requestAnimationFrame(abrirTareas);
    const { view, state } = root.dataset;
    const q = (selector) => root.querySelector(selector);
    const val = (id) => q("#" + id)?.value ?? "";
    const paths = {
        clock: "M12 7v5l3 2 M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0",
        home: "M3 10l9-7 9 7v11h-7v-7h-4v7H3Z",
        user: "M4 21v-2q0-5 8-5t8 5v2M16 7a4 4 0 1 1-8 0a4 4 0 1 1 8 0",
        lock: "M5 10h14v11H5ZM8 10V7a4 4 0 1 1 8 0v3M12 14v3",
        info: "M12 11v5m0-9v.5M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0",
        search: "M16 16l5 5M18 10a8 8 0 1 1-16 0a8 8 0 1 1 16 0",
        more: "M12 5v.5M12 12v.5M12 19v.5",
        list: "M8 6h13M8 12h13M8 18h13M3 6h.5M3 12h.5M3 18h.5",
        settings: "M3 6h5m4 0h9M3 12h10m4 0h4M3 18h3m4 0h11M8 4h4v4H8ZM13 10h4v4h-4ZM6 16h4v4H6Z",
        bell: "M4 17h16l-2-4V9a6 6 0 0 0-12 0v4ZM10 20q2 3 4 0",
        close: "M6 6l12 12M18 6L6 18",
        play: "M6 4l13 8-13 8Z",
        pause: "M8 5v14M16 5v14",
        ok: "M4 12l5 5L20 6",
        arrow: "M19 12H5m6-6-6 6 6 6",
        box: "M4 3h16v18H4ZM8 8h8M8 12h8M8 16h4",
    };
    const icon = (key) =>
        '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' +
        (key === "more" ? 3.4 : 1.7) +
        '" stroke-linecap="round" stroke-linejoin="round"><path d="' +
        paths[key] +
        '"/></svg>';
    const btn = (act, label, cls = "", attrs = "") =>
        '<button type="button" class="' +
        cls +
        '" data-act="' +
        act +
        '" ' +
        attrs +
        ">" +
        label +
        "</button>";
    const actions = (s) => '<div class="actions">' + s + "</div>";
    const pad = (s) => '<div class="pad">' + s + "</div>";
    const card = (title, body, key = "settings") =>
        "<section><h2>" + icon(key) + title + "</h2>" + body + "</section>";
    const facts = (rows) =>
        "<dl>" +
        rows.map(([key, v]) => '<div class="fact"><dt>' + key + "</dt><dd>" + v + "</dd></div>").join("") +
        "</dl>";
    const hint = (s, warn = false) =>
        '<div class="hint' + (warn ? " note" : "") + '">' + icon("info") + "<span>" + s + "</span></div>";
    const grid = (a, b) =>
        '<div class="grid"><div class="stack">' + a + '</div><div class="stack">' + b + "</div></div>";
    const field = (id, label, value, type = "text", attrs = "") =>
        "<label>" +
        label +
        '<input id="' +
        id +
        '" type="' +
        type +
        '" value="' +
        value +
        '" ' +
        attrs +
        "></label>";
    const select = (id, label, values) =>
        "<label>" +
        label +
        '<select id="' +
        id +
        '">' +
        values.map((x) => "<option>" + x + "</option>").join("") +
        "</select></label>";
    const tabs = (options) =>
        '<div class="tabs">' +
        options.map(([a, l, on]) => btn(a, l, "", 'aria-pressed="' + on + '"')).join("") +
        "</div>";
    const status = (label, tone = "") => '<span class="status ' + tone + '">' + label + "</span>";
    const more = (action, label) =>
        btn(action, icon("more"), "more flat", 'aria-label="Acciones de ' + label + '"');
    const error = '<p id="error" class="error" role="alert"></p>';
    const motivo = field("reason", "Motivo *", "", "text", 'placeholder="Ingresá el motivo"');
    const close = btn("close", icon("close"), "flat", 'aria-label="Cerrar"');
    const check = (label, id = "consent") =>
        '<label class="check"><input type="checkbox" id="' + id + '">' + label + "</label>";
    const repo = [
        null,
        [
            "Retención de envíos",
            "03:30 UTC",
            "El horario es obligatorio. El plazo se configura en Privacidad y retención.",
        ],
        [
            "Baja de cuentas",
            "Cada hora · minuto 05",
            "Se respetan los vencimientos acordados. La gracia solo cambia para bajas nuevas.",
        ],
        [
            "Retención de identidad",
            "03:10 UTC",
            "La protección de códigos e ingresos vencidos es obligatoria.",
        ],
        [
            "Vencimiento de invitaciones",
            "Cada hora · minuto 15",
            "Se registra la auditoría incluso para organizaciones cerradas.",
        ],
        [
            "Retención de invitaciones",
            "03:20 UTC",
            "Las invitaciones vencidas quedan protegidas hasta registrar su vencimiento.",
        ],
        [
            "Lecturas de avisos",
            "03:25 UTC",
            "Solo se retiran marcas de más de 90 días. El aviso puede volver a figurar como pendiente.",
        ],
        ["Contadores de cuotas", "03:00", "Se acumularán contadores vencidos. Las cuotas seguirán vigentes."],
        [
            "Claves de idempotencia",
            "03:10",
            "Se acumularán respuestas y vínculos vencidos. Los vínculos pueden seguir reconociendo solicitudes antiguas.",
        ],
        [
            "Cargas sin confirmar",
            "03:20",
            "Los archivos sin confirmar pueden ocupar espacio. Continúa el borrado de los ya liberados.",
        ],
        [
            "Comentarios de integraciones",
            "03:30 UTC",
            "Se conservarán comentarios antiguos. Los avisos de credenciales siguen activos.",
        ],
        [
            "Chats en espera",
            "Cada 15 minutos",
            "Cada equipo define el plazo de espera humana. La atención del Asistente no cuenta.",
        ],
        [
            "Difusiones de WhatsApp",
            "Cada 5 minutos",
            "Cada campaña conserva su propio horario en Difusiones.",
        ],
        [
            "Retiro de formularios",
            "Cada 15 minutos",
            "El retiro protege las versiones publicadas en WhatsApp.",
        ],
        [
            "Sesiones de formularios",
            "03:50",
            "Se conservarán más tiempo opciones y ubicaciones sensibles. Las respuestas pendientes se procesan y se limpia al cerrar.",
        ],
        [
            "Plantillas de WhatsApp",
            "04:55",
            "Pueden faltar cambios externos. Siguen los avisos del proveedor y la recuperación de altas y bajas.",
        ],
        [
            "Mensajes de WhatsApp",
            "03:45 UTC",
            "La pausa solo afecta la limpieza automática. No amplía la vigencia de los mensajes.",
        ],
        [
            "Documentos de Formularios",
            "04:00",
            "Se acumularán documentos. Al vencer la conservación se bloquean la descarga y la reapertura.",
        ],
        [
            "Avisos de presupuesto",
            "Cada 10 minutos",
            "Los avisos del 80 % y 100 % se originan al cerrar el consumo.",
        ],
        [
            "Conversaciones del Asistente",
            "05:00",
            "Se acumularán conversaciones y adjuntos. Siguen las bajas, la eliminación de archivos liberados y el límite de 24 h para adjuntos y audios sueltos.",
        ],
        [
            "Copias temporales del Asistente",
            "Cada hora · minuto 07",
            "Se acumularán copias. Aunque se retrase el borrado físico, la lectura vence a las 24 horas.",
        ],
    ];
    const mutable = [7, 8, 9, 10, 14, 15, 16, 17, 19, 20];
    const events = [2, 4, 11, 12, 13, 18];
    const offIds = {
        "Claves vencidas": 8,
        Documentos: 17,
        Conversaciones: 19,
        "Copias temporales": 20,
        Contadores: 7,
        Cargas: 9,
        Comentarios: 10,
        Sesiones: 14,
        Plantillas: 15,
    };
    const profiles = ["Solo consulta", "Solo administrar", "Solo ejecutar", "Solo consultar"];
    const mayEdit = !["Solo consulta", "Solo ejecutar", "Solo consultar"].includes(state);
    const mayRun = !["Solo consulta", "Solo administrar", "Solo consultar", "Permiso retirado"].includes(
        state,
    );
    const prior = state === "Antes de separar";
    if (prior) {
        repo[9] = [
            "Almacenamiento y borrados",
            "Cada hora · minuto 08",
            "Se protege la recuperación de archivos liberados hasta separarla de la limpieza.",
        ];
        repo[10] = [
            "Credenciales y comentarios",
            "03:30 UTC",
            "El aviso de vencimiento aún comparte la tarea con la limpieza.",
        ];
    }
    const locked = (n) => !mutable.includes(n) || (prior && [9, 10, 14, 15, 16, 17, 19, 20].includes(n));
    let job =
        view === "Manual"
            ? 19
            : view === "Desactivada"
              ? offIds[state]
              : state === "Semanal"
                ? 7
                : state === "Sesiones sensibles"
                  ? 14
                  : state === "Plantillas"
                    ? 15
                    : ["Copias temporales", "Sin simulación vigente"].includes(state)
                      ? 20
                      : state === "Atraso por organización"
                        ? 17
                        : 16;
    const modes = { 8: "Desactivada", 16: "En pausa", 19: "Manual" };
    if (view === "Desactivada") modes[job] = "Desactivada";
    const mode = (n) => (locked(n) ? "Protegida" : modes[n] || "Automática");
    const paused = (n) => mode(n) === "En pausa";
    const canRun = (n) => mayRun && !locked(n) && mode(n) !== "Desactivada";
    let filter = state === "Sin resultados" ? "viajes" : "",
        kind = "Todos los estados",
        scroll = 0,
        selected = 0;
    let until = "2026-12-24T18:00",
        revision = state === "Revisión vencida",
        busy = state === "Guardando";
    const schedules = new Map();
    const requests = new Map();
    const exampleJob = ["Historial", "Aceptada", "Incierta"].includes(view) ? job : null;
    let nextRequest = exampleJob ? 482 : 481;
    let draft,
        simulation = false,
        page = state === "Página anterior" ? 2 : 1;
    const two = (n) => String(n).padStart(2, "0");
    const local = (date) => date.slice(8, 10) + "/" + date.slice(5, 7) + " · " + date.slice(11, 16);
    const firstTurn = (end, clock = "00:45") => {
        const date = new Date(end.slice(0, 10) + "T" + clock + ":00Z");
        if (end.slice(11) > clock) date.setUTCDate(date.getUTCDate() + 1);
        return local(date.toISOString());
    };
    const scheduleOf = (n) =>
        schedules.get(n)?.description ?? (repo[n][1].includes("Cada") ? repo[n][1] : "Diaria · " + repo[n][1]);
    const times = [
        "",
        "00:30",
        "11:05",
        "00:10",
        "11:15",
        "00:20",
        "00:25",
        "03:00",
        "03:10",
        "03:20",
        "00:30",
        "10:45",
        "10:35",
        "10:45",
        "03:50",
        "04:55",
        "00:45",
        "04:00",
        "10:40",
        "05:00",
        "11:07",
    ];
    const next = (n) => {
        if (["Desactivada", "Manual"].includes(mode(n))) return "Sin turno";
        if (schedules.has(n)) return schedules.get(n).next;
        if (paused(n)) return firstTurn(until, times[n]);
        return (times[n] > "10:30" ? "22/12" : "23/12") + " · " + times[n];
    };
    const last = (n) => requests.get(n)?.[0]?.date ?? previous(n);
    const previous = (n) =>
        n === 16
            ? "22/12 · 00:45"
            : n === 20
              ? "22/12 · 10:07"
              : n === 19
                ? "21/12 · 05:00"
                : n === 8
                  ? "18/12 · 03:10"
                  : n === 2
                    ? "22/12 · 10:05"
                    : n === 4
                      ? "22/12 · 10:15"
                      : n === 18
                        ? "22/12 · 10:30"
                        : times[n] > "10:30"
                          ? "22/12 · 10:30"
                          : "22/12 · " + times[n];
    const nav = [
        ["home", "Inicio"],
        ["list", "Gestión"],
        ["box", "Asistente"],
        ["more", "Más"],
    ];
    const links = (arr) =>
        arr
            .map(
                ([key, label]) =>
                    '<div class="' +
                    (label === "Configuración" ? "active" : "") +
                    '">' +
                    icon(key) +
                    label +
                    "</div>",
            )
            .join("");
    root.innerHTML =
        '<aside class="rail"><div class="w-mk">Portal</div><strong>Plataforma</strong>' +
        links([
            nav[0],
            ["box", "Organizaciones"],
            ["user", "Cuentas"],
            ["list", "Módulos"],
            ["clock", "Auditoría"],
            ["settings", "Configuración"],
            ["lock", "Administración"],
        ]) +
        '</aside><header class="bar">Plataforma　/　Configuración<span>' +
        icon("bell") +
        ' Martín Sosa</span></header><main></main><div class="dock">' +
        links(nav) +
        '</div><dialog aria-labelledby="title"></dialog>';
    const main = q("main"),
        dialog = q("dialog");
    function screen(title, body, back = true, subtitle = "Plataforma · Buenos Aires") {
        if (dialog.open) dialog.close();
        main.innerHTML =
            '<div class="content"><div class="banner">' +
            icon("clock") +
            "<div><h1>" +
            title +
            "</h1><small>" +
            subtitle +
            "</small></div>" +
            (back ? btn("back", "Ver tareas") : "") +
            "</div>" +
            body +
            "</div>";
        main.scrollTop = 0;
    }
    function modal(title, body) {
        dialog.innerHTML = '<div class="head"><h2 id="title">' + title + "</h2>" + close + "</div>" + body;
        if (!dialog.open) dialog.showModal();
        dialog.querySelector("button").focus();
    }
    const empty = (title, desc, action = "") =>
        '<section class="empty"><h3>' + title + "</h3><p>" + desc + "</p>" + action + "</section>";
    const result = (n) => {
        const label = requests.get(n)?.[0]?.result ?? (n === 16 ? "Parcial" : "Completada");
        return status(label, label === "Completada" ? "ok" : "warn");
    };
    const runButton = (n) => (canRun(n) ? btn("run", icon("play") + "Ejecutar ahora") : "");
    const infoRows = (n) => [
        ["Estado", mode(n)],
        ["Horario", scheduleOf(n)],
        ["Última ejecución", last(n)],
        ["Resultado", result(n)],
        ["Próxima ejecución", next(n)],
    ];
    function list() {
        const extra =
            state === "Tras el corte"
                ? hint(
                      "Las bajas, los vencimientos de invitaciones, los avisos de espera, las difusiones, el retiro de formularios y los avisos de presupuesto se siguen por evento.",
                  )
                : "";
        screen(
            "Tareas automáticas",
            extra +
                '<section><div class="search"><label>' +
                icon("search") +
                '<input type="search" id="search" placeholder="Buscar por tarea" aria-label="Buscar por tarea"></label>' +
                select("mode", "", [
                    "Todos los estados",
                    "Automática",
                    "Protegida",
                    "En pausa",
                    "Manual",
                    "Desactivada",
                ]) +
                '</div><div id="rows"></div></section>',
            false,
            profiles.includes(state) ? state + " · Buenos Aires" : "Configuración · Buenos Aires",
        );
        q("#search").value = filter;
        q("#mode").value = kind;
        q("#mode").setAttribute("aria-label", "Estado");
        fillList();
        main.scrollTop = scroll;
        q('[data-job="' + selected + '"] .identity')?.focus({ preventScroll: true });
    }
    function fillList() {
        const normalize = (s) =>
            s
                .toLowerCase()
                .normalize("NFD")
                .replace(/[\u0300-\u036f]/g, "");
        const matches = [16, 1, 20, 17, 8, 19, 7, 14, 15, 2, 3, 4, 5, 6, 9, 10, 11, 12, 13, 18].filter(
            (n) =>
                (state !== "Solo protegidas" || locked(n)) &&
                (state !== "Tras el corte" || !events.includes(n)) &&
                normalize(repo[n][0]).includes(normalize(filter)) &&
                (kind === "Todos los estados" || kind === mode(n)),
        );
        const header =
            '<div class="row cols"><span class="grow">Tarea</span><span class="slot">Estado</span><span class="time">Última ejecución</span><span class="time">Próximo turno</span><span class="space"></span></div>';
        const rows = matches
            .map(
                (n) =>
                    '<div class="row" data-job="' +
                    n +
                    '">' +
                    btn(
                        "detail",
                        icon(locked(n) ? "lock" : paused(n) ? "pause" : "clock") + repo[n][0],
                        "identity",
                    ) +
                    '<span class="slot">' +
                    status(mode(n), paused(n) ? "warn" : mode(n) === "Automática" ? "ok" : "") +
                    '</span><span class="time previous">' +
                    last(n) +
                    '</span><span class="time">' +
                    next(n) +
                    "</span>" +
                    more("menu", repo[n][0]) +
                    "</div>",
            )
            .join("");
        q("#rows").innerHTML = rows
            ? header + rows + '<div class="foot">' + matches.length + " tareas</div>"
            : empty("Sin resultados", "Probá con otro nombre o estado.", btn("clear", "Limpiar filtros"));
    }
    function detail(menu) {
        const edit = mayEdit && !locked(job) ? btn("edit", "Editar programación") : "";
        const reason = locked(job)
            ? mutable.includes(job) && job !== 9 && job !== 10
                ? "Falta completar la protección entre versiones."
                : repo[job][2]
            : paused(job)
              ? "Reactivación el " + local(until)
              : "";
        const controls = btn("history", "Ver historial") + edit + runButton(job);
        modal(
            repo[job][0],
            menu
                ? '<div class="menu">' + btn("detail", "Ver detalle") + controls + "</div>"
                : facts(infoRows(job)) + pad((reason ? hint(reason) : "") + actions(controls)),
        );
    }
    const tabBar = (active) =>
        tabs([
            ["schedule", "Programación", active],
            ["history", "Historial", !active],
        ]);
    const fields = ["hour", "zone", "frequency", "interval", "minute"];
    const setting = ["Envios", "Bajas", "Mensajes", "Documentos", "Conversaciones"].includes(view);
    const scenarios = {
        Envios: [
            "Retención de envíos",
            "Días desde el cierre",
            30,
            7,
            7,
            90,
            "23/12 · 00:30",
            "Los cierres de 7 días exactos se conservan. Los de 10 días pasan a ser candidatos.",
        ],
        Bajas: [
            "Baja de cuentas",
            "Gracia para bajas nuevas (días)",
            30,
            30,
            7,
            90,
            "01/12 · 15:00",
            "Se mantienen los vencimientos y avisos ya acordados.",
        ],
        Mensajes: [
            "Retención de WhatsApp",
            "Mensajes técnicos (días)",
            90,
            60,
            30,
            90,
            "25/12 · 00:45",
            "La pausa sigue vigente. El primer turno elegible determina el corte.",
        ],
        Documentos: [
            "Documentos de Formularios",
            "Descartados y sin clasificar (días)",
            90,
            60,
            1,
            3650,
            "26/12 · 04:00",
            "Reabrir con autorización durante la conservación cambia la estimación. Liberar un vínculo no implica borrar un archivo compartido.",
        ],
        Conversaciones: [
            "Conversaciones del Asistente",
            "Inactividad (días)",
            30,
            15,
            1,
            30,
            "26/12 · 05:00",
            "Se conservan las conversaciones guardadas. Los adjuntos y audios sueltos mantienen su umbral de 24 horas.",
        ],
    };
    const chat = state === "Chat de Plataforma",
        maximum = state === "Máximo por organización";
    const proposals = state === "Vencimiento de propuestas";
    if (chat || maximum)
        scenarios.Mensajes = [
            scenarios.Mensajes[0],
            state + " (días)",
            maximum ? 90 : 60,
            maximum ? 60 : 30,
            1,
            3650,
            "25/12 · 00:45",
            "El plazo técnico se mantiene en 90 días. La pausa no modifica la vigencia al leer.",
        ];
    if (proposals)
        scenarios.Documentos = [
            scenarios.Documentos[0],
            "Vencer propuestas (días)",
            90,
            60,
            1,
            3650,
            "26/12 · 04:00",
            "El vencimiento inicia la conservación del descarte automático. Si se descarta manualmente, se cuenta desde ese día.",
        ];
    const save = () => btn("save", busy ? "Guardando…" : "Guardar cambios", "primary", "disabled");
    const preview = () => btn("preview", "Ver simulación");
    const impact = '<div id="impact" aria-live="polite" hidden></div>';
    const projection = '<div id="projection" aria-live="polite"></div>';
    const cut = () =>
        field(
            "cut",
            "Corte para la simulación",
            "2026-12-26T" + (view === "Documentos" ? "04:00" : "05:00"),
            "datetime-local",
        );
    const isDst = state === "Hora repetida" || state === "Hora inexistente";
    const week = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
    const days = () =>
        '<fieldset id="week"><legend>Días de la semana *</legend><div id="days">' +
        week
            .map(
                (d, i) =>
                    '<label><input type="checkbox" value="' +
                    i +
                    '" ' +
                    (i === 0 || i === 3 ? "checked" : "") +
                    ">" +
                    d +
                    "</label>",
            )
            .join("") +
        "</div></fieldset>";
    function schedule() {
        const n = job;
        const saved = schedules.get(n);
        const weekly = state === "Semanal" && n === 7;
        draft = mode(n);
        simulation = false;
        const data = infoRows(n);
        if (paused(n)) data.splice(4, 0, ["Reactivación", local(until)]);
        if (n === 16) data.push(["Eliminados", "48"], ["Pendientes protegidos", "4"]);
        if (n === 8 && draft === "Desactivada")
            data.push(
                ["Respuestas vencidas", "128"],
                ["Vínculos vencidos", "17"],
                ["Desde", "18/12 · 03:10"],
            );
        const active =
            card("Actividad", facts(data), "clock") +
            (canRun(n) && !revision && !busy ? actions(runButton(n)) : "");
        if (!mayEdit || locked(n)) {
            screen(
                repo[n][0],
                tabBar(true) +
                    grid(
                        card(
                            "Programación",
                            pad(
                                hint(
                                    locked(n)
                                        ? repo[n][2]
                                        : mayRun
                                          ? "Podés consultar y ejecutar sin editar el horario."
                                          : "Acceso de consulta.",
                                ),
                            ),
                            "lock",
                        ),
                        active,
                    ),
            );
            return;
        }
        let editor = "";
        if (n === 16) {
            editor =
                '<div class="pair">' +
                field("hour", "Hora diaria", isDst ? "02:30" : times[n], "time") +
                select("zone", "Zona horaria", isDst ? ["Madrid"] : ["Buenos Aires", "UTC"]) +
                "</div>" +
                (isDst
                    ? hint(
                          state === "Hora repetida"
                              ? "El 25/10 la hora se repite. Hay un solo turno."
                              : "El 29/03 no existen las 02:30. Se usa la primera hora válida.",
                      )
                    : check("Pausar la limpieza automática", "agree") +
                      '<div id="pause">' +
                      field("until", "Reactivar el", until, "datetime-local") +
                      '<p class="detail">Desde el 22/12 a las 10:00 · Hasta el 29/12 a las 10:00 en Buenos Aires.</p></div>');
        } else {
            const flexible = [7, 8, 9, 10, 14, 15].includes(n);
            editor =
                tabs([
                    ["auto", "Automático", draft === "Automática"],
                    ["manual", "Manual", draft === "Manual"],
                    ["off", "Desactivar", draft === "Desactivada"],
                ]) +
                '<div id="auto" class="stack">' +
                (n === 20
                    ? '<div class="pair">' +
                      field("interval", "Cada cuántas horas (1–24)", 5, "number", 'min="1" max="24"') +
                      field("minute", "Minuto (0–59)", 7, "number", 'min="0" max="59"') +
                      "</div>"
                    : (flexible
                          ? select(
                                "frequency",
                                "Frecuencia",
                                weekly ? ["Semanal", "Diaria"] : ["Diaria", "Semanal"],
                            ) + days()
                          : "") + field("hour", "Hora local", times[n], "time")) +
                select("zone", "Zona horaria", ["Buenos Aires", "UTC"]) +
                '</div><div id="warning"></div>';
        }
        const conflict = revision
            ? hint(
                  "Cambió la programación. Conservamos tu borrador. Revisá el horario vigente antes de guardar.",
                  true,
              ) + actions(btn("reload", "Revisar versión"))
            : "";
        const body =
            tabBar(true) +
            conflict +
            grid(
                card(
                    n === 16 ? "Horario y pausa" : "Modo de ejecución",
                    pad(
                        editor +
                            error +
                            projection +
                            motivo +
                            actions(btn("back", "Cancelar") + (n === 20 ? preview() : "") + save()),
                    ),
                ),
                active + impact,
            );
        screen(repo[n][0], body);
        if (q("#agree")) q("#agree").checked = paused(n);
        if (saved) {
            for (const id of fields) {
                if (q("#" + id)) q("#" + id).value = saved.values[id];
            }
            for (const day of root.querySelectorAll("#days input"))
                day.checked = saved.days.includes(day.value);
        }

        if (busy)
            q("section")
                .querySelectorAll("button,input,select")
                .forEach((b) => (b.disabled = true));
        validate();
    }
    function nextTime() {
        if (job === 20) {
            const date = new Date("2026-12-22T10:00:00Z");
            date.setUTCHours(10 + Number(val("interval")), Number(val("minute")));
            return local(date.toISOString());
        }
        if (isDst) return state === "Hora repetida" ? "25/10 · 02:30 en Madrid" : "29/03 · 03:00 en Madrid";
        let day = 22;
        const [hour, minute] = val("hour").split(":").map(Number);
        const utc = val("zone") === "UTC";
        const civil = two((hour + (utc ? 21 : 0)) % 24) + ":" + two(minute);
        if (job === 16 && q("#agree").checked) return firstTurn(val("until"), civil);
        while (day <= 30) {
            const i = (day - 21 + (utc && hour < 3 ? 1 : 0)) % 7;
            if (
                (val("frequency") !== "Semanal" || q('#days input[value="' + i + '"]:checked')) &&
                (day > 22 || civil > "10:30")
            )
                break;
            day++;
        }
        return day + "/12 · " + civil;
    }
    function validate() {
        if (!q("#error")) return;
        let problem = "",
            needs = false,
            caption = "";
        if (setting) {
            const [, label, , , min, max] = scenarios[view],
                limit = Number(val("limit"));
            if (!Number.isInteger(limit) || limit < min || limit > max)
                problem = label + " debe ser un entero entre " + min + " y " + max + ".";
            if (q("#cut") && !val("cut")) problem = "Elegí el corte de la simulación.";
            if (view === "Bajas") {
                const daysBefore = val("reminders").split(",").map(Number);
                if (
                    val("reminders").trim() &&
                    (daysBefore.length > 5 ||
                        new Set(daysBefore).size !== daysBefore.length ||
                        daysBefore.some((d) => !Number.isInteger(d) || d < 1 || d >= limit))
                )
                    problem = "Elegí hasta cinco anticipaciones distintas, de 1 a " + (limit - 1) + " días.";
            }
            needs = true;
        } else {
            const off = draft === "Desactivada",
                manual = draft === "Manual";
            if (q("#auto")) {
                q("#auto").hidden = off || manual;
                q("#warning").innerHTML = off
                    ? hint(repo[job][2] + " Tampoco se permiten ejecuciones a pedido.", true)
                    : manual
                      ? hint("Solo se ejecutará a pedido. No hay próximo turno automático.")
                      : state === "Sin simulación vigente" && !simulation
                        ? hint("Cambió el horario. Volvé a simular el impacto.", true)
                        : job === 14
                          ? hint(repo[14][2], true)
                          : "";
            }
            if (q("#week")) q("#week").hidden = val("frequency") !== "Semanal";
            if (q("#pause")) {
                q("#pause").hidden = !q("#agree").checked;
                if (
                    q("#agree").checked &&
                    (val("until") <= "2026-12-22T10:30" || val("until") > "2026-12-29T10:00")
                )
                    problem = "Elegí un instante futuro dentro de las 168 horas desde el inicio de la pausa.";
            }
            if (!off && !manual) {
                if (q("#hour") && !val("hour")) problem = "Ingresá la hora.";
                if (val("frequency") === "Semanal" && !q("#days input:checked"))
                    problem = "Elegí al menos un día.";
                if (job === 20) {
                    needs = true;
                    for (const id of ["interval", "minute"])
                        if (!val(id) || !q("#" + id).validity.valid)
                            problem = "Ingresá horas enteras de 1 a 24 y minutos de 0 a 59.";
                }
                if (!problem) caption = "Con el cambio · Próxima ejecución en Buenos Aires · " + nextTime();
                if (isDst) caption = "Próxima ejecución · " + nextTime();
            } else caption = "Sin próximo turno automático.";
            if (q("#projection")) q("#projection").innerHTML = caption ? hint(caption) : "";
        }
        q("#error").textContent = problem;
        if (q("[data-act=preview]")) {
            q("[data-act=preview]").hidden = !needs;
            q("[data-act=preview]").disabled = Boolean(problem) || revision;
        }
        q("[data-act=save]").disabled =
            busy || revision || Boolean(problem) || (needs && !simulation) || !val("reason").trim();
    }
    function settings() {
        const [title, label, current, proposed, min, max, when, note] = scenarios[view];
        revision = state === "Conflicto";
        const additional = {
            Envios: [["Limpieza diaria", "03:30 UTC"]],
            Bajas: [
                ["Avisos obligatorios", "Solicitud, cancelación y cierre"],
                ["Canales verificados", "Correo y WhatsApp"],
                ["Origen", "Titular"],
                ["Cuenta", state === "Cuenta suspendida" ? "Suspendida" : "Activa"],
            ],
            Mensajes: [
                chat ? ["Mensajes técnicos", "90 días"] : ["Chat de Plataforma", "60 días"],
                maximum ? ["Mensajes técnicos", "90 días"] : ["Máximo por organización", "90 días"],
            ],
            Documentos: [[proposals ? "Conservar descartados" : "Vencimiento de propuestas", "90 días"]],
            Conversaciones: [["Adjuntos sueltos", "24 horas"]],
        }[view];
        const side = card(
            "Política vigente",
            facts([
                ["Plazo actual", current + " días"],
                ...additional,
                ["Documentos", "Conversaciones"].includes(view)
                    ? ["Próximo turno", "Sin programar"]
                    : [view === "Bajas" ? "Solicitud ficticia" : "Próximo turno", when],
            ]),
            "clock",
        );
        if (!mayEdit) {
            screen(
                title,
                grid(
                    side,
                    hint("Solo consulta. La edición y la simulación requieren permiso de configuración."),
                ),
                false,
            );
            return;
        }
        const extra =
            view === "Bajas"
                ? field("reminders", "Días de anticipación", state === "Sin recordatorios" ? "" : "7, 1") +
                  select("strategy", "Canales de los recordatorios", [
                      "Principal con alternativa",
                      "Todos los disponibles",
                      "Solo correo",
                      "Solo WhatsApp",
                  ]) +
                  hint(
                      state === "Cuenta suspendida"
                          ? "Mientras esté suspendida, la cuenta no puede cancelar la baja."
                          : "Avisos a las 10:00 en la zona de la persona. El correo es el método principal.",
                  )
                : ["Documentos", "Conversaciones"].includes(view)
                  ? cut()
                  : "";
        const version = revision
            ? hint(
                  "Cambió la versión. Conservamos tu borrador. Revisá los valores y repetí la simulación.",
                  true,
              ) + actions(btn("reload", "Revisar versión"))
            : "";
        const fields =
            field(
                "limit",
                label,
                state === "Anticipación inválida" ? 7 : proposed,
                "number",
                'min="' + min + '" max="' + max + '"',
            ) +
            extra +
            error +
            hint(note) +
            motivo +
            actions(preview() + save());
        screen(
            title,
            version + grid(card("Cambio propuesto", pad(fields)), side + impact),
            false,
            "Configuración de Plataforma · Buenos Aires",
        );
        validate();
        if (["Impacto", "Cronología"].includes(state)) simulate();
    }
    function simulate() {
        let rows = [],
            title = "Impacto estimado",
            message = "Los totales pueden cambiar antes de la limpieza.";
        const changed = setting && view !== "Bajas" && Number(val("limit")) !== scenarios[view][3];
        if (view === "Bajas") {
            title = "Cronología de ejemplo";
            const days = Number(val("limit"));
            const when = (offset) =>
                local(new Date(Date.UTC(2026, 11, 1 + days - offset, offset ? 10 : 15)).toISOString());
            const channel =
                { "Todos los disponibles": "Correo y WhatsApp", "Solo WhatsApp": "WhatsApp" }[
                    val("strategy")
                ] || "Correo";
            rows = [["01/12 · 15:00", "Solicitud · Ambos canales"]];
            if (val("reminders").trim())
                for (const d of val("reminders")
                    .split(",")
                    .map(Number)
                    .sort((a, b) => b - a))
                    rows.push([when(d), "Recordatorio · " + channel]);
            rows.push([when(0), "Vencimiento"], ["Al completar", "Confirmación por correo"]);
            message = !val("reminders").trim()
                ? "Sin recordatorios opcionales. Los avisos obligatorios se mantienen."
                : val("strategy") === "Principal con alternativa"
                  ? "Se omite WhatsApp en los recordatorios porque el correo principal está disponible."
                  : "Se usan los canales elegidos para cada recordatorio.";
        } else if (job === 20 && !setting) {
            const following = new Date("2026-12-22T10:00:00Z"),
                interval = Number(val("interval"));
            following.setUTCHours(10 + interval * 3, Number(val("minute")));
            const operations = [2, 2, 3, 4, 5, 5, 8, 12, 19].filter((h) => h <= interval).length;
            const documents = [2, 4, 5, 7, 10, 16, 23].filter((h) => h <= interval).length;
            rows = [
                ["Próxima actual", next(20)],
                ["Propuesta", nextTime()],
                ["Tercer turno", local(following.toISOString())],
                ["Operaciones a vaciar", "12 → " + (12 + operations)],
                ["Resultados a borrar", "7 → " + (7 + documents)],
                ["Adicionales", operations + documents],
                ["Vigentes u ocupadas", 20 - operations - documents],
            ];
            message =
                "La lectura vence a las 24 horas. El borrado físico puede demorarse hasta casi " +
                interval +
                " h adicionales y más si falla.";
        } else {
            rows = [
                ["Corte en Buenos Aires", val("cut") ? local(val("cut")) : scenarios[view][6]],
                ...{
                    Envios: [
                        ["Almacenados", "100"],
                        ["Candidatos", "12 → 20"],
                        ["Adicionales", "8"],
                        ["Conservados", "80"],
                        ["Protegidos por reintentos", "4"],
                    ],
                    Mensajes:
                        chat || maximum
                            ? [
                                  [maximum ? "Chats de organizaciones" : "Chats de Plataforma", "12 → 16"],
                                  ["Adicionales", "4"],
                                  ["Técnicos eliminables", "23 → 23"],
                                  ["Pendientes protegidos", "3"],
                                  ["Organizaciones afectadas", maximum ? "2" : "0"],
                                  ["Archivos compartidos", "2"],
                              ]
                            : [
                                  ["Técnicos eliminables", "23 → 30"],
                                  ["Adicionales", "7"],
                                  ["Protegidos por respuesta pendiente", "4"],
                                  ["Chats afectados", "0"],
                                  ["Organizaciones afectadas", "2"],
                                  ["Archivos compartidos", "0"],
                              ],
                    Documentos: [
                        ["Propuestas a descartar", proposals ? "4 → 9" : "4 → 4"],
                        ["Documentos eliminables", proposals ? "8 → 8" : "8 → 12"],
                        ["Adicionales", proposals ? "5" : "4"],
                        ["Protegidos por respuesta", "3"],
                        ["Archivos compartidos", "2"],
                    ],
                    Conversaciones: [
                        ["Conversaciones eliminables", "9 → 11"],
                        ["Adicionales", "2"],
                        ["Guardadas protegidas", "7"],
                        ["Adjuntos y audios sueltos", "5 y 3"],
                        ["Vínculos a liberar", "8 → 10"],
                        ["Archivos compartidos", "2"],
                    ],
                }[view],
            ];
        }
        const limited =
            changed ||
            (q("#cut") && val("cut") !== (view === "Documentos" ? "2026-12-26T04:00" : "2026-12-26T05:00"));
        simulation = !limited;
        q("#impact").hidden = false;
        q("#impact").innerHTML = card(
            title,
            limited
                ? pad(
                      hint(
                          "No hay estimación para estos valores de ejemplo. Volvé al borrador inicial para simular.",
                          true,
                      ),
                  )
                : facts(rows) +
                      pad('<p class="detail">Ejemplo · 22/12 · 10:30 · Buenos Aires</p>' + hint(message)),
            "list",
        );
        validate();
        q("#impact").scrollIntoView({ block: "nearest" });
    }
    const consequences = {
        7: "Se limpiarán contadores vencidos sin modificar las cuotas.",
        8: "Se limpiarán respuestas y vínculos vencidos sin repetir solicitudes.",
        9: "Se revisarán las cargas sin confirmar y se borrarán las huérfanas.",
        10: "Se eliminarán comentarios vencidos. Los avisos siguen activos.",
        14: "Se depurarán las sesiones vencidas y se protegerán las respuestas pendientes.",
        15: "Se revisarán cambios externos en plantillas de WhatsApp.",
        16: "Se podrán eliminar mensajes vencidos. Se conservan los pendientes protegidos.",
        17: "Se revisarán vencimientos y se liberarán documentos sin vínculos vigentes.",
        19: "Se limpiarán conversaciones sin guardar y archivos sueltos vencidos.",
        20: "Se vaciarán operaciones y se eliminarán resultados temporales vencidos.",
    };
    function confirmRun() {
        if (!canRun(job) || revision || busy) return;
        modal(
            "¿Ejecutar ahora?",
            facts([
                ["Tarea", repo[job][0]],
                ["Solicita", "Martín Sosa"],
                ["Próximo turno", next(job)],
            ]) +
                pad(
                    hint(
                        consequences[job] +
                            (paused(job)
                                ? " Se mantiene la pausa hasta el " + local(until) + "."
                                : " Se conserva el horario."),
                        true,
                    ) +
                        field("why", "Motivo de la ejecución *", "", "text") +
                        check(
                            paused(job)
                                ? "Confirmo la ejecución durante la pausa."
                                : "Confirmo esta ejecución.",
                        ) +
                        actions(
                            btn("close", "Cancelar") + btn("accept", "Ejecutar ahora", "primary", "disabled"),
                        ),
                ),
        );
    }
    function confirmPolicy() {
        const off = !setting && draft === "Desactivada";
        const text = setting
            ? view === "Bajas"
                ? "Solo para solicitudes nuevas. No se enviarán avisos al guardar."
                : "El próximo borrado será irreversible. Guardar solo cambia el plazo."
            : off
              ? repo[job][2] + " No habrá ejecuciones automáticas ni a pedido."
              : "El cambio no inicia una ejecución. Se mantiene lo ya aceptado.";
        modal(
            off ? "¿Desactivar la tarea?" : "Revisá el cambio",
            pad(
                "<h3>" +
                    (setting ? scenarios[view][0] : repo[job][0]) +
                    "</h3>" +
                    (setting
                        ? facts([["Plazo propuesto", val("limit") + " días"]])
                        : q("#projection").innerHTML) +
                    hint(text, true) +
                    check("Confirmo el cambio.") +
                    actions(btn("close", "Cancelar") + btn("commit", "Confirmar", "primary", "disabled")),
            ),
        );
    }
    function rememberSchedule() {
        const days = Array.from(root.querySelectorAll("#days input:checked"), (d) => d.value);
        const frequency =
            val("frequency") === "Semanal" ? "Semanal · " + days.map((i) => week[i]).join(", ") : "Diaria";
        const description =
            job === 20
                ? "Cada " + val("interval") + " h · minuto " + val("minute")
                : frequency + " · " + val("hour");
        schedules.set(job, {
            next: nextTime(),
            description: description + " · " + val("zone"),
            values: Object.fromEntries(fields.map((id) => [id, val(id)])),
            days,
        });
    }
    function commit() {
        if (setting) {
            dialog.close();
            simulation = false;
            q("#impact").innerHTML = hint(
                "Fin de la simulación. No se guardaron cambios ni se enviaron avisos.",
            );
            validate();
            return;
        }
        if (job === 16 && !isDst) {
            until = val("until") || until;
            draft = q("#agree")?.checked ? "En pausa" : "Automática";
        }
        modes[job] = draft;
        if (draft === "Automática" || draft === "En pausa") rememberSchedule();
        screen(
            repo[job][0],
            tabBar(true) +
                hint("Programación guardada en la muestra. No se inició ninguna ejecución.") +
                card("Actividad", facts(infoRows(job)), "clock") +
                actions(btn("schedule", "Revisar programación") + runButton(job)),
        );
    }
    function outcome(statusText) {
        const uncertain = ["Sin respuesta", "Consulta interrumpida"].includes(statusText);
        const active = ["Aceptada", "En curso", "Turno coincidente"].includes(statusText);
        const msg = uncertain
            ? "Conservamos la referencia. Consultá la misma solicitud sin reenviarla."
            : statusText === "Turno coincidente"
              ? "El turno automático ya tomó esta ejecución. No se creó otra."
              : active
                ? "La solicitud se recibió. Todavía no hay resultado definitivo."
                : statusText === "Resultado parcial"
                  ? "Quedaron elementos pendientes. Revisá el detalle."
                  : statusText === "Fallida"
                    ? "La ejecución no se completó."
                    : "La ejecución terminó. El horario se conserva.";
        screen(
            repo[job][0],
            grid(
                card(
                    "Ejecución " + (requests.get(job)?.[0]?.id ?? 481),
                    pad(
                        "<h3>" +
                            statusText +
                            "</h3>" +
                            hint(msg, uncertain || (!active && statusText === "Fallida")) +
                            actions(
                                uncertain || active
                                    ? btn("status", "Consultar estado", "primary")
                                    : btn("history", "Ver historial"),
                            ),
                    ),
                    "clock",
                ),
                card(
                    "Solicitud",
                    facts([
                        ["Origen", statusText === "Turno coincidente" ? "Automático" : "Martín Sosa"],
                        ["Horario", "Sin cambios"],
                        ["Próximo turno", next(job)],
                    ]),
                    "list",
                ),
            ),
        );
    }
    const historyRows = [
        [481, "22/12 · 00:45", "Parcial", "48 eliminados · 4 protegidos. Un destino quedó pendiente."],
        [
            480,
            "21/12 · 00:45",
            "Omitida",
            "No se pudo verificar la política. Se mantuvo la pausa registrada.",
        ],
        [479, "20/12 · 00:45", "Completada", "Se completó el turno."],
        [478, "19/12 · 00:45", "Fallida", "El destino no estaba disponible."],
        [477, "18/12 · 00:45", "Completada", "Se completó el turno."],
    ];
    function executions() {
        const manual = (requests.get(job) ?? []).map(({ id, date, result, reason }) => [
            id, date, result, reason, true,
        ]);
        // La escena del historial conserva sus ejemplos. En la lista cada tarea tiene su actividad.
        if (job === exampleJob)
            return manual.concat(historyRows);
        const stamp = previous(job);
        const id = 400 + job * 4;
        const recent = job === 16 ? historyRows[0].slice(2) : ["Completada", "Se completó el turno."];
        return manual.concat([
            [id, stamp, ...recent],
            ...[1, 2, 3].map((offset) => [
                id - offset,
                String(Number(stamp.slice(0, 2)) - offset) + stamp.slice(2),
                "Completada",
                "Se completó el turno.",
            ]),
        ]);
    }
    function history() {
        const records = executions();
        const rows = records
            .slice((page - 1) * 3, page * 3)
            .map(([id, date, r]) => {
                const option = state === "Sin confirmar" && id === 481;
                const label = option ? "Sin confirmar" : r;
                return (
                    '<div class="row">' +
                    btn("log-" + id, icon("clock") + "Ejecución " + id, "identity") +
                    '<span class="slot">' +
                    status(label, label === "Completada" ? "ok" : "warn") +
                    '</span><span class="time">' +
                    date +
                    "</span>" +
                    (option ? more("consult", "Ejecución 481") : '<span class="space"></span>') +
                    "</div>"
                );
            })
            .join("");
        screen(
            repo[job][0],
            tabBar(false) +
                (state === "Sin ejecuciones"
                    ? empty("Sin ejecuciones", "Todavía no se registraron turnos.")
                    : card(
                          "Historial de ejecuciones",
                          rows + pad(actions(
                              (page > 1 ? btn("newer", "Más recientes") : "") +
                              (page * 3 < records.length ? btn("page", "Más antiguas") : ""),
                          )),
                          "list",
                      )) +
                (state === "Atraso por organización"
                    ? hint("Un destino lleva 35 minutos de atraso. Los demás completaron la limpieza.", true)
                    : ""),
        );
    }
    function log(id) {
        const [, date, r, note, manual] = executions().find((row) => row[0] === id);
        const uncertain = id === 481 && state === "Sin confirmar";
        modal(
            "Ejecución " + id,
            facts([
                ["Turno", date],
                ["Origen", manual || uncertain ? "Martín Sosa" : "Automático"],
                ["Resultado", uncertain ? "Sin confirmar" : r],
                ["Atraso", !manual && id === 481 ? "15 minutos" : "Sin atraso"],
            ]) +
                pad(
                    manual
                        ? facts([["Motivo", '<span id="manual-reason"></span>']])
                        : uncertain
                          ? btn("status", "Consultar estado", "primary")
                          : hint(
                                id === 481 && job !== 16 ? "Un destino quedó pendiente." : note,
                                r !== "Completada",
                            ),
                ),
        );
        if (manual) q("#manual-reason").textContent = note;
    }
    function unavailable() {
        const messages = {
            "Sin tareas": "No hay tareas instaladas.",
            "Módulo retirado": "La tarea ya no está disponible.",
            "Tarea desconocida": "La tarea no está disponible.",
            "Sin permiso": "No tenés permiso para ver esta sección.",
            Cargando: "Cargando tareas…",
            "Error de lectura": "No pudimos leer las tareas.",
            "Límite de solicitudes": "Volvé a intentar en 15 segundos.",
            "Permiso retirado": "Ya no podés solicitar esta ejecución.",
        };
        if (!messages[state]) return false;
        screen(
            "Tareas automáticas",
            empty(messages[state], "", state === "Error de lectura" ? btn("back", "Reintentar") : ""),
            false,
        );
        return true;
    }
    function invalidate() {
        if (q("#impact")) {
            simulation = false;
            q("#impact").hidden = true;
            q("#impact").innerHTML = "";
        }
    }
    root.addEventListener("input", (event) => {
        const target = event.target;
        if (dialog.open) {
            const button = dialog.querySelector("[data-act=accept],[data-act=commit]");
            if (button)
                button.disabled =
                    !dialog.querySelector("#consent").checked || (q("#why") && !val("why").trim());
            return;
        }
        if (q("#rows")) {
            filter = val("search");
            kind = val("mode");
            fillList();
            return;
        }
        if (target.id !== "reason") invalidate();
        validate();
    });
    root.addEventListener("click", (event) => {
        const b = event.target.closest("[data-act]");
        if (!b || b.disabled) return;
        const row = b.closest("[data-job]");
        if (row) {
            job = Number(row.dataset.job);
            page = 1;
            selected = job;
            scroll = main.scrollTop;
        }
        const act = b.dataset.act;
        if (act.startsWith("log-")) return log(Number(act.slice(4)));
        switch (act) {
            case "detail":
            case "menu":
                detail(act === "menu");
                break;
            case "close":
                dialog.close();
                break;
            case "back":
                list();
                break;
            case "clear":
                filter = "";
                kind = "Todos los estados";
                list();
                break;
            case "history":
                history();
                break;
            case "edit":
            case "schedule":
                schedule();
                break;
            case "auto":
            case "manual":
            case "off":
                draft = { auto: "Automática", manual: "Manual", off: "Desactivada" }[act];
                b.parentElement
                    .querySelectorAll("button")
                    .forEach((x) => x.setAttribute("aria-pressed", x === b));
                invalidate();
                validate();
                break;
            case "preview":
                simulate();
                break;
            case "reload":
                revision = false;
                b.parentElement.previousElementSibling.remove();
                b.parentElement.remove();
                invalidate();
                validate();
                break;
            case "run":
                confirmRun();
                break;
            case "accept":
                if (canRun(job)) {
                    const request = {
                        id: nextRequest++,
                        date: "22/12 · 10:30",
                        result: "Aceptada",
                        reason: val("why").trim(),
                    };
                    requests.set(job, [request, ...(requests.get(job) ?? [])]);
                    page = 1;
                    outcome("Aceptada");
                }
                break;
            case "save":
                confirmPolicy();
                break;
            case "commit":
                commit();
                break;
            case "consult":
                modal("Ejecución 481", pad(btn("status", "Consultar estado")));
                break;
            case "status":
                if (requests.get(job)?.[0]?.result === "Aceptada")
                    requests.get(job)[0].result = "Completada";
                outcome("Resultado recuperado");
                break;
            case "page":
            case "newer":
                page += act === "page" ? 1 : -1;
                history();
                break;
        }
    });
    if (unavailable()) return;
    if (setting) settings();
    else if (view === "Tareas") list();
    else if (view === "Historial") {
        history();
        if (state === "Omisión") log(480);
    } else if (view === "Incierta" || view === "Aceptada") outcome(state);
    else {
        schedule();
        if (view === "Ejecutar") confirmRun();
    }
}
abrirTareas();
