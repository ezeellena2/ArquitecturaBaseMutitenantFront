import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { brotliDecompressSync } from "node:zlib";
import { describe, expect, it, vi } from "vitest";
import {
  brandFontKeys,
  brandFonts,
  brandFontStack,
  createBrandFontLoader,
  defaultBrandFont,
  resolveBrandFont,
  type BrandFontLoaders,
  type DynamicBrandFontKey,
} from "./fonts";

const brandDir = import.meta.dirname;
const frontRoot = path.resolve(brandDir, "../../..");
const nodeModulesDir = path.join(frontRoot, "node_modules");
const interFile = path.join(nodeModulesDir, "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2");
const backBrandFontCs = path.resolve(
  frontRoot,
  "../ArquitecturaBaseMutitenant/src/ArquitecturaBaseMultitenant.Domain/Branding/BrandFont.cs",
);

// Etiquetas estándar del directorio WOFF2 (W3C WOFF File Format 2.0, Table 5).
const woff2KnownTags = [
  "cmap", "head", "hhea", "hmtx", "maxp", "name", "OS/2", "post", "cvt ", "fpgm", "glyf", "loca", "prep", "CFF ", "VORG", "EBDT",
  "EBLC", "gasp", "hdmx", "kern", "LTSH", "PCLT", "VDMX", "vhea", "vmtx", "BASE", "GDEF", "GPOS", "GSUB", "EBSC", "JSTF", "MATH",
  "CBDT", "CBLC", "COLR", "CPAL", "SVG ", "sbix", "acnt", "avar", "bdat", "bloc", "bsln", "cvar", "fdsc", "feat", "fmtx", "fvar",
  "gvar", "hsty", "just", "lcar", "mort", "morx", "opbd", "prop", "trak", "Zapf", "Silf", "Glat", "Gloc", "Feat", "Sill",
] as const;

function readUIntBase128(buffer: Buffer, offset: number): [number, number] {
  let accumulator = 0;
  for (let i = 0; i < 5; i++) {
    const byte = buffer[offset++];
    accumulator = (accumulator << 7) | (byte & 0x7f);
    if ((byte & 0x80) === 0) return [accumulator, offset];
  }
  throw new Error("Entero UIntBase128 inválido en cabecera WOFF2.");
}

function readWoff2Tables(filePath: string): Map<string, Buffer> {
  const buffer = readFileSync(filePath);
  const numTables = buffer.readUInt16BE(12);
  const compressedSize = buffer.readUInt32BE(20);
  let pos = 48;
  const entries: { tag: string; length: number }[] = [];
  for (let i = 0; i < numTables; i++) {
    const flags = buffer[pos++];
    const tagIndex = flags & 0x3f;
    const transform = (flags >> 6) & 0x03;
    const tag = tagIndex === 63 ? buffer.subarray(pos, (pos += 4)).toString("ascii") : woff2KnownTags[tagIndex];
    let originalLength = 0;
    let transformedLength = 0;
    [originalLength, pos] = readUIntBase128(buffer, pos);
    const hasTransform = tag === "glyf" || tag === "loca" ? transform !== 3 : transform !== 0;
    if (hasTransform) [transformedLength, pos] = readUIntBase128(buffer, pos);
    entries.push({ tag, length: hasTransform ? transformedLength : originalLength });
  }
  const stream = brotliDecompressSync(buffer.subarray(pos, pos + compressedSize));
  const tables = new Map<string, Buffer>();
  let offset = 0;
  for (const entry of entries) {
    tables.set(entry.tag, stream.subarray(offset, offset + entry.length));
    offset += entry.length;
  }
  return tables;
}

function parseCmap(cmap: Buffer): Map<number, number> {
  const count = cmap.readUInt16BE(2);
  let format4 = -1;
  let format12 = -1;
  for (let i = 0; i < count; i++) {
    const offset = cmap.readUInt32BE(8 + i * 8);
    const format = cmap.readUInt16BE(offset);
    if (format === 12) format12 = offset;
    else if (format === 4 && format4 === -1) format4 = offset;
  }
  const map = new Map<number, number>();
  if (format12 !== -1) {
    const groups = cmap.readUInt32BE(format12 + 12);
    for (let i = 0; i < groups; i++) {
      const start = cmap.readUInt32BE(format12 + 16 + i * 12);
      const end = cmap.readUInt32BE(format12 + 20 + i * 12);
      const glyph = cmap.readUInt32BE(format12 + 24 + i * 12);
      for (let cp = start; cp <= end && cp <= 0x2fff; cp++) map.set(cp, glyph + (cp - start));
    }
    return map;
  }
  if (format4 !== -1) {
    const segCount = cmap.readUInt16BE(format4 + 6) / 2;
    const endOffset = format4 + 14;
    const startOffset = endOffset + segCount * 2 + 2;
    const deltaOffset = startOffset + segCount * 2;
    const rangeOffset = deltaOffset + segCount * 2;
    for (let i = 0; i < segCount; i++) {
      const end = cmap.readUInt16BE(endOffset + i * 2);
      const start = cmap.readUInt16BE(startOffset + i * 2);
      const delta = cmap.readInt16BE(deltaOffset + i * 2);
      const ro = cmap.readUInt16BE(rangeOffset + i * 2);
      if (start === 0xffff) break;
      for (let cp = start; cp <= end; cp++) {
        if (ro === 0) {
          map.set(cp, (cp + delta) & 0xffff);
        } else {
          const value = cmap.readUInt16BE(rangeOffset + i * 2 + ro + (cp - start) * 2);
          map.set(cp, value === 0 ? 0 : (value + delta) & 0xffff);
        }
      }
    }
  }
  return map;
}

function parseCoverage(buffer: Buffer, offset: number): number[] {
  const format = buffer.readUInt16BE(offset);
  const glyphs: number[] = [];
  if (format === 1) {
    const count = buffer.readUInt16BE(offset + 2);
    for (let i = 0; i < count; i++) glyphs.push(buffer.readUInt16BE(offset + 4 + i * 2));
  } else if (format === 2) {
    const count = buffer.readUInt16BE(offset + 2);
    for (let i = 0; i < count; i++) {
      const start = buffer.readUInt16BE(offset + 4 + i * 6);
      const end = buffer.readUInt16BE(offset + 6 + i * 6);
      for (let g = start; g <= end; g++) glyphs.push(g);
    }
  }
  return glyphs;
}

function parseTabularSubstitutions(gsub: Buffer | undefined): Map<number, number> {
  const map = new Map<number, number>();
  if (!gsub) return map;
  const featureListOffset = gsub.readUInt16BE(6);
  const lookupListOffset = gsub.readUInt16BE(8);
  const featureCount = gsub.readUInt16BE(featureListOffset);
  const lookupIndices = new Set<number>();
  for (let i = 0; i < featureCount; i++) {
    const tag = gsub.subarray(featureListOffset + 2 + i * 6, featureListOffset + 6 + i * 6).toString("ascii");
    if (tag !== "tnum") continue;
    const featureOffset = featureListOffset + gsub.readUInt16BE(featureListOffset + 6 + i * 6);
    const lookupCount = gsub.readUInt16BE(featureOffset + 2);
    for (let j = 0; j < lookupCount; j++) lookupIndices.add(gsub.readUInt16BE(featureOffset + 4 + j * 2));
  }
  for (const lookupIndex of lookupIndices) {
    const lookupOffset = lookupListOffset + gsub.readUInt16BE(lookupListOffset + 2 + lookupIndex * 2);
    const lookupType = gsub.readUInt16BE(lookupOffset);
    const subtableCount = gsub.readUInt16BE(lookupOffset + 4);
    for (let s = 0; s < subtableCount; s++) {
      let subtableOffset = lookupOffset + gsub.readUInt16BE(lookupOffset + 6 + s * 2);
      let effectiveType = lookupType;
      if (lookupType === 7) {
        effectiveType = gsub.readUInt16BE(subtableOffset + 2);
        subtableOffset += gsub.readUInt32BE(subtableOffset + 4);
      }
      if (effectiveType !== 1) continue;
      const format = gsub.readUInt16BE(subtableOffset);
      const covered = parseCoverage(gsub, subtableOffset + gsub.readUInt16BE(subtableOffset + 2));
      if (format === 1) {
        const delta = gsub.readInt16BE(subtableOffset + 4);
        for (const glyph of covered) map.set(glyph, (glyph + delta) & 0xffff);
      } else if (format === 2) {
        const count = gsub.readUInt16BE(subtableOffset + 4);
        for (let k = 0; k < count; k++) map.set(covered[k], gsub.readUInt16BE(subtableOffset + 6 + k * 2));
      }
    }
  }
  return map;
}

function normalizedWeight(fvar: Buffer | undefined, avar: Buffer | undefined, weight: number): number {
  if (!fvar) return 0;
  const axisOffset = fvar.readUInt16BE(4);
  const min = fvar.readInt32BE(axisOffset + 4) / 65536;
  const def = fvar.readInt32BE(axisOffset + 8) / 65536;
  const max = fvar.readInt32BE(axisOffset + 12) / 65536;
  let value = weight < def ? (weight - def) / (def - min) : weight > def ? (weight - def) / (max - def) : 0;
  value = Math.max(-1, Math.min(1, value));
  if (avar) {
    const count = avar.readUInt16BE(8);
    const points: [number, number][] = [];
    for (let i = 0; i < count; i++) {
      points.push([avar.readInt16BE(10 + i * 4) / 16384, avar.readInt16BE(12 + i * 4) / 16384]);
    }
    for (let i = 1; i < points.length; i++) {
      if (value <= points[i][0]) {
        const [x0, y0] = points[i - 1];
        const [x1, y1] = points[i];
        value = x1 === x0 ? y1 : y0 + ((value - x0) / (x1 - x0)) * (y1 - y0);
        break;
      }
    }
  }
  return value;
}

function horizontalVariationDelta(hvar: Buffer | undefined, coord: number, glyphId: number): number {
  if (!hvar || coord === 0) return 0;
  const ivsOffset = hvar.readUInt32BE(4);
  const mapOffset = hvar.readUInt32BE(8);
  let outer = 0;
  let inner = glyphId;
  if (mapOffset !== 0) {
    const format = hvar[mapOffset];
    const entryFormat = hvar[mapOffset + 1];
    const mapCount = format === 0 ? hvar.readUInt16BE(mapOffset + 2) : hvar.readUInt32BE(mapOffset + 2);
    const dataStart = mapOffset + (format === 0 ? 4 : 6);
    const index = Math.min(glyphId, mapCount - 1);
    const innerBits = (entryFormat & 0x0f) + 1;
    const entrySize = ((entryFormat >> 4) & 0x03) + 1;
    let packed = 0;
    for (let b = 0; b < entrySize; b++) packed = (packed << 8) | hvar[dataStart + index * entrySize + b];
    outer = packed >> innerBits;
    inner = packed & ((1 << innerBits) - 1);
  }
  const regionListOffset = ivsOffset + hvar.readUInt32BE(ivsOffset + 2);
  const axisCount = hvar.readUInt16BE(regionListOffset);
  const dataOffset = ivsOffset + hvar.readUInt32BE(ivsOffset + 8 + outer * 4);
  const itemCount = hvar.readUInt16BE(dataOffset);
  if (inner >= itemCount) return 0;
  const wordCountRaw = hvar.readUInt16BE(dataOffset + 2);
  const longWords = (wordCountRaw & 0x8000) !== 0;
  const wordCount = wordCountRaw & 0x7fff;
  const regionIndexCount = hvar.readUInt16BE(dataOffset + 4);
  const regionIndices: number[] = [];
  for (let i = 0; i < regionIndexCount; i++) regionIndices.push(hvar.readUInt16BE(dataOffset + 6 + i * 2));
  const rowSize = longWords
    ? wordCount * 4 + (regionIndexCount - wordCount) * 2
    : wordCount * 2 + (regionIndexCount - wordCount);
  let pos = dataOffset + 6 + regionIndexCount * 2 + inner * rowSize;
  let delta = 0;
  for (let i = 0; i < regionIndexCount; i++) {
    let raw: number;
    if (longWords) {
      raw = i < wordCount ? hvar.readInt32BE(pos) : hvar.readInt16BE(pos);
      pos += i < wordCount ? 4 : 2;
    } else {
      raw = i < wordCount ? hvar.readInt16BE(pos) : hvar.readInt8(pos);
      pos += i < wordCount ? 2 : 1;
    }
    const regionOffset = regionListOffset + 4 + regionIndices[i] * axisCount * 6;
    const start = hvar.readInt16BE(regionOffset) / 16384;
    const peak = hvar.readInt16BE(regionOffset + 2) / 16384;
    const end = hvar.readInt16BE(regionOffset + 4) / 16384;
    let scalar = 1;
    if (peak === 0 || coord < start || coord > end) scalar = 0;
    else if (coord < peak) scalar = (coord - start) / (peak - start);
    else if (coord > peak) scalar = (end - coord) / (end - peak);
    delta += raw * scalar;
  }
  return delta;
}

interface ParsedFace {
  weightMin: number;
  weightMax: number;
  sizeAdjust: number;
  /** Lo que fija el alto de un renglón, en porcentaje del cuerpo: `ascent-override`, `descent-override` y `line-gap-override`. */
  line?: { ascent: number; descent: number; gap: number };
  filePath: string;
  ranges: [number, number][];
}

function parseUnicodeRanges(value: string): [number, number][] {
  return value.split(",").map((part) => {
    const match = /U\+([0-9A-Fa-f]+)(?:-([0-9A-Fa-f]+))?/.exec(part.trim());
    if (!match) throw new Error(`Rango unicode inválido: ${part}`);
    const start = parseInt(match[1], 16);
    const end = match[2] ? parseInt(match[2], 16) : start;
    return [start, end];
  });
}

function parseFontFaces(cssPath: string): ParsedFace[] {
  const css = readFileSync(cssPath, "utf8");
  const faces: ParsedFace[] = [];
  for (const block of css.matchAll(/@font-face\s*\{([^}]+)\}/g)) {
    const body = block[1];
    const weightMatch = /font-weight:\s*(\d+)(?:\s+(\d+))?\s*;/.exec(body);
    const percent = (name: string) => Number(new RegExp(`(?<![\\w-])${name}:\\s*([\\d.]+)%\\s*;`).exec(body)?.[1] ?? NaN);
    const urlMatch = /url\(["']?([^"')]+)["']?\)/.exec(body);
    const rangeMatch = /unicode-range:\s*([^;]+);/.exec(body);
    if (!weightMatch || !urlMatch || !rangeMatch) continue;
    const weightMin = Number(weightMatch[1]);
    const weightMax = weightMatch[2] ? Number(weightMatch[2]) : weightMin;
    faces.push({
      weightMin,
      weightMax,
      sizeAdjust: percent("size-adjust"),
      line: { ascent: percent("ascent-override"), descent: percent("descent-override"), gap: percent("line-gap-override") },
      filePath: path.join(nodeModulesDir, urlMatch[1]),
      ranges: parseUnicodeRanges(rangeMatch[1]),
    });
  }
  return faces;
}

function rangeCovers(ranges: readonly [number, number][], codePoint: number): boolean {
  return ranges.some(([start, end]) => codePoint >= start && codePoint <= end);
}

interface FontFaceMetrics {
  sizeAdjust: number;
  ranges: [number, number][];
  advanceOf: (codePoint: number, weight: number, tabular: boolean) => number | null;
}

const metricsCache = new Map<string, FontFaceMetrics>();

function loadFaceMetrics(face: ParsedFace): FontFaceMetrics {
  const cacheKey = `${face.filePath}|${face.sizeAdjust}`;
  const existing = metricsCache.get(cacheKey);
  if (existing) return existing;
  const tables = readWoff2Tables(face.filePath);
  const upm = tables.get("head")!.readUInt16BE(18);
  const numHMetrics = tables.get("hhea")!.readUInt16BE(34);
  const hmtx = tables.get("hmtx")!;
  const cmap = parseCmap(tables.get("cmap")!);
  const tnum = parseTabularSubstitutions(tables.get("GSUB"));
  const fvar = tables.get("fvar");
  const avar = tables.get("avar");
  const hvar = tables.get("HVAR");
  const built: FontFaceMetrics = {
    sizeAdjust: face.sizeAdjust,
    ranges: face.ranges,
    advanceOf(codePoint, weight, tabular) {
      if (!rangeCovers(face.ranges, codePoint)) return null;
      let glyphId = cmap.get(codePoint);
      if (glyphId === undefined) return null;
      if (tabular && tnum.has(glyphId)) glyphId = tnum.get(glyphId)!;
      const base = hmtx.readUInt16BE(Math.min(glyphId, numHMetrics - 1) * 4);
      const coord = normalizedWeight(fvar, avar, weight);
      return ((base + horizontalVariationDelta(hvar, coord, glyphId)) / upm) * (face.sizeAdjust / 100);
    },
  };
  metricsCache.set(cacheKey, built);
  return built;
}

/** Lo que mide un carácter con la letra elegida, o con Inter si la elegida no lo trae. */
function advanceWith(faces: readonly FontFaceMetrics[], fallback: FontFaceMetrics, codePoint: number, weight: number, tabular: boolean): number {
  for (const face of [...faces, fallback]) {
    const width = face.advanceOf(codePoint, weight, tabular);
    if (width !== null) return width;
  }
  throw new Error(`Falta glifo para U+${codePoint.toString(16)}`);
}

/** Cuántas veces aparece cada carácter en los textos de la app, en los dos idiomas: el ancho de todos juntos es la suma. */
function appLetters(): Map<number, number> {
  const letters = new Map<number, number>();
  const count = (value: unknown): void => {
    if (typeof value === "string") {
      for (const letter of value.replace(/\{\{[^}]*\}\}|<[^>]*>/g, "")) letters.set(letter.codePointAt(0)!, (letters.get(letter.codePointAt(0)!) ?? 0) + 1);
    } else if (value && typeof value === "object") Object.values(value).forEach(count);
  };
  for (const file of readdirSync(path.join(frontRoot, "src"), { recursive: true, encoding: "utf8" })) {
    if (/(?:^|[\\/])locales[\\/](?:es|en)[\\/][^\\/]+\.json$/.test(file)) count(JSON.parse(readFileSync(path.join(frontRoot, "src", file), "utf8")));
  }
  return letters;
}

describe("letras de Marca (F4)", () => {
  it("mantiene el catálogo cerrado de siete letras con paridad con el back y licencia OFL-1.1", () => {
    expect(brandFonts).toHaveLength(7);
    expect(brandFonts.map((font) => font.key)).toEqual([...brandFontKeys]);
    expect(defaultBrandFont).toBe("inter");
    expect(resolveBrandFont(null)).toBe("inter");
    expect(resolveBrandFont(undefined)).toBe("inter");
    expect(resolveBrandFont("desconocida")).toBe("inter");
    expect(brandFontStack("desconocida")).toBe(brandFontStack("inter"));
    expect(brandFontStack("poppins")).toContain('"Brand Poppins"');
    expect(brandFontStack("poppins")).toContain('"Inter Variable"');

    if (existsSync(backBrandFontCs)) {
      const source = readFileSync(backBrandFontCs, "utf8");
      const backendKeys = [...source.matchAll(/public const string \w+Key = "([^"]+)";/g)].map((match) => match[1]);
      expect(brandFontKeys).toEqual(backendKeys);
    }

    for (const font of brandFonts) {
      const pkgPath = path.join(nodeModulesDir, font.packageName, "package.json");
      const licensePath = path.join(nodeModulesDir, font.packageName, "LICENSE");
      expect(existsSync(pkgPath), `Falta paquete ${font.packageName}`).toBe(true);
      expect(existsSync(licensePath), `Falta licencia OFL en ${font.packageName}`).toBe(true);
      const pkg = JSON.parse(readFileSync(pkgPath, "utf8")) as { license: string };
      expect(pkg.license).toBe("OFL-1.1");
    }
  });

  // La OFL pide que cada copia lleve el aviso de su autor y la licencia. Los `.woff2` traen solo el aviso.
  it("publica con la app el aviso y la licencia de las siete", () => {
    const flat = (text: string) => text.replace(/\s+/g, " ").trim();
    const published = flat(readFileSync(path.join(frontRoot, "public/licencias-letras.txt"), "utf8"));
    for (const font of brandFonts) {
      const license = readFileSync(path.join(nodeModulesDir, font.packageName, "LICENSE"), "utf8");
      expect(published, `Falta el aviso de ${font.label}`).toContain(`${font.label} ${flat(license.split("\n")[0])}`);
      expect(published, `Falta la licencia de ${font.label}`).toContain(flat(license.slice(license.indexOf("SIL OPEN FONT LICENSE"))));
    }
  });

  it("descarga solo la letra elegida, conserva Inter sin pedir red y reintenta si falla", async () => {
    const spies: Record<DynamicBrandFontKey, ReturnType<typeof vi.fn<() => Promise<unknown>>>> = {
      "public-sans": vi.fn(async () => ({})),
      "ibm-plex-sans": vi.fn(async () => ({})),
      "source-sans-3": vi.fn(async () => ({})),
      "hanken-grotesk": vi.fn(async () => ({})),
      "nunito-sans": vi.fn(async () => ({})),
      "poppins": vi.fn(async () => ({})),
    };
    const load = createBrandFontLoader(spies as BrandFontLoaders);

    expect(await load("inter")).toBe("inter");
    expect(await load("otra-del-futuro")).toBe("inter");
    for (const spy of Object.values(spies)) expect(spy).not.toHaveBeenCalled();

    expect(await load("poppins")).toBe("poppins");
    expect(await load("poppins")).toBe("poppins");
    expect(spies.poppins).toHaveBeenCalledTimes(1);
    expect(spies["public-sans"]).not.toHaveBeenCalled();
    expect(spies["ibm-plex-sans"]).not.toHaveBeenCalled();
    expect(spies["source-sans-3"]).not.toHaveBeenCalled();
    expect(spies["hanken-grotesk"]).not.toHaveBeenCalled();
    expect(spies["nunito-sans"]).not.toHaveBeenCalled();

    spies["public-sans"].mockRejectedValueOnce(new Error("sin red"));
    await expect(load("public-sans")).rejects.toThrow("sin red");
    expect(await load("public-sans")).toBe("public-sans");
    expect(spies["public-sans"]).toHaveBeenCalledTimes(2);

    // Ninguna de las seis letras extra entra en el paquete inicial por import estático.
    const mainSource = readFileSync(path.join(frontRoot, "src/main.tsx"), "utf8");
    const fontsSource = readFileSync(path.join(brandDir, "fonts.ts"), "utf8");
    for (const font of brandFonts.filter((entry) => entry.stylesheet !== null)) {
      expect(mainSource).not.toContain(font.packageName);
      expect(fontsSource).not.toMatch(new RegExp(`^import\\s+["'].*${font.stylesheet}["']`, "m"));
    }
  });

  it("declara cada hoja con archivos locales, font-display swap y sus medidas", () => {
    for (const font of brandFonts) {
      if (!font.stylesheet) continue;
      const cssPath = path.join(brandDir, font.stylesheet);
      const css = readFileSync(cssPath, "utf8");
      expect(css).not.toMatch(/https?:\/\//i);
      const faces = parseFontFaces(cssPath);
      expect(faces.length).toBeGreaterThanOrEqual(2);
      expect(css).toContain(`font-family: "${font.family}"`);
      expect(css).toContain("font-display: swap;");
      for (const face of faces) {
        expect(face.sizeAdjust, `${font.key} no declara size-adjust`).toBeGreaterThan(0);
        expect(existsSync(face.filePath), `Falta archivo ${face.filePath}`).toBe(true);
      }
    }
  });

  // El alto de un renglón sale de estas tres medidas: sin ellas, al llegar la letra la pantalla cambiaba de alto.
  it("mide el mismo renglón que Inter con cualquiera de las siete", () => {
    const inter = readWoff2Tables(interFile);
    const em = inter.get("head")!.readUInt16BE(18) / 100;
    const [ascent, descent, gap] = [4, 6, 8].map((offset) => Math.abs(inter.get("hhea")!.readInt16BE(offset)) / em);
    for (const font of brandFonts.filter((entry) => entry.stylesheet !== null)) {
      for (const { line, sizeAdjust, weightMin } of parseFontFaces(path.join(brandDir, font.stylesheet!))) {
        const face = `${font.key} desde ${weightMin}`;
        // El navegador también escala estas medidas con `size-adjust`.
        expect.soft(line!.ascent * sizeAdjust / 100, `${face}: ascent-override`).toBeCloseTo(ascent, 1);
        expect.soft(line!.descent * sizeAdjust / 100, `${face}: descent-override`).toBeCloseTo(descent, 1);
        expect.soft(line!.gap, `${face}: line-gap-override`).toBe(gap);
      }
    }
  });

  it("mantiene las siete letras dentro del 1 % del ancho de Inter en las cuatro gruesas, y con cifras tabulares iguales", () => {
    const interFallback = loadFaceMetrics({
      weightMin: 100,
      weightMax: 900,
      sizeAdjust: 100,
      filePath: interFile,
      ranges: [[0x0000, 0x00ff], [0x2000, 0x206f], [0x20ac, 0x20ac], [0x2191, 0x2193], [0x2212, 0x2215]],
    });
    const letters = [...appLetters()].filter(([codePoint]) => interFallback.advanceOf(codePoint, 400, false) !== null);
    expect(letters.reduce((total, [, times]) => total + times, 0)).toBeGreaterThan(50_000);
    const measure = (stack: readonly FontFaceMetrics[], weight: number) =>
      letters.reduce((total, [codePoint, times]) => total + times * advanceWith(stack, interFallback, codePoint, weight, false), 0);

    for (const font of brandFonts) {
      const parsed = font.stylesheet ? parseFontFaces(path.join(brandDir, font.stylesheet)) : [];
      for (const weight of [400, 500, 600, 700]) {
        const active = parsed
          .filter((face) => weight >= face.weightMin && weight <= face.weightMax)
          .map(loadFaceMetrics);
        const stack = active.length > 0 ? active : [interFallback];

        const difference = (measure(stack, weight) / measure([interFallback], weight) - 1) * 100;
        expect.soft(Math.abs(difference), `${font.key} peso ${weight} difiere ${difference.toFixed(2)} % de Inter (máximo 1 %)`)
          .toBeLessThanOrEqual(1);

        const digitWidths = Array.from({ length: 10 }, (_, digit) =>
          advanceWith(stack, interFallback, 0x30 + digit, weight, true),
        );
        const spread = Math.max(...digitWidths) - Math.min(...digitWidths);
        expect(
          spread,
          `${font.key} peso ${weight} tiene cifras tabulares desparejas (diferencia ${spread.toFixed(4)} em)`,
        ).toBeLessThan(1e-4);
      }
    }
  });
});
