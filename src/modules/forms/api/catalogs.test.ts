import { readFileSync } from "node:fs";
import path from "node:path";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { server } from "@/test/mocks/server";
import {
  catalogOfferMaximumsQueryKey,
  catalogOfferPreviewQueryKey,
  catalogOffersQueryRoot,
  fetchCatalogItems,
  fetchCatalogOfferMaximums,
  fetchCatalogTemplate,
  previewCatalogOffer,
} from "./catalogs";
import type {
  FormCatalogOfferMaximumsRequest,
  FormCatalogOfferMaximumsResponse,
  FormCatalogOfferPreviewRequest,
  FormCatalogOfferPreviewResponse,
} from "./types";

const base = "/api/organization/forms/catalogs";
const contractsRoot = path.resolve(import.meta.dirname, "../../../../../ArquitecturaBaseMutitenant/docs/contracts");

// E13: el filtro `ids` de las opciones (para nombrar las de una fuente) y `catalogId` de la plantilla.
describe("Contrato HTTP de los catálogos (E13)", () => {
  it("las opciones piden `ids` repetido, una vez por opción, junto a la página y el estado", async () => {
    const urls: URL[] = [];
    server.use(http.get(`${base}/c-zonas/items`, ({ request }) => {
      urls.push(new URL(request.url));
      return HttpResponse.json({ items: [], page: 1, pageSize: 100, totalCount: 0, totalPages: 0, hasPrevious: false, hasNext: false });
    }));
    await fetchCatalogItems("c-zonas", { page: 1, pageSize: 100, status: "All", ids: ["i-norte", "i-sur"] });
    await fetchCatalogItems("c-zonas", { page: 1, pageSize: 20 });
    expect(urls[0].searchParams.getAll("ids")).toEqual(["i-norte", "i-sur"]);
    expect(urls[0].searchParams.get("status")).toBe("All");
    expect(urls[1].searchParams.has("ids")).toBe(false);
  });

  it("la plantilla pide `catalogId` solo si se lo pasa", async () => {
    const urls: URL[] = [];
    server.use(http.get(`${base}/template`, ({ request }) => { urls.push(new URL(request.url)); return new HttpResponse(new Blob(["xlsx"])); }));
    await fetchCatalogTemplate("Text", "c-prov");
    await fetchCatalogTemplate("WholeNumber");
    expect(Object.fromEntries(urls[0].searchParams)).toEqual({ valueType: "Text", catalogId: "c-prov" });
    expect(Object.fromEntries(urls[1].searchParams)).toEqual({ valueType: "WholeNumber" });
  });
});

const offerPreviewStatusSchema = z.enum(["Ready", "RecipientDataMissing", "FilterUnavailable"]);

const offerPreviewOptionSchema = z.strictObject({
  text: z.string(),
  detail: z.string().nullable().optional(),
});

const offerPreviewSchema = z.strictObject({
  status: offerPreviewStatusSchema,
  total: z.number().int(),
  options: z.array(offerPreviewOptionSchema).max(20),
  missingData: z.string().nullable().optional(),
}) satisfies z.ZodType<FormCatalogOfferPreviewResponse>;

const missingCountSchema = z.strictObject({
  personDataId: z.guid(),
  name: z.string(),
  count: z.number().int(),
});

const offerMaximumsSchema = z.strictObject({
  max: z.number().int(),
  maxLabel: z.string().nullable().optional(),
  limit: z.number().int(),
  peopleWithoutData: z.array(missingCountSchema).max(20),
}) satisfies z.ZodType<FormCatalogOfferMaximumsResponse>;

const offerResponseSchemasByRoute: Readonly<Record<string, z.ZodType>> = {
  "POST /api/organization/forms/catalogs/{id}/offer-previews 200": offerPreviewSchema,
  "POST /api/organization/forms/catalogs/{id}/offer-maximums 200": offerMaximumsSchema,
};

// E16: «Como si lo recibiera» y el máximo por persona de una pregunta con filtros sin guardar; solo leen.
describe("Contrato HTTP de los catálogos (E16 · F1)", () => {
  const zona = "00000000-0000-4000-8000-000000000016";
  const tipo = "00000000-0000-4000-8000-000000000301";
  const sample = "00000000-0000-4000-8000-000000000401";
  const previewRequest: FormCatalogOfferPreviewRequest = {
    sampleMemberId: sample,
    multiple: false,
    filters: [
      { fieldId: tipo, mode: "fixed", value: "Mayorista" },
      { fieldId: zona, mode: "recipient", personDataId: "00000000-0000-4000-8000-000000000501" },
    ],
    presentation: null,
  };
  const maximumsRequest: FormCatalogOfferMaximumsRequest = { multiple: true, filters: previewRequest.filters };

  it("arma las claves por catálogo y pedido bajo catalogOffersQueryRoot, dentro de catalogsQueryRoot", () => {
    expect(catalogOffersQueryRoot).toEqual(["forms", "catalogs", "offers"]);
    expect(catalogOfferPreviewQueryKey("c-prov", previewRequest)).toEqual(["forms", "catalogs", "offers", "previews", "c-prov", previewRequest]);
    expect(catalogOfferMaximumsQueryKey("c-prov", maximumsRequest)).toEqual(["forms", "catalogs", "offers", "maximums", "c-prov", maximumsRequest]);
  });

  it("manda los filtros sin guardar en el cuerpo JSON, con el id del catálogo codificado, y devuelve la respuesta", async () => {
    const calls: Array<{ path: string; search: string; idem: string | null; body: unknown }> = [];
    const preview: FormCatalogOfferPreviewResponse = { status: "RecipientDataMissing", total: 0, options: [], missingData: "Zona" };
    const maximums: FormCatalogOfferMaximumsResponse = {
      max: 61, maxLabel: "Norte, Mayorista", limit: 50, peopleWithoutData: [{ personDataId: zona, name: "Zona", count: 2 }],
    };
    server.use(
      http.post(`${base}/:id/offer-previews`, async ({ request }) => {
        const url = new URL(request.url);
        calls.push({ path: url.pathname, search: url.search, idem: request.headers.get("Idempotency-Key"), body: await request.json() });
        return HttpResponse.json(preview);
      }),
      http.post(`${base}/:id/offer-maximums`, async ({ request }) => {
        const url = new URL(request.url);
        calls.push({ path: url.pathname, search: url.search, idem: request.headers.get("Idempotency-Key"), body: await request.json() });
        return HttpResponse.json(maximums);
      }),
    );

    await expect(previewCatalogOffer("c/prov", previewRequest)).resolves.toEqual(preview);
    await expect(fetchCatalogOfferMaximums("c/prov", maximumsRequest)).resolves.toEqual(maximums);

    expect(calls).toEqual([
      { path: `${base}/c%2Fprov/offer-previews`, search: "", idem: null, body: previewRequest },
      { path: `${base}/c%2Fprov/offer-maximums`, search: "", idem: null, body: maximumsRequest },
    ]);
  });

  it("valida con zod estricto contra openapi.json y examples/forms.json las dos respuestas", () => {
    const openapi = JSON.parse(readFileSync(path.join(contractsRoot, "openapi.json"), "utf8")) as {
      paths: Record<string, unknown>;
      components: { schemas: Record<string, { properties?: Record<string, unknown>; enum?: unknown[] }> };
    };
    expect(openapi.paths).toHaveProperty(["/api/organization/forms/catalogs/{id}/offer-previews"]);
    expect(openapi.paths).toHaveProperty(["/api/organization/forms/catalogs/{id}/offer-maximums"]);
    for (const [name, schema] of [
      ["FormCatalogOfferPreviewResponse", offerPreviewSchema],
      ["FormCatalogOfferPreviewOption", offerPreviewOptionSchema],
      ["FormCatalogOfferMaximumsResponse", offerMaximumsSchema],
      ["FormPersonDataMissingCount", missingCountSchema],
    ] as const) {
      expect(Object.keys(schema.shape).sort(), name).toEqual(Object.keys(openapi.components.schemas[name].properties ?? {}).sort());
    }
    expect(openapi.components.schemas.FormCatalogOfferPreviewStatus.enum).toEqual(offerPreviewStatusSchema.options);

    const recorded = JSON.parse(readFileSync(path.join(contractsRoot, "examples/forms.json"), "utf8")) as {
      examples: Array<{ name?: string; method: string; path: string; status: number; body?: unknown }>;
    };
    for (const example of recorded.examples) {
      const schema = offerResponseSchemasByRoute[`${example.method} ${example.path} ${example.status}`];
      if (!schema) continue;
      const result = schema.safeParse(example.body);
      expect(result.success, `${example.method} ${example.path} (${example.name ?? ""}): ${result.success ? "" : result.error.message}`).toBe(true);
    }

    expect(offerPreviewSchema.safeParse({ status: "Ready", total: 1, options: [{ text: "Norte", detail: null }], missingData: null }).success).toBe(true);
    expect(offerPreviewSchema.safeParse({ status: "ready", total: 1, options: [] }).success).toBe(false);
    expect(offerMaximumsSchema.safeParse({ max: 3, limit: 50, peopleWithoutData: [], count: 3 }).success).toBe(false);
  });
});
