import ts from "typescript";

// Cada línea base con la ficha de su regla y qué hacer en lugar de sumarle una línea.
const bases = new Map([
  ["src/test/duplicate-code-baseline.txt", {tema:"duplicacion", arreglo:"Extraé la lógica compartida."}],
  ["src/test/file-summary-baseline.txt", {tema:"estructura-y-features", arreglo:"Escribí arriba del archivo para qué existe."}],
]);
const umbrales = new Map([
  ["src/test/duplicate-code.test.ts", {tema:"duplicacion", claves:["minimumTokens","baselineCeiling"]}],
  ["src/test/file-summary.test.ts", {tema:"estructura-y-features", claves:["baselineCeiling"]}],
  ["scripts/reglas/copias.mjs", {tema:"duplicacion", claves:["minimo"]}],
]);
export const esBase = ruta => bases.has(ruta) || umbrales.has(ruta);

// `archivo | archivo | tokens` en las copias; en los resúmenes, solo la ruta.
function entradas(texto) {
  const resultado = new Map();
  for (const [indice,fila] of texto.split(/\r?\n/).entries()) {
    if (/^\s*(?:#|$)/.test(fila)) continue;
    const [a,b="",valor=0] = fila.split("|").map(x=>x.trim());
    resultado.set([a,b].sort().join("|"), {valor:Number(valor), linea:indice+1});
  }
  return resultado;
}

function limites(ruta,texto) {
  const fuente = ts.createSourceFile(ruta,texto,ts.ScriptTarget.Latest);
  const resultado = new Map();
  for (const s of fuente.statements) {
    if (!ts.isVariableStatement(s)) continue;
    for (const d of s.declarationList.declarations) {
      const n = d.initializer;
      if (n && ts.isNumericLiteral(n)) resultado.set(d.name.getText(fuente), {
        valor:Number(n.text), linea:fuente.getLineAndCharacterOfPosition(n.getStart(fuente)).line+1,
      });
    }
  }
  return resultado;
}

export function revisarBase({ruta,antes,texto,retiro,nuevo},salida) {
  const {tema,arreglo,claves} = bases.get(ruta) ?? umbrales.get(ruta);
  const error = (linea,real) => salida.push({ruta,linea,tema,aviso:false,real});
  if (texto == null) return error(1,"Conservá el detector y su línea base.");
  if (nuevo) return; // El día que nace el control, la lista es lo que ya estaba.
  if (arreglo) {
    const previos = entradas(antes ?? "");
    for (const [clave,{valor,linea}] of entradas(texto))
      if (!previos.has(clave) || !(valor <= previos.get(clave).valor))
        error(linea,"La línea base solo baja. "+arreglo);
    return;
  }
  const previos = limites(ruta,antes ?? ""), actuales = limites(ruta,texto);
  for (const clave of claves) {
    if (!previos.has(clave)) continue;
    const limite = actuales.get(clave);
    if (!limite || limite.valor > previos.get(clave).valor)
      error(limite?.linea ?? retiro ?? 1,"Conservá o bajá el límite numérico de "+clave+".");
  }
}
