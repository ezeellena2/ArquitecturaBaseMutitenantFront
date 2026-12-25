// Controles visuales de una captura: palabra partida, cosas encimadas, texto cortado, fuera de su caja o ilegible y pantalla de error.
// La página solo mide (`readLayout`). Qué es un aviso lo deciden las funciones puras, que se prueban sin navegador.
import { readFileSync, readdirSync } from "node:fs";
import { sideScroll } from "../capturar-etapa.mjs";

const link = /@|:\/\/|^www\.|^…|•/i;
const domain = /^[\p{L}\d-]+(\.[\p{L}\d-]+)*\.\p{L}{2,}$/iu;
const bare = word => word.replace(/^[^\p{L}\d]+|[^\p{L}\d%]+$/gu, "");

/// Correos, enlaces, dominios, claves tapadas y códigos (letras con números o guion bajo): pueden partirse en cualquier lugar.
export function isToken(word) {
  const text = bare(word);
  return link.test(word) || domain.test(text) || /_/.test(text) || (/\p{L}/u.test(text) && /\d/.test(text));
}

/// Una palabra en varios renglones es un aviso si entraba entera en su contenedor o si se partió sin guion.
export function isBrokenWord({ word, whole = word, lines, width, container, hyphens }) {
  if (lines < 2 || isToken(whole)) return false;
  if (width <= container) return true;
  const letters = /^[\p{L}\p{M}'’\u00AD]+$/u.test(bare(word));
  return letters && !hyphens && !word.includes("\u00AD");
}

const shared = (a, b) => ({
  width: Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x),
  height: Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y),
});

/// Lo que se dibuja de un renglón. Su rectángulo trae además el aire de arriba y de abajo de las letras, que puede pisar sin que se vea.
const ink = rect => ({ ...rect, y: rect.y + rect.height * 0.2, height: rect.height * 0.6 });

/// Textos que pisan un botón, un enlace o un campo. `owners` son los controles que contienen al texto y `layer` la capa donde está
/// dibujado: lo que flota fijo sobre el contenido no cuenta. Un enlace transparente que cubre toda la fila, tampoco.
export function findOverlaps(texts, controls) {
  const found = [];
  for (const text of texts) {
    for (const control of controls) {
      if (text.owners.includes(control.id) || text.layer !== control.layer) continue;
      const { width, height } = shared(text.rect, control.rect);
      if (width <= 2) continue;
      // Un control con fondo o borde tapa lo que toca. Uno transparente solo molesta si comparte el renglón.
      if (control.solid ? shared(ink(text.rect), control.rect).height < 2 : height < Math.min(text.rect.height, control.rect.height) / 2) continue;
      // El prefijo o la unidad que un campo dibuja adentro no lo pisa.
      if (control.field && width >= text.rect.width - 1 && height >= text.rect.height - 1) continue;
      if (control.clear && width >= text.rect.width - 1) continue;
      found.push({ text: text.text, name: control.name, pixels: Math.round(width), rect: text.rect });
      break;
    }
  }
  return found;
}

/// Un texto dibujado encima de otro. `node` distingue un texto de sus propios renglones.
export function findTextOverlaps(texts) {
  const found = [];
  for (const [index, text] of texts.entries()) {
    const other = texts.slice(index + 1).find(t => {
      if (t.node === text.node || t.layer !== text.layer) return false;
      const { width, height } = shared(text.rect, t.rect);
      // Dos renglones seguidos comparten hasta una quinta parte del alto: es aire.
      return width > 2 && height > Math.min(text.rect.height, t.rect.height) * 0.3;
    });
    if (other) found.push({ text: text.text, name: other.text, pixels: Math.round(shared(text.rect, other.rect).width), rect: text.rect });
  }
  return found;
}

/// Un botón o un campo encima de otro. `inside` son los controles que lo contienen. No cuenta el que va adentro de uno mucho más grande,
/// como la lupa de un buscador o el menú de una fila que se abre entera, ni el que cuelga a propósito del borde de su panel (`hanging`).
export function findControlOverlaps(controls) {
  const found = [], area = ({ rect }) => rect.width * rect.height;
  for (const [index, one] of controls.entries()) {
    const other = controls.slice(index + 1).find(two => {
      if (one.id === two.id || one.hanging || two.hanging || one.layer !== two.layer || one.inside.includes(two.id) || two.inside.includes(one.id)) return false;
      const { width, height } = shared(one.rect, two.rect);
      if (width <= 4 || height <= 4) return false;
      const [small, large] = [area(one), area(two)].toSorted((a, b) => a - b);
      return !(width * height >= small * 0.9 && large > small * 2);
    });
    if (other) found.push({ text: one.name, name: other.name, rect: one.rect });
  }
  return found;
}

const channel = value => { const c = value / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const light = ([r, g, b]) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
export function contrast(one, two) {
  const [dark, bright] = [light(one), light(two)].toSorted((a, b) => a - b);
  return (bright + 0.05) / (dark + 0.05);
}

/// Corre en la página. Mide solo lo visible y, con un diálogo abierto, solo el diálogo de arriba.
function readLayout() {
  const dialogs = [...document.querySelectorAll('[role="dialog"],[role="alertdialog"]')].filter(e => e.checkVisibility());
  const root = dialogs.at(-1) ?? document.body;
  const controlSelector = 'button,a[href],[role="button"],[role="link"],[role="menuitem"],input:not([type="hidden"],[type="checkbox"],[type="radio"],[type="file"]),textarea';
  const box = r => ({ x: r.left, y: r.top, width: r.width, height: r.height });
  const styles = new Map();
  const pen = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const colors = new Map();
  /// Un color de CSS, en cualquier formato, como [r, g, b, opacidad].
  function rgba(css) {
    if (!colors.has(css)) {
      pen.clearRect(0, 0, 1, 1);
      pen.fillStyle = css;
      pen.fillRect(0, 0, 1, 1);
      const [red, green, blue, alpha] = pen.getImageData(0, 0, 1, 1).data;
      colors.set(css, [red, green, blue, alpha / 255]);
    }
    return colors.get(css);
  }
  const painted = style => rgba(style.backgroundColor)[3] > 0.05 || style.backgroundImage !== "none";
  const bordered = style => ["Left", "Right"].every(side => parseFloat(style[`border${side}Width`]) > 0 && rgba(style[`border${side}Color`])[3] > 0.05);
  const styleOf = e => { if (!styles.has(e)) styles.set(e, getComputedStyle(e)); return styles.get(e); };
  // La captura muestra la pantalla entera, sin desplazar: ahí una barra `sticky` está en su lugar y no debería tapar nada.
  const layers = [document.body];
  function layerOf(element) {
    for (let e = element; e && e !== document.body; e = e.parentElement) {
      if (styleOf(e).position === "fixed") {
        if (!layers.includes(e)) layers.push(e);
        return layers.indexOf(e);
      }
    }
    return 0;
  }
  /// El fondo que tiene detrás un texto, o nada si es una imagen o un degradado.
  function backgroundOf(element) {
    const sheets = [];
    for (let e = element; e; e = e.parentElement) {
      const style = styleOf(e);
      if (style.backgroundImage !== "none") return null;
      const color = rgba(style.backgroundColor);
      if (color[3] > 0) sheets.push(color);
      if (color[3] > 0.99) break;
    }
    return sheets.reduceRight((under, [r, g, b, alpha]) => [r, g, b].map((c, i) => c * alpha + under[i] * (1 - alpha)), [255, 255, 255]);
  }
  /// La caja con fondo o borde donde está escrito un texto. Lo que se ubica a propósito en otro lugar no tiene que entrar en ella.
  function cardOf(element) {
    for (let e = element; e && e !== document.body; e = e.parentElement) {
      const style = styleOf(e);
      if (style.display !== "inline" && (painted(style) || bordered(style))) return e.getBoundingClientRect();
      if (["absolute", "fixed"].includes(style.position)) return null;
    }
    return null;
  }
  /// Lo que queda a la vista después de los recortes de sus contenedores, y quién lo cortó a lo ancho y a lo alto.
  function clip(element, rect) {
    let left = rect.left, right = rect.right, top = rect.top, bottom = rect.bottom, by = null, byHeight = null;
    for (let e = element; e && e !== document.body; e = e.parentElement) {
      const style = styleOf(e);
      if (style.overflowX !== "visible" || style.overflowY !== "visible") {
        const r = e.getBoundingClientRect();
        if (r.left > left + 2 || r.right < right - 2) {
          by ??= style.textOverflow === "ellipsis" || style.webkitLineClamp !== "none" ? "puntos" : ["auto", "scroll"].includes(style.overflowX) ? "desplaza" : "corta";
        }
        if (r.top > top + 2 || r.bottom < bottom - 2) {
          byHeight ??= style.webkitLineClamp !== "none" ? "puntos" : ["auto", "scroll"].includes(style.overflowY) ? "desplaza" : style.overflowY === "visible" ? null : "corta";
        }
        left = Math.max(left, r.left); right = Math.min(right, r.right);
        top = Math.max(top, r.top); bottom = Math.min(bottom, r.bottom);
      }
      if (style.position === "fixed") break;
    }
    return { rect: { x: left, y: top, width: right - left, height: bottom - top }, by, byHeight };
  }
  const visible = e => e.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const controlElements = [...root.querySelectorAll(controlSelector)].filter(visible);
  const controls = [];
  for (const [id, element] of controlElements.entries()) {
    const style = styleOf(element);
    const inside = controlElements.flatMap((c, other) => c !== element && c.contains(element) ? [other] : []);
    const own = element.getBoundingClientRect(), panel = element.offsetParent?.getBoundingClientRect();
    const hanging = style.position === "absolute" && Boolean(panel) && (own.left < panel.left - 2 || own.right > panel.right + 2);
    // Un enlace adentro de un párrafo ocupa un rectángulo por renglón, no el que encierra a todos.
    const rects = style.display === "inline" ? [...element.getClientRects()] : [element.getBoundingClientRect()];
    for (const each of rects) {
      const { rect } = clip(element, each);
      if (rect.width < 2 || rect.height < 2) continue;
      controls.push({ id, rect, inside, hanging, solid: painted(style) || bordered(style), field: /^(input|textarea)$/.test(element.localName), layer: layerOf(element), clear: !element.textContent.trim() && /, 0\)|transparent/.test(style.backgroundColor),
      name: (element.getAttribute("aria-label") || element.labels?.[0]?.textContent || element.textContent).trim().replace(/\s+/g, " ").slice(0, 60) });
    }
  }
  const texts = [], words = [];
  let nodes = 0;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const element = node.parentElement;
    if (!node.data.trim() || element.closest("svg,script,style,noscript,select,textarea") || !visible(element)) continue;
    const own = element.getBoundingClientRect();
    if (own.width <= 1 && own.height <= 1) continue;
    range.selectNodeContents(node);
    const owners = controlElements.flatMap((c, id) => c.contains(element) || element.contains(c) ? [id] : []);
    const layer = layerOf(element), background = backgroundOf(element), card = cardOf(element), id = nodes++;
    const [r, g, b, alpha] = rgba(styleOf(element).color);
    const color = background && [r, g, b].map((c, i) => c * alpha + background[i] * (1 - alpha));
    for (const line of range.getClientRects()) {
      if (line.width < 1) continue;
      const { rect, by, byHeight } = clip(element, line);
      if (rect.height < 2 || rect.width < 1) continue;
      texts.push({ text: node.data.trim().replace(/\s+/g, " ").slice(0, 80), node: id, rect, owners, layer, by, lost: Math.round(line.width - rect.width),
        // Arriba y abajo de las letras hay aire: solo importa lo que se pierde de la letra.
        byHeight, lostHeight: Math.round(Math.max(0, rect.y - line.top - line.height * 0.2) + Math.max(0, line.bottom - line.height * 0.2 - rect.y - rect.height)),
        outside: card ? Math.round(Math.max(card.left - rect.x, rect.x + rect.width - card.right, card.top - rect.y - rect.height * 0.2, rect.y + rect.height * 0.8 - card.bottom)) : 0,
        color, background });
    }
    // Un guion, una barra o una raya separan palabras: ahí el renglón corta bien.
    const pieces = [...node.data.matchAll(/\S+/g)].flatMap(({ 0: whole, index }) => [...whole.matchAll(/[^\u200B/–—-]+[/–—-]*/g)].map(piece => ({ whole, word: piece[0], index: index + piece.index })));
    for (const { whole, word, index } of pieces) {
      range.setStart(node, index);
      range.setEnd(node, index + word.length);
      const rects = [...range.getClientRects()].filter(r => r.width > 0);
      if (rects.length < 2) continue;
      const lines = new Set(rects.map(r => Math.round(r.top))).size;
      if (lines < 2) continue;
      let block = element;
      while (/^(inline|contents)$/.test(styleOf(block).display)) block = block.parentElement;
      const style = styleOf(block);
      const all = range.getBoundingClientRect();
      const { rect } = clip(element, all);
      if (rect.width < 2 || rect.height < 2) continue;
      // Un renglón de 11 px y otro de 13 no parten nada: tienen que estar uno debajo del otro.
      if (Math.max(...rects.map(r => r.top)) < Math.min(...rects.map(r => r.bottom)) - 2) continue;
      // La app corta los correos con <wbr>: el pedazo se reconoce mirando el texto entero de su elemento.
      const token = element.textContent.match(/\S+/g).find(t => t.includes(whole)) ?? whole;
      words.push({ whole: token, word, lines, width: rects.reduce((sum, r) => sum + r.width, 0), rect: box(all), hyphens: styleOf(element).hyphens === "auto",
        container: block.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) });
    }
  }
  const fields = [...root.querySelectorAll("input[placeholder],textarea")].filter(e => visible(e) && (e.localName === "textarea" || !e.value)).map(e => {
    const style = styleOf(e);
    pen.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    return { text: e.placeholder || e.getAttribute("aria-label") || e.labels?.[0]?.textContent.trim() || "", multiline: e.localName === "textarea", width: pen.measureText(e.placeholder).width, rect: box(e.getBoundingClientRect()),
      container: e.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) };
  });
  const tables = [...root.querySelectorAll('table,[role="table"],[role="grid"]')].filter(visible).flatMap(table => {
    for (let e = table.parentElement; e && e !== document.body; e = e.parentElement) {
      if (styleOf(e).overflowX !== "visible") return e.scrollWidth > e.clientWidth + 1 ? [{ width: e.scrollWidth, container: e.clientWidth, rect: box(e.getBoundingClientRect()) }] : [];
    }
    return [];
  });
  // Una fila de pestañas se desplaza a propósito. La página, el contenido y los diálogos los mide `sideScroll`.
  const boxes = [...root.querySelectorAll("*")].filter(e => e.scrollWidth > e.clientWidth + 1 && ["auto", "scroll"].includes(styleOf(e).overflowX) && visible(e)
    && !e.matches('main,textarea,[role="dialog"],[role="alertdialog"],[role="tablist"]') && !e.querySelector('table,[role="table"],[role="grid"],[role="tablist"]'))
    .map(e => ({ text: e.textContent.trim().replace(/\s+/g, " ").slice(0, 60), width: e.scrollWidth, container: e.clientWidth, rect: box(e.getBoundingClientRect()) }));
  return { texts, words, controls, fields, tables, boxes, written: root.innerText.trim().length, headings: [...document.querySelectorAll("h1,h2")].filter(e => e.checkVisibility()).map(e => e.textContent.trim()) };
}

// Con menos lugar que este no se puede escribir un mensaje.
const narrowest = 90;

/// Lo que quedó cortado o fuera de su lugar: una tabla o una caja más ancha que su lugar, un campo donde no se puede leer o escribir y un
/// texto sin puntos suspensivos.
export function findCuts({ tables, boxes = [], fields, texts }) {
  return [
    ...tables.map(t => ({ text: "tabla", detail: `La tabla mide ${t.width} px en ${t.container}`, rect: t.rect })),
    ...boxes.map(b => ({ text: b.text, detail: `«${b.text}» se desplaza de costado: mide ${b.width} px en ${b.container}`, rect: b.rect })),
    ...fields.filter(f => f.multiline && f.container < narrowest).map(f => ({ text: f.text, detail: `El campo «${f.text}» quedó de ${Math.round(f.container)} px: no se puede escribir`, rect: f.rect })),
    ...fields.filter(f => !f.multiline && f.width > f.container + 1).map(f => ({ text: f.text, detail: `El campo muestra cortado «${f.text}»`, rect: f.rect })),
    ...texts.filter(t => t.by === "corta" && t.lost > 2).map(t => ({ text: t.text, detail: `Se corta «${t.text}» (${t.lost} px)`, rect: t.rect })),
    ...texts.filter(t => t.byHeight === "corta" && t.lostHeight > 2).map(t => ({ text: t.text, detail: `Se corta de alto «${t.text}» (${t.lostHeight} px)`, rect: t.rect })),
    ...texts.filter(t => t.outside > 2).map(t => ({ text: t.text, detail: `«${t.text}» se sale ${t.outside} px de su caja`, rect: t.rect })),
  ];
}

/// Un texto que no se distingue de su fondo.
export const findUnreadable = texts => texts.filter(t => t.color && t.background && contrast(t.color, t.background) < 1.5);

const errorTitles = ["es", "en"].flatMap(language => {
  const errors = JSON.parse(readFileSync(new URL(`../../src/locales/${language}/errors.json`, import.meta.url), "utf8"));
  return [errors.loadFailed, errors.errorPage.notFound.title, errors.errorPage.forbidden.title];
});
export const isErrorScreen = headings => headings.find(title => errorTitles.includes(title));

// Un texto de la app con su dato sin completar, como «{{name}}». Los de una plantilla de WhatsApp son números.
const rawText = /\{\{\s*[a-z]/i;

/// Todos los textos de la app en un idioma, por archivo y clave.
export const resources = language => {
  const folders = ["../../src/locales/" + language, ...["assistant", "forms", "integrations", "whatsapp"].map(m => `../../src/modules/${m}/locales/${language}`)];
  const texts = new Map();
  const visit = (value, path) => {
    if (typeof value === "string") texts.set(path, value);
    else for (const [key, child] of Object.entries(value)) visit(child, path + "/" + key);
  };
  for (const folder of folders) {
    const url = new URL(folder + "/", import.meta.url);
    for (const file of readdirSync(url).filter(f => f.endsWith(".json"))) visit(JSON.parse(readFileSync(new URL(file, url), "utf8")), folder.replace(/\/(es|en)$/, "") + "/" + file);
  }
  return texts;
};
const all = ["es", "en"].flatMap(language => [...resources(language)]);
// Un texto con un dato en el medio, como «since <date/>», se dibuja en pedazos.
const written = new Set(all.flatMap(([, text]) => text.split(/<[^>]+>|\{\{[^}]+\}\}/).map(piece => piece.trim())));
const keys = new Set(all.flatMap(([key]) => { const path = key.split(".json/")[1].split("/"); return [path.at(-1), path.join(".")]; }).filter(key => !written.has(key) && /^[a-z]{4}/.test(key)));
/// Una clave de los textos que quedó a la vista en lugar de su traducción, como «library» por «Biblioteca».
export const isRawKey = text => keys.has(text.replace(/^[\w-]+:/, ""));

/// Los avisos de una pantalla abierta, cada uno con el lugar de la captura donde está.
export async function visualFindings(page, { showsError = false } = {}) {
  const layout = await page.evaluate(readLayout);
  const findings = [];
  const sideways = await sideScroll(page);
  if (sideways) findings.push({ control: "desplazamiento", text: sideways.replace(/ mide .*/, ""), detail: sideways[0].toUpperCase() + sideways.slice(1) });
  for (const w of layout.words.filter(isBrokenWord)) findings.push({ control: "palabra", text: w.word, detail: `«${w.word}» quedó en ${w.lines} renglones`, rect: w.rect });
  for (const o of findOverlaps(layout.texts, layout.controls)) findings.push({ control: "superposicion", text: o.text, detail: `«${o.text}» pisa ${o.pixels} px de ${o.name ? `«${o.name}»` : "otro control"}`, rect: o.rect });
  for (const o of findTextOverlaps(layout.texts)) findings.push({ control: "superposicion", text: o.text, detail: `«${o.text}» y «${o.name}» están uno encima del otro (${o.pixels} px)`, rect: o.rect });
  for (const o of findControlOverlaps(layout.controls)) findings.push({ control: "superposicion", text: o.text, detail: `${o.text ? `«${o.text}»` : "Un control"} está encima de ${o.name ? `«${o.name}»` : "otro control"}`, rect: o.rect });
  for (const t of findUnreadable(layout.texts)) findings.push({ control: "ilegible", text: t.text, detail: `«${t.text}» casi no se distingue del fondo`, rect: t.rect });
  for (const c of findCuts(layout)) findings.push({ control: "recorte", ...c });
  for (const t of layout.texts.filter(t => rawText.test(t.text))) findings.push({ control: "error", text: t.text, detail: `Falta completar un dato en «${t.text}»`, rect: t.rect });
  for (const t of layout.texts.filter(t => isRawKey(t.text))) findings.push({ control: "error", text: t.text, detail: `Falta la traducción de «${t.text}»`, rect: t.rect });
  const failed = !showsError && isErrorScreen(layout.headings);
  if (layout.written < 15) findings.push({ control: "error", text: "vacía", detail: "La pantalla quedó vacía" });
  if (failed) findings.push({ control: "error", text: failed, detail: `La app muestra «${failed}»` });
  return findings;
}
