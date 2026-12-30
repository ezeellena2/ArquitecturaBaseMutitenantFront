import { posix } from "node:path";
import ts from "typescript";
import { revisarAtributos, revisarManual, revisarTestId } from "./revision.mjs";
import { esSoporteDePrueba, pantalla } from "./criterios.mjs";
import { revisarDirectivas, revisarSnapshot, revisarUso } from "./controles.mjs";

const tabs = new Set(["src/shared/ui/Page.tsx","src/shared/ui/SidePanel.tsx","src/modules/forms/components/catalog/ImportReview.tsx"]);
const textoDe = valor => ts.isJsxExpression(valor) ? valor.expression : valor;
const literal = n => n && ts.isStringLiteralLike(n) ? n.text : undefined;

function importar(ruta, n, marcar) {
  const origen = ruta.split("/");
  const nombre = literal(n);
  if (!nombre) return;
  if (!ruta.startsWith("src/shared/ui/") && /^(?:radix-ui|@radix-ui\/[^/]+|vaul|cmdk)$/.test(nombre))
    marcar(n,"pantallas-y-ui","Usá la pieza de shared/ui. Las primitivas se importan allí.");
  if (/^axios(?:\/|$)/.test(nombre)) marcar(n,"datos-y-api","Usá httpClient.");
  if (/^libphonenumber-js(?:\/|$)/.test(nombre) && !/^src\/shared\/(phone|format)\//.test(ruta))
    marcar(n,"telefonos","Usá PhoneField y PhoneText.");
  const destino = nombre.startsWith("@/") ? "src/"+nombre.slice(2) :
    nombre.startsWith(".") ? posix.join(posix.dirname(ruta),nombre) : "";
  if (!destino) return;
  if (/^src\/shared\/ui\/tabs(?:\.tsx?)?$/.test(destino) && !tabs.has(ruta))
    marcar(n,"pantallas-y-ui","Declarar las pestañas en Page centraliza su navegación.");
  const [,grupo,area,feature] = destino.split("/");
  if (grupo === "modules" && ruta !== "src/app/moduleComposition.ts" &&
      (origen[1] !== "modules" || origen[2] !== area))
    marcar(n,"estructura-y-features","Conectá los módulos por shared/modules y su registro.");
  if (grupo !== "areas") return;
  if (origen[1] === "modules" || (origen[1] === "areas" &&
      (area !== origen[2] || (feature && origen[3] && feature !== origen[3])))) {
    const personal = origen[1] === "areas" && (origen[2] === "personal" || area === "personal") && area !== origen[2];
    marcar(n,personal ? "personal" : "estructura-y-features","Mové lo común a shared para evitar un import entre áreas, features o módulos.");
  }
}

function jsx(ruta,n,marcar) {
  const tag = n.tagName.getText();
  const props = n.attributes.properties.filter(ts.isJsxAttribute);
  const prop = nombre => props.find(p=>p.name.getText() === nombre);
  const valor = p => p?.initializer && textoDe(p.initializer);
  if (["div","span"].includes(tag) && prop("onClick"))
    marcar(prop("onClick"),"accesibilidad","Usá un botón o enlace accesible por teclado.");
  revisarAtributos(tag,props,valor,marcar);
  const tipo = literal(valor(prop("type")));
  if (["input","Input"].includes(tag)) {
    if (tipo === "tel" && ruta !== "src/shared/ui/fields/PhoneField.tsx")
      marcar(prop("type"),"telefonos","Cargá el teléfono con PhoneField.");
    if (tipo === "date" && !ruta.startsWith("src/shared/ui/fields/"))
      marcar(prop("type"),"formularios","Usá el campo de fecha compartido.");
  }
}

function columnasEstaticas(n,ruta,marcar) {
  const atributo = ts.isJsxExpression(n.parent) && n.parent.parent;
  const enTabla = atributo && ts.isJsxAttribute(atributo) && atributo.name.text === "columns" &&
    atributo.parent.parent.tagName.getText() === "DataTable";
  if (!enTabla) {
    if (!/\/columns\.tsx?$/.test(ruta)) return;
    let p = n.parent;
    while (ts.isAsExpression(p) || ts.isSatisfiesExpression(p) || ts.isParenthesizedExpression(p)) p = p.parent;
    if (ts.isReturnStatement(p)) {
      while (p && !ts.isFunctionLike(p)) p = p.parent;
      if (!p || !/^create\w*Columns$/.test(p.name?.getText())) return;
    } else if (!ts.isVariableDeclaration(p) || !/columns$/i.test(p.name.getText())) return;
  }
  const items = n.elements;
  if (!items.every(i=>ts.isObjectLiteralExpression(i) &&
      i.properties.every(p=>ts.isPropertyAssignment(p) && !ts.isComputedPropertyName(p.name)))) return;
  const roles = items.map(i=>i.properties.find(p=>p.name.text === "mobile")?.initializer);
  if (roles.every(r=>!r || literal(r) !== undefined) && roles.filter(r=>literal(r)==="primary").length !== 1)
    marcar(n,"responsive",'Declarar exactamente una columna mobile: "primary" evita que falle DataTable.');
}

function componenteDeAtributo(n) {
  const atributo = ts.isJsxExpression(n.parent) ? n.parent.parent : n.parent;
  return ts.isJsxAttribute(atributo) ? atributo.parent.parent.tagName.getText() : "";
}

function listaDeReferencia(n,marcar) {
  const padre = n.parent;
  const nombre = ts.isVariableDeclaration(padre) || ts.isPropertyAssignment(padre)
    ? padre.name.getText() : componenteDeAtributo(n);
  if (!/(?:currenc|countries|country|cultures?|timezones?|taxidtypes?|monedas|paises|zonas)/i.test(nombre)) return;
  for (const item of n.elements) {
    const valor = ts.isObjectLiteralExpression(item)
      ? item.properties.find(p=>ts.isPropertyAssignment(p) && /^(?:code|value|id)$/.test(p.name.text))?.initializer
      : item;
    if (/^(?:[A-Z]{2,3}(?:-[A-Z]{2,5})?|[a-z]{2}-[A-Z]{2}|[A-Za-z]+\/[A-Za-z_/]+)$/.test(literal(valor) ?? "") &&
        marcar(valor,"formatos","Revisá si la lista de opciones debe venir de shared/referenceData.",true)) return;
  }
}

function tokenEnUrl(n) {
  if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.PlusToken)
    return tokenEnUrl(n.left) || tokenEnUrl(n.right);
  const partes = ts.isTemplateExpression(n) ? [n.head,...n.templateSpans.map(s=>s.literal)] : [n];
  return partes.some(p=>(ts.isStringLiteralLike(p) || ts.isTemplateLiteralToken(p)) &&
    /[?&](?:access_?token|token|id_token|refresh_token)=/i.test(p.text));
}

function tieneApertura(n) {
  for (let p=n.parent; p; p=p.parent) {
    if (ts.isFunctionLike(p))
      return p.parameters.some(arg=>/\b(?:open|isOpen)\b/.test(arg.name.getText())) ||
        p.body?.statements?.some(s=>ts.isVariableStatement(s) &&
          s.declarationList.declarations.some(d=>/\b(?:open|isOpen|\w+Open)\b/.test(d.name.getText())));
  }
  return false;
}

function llamada(n,ruta,marcar) {
  const expresion = n.expression;
  const nombre = expresion.getText().replace(/\s/g,"");
  const api = ruta.startsWith("src/shared/api/");
  if (!api && /^(?:(?:window|globalThis)\.)?fetch$/.test(nombre))
    marcar(expresion,"datos-y-api","Llamá a la API con httpClient.");
  if (/\.roles\??\.includes$/.test(nombre) && /^(?:user|me|session|currentUser)\??\./.test(nombre))
    marcar(expresion,"accesos-y-permisos","Consultá el permiso efectivo con usePermissions.");
  if (nombre === "useInfiniteQuery" && ruta !== "src/shared/hooks/useCursorList.ts")
    marcar(expresion,"paginado-y-listados","Canalizá el cursor por useCursorList.");
  if (nombre === "useResourceOptions" && (!n.arguments[1] || n.arguments[1].kind === ts.SyntaxKind.TrueKeyword ||
      n.arguments[1].getText() === "undefined") && tieneApertura(n))
    marcar(n,"paginado-y-listados","Si el selector sigue montado al cerrar, condicioná la consulta a su apertura.",true);
  if (!ruta.startsWith("src/shared/time/") && (/^Date\.(now|parse)$/.test(nombre) ||
      (!ruta.startsWith("src/shared/format/") && /\.(toFixed|toLocaleDateString|toLocaleString)$/.test(nombre))))
    marcar(expresion,"formatos","Usá shared/time para el reloj y shared/format para la presentación.");
}

function hayAxe(arbol) {
  let analiza = false, exige = false;
  function recorrer(n) {
    if (ts.isCallExpression(n)) {
      if (/^(?:it|test|describe|suite)\.skip$/.test(n.expression.getText())) return;
      if (ts.isIdentifier(n.expression) && n.expression.text === "axe") analiza = true;
      if (ts.isPropertyAccessExpression(n.expression) && n.expression.name.text === "toHaveNoViolations") exige = true;
    }
    if (!analiza || !exige) ts.forEachChild(n,recorrer);
  }
  recorrer(arbol);
  return analiza && exige;
}

function revisarRecorrido(n,marcar) {
  if (!ts.isCallExpression(n) || !ts.isPropertyAccessExpression(n.expression)) return;
  const metodo = n.expression.name.text;
  if (metodo === "fulfill") {
    const opciones = n.arguments[0];
    if (opciones && ts.isObjectLiteralExpression(opciones)) {
      const props = opciones.properties;
      // Pasar la respuesta real demorada y simular la vista HTML de Meta son usos válidos.
      if (props.length === 1 && props[0].name?.text === "response") return;
      if (props.some(p=>ts.isPropertyAssignment(p) && p.name.text === "contentType" &&
          /^text\/html\b/i.test(literal(p.initializer))) && !props.some(p=>p.name?.text === "json")) return;
    }
  } else if (metodo !== "routeFromHAR") return;
  marcar(n,"tests","Verificá que la API responda de verdad en el recorrido. Reservá las simulaciones para proveedores externos.",true);
}

// El teardown compartido desmonta Sonner una sola vez. Un segundo cierre deja otra salida en curso.
function revisarCierreDeAvisos(n, marcar) {
  if (!ts.isCallExpression(n) || n.expression.getText() !== "afterEach") return;
  const callback = n.arguments[0];
  if (!callback) return;
  function visitarCierre(node) {
    const fn = ts.isCallExpression(node) ? node.expression : node === callback ? node : null;
    if (fn && /^(?:dismissToast|toast\.dismiss)$/.test(fn.getText()))
      marcar(node,"tests","Dejá el cierre de los avisos a resetBetweenTests. Cerrarlos otra vez en afterEach duplica el temporizador de Sonner.");
    ts.forEachChild(node,visitarCierre);
  }
  visitarCierre(callback);
}

export function revisarFuente({ruta,texto,antes,lineas,retiro,retiros,retirosPrimary,nuevo},salida,copias) {
  const recorrido = ruta.startsWith("scripts/");
  const test = /\.(test|spec)\.tsx?$/.test(ruta);
  if (!recorrido && !test && esSoporteDePrueba(ruta,texto)) return;
  const parsear = codigo => ts.createSourceFile(ruta,codigo,ts.ScriptTarget.Latest,true);
  const fuente = parsear(texto);
  const linea = pos => fuente.getLineAndCharacterOfPosition(pos).line+1;
  function marcar(n,tema,real,aviso=false,incluirBajas=false) {
    const inicio = linea(n.getStart(fuente)), fin = linea(n.end-1);
    for (let i=inicio; i<=fin; i++) {
      if (!lineas || lineas.has(i) || (incluirBajas && i>inicio && retiros?.has(i)) ||
          (tema === "responsive" && retirosPrimary?.has(i))) {
        salida.push({ruta,linea:i,tema,real,aviso});
        return true;
      }
    }
  }
  if (!recorrido) revisarDirectivas(fuente,marcar);
  if (pantalla.test(ruta) && !hayAxe(fuente) && (nuevo || !antes || hayAxe(parsear(antes))))
    salida.push({ruta,linea:Math.min(retiro ?? 1, Math.max(1, fuente.getLineStarts().length)),tema:"accesibilidad",
      real:"Ejecutá axe en la pantalla cargada y comprobá toHaveNoViolations().", aviso:false});

  function visitar(n) {
    if (!recorrido && ts.isAsExpression(n) && n.type.kind === ts.SyntaxKind.AnyKeyword)
      marcar(n.type,"estructura-y-features","Reemplazá as any por el tipo del contrato o estrechá el tipo.");
    if (!recorrido && !test) {
      revisarUso(n,ruta,marcar);
      revisarManual(n,ruta,marcar);
    }
    if (recorrido) revisarRecorrido(n,marcar);
    else if (test) {
      revisarCierreDeAvisos(n,marcar);
      revisarSnapshot(n,marcar);
      revisarTestId(n,marcar);
      if (ts.isPropertyAccessExpression(n) && /^(it|test|describe|suite)(\.(concurrent|sequential))?\.(only|skip)$/.test(n.getText()))
        marcar(n,"tests","Quitá la selección exclusiva o la omisión incondicional de la prueba.");
      if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === "setTimeout" &&
          n.arguments[1] && ts.isNumericLiteral(n.arguments[1]))
        marcar(n.expression,"tests","Si la prueba depende del tiempo, usá un reloj controlado o esperá una señal.",true);
    } else if (ts.isImportDeclaration(n) || ts.isExportDeclaration(n)) {
      if (n.moduleSpecifier) importar(ruta,n.moduleSpecifier,marcar);
    } else if (ts.isCallExpression(n)) {
      if (n.expression.kind === ts.SyntaxKind.ImportKeyword && n.arguments.length) importar(ruta,n.arguments[0],marcar);
      else llamada(n,ruta,marcar);
    } else if (ts.isArrayLiteralExpression(n)) {
      listaDeReferencia(n,marcar);
      columnasEstaticas(n,ruta,marcar);
    }
    else if (ts.isNewExpression(n) && /^(?:(?:window|globalThis)\.)?EventSource$/.test(n.expression.getText()) &&
        n.arguments?.length && tokenEnUrl(n.arguments[0]))
      marcar(n.arguments[0],"datos-y-api","Quitá el token de la URL. Usá el transporte autenticado compartido.");
    else if ((ts.isStringLiteralLike(n) || ts.isJsxText(n)) && /\p{Regional_Indicator}{2}/u.test(n.text) &&
        (/phone|countryflag/i.test(ruta) || /phone|countryflag/i.test(componenteDeAtributo(n))))
      marcar(n,"telefonos","Usá CountryFlag con el código de país para mostrar una bandera accesible.");
    else if (ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) jsx(ruta,n,marcar);
    else if (ts.isJsxText(n) && /\p{L}{2}/u.test(n.text))
      marcar(n,"textos-y-traducciones","Usá una clave de i18n para el texto visible.");
    else if (ts.isNewExpression(n) && n.expression.getText()==="ApiError" && !ruta.startsWith("src/shared/api/"))
      marcar(n.expression,"errores","Usá ApiError.client para errores propios del cliente.");
    else if (ts.isNewExpression(n) && n.expression.getText()==="Date" && !/^src\/shared\/(time|format)\//.test(ruta))
      marcar(n.expression,"formatos","Usá shared/format o shared/time.");
    else if (ts.isPropertyAssignment(n) && n.name.text === "refetchInterval" &&
        (ts.isNumericLiteral(n.initializer) || ts.isArrowFunction(n.initializer) || ts.isFunctionExpression(n.initializer)))
      marcar(n.name,"datos-y-api","Usá las señales del servidor para refrescar los datos.");
    else if (ts.isIdentifier(n) && n.text === "localStorage" && !/^src\/shared\/(?:lib\/|hooks\/safeStorage\.ts$)/.test(ruta))
      marcar(n,"datos-y-api","Usá la pieza compartida de almacenamiento y mantené los tokens en memoria.");
    ts.forEachChild(n,visitar);
  }
  visitar(fuente);
  if (!test && !recorrido) copias(fuente,lineas,salida);
}
