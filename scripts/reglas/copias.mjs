import ts from "typescript";

// Mismo criterio que src/test/duplicate-code.test.ts. Acá solo se comparan archivos del cambio.
// El hash selecciona candidatos. La igualdad se confirma token por token, sin solapamientos.
const minimo = 100, base = 1000003;
let potencia = 1;
for (let i=0; i<minimo; i++) potencia = Math.imul(potencia,base);

export function detector() {
  const valores = new Map(), vistos = new Map();
  return (fuente, lineas, salida) => {
    const ids = [], filas = [];
    function visitar(n) {
      if (ts.isImportDeclaration(n) || ts.isImportEqualsDeclaration(n) ||
          (ts.isExportDeclaration(n) && n.moduleSpecifier) ||
          (n.kind >= ts.SyntaxKind.FirstJSDocNode && n.kind <= ts.SyntaxKind.LastJSDocNode)) return;
      if (n.kind > ts.SyntaxKind.LastToken) {
        for (const hijo of n.getChildren(fuente)) visitar(hijo);
        return;
      }
      if (n.kind === ts.SyntaxKind.EndOfFileToken || (ts.isJsxText(n) && n.containsOnlyTriviaWhiteSpaces)) return;
      const valor = n.kind+":"+(ts.isJsxText(n) ? n.text.trim().replace(/\s+/g," ") :
        ts.isStringLiteral(n) ? n.text : n.getText(fuente));
      if (!valores.has(valor)) valores.set(valor,valores.size+1);
      ids.push(valores.get(valor));
      filas.push(fuente.getLineAndCharacterOfPosition(n.getStart(fuente)).line+1);
    }
    visitar(fuente);
    let hash = 0, ultima = -1;
    const ruta = fuente.fileName;
    for (let i=0; i<ids.length; i++) {
      hash = (Math.imul(hash,base)+ids[i]-Math.imul(ids[i-minimo] ?? 0,potencia)) | 0;
      if (!lineas || lineas.has(filas[i])) ultima = i;
      const inicio = i-minimo+1;
      if (inicio<0) continue;
      const otro = vistos.get(hash);
      const linea = ultima >= inicio ? filas[ultima] : 0;
      if (!otro) {
        vistos.set(hash,{ids,inicio,ruta,linea,primera:filas[inicio]});
        continue;
      }
      if ((!linea && !otro.linea) || (otro.ids===ids && inicio-otro.inicio<minimo)) continue;
      if (!ids.slice(inicio,i+1).every((id,j)=>id===otro.ids[otro.inicio+j])) continue;
      const donde = linea ? otro.ruta+":"+otro.primera : ruta+":"+filas[inicio];
      salida.push({ruta:linea ? ruta : otro.ruta,linea:linea || otro.linea,tema:"duplicacion",aviso:false,
        real:"Hay 100 tokens repetidos con "+donde+". Extraé la lógica común."});
      return;
    }
  };
}
