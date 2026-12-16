import test from "node:test";
import assert from "node:assert/strict";
import { catalog, themes, render, parseProps } from "./catalogo.mjs";

// Alcance del control de diseño: solo la biblioteca V1E y sus referencias MS.
const { boards, tours } = catalog();
const find = id => boards.find(b => b.id === id);
const routes = tours.filter(t => t.title.startsWith("V1E · "));
const expected = boards.filter(b => b.group === "propuesta-MS-Modulos" && !b.id.startsWith("M-"));
const base = id => id.replace(/^M-/, "");

function validate(steps, mobile) {
  for (const s of steps) {
    const board = find(s.id);
    assert.ok(board && s.id.startsWith("M-") === mobile, "Par incorrecto " + s.id);
    assert.ok(board.props.estado.options.includes(s.props.estado), "Estado ajeno a " + s.id);
    assert.ok(s.actor && s.action && s.result, "Caso incompleto " + s.id);
  }
}

test("V1E enlaza cada capítulo con sus ejemplos en ambos tamaños y las cuatro marcas", () => {
  assert.equal(routes.length, 2);
  const [desktop, mobile] = routes.slice().sort((a,b) => Number(a.steps[0].id.startsWith("M-")) - Number(b.steps[0].id.startsWith("M-")));
  assert.equal(expected.length, 13);
  assert.deepEqual(mobile.steps.map(s => [s.id,s.props]), desktop.steps.map(s => ["M-" + s.id,s.props]));
  for (const [tour, phone] of [[desktop,false],[mobile,true]]) {
    validate(tour.steps, phone);
    const board = find((phone ? "M-" : "") + "V1E-Sistema");
    assert.deepEqual([board.w,board.h], phone ? [390,844] : [1440,900]);
    const chapters = tour.steps.filter(s => s.id === board.id);
    assert.equal(chapters.length,12);
    assert.deepEqual(chapters.map(s => s.props.estado),board.props.estado.options);
    const targets = new Set(tour.steps.filter(s => s.id !== board.id).map(s => base(s.id)));
    assert.deepEqual(targets, new Set(expected.map(b => b.id)));
    for (const theme of themes) {
      const html = render(board, {brand:theme.id});
      const links = [...html.matchAll(/href="([\w-]+)\.dc\.html"/g)].map(m => m[1]);
      assert.ok(links.every(id => find(id) && id.startsWith("M-") === phone));
      assert.deepEqual(new Set(links.map(base)),targets);
      assert.equal(parseProps(html).estado.default, chapters[0].props.estado);
    }
  }
});

test("V1E rechaza un estado perdido y una referencia al dispositivo contrario", () => {
  assert.ok(routes.length);
  const s = routes[0].steps[0];
  const phone = s.id.startsWith("M-");
  assert.throws(() => validate([{...s,props:{estado:"inexistente"}}],phone), /Estado ajeno/);
  assert.throws(() => validate([s],!phone), /Par incorrecto/);
});

test("MS conserva el recorrido aprobado y las variantes de mensaje", () => {
  const ms = tours.filter(t => t.title.startsWith("Módulos y suscripciones · "));
  assert.equal(ms.length,2);
  for (const {steps} of ms) {
    assert.equal(steps.length,56);
    const phone = steps[0].id.startsWith("M-");
    validate(steps,phone);
    const messages = steps.slice(38);
    assert.ok(messages.every(s => base(s.id) === "MS-Mensajes"));
    assert.deepEqual(new Set(messages.map(s => s.props.estado)),new Set(find(messages[0].id).props.estado.options));
  }
});
