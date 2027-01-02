import { http, HttpResponse, type RequestHandler } from "msw";
import type { ReferenceData } from "@/shared/referenceData/referenceData";
import type { MeResponse } from "@/shared/api/types";
import { liveNoticePaths } from "./liveNotices.ts";
import { platformJobsHandlers } from "./platformJobs.ts";
import { platformPermissionsFixture } from "./platformPermissions.ts";
import { platformWhatsAppSettingsFixture } from "./platformSettings.ts";

export function meHandlerFor(user: MeResponse): RequestHandler {
  return http.get("/api/me", () => HttpResponse.json(user));
}

// Fixture solo para tests: los datos del producto llegan de los JSON del backend.
export function referenceDataFixture(culture = "es-AR"): ReferenceData {
  const english = culture === "en-US";
  return {
    culture,
    currencies: [{
      code: "ARS", numericCode: "032", minorUnits: 2, symbol: "$",
      displaySymbol: english ? "ARS" : "$", name: english ? "Argentine Peso" : "Peso argentino",
      namePlural: english ? "Argentine pesos" : "Pesos argentinos", isEnabled: true, sortOrder: 1,
    }],
    countries: [{
      code: "AR", alpha3: "ARG", numericCode: "032", callingCode: "54",
      defaultCurrencyCode: "ARS", defaultTimeZoneId: "America/Argentina/Buenos_Aires",
      name: "Argentina", isEnabled: true, sortOrder: 1,
    }],
    timeZones: [{
      id: "America/Argentina/Buenos_Aires", countryCodes: ["AR"], city: "Buenos Aires", countryTimeName: "hora de Argentina",
      isEnabled: true, sortOrder: 1,
    }, {
      id: "America/Argentina/Cordoba", countryCodes: ["AR"], city: "Córdoba", countryTimeName: "hora de Argentina",
      isEnabled: true, sortOrder: 2,
    }],
    cultures: [
      {
        code: "es-AR", languageCode: "es", countryCode: "AR", datePattern: "dd/MM/yyyy",
        timePattern: "HH:mm", dateTimePattern: "dd/MM/yyyy, HH:mm",
        amDesignator: "a. m.", pmDesignator: "p. m.",
        decimalSeparator: ",", groupSeparator: ".", currencyPattern: "{symbol} {number}",
        percentPattern: "{number}%", fallbackCulture: null, isDefault: true,
        name: english ? "Spanish (Argentina)" : "Español (Argentina)", isEnabled: true, sortOrder: 1,
      },
      {
        code: "en-US", languageCode: "en", countryCode: "US", datePattern: "MM/dd/yyyy",
        timePattern: "h:mm tt", dateTimePattern: "MM/dd/yyyy, h:mm tt",
        amDesignator: "AM", pmDesignator: "PM",
        decimalSeparator: ".", groupSeparator: ",", currencyPattern: "{symbol}{number}",
        percentPattern: "{number}%", fallbackCulture: "es-AR", isDefault: false,
        name: english ? "English (United States)" : "Inglés (Estados Unidos)", isEnabled: true, sortOrder: 2,
      },
    ],
    taxIdTypes: [{
      code: "AR-CUIT", countryCode: "AR", label: "CUIT", mask: "99-99999999-9",
      validatorKey: "ar-cuit-mod11", appliesTo: "Both",
      // En este tipo, el nombre traducido coincide en ambas culturas.
      name: "CUIT", isEnabled: true, sortOrder: 1,
    }],
  };
}

export const handlers: RequestHandler[] = [
  ...liveNoticePaths.map((pathname) => http.get(pathname, () => new HttpResponse(null, { status: 204 }))),
  // La portada anónima consulta el directorio; cada test con empresas reemplaza esta proyección vacía.
  http.get("/api/directory", () => HttpResponse.json({ items: [], page: 1, pageSize: 10, totalCount: 0, totalPages: 0, hasPrevious: false, hasNext: false })),
  http.get("/api/home", () => HttpResponse.json({ organization: null, companies: [], pending: [] })),
  // La campana de los tres accesos, como la responde el back hasta la B1: sin avisos. Cada test con avisos la reemplaza.
  http.get("/api/notifications", () => HttpResponse.json({ items: [], unread: 0 })),
  // El menú y el selector de carpetas de Formularios (E26): vacíos por defecto; cada test con carpetas los reemplaza.
  http.get("/api/organization/forms/folders/menu", () => HttpResponse.json({ canManageFolders: false, folders: [] })),
  http.get("/api/organization/forms/folders/options", () => HttpResponse.json({ items: [], page: 1, pageSize: 20, totalCount: 0, totalPages: 0, hasPrevious: false, hasNext: false })),
  // En Inicio el operador no tiene trabajos pendientes salvo que la prueba prepare un incidente.
  ...platformJobsHandlers({ upToDate: true }),
  // Los permisos de un operador con lo que incluye cada uno (260); quien pide los tiene todos.
  http.get("/api/platform/modules/requests/paged", () => HttpResponse.json({ page: 1, items: [], totalCount: 0 })),
  http.get("/api/platform/permissions", () => HttpResponse.json(platformPermissionsFixture())),
  http.get("/api/platform/settings/integrations/jira", () => HttpResponse.json({ version: 0, configured: false })),
  http.get("/api/platform/settings/integrations/openrouter", () => HttpResponse.json({ version: 0, configured: false })),
  // La sección «WhatsApp» de Plataforma › Configuración, que el módulo suma a la pantalla del núcleo.
  http.get("/api/platform/whatsapp/settings", () => HttpResponse.json(platformWhatsAppSettingsFixture)),
  // Como el back de hoy, sin el módulo de WhatsApp: se entra con correo y con Google.
  http.get("/api/auth/methods", () => HttpResponse.json({ channels: [{ key: "email", countries: [] }, { key: "google", countries: [] }] })),
  http.get("/api/me/login-methods", () => HttpResponse.json({ methods: [
    { id: "email-ana", type: "Email", value: "ana@example.test", isVerified: true, isPrimary: true, canRemove: false, canMakePrimary: false },
  ], canLinkGoogle: false, needsPersonalLoginMethod: false, accountDeletionGraceDays: 30, soleOwnerOrganizations: [] })),
  http.get("/api/reference-data", ({ request }) => {
    const culture = request.headers.get("accept-language") === "en-US" ? "en-US" : "es-AR";
    const etag = `"fixture-${culture}"`;
    if (request.headers.get("if-none-match") === etag) {
      return new HttpResponse(null, { status: 304, headers: { ETag: etag } });
    }
    return HttpResponse.json(referenceDataFixture(culture), { headers: { ETag: etag } });
  }),
];
