// node scripts/recorrido-usuario.mjs [--no-build] [--width=1440|--width=390] [--etapa=<clave>]
// Requiere Docker/Aspire y npm install. Base propia, correos pickup y un solo perfil Chromium temporal.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright";
import { baseUrl, createEnvironment } from "./recorrido-usuario-entorno.mjs";
import { safeDiagnostic } from "./recorrido-diagnostico.mjs";
import { acceptOpenAssistantNotice, assistantNotice, expectRecoveryEmailInUse, fillOtp, waitForTransientNotices } from "./test-e2e-real-ui.mjs";
import { pickupCode } from "./test-e2e-real-mail.mjs";
import { casosAsistenteDefinitions, casosAsistenteManualChecks, e8Definitions, e8ManualChecks, e8SourceRevision, runCasosAsistenteJourney, runE8Journey, runVariosAsistentesJourney, variosAsistentesDefinitions, variosAsistentesManualChecks } from "./recorrido-usuario-whatsapp.mjs";
import { loadAssistantJourneyDefinitions } from "./recorrido-usuario-asistente.mjs";
import { e11Definitions, e11ManualChecks, runE11Journey } from "./recorrido-usuario-e11.mjs";
import { e9Definitions, e9ManualChecks, factorSecretMasks, runE9Journey } from "./recorrido-usuario-e9.mjs";
import { base12Definitions, base12ManualChecks, runBase12Journey } from "./recorrido-usuario-base12.mjs";
import { brandJourney } from "./recorrido-usuario-marca.mjs";
import { usersJourney } from "./recorrido-usuario-v7b.mjs";
import { accessJourney } from "./recorrido-usuario-v7c.mjs";
import { jobsJourney } from "./recorrido-usuario-trabajos.mjs";
import { menuWhatsAppJourney } from "./recorrido-usuario-menu-whatsapp.mjs";
import { photosWhatsAppJourney } from "./recorrido-usuario-fotos-whatsapp.mjs";
import { base12bDefinitions, base12bManualChecks, runBase12bJourney } from "./recorrido-usuario-base12b.mjs";
import { accionesDefinitions, accionesManualChecks, runAccionesJourney } from "./recorrido-usuario-acciones.mjs";
import { formsDefinitions, formsManualChecks, runFormsJourney } from "./recorrido-usuario-forms.mjs";
import { formulariosDefinitions, formulariosManualChecks, runFormulariosJourney } from "./recorrido-usuario-formularios.mjs";
import { datosPersonasDefinitions, datosPersonasManualChecks, runDatosPersonasJourney } from "./recorrido-usuario-datos-personas.mjs";
import { respuestasDefinitions, respuestasManualChecks, runRespuestasJourney } from "./recorrido-usuario-respuestas.mjs";
import { cicloDeVidaDefinitions, cicloDeVidaManualChecks, runCicloDeVidaJourney } from "./recorrido-usuario-ciclo-de-vida.mjs";
import { fotosYDocumentosDefinitions, fotosYDocumentosManualChecks, runFotosYDocumentosJourney } from "./recorrido-usuario-fotos-y-documentos.mjs";
import { condicionesCalculosLineasDefinitions, condicionesCalculosLineasManualChecks, runCondicionesCalculosLineasJourney } from "./recorrido-usuario-condiciones-calculos-lineas.mjs";
import { cargarWebDefinitions, cargarWebManualChecks, runCargarWebJourney } from "./recorrido-usuario-cargar-web.mjs";
import { reglasYAprobacionDefinitions, reglasYAprobacionManualChecks, runReglasYAprobacionJourney } from "./recorrido-usuario-reglas-y-aprobacion.mjs";
import { bibliotecaDefinitions, bibliotecaManualChecks, runBibliotecaJourney } from "./recorrido-usuario-biblioteca.mjs";
import { reportesDefinitions, reportesManualChecks, runReportesJourney } from "./recorrido-usuario-reportes.mjs";
import { documentosDefinitions, documentosManualChecks, runDocumentosJourney } from "./recorrido-usuario-documentos.mjs";
import { mcpDefinitions, runMcpJourney } from "./recorrido-usuario-mcp.mjs";
import { outboxValidityDefinitions, runOutboxValidityJourney } from "./recorrido-usuario-outbox-vigencia.mjs";
import { exploracionDefinitions, exploracionManualChecks, runExploracionJourney } from "./recorrido-usuario-exploracion.mjs";
import { runAssistantJourney } from "./assistant-real-ui.mjs";
import { completeOperatorFactor } from "./platform-factor-real.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const widths = [1440, 390];
export function parseJourneyArguments(args) {
  assert.ok(args.every((argument) => ["--no-build", "--width=1440", "--width=390"].includes(argument) || argument.startsWith("--etapa=")), "Argumentos del recorrido no admitidos.");
  const selected = args.filter((argument) => argument.startsWith("--width="));
  assert.ok(selected.length <= 1, "El recorrido admite un solo ancho por argumento.");
  const stages = args.filter((argument) => argument.startsWith("--etapa=")).map((argument) => argument.slice("--etapa=".length));
  assert.ok(stages.length <= 1, "El recorrido admite una sola etapa.");
  assert.ok(stages.every((stage) => stageJourneyOf(stage)), `La etapa ${stages[0]} no tiene su recorrido propio: sumala a stageJourneys o corré el recorrido entero, sin --etapa.`);
  const parsed = { build: !args.includes("--no-build"), widths: selected.length ? [Number(selected[0].slice(8))] : [...widths] };
  return stages.length ? { ...parsed, stage: stages[0] } : parsed;
}
const viewport = (width) => ({ width, height: width === 390 ? 844 : 900 });
const escape = (value) => String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);

export function journeyDate(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export { safeDiagnostic };

export function journeyFailure(activeStep, errors) {
  // Assert y Playwright pueden incluir un OTP, fragmento o cuerpo HTTP en su mensaje.
  const detail = activeStep.startsWith("E8-") || activeStep.startsWith("E8B-")
    ? errors.map((error) => /^[A-Za-z]+$/.test(error.name) ? error.name : "Error").join("; ")
    : safeDiagnostic(errors.map((error) => error.message).join("; "));
  return `Falló ${activeStep}; ${detail}. Los pasos pendientes no cuentan como aprobados.`;
}

export function renderIndex(report) {
  const selectedWidths = report.widths ?? widths;
  const passed = report.steps.reduce((count, step) => count + step.results.filter((item) => item.status === "passed").length, 0);
  const total = report.steps.length * selectedWidths.length;
  const accepted = report.finished && report.cleanup === "apagado" && passed === total;
  const manual = report.manual ?? [];
  const sections = report.steps.map((step) => `<section id="paso-${escape(step.id)}"><h2>${escape(step.id)} · ${escape(step.title)}</h2><p><strong>Esperado:</strong> ${escape(step.expected)}</p>${step.controlled ? "<p>OTP controlado o canal privado de Testing. La recepción en WhatsApp real sigue pendiente.</p>" : ""}${step.guion ? `<p>Guion ${escape(step.guion)} · paso ${escape(step.paso)} · fuente ${escape(e8SourceRevision)}.</p>` : ""}<div class="pair">${selectedWidths.map((width) => {
    const result = step.results.find((item) => item.width === width) ?? { status: "pending", actual: "Pendiente" };
    return `<article><h3>${width} px · ${escape({ passed: "Pasó", failed: "Falló", pending: "Pendiente" }[result.status])}</h3><p><strong>Resultado:</strong> ${escape(result.actual ?? "Pendiente")}</p>${result.image ? `<a href="${escape(result.image)}"><img loading="lazy" src="${escape(result.image)}" alt="${escape(step.title)} a ${width} px"></a>` : ""}${result.extraImage ? `<p>La pestaña de Plataforma siguió abierta:</p><a href="${escape(result.extraImage)}"><img loading="lazy" src="${escape(result.extraImage)}" alt="Plataforma conservada a ${width} px"></a>` : ""}</article>`;
  }).join("")}</div></section>`).join("\n");
  const status = accepted ? (manual.length ? "Comprobaciones automatizadas aprobadas; recorrido manual pendiente" : "Recorrido aprobado") : "Recorrido pendiente o fallido";
  return `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Recorrido de usuario · ${escape(report.date)}</title><style>body{font:16px/1.5 system-ui;margin:0;background:#f4f5f6;color:#182026}header,main{max-width:1500px;margin:auto;padding:24px}section{background:white;padding:24px;margin:24px 0;border-radius:12px;border:1px solid #ccd3d8}.pair{display:grid;grid-template-columns:2fr 1fr;gap:24px}img{display:block;width:100%;height:auto;border:1px solid #ccd3d8}h2{margin-top:0}article{min-width:0}nav a{margin-right:12px}a{color:#194b78}@media(max-width:800px){.pair{grid-template-columns:1fr}header,main{padding:12px}}</style><header><h1>Recorrido de usuario · ${escape(report.stage ?? "Etapa 7")}</h1><p>${escape(report.date)} · ${status} · ${passed}/${total} comprobaciones</p><p>Entorno: ${escape(report.cleanup)}. Un contexto Chromium persistente, sesión antigua firmada antes de navegar, sin limpiar cookies. PostgreSQL y correo .eml aislados. Google: solo destino accounts.google.com.</p><nav>${report.steps.map((step) => `<a href="#paso-${escape(step.id)}">${escape(step.id)}</a>`).join(" ")}</nav></header><main>${sections}${manual.length ? `<section><h2>Para probar a mano</h2><ul>${manual.map((item) => `<li>Pendiente · ${escape(item)}</li>`).join("")}</ul></section>` : ""}</main></html>`;
}

export async function recordedStep({ result, action, capture, persist, diagnostic = () => "" }) {
  let failure;
  try { result.actual = await action(); result.status = "passed"; }
  catch (error) { failure = error; result.status = "failed"; result.actual = `No se cumplió la comprobación (${error.name}). ${diagnostic(error)}`; }
  try { result.image = await capture(); }
  catch (error) { result.status = "failed"; result.actual += ` Captura no disponible (${error.name}).`; failure ??= error; }
  await persist();
  if (failure) throw failure;
}

export async function withCleanup(work, cleanups) {
  const failures = [];
  let result;
  try { result = await work(); } catch (error) { failures.push(error); }
  for (const cleanup of cleanups) {
    try { await cleanup(); } catch (error) { failures.push(error); }
  }
  if (failures.length) throw new AggregateError(failures, "El recorrido o su apagado falló.");
  return result;
}

export async function waitCodeMessage(page, text) {
  const alert = page.getByRole("alert").filter({ hasText: text });
  await alert.waitFor();
  assert.equal((await alert.innerText()).split("\n")[0].trim(), text);
}

export async function signOutMobile(page) {
  const more = page.getByRole("navigation", { name: "Secciones" }).getByRole("link", { name: "Más", exact: true });
  const backToMore = page.getByRole("link", { name: "Volver a Más", exact: true });
  const backToCatalogs = page.getByRole("link", { name: "Volver a Catálogos", exact: true });
  await more.or(backToMore).or(backToCatalogs).first().waitFor();
  if (await more.isVisible()) await more.click();
  else if (await backToCatalogs.isVisible()) {
    await backToCatalogs.click();
    await more.click();
  } else await backToMore.click();
  // El aviso de lo último que se guardó tapa «Salir» hasta que se va.
  await waitForTransientNotices(page);
  await page.getByRole("button", { name: "Salir", exact: true }).click();
}

export { waitForTransientNotices };

export async function waitForPlatformHome(page) {
  const phone = page.viewportSize().width === 390;
  const route = phone ? "/plataforma/organizaciones" : "/plataforma";
  await page.waitForURL((url) => url.origin === baseUrl.origin && url.pathname === route);
  // Con el Asistente, la portada saluda; sin él, el título es «Inicio».
  const heading = page.getByRole("heading", { name: phone ? /^Organizaciones$/u : /^(?:Inicio|Buen día(?:, .+)?)$/u, level: 1 });
  const profile = phone ? page.getByRole("navigation", { name: "Secciones", exact: true }) : page.getByRole("button", { name: /, Plataforma$/ });
  if (!phone) {
    // El aviso modal deja fuera del árbol accesible tanto el título como la cuenta.
    const notice = assistantNotice(page);
    await heading.or(notice).first().waitFor();
    await profile.or(notice).first().waitFor();
    await acceptOpenAssistantNotice(page);
  }
  await heading.waitFor();
  await profile.waitFor();
}

/**
 * En la compu, Inicio puede mostrar el asistente. La primera vez, «Antes de tu primera consulta» es modal y deja fuera del
 * árbol accesible el menú del perfil. Se espera el menú o el aviso, se acepta el aviso y se espera el menú (B12-04 a 1440, 19/12).
 */
export async function profileMenuPastNotice(page, profile, onStage) {
  const menu = page.getByRole("button", { name: new RegExp(`, ${profile}$`) });
  const notice = assistantNotice(page);
  await menu.or(notice).first().waitFor();
  await acceptOpenAssistantNotice(page, onStage);
  await menu.waitFor();
  return menu;
}

export async function platformAssistantLimitation(response) {
  assert.equal(response.ok(), true, "State del asistente debe responder sin stubs antes del recorrido E8b.");
  return "State del asistente está disponible; los seis guiones E8b se verifican después del núcleo.";
}

const definitions = [
  ["01", "1 · Persona sin cuenta", "Desde la portada, Ingresá rechaza el correo desconocido y ofrece Crear mi cuenta sin enviar código."],
  ["02", "1 · Registro desde el ingreso", "El correo viene escrito; aceptar términos y verificar el .eml lleva al inicio Personal."],
  ["03", "2 · Cuenta existente en registro", "Crear mi cuenta con el mismo correo informa que ya existe y ofrece Ingresar con el correo conservado."],
  ["04", "2 · Ingreso por código", "El código del pickup lleva al inicio Personal."],
  ["05", "2 · Salir y volver a ingresar", "La salida por UI vuelve a la portada y otro código permite entrar en el mismo contexto."],
  ["06", "3 · Google en registro de persona", "Sin escribir correo, Registrarte con Google inicia OAuth real hacia accounts.google.com."],
  ["07", "3 · Google en registro de empresa", "Sin escribir correo, Seguir con Google inicia OAuth real hacia accounts.google.com."],
  ["08", "4 · Registrar una empresa", "Un correo nuevo verifica su .eml, crea organización y primera empresa, y entra a /org."],
  ["09", "4 · Persona sin empresa", "Ingresá como empresa con la cuenta personal muestra que no está en ninguna empresa y ofrece una salida."],
  ["10", "4 · Cuenta con empresa", "Ingresá como empresa lleva a la organización propia y conserva el acceso tras recargar."],
  ["11", "5 · Ingreso del operador", "El operador ingresa por código a Plataforma."],
  ["12", "5 · Operador y persona conviven", "Otra pestaña muestra el ingreso, permite entrar a otra persona y Plataforma sigue abierta tras F5."],
  ["13", "5 · Operador en puerta personal", "Antes del código no revela Plataforma; después muestra la pantalla privada y Salir conserva Plataforma."],
  ["14", "6 · Guardar nombre y apellido", "Mi cuenta guarda las dos partes y F5 conserva el nombre completo."],
  ["15", "6 · Agregar correo", "Solo se envía un código al correo nuevo; verificarlo lo agrega a Cómo entrás."],
  ["16", "6 · Cambiar principal", "Hacer principal confirma y guarda sin pedir ni enviar otro código."],
  ["17", "6 · Quitar correo", "Quitar confirma sin código y conserva el otro método como principal."],
  ["18", "6 · Correo de otra cuenta", "Agregar un correo verificado ajeno informa que ya está asociado, sin enviar código."],
  ["19", "7 · Recuperación sin cuenta", "Recuperar mi cuenta informa que el correo anterior no tiene cuenta."],
  ["20", "7 · Recuperación con correo ocupado", "Un correo nuevo que es de otra cuenta se rechaza con explicación concreta."],
  ["21", "8 · Correo mal escrito", "El ingreso pide un correo electrónico válido y conserva una acción para corregirlo."],
  ["22", "8 · Código equivocado", "El código incorrecto informa El código no es válido y permite verificar o pedir otro."],
  ["23", "8 · Otro código antes de tiempo", "Otra solicitud inmediata respeta el cooldown e informa Esperá un momento antes de pedir otro código."],
  ["24", "8 · Código vencido", "Un desafío real vencido informa El código venció. Pedí uno nuevo, con salida para reenviar."],
  ["25", "E7 · Empresa publica su página", "El Dueño guarda y publica por UI su página con el interruptor de publicación."],
  ["26", "E7 · Portada con la empresa", "La publicación aparece en Empresas en ArquitecturaBase."],
  ["27", "E7 · Directorio y búsqueda", "Ver todas las empresas abre /empresas y el buscador encuentra la publicación."],
  ["28", "E7 · Tarjeta y subdominio", "La tarjeta abre la publicación en su subdominio y muestra Ingresá para continuar."],
  ["29", "E7 · Persona vuelve con su menú", "Ingresar desde la publicación vuelve al mismo subdominio con el menú; F5 conserva la sesión."],
  ["30", "E7 · Página sin publicar", "Al despublicar por UI, ese mismo subdominio dice Esta página no está disponible."],
];

// El recorrido de una sola etapa (--etapa=<clave>), el de su verificación: prepara lo mínimo que sus pasos necesitan (la Dueña
// con su organización y el operador en Plataforma), sin contarlo como pasos, y corre solo los de esa etapa. El recorrido entero,
// sin --etapa, corre una vez, en la prueba integral del cierre del bloque (pedido del usuario del 2026-11-28: el entero, a 1440
// y a 390 y repetido después de los arreglos, se llevaba más de dos horas de cada verificación). Una etapa con su recorrido
// suma acá su clave, y lo que sus pasos necesiten antes, si es más que la Dueña y el operador.
export const stageJourneys = Object.freeze([
  brandJourney,
  usersJourney,
  accessJourney,
  jobsJourney,
  menuWhatsAppJourney,
  photosWhatsAppJourney,
  // Solo la transición que comparte las dos pestañas del Asistente con E11-01. El resto de E11 sigue en 11-whatsapp.
  Object.freeze({ claves: Object.freeze(["8b-11-accesos"]), title: "8b y 11 · Volver a Empresa tras consultar el Asistente",
    definitions: [e11Definitions[0]], manual: e11ManualChecks,
    run: async (ctx) => {
      await runAssistantJourney({ page: ctx.page, platformPage: ctx.platformPage, width: ctx.width, env: ctx.env, base: ctx.base,
        businessEmail: ctx.owner, operatorEmail: ctx.operator, organizationName: ctx.organization, signOut: ctx.signOut,
        record: ctx.record, crossOnly: true });
      await runE11Journey({ ...ctx, loginBusiness: () => ctx.login(ctx.owner, "business"), activationOnly: true });
    } }),
  Object.freeze({ claves: Object.freeze(["11-whatsapp"]), title: "11 · Atención por WhatsApp",
    definitions: e11Definitions, manual: e11ManualChecks,
    run: (ctx) => runE11Journey({ ...ctx, loginBusiness: () => ctx.login(ctx.owner, "business") }) }),
  Object.freeze({ claves: Object.freeze(["9-plataforma"]), title: "9 · Segundo factor y configuración de Plataforma",
    definitions: e9Definitions, manual: e9ManualChecks,
    run: (ctx) => runE9Journey({ ...ctx, awaitPlatformHome: waitForPlatformHome }) }),
  Object.freeze({ claves: Object.freeze(["12-catalogos", "13-campos"]), title: "12 · Catálogos y 13 · Campos de los catálogos",
    definitions: formsDefinitions, manual: formsManualChecks, run: runFormsJourney }),
  // La E14 necesita, además, el control de WhatsApp del entorno (`env`) para el número y el cliente de prueba.
  Object.freeze({ claves: Object.freeze(["14-formularios"]), title: "14 · Formularios",
    definitions: formulariosDefinitions, manual: formulariosManualChecks, run: runFormulariosJourney }),
  // La E15 también: su número y su cliente, que escribe con su nombre en el perfil (la orden `forms` del entorno). Arma su
  // propio catálogo y su formulario, así corre sola o detrás de la E14.
  Object.freeze({ claves: Object.freeze(["15-respuestas"]), title: "15 · Respuestas",
    definitions: respuestasDefinitions, manual: respuestasManualChecks, run: runRespuestasJourney }),
  // La E16 también, y el correo aislado: invita a Juan y a Ana. Arma sus catálogos, su dato y su formulario, así corre sola o
  // detrás de la E15.
  Object.freeze({ claves: Object.freeze(["16-datos-de-las-personas"]), title: "16 · Datos de las personas y filtros",
    definitions: datosPersonasDefinitions, manual: datosPersonasManualChecks, run: runDatosPersonasJourney }),
  // La E17 también: su número y su cliente, que recibe el formulario antes de la baja y lo responde. Arma sus formularios y su
  // catálogo, así corre sola o detrás de la E16.
  Object.freeze({ claves: Object.freeze(["17-ciclo-de-vida"]), title: "17 · Ciclo de vida y copiar",
    definitions: cicloDeVidaDefinitions, manual: cicloDeVidaManualChecks, run: runCicloDeVidaJourney }),
  Object.freeze({ claves: Object.freeze(["18-fotos-y-documentos"]), title: "18 · Fotos y documentos",
    definitions: fotosYDocumentosDefinitions, manual: fotosYDocumentosManualChecks, run: runFotosYDocumentosJourney }),
  Object.freeze({ claves: Object.freeze(["19-condiciones-calculos-y-lineas"]), title: "19 · Condiciones, cálculos y líneas",
    definitions: condicionesCalculosLineasDefinitions, manual: condicionesCalculosLineasManualChecks, run: runCondicionesCalculosLineasJourney }),
  Object.freeze({ claves: Object.freeze(["20-cargar-desde-la-web"]), title: "20 · Cargar desde la web",
    definitions: cargarWebDefinitions, manual: cargarWebManualChecks, run: runCargarWebJourney }),
  Object.freeze({ claves: Object.freeze(["21-reglas-y-aprobacion"]), title: "21 · Reglas y aprobación",
    definitions: reglasYAprobacionDefinitions, manual: reglasYAprobacionManualChecks, run: runReglasYAprobacionJourney }),
  Object.freeze({ claves: Object.freeze(["22-biblioteca"]), title: "22 · Biblioteca",
    definitions: bibliotecaDefinitions, manual: bibliotecaManualChecks, run: runBibliotecaJourney }),
  Object.freeze({ claves: Object.freeze(["23-asistente"]), title: "23 · Los casos del asistente",
    definitions: casosAsistenteDefinitions, manual: casosAsistenteManualChecks, run: runCasosAsistenteJourney }),
  Object.freeze({ claves: Object.freeze(["24-varios-asistentes"]), title: "24 · Varios asistentes",
    definitions: variosAsistentesDefinitions, manual: variosAsistentesManualChecks, run: runVariosAsistentesJourney }),
  Object.freeze({ claves: Object.freeze(["23-24-asistentes"]), title: "23 y 24 · Del asistente principal a los equipos",
    definitions: [...casosAsistenteDefinitions, ...variosAsistentesDefinitions],
    manual: [...casosAsistenteManualChecks, ...variosAsistentesManualChecks], run: runAssistantSequence }),
  // Los reportes del asistente (KAN-335) también: su número y su cliente, que escribe para que haya un chat que contar, y las
  // órdenes del asistente del preparador. Prende WhatsApp por su cuenta, así corre sola o detrás de la E17.
  Object.freeze({ claves: Object.freeze(["catalogo-y-reportes"]), title: "Catálogo de capacidades y reportes",
    definitions: reportesDefinitions, manual: reportesManualChecks, run: runReportesJourney }),
  Object.freeze({ claves: Object.freeze(["25-documentos"]), title: "25 · Documentos y propuestas",
    definitions: documentosDefinitions, manual: documentosManualChecks, run: runDocumentosJourney }),
  Object.freeze({ claves: Object.freeze(["mcp"]), title: "Integraciones MCP",
    definitions: mcpDefinitions, manual: [], run: runMcpJourney }),
  Object.freeze({ claves: Object.freeze(["outbox-vigencia"]), title: "Vigencias de la cola de salida",
    definitions: outboxValidityDefinitions, manual: [], run: runOutboxValidityJourney }),
  // Pruebas de tester de la integral (KAN-274): casos que deberían fallar bien, sin cortar en el primer defecto.
  Object.freeze({ claves: Object.freeze(["exploracion"]), title: "Pruebas de tester E12–E25",
    definitions: exploracionDefinitions, manual: exploracionManualChecks, run: runExploracionJourney }),
]);
export function stageJourneyOf(clave) {
  return stageJourneys.find((journey) => journey.claves.includes(clave)) ?? null;
}

async function runAssistantSequence(ctx) {
  const e23Primary = await runCasosAsistenteJourney(ctx);
  await runVariosAsistentesJourney({ ...ctx, e23Primary });
}

async function runWidth({ width, context, env, record, output, signal, journey = null, isolatedSession = false }) {
  const page = await context.newPage();
  await page.setViewportSize(viewport(width));
  page.setDefaultTimeout(30_000);
  page.setDefaultNavigationTimeout(60_000);
  const email = `e2e-recorrido-persona-${randomUUID()}@example.test`;
  const businessEmail = `e2e-recorrido-empresa-${randomUUID()}@example.test`;
  const operator = width === 1440 ? "e2e-a3-operator@example.test" : "e2e-a1-operator@example.test";
  const organization = `Recorrido ${width} ${randomUUID().slice(0, 8)}`;
  const slug = `recorrido-${width}-${randomUUID().slice(0, 8)}`;
  const siteName = `Empresa del recorrido ${width}`;
  const site = new URL(baseUrl); site.hostname = `${slug}.${baseUrl.hostname}`;
  let platformPage;
  let platformAssistantResponse;
  let added;
  let validCode;
  let lastHttp = "";
  let lastAction = "";
  const browserErrors = [];
  const connection = [];
  const observe = (target) => {
    target.on("websocket", (socket) => socket.on("framereceived", ({ payload }) => {
      try {
        const event = JSON.parse(String(payload));
        if (event.type === "full-reload") browserErrors.push(`Vite recargó: ${safeDiagnostic(event.triggeredBy ?? event.path ?? "sin ruta")}`);
      } catch { /* Solo interesa la recarga del servidor de desarrollo. */ }
    }));
    const error = (message) => { browserErrors.push(safeDiagnostic(message)); if (browserErrors.length > 5) browserErrors.shift(); };
    target.on("pageerror", (caught) => { error(caught.message); });
    target.on("console", (message) => { if (message.type() === "error") error(message.text()); });
    target.on("response", async (response) => {
    const url = new URL(response.url());
    if (target === platformPage && url.pathname === "/api/platform/assistant" && response.request().method() === "GET") platformAssistantResponse = response;
    if (url.pathname.startsWith("/connect/") || url.pathname === "/" || response.status() >= 400) {
      connection.push(`${response.request().method()} ${url.pathname} HTTP ${response.status()}`);
      if (connection.length > 10) connection.shift();
    }
    if (!url.pathname.startsWith("/api/")) return;
    let code = "";
    if (!response.ok()) {
      try { const problem = await response.json(); if (/^[A-Za-z0-9.]+$/.test(problem.code)) code = ` ${problem.code}`; } catch { /* Sin body JSON. */ }
    }
    lastHttp = `${response.request().method()} ${url.pathname} HTTP ${response.status()}${code}`;
    });
  };
  observe(page);
  let checkingPlatform = false;
  const stepPage = (id) => (id === "11" || checkingPlatform) && platformPage ? platformPage : page;
  const step = (id, action) => record(id, width, () => stepPage(id), action, (error) => `Ruta ${new URL(stepPage(id).url()).pathname}; ${lastAction}; ${lastHttp}; ${browserErrors.join("; ")}; ${connection.join(", ")}; ${safeDiagnostic(error.message)}`);
  const visibleText = (text) => page.getByText(text, { exact: true }).filter({ visible: true }).first().waitFor();
  const heading = (text, target = page) => target.getByRole("heading", { name: text, exact: true }).waitFor();
  const responseFor = (target, route, method) => target.waitForResponse((response) => new URL(response.url()).pathname === route && response.request().method() === method);
  const clickResponse = async (target, locator, route, method = "POST") => {
    await locator.click({ trial: true, timeout: 120_000 });
    const response = responseFor(target, route, method);
    await locator.click({ timeout: 120_000 });
    return response;
  };
  const awaitApp = async (target, profile = "Personal", route = "/") => {
    await target.waitForURL((url) => url.origin === baseUrl.origin && url.pathname === route);
    if (width === 390) await target.getByRole("navigation", { name: "Secciones", exact: true }).waitFor();
    else await profileMenuPastNotice(target, profile);
  };
  const signOut = async (target = page, profile = "Personal") => {
    lastAction = `abrir salida de ${profile}`;
    if (await target.getByRole("button", { name: "Salir", exact: true }).isVisible()) {
      await target.getByRole("button", { name: "Salir", exact: true }).click();
    } else if (await target.getByRole("button", { name: "Tu cuenta", exact: true }).isVisible()) {
      await target.getByRole("button", { name: "Tu cuenta", exact: true }).click();
      await target.getByRole("button", { name: /^Salir/ }).click();
    } else if ((await target.viewportSize()).width === 390) {
      await signOutMobile(target);
    } else {
      lastAction = `abrir menú ${profile}`;
      const menu = await profileMenuPastNotice(target, profile, (stage) => console.info("Salida de escritorio:", stage));
      await menu.press("Enter");
      lastAction = "elegir Salir";
      await target.getByRole("menuitem", { name: /^Salir/ }).press("Enter");
    }
    lastAction = "esperar portada tras Salir";
    await target.waitForURL((url) => url.pathname === "/");
    if (new URL(target.url()).origin === baseUrl.origin) await target.getByRole("link", { name: "Ingresá", exact: true }).filter({ visible: true }).first().waitFor();
    else await target.getByRole("button", { name: "Ingresá para continuar", exact: true }).waitFor();
  };
  const send = async (target, route = "/api/auth/login-code", button = "Enviar código") => {
    for (let attempt = 0; attempt < 5; attempt++) {
      const response = await clickResponse(target, target.getByRole("button", { name: button, exact: true }), route);
      if (response.ok()) return;
      const problem = await response.json();
      assert.equal(response.status(), 429);
      assert.equal(typeof problem.retryAfter, "number");
      console.info(`  ${width}: espera cooldown real ${problem.retryAfter}s`);
      await delay((problem.retryAfter + 1) * 1000, undefined, { signal });
    }
    throw new Error("El envío sigue limitado después de cinco cooldowns.");
  };
  const requestCode = async (target, destination) => {
    await target.getByRole("textbox", { name: "Correo electrónico", exact: true }).fill(destination);
    const before = new Set(await env.files());
    await send(target);
    await heading("Revisá tu correo", target);
    return env.code(destination, before);
  };
  const verify = async (target, code, route = "/api/auth/login-code/verify", button = "Verificar") => {
    await fillOtp(target, code);
    return clickResponse(target, target.getByRole("button", { name: button, exact: true }), route);
  };
  const login = async (destination, access = "consumer", target = page) => {
    await target.goto(new URL(access === "business" ? "/login/empresa" : access === "platform" ? "/plataforma" : "/login", baseUrl).href);
    const response = await verify(target, await requestCode(target, destination));
    assert.equal(response.status(), 200);
    if (access === "platform") {
      await completeOperatorFactor(target, destination);
      return waitForPlatformHome(target);
    }
    await awaitApp(target, access === "business" ? organization : "Personal", access === "business" ? "/org" : "/");
  };
  const openAccount = async () => {
    if (width === 390) {
      await page.getByRole("navigation", { name: "Secciones" }).getByRole("link", { name: "Más", exact: true }).click();
      await page.getByRole("link", { name: "Mi cuenta", exact: true }).click();
    } else {
      await page.getByRole("button", { name: /, Personal$/ }).click();
      await page.getByRole("menuitem", { name: "Mi cuenta", exact: true }).click();
    }
    await heading("Mi cuenta");
    await page.getByRole("button", { name: /^Agregar correo(?: o teléfono)?$/ }).waitFor();
  };
  const addEmail = async () => {
    await page.getByRole("button", { name: /^Agregar correo(?: o teléfono)?$/ }).click();
    const dialog = page.getByRole("dialog");
    const channel = dialog.getByRole("button", { name: "Correo", exact: true });
    if (await channel.isVisible()) await channel.click();
    return dialog;
  };
  const confirmMethod = async (destination, action) => {
    const before = new Set(await env.files());
    await page.getByRole("button", { name: `Acciones de ${destination}`, exact: true }).click();
    await page.getByRole("menuitem", { name: action, exact: true }).click();
    const dialog = page.getByRole("dialog");
    assert.equal(await dialog.getByRole("group", { name: "Código" }).count(), 0);
    const response = page.waitForResponse((item) => /\/api\/me\/login-methods\/[^/]+(?:\/primary)?$/.test(new URL(item.url()).pathname) && item.request().method() === (action === "Quitar" ? "DELETE" : "PUT"));
    await dialog.getByRole("button", { name: action, exact: true }).click();
    assert.equal((await response).status(), 204);
    await dialog.waitFor({ state: "hidden" });
    for (const destinationEmail of [email, added]) assert.equal((await env.messages(destinationEmail, before)).filter((item) => pickupCode(item.body)).length, 0);
  };

  const registerBusiness = async () => {
    await page.goto(new URL("/registro/empresa", baseUrl).href);
    await page.getByRole("textbox", { name: "Tu correo electrónico" }).fill(businessEmail);
    await page.getByRole("checkbox", { name: /Acepto los Términos/ }).check();
    const before = new Set(await env.files());
    await send(page, "/api/auth/business-signup/code", "Continuar");
    assert.equal((await verify(page, await env.code(businessEmail, before), "/api/auth/business-signup/verify")).status(), 204);
    await heading("Tu organización");
    await page.getByRole("textbox", { name: "Nombre de la organización" }).fill(organization);
    await page.getByRole("textbox", { name: /Dirección de tu página/ }).fill(slug);
    await page.getByRole("textbox", { name: "Primera empresa" }).fill(`${organization} Centro`);
    await visibleText("Disponible");
    assert.equal((await clickResponse(page, page.getByRole("button", { name: "Crear organización", exact: true }), "/api/auth/business-signup")).status(), 200);
    await heading(`${organization} está lista`);
    await page.getByRole("button", { name: `Entrar a ${organization}`, exact: true }).click();
    await awaitApp(page, organization, "/org");
  };
  const openPlatform = async () => {
    platformPage = await context.newPage(); await platformPage.setViewportSize(viewport(width)); observe(platformPage);
    await login(operator, "platform", platformPage);
    await waitForPlatformHome(platformPage);
  };

  if (journey) {
    // Solo los pasos de una etapa: antes, sin contarlo como pasos, la Dueña con su organización (como el paso 08) y el
    // operador en Plataforma (como el 11). Los pasos de la etapa arrancan y terminan con la Dueña afuera.
    await registerBusiness();
    await signOut(page, organization);
    await openPlatform();
    await journey.run({ page, platformPage, width, env, base: baseUrl, record, signOut, awaitApp, login, requestCode, verify,
      owner: businessEmail, organization, operator, signal, isolatedSession });
    if (!isolatedSession) {
      await platformPage.setViewportSize(viewport(1440)); await signOut(platformPage, "Plataforma");
    }
    await platformPage.close(); await page.close();
    return;
  }

  await step("01", async () => {
    await page.goto(baseUrl.href);
    await page.getByRole("link", { name: "Ingresá", exact: true }).filter({ visible: true }).first().click();
    await page.getByRole("textbox", { name: "Correo electrónico", exact: true }).fill(email);
    const before = new Set(await env.files());
    assert.equal((await clickResponse(page, page.getByRole("button", { name: "Enviar código", exact: true }), "/api/auth/login-code")).status(), 400);
    await visibleText("No hay una cuenta con ese correo.");
    await page.getByRole("link", { name: "Crear mi cuenta", exact: true }).waitFor();
    assert.equal((await env.messages(email, before)).length, 0);
    assert.equal((await context.cookies(baseUrl.href)).some((cookie) => cookie.name === ".AspNetCore.Identity.Application"), false);
    return "Informó que no hay cuenta, ofreció Crear mi cuenta y descartó el legado público sin enviar correo.";
  });
  await step("02", async () => {
    await page.getByRole("link", { name: "Crear mi cuenta", exact: true }).press("Enter");
    await heading("Creá tu cuenta");
    assert.equal(await page.getByRole("textbox", { name: "Correo electrónico" }).inputValue(), email);
    await page.getByRole("checkbox", { name: /Acepto los Términos/ }).check();
    const before = new Set(await env.files());
    await send(page, "/api/auth/signup", "Crear cuenta");
    assert.equal((await verify(page, await env.code(email, before), "/api/auth/signup/verify", "Verificar y crear la cuenta")).status(), 204);
    await awaitApp(page);
    return "Conservó el correo, creó la cuenta con el código del pickup y llegó a Personal.";
  });
  await step("03", async () => {
    await signOut();
    await page.goto(new URL("/registro", baseUrl).href);
    await page.getByRole("textbox", { name: "Correo electrónico" }).fill(email);
    await page.getByRole("checkbox", { name: /Acepto los Términos/ }).check();
    await clickResponse(page, page.getByRole("button", { name: "Crear cuenta", exact: true }), "/api/auth/signup");
    await visibleText("Ya tenés una cuenta con ese correo.");
    await page.getByRole("link", { name: "Ingresar", exact: true }).waitFor();
    return "Mostró cuenta existente y el enlace Ingresar.";
  });
  await step("04", async () => {
    await page.getByRole("link", { name: "Ingresar", exact: true }).click();
    await page.getByRole("textbox", { name: "Correo electrónico" }).waitFor();
    assert.equal(await page.getByRole("textbox", { name: "Correo electrónico" }).inputValue(), email);
    assert.equal((await verify(page, await requestCode(page, email))).status(), 200);
    await awaitApp(page);
    return "El enlace conservó el correo y el código llevó al inicio Personal.";
  });
  await step("05", async () => { await signOut(); await login(email); return "Salió por UI y volvió a Personal con otro código, conservando el contexto."; });
  await signOut();
  for (const [id, route, label] of [["06", "/registro", "Registrarte con Google"], ["07", "/registro/empresa", "Seguir con Google"]]) {
    await step(id, async () => {
      await page.goto(new URL(route, baseUrl).href);
      await page.getByRole("checkbox", { name: /Acepto los Términos/ }).check();
      // Se comprueba el 302 de la API y la navegación sin enviar la solicitud al proveedor.
      if (process.env.MT_LOCAL_ONLY === "1") {
        await page.route("https://accounts.google.com/**", (route) => route.fulfill({
          contentType: "text/html", body: "<p>Destino de Google interceptado localmente.</p>",
        }), { times: 1 });
      }
      const challenge = responseFor(page, "/api/auth/external/google", "POST");
      const navigation = page.waitForURL((url) => url.hostname === "accounts.google.com", { waitUntil: "commit" });
      await page.getByRole("button", { name: label, exact: true }).click();
      assert.equal((await challenge).status(), 302);
      await navigation;
      assert.equal(new URL(page.url()).hostname, "accounts.google.com");
      return "Sin completar correo, el desafío OAuth real navegó a accounts.google.com. No se ingresó al proveedor.";
    });
  }
  await step("08", async () => {
    await registerBusiness();
    return "Creó organización y primera empresa desde la pantalla y entró como Dueño a /org.";
  });
  await step("09", async () => {
    await signOut(page, organization);
    await page.goto(new URL("/login/empresa", baseUrl).href);
    const result = await verify(page, await requestCode(page, email));
    assert.equal(result.status(), 403);
    await heading("Tu cuenta no está en ninguna empresa todavía");
    await page.getByRole("link", { name: "Ingresá como persona", exact: true }).waitFor();
    return "Mostró Sin empresa con explicación y enlace para entrar como persona.";
  });
  await step("10", async () => {
    await login(businessEmail, "business");
    await page.reload(); await awaitApp(page, organization, "/org");
    return "Entró a la organización propia y F5 conservó el acceso empresa.";
  });
  await signOut(page, organization);
  await step("11", async () => {
    await openPlatform();
    if (width === 390) return "El operador ingresó a Organizaciones en /plataforma/organizaciones con su barra privada; el inicio móvil no abre el asistente de E8b.";
    const assistantState = platformAssistantResponse ?? await responseFor(platformPage, "/api/platform/assistant", "GET");
    const limitation = await platformAssistantLimitation(assistantState);
    return `El operador ingresó a Inicio en /plataforma con el código de su .eml; la captura muestra su pestaña. ${limitation}`;
  });
  await step("12", async () => {
    await page.goto(baseUrl.href);
    await page.getByRole("link", { name: "Ingresá", exact: true }).filter({ visible: true }).first().click();
    await page.getByRole("textbox", { name: "Correo electrónico" }).waitFor();
    assert.equal(await page.getByRole("heading", { name: /Esta cuenta es de un operador/ }).count(), 0);
    assert.equal((await verify(page, await requestCode(page, email))).status(), 200);
    await awaitApp(page);
    checkingPlatform = true;
    await platformPage.reload(); await waitForPlatformHome(platformPage);
    await platformPage.screenshot({ path: path.join(output, `12-plataforma-${width}.png`), fullPage: true, animations: "disabled" });
    checkingPlatform = false;
    return "La segunda pestaña ingresó a Personal; Plataforma siguió abierta tras F5, sin nuevo código.";
  });
  await step("13", async () => {
    await signOut();
    await page.goto(new URL("/login", baseUrl).href);
    const code = await requestCode(page, operator);
    assert.equal(await page.getByRole("heading", { name: /Esta cuenta es de un operador/ }).count(), 0);
    const response = await verify(page, code);
    assert.equal(response.status(), 403);
    assert.equal((await response.json()).code, "Tenancy.Access.PlatformOnly");
    await heading("Esta cuenta es de un operador: solo entra a Plataforma");
    await page.getByRole("link", { name: "Ir a Plataforma", exact: true }).waitFor();
    return "Pidió el código sin revelar Plataforma y después mostró el estado privado con Ir a Plataforma y Salir.";
  });
  await signOut(); await platformPage.reload(); await waitForPlatformHome(platformPage);
  await step("14", async () => {
    await login(email); await openAccount();
    await page.getByRole("textbox", { name: "Nombre", exact: true }).fill("Alex");
    await page.getByRole("textbox", { name: "Apellido", exact: true }).fill("Recorrido");
    assert.equal((await clickResponse(page, page.getByRole("button", { name: "Guardar cambios", exact: true }), "/api/me", "PUT")).status(), 200);
    await page.reload(); await heading("Mi cuenta");
    assert.equal(await page.getByRole("textbox", { name: "Nombre", exact: true }).inputValue(), "Alex");
    assert.equal(await page.getByRole("textbox", { name: "Apellido", exact: true }).inputValue(), "Recorrido");
    return "Guardó Alex Recorrido; F5 conservó nombre y apellido.";
  });
  await step("15", async () => {
    added = `e2e-recorrido-agregado-${randomUUID()}@example.test`;
    const dialog = await addEmail();
    await dialog.getByRole("textbox", { name: "Correo", exact: true }).fill(added);
    const before = new Set(await env.files());
    assert.equal((await clickResponse(page, dialog.getByRole("button", { name: "Enviar código", exact: true }), "/api/me/login-methods")).status(), 202);
    const code = await env.code(added, before);
    assert.equal((await env.messages(email, before)).filter((item) => pickupCode(item.body)).length, 0);
    await fillOtp(page, code);
    const verified = page.waitForResponse((item) => /\/api\/me\/login-methods\/[^/]+\/verify$/.test(new URL(item.url()).pathname) && item.request().method() === "POST");
    await dialog.getByRole("button", { name: "Verificar", exact: true }).click();
    assert.equal((await verified).status(), 204);
    await dialog.waitFor({ state: "hidden" }); await visibleText(added);
    return "Agregó y verificó el correo con un solo código dirigido al método nuevo; el original no recibió OTP.";
  });
  await step("16", async () => {
    await confirmMethod(added, "Hacer principal");
    await page.getByRole("listitem").filter({ has: page.getByText(added, { exact: true }) }).getByText("Principal", { exact: true }).waitFor();
    return "El correo nuevo quedó principal sin pedir ni enviar código.";
  });
  await step("17", async () => {
    await confirmMethod(added, "Quitar");
    await page.getByText(added, { exact: true }).first().waitFor({ state: "detached" });
    await page.getByRole("listitem").filter({ has: page.getByText(email, { exact: true }) }).getByText("Principal", { exact: true }).waitFor();
    return "Quitó el correo sin código y el original volvió a quedar principal.";
  });
  await step("18", async () => {
    const dialog = await addEmail();
    await dialog.getByRole("textbox", { name: "Correo", exact: true }).fill(businessEmail);
    const before = new Set(await env.files());
    await clickResponse(page, dialog.getByRole("button", { name: "Enviar código", exact: true }), "/api/me/login-methods");
    await dialog.getByText("Ese correo ya está asociado a otra cuenta.", { exact: true }).waitFor();
    assert.equal((await env.messages(businessEmail, before)).filter((item) => pickupCode(item.body)).length, 0);
    return "El diálogo explicó que el correo es de otra cuenta y no envió código.";
  });
  await step("19", async () => {
    await page.getByRole("dialog").getByRole("button", { name: "Cancelar", exact: true }).click(); await signOut();
    await page.goto(new URL("/recuperar", baseUrl).href);
    await page.getByRole("textbox", { name: "Correo electrónico", exact: true }).fill(`e2e-inexistente-${randomUUID()}@example.test`);
    await page.getByRole("button", { name: "Seguir", exact: true }).click();
    await visibleText("No hay una cuenta con ese correo.");
    return "La recuperación informó que no hay cuenta con ese correo.";
  });
  await step("20", async () => {
    await page.getByRole("textbox", { name: "Correo electrónico", exact: true }).fill(email);
    await page.getByRole("button", { name: "Seguir", exact: true }).click();
    await page.getByRole("textbox", { name: "Correo electrónico nuevo", exact: true }).fill(businessEmail);
    const response = await clickResponse(page, page.getByRole("button", { name: "Enviar código", exact: true }), "/api/account-recovery/code");
    await expectRecoveryEmailInUse(page, response);
    return "La recuperación rechazó el correo nuevo ocupado con HTTP 400 Platform.AccountRecovery.MethodInUse, el mensaje del servicio asociado al campo y sin avanzar al código.";
  });
  await step("21", async () => {
    await page.goto(new URL("/login", baseUrl).href);
    await page.getByRole("textbox", { name: "Correo electrónico" }).fill("correo-mal-escrito");
    await page.getByRole("button", { name: "Enviar código", exact: true }).click();
    await visibleText("Ingresá un correo electrónico válido.");
    return "Mostró la validación de correo y conservó el formulario para corregirlo.";
  });
  await step("22", async () => {
    // La cuenta personal ya recorrió múltiples ingresos. La empresa propia permite comprobar
    // la espera entre códigos sin que la cuota de quince minutos tape ese error concreto.
    await page.goto(new URL("/login/empresa", baseUrl).href);
    validCode = await requestCode(page, businessEmail);
    const wrong = validCode === "000000" ? "111111" : "000000";
    const response = await verify(page, wrong);
    assert.equal(response.status(), 400);
    const problem = await response.json();
    assert.equal(problem.code, "Auth.LoginCode.Invalid");
    assert.equal(problem.attemptsLeft, 4);
    await waitCodeMessage(page, "El código no es válido.");
    await visibleText("Te quedan 4 intentos.");
    assert.equal(await page.getByRole("button", { name: "Verificar", exact: true }).isEnabled(), true);
    assert.equal(await page.getByRole("heading", { name: "No pudimos iniciar tu sesión", exact: true }).count(), 0);
    return "Explicó que el código no es válido y conservó la pantalla para corregir o reenviar.";
  });
  await step("23", async () => {
    await page.goto(new URL("/login/empresa", baseUrl).href);
    await page.getByRole("textbox", { name: "Correo electrónico" }).fill(businessEmail);
    const response = await clickResponse(page, page.getByRole("button", { name: "Enviar código", exact: true }), "/api/auth/login-code");
    assert.equal(response.status(), 429);
    assert.equal((await response.json()).code, "Auth.LoginCode.ResendTooSoon");
    await waitCodeMessage(page, "Esperá un momento antes de pedir otro código.");
    return "La solicitud inmediata respondió 429 y mostró Esperá un momento antes de pedir otro código.";
  });
  await step("24", async () => {
    validCode = await requestCode(page, businessEmail);
    assert.equal((await env.command("login-code", { kind: "expire", email: businessEmail })).expired, true);
    const response = await verify(page, validCode);
    assert.equal(response.status(), 400);
    assert.equal((await response.json()).code, "Auth.LoginCode.Expired");
    await waitCodeMessage(page, "El código venció. Pedí uno nuevo.");
    await page.getByRole("button", { name: /Reenviar/ }).waitFor();
    return "La API rechazó el desafío real vencido y la pantalla ofreció pedir uno nuevo.";
  });
  const publication = async (publish) => {
    const response = page.waitForResponse((item) => new URL(item.url()).pathname === `/api/organization/public-page/${publish ? "publish" : "unpublish"}` && item.request().method() === "POST");
    await page.getByRole("switch", { name: `Visible en ${slug}.localtest.me:5174`, exact: true }).click();
    if (!publish) await page.getByRole("dialog").getByRole("button", { name: "Despublicar", exact: true }).click();
    assert.equal((await response).status(), 200);
    const control = page.getByRole("switch", { name: `Visible en ${slug}.localtest.me:5174`, exact: true });
    await page.waitForFunction((checked) => [...document.querySelectorAll('[role="switch"]')].some((item) => item.getAttribute("aria-checked") === String(checked)), publish);
    assert.equal(await control.isChecked(), publish);
  };
  await step("25", async () => {
    await login(businessEmail, "business");
    await page.goto(new URL("/org/pagina", baseUrl).href);
    await page.getByRole("textbox", { name: "Nombre de la página", exact: true }).fill(siteName);
    await page.getByRole("textbox", { name: "Descripción", exact: true }).fill("Página publicada durante el recorrido real de usuario.");
    assert.equal((await clickResponse(page, page.getByRole("button", { name: "Guardar cambios", exact: true }), "/api/organization/public-page", "PUT")).status(), 200);
    await page.getByRole("button", { name: "Guardar cambios", exact: true }).waitFor();
    await publication(true);
    await page.getByRole("link", { name: "Ver página", exact: true }).waitFor();
    return "El Dueño guardó su página y la publicó por UI con la versión actual.";
  });
  await signOut(page, organization);
  await step("26", async () => {
    await page.goto(baseUrl.href);
    await heading("Empresas en ArquitecturaBase");
    await page.getByRole("link", { name: new RegExp(`^${siteName}`) }).filter({ visible: true }).waitFor();
    return "La portada mostró la nueva publicación en Empresas en ArquitecturaBase.";
  });
  await step("27", async () => {
    await page.getByRole("link", { name: "Ver todas las empresas", exact: true }).click();
    await page.waitForURL((url) => url.pathname === "/empresas");
    const filtered = page.waitForResponse((response) => {
      const url = new URL(response.url());
      return url.pathname === "/api/directory" && url.searchParams.get("search") === siteName
        && response.request().method() === "GET";
    });
    await page.getByRole("searchbox", { name: "Buscar por nombre", exact: true }).fill(siteName);
    const response = await filtered;
    assert.equal(response.status(), 200);
    const directory = await response.json();
    assert.equal(directory.items.length, 1);
    assert.equal(directory.items[0].slug, slug);
    await page.waitForURL((url) => url.searchParams.get("search") === siteName);
    await page.getByRole("link", { name: new RegExp(`^${siteName}`) }).filter({ visible: true }).waitFor();
    return "Ver todas las empresas abrió el directorio y la búsqueda encontró la publicación.";
  });
  await step("28", async () => {
    const card = page.getByRole("link", { name: new RegExp(`^${siteName}`) }).filter({ visible: true });
    assert.equal(await card.getAttribute("href"), site.href);
    await card.click();
    await heading(siteName);
    assert.equal(new URL(page.url()).origin, site.origin);
    await page.getByRole("button", { name: "Ingresá para continuar", exact: true }).waitFor();
    return "La tarjeta abrió su subdominio publicado con Ingresá para continuar.";
  });
  await step("29", async () => {
    await page.getByRole("button", { name: "Ingresá para continuar", exact: true }).click();
    assert.equal(new URL(page.url()).origin, baseUrl.origin);
    assert.equal((await verify(page, await requestCode(page, email))).status(), 200);
    await page.waitForURL((url) => url.origin === site.origin && url.pathname === "/");
    await heading(siteName);
    await page.reload(); await heading(siteName);
    await page.getByRole("button", width === 390 ? { name: "Tu cuenta", exact: true } : { name: /, Personal$/ }).click();
    const accountLink = page.getByRole(width === 390 ? "link" : "menuitem", { name: "Mi cuenta", exact: true });
    await accountLink.waitFor();
    assert.equal(await accountLink.getAttribute("href"), new URL("/cuenta", baseUrl).href);
    return "El código volvió al subdominio; F5 conservó Personal y su menú con Mi cuenta en el dominio principal.";
  });
  await page.keyboard.press("Escape"); await signOut();
  // La publicación E7 aún está visible; E8 usa las mismas pestañas y sesiones.
  await runE8Journey({ page, platformPage, width, env, base: baseUrl, site, record, signOut, awaitApp, awaitPlatformHome: waitForPlatformHome, signal });
  await step("30", async () => {
    await login(businessEmail, "business");
    await page.goto(new URL("/org/pagina", baseUrl).href);
    await page.getByRole("switch", { name: `Visible en ${slug}.localtest.me:5174`, exact: true }).waitFor();
    await publication(false); await signOut(page, organization);
    await page.goto(site.href); await heading("Esta página no está disponible");
    assert.equal(await page.getByRole("link", { name: "Ir a ArquitecturaBase", exact: true }).getAttribute("href"), baseUrl.href);
    return "Tras despublicar por UI, el mismo subdominio mostró Esta página no está disponible y un regreso al inicio.";
  });
  await runAssistantJourney({ page, platformPage, width, env, base: baseUrl, businessEmail, operatorEmail: operator,
    organizationName: organization, record, signOut });
  // E11 en las mismas pestañas: la organización de la E7 y el canal privado de la E8, sin Meta.
  await runE11Journey({ page, platformPage, width, env, base: baseUrl, record, signOut, awaitApp,
    loginBusiness: () => login(businessEmail, "business"), organization });
  // E9 en la pestaña de Plataforma: el alta de otro operador, «Confirmá que sos vos», restablecer, límites y Auditoría.
  await runE9Journey({ platformPage, width, env, base: baseUrl, record, signOut, login, requestCode, verify,
    awaitPlatformHome: waitForPlatformHome, operator });
  // Base de la 12 en las mismas pestañas: la campana de los tres accesos, una tabla, una fecha y un botón por área, el otro
  // acceso, la baja, el borrado de la cuenta propia, «Cargar teléfonos» con su casilla y cada área a 320. La persona es la
  // de los pasos 01 y 14, con el nombre que guardó ahí; la organización y su Dueña, las de la E7.
  await runBase12Journey({ page, platformPage, width, env, base: baseUrl, record, signOut, awaitApp, login, requestCode, verify,
    owner: businessEmail, organization, person: { email, name: "Alex Recorrido" }, signal });
  // Segunda parte de la base (I3 de su puerta): lo que se probó a mano queda acá, en las mismas pestañas, con la misma Dueña,
  // su organización y el operador de la E9.
  await runBase12bJourney({ page, platformPage, width, env, base: baseUrl, record, signOut, awaitApp, login,
    owner: businessEmail, organization, operator });
  // Acciones del asistente (I3 de su plan): las seis acciones con el modelo falso, con la misma Dueña y su organización.
  await runAccionesJourney({ page, platformPage, width, env, base: baseUrl, record, signOut, login, owner: businessEmail, organization });
  // Catálogos (E12 y E13, verificación): Plataforma prende Formularios y la Dueña arma uno a mano, uno de los miembros con
  // filtros y «Proveedores» con sus campos, sus valores y lo que se ve en WhatsApp.
  await runFormsJourney({ page, platformPage, width, base: baseUrl, record, signOut, login, owner: businessEmail, organization, operator });
  // Formularios (E14, verificación): «Visita a cliente» armado, publicado y mandado a un cliente por el número de prueba, y una
  // pregunta de «Motivos de visita».
  await runFormulariosJourney({ page, platformPage, width, env, base: baseUrl, record, signOut, login, owner: businessEmail, organization, operator });
  await runRespuestasJourney({ page, platformPage, width, env, base: baseUrl, record, signOut, login, owner: businessEmail, organization, operator });
  await runDatosPersonasJourney({ page, platformPage, width, env, base: baseUrl, record, signOut, login, owner: businessEmail, organization, operator });
  await runCicloDeVidaJourney({ page, platformPage, width, env, base: baseUrl, record, signOut, login, owner: businessEmail, organization, operator });
  await runFotosYDocumentosJourney({ page, platformPage, width, env, base: baseUrl, record, signOut, login, owner: businessEmail, organization, operator });
  // Reportes del asistente (catalogo-y-reportes, verificación): la Dueña pide los chats por equipo y descarga el Excel y el CSV.
  await runCondicionesCalculosLineasJourney({ page, platformPage, width, env, base: baseUrl, record, signOut, login, owner: businessEmail, organization, operator });
  await runCargarWebJourney({ page, platformPage, width, env, base: baseUrl, record, signOut, login, owner: businessEmail, organization, operator });
  await runReglasYAprobacionJourney({ page, platformPage, width, env, base: baseUrl, record, signOut, login, owner: businessEmail, organization, operator });
  await runBibliotecaJourney({ page, platformPage, width, env, base: baseUrl, record, signOut, login, owner: businessEmail, organization, operator });
  await runAssistantSequence({ page, platformPage, width, env, base: baseUrl, record, signOut, login, owner: businessEmail, organization, operator, signal });
  await runReportesJourney({ page, platformPage, width, env, base: baseUrl, record, signOut, login, owner: businessEmail, organization, operator });
  await runDocumentosJourney({ page, platformPage, width, env, base: baseUrl, record, signOut, login, owner: businessEmail, organization, operator, signal });
  // Salida real de la sesión de Plataforma, sin tocar cookies a mano entre recorridos.
  await platformPage.setViewportSize(viewport(1440)); await signOut(platformPage, "Plataforma");
  await platformPage.close(); await page.close();
}

export async function main({ build = true, widths: selectedWidths = widths, stage = null } = {}) {
  const journey = stage === null ? null : stageJourneyOf(stage);
  assert.ok(stage === null || journey, `La etapa ${stage} no tiene su recorrido propio.`);
  assert.ok(Array.isArray(selectedWidths) && selectedWidths.length > 0 && selectedWidths.every((width) => widths.includes(width)) && new Set(selectedWidths).size === selectedWidths.length, "Anchos del recorrido no admitidos.");
  const started = Date.now();
  const date = journeyDate();
  const output = path.join(root, "docs/design/capturas/recorrido", journey ? `${date}-${stage}` : date);
  await mkdir(output, { recursive: true });
  const steps = journey ? [...journey.definitions] : definitions.map(([id, title, expected]) => ({ id, title, expected }));
  if (!journey) {
    steps.splice(29, 0, ...e8Definitions);
    steps.push(...await loadAssistantJourneyDefinitions(), ...e11Definitions, ...e9Definitions, ...base12Definitions, ...base12bDefinitions, ...accionesDefinitions, ...formsDefinitions, ...formulariosDefinitions, ...respuestasDefinitions, ...datosPersonasDefinitions, ...cicloDeVidaDefinitions, ...fotosYDocumentosDefinitions, ...condicionesCalculosLineasDefinitions, ...cargarWebDefinitions, ...reglasYAprobacionDefinitions, ...bibliotecaDefinitions, ...casosAsistenteDefinitions, ...variosAsistentesDefinitions, ...reportesDefinitions, ...documentosDefinitions);
  }
  const report = { date, stage: journey ? journey.title : "Etapas 7, 8, 8b, 11, 9 y base de la 12, con su segunda parte, acciones del asistente, 12 · Catálogos, 13 · Campos de los catálogos, 14 · Formularios, 15 · Respuestas, 16 · Datos de las personas y filtros, 17 · Ciclo de vida y copiar, 18 · Fotos y documentos, 19 · Condiciones, cálculos y líneas, 20 · Cargar desde la web, 21 · Reglas y aprobación, 22 · Biblioteca, 23 · Los casos del asistente, 24 · Varios asistentes , el catálogo de capacidades y reportes, y 25 · Documentos", widths: selectedWidths, sourceRevision: e8SourceRevision,
    manual: journey ? [...journey.manual] : [...e8ManualChecks, "Anthropic real: cargar la clave y probar el proveedor externo.", ...e11ManualChecks, ...e9ManualChecks, ...base12ManualChecks, ...base12bManualChecks, ...accionesManualChecks, ...formsManualChecks, ...formulariosManualChecks, ...respuestasManualChecks, ...datosPersonasManualChecks, ...cicloDeVidaManualChecks, ...fotosYDocumentosManualChecks, ...condicionesCalculosLineasManualChecks, ...cargarWebManualChecks, ...reglasYAprobacionManualChecks, ...bibliotecaManualChecks, ...casosAsistenteManualChecks, ...variosAsistentesManualChecks, ...reportesManualChecks, ...documentosManualChecks], startedAtUtc: new Date(started).toISOString(), finished: false, cleanup: "pendiente", steps: steps.map((step) => ({ ...step, results: selectedWidths.map((width) => ({ width, status: "pending", actual: "Pendiente" })) })) };
  const persist = async () => {
    await writeFile(path.join(output, "resultados.json"), `${JSON.stringify(report, null, 2)}\n`);
    await writeFile(path.join(output, "index.html"), renderIndex(report));
  };
  await persist();
  let env;
  let context;
  let activeStep = "inicio del entorno";
  let interrupted = false;
  const cancellation = new AbortController();
  const interrupt = () => { interrupted = true; cancellation.abort(); };
  process.once("SIGINT", interrupt); process.once("SIGTERM", interrupt);
  try {
    await withCleanup(async () => {
      console.info("Inicia entorno E2E aislado.");
      env = await createEnvironment({ build, stage });
      const savedCookies = await env.oldSession();
      const isolatedSession = ["marca", "v7b-usuarios", "v7c-accesos", "23-asistente", "24-varios-asistentes",
        "25-documentos", "menu-whatsapp", "fotos-whatsapp"].includes(stage);
      async function openContext(directory) {
        context = await chromium.launchPersistentContext(path.join(env.directory, directory), {
          headless: true, ignoreHTTPSErrors: true, locale: "es-AR", viewport: viewport(1440),
        });
        await context.addCookies(savedCookies);
        assert.ok((await context.cookies(baseUrl.href)).some((cookie) => cookie.name === ".AspNetCore.Identity.Application"));
      }
      await openContext("perfil-browser");
      console.info("Un contexto persistente listo con la sesión anterior guardada.");
      // La disponibilidad de /alive no visita una puerta ni altera la sesión guardada.
      for (let attempt = 0; ; attempt++) {
        try { if ((await context.request.get(new URL("/alive", baseUrl).href)).ok()) break; } catch { /* Vite puede arrancar después del setup. */ }
        if (attempt >= 120) throw new Error("El front real no respondió /alive.");
        await delay(500, undefined, { signal: cancellation.signal });
      }
      const record = async (id, width, getPage, action, diagnostic) => {
        if (interrupted) throw new Error("Recorrido interrumpido.");
        const entry = report.steps.find((step) => step.id === id);
        const result = entry.results.find((item) => item.width === width);
        activeStep = `${id} a ${width}`;
        console.info(`Paso ${activeStep}: ${entry.title}`);
        await recordedStep({ result, action, diagnostic, persist, capture: async () => {
          const page = getPage();
          await waitForTransientNotices(page);
          const image = `${id}-${width}.png`;
          await page.screenshot({ path: path.join(output, image), fullPage: true,
            animations: "disabled",
            // E9: tampoco salen el QR del alta, la clave del autenticador ni los códigos de recuperación. El secreto de una
            // integración se entrega en un diálogo o en la página.
            maskColor: "#d9d4ca", mask: [page.locator('input[autocomplete="one-time-code"], [role="group"][aria-label="Código"] input'), ...factorSecretMasks(page), page.locator("code").filter({ hasText: /abmi_/u })] });
          if (id === "12" && result.status === "passed") result.extraImage = `${id}-plataforma-${width}.png`;
          return image;
        } });
        console.info(`PASÓ ${activeStep}`);
      };
      for (const [index, width] of selectedWidths.entries()) {
        if (isolatedSession && index > 0) {
          await context.close();
          await openContext(`perfil-browser-${width}`);
        }
        await runWidth({ width, context, env, record, output, signal: cancellation.signal, journey, isolatedSession });
      }
      report.finished = true;
    }, [
      async () => { await context?.close(); },
      async () => { if (env) await env.stop(); report.cleanup = "apagado"; },
    ]);
  } catch (error) {
    const errors = error instanceof AggregateError ? error.errors : [error];
    report.failure = journeyFailure(activeStep, errors);
    console.error(report.failure);
    process.exitCode = 1;
  } finally {
    process.removeListener("SIGINT", interrupt); process.removeListener("SIGTERM", interrupt);
    report.finishedAtUtc = new Date().toISOString();
    report.durationMs = Date.now() - started;
    await persist();
    console.info(`Índice: ${path.join(output, "index.html")}`);
    const passed = report.steps.reduce((count, step) => count + step.results.filter((item) => item.status === "passed").length, 0);
    console.info(`Resultado: ${passed}/${report.steps.length * selectedWidths.length}; ${report.finished && report.cleanup === "apagado" ? "automatizado completo; manual pendiente" : "FALLÓ"}; entorno ${report.cleanup}.`);
  }
  return report;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main(parseJourneyArguments(process.argv.slice(2)));
}
