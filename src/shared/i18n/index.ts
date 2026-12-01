import { moduleComposition } from "@/app/moduleComposition";
import i18n from "i18next";
import resourcesToBackend from "i18next-resources-to-backend";
import { useSyncExternalStore } from "react";
import { initReactI18next } from "react-i18next";
import { safeStorageGet, safeStorageSet } from "@/shared/hooks/safeStorage";
import esCommon from "../../locales/es/common.json";
import esErrors from "../../locales/es/errors.json";

export type CultureLocale = {
  code: string;
  languageCode: string;
  fallbackCulture: string | null;
  isEnabled: boolean;
  isDefault: boolean;
};

export const cultureStorageKey = "arquitecturabasemt.culture";

/// La cultura efectiva, una sola para los textos, los formatos, el catálogo y Accept-Language (frontend.md, «Idioma y
/// cultura»): la de la cuenta; si no, la que la persona eligió en este navegador; si no, la predeterminada del
/// catálogo. Solo vale una cultura habilitada.
export function resolveCulture({ account, chosen, cultures }: {
  account?: string | null;
  chosen?: string | null;
  cultures: readonly Pick<CultureLocale, "code" | "isEnabled" | "isDefault">[];
}): string {
  const enabled = cultures.filter((culture) => culture.isEnabled);
  const usable = (code: string | null | undefined) => enabled.find((culture) => culture.code === code)?.code;
  const fallback = enabled.find((culture) => culture.isDefault)?.code;
  if (!fallback) throw new Error("Cultures debe tener una cultura predeterminada habilitada");
  return usable(account) ?? usable(chosen) ?? fallback;
}

/// La cultura que la persona eligió en este navegador; con el almacenamiento bloqueado, la de esta sesión.
export function chosenCulture(): string | null {
  return safeStorageGet(cultureStorageKey);
}

// Los archivos de interfaz se cargan bajo demanda por idioma y namespace; solo common/errors iniciales quedan
// empaquetados para mostrar errores de arranque antes de que llegue `Cultures` (textos-y-traducciones.md).
const localeFiles = import.meta.glob<Record<string, unknown>>("../../locales/*/*.json", {
  import: "default",
});
let enabledCultures = new Map<string, CultureLocale>();
let defaultCulture: string | null = null;

function languageCodeOf(language: string): string {
  return enabledCultures.get(language)?.languageCode ?? language;
}

function hasLanguage(languageCode: string): boolean {
  return Boolean(localeFiles[`../../locales/${languageCode}/common.json`]);
}

// Lo de los módulos también llega al pedirlo (KAN-91): su registration.ts da un cargador por idioma y namespace.
async function loadResource(language: string, namespace: string): Promise<Record<string, unknown>> {
  const code = languageCodeOf(language);
  const loader = localeFiles[`../../locales/${code}/${namespace}.json`];
  const [base, ...extras] = await Promise.all([loader ? loader() : {},
    ...moduleComposition.map((module) => module.resources?.[code]?.[namespace]?.() ?? {})]);
  let merged: Record<string, unknown> = base;
  for (const extra of extras) merged = { ...merged, ...extra };
  return merged;
}

function fallbackFor(requested: string | undefined): string[] {
  if (defaultCulture === null) return ["es"];
  const fallback = requested === undefined ? null : enabledCultures.get(requested)?.fallbackCulture;
  return fallback && enabledCultures.has(fallback)
    ? [fallback, defaultCulture]
    : [defaultCulture];
}

void i18n
  .use(initReactI18next)
  .use(resourcesToBackend((language: string, namespace: string) => loadResource(language, namespace)))
  .init({
    resources: { es: { common: esCommon, errors: esErrors } },
    partialBundledLanguages: true,
    lng: "es",
    fallbackLng: fallbackFor,
    load: "currentOnly",
    ns: ["common", "errors"],
    defaultNS: "common",
    initAsync: false,
    interpolation: { escapeValue: false },
    react: { useSuspense: true },
  });

function syncDocumentLanguage(culture: string): void {
  const language = enabledCultures.get(culture)?.languageCode;
  if (language && typeof document !== "undefined") document.documentElement.lang = language;
}

i18n.on("languageChanged", syncDocumentLanguage);

/// La cultura efectiva que ya aplicó i18n; `null` hasta que llega el catálogo.
export function effectiveCulture(): string | null {
  return enabledCultures.has(i18n.language) ? i18n.language : null;
}

function onLanguageChanged(notify: () => void): () => void {
  i18n.on("languageChanged", notify);
  return () => i18n.off("languageChanged", notify);
}

/// La cultura efectiva en un componente: la usan los formatos, el catálogo y las pantallas que la mandan a la API.
export function useEffectiveCulture(): string | null {
  return useSyncExternalStore(onLanguageChanged, effectiveCulture, effectiveCulture);
}

// Se llama cuando llega el catálogo, con la cultura efectiva (resolveCulture); sin ella, la de este navegador o la
// predeterminada. Precarga los namespaces ya activos antes de cambiar la cultura para evitar parpadeos de Suspense.
export async function configureI18n(cultures: readonly CultureLocale[], culture?: string | null): Promise<void> {
  const enabled = cultures.filter((entry) => entry.isEnabled);
  const defaults = enabled.filter((entry) => entry.isDefault);
  if (defaults.length !== 1) throw new Error("Cultures debe tener una sola cultura predeterminada habilitada");

  for (const entry of enabled) {
    if (!hasLanguage(entry.languageCode)) {
      throw new Error(`Faltan traducciones para ${entry.code}`);
    }
  }

  enabledCultures = new Map(enabled.map((entry) => [entry.code, entry]));
  defaultCulture = defaults[0].code;
  const chosen = culture && enabledCultures.has(culture) ? culture : resolveCulture({ chosen: chosenCulture(), cultures: enabled });

  const activeNamespaces = [...new Set([
    "common",
    "errors",
    ...(i18n.reportNamespaces?.getUsedNamespaces() ?? []),
    ...Object.keys(i18n.store.data[i18n.language] ?? {}),
    ...Object.keys(i18n.store.data[chosen] ?? {}),
  ])];
  await Promise.all(activeNamespaces.map(async (namespace) => {
    if (i18n.hasResourceBundle(chosen, namespace)) return;
    const bundle = await loadResource(chosen, namespace);
    i18n.addResourceBundle(chosen, namespace, bundle, true, true);
  }));

  await i18n.changeLanguage(chosen);
  syncDocumentLanguage(chosen);
}

/// La persona elige una cultura en este navegador (el idioma de las pantallas públicas, o la de su cuenta al guardarla).
export async function changeCulture(culture: string): Promise<void> {
  if (!enabledCultures.has(culture)) throw new Error(`La cultura ${culture} no está habilitada`);
  safeStorageSet(cultureStorageKey, culture);
  await i18n.changeLanguage(culture);
}

export default i18n;
