import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { catalogo, seleccionar } from "./comportamiento.mjs";

test("solo las fuentes vinculadas activan Vitest", () => {
  assert.deepEqual(seleccionar(["src/shared/api/generated/index.ts","docs/rules/formatos.md",
    "src/other/useEditForm.ts","src/shared/hooks/useEditForm.test.tsx"]), []);
  assert.deepEqual(seleccionar(["src/shared/hooks/useEditForm.ts"]).map(p=>p.caso), [7]);
  assert.deepEqual(seleccionar(["src/shared/api/useIdempotentMutation.ts"]).map(p=>p.caso), [14, "F1/F6/E14"]);
  assert.deepEqual(seleccionar(["src/shared/ui/fields/PercentField.tsx"]).map(p=>p.caso), [18]);
});

test("cada prueba existe y dos cambios del mismo caso la seleccionan una sola vez", () => {
  for (const {fuentes, prueba} of catalogo) {
    for (const ruta of [...fuentes,prueba]) assert.ok(existsSync(ruta),ruta);
    assert.equal(seleccionar([...fuentes,...fuentes]).filter(p => p.prueba === prueba).length,1);
  }
});

test("cada caso del front selecciona solo su prueba por ruta exacta", () => {
  const pares = [
    ["tenancy/useSwitchAccess.ts", "tenancy/useSwitchAccess.test.tsx"],
    ["auth/useSignOut.ts", "auth/useSignOut.test.tsx"],
    ["auth/usePermissions.ts", "auth/usePermissions.test.ts"],
    ["app/routes.tsx", "app/routes-by-host.test.ts"],
    ["auth/AccessRoute.tsx", "auth/AccessRoute.test.tsx"],
    ["shared/api/httpClient.ts", "shared/api/httpClient.auth.test.ts"],
    ["shared/api/liveNotices.ts", "shared/api/liveNotices.test.ts"],
    ["shared/api/queryClient.ts", "shared/api/queryClient.test.ts"],
    ["shared/hooks/usePagedQuery.ts", "shared/hooks/usePagedQuery.test.tsx"],
    ["shared/hooks/useUnsavedChangesGuard.ts", "shared/hooks/useUnsavedChangesGuard.test.tsx"],
    ["shared/ui/ConfirmDialog.tsx", "shared/ui/ConfirmDialog.test.tsx"],
    ["shared/ui/fields/PhoneField.tsx", "shared/ui/fields/PhoneField.test.tsx"],
  ];
  for (const [i,[fuente,archivo]] of pares.entries()) {
    const ruta = "src/"+fuente;
    const esperadas = [["F"+(i+1),"src/"+archivo]];
    if (i === 0 || i === 5) esperadas.push(["F1/F6/E14", "src/auth/AuthProvider.test.tsx"]);
    assert.deepEqual(seleccionar([ruta,ruta]).map(p=>[p.caso,p.prueba]), esperadas);
    assert.deepEqual(seleccionar(["src/"+archivo,"src/otra/"+fuente,"src/"+fuente+".bak"]), []);
  }
  assert.equal(seleccionar(pares.map(([fuente])=>"src/"+fuente)).length,pares.length + 1);
});

test("la vista previa y la ejecución usan solo lo preparado, incluso con un archivo parcial", t => {
  const dir = mkdtempSync(join(tmpdir(),"seleccion-front-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const git = (...args) => execFileSync("git",args,{cwd:dir});
  const guardar = (ruta,texto) => {
    mkdirSync(dirname(join(dir,ruta)),{recursive:true});
    writeFileSync(join(dir,ruta),texto);
  };
  const cli = resolve("scripts/reglas/comportamiento.mjs");
  const correr = (...args) => execFileSync(process.execPath,[cli,...args],{cwd:dir,encoding:"utf8",stdio:"pipe"});
  const permiso = "src/auth/usePermissions.ts";
  const prueba = "src/auth/usePermissions.test.ts";
  git("init","-q");
  guardar(permiso,"preparado");
  guardar(prueba,"test");
  git("add","--","src");
  guardar(permiso,"sin preparar");
  guardar("src/shared/api/httpClient.ts","ajeno");
  assert.equal(correr("--listar").trim(),"Comportamiento · F3 · "+prueba);
  // El doble comprueba los argumentos y el contenido de la copia, sin arrancar Vitest en CI.
  guardar("node_modules/vitest/vitest.mjs",`
    import assert from "node:assert/strict";
    import {readFileSync, existsSync} from "node:fs";
    assert.deepEqual(process.argv.slice(2).filter(a=>a.startsWith("src/")),["${prueba}"]);
    assert.equal(readFileSync("${permiso}","utf8"),"preparado");
    assert.ok(!existsSync("src/shared/api/httpClient.ts"));
    console.log("selección correcta");
  `);
  assert.match(correr(),/selección correcta/);
  assert.deepEqual(readdirSync(join(dir,".local")),[]);
  git("add","--","src/shared/api/httpClient.ts");
  assert.throws(()=>correr(),/httpClient\.auth\.test\.ts/);
  assert.deepEqual(readdirSync(join(dir,".local")),[]);
});

test("F1/F6/E14 cubren la sesión, sus esperas y los reintentos una sola vez", () => {
  const fuentes = [
    "tenancy/useSwitchAccess.ts",
    "auth/sessionScope.ts",
    "auth/AuthProvider.tsx",
    "auth/sessionHold.ts",
    "auth/signInChannel.ts",
    "auth/SessionEndedDialog.tsx",
    "auth/legalHold.ts",
    "auth/LegalAcceptanceDialog.tsx",
    "auth/legalAcceptedChannel.ts",
    "app/providers.tsx",
    "shared/api/httpClient.ts",
    "shared/api/useIdempotentMutation.ts",
    "shared/api/recentAuthentication.ts",
    "shared/platform/RecentAuthenticationDialog.tsx"
  ];
  const sesion = rutas => seleccionar(rutas).filter(p => p.prueba === "src/auth/AuthProvider.test.tsx");
  for (const fuente of fuentes) assert.equal(sesion(["src/" + fuente]).length, 1, fuente);
  assert.equal(sesion(fuentes.map(f => "src/" + f)).length, 1);
  assert.equal(sesion(["src/otro/httpClient.ts", "src/auth/AuthProvider.test.tsx"]).length, 0);
});

test("las propuestas de alta y edición cubren también las esperas de sesión", () => {
  const propuesta = "src/shared/assistant-actions/useAssistantProposal";
  for (const ruta of [propuesta+".ts", "src/shared/assistant-actions/api.ts", "src/auth/sessionScope.ts"])
    assert.ok(seleccionar([ruta]).some(p => p.prueba === propuesta+".test.tsx"));
});
