// Datos ficticios. Nada de esta muestra se guarda ni se envía.
const ICONOS = {
 "bell": "<path d=\"M10.268 21a2 2 0 0 0 3.464 0\"/><path d=\"M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326\"/>",
 "bot": "<path d=\"M12 8V4H8\"/><rect width=\"16\" height=\"12\" x=\"4\" y=\"8\" rx=\"2\"/><path d=\"M2 14h2\"/><path d=\"M20 14h2\"/><path d=\"M15 13v2\"/><path d=\"M9 13v2\"/>",
 "boxes": "<path d=\"M2.97 12.92A2 2 0 0 0 2 14.63v3.24a2 2 0 0 0 .97 1.71l3 1.8a2 2 0 0 0 2.06 0L12 19v-5.5l-5-3-4.03 2.42Z\"/><path d=\"m7 16.5-4.74-2.85\"/><path d=\"m7 16.5 5-3\"/><path d=\"M7 16.5v5.17\"/><path d=\"M12 13.5V19l3.97 2.38a2 2 0 0 0 2.06 0l3-1.8a2 2 0 0 0 .97-1.71v-3.24a2 2 0 0 0-.97-1.71L17 10.5l-5 3Z\"/><path d=\"m17 16.5-5-3\"/><path d=\"m17 16.5 4.74-2.85\"/><path d=\"M17 16.5v5.17\"/><path d=\"M7.97 4.42A2 2 0 0 0 7 6.13v4.37l5 3 5-3V6.13a2 2 0 0 0-.97-1.71l-3-1.8a2 2 0 0 0-2.06 0l-3 1.8Z\"/><path d=\"M12 8 7.26 5.15\"/><path d=\"m12 8 4.74-2.85\"/><path d=\"M12 13.5V8\"/>",
 "building-2": "<path d=\"M10 12h4\"/><path d=\"M10 8h4\"/><path d=\"M14 21v-3a2 2 0 0 0-4 0v3\"/><path d=\"M6 10H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2\"/><path d=\"M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16\"/>",
 "calendar-days": "<path d=\"M8 2v3\"/><path d=\"M16 2v3\"/><rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"2\"/><path d=\"M3 9h18\"/><path d=\"M8 13h.01\"/><path d=\"M12 13h.01\"/><path d=\"M16 13h.01\"/><path d=\"M8 17h.01\"/><path d=\"M12 17h.01\"/><path d=\"M16 17h.01\"/>",
 "chevron-down": "<path d=\"m6 9 6 6 6-6\"/>",
 "chevron-right": "<path d=\"m9 18 6-6-6-6\"/>",
 "circle-alert": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><line x1=\"12\" x2=\"12\" y1=\"8\" y2=\"12\"/><line x1=\"12\" x2=\"12.01\" y1=\"16\" y2=\"16\"/>",
 "circle-minus": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M8 12h8\"/>",
 "clipboard-list": "<rect width=\"8\" height=\"4\" x=\"8\" y=\"2\" rx=\"1\" ry=\"1\"/><path d=\"M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2\"/><path d=\"M12 11h4\"/><path d=\"M12 16h4\"/><path d=\"M8 11h.01\"/><path d=\"M8 16h.01\"/>",
 "clock-3": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 6v6h4\"/>",
 "contact-round": "<path d=\"M16 2v2\"/><path d=\"M17.915 21a6 6 0 10-12 0\"/><path d=\"M8 2v2\"/><circle cx=\"12\" cy=\"11\" r=\"4\"/><rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"2\"/>",
 "ellipsis": "<circle cx=\"12\" cy=\"12\" r=\"1\"/><circle cx=\"19\" cy=\"12\" r=\"1\"/><circle cx=\"5\" cy=\"12\" r=\"1\"/>",
 "ellipsis-vertical": "<circle cx=\"12\" cy=\"12\" r=\"1\"/><circle cx=\"12\" cy=\"5\" r=\"1\"/><circle cx=\"12\" cy=\"19\" r=\"1\"/>",
 "file-text": "<path d=\"M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z\"/><path d=\"M14 2v5a1 1 0 0 0 1 1h5\"/><path d=\"M10 9H8\"/><path d=\"M16 13H8\"/><path d=\"M16 17H8\"/>",
 "gift": "<path d=\"M12 7v14\"/><path d=\"M20 11v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8\"/><path d=\"M7.5 7a1 1 0 0 1 0-5A4.8 8 0 0 1 12 7a4.8 8 0 0 1 4.5-5 1 1 0 0 1 0 5\"/><rect x=\"3\" y=\"7\" width=\"18\" height=\"4\" rx=\"1\"/>",
 "house": "<path d=\"M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8\"/><path d=\"M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z\"/>",
 "id-card": "<path d=\"M13 19a4 4 0 00-8 0\"/><path d=\"M16 10h2\"/><path d=\"M16 14h2\"/><circle cx=\"9\" cy=\"12\" r=\"3\"/><rect x=\"2\" y=\"5\" width=\"20\" height=\"14\" rx=\"2\"/>",
 "inbox": "<polyline points=\"22 12 16 12 14 15 10 15 8 12 2 12\"/><path d=\"M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z\"/>",
 "info": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 16v-4\"/><path d=\"M12 8h.01\"/>",
 "key-round": "<path d=\"M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z\"/><circle cx=\"16.5\" cy=\"7.5\" r=\".5\" fill=\"currentColor\"/>",
 "layers": "<path d=\"M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z\"/><path d=\"M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12\"/><path d=\"M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17\"/>",
 "layout-grid": "<rect width=\"7\" height=\"7\" x=\"3\" y=\"3\" rx=\"1\"/><rect width=\"7\" height=\"7\" x=\"14\" y=\"3\" rx=\"1\"/><rect width=\"7\" height=\"7\" x=\"14\" y=\"14\" rx=\"1\"/><rect width=\"7\" height=\"7\" x=\"3\" y=\"14\" rx=\"1\"/>",
 "library": "<path d=\"m16 6 4 14\"/><path d=\"M12 6v14\"/><path d=\"M8 8v12\"/><path d=\"M4 4v16\"/>",
 "link-2": "<path d=\"M9 17H7A5 5 0 0 1 7 7h2\"/><path d=\"M15 7h2a5 5 0 1 1 0 10h-2\"/><line x1=\"8\" x2=\"16\" y1=\"12\" y2=\"12\"/>",
 "list-checks": "<path d=\"M13 5h8\"/><path d=\"M13 12h8\"/><path d=\"M13 19h8\"/><path d=\"m3 17 2 2 4-4\"/><path d=\"m3 7 2 2 4-4\"/>",
 "lock-keyhole": "<circle cx=\"12\" cy=\"16\" r=\"1\"/><rect x=\"3\" y=\"10\" width=\"18\" height=\"12\" rx=\"2\"/><path d=\"M7 10V7a5 5 0 0 1 10 0v3\"/>",
 "menu": "<path d=\"M4 5h16\"/><path d=\"M4 12h16\"/><path d=\"M4 19h16\"/>",
 "message-circle": "<path d=\"M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719\"/>",
 "messages-square": "<path d=\"M16 10a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 14.286V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z\"/><path d=\"M20 9a2 2 0 0 1 2 2v10.286a.71.71 0 0 1-1.212.502l-2.202-2.202A2 2 0 0 0 17.172 19H10a2 2 0 0 1-2-2v-1\"/>",
 "panel-top": "<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\"/><path d=\"M3 9h18\"/>",
 "power": "<path d=\"M12 2v10\"/><path d=\"M18.4 6.6a9 9 0 1 1-12.77.04\"/>",
 "send": "<path d=\"M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z\"/><path d=\"m21.854 2.147-10.94 10.939\"/>",
 "settings-2": "<path d=\"M14 17H5\"/><path d=\"M19 7h-9\"/><circle cx=\"17\" cy=\"17\" r=\"3\"/><circle cx=\"7\" cy=\"7\" r=\"3\"/>",
 "shield-check": "<path d=\"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z\"/><path d=\"m9 12 2 2 4-4\"/>",
 "sliders-horizontal": "<path d=\"M10 5H3\"/><path d=\"M12 19H3\"/><path d=\"M14 3v4\"/><path d=\"M16 17v4\"/><path d=\"M21 12h-9\"/><path d=\"M21 19h-5\"/><path d=\"M21 5h-7\"/><path d=\"M8 10v4\"/><path d=\"M8 12H3\"/>",
 "sparkles": "<path d=\"M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z\"/><path d=\"M20 2v4\"/><path d=\"M22 4h-4\"/><circle cx=\"4\" cy=\"20\" r=\"2\"/>",
 "users": "<path d=\"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2\"/><path d=\"M16 3.128a4 4 0 0 1 0 7.744\"/><path d=\"M22 21v-2a4 4 0 0 0-3-3.87\"/><circle cx=\"9\" cy=\"7\" r=\"4\"/>",
 "x": "<path d=\"M18 6 6 18\"/><path d=\"m6 6 12 12\"/>"
};
const ic = (n, t = 18) => `<svg aria-hidden="true" width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONOS[n]}</svg>`;
const esc = (t) => String(t).replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");

// De cada módulo: ícono, para qué sirve y qué pasa mientras está apagado.
const MODULO = {
  Asistente: ["sparkles", "Consultá sobre el sistema y prepará tareas con tus permisos.", "El Asistente no aparece y el bot de WhatsApp deja de contestar con IA."],
  Formularios: ["list-checks", "Enviá formularios por WhatsApp, cargalos en la web y revisá respuestas.", "Nadie puede cargar ni ver respuestas. Lo cargado queda guardado."],
  Integraciones: ["link-2", "Conectá otros sistemas con tus datos, con los permisos que definas.", "Los sistemas conectados no pueden entrar. Las credenciales quedan guardadas."],
  WhatsApp: ["messages-square", "Atendé a tus clientes y a tu equipo con chats, contactos y difusiones.", "Los chats quedan guardados. Lo que te escriban mientras tanto no entra."],
};

// Organización. La fila de Formularios es la que cambia en casi todas las situaciones.
const PEDIR = { icono: "send", texto: "Pedir", tablero: "MS-Pedir" };
const SEGUIR = { icono: "send", texto: "Pedir para seguir", tablero: "MS-Pedir" };
const OTRA_VEZ = { icono: "send", texto: "Pedir de nuevo", tablero: "MS-Pedir" };
const CANCELAR = { icono: "circle-minus", texto: "Cancelar pedido", tablero: "MS-Pedir", riesgo: true };
const APAGADO = "Mientras está apagado";
const hasta = (dia) => ["calendar-days", "Hasta el", dia];

function modulos(estado) {
  const formularios = {
    nombre: "Formularios", marca: "Apagado", tono: "quieta", dato: "Se puede pedir", fin: APAGADO, acciones: [PEDIR],
    datos: [["send", "Para tenerlo", "Lo pedís y Plataforma responde"]],
    ayuda: "Pedirlo no tiene cargo. La respuesta queda acá, y te llega por correo si tenés uno confirmado.",
  };
  const asistente = {
    nombre: "Asistente", prendido: true, dato: "Hasta el 31/03/2027", fin: "Cuando se termine", acciones: [SEGUIR],
    datos: [hasta("31/03/2027"), ["send", "Cómo lo tenés", "Por un pedido aprobado"]],
    ayuda: "Podés pedir seguir antes de esa fecha, así no se corta.",
  };
  const integraciones = {
    nombre: "Integraciones", prendido: true, dato: "Hasta el 31/01/2027", fin: "Cuando se termine", acciones: [],
    datos: [hasta("31/01/2027"), ["gift", "Cómo lo tenés", "Cortesía de Plataforma"]],
    ayuda: "Por ahora no se puede pedir para seguir después de esa fecha.",
  };
  const whatsapp = {
    nombre: "WhatsApp", prendido: true, dato: "Sin fecha de fin", acciones: [],
    datos: [hasta("Sin fecha de fin"), ["shield-check", "Cómo lo tenés", "Lo prendió Plataforma"]],
  };
  const pedido = [["calendar-days", "Pedido enviado", "26/12/2026"]];
  ({
    "Pedido enviado": () => Object.assign(formularios, {
      marca: "Pedido enviado", tono: "", dato: "Desde el 26/12/2026", breve: true, acciones: [CANCELAR], datos: pedido,
      ayuda: "Plataforma lo está revisando. La respuesta va a quedar acá.",
    }),
    "Dejaron de ofrecerlo": () => Object.assign(formularios, {
      marca: "Pedido enviado", tono: "", dato: "Desde el 26/12/2026", breve: true, acciones: [CANCELAR], datos: pedido,
      ayuda: "Plataforma dejó de ofrecerlo. Podés cancelar el pedido o esperar.", ojo: true,
    }),
    "Pedido rechazado": () => Object.assign(formularios, {
      marca: "Rechazado", tono: "alerta", dato: "El 28/12/2026", acciones: [OTRA_VEZ],
      datos: [...pedido, ["calendar-days", "Respuesta", "28/12/2026"], ["file-text", "Motivo", "Primero completen los datos fiscales de la organización."]],
      ayuda: "Podés pedirlo de nuevo cuando quieras.",
    }),
    "Pedido cancelado": () => Object.assign(formularios, {
      datos: [["calendar-days", "Último pedido", "Cancelado el 27/12/2026"]],
    }),
    "Terminó": () => Object.assign(formularios, {
      dato: "Terminó el 20/12/2026", sola: true, datos: [["calendar-days", "Terminó el", "20/12/2026"], ["send", "Cómo lo tenías", "Por un pedido aprobado"]],
    }),
    "Lo apagó Plataforma": () => Object.assign(formularios, {
      dato: "Se apagó el 26/12/2026", sola: true, datos: [["calendar-days", "Lo apagó Plataforma", "26/12/2026"], ["send", "Cómo lo tenías", "Por un pedido aprobado"]],
    }),
    "Dos vías": () => Object.assign(integraciones, {
      dato: "Hasta el 28/02/2027", datos: [hasta("28/02/2027"), ["gift", "Cortesía", "Hasta el 31/01/2027"], ["send", "Pedido aprobado", "Hasta el 28/02/2027"]],
      ayuda: "Lo tenés por dos vías. Vale la que termina más tarde.",
    }),
    "Pedido para seguir": () => Object.assign(asistente, {
      marca: "Pedido enviado", tono: "", sola: true, fono: "31/03/2027 · pedido enviado", acciones: [CANCELAR],
      datos: [hasta("31/03/2027"), ["send", "Pedido para seguir", "Enviado el 26/12/2026"]],
      ayuda: "Mientras tanto sigue andando. Si se rechaza, termina el 31/03/2027 como estaba.",
    }),
    "Aprobado": () => Object.assign(formularios, {
      prendido: true, marca: null, dato: "Hasta el 31/03/2027", fin: "Cuando se termine", acciones: [SEGUIR],
      datos: [hasta("31/03/2027"), ["send", "Cómo lo tenés", "Por un pedido aprobado"]],
      ayuda: "Para usarlo, cada persona necesita su permiso de Formularios. Se da en Roles.",
    }),
    "No disponible por ahora": () => Object.assign(whatsapp, {
      cortado: true, marca: "No disponible por ahora", tono: "alerta", breve: true,
      ayuda: "Es un corte del servicio. Lo que tenés no cambió y vuelve solo.",
    }),
  })[estado.replace(/: detalle$/, "")]?.();
  const filas = [asistente, formularios, integraciones, whatsapp];
  if (estado.startsWith("Solo ver")) {
    for (const f of filas) f.acciones = [];
    Object.assign(formularios, { dato: "Lo pide el Dueño", datos: [], ayuda: "Lo puede pedir el Dueño o quien tenga «Administrar módulos»." });
    asistente.ayuda = "";
  }
  const prendidos = filas.filter((f) => f.prendido).length;
  return {
    titulo: "Módulos", icono: "layout-grid", columna: "Hasta cuándo", detalle: "Detalle del módulo", filas,
    resumen: `Grupo Delta · ${prendidos} de ${filas.length} prendidos${whatsapp.cortado ? " · 1 no disponible por ahora" : ""}`,
    contacto: "¿Necesitás otra cosa? Escribile a soporte@portal.example",
    vacio: ["Todavía no hay módulos para sumar", "Cuando Plataforma ofrezca uno, lo vas a ver acá."],
    error: "No pudimos cargar los módulos",
    permiso: ["No tenés permiso para ver los módulos", "Pedíselo a quien administra la organización."],
  };
}

// Plataforma.
const CAMBIAR = { icono: "sliders-horizontal", texto: "Cambiar oferta", dialogo: "oferta" };
const VER_PEDIDOS = { icono: "inbox", texto: "Ver pedidos", tablero: "LC2-MS-Pedidos" };
function catalogo(estado) {
  const fila = (nombre, ofrece, usan, esperan, cambio, motivo) => ({
    nombre, prendido: ofrece, sr: "Se ofrece", marca: !ofrece ? "No se ofrece" : esperan ? `${esperan} pedido` : null, tono: ofrece ? "" : "quieta",
    dato: usan === 1 ? "1 organización" : `${usan} organizaciones`,
    datos: [["library", "Se ofrece", ofrece ? "Sí" : "No"], ["building-2", "Lo usan", usan === 1 ? "1 organización" : `${usan} organizaciones`],
      ["inbox", "Pedidos esperando", String(esperan)], ["clock-3", "Último cambio", cambio], ["file-text", "Motivo", motivo]],
    ayuda: ofrece ? "" : "Las organizaciones que lo tienen lo usan hasta su fecha. Las demás no lo ven.",
    acciones: estado === "Solo lectura" ? [] : esperan ? [CAMBIAR, VER_PEDIDOS] : [CAMBIAR],
  });
  return {
    titulo: "Catálogo de módulos", icono: "library", resumen: "4 módulos instalados · 3 se ofrecen",
    columna: "Lo usan", detalle: "Detalle del módulo",
    filas: [
      fila("Asistente", true, 8, 0, "12/12/2026 · Martín Sosa", "Ya está probado con dos organizaciones."),
      fila("Formularios", true, 5, 1, "20/12/2026 · Martín Sosa", "Lo pidieron varias organizaciones."),
      fila("Integraciones", false, 1, 0, "15/12/2026 · Laura Díaz", "Lo vamos a ofrecer cuando tenga precio."),
      fila("WhatsApp", true, 12, 0, "12/12/2026 · Laura Díaz", "Ya está probado con dos organizaciones."),
    ],
    vacio: ["No hay módulos instalados", "Se agregan con una versión nueva del sistema."],
    error: "No pudimos cargar el catálogo",
    permiso: ["No tenés permiso para ver el catálogo", "Pedíselo a quien administra los operadores."],
  };
}

const SIN_DATOS = ["Cargando", "Sin módulos", "No se pudo cargar", "Sin permiso"];

function marco(tablero, vista, estado) {
  const plataforma = tablero === "catalogo";
  const soloVer = estado.startsWith("Solo ver");
  const persona = plataforma ? ["MS", "Martín Sosa", "Plataforma"] : soloVer ? ["CR", "Carla Ruiz", "Grupo Delta"] : ["LF", "Lucía Fernández", "Grupo Delta"];
  const quien = `<div class="quien"><b>${persona[0]}</b><div>${persona[1]}<small>${persona[2]}</small></div>${ic("chevron-down", 14)}</div>`;
  const item = ([icono, texto, mas, clase = ""]) => `<div class="item ${clase}">${ic(icono, 16)}${texto}${mas ? ic("chevron-right", 14) : ""}</div>`;
  const lado = plataforma
    ? [["house", "Inicio"], ["layers", "Gestión", 1, "aca"], ["message-circle", "WhatsApp", 1]]
    : [["house", "Inicio"], ...(soloVer ? [] : [["message-circle", "WhatsApp", 1]])];
  const panel = plataforma
    ? ["Gestión", [["building-2", "Organizaciones"], ["users", "Cuentas"], ["key-round", "Recuperaciones"], ["layout-grid", "Módulos", 1],
      ["library", "Catálogo", 0, "sub aca"], ["inbox", "Pedidos", 0, "sub"]]]
    : ["Administración", soloVer ? [["layout-grid", "Módulos", 0, "aca"]] : [["users", "Gestión de usuarios", 1], ["building-2", "Empresas"],
      ["settings-2", "Configuración"], ["layout-grid", "Módulos", 0, "aca"], ["panel-top", "Página pública"], ["bot", "Asistente", 1], ["clipboard-list", "Auditoría"]]];
  if (estado === "Sin permiso") panel[1] = panel[1].filter(([, texto]) => !["Módulos", "Catálogo", "Pedidos"].includes(texto));
  const barra = plataforma
    ? [["house", "Inicio"], ["building-2", "Organizaciones"], ["sparkles", "Asistente"], ["users", "Cuentas"], ["ellipsis", "Más"]]
    : soloVer ? [["house", "Inicio"], ["sparkles", "Asistente"], ["ellipsis", "Más"]]
      : [["house", "Inicio"], ["sparkles", "Asistente"], ["message-circle", "Chats"], ["contact-round", "Contactos"], ["ellipsis", "Más"]];
  const ruta = plataforma ? ["Plataforma", "Módulos", "Catálogo"] : ["Inicio", "Módulos"];
  const titulo = plataforma ? "Catálogo" : "Módulos";
  return `<div class="app"><aside class="side"><div class="logo w-mk">Portal</div><div class="sitio">${plataforma ? "Plataforma<small>Administración del servicio</small>" : "Grupo Delta<small>Organización</small>"}</div>${lado.map(item).join("")}<div class="lleno"></div>${item(["shield-check", "Administración", 1, plataforma ? "" : "aca"])}${quien}</aside>
<aside class="panel"><strong>${panel[0]}</strong>${panel[1].map(item).join("")}</aside>
<div class="cuerpo"><header class="top">${ruta.map((r, i) => i === ruta.length - 1 ? `<b>${r}</b>` : `<span>${r}</span>${ic("chevron-right", 13)}`).join("")}<i class="lleno"></i>${ic("bell", 19)}${quien}</header>
<header class="fono"><div><strong>${titulo}</strong><small>${persona[2]}</small></div>${ic("bell", 20)}</header>
<main><section class="portada"><span>${ic(vista.icono, 23)}</span><div><h1>${vista.titulo}</h1><p>${SIN_DATOS.includes(estado) ? persona[2] : vista.resumen}</p></div></section>${contenido(vista, estado)}</main>
<nav class="abajo" aria-label="Secciones">${barra.map(([i, t]) => `<span class="${t === "Más" ? "aca" : ""}">${ic(i, 20)}${t}</span>`).join("")}</nav></div></div>
${vista.filas.map(detalle(vista)).join("")}${tablero === "catalogo" ? oferta(estado) : ""}`;
}

function contenido(vista, estado) {
  const aviso = (icono, titulo, texto, boton) => `<div class="lista"><div class="vacio"><span class="icono">${ic(icono, 22)}</span><h2>${titulo}</h2><p>${texto}</p>${boton ? `<button class="boton">${boton}</button>` : ""}</div></div>`;
  if (estado === "Sin módulos") return aviso("boxes", ...vista.vacio);
  if (estado === "No se pudo cargar") return aviso("circle-alert", vista.error, "Revisá tu conexión y probá de nuevo.", "Reintentar");
  if (estado === "Sin permiso") return aviso("lock-keyhole", ...vista.permiso, "Volver al inicio");
  const titulos = `<div class="fila titulos"><div class="objeto">Módulo</div><span class="dato">${vista.columna}</span><div class="actos">${vista.filas.some((f) => f.acciones.length) ? "Acciones" : ""}</div></div>`;
  if (estado === "Cargando") return `<div class="lista cargando" aria-busy="true" aria-label="Cargando">${titulos}${[150, 120, 170, 130].map((w) => `<div class="fila"><div class="objeto"><span class="icono"></span><i class="hueso" style="width:${w}px"></i></div><i class="hueso" style="width:110px"></i><div class="actos"></div></div>`).join("")}</div>`;
  return `<div class="lista">${titulos}${vista.filas.map(renglon).join("")}<div class="pie">${vista.filas.length} módulos</div></div>${vista.contacto ? `<p class="contacto">${vista.contacto}</p>` : ""}`;
}

function renglon(f, i) {
  const estado = f.cortado || !f.prendido ? f.marca : f.sr ?? "Prendido";
  const opciones = [{ icono: "id-card", texto: "Ver detalle", detalle: i }, ...f.acciones].map((a) =>
    `<button class="opcion${a.riesgo ? " riesgo" : ""}" ${a.detalle != null ? `data-detalle="${i}"` : a.dialogo ? `data-dialogo="${a.dialogo}"` : `data-ir="${a.tablero}"`}>${ic(a.icono)}${a.texto}</button>`).join("");
  const menu = f.acciones.length ? `<button class="mas" popovertarget="m${i}" style="anchor-name:--f${i}" aria-label="Acciones de ${f.nombre}">${ic("ellipsis-vertical", 20)}</button><section class="menu" popover id="m${i}" style="position-anchor:--f${i}" aria-label="Acciones de ${f.nombre}"><div class="asa"></div><div class="menucab"><span class="icono">${ic(MODULO[f.nombre][0], 17)}</span>${f.nombre}<button class="cerrar" popovertarget="m${i}" popovertargetaction="hide" aria-label="Cerrar menú">${ic("x", 20)}</button></div><div class="opciones">${opciones}</div></section>` : "";
  return `<div class="fila${f.breve ? " breve" : ""}${f.sola ? " sola" : ""}" data-fila="${i}"><div class="objeto"><button class="nombre" data-detalle="${i}" aria-label="Ver detalle de ${f.nombre}, ${estado}"><span class="icono">${ic(MODULO[f.nombre][0], 17)}</span><span class="texto">${f.nombre}</span>${f.prendido && !f.cortado ? '<i class="punto" aria-hidden="true"></i>' : ""}</button>${f.marca ? `<span class="marca ${f.tono}">${f.marca}</span>` : ""}</div><span class="dato">${f.fono == null ? esc(f.dato) : `<span class="compu">${esc(f.dato)}</span><span class="celu">${esc(f.fono)}</span>`}</span><div class="actos">${menu}</div></div>`;
}

const detalle = (vista) => (f, i) => `<dialog id="d${i}" aria-labelledby="t${i}"><div class="asa"></div><div class="cab" id="t${i}" tabindex="-1" autofocus>${vista.detalle}<button class="cerrar" data-cerrar aria-label="Cerrar detalle">${ic("x", 20)}</button></div><div class="cual"><span class="icono">${ic(MODULO[f.nombre][0], 20)}</span>${f.nombre}<span class="estado${f.prendido && !f.cortado ? " prendido" : ""}">${f.prendido && !f.cortado ? '<i class="punto"></i>' + (f.sr ?? "Prendido") : f.marca}</span></div><dl>${[...f.datos, ["info", "Para qué sirve", MODULO[f.nombre][1]], ...(f.fin ? [["power", f.fin, MODULO[f.nombre][2]]] : [])].map(([icono, t, v]) => `<div class="linea"><dt>${ic(icono, 16)}${t}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>${f.ayuda ? `<div class="ayuda${f.ojo ? " ojo" : ""}">${ic(f.ojo ? "circle-alert" : "info", 16)}<span>${esc(f.ayuda)}</span></div>` : ""}<div class="botones"><button class="boton" data-cerrar>Cerrar</button></div></dialog>`;

function oferta(estado) {
  const retira = estado === "Dejar de ofrecer con un pedido esperando";
  const ajena = estado === "Otra persona la cambió";
  const escrito = retira || ajena ? "Lo vamos a rehacer en enero." : "";
  const nota = ajena ? ["ojo", "circle-alert", "Laura Díaz la cambió recién. Mirá cómo quedó antes de guardar. Tu motivo sigue acá."]
    : retira ? ["ojo", "circle-alert", "Lo usan 5 organizaciones, y lo siguen usando hasta su fecha. Después no van a poder pedirlo. Hay 1 pedido esperando: podés rechazarlo, y para aprobarlo hay que volver a ofrecerlo."]
      : ["", "shield-check", "Al guardar te pedimos tu código."];
  return `<dialog id="oferta" aria-labelledby="to"><div class="asa"></div><div class="cab" id="to" tabindex="-1" autofocus>Oferta de Formularios<button class="cerrar" data-cerrar aria-label="Cerrar">${ic("x", 20)}</button></div><div class="cual"><span class="icono">${ic("list-checks", 20)}</span>Formularios<span class="estado">Lo usan 5 organizaciones</span></div>
<label class="opcioncita"><span>Se ofrece<small>Las organizaciones lo ven y lo pueden pedir.</small></span><input type="checkbox" ${retira ? "" : "checked"}></label>
<label class="campo">Motivo<textarea maxlength="500" data-motivo>${escrito}</textarea><small>Hace falta para guardar. Lo ve solo Plataforma.</small></label>
<div class="ayuda ${nota[0]}">${ic(nota[1], 16)}<span>${nota[2]}</span></div><div class="botones"><button class="boton suave" data-cerrar>Cancelar</button><button class="boton" ${escrito ? "" : "disabled title=\"Escribí el motivo\""} data-guardar>${ajena ? "Ver cómo quedó" : "Guardar"}</button></div></dialog>`;
}

function mostrar() {
  const raiz = document.querySelector("#dc-root .viewport");
  if (!raiz || raiz.dataset.estado.includes("{")) return requestAnimationFrame(mostrar);
  const { tablero, estado, prefijo } = raiz.dataset;
  const vista = tablero === "catalogo" ? catalogo(estado) : modulos(estado);
  raiz.innerHTML = marco(tablero, vista, estado);
  const abrir = (id) => document.getElementById(id)?.showModal();
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-detalle],[data-cerrar],[data-dialogo],[data-ir],[data-guardar]");
    if (!b) return e.target.nodeName === "DIALOG" && e.target.close();
    document.querySelector(".menu:popover-open")?.hidePopover();
    if (b.dataset.detalle != null) abrir("d" + b.dataset.detalle);
    else if (b.dataset.dialogo) abrir(b.dataset.dialogo);
    else if (b.dataset.ir) { const a = document.createElement("a"); a.href = prefijo + b.dataset.ir + ".dc.html"; raiz.append(a); a.click(); a.remove(); }
    else b.closest("dialog").close();
  });
  document.addEventListener("input", (e) => {
    const d = e.target.closest("dialog"); if (!d) return;
    d.querySelector("[data-guardar]").disabled = !d.querySelector("[data-motivo]").value.trim();
  });
  const fila = /^(Dos vías|Pedido para seguir|No disponible)/.exec(estado)?.[1];
  const abierto = estado === "Acciones" ? () => document.getElementById("m1")?.showPopover()
    : ["Cambiar oferta", "Dejar de ofrecer con un pedido esperando", "Otra persona la cambió"].includes(estado) ? () => abrir("oferta")
      : estado === "Detalle de un módulo" ? () => abrir(tablero === "catalogo" ? "d1" : "d0")
        : estado.endsWith(": detalle") ? () => abrir({ "Dos vías": "d2", "Pedido para seguir": "d0", "No disponible": "d3" }[fila] ?? "d1") : null;
  abierto?.();
}
mostrar();
