// Capturas reales para el manual «Cómo funciona» (docs/manual del back): recorre cada pantalla en el entorno E2E aislado,
// con datos de prueba, y guarda una imagen por paso en docs/manual/<área>/img/. Se vuelve a correr cuando cambia una pantalla.
// node scripts/capturas-manual.mjs [--no-build] [--salida=<carpeta docs/manual>]   Requiere Docker/Aspire y la fila pesada.
import { randomUUID } from "node:crypto";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { baseUrl, createEnvironment } from "./recorrido-usuario-entorno.mjs";
import { pickerButton } from "./e2e-pieza.mjs";
import { fillOtp } from "./test-e2e-real-ui.mjs";
import { plainTextBody } from "./test-e2e-real-mail.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const args = process.argv.slice(2);
const output = path.resolve(args.find((a) => a.startsWith("--salida="))?.slice(9) ?? path.join(root, "../ArquitecturaBaseMutitenant/docs/manual"));
const build = !args.includes("--no-build");
const short = () => randomUUID().slice(0, 6);

const env = await createEnvironment({ build });
const browser = await chromium.launch({ headless: true });
const results = [];
try {
  const context = await browser.newContext({ ignoreHTTPSErrors: true, locale: "es-AR", viewport: { width: 1440, height: 900 }, colorScheme: "light" });
  const page = await context.newPage();
  page.setDefaultTimeout(30_000);
  const at = (route) => new URL(route, baseUrl).href;
  const heading = (name, target = page) => target.getByRole("heading", { name, exact: true }).waitFor();
  const settle = async (target = page) => { await target.waitForLoadState("networkidle").catch(() => {}); await target.waitForTimeout(600); };
  // Una imagen por paso; si un paso falla, se anota y siguen los demás.
  const shot = async (area, name, action, { fullPage = false, target = () => page, locator } = {}) => {
    try {
      await action();
      await settle(target());
      const file = path.join(output, area, "img", `${name}.jpg`);
      await mkdir(path.dirname(file), { recursive: true });
      const options = { path: file, type: "jpeg", quality: 82, animations: "disabled" };
      if (locator) await locator().screenshot(options); else await target().screenshot({ ...options, fullPage });
      results.push(`ok    ${area}/${name}`);
    } catch (error) {
      results.push(`FALLÓ ${area}/${name}: ${String(error.message).split("\n")[0]}`);
    }
  };
  const code = async (email, before, target = page, button = "Verificar") => {
    await fillOtp(target, await env.code(email, before));
    await target.getByRole("button", { name: button, exact: true }).click();
  };
  const accountMenu = (profile) => page.getByRole("button", { name: new RegExp(`, ${profile}$`) });
  // Nombre y apellido, para que las pantallas muestren a una persona y no un correo de prueba.
  const setName = async (first, last) => {
    try {
      await page.goto(at("/cuenta"));
      await page.getByRole("textbox", { name: "Nombre", exact: true }).fill(first);
      await page.getByRole("textbox", { name: "Apellido", exact: true }).fill(last);
      await page.getByRole("button", { name: "Guardar cambios", exact: true }).click();
      await page.waitForResponse((r) => r.url().includes("/api/me") && r.request().method() !== "GET").catch(() => {});
      await settle();
    } catch (error) { results.push(`aviso nombre ${first}: ${String(error.message).split("\n")[0]}`); }
  };

  // Identidad: persona.
  const person = `ana.${short()}@example.test`;
  await shot("identidad", "portada", () => page.goto(baseUrl.href));
  await shot("identidad", "entrar", () => page.goto(at("/login")));
  await shot("identidad", "crear-tu-cuenta", async () => {
    await page.goto(at("/registro"));
    await page.getByRole("textbox", { name: "Correo electrónico" }).fill(person);
    await page.getByRole("checkbox", { name: /Acepto los Términos/ }).check();
  });
  let before = new Set(await env.files());
  await shot("identidad", "codigo", async () => {
    await page.getByRole("button", { name: "Crear cuenta", exact: true }).click();
    await page.getByRole("group", { name: "Código" }).waitFor();
  });
  await shot("identidad", "inicio-personal", async () => {
    await code(person, before, page, "Verificar y crear la cuenta");
    await accountMenu("Personal").waitFor();
    await setName("Ana", "García");
    await page.goto(baseUrl.href);
    await accountMenu("Personal").waitFor();
  });
  await shot("identidad", "mi-cuenta", async () => {
    await page.goto(at("/cuenta"));
    await page.getByRole("button", { name: "Borrar", exact: true }).waitFor();
  }, { fullPage: true });
  await shot("identidad", "borrar-tu-cuenta", async () => {
    await page.getByRole("button", { name: "Borrar", exact: true }).click();
    await page.getByRole("dialog").waitFor();
  });
  await page.keyboard.press("Escape").catch(() => {});

  // Identidad: empresa.
  await context.clearCookies();
  const owner = `martin.${short()}@example.test`;
  const organization = "Panadería La Espiga";
  await shot("identidad", "recuperar-tu-cuenta", () => page.goto(at("/recuperar")));
  await shot("identidad", "entrar-como-empresa", () => page.goto(at("/login/empresa")));
  await shot("identidad", "registrar-tu-empresa", async () => {
    await page.goto(at("/registro/empresa"));
    await page.getByRole("textbox", { name: "Tu correo electrónico" }).fill(owner);
    await page.getByRole("checkbox", { name: /Acepto los Términos/ }).check();
  });
  before = new Set(await env.files());
  await shot("identidad", "registrar-tu-empresa-organizacion", async () => {
    await page.getByRole("button", { name: "Continuar", exact: true }).click();
    await code(owner, before);
    await heading("Tu organización");
    await page.getByRole("textbox", { name: "Nombre de la organización" }).fill(organization);
    await page.getByRole("textbox", { name: /Dirección de tu página/ }).fill(`la-espiga-${short()}`);
    await page.getByRole("textbox", { name: "Primera empresa" }).fill("La Espiga Centro");
    await page.getByText("Disponible", { exact: true }).first().waitFor();
  });
  await shot("identidad", "registrar-tu-empresa-lista", async () => {
    await page.getByRole("button", { name: "Crear organización", exact: true }).click();
    await heading(`${organization} está lista`);
  });
  await shot("identidad", "inicio-organizacion", async () => {
    await page.getByRole("button", { name: `Entrar a ${organization}`, exact: true }).click();
    await accountMenu(organization).waitFor();
    await setName("Martín", "Pérez");
    await page.goto(at("/org"));
    await accountMenu(organization).waitFor();
  });
  await shot("identidad", "persona-o-empresa", async () => {
    await accountMenu(organization).click();
    await page.getByRole("menu").waitFor();
  });
  await page.keyboard.press("Escape").catch(() => {});

  // Identidad: la invitación, abierta por quien no tiene cuenta, en otro navegador.
  const guest = `lucia.${short()}@example.test`;
  let link;
  try {
    await page.goto(at("/org/usuarios"));
    await page.getByRole("button", { name: "Invitar usuario", exact: true }).first().click();
    const dialog = page.getByRole("dialog", { name: "Invitar usuario", exact: true });
    await dialog.getByRole("textbox", { name: "Correo", exact: true }).fill(guest);
    await pickerButton(dialog, "Roles de la organización").click();
    await page.getByRole("option").filter({ hasNotText: "Dueño" }).first().click();
    await page.keyboard.press("Escape");
    before = new Set(await env.files());
    await dialog.getByRole("button", { name: "Invitar", exact: true }).click();
    for (const deadline = Date.now() + 60_000; !link && Date.now() < deadline; await page.waitForTimeout(250)) {
      link = (await env.messages(guest, before)).map(({ body }) => plainTextBody(body)?.match(/https:\/\/[^\s]+\/invitacion#[A-Za-z0-9_-]+/u)?.[0]).find(Boolean);
    }
  } catch (error) { results.push(`FALLÓ identidad/invitar: ${String(error.message).split("\n")[0]}`); }
  if (link) {
    const guestPage = await (await browser.newContext({ ignoreHTTPSErrors: true, locale: "es-AR", viewport: { width: 1440, height: 900 }, colorScheme: "light" })).newPage();
    await shot("identidad", "aceptar-una-invitacion", async () => {
      await guestPage.goto(link);
      await guestPage.getByRole("button", { name: "Aceptar invitación" }).waitFor();
    }, { target: () => guestPage });
  } else results.push("FALLÓ identidad/aceptar-una-invitacion: no llegó el enlace");
} finally {
  await browser.close();
  await env.stop();
  console.info(results.join("\n"));
  console.info(`Capturas en ${output}`);
  if (results.some((line) => line.startsWith("FALLÓ"))) process.exitCode = 1;
}
