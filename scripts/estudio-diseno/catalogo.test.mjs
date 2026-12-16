import test from "node:test";
import assert from "node:assert/strict";
import { catalog, themes, render, parseProps } from "./catalogo.mjs";

test("cada fuente local se encuentra, incluidas las que quedaron fuera de los manifiestos", () => {
  const { groups, boards, tours } = catalog();
  assert.ok(groups.length >= 5 && boards.length >= 612 && tours.length);
  assert.equal(new Set(boards.map(b => b.id)).size, boards.length);
  for (const b of boards) {
    assert.ok(b.w && b.h && groups.some(g => g.id === b.group), b.id);
    assert.ok(b.page);
  }
  assert.ok(boards.find(b => b.id === "Usuarios").props.estado.options.includes("Lista"));
  assert.ok(boards.some(b => b.group === "archivo"));
  for(const id of ["NT-Bandeja","M-NT-Bandeja"]){
    const b=boards.find(t=>t.id===id);
    assert.equal(b.group,"propuesta-NT-Bandeja");
    assert.ok(!render(b,{}).includes("../../lienzo/support.js"));
  }
});

test("solo acepta estados del tablero y no ejecuta las ediciones de texto como HTML", () => {
  const b = catalog().boards.find(x => x.id === "Usuarios");
  const v = b.props.estado.options.at(-1);
  const html = render(b, { props: { estado: v }, changes: [["Usuarios", "</script><img>"]] });
  assert.equal(parseProps(html).estado.default, v);
  assert.ok(!html.includes("</script><img>"));
  assert.throws(() => render(b, { props: { estado: "inexistente" } }));
  assert.throws(() => render(b, { brand: "../otra" }));
});

test("las cuatro marcas del front y la vista histórica se mantienen separadas", () => {
  const b = catalog().boards.find(x => x.id === "Campana-25");
  assert.deepEqual(themes.map(t => t.id), ["generico", "nexobyte", "tower-travel", "del-sud"]);
  assert.ok(!render(b, {}).includes("data-estudio-tema"));
  for (const t of themes) assert.ok(render(b, {brand:t.id}).includes("data-estudio-tema"));
});
