import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright";
import { assistantLogin } from "./assistant-real-ui.mjs";
import { baseUrl, createEnvironment } from "./recorrido-usuario-entorno.mjs";
import { e18Phones, formFileReply, fotosYDocumentosSteps } from "./recorrido-usuario-fotos-y-documentos.mjs";
import {
  chatLog, deliverForm, inboundForms, openChat, recordNumber, savedForm, sendFormFromChat,
} from "./recorrido-usuario-formularios.mjs";

const operator = "e2e-a1-operator@example.test";
const organization = "Empresa E2E";

async function sendReply(org, questions, flowIndex, files) {
  const reply = await org("orgFormReply", { ...formFileReply(questions, files), flowIndex });
  assert.equal(reply.status, 200, "La respuesta con archivos entró al webhook firmado.");
  await org("orgProcess");
  await org("orgDeliver");
}

async function rejectAndResend(page, { org, form, questions, conversationId, flowIndex, recordNumber: firstNumber }) {
  await openChat(page, baseUrl, conversationId);
  await sendFormFromChat(page, conversationId, form.name);
  const rejectedFlow = await deliverForm(org, flowIndex + 2);
  await sendReply(org, questions, rejectedFlow.index, { photos: ["badPhotoHash", "photoAlt"] });

  await openChat(page, baseUrl, conversationId);
  const log = chatLog(page);
  const resend = log.getByRole("button", { name: "Mandar de nuevo", exact: true }).last();
  await resend.waitFor();
  const afterRejection = await inboundForms(page, conversationId);
  const rejected = afterRejection.filter((item) => item.state === "Rejected" && item.errorCode === "Forms.Record.FileRejected");
  assert.equal(rejected.length, 1, "La foto con hash inválido rechazó la respuesta.");
  assert.equal(rejected[0].displayNumber ?? null, null, "El rechazo no tiene número.");
  assert.deepEqual(afterRejection.filter((item) => item.state === "Saved").map((item) => item.displayNumber), [firstNumber]);

  await resend.click();
  await sendFormFromChat(page, conversationId, form.name, { resend: true });
  const replacement = await deliverForm(org, rejectedFlow.index + 2);
  await sendReply(org, questions, replacement.index);
  const nextNumber = recordNumber(form.prefix, 2);
  await openChat(page, baseUrl, conversationId);
  await log.getByText(`Guardada como ${nextNumber}`, { exact: true }).first().waitFor();
  await savedForm(page, conversationId, nextNumber);
  return replacement.index;
}

async function lostReply(page, { org, form, questions, conversationId }, lastFlowIndex) {
  await openChat(page, baseUrl, conversationId);
  await sendFormFromChat(page, conversationId, form.name);
  const lost = await deliverForm(org, lastFlowIndex + 2);
  // Meta fecha el aviso en segundos enteros; debe caer después del envío, que guarda fracciones de segundo.
  await delay(1_100);
  for (const attempt of ["aviso de pérdida", "repetición del aviso"]) {
    assert.equal((await org("orgLostFormReply")).status, 200, `Entró ${attempt} firmado con 131052.`);
  }

  // El trabajo espera el timeout de entrega más su margen antes de buscar el reemplazo.
  const deadline = Date.now() + 120_000;
  const expectedCount = lost.index + 2;
  let result;
  do {
    result = await org("orgDeliver");
    if (result.flowsCount >= expectedCount) break;
    await delay(1_000);
  } while (Date.now() < deadline);
  assert.equal(result.flowsCount, expectedCount, "El webhook duplicado produjo un solo reenvío.");
  assert.equal(result.lastFlow.flowId, lost.flowId, "El reemplazo conserva la versión publicada.");
  assert.equal(result.lastFlow.flowName, lost.flowName, "El reemplazo conserva la identidad del Flow.");

  await sendReply(org, questions, result.lastFlow.index);
  const nextNumber = recordNumber(form.prefix, 3);
  await openChat(page, baseUrl, conversationId);
  await chatLog(page).getByText(`Guardada como ${nextNumber}`, { exact: true }).first().waitFor();
  await savedForm(page, conversationId, nextNumber);
  await deliverForm(org, expectedCount);
}

/** Usa el navegador, la API, PostgreSQL y el webhook de la copia aislada con Meta simulado. */
export async function runFotosYDocumentosRealE2E({ build = false } = {}) {
  const env = await createEnvironment({ build });
  let browser;
  try {
    await env.command("platform", { kind: "prepare" });
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({ ignoreHTTPSErrors: true, locale: "es-AR", viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const platformPage = await context.newPage();
    for (const tab of [page, platformPage]) tab.setDefaultTimeout(30_000);
    await page.goto(new URL("/alive", baseUrl).href);
    await assistantLogin(page, env, baseUrl, env.businessEmail, "business");
    await assistantLogin(platformPage, env, baseUrl, operator, "platform");
    const steps = fotosYDocumentosSteps({ page, platformPage, width: 1440, env, base: baseUrl,
      owner: env.businessEmail, operator, organization }, { customer: e18Phones.e2e, scenario: "e18-e2e-archivos" });

    for (const step of ["configuracion", "editor", "publicarYEnviar", "recibirRespuesta", "planilla", "visor", "detalleYDescarga"]) {
      const result = await steps[step]();
      process.stdout.write(`CHECK OK ${step} ${result}\n`);
    }
    const replacementIndex = await rejectAndResend(page, steps.state());
    process.stdout.write("CHECK OK E18-rechazo La respuesta rechazada quedó sin número y el reenvío guardó el siguiente.\n");
    await lostReply(page, steps.state(), replacementIndex);
    process.stdout.write("CHECK OK E18-perdida El aviso 131052 repetido reenvió una sola vez la misma versión.\n");
    for (const step of ["recibirFotoChat", "enviarPdfChat", "listaChat"]) {
      const result = await steps[step]();
      process.stdout.write(`CHECK OK ${step} ${result}\n`);
    }
  } finally {
    try { await browser?.close(); }
    finally { await env.stop(); }
  }
}
