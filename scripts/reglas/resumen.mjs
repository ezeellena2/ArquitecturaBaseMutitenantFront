// Un archivo con lógica dice arriba para qué existe (docs/rules/estructura-y-features.md). Lo usan el control del cambio,
// que mira lo tocado, y src/test/file-summary.test.ts, que mira todo src/: así los dos entienden lo mismo.
import { posix } from "node:path";
import ts from "typescript";
import { esSoporteDePrueba } from "./criterios.mjs";

/** Con menos palabras, un resumen repite el nombre del archivo. */
const minimo = 5;
const directiva = /^\s*\/[/*]+\s*(?:eslint|oxlint|prettier|@ts-|@vite|<reference)/;

const plano = nombre => nombre.replace(/[^\p{L}\p{N}]/gu,"").toLowerCase();
const nombreDe = s => ts.isVariableStatement(s) ? s.declarationList.declarations[0].name.getText() : s.name?.text ?? "";
const tieneLogica = n => ts.isClassLike(n) || (ts.isFunctionLike(n) && Boolean(n.body)) || Boolean(ts.forEachChild(n,tieneLogica));

function alcanza(comentarios) {
  const texto = comentarios.split("\n").filter(l=>!directiva.test(l)).join("\n");
  return (texto.match(/[\p{L}\p{N}]+/gu) ?? []).length >= minimo;
}

/** Lo que el archivo exporta con su nombre o, si exporta un solo valor, ese. */
function principalDe(ruta, fuente, propias) {
  const listados = new Set(fuente.statements.filter(s=>ts.isExportDeclaration(s) && !s.moduleSpecifier && s.exportClause)
    .flatMap(s=>s.exportClause.elements.map(e=>(e.propertyName ?? e.name).text)));
  const exporta = propias.filter(s=>ts.isExportAssignment(s) || listados.has(nombreDe(s)) ||
    s.modifiers?.some(m=>m.kind === ts.SyntaxKind.ExportKeyword));
  const archivo = plano(posix.basename(ruta).replace(/\.tsx?$/,""));
  const valores = exporta.filter(s=>!ts.isInterfaceDeclaration(s) && !ts.isTypeAliasDeclaration(s));
  return exporta.find(s=>plano(nombreDe(s)) === archivo) ??
    (new Set(valores.map(nombreDe)).size === 1 ? valores[0] : undefined);
}

/**
 * Dónde escribir el resumen que falta, o `undefined` si ya está o al archivo no le toca. Vale sobre lo que el archivo
 * exporta con su nombre, en la primera línea o debajo de los imports, separado con una línea en blanco de lo que sigue.
 */
export function faltaResumen(ruta, texto) {
  if (!/^src\/.*\.tsx?$/.test(ruta) || /\.(?:test|spec)\.tsx?$|\.d\.ts$/.test(ruta) ||
      ruta.startsWith("src/shared/api/generated/") || esSoporteDePrueba(ruta,texto)) return;
  const fuente = ts.createSourceFile(ruta,texto.replace(/\r\n/g,"\n"),ts.ScriptTarget.Latest,true);
  const propias = fuente.statements.filter(s=>!ts.isImportDeclaration(s) && !ts.isExportDeclaration(s));
  if (!propias.some(tieneLogica)) return;

  // Lo que sigue en la línea de la declaración anterior es un comentario de esa, no de esta.
  const previo = s => fuente.text.slice(s.getFullStart(),s.getStart(fuente)).replace(s.getFullStart() ? /^[^\n]*/ : "","");
  const sueltos = previo(propias[0]).split(/\n[ \t]*\n/).slice(0,-1).join("\n");
  const principal = principalDe(ruta,fuente,propias);
  if ([previo(fuente.statements[0]), sueltos, principal ? previo(principal) : ""].some(alcanza)) return;
  return principal
    ? {linea:fuente.getLineAndCharacterOfPosition(principal.getStart(fuente)).line+1,
      donde:"sobre "+(nombreDe(principal) || "lo que exporta")}
    : {linea:1, donde:"en la primera línea del archivo"};
}
