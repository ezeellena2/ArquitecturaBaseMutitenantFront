import { readFileSync, readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { compile } from "tailwindcss";
import { brands } from "./shared/lib/brand";
import palette from "./shared/brand/palette.json";
import { describe, expect, it } from "vitest";

const srcDir = import.meta.dirname;
// Una clonación con `core.autocrlf=true` trae los archivos con CRLF: se leen con LF para cortarlos por renglones.
const readText = (file: string) => readFileSync(file, "utf8").replace(/\r\n/g, "\n");
const css = readText(path.join(srcDir, "index.css"));
const theme = readText(path.resolve(srcDir, "../docs/architecture/tema.md"));

function token(name: string, palette = css): string {
  const value = new RegExp(`^\\s*${name}:\\s*([^;]+);`, "m").exec(palette)?.[1].trim();
  if (!value) throw new Error(`Falta el token ${name}`);
  const alias = /^var\((--[a-z0-9-]+)\)$/.exec(value);
  return alias ? token(alias[1], palette) : value;
}

function luminance(name: string, palette: string): number {
  const hex = /^#([\da-f]{3}|[\da-f]{6})$/i.exec(token(name, palette))?.[1];
  if (hex) {
    const digits = hex.length === 3 ? [...hex].map((digit) => digit + digit) : hex.match(/../g)!;
    const [red, green, blue] = digits.map((pair) => {
      const channel = parseInt(pair, 16) / 255;
      return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  }
  const match = /^oklch\(([\d.]+) ([\d.]+) ([\d.]+)\)$/.exec(token(name, palette));
  if (!match) throw new Error(`${name} debe ser un color OKLCH opaco`);
  const [, lightness, chroma, hue] = match;
  const radians = Number(hue) * Math.PI / 180;
  const a = Number(chroma) * Math.cos(radians);
  const b = Number(chroma) * Math.sin(radians);
  const l = (Number(lightness) + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (Number(lightness) - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (Number(lightness) - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const clamp = (value: number) => Math.max(0, Math.min(1, value));
  const red = clamp(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s);
  const green = clamp(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s);
  const blue = clamp(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s);
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(first: string, second: string, palette = css): number {
  const values = [luminance(first, palette), luminance(second, palette)].sort((left, right) => right - left);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

/** Los colores que ve un elemento: cada variable de su regla se resuelve con lo que hereda, como en el navegador. */
function inherit(rule: string, parent: string): string {
  const own = [...rule.matchAll(/(--[a-z][a-z0-9-]*):/g)].map(([, name]) => `${name}: ${token(name, `${rule}\n${parent}`)};`);
  return `${own.join("\n")}\n${parent}`;
}

function filesIn(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(dir, entry.name);
    return entry.isDirectory() ? filesIn(file) : [file];
  });
}

// Las utilidades de Tailwind que pintan: el fondo, la letra, los bordes, los anillos, el SVG, el contorno, el subrayado,
// los degradés, la casilla, el cursor y las divisiones.
const colorUtility = "(?:bg|text|border(?:-[xytrblse])?|ring(?:-offset)?|fill|stroke|outline|decoration|from|via|to|accent|caret|divide(?:-[xy])?)";

// Los colores del tema: cada token que nombra tema.md, declarado en index.css y que da un color. Los alias de shadcn
// (`--primary-foreground`) quedan para las clases de shadcn (`text-primary-foreground`), no para nombrarlos a mano.
const themeColors = new Set([...theme.matchAll(/`(--[a-z][a-z0-9-]*)`/g)].map((match) => match[1]).filter((name) => {
  try {
    return /^(?:#|oklch\(|rgba?\(|hsla?\()/.test(token(name));
  } catch {
    return false;
  }
}));

// Los colores con nombre de CSS. `transparent` y `currentColor` no son un color: dejan ver o heredan el del tema.
const namedColors = new Set(`aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown
  burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray
  darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue
  darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite
  forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory
  khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen
  lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime
  limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue
  mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive
  olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum
  powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue
  slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow
  yellowgreen`.split(/\s+/));

function namedColorsIn(value: string): string[] {
  return value.toLowerCase().split(/[^a-z]+/).filter((word) => namedColors.has(word));
}

/** Lo que pinta fuera del tema en un componente (`tsx`) o en una hoja de estilos aparte (`css`). */
function colorViolations(source: string, kind: "tsx" | "css" = "tsx"): string[] {
  const found: string[] = [];
  if (kind === "css") {
    for (const match of source.matchAll(/(?:^|[;{\s])((?:[a-z-]*-)?(?:color|background|border|outline|fill|stroke|shadow|decoration)(?:-[a-z-]+)?)\s*:\s*([^;}]+)/g)) {
      for (const name of namedColorsIn(match[2])) found.push(`${match[1]}: ${name}: va un token de tema.md`);
    }
    return found;
  }
  // `bg-[…]` y `bg-(--…)`, con su variante (`hover:`) o sin ella. Un tipo explícito que no es un color (`length:`) o un
  // valor que empieza con un número (`border-[1.5px]`, `text-[0.8125rem]`) no pinta.
  const arbitrary = new RegExp(`(?<![\\w-])${colorUtility}-(?:\\[([^\\]\\s"'\`]+)\\]|\\(([^)\\s"'\`]+)\\))`, "g");
  for (const match of source.matchAll(arbitrary)) {
    const value = (match[1] ?? `var(${match[2]})`).replace(/^color:/, "").replace(/^var\(color:/, "var(");
    if (/^[a-z-]+:/.test(value) || /^-?[\d.]/.test(value)) continue;
    for (const variable of value.matchAll(/var\((--[a-z0-9-]+)/g)) {
      if (!themeColors.has(variable[1])) found.push(`${match[0]}: ${variable[1]} no es un color de tema.md`);
    }
    for (const name of namedColorsIn(value.replace(/var\([^)]*\)/g, ""))) found.push(`${match[0]}: ${name}: va un token de tema.md`);
  }
  // Un estilo en línea o un objeto que pinta (`color: "red"`) y un atributo de SVG (`fill="white"`).
  const styleProperty = /\b(color|background(?:Color)?|border(?:Top|Right|Bottom|Left|Block|Inline)?(?:Color)?|outline(?:Color)?|fill|stroke|caretColor|accentColor|textDecoration(?:Color)?|boxShadow|stopColor|floodColor)\s*:\s*(["'`])([^"'`]*)\2/g;
  for (const match of source.matchAll(styleProperty)) {
    for (const name of namedColorsIn(match[3])) found.push(`${match[1]}: ${name}: va un token de tema.md`);
  }
  for (const match of source.matchAll(/\s(fill|stroke|color|stopColor|floodColor)=(["'])([^"']*)\2/g)) {
    for (const name of namedColorsIn(match[3])) found.push(`${match[1]}="${name}": va currentColor o un token de tema.md`);
  }
  return found;
}

/** Comprueba que todo fondo pintado con `--marca-boton` lleve también `--marca-boton-tx` para que el texto sea legible en colores claros. */
function buttonTokenViolations(source: string): string[] {
  const found: string[] = [];
  for (const match of source.matchAll(/(["'`])(?:\\.|(?!\1)[^\\])*\bbg-\[var\(--marca-boton\)\](?:\\.|(?!\1)[^\\])*\1/g)) {
    if (!match[0].includes("text-[var(--marca-boton-tx)]")) found.push(match[0]);
  }
  return found;
}

/** Comprueba que no se pinte texto `--t3` sobre encabezados `--cab` (en marcas propias cae por debajo de 4,5:1). */
function mutedOnHeaderViolations(source: string): string[] {
  const found: string[] = [];
  const open = /<(div|header|th|tr|thead)\b[^>]*bg-\[var\(--cab\)\][^>]*>/g;
  for (const match of source.matchAll(open)) {
    const tag = match[1];
    const start = match.index ?? 0;
    const tagPattern = new RegExp(`<(\\/?)${tag}\\b[^>]*>`, "g");
    tagPattern.lastIndex = start + match[0].length;
    let depth = 1;
    let end = source.length;
    for (let next = tagPattern.exec(source); next; next = tagPattern.exec(source)) {
      if (next[0].endsWith("/>")) continue;
      depth += next[1] === "/" ? -1 : 1;
      if (depth === 0) {
        end = next.index + next[0].length;
        break;
      }
    }
    const block = source.slice(start, end);
    if (block.includes("text-[var(--t3)]")) found.push(`<${tag}> con --cab usa --t3`);
  }
  return found;
}

/**
 * Comprueba que cada forma de pintar un encabezado (`bg-[var(--cab)]`, sola o con su variante) tenga su regla en index.css, que
 * le da al texto de marca el color que se lee ahí. Lo de adentro suele venir de otro componente: mirar el bloque no alcanza.
 */
function headerAccentViolations(source: string, styles: string): string[] {
  const painted = new Set([...source.matchAll(/(?<![\w:-])((?:[\w-]+:)*)bg-(?:\[var\(--cab\)\]|\(--cab\))/g)].map((match) => match[0]));
  return [...painted].filter((name) => {
    const selector = `.${name.replace(/[^\w-]/g, (character) => `\\${character}`)}`;
    return !styles.includes(`${selector} { --marca-tx: var(--cab-acento); }`);
  });
}

/** Comprueba que los enlaces de texto en `--marca-tx` lleven `hover:underline` o `underline` para `[data-enlaces]`. */
function brandLinkViolations(source: string): string[] {
  const found: string[] = [];
  const link = /<(?:Link|a)\b([^>]*)>([\s\S]*?)<\/(?:Link|a)>/g;
  for (const match of source.matchAll(link)) {
    const attrs = match[1];
    const body = match[2];
    if (!attrs.includes("text-[var(--marca-tx)]")) continue;
    if (/\b(?:hover:underline|underline|no-underline)\b/.test(attrs)) continue;
    if (/\baria-current=|\bbg-\[var\(--|\bsize-11\b/.test(attrs)) continue;
    if (!body.trim() || /^<[A-Z]\w*[^>]*\/>$/.test(body.trim())) continue;
    found.push(match[0].slice(0, 120));
  }
  return found;
}

/**
 * Comprueba que un botón al que otra pieza le da el color de la marca (`[&>[data-variant=outline]]:text-[…]`) lleve al lado su
 * subrayado para `[data-enlaces]`: no tiene la clase que busca la regla de los enlaces.
 */
function inheritedLinkViolations(source: string): string[] {
  const painted = /(?<![\w:-])((?:[\w-]+:)*)\[&((?:[^[\]]|\[[^\]]*\])+)\]:text-\[var\(--marca-tx\)\]/g;
  return [...source.matchAll(painted)].map((match) => `${match[1]}[[data-enlaces]_&${match[2]}]:underline`)
    .filter((underlined) => !source.includes(underlined));
}

describe("tema aprobado", () => {
  it("alcanza el contraste mínimo para borde de control y texto peligroso", () => {
    expect(contrast("--input", "--fondo")).toBeGreaterThanOrEqual(3);
    expect(contrast("--peligro", "--peligro-t")).toBeGreaterThanOrEqual(4.5);
    expect(theme).toContain(`\`${token("--peligro")}\` / \`${token("--peligro-t")}\``);
  });

  // «Lo elegido, sin dudas» (142): la elegida se distingue de las otras con 3:1 y su letra se lee con 4,5:1; la barra de
  // la fila o la conversación abierta, con 3:1 contra su tinte.
  it("distingue lo elegido con 3:1 y deja su letra en 4,5:1", () => {
    expect(contrast("--marca", "--superficie")).toBeGreaterThanOrEqual(3);
    expect(contrast("--superficie", "--marca")).toBeGreaterThanOrEqual(4.5);
    expect(contrast("--t2", "--superficie")).toBeGreaterThanOrEqual(4.5);
    expect(contrast("--marca-tx", "--marca-t")).toBeGreaterThanOrEqual(4.5);
    expect(contrast("--marca", "--marca-t")).toBeGreaterThanOrEqual(3);
  });

  it.each(brands)("mantiene el contraste de %s sin tocar estados ni PDF", (brand) => {
    const overrides = css.split(`:root[data-brand="${brand}"] {`)[1]?.split("}")[0];
    expect(overrides).toContain("--portada:");
    if (brand !== "generico") expect(overrides).toContain("--marca:");
    expect(overrides).not.toMatch(/--(?:pdf-|ok|alerta|peligro)/);
    const palette = overrides + "\n" + css;
    for (const background of ["--superficie", "--marca-t", "--fila-hover"]) {
      expect(contrast("--marca", background, palette)).toBeGreaterThanOrEqual(4.5);
    }
    for (const background of ["--lateral", "--lateral-hover", "--lateral-activo"]) {
      for (const text of ["--lateral-texto", "--lateral-tenue", "--lateral-acento", "--lateral-seleccion"]) {
        expect(contrast(text, background, palette), text + " / " + background).toBeGreaterThanOrEqual(4.5);
      }
    }
    if (brand === "del-sud") {
      expect(token("--lateral", palette)).toBe(token("--superficie", palette));
      expect(token("--panel", palette)).toBe(token("--superficie", palette));
      expect(token("--cabecera-fondo", palette)).toBe(token("--marca", palette));
      for (const background of ["--cabecera-fondo", "--cabecera-hover"]) {
        for (const text of ["--cabecera-texto", "--cabecera-tenue", "--cabecera-acento"]) {
          expect(contrast(text, background, palette), text + " / " + background).toBeGreaterThanOrEqual(4.5);
        }
      }
      expect(contrast("--lateral-titulo", "--lateral", palette)).toBeGreaterThanOrEqual(4.5);
    }
    if (brand === "nexobyte") expect(contrast("--detalle", "--portada", palette)).toBeGreaterThanOrEqual(4.5);
  });

  // E1a, corrección 11. En Del Sud la barra de arriba es azul y cambia el texto de la marca, no su tinte: el botón del
  // Asistente quedaba celeste sobre celeste (1,14). Cerrado es texto sobre tinte; abierto, al revés, relleno de la marca.
  const coloredBar = (selector: string) => css.split(`[data-cabecera] ${selector} {`)[1].split("}")[0];
  const pageOf = (brand: string) => inherit(css.split(`:root[data-brand="${brand}"] {`)[1].split("}")[0] + css.split(":root[data-brand] {")[1].split("}")[0], css);
  const triggerRule = '.app-topbar [data-slot="panel-trigger"]';
  const barRule = ":is(.app-topbar, .portal-header, .menu-cabecera)";

  it.each(brands)("en %s se leen el botón del Asistente, cerrado y abierto, y su panel", (brand) => {
    const page = pageOf(brand);
    const button = brand === "del-sud" ? inherit(coloredBar(triggerRule), inherit(coloredBar(barRule), page)) : page;

    expect(contrast("--marca-tx", "--marca-t", button), "cerrado").toBeGreaterThanOrEqual(4.5);
    expect(contrast("--superficie", "--marca", button), "abierto").toBeGreaterThanOrEqual(4.5);
    expect(contrast("--marca", "--superficie", button), "el borde").toBeGreaterThanOrEqual(3);
    for (const [text, background] of [["--marca-tx", "--marca-t"], ["--t2", "--superficie"], ["--t2", "--s2"], ["--t1", "--superficie"]]) {
      expect(contrast(text, background, page), `panel: ${text} / ${background}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  // Con un color propio, el back garantiza `--cabecera-acento` en 4,5 sobre el fondo y el `hover` de la barra
  // (BrandPaletteRule): alcanza con que el botón no tome ningún color de otro lado, en ninguna marca.
  it("con una barra de color propio, el botón del Asistente sale entero de los colores de la barra", () => {
    const own = ["fondo", "hover", "acento"].map((name, index) => `--cabecera-${name}: #00000${index};`).join("\n");
    const button = inherit(coloredBar(triggerRule), inherit(coloredBar(barRule), `${own}\n${pageOf("nexobyte")}`));

    expect(["--marca-tx", "--marca-t", "--marca", "--superficie"].map((name) => token(name, button)))
      .toEqual(["#000002", "#000001", "#000002", "#000000"]);
  });

  // E1a, corrección 10. Entre 768 y 1231, con un segundo menú abierto, a la barra le quedan de 350 a 840 px, y el Asistente, la
  // campana y tu menú se apretaban hasta partir tu nombre letra por letra, o la ficha de un rol, con migas de dos renglones,
  // sumaba un cuarto. Esta es la cuenta de flexbox con los números de index.css; los renglones de verdad se miran en un navegador.
  const narrow = (rule: string) => new RegExp(String.raw`@container app-topbar \(max-width: ([\d.]+)rem\) \{\s*` + rule);
  it.each([
    [768, true, 3], [820, true, 3], [899, true, 3], [900, true, 2], [1024, false, 2], [1100, true, 2], [1180, true, 2], [1231, true, 2],
  ])("a %i (mouse: %s) con el segundo menú, la barra de arriba no pasa de %i renglones y deja lugar para tu nombre", (viewport, mouse, rows) => {
    const rem = (pattern: RegExp) => Number(pattern.exec(css)?.[1]);
    const ownRowForCrumbs = rem(narrow(String.raw`\.app-topbar > :first-child \{ flex-basis: 100%`));
    const iconOnly = rem(narrow(String.raw`\.app-topbar > :last-child \{ flex-basis`));
    const sharedCrumbs = rem(narrow(String.raw`\.app-topbar > :first-child \{ flex: 1 1 0`));
    const tightBrands = rem(narrow(String.raw`\.compact\.brand-selector`));
    const wideBasis = rem(/\.app-topbar > :last-child \{ max-width: none; flex: 1 1 ([\d.]+)rem;/);
    const iconBasis = rem(/\.app-topbar > :last-child \{ flex-basis: ([\d.]+)rem; \}/);
    // Los menús, de Sidebar y AdminPanel; el relleno y la separación, de Topbar. Desde 1024 con mouse, 1 rem son 14.
    const desktop = viewport >= 1024;
    const width = viewport / (desktop && mouse ? 14 : 16) - (desktop ? 15.875 + 16.4375 : 11.5 + 12) - 2 * 1.375;
    const brandsWidth = 0.5 + (width <= tightBrands ? 4 * 1.95 : 4 * 2.35 + 3 * 0.2);
    const basis = width <= iconOnly ? iconBasis : wideBasis;
    const shared = width <= sharedCrumbs;
    const beside = !shared && brandsWidth + 0.75 + basis <= width;
    // La ficha de un rol suma un renglón de migas cuando no tienen el renglón entero de una barra ancha.
    const roleCrumbs = width < 25 || shared ? 2 : 1;

    expect(width).toBeLessThanOrEqual(ownRowForCrumbs);
    expect(roleCrumbs + (beside || shared ? 1 : 2)).toBeLessThanOrEqual(rows);
    expect(beside ? width - brandsWidth - 0.75 : width).toBeGreaterThanOrEqual(basis);
  });

  // Angosta, el botón del Asistente queda en su ícono: su palabra se esconde y el nombre sale de `aria-label`; el alto no cambia.
  it("angosta, el botón del Asistente muestra solo su ícono sin perder alto", () => {
    const block = /@container app-topbar \(max-width: 34rem\) \{[\s\S]*?\r?\n\}/.exec(css)?.[0] ?? "";

    expect(block).toContain('.app-topbar [data-slot="panel-trigger"] > span { display: none; }');
    expect(block).not.toMatch(/panel-trigger"\] \{[^}]*height/);
  });

  it("mantiene el contraste del menú grafito, la selección, el foco y la tabla", () => {
    for (const background of ["--lateral", "--lateral-hover", "--lateral-activo"]) {
      for (const foreground of ["--lateral-texto", "--lateral-tenue", "--lateral-acento", "--lateral-seleccion"]) {
        expect(contrast(foreground, background), foreground + " / " + background).toBeGreaterThanOrEqual(4.5);
      }
    }
    expect(contrast("--marca-tx", "--fila-hover")).toBeGreaterThanOrEqual(4.5);
    expect(contrast("--marca-tx", "--lado-hover")).toBeGreaterThanOrEqual(4.5);
    expect(contrast("--foco", "--panel")).toBeGreaterThanOrEqual(3);
    expect(contrast("--borde2", "--s2")).toBeGreaterThanOrEqual(3);
    expect(token("--pdf-verde")).toBe("oklch(0.48 0.115 140)");
    expect(token("--marca")).not.toBe(token("--pdf-verde"));
  });

  it("ignora los artefactos de dist incluso antes de generarlos", () => {
    const root = path.resolve(srcDir, "..");
    expect(spawnSync("git", ["check-ignore", "-q", "dist/probe.js"], { cwd: root }).status).toBe(0);
  });

  it("V7B reserva la portada a la banda y conserva el foco sobre la marca", () => {
    expect(css).toMatch(/\[data-slot="page-cover"\]\s*\{\s*background: linear-gradient\(105deg, var\(--portada\), var\(--portada-fin\)\)/);
    expect(css).toContain('[data-slot="page-cover"] :focus-visible');
    // En la marca, el botón principal se confundía con el final del degradé.
    expect(css).toMatch(/\[data-slot="page-cover"\] \[data-slot="button"\]\[data-variant="default"\]\s*\{\s*background: var\(--superficie\); color: var\(--marca-tx\)/);
    expect(css).toMatch(/\[data-slot="page-cover"\] \[data-slot="info-tip"\]\s*\{\s*color: inherit/);
    expect(css).toMatch(/\[data-slot="page-cover"\]::before\s*\{[^}]*pointer-events: none/);
  });

  it("mantiene los valores de hoy en los tokens nuevos de Marca y separa la barra de color", () => {
    expect(token("--marca-boton")).toBe(token("--marca"));
    expect(token("--marca-boton-h")).toBe(token("--marca-h"));
    expect(token("--marca-boton-tx")).toBe(token("--superficie"));
    expect(token("--marca-boton-borde")).toBe("rgba(0, 0, 0, 0)");
    expect(token("--portada-fin")).toBe(token("--marca"));
    expect(token("--cab-acento")).toBe(token("--marca-tx"));
    expect(token("--cabecera-titulo")).toBe(token("--superficie"));
    expect(css).toContain("[data-cabecera] :is(.app-topbar, .portal-header, .menu-cabecera)");
    expect(css).toContain("[data-cabecera] .menu-cabecera .portal-logo { color: var(--cabecera-acento); }");
    expect(css).toContain(String.raw`[data-enlaces] .text-\[var\(--marca-tx\)\].hover\:underline { text-decoration-line: underline; }`);
    expect(css).toMatch(/\[data-slot="table-head"\]\[aria-sort\]:not\(\[aria-sort="none"\]\)\s*\{\s*color: var\(--cab-acento\);/);
  });

  // Con un encabezado de color propio, `--marca-tx` cae a 3,2:1 sobre `--cab`: «Propuesta del asistente» en un título,
  // «Descargar la plantilla» o «Agregar filtro».
  it("lee el texto de marca sobre un encabezado con --cab-acento", () => {
    const rule = String.raw`.bg-\[var\(--cab\)\] { --marca-tx: var(--cab-acento); }`;
    expect(headerAccentViolations('className="bg-[var(--cab)]"', rule)).toEqual([]);
    expect(headerAccentViolations('className="bg-[var(--cab)]"', "")).toEqual(["bg-[var(--cab)]"]);
    expect(headerAccentViolations('className="max-md:bg-[var(--cab)] hover:bg-(--cab)"', rule)).toHaveLength(2);

    const sources = filesIn(srcDir).filter((file) => /\.tsx?$/.test(file) && !/\.(?:test|d)\.tsx?$/.test(file)).map(readText);
    expect(headerAccentViolations(sources.join("\n"), css), "Falta su regla en index.css, al lado de las otras").toEqual([]);
  });

  it("empareja --marca-boton con --marca-boton-tx, evita --t3 sobre --cab y subraya los enlaces de texto con [data-enlaces]", () => {
    expect(buttonTokenViolations('className="bg-[var(--marca-boton)] text-[var(--superficie)]"')).toHaveLength(1);
    expect(buttonTokenViolations('className="bg-[var(--marca-boton)] text-[var(--marca-boton-tx)]"')).toEqual([]);
    expect(mutedOnHeaderViolations('<div className="bg-[var(--cab)]"><small className="text-[var(--t3)]">1</small></div>')).toHaveLength(1);
    expect(mutedOnHeaderViolations('<div className="bg-[var(--cab)]"><small className="text-[var(--t2)]">1</small></div>')).toEqual([]);
    expect(brandLinkViolations('<Link to="/x" className="text-[var(--marca-tx)]">Ver</Link>')).toHaveLength(1);
    expect(brandLinkViolations('<Link to="/x" className="text-[var(--marca-tx)] hover:underline">Ver</Link>')).toEqual([]);

    const sourceFiles = filesIn(srcDir).filter((file) => /\.tsx?$/.test(file) && !/\.(?:test|d)\.tsx?$/.test(file));
    const buttonProblems = sourceFiles.flatMap((file) => buttonTokenViolations(readText(file))
      .map((problem) => `${path.relative(srcDir, file).replaceAll("\\", "/")}: ${problem}`));
    const headerProblems = sourceFiles.flatMap((file) => mutedOnHeaderViolations(readText(file))
      .map((problem) => `${path.relative(srcDir, file).replaceAll("\\", "/")}: ${problem}`));
    const linkProblems = sourceFiles.flatMap((file) => brandLinkViolations(readText(file))
      .map((problem) => `${path.relative(srcDir, file).replaceAll("\\", "/")}: ${problem}`));

    expect(buttonProblems).toEqual([]);
    expect(headerProblems).toEqual([]);
    expect(linkProblems).toEqual([]);
    // Los que se vuelven texto sin ser un enlace: el botón de una fila en el celular y la acción de un aviso en la compu.
    expect(inheritedLinkViolations('className="max-md:[&>[data-variant=outline]]:text-[var(--marca-tx)]"'))
      .toEqual(["max-md:[[data-enlaces]_&>[data-variant=outline]]:underline"]);
    expect(sourceFiles.flatMap((file) => inheritedLinkViolations(readText(file)))).toEqual([]);
    expect(css).toContain('@media (width >= 48rem) { [data-enlaces] [data-sonner-toaster] [data-sonner-toast][data-styled="true"] [data-button] { text-decoration-line: underline; } }');
    expect(readText(path.join(srcDir, "shared/ui/Page.tsx"))).toMatch(/const barTextClass = "[^"]*text-\[var\(--marca-tx\)\][^"]*hover:underline/);
    expect(readText(path.join(srcDir, "shared/ui/DataTable.tsx"))).not.toMatch(/data-slot="sort-hint"[^>]*text-\[var\(--t3\)\]/);
  });

  // La marca cambia la letra escribiendo `--font-sans`. En un `@theme inline`, Tailwind copia el valor en lugar de nombrar la
  // variable, y la app entera se queda en Inter aunque la variable cambie. Por eso se mira la hoja ya compilada.
  it("toma de --font-sans la letra de toda la app", async () => {
    const compiled = (await compile(css, {
      base: srcDir,
      loadStylesheet: async (id) => {
        const file = path.resolve(srcDir, "../node_modules", id, "index.css");
        return { path: file, base: path.dirname(file), content: readText(file) };
      },
    })).build(["font-sans"]);
    const value = (pattern: RegExp) => pattern.exec(compiled)?.[1].trim();
    expect(value(/--default-font-family:([^;]+);/)).toBe("var(--font-sans)");
    expect(value(/\.font-sans\s*\{\s*font-family:([^;]+);/)).toBe("var(--font-sans)");
    expect(value(/--font-sans:([^;]+);/)).toMatch(/^"Inter Variable", Inter,/);
  });

  it("declara todos los tokens de color de tema.md", () => {
    const colorsSection = theme.split("## Colores")[1]?.split("## Forma")[0] ?? "";
    const tokens = colorsSection
      .split("\n")
      .filter((line) => line.startsWith("| `--"))
      .flatMap((line) => [...line.split("|")[1].matchAll(/`(--[a-z][a-z0-9-]*)`/g)].map((match) => match[1]));

    expect(tokens.length).toBeGreaterThan(20);
    for (const token of tokens) {
      expect(css, `Falta ${token} de tema.md`).toContain(`${token}:`);
    }
  });

  it("la marca de fábrica reproduce los valores y alias de index.css", () => {
    for (const [name, value] of Object.entries(palette.factory)) {
      const original = token(name).replace(/^#(.)(.)(.)$/, "#$1$1$2$2$3$3");
      expect(value.toLowerCase(), name).toBe(original.toLowerCase());
    }
  });

  it("usa los nombres del tema en lugar de colores literales", () => {
    const sourceFiles = filesIn(srcDir).filter(
      (file) => /\.(?:ts|tsx|css)$/.test(file) && !/\.test\.(?:ts|tsx)$/.test(file) && !file.endsWith("index.css"),
    );
    // En una clase de Tailwind, `_` separa los valores (`shadow-[0_8px_oklch(...)]`) y es carácter de palabra: `\b` no lo ve.
    // En CSS la función es color(…), no la palabra «color» seguida de una aclaración entre paréntesis.
    const literalColor = /#[\da-f]{3,8}\b|(?<![a-z\d-])(?:(?:oklch|oklab|lab|lch|hwb|rgba?|hsla?)\s*|color)\(/i;
    for (const name of ["oklab", "lab", "lch", "hwb", "color"]) expect(name + "(...)").toMatch(literalColor);
    expect("shadow-[0_8px_24px_-12px_oklch(0.24_0.012_60/0.25)]").toMatch(literalColor);
    const paletteClass = new RegExp(`(?:^|[^\\w-])${colorUtility}-(?:white|black|(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\\d{2,3})(?=[^\\w-]|$)`);
    expect("hover:decoration-red-500 to-white/40").toMatch(paletteClass);

    for (const file of sourceFiles) {
      const source = readFileSync(file, "utf8");
      expect(source, `Color literal en ${path.relative(srcDir, file)}`).not.toMatch(literalColor);
      expect(source, `Clase de paleta en ${path.relative(srcDir, file)}`).not.toMatch(paletteClass);
      expect(source, `Token viejo en ${path.relative(srcDir, file)}`).not.toMatch(/--color-[a-z]/);
    }
  });

  // pantallas-y-ui.md: los colores salen solo de los tokens de tema.md, por nombre. Un valor de Tailwind entre corchetes
  // (`bg-[…]`, `text-[…]`) o entre paréntesis (`bg-(--…)`) nombra un token del tema, nunca un alias de shadcn, una
  // variable suelta ni un color con nombre; un estilo en línea, un atributo de SVG o una hoja de estilos aparte tampoco
  // pintan con `red` o `white`.
  it("pinta solo con los tokens del tema, también entre corchetes y en los estilos", () => {
    expect(themeColors.has("--marca")).toBe(true);
    expect(themeColors.has("--fondo-brillo")).toBe(true);
    expect(themeColors.has("--primary-foreground")).toBe(false);
    expect(themeColors.has("--sombra-menu")).toBe(false);
    expect(colorViolations("bg-[var(--marca)] hover:text-[var(--t2)] border-t-[var(--borde)] bg-(--fondo) text-[0.8125rem] border-[1.5px]")).toEqual([]);
    expect(colorViolations("bg-[radial-gradient(ellipse_at_80%_0%,var(--fondo-brillo),transparent_55%)] text-[length:inherit]")).toEqual([]);
    expect(colorViolations("border-[color-mix(in_oklch,var(--punto-alerta)_60%,transparent)] ring-[3px] stroke-[1.5]")).toEqual([]);
    expect(colorViolations("text-[var(--primary-foreground)]")).not.toEqual([]);
    expect(colorViolations("bg-[var(--radius-card)]")).not.toEqual([]);
    expect(colorViolations("data-[state=open]:bg-(--sidebar-accent)")).not.toEqual([]);
    expect(colorViolations("bg-[white] text-[color:red] decoration-[tomato] from-[navy] via-[gold] to-[snow]")).toHaveLength(6);
    expect(colorViolations("outline-[color-mix(in_oklch,black_20%,transparent)]")).not.toEqual([]);
    expect(colorViolations('<div style={{ color: "red", backgroundColor: \'white\' }} />')).toHaveLength(2);
    expect(colorViolations('<span style={{ borderTop: "1px solid black" }} />')).not.toEqual([]);
    expect(colorViolations('<path fill="white" stroke="currentColor" /><svg fill="none" />')).toHaveLength(1);
    expect(colorViolations('<Button variant="outline" tone="danger" style={{ gridTemplateColumns: "1fr" }} />')).toEqual([]);
    expect(colorViolations(".x { color: red; background: var(--fondo); border: 1px solid transparent; }", "css")).toHaveLength(1);

    const sourceFiles = filesIn(srcDir).filter(
      (file) => /\.(?:ts|tsx|css)$/.test(file) && !/\.(?:test|d)\.(?:ts|tsx)$/.test(file) && !file.endsWith("index.css"),
    );
    const problems = sourceFiles.flatMap((file) => colorViolations(readFileSync(file, "utf8"), file.endsWith(".css") ? "css" : "tsx")
      .map((problem) => `${path.relative(srcDir, file).replaceAll("\\", "/")}: ${problem}`));
    expect(problems).toEqual([]);
  });

  it("limita las variables de Tailwind de shadcn a alias", () => {
    for (const match of css.matchAll(/^\s*(--color-[\w-]+):\s*([^;]+);/gm)) {
      expect(match[2], `${match[1]} debe ser un alias`).toMatch(/^var\(--[a-z][a-z0-9-]*\)$/);
    }

    for (const file of filesIn(path.resolve(srcDir, "../docs/rules")).filter((file) => file.endsWith(".md"))) {
      expect(readFileSync(file, "utf8"), `Token viejo en ${file}`).not.toMatch(/--color-[a-z]/);
    }
  });

  // La raíz de la compu achica lo que mide en rem: una medida en px quedaría grande al lado de todo lo demás.
  it("mide en rem para que la raíz de la compu achique la app entera", () => {
    expect(css).toMatch(/@media \(min-width: 64rem\) and \(pointer: fine\) \{\s*html \{\s*font-size: 87\.5%;/);
    const sourceFiles = filesIn(srcDir).filter((file) => /\.(?:ts|tsx|css)$/.test(file) && !/\.test\.(?:ts|tsx)$/.test(file)
      && !file.includes(`${path.sep}test${path.sep}`) && !file.endsWith("schema.d.ts"));
    const comments = /\/\*[\s\S]*?\*\/|(?<![:"'`])\/\/.*$/gm;
    // Siguen en px los cortes, que no cambian con la raíz, los anillos, que no se afinan, y la barra de 3 de lo abierto
    // (142) y el filo de 3 de un aviso (210), que son líneas como un borde: los tableros las dibujan en 3 también en la
    // compu.
    const allowed = /@media[^\n]*|useMediaQuery\([^)]*\)|ring-\[3px\]|shadow-\[(?:inset_)?0_0_0_[^\]\s]*\]|shadow-\[inset_3px_0_0_var\(--marca\)\]|border-l-\[3px\]|border-left-width: 3px/g;

    for (const file of sourceFiles) {
      const source = readFileSync(file, "utf8").replace(comments, "").replace(allowed, "");
      const fixed = [...source.matchAll(/(\d*\.?\d+)px(?![a-z\d])/gi)].filter((match) => Number(match[1]) > 2).map((match) => match[0]);
      expect(fixed, `Medidas en px en ${path.relative(srcDir, file)}: van en rem o en la escala de Tailwind (w-55)`).toEqual([]);
      expect(source, `Ícono de tamaño fijo en ${path.relative(srcDir, file)}: va con size-4`).not.toMatch(/\bsize=\{\d/);
    }
  });

  // responsive.md, «El corte de 22,5rem»: el único ancho de pantalla propio acomoda a 320 lo que a 390 ya entra. Un corte que
  // mide su caja (`@min-[…]:`) no es de la pantalla. Los otros dos son anteriores a la regla y no se copian.
  it("no suma otro ancho de pantalla propio que el de 22,5rem", () => {
    const earlier: Record<string, string> = {
      "areas/public/auth/components/PlatformFactorStep.tsx": "23.125rem",
      "modules/whatsapp/settings/pages/WhatsAppSettingsPage.tsx": "23rem",
    };
    const own = filesIn(srcDir).filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file)).flatMap((file) => {
      const relative = path.relative(srcDir, file).replaceAll("\\", "/");
      return [...readFileSync(file, "utf8").matchAll(/(?<![@\w-])(?:max|min)-\[(\d[^\]]*)\]:/g)].map((match) => match[1])
        .filter((width) => width !== "22.5rem" && width !== earlier[relative]).map((width) => `${relative}: ${width}`);
    });
    expect(own).toEqual([]);
  });

  it("declara todos los tokens referenciados por componentes", () => {
    const declared = new Set([...css.matchAll(/(--[a-z][a-z0-9-]*):/g)].map((match) => match[1]));
    const sourceFiles = filesIn(srcDir).filter((file) => /\.(?:ts|tsx|css)$/.test(file) && !/\.test\.(?:ts|tsx)$/.test(file) && !file.endsWith("index.css"));
    for (const file of sourceFiles) {
      for (const match of readFileSync(file, "utf8").matchAll(/var\((--[a-z][a-z0-9-]*)\)/g)) {
        if (match[1].startsWith("--radix-")) continue;
        expect(declared.has(match[1]), `${path.relative(srcDir, file)} usa ${match[1]} sin declararlo`).toBe(true);
      }
    }
  });

  // 173 («Criterio · Marco», Que no parezca plantilla): sin sombras salvo en menús, desplegables y tooltips, y sin degradés
  // en las piezas. Un anillo o un borde dibujado con box-shadow (`0 0 0 1px`, `inset`) no es una sombra.
  it("deja las sombras solo en menús, desplegables y tooltips, y saca los degradés de las piezas", () => {
    const sourceFiles = filesIn(srcDir).filter((file) => /\.(?:ts|tsx)$/.test(file) && !/\.test\.(?:ts|tsx)$/.test(file));
    const allowedShadow = /^shadow-(?:none|\[var\(--sombra-menu\)\]|\[inset_[^\]]*\]|\[0_0_0_[^\]]*\])$/;
    for (const file of sourceFiles) {
      const source = readFileSync(file, "utf8");
      const shadows = [...source.matchAll(/(?<![\w-])(?:[a-z-]+:)*(shadow-(?:\[[^\]\s"]+\]|xs|sm|md|lg|xl|2xl))/g)].map((match) => match[1]);
      expect(shadows.filter((shadow) => !allowedShadow.test(shadow)), `Sombra en ${path.relative(srcDir, file)}`).toEqual([]);
      expect(source, `Sombra en línea en ${path.relative(srcDir, file)}`).not.toMatch(/boxShadow/);
      expect(source, `Degradé en ${path.relative(srcDir, file)}`).not.toMatch(/linear-gradient|bg-gradient-|bg-linear-/);
    }
    for (const gone of ["--marca-2", "--marca-sombra", "--auth-panel-", "--lado-activo", "--shadow-card", "--brillo:", "--sombra-dialogo", "--sombra-hoja",
      "--sombra-aviso", "--sombra-franja", "--sombra-fab", "--sombra-tarjeta", "--sombra-directorio", "--sombra-flecha", "--sombra-segmento"]) {
      expect(css, `${gone} salió con la base de la 12`).not.toContain(gone);
    }
    expect(css).toMatch(/\.auth-brand-panel \{\s*background: var\(--marca\);\s*\}/);
  });

  it("cubre con la escala de la compu cada letra y cada esquina que usa el código", () => {
    const scale = css.split("/* Tinta compacta · Escala de escritorio")[1] ?? "";
    expect(scale).toMatch(/^[\s\S]*@media \(min-width: 64rem\) and \(pointer: fine\)/);
    expect(scale).toContain('[class~="text-[0.8125rem]"] { font-size: 0.9286rem; }');
    expect(scale).toContain('[class~="text-[0.75rem]"] { font-size: 0.875rem; }');
    expect(scale).toContain('[class~="rounded-[0.5rem]"] { border-radius: 0.3571rem; }');
    const sourceFiles = filesIn(srcDir).filter((file) => /\.(?:ts|tsx)$/.test(file) && !/\.(?:test|d)\.(?:ts|tsx)$/.test(file));
    const texts = /(?<![\w:\-[])((?:md|lg):)?text-(\[(?:\d*\.)?\d+rem\]|xs|sm|base|lg|xl|2xl|3xl)(?![\w\-\]])/g;
    const corners = /(?<![\w:\-[])((?:md|lg):)?rounded(-(?:t|b|l|r|tl|tr|bl|br))?-(\[(?:\d*\.)?\d+rem\]|sm|md|lg|xl|2xl|3xl)(?![\w\-\]])/g;
    const missing = new Set<string>();
    for (const file of sourceFiles) {
      const source = readFileSync(file, "utf8");
      for (const match of source.matchAll(texts)) if (!scale.includes(`[class~="${match[0]}"]`)) missing.add(match[0]);
      for (const match of source.matchAll(corners)) {
        const size = match[3].startsWith("[") ? Number(match[3].slice(1, -4)) : 1;
        if (size > 0.25 && !scale.includes(`[class~="${match[0]}"]`)) missing.add(match[0]);
      }
    }
    expect([...missing], "Falta su medida en la escala de la compu: volvé a generarla").toEqual([]);
  });

  // 187: a 390, lo que se toca sigue en 44 × 44. La raíz al 87,5 % y la escala de letras y esquinas viven solo en la compu
  // (pantalla ancha y mouse): no cambian un alto, un ancho ni un relleno, y el teléfono y la tablet conservan sus medidas.
  it("deja el teléfono con sus medidas: lo que se toca sigue en 44 × 44", () => {
    expect(css.match(/font-size: 87\.5%/g)).toHaveLength(1);
    const scale = css.split("/* Tinta compacta · Escala de escritorio")[1]?.split("\n}\n")[0] ?? "";
    expect(scale).toMatch(/^[^@]*@media \(min-width: 64rem\) and \(pointer: fine\) \{/);
    const properties = [...scale.matchAll(/\{([^{}]*)\}/g)]
      .flatMap((block) => block[1].split(";"))
      .map((declaration) => declaration.split(":")[0].trim())
      .filter(Boolean);
    expect(properties.length).toBeGreaterThan(40);
    expect(properties.filter((property) => !/^(?:font-size|--radius-(?:card|control)|border(?:-(?:top|bottom)-(?:left|right))?-radius)$/.test(property)))
      .toEqual([]);
  });
});
