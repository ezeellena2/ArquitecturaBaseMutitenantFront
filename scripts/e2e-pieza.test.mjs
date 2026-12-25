import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { markOption } from "./e2e-pieza.mjs";

/** La pieza múltiple como la arma `Picker`: en la compu, marcar ya aplica y Escape cierra; en el teléfono se marca sobre una
 * copia, que «Listo (N)» aplica y Escape descarta. */
function picker(phone, chosen) {
  let applied = [...chosen]; let marked; let clicks = 0;
  const option = (name) => ({
    getAttribute: async (attribute) => { assert.equal(attribute, "aria-selected"); return String(marked.includes(name)); },
    click: async () => {
      clicks++;
      marked = marked.includes(name) ? marked.filter((item) => item !== name) : [...marked, name];
      if (!phone) applied = marked;
    },
  });
  const page = {
    getByRole: (role, query) => {
      if (role === "option") { assert.equal(query.exact, true); return option(query.name); }
      if (role === "listbox") return { waitFor: async (wait) => { assert.deepEqual(wait, { state: "hidden" }); assert.equal(marked, undefined, "La lista tiene que quedar cerrada."); } };
      assert.equal(role, "button");
      if (marked === undefined) { assert.match("Roles en la empresa Sin roles", query.name); return { click: async () => { marked = applied; } }; }
      assert.match(`Listo (${marked.length})`, query.name);
      return { count: async () => phone ? 1 : 0, click: async () => { applied = marked; marked = undefined; } };
    },
    keyboard: { press: async (key) => { assert.equal(key, "Escape"); marked = undefined; } },
  };
  return { page, state: () => ({ applied, clicks }) };
}

test("marcar un rol lo deja aplicado en la compu y en el teléfono, y no toca el que ya está como se pide", async () => {
  for (const phone of [false, true]) {
    const { page, state } = picker(phone, ["Solo lectura"]);
    await markOption(page, page, "Roles en la empresa", "Administrador");
    assert.deepEqual(state(), { applied: ["Solo lectura", "Administrador"], clicks: 1 });
    await markOption(page, page, "Roles en la empresa", "Administrador");
    assert.equal(state().clicks, 1);
    await markOption(page, page, "Roles en la empresa", "Administrador", false);
    assert.deepEqual(state(), { applied: ["Solo lectura"], clicks: 2 });
  }
});

test("ningún recorrido busca una casilla de menú: lo que se elige va en la pieza, que da `option` (262)", () => {
  const own = new URL(import.meta.url).pathname.split("/").at(-1);
  const old = readdirSync(import.meta.dirname).filter((name) => name.endsWith(".mjs") && name !== own
    && readFileSync(new URL(name, import.meta.url), "utf8").includes("menuitemcheckbox"));
  assert.deepEqual(old, []);
});
