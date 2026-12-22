import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import { catalog, render } from "./catalogo.mjs";

const { boards } = catalog();
let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser?.close(); });

for (const prefix of ["", "M-"]) {
  function scenario(name, estado, check) {
    const id = prefix + "V2E-" + name;
    test(id + " · " + estado, async () => {
      const board = boards.find(b => b.id === id);
      const page = await browser.newPage({ viewport: { width: board.w, height: board.h } });
      try {
        await page.route("**/*", route => route.abort());
        await page.setContent(render(board, { props: { estado } }));
        const click = target => page.locator('[data-go="' + target + '"]:visible').first().click();
        async function permissions(save, run) {
          await page.locator(".etabs").first().waitFor();
          assert.equal(await page.locator(".saveE").count(), Number(save), "Guardar");
          assert.equal(await page.locator(".runE").count(), Number(run), "Ejecutar ahora");
        }
        await check(page, click, permissions);
      } finally {
        await page.close();
      }
    });
  }

  scenario("Horario", "Solo lectura", async (page, click, permissions) => {
    await permissions(false, false);
    await click("history");
    await click("auto");
    await permissions(false, false);
    await click("jobs");
    await page.getByText("Actualizar tarifas", { exact: true }).first().click();
    await permissions(false, false);
  });

  scenario("Horario", "Permiso de administración", async (page, click, permissions) => {
    await permissions(true, false);
    await page.locator("[data-freq]").selectOption({ label: "Diaria" });
    await permissions(true, false);
    await page.locator(".saveE").click();
    await page.getByText(/Guardamos la política/).waitFor();
    await permissions(true, false);
    await click("history");
    await click("auto");
    await permissions(true, false);
  });

  scenario("Manual", "Permiso de ejecución", async (page, click, permissions) => {
    await permissions(false, true);
    await click("execute");
    await page.locator('.dialog [data-go="cancel"]').first().click();
    await permissions(false, true);
    await click("execute");
    await click("accepted");
    await click("running");
    await click("done");
    await click("history");
    await click("auto");
    await permissions(false, true);
  });

  scenario("Horario", "Programación automática", async (_, click, permissions) => {
    await permissions(true, true);
    await click("history");
    await click("auto");
    await permissions(true, true);
  });
}
