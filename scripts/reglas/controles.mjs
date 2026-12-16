import ts from "typescript";
import { frozenSessionStorageAuthFiles, isHumanText, textProps } from "./criterios.mjs";

const traducciones = "textos-y-traducciones";
const esPantalla = /^src\/(?:areas|modules)\//;
const formatos = /^src\/shared\/(?:format|time)\//;
const igualdad = new Set([ts.SyntaxKind.EqualsEqualsToken,ts.SyntaxKind.EqualsEqualsEqualsToken,
  ts.SyntaxKind.ExclamationEqualsToken,ts.SyntaxKind.ExclamationEqualsEqualsToken]);

function numerico(n) {
  while (n && (ts.isPrefixUnaryExpression(n) || ts.isParenthesizedExpression(n))) n = n.operand ?? n.expression;
  return n && ts.isNumericLiteral(n);
}

// Solo lo que se muestra. El primer argumento de t, las comparaciones y las clases no son rótulos.
function rotulo(n,marcar) {
  if (!n) return;
  if (ts.isJsxExpression(n) || ts.isParenthesizedExpression(n)) rotulo(n.expression,marcar);
  else if (ts.isConditionalExpression(n)) {
    rotulo(n.whenTrue,marcar);
    rotulo(n.whenFalse,marcar);
  } else if (ts.isTemplateExpression(n)) {
    for (const parte of [n.head,...n.templateSpans.map(s=>s.literal)]) rotulo(parte,marcar);
  } else if (ts.isBinaryExpression(n) && !igualdad.has(n.operatorToken.kind)) {
    if (n.operatorToken.kind === ts.SyntaxKind.PlusToken) rotulo(n.left,marcar);
    rotulo(n.right,marcar);
  } else if ((ts.isStringLiteralLike(n) || ts.isTemplateLiteralToken(n)) && isHumanText(n.text))
    marcar(n,traducciones,"Traducí el texto visible del atributo con t().");
}

function errores(n,api,marcar) {
  const campo = n.name.text;
  const origen = n.expression.getText().replace(/\s/g,"");
  if (!api && campo === "traceId") {
    marcar(n.name,"errores","El aviso de 5xx de queryClient permite copiar el traceId.");
    return;
  }
  if (!/^(?:detail|title|message)$/.test(campo) ||
      !/(?:^|\.)(?:\w*(?:error|err|failure|problem|caught|exception|cause)|e)(?:\??\.problem)?$/i.test(origen)) return;
  let acceso = n;
  while (ts.isParenthesizedExpression(acceso.parent)) acceso = acceso.parent;
  const uso = acceso.parent;
  const compara = ts.isBinaryExpression(uso) && igualdad.has(uso.operatorToken.kind);
  const busca = ts.isPropertyAccessExpression(uso) && ts.isCallExpression(uso.parent) &&
    /^(?:includes|startsWith|endsWith|match|matchAll|search|indexOf|lastIndexOf|localeCompare|toLowerCase|toUpperCase|normalize)$/.test(uso.name.text);
  const regex = ts.isCallExpression(uso) && ts.isPropertyAccessExpression(uso.expression) && uso.expression.name.text === "test";
  if (compara || busca || regex || ts.isSwitchStatement(uso))
    marcar(compara || busca ? uso : n,"errores","Decidí por error.code.");
  else if (!api && (/^(?:error|err|caught|failure|cause|exception|e)$/i.test(origen) && campo !== "detail" ||
      /\.problem$/.test(origen)))
    marcar(n.name,"errores","Mostrá el error con apiErrorMessage o actionErrorMessage.");
}

export function revisarUso(n,ruta,marcar) {
  const api = ruta.startsWith("src/shared/api/");
  if (ts.isPropertyAccessExpression(n)) {
    if (n.name.text === "permissions" &&
        /^(?:me|user|currentUser|session(?:\??\.user)?)$/.test(n.expression.getText()))
      marcar(n.name,"accesos-y-permisos","Si decidís acceso, consultá los permisos efectivos con usePermissions.",true);
    if (ts.isIdentifier(n.expression) && n.expression.text === "Intl" && !formatos.test(ruta))
      marcar(n,"formatos","Resolvé la presentación en shared/format o shared/time.");
    if (/^(?:detail|message|title|traceId)$/.test(n.name.text)) errores(n,api,marcar);
  } else if (ts.isIdentifier(n) && n.text === "sessionStorage" &&
      !/^src\/shared\/(?:lib\/|hooks\/safeStorage\.ts$)/.test(ruta) && !frozenSessionStorageAuthFiles.has(ruta.slice(4)))
    marcar(n,"datos-y-api","Guardá preferencias con safeStorage. Mantené los tokens y los datos del servidor en memoria.");
  else if (!api && ts.isStringLiteralLike(n) && n.text === "General.ConcurrencyConflict")
    marcar(n,"errores","Usá isConcurrencyConflict o isStateConflict.");
  else if (ts.isJsxAttribute(n)) {
    if (textProps.includes(n.name.text)) rotulo(n.initializer,marcar);
    if (n.name.text === "maxLength" && n.initializer && esPantalla.test(ruta)) {
      const valor = ts.isJsxExpression(n.initializer) ? n.initializer.expression : n.initializer;
      if (numerico(valor) || (valor && ts.isStringLiteralLike(valor) && /^\d+$/.test(valor.text)))
        marcar(n,"formularios","Tomá el límite de validationConstraints.");
    }
  } else if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) &&
      n.expression.name.text === "max" && esPantalla.test(ruta) &&
      n.expression.expression.getText() !== "Math" && numerico(n.arguments[0]))
    marcar(n.arguments[0],"formularios","Tomá el límite de validationConstraints.");
}

export function revisarSnapshot(n,marcar) {
  if (!ts.isCallExpression(n) || !ts.isPropertyAccessExpression(n.expression) ||
      !/^toMatch(?:Inline)?Snapshot$/.test(n.expression.name.text)) return;
  const expect = n.expression.expression;
  if (!ts.isCallExpression(expect) || expect.expression.getText() !== "expect") return;
  const objeto = expect.arguments[0]?.getText().replace(/\s/g,"");
  if (/^(?:document\.body|(?:\w+\.)?(?:container|asFragment\(\)))$/.test(objeto))
    marcar(n,"tests","Comprobá el resultado de la interacción en lugar de guardar una captura de todo el DOM.",true);
}

// Leer solo comentarios reales. Un ejemplo en un literal o una plantilla no es una directiva.
export function revisarDirectivas(fuente,marcar) {
  if (!fuente.text.includes("@ts-ignore")) return;
  const vistos = new Set();
  function visitar(n) {
    const inicio = n.getFullStart();
    if (!vistos.has(inicio)) {
      vistos.add(inicio);
      for (const {pos,end} of ts.getLeadingCommentRanges(fuente.text,inicio) ?? []) {
        const texto = fuente.text.slice(pos,end);
        if (/^\/(?:\/+|\*+)\s*@ts-ignore\b/.test(texto))
          marcar({getStart:()=>pos,end},"estructura-y-features","Corregí el tipo en lugar de silenciar TypeScript.");
      }
    }
    ts.forEachChild(n,visitar);
  }
  visitar(fuente);
}
