import ts from "typescript";

const base = "src/test/duplicate-code-baseline.txt";
const umbrales = new Map([
  ["src/test/duplicate-code.test.ts", ["minimumTokens","baselineCeiling"]],
  ["scripts/reglas/copias.mjs", ["minimo"]],
]);
export const esBase = ruta => ruta === base || umbrales.has(ruta);

function pares(texto) {
  const resultado = new Map();
  for (const [indice,fila] of texto.split(/\r?\n/).entries()) {
    if (/^\s*(?:#|$)/.test(fila)) continue;
    const [a,b,valor] = fila.split("|").map(x=>x.trim());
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

export function revisarBase({ruta,antes,texto,retiro},salida) {
  const error = (linea,real) => salida.push({ruta,linea,tema:"duplicacion",aviso:false,real});
  if (texto == null) return error(1,"Conservá el detector y su línea base.");
  if (ruta === base) {
    const previos = pares(antes ?? "");
    for (const [par,{valor,linea}] of pares(texto))
      if (!previos.has(par) || !(valor <= previos.get(par).valor))
        error(linea,"La línea base solo baja. Extraé la lógica compartida.");
    return;
  }
  const previos = limites(ruta,antes ?? ""), actuales = limites(ruta,texto);
  for (const clave of umbrales.get(ruta)) {
    if (!previos.has(clave)) continue;
    const limite = actuales.get(clave);
    if (!limite || limite.valor > previos.get(clave).valor)
      error(limite?.linea ?? retiro ?? 1,"Conservá o bajá el límite numérico de "+clave+".");
  }
}
