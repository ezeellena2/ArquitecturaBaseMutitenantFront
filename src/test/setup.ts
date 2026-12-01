import "@testing-library/jest-dom/vitest";
import "vitest-axe/extend-expect";
import * as axeMatchers from "vitest-axe/matchers";
import type { AxeMatchers } from "vitest-axe";
import { configure } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, beforeEach, expect } from "vitest";
import { loadPhoneParser } from "@/shared/format/phoneParser";
import i18n from "@/shared/i18n";
import { referenceDataFixture } from "./mocks/handlers";
import { server } from "./mocks/server";
import { resetBetweenTests } from "./utils/isolation";
import { namespacePreload } from "./utils/namespacePreload";

declare module "vitest" {
  interface Matchers<R extends void | Promise<void> = void | Promise<void>, T = unknown> extends AxeMatchers {
    // vitest-axe 0.1.0 amplía el namespace Vi de Vitest anterior; Vitest 5 amplía este.
  }
}

expect.extend(axeMatchers);

// JSDOM puede devolver Document como relatedTarget al retirar el control que tenía foco.
// El navegador deja ese retorno vacío; Sonner conserva sólo elementos a los que puede volver.
document.addEventListener("focusin", (event) => {
  if (event instanceof FocusEvent && event.relatedTarget instanceof Document)
    Object.defineProperty(event, "relatedTarget", { value: null });
}, true);

// Cada llamada HTTP debe tener un handler explícito. Los handlers de sesión llegan en E3.
beforeAll(async () => {
  server.listen({ onUnhandledRequest: "error" });
  await loadPhoneParser();
});
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

// Cada test empieza sin la pantalla, el bloqueo de la vista ni los avisos del anterior (isolation.ts).
afterEach(resetBetweenTests);

// Los namespaces se descubren por archivos (núcleo y módulos). i18n queda sin cultura hasta que
// shared/referenceData entregue Cultures (o el test configure su fixture).
const localeModules = {
  ...import.meta.glob("../locales/*/*.json"),
  ...import.meta.glob("../modules/*/locales/*/*.json"),
};
const namespaces = [...new Set(Object.keys(localeModules).map((path) => path.split("/").at(-1)?.replace(".json", "") ?? ""))];
// La app carga cada namespace al usarlo (KAN-91). Los tests arrancan con todos en memoria en cada cultura del catálogo de
// prueba, como la app ya cargada: así cambiar de cultura no espera un import() ni muestra un instante la anterior. Un test
// del arranque real de los textos la apaga (namespacePreload.ts).
const fixtureCultures = referenceDataFixture().cultures.filter((culture) => culture.isEnabled);
beforeEach(async () => {
  if (!i18n.isInitialized || !namespacePreload.enabled) return;
  await i18n.loadNamespaces(namespaces);
  await i18n.loadLanguages([...new Set(fixtureCultures.map((culture) => culture.languageCode))]);
  for (const culture of fixtureCultures) for (const namespace of namespaces) {
    const bundle = i18n.getResourceBundle(culture.languageCode, namespace);
    if (bundle && !i18n.hasResourceBundle(culture.code, namespace)) i18n.addResourceBundle(culture.code, namespace, bundle, true, true);
  }
});

if (!globalThis.matchMedia) {
  globalThis.matchMedia = (query: string): MediaQueryList =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }) as MediaQueryList;
}

if (!globalThis.ResizeObserver) {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
}

if (!Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = () => {};
}

// JSDOM no implementa la captura de puntero usada por los selectores Radix.
if (!Element.prototype.hasPointerCapture) {
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.setPointerCapture = () => {};
  Element.prototype.releasePointerCapture = () => {};
}

configure({ asyncUtilTimeout: 3000 });
