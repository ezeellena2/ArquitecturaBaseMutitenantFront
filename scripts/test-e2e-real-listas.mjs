import assert from "node:assert/strict";
import { responsesForAction } from "./test-e2e-real-whatsapp-action.mjs";

/** Identidad de una fila de V7C. Exigir id cuando lo entrega la preparación y texto exacto si está disponible. */
export function listIdentity(scope, id, label) {
  const button = scope.locator(id ? `button[data-detail-id="${id}"]` : "button[data-detail-id]");
  if (!label) return button;
  const page = typeof scope.page === "function" ? scope.page() : scope;
  return button.filter({ has: page.getByText(label, { exact: true }) });
}

export function identityRow(page, identity) {
  return page.locator("tr, li").filter({ has: identity });
}

/** Nunca abrir la primera acción de la página. La ficha tiene que corresponder a la fila elegida. */
export async function openListDestination(page, { id, label, action, path }) {
  const button = listIdentity(page, id, label);
  const target = await button.getAttribute("data-detail-id");
  assert.ok(target);
  if (id) assert.equal(target, id);
  await identityRow(page, button).locator('button[data-slot="row-actions"]').click();
  await page.getByRole("menuitem", { name: action, exact: true }).click();
  await page.waitForURL((url) => url.pathname === path + "/" + target);
  return target;
}

export function openCompanyMembers(page, label, id) {
  return openListDestination(page, { id, label, path: "/org/empresas", action: "Ver miembros" });
}

export function openRoleEditor(page, label, id) {
  return openListDestination(page, { id, label, path: "/org/roles", action: "Editar" });
}

export function openOrganization(page, label, id) {
  return openListDestination(page, { id, label, path: "/plataforma/organizaciones", action: "Ver ficha completa" });
}

export async function visitAccount(page, id, label) {
  const button = listIdentity(page, id, label);
  const target = await button.getAttribute("data-detail-id");
  assert.ok(target);
  const [response] = await responsesForAction(page, [(reply) =>
    new URL(reply.url()).pathname === "/api/platform/accounts/" + target && reply.request().method() === "GET"], () => button.click());
  assert.equal(response.status(), 200);
  const account = await response.json();
  assert.equal(account.id, target);
  const route = "/plataforma/cuentas/" + target;
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("link", { name: "Abrir ficha", exact: true }).and(dialog.locator(`a[href="${route}"]`)).click();
  await page.waitForURL((url) => url.pathname === route);
  return account;
}

/** Las filas de historial y de Dueños son de consulta. Nunca buscar el motivo en un banner exterior. */
export async function inspectRow(page, button, values) {
  await button.click();
  const dialog = page.getByRole("dialog");
  for (const value of values) await dialog.getByText(value, { exact: true }).first().waitFor();
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
}

export function inspectOwner(page, email, id) {
  const panel = page.getByRole("tabpanel");
  // Las preparaciones sin id crean exactamente un Dueño en la organización.
  return inspectRow(page, listIdentity(panel, id), [email, "Activo"]);
}
