import assert from "node:assert/strict";
import { get } from "node:https";
import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtemp, readdir, readFile, rename, rm, unlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { setTimeout as delay } from "node:timers/promises";
import { pickupCode } from "./test-e2e-real-mail.mjs";

export const baseUrl = new URL("https://localtest.me:5174/");
const back = fileURLToPath(new URL("../../ArquitecturaBaseMutitenant/", import.meta.url));
const appHostDirectory = path.join(back, "src/ArquitecturaBaseMultitenant.AppHost");
const appHostProject = path.join(appHostDirectory, "ArquitecturaBaseMultitenant.AppHost.csproj");
const execute = promisify(execFile);

async function aspire(args, env = process.env) {
  try {
    return await execute(process.platform === "win32" ? "cmd.exe" : "aspire",
      process.platform === "win32" ? ["/d", "/s", "/c", "aspire", ...args] : args,
      { cwd: appHostDirectory, env, timeout: 300_000, maxBuffer: 10 * 1024 * 1024, windowsHide: true });
  } catch { throw new Error(`Falló Aspire ${args[0]}.`); }
}

async function waitFile(file, timeout = 240_000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    try { return await readFile(file, "utf8"); }
    catch (error) { if (error.code !== "ENOENT" && error.code !== "EBUSY") throw error; }
    await delay(250);
  }
  throw new Error("El preparador aislado no completó la orden local.");
}

function frontStatus(timeout) {
  return new Promise((resolve, reject) => {
    const request = get(new URL("alive", baseUrl), {
      // Certificado de desarrollo del AppHost aislado.
      rejectUnauthorized: false, signal: AbortSignal.timeout(timeout),
    }, (response) => { response.resume(); resolve(response.statusCode); });
    request.once("error", reject);
  });
}

/** La Api lista no implica que el optimizador de Vite haya terminado el arranque. */
export async function waitForFront({ timeout = 180_000, request = frontStatus, now = Date.now, sleep = delay } = {}) {
  const deadline = now() + timeout;
  while (now() < deadline) {
    let status;
    try { status = await request(Math.min(5_000, deadline - now())); }
    catch { status = 0; }
    if (status === 200 && now() <= deadline) return;
    const remaining = deadline - now();
    if (remaining > 0) await sleep(Math.min(250, remaining));
  }
  throw new Error("El Front aislado no respondió durante el plazo de arranque.");
}

/** IPC publicado por Back: una orden local, respuesta atómica y pruebas sólo en memoria. */
export function createPrivateCommand(readyFile, { wait = waitFile, remove = (file) => rm(file, { force: true }) } = {}) {
  assert.ok(path.isAbsolute(readyFile), "La ruta de readiness debe ser absoluta.");
  assert.match(path.basename(readyFile), /^mt-e2e-[A-Za-z0-9-]+\.ready$/);
  let pending = false;
  return async (suffix, data) => {
    assert.ok(/^[a-z][a-z-]*$/.test(suffix), "El sufijo de la orden no es válido.");
    assert.ok(!pending, "El preparador tiene una orden pendiente.");
    const payload = JSON.stringify(data);
    assert.ok(suffix !== "whatsapp" || Buffer.byteLength(payload, "utf8") <= 2048, "La orden WhatsApp supera 2048 bytes.");
    pending = true;
    const file = readyFile.replace(/\.ready$/, `.${suffix}.json`);
    const temporary = `${file}.tmp`;
    const deadline = Date.now() + 30_000;
    // El puente conserva abierto el JSON un instante después de publicar .done.
    // Retirar primero el recibo permitiría ejecutar dos veces la misma orden.
    const clear = async () => {
      for (;;) {
        try { await remove(file); break; }
        catch (error) {
          if (error.code !== "EBUSY" || Date.now() + 10 >= deadline) throw error;
          await delay(10);
        }
      }
      await remove(`${file}.done`);
    };
    try {
      await clear();
      await writeFile(temporary, payload, { flag: "wx" });
      await rename(temporary, file);
      let result;
      try { result = await wait(`${file}.done`, deadline - Date.now()); }
      catch { throw new Error("El preparador no completó la orden privada."); }
      let reply;
      try { reply = result ? JSON.parse(result) : null; }
      catch { throw new Error("El preparador no devolvió JSON válido."); }
      // B-4 de la puerta de la base 2: una orden que el preparador rechaza vuelve con su tipo y su frase técnica, y el
      // entorno sigue en pie para la próxima.
      if (reply !== null && typeof reply === "object" && typeof reply.rejected === "string")
        throw new Error(`El preparador rechazó la orden «${suffix}» (${reply.rejected})${typeof reply.detail === "string" ? `: ${reply.detail}` : "."}`);
      return reply;
    } finally {
      try { await clear(); await remove(temporary); }
      finally { pending = false; }
    }
  };
}

/** Binding del control publicado: nunca reinicia ni sustituye el destinatario de un cursor. */
// E11 (WhatsAppBrowserControl.Organization del back): el número de una organización sin Meta, lo que escribe o toca la
// persona, el turno del bot y lo que salió. El escenario va hasta 40 porque el PhoneNumberId lo lleva y tiene tope 60.
// E14: `orgDeliver` despacha lo pendiente del chat y devuelve el último formulario enviado; `orgFormReply` lo responde
// con las respuestas por pregunta (su id o `field_<id>`), como lo manda WhatsApp.
const organizationOrders = {
  orgNumber: ["tenantId", "reuseScenario"], orgInbound: ["text", "reply"], orgProcess: [], orgOutbound: [], orgDeliver: [],
  orgFormReply: ["answers", "flowIndex", "files"], orgInboundPhoto: [], orgInboundAudio: [], orgInboundReceipt: [], orgInboundUnknownDocument: [], orgLostFormReply: [],
};
const botButtons = ["bot.link", "bot.promotions.yes", "bot.promotions.no", "bot.unsubscribe"];

// El control del back comprueba además que la opción haya salido por ese número para esa persona.
function validReply({ type, id }) {
  if (typeof id !== "string") return false;
  if (type === "list") return /^bot\.option\.[0-9a-f]{32}$/.test(id) || /^document:(?!0{32})[0-9a-f]{32}:[0-9]$/.test(id);
  return type === "button" && (botButtons.includes(id) || /^assistant:(?!0{32})[0-9a-f]{32}:[012]$/.test(id));
}

const formFieldKey = /^(?:field_[0-9a-f]{32}(?:_r(?:10|[0-9]))?|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;
const itemFieldKey = /_r(?:10|[0-9])$/i;
const formFileFieldKey = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const formFileFixtures = new Set(["photo", "photoAlt", "document", "badPhotoHash", "unavailablePhoto"]);
const maxFormFiles = 10;
const fieldIdentity = (key) => key.replace(/^field_/i, "").replace(itemFieldKey, "").replaceAll("-", "").toLowerCase();

// B14 recibe solo alias de la fixture; una pregunta de archivo no puede viajar también como respuesta escalar.
function validFormFiles(files, answers) {
  if (files === undefined) return true;
  if (files === null || typeof files !== "object" || Array.isArray(files)) return false;
  const answersByIdentity = new Set(Object.keys(answers).map(fieldIdentity));
  const fields = Object.entries(files);
  const fieldIds = new Set(fields.map(([fieldId]) => fieldIdentity(fieldId)));
  return fields.length <= maxFormFiles && fieldIds.size === fields.length && fields.every(([fieldId, items]) =>
    formFileFieldKey.test(fieldId) && fieldIdentity(fieldId) !== "0".repeat(32) && !answersByIdentity.has(fieldIdentity(fieldId))
    && Array.isArray(items) && items.length > 0 && items.length <= maxFormFiles && items.every((item) => formFileFixtures.has(item)))
    && fields.reduce((total, [, items]) => total + items.length, 0) <= maxFormFiles;
}


// Un formulario clásico trae hasta 40 claves. Un bloque de E19 puede traer cada pregunta por ítem, hasta 450 claves.
function formAnswer(value) {
  if (value === null) return true;
  if (typeof value === "string") return value.length <= 1000 && !value.includes(String.fromCharCode(0));
  return Array.isArray(value) && value.length <= 20
    && value.every((choice) => typeof choice === "string" && choice.length > 0 && choice.length <= 80 && !/\p{Cc}/u.test(choice));
}

function organizationOrder(kind, scenario, extra) {
  assert.ok(scenario.length <= 40, "El escenario de una organización va hasta 40 caracteres.");
  if (kind === "orgNumber") {
    assert.ok(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(extra.tenantId ?? ""), "La organización no es válida.");
    assert.ok(extra.reuseScenario === undefined || typeof extra.reuseScenario === "string"
      && /^[A-Za-z0-9_-]{1,40}$/.test(extra.reuseScenario) && extra.reuseScenario !== scenario, "El escenario que originó el número no es válido.");
  }
  if (kind === "orgFormReply") {
    const { answers, flowIndex, files } = extra;
    assert.ok(answers !== null && typeof answers === "object" && !Array.isArray(answers), "Las respuestas van por pregunta.");
    const fields = Object.entries(answers);
    const maximum = fields.some(([field]) => itemFieldKey.test(field)) ? 450 : 40;
    assert.ok(fields.length <= maximum && fields.every(([key, value]) => formFieldKey.test(key) && formAnswer(value)),
      "Las respuestas van por pregunta, con un texto o las opciones elegidas.");
    assert.ok(flowIndex === undefined || (Number.isInteger(flowIndex) && flowIndex >= 0 && flowIndex <= 100), "El formulario a responder es uno de los enviados.");
    assert.ok(validFormFiles(files, answers), "Los archivos van por pregunta y usan hasta diez alias de la fixture, sin repetir preguntas de las respuestas.");
  }
  if (kind !== "orgInbound") return;
  const { text, reply } = extra;
  assert.ok((text === undefined) !== (reply === undefined), "Lo que entra es un texto o una respuesta, nunca los dos.");
  if (text !== undefined) assert.ok(typeof text === "string" && text.trim().length > 0 && text.length <= 200 && !/\p{Cc}/u.test(text), "El texto va en una línea, hasta 200.");
  else assert.ok(reply && Object.keys(reply).every((key) => key === "type" || key === "id")
    && validReply(reply), "La respuesta no es una que ofrece el bot.");
}

export function createWhatsAppControl(command) {
  const started = new Set();
  return {
    async begin(scenario, phone) {
      assert.ok(/^[A-Za-z0-9_-]{1,80}$/.test(scenario), "El escenario privado no es válido.");
      assert.ok(/^\+54911345678\d{2}$/.test(phone), "El destino debe ser sintético de la fixture.");
      assert.ok(!started.has(scenario), "El escenario ya iniciado no se reinicia.");
      started.add(scenario);
      const reply = await command("whatsapp", { kind: "begin", scenario, phone });
      assert.ok(reply?.ok === true, "El preparador no pudo iniciar el escenario privado.");
      return async (kind, extra = {}) => {
        assert.ok(["code", "inbound", "bot", "events", "recoveryNotice", ...Object.keys(organizationOrders)].includes(kind), "La orden privada no está admitida por el recorrido.");
        const allowed = kind === "recoveryNotice" ? ["recoveryId"] : organizationOrders[kind] ?? [];
        assert.ok(Object.keys(extra).every((key) => allowed.includes(key)), "Los parámetros no pueden sustituir el cursor ni el destino.");
        if (kind in organizationOrders) organizationOrder(kind, scenario, extra);
        return command("whatsapp", { kind, ...extra, scenario, phone });
      };
    },
  };
}

/** Usa exactamente el AppHost/base efímera/pickup del E2E real; jamás detiene un AppHost ajeno. */
export async function createEnvironment({ build = true, stage = null } = {}) {
  const { stdout } = await aspire(["ps", "--format", "Json", "--non-interactive"]);
  assert.equal(JSON.parse(stdout).length, 0, "Hay un AppHost activo; no se puede ocupar su puerto ni detenerlo.");
  const directory = await mkdtemp(path.join(os.tmpdir(), "arquitecturabase-recorrido-"));
  const readyFile = path.join(directory, `mt-e2e-${randomUUID()}.ready`);
  const businessEmail = `e2e-recorrido-base-${randomUUID()}@example.test`;
  let started = false;
  let stopped = false;
  const stop = async () => {
    if (stopped) return;
    if (started) {
      await aspire(["stop", "--non-interactive", "--apphost", appHostProject]);
      const { stdout: remaining } = await aspire(["ps", "--format", "Json", "--non-interactive"]);
      assert.equal(JSON.parse(remaining).length, 0, "El AppHost propio debe quedar apagado.");
    }
    // Solo el directorio absoluto creado por este runner dentro del temporal del sistema.
    assert.equal(path.dirname(directory), os.tmpdir());
    await rm(directory, { recursive: true, force: true });
    stopped = true;
  };
  try {
    if (build) {
      try { await execute("dotnet", ["build", "ArquitecturaBaseMultitenant.slnx", "--nologo"],
        { cwd: back, timeout: 300_000, maxBuffer: 10 * 1024 * 1024, windowsHide: true }); }
      catch { throw new Error("Falló el build del entorno E2E; compilá la solución del back para ver el diagnóstico."); }
    }
    started = true;
    await aspire(["run", "--detach", "--no-build", "--non-interactive", "--nologo", "--format", "Json", "--apphost", appHostProject], {
      ...process.env, MT_E2E_ISOLATED: "1", MT_E2E_BUSINESS_EMAIL: businessEmail,
      MT_E2E_MENU_WHATSAPP: stage === "menu-whatsapp" || stage === "fotos-whatsapp" ? "1" : "0",
      MT_E2E_PICKUP_DIR: directory, MT_E2E_READY_FILE: readyFile,
    });
    await waitFile(readyFile);
    await waitForFront();
    const files = async () => (await readdir(directory)).filter((name) => name.endsWith(".eml"));
    const messages = async (email, before) => {
      const items = [];
      for (const name of await files()) {
        if (before.has(name)) continue;
        let body;
        try { body = await readFile(path.join(directory, name), "utf8"); }
        catch (error) { if (error.code === "ENOENT" || error.code === "EBUSY") continue; throw error; }
        const to = body.match(/^To: (.*)$/im)?.[1] ?? "";
        if (to.toLowerCase().includes(email.toLowerCase())) items.push({ name, body });
      }
      return items;
    };
    const command = createPrivateCommand(readyFile);
    return { directory, businessEmail, stop, files, messages, command, whatsapp: createWhatsAppControl(command),
      async code(email, before) {
        const deadline = Date.now() + 95_000;
        while (Date.now() < deadline) {
          for (const { name, body } of await messages(email, before)) {
            const code = pickupCode(body);
            if (!code) continue;
            await unlink(path.join(directory, name));
            return code;
          }
          await delay(250);
        }
        throw new Error("No llegó el código al pickup aislado de este paso.");
      },
      async oldSession() {
        await command("platform", { kind: "prepare" });
        const cookie = await command("legacy-session", { kind: "issue-public-operator" });
        assert.equal(cookie.name, ".AspNetCore.Identity.Application");
        assert.equal(typeof cookie.value, "string");
        // Estado guardado local, previo a cualquier visita. Nunca sale del temporal ni del contexto propio.
        const file = path.join(directory, "sesion-anterior.json");
        await writeFile(file, JSON.stringify({ cookies: [{ ...cookie, url: baseUrl.origin,
          httpOnly: true, secure: true, sameSite: "Lax", expires: Math.floor(Date.now() / 1000) + 86400 }], origins: [] }));
        const state = JSON.parse(await readFile(file, "utf8"));
        await unlink(file);
        return state.cookies;
      },
    };
  } catch (error) {
    try { await stop(); } catch (cleanup) { throw new AggregateError([error, cleanup], "Fallaron inicio y apagado del E2E."); }
    throw error;
  }
}
