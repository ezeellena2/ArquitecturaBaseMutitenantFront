import assert from "node:assert/strict";
import { assistantApi } from "./assistant-real-ui.mjs";
import { act, apiResponse } from "./recorrido-usuario-forms.mjs";

const settingsApi = "/api/platform/settings";
const zone = "Vigencia máxima de la cola de salida";
const reason = "Revisión de las vigencias de salida";
const fields = [
  ["botAutoReplyMinutes", "Respuestas automáticas del bot", 15, 20],
  ["chatAndTemplatesHours", "Mensajes de chat y plantillas", 24, 12],
  ["broadcastsHours", "Difusiones", 24, 36],
  ["accountNoticesAndAlertsHours", "Avisos de cuenta y alertas", 24, 18],
  ["mandatoryLegalNoticesHours", "Avisos legales obligatorios de baja o cierre", 72, 96],
];

export const outboxValidityDefinitions = [
  { id: "VIG-01", title: "Vigencias · Leer los cinco plazos y validar un valor fuera de rango", expected: "La sección muestra 15 minutos, 24 horas para cada plazo de chat, difusiones y avisos, y 72 para avisos legales. Rechaza 61 minutos para el bot." },
  { id: "VIG-02", title: "Vigencias · Guardar con motivo", expected: "Los cinco plazos nuevos se conservan al recargar y el motivo aparece en Auditoría." },
  { id: "VIG-03", title: "Vigencias · Resolver un conflicto de versión", expected: "Un guardado con una versión anterior recibe 409. «Ver lo nuevo» carga el plazo guardado sin sobrescribirlo." },
];

function inputs(page) {
  const section = page.getByRole("region", { name: zone, exact: true });
  return fields.map(([, label]) => section.getByRole("textbox", { name: label, exact: true }));
}

async function confirmSave(page, reasonText, status) {
  await page.getByRole("button", { name: "Guardar cambios", exact: true }).click();
  const confirmation = page.getByRole("dialog", { name: "¿Guardar la configuración?", exact: true });
  const reasonField = confirmation.getByRole("textbox", { name: /^Motivo/u });
  await reasonField.waitFor();
  await reasonField.fill(reasonText);
  const matchesSave = apiResponse("PUT", settingsApi);
  return act(page, (reply) => matchesSave(reply) && reply.status() !== 403,
    () => confirmation.getByRole("button", { name: "Guardar", exact: true }).click(), { status });
}

export async function runOutboxValidityJourney({ platformPage: page, base, width, record }) {
  const capture = () => page;
  const diagnostic = () => "Revisar Configuración de Plataforma y la respuesta del guardado.";
  const editor = inputs(page);
  await record("VIG-01", width, capture, async () => {
    await page.goto(new URL("/plataforma/configuracion", base).href);
    await editor[0].waitFor();
    assert.deepEqual(await Promise.all(editor.map((input) => input.inputValue())), fields.map(([, , initial]) => String(initial)));
    // La semilla no define contactos. El formulario global sigue pidiéndolos en su primer guardado.
    await page.getByRole("textbox", { name: "Correo de ventas", exact: true }).fill("ventas-475@example.test");
    await page.getByRole("textbox", { name: "Correo de soporte", exact: true }).fill("soporte-475@example.test");
    await editor[0].fill("61");
    await page.getByRole("button", { name: "Guardar cambios", exact: true }).click();
    await editor[0].and(page.locator('[aria-invalid="true"]')).waitFor();
    assert.equal(await page.getByRole("dialog", { name: "¿Guardar la configuración?" }).count(), 0);
    return "Mostró los cinco plazos iniciales y marcó el valor fuera de rango en su campo.";
  }, diagnostic);
  await record("VIG-02", width, capture, async () => {
    for (const [index, input] of editor.entries()) await input.fill(String(fields[index][3]));
    const saved = await confirmSave(page, reason, 200);
    const expected = Object.fromEntries(fields.map(([key, , , value]) => [key, value]));
    assert.deepEqual(saved.request().postDataJSON().outboxValidity, expected);
    await page.getByText("Guardamos la configuración.", { exact: true }).waitFor();
    await page.reload();
    await editor[0].waitFor();
    assert.deepEqual(await Promise.all(editor.map((input) => input.inputValue())), Object.values(expected).map(String));
    const audit = await assistantApi(page, { route: "/api/platform/audit" });
    assert.equal(audit.status, 200);
    assert.ok(audit.body.items.some((event) => event.reason === reason), "Auditoría conserva el motivo del guardado.");
    return "Guardó los cinco valores, los conservó después de recargar y dejó el motivo en Auditoría.";
  }, diagnostic);
  await record("VIG-03", width, capture, async () => {
    await editor[0].fill("27");
    const read = await assistantApi(page, { route: settingsApi });
    assert.equal(read.status, 200);
    const { consumerSignup, businessSignup, maxOwnedOrganizations, salesEmail, supportEmail, outboxValidity, version } = read.body;
    const newer = await assistantApi(page, { route: settingsApi, method: "PUT",
      body: { consumerSignup, businessSignup, maxOwnedOrganizations, salesEmail, supportEmail, version,
        outboxValidity: { ...outboxValidity, botAutoReplyMinutes: 30 }, reason: "Actualización concurrente de prueba" } });
    assert.equal(newer.status, 200);
    const rejected = await confirmSave(page, "Guardado de una revisión anterior", 409);
    const problem = await rejected.json();
    assert.equal(problem.code, "General.ConcurrencyConflict");
    const seeNew = page.getByRole("button", { name: "Ver lo nuevo", exact: true });
    await page.waitForFunction((button) => {
      const bounds = button.getBoundingClientRect();
      const visible = document.elementFromPoint(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
      return visible?.closest("button") === button;
    }, await seeNew.elementHandle(), { timeout: 5_000 });
    await seeNew.click();
    const discard = page.getByRole("dialog", { name: "¿Salir sin guardar?", exact: true });
    await discard.getByRole("button", { name: "Salir sin guardar", exact: true }).click();
    await discard.waitFor({ state: "hidden" });
    await editor[0].and(page.locator('input[value="30"]')).waitFor();
    assert.equal(await editor[0].inputValue(), "30");
    return "El guardado obsoleto dio 409 y la recarga recuperó el plazo de 30 minutos.";
  }, diagnostic);
}
