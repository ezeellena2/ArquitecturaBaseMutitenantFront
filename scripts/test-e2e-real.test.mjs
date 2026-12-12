import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { access, mkdtemp, readdir, readFile, rm, unlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { caseDelay as delay, caseStage, newCaseContext, runCase } from "./test-e2e-real-case.mjs";
import { pickupCode, plainTextBody } from "./test-e2e-real-mail.mjs";
import { acceptCurrentTerms, accountAddMethodName, ensureBusinessPageDraft, expectOrganizationModules, expectRecoveryEmailInUse, fillOtp, openAccountEmailDialog, waitForPrivateHeading } from "./test-e2e-real-ui.mjs";
import { waitForPlatformSession } from "./test-e2e-real-whatsapp-recovery.mjs";
import { reloadResponse, responsesForAction } from "./test-e2e-real-whatsapp-action.mjs";
import { acceptPublishedLegalAndReturn, assertPendingTerms, assertPublishedLegalVersion, assertPublishedTerms, observeLegalTransition, parseLegalPublicationReceipt } from "./test-e2e-real-legal.mjs";
import { fixtureChecks } from "./test-e2e-real-whatsapp-ipc.mjs";
import { runAssistantRealE2E } from "./test-e2e-real-assistant.mjs";
import { runActionsRealE2E } from "./test-e2e-real-acciones.mjs";
import { runFormsRealE2E } from "./test-e2e-real-forms.mjs";
import { runFormulariosRealE2E } from "./test-e2e-real-formularios.mjs";
import { runRespuestasRealE2E } from "./test-e2e-real-respuestas.mjs";
import { runDatosPersonasRealE2E } from "./test-e2e-real-datos-personas.mjs";
import { runCicloDeVidaRealE2E } from "./test-e2e-real-ciclo-de-vida.mjs";
import { runFotosYDocumentosRealE2E } from "./test-e2e-real-fotos-y-documentos.mjs";
import { runCondicionesCalculosLineasRealE2E } from "./test-e2e-real-condiciones-calculos-lineas.mjs";
import { runCargarWebRealE2E } from "./test-e2e-real-cargar-web.mjs";
import { runReportesRealE2E } from "./test-e2e-real-reportes.mjs";
import { runMcpRealE2E } from "./e2e/mcp.mjs";
import { acceptAssistantNoticeFromHome } from "./assistant-real-ui.mjs";
import { completeOperatorFactor } from "./platform-factor-real.mjs";
import { etapa9Cases } from "./test-e2e-real-e9.mjs";
import { chromium } from "playwright";
import { pickerButton } from "./e2e-pieza.mjs";

// Esta prueba arranca su propio AppHost y un PostgreSQL efímero, fuera del volumen Development.
// No intercepta peticiones ni simula sesiones. A8 conserva una cookie antigua firmada por el preparador aislado.
// Nunca imprime correos, cookies ni códigos.
const baseUrl = new URL("https://localtest.me:5174");
const appHostDirectory = fileURLToPath(new URL("../../ArquitecturaBaseMutitenant/src/ArquitecturaBaseMultitenant.AppHost/", import.meta.url));
const appHostProject = path.join(appHostDirectory, "ArquitecturaBaseMultitenant.AppHost.csproj");
const execFileAsync = promisify(execFile);
let pickupDirectory;
const liveNoticesCase = "SSE-PRE-E18:";
const operatorEmails = Object.fromEntries(["a2", "5a", "a1", "a3", "a8", "a9", "5b", "5c", "5d"]
  .map((key) => [key, `e2e-${key}-operator@example.test`]));

async function aspire(args, env = process.env) {
  const command = process.platform === "win32" ? "cmd.exe" : "aspire";
  const commandArgs = process.platform === "win32" ? ["/d", "/s", "/c", "aspire", ...args] : args;
  try {
    return await execFileAsync(command, commandArgs, {
      cwd: appHostDirectory,
      env,
      timeout: 300_000,
      maxBuffer: 10 * 1024 * 1024,
    });
  } catch (error) {
    // La salida de Aspire puede contener configuración; no propagarla al informe del test.
    throw new Error(`Falló Aspire (${args[0]}, código ${error?.code ?? "desconocido"}).`);
  }
}

async function waitForSetup(readyFile) {
  const deadline = Date.now() + 240_000;
  let nextStatusCheck = 0;
  while (Date.now() < deadline) {
    try {
      await access(readyFile);
      return;
    } catch (error) {
      if (error?.code !== "ENOENT") throw error;
    }
    if (Date.now() >= nextStatusCheck) {
      nextStatusCheck = Date.now() + 3_000;
      try {
        const { stdout, stderr } = await aspire(["logs", "e2e-setup", "--tail", "5", "--non-interactive"]);
        const failure = `${stdout}${stderr}`.match(/E2E setup failed \(([A-Za-z]+Exception)(?: ([0-9A-Z]{5}), constraint ([A-Za-z0-9_]+|none))?\)/);
        if (failure) {
          const detail = failure[2] ? `, SQLSTATE ${failure[2]}, constraint ${failure[3]}` : "";
          throw new Error(`El preparador E2E terminó con ${failure[1]}${detail} en la base aislada.`);
        }
      } catch (error) {
        if (!error?.message?.startsWith("Falló Aspire (logs")) throw error;
      }
    }
    await delay(500);
  }
  throw new Error("El preparador E2E no terminó correctamente en la base aislada.");
}

async function waitForAlive(request) {
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    try {
      const response = await request.get(new URL("/alive", baseUrl).href);
      if (response.status() === 200) return;
    } catch {
      // El proxy Vite aún puede estar arrancando.
    }
    await delay(500);
  }
  throw new Error("El front o la Api del AppHost E2E no quedaron listos.");
}

async function pickupFiles() {
  try {
    return (await readdir(pickupDirectory)).filter((name) => name.endsWith(".eml"));
  } catch (error) {
    if (error?.code === "ENOENT") return [];
    throw error;
  }
}

async function codeFromPickup(email, before) {
  const deadline = Date.now() + 95_000;
  const newFiles = new Set();
  const recipientFiles = new Set();
  const codeFiles = new Set();
  while (Date.now() < deadline) {
    for (const name of await pickupFiles()) {
      if (before.has(name)) continue;
      newFiles.add(name);
      const file = path.join(pickupDirectory, name);
      let eml;
      try { eml = await readFile(file, "utf8"); }
      catch (error) { if (error?.code === "ENOENT" || error?.code === "EBUSY") continue; throw error; }
      if (!eml.toLowerCase().includes(email.toLowerCase())) continue;
      recipientFiles.add(name);
      const code = pickupCode(eml);
      if (!code) continue; // Los avisos de cuenta comparten pickup con los códigos.
      codeFiles.add(name);
      await unlink(file);
      return code;
    }
    await delay(250);
  }
  throw new Error(`No llegó el .eml de este paso al pickup de la Api (archivos nuevos ${newFiles.size}, destinatario ${recipientFiles.size}, código legible ${codeFiles.size}).`);
}

async function recipientMessages(email, before) {
  const messages = [];
  for (const file of await pickupFiles()) {
    if (before.has(file)) continue;
    const eml = await readFile(path.join(pickupDirectory, file), "utf8");
    const to = eml.match(/^To: (.*)$/im)?.[1] ?? "";
    if (to.toLowerCase().includes(email.toLowerCase())) messages.push(eml);
  }
  return messages;
}

async function pickupCodeCount(email, before) {
  return (await recipientMessages(email, before)).filter((eml) => pickupCode(eml) !== null).length;
}

async function waitForAccountNotice(email, before, text) {
  for (let attempt = 0; attempt < 120; attempt++) {
    if ((await recipientMessages(email, before)).some((eml) => text.test(plainTextBody(eml) ?? ""))) return;
    await delay(250);
  }
  throw new Error("No llegó el aviso del cambio de cuenta al otro método verificado.");
}

async function confirmAccountMethod(page, email, action) {
  await page.getByRole("button", { name: `Acciones de ${email}`, exact: true }).click();
  await page.getByRole("menuitem", { name: action, exact: true }).click();
  const dialog = page.getByRole("dialog");
  assert.equal(await dialog.locator('input[inputmode="numeric"]').count(), 0, "La confirmación no tiene un paso de código.");
  const changed = page.waitForResponse((response) => /\/api\/me\/login-methods\/[^/]+(?:\/primary)?$/.test(new URL(response.url()).pathname)
    && response.request().method() === (action === "Hacer principal" ? "PUT" : "DELETE"));
  await dialog.getByRole("button", { name: action, exact: true }).click();
  assert.equal((await changed).status(), 204);
  await dialog.waitFor({ state: "hidden" });
  const methods = page.getByRole("region", { name: "Cómo entrás", exact: true });
  if (action === "Hacer principal") {
    const row = methods.getByRole("listitem").filter({ has: page.getByText(email, { exact: true }) });
    await row.getByText("Principal", { exact: true }).waitFor();
  } else {
    await methods.getByText(email, { exact: true }).waitFor({ state: "detached" });
    // /api/me relee por separado el correo del menú: tampoco debe quedar allí.
    await page.getByText(email, { exact: true }).first().waitFor({ state: "detached" });
  }
}

async function enterCode(page, code) {
  try {
    await fillOtp(page, code);
  } catch (error) {
    const state = await page.evaluate(() => ({
      path: location.pathname,
      codeInputs: [...document.querySelectorAll('input[autocomplete="one-time-code"]')].map((input) => ({ disabled: input.disabled })),
    })).catch(() => null);
    const diagnosticFile = path.join(".local/pre7/a9", `code-input-failure-${randomUUID()}.png`);
    await page.screenshot({ path: diagnosticFile }).catch(() => {});
    throw new Error(`No se pudieron completar las seis casillas del código (${error?.name ?? "Error"}; ${JSON.stringify(state)}; captura ${diagnosticFile}).`);
  }
}

async function invitationCommand(readyFile, data) {
  const commandFile = readyFile.replace(/\.ready$/, ".invitations.json");
  await rm(commandFile, { force: true });
  await rm(`${commandFile}.done`, { force: true });
  await writeFile(commandFile, JSON.stringify(data), { flag: "wx" });
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    try { return JSON.parse(await readFile(`${commandFile}.done`, "utf8")); }
    catch (error) { if (error?.code !== "ENOENT" && !(error instanceof SyntaxError)) throw error; }
    await delay(250);
  }
  try {
    const { stdout, stderr } = await aspire(["logs", "e2e-setup", "--tail", "10", "--non-interactive"]);
    const failure = `${stdout}${stderr}`.match(/E2E setup failed \(([A-Za-z]+Exception)(?: ([0-9A-Z]{5}), constraint ([A-Za-z0-9_]+|none))?\)/);
    if (failure) throw new Error(`El preparador E2E falló (${failure[1]}).`);
  } catch (error) {
    if (error?.message?.startsWith("El preparador E2E falló")) throw error;
    if (!error?.message?.startsWith("Falló Aspire (logs")) throw error;
  }
  throw new Error("El preparador no completó la orden de invitación en la base E2E.");
}

async function invitationFromPickup(email, before) {
  const deadline = Date.now() + 95_000;
  while (Date.now() < deadline) {
    for (const name of await pickupFiles()) {
      if (before.has(name)) continue;
      let eml;
      try { eml = await readFile(path.join(pickupDirectory, name), "utf8"); }
      catch (error) { if (error?.code === "ENOENT" || error?.code === "EBUSY") continue; throw error; }
      if (!eml.toLowerCase().includes(email.toLowerCase())) continue;
      const link = plainTextBody(eml)?.match(/https:\/\/[^\s]+\/invitacion#[A-Za-z0-9_-]+/)?.[0];
      if (!link) continue;
      const url = new URL(link);
      assert.equal(url.origin, baseUrl.origin, "La invitación debe apuntar al origen público configurado.");
      assert.equal(url.search, "", "El token no puede viajar en la query HTTP.");
      await unlink(path.join(pickupDirectory, name));
      return url.href;
    }
    await delay(250);
  }
  throw new Error("No llegó el .eml con el enlace real de invitación al pickup aislado.");
}

// Sin `organizationRole` (null), la persona entra solo con su rol en la empresa: un Administrador de empresa (B4).
async function inviteFromUsersPage(page, email, companyName, { organizationRole = "Dueño" } = {}) {
  await page.goto(new URL("/org/usuarios", baseUrl).href);
  await page.getByRole("button", { name: "Invitar usuario", exact: true }).click();
  const before = new Set(await pickupFiles());
  await page.getByRole("textbox", { name: "Correo", exact: true }).fill(email);
  // Los roles se eligen en la pieza múltiple (262): su botón se llama con el rótulo y lo elegido, cada rol es una `option` que
  // se marca sin cerrar la lista, y Escape la cierra.
  const dialog = page.getByRole("dialog");
  if (organizationRole) {
    await pickerButton(dialog, "Roles de la organización").click();
    await page.getByRole("option", { name: organizationRole, exact: true }).click();
    await page.keyboard.press("Escape");
  }
  if (companyName) {
    // Tablero Usuarios (Invitar): una sola Empresa con sus roles.
    await pickerButton(dialog, "Empresa").click();
    await page.getByRole("option", { name: companyName, exact: true }).click();
    await pickerButton(dialog, "Roles en la empresa").click();
    await page.getByRole("option", { name: "Administrador", exact: true }).click();
    await page.keyboard.press("Escape");
  }
  const responsePromise = page.waitForResponse((response) => new URL(response.url()).pathname === "/api/users/invitations"
    && response.request().method() === "POST");
  await page.getByRole("dialog").getByRole("button", { name: "Invitar", exact: true }).click();
  const response = await responsePromise;
  assert.equal(response.status(), 201, "Invitar desde Usuarios debe crear la invitación real.");
  const { invitationId, expiresAtUtc } = await response.json();
  assert.match(invitationId, /^[0-9a-f-]{36}$/i);
  assert.ok(Date.parse(expiresAtUtc) > Date.now(), "Invitar debe devolver cuándo vence la invitación.");
  await page.getByText(`Invitamos a ${email}. La invitación vence el `).waitFor();
  const link = await invitationFromPickup(email, before);
  return { invitationId, link };
}

async function expectPath(page, expected, step) {
  try {
    await page.waitForURL((url) => url.pathname === expected, { timeout: 20_000 });
  } catch {
    // No incluir query strings: pueden contener state, code u otros datos efímeros.
    throw new Error(`${step}: se esperaba ${expected}; ruta actual ${new URL(page.url()).pathname}.`);
  }
}

async function expectProfile(page, name, step) {
  try {
    await page.getByRole("button", { name: new RegExp(`, ${name}$`) }).waitFor({ timeout: 15_000 });
  } catch {
    throw new Error(`${step}: no apareció el perfil ${name}; ruta actual ${new URL(page.url()).pathname}.`);
  }
}

async function signOut(page, currentProfile) {
  await page.getByRole("button", { name: new RegExp(`, ${currentProfile}$`) }).click();
  await page.getByRole("menuitem", { name: "Salir" }).click();
  try {
    await page.getByRole("link", { name: "Ingresá", exact: true }).first().waitFor({ timeout: 20_000 });
  } catch {
    throw new Error("El cierre de sesión no volvió a la portada pública.");
  }
}

async function registerPerson(page, email = `e2e-account-${randomUUID()}@example.test`, onStage = () => {}, { opened = false, mobile = false, storefront = false } = {}) {
  onStage("abre registro");
  if (!opened) await page.goto(new URL("/registro", baseUrl).href);
  else {
    assert.equal(await page.getByRole("textbox", { name: "Correo electrónico" }).inputValue(), email);
    assert.equal(await page.getByRole("checkbox", { name: /Acepto los Términos/ }).isChecked(), false);
  }
  const terms = page.getByRole("checkbox", { name: /Acepto los Términos/ });
  await terms.check();
  const createAccount = page.getByRole("button", { name: "Crear cuenta", exact: true });
  await page.getByRole("textbox", { name: "Correo electrónico" }).fill(email);
  const before = new Set(await pickupFiles());
  let sentCode = false;
  for (let attempt = 0; attempt < 5; attempt++) {
    onStage("envía registro");
    const sent = page.waitForResponse((response) => new URL(response.url()).pathname === "/api/auth/signup"
      && response.request().method() === "POST");
    await createAccount.click({ timeout: 120_000 });
    const response = await sent;
    if (response.ok()) { sentCode = true; break; }
    const problem = await response.json();
    assert.equal(response.status(), 429);
    assert.equal(typeof problem.retryAfter, "number");
    onStage(`espera cooldown (${problem.retryAfter}s)`);
    await delay((problem.retryAfter + 1) * 1000);
  }
  assert.equal(sentCode, true, "El registro debe respetar el cooldown hasta que la API acepte el envío.");
  onStage("espera pantalla de código");
  await page.getByRole("heading", { name: "Revisá tu correo" }).waitFor();
  onStage("lee código de registro");
  await enterCode(page, await codeFromPickup(email, before));
  onStage("verifica código de registro");
  const verificationResponsePromise = page.waitForResponse((response) =>
    new URL(response.url()).pathname === "/api/auth/signup/verify" && response.request().method() === "POST");
  await page.getByRole("button", { name: "Verificar y crear la cuenta" }).click();
  const verificationResponse = await verificationResponsePromise;
  let verificationCode = "";
  if (!verificationResponse.ok()) {
    try { verificationCode = (await verificationResponse.json()).code ?? ""; }
    catch { /* El status basta para el diagnóstico del E2E. */ }
  }
  assert.equal(verificationResponse.status(), 204,
    `El código de registro respondió HTTP ${verificationResponse.status()}${verificationCode ? ` (${verificationCode})` : ""}.`);
  await expectPath(page, "/", "registro de cuenta 3b");
  if (storefront) return email;
  if (mobile) await page.getByRole("navigation", { name: "Secciones" }).waitFor();
  else await expectProfile(page, "Personal", "registro de cuenta 3b");
  return email;
}

async function registerBusinessByEmail(page, readyFile, onStage = () => {}, { email = `e2e-business-signup-${randomUUID()}@example.test`, opened = false, mobile = false, checkTaxErrors = false } = {}) {
  const organizationName = `Organización E2E ${randomUUID().slice(0, 8)}`;
  const slug = `e2e-${randomUUID().slice(0, 8)}`;
  onStage("abre registro empresarial");
  if (!opened) await page.goto(new URL("/registro/empresa", baseUrl).href);
  else {
    assert.equal(await page.getByRole("textbox", { name: "Tu correo electrónico" }).inputValue(), email);
    assert.equal(await page.getByRole("checkbox", { name: /Acepto los Términos/ }).isChecked(), false);
  }
  await page.getByRole("checkbox", { name: /Acepto los Términos/ }).check();
  await page.getByRole("textbox", { name: "Tu correo electrónico" }).fill(email);
  const before = new Set(await pickupFiles());
  let sentCode = false;
  for (let attempt = 0; attempt < 5; attempt++) {
    onStage("solicita código para registro empresarial");
    const sent = page.waitForResponse((response) => new URL(response.url()).pathname === "/api/auth/business-signup/code"
      && response.request().method() === "POST");
    await page.getByRole("button", { name: "Continuar", exact: true }).click({ timeout: 120_000 });
    const response = await sent;
    if (response.ok()) { sentCode = true; break; }
    const problem = await response.json();
    assert.equal(response.status(), 429);
    assert.equal(typeof problem.retryAfter, "number");
    onStage(`espera cooldown del registro empresarial (${problem.retryAfter}s)`);
    await delay((problem.retryAfter + 1) * 1000);
  }
  assert.equal(sentCode, true, "El registro empresarial debe respetar el cooldown hasta que la API acepte el envío.");
  await page.getByRole("heading", { name: "Revisá tu correo" }).waitFor();
  onStage("lee el código empresarial del .eml");
  await enterCode(page, await codeFromPickup(email, before));
  onStage("verifica el correo empresarial");
  const verified = page.waitForResponse((response) => new URL(response.url()).pathname === "/api/auth/business-signup/verify"
    && response.request().method() === "POST");
  await page.getByRole("button", { name: "Verificar", exact: true }).click();
  assert.equal((await verified).status(), 204, "La verificación de identidad empresarial debe crear o vincular la cuenta.");

  await page.getByRole("heading", { name: "Tu organización" }).waitFor();
  await page.getByRole("textbox", { name: "Nombre de la organización" }).fill(organizationName);
  await page.getByRole("textbox", { name: /Dirección de tu página/ }).fill(slug);
  await page.getByRole("textbox", { name: "Primera empresa" }).fill(`${organizationName} Centro`);
  await page.getByText("Disponible", { exact: true }).waitFor({ timeout: 10_000 });
  if (checkTaxErrors) {
    onStage("el registro distingue largo y verificador del CUIT opcional");
    const tax = page.getByRole("textbox", { name: "CUIT de la empresa", exact: true });
    await tax.fill("3333333333");
    await page.getByRole("button", { name: "Crear organización", exact: true }).click();
    await page.getByText("Revisá el CUIT: son 11 números.", { exact: true }).waitFor();
    await tax.fill("33333333333");
    await page.getByRole("button", { name: "Crear organización", exact: true }).click();
    await page.getByText("Ese CUIT no es válido: revisá los números.", { exact: true }).waitFor();
    await page.getByText("Revisá el CUIT: son 11 números.", { exact: true }).waitFor({ state: "detached" });
    await tax.fill("33333333339");
  }
  onStage("crea organización y primera empresa");
  const created = page.waitForResponse((response) => new URL(response.url()).pathname === "/api/auth/business-signup"
    && response.request().method() === "POST");
  await page.getByRole("button", { name: "Crear organización", exact: true }).click();
  const response = await created;
  assert.equal(response.status(), 200, "El registro debe crear la organización en la base aislada.");
  const result = await response.json();
  assert.equal(result.requiresApproval, false, "La base E2E debe permitir probar la organización activa.");
  await page.getByRole("heading", { name: `${organizationName} está lista`, exact: true }).waitFor();

  onStage("comprueba que el alta no creó Personal");
  const accesses = await invitationCommand(readyFile, { kind: "inspect-accesses", email });
  assert.equal(accesses.personalSpaces, 0, "El alta empresarial no debe crear un espacio Personal.");
  assert.equal(accesses.activeBusinessAccesses, 1, "La persona debe recibir acceso a la organización creada.");

  onStage("entra a la organización creada");
  await page.getByRole("button", { name: `Entrar a ${organizationName}`, exact: true }).click();
  await expectPath(page, "/org", "registro empresarial por correo");
  if (mobile) await page.getByRole("navigation", { name: "Secciones" }).waitFor();
  else await expectProfile(page, organizationName, "registro empresarial por correo");
  await page.reload();
  if (mobile) await page.getByRole("navigation", { name: "Secciones" }).waitFor();
  else await expectProfile(page, organizationName, "F5 luego del registro empresarial");
  onStage("el perfil muestra el nombre traducido del rol de sistema");
  if (mobile) {
    await page.getByRole("navigation", { name: "Secciones" }).getByRole("link", { name: "Más", exact: true }).click();
    await page.getByRole("list", { name: "Perfiles", exact: true })
      .getByRole("button", { name: `${organizationName} Dueño Perfil actual`, exact: true }).waitFor();
    await page.getByRole("navigation", { name: "Secciones" }).getByRole("link", { name: "Inicio", exact: true }).click();
  } else {
    await page.getByRole("button", { name: new RegExp(`, ${organizationName}$`) }).click();
    await page.getByRole("menuitemradio", { name: `${organizationName} Dueño`, exact: true }).waitFor();
    await page.keyboard.press("Escape");
  }
  return { email, organizationName };
}

async function openAccount(page, currentProfile = "Personal") {
  await page.getByRole("button", { name: new RegExp(`, ${currentProfile}$`) }).click();
  await page.getByRole("menuitem", { name: /^(Mi cuenta|My account)$/ }).click();
  try {
    await page.getByRole("heading", { name: /^(Mi cuenta|My account)$/ }).waitFor({ timeout: 10_000 });
    // La capacidad publicada decide la acción: correo solo o correo y teléfono.
    await page.getByRole("button", { name: accountAddMethodName }).waitFor({ timeout: 10_000 });
  } catch {
    throw new Error(`La cuenta 3b: /cuenta no terminó de cargar (ruta ${new URL(page.url()).pathname}).`);
  }
}

async function addPersonalEmail(page, originalEmail, { verify = true, onStage = () => {} } = {}) {
  const email = `e2e-personal-${randomUUID()}@example.test`;
  onStage("abre Agregar correo");
  const dialog = await openAccountEmailDialog(page);
  onStage("completa el correo nuevo");
  await dialog.getByRole("textbox", { name: "Correo", exact: true }).waitFor();
  await dialog.getByRole("textbox", { name: "Correo", exact: true }).fill(email);
  const before = new Set(await pickupFiles());
  const sent = page.waitForResponse((response) => new URL(response.url()).pathname === "/api/me/login-methods"
    && response.request().method() === "POST");
  await dialog.getByRole("button", { name: "Enviar código", exact: true }).click();
  onStage("espera respuesta al envío del correo nuevo");
  assert.equal((await sent).status(), 202, "La cuenta debe enviar el código al correo nuevo.");
  const code = await codeFromPickup(email, before);
  assert.equal(await pickupCodeCount(originalEmail, before), 0, "Agregar manda sólo el código del correo nuevo.");
  if (!verify) {
    onStage("recibe el código del método pendiente");
    await dialog.getByRole("button", { name: "Cancelar", exact: true }).click();
    await dialog.waitFor({ state: "hidden" });
    return email;
  }
  onStage("espera código del correo nuevo");
  await enterCode(page, code);
  const verifiedMethod = page.waitForResponse((response) => /\/api\/me\/login-methods\/[^/]+\/verify$/.test(new URL(response.url()).pathname)
    && response.request().method() === "POST");
  await dialog.getByRole("button", { name: "Verificar", exact: true }).click();
  assert.equal((await verifiedMethod).status(), 204, "El correo debe quedar verificado con su propio código.");
  await dialog.waitFor({ state: "hidden" });
  await page.getByText(email, { exact: true }).waitFor();
  await waitForAccountNotice(originalEmail, before, /agreg/i);
  return email;
}

async function publishNewTerms(readyFile) {
  const commandFile = readyFile.replace(/\.ready$/, ".legal.json");
  await writeFile(commandFile, JSON.stringify({ kind: "Terms" }), { flag: "wx" });
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    try { return parseLegalPublicationReceipt(await readFile(`${commandFile}.done`, "utf8")); }
    catch (error) { if (error?.code !== "ENOENT") throw error; }
    await delay(250);
  }
  throw new Error("La versión nueva no quedó publicada en la base propia del E2E.");
}

async function preparePlatform(readyFile) {
  const commandFile = readyFile.replace(/\.ready$/, ".platform.json");
  await writeFile(commandFile, JSON.stringify({ kind: "prepare" }), { flag: "wx" });
  for (let attempt = 0; attempt < 120; attempt++) {
    try { await access(`${commandFile}.done`); return; }
    catch (error) { if (error?.code !== "ENOENT") throw error; }
    await delay(250);
  }
  throw new Error("El preparador de Plataforma no terminó en la base aislada.");
}

async function preserveLegacyPublicSession(context, readyFile) {
  const commandFile = readyFile.replace(/\.ready$/, ".legacy-session.json");
  const resultFile = `${commandFile}.done`;
  await rm(commandFile, { force: true });
  await rm(resultFile, { force: true });
  await writeFile(commandFile, JSON.stringify({ kind: "issue-public-operator" }), { flag: "wx" });
  try {
    for (let attempt = 0; attempt < 120; attempt++) {
      let result;
      try { result = await readFile(resultFile, "utf8"); }
      catch (error) { if (error?.code !== "ENOENT") throw error; }
      if (result) {
        const cookie = JSON.parse(result);
        assert.equal(cookie.name, ".AspNetCore.Identity.Application");
        assert.equal(typeof cookie.value, "string");
        await context.addCookies([{ ...cookie, url: baseUrl.origin, httpOnly: true, secure: true, sameSite: "Lax" }]);
        return;
      }
      await delay(250);
    }
    throw new Error("El preparador no emitió la cookie antigua firmada de A8.");
  } finally {
    await rm(commandFile, { force: true });
    await rm(resultFile, { force: true });
  }
}

/** El primer factor por pantalla: el correo, el código del pickup y «Verificar». */
async function signInFirstFactor(page, email, access = "platform", onStage = () => {}) {
  page.setDefaultTimeout(30_000);
  await page.goto(new URL(access === "platform" ? "/plataforma" : access === "business" ? "/login/empresa" : "/login", baseUrl).href);
  await page.getByRole("textbox", { name: "Correo electrónico" }).fill(email);
  const before = new Set(await pickupFiles());
  await sendLoginCode(page, onStage);
  await page.getByRole("heading", { name: "Revisá tu correo" }).waitFor();
  await enterCode(page, await codeFromPickup(email, before));
  await page.getByRole("button", { name: "Verificar", exact: true }).click();
}

/**
 * El ingreso completo. E9: el operador completa el segundo factor (alta la primera vez) antes de entrar a Plataforma;
 * devuelve qué pidió («setup», «verify» o «recoveryCode»). `reauth: "manual"` deja «Confirmá que sos vos» al caso que lo prueba.
 */
async function loginThroughUi(page, email, access = "platform", onStage = () => {}, { factor = {}, reauth = "auto" } = {}) {
  await signInFirstFactor(page, email, access, onStage);
  const step = access === "platform" ? await completeOperatorFactor(page, email, { ...factor, confirmWhenAsked: reauth === "auto" }) : undefined;
  await expectPath(page, access === "platform" ? "/plataforma" : access === "business" ? "/org" : "/", "ingreso real desde pantalla");
  await acceptCurrentTerms(page);
  if (access === "platform") await settlePlatformHome(page, email, onStage);
  return step;
}

// El preparador (PlatformCommand.cs) deja a estos dos solo con «Ver organizaciones»: su Inicio no tiene el asistente.
const operatorsWithoutAssistant = new Set(["e2e-reduced@example.test", operatorEmails.a2]);

/**
 * En la compu, el Inicio de un operador con el asistente es el asistente: se espera que cargue y, la primera vez, se acepta su
 * aviso modal, que si abre tarde tapa lo que el caso toque después. En el teléfono el asistente vive en su sección.
 */
async function settlePlatformHome(page, email, onStage) {
  if (operatorsWithoutAssistant.has(email) || (page.viewportSize()?.width ?? 1280) < 768) return;
  await acceptAssistantNoticeFromHome(page, onStage);
}

async function platformNavigate(page, panel, link) {
  const button = page.getByRole("button", { name: panel, exact: true });
  await button.waitFor();
  if (await button.getAttribute("aria-expanded") !== "true") await button.click();
  await page.getByRole("navigation", { name: panel, exact: true }).getByRole("link", { name: link, exact: true }).click();
  await waitForPrivateHeading(page, link, () => acceptCurrentTerms(page));
}

async function openPlatformOrganization(page, name) {
  await platformNavigate(page, "Gestión", "Organizaciones");
  // Los recorridos anteriores crean organizaciones: el destino puede estar fuera de la primera página.
  await page.getByRole("searchbox", { name: "Buscar por nombre o correo", exact: true }).fill(name);
  await page.getByRole("link", { name, exact: true }).click();
  await page.getByRole("heading", { name, exact: true }).waitFor();
}

async function createPlatformOrganization(page, name, companyName, ownerEmail) {
  await platformNavigate(page, "Gestión", "Organizaciones");
  await page.getByRole("button", { name: "Crear organización", exact: true }).click();
  const creation = page.getByRole("dialog");
  await creation.getByRole("textbox", { name: "Nombre de la organización" }).fill(name);
  await creation.getByRole("textbox", { name: "Primera empresa" }).fill(companyName);
  await creation.getByRole("textbox", { name: "Correo del Dueño" }).fill(ownerEmail);
  await creation.getByRole("button", { name: "Crear organización", exact: true }).click();
  await creation.waitFor({ state: "hidden" });
  await openPlatformOrganization(page, name);
  await page.getByRole("tab", { name: /^Dueños/ }).click();
  await page.getByText("Invitación pendiente", { exact: true }).waitFor();
}

// 209 (base de la 12, segunda parte): suspender, reactivar y cerrar van en el ⋮ de la banda, que también se llama «Acciones
// de …». La acción de una fila de una pestaña (la página pública, un dominio) se busca en su `tabpanel`, que espera a que la
// fila llegue: si no, el ⋮ de la banda es el único a la vista y se abre ese menú.
async function confirmPlatformReason(page, action, { confirm = action, row = false } = {}) {
  const scope = row ? page.getByRole("tabpanel") : page;
  const direct = scope.getByRole("button", { name: action, exact: true });
  if (await direct.count()) await direct.click();
  else {
    try { await scope.getByRole("button", { name: /^Acciones de/ }).click(); }
    catch {
      const published = await page.getByText("Publicada", { exact: true }).filter({ visible: true }).count();
      const draft = await page.getByText("Borrador", { exact: true }).filter({ visible: true }).count();
      const blocked = await page.getByText("Bloqueada", { exact: true }).filter({ visible: true }).count();
      throw new Error(`${action}: no se pudo abrir Acciones (Publicada ${published}, Borrador ${draft}, Bloqueada ${blocked}).`);
    }
    try { await page.getByRole("menuitem", { name: action, exact: true }).click(); }
    catch { throw new Error(`${action}: no se pudo elegir la opción del menú de Acciones.`); }
  }
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("textbox", { name: /^Motivo/ }).fill("Verificación del recorrido real T25");
  await dialog.getByRole("button", { name: confirm, exact: true }).click();
  await dialog.waitFor({ state: "hidden" });
}

async function openPlatformAccount(page, name) {
  await platformNavigate(page, "Gestión", "Cuentas");
  await page.getByRole("searchbox", { name: "Buscar por nombre, correo o teléfono", exact: true }).fill(name);
  await page.getByRole("link", { name, exact: true }).click();
  await page.getByRole("heading", { name, exact: true }).waitFor();
}

async function sendLoginCode(page, onStage = () => {}) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const send = page.locator("form button[type=submit]").first();
    // Después de un 429 también debe terminar la cuenta regresiva de la UI. Se espera la acción con el timeout
    // normal antes de abrir el listener: sus 30 s miden la respuesta HTTP, no el tiempo de un botón aún apagado.
    onStage("espera el botón de envío habilitado");
    await send.click({ trial: true });
    const responsePromise = page.waitForResponse((response) =>
      new URL(response.url()).pathname === "/api/auth/login-code" && response.request().method() === "POST");
    await send.click();
    let response;
    try { response = await responsePromise; }
    catch (error) {
      const after = await page.evaluate(() => ({
        path: ["/", "/login", "/login/empresa", "/plataforma", "/auth/callback"].includes(location.pathname) ? location.pathname : "otra",
        events: window.loginSendEvents,
        email: [...document.querySelectorAll("input[type=email]")].map((input) => ({ valid: /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(input.value), invalid: input.getAttribute("aria-invalid"), focused: document.activeElement === input })),
        submits: [...document.querySelectorAll("form button[type=submit]")].map((button) => ({ disabled: button.disabled, focused: document.activeElement === button })),
      }));
      onStage(`envío sin respuesta diagnóstico ${JSON.stringify(after)}`);
      throw error;
    }
    if (response.ok()) return;
    const problem = await response.json();
    if (response.status() !== 429 || typeof problem.retryAfter !== "number")
      throw new Error(`El envío de ingreso falló (HTTP ${response.status()}).`);
    const code = typeof problem.code === "string" && /^[A-Za-z0-9.]+$/.test(problem.code) ? problem.code : "sin código";
    onStage(`respeta el límite de ingreso HTTP429 ${code} (${problem.retryAfter}s)`);
    // El límite es por destino, también después del código de baja; el recorrido lo respeta.
    await delay((problem.retryAfter + 1) * 1000);
  }
  throw new Error("El envío de ingreso no terminó después de respetar cinco cooldowns de la API.");
}

const accountTokens = new WeakMap();

test("registro real y puerta empresa usan un PostgreSQL aislado, front, Api y pickup sin mocks", { timeout: 2_700_000 }, async (t) => {
  const { stdout } = await aspire(["ps", "--format", "Json", "--non-interactive"]);
  assert.equal(JSON.parse(stdout).length, 0, "Detené el AppHost en ejecución antes de iniciar el E2E aislado.");

  pickupDirectory = await mkdtemp(path.join(os.tmpdir(), "arquitecturabase-e2e-"));
  const readyFile = path.join(pickupDirectory, `mt-e2e-${randomUUID()}.ready`);
  const businessEmail = `e2e-business-${randomUUID()}@example.test`;
  // El mismo Dueño conserva este método vinculado después de quitar el dominio en E5.
  const managedBusinessEmail = "e2e-managed@corp.example.test";
  let started = false;
  try {
    const e2eEnvironment = {
      ...process.env,
      MT_E2E_ISOLATED: "1",
      MT_E2E_BUSINESS_EMAIL: businessEmail,
      MT_E2E_PICKUP_DIR: pickupDirectory,
      MT_E2E_READY_FILE: readyFile,
    };
    started = true;
    await aspire(["run", "--detach", "--no-build", "--non-interactive", "--nologo", "--format", "Json", "--apphost", appHostProject], e2eEnvironment);
    await waitForSetup(readyFile);

    const browser = await chromium.launch({ headless: true });
    try {
      const context = await newCaseContext(browser, { ignoreHTTPSErrors: true, locale: "es-AR" });
      const page = await context.newPage();
      await waitForAlive(context.request);

      const onlyCase = process.env.MT_E2E_ONLY_CASE;
      const focusedAccessCases = onlyCase && onlyCase.split(",").every((term) => ["A1:", "A8:", liveNoticesCase].includes(term.trim()));
      // Los recorridos de acceso dirigidos usan la cuenta que ya creó RealE2ESetup.
      const signupEmail = focusedAccessCases ? businessEmail : `e2e-${randomUUID()}@example.test`;
      if (!focusedAccessCases) {
      await page.goto(new URL("/registro", baseUrl).href);
      await page.getByRole("checkbox", { name: /Acepto los Términos/ }).check();
      await page.getByRole("textbox", { name: "Correo electrónico" }).fill(signupEmail);
      const signupBefore = new Set(await pickupFiles());
      await page.getByRole("button", { name: "Crear cuenta" }).click();
      await page.getByRole("heading", { name: "Revisá tu correo" }).waitFor();
      await enterCode(page, await codeFromPickup(signupEmail, signupBefore));
      await page.getByRole("button", { name: "Verificar y crear la cuenta" }).click();
      await expectPath(page, "/", "registro por código");
      await expectProfile(page, "Personal", "registro por código");
      await signOut(page, "Personal");

      await page.goto(new URL("/login/empresa", baseUrl).href);
      await page.getByRole("textbox", { name: "Correo electrónico" }).fill(businessEmail);
      const businessBefore = new Set(await pickupFiles());
      await page.getByRole("button", { name: "Enviar código" }).click();
      await page.getByRole("heading", { name: "Revisá tu correo" }).waitFor();
      await enterCode(page, await codeFromPickup(businessEmail, businessBefore));
      await page.getByRole("button", { name: "Verificar" }).click();
      await expectPath(page, "/org", "ingreso de empresa");
      await expectProfile(page, "Empresa E2E", "ingreso de empresa");

      await page.reload();
      await expectPath(page, "/org", "F5 en empresa");
      await expectProfile(page, "Empresa E2E", "F5 en empresa");
      await openAccount(page, "Empresa E2E");
      await page.reload();
      await expectProfile(page, "Empresa E2E", "F5 en Mi cuenta desde empresa");
      await page.getByRole("button", { name: /, Empresa E2E$/ }).click();
      await page.getByRole("menuitemradio", { name: /Personal/ }).click();
      await expectPath(page, "/", "cambio desde Perfiles");
      await expectProfile(page, "Personal", "cambio desde Perfiles");
      await signOut(page, "Personal");
      }


      // Cada recorrido usa una identidad/contexto propios; un fallo no saltea los otros.
      const e2eCompanyName = "Sucursal E2E";
      let e2eOrganizationName = "Empresa E2E";
      let e2eCompanyId;
      await preparePlatform(readyFile);
      const accountCases = [
        [`${liveNoticesCase} las tres puertas abren avisos y una pestaña cierra su stream al cambiar de acceso`, async (accountPage, setStage) => {
          const live = (page, pathname) => page.waitForResponse((response) =>
            new URL(response.url()).pathname === pathname
            && response.status() === 200
            && response.headers()["content-type"]?.startsWith("text/event-stream"), { timeout: 20_000 });
          const opened = async (response, cookie = false) => {
            const request = response.request();
            assert.equal(new URL(request.url()).search, "", "El stream abre con la URL sin parámetros.");
            const cacheDirectives = (response.headers()["cache-control"] ?? "").toLowerCase().split(",").map((part) => part.trim());
            assert.ok(cacheDirectives.includes("no-store"), "La respuesta SSE incluye la directiva no-store.");
            if (cookie) {
              assert.ok((await request.headerValue("cookie"))?.includes(".AspNetCore.Identity.Platform="),
                "El navegador envía la cookie de Plataforma.");
            } else {
              assert.ok((await request.headerValue("authorization"))?.startsWith("Bearer "),
                "El navegador envía la autorización por encabezado.");
            }
            return request;
          };
          const closed = (page, previous) => page.waitForEvent("requestfailed", {
            predicate: (request) => request === previous, timeout: 15_000,
          });
          const path = "/api/live-notices";
          await accountPage.setViewportSize({ width: 1440, height: 900 });
          setStage("abre los avisos como Empresa con la API y el login reales");
          const [business] = await Promise.all([live(accountPage, path), loginThroughUi(accountPage, businessEmail, "business", setStage)]);
          const businessRequest = await opened(business);

          setStage("cambia a Persona en la misma pestaña y cancela la conexión de Empresa");
          await expectProfile(accountPage, "Empresa E2E", "selector de perfil de Empresa");
          await accountPage.getByRole("button", { name: /, Empresa E2E$/ }).click();
          const [personal] = await Promise.all([
            live(accountPage, path), closed(accountPage, businessRequest),
            accountPage.getByRole("menuitemradio", { name: /Personal/ }).click(),
          ]);
          await expectPath(accountPage, "/", "perfil Persona");
          const personalRequest = await opened(personal);

          setStage("vuelve a Empresa desde Más a 390 px y cancela la conexión de Persona");
          await accountPage.setViewportSize({ width: 390, height: 844 });
          await accountPage.getByRole("navigation", { name: "Secciones" }).getByRole("link", { name: "Más" }).click();
          await expectPath(accountPage, "/mas", "perfiles del teléfono");
          const profiles = accountPage.getByRole("list", { name: "Perfiles", exact: true });
          const [mobileBusiness] = await Promise.all([
            live(accountPage, path), closed(accountPage, personalRequest),
            profiles.getByRole("button", { name: /Empresa E2E/ }).click(),
          ]);
          await expectPath(accountPage, "/org", "vuelta a Empresa desde el teléfono");
          await opened(mobileBusiness);

          const platform = await accountPage.context().newPage();
          try {
            setStage("abre los avisos de Plataforma con su cookie de operador");
            await platform.setViewportSize({ width: 1440, height: 900 });
            const [platformResponse] = await Promise.all([
              live(platform, "/api/platform/live-notices"),
              loginThroughUi(platform, operatorEmails.a2, "platform", setStage),
            ]);
            await opened(platformResponse, true);
          } finally {
            await platform.close();
          }
        }],
        ["A8: sesiones antiguas abren ambas puertas y conservan Plataforma a 1440 y 390", async (platformPage, setStage) => {
          const person = await registerBusinessByEmail(platformPage, readyFile, setStage);
          setStage("sale de la organización recién registrada para probar el operador antiguo");
          await signOut(platformPage, person.organizationName);
          await loginThroughUi(platformPage, operatorEmails.a8, "platform", setStage);
          await acceptAssistantNoticeFromHome(platformPage, setStage);
          const publicPage = await platformPage.context().newPage();
          publicPage.setDefaultTimeout(30_000);
          try {
            for (const width of [1440, 390]) {
              for (const [door, link, email, profile] of [
                ["consumer", "Ingresar", person.email, "Personal"],
                ["business", "Ingresá como empresa", person.email, person.organizationName],
              ]) {
                await publicPage.setViewportSize({ width, height: width === 390 ? 844 : 900 });
                setStage(`conserva una cookie pública de operador anterior a A3, ${door} a ${width}`);
                // Esperar la recuperación inicial de la portada antes de conservar el legado:
                // tiene que descartarlo la puerta que se toca, también la de empresa.
                await publicPage.goto(baseUrl.href);
                const entry = publicPage.getByRole("link", { name: link, exact: true }).first();
                await entry.waitFor();
                await preserveLegacyPublicSession(publicPage.context(), readyFile);
                const before = await publicPage.context().cookies(baseUrl.href);
                assert.ok(before.some((cookie) => cookie.name === ".AspNetCore.Identity.Application"));
                assert.ok(before.some((cookie) => cookie.name === ".AspNetCore.Identity.Platform"));
                await entry.click();
                await publicPage.getByRole("textbox", { name: "Correo electrónico" }).waitFor();
                const after = await publicPage.context().cookies(baseUrl.href);
                assert.equal(after.some((cookie) => cookie.name === ".AspNetCore.Identity.Application"), false);
                assert.ok(after.some((cookie) => cookie.name === ".AspNetCore.Identity.Platform"));
                assert.equal(await publicPage.getByRole("heading", { name: "No pudimos iniciar tu sesión", exact: true }).count(), 0);
                assert.equal(await publicPage.getByRole("link", { name: "Ir a Plataforma", exact: true }).count(), 0);
                setStage(`otra cuenta entra por ${door} con código, después de descartar sólo la cookie antigua`);
                await publicPage.getByRole("textbox", { name: "Correo electrónico" }).fill(email);
                const pickupBefore = new Set(await pickupFiles());
                await sendLoginCode(publicPage, setStage);
                await publicPage.getByRole("heading", { name: "Revisá tu correo" }).waitFor();
                await enterCode(publicPage, await codeFromPickup(email, pickupBefore));
                await publicPage.getByRole("button", { name: "Verificar", exact: true }).click();
                await expectPath(publicPage, door === "business" ? "/org" : "/", `ingreso ${door} con sesión antigua`);
                if (width === 390) await publicPage.getByRole("navigation", { name: "Secciones" }).waitFor();
                else await expectProfile(publicPage, profile, `ingreso ${door} con navegador que conservaba una sesión antigua`);
                assert.equal(await publicPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
                await platformPage.reload();
                await expectProfile(platformPage, "Plataforma", "descartar el legado conserva la cookie independiente");
                await publicPage.setViewportSize({ width: 1440, height: 900 });
                await expectProfile(publicPage, profile, "confirma la cuenta elegida después de ingresar");
                setStage(`sale explícitamente del perfil ${door} a ${width}`);
                await signOut(publicPage, profile);
              }
            }
            setStage("sale de Plataforma después de conservar ambas puertas públicas");
            await signOut(platformPage, "Plataforma");
          } finally { await publicPage.close(); }
        }],
        ["A9: el Dueño invitado ingresa con código sin abrir el enlace a 1440 y 390", async (platformPage, setStage) => {
          await loginThroughUi(platformPage, operatorEmails.a9, "platform", setStage);
          const invited = await platformPage.context().newPage();
          invited.setDefaultTimeout(30_000);
          try {
            for (const width of [1440, 390]) {
              for (const door of ["business", "consumer"]) {
                const ownerEmail = `e2e-invited-login-${randomUUID()}@example.test`;
                const organization = `Invitada A9 ${randomUUID().slice(0, 8)}`;
                const company = `Empresa ${organization}`;
                setStage(`Plataforma crea una organización e invita un Dueño sin cuenta, ${door} a ${width}`);
                await createPlatformOrganization(platformPage, organization, company, ownerEmail);
                const otherOrganization = door === "business" && width === 1440 ? `${organization} Segunda` : null;
                if (otherOrganization) {
                  setStage("el mismo correo recibe otra invitación vigente de otra organización");
                  await createPlatformOrganization(platformPage, otherOrganization, `${company} Segunda`, ownerEmail);
                }

                setStage(`el invitado toca la puerta ${door} y pide el código, sin leer ni abrir el enlace`);
                await invited.setViewportSize({ width, height: width === 390 ? 844 : 900 });
                await invited.goto(baseUrl.href);
                await invited.getByRole("link", { name: door === "business" ? "Ingresá como empresa" : "Ingresar", exact: true }).first().click();
                await invited.getByRole("textbox", { name: "Correo electrónico" }).fill(ownerEmail);
                const before = new Set(await pickupFiles());
                await sendLoginCode(invited, setStage);
                await invited.getByRole("heading", { name: "Revisá tu correo" }).waitFor();
                await enterCode(invited, await codeFromPickup(ownerEmail, before));
                const verified = invited.waitForResponse((response) => new URL(response.url()).pathname === "/api/auth/login-code/verify"
                  && response.request().method() === "POST");
                await invited.getByRole("button", { name: "Verificar", exact: true }).click();
                const verification = await verified;
                if (verification.status() !== 200) {
                  const problem = await verification.json();
                  const reason = typeof problem.code === "string" && /^[A-Za-z0-9.]+$/.test(problem.code) ? problem.code : "sin código";
                  throw new Error(`El código del invitado respondió HTTP ${verification.status()} ${reason}.`);
                }

                setStage("la cuenta y la invitación quedan vinculadas, y pide consentimiento antes de entrar");
                await expectPath(invited, "/aceptar-terminos", "ingreso invitado sin aceptar términos antes");
                setStage("muestra la pantalla de términos del invitado");
                await invited.getByRole("heading", { name: "Actualizamos los términos", exact: true }).waitFor();
                const agreement = invited.getByRole("checkbox", { name: /Leí y acepto/ });
                assert.equal(await agreement.isChecked(), false);
                setStage("sin marcar la casilla exige la aceptación al invitado");
                await invited.getByRole("button", { name: "Aceptar y seguir", exact: true }).click();
                await invited.getByRole("alert").filter({ hasText: "Aceptá los Términos y la Política de privacidad." }).waitFor();
                setStage("acepta explícitamente los términos y entra por su puerta");
                await agreement.check();
                await invited.getByRole("button", { name: "Aceptar y seguir", exact: true }).click();
                await expectPath(invited, door === "business" ? "/org" : "/", "invitado entra después de aceptar los términos");
                if (width === 390) await invited.getByRole("navigation", { name: "Secciones" }).waitFor();
                else await expectProfile(invited, door === "business" ? organization : "Personal", "ingreso por la puerta elegida");
                assert.equal(await invited.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
                const accesses = await invitationCommand(readyFile, { kind: "inspect-accesses", email: ownerEmail });
                assert.equal(accesses.activeBusinessAccesses, otherOrganization ? 2 : 1, "El código acepta todas las invitaciones vigentes también por Persona.");
                assert.equal(accesses.personalSpaces, door === "consumer" ? 1 : 0, "Personal nace sólo por su puerta.");
                if (otherOrganization) {
                  setStage("las dos organizaciones aceptadas aparecen en Perfiles");
                  await invited.getByRole("button", { name: new RegExp(`, ${organization}$`) }).click();
                  await invited.getByRole("menuitemradio", { name: new RegExp(otherOrganization) }).waitFor();
                  await invited.keyboard.press("Escape");
                }
                setStage("F5 conserva el perfil del invitado después de aceptar");
                await invited.reload();
                if (width === 390) await invited.getByRole("navigation", { name: "Secciones" }).waitFor();
                else await expectProfile(invited, door === "business" ? organization : "Personal", "F5 conserva el ingreso del invitado");
                for (const acceptedOrganization of [organization, ...(otherOrganization ? [otherOrganization] : [])]) {
                  setStage("Plataforma muestra al Dueño aceptado y activo");
                  await openPlatformOrganization(platformPage, acceptedOrganization);
                  // La aceptación ocurrió en otra pestaña: F5 relee la ficha sin reutilizar sus 30 s de caché.
                  await platformPage.reload();
                  await platformPage.getByRole("heading", { name: acceptedOrganization, exact: true }).waitFor();
                  await platformPage.getByRole("tab", { name: /^Dueños/ }).click();
                  // Tablero Dueños: el correo es el detalle de la fila, no un enlace a Cuentas.
                  const owner = platformPage.getByRole("row").filter({ hasText: ownerEmail });
                  await owner.getByText(ownerEmail, { exact: true }).waitFor();
                  await owner.getByText("Activo", { exact: true }).waitFor();
                }
                setStage("el invitado sale antes de probar la otra puerta");
                await invited.setViewportSize({ width: 1440, height: 900 });
                await signOut(invited, door === "business" ? organization : "Personal");
              }
            }
          } catch (error) {
            const diagnosticFile = path.join(".local/pre7/a9", `real-failure-${randomUUID()}.png`);
            await invited.screenshot({ path: diagnosticFile }).catch(() => {});
            await platformPage.screenshot({ path: diagnosticFile.replace(/\.png$/, "-plataforma.png") }).catch(() => {});
            console.info(`A9: ruta del invitado ${new URL(invited.url()).pathname}; captura ${diagnosticFile}.`);
            throw error;
          } finally { await invited.close(); }
        }],
        ...[1440, 390].map((width) => [`A10: CUIT con mensajes por causa y tipo fiscal de la organización a ${width}`, async (accountPage, setStage) => {
          await accountPage.setViewportSize({ width, height: width === 390 ? 844 : 900 });
          const business = await registerBusinessByEmail(accountPage, readyFile, setStage, { mobile: width === 390, checkTaxErrors: true });
          const companyName = `${business.organizationName} Centro`;
          setStage("la primera empresa guarda el CUIT válido del registro");
          await accountPage.goto(new URL("/org/empresas", baseUrl).href);
          // En teléfono el enlace incluye nombre, CUIT, zona y estado de la fila.
          await accountPage.getByRole("link", { name: companyName }).click();
          await accountPage.getByRole("heading", { name: companyName, exact: true }).waitFor();
          const companyPath = new URL(accountPage.url()).pathname;
          const companyId = companyPath.split("/").at(-1);
          assert.match(companyId, /^[0-9a-f-]{36}$/i);
          if (width === 390) {
            await accountPage.getByRole("button", { name: "Más acciones", exact: true }).click();
            await accountPage.getByRole("menuitem", { name: "Editar empresa", exact: true }).click();
          } else await accountPage.getByRole("button", { name: "Editar empresa", exact: true }).click();
          const edit = accountPage.getByRole("dialog");
          const tax = edit.getByRole("textbox", { name: "CUIT", exact: true });
          assert.equal((await tax.inputValue()).replace(/\D/g, ""), "33333333339");
          setStage("editar distingue diez dígitos de once con verificador incorrecto");
          await tax.fill("3333333333");
          await edit.getByRole("button", { name: "Guardar cambios", exact: true }).click();
          await edit.getByText("Revisá el CUIT: son 11 números.", { exact: true }).waitFor();
          await tax.fill("33333333333");
          await edit.getByRole("button", { name: "Guardar cambios", exact: true }).click();
          await edit.getByText("Ese CUIT no es válido: revisá los números.", { exact: true }).waitFor();
          await edit.getByText("Revisá el CUIT: son 11 números.", { exact: true }).waitFor({ state: "detached" });
          await tax.fill("30715554441");
          const saved = accountPage.waitForResponse((response) => new URL(response.url()).pathname === `/api/companies/${companyId}`
            && response.request().method() === "PUT");
          await edit.getByRole("button", { name: "Guardar cambios", exact: true }).click();
          const savedResponse = await saved;
          assert.equal(savedResponse.status(), 200);
          await edit.waitFor({ state: "hidden" });
          await accountPage.getByText("CUIT 30-71555444-1", { exact: true }).first().waitFor();
          const companyRead = accountPage.waitForResponse((response) => new URL(response.url()).pathname === `/api/companies/${companyId}`
            && response.request().method() === "GET").then(response => response.json());
          await accountPage.reload();
          assert.deepEqual((await companyRead).taxId, { country: "AR", type: "AR-CUIT", number: "30715554441" });
          await accountPage.getByText("CUIT 30-71555444-1", { exact: true }).first().waitFor();
          assert.equal(await accountPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);

          setStage("cambia sólo la región de la organización, sin cambiar la cultura personal");
          await accountPage.goto(new URL("/org/configuracion", baseUrl).href);
          await pickerButton(accountPage, "Idioma y región predeterminados").click();
          await accountPage.getByRole("option", { name: /^(English|Inglés) \(United States|Estados Unidos/ }).click();
          const configured = accountPage.waitForResponse((response) => new URL(response.url()).pathname === "/api/organization/settings"
            && response.request().method() === "PUT");
          await accountPage.getByRole("button", { name: "Guardar cambios", exact: true }).click();
          assert.equal((await configured).status(), 200);
          assert.equal(await accountPage.locator("html").getAttribute("lang"), "es");
          setStage("sin tipo empresarial del país, Crear empresa oculta el campo fiscal");
          await accountPage.goto(new URL("/org/empresas", baseUrl).href);
          await accountPage.getByRole("button", { name: "Crear empresa", exact: true }).click();
          const create = accountPage.getByRole("dialog");
          await create.getByRole("textbox", { name: "Nombre", exact: true }).waitFor();
          await create.getByRole("textbox", { name: "CUIT", exact: true }).waitFor({ state: "detached" });
          assert.equal(await create.getByRole("textbox").count(), 1);
          await create.getByRole("button", { name: "Cancelar", exact: true }).click();
          await create.waitFor({ state: "hidden" });
          setStage("editar otro dato conserva el CUIT guardado aunque el país ya no lo ofrezca");
          await accountPage.getByRole("link", { name: companyName }).click();
          if (width === 390) {
            await accountPage.getByRole("button", { name: "Más acciones", exact: true }).click();
            await accountPage.getByRole("menuitem", { name: "Editar empresa", exact: true }).click();
          } else await accountPage.getByRole("button", { name: "Editar empresa", exact: true }).click();
          const preserved = accountPage.getByRole("dialog");
          await preserved.getByRole("textbox", { name: "CUIT", exact: true }).waitFor({ state: "detached" });
          const updatedName = `${companyName} actualizada`;
          await preserved.getByRole("textbox", { name: "Nombre", exact: true }).fill(updatedName);
          const updated = accountPage.waitForResponse((response) => new URL(response.url()).pathname === `/api/companies/${companyId}`
            && response.request().method() === "PUT");
          await preserved.getByRole("button", { name: "Guardar cambios", exact: true }).click();
          const updateResponse = await updated;
          assert.equal(updateResponse.status(), 200);
          assert.equal(updateResponse.request().postDataJSON().taxIdNumber, "30715554441");
          await accountPage.getByRole("heading", { name: updatedName, exact: true }).waitFor();
          const preservedRead = accountPage.waitForResponse((response) => new URL(response.url()).pathname === `/api/companies/${companyId}`
            && response.request().method() === "GET").then(response => response.json());
          await accountPage.reload();
          assert.deepEqual((await preservedRead).taxId, { country: "AR", type: "AR-CUIT", number: "30715554441" });
          await accountPage.getByRole("heading", { name: updatedName, exact: true }).waitFor();
          assert.equal(await accountPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
        }]),
        ...[1440, 390].map((width) => [`A6: nombre y apellido independientes y persistentes a ${width}`, async (accountPage, setStage) => {
          const email = await registerPerson(accountPage, undefined, setStage);
          await openAccount(accountPage);
          await accountPage.setViewportSize({ width, height: width === 390 ? 844 : 900 });
          const parts = [
            ["María José", "de la Cruz", "María José de la Cruz"],
            ["", "O’Neill", "O’Neill"],
            ["李", "", "李"],
            ["", "", null],
          ];
          for (const [firstName, lastName, displayName] of parts) {
            setStage("guarda las dos partes opcionales desde Tus datos");
            await accountPage.getByRole("textbox", { name: "Nombre", exact: true }).fill(firstName);
            await accountPage.getByRole("textbox", { name: "Apellido", exact: true }).fill(lastName);
            const saved = accountPage.waitForResponse((response) => new URL(response.url()).pathname === "/api/me" && response.request().method() === "PUT");
            await accountPage.getByRole("button", { name: "Guardar cambios", exact: true }).click();
            const response = await saved;
            assert.equal(response.status(), 200);
            const sent = response.request().postDataJSON();
            assert.equal(sent.firstName, firstName || null);
            assert.equal(sent.lastName, lastName || null);
            assert.equal(Object.hasOwn(sent, "displayName"), false);
            await accountPage.getByRole("button", { name: "Guardar cambios", exact: true }).waitFor({ state: "visible" });
            await accountPage.waitForFunction(() => [...document.querySelectorAll("button")].some((button) => button.textContent === "Guardar cambios" && button.disabled));
            setStage("F5 conserva partes y el nombre armado por la API");
            const reread = accountPage.waitForResponse((response) => new URL(response.url()).pathname === "/api/me" && response.request().method() === "GET");
            await accountPage.reload();
            const profile = await (await reread).json();
            assert.equal(profile.firstName, firstName || null);
            assert.equal(profile.lastName, lastName || null);
            assert.equal(profile.displayName, displayName);
            assert.equal(await accountPage.getByRole("textbox", { name: "Nombre", exact: true }).inputValue(), firstName);
            assert.equal(await accountPage.getByRole("textbox", { name: "Apellido", exact: true }).inputValue(), lastName);
            setStage("el menú muestra DisplayName o el contacto de respaldo");
            if (width === 390) {
              await accountPage.getByRole("link", { name: "Volver a Más", exact: true }).click();
              await accountPage.getByText(displayName ?? email, { exact: true }).first().waitFor();
              await accountPage.getByRole("link", { name: "Mi cuenta", exact: true }).click();
            } else {
              await accountPage.getByRole("button", { name: `${displayName ?? email}, Personal`, exact: true }).waitFor();
            }
          }
        }]),
        ...[1440, 390].map((width) => [`A2: correo sin cuenta, registro ocupado, recuperación y agregar a ${width}`, async (accountPage, setStage) => {
          await accountPage.setViewportSize({ width, height: width === 390 ? 844 : 900 });
          const email = `e2e-a2-${randomUUID()}@example.test`;
          setStage("ingresa un correo sin cuenta y sigue el enlace a registro");
          await accountPage.goto(new URL("/login", baseUrl).href);
          await accountPage.getByRole("textbox", { name: "Correo electrónico" }).fill(email);
          const before = new Set(await pickupFiles());
          const rejected = accountPage.waitForResponse((response) => new URL(response.url()).pathname === "/api/auth/login-code" && response.request().method() === "POST");
          await accountPage.getByRole("button", { name: "Enviar código", exact: true }).click();
          assert.equal((await rejected).status(), 400);
          await accountPage.getByText("No hay una cuenta con ese correo.", { exact: true }).waitFor();
          assert.equal(await accountPage.getByRole("textbox", { name: "Código 1" }).count(), 0);
          assert.equal((await recipientMessages(email, before)).length, 0);
          await accountPage.getByRole("link", { name: "Crear mi cuenta", exact: true }).click();
          await registerPerson(accountPage, email, setStage, { opened: true, mobile: width === 390 });
          // Mi cuenta se abre desde el menú existente; luego se prueba la hoja al tamaño del caso.
          await accountPage.setViewportSize({ width: 1440, height: 900 });
          await openAccount(accountPage);
          await accountPage.setViewportSize({ width, height: width === 390 ? 844 : 900 });
          setStage("rechaza otro correo verificado en Agregar sin OTP");
          const dialog = await openAccountEmailDialog(accountPage);
          await dialog.getByRole("textbox", { name: "Correo", exact: true }).fill(businessEmail);
          const ownedBefore = new Set(await pickupFiles());
          await dialog.getByRole("button", { name: "Enviar código", exact: true }).click();
          await dialog.getByText("Ese correo ya está asociado a otra cuenta.", { exact: true }).waitFor();
          assert.equal(await dialog.getByRole("textbox", { name: "Código 1" }).count(), 0);
          assert.equal((await recipientMessages(businessEmail, ownedBefore)).length, 0);
          await dialog.getByRole("button", { name: "Cancelar", exact: true }).click();
          await accountPage.setViewportSize({ width: 1440, height: 900 });
          await signOut(accountPage, "Personal");
          await accountPage.setViewportSize({ width, height: width === 390 ? 844 : 900 });
          setStage("recuperación rechaza el anterior desconocido y el nuevo ocupado");
          await accountPage.goto(new URL("/recuperar", baseUrl).href);
          await accountPage.getByRole("textbox", { name: "Correo electrónico", exact: true }).fill(`e2e-missing-${randomUUID()}@example.test`);
          await accountPage.getByRole("button", { name: "Seguir", exact: true }).click();
          await accountPage.getByText("No hay una cuenta con ese correo.", { exact: true }).waitFor();
          await accountPage.getByRole("textbox", { name: "Correo electrónico", exact: true }).fill(email);
          await accountPage.getByRole("button", { name: "Seguir", exact: true }).click();
          await accountPage.getByRole("textbox", { name: "Correo electrónico nuevo", exact: true }).fill(businessEmail);
          const [occupiedRecovery] = await responsesForAction(accountPage,
            [(response) => new URL(response.url()).pathname === "/api/account-recovery/code" && response.request().method() === "POST"],
            () => accountPage.getByRole("button", { name: "Enviar código", exact: true }).click());
          await expectRecoveryEmailInUse(accountPage, occupiedRecovery);
          setStage("registro ocupado conserva el correo al ingresar por OIDC");
          await accountPage.goto(new URL("/registro", baseUrl).href);
          await accountPage.getByRole("textbox", { name: "Correo electrónico" }).fill(email);
          await accountPage.getByRole("checkbox", { name: /Acepto los Términos/ }).check();
          await accountPage.getByRole("button", { name: "Crear cuenta", exact: true }).click();
          await accountPage.getByText("Ya tenés una cuenta con ese correo.", { exact: true }).waitFor();
          await accountPage.getByRole("link", { name: "Ingresar", exact: true }).click();
          const login = accountPage.getByRole("textbox", { name: "Correo electrónico", exact: true });
          await login.waitFor();
          assert.equal(await login.inputValue(), email);
          const loginBefore = new Set(await pickupFiles());
          await sendLoginCode(accountPage, setStage);
          await accountPage.getByRole("heading", { name: "Revisá tu correo" }).waitFor();
          await enterCode(accountPage, await codeFromPickup(email, loginBefore));
          await accountPage.getByRole("button", { name: "Verificar", exact: true }).click();
          await expectPath(accountPage, "/", "A2 ingresa después del enlace preescrito");
          if (width === 390) await accountPage.getByRole("navigation", { name: "Secciones" }).waitFor();
          else await expectProfile(accountPage, "Personal", "A2 ingreso conserva Personal");
          await accountPage.reload();
          await expectPath(accountPage, "/", "A2 F5 conserva la cuenta ingresada");
        }]),
        ...[1440, 390].map((width) => [`A2: correo nuevo empresarial crea organización a ${width}`, async (accountPage, setStage) => {
          await accountPage.setViewportSize({ width, height: width === 390 ? 844 : 900 });
          const email = `e2e-a2-business-${randomUUID()}@example.test`;
          setStage("puerta empresa ofrece registro con el correo preescrito");
          await accountPage.goto(new URL("/login/empresa", baseUrl).href);
          await accountPage.getByRole("textbox", { name: "Correo electrónico" }).fill(email);
          await accountPage.getByRole("button", { name: "Enviar código", exact: true }).click();
          await accountPage.getByText("No hay una cuenta con ese correo.", { exact: true }).waitFor();
          await accountPage.getByRole("link", { name: "Registrá tu empresa", exact: true }).click();
          await registerBusinessByEmail(accountPage, readyFile, setStage, { email, opened: true, mobile: width === 390 });
        }]),
        ["A2: operador antes y después de probar su correo en registro empresarial", async (platformPage, setStage) => {
          // Cada recorrido prueba su operador real sin consumir la cuota de los otros casos.
          const email = operatorEmails.a2;
          await loginThroughUi(platformPage, email, "platform", setStage);
          const publicPage = await platformPage.context().newPage();
          publicPage.setDefaultTimeout(30_000);
          const title = "Esta cuenta es de un operador: solo entra a Plataforma";
          try {
            setStage("registro personal del operador dice cuenta existente sin revelar Plataforma");
            await publicPage.goto(new URL("/registro", baseUrl).href);
            await publicPage.getByRole("textbox", { name: "Correo electrónico" }).fill(email);
            await publicPage.getByRole("checkbox", { name: /Acepto los Términos/ }).check();
            await publicPage.getByRole("button", { name: "Crear cuenta", exact: true }).click();
            await publicPage.getByText("Ya tenés una cuenta con ese correo.", { exact: true }).waitFor();
            assert.equal(await publicPage.getByRole("heading", { name: title, exact: true }).count(), 0);
            assert.equal(await publicPage.getByRole("link", { name: "Ir a Plataforma", exact: true }).count(), 0);
            setStage("registro empresarial envía un código público sin revelar al operador");
            await publicPage.goto(new URL("/registro/empresa", baseUrl).href);
            await publicPage.getByRole("textbox", { name: "Tu correo electrónico" }).fill(email);
            await publicPage.getByRole("checkbox", { name: /Acepto los Términos/ }).check();
            const before = new Set(await pickupFiles());
            for (let attempt = 0; attempt < 5; attempt++) {
              const send = publicPage.getByRole("button", { name: "Continuar", exact: true });
              await send.click({ trial: true });
              const responsePromise = publicPage.waitForResponse((response) => new URL(response.url()).pathname === "/api/auth/business-signup/code" && response.request().method() === "POST");
              await send.click();
              const response = await responsePromise;
              if (response.ok()) break;
              const problem = await response.json();
              assert.equal(response.status(), 429);
              assert.equal(typeof problem.retryAfter, "number");
              setStage(`respeta cooldown empresarial del operador (${problem.retryAfter}s)`);
              await delay((problem.retryAfter + 1) * 1000);
            }
            await publicPage.getByRole("heading", { name: "Revisá tu correo" }).waitFor();
            assert.equal(await publicPage.getByRole("heading", { name: title, exact: true }).count(), 0);
            await enterCode(publicPage, await codeFromPickup(email, before));
            await publicPage.getByRole("button", { name: "Verificar", exact: true }).click();
            for (const width of [1440, 390]) {
              await publicPage.setViewportSize({ width, height: width === 390 ? 844 : 900 });
              await publicPage.getByRole("heading", { name: title, exact: true }).waitFor();
              assert.equal(await publicPage.getByRole("heading", { name: "Tu organización", exact: true }).count(), 0);
            }
            await publicPage.getByRole("button", { name: "Salir", exact: true }).click();
            await publicPage.getByRole("link", { name: "Ingresá", exact: true }).first().waitFor();
            await platformPage.reload();
            await expectProfile(platformPage, "Plataforma", "A2 registro público conserva Plataforma");
            const accesses = await invitationCommand(readyFile, { kind: "inspect-accesses", email });
            assert.equal(accesses.personalSpaces, 0);
            assert.equal(accesses.activeBusinessAccesses, 0);
          } finally { await publicPage.close(); }
        }],
        ["5a: ingresar como operador y consultar Plataforma con permisos reducidos", async (platformPage, setStage) => {
          setStage("abre Plataforma sin sesión");
          await platformPage.goto(new URL("/plataforma", baseUrl).href);
          await platformPage.getByRole("textbox", { name: "Correo electrónico" }).fill(operatorEmails["5a"]);
          const loginBefore = new Set(await pickupFiles());
          await sendLoginCode(platformPage, setStage);
          await platformPage.getByRole("heading", { name: "Revisá tu correo" }).waitFor();
          await enterCode(platformPage, await codeFromPickup(operatorEmails["5a"], loginBefore));
          setStage("verifica el código real del operador");
          await platformPage.getByRole("button", { name: "Verificar", exact: true }).click();
          setStage("completa el segundo factor del operador");
          await completeOperatorFactor(platformPage, operatorEmails["5a"]);
          // El preparador acepta las versiones reales vigentes para este operador aislado.
          await expectPath(platformPage, "/plataforma", "ingreso del operador");
          setStage("muestra el listado real de Organizaciones");
          await waitForPlatformSession(platformPage, () => acceptCurrentTerms(platformPage));
          await settlePlatformHome(platformPage, operatorEmails["5a"], setStage);
          await platformNavigate(platformPage, "Gestión", "Organizaciones");

          setStage("F5 conserva el acceso exclusivo de Plataforma");
          await platformPage.reload();
          await expectProfile(platformPage, "Plataforma", "F5 conserva Plataforma");
          setStage("consulta la lista real de Cuentas");
          await platformNavigate(platformPage, "Gestión", "Cuentas");
          await platformPage.getByRole("row", { name: /Cuenta E2E/ }).waitFor();
          setStage("consulta Auditoría por pantalla");
          await platformNavigate(platformPage, "Administración", "Auditoría");
          setStage("consulta Configuración por pantalla");
          await platformNavigate(platformPage, "Administración", "Configuración");
          setStage("ingresa el operador con permisos reducidos");
          const reducedContext = await newCaseContext(browser, { ignoreHTTPSErrors: true, locale: "es-AR" });
          try {
            const reduced = await reducedContext.newPage();
            await loginThroughUi(reduced, "e2e-reduced@example.test", "platform", setStage);
            await platformNavigate(reduced, "Gestión", "Organizaciones");
            assert.equal(await reduced.getByRole("button", { name: "Crear organización", exact: true }).count(), 0);
            assert.equal(await reduced.getByRole("button", { name: "Administración", exact: true }).count(), 0);
            assert.equal(await reduced.getByRole("link", { name: "Cuentas", exact: true }).count(), 0);
            await reduced.getByRole("link", { name: "Empresa E2E", exact: true }).click();
            await reduced.getByRole("heading", { name: "Empresa E2E", exact: true }).waitFor();
            assert.equal(await reduced.getByRole("button", { name: "Suspender", exact: true }).count(), 0);
            assert.equal(await reduced.getByRole("tab", { name: "Dominio verificado", exact: true }).count(), 0);
            await reduced.goto(new URL("/plataforma/configuracion", baseUrl).href);
            // Decisión 290 (KAN-328): sin el permiso, «No tenés permiso.» dentro de la pantalla, en su propia URL.
            await reduced.getByRole("status").getByText("No tenés permiso.", { exact: true }).waitFor();
          } finally { await reducedContext.close(); }
        }],
        ["A1: operador probado en ambas puertas sale del lado público y conserva Plataforma", async (platformPage, setStage) => {
          setStage("ingresa el operador a su sesión de Plataforma");
          await loginThroughUi(platformPage, operatorEmails["a1"], "platform", setStage);
          await acceptAssistantNoticeFromHome(platformPage, setStage);
          await expectProfile(platformPage, "Plataforma", "operador en su cookie exclusiva");
          const publicPage = await platformPage.context().newPage();
          publicPage.setDefaultTimeout(30_000);
          await publicPage.addInitScript(() => {
            window.loginSendEvents = { click: 0, submit: 0, invalid: 0, submitPrevented: false };
            for (const kind of ["click", "submit", "invalid"]) document.addEventListener(kind, (event) => {
              if (kind !== "click" || event.target.closest?.("form button[type=submit]")) window.loginSendEvents[kind]++;
              if (kind === "submit") queueMicrotask(() => { window.loginSendEvents.submitPrevented = event.defaultPrevented; });
            }, true);
          });
          publicPage.on("pageerror", (error) => console.info(`A1 pública error: ${error?.name ?? "Error"}`));
          publicPage.on("request", (request) => {
            const pathname = new URL(request.url()).pathname;
            if (["/api/auth/login-code", "/api/auth/login-code/verify", "/connect/authorize", "/connect/token"].includes(pathname))
              console.info(`A1 pública request: ${request.method()} ${pathname}`);
          });
          publicPage.on("requestfailed", (request) => {
            const pathname = new URL(request.url()).pathname;
            if (["/api/auth/login-code", "/api/auth/login-code/verify", "/connect/authorize", "/connect/token"].includes(pathname))
              console.info(`A1 pública request fallido: ${request.method()} ${pathname}`);
          });
          publicPage.on("response", (response) => {
            const pathname = new URL(response.url()).pathname;
            if (["/api/auth/login-code", "/api/auth/login-code/verify", "/connect/authorize", "/connect/token"].includes(pathname))
              console.info(`A1 pública HTTP: ${response.request().method()} ${pathname} → ${response.status()}`);
          });
          const title = "Esta cuenta es de un operador: solo entra a Plataforma";
          try {
            for (const [door, entryLink] of [["consumer", "Ingresá"], ["business", "Ingresá como empresa"]]) {
              setStage(`abre la puerta ${door} con sólo la cookie de Plataforma`);
              await publicPage.goto(baseUrl.href);
              await publicPage.getByRole("link", { name: entryLink, exact: true }).first().click();
              await publicPage.getByRole("textbox", { name: "Correo electrónico" }).waitFor();
              assert.equal(await publicPage.getByRole("heading", { name: title, exact: true }).count(), 0);
              assert.equal(await publicPage.getByRole("link", { name: "Ir a Plataforma", exact: true }).count(), 0);
              await publicPage.getByRole("textbox", { name: "Correo electrónico" }).fill(operatorEmails["a1"]);
              const before = new Set(await pickupFiles());
              await sendLoginCode(publicPage, setStage);
              await publicPage.getByRole("heading", { name: "Revisá tu correo" }).waitFor();
              assert.equal(await publicPage.getByRole("heading", { name: title, exact: true }).count(), 0);
              await enterCode(publicPage, await codeFromPickup(operatorEmails["a1"], before));
              const verified = publicPage.waitForResponse((response) => new URL(response.url()).pathname === "/api/auth/login-code/verify" && response.request().method() === "POST");
              await publicPage.getByRole("button", { name: "Verificar", exact: true }).click();
              const denial = await verified;
              assert.equal(denial.status(), 403);
              assert.equal((await denial.json()).code, "Tenancy.Access.PlatformOnly");
              await publicPage.getByRole("heading", { name: title, exact: true }).waitFor();
              for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
                setStage(`estado privado ${door} a ${viewport.width}`);
                await publicPage.setViewportSize(viewport);
                assert.equal(await publicPage.getByRole("link", { name: "Ir a Plataforma", exact: true }).isVisible(), true);
                assert.equal(await publicPage.getByRole("button", { name: "Salir", exact: true }).isVisible(), true);
                assert.equal(await publicPage.getByRole("heading", { name: "No pudimos iniciar tu sesión", exact: true }).count(), 0);
                assert.equal(await publicPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, "El estado privado no desborda el teléfono.");
              }
              await publicPage.setViewportSize({ width: 1440, height: 900 });
              if (door === "consumer") {
                setStage("Ir a Plataforma aprovecha su cookie vigente");
                await publicPage.getByRole("link", { name: "Ir a Plataforma", exact: true }).click();
                await expectProfile(publicPage, "Plataforma", "retorno al operador sin crear Personal");
                await waitForPlatformSession(publicPage, () => acceptCurrentTerms(publicPage));
              }
            }
            setStage("sale desde el estado privado de empresa por logout público sin hint Platform");
            const logout = publicPage.waitForRequest((request) => new URL(request.url()).pathname === "/connect/logout");
            await publicPage.getByRole("button", { name: "Salir", exact: true }).click();
            assert.equal(new URL((await logout).url()).searchParams.has("id_token_hint"), false);
            await publicPage.getByRole("link", { name: "Ingresá", exact: true }).first().waitFor();
            await platformPage.reload();
            await expectProfile(platformPage, "Plataforma", "salir de A1 conserva la pestaña de Plataforma");
            setStage("otra persona ingresa en la misma pestaña pública");
            await loginThroughUi(publicPage, signupEmail, "consumer", setStage);
            await expectProfile(publicPage, "Personal", "la salida permite usar otra cuenta");
            await platformPage.reload();
            await expectProfile(platformPage, "Plataforma", "operador y persona siguen conviviendo");
            setStage("sale de la otra persona después de conservar la sesión independiente");
            await signOut(publicPage, "Personal");
            setStage("sale explícitamente del operador de Plataforma");
            await signOut(platformPage, "Plataforma");
          } finally { await publicPage.close(); }
        }],
        ["A3: Plataforma y persona conviven en el mismo navegador", async (platformPage, setStage) => {
          setStage("ingresa como operador por Plataforma");
          await loginThroughUi(platformPage, operatorEmails["a3"], "platform", setStage);
          await expectProfile(platformPage, "Plataforma", "sesión independiente del operador");
          const publicPage = await platformPage.context().newPage();
          publicPage.setDefaultTimeout(30_000);
          try {
            setStage("abre otra pestaña pública con sólo la cookie de Plataforma");
            await publicPage.goto(baseUrl.href);
            await publicPage.getByRole("link", { name: "Ingresá", exact: true }).first().click();
            await publicPage.getByRole("textbox", { name: "Correo electrónico" }).fill(signupEmail);
            const before = new Set(await pickupFiles());
            await sendLoginCode(publicPage, setStage);
            await publicPage.getByRole("heading", { name: "Revisá tu correo" }).waitFor();
            await enterCode(publicPage, await codeFromPickup(signupEmail, before));
            await publicPage.getByRole("button", { name: "Verificar", exact: true }).click();
            await expectProfile(publicPage, "Personal", "persona con otra cuenta en la segunda pestaña");
            setStage("refresca y reabre Plataforma sin pedir otro código");
            await platformPage.reload();
            await expectProfile(platformPage, "Plataforma", "la pestaña del operador conserva Plataforma");
            await platformPage.goto(new URL("/plataforma", baseUrl).href);
            await expectProfile(platformPage, "Plataforma", "la sesión del operador sigue abierta");
            await waitForPlatformSession(platformPage, () => acceptCurrentTerms(platformPage));
            setStage("refresca la persona y sale sólo del lado público");
            await publicPage.reload();
            await expectProfile(publicPage, "Personal", "la sesión pública sigue abierta");
            await signOut(publicPage, "Personal");
            await platformPage.reload();
            await expectProfile(platformPage, "Plataforma", "salir como persona conserva Plataforma");
            setStage("sale de Plataforma");
            await signOut(platformPage, "Plataforma");
          } finally { await publicPage.close(); }
        }],
        ["A5: propio correo, principal, quitar, baja y cancelación desde la UI", async (accountPage, setStage) => {
          const original = await registerPerson(accountPage, undefined, setStage);
          await openAccount(accountPage);
          const added = await addPersonalEmail(accountPage, original, { onStage: setStage });
          let before = new Set(await pickupFiles());
          setStage("hace principal sin código y recibe aviso");
          await confirmAccountMethod(accountPage, added, "Hacer principal");
          await waitForAccountNotice(original, before, /principal/i);
          before = new Set(await pickupFiles());
          setStage("quita el nuevo principal sin código y conserva el original");
          await confirmAccountMethod(accountPage, added, "Quitar");
          assert.equal(await accountPage.getByText(added, { exact: true }).count(), 0);
          const originalRow = accountPage.getByRole("region", { name: "Cómo entrás", exact: true })
            .getByRole("listitem").filter({ has: accountPage.getByText(original, { exact: true }) });
          await originalRow.getByText("Principal", { exact: true }).waitFor();
          await waitForAccountNotice(original, before, /quit/i);
          before = new Set(await pickupFiles());
          setStage("confirma baja sin código");
          await accountPage.getByRole("button", { name: "Borrar", exact: true }).click();
          const dialog = accountPage.getByRole("dialog");
          assert.equal(await dialog.locator('input[inputmode="numeric"]').count(), 0);
          await dialog.getByRole("textbox", { name: "Motivo" }).fill("Recorrido propio del E2E");
          await dialog.getByText(/30 días/).waitFor();
          await dialog.getByRole("button", { name: "Borrar", exact: true }).click();
          await accountPage.getByRole("heading", { name: "Cerramos tu sesión" }).waitFor();
          // El aviso dice «Pediste borrar tu cuenta» (vocabulario de la base de la 12).
          await waitForAccountNotice(original, before, /borrar tu cuenta/i);
          setStage("demuestra posesión al ingresar y cancela durante la gracia");
          await accountPage.goto(new URL("/login", baseUrl).href);
          await accountPage.getByRole("textbox", { name: "Correo electrónico" }).fill(original);
          const loginBefore = new Set(await pickupFiles());
          await sendLoginCode(accountPage, setStage);
          await accountPage.getByRole("heading", { name: "Revisá tu correo" }).waitFor();
          await enterCode(accountPage, await codeFromPickup(original, loginBefore));
          await accountPage.getByRole("button", { name: "Verificar", exact: true }).click();
          await accountPage.getByRole("heading", { name: "Tu cuenta está por borrarse" }).waitFor();
          await accountPage.getByRole("button", { name: "Cancelar el borrado y entrar" }).click();
          await expectPath(accountPage, "/", "cancelar baja A5");
          await expectProfile(accountPage, "Personal", "cancelar baja A5");
        }],
        ["A5: vincular Google inicia OAuth sin código en 390", async (accountPage, setStage) => {
          await registerPerson(accountPage, undefined, setStage);
          await openAccount(accountPage);
          await accountPage.setViewportSize({ width: 390, height: 844 });
          setStage("inicia vínculo Google desde el botón de Cuenta");
          const started = accountPage.waitForResponse((response) => new URL(response.url()).pathname === "/api/me/external/google" && response.request().method() === "POST");
          await accountPage.getByRole("button", { name: "Vincular Google", exact: true }).click();
          assert.equal((await started).status(), 200);
          await accountPage.waitForURL((url) => url.hostname === "accounts.google.com", { waitUntil: "commit", timeout: 30_000 });
          assert.equal(new URL(accountPage.url()).hostname, "accounts.google.com");
        }],
        ["A4: los registros de persona y empresa navegan a Google", async (signupPage, setStage) => {
          for (const [route, buttonLabel] of [["/registro", "Registrarte con Google"], ["/registro/empresa", "Seguir con Google"]]) {
            setStage(`abre ${route} y acepta los términos sin escribir un correo`);
            await signupPage.goto(new URL(route, baseUrl).href);
            await signupPage.getByRole("checkbox", { name: /Acepto los Términos/ }).check();
            const challenge = signupPage.waitForResponse((response) => new URL(response.url()).pathname === "/api/auth/external/google"
              && response.request().method() === "POST");
            setStage(`toca ${buttonLabel} y espera la navegación al proveedor`);
            await signupPage.getByRole("button", { name: buttonLabel, exact: true }).click();
            assert.equal((await challenge).status(), 302, "El formulario Google debe iniciar el desafío OAuth real.");
            // Sólo comprobamos el host: la URL completa lleva state y otros datos efímeros. No ingresamos a Google.
            await signupPage.waitForURL((url) => url.hostname === "accounts.google.com", { waitUntil: "commit", timeout: 30_000 });
            assert.equal(new URL(signupPage.url()).hostname, "accounts.google.com");
          }
        }],
        ["5b: crear, aprobar, reintentar y moderar organizaciones reales", async (platformPage, setStage) => {
          setStage("ingresa el operador para administrar organizaciones");
          await loginThroughUi(platformPage, operatorEmails["5b"], "platform", setStage);
          const ownerEmail = `e2e-owner-${randomUUID()}@example.test`;
          const name = "Creada T25";
          await platformNavigate(platformPage, "Gestión", "Organizaciones");
          setStage("crea una organización con un Dueño sin cuenta");
          await platformPage.getByRole("button", { name: "Crear organización", exact: true }).click();
          const creation = platformPage.getByRole("dialog");
          await creation.getByRole("textbox", { name: "Nombre de la organización" }).fill(name);
          await creation.getByRole("textbox", { name: "Primera empresa" }).fill("Empresa creada T25");
          await creation.getByRole("textbox", { name: "Correo del Dueño" }).fill(ownerEmail);
          const invitationBefore = new Set(await pickupFiles());
          await creation.getByRole("button", { name: "Crear organización", exact: true }).click();
          await creation.waitFor({ state: "hidden" });
          await openPlatformOrganization(platformPage, name);
          await platformPage.getByRole("tab", { name: /^Dueños/ }).click();
          await platformPage.getByText("Invitación pendiente", { exact: true }).waitFor();
          const ownerContext = await newCaseContext(browser, { ignoreHTTPSErrors: true, locale: "es-AR" });
          try {
            setStage("el Dueño acepta la invitación sin crear Personal");
            const owner = await ownerContext.newPage();
            owner.setDefaultTimeout(30_000);
            await owner.goto(await invitationFromPickup(ownerEmail, invitationBefore));
            await owner.getByRole("heading", { name: `Te sumás a ${name}`, exact: true }).waitFor();
            await owner.getByRole("button", { name: "Aceptar invitación", exact: true }).click();
            await owner.getByRole("heading", { name: `Te sumaste a ${name}`, exact: true }).waitFor();
            await owner.getByRole("button", { name: "Más tarde", exact: true }).click();
            await expectPath(owner, "/org", "Dueño acepta el alta de Plataforma");
            await expectProfile(owner, name, "el Dueño entra a la organización creada");
            await owner.goto(new URL("/org/empresas", baseUrl).href);
            await owner.getByRole("link", { name: "Empresa creada T25", exact: true }).waitFor();
          } finally { await ownerContext.close(); }
          setStage("la lista real de Cuentas confirma organización sin Personal para el Dueño invitado");
          await platformNavigate(platformPage, "Gestión", "Cuentas");
          await platformPage.getByRole("searchbox", { name: "Buscar por nombre, correo o teléfono", exact: true }).fill(ownerEmail);
          const invitedOwner = platformPage.getByRole("row").filter({ has: platformPage.getByRole("link", { name: ownerEmail, exact: true }) });
          await invitedOwner.getByRole("cell", { name: "1 organización", exact: true }).waitFor();
          assert.equal(await invitedOwner.getByRole("cell", { name: /Personal/ }).count(), 0,
            "Aceptar la invitación de Plataforma concede empresa sin crear un espacio Personal.");
          for (const [organization, action] of [["Pendiente T25", "Aprobar"], ["Alta interrumpida T25", "Reintentar el alta"]]) {
            setStage(`${action} preserva la empresa y el miembro existentes`);
            await openPlatformOrganization(platformPage, organization);
            await platformPage.getByText(/1 empresa · 1 miembro$/).filter({ visible: true }).first().waitFor();
            if (action === "Aprobar") await confirmPlatformReason(platformPage, action);
            else await platformPage.getByRole("button", { name: action, exact: true }).click();
            await platformPage.getByText("Activa", { exact: true }).first().waitFor();
            await platformPage.reload();
            await platformPage.getByRole("heading", { name: organization, exact: true }).waitFor();
            await platformPage.getByText(/1 empresa · 1 miembro$/).filter({ visible: true }).first().waitFor();
          }
          await openPlatformOrganization(platformPage, "Empresa E2E");
          setStage("suspende Business y conserva el ingreso Personal del Dueño");
          await confirmPlatformReason(platformPage, "Suspender");
          await platformPage.getByText("Suspendida", { exact: true }).first().waitFor();
          const personContext = await newCaseContext(browser, { ignoreHTTPSErrors: true, locale: "es-AR" });
          try {
            const person = await personContext.newPage();
            await loginThroughUi(person, businessEmail, "consumer", setStage);
            await expectProfile(person, "Personal", "el Dueño conserva Personal durante la suspensión");
          } finally {
            await personContext.close();
            await confirmPlatformReason(platformPage, "Reactivar");
          }
          setStage("comprueba Módulos contra el catálogo real después de F5");
          const organizationId = new URL(platformPage.url()).pathname.split("/").at(-1);
          const catalog = await reloadResponse(platformPage, (response) => new URL(response.url()).pathname === `/api/platform/tenants/${organizationId}/features`);
          assert.equal(catalog.status(), 200);
          await platformPage.getByRole("heading", { name: "Empresa E2E", exact: true }).waitFor();
          await expectOrganizationModules(platformPage, await catalog.json());
          setStage("despublica la página y bloquea la publicación desde Business");
          await platformPage.getByRole("tab", { name: "Página pública", exact: true }).click();
          await confirmPlatformReason(platformPage, "Despublicar", { row: true });
          const businessContext = await newCaseContext(browser, { ignoreHTTPSErrors: true, locale: "es-AR" });
          try {
            const business = await businessContext.newPage();
            await loginThroughUi(business, businessEmail, "business", setStage);
            await business.goto(new URL("/org/pagina", baseUrl).href);
            await business.getByRole("heading", { name: "Página pública", exact: true }).waitFor();
            const publish = business.getByRole("switch");
            assert.equal(await publish.getAttribute("aria-disabled"), "true");
            setStage("Business intenta publicar y ve el aviso de moderación");
            // El switch usa aria-disabled y permite tocarlo para abrir el aviso; Space ejercita esa UI real.
            await publish.focus();
            await publish.press("Space");
            await business.getByRole("dialog").getByRole("heading", { name: "Página despublicada" }).waitFor();
            await business.getByRole("dialog").getByRole("button", { name: "Cerrar", exact: true }).click();
            assert.equal(await publish.isChecked(), false, "El control moderado no puede publicar la página.");
            setStage("permite publicar y Business vuelve a publicar por pantalla");
            await confirmPlatformReason(platformPage, "Permitir publicar", { row: true });
            await business.reload();
            await business.getByRole("heading", { name: "Página pública", exact: true }).waitFor();
            await business.getByRole("switch").click();
            await business.getByText("Publicada", { exact: true }).first().waitFor();
            // E6 conserva su recorrido de edición de borrador y publicación desde cero.
            await business.getByRole("switch").click();
            await business.getByRole("dialog").getByRole("button", { name: "Despublicar", exact: true }).click();
            await business.getByText("Borrador", { exact: true }).first().waitFor();
          } finally { await businessContext.close(); }
          setStage("quita el dominio y conserva el método vinculado de la cuenta");
          await openPlatformAccount(platformPage, "Cuenta E2E");
          const methods = platformPage.getByRole("list", { name: "Métodos de ingreso", exact: true });
          await methods.getByRole("listitem").filter({ hasText: "Administrado por Empresa E2E" }).waitFor();
          const beforeMethods = await methods.getByRole("listitem").allTextContents();
          assert.equal(beforeMethods.length, 2, "El preparador incluye un método propio y uno administrado.");
          await openPlatformOrganization(platformPage, "Empresa E2E");
          await platformPage.getByRole("tab", { name: "Dominio verificado", exact: true }).click();
          await platformPage.getByRole("row", { name: /corp.example.test/ }).waitFor();
          await confirmPlatformReason(platformPage, "Quitar", { row: true });
          await platformPage.getByText("Sin dominio de correo", { exact: true }).waitFor();
          await openPlatformAccount(platformPage, "Cuenta E2E");
          await platformPage.reload();
          await platformPage.getByRole("heading", { name: "Cuenta E2E", exact: true }).waitFor();
          await methods.getByRole("listitem").filter({ hasText: "Administrado por Empresa E2E" }).waitFor();
          assert.deepEqual(await methods.getByRole("listitem").allTextContents(), beforeMethods,
            "Quitar el dominio no retira ni altera los métodos vinculados de la cuenta.");
        }],
        ["5c: suspender, reactivar, cerrar sesiones, dar de baja y recuperar cuentas", async (platformPage, setStage) => {
          setStage("ingresa el operador para administrar cuentas");
          await loginThroughUi(platformPage, operatorEmails["5c"], "platform", setStage);
          await openPlatformAccount(platformPage, "Cuenta E2E");
          setStage("suspende y reactiva una cuenta por Plataforma");
          await confirmPlatformReason(platformPage, "Suspender");
          await platformPage.getByText("Suspendida", { exact: true }).first().waitFor();
          await platformPage.reload();
          await platformPage.getByRole("heading", { name: "Cuenta E2E", exact: true }).waitFor();
          await confirmPlatformReason(platformPage, "Reactivar");
          await platformPage.getByText("Activa", { exact: true }).first().waitFor();
          const memberContext = await newCaseContext(browser, { ignoreHTTPSErrors: true, locale: "es-AR" });
          try {
            const member = await memberContext.newPage();
            await loginThroughUi(member, businessEmail, "consumer", setStage);
            setStage("cierra sesiones y comprueba el reingreso después de F5");
            await confirmPlatformReason(platformPage, "Cerrar sesiones");
            await member.reload();
            await member.getByRole("button", { name: /, Personal$/ }).waitFor({ state: "hidden" });
            const login = member.getByRole("textbox", { name: "Correo electrónico", exact: true });
            const returnToLogin = member.getByRole("link", { name: "Volver a ingresar", exact: true });
            const publicLogin = member.getByRole("link", { name: "Ingresá", exact: true });
            try { await login.or(returnToLogin).or(publicLogin).first().waitFor(); }
            catch { throw new Error(`F5 después de cerrar sesiones no ofrece ingreso; ruta ${new URL(member.url()).pathname}.`); }
            if (await returnToLogin.isVisible()) await returnToLogin.click();
            else if (await publicLogin.isVisible()) await publicLogin.click();
            await login.waitFor();
          } finally { await memberContext.close(); }
          const deletionContext = await newCaseContext(browser, { ignoreHTTPSErrors: true, locale: "es-AR" });
          try {
            setStage("registra otra cuenta y solicita su baja desde Plataforma");
            const person = await deletionContext.newPage();
            person.setDefaultTimeout(30_000);
            const email = await registerPerson(person);
            await openPlatformAccount(platformPage, email);
            await platformPage.getByRole("button", { name: /^Acciones de/ }).click();
            await platformPage.getByRole("menuitem", { name: "Borrar la cuenta", exact: true }).click();
            const dialog = platformPage.getByRole("dialog");
            await dialog.getByRole("textbox", { name: /^Motivo/ }).fill("Verificación de baja T25");
            await dialog.getByRole("button", { name: "Borrar la cuenta", exact: true }).click();
            await dialog.waitFor({ state: "hidden" });
            await platformPage.getByText("Por borrar", { exact: true }).first().waitFor();
            await person.reload();
            await person.getByRole("button", { name: /, Personal$/ }).waitFor({ state: "hidden" });
          } finally { await deletionContext.close(); }
          const recoveryContext = await newCaseContext(browser, { ignoreHTTPSErrors: true, locale: "es-AR" });
          try {
            setStage("pide Recuperar mi cuenta con un correo nuevo verificado");
            const person = await recoveryContext.newPage();
            person.setDefaultTimeout(30_000);
            const previous = await registerPerson(person);
            await signOut(person, "Personal");
            const next = `e2e-recovery-${randomUUID()}@example.test`;
            await person.goto(new URL("/recuperar", baseUrl).href);
            await person.getByRole("textbox", { name: "Correo electrónico", exact: true }).fill(previous);
            await person.getByRole("button", { name: "Seguir", exact: true }).click();
            await person.getByRole("textbox", { name: "Correo electrónico nuevo", exact: true }).fill(next);
            const before = new Set(await pickupFiles());
            await person.getByRole("button", { name: "Enviar código", exact: true }).click();
            await person.getByRole("heading", { name: "Revisá tu correo" }).waitFor();
            await enterCode(person, await codeFromPickup(next, before));
            await person.getByRole("button", { name: "Verificar", exact: true }).click();
            await person.getByRole("heading", { name: "Recibimos tu pedido", exact: true }).waitFor();
            setStage("el operador aprueba la recuperación y la persona ingresa con el correo nuevo");
            await platformNavigate(platformPage, "Gestión", "Recuperaciones");
            await platformPage.getByRole("searchbox", { name: "Buscar por cuenta, correo o teléfono", exact: true }).fill(next);
            // Recuperaciones muestra métodos enmascarados; la búsqueda real por el correo selecciona el pedido.
            await platformPage.getByRole("button", { name: /^Acciones de/ }).click();
            await platformPage.getByRole("menuitem", { name: "Revisar", exact: true }).click();
            const review = platformPage.getByRole("dialog");
            await review.getByRole("textbox", { name: /^Motivo/ }).fill("Identidad comprobada en recorrido T25");
            await review.getByRole("button", { name: "Aprobar", exact: true }).click();
            await review.waitFor({ state: "hidden" });
            await platformPage.getByText("Aprobado", { exact: true }).waitFor();
            setStage("ingresa con el correo recuperado y comprueba que es Principal en Mi cuenta");
            await loginThroughUi(person, next, "consumer", setStage);
            await openAccount(person);
            const recoveredMethod = person.getByRole("list", { name: "Cómo entrás", exact: true })
              .getByRole("listitem").filter({ hasText: next });
            await recoveredMethod.getByText(next, { exact: true }).waitFor();
            await recoveredMethod.getByText("Principal", { exact: true }).waitFor();
          } finally { await recoveryContext.close(); }
        }],
        ["5d: publicar y aceptar legales, consultar auditoría y guardar configuración", async (platformPage, setStage) => {
          setStage("ingresa el operador para legales y configuración");
          await loginThroughUi(platformPage, operatorEmails["5d"], "platform", setStage);
          setStage("abre Documentos legales para publicar Privacidad");
          await platformNavigate(platformPage, "Administración", "Documentos legales");
          setStage("abre Publicar versión nueva de Privacidad");
          await platformPage.getByRole("link", { name: "Publicar versión nueva", exact: true }).click();
          setStage("completa Privacidad con vigencia de hoy y contenidos en ambos idiomas");
          await pickerButton(platformPage, "Documento").click();
          await platformPage.getByRole("option", { name: "Política de privacidad", exact: true }).click();
          const civil = new Intl.DateTimeFormat("es-AR", { timeZone: "America/Argentina/Buenos_Aires", day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date());
          await platformPage.getByRole("textbox", { name: "Vigente desde" }).fill(civil);
          await platformPage.getByRole("textbox", { name: "En español" }).fill("Política de privacidad publicada por el operador en el recorrido real T25.");
          await platformPage.getByRole("textbox", { name: "En inglés" }).fill("Privacy policy published by the operator during the real T25 journey.");
          await platformPage.getByRole("button", { name: "Publicar", exact: true }).click();
          const legalObservation = observeLegalTransition(platformPage);
          try {
            setStage("confirma la publicación de Privacidad y observa HTTP 201");
            const [publication] = await responsesForAction(platformPage,
              [(response) => new URL(response.url()).pathname === "/api/platform/legal-documents" && response.request().method() === "POST"],
              () => platformPage.getByRole("alertdialog").getByRole("button", { name: "Publicar", exact: true }).click());
            assert.equal(publication.status(), 201);
            const publishedPrivacy = parseLegalPublicationReceipt(await publication.text());
            setStage("acepta la Privacidad publicada con POST 204 y retorno protegido 200");
            await acceptPublishedLegalAndReturn(platformPage, publishedPrivacy, "/api/platform/legal-documents");
            setStage("F5 conserva la Privacidad del recibo real, con su versión y vigencia");
            const afterReload = await reloadResponse(platformPage,
              (response) => new URL(response.url()).pathname === "/api/platform/legal-documents" && response.request().method() === "GET");
            assert.equal(afterReload.status(), 200);
            await platformPage.getByRole("heading", { name: "Documentos legales", exact: true }).waitFor();
            const authorization = accountTokens.get(platformPage);
            assert.ok(authorization, "El operador debe conservar el acceso real para leer la versión publicada.");
            const details = await platformPage.request.get(new URL(`/api/platform/legal-documents/${publishedPrivacy.id}`, baseUrl).href, { headers: { Authorization: authorization } });
            assert.equal(details.status(), 200);
            assertPublishedLegalVersion(await afterReload.json(), await details.json(), publishedPrivacy, publication.request().postDataJSON().contents);
            // Tablero Legales-Base2 (263): una tabla con un dato por columna; la versión vigente y desde cuándo, en sus celdas.
            const privacyRow = platformPage.getByRole("table").getByRole("row").filter({ hasText: "Política de privacidad" });
            await privacyRow.waitFor();
            assert.equal(await privacyRow.count(), 1);
            assert.deepEqual((await privacyRow.getByRole("cell").allTextContents()).slice(0, 3),
              ["Política de privacidad", `Versión ${publishedPrivacy.version}`, civil]);
          } finally {
            legalObservation.close();
            console.info(`E8 legales diagnóstico: ${JSON.stringify(await legalObservation.snapshot())}`);
          }
          setStage("consulta un movimiento y su detalle en Auditoría");
          await platformNavigate(platformPage, "Administración", "Auditoría");
          await platformPage.getByRole("button", { name: /^Ver el detalle:/ }).first().click();
          await platformPage.getByRole("dialog").getByText("Fecha y hora", { exact: true }).waitFor();
          await platformPage.getByRole("dialog").getByRole("button", { name: "Cerrar", exact: true }).last().click();
          setStage("guarda configuración con motivo y verifica después de F5");
          await platformNavigate(platformPage, "Administración", "Configuración");
          const limit = platformPage.getByRole("textbox", { name: "Organizaciones propias por persona" });
          const original = await limit.inputValue();
          const next = original === "4" ? "5" : "4";
          await limit.fill(next);
          // El seed deja los contactos vacíos hasta el primer guardado: la UI requiere completar ambos.
          await platformPage.getByRole("textbox", { name: "Correo de ventas", exact: true }).fill("e2e-sales@example.test");
          await platformPage.getByRole("textbox", { name: "Correo de soporte", exact: true }).fill("e2e-support@example.test");
          await platformPage.getByRole("button", { name: "Guardar cambios", exact: true }).click();
          setStage("confirma el motivo del guardado de Configuración");
          const dialog = platformPage.getByRole("dialog", { name: "¿Guardar la configuración?", exact: true });
          await dialog.getByRole("textbox", { name: /^Motivo/ }).fill("Verificación de configuración T25");
          await dialog.getByRole("button", { name: "Guardar", exact: true }).click();
          await dialog.waitFor({ state: "hidden" });
          await platformPage.reload();
          await platformPage.getByRole("heading", { name: "Configuración", exact: true }).waitFor();
          assert.equal(await limit.inputValue(), next);
          assert.equal(await platformPage.getByRole("textbox", { name: "Correo de ventas", exact: true }).inputValue(), "e2e-sales@example.test");
          assert.equal(await platformPage.getByRole("textbox", { name: "Correo de soporte", exact: true }).inputValue(), "e2e-support@example.test");
        }],
        ["4: administrar roles y bloquear la baja del único Dueño", async (rolesPage, setStage) => {
          setStage("ingresa como Dueño por la puerta de empresa");
          await rolesPage.goto(new URL("/login/empresa", baseUrl).href);
          await rolesPage.getByRole("textbox", { name: "Correo electrónico" }).fill(businessEmail);
          const loginBefore = new Set(await pickupFiles());
          await sendLoginCode(rolesPage, setStage);
          await rolesPage.getByRole("heading", { name: "Revisá tu correo" }).waitFor();
          await enterCode(rolesPage, await codeFromPickup(businessEmail, loginBefore));
          await rolesPage.getByRole("button", { name: "Verificar", exact: true }).click();
          await expectPath(rolesPage, "/org", "ingreso del Dueño para E4");
          await acceptCurrentTerms(rolesPage);
          await expectProfile(rolesPage, "Empresa E2E", "ingreso del Dueño para E4");

          const authorization = accountTokens.get(rolesPage);
          assert.equal(typeof authorization, "string", "El navegador debe haber obtenido su token real de empresa.");
          const headers = { Authorization: authorization };

          setStage("consulta el catálogo de permisos de la organización");
          const permissionResponse = await rolesPage.request.get(new URL("/api/permissions", baseUrl).href, { headers });
          assert.equal(permissionResponse.status(), 200,
            `El catálogo de permisos debe estar disponible para el Dueño (HTTP ${permissionResponse.status()}).`);
          const permissionGroups = await permissionResponse.json();
          assert.ok(permissionGroups.flatMap((group) => group.permissions ?? [])
            .some((permission) => permission.code === "roles.manage"));

          setStage("lista roles y confirma que están los roles de sistema");
          const listResponse = await rolesPage.request.get(new URL("/api/roles/paged?page=1&pageSize=100", baseUrl).href, { headers });
          assert.equal(listResponse.status(), 200,
            `El Dueño debe poder consultar los roles de su organización (HTTP ${listResponse.status()}).`);
          const rolePage = await listResponse.json();
          const systemRole = rolePage.items?.find((role) => role.isSystemRole === true);
          assert.ok(systemRole, "La organización debe tener roles de sistema protegidos.");

          setStage("crea un rol organizacional con un permiso del catálogo");
          const roleName = `Rol E2E ${randomUUID().slice(0, 8)}`;
          const createResponse = await rolesPage.request.post(new URL("/api/roles", baseUrl).href, {
            headers: { ...headers, "Idempotency-Key": randomUUID() },
            data: { name: roleName, description: "Rol de prueba aislado", scope: "Organization", permissions: ["roles.read"] },
          });
          assert.equal(createResponse.status(), 201, "Crear un rol válido debe responder 201.");
          const roleLocation = createResponse.headers().location;
          assert.ok(roleLocation, "El alta debe devolver la ubicación del rol creado.");
          const roleUrl = new URL(roleLocation, baseUrl);
          const roleId = roleUrl.pathname.split("/").at(-1);
          assert.match(roleId ?? "", /^[0-9a-f-]{36}$/i);

          setStage("recupera la versión, edita y rechaza la edición obsoleta");
          const detailResponse = await rolesPage.request.get(roleUrl.href, { headers });
          assert.equal(detailResponse.status(), 200);
          const role = await detailResponse.json();
          assert.equal(role.name, roleName);
          assert.equal(typeof role.version, "number");
          const updatedName = `${roleName} editado`;
          const updateData = { name: updatedName, description: role.description, scope: role.scope,
            companyId: role.companyId ?? null, permissions: role.permissions, version: role.version };
          const updateResponse = await rolesPage.request.put(roleUrl.href, { headers, data: updateData });
          assert.equal(updateResponse.status(), 200, "La versión vigente debe permitir guardar.");
          const saved = await updateResponse.json();
          assert.equal(typeof saved.version, "number", "El guardado debe responder la versión nueva.");
          const staleResponse = await rolesPage.request.put(roleUrl.href, { headers, data: updateData });
          assert.equal(staleResponse.status(), 409, "Una versión obsoleta debe responder 409.");
          assert.equal((await staleResponse.json()).code, "General.ConcurrencyConflict");
          const afterStaleResponse = await rolesPage.request.get(roleUrl.href, { headers });
          const afterStale = await afterStaleResponse.json();
          assert.equal(afterStale.name, updatedName, "El conflicto no debe pisar el primer cambio.");
          assert.equal(afterStale.version, saved.version, "La versión que respondió el guardado es la que lee la ficha.");

          setStage("abre el listado real y actualiza un rol desde la pantalla de edición");
          await rolesPage.goto(new URL("/org/roles", baseUrl).href);
          await rolesPage.getByRole("heading", { name: "Roles y permisos" }).waitFor();
          await rolesPage.getByRole("link", { name: updatedName }).click();
          await rolesPage.getByRole("heading", { name: updatedName }).waitFor();
          const roleNameField = rolesPage.getByRole("textbox", { name: "Nombre" });
          await roleNameField.fill(`${updatedName} desde pantalla`);
          const uiUpdate = rolesPage.waitForResponse((response) =>
            new URL(response.url()).pathname === `/api/roles/${roleId}` && response.request().method() === "PUT");
          await rolesPage.getByRole("button", { name: "Guardar cambios", exact: true }).click();
          const uiUpdateResponse = await uiUpdate;
          const uiUpdateProblem = uiUpdateResponse.status() === 200 ? null : await uiUpdateResponse.json().catch(() => null);
          assert.equal(uiUpdateResponse.status(), 200,
            `La pantalla debe guardar el rol con su versión vigente (${uiUpdateProblem?.code ?? "sin código"}; campos: ${Object.keys(uiUpdateProblem?.errors ?? {}).join(", ") || "ninguno"}).`);
          await rolesPage.getByRole("heading", { name: `${updatedName} desde pantalla` }).waitFor();

          setStage("crea un segundo rol desde la pantalla real y envía la versión idempotente");
          const uiRoleName = `Rol UI E2E ${randomUUID()}`;
          await rolesPage.goto(new URL("/org/roles/nuevo", baseUrl).href);
          await rolesPage.getByRole("textbox", { name: "Nombre" }).fill(uiRoleName);
          await rolesPage.getByRole("textbox", { name: "Descripción" }).fill("Creado por el recorrido real del front.");
          setStage("elige que el rol aplica a toda la organización");
          await pickerButton(rolesPage, "Vale en").click();
          await rolesPage.getByRole("option", { name: "Toda la organización" }).click();
          setStage("expande el grupo de permisos Roles");
          await rolesPage.getByRole("button", { name: "Abrir o cerrar Roles", exact: true }).click();
          setStage("selecciona el permiso Ver roles");
          const readRolesPermission = rolesPage.getByRole("checkbox", { name: "Ver roles", exact: true });
          await readRolesPermission.focus();
          await readRolesPermission.press("Space");
          assert.equal(await readRolesPermission.getAttribute("aria-checked"), "true",
            "La casilla Ver roles debe responder a la barra espaciadora.");
          setStage("envía el alta del segundo rol desde la pantalla");
          const uiCreate = rolesPage.waitForResponse((response) =>
            new URL(response.url()).pathname === "/api/roles" && response.request().method() === "POST");
          await rolesPage.getByRole("button", { name: "Crear rol", exact: true }).click();
          const uiCreateResponse = await uiCreate;
          assert.equal(uiCreateResponse.status(), 201, "El formulario real debe crear el rol organizacional.");
          const createdUiRoleId = await uiCreateResponse.json();
          assert.match(createdUiRoleId, /^[0-9a-f-]{36}$/i);
          await rolesPage.getByRole("heading", { name: uiRoleName }).waitFor();

          // B2 (tablero Rol): el nombre repetido se dice debajo del nombre, con el texto del back; corregido, el mismo
          // formulario crea el rol con otra Idempotency-Key (con la misma, el back respondería 422 hasta recargar).
          setStage("intenta crear otro rol con el mismo nombre");
          const repeatedRolePath = "/api/roles";
          await rolesPage.goto(new URL("/org/roles/nuevo", baseUrl).href);
          const repeatedNameField = rolesPage.getByRole("textbox", { name: "Nombre" });
          await repeatedNameField.fill(uiRoleName);
          await pickerButton(rolesPage, "Vale en").click();
          await rolesPage.getByRole("option", { name: "Toda la organización" }).click();
          await rolesPage.getByRole("button", { name: "Abrir o cerrar Roles", exact: true }).click();
          const repeatedPermission = rolesPage.getByRole("checkbox", { name: "Ver roles", exact: true });
          await repeatedPermission.focus();
          await repeatedPermission.press("Space");
          const repeatedCreate = rolesPage.waitForResponse((response) =>
            new URL(response.url()).pathname === repeatedRolePath && response.request().method() === "POST");
          await rolesPage.getByRole("button", { name: "Crear rol", exact: true }).click();
          const repeatedResponse = await repeatedCreate;
          assert.equal(repeatedResponse.status(), 409, "Un nombre repetido en la organización debe responder 409.");
          const repeatedProblem = await repeatedResponse.json();
          assert.equal(repeatedProblem.code, "Roles.Role.AlreadyExists");
          const repeatedKey = repeatedResponse.request().headers()["idempotency-key"];
          assert.match(repeatedKey ?? "", /^[0-9a-f-]{36}$/i, "El alta debe mandar su Idempotency-Key.");
          setStage("ve el nombre repetido debajo de su campo");
          await rolesPage.getByText(repeatedProblem.detail, { exact: true }).waitFor();
          assert.equal(await repeatedNameField.getAttribute("aria-invalid"), "true", "El error del nombre va en su campo.");
          assert.equal(new URL(rolesPage.url()).pathname, "/org/roles/nuevo", "Con el error, sigue en el alta.");

          setStage("corrige el nombre y crea el rol con otra clave");
          const correctedRoleName = `${uiRoleName} corregido`;
          await repeatedNameField.fill(correctedRoleName);
          const correctedCreate = rolesPage.waitForResponse((response) =>
            new URL(response.url()).pathname === repeatedRolePath && response.request().method() === "POST");
          await rolesPage.getByRole("button", { name: "Crear rol", exact: true }).click();
          const correctedResponse = await correctedCreate;
          assert.equal(correctedResponse.status(), 201, "Con el nombre corregido, el mismo formulario crea el rol.");
          const correctedKey = correctedResponse.request().headers()["idempotency-key"];
          assert.match(correctedKey ?? "", /^[0-9a-f-]{36}$/i);
          assert.notEqual(correctedKey, repeatedKey, "El segundo «Crear rol» sale con otra Idempotency-Key.");
          await rolesPage.getByRole("heading", { name: correctedRoleName }).waitFor();

          setStage("intenta borrar un rol de sistema con su versión vigente");
          const systemRoleUrl = new URL(`/api/roles/${systemRole.id}`, baseUrl);
          const systemDelete = await rolesPage.request.delete(systemRoleUrl.href, { headers, data: { version: systemRole.version } });
          assert.equal(systemDelete.status(), 403, "Un rol de sistema no se puede borrar.");

          setStage("abre Mi cuenta como único Dueño y comprueba que la baja está bloqueada");
          await openAccount(rolesPage, "Empresa E2E");
          // Tablero Cuenta (v168): el «Borrar» de «Borrar mi cuenta», apagado; el aviso enumera las organizaciones donde es única Dueña.
          const blockedInfo = rolesPage.getByRole("button", { name: "Por qué no podés borrar tu cuenta", exact: true });
          setStage("comprueba el acceso al motivo de baja bloqueada del único Dueño");
          await blockedInfo.waitFor();
          setStage("comprueba Borrar apagado para el único Dueño");
          assert.equal(await rolesPage.getByRole("button", { name: "Borrar", exact: true }).getAttribute("aria-disabled"), "true",
            "La baja del único Dueño queda apagada.");
          setStage("abre el aviso No podés borrar tu cuenta");
          await blockedInfo.click();
          const blockedDialog = rolesPage.getByRole("dialog");
          await blockedDialog.getByRole("heading", { name: "No podés borrar tu cuenta" }).waitFor();
          setStage("comprueba las tres organizaciones donde la cuenta es única Dueña");
          const reasonPrefix = "Sos la única persona con el rol Dueño en ";
          const blockedReason = blockedDialog.getByText(/^Sos la única persona con el rol Dueño en /);
          await blockedReason.waitFor();
          const soleOwnedOrganizations = (await blockedReason.textContent()).slice(reasonPrefix.length).split(", ").sort();
          assert.deepEqual(soleOwnedOrganizations, ["Alta interrumpida T25", "Empresa E2E", "Pendiente T25"],
            "El aviso identifica las tres organizaciones reales donde la cuenta es única Dueña.");
          setStage("cierra el aviso de baja bloqueada sin solicitar la baja");
          await blockedDialog.getByRole("button", { name: "Entendido", exact: true }).click();
        }],
        ["6: registrar empresa por correo sin crear Personal", async (businessSignupPage, setStage) => {
          await registerBusinessByEmail(businessSignupPage, readyFile, setStage);
        }],
        ["6: invitar desde Usuarios y aceptar con/sin cuenta previa", async (adminPage, setStage) => {
          setStage("ingresa como el mismo Dueño con su método administrado conservado");
          await adminPage.goto(new URL("/login/empresa", baseUrl).href);
          await adminPage.getByRole("textbox", { name: "Correo electrónico" }).fill(managedBusinessEmail);
          const ownerLoginBefore = new Set(await pickupFiles());
          await sendLoginCode(adminPage, setStage);
          await adminPage.getByRole("heading", { name: "Revisá tu correo" }).waitFor();
          await enterCode(adminPage, await codeFromPickup(managedBusinessEmail, ownerLoginBefore));
          await adminPage.getByRole("button", { name: "Verificar", exact: true }).click();
          await expectPath(adminPage, "/org", "ingreso del Dueño para invitar desde Usuarios");
          await acceptCurrentTerms(adminPage);
          await adminPage.getByRole("button", { name: "Cuenta E2E, Empresa E2E", exact: true }).waitFor();

          setStage("prepara su página en borrador por UI sin depender del caso 5b");
          await adminPage.goto(new URL("/org/pagina", baseUrl).href);
          await adminPage.getByRole("heading", { name: "Página pública", exact: true }).waitFor();
          await ensureBusinessPageDraft(adminPage);
          await adminPage.goto(new URL("/org", baseUrl).href);
          setStage("Inicio conserva el área Usuarios");
          const areas = adminPage.getByRole("navigation", { name: "Áreas de la organización" });
          await areas.getByRole("link", { name: /^Usuarios/ }).waitFor();
          setStage("Inicio conserva el área Auditoría");
          await areas.getByRole("link", { name: /^Auditoría/ }).waitFor();
          setStage("Para resolver conserva la página en Borrador");
          const toResolve = adminPage.getByRole("region", { name: "Para resolver" });
          await toResolve.getByText("Borrador", { exact: true }).waitFor();
          assert.equal(await toResolve.getByRole("link", { name: "Ver", exact: true }).getAttribute("href"), "/org/pagina");

          setStage("crea una empresa desde el flujo real de Empresas");
          await adminPage.goto(new URL("/org/empresas", baseUrl).href);
          await adminPage.getByRole("heading", { name: "Empresas", exact: true }).waitFor();
          await adminPage.getByRole("button", { name: "Crear empresa", exact: true }).click();
          const companyDialog = adminPage.getByRole("dialog");
          await companyDialog.getByRole("textbox", { name: "Nombre", exact: true }).fill(e2eCompanyName);
          await pickerButton(companyDialog, "Zona de negocio").click();
          await adminPage.getByRole("option", { name: "Buenos Aires", exact: true }).click();
          const companyCreated = adminPage.waitForResponse((response) => new URL(response.url()).pathname === "/api/companies"
            && response.request().method() === "POST");
          await companyDialog.getByRole("button", { name: "Crear empresa", exact: true }).click();
          const companyResponse = await companyCreated;
          assert.equal(companyResponse.status(), 201, "La pantalla real debe crear la empresa.");
          e2eCompanyId = await companyResponse.json();
          assert.match(e2eCompanyId, /^[0-9a-f-]{36}$/i);
          await adminPage.getByRole("link", { name: e2eCompanyName, exact: true }).waitFor();

          for (const existingAccount of [false, true]) {
            const email = `e2e-ui-invitation-${randomUUID()}@example.test`;
            if (existingAccount) {
              setStage("prepara una cuenta existente sin espacio Personal");
              await invitationCommand(readyFile, { kind: "prepare-recipient", email });
            }
            setStage(`emite desde Usuarios para persona ${existingAccount ? "con cuenta" : "sin cuenta"}`);
            const { invitationId, link } = await inviteFromUsersPage(adminPage, email, e2eCompanyName);
            const browser = adminPage.context().browser();
            assert.ok(browser, "El recorrido requiere el navegador real de Playwright.");
            const recipientContext = await newCaseContext(browser, { ignoreHTTPSErrors: true, locale: "es-AR" });
            const recipientPage = await recipientContext.newPage();
            try {
              setStage("abre la vista previa del enlace recibido por correo");
              await recipientPage.goto(link);
              await recipientPage.getByRole("heading", { name: "Te sumás a Empresa E2E", exact: true }).waitFor({ timeout: 15_000 });
              await recipientPage.getByText(`La invitación es para ${email}.`, { exact: true }).waitFor();
              assert.equal(new URL(recipientPage.url()).hash, "", "El fragmento secreto debe retirarse de la URL.");
              // Tablero Invitacion: la empresa, los roles elegidos y la fecha de envío; quién invita lleva solo su rol (KAN-329).
              const offered = recipientPage.locator("dl");
              await offered.getByText(e2eCompanyName, { exact: true }).waitFor();
              await offered.getByText("Dueño, Administrador", { exact: true }).waitFor();
              await offered.getByText("Enviada", { exact: true }).waitFor();
              await recipientPage.getByText(/ te invitó$/).locator("..").getByText("Dueño", { exact: true }).waitFor();

              if (existingAccount) {
                setStage("ingresa la cuenta existente sin crear Personal");
                await recipientPage.getByRole("button", { name: "Ingresá para aceptar", exact: true }).click();
                await recipientPage.getByRole("textbox", { name: "Correo electrónico" }).fill(email);
                const loginBefore = new Set(await pickupFiles());
                await sendLoginCode(recipientPage, setStage);
                await recipientPage.getByRole("heading", { name: "Revisá tu correo" }).waitFor();
                await enterCode(recipientPage, await codeFromPickup(email, loginBefore));
                await recipientPage.getByRole("button", { name: "Verificar", exact: true }).click();
                await expectPath(recipientPage, "/invitacion", "retorno de la cuenta existente a la invitación");
                const beforeAcceptance = await invitationCommand(readyFile, { kind: "inspect", email, invitationId });
                assert.equal(beforeAcceptance.personalSpaces, 0, "El ingreso para aceptar no puede crear Personal.");
                assert.equal(beforeAcceptance.accepted, false, "El ingreso no consume la invitación.");
              } else {
                await recipientPage.getByText(/^Al aceptar creamos tu cuenta con este correo/).waitFor();
              }

              setStage("acepta la invitación emitida por la pantalla de Usuarios");
              const acceptedResponsePromise = recipientPage.waitForResponse((response) =>
                new URL(response.url()).pathname === "/api/invitations/accept" && response.request().method() === "POST");
              await recipientPage.getByRole("button", { name: "Aceptar invitación", exact: true }).click();
              assert.equal((await acceptedResponsePromise).status(), 200);
              const inspection = await invitationCommand(readyFile, { kind: "inspect", email, invitationId,
                companyId: e2eCompanyId });
              assert.equal(inspection.personalSpaces, 0);
              assert.equal(inspection.activeBusinessAccesses, 1);
              assert.equal(inspection.accepted, true);
              assert.equal(inspection.boundToIdentity, true);
              assert.equal(inspection.companyMembershipActive, true,
                "La invitación debe vincular la membresía a la empresa elegida.");
              assert.equal(inspection.companyAdminAssigned, true,
                "La invitación debe conservar el rol de empresa elegido.");
              if (!existingAccount) {
                // Solo con el correo de la empresa: el aviso de respaldo; si no, entra directo sin pantalla intermedia.
                await recipientPage.getByRole("heading", { name: "Te sumaste a Empresa E2E", exact: true }).waitFor();
                await recipientPage.getByRole("button", { name: "Más tarde", exact: true }).click();
              }
              await expectPath(recipientPage, "/org", "entrada luego de aceptar invitación desde Usuarios");
            } finally {
              await recipientContext.close();
            }
          }
          // B4 (decisiones 86 y 87): quien administra una empresa sin roles de la organización ve en su Inicio la
          // invitación vencida de esa empresa, y «Reenviar» lo lleva a la ficha de la empresa, donde busca y filtra.
          setStage("invita a un Administrador de empresa sin roles de la organización");
          const companyAdminEmail = `e2e-company-admin-${randomUUID()}@example.test`;
          const { link: companyAdminLink } = await inviteFromUsersPage(adminPage, companyAdminEmail, e2eCompanyName, { organizationRole: null });
          setStage("deja vencida otra invitación de la misma empresa");
          const expiredEmail = `e2e-company-expired-${randomUUID()}@example.test`;
          const { invitationId: expiredInvitationId } = await inviteFromUsersPage(adminPage, expiredEmail, e2eCompanyName, { organizationRole: null });
          await invitationCommand(readyFile, { kind: "expire", email: expiredEmail, invitationId: expiredInvitationId });
          const companyAdminBrowser = adminPage.context().browser();
          assert.ok(companyAdminBrowser, "El recorrido requiere el navegador real de Playwright.");
          const companyAdminContext = await newCaseContext(companyAdminBrowser, { ignoreHTTPSErrors: true, locale: "es-AR" });
          const companyAdminPage = await companyAdminContext.newPage();
          try {
            setStage("el Administrador de empresa acepta su invitación");
            await companyAdminPage.goto(companyAdminLink);
            await companyAdminPage.getByRole("heading", { name: "Te sumás a Empresa E2E", exact: true }).waitFor({ timeout: 15_000 });
            await companyAdminPage.locator("dl").getByText(e2eCompanyName, { exact: true }).waitFor();
            const companyAdminAccepted = companyAdminPage.waitForResponse((response) =>
              new URL(response.url()).pathname === "/api/invitations/accept" && response.request().method() === "POST");
            await companyAdminPage.getByRole("button", { name: "Aceptar invitación", exact: true }).click();
            assert.equal((await companyAdminAccepted).status(), 200);
            await companyAdminPage.getByRole("heading", { name: "Te sumaste a Empresa E2E", exact: true }).waitFor();
            await companyAdminPage.getByRole("button", { name: "Más tarde", exact: true }).click();
            await expectPath(companyAdminPage, "/org", "entrada del Administrador de empresa");

            setStage("el Administrador de empresa ve su «Para resolver», con la empresa en su grupo");
            await companyAdminPage.getByRole("heading", { level: 2, name: "Tus empresas" }).waitFor();
            const companyToResolve = companyAdminPage.getByRole("region", { name: "Para resolver" });
            // Lienzo v120: la empresa va en el encabezado de su grupo («Invitaciones vencidas · Empresa E2E»), no en la fila.
            await companyToResolve.getByRole("row").filter({ hasText: "Invitaciones vencidas" }).filter({ hasText: e2eCompanyName }).waitFor();
            const expiredRow = companyToResolve.getByRole("row").filter({ hasText: expiredEmail });
            await expiredRow.getByText("Vencida", { exact: true }).waitFor();
            assert.equal(await expiredRow.getByText(e2eCompanyName, { exact: true }).count(), 0);
            const resend = expiredRow.getByRole("link", { name: "Reenviar", exact: true });
            assert.equal(await resend.getAttribute("href"), `/org/empresas/${e2eCompanyId}`);

            setStage("«Reenviar» abre la ficha de su empresa, con sus miembros");
            await resend.click();
            await expectPath(companyAdminPage, `/org/empresas/${e2eCompanyId}`, "ficha de la empresa del Administrador de empresa");
            await companyAdminPage.getByRole("heading", { level: 1, name: e2eCompanyName, exact: true }).waitFor();
            setStage("ve Miembros sin pestañas y conserva el rol Administrador de empresa");
            // B4: sin roles.read solo ve Miembros; Page presenta ese grupo sin barra ni tabpanel.
            assert.equal(await companyAdminPage.getByRole("tablist").count(), 0);
            const companyMembers = companyAdminPage.getByRole("table");
            await companyMembers.waitFor();
            await companyMembers.getByRole("row").filter({ hasText: companyAdminEmail }).getByText("Administrador", { exact: true }).waitFor();
            assert.equal(await companyAdminPage.getByText("No tenés permiso.", { exact: true }).count(), 0);

            setStage("busca un miembro y filtra los miembros por estado");
            const membersRead = (check) => companyAdminPage.waitForResponse((response) => {
              const url = new URL(response.url());
              return url.pathname === `/api/companies/${e2eCompanyId}/members/paged` && check(url.searchParams) && response.status() === 200;
            });
            const searched = membersRead((params) => params.get("search") === companyAdminEmail);
            await companyAdminPage.getByRole("searchbox", { name: "Buscar por nombre o correo", exact: true }).fill(companyAdminEmail);
            await searched;
            await companyMembers.getByRole("row").filter({ hasText: companyAdminEmail }).waitFor();
            const filtered = membersRead((params) => params.get("state") === "Active");
            await companyAdminPage.getByRole("button", { name: "Estado: todos", exact: true }).click();
            await companyAdminPage.getByRole("option", { name: /^Activos/ }).click();
            await filtered;
            assert.equal(new URL(companyAdminPage.url()).searchParams.get("state"), "Active");
            await companyMembers.getByRole("row").filter({ hasText: companyAdminEmail }).getByText("Activo", { exact: true }).waitFor();
          } finally {
            await companyAdminContext.close();
          }

          const updatedCompanyName = `${e2eCompanyName} actualizada`;
          setStage("edita la empresa desde su ficha");
          await adminPage.goto(new URL(`/org/empresas/${e2eCompanyId}`, baseUrl).href);
          await adminPage.getByRole("heading", { name: e2eCompanyName, exact: true }).waitFor();
          await adminPage.getByRole("button", { name: "Editar empresa", exact: true }).click();
          const companyEdit = adminPage.getByRole("dialog");
          await companyEdit.getByRole("textbox", { name: "Nombre", exact: true }).fill(updatedCompanyName);
          const companyUpdated = adminPage.waitForResponse((response) =>
            new URL(response.url()).pathname === `/api/companies/${e2eCompanyId}` && response.request().method() === "PUT");
          await companyEdit.getByRole("button", { name: "Guardar cambios", exact: true }).click();
          assert.equal((await companyUpdated).status(), 200, "La ficha debe guardar la empresa con su versión.");
          await adminPage.getByRole("heading", { name: updatedCompanyName, exact: true }).waitFor();
          await adminPage.getByText("Administrador", { exact: true }).first().waitFor();

          setStage("guarda el nombre de la organización desde Configuración");
          await adminPage.goto(new URL("/org/configuracion", baseUrl).href);
          const organizationName = adminPage.getByRole("textbox", { name: "Nombre de la organización", exact: true });
          await organizationName.waitFor();
          await organizationName.fill("Empresa E2E configurada");
          const settingsUpdated = adminPage.waitForResponse((response) =>
            new URL(response.url()).pathname === "/api/organization/settings" && response.request().method() === "PUT");
          await adminPage.getByRole("button", { name: "Guardar cambios", exact: true }).click();
          assert.equal((await settingsUpdated).status(), 200, "Configuración debe guardar con su versión.");
          e2eOrganizationName = "Empresa E2E configurada";
          assert.equal(
            await adminPage.getByRole("textbox", { name: "Nombre de la organización", exact: true }).inputValue(),
            "Empresa E2E configurada",
            "Configuración debe mostrar el nombre que acaba de guardar.",
          );

          // B11 (tablero Avisos › «Salir sin guardar»): con cambios, un enlace del menú pregunta antes de salir;
          // «Seguir editando» conserva lo escrito y «Salir sin guardar» se va sin mandar nada.
          setStage("cambia el nombre en Configuración y toca Inicio en el menú");
          let settingsWritesWhileLeaving = 0;
          const countSettingsWrites = (request) => {
            if (new URL(request.url()).pathname === "/api/organization/settings" && request.method() !== "GET") settingsWritesWhileLeaving++;
          };
          adminPage.on("request", countSettingsWrites);
          try {
            await organizationName.fill("Empresa E2E sin guardar");
            // La banda no dice «Cambios sin guardar» (F1, base de la 12): lo escrito queda en el campo.
            assert.equal(await organizationName.inputValue(), "Empresa E2E sin guardar");
            const homeLink = adminPage.getByRole("navigation", { name: "General", exact: true }).getByRole("link", { name: "Inicio", exact: true });
            await homeLink.click();
            const leaveDialog = adminPage.getByRole("dialog", { name: "¿Salir sin guardar?" });
            await leaveDialog.waitFor();
            await leaveDialog.getByText("Se pierde lo que cambiaste acá.", { exact: true }).waitFor();
            assert.equal(new URL(adminPage.url()).pathname, "/org/configuracion", "Antes de confirmar, sigue en Configuración.");
            setStage("«Seguir editando» conserva lo escrito");
            await leaveDialog.getByRole("button", { name: "Seguir editando", exact: true }).click();
            await leaveDialog.waitFor({ state: "detached" });
            assert.equal(await organizationName.inputValue(), "Empresa E2E sin guardar", "«Seguir editando» conserva lo escrito.");
            setStage("sale sin guardar");
            await homeLink.click();
            await leaveDialog.getByRole("button", { name: "Salir sin guardar", exact: true }).click();
            await expectPath(adminPage, "/org", "salir de Configuración sin guardar");
          } finally {
            adminPage.off("request", countSettingsWrites);
          }
          assert.equal(settingsWritesWhileLeaving, 0, "Salir sin guardar no manda el cambio.");
          setStage("vuelve a Configuración y encuentra lo último guardado");
          await adminPage.goto(new URL("/org/configuracion", baseUrl).href);
          await organizationName.waitFor();
          let nameAfterLeaving = "";
          for (const deadline = Date.now() + 10_000; Date.now() < deadline; await delay(200)) {
            nameAfterLeaving = await organizationName.inputValue();
            if (nameAfterLeaving !== "") break;
          }
          assert.equal(nameAfterLeaving, "Empresa E2E configurada", "Salir sin guardar deja el nombre guardado.");

          setStage("abre la Página pública para editarla");
          await adminPage.goto(new URL("/org/pagina", baseUrl).href);
          const publicSlug = adminPage.getByRole("textbox", { name: "Dirección de la página", exact: true });
          const publicName = adminPage.getByRole("textbox", { name: "Nombre de la página", exact: true });
          await publicSlug.waitFor({ timeout: 10_000 });
          setStage("comprueba la disponibilidad del slug elegido");
          const slugAvailability = adminPage.waitForResponse((response) => {
            const url = new URL(response.url());
            return url.pathname === "/api/public-site/slug-availability"
              && url.searchParams.get("slug") === "empresa-e2e-etapa6";
          });
          await publicSlug.fill("empresa-e2e-etapa6");
          await publicName.fill("Página pública E2E");
          const slugResponse = await slugAvailability;
          assert.equal(slugResponse.status(), 200, "El chequeo público debe responder la disponibilidad del slug.");
          assert.equal((await slugResponse.json()).availability, "Available");
          await adminPage.getByText("La dirección está disponible.", { exact: true }).waitFor({ timeout: 10_000 });
          setStage("guarda el borrador de la Página pública");
          const publicPageRefreshed = adminPage.waitForResponse((response) =>
            new URL(response.url()).pathname === "/api/organization/public-page" && response.request().method() === "GET");
          const pageUpdated = adminPage.waitForResponse((response) =>
            new URL(response.url()).pathname === "/api/organization/public-page" && response.request().method() === "PUT");
          await adminPage.getByRole("button", { name: "Guardar cambios", exact: true }).click();
          assert.equal((await pageUpdated).status(), 200, "La Página pública debe guardar los datos del borrador.");
          const refreshedPageResponse = await publicPageRefreshed;
          assert.equal(refreshedPageResponse.status(), 200);
          const refreshedPage = await refreshedPageResponse.json();
          assert.equal(refreshedPage.slug, "empresa-e2e-etapa6");
          assert.ok(refreshedPage.version > 0, "El borrador guardado debe tener una versión nueva antes de publicarlo.");
          assert.equal(refreshedPage.isPublished, false, "El borrador debe seguir sin publicar después de guardarlo.");
          assert.equal(refreshedPage.publishBlockedAtUtc, null, "La página nueva no debe estar bloqueada por moderación.");
          setStage("publica la página con la versión actualizada");
          const pagePublished = adminPage.waitForResponse((response) =>
            new URL(response.url()).pathname === "/api/organization/public-page/publish" && response.request().method() === "POST");
          const pageAfterPublication = adminPage.waitForResponse((response) =>
            new URL(response.url()).pathname === "/api/organization/public-page" && response.request().method() === "GET");
          // Tablero Pagina-Org: se publica con el interruptor de «Publicación», que se aplica al momento.
          const publishSwitch = adminPage.getByRole("switch", { name: "Visible en empresa-e2e-etapa6.localtest.me:5174", exact: true });
          await publishSwitch.waitFor({ timeout: 10_000 });
          assert.ok(await publishSwitch.isEnabled(),
            `El borrador debe habilitar el interruptor de Publicación tras refrescar: versión=${refreshedPage.version}.`);
          assert.equal(await publishSwitch.isChecked(), false, "El borrador empieza con la publicación apagada.");
          await publishSwitch.click({ timeout: 5_000 });
          const publicationResponse = await pagePublished;
          const publicationError = publicationResponse.status() === 200 ? "" : ` (${(await publicationResponse.json()).code ?? "sin código"})`;
          assert.equal(publicationResponse.status(), 200, `La Página pública debe publicarse con su versión actual${publicationError}.`);
          const publishedPageResponse = await pageAfterPublication;
          assert.equal(publishedPageResponse.status(), 200, "La Página pública debe refrescarse después de publicar.");
          const publishedPage = await publishedPageResponse.json();
          assert.equal(publishedPage.isPublished, true, "La lectura posterior debe confirmar la publicación persistida.");
          await adminPage.getByRole("link", { name: "Ver página", exact: true }).waitFor();

          setStage("comprueba Auditoría y el nombre/empresa de la membresía invitada");
          const authorization = accountTokens.get(adminPage);
          assert.equal(typeof authorization, "string", "El Dueño debe tener un token Business real.");
          const auditResponse = await adminPage.request.get(new URL("/api/organization/audit?period=all&limit=25", baseUrl).href,
            { headers: { Authorization: authorization } });
          assert.equal(auditResponse.status(), 200, "La organización debe consultar su auditoría real.");
          const audit = await auditResponse.json();
          const invitedEntry = audit.items.find((entry) => entry.affectedDisplayName === "Persona invitada E2E"
            && entry.whereText === updatedCompanyName);
          assert.ok(invitedEntry, "La auditoría debe indicar el nombre afectado y la empresa donde se asignó el rol.");
          // Tablero Auditoria-Org (tandas 4f y 4g del back): invitar a alguien a una empresa con sus roles es una sola
          // entrada, «Invitó a …» con el correo de la invitación tapado; la persona afectada sale con su nombre de hoy.
          assert.match(invitedEntry.actionText, /^Invitó a /, `La entrada de la invitación dice «${invitedEntry.actionText}».`);
          await adminPage.goto(new URL("/org/auditoria", baseUrl).href);
          await adminPage.getByRole("heading", { name: "Auditoría", exact: true }).waitFor();
          await adminPage.getByText(invitedEntry.actionText, { exact: true }).filter({ visible: true }).first().waitFor();
          await adminPage.getByText(updatedCompanyName, { exact: true }).filter({ visible: true }).first().waitFor();
        }],
        ...[false, true].map((existingAccount) => [
          `3c: aceptar invitación ${existingAccount ? "con cuenta previa sin Personal" : "sin cuenta y sin Personal"} desde el .eml`,
          async (invitationPage, setStage) => {
            const email = `e2e-invitation-${randomUUID()}@example.test`;
            const before = new Set(await pickupFiles());
            setStage("emite por InvitationIssuer en la base aislada");
            const issued = await invitationCommand(readyFile, { kind: "emit", email, existingAccount });
            setStage("lee el enlace del .eml real");
            const link = await invitationFromPickup(email, before);
            setStage("abre /invitacion y ve la vista previa");
            await invitationPage.goto(link);
            await invitationPage.getByRole("heading", { name: `Te sumás a ${e2eOrganizationName}`, exact: true }).waitFor({ timeout: 15_000 });
            await invitationPage.getByText(`La invitación es para ${email}.`, { exact: true }).waitFor();
            assert.equal(new URL(invitationPage.url()).hash, "", "El fragmento secreto debe retirarse antes de seguir.");
            if (existingAccount) {
              setStage("ingresa como la cuenta destinataria sin seleccionar acceso");
              await invitationPage.getByRole("button", { name: "Ingresá para aceptar", exact: true }).click();
              await invitationPage.getByRole("textbox", { name: "Correo electrónico" }).fill(email);
              const loginBefore = new Set(await pickupFiles());
              await sendLoginCode(invitationPage, setStage);
              await invitationPage.getByRole("heading", { name: "Revisá tu correo" }).waitFor();
              await enterCode(invitationPage, await codeFromPickup(email, loginBefore));
              await invitationPage.getByRole("button", { name: "Verificar", exact: true }).click();
              await expectPath(invitationPage, "/invitacion", "retorno a la invitación");
              const beforeAcceptance = await invitationCommand(readyFile, { kind: "inspect", email, invitationId: issued.invitationId });
              assert.equal(beforeAcceptance.personalSpaces, 0, "Ingresar para aceptar no puede crear Personal para una cuenta previa.");
              assert.equal(beforeAcceptance.accepted, false, "El ingreso no debe consumir la invitación.");
            }
            setStage("acepta la invitación real");
            const acceptedResponse = invitationPage.waitForResponse((response) =>
              new URL(response.url()).pathname === "/api/invitations/accept" && response.request().method() === "POST");
            await invitationPage.getByRole("button", { name: "Aceptar invitación", exact: true }).click();
            assert.equal((await acceptedResponse).ok(), true, "La aceptación real debe completar su transacción.");
            const inspection = await invitationCommand(readyFile, { kind: "inspect", email, invitationId: issued.invitationId });
            assert.equal(inspection.personalSpaces, 0, "Aceptar no puede crear Personal, tampoco para una cuenta previa.");
            assert.equal(inspection.activeBusinessAccesses, 1);
            assert.equal(inspection.accepted, true);
            assert.equal(inspection.boundToIdentity, true);
            if (!existingAccount) {
              await invitationPage.getByRole("heading", { name: `Te sumaste a ${e2eOrganizationName}`, exact: true }).waitFor();
              setStage("comprueba identidad vinculada sin espacio Personal antes de cambiar acceso");
              await invitationPage.getByRole("button", { name: "Más tarde", exact: true }).click();
            }
            setStage("entra a la organización con la membresía activa");
            await expectPath(invitationPage, "/org", "entrada luego de aceptar");
            await expectProfile(invitationPage, e2eOrganizationName, "entrada luego de aceptar");
            await invitationPage.reload();
            await expectProfile(invitationPage, e2eOrganizationName, "F5 luego de aceptar");
          },
        ]),
        ["3b seguridad: sumar correo manda sólo código del nuevo", async (accountPage, setStage) => {
          const original = await registerPerson(accountPage, undefined, setStage);
          await openAccount(accountPage);
          await addPersonalEmail(accountPage, original, { onStage: setStage });
        }],
        ["3b seguridad: registro con posesión recupera un correo pendiente de otra cuenta", async (accountPage, setStage) => {
          setStage("registra la cuenta anterior");
          const originalEmail = await registerPerson(accountPage, undefined, setStage);
          setStage("crea un correo pendiente en la cuenta anterior");
          await openAccount(accountPage);
          const reserved = await addPersonalEmail(accountPage, originalEmail, { verify: false, onStage: setStage });
          setStage("registra la cuenta nueva con el correo pendiente");
          await signOut(accountPage, "Personal");
          await registerPerson(accountPage, reserved, setStage);
          setStage("comprueba el método en la cuenta nueva");
          await openAccount(accountPage);
          await accountPage.getByText(reserved, { exact: true }).first().waitFor();
          await signOut(accountPage, "Personal");
          await accountPage.goto(new URL("/login", baseUrl).href);
          await accountPage.getByRole("textbox", { name: "Correo electrónico" }).fill(originalEmail);
          const previousOwnerLogin = new Set(await pickupFiles());
          await sendLoginCode(accountPage, setStage);
          await accountPage.getByRole("heading", { name: "Revisá tu correo" }).waitFor();
          await enterCode(accountPage, await codeFromPickup(originalEmail, previousOwnerLogin));
          await accountPage.getByRole("button", { name: "Verificar", exact: true }).click();
          await openAccount(accountPage);
          assert.equal(await accountPage.getByText(reserved, { exact: true }).count(), 0,
            "El método pendiente debe salir de la cuenta anterior al probar la posesión.");
        }],
        ["3b: sumar correo personal con código leído del .eml", async (accountPage) => {
          const originalEmail = await registerPerson(accountPage);
          await openAccount(accountPage);
          await addPersonalEmail(accountPage, originalEmail);
        }],
        ["3b: quitar un método sin código adicional", async (accountPage, setStage) => {
          setStage("registra la identidad para retirar un método");
          const originalEmail = await registerPerson(accountPage, undefined, setStage);
          setStage("abre Mi cuenta");
          await openAccount(accountPage);
          setStage("agrega y verifica el método que va a retirar");
          const addedEmail = await addPersonalEmail(accountPage, originalEmail);
          const before = new Set(await pickupFiles());
          setStage("confirma quitar sin código y espera que la cuenta muestre el cambio");
          await confirmAccountMethod(accountPage, addedEmail, "Quitar");
          assert.equal(await accountPage.getByText(addedEmail, { exact: true }).count(), 0);
          await waitForAccountNotice(originalEmail, before, /quit/i);
        }],
        ["3b: pedir baja y cancelarla ingresando durante la gracia", async (accountPage, setStage) => {
          const email = await registerPerson(accountPage);
          await openAccount(accountPage);
          await accountPage.getByRole("button", { name: "Borrar", exact: true }).click();
          const dialog = accountPage.getByRole("dialog");
          await dialog.getByRole("textbox", { name: /Motivo/ }).fill("Recorrido propio del E2E");
          assert.equal(await dialog.locator('input[inputmode="numeric"]').count(), 0);
          await dialog.getByRole("button", { name: "Borrar", exact: true }).click();
          await accountPage.getByRole("heading", { name: "Cerramos tu sesión" }).waitFor();
          await accountPage.goto(new URL("/login", baseUrl).href);
          await accountPage.getByRole("textbox", { name: "Correo electrónico" }).fill(email);
          const loginBefore = new Set(await pickupFiles());
          await sendLoginCode(accountPage, setStage);
          await accountPage.getByRole("heading", { name: "Revisá tu correo" }).waitFor();
          await enterCode(accountPage, await codeFromPickup(email, loginBefore));
          await accountPage.getByRole("button", { name: "Verificar", exact: true }).click();
          await accountPage.getByRole("heading", { name: "Tu cuenta está por borrarse" }).waitFor();
          await accountPage.getByRole("button", { name: "Cancelar el borrado y entrar" }).click();
          await expectPath(accountPage, "/", "cancelar baja");
          await expectProfile(accountPage, "Personal", "cancelar baja");
        }],
        ["3b: cambiar el idioma a en-US desde /cuenta", async (accountPage) => {
          await registerPerson(accountPage);
          await openAccount(accountPage);
          const culture = pickerButton(accountPage, "Idioma y región");
          await culture.waitFor({ state: "visible" });
          for (let attempt = 0; attempt < 120 && !(await culture.isEnabled()); attempt++) await delay(250);
          assert.equal(await culture.isEnabled(), true, "La lista de culturas debe terminar de cargar.");
          await culture.click();
          await accountPage.getByRole("option", { name: /^(English|Inglés) \(United States|Estados Unidos/ }).click();
          await accountPage.getByRole("button", { name: "Guardar cambios", exact: true }).click();
          await accountPage.getByRole("heading", { name: "My account", exact: true }).waitFor();
          await accountPage.reload();
          await accountPage.getByRole("heading", { name: "My account", exact: true }).waitFor();
          assert.equal(await accountPage.locator("html").getAttribute("lang"), "en");
          assert.equal(await accountPage.evaluate(() => localStorage.getItem("arquitecturabasemt.culture")), "en-US");
        }],
        ["3b: aceptar versión nueva de términos que bloquea el ingreso", async (accountPage, setStage) => {
          await registerPerson(accountPage, undefined, setStage);
          setStage("abre Mi cuenta antes de publicar términos");
          await openAccount(accountPage);
          setStage("publica la versión nueva real de términos");
          const published = await publishNewTerms(readyFile);
          const proofPage = await accountPage.context().newPage();
          try {
            setStage("comprueba por UI el ID y la versión publicados en la API pública");
            const [terms] = await responsesForAction(proofPage,
              [(response) => new URL(response.url()).pathname === "/api/legal/terms"],
              () => proofPage.goto(new URL("/terminos", baseUrl).href));
            assert.equal(terms.status(), 200);
            assertPublishedTerms(await terms.json(), published);
            setStage("una segunda vista privada observa Me pendiente antes de F5 en la primera");
            const [me] = await responsesForAction(proofPage,
              [(response) => new URL(response.url()).pathname === "/api/me"],
              () => proofPage.goto(new URL("/cuenta", baseUrl).href));
            assert.equal(me.status(), 200);
            assertPendingTerms(await me.json(), published);
            await proofPage.getByRole("heading", { name: "Actualizamos los términos", exact: true }).waitFor();
          } finally { await proofPage.close(); }
          setStage("F5 exige los términos nuevos");
          await accountPage.reload();
          await accountPage.getByRole("heading", { name: "Actualizamos los términos" }).waitFor();
          setStage("rechaza aceptación sin marcar la casilla");
          // Como el tablero Aceptar-Terminos: el botón no se apaga; sin la casilla pide la aceptación.
          assert.equal(await accountPage.getByRole("button", { name: "Aceptar y seguir" }).isDisabled(), false);
          await accountPage.getByRole("button", { name: "Aceptar y seguir" }).click();
          await accountPage.getByRole("alert").filter({ hasText: "Aceptá los Términos y la Política de privacidad." }).waitFor();
          assert.equal(await accountPage.getByRole("heading", { name: "Actualizamos los términos" }).isVisible(), true);
          await accountPage.getByRole("checkbox", { name: /Leí y acepto/ }).check();
          const [acceptance, methods] = await responsesForAction(accountPage,
            [(response) => new URL(response.url()).pathname === "/api/legal/accept" && response.request().method() === "POST",
              (response) => new URL(response.url()).pathname === "/api/me/login-methods"],
            () => accountPage.getByRole("button", { name: "Aceptar y seguir" }).click());
          assert.equal(acceptance.status(), 204);
          assert.ok(acceptance.request().postDataJSON().documents.some((document) => document.id === published.id && document.version === published.version));
          assert.equal(methods.status(), 200, "Los métodos protegidos vuelven a estar disponibles tras aceptar los legales.");
          await accountPage.getByRole("heading", { name: "Mi cuenta", exact: true }).waitFor();
        }],
        ...[1440, 390].map((width) => [`7: sitio público, directorio y regreso como persona a ${width}`, async (publicPage, setStage) => {
          setStage("prepara una cuenta real propia del recorrido");
          const email = await registerPerson(publicPage, undefined, setStage);
          await signOut(publicPage, "Personal");
          await publicPage.setViewportSize({ width, height: width === 390 ? 844 : 900 });
          const site = new URL(baseUrl);
          site.hostname = `publica-e2e-etapa7.${baseUrl.hostname}`;
          const unavailable = new URL(baseUrl);
          unavailable.hostname = `suspendida-e2e-etapa7.${baseUrl.hostname}`;
          const continueLink = publicPage.getByRole("button", { name: "Ingresá para continuar", exact: true });
          const openAccountMenu = async () => {
            await publicPage.getByRole("button", width === 390
              ? { name: "Tu cuenta", exact: true } : { name: /, Personal$/ }).click();
          };
          const closePublicSession = async () => {
            await openAccountMenu();
            await publicPage.getByRole(width === 390 ? "button" : "menuitem", { name: /^Salir/ }).click();
            await continueLink.waitFor({ timeout: 30_000 });
            assert.equal(new URL(publicPage.url()).origin, site.origin, "Salir vuelve al origen de esta página pública.");
          };

          setStage("abre la publicación anónima real del subdominio");
          await publicPage.goto(site.href);
          await publicPage.getByRole("heading", { name: "Compañía pública E2E", exact: true }).waitFor();
          setStage("espera el CTA anónimo después de salir del dominio principal");
          await continueLink.waitFor();
          assert.equal(await publicPage.getByRole("button", { name: "Abrir el menú", exact: true }).count(), 0);
          setStage("ingresa como persona desde la publicación mediante el código real");
          await continueLink.click();
          await publicPage.getByRole("textbox", { name: "Correo electrónico" }).fill(email);
          assert.equal(new URL(publicPage.url()).origin, baseUrl.origin, "El ingreso vive en el issuer principal.");
          const before = new Set(await pickupFiles());
          await sendLoginCode(publicPage, setStage);
          await publicPage.getByRole("heading", { name: "Revisá tu correo", exact: true }).waitFor();
          await enterCode(publicPage, await codeFromPickup(email, before));
          await publicPage.getByRole("button", { name: "Verificar", exact: true }).click();
          setStage("vuelve a la publicación después de verificar el código");
          await publicPage.waitForURL((url) => url.origin === site.origin && url.pathname === "/", { timeout: 30_000 });
          await publicPage.getByRole("heading", { name: "Compañía pública E2E", exact: true }).waitFor();
          assert.equal(new URL(publicPage.url()).origin, site.origin, "El código vuelve al subdominio que lo inició.");
          await openAccountMenu();
          const accountLink = publicPage.getByRole(width === 390 ? "link" : "menuitem", { name: "Mi cuenta", exact: true });
          assert.equal(await accountLink.getAttribute("href"), new URL("/cuenta", baseUrl).href);
          await publicPage.keyboard.press("Escape");

          setStage("recarga la publicación y conserva la sesión sin otro código");
          await publicPage.reload();
          await publicPage.getByRole("heading", { name: "Compañía pública E2E", exact: true }).waitFor();
          await publicPage.getByRole("button", width === 390
            ? { name: "Tu cuenta", exact: true } : { name: /, Personal$/ }).waitFor();
          assert.equal(await continueLink.count(), 0);
          setStage("sale y vuelve a ver la publicación sin sesión");
          await closePublicSession();

          setStage("busca sin acentos en el directorio real del dominio principal");
          await publicPage.goto(new URL("/empresas", baseUrl).href);
          await publicPage.getByRole("searchbox", { name: "Buscar por nombre", exact: true }).fill("compania publica");
          const company = publicPage.getByRole("link", { name: /^Compañía pública E2E/ }).filter({ visible: true });
          await company.waitFor();
          assert.equal(await company.getAttribute("href"), site.href);
          if (width === 390) {
            await publicPage.getByRole("button", { name: "Abrir el menú", exact: true }).click();
            await publicPage.getByRole("link", { name: "Empresas", exact: true }).filter({ visible: true }).waitFor();
            await publicPage.keyboard.press("Escape");
          }
          await company.click();
          await continueLink.waitFor();
          assert.equal(new URL(publicPage.url()).origin, site.origin);
          setStage("comprueba el 404 uniforme de la organización publicada y suspendida");
          await publicPage.goto(unavailable.href);
          await publicPage.getByRole("heading", { name: "Esta página no está disponible", exact: true }).waitFor();
          assert.equal(await publicPage.getByRole("link", { name: "Ir a ArquitecturaBase", exact: true }).getAttribute("href"), baseUrl.href);
          assert.equal(await publicPage.getByText(/suspendida|bloqueada|borrador/i).count(), 0);
          await publicPage.goto(new URL("/org", site).href);
          await publicPage.getByRole("heading", { name: "Esta página no está disponible", exact: true }).waitFor();

          setStage("crear una cuenta desde la publicación conserva el regreso");
          await publicPage.goto(site.href);
          await continueLink.click();
          const signupEmail = `e2e-public-signup-${randomUUID()}@example.test`;
          await publicPage.getByRole("textbox", { name: "Correo electrónico" }).fill(signupEmail);
          await publicPage.getByRole("button", { name: "Enviar código", exact: true }).click();
          await publicPage.getByRole("link", { name: "Creá una", exact: true }).click();
          await registerPerson(publicPage, signupEmail, setStage, { opened: true, storefront: true });
          await publicPage.getByRole("heading", { name: "Compañía pública E2E", exact: true }).waitFor();
          assert.equal(new URL(publicPage.url()).origin, site.origin);
          assert.equal(await continueLink.count(), 0);
          await closePublicSession();
          if (width === 390) {
            setStage("la portada móvil tiene su menú web y la publicación no");
            await publicPage.goto(baseUrl.href);
            await publicPage.getByRole("button", { name: "Abrir el menú", exact: true }).click();
            await publicPage.getByRole("link", { name: "Empresas", exact: true }).filter({ visible: true }).waitFor();
            assert.equal(await publicPage.getByRole("navigation", { name: "Secciones", exact: true }).count(), 1);
            assert.equal(await publicPage.getByRole("link", { name: "Más", exact: true }).count(), 0);
          }
        }]),

        // E9 (I1): segundo factor, «Confirmá que sos vos», restablecer, cookies, permisos, Auditoría y, al final, la cuota.
        ...etapa9Cases({ browser, baseUrl, readyFile, loginThroughUi, signInFirstFactor, signOut, platformNavigate, openPlatformAccount,
          registerPerson, registerBusinessByEmail, expectPath, expectProfile }),
      ];
      const selectedAccountCases = onlyCase
        ? accountCases.filter(([name]) => onlyCase.split(",").some((term) => name.includes(term.trim())))
        // SSE comparte las cuentas sintéticas del recorrido general y se ejecuta aparte para respetar el plazo entre códigos.
        : accountCases.filter(([name]) => !name.startsWith(liveNoticesCase));
      assert.ok(selectedAccountCases.length > 0 || onlyCase.includes("390"), "MT_E2E_ONLY_CASE debe coincidir con un recorrido de cuenta existente.");
      for (const [name, journey] of selectedAccountCases) {
        let caseFinished;
        // A8 hace cuatro ingresos del mismo destino y respeta sus cuatro cooldowns de 60 s; comparte el presupuesto de los recorridos largos.
        // E9 espera intervalos del autenticador, cooldowns del código y la ventana de una cuota.
        await t.test(name, { timeout: name.startsWith("5") || name.startsWith("A8:") || name.startsWith("E9-") ? 600_000 : 240_000 }, async (caseTest) => {
          caseFinished = runCase(caseTest.signal, async () => {
            const accountContext = await newCaseContext(browser, { ignoreHTTPSErrors: true, locale: "es-AR" });
            let lastFailure = "";
            let lastApiActivity = "";
            let lastInvitationState = "";
            let lastPublicSiteState = "";
            let lastOidcActivity = "";
            let pageErrorName = "";
            let stage = "inicia el recorrido";
            const accountPage = await accountContext.newPage();
            accountPage.setDefaultTimeout(30_000);
            accountPage.on("pageerror", (error) => { pageErrorName = error?.name ?? "Error"; });
            accountPage.on("request", (request) => {
              const authorization = request.headers().authorization;
              const requestUrl = new URL(request.url());
              if (!requestUrl.pathname.startsWith("/api/")) return;
              lastApiActivity = `${request.method()} ${requestUrl.pathname}`;
              if (authorization?.startsWith("Bearer ")) accountTokens.set(accountPage, authorization);
          });
          accountPage.on("response", async (response) => {
            const responseUrl = new URL(response.url());
            if (responseUrl.pathname.startsWith("/connect/")) {
              lastOidcActivity = `${response.request().method()} ${responseUrl.pathname} → ${response.status()}`;
              if (response.status() >= 400) {
                try {
                  const problem = await response.json();
                  const code = problem.error;
                  if (typeof code === "string" && /^[a-z_]+$/.test(code)) lastOidcActivity += ` ${code}`;
                } catch { /* No se imprime la respuesta OIDC ni sus credenciales. */ }
              }
            }
            if (!responseUrl.pathname.startsWith("/api/")) return;
            lastApiActivity = `${response.request().method()} ${responseUrl.pathname} → ${response.status()}`;
            if (responseUrl.pathname === "/api/invitations/preview" && response.status() === 200) {
              try {
                const payload = await response.json();
                lastInvitationState = typeof payload?.state === "string" && /^[A-Za-z]+$/.test(payload.state)
                  ? `preview ${payload.state}` : "preview recibido";
              } catch { lastInvitationState = "preview recibido"; }
            }
            if (/^\/api\/platform\/tenants\/[0-9a-f-]+\/public-site$/.test(responseUrl.pathname) && response.status() === 200) {
              try {
                const payload = await response.json();
                lastPublicSiteState = `página publicada ${payload.isPublished === true}, bloqueada ${payload.publishBlockedAtUtc != null}, dirección ${payload.slug != null}`;
              } catch { lastPublicSiteState = "estado de página no legible"; }
            }
            if (response.status() < 400) return;
            let code;
            let fields = [];
            try {
              const problem = await response.json();
              code = problem.code;
              fields = Object.keys(problem.errors ?? {}).filter((field) => /^[A-Za-z.]+$/.test(field));
            } catch { /* El estado basta si no hay ProblemDetails. */ }
            const sort = responseUrl.searchParams.get("sort");
            const knownSort = ["name", "displayName", "lastSignInAtUtc", "createdAt", "createdAtUtc"];
            const sortDiagnostic = sort && knownSort.includes(sort.replace(/^-/, "")) ? `; sort ${sort}` : "";
            lastFailure = `${response.request().method()} ${responseUrl.pathname} HTTP ${response.status()}${typeof code === "string" && /^[A-Za-z0-9.]+$/.test(code) ? ` ${code}` : ""}${fields.length ? `; campos ${fields.join(", ")}` : ""}${sortDiagnostic}`;
          });
          const reportAbort = () => {
            const diagnostics = [lastFailure, lastApiActivity && `última Api: ${lastApiActivity}`,
              lastOidcActivity && `último OIDC: ${lastOidcActivity}`].filter(Boolean).join("; ");
            console.error(`${name}: cancelado en “${stage}”${diagnostics ? ` (${diagnostics})` : ""}.`);
          };
          caseTest.signal.addEventListener("abort", reportAbort, { once: true });
          try {
            await journey(accountPage, caseStage((value) => {
              stage = value;
              lastFailure = "";
              console.info(`E2E ${name}: ${stage}.`);
            }));
          }
          catch (error) {
            if (name.startsWith("7: ")) {
              const diagnosticFile = fileURLToPath(new URL(`../../ArquitecturaBaseMutitenant/.local/etapa7/gate/public-failure-${name.includes("390") ? "390" : "1440"}.png`, import.meta.url));
              await accountPage.screenshot({ path: diagnosticFile }).catch(() => {});
              const headings = await accountPage.getByRole("heading").allTextContents().catch(() => []);
              console.info(`E7 diagnóstico: ruta ${new URL(accountPage.url()).pathname}; títulos ${JSON.stringify(headings)}; captura local en la puerta.`);
            }
            // Playwright puede incluir valores de controles/URLs; solo publicar el paso.
            const safeDetail = typeof error?.message === "string"
              ? error.message.split(/\r?\n/, 1)[0]
                .replace(/\b[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}\b/g, "[correo]")
                .replace(/\b\d{6}\b/g, "[código]")
                .replace(/https?:\/\/\S+/g, "[url]")
                .slice(0, 180)
              : "";
            const known = error?.message?.startsWith("La versión nueva")
              || error?.message?.startsWith("No llegó el .eml")
              || error?.message?.startsWith("El código de registro respondió")
              || error?.message?.startsWith("registro de cuenta 3b:");
            const callback = new URL(accountPage.url());
            const oidcError = callback.pathname === "/auth/callback" ? callback.searchParams.get("error") : null;
            const callbackFailure = oidcError && /^[a-z_]+$/.test(oidcError) ? `callback ${oidcError}` : "";
            const diagnostics = [lastFailure, lastApiActivity && `última Api: ${lastApiActivity}`, lastInvitationState, lastPublicSiteState,
              lastOidcActivity && `último OIDC: ${lastOidcActivity}`,
              callbackFailure,
              pageErrorName && `error de página: ${pageErrorName}`].filter(Boolean).join("; ");
            const failure = known ? error.message
              : `${name}: falló en “${stage}”${diagnostics ? ` (${diagnostics})` : ""} [${error?.name ?? "Error"}]${safeDetail ? ` ${safeDetail}` : ""}.`;
            console.error(failure);
            throw new Error(failure);
          } finally {
            caseTest.signal.removeEventListener("abort", reportAbort);
          }
          });
          return caseFinished;
        });
        // node:test puede declarar el timeout antes de que la función termine.
        // La limpieza del recorrido debe finalizar antes de iniciar el siguiente.
        await caseFinished?.catch(() => {});
      }
      // Va al final: la puerta de empresa ya pidió un código para el mismo correo y hay que esperar para pedir otro.
      if (!process.env.MT_E2E_ONLY_CASE || process.env.MT_E2E_ONLY_CASE.includes("390")) {
        let phoneFinished;
        await t.test("390: el teléfono es una app (ingreso de empresa, «Más», Usuarios, Mi cuenta y Salir)", { timeout: 240_000 }, async (phoneTest) => {
          phoneFinished = runCase(phoneTest.signal, async () => {
            // Tableros M-* («Criterio · Marco»): a 390 la app es la de un teléfono, con el mismo front, Api y correo reales.
            // Se entra por la puerta de empresa, «Más» lleva a Usuarios (lista con «+») y a Mi cuenta (botones fijos abajo),
            // ‹ vuelve a «Más» y «Salir» cierra la sesión.
            const phoneContext = await newCaseContext(browser, { ignoreHTTPSErrors: true, locale: "es-AR", viewport: { width: 390, height: 844 } });
            const setPhoneStage = caseStage((value) => { console.info(`E2E 390: ${value}.`); });
            try {
              const phone = await phoneContext.newPage();
              setPhoneStage("ingresa con el método administrado conservado del mismo Dueño");
              await phone.goto(new URL("/login/empresa", baseUrl).href);
              await phone.getByRole("textbox", { name: "Correo electrónico" }).fill(managedBusinessEmail);
              const phoneBefore = new Set(await pickupFiles());
              await phone.getByRole("button", { name: "Enviar código" }).click();
              // Si la puerta de empresa pidió un código hace poco, hay que esperar para pedir otro.
              const sent = phone.getByRole("heading", { name: "Revisá tu correo" });
              const retry = phone.getByRole("button", { name: /^Reintentá en/ });
              await sent.or(retry).first().waitFor({ timeout: 30_000 });
              if (await retry.isVisible()) {
                await phone.getByRole("button", { name: "Enviar código" }).waitFor({ timeout: 90_000 });
                await phone.getByRole("button", { name: "Enviar código" }).click();
                await sent.waitFor();
              }
              await enterCode(phone, await codeFromPickup(managedBusinessEmail, phoneBefore));
              await phone.getByRole("button", { name: "Verificar" }).click();
              await expectPath(phone, "/org", "ingreso de empresa en el teléfono");
              // El recorrido anterior publica términos nuevos: si aparecen, se aceptan antes de seguir.
              const terms = phone.getByRole("heading", { name: "Actualizamos los términos" });
              const sections = phone.getByRole("navigation", { name: "Secciones" });
              setPhoneStage("acepta los legales vigentes si aparecen antes de continuar");
              await terms.or(sections).first().waitFor({ timeout: 30_000 });
              if (await terms.isVisible()) {
                await phone.getByRole("checkbox", { name: /Leí y acepto/ }).check();
                await phone.getByRole("button", { name: "Aceptar y seguir" }).click();
              }
              setPhoneStage("abre Más y confirma la misma cuenta y organización activa");
              await sections.getByRole("link", { name: "Más" }).click();
              await expectPath(phone, "/mas", "«Más» en el teléfono");
              await phone.getByText("Cuenta E2E", { exact: true }).filter({ visible: true }).waitFor();
              await phone.getByRole("list", { name: "Perfiles", exact: true }).getByRole("button")
                .filter({ has: phone.getByText(e2eOrganizationName, { exact: true }) }).getByLabel("Perfil actual", { exact: true }).waitFor();
              setPhoneStage("abre Usuarios como lista y conserva Invitar usuario");
              await phone.getByRole("link", { name: /^Usuarios/ }).click();
              await expectPath(phone, "/org/usuarios", "Usuarios desde «Más»");
              await phone.getByRole("button", { name: "Invitar usuario" }).waitFor();
              assert.equal(await phone.getByRole("table").count(), 0, "a 390 Usuarios es una lista, no una tabla");
              setPhoneStage("vuelve a Más y abre Mi cuenta con acciones fijas");
              await phone.getByRole("link", { name: "Volver a Más" }).click();
              await expectPath(phone, "/mas", "‹ vuelve a «Más»");
              await phone.getByRole("link", { name: /^Mi cuenta/ }).click();
              await phone.locator("[data-slot='fixed-actions']").getByRole("button", { name: "Guardar cambios" }).waitFor();
              await phone.getByRole("link", { name: "Volver a Más" }).click();
              await expectPath(phone, "/mas", "‹ vuelve a «Más» desde Mi cuenta");
              setPhoneStage("sale y comprueba que el teléfono abandona la app");
              await phone.getByRole("button", { name: /^Salir/ }).click();
              try {
                await phone.waitForURL((url) => !["/mas", "/org", "/cuenta"].includes(url.pathname), { timeout: 20_000 });
                await phone.getByRole("navigation", { name: "Secciones" }).waitFor({ state: "detached", timeout: 20_000 });
              } catch {
                throw new Error(`El cierre de sesión en el teléfono no salió de la app; ruta actual ${new URL(phone.url()).pathname}.`);
              }
            } finally {
              await phoneContext.close();
            }
          });
          return phoneFinished;
        });
        await phoneFinished?.catch(() => {});
      }
    } finally {
      await browser.close();
    }
  } finally {
    try {
      if (started) await aspire(["stop", "--non-interactive", "--apphost", appHostProject]);
    } finally {
      if (pickupDirectory && path.dirname(pickupDirectory) === os.tmpdir()) {
        await rm(pickupDirectory, { recursive: true, force: true });
      }
    }
  }
});

// Segundo test superior: Node lo ejecuta después del recorrido general y de su finally/aspire stop.
// Este fixture usa Kestrel/Testcontainers propios y no inicia otro Aspire.
test("Asistente real E8b en 1440 y 390: seis guiones, SSE durable, archivos y financiación", { timeout: 1_200_000 }, async () => {
  await runAssistantRealE2E({ build: false });
});

test("Acciones del asistente en 1440 y 390: «Invitar usuario» desde una propuesta del modelo falso y «Ya se guardó» en otra pestaña", { timeout: 900_000 }, async () => {
  await runActionsRealE2E({ build: false });
});

// E12 · Catálogos y E13 · Campos de los catálogos (verificación): los cinco casos de la §15 de la spec de la E12 y los tres
// de «Cómo se cierra» de la de la E13, con Formularios prendido por Plataforma en una organización nueva del entorno aislado.
test("Catálogos de la E12 y sus campos de la E13 en 1440: a mano, carga de una vez, miembros, contactos, volumen con EXPLAIN, campos importados y exportados, el CUIT en WhatsApp y una zona dada de baja", { timeout: 2_400_000 }, async () => {
  await runFormsRealE2E({ build: false });
});

// E14 · Formularios (verificación): los casos de la fila «E2E real y recorrido» de la §10 de su plan, con el canal de prueba de
// WhatsApp (sin Meta), una cuenta en inglés y la vista oficial simulada. Meta real va a mano (I1 de la etapa 10).
test("Formularios de la E14 en 1440: siete tipos, publicar, una cuenta en inglés, responder y recargar, un catálogo de varias, una opción dada de baja, la red cortada al publicar y la vista oficial", { timeout: 1_800_000 }, async () => {
  await runFormulariosRealE2E({ build: false });
});

// E15 · Respuestas (verificación): con respuestas del Meta simulado de la E14 (el canal de prueba de WhatsApp), un catálogo con
// campos, «elegir varias» y una opcional vacía, de la lista al tablero, con el Excel leído del paquete. Abrirlo en Excel va a mano.
test("Respuestas de la E15 en 1440: de la lista a la planilla, la respuesta, el Excel y el tablero, un catálogo importado, un dato sellado, un cliente con su nombre y un enlace en otra pestaña", { timeout: 1_800_000 }, async () => {
  await runRespuestasRealE2E({ build: false });
});

// E16 · Datos de las personas y filtros (verificación): con el Meta simulado de la E14 (el canal de prueba de WhatsApp), definir
// «Zona», cargarla, armar el filtro, publicar con avisos y mandar a quien tiene el dato y a quien no; después sacar a una
// persona y revocar la invitación de otra, con sus valores borrados. La prueba con Meta va en la I1 de la etapa 10.
test("Datos de las personas de la E16 en 1440: «Zona» de un catálogo, cargada por persona, el filtro según quien lo recibe, publicar con avisos, mandar por Internos a quien tiene el dato y a quien no, y sacar o revocar con sus valores borrados", { timeout: 1_800_000 }, async () => {
  await runDatosPersonasRealE2E({ build: false });
});

// La E17 (verificación: «con el canal de prueba de la E14, dar de baja con un envío abierto y responderlo; reactivar, con
// versión nueva y la numeración siguiente; borrar un borrador y un publicado sin respuestas; copiar uno con catálogo y filtro, y
// publicar la copia»). La prueba con Meta va en la I1 de la etapa 10.
test("Ciclo de vida de la E17 en 1440: dar de baja con un envío abierto y responderlo, reactivar con la versión 2 y la numeración siguiente, borrar un borrador y un publicado sin respuestas, y copiar uno con catálogo y filtro y publicar la copia", { timeout: 1_800_000 }, async () => {
  await runCicloDeVidaRealE2E({ build: false });
});

test("Fotos y documentos E18 en 1440: configuración, respuesta con archivos, rechazo y reenvío, pérdida 131052 y adjuntos del chat", { timeout: 1_800_000 }, async () => {
  await runFotosYDocumentosRealE2E({ build: false });
});

test("Condiciones, cálculos y líneas E19: publicar, recibir ítems y cálculo, exportar y copiar", { timeout: 1_800_000 }, async () => {
  await runCondicionesCalculosLineasRealE2E({ build: false });
});

test("Carga web E20: publicar, cargar con archivos, reintentar, conservar el borrador y leer lo propio", { timeout: 1_800_000 }, async () => {
  await runCargarWebRealE2E({ build: false });
});

// Catálogo de capacidades y reportes (verificación, KAN-335): con el modelo falso, que pide el reporte y dice su catálogo, y el
// canal de prueba de WhatsApp para que haya un chat. La corrida con un modelo real va a mano, con el visto bueno del usuario.
test("Reportes del asistente en 1440: la Dueña pide los chats por equipo y descarga el Excel y el CSV, una persona sin las bandejas no los tiene en su catálogo y la otra organización recibe 404", { timeout: 1_200_000 }, async () => {
  await runReportesRealE2E({ build: false });
});

test("MCP KAN-341 con SDK oficial, rotación, baja y aislamiento", { timeout: 1_200_000 }, async () => {
  await runMcpRealE2E({ build: false });
});

test("WhatsApp real en 1440 y 390: OTP, recuperación humana, enlaces y baja", { timeout: 1_920_000 }, async (t) => {
  const backend = fileURLToPath(new URL("../../ArquitecturaBaseMutitenant/", import.meta.url));
  const runner = fileURLToPath(new URL("./test-e2e-real-whatsapp.mjs", import.meta.url));
  let stdout;
  try {
    ({ stdout } = await execFileAsync("dotnet", ["run", "--project", "tools/ArquitecturaBaseMultitenant.RealE2ESetup", "--", "--whatsapp-browser", runner], {
      cwd: backend, env: { ...process.env, MT_E2E_ISOLATED: "1" }, timeout: 1_860_000, maxBuffer: 16 * 1024 * 1024,
    }));
  } catch (error) {
    for (const line of fixtureChecks(error?.stdout)) t.diagnostic(line);
    throw new Error(`Falló el fixture real WhatsApp (código ${typeof error?.code === "number" ? error.code : "proceso"}); sólo se conservan hitos saneados.`);
  }
  const checks = fixtureChecks(stdout);
  for (const line of checks) t.diagnostic(line);
  // 36 desde la base de la 12: sin el enlace del bot (179) sale el grupo «enlace usado», uno por ancho.
  assert.ok(checks.some((line) => /^CHECK FINAL 36 grupos reales correctos en 1440\/390; Meta Cloud\/delivered pendiente$/.test(line)), "El runner debe completar sus 36 grupos sin sustituir Meta real.");
  for (const width of [1440, 390]) {
    for (const label of ["Registro de personas Cerrado/Alta de organizaciones Abierta persistidos por UI/GET/F5",
      "registro empresarial con personas cerrado/OIDC/F5", "políticas/límite/contactos restaurables verificados por UI/GET/F5",
      "correo respaldo UI OTP real y Phone principal en Me menu lateral Mas F5", "Cuentas lista ficha acciones Phone principal con correo respaldo GET F5",
      "aprobación humana Phone persistida aviso sin rebase ingreso/F5", "rechazo humano Phone persistido aviso sin rebase sin ingreso"])
      assert.ok(checks.includes(`CHECK OK ${label} ${width}`), `Debe verificar ${label} en ${width}.`);
  }
});
