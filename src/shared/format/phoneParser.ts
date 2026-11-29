export type ParsedPhoneNumber = {
  country?: string;
  formatNational: () => string;
  formatInternational: () => string;
};

export type PhoneParser = (value: string) => ParsedPhoneNumber | undefined;

let cachedParser: PhoneParser | null = null;
let loadingParser: Promise<PhoneParser> | null = null;
const listeners = new Set<() => void>();

/** Devuelve el parser telefónico si ya cargó en memoria; si no, `null`. */
export function getPhoneParser(): PhoneParser | null {
  return cachedParser;
}

export function isPhoneParserLoaded(): boolean {
  return cachedParser !== null;
}

export function subscribePhoneParser(notify: () => void): () => void {
  listeners.add(notify);
  return () => listeners.delete(notify);
}

/** Carga `libphonenumber-js` bajo demanda para que el arranque público no descargue su catálogo de países. */
export function loadPhoneParser(): Promise<PhoneParser> {
  if (cachedParser) return Promise.resolve(cachedParser);
  if (!loadingParser) {
    loadingParser = import("libphonenumber-js")
      .then((module) => {
        cachedParser = module.parsePhoneNumberFromString;
        for (const notify of listeners) notify();
        return cachedParser;
      })
      .catch((error: unknown) => {
        loadingParser = null;
        throw error;
      });
  }
  return loadingParser;
}
