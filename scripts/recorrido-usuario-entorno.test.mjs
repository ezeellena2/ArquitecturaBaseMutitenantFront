import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import * as environment from "./recorrido-usuario-entorno.mjs";

const temporaryRoot = path.resolve(import.meta.dirname, "../.local");

test("el arranque del Front espera el escaneo frío y reintenta transporte y HTTP no listo", async () => {
  let instant = 0;
  const requestTimeouts = [];
  await environment.waitForFront({
    now: () => instant,
    sleep: async (milliseconds) => { instant += milliseconds; },
    request: async (timeout) => {
      requestTimeouts.push(timeout);
      instant += timeout;
      if (requestTimeouts.length === 2) return 503;
      if (instant < 96_000) throw new Error("El socket todavía no responde.");
      return 200;
    },
  });
  assert.ok(instant > 30_000 && instant < 180_000);
  assert.equal(requestTimeouts.length, 19);
  assert.ok(requestTimeouts.every((timeout) => timeout === 5_000));
});

test("el plazo de arranque del Front limita el último pedido y omite errores privados", async () => {
  let instant = 0;
  const requests = [];
  const sleeps = [];
  await assert.rejects(environment.waitForFront({
    timeout: 1_000,
    now: () => instant,
    sleep: async (milliseconds) => { sleeps.push(milliseconds); instant += milliseconds; },
    request: async (timeout) => {
      requests.push(timeout);
      instant += Math.min(400, timeout);
      throw new Error("ticket privado 123456");
    },
  }), (error) => /Front.*arranque/.test(error.message) && !error.message.includes("123456"));
  assert.deepEqual(requests, [1_000, 350]);
  assert.deepEqual(sleeps, [250]);
  assert.equal(instant, 1_000);
});

test("el plazo de arranque no acepta un HTTP 200 que llega después del vencimiento", async () => {
  let instant = 0;
  await assert.rejects(environment.waitForFront({
    timeout: 1_000,
    now: () => instant,
    sleep: async () => assert.fail("El plazo ya terminó."),
    request: async () => { instant = 1_001; return 200; },
  }), /Front.*arranque/);
});
async function workspace(t) {
  // `.local/` no viene en un clon nuevo (ni en CI): se crea antes del temporal propio.
  await mkdir(temporaryRoot, { recursive: true });
  const directory = await mkdtemp(path.join(temporaryRoot, "arquitecturabase-recorrido-ipc-"));
  t.after(async () => {
    assert.equal(path.dirname(directory), temporaryRoot);
    await rm(directory, { recursive: true, force: true });
  });
  return { directory, readyFile: path.join(directory, "mt-e2e-ipc.ready") };
}

test("una orden ocupada conserva el recibo hasta retirar el JSON y no vuelve a ejecutarse", async (t) => {
  const { directory, readyFile } = await workspace(t);
  let reads = 0; let busy = true;
  const command = environment.createPrivateCommand(readyFile, {
    wait: async (done) => { reads++; await writeFile(done, "{}"); return "{}"; },
    remove: async (file) => {
      if (reads && file.endsWith(".json")) {
        assert.equal(await readFile(file + ".done", "utf8"), "{}");
        if (busy) { busy = false; throw Object.assign(new Error("ocupado"), { code: "EBUSY" }); }
      }
      await rm(file, { force: true });
    },
  });
  await command("whatsapp", { kind: "code" });
  assert.equal(busy, false);
  assert.equal(reads, 1);
  assert.deepEqual(await readdir(directory), []);
});

test("el comando publica JSON atómico y consume el done lower camelcase sin dejar pruebas", async (t) => {
  const { directory, readyFile } = await workspace(t);
  const command = environment.createPrivateCommand(readyFile, { wait: async (done) => {
    assert.equal(done, readyFile.replace(/\.ready$/, ".whatsapp.json.done"));
    assert.deepEqual((await readdir(directory)).sort(), ["mt-e2e-ipc.whatsapp.json"]);
    assert.deepEqual(JSON.parse(await readFile(done.slice(0, -5), "utf8")), { kind: "code", scenario: "walkthrough-test", phone: "+5491134567880" });
    await writeFile(done, '{"proof":"123456"}');
    return readFile(done, "utf8");
  } });
  const reply = await command("whatsapp", { kind: "code", scenario: "walkthrough-test", phone: "+5491134567880" });
  assert.equal(reply.proof, "123456");
  assert.deepEqual(await readdir(directory), []);
});

test("un segundo comando no borra la solicitud pendiente ni reinicia su cursor", async (t) => {
  const { directory, readyFile } = await workspace(t);
  const waiting = Promise.withResolvers(); const reply = Promise.withResolvers();
  const command = environment.createPrivateCommand(readyFile, { wait: async () => { waiting.resolve(); return reply.promise; } });
  const first = command("whatsapp", { kind: "begin", scenario: "walkthrough-test", phone: "+5491134567880" });
  await waiting.promise;
  await assert.rejects(command("whatsapp", { kind: "code" }), /orden pendiente/);
  assert.equal(JSON.parse(await readFile(readyFile.replace(/\.ready$/, ".whatsapp.json"), "utf8")).kind, "begin");
  reply.resolve('{"ok":true}'); await first;
  assert.deepEqual(await readdir(directory), []);
});

test("una orden que el preparador rechaza falla con su motivo, limpia sus archivos y deja usar el comando otra vez", async (t) => {
  const { directory, readyFile } = await workspace(t);
  let answer = '{"rejected":"InvalidOperationException","detail":"An isolated platform session with recent proof is required."}';
  const command = environment.createPrivateCommand(readyFile, { wait: async () => answer });
  await assert.rejects(command("recent-proof", { kind: "expire", email: "e2e-a3-operator@example.test" }),
    /rechazó la orden «recent-proof» \(InvalidOperationException\): An isolated platform session with recent proof is required\./u);
  assert.deepEqual(await readdir(directory), []);
  answer = '{"rejected":"IOException","detail":null}';
  await assert.rejects(command("delivery", { kind: "invitation" }), /rechazó la orden «delivery» \(IOException\)\.$/u);
  // El entorno sigue: la próxima orden contesta como siempre.
  answer = '{"expired":1}';
  assert.deepEqual(await command("recent-proof", { kind: "expire", email: "e2e-a3-operator@example.test" }), { expired: 1 });
  assert.deepEqual(await readdir(directory), []);
});

test("IPC rechaza más de 2048 bytes y rutas derivadas inválidas antes de escribir", async (t) => {
  const { directory, readyFile } = await workspace(t);
  const command = environment.createPrivateCommand(readyFile);
  await assert.rejects(command("whatsapp", { value: "á".repeat(1100) }), /2048/);
  await assert.rejects(command("../fuera", {}), /sufijo/);
  assert.throws(() => environment.createPrivateCommand("mt-e2e-relative.ready"), /absoluta/);
  assert.deepEqual(await readdir(directory), []);
});

test("el fallo o JSON inválido limpia archivos privados y omite el cuerpo del error", async (t) => {
  const { directory, readyFile } = await workspace(t);
  const command = environment.createPrivateCommand(readyFile, { wait: async () => { throw new Error("OTP 123456; ticket privado"); } });
  await assert.rejects(command("whatsapp", {}), (error) => !error.message.includes("123456") && !error.message.includes("ticket"));
  assert.deepEqual(await readdir(directory), []);
  const invalid = environment.createPrivateCommand(readyFile, { wait: async () => "OTP 123456" });
  await assert.rejects(invalid("whatsapp", {}), (error) => /JSON/.test(error.message) && !error.message.includes("123456"));
  assert.deepEqual(await readdir(directory), []);
});

test("WhatsApp ata cada escenario y Phone al cursor inicial y conserva la versión recibida", async () => {
  const calls = [];
  const whatsapp = environment.createWhatsAppControl(async (suffix, request) => {
    calls.push({ suffix, request });
    return request.kind === "begin" ? { ok: true } : { marked: true, queuedNotices: 1, beforeVersion: 42, afterVersion: 42 };
  });
  const request = await whatsapp.begin("walkthrough-notice-1440", "+5491134567886");
  const recoveryId = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
  assert.deepEqual(await request("recoveryNotice", { recoveryId }), { marked: true, queuedNotices: 1, beforeVersion: 42, afterVersion: 42 });
  assert.deepEqual(calls, [
    { suffix: "whatsapp", request: { kind: "begin", scenario: "walkthrough-notice-1440", phone: "+5491134567886" } },
    { suffix: "whatsapp", request: { kind: "recoveryNotice", recoveryId, scenario: "walkthrough-notice-1440", phone: "+5491134567886" } },
  ]);
  await assert.rejects(whatsapp.begin("walkthrough-notice-1440", "+5491134567886"), /ya iniciado/);
  await assert.rejects(request("code", { phone: "+5491134567880" }), /parámetros/);
  await assert.rejects(request("begin"), /orden/);
  assert.equal(calls.length, 2);
});

test("el binding no publica órdenes para destinos reales, escenarios inválidos ni begin rechazado", async () => {
  let sent = 0;
  const whatsapp = environment.createWhatsAppControl(async () => { sent++; return { ok: false, proof: "123456" }; });
  await assert.rejects(whatsapp.begin("walkthrough-invalid", "+541155554521"), /sintético/);
  await assert.rejects(whatsapp.begin("../invalid", "+5491134567880"), /escenario/);
  assert.equal(sent, 0);
  await assert.rejects(whatsapp.begin("walkthrough-rejected", "+5491134567880"), (error) => /iniciar/.test(error.message) && !error.message.includes("123456"));
  assert.equal(sent, 1);
});

test("las órdenes de la E11 llevan solo la organización, un texto o una respuesta que ofrece el bot", async () => {
  const calls = [];
  const whatsapp = environment.createWhatsAppControl(async (suffix, request) => { calls.push(request); return { ok: true }; });
  const org = await whatsapp.begin("walkthrough-e11-org-1440", "+5491134567884");
  const tenantId = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
  const option = { type: "list", id: `bot.option.${"a".repeat(32)}` };
  await org("orgNumber", { tenantId });
  await org("orgInbound", { text: "Hola" });
  await org("orgInbound", { reply: option });
  await org("orgInbound", { reply: { type: "button", id: "bot.link" } });
  await org("orgProcess"); await org("orgOutbound");
  assert.deepEqual(calls.slice(1).map(({ kind, scenario, phone, ...extra }) => [kind, scenario, phone, extra]), [
    ["orgNumber", "walkthrough-e11-org-1440", "+5491134567884", { tenantId }],
    ["orgInbound", "walkthrough-e11-org-1440", "+5491134567884", { text: "Hola" }],
    ["orgInbound", "walkthrough-e11-org-1440", "+5491134567884", { reply: option }],
    ["orgInbound", "walkthrough-e11-org-1440", "+5491134567884", { reply: { type: "button", id: "bot.link" } }],
    ["orgProcess", "walkthrough-e11-org-1440", "+5491134567884", {}],
    ["orgOutbound", "walkthrough-e11-org-1440", "+5491134567884", {}],
  ]);
  const sent = calls.length;
  for (const [kind, extra, error] of [
    ["orgNumber", { tenantId: "otra" }, /organización/], ["orgNumber", {}, /organización/],
    ["orgInbound", { text: "Hola", reply: option }, /nunca los dos/], ["orgInbound", {}, /nunca los dos/],
    ["orgInbound", { text: "Hola\nchau" }, /una línea/], ["orgInbound", { text: "x".repeat(201) }, /hasta 200/],
    ["orgInbound", { reply: { type: "list", id: "bot.option.1" } }, /ofrece el bot/], ["orgInbound", { reply: { type: "button", id: "bot.sign-in" } }, /ofrece el bot/],
    ["orgInbound", { reply: { ...option, title: "Otra" } }, /ofrece el bot/],
    ["orgProcess", { tenantId }, /parámetros/], ["orgOutbound", { phone: "+5491134567880" }, /parámetros/], ["orgNumber", { tenantId, scenario: "otro" }, /parámetros/],
  ]) await assert.rejects(org(kind, extra), error, kind);
  const long = await whatsapp.begin(`walkthrough-${"e".repeat(30)}`, "+5491134567885");
  await assert.rejects(long("orgProcess"), /40 caracteres/);
  assert.equal(calls.length, sent + 1);
});

test("el control del menú distingue una lista de un botón y rechaza identificadores no válidos antes del webhook", async () => {
  const calls = [];
  const control = environment.createWhatsAppControl(async (_, request) => { calls.push(request); return { ok: true }; });
  const send = await control.begin("menu-1440", "+5491134567801");
  const button = { type: "button", id: `assistant:${"b".repeat(32)}:1` };
  const row = { type: "list", id: `document:${"a".repeat(32)}:9` };
  for (const reply of [button, row]) await send("orgInbound", { reply });
  for (const reply of [{ ...row, type: "button" }, { ...button, type: "list" }, { ...button, id: button.id + "0" },
    { ...row, id: `document:${"0".repeat(32)}:0` }, { ...button, id: button.id.replace(":1", ":3") }]) {
    await assert.rejects(send("orgInbound", { reply }), /ofrece el bot/u);
  }
  assert.deepEqual(calls.slice(1).map(({ reply }) => reply), [button, row]);
});

test("E23 mantiene el cursor de cada persona al reutilizar el número aislado y admite el audio sintético", async () => {
  const orders = [];
  const control = environment.createWhatsAppControl(async (_namespace, order) => { orders.push(order); return { ok: true }; });
  const primary = "walkthrough-e23-390-0";
  const current = "walkthrough-e23-390-1";
  const tenantId = "34bf984e-0758-4320-9f7e-d05b948f3ad2";
  const chat = await control.begin(current, "+5491134567854");
  await chat("orgNumber", { tenantId, reuseScenario: primary });
  await chat("orgInboundAudio");
  assert.deepEqual(orders[1], { kind: "orgNumber", tenantId, reuseScenario: primary, scenario: current, phone: "+5491134567854" });
  assert.deepEqual(orders[2], { kind: "orgInboundAudio", scenario: current, phone: "+5491134567854" });
  await assert.rejects(() => chat("orgNumber", { tenantId, reuseScenario: current }), /escenario/u);
  await assert.rejects(() => chat("orgNumber", { tenantId, reuseScenario: "fixture/acceso" }), /escenario/u);
  await assert.rejects(() => chat("orgInboundAudio", { phone: "+5491134567853" }), /parámetros/u);
});

test("las órdenes de la E14 entregan el formulario y lo responden solo con respuestas por pregunta", async () => {
  const calls = [];
  const whatsapp = environment.createWhatsAppControl(async (suffix, request) => { calls.push(request); return { ok: true }; });
  const org = await whatsapp.begin("walkthrough-e14-form-1440", "+5491134567886");
  const fieldId = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
  const catalogKey = `field_${"b".repeat(32)}`;
  const answers = { [fieldId]: "12.50", [catalogKey]: ["7", "9"], [`field_${"c".repeat(32)}`]: null };
  await org("orgDeliver");
  await org("orgFormReply", { answers });
  await org("orgFormReply", { answers: {}, flowIndex: 0 });
  assert.deepEqual(calls.slice(1).map(({ kind, scenario, phone, ...extra }) => [kind, scenario, phone, extra]), [
    ["orgDeliver", "walkthrough-e14-form-1440", "+5491134567886", {}],
    ["orgFormReply", "walkthrough-e14-form-1440", "+5491134567886", { answers }],
    ["orgFormReply", "walkthrough-e14-form-1440", "+5491134567886", { answers: {}, flowIndex: 0 }],
  ]);
  const sent = calls.length;
  for (const [kind, extra, error] of [
    ["orgDeliver", { answers }, /parámetros/], ["orgFormReply", { answers, text: "Hola" }, /parámetros/],
    ["orgFormReply", {}, /por pregunta/], ["orgFormReply", { answers: [] }, /por pregunta/],
    ["orgFormReply", { answers: { cliente: "Ana" } }, /por pregunta/], ["orgFormReply", { answers: { [fieldId]: 12 } }, /por pregunta/],
    ["orgFormReply", { answers: { [fieldId]: "x".repeat(1001) } }, /por pregunta/],
    ["orgFormReply", { answers: { [fieldId]: `a${String.fromCharCode(0)}b` } }, /por pregunta/],
    ["orgFormReply", { answers: { [catalogKey]: [""] } }, /por pregunta/], ["orgFormReply", { answers: { [catalogKey]: ["a\nb"] } }, /por pregunta/],
    ["orgFormReply", { answers: { [catalogKey]: Array.from({ length: 21 }, (_, index) => String(index)) } }, /por pregunta/],
    ["orgFormReply", { answers: Object.fromEntries(Array.from({ length: 41 }, (_, index) => [`field_${index.toString(16).padStart(32, "0")}`, null])) }, /por pregunta/],
    ["orgFormReply", { answers, flowIndex: -1 }, /uno de los enviados/], ["orgFormReply", { answers, flowIndex: 1.5 }, /uno de los enviados/],
    ["orgFormReply", { answers, flowIndex: 101 }, /uno de los enviados/],
  ]) await assert.rejects(org(kind, extra), error, `${kind} ${JSON.stringify(extra).slice(0, 60)}`);
  assert.equal(calls.length, sent);
});

test("el control privado de E18 admite los medios de la fixture, el inbound de foto y la pérdida de formulario", async () => {
  const sent = [];
  const control = environment.createWhatsAppControl(async (suffix, request) => {
    assert.equal(suffix, "whatsapp");
    sent.push(request);
    return { ok: true };
  });
  const scenario = "walkthrough-e18-1440";
  const phone = "+5491134567824";
  const fieldId = "4c43ea1c-56b6-4d80-889c-63371d65d6f0";
  const otherId = "03ca36a5-e982-43f7-af7c-d8aeb9b54d01";
  const org = await control.begin(scenario, phone);
  const files = { [fieldId]: ["photo", "photoAlt"], [otherId]: ["document"] };
  await org("orgFormReply", { answers: {}, files, flowIndex: 0 });
  await org("orgInboundPhoto");
  await org("orgLostFormReply");
  assert.deepEqual(sent.slice(1), [
    { kind: "orgFormReply", scenario, phone, answers: {}, files, flowIndex: 0 },
    { kind: "orgInboundPhoto", scenario, phone },
    { kind: "orgLostFormReply", scenario, phone },
  ]);
  for (const files of [
    null, [], { invalid: ["photo"] }, { "00000000-0000-0000-0000-000000000000": ["photo"] },
    { [fieldId]: [] }, { [fieldId]: ["otro.png"] }, { [fieldId]: ["C:/foto.png"] }, { [fieldId]: [{ alias: "photo" }] },
    { [fieldId]: Array(6).fill("photo"), [otherId]: Array(5).fill("photoAlt") },
  ]) await assert.rejects(org("orgFormReply", { answers: {}, files }), /alias de la fixture/u);
  await assert.rejects(org("orgFormReply", { answers: { ["field_" + fieldId.replaceAll("-", "")]: null }, files }), /sin repetir preguntas/u);
  await assert.rejects(org("orgInboundPhoto", { files }), /parámetros/u);
  await assert.rejects(org("orgLostFormReply", { flowIndex: 1 }), /parámetros/u);
  assert.equal(sent.length, 4);
});

test("el control de prueba transporta las posiciones de E19 sin admitir sufijos ni respuestas fuera del perfil", async () => {
  const calls = [];
  const whatsapp = environment.createWhatsAppControl(async (_suffix, request) => { calls.push(request); return { ok: true }; });
  const org = await whatsapp.begin("walkthrough-e19-390", "+5491134567828");
  const base = "field_" + "b".repeat(32);
  const keys = Object.fromEntries(Array.from({ length: 449 }, (_, index) => ["field_" + (index + 1).toString(16).padStart(32, "0") + "_r1", "3"]));
  const answers = { [base + "_r0"]: "false", ...keys };
  await org("orgFormReply", { answers, flowIndex: 0 });
  assert.deepEqual(calls.at(-1).answers, answers);
  for (const invalid of [
    { [base + "_r11"]: "false" }, { [base + "_r01"]: "false" },
    { ...answers, [base + "_r10"]: "false" },
  ]) await assert.rejects(org("orgFormReply", { answers: invalid }), /por pregunta/u);
});
