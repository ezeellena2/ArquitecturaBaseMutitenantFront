import assert from "node:assert/strict";
import { base12bSteps } from "./recorrido-usuario-base12b.mjs";

export const usersJourney = Object.freeze({
  claves: Object.freeze(["v7b-usuarios"]),
  title: "V7B · Usuarios de Organización",
  definitions: [
    { id: "V7B-01", title: "Invitación y entrega", expected: "Cuatro estados visibles y reenvío de la entrega incierta con confirmación." },
    { id: "V7B-02", title: "Miembro activo", expected: "La búsqueda de la Dueña abre su ficha sin cambios pendientes." },
    { id: "V7B-03", title: "Volver a Usuarios", expected: "Se mantienen la búsqueda, el estado, el orden y el foco en la persona." },
  ],
  manual: ["Probar con lector de pantalla y teléfono físico el orden de foco, el teclado y el acceso a Más."],
  async run(ctx) {
    const { page, base, width, owner, organization } = ctx;
    const record = (id, action) => ctx.record(id, width, () => page, action, error => error.name);
    // B12B-12 prepara sus propias invitaciones y la entrega en el entorno aislado.
    await record("V7B-01", base12bSteps(ctx)["12"]);
    const list = new URL("/org/usuarios", base);
    list.search = new URLSearchParams({ state: "Active", sort: "email", search: owner }).toString();
    const person = page.locator("main button[data-detail-id]");
    let memberId;
    await record("V7B-02", async () => {
      await page.goto(list.href);
      await person.first().waitFor();
      assert.equal(await person.count(), 1);
      memberId = await person.getAttribute("data-detail-id");
      assert.ok(memberId);
      await person.press("Enter");
      const detail = page.getByRole("dialog", { name: "Detalle del usuario" });
      await detail.getByText(owner, { exact: true }).first().waitFor();
      assert.equal(new URL(page.url()).pathname, list.pathname);
      await page.keyboard.press("Escape");
      await detail.waitFor({ state: "hidden" });
      await page.waitForFunction(() => document.activeElement?.matches("main button[data-detail-id]"));
      const row = page.getByRole(width < 1280 ? "listitem" : "row").filter({ has: page.locator("button[data-detail-id]") });
      await row.getByRole("button", { name: /^Acciones de /u }).click();
      await page.getByRole("menuitem", { name: "Editar acceso", exact: true }).click();
      await page.waitForURL((url) => url.pathname === `/org/usuarios/${encodeURIComponent(memberId)}`);
      await page.getByRole("region", { name: "Acceso a la organización", exact: true }).waitFor();
      assert.ok(await page.getByRole("button", { name: "Guardar cambios", exact: true }).isDisabled());
      return "La ficha de la Dueña conserva los datos guardados.";
    });
    await record("V7B-03", async () => {
      await page.getByRole("link", { name: "Volver a Usuarios", exact: true }).click();
      await person.waitFor();
      const current = new URL(page.url());
      for (const [key, value] of list.searchParams) assert.equal(current.searchParams.get(key), value);
      assert.equal(current.pathname, list.pathname);
      assert.equal(await person.getAttribute("data-detail-id"), memberId);
      await page.waitForFunction((id) => document.activeElement?.getAttribute("data-detail-id") === id, memberId);
      return "Se recuperaron la consulta, el orden y el foco.";
    });
    await ctx.signOut(page, organization);
  },
});
