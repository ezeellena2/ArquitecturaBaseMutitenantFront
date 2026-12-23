import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { catalog, render } from "./catalogo.mjs";
import { status } from "./seguimiento.mjs";

const boards = catalog().boards.filter((b) => /^(M-)?JP1-/.test(b.id));
let browser;
before(async () => {
    browser = await chromium.launch();
});
after(async () => {
    await browser?.close();
});

test("D57–64 y cinco cruces conservan la aprobación interactiva de Genérico por pareja", () => {
    assert.equal(boards.length, 26);
    const pairs = boards.filter((b) => b.id.startsWith("JP1-"));
    assert.equal(pairs.length, 13);
    for (const desk of pairs) {
        const phone = boards.find((b) => b.id === "M-" + desk.id);
        assert.deepEqual(phone.props.estado, desk.props.estado);
        assert.match(desk.check.limite, /Versión interactiva aprobada solo en Genérico el 23\/12\/2026/);
        assert.deepEqual(Object.keys(desk.check.revisiones), [desk.id, phone.id]);
        for (const board of [desk, phone]) {
            const revision = board.check.revisiones[board.id];
            assert.match(revision, /^[a-f0-9]{64}$/);
            // La constancia visual no crea una decisión local en el navegador.
            const expected = revision === board.revision ? "Lista para presentar" : "Diseñada";
            assert.equal(status(board, {}, "generico"), expected);
        }
    }
});

for (const prefix of ["", "M-"]) {
    function scenario(title, name, state, check) {
        test((prefix || "Escritorio · ") + title, async () => {
            const board = boards.find((b) => b.id === prefix + "JP1-" + name);
            assert.ok(board);
            const page = await browser.newPage({ viewport: { width: board.w, height: board.h } });
            try {
                page.setDefaultTimeout(3500);
                await page.route("**/*", (route) => route.abort());
                const errors = [];
                page.on("pageerror", (e) => errors.push(e.message));
                await page.setContent(
                    render(board, { brand: "generico", props: state ? { estado: state } : {} }),
                );
                await page.locator("main h1").waitFor();
                await check(page, (action) =>
                    page
                        .locator('[data-act="' + action + '"]:visible')
                        .first()
                        .click(),
                );
                assert.deepEqual(errors, []);
                assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
            } finally {
                await page.close();
            }
        });
    }

    for (const profile of ["Solo consulta", "Solo administrar", "Solo ejecutar", "Catálogo instalado"]) {
        scenario("Recorrido · acciones de las 20 tareas · " + profile, "Tareas", profile, async (p) => {
            const edit = ["Solo administrar", "Catálogo instalado"].includes(profile);
            const run = ["Solo ejecutar", "Catálogo instalado"].includes(profile);
            const dialog = p.getByRole("dialog");
            for (let id = 1; id <= 20; id++) {
                const row = p.locator('[data-job="' + id + '"]');
                const editable = [7, 8, 9, 10, 14, 15, 16, 17, 19, 20].includes(id);
                await row.locator(".identity").click();
                assert.equal(await dialog.locator("[data-act=edit]").count(), Number(edit && editable), String(id));
                assert.equal(await dialog.locator("[data-act=run]").count(), Number(run && editable && id !== 8), String(id));
                assert.ok(await dialog.locator("[data-act=history]").isVisible());
                if (!editable) assert.ok((await dialog.locator(".hint").innerText()).trim());
                await p.keyboard.press("Escape");
            }
        });
    }

    async function openJob(p, id, action) {
        await p.locator('[data-job="' + id + '"] [data-act=menu]').click();
        await p.locator("dialog [data-act=" + action + "]").click();
    }
    async function saveSchedule(p, click) {
        await p.locator("#reason").fill("Ajustar el turno");
        await click("save");
        await p.locator("dialog #consent").check();
        await click("commit");
        await click("back");
    }

    scenario("Recorrido · semana y zona al reabrir", "Tareas", "Solo administrar", async (p, click) => {
        await openJob(p, 7, "edit");
        await p.locator("#frequency").selectOption("Semanal");
        await p.locator("#days input").nth(0).uncheck();
        await p.locator("#zone").selectOption("UTC");
        await p.locator("#hour").fill("01:15");
        await saveSchedule(p, click);
        assert.match(await p.locator('[data-job="7"]').innerText(), /23\/12 · 22:15/);
        await openJob(p, 7, "edit");
        assert.equal(await p.locator("#frequency").inputValue(), "Semanal");
        assert.equal(await p.locator("#zone").inputValue(), "UTC");
        assert.equal(await p.locator("#hour").inputValue(), "01:15");
        assert.equal(await p.locator("#days input:checked").count(), 1);
        assert.match(await p.locator("#projection").innerText(), /23\/12 · 22:15/);
        await click("back");
        await openJob(p, 14, "edit");
        assert.equal(await p.locator("#frequency").inputValue(), "Diaria");
        assert.equal(await p.locator("#zone").inputValue(), "Buenos Aires");
    });

    scenario("Recorrido · intervalo confirmado por tarea", "Tareas", "Solo administrar", async (p, click) => {
        await openJob(p, 20, "edit");
        await p.locator("#interval").fill("6");
        await p.locator("#minute").fill("45");
        await click("preview");
        await saveSchedule(p, click);
        await openJob(p, 20, "edit");
        assert.equal(await p.locator("#interval").inputValue(), "6");
        assert.equal(await p.locator("#minute").inputValue(), "45");
        assert.ok(await p.locator("#impact").isHidden());
    });

    scenario("Recorrido · del pedido manual a su propio historial", "Tareas", "Solo ejecutar", async (p, click) => {
        await openJob(p, 19, "run");
        await p.locator("#why").fill("Revisión <b>local</b>");
        await p.locator("#consent").check();
        await click("accept");
        const reference = await p.locator("main h2").first().innerText();
        await click("status");
        await click("history");
        await p.getByRole("button", { name: reference, exact: true }).click();
        const detail = await p.getByRole("dialog").innerText();
        assert.match(detail, /Martín Sosa/);
        assert.match(detail, /Completada/);
        assert.ok(detail.includes("Revisión <b>local</b>"));
        await p.keyboard.press("Escape");
        await click("page");
        await click("back");
        await openJob(p, 17, "history");
        assert.ok(await p.getByText("Más antiguas").isVisible());
        assert.equal(await p.getByRole("button", { name: reference, exact: true }).count(), 0);
        await click("back");
        await openJob(p, 19, "history");
        assert.ok(await p.getByRole("button", { name: reference, exact: true }).isVisible());
    });

    scenario("Recorrido · reactivar, apagar y cancelar sin ejecutar", "Tareas", "", async (p, click) => {
        await openJob(p, 8, "edit");
        await click("manual");
        await saveSchedule(p, click);
        await openJob(p, 8, "run");
        await p.getByRole("button", { name: "Cancelar", exact: true }).click();
        await openJob(p, 8, "edit");
        await click("off");
        await saveSchedule(p, click);
        await p.locator('[data-job="8"] .identity').click();
        assert.equal(await p.locator("dialog [data-act=run]").count(), 0);
        assert.match(await p.getByRole("dialog").innerText(), /Sin turno/);
    });

    scenario("Límites · el modo manual descarta la hora incompleta", "Tareas", "", async (p, click) => {
        await openJob(p, 17, "edit");
        await p.locator("#hour").fill("");
        await click("manual");
        await saveSchedule(p, click);
        await openJob(p, 17, "edit");
        await click("auto");
        assert.equal(await p.locator("#hour").inputValue(), "04:00");
        assert.equal(await p.locator("#frequency").count(), 0);
    });

    scenario("Límites · modos disponibles según la tarea", "Tareas", "Solo administrar", async (p, click) => {
        for (const id of [7, 8, 9, 10, 14, 15, 16, 17, 19, 20]) {
            await openJob(p, id, "edit");
            assert.equal(await p.locator("main [data-act=run]").count(), 0);
            assert.equal(await p.locator("[data-act=manual], [data-act=off]").count(), id === 16 ? 0 : 2);
            assert.equal(await p.locator("#agree").count(), Number(id === 16));
            if (id !== 16) await click("auto");
            assert.equal(await p.locator("#interval, #minute").count(), id === 20 ? 2 : 0);
            assert.equal(await p.locator("#frequency").count(), Number(id <= 15));
            await click("back");
        }
    });

    scenario("Límites · confirmaciones sucesivas y paginación", "Tareas", "", async (p, click) => {
        const ids = new Set();
        for (let index = 0; index < 3; index++) {
            await openJob(p, 7, "run");
            assert.ok(await p.locator("[data-act=accept]").isDisabled());
            await p.locator("#why").fill("Prueba " + index + " " + "x".repeat(128));
            await p.locator("#consent").check();
            await click("accept");
            ids.add(await p.locator("main h2").first().innerText());
            await click("status");
            await click("history");
            if (index < 2) await click("back");
        }
        assert.equal(ids.size, 3);
        const firstPage = await p.locator("main .identity").allInnerTexts();
        assert.deepEqual(firstPage, [...ids].reverse());
        await click("page");
        await click("page");
        await click("newer");
        await click("newer");
        await p.locator("main .identity").first().click();
        const dialog = p.getByRole("dialog");
        assert.match(await dialog.innerText(), /Prueba 2/);
        assert.ok(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth));
    });

    scenario("20 tareas, protección, búsqueda y foco", "Tareas", "", async (p) => {
        assert.equal(await p.locator("[data-job]").count(), 20);
        const q = p.getByRole("searchbox");
        await q.fill("envíos");
        await p.locator("[data-job='1'] .identity").click();
        assert.match(await p.locator("dialog").innerText(), /03:30 UTC/);
        assert.equal(await p.locator("dialog [data-act=run],dialog [data-act=edit]").count(), 0);
        await p.keyboard.press("Escape");
        assert.equal(await q.inputValue(), "envíos");
        assert.ok(await p.locator(".identity:focus").count());
    });

    scenario("Antes de separar, volver conserva la protección", "Tareas", "Antes de separar", async (p, click) => {
        const filter = p.getByRole("combobox", { name: "Estado" });
        await filter.selectOption({ label: "Protegida" });
        const ids = await p
            .locator("[data-job]")
            .evaluateAll((rows) => rows.map((r) => Number(r.dataset.job)));
        // Solo cuotas (7) e idempotencia (8) ya admiten cambios en esta variante.
        assert.deepEqual(ids.sort((a, b) => a - b), [
            1, 2, 3, 4, 5, 6, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20,
        ]);

        const task = p.locator('[data-job="16"]');
        await task.locator("[data-act=menu]").click();
        const dialog = p.getByRole("dialog");
        const writes = "[data-act=edit], [data-act=run], [data-act=save]";
        assert.equal(await dialog.locator(writes).count(), 0);
        await dialog.locator("[data-act=detail]").click();
        assert.match(await dialog.innerText(), /protección entre versiones/);
        assert.equal(await dialog.locator(writes).count(), 0);
        await click("history");
        await click("schedule");
        assert.equal(await p.locator("main h1").innerText(), "Mensajes de WhatsApp");
        assert.equal(await p.locator("main").locator(writes).count(), 0);
        await click("back");
        assert.equal(await filter.inputValue(), "Protegida");
        assert.ok(await task.locator(".identity:focus").count());
    });

    for (const [profile, save, run] of [
        ["Solo consulta", 0, 0],
        ["Solo administrar", 1, 0],
        ["Solo ejecutar", 0, 1],
    ]) {
        scenario(profile + " conserva permisos", "Horario", profile, async (p, click) => {
            await click("history");
            await click("schedule");
            assert.equal(await p.locator("[data-act=save]").count(), save);
            assert.equal(await p.locator("[data-act=run]").count(), run);
        });
    }
    scenario("Pausa continua y ejecución independiente", "Horario", "", async (p, click) => {
        const end = p.locator("#until");
        await end.fill("2026-12-29T10:01");
        assert.ok(await p.locator("[data-act=save]").isDisabled());
        await end.fill("2026-12-29T10:00");
        assert.match(await p.locator("#projection").innerText(), /30\/12.*00:45/);
        await click("run");
        assert.match(await p.locator("dialog").innerText(), /24\/12.*18:00/);
        await p.locator("dialog input[type=text]").fill("Control manual");
        assert.ok(await p.locator("[data-act=accept]").isDisabled());
        await p.locator("dialog input[type=checkbox]").check();
        await click("accept");
        assert.match(await p.locator("main").innerText(), /481/);
        assert.equal(await p.locator("[data-act=run]").count(), 0);
    });
    scenario("Sin día semanal no guarda", "Horario", "Semanal", async (p) => {
        await p.locator("#reason").fill("Ajustar la semana");
        assert.ok(await p.locator("[data-act=save]").isEnabled());
        await p.locator("#days input").nth(0).uncheck();
        await p.locator("#days input").nth(3).uncheck();
        assert.ok(await p.locator("[data-act=save]").isDisabled());
    });
    scenario("Intervalo y revisión de impacto", "Horario", "Copias temporales", async (p, click) => {
        for (const invalid of ["0", "1.5", "25"]) {
            await p.locator("#interval").fill(invalid);
            assert.ok(await p.locator("[data-act=preview]").isDisabled());
        }
        await p.locator("#interval").fill("5");
        await click("preview");
        assert.match(await p.locator("#impact").innerText(), /01:07/);
        await p.locator("#interval").fill("6");
        assert.ok(await p.locator("#impact").isHidden());
        assert.ok(await p.locator("[data-act=save]").isDisabled());
    });
    scenario("Desactivada sin disparo", "Desactivada", "", async (p) => {
        assert.equal(await p.locator("[data-act=run]").count(), 0);
        assert.match(await p.locator("main").innerText(), /vínculos/i);
    });
    scenario("Resultado incierto sin reintento", "Incierta", "", async (p, click) => {
        await click("status");
        assert.match(await p.locator("main").innerText(), /481/);
        assert.equal(await p.locator("[data-act=run]").count(), 0);
    });
    for (const id of ["Envios", "Mensajes", "Documentos", "Conversaciones"]) {
        scenario(id + " invalida la simulación", id, "", async (p, click) => {
            await click("preview");
            assert.ok(await p.locator("#impact").isVisible());
            await p.locator("#limit").fill("12");
            assert.ok(await p.locator("#impact").isHidden());
            assert.ok(await p.locator("[data-act=save]").isDisabled());
        });
    }
    scenario("Bajas nuevas y recordatorios incompatibles", "Bajas", "", async (p, click) => {
        await click("preview");
        assert.match(await p.locator("#impact").innerText(), /24\/12.*10:00/);
        await p.locator("#limit").fill("7");
        assert.ok(await p.locator("[data-act=preview]").isDisabled());
    });

    scenario("Sin permiso no se revela el catálogo", "Tareas", "Sin permiso", async (p) => {
        assert.equal(await p.locator("[data-job], input, [data-act=run]").count(), 0);
        assert.match(await p.locator("main").innerText(), /No tenés permiso/);
    });
    scenario("Los seis eventos salen del reloj", "Tareas", "Tras el corte", async (p) => {
        assert.equal(await p.locator("[data-job]").count(), 14);
        assert.equal(await p.locator('[data-job="13"],[data-job="18"]').count(), 0);
    });
    scenario("Reanudar no dispara ni requiere cambiar el modo", "Horario", "", async (p, click) => {
        await p.locator("#agree").uncheck();
        await p.locator("#reason").fill("Fin de mantenimiento");
        await click("save");
        await p.locator("dialog input[type=checkbox]").check();
        await click("commit");
        assert.match(await p.locator("main").innerText(), /23\/12 · 00:45/);
        assert.equal(await p.locator("dialog[open]").count(), 0);
    });
    scenario("Al guardar se respeta el borrador de la pausa", "Horario", "", async (p, click) => {
        await p.locator("#until").fill("2026-12-29T10:00");
        await p.locator("#reason").fill("Revisión de política");
        await click("save");
        await p.locator("dialog input[type=checkbox]").check();
        await click("commit");
        await click("back");
        assert.match(await p.locator('[data-job="16"]').innerText(), /30\/12 · 00:45/);
    });
    scenario("El intervalo de 24 horas permite simular", "Horario", "Copias temporales", async (p, click) => {
        await p.locator("#interval").fill("24");
        await p.locator("#reason").fill("Cambiar frecuencia");
        await click("preview");
        assert.match(await p.locator("#impact").innerText(), /23\/12 · 10:07/);
        assert.ok(await p.locator("[data-act=save]").isEnabled());
    });
    scenario("La simulación no se conserva tras un conflicto", "Envios", "Conflicto", async (p, click) => {
        assert.ok(await p.locator("[data-act=preview]").isDisabled());
        await click("reload");
        assert.ok(await p.locator("#impact").isHidden());
        await click("preview");
        assert.match(await p.locator("#impact").innerText(), /Conservados/);
    });

    for (const [id, state, result] of [
        ["Mensajes", "Chat de Plataforma", /Chats de Plataforma/],
        ["Mensajes", "Máximo por organización", /Chats de organizaciones/],
        ["Documentos", "Vencimiento de propuestas", /Propuestas a descartar/],
        ["Horario", "Sin simulación vigente", /Operaciones a vaciar/],
    ]) {
        scenario(state, id, state, async (p, click) => {
            await click("preview");
            assert.match(await p.locator("#impact").innerText(), result);
        });
    }
}
