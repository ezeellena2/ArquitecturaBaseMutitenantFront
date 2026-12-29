// La Dueña edita con dos pestañas sobre la misma organización del entorno de prueba.
import assert from "node:assert/strict";

const color = page => page.getByLabel("Código de Color principal", { exact: true });
const button = (page, name) => page.getByRole("button", { name, exact: true });
async function paint(page, value) {
  await color(page).fill(value);
  await color(page).blur();
  assert.equal(await color(page).inputValue(), value);
}
async function submit(page, status, action = "Guardar cambios") {
  const [response] = await Promise.all([
    page.waitForResponse(r => r.request().method() === "PUT" && new URL(r.url()).pathname === "/api/organization/brand"),
    button(page, action).click(),
  ]);
  assert.equal(response.status(), status);
}
const applied = page => page.locator("head style[data-organization-brand]").waitFor({ state: "attached" });

export const brandJourney = Object.freeze({
  claves: ["marca"],
  title: "Marca de la organización",
  definitions: [
    { id: "MO-01", title: "Vista previa y guardado", expected: "La vista previa conserva el marco original hasta guardar el amarillo." },
    { id: "MO-02", title: "Dos pestañas", expected: "La versión anterior no reemplaza a la nueva y conserva el borrador." },
    { id: "MO-03", title: "La marca al navegar", expected: "Cinco pantallas recuperan el mismo color y la impresión queda fuera de la marca." },
    { id: "MO-04", title: "Volver a la de fábrica", expected: "Después de guardar y recargar, se retira el estilo de la organización." },
  ],
  manual: ["Revisar foco y lectura en un teléfono físico."],
  async run(ctx) {
    const { page, width, base, owner, organization } = ctx;
    const record = (id, action) => ctx.record(id, width, () => page, action, error => error.name);
    const url = new URL("/org/marca", base).href;
    const style = page.locator("head style[data-organization-brand]");
    await ctx.login(owner, "business", page);
    const other = await page.context().newPage();
    try {
      await other.setViewportSize(page.viewportSize());
      await record("MO-01", async () => {
        await page.goto(url);
        await other.goto(url);
        await paint(other, "#246834");
        await color(page).fill("#12G");
        await color(page).blur();
        await page.getByRole("alert").filter({ hasText: /Tocá el cuadradito/ }).waitFor();
        assert.equal(await color(page).getAttribute("aria-invalid"), "true");
        await page.bringToFront();
        await paint(page, "#FFD400");
        await page.getByRole("status").filter({ hasText: /#FFD400.*#7D6800/ }).first().waitFor();
        assert.equal(await style.count(), 0);
        await submit(page, 200);
        await applied(page);
        await button(page, "Deshacer").waitFor();
        await page.reload();
        await color(page).waitFor();
        assert.equal(await color(page).inputValue(), "#FFD400");
        return "Se guardó el amarillo después de explicar el ajuste de contraste.";
      });
      await record("MO-02", async () => {
        await submit(other, 409);
        await button(other, "Seguir editando").click();
        assert.equal(await color(other).inputValue(), "#246834");
        await page.reload();
        await color(page).waitFor();
        assert.equal(await color(page).inputValue(), "#FFD400");
        return "Se conservan la versión guardada y el borrador de la segunda pestaña.";
      });
    } finally {
      await other.close();
    }
    await record("MO-03", async () => {
      await applied(page);
      const css = await style.textContent();
      assert.match(css, /@media screen/);
      for (const path of ["/org", "/org/usuarios", "/org/roles", "/org/empresas", "/org/configuracion"]) {
        await page.goto(new URL(path, base).href);
        await page.locator("main").getByRole("heading").first().waitFor();
        await applied(page);
        assert.equal(new URL(page.url()).pathname, path);
        assert.equal(await style.textContent(), css);
      }
      assert.equal(await style.evaluate(node => node.sheet.cssRules[0].media.mediaText), "screen");
      return "La misma hoja de colores se aplica solo en pantalla.";
    });
    await record("MO-04", async () => {
      await page.goto(url);
      await paint(page, "#246834");
      await submit(page, 200);
      await submit(page, 200, "Deshacer");
      await page.reload();
      await color(page).waitFor();
      assert.equal(await color(page).inputValue(), "#FFD400");
      await button(page, "Usar la de fábrica").click();
      await submit(page, 200);
      await style.waitFor({ state: "detached" });
      await page.reload();
      await color(page).waitFor();
      assert.equal(await style.count(), 0);
      assert.ok(await button(page, "Guardar cambios").isDisabled());
      return "Se retiró la marca y no quedó ninguna edición pendiente.";
    });
    await ctx.signOut(page, organization);
  },
});
