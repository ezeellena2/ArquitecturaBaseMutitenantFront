/** Catálogo cerrado de las siete letras de Marca, con su `size-adjust` frente a Inter y carga bajo demanda. */

export const brandFontKeys = [
  "inter",
  "public-sans",
  "ibm-plex-sans",
  "source-sans-3",
  "hanken-grotesk",
  "nunito-sans",
  "poppins",
] as const;

export type BrandFontKey = (typeof brandFontKeys)[number];

export type DynamicBrandFontKey = Exclude<BrandFontKey, "inter">;

export interface BrandFontDefinition {
  readonly key: BrandFontKey;
  readonly label: string;
  readonly family: string;
  /** Porcentaje de `size-adjust` aplicado en `@font-face` para igualar el ancho horizontal de Inter dentro del 1 %. */
  readonly sizeAdjust: number;
  readonly packageName: string;
  readonly stylesheet: string | null;
  readonly license: "OFL-1.1";
}

const baseFontStack = '"Inter Variable", Inter, ui-sans-serif, system-ui, sans-serif';

export const defaultBrandFont = "inter" as const;

export const brandFonts: readonly BrandFontDefinition[] = [
  {
    key: "inter",
    label: "Inter",
    family: "Inter Variable",
    sizeAdjust: 100,
    packageName: "@fontsource-variable/inter",
    stylesheet: null,
    license: "OFL-1.1",
  },
  {
    key: "public-sans",
    label: "Public Sans",
    family: "Brand Public Sans",
    sizeAdjust: 103.5,
    packageName: "@fontsource-variable/public-sans",
    stylesheet: "public-sans.css",
    license: "OFL-1.1",
  },
  {
    key: "ibm-plex-sans",
    label: "IBM Plex Sans",
    family: "Brand IBM Plex Sans",
    sizeAdjust: 105.4,
    packageName: "@fontsource-variable/ibm-plex-sans",
    stylesheet: "ibm-plex-sans.css",
    license: "OFL-1.1",
  },
  {
    key: "source-sans-3",
    label: "Source Sans 3",
    family: "Brand Source Sans 3",
    sizeAdjust: 114.6,
    packageName: "@fontsource-variable/source-sans-3",
    stylesheet: "source-sans-3.css",
    license: "OFL-1.1",
  },
  {
    key: "hanken-grotesk",
    label: "Hanken Grotesk",
    family: "Brand Hanken Grotesk",
    sizeAdjust: 106.4,
    packageName: "@fontsource-variable/hanken-grotesk",
    stylesheet: "hanken-grotesk.css",
    license: "OFL-1.1",
  },
  {
    key: "nunito-sans",
    label: "Nunito Sans",
    family: "Brand Nunito Sans",
    sizeAdjust: 106.8,
    packageName: "@fontsource-variable/nunito-sans",
    stylesheet: "nunito-sans.css",
    license: "OFL-1.1",
  },
  {
    key: "poppins",
    label: "Poppins",
    family: "Brand Poppins",
    sizeAdjust: 95.3,
    packageName: "@fontsource/poppins",
    stylesheet: "poppins.css",
    license: "OFL-1.1",
  },
] as const;

const fontsByKey = new Map<string, BrandFontDefinition>(brandFonts.map((font) => [font.key, font]));

export type BrandFontLoaders = Readonly<Record<DynamicBrandFontKey, () => Promise<unknown>>>;

const defaultFontLoaders: BrandFontLoaders = {
  "public-sans": () => import("./public-sans.css"),
  "ibm-plex-sans": () => import("./ibm-plex-sans.css"),
  "source-sans-3": () => import("./source-sans-3.css"),
  "hanken-grotesk": () => import("./hanken-grotesk.css"),
  "nunito-sans": () => import("./nunito-sans.css"),
  "poppins": () => import("./poppins.css"),
};

/** Resuelve una clave de letra conocida o vuelve a Inter si falta o pertenece a un despliegue más nuevo. */
export function resolveBrandFont(key: string | null | undefined): BrandFontKey {
  if (!key) return defaultBrandFont;
  return fontsByKey.get(key)?.key ?? defaultBrandFont;
}

/** Devuelve la ficha completa de la letra resuelta (o Inter por defecto). */
export function brandFontDefinition(key: string | null | undefined): BrandFontDefinition {
  return fontsByKey.get(resolveBrandFont(key)) ?? brandFonts[0];
}

/** Valor de `--font-sans` para la letra elegida; conserva Inter detrás mientras descarga y para símbolos o cifras de respaldo. */
export function brandFontStack(key: string | null | undefined): string {
  const font = brandFontDefinition(key);
  return font.key === defaultBrandFont ? baseFontStack : `"${font.family}", ${baseFontStack}`;
}

/** Crea un cargador memoizado que descarga solo la letra elegida y reintenta si falla la red. */
export function createBrandFontLoader(loaders: BrandFontLoaders): (key: string | null | undefined) => Promise<BrandFontKey> {
  const loaded = new Map<DynamicBrandFontKey, Promise<BrandFontKey>>();
  return (key) => {
    const resolved = resolveBrandFont(key);
    if (resolved === defaultBrandFont) return Promise.resolve(defaultBrandFont);
    const existing = loaded.get(resolved);
    if (existing) return existing;
    const pending = loaders[resolved]().then(
      () => resolved,
      (error: unknown) => {
        loaded.delete(resolved);
        throw error;
      },
    );
    loaded.set(resolved, pending);
    return pending;
  };
}

/** Descarga únicamente la hoja `@font-face` de la letra elegida; Inter ya viene en el paquete inicial. */
export const loadBrandFont = createBrandFontLoader(defaultFontLoaders);
