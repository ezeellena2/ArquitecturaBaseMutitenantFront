import assert from "node:assert/strict";
import { test } from "node:test";
import { armarGrafo, importaciones, parteDe, pruebasDe } from "./grafo.mjs";
import { partir, seleccionar, textosViejos, topes, vaSiempre } from "./seleccion.mjs";

const marco = "src/test/utils/renderWithProviders.tsx";
const app = {
  "src/app/routes.tsx": 'import { Marco } from "@/layouts/Marco";\nconst a = () => import("@/areas/business/roles/pages/RolesPage");\nconst b = () => import("@/areas/business/users/pages/UsersPage");',
  "src/layouts/Marco.tsx": 'import { Boton } from "@/shared/ui/boton";',
  "src/shared/ui/boton.tsx": "",
  "src/shared/ui/boton.test.tsx": 'import { Boton } from "./boton";',
  "src/shared/ui/filtro.tsx": 'import {\n  Boton,\n} from "./boton";',
  "src/areas/business/roles/pages/RolesPage.tsx": 'import { Filtro } from "@/shared/ui/filtro";\nuseTranslation("roles");',
  "src/areas/business/roles/pages/RolesPage.test.tsx": `import { renderRouteWithProviders } from "@/test/utils/renderWithProviders";\nnombre("Crear un rol");`,
  "src/areas/business/users/pages/UsersPage.tsx": "",
  "src/areas/business/users/pages/UsersPage.test.tsx": 'import { renderRouteWithProviders } from "@/test/utils/renderWithProviders";',
  "src/locales/es/roles.json": '{"crear":"Nuevo rol"}',
  "src/test/setup.ts": "",
  "src/test/estructura.test.ts": 'import fs from "node:fs";',
  "src/test/lienzo.test.tsx": 'import fs from "node:fs"; leer("../../docs/design/lienzo");',
  "src/test/referencia.test.tsx": 'leer("../../docs/design/lienzo");',
  "src/tipos.ts": "",
  "src/usa-tipos.ts": 'import type { A } from "./tipos";',
  [marco]: 'import { routes } from "@/app/routes";',
};
const leer = (ruta) => app[ruta] ?? "";
const grafo = armarGrafo(Object.keys(app).sort(), leer);
const elegir = (...cambios) => seleccionar({ cambios: cambios.map((c) => (typeof c === "string" ? { ruta: c } : c)), grafo, leer });

test("lee imports partidos, reexportaciones, dobles y cargas diferidas; los de solo tipos no cuentan", () => {
  assert.deepEqual(importaciones('import type { T } from "./t";\nimport { type A, b } from "./b";\nexport * from "./c";\nimport "./d";\nvi.mock("./e", () => ({}));\nawait import("./f");\nimport type from "./g";'),
    [["./b", false], ["./c", false], ["./g", false], ["./d", false], ["./e", false], ["./f", true]]);
});

test("una pantalla llega solo a sus pruebas, aunque las rutas la carguen para toda la app", () => {
  assert.deepEqual([...pruebasDe(grafo, ["src/areas/business/roles/pages/RolesPage.tsx"]).keys()], ["src/areas/business/roles/pages/RolesPage.test.tsx"]);
  assert.deepEqual(elegir("src/shared/ui/filtro.tsx").elegidas, ["src/areas/business/roles/pages/RolesPage.test.tsx"]);
});

test("una pieza común arrastra a las pantallas que la usan, no a todo lo que monta el marco", () => {
  assert.deepEqual(elegir("src/shared/ui/boton.tsx").elegidas, ["src/areas/business/roles/pages/RolesPage.test.tsx", "src/shared/ui/boton.test.tsx"]);
});

test("las de forma y las de accesos van siempre; las que lanzan un script, cuando cambia ese script", () => {
  assert.deepEqual(elegir("docs/rules/tests.md").siempre, ["src/test/estructura.test.ts", "src/test/lienzo.test.tsx"]);
  assert.equal(vaSiempre("src/auth/useSignOut.test.tsx", ""), true);
  const vista = "src/shared/ui/sonner.test.tsx";
  assert.equal(vaSiempre(vista, 'import { readFileSync } from "node:fs";'), true);
  assert.equal(vaSiempre(vista, 'import.meta.glob("./*.tsx")'), true);
  assert.equal(vaSiempre(vista, 'import css from "./theme.css?raw"'), true);
  assert.equal(vaSiempre(vista, 'import { render } from "@testing-library/react"'), false);
  assert.equal(vaSiempre("src/test/tamano.test.ts", 'import { spawnSync } from "node:child_process"; correr("scripts/tamano.mjs")'), false);
  assert.equal(vaSiempre("src/theme-tokens.test.ts", 'import { execFileSync } from "node:child_process";'), true);
});

test("fuera de src corre la prueba que nombra el archivo o su carpeta", () => {
  assert.deepEqual(elegir("docs/design/lienzo/Roles.dc.html").elegidas, ["src/test/referencia.test.tsx"]);
  assert.deepEqual(elegir("docs/design/tema.md").elegidas, []);
});

test("un texto cambiado corre las pruebas que nombran el texto viejo y las pantallas que lo usan", () => {
  assert.deepEqual(textosViejos('{"a":{"b":"Hola {{nombre}}, bienvenido"},"c":"Igual"}', '{"a":{},"c":"Igual"}'), ["Hola", ", bienvenido"]);
  assert.deepEqual(elegir({ ruta: "src/locales/es/roles.json", antes: '{"crear":"Crear un rol"}' }).elegidas, ["src/areas/business/roles/pages/RolesPage.test.tsx"]);
});

test("dice qué archivos no mira ninguna prueba, sin contar los que sí ni los borrados", () => {
  assert.deepEqual(elegir("src/tipos.ts", "src/shared/ui/boton.tsx", "src/assets/borrado.ts").sinPrueba, ["src/tipos.ts"]);
});

test("de un archivo borrado responden las pruebas de su carpeta", () => {
  assert.deepEqual(elegir("src/areas/business/users/pages/Borrada.tsx").elegidas, ["src/areas/business/users/pages/UsersPage.test.tsx"]);
});

test("las dependencias y el arranque de las pruebas piden todo; un script de npm no", () => {
  assert.equal(elegir("package-lock.json").completa, "package-lock.json");
  assert.equal(elegir("src/test/setup.ts").completa, "src/test/setup.ts");
  assert.equal(seleccionar({ cambios: [{ ruta: "package.json", antes: '{"scripts":{"a":"1"},"dependencies":{"x":"1"}}' }], grafo, leer: (r) => (r === "package.json" ? '{"scripts":{},"dependencies":{"x":"1"}}' : leer(r)) }).completa, null);
  assert.equal(seleccionar({ cambios: [{ ruta: "package.json", antes: '{"dependencies":{"x":"1"}}' }], grafo, leer: (r) => (r === "package.json" ? '{"dependencies":{"x":"2"}}' : leer(r)) }).completa, "package.json");
});

test("la PC deja para GitHub lo que no entra en su tiempo, pero corre siempre la prueba que se editó", () => {
  const muchos = { "src/shared/ui/pieza.tsx": "" };
  for (let i = 0; i < 300; i++) muchos[`src/shared/ui/p${String(i).padStart(3, "0")}.test.tsx`] = 'import "./pieza";';
  const elegidas = (tope, ...rutas) => seleccionar({ cambios: rutas.map((ruta) => ({ ruta })), grafo: armarGrafo(Object.keys(muchos).sort(), (r) => muchos[r]), leer: (r) => muchos[r], tope }).elegidas;
  assert.equal(elegidas(topes.github, "src/shared/ui/pieza.tsx").length, 300);
  const pc = elegidas(topes.pc, "src/shared/ui/pieza.tsx", "src/shared/ui/p299.test.tsx");
  assert.equal(pc.length, 80);
  assert.ok(pc.includes("src/shared/ui/p299.test.tsx"));
});

test("por encima del tope van las directas, una de cada parte y la galería, y nombra las que quedan", () => {
  const muchos = { "src/shared/ui/pieza.tsx": "", "src/shared/ui/pieza.test.tsx": 'import "./pieza";', "src/test/etapa9Gallery.test.tsx": "" };
  for (const parte of ["a", "b"]) for (let i = 0; i < 10; i++) muchos[`src/modules/${parte}/c${i}.test.tsx`] = 'import "@/shared/ui/pieza";';
  const s = seleccionar({ cambios: [{ ruta: "src/shared/ui/pieza.tsx" }], grafo: armarGrafo(Object.keys(muchos).sort(), (r) => muchos[r]), leer: (r) => muchos[r], tope: topes.github, duraciones: Object.fromEntries(Object.keys(muchos).map((r) => [r, 400])) });
  assert.deepEqual(s.elegidas, ["src/modules/a/c0.test.tsx", "src/modules/b/c0.test.tsx", "src/shared/ui/pieza.test.tsx", "src/test/etapa9Gallery.test.tsx"]);
  assert.equal(s.quedan.length, 18);
  assert.ok(s.quedan.includes("src/modules/a/c1.test.tsx"));
});

test("la parte de un archivo es su función, su módulo o su carpeta del núcleo", () => {
  assert.equal(parteDe("src/areas/business/roles/pages/RolesPage.tsx"), "src/areas/business/roles/");
  assert.equal(parteDe("src/modules/forms/api/a.ts"), "src/modules/forms/");
  assert.equal(parteDe("src/shared/ui/button.tsx"), "src/shared/ui/");
  assert.equal(parteDe("src/App.tsx"), "src/");
});

test("reparte sin perder ni repetir, con cargas parejas", () => {
  const duraciones = { a: 100, b: 50, c: 50, d: 1 };
  const grupos = partir(["a", "b", "c", "d"], duraciones, 2);
  assert.deepEqual(grupos.flat().sort(), ["a", "b", "c", "d"]);
  assert.deepEqual(grupos[0], ["a", "d"]);
});
