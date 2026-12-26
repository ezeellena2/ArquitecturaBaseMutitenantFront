import { execFileSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import ts from "typescript";
import { revisarFuente } from "./fuente.mjs";
import { detector } from "./copias.mjs";
import { banned, placeholders } from "./criterios.mjs";
import { revisarBase, esBase } from "./base.mjs";
import { faltaResumen } from "./resumen.mjs";

const idioma = /^(src\/(?:modules\/[^/]+\/)?locales\/)(es|en)(\/.+\.json)$/;
const git = (cwd, args) => execFileSync("git", ["-c","core.quotepath=false",...args],
  { cwd, encoding:"utf8", maxBuffer:128*1024*1024, windowsHide:true });

function archivosDelCambio(raiz, revision, base) {
  const diff = git(raiz, ["diff","--no-color","--no-textconv","--no-ext-diff","--no-renames",
    "--src-prefix=a/","--dst-prefix=b/","-U9999999", ...(revision ? [base,revision] : ["--cached"]),
    "--","src/*.ts","src/*.tsx","src/locales/*.json","src/modules/*/locales/*.json",":(exclude)src/shared/api/generated/**",
    "docs/rules/*.md","src/test/*-baseline.txt","scripts/reglas/copias.mjs",
    "scripts/test-e2e-real*.mjs","scripts/recorrido-usuario*.mjs","scripts/e2e-completo*.mjs","scripts/e2e/*.mjs"]);
  const archivos = [];
  for (const parche of diff.split(/^diff --git /m)) {
    const indice = parche.indexOf("\n@@ ");
    if (indice < 0) continue;
    const cabecera = parche.slice(0,indice);
    const alta = /^\+\+\+ b\/([^\t\r\n]+)/m.exec(cabecera)?.[1];
    const ruta = alta ?? /^--- a\/([^\t\r\n]+)/m.exec(cabecera)?.[1];
    if (!ruta || (!alta && !idioma.test(ruta) && !esBase(ruta))) continue;
    archivos.push({ruta,diff:parche});
  }
  return archivos;
}

// Tanto el hook como el coordinador entregan un diff con todo el contexto del archivo.
// El coordinador también pasa archivos nuevos que todavía no tienen parche.
function versiones(a) {
  if (!a.diff) return a;
  const indice = a.diff.indexOf("\n@@ ");
  const cabecera = a.diff.slice(0,indice);
  const antes = [], despues = [], lineas = new Set();
  const retirosPrimary = new Set(), retiros = new Set();
  let retiro;
  for (const l of a.diff.slice(indice).split(/\r?\n/).slice(2)) {
    if (l[0] === "-" || l[0] === " ") antes.push(l.slice(1));
    if (l[0] === "+" || l[0] === " ") despues.push(l.slice(1));
    if (l[0] === "+") lineas.add(despues.length);
    if (l[0] === "-") {
      retiro ??= despues.length+1;
      retiros.add(despues.length+1);
      if (/["']primary["']/.test(l)) retirosPrimary.add(despues.length+1);
    }
  }
  return {ruta:a.ruta, antes:antes.join("\n"), texto:/^\+\+\+ \/dev\/null/m.test(cabecera) ? null : despues.join("\n"),
    lineas, retiro, retiros, retirosPrimary, nuevo:/^--- \/dev\/null/m.test(cabecera)};
}

function claves(texto) {
  const mapa = new Map();
  function visitar(obj, prefijo) {
    if (typeof obj === "string" && prefijo) mapa.set(prefijo,obj);
    else if (obj && typeof obj === "object" && !Array.isArray(obj))
      for (const [k,v] of Object.entries(obj)) visitar(v,prefijo ? prefijo+"."+k : k);
    else throw new Error("Valor de traducción inválido");
  }
  if (texto != null) visitar(JSON.parse(texto), "");
  return mapa;
}

function revisarPalabras(texto,idioma) {
  if (!texto) return;
  if (/tenant/i.test(texto)) return "Usá Organización u Organization en el texto visible.";
  if (idioma === "es") return banned.find(([patron])=>patron.test(texto))?.[1];
}

// Solo se necesitan posiciones cuando hay una infracción. Una clave puede repetirse bajo distintos padres.
function lineasJson(archivo) {
  const mapa = new Map();
  const fuente = ts.parseJsonText(archivo.ruta,archivo.texto);
  function visitar(obj,prefijo) {
    if (!obj || !ts.isObjectLiteralExpression(obj)) return;
    for (const p of obj.properties) {
      const clave = prefijo+p.name.text;
      mapa.set(clave,fuente.getLineAndCharacterOfPosition(p.name.getStart(fuente)).line+1);
      visitar(p.initializer,clave+".");
    }
  }
  visitar(fuente.statements[0]?.expression,"");
  return mapa;
}

function idiomas(raiz, cambios, revision, salida) {
  const vistos = new Set();
  for (const [ruta, actual] of cambios) {
    const m = idioma.exec(ruta);
    if (!m || vistos.has(ruta)) continue;
    const pareja = m[1]+(m[2]==="es" ? "en" : "es")+m[3];
    vistos.add(pareja);
    const otro = cambios.get(pareja);
    let previo, a, b, previoOtro;
    const posiciones = new Map();
    function error(archivo,real,clave) {
      if (clave && archivo.texto && !posiciones.has(archivo)) posiciones.set(archivo,lineasJson(archivo));
      const linea = posiciones.get(archivo)?.get(clave) ?? archivo.retiro ?? archivo.lineas?.values().next().value ?? 1;
      salida.push({ruta:archivo.ruta, linea, tema:"textos-y-traducciones", aviso:false, real});
    }
    try { a = claves(actual.texto); }
    catch { error(actual,"Usá un JSON de traducciones con valores de texto."); continue; }
    try { previo = claves(actual.antes || null); } catch { previo = new Map(); }
    if (otro) {
      try { b = claves(otro.texto); }
      catch { error(otro,"Usá un JSON de traducciones con valores de texto."); continue; }
      try { previoOtro = claves(otro.antes || null); } catch { previoOtro = new Map(); }
    } else {
      const lista = revision ? ["ls-tree","--name-only",revision] : ["ls-files"];
      const existe = git(raiz,["--literal-pathspecs",...lista,"--",pareja]).trim();
      const texto = existe ? git(raiz,["show",revision+":"+pareja]) : null;
      try { b = claves(texto); }
      catch { error(actual,"Revisá el JSON de "+pareja+"."); continue; }
      previoOtro = b;
    }
    for (const k of new Set([...previo.keys(),...previoOtro.keys(),...a.keys(),...b.keys()])) {
      const cambia = previo.get(k) !== a.get(k), cambiaOtra = previoOtro.get(k) !== b.get(k);
      if (!cambia && !cambiaOtra) continue;
      const clave = JSON.stringify(k);
      if (a.has(k) !== b.has(k)) {
        error(cambia ? actual : otro, "Sincronizá la clave "+clave+" con "+(cambia ? pareja : ruta)+".",k);
        continue;
      }
      if (!a.has(k)) continue;
      if (placeholders(a.get(k)).join(",") !== placeholders(b.get(k)).join(","))
        error(cambia ? actual : otro, "Igualá las variables de "+clave+" en español e inglés.",k);
      const palabras = cambia && revisarPalabras(a.get(k),m[2]);
      const otras = cambiaOtra && revisarPalabras(b.get(k),m[2]==="es" ? "en" : "es");
      if (palabras) error(actual,clave+" · "+palabras,k);
      if (otras) error(otro,clave+" · "+otras,k);
    }
  }
}

// La plantilla deja las referencias y las pruebas a partir de «Copiá de».
function cambioDeRegla(antes, despues) {
  const criterios = texto => (texto ?? "").split(/^## Copiá de[ \t]*\r?$/m,1)[0]
    .replace(/^# .*\r?\n/,"").trim().replace(/\s+/g," ");
  return criterios(antes) !== criterios(despues);
}

// Un archivo que se mueve cuenta como nuevo. Uno viejo solo avisa: un cambio de nombre en cien archivos no se traba.
function revisarResumen({ruta,texto,nuevo}, salida) {
  const falta = nuevo !== undefined && faltaResumen(ruta,texto);
  if (!falta) return;
  salida.push({ruta, linea:falta.linea, tema:"estructura-y-features", aviso:!nuevo, real:nuevo
    ? "Escribí "+falta.donde+" para qué existe y por qué."
    : "Ya que lo tocaste, escribí "+falta.donde+" para qué existe y borrá su línea de file-summary-baseline.txt."});
}

export function revisarCambio(raiz, archivos, revision = "HEAD") {
  const salida = [], copias = detector();
  const traducciones = new Map();
  for (const archivo of archivos) {
    const a = versiones(archivo);
    if (/^docs\/rules\/(?!README\.md$)[^/]+\.md$/.test(a.ruta)) {
      if (a.texto != null && cambioDeRegla(a.antes,a.texto)) {
        const alta = a.lineas?.values().next().value;
        const linea = Math.min(alta ?? a.retiro ?? 1,a.retiro ?? alta ?? 1);
        salida.push({ruta:a.ruta,linea,tema:"tests",aviso:true,
          real:"Revisá qué test cubre la regla, completalo si falta cobertura y creá o actualizá el arnés del cambio. Indicá en «Lo verifica» qué controla y qué queda para revisión manual."});
      }
      continue;
    }
    if (esBase(a.ruta)) revisarBase(a,salida);
    if (idioma.test(a.ruta)) {
      traducciones.set(a.ruta,a);
      continue;
    }
    if (a.texto == null || a.ruta.startsWith("src/shared/api/generated/")) continue;
    if (!/^src\/.*\.tsx?$/.test(a.ruta)) {
      if (!/^scripts\/(?:test-e2e-real|recorrido-usuario|e2e-completo|e2e\/).*\.mjs$/.test(a.ruta)) continue;
      if (/\.(test|spec)\.mjs$/.test(a.ruta) && a.ruta !== "scripts/test-e2e-real.test.mjs") continue;
      if (!/fulfill|routeFromHAR/.test(a.texto)) continue;
    }
    revisarFuente(a, salida, copias);
    revisarResumen(a, salida);
  }
  idiomas(raiz,traducciones,revision,salida);
  return salida;
}

export function controlar(raiz, revision = "", base = revision+"^") {
  return revisarCambio(raiz,archivosDelCambio(raiz,revision,base),revision);
}

export const describir = h => (h.aviso ? "Aviso" : "Error")+" · "+h.ruta+":"+h.linea+" · "+h.tema+" · "+h.real+" (docs/rules/"+h.tema+".md)";

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const desde = process.argv[2] === "--desde";
  const base = desde ? process.argv[3] : "HEAD^";
  if (!base || base.startsWith("-")) throw new Error("Indicá la revisión de base después de --desde.");
  const ultimo = desde || process.argv[2] === "--ultimo";
  // `--hasta` permite revisar un árbol que todavía no es un commit (scripts/tocado.mjs).
  const hasta = desde && process.argv[4] === "--hasta" ? process.argv[5] : "HEAD";
  const salida = controlar(process.cwd(),ultimo ? hasta : "",base);
  const mensajes = salida.map(describir);
  for (const mensaje of mensajes) console.error(mensaje);
  if (ultimo && process.env.GITHUB_STEP_SUMMARY) {
    const resumen = mensajes.length ? mensajes.map(m=>"    "+m).join("\n") : "Sin hallazgos en el cambio.";
    appendFileSync(process.env.GITHUB_STEP_SUMMARY,"### Reglas del cambio del front\n\n"+resumen+"\n");
  }
  if (salida.some(h=>!h.aviso)) process.exitCode = 1;
}
