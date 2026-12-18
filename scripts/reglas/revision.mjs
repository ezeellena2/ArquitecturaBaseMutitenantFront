import ts from "typescript";

const texto = n => n && ts.isStringLiteralLike(n) ? n.text : undefined;
const metodo = n => ts.isPropertyAccessExpression(n) ? n.name.text : ts.isIdentifier(n) ? n.text : "";
const traducciones = "textos-y-traducciones";

export function revisarAtributos(tag,props,valor,marcar) {
  const interactivo = /^(?:a|button|input|select|textarea|summary|Button|IconButton|Input|Link)$/.test(tag);
  let quita, reemplazo = false;
  for (const p of props) {
    const nombre = p.name.text;
    if ((nombre === "hint" || nombre === "description") && /^(?:FormField|CheckboxField|Section|Page)$/.test(tag))
      marcar(p.name,traducciones,"Si la ayuda está prevista, usá help para que se abra desde el ícono de información.");
    if (!interactivo) continue;
    const v = valor(p);
    if (nombre === "tabIndex" && v && (texto(v) ?? v.getText()) === "-1") return;
    if (nombre === "className") {
      const clases = texto(v);
      if (!clases) continue;
      if (/(?:^|\s)(?:[\w-]+:)*outline-(?:none|0|hidden)(?:\s|$)/.test(clases)) quita = v;
      if (/\bfocus(?:-visible|-within)?:(?:ring|outline|shadow|border)(?!-(?:0|none|hidden|offset)\b)(?:-|\s|$)/.test(clases)) reemplazo = true;
    }
    if (nombre === "style" && v && ts.isObjectLiteralExpression(v)) {
      for (const campo of v.properties) {
        if (!ts.isPropertyAssignment(campo)) continue;
        if (campo.name.text === "outline" && /^(none|0)$/.test(campo.initializer.text)) quita = campo;
        if (campo.name.text === "boxShadow" && !/^(none|0)$/.test(campo.initializer.text)) reemplazo = true;
      }
    }
  }
  if (quita && !reemplazo)
    marcar(quita,"accesibilidad","Probá con Tab que el control conserve un indicador de foco visible al quitar el contorno.",true);
}

function escritura(n) {
  if (!ts.isCallExpression(n)) return false;
  const fn = n.expression;
  return /^(?:save|submit|guardar|enviar|mutateAsync)(?:[A-Z_].*)?$/.test(metodo(fn)) ||
    (ts.isPropertyAccessExpression(fn) && fn.expression.text === "api" && /^(post|put|patch|delete)$/.test(fn.name.text));
}

const mensajeError = "Comprobá quién informa que la escritura falló. Una cancelación o un error ya tratado pueden ser silenciosos.";

function captura(n,marcar) {
  if (n.block.statements.length) return;
  function busca(x) {
    if (ts.isFunctionLike(x) || ts.isTryStatement(x)) return;
    if (escritura(x)) return x;
    return ts.forEachChild(x,busca);
  }
  const llamada = busca(n.parent.tryBlock);
  if (llamada && !marcar(n,"errores",mensajeError,true,true)) marcar(llamada.expression,"errores",mensajeError,true);
}

function cuerpoVacio(n) {
  if (!n || !(ts.isArrowFunction(n) || ts.isFunctionExpression(n))) return false;
  return ts.isBlock(n.body) ? !n.body.statements.length : ts.isIdentifier(n.body) && n.body.text === "undefined";
}

function componente(fn) {
  if (!fn || !(ts.isFunctionDeclaration(fn) || ts.isArrowFunction(fn) || ts.isFunctionExpression(fn))) return;
  const id = ts.isVariableDeclaration(fn.parent) ? fn.parent.name : fn.name;
  if (id && ts.isIdentifier(id) && /^[A-Z]/.test(id.text)) return id;
}

function devuelveJsx(n) {
  if (ts.isParenthesizedExpression(n)) return devuelveJsx(n.expression);
  if (ts.isConditionalExpression(n)) return devuelveJsx(n.whenTrue) || devuelveJsx(n.whenFalse);
  if (ts.isBlock(n)) return n.statements.some(s=>ts.isReturnStatement(s) && s.expression && devuelveJsx(s.expression));
  return ts.isJsxElement(n) || ts.isJsxSelfClosingElement(n) || ts.isJsxFragment(n);
}

// Solo definiciones directas y montadas. Una función que devuelve una celda puede ser un render prop.
function componenteLocal(fn,marcar) {
  const id = componente(fn);
  if (!id || !fn.body) return;
  const sentencia = ts.findAncestor(fn,ts.isStatement);
  const bloque = sentencia?.parent;
  if (!bloque || !ts.isBlock(bloque) || !componente(bloque.parent) || !devuelveJsx(fn.body)) return;
  const mensaje = "Si es un componente, definilo fuera del padre para que conserve su estado al volver a renderizar.";
  function buscar(n) {
    if (n === fn) return;
    if ((ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) && n.tagName.text === id.text)
      return marcar(id,"estructura-y-features",mensaje,true) || marcar(n.tagName,"estructura-y-features",mensaje,true);
    return ts.forEachChild(n,buscar);
  }
  buscar(bloque);
}

const alcance = /^(?:tenant|tenantId|tenant_id)$/;
function pedidoPersonal(n,marcar) {
  const mensaje = "Revisá el alcance privado. La sesión decide la organización. Una contraparte pública es un dato distinto.";
  function objeto(o) {
    if (!o || !ts.isObjectLiteralExpression(o)) return;
    for (const p of o.properties)
      if (p.name && alcance.test(p.name.text)) marcar(p.name,"personal",mensaje,true);
  }
  const [url,body] = n.arguments;
  if (!url) return;
  if (/^(?:post|put|patch)$/.test(n.expression.name.text)) objeto(body);
  function revisarUrl(x) {
    if (ts.isStringLiteralLike(x) || ts.isTemplateLiteralToken(x)) {
      if (/[?&](?:tenant|tenantId|tenant_id)=/.test(x.text)) marcar(x,"personal",mensaje,true);
    } else if (ts.isCallExpression(x) && /^(?:withQuery|toSearch)$/.test(metodo(x.expression)))
      objeto(x.arguments[metodo(x.expression) === "withQuery" ? 1 : 0]);
    else if (ts.isTemplateExpression(x) || ts.isTemplateSpan(x) ||
        (ts.isBinaryExpression(x) && x.operatorToken.kind === ts.SyntaxKind.PlusToken)) ts.forEachChild(x,revisarUrl);
  }
  revisarUrl(url);
}

const traduce = n => ts.isCallExpression(n) && metodo(n.expression) === "t" &&
  (ts.isIdentifier(n.expression) || n.expression.expression.text === "i18n");
const frase = s => s !== undefined && (!s.trim() || /\p{L}/u.test(s));
const mensajeFrase = "Si los textos forman una frase, traducila con una sola clave e interpolación. Revisá el orden en ambos idiomas.";

function concatenacion(n,marcar) {
  if (ts.isTemplateExpression(n)) {
    for (let i=1; i<n.templateSpans.length; i++) {
      const a = n.templateSpans[i-1], b = n.templateSpans[i];
      if (traduce(a.expression) && traduce(b.expression) && frase(a.literal.text) &&
          (marcar(a,traducciones,mensajeFrase,true) || marcar(b.expression,traducciones,mensajeFrase,true))) return;
    }
  } else if (n.operatorToken.kind === ts.SyntaxKind.PlusToken && traduce(n.right)) {
    const a = n.left;
    if (traduce(a) || (ts.isBinaryExpression(a) && a.operatorToken.kind === ts.SyntaxKind.PlusToken &&
        traduce(a.left) && frase(texto(a.right)))) marcar(n,traducciones,mensajeFrase,true);
  }
}

export function revisarManual(n,ruta,marcar) {
  if ((ts.isFunctionDeclaration(n) || ts.isVariableDeclaration(n)) &&
      n.name && ts.isIdentifier(n.name) && /^[A-Z]\w*Page$/.test(n.name.text) &&
      /^src\/(areas|modules)\/.+\/pages\/[^/]+\.tsx$/.test(ruta) &&
      (ts.isFunctionDeclaration(n) || (n.initializer && (ts.isArrowFunction(n.initializer) || ts.isFunctionExpression(n.initializer)))))
    marcar(n.name,"estructura-y-features","Revisá el contexto del Asistente, la identidad por canal, el permiso y la ayuda de la pantalla. Probá revocar el acceso, quitar la referencia y volver sin perder filtros ni borrador.",true);
  if (ts.isCatchClause(n)) captura(n,marcar);
  else if (ts.isFunctionDeclaration(n) || ts.isArrowFunction(n) || ts.isFunctionExpression(n)) componenteLocal(n,marcar);
  else if (ts.isBinaryExpression(n) || ts.isTemplateExpression(n)) concatenacion(n,marcar);
  else if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression)) {
    const fn = n.expression;
    if (fn.name.text === "catch" && escritura(fn.expression) && cuerpoVacio(n.arguments[0])) {
      // El argumento del pedido puede cambiar sin que se toque el manejo del fallo.
      if (!marcar(n.arguments[0],"errores",mensajeError,true,true))
        marcar(fn.name,"errores",mensajeError,true);
    }
    if (ts.isIdentifier(fn.expression) && fn.expression.text === "api" && /^(?:get|post|put|patch|delete)$/.test(fn.name.text) &&
        /^src\/(?:areas|modules\/[^/]+)\/personal\//.test(ruta)) pedidoPersonal(n,marcar);
  }
}

export function revisarTestId(n,marcar) {
  if (!ts.isCallExpression(n) || metodo(n.expression) !== "getByTestId") return;
  const uso = n.parent;
  const directo = ts.isPropertyAccessExpression(uso) && ts.isCallExpression(uso.parent) &&
    /^(?:click|focus|blur)$/.test(uso.name.text);
  const evento = ts.isCallExpression(uso) && uso.arguments[0] === n && ts.isPropertyAccessExpression(uso.expression) &&
    /^(?:fireEvent|user|userEvent)$/.test(uso.expression.expression.text) &&
    /^(?:click|dblClick|type|change|input|clear|selectOptions|upload|keyDown)$/.test(uso.expression.name.text);
  if (directo || evento)
    marcar(n,"tests","Si el control tiene rol y nombre accesibles, buscá por getByRole antes de usar getByTestId.",true);
}
