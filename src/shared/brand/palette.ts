// Misma regla que BrandPaletteRule en Domain. Permite previsualizar la marca sin guardar ni pedir datos.
import type { OrganizationBrandColorsResponse } from "@/shared/api/types";
import palette from "./palette.json";

export type BrandColors = Required<OrganizationBrandColorsResponse>;
export type BrandAdjustment = {
  piece: keyof BrandColors;
  reason: "darkText" | "slightlyDarker" | "linksDarker" | "linksUnderlined" | "slightlyShifted" | "lightened" | "darkened";
  chosen: string;
  used: string;
};
type Palette = { tokens: Record<string, string>; adjustments: BrandAdjustment[] };
export const factoryTokens: Record<string, string> = palette.factory;
export const emptyColors: BrandColors = palette.examples.petroleum.colors;
export const examples = palette.examples;

const white = factoryTokens["--superficie"];
const black = "#" + "0".repeat(6);
const text = factoryTokens["--t1"];
const secondary = factoryTokens["--t2"];
const primaryDefault = factoryTokens["--marca"];
const menuDefault = factoryTokens["--lateral"];
const minimum = 4.5;

const channel = (color: string, offset: number) => parseInt(color.slice(offset, offset + 2), 16);
const linear = Array.from({ length: 256 }, (_, n) => {
  const c = n / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});

function luminance(color: string) {
  return 0.2126 * linear[channel(color, 1)] + 0.7152 * linear[channel(color, 3)] + 0.0722 * linear[channel(color, 5)];
}

function contrast(left: string, right: string) {
  const a = luminance(left);
  const b = luminance(right);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

function mix(from: string, to: string, amount: number) {
  return "#" + [1, 3, 5].map(offset => {
    const start = channel(from, offset);
    return Math.round(start + (channel(to, offset) - start) * amount).toString(16).padStart(2, "0");
  }).join("").toUpperCase();
}

// El paso y el redondeo son parte del contrato común. La primera combinación legible gana.
function step(from: string, to: string, matches: (candidate: string) => boolean, start = 0) {
  for (let i = start; i <= 100; i++) {
    const color = i === 0 ? from : mix(from, to, i / 100);
    if (matches(color)) return color;
  }
  return to;
}

function toward(color: string, end: string, backgrounds: string[], min = minimum) {
  return step(color, end, candidate => backgrounds.every(bg => contrast(candidate, bg) >= min));
}

function readable(color: string, backgrounds: string[], min = minimum) {
  const target = contrast(black, backgrounds[0]) >= contrast(white, backgrounds[0]) ? black : white;
  return toward(color, target, backgrounds, min);
}

function tint(color: string, target: number) {
  return step(color, white, candidate => luminance(candidate) >= target, luminance(color) < target ? 80 : 0);
}

const highlight = (color: string) => mix(color, contrast(white, color) >= 12 ? white : black, 0.16);
const inkFor = (bg: string) => contrast(white, bg) >= contrast(text, bg) ? white : text;

function surface(chosen: string, accent: string) {
  const ink = inkFor(chosen);
  const away = ink === white ? black : white;
  const background = toward(chosen, away, [ink]);
  const roomy = contrast(ink, background) >= 9;
  const hover = roomy ? mix(background, ink === white ? ink : accent, 0.07) : mix(background, away, 0.12);
  const active = roomy ? mix(background, accent, ink === white ? 0.24 : 0.13) : mix(background, away, 0.24);
  const backgrounds = [background, hover, active];
  const ceiling = Math.min(...backgrounds.map(bg => contrast(ink, bg)));
  return {
    background, ink, hover, active,
    body: toward(mix(ink, background, 0.12), ink, backgrounds, Math.min(7, ceiling)),
    muted: toward(mix(ink, background, 0.24), ink, backgrounds),
    border: toward(background, ink, [background], 1.3),
    separator: toward(background, ink, [background], 1.75),
    accent: toward(accent, ink, backgrounds),
  };
}

function notice(result: Palette, piece: BrandAdjustment["piece"], reason: BrandAdjustment["reason"], chosen: string, used: string) {
  if (reason === "darkText" || reason === "linksUnderlined" ||
      [1, 3, 5].some(offset => Math.abs(channel(chosen, offset) - channel(used, offset)) > 10)) {
    result.adjustments.push({ piece, reason, chosen, used });
  }
}

function primaryTokens(result: Palette, chosen: string, menu: string, row: string) {
  const base = luminance(chosen) >= 0.8 ? readable(chosen, [white]) : chosen;
  const hover = tint(base, 0.9);
  const soft = tint(base, 0.85);
  const brand = readable(chosen, [white, soft, hover, row, factoryTokens["--s3"], factoryTokens["--fondo"]]);
  const dark = contrast(white, chosen) < 3;
  const button = dark ? toward(chosen, white, [text]) : toward(chosen, black, [white]);
  const light = luminance(button) > 0.8;
  const fromMenu = dark && contrast(white, menu) >= 9;
  const cover = fromMenu ? mix(menu, black, 0.35) : mix(brand, black, 0.58);
  const end = fromMenu ? mix(menu, white, 0.12) : brand;

  Object.assign(result.tokens, {
    "--marca": brand, "--marca-tx": brand, "--marca-h": highlight(brand), "--marca-t": soft,
    "--fila-hover": hover, "--lado-hover": soft, "--marca-boton": button,
    "--marca-boton-h": dark ? mix(button, light ? text : white, light ? 0.08 : 0.18) : highlight(button),
    "--marca-boton-tx": dark ? text : white,
    "--portada": cover,
    "--portada-fin": step(end, black, color => contrast(white, mix(color, white, 0.2)) >= minimum),
    "--detalle": readable(chosen, [cover], 3),
    "--sugerencia-tx": mix(brand, black, 0.3),
    "--casilla-incluida": mix(white, brand, 0.45),
    "--foco": brand, "--foco-halo": mix(white, brand, 0.28),
  });
  if (dark) result.tokens["--marca-boton-borde"] = readable(button, [white], 3);
  notice(result, "primary", dark ? "darkText" : "slightlyDarker", chosen, button);
  if (brand !== button) notice(result, "primary", "linksDarker", chosen, brand);
  if (contrast(brand, text) < 1.8) notice(result, "primary", "linksUnderlined", chosen, brand);
  return brand;
}

function menuTokens(result: Palette, colors: BrandColors, menu: string, brand: string) {
  const accent = colors.menuAccent ?? mix(colors.primary ?? primaryDefault, inkFor(menu), 0.5);
  const s = surface(menu, accent);
  Object.assign(result.tokens, {
    "--lateral": s.background, "--lateral-titulo": s.ink, "--lateral-texto": s.body, "--lateral-tenue": s.muted,
    "--lateral-borde": s.border, "--lateral-hover": s.hover, "--lateral-activo": s.active,
    "--lateral-separador": s.separator, "--lateral-acento": s.accent,
    "--lateral-seleccion": s.ink === white ? white : toward(brand, text, [s.active]),
  });
  if (colors.menu) notice(result, "menu", "slightlyShifted", menu, s.background);
  if (colors.menuAccent) notice(result, "menuAccent", s.ink === white ? "lightened" : "darkened", accent, s.accent);
}

function topBarTokens(result: Palette, topBar: string, primary: string) {
  const s = surface(topBar, primary);
  Object.assign(result.tokens, {
    "--cabecera-fondo": s.background, "--cabecera-titulo": s.ink, "--cabecera-texto": s.body,
    "--cabecera-tenue": s.muted, "--cabecera-borde": s.border, "--cabecera-hover": s.hover, "--cabecera-acento": s.accent,
  });
  notice(result, "topBar", "slightlyShifted", topBar, s.background);
}

export function derivePalette(input: OrganizationBrandColorsResponse): Palette {
  const result: Palette = { tokens: {}, adjustments: [] };
  // Sólo se aceptan los seis campos de la regla. Un valor incompleto del editor sigue en automático.
  const colors = { ...emptyColors };
  for (const key of Object.keys(emptyColors) as (keyof BrandColors)[]) {
    const value = input[key];
    if (typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value)) colors[key] = value.toUpperCase();
  }
  if (!Object.values(colors).some(Boolean)) return result;
  const { primary, menuAccent, topBar, header, alternateRow } = colors;
  const menu = colors.menu ?? menuDefault;
  const row = alternateRow
    ? toward(alternateRow, white, [text, secondary, factoryTokens["--t3"], ...palette.stateInks])
    : factoryTokens["--fila-alterna"];
  const brand = primary ? primaryTokens(result, primary, menu, row) : primaryDefault;
  if (primary || colors.menu || menuAccent) menuTokens(result, colors, menu, brand);
  if (topBar) topBarTokens(result, topBar, primary ?? primaryDefault);

  const { tokens } = result;
  const heading = header ? toward(header, white, [text, secondary]) : factoryTokens["--cab"];
  if (header) {
    tokens["--cab"] = heading;
    tokens["--borde-cab"] = mix(heading, text, 0.08);
    notice(result, "header", "lightened", header, heading);
  }
  if (alternateRow) {
    tokens["--fila-alterna"] = row;
    notice(result, "alternateRow", "lightened", alternateRow, row);
  }
  tokens["--cab-acento"] = readable(brand, [heading]);
  return result;
}
