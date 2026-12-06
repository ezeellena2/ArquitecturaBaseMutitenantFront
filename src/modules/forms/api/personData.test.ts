import { readFileSync } from "node:fs";
import path from "node:path";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { server } from "@/test/mocks/server";
import {
  createPersonData,
  fetchMemberPersonData,
  fetchPersonData,
  fetchPersonDataValues,
  memberPersonDataQueryKey,
  personDataCatalogOptions,
  personDataChoiceOptions,
  personDataListQueryKey,
  personDataOptions,
  personDataQueryRoot,
  personDataValuesQueryKey,
  updateMemberPersonData,
  updatePersonData,
} from "./personData";
import type {
  FormMemberPersonDataResponse,
  FormPersonDataCatalogRow,
  FormPersonDataChoiceRow,
  FormPersonDataOptionRow,
  FormPersonDataRow,
  FormPersonDataValuesRow,
  PagedResultOfFormPersonDataRow,
  PagedResultOfFormPersonDataValuesRow,
} from "./types";

const base = "/api/organization/forms/person-data";
const contractsRoot = path.resolve(import.meta.dirname, "../../../../../ArquitecturaBaseMutitenant/docs/contracts");

interface OpenApiSchema { properties?: Record<string, unknown>; enum?: unknown[] }
interface OpenApi {
  paths: Record<string, Record<string, unknown>>;
  components: { schemas: Record<string, OpenApiSchema> };
}
const openapi = JSON.parse(readFileSync(path.join(contractsRoot, "openapi.json"), "utf8")) as OpenApi;

const personDataTypeSchema = z.enum(["Text", "Catalog"]);
const userStateSchema = z.enum(["Active", "PendingDeletion", "Invited", "Expired", "Inactive"]);

function pagedOf<T extends z.ZodType>(item: T) {
  return z.strictObject({
    items: z.array(item),
    page: z.number().int(),
    pageSize: z.number().int(),
    totalCount: z.number().int(),
    totalPages: z.number().int().optional(),
    hasPrevious: z.boolean().optional(),
    hasNext: z.boolean().optional(),
  });
}

const personDataRowSchema = z.strictObject({
  id: z.guid(),
  key: z.string(),
  name: z.string(),
  type: personDataTypeSchema,
  catalogId: z.guid().nullable().optional(),
  catalogName: z.string().nullable().optional(),
  isActive: z.boolean(),
  usedBy: z.array(z.string()).max(5).nullable().optional(),
  usedByCount: z.number().int(),
  valueCount: z.number().int(),
  version: z.number().int(),
}) satisfies z.ZodType<FormPersonDataRow>;

const catalogRowSchema = z.strictObject({
  id: z.guid(),
  name: z.string(),
  optionsCount: z.number().int(),
}) satisfies z.ZodType<FormPersonDataCatalogRow>;

const optionRowSchema = z.strictObject({
  id: z.guid(),
  name: z.string(),
  catalogId: z.guid().nullable().optional(),
}) satisfies z.ZodType<FormPersonDataOptionRow>;

const choiceRowSchema = z.strictObject({
  id: z.guid(),
  text: z.string(),
}) satisfies z.ZodType<FormPersonDataChoiceRow>;

// Precisión 1: al leer, cada valor es {value, label, inactive}, con `inactive` siempre presente.
const valueSchema = z.strictObject({
  value: z.string(),
  label: z.string(),
  inactive: z.boolean(),
});

const valuesRowSchema = z.strictObject({
  memberId: z.guid(),
  name: z.string(),
  roles: z.array(z.string()),
  status: userStateSchema,
  values: z.record(z.guid(), valueSchema),
  version: z.number().int().nullable().optional(),
}) satisfies z.ZodType<FormPersonDataValuesRow>;

const definitionSchema = z.strictObject({
  id: z.guid(),
  name: z.string(),
  type: personDataTypeSchema,
});

const memberPersonDataSchema = z.strictObject({
  definitions: z.array(definitionSchema).max(20),
  values: z.record(z.guid(), valueSchema),
  version: z.number().int().nullable().optional(),
}) satisfies z.ZodType<FormMemberPersonDataResponse>;

const versionSchema = z.strictObject({ version: z.number().int() });

const pagedPersonDataSchema = pagedOf(personDataRowSchema);
const pagedValuesSchema = pagedOf(valuesRowSchema);

/** Cada zod estricto, con el nombre de su componente en openapi.json: sus claves tienen que ser las mismas. */
const componentSchemas: ReadonlyArray<readonly [string, z.ZodObject]> = [
  ["FormPersonDataRow", personDataRowSchema],
  ["FormPersonDataCatalogRow", catalogRowSchema],
  ["FormPersonDataOptionRow", optionRowSchema],
  ["FormPersonDataChoiceRow", choiceRowSchema],
  ["FormPersonDataValueResponse", valueSchema],
  ["FormPersonDataValuesRow", valuesRowSchema],
  ["FormPersonDataDefinitionItem", definitionSchema],
  ["FormMemberPersonDataResponse", memberPersonDataSchema],
  ["VersionResponse", versionSchema],
  ["PagedResultOfFormPersonDataRow", pagedPersonDataSchema],
  ["PagedResultOfFormPersonDataCatalogRow", pagedOf(catalogRowSchema)],
  ["PagedResultOfFormPersonDataOptionRow", pagedOf(optionRowSchema)],
  ["PagedResultOfFormPersonDataChoiceRow", pagedOf(choiceRowSchema)],
  ["PagedResultOfFormPersonDataValuesRow", pagedValuesSchema],
];

const responseSchemasByRoute: Readonly<Record<string, z.ZodType>> = {
  "GET /api/organization/forms/person-data 200": pagedPersonDataSchema,
  "POST /api/organization/forms/person-data 201": personDataRowSchema,
  "PUT /api/organization/forms/person-data/{id} 200": versionSchema,
  "GET /api/organization/forms/person-data/catalogs 200": pagedOf(catalogRowSchema),
  "GET /api/organization/forms/person-data/values 200": pagedValuesSchema,
  "GET /api/organization/forms/person-data/options 200": pagedOf(optionRowSchema),
  "GET /api/organization/forms/person-data/{id}/options 200": pagedOf(choiceRowSchema),
  "GET /api/organization/forms/person-data/members/{memberId} 200": memberPersonDataSchema,
  "PUT /api/organization/forms/person-data/members/{memberId} 200": versionSchema,
};

const zona = "00000000-0000-4000-8000-000000000016";
const legajo = "00000000-0000-4000-8000-000000000017";
const zonas = "00000000-0000-4000-8000-000000000101";
const norte = "00000000-0000-4000-8000-000000000201";
const ana = "00000000-0000-4000-8000-000000000301";

const zonaRow: FormPersonDataRow = {
  id: zona, key: "zona", name: "Zona", type: "Catalog", catalogId: zonas, catalogName: "Zonas", isActive: true,
  usedBy: ["Visita a cliente"], usedByCount: 1, valueCount: 4, version: 2,
};
const legajoRow: FormPersonDataRow = {
  id: legajo, key: "legajo", name: "Legajo", type: "Text", catalogId: null, catalogName: null, isActive: false,
  usedBy: null, usedByCount: 0, valueCount: 0, version: 1,
};
const emptyPage = { page: 1, pageSize: 20, totalCount: 0, totalPages: 0, hasPrevious: false, hasNext: false };

describe("Contrato HTTP y cliente de los datos de las personas (E16 · F1)", () => {
  it("arma las claves bajo personDataQueryRoot, dentro de Formularios y sin chocar con los catálogos", () => {
    const list = { page: 1, pageSize: 20 as const, sort: "name", status: "All" as const };
    const values = { page: 2, pageSize: 50 as const, sort: "-attribute", search: "ana", status: "Active" as const, sortAttributeId: zona };

    expect(personDataQueryRoot).toEqual(["forms", "person-data"]);
    expect(personDataListQueryKey(list)).toEqual(["forms", "person-data", "list", list]);
    expect(personDataValuesQueryKey(values)).toEqual(["forms", "person-data", "values", values]);
    expect(memberPersonDataQueryKey(ana)).toEqual(["forms", "person-data", "members", ana]);
    // Los catálogos que pueden ser fuente cambian al guardar un catálogo: cuelgan de su raíz.
    expect(personDataCatalogOptions.queryKeyRoot).toEqual(["forms", "catalogs", "person-data-sources"]);
    expect(personDataOptions.queryKeyRoot).toEqual(["forms", "person-data", "options"]);
    expect(personDataChoiceOptions(zona).queryKeyRoot).toEqual(["forms", "person-data", "choices", zona]);
  });

  it("lista, crea con Idempotency-Key, edita con la versión, lee la tabla de valores y guarda los de una persona por delta", async () => {
    const calls: Array<{ method: string; path: string; query: Record<string, string>; idem: string | null; body?: unknown }> = [];
    const record = async (request: Request) => {
      const url = new URL(request.url);
      calls.push({
        method: request.method,
        path: url.pathname,
        query: Object.fromEntries(url.searchParams),
        idem: request.headers.get("Idempotency-Key"),
        body: request.method === "GET" ? undefined : await request.json(),
      });
    };
    const listResponse: PagedResultOfFormPersonDataRow = { ...emptyPage, items: [zonaRow, legajoRow], totalCount: 2, totalPages: 1 };
    const valuesResponse: PagedResultOfFormPersonDataValuesRow = {
      ...emptyPage,
      items: [
        { memberId: ana, name: "Ana Gómez", roles: ["Vendedor"], status: "Active", values: { [zona]: { value: norte, label: "Norte", inactive: true } }, version: 3 },
        { memberId: "00000000-0000-4000-8000-000000000302", name: "Bruno Díaz", roles: [], status: "Invited", values: {}, version: null },
      ],
      totalCount: 2,
      totalPages: 1,
    };
    const memberResponse: FormMemberPersonDataResponse = {
      definitions: [{ id: zona, name: "Zona", type: "Catalog" }, { id: legajo, name: "Legajo", type: "Text" }],
      values: { [zona]: { value: norte, label: "Norte", inactive: false } },
      version: 3,
    };
    server.use(
      http.get(base, async ({ request }) => { await record(request); return HttpResponse.json(listResponse); }),
      http.post(base, async ({ request }) => { await record(request); return HttpResponse.json(zonaRow, { status: 201 }); }),
      http.get(`${base}/values`, async ({ request }) => { await record(request); return HttpResponse.json(valuesResponse); }),
      http.put(`${base}/:id`, async ({ request }) => { await record(request); return HttpResponse.json({ version: 3 }); }),
      http.get(`${base}/members/:memberId`, async ({ request }) => { await record(request); return HttpResponse.json(memberResponse); }),
      http.put(`${base}/members/:memberId`, async ({ request }) => { await record(request); return HttpResponse.json({ version: 4 }); }),
    );

    await expect(fetchPersonData({ page: 1, pageSize: 20, sort: "name", search: "zo", status: "Inactive" })).resolves.toEqual(listResponse);
    await expect(createPersonData({ name: "Zona", key: "zona", type: "Catalog", catalogId: zonas }, "idem-dato-1")).resolves.toEqual(zonaRow);
    await expect(updatePersonData("dato/1", { name: "Zona", type: "Catalog", catalogId: zonas, isActive: false, version: 2, confirmValueRemoval: true })).resolves.toEqual({ version: 3 });
    await expect(fetchPersonDataValues({ page: 1, pageSize: 50, sort: "-attribute", search: "ana", status: "Active", sortAttributeId: zona })).resolves.toEqual(valuesResponse);
    await expect(fetchMemberPersonData("m/1")).resolves.toEqual(memberResponse);
    await expect(updateMemberPersonData("m/1", { values: { [zona]: norte, [legajo]: null }, version: null })).resolves.toEqual({ version: 4 });

    expect(calls).toEqual([
      { method: "GET", path: base, query: { page: "1", pageSize: "20", sort: "name", search: "zo", status: "Inactive" }, idem: null, body: undefined },
      { method: "POST", path: base, query: {}, idem: "idem-dato-1", body: { name: "Zona", key: "zona", type: "Catalog", catalogId: zonas } },
      { method: "PUT", path: `${base}/dato%2F1`, query: {}, idem: null, body: { name: "Zona", type: "Catalog", catalogId: zonas, isActive: false, version: 2, confirmValueRemoval: true } },
      {
        method: "GET", path: `${base}/values`, query: { page: "1", pageSize: "50", sort: "-attribute", search: "ana", status: "Active", sortAttributeId: zona },
        idem: null, body: undefined,
      },
      { method: "GET", path: `${base}/members/m%2F1`, query: {}, idem: null, body: undefined },
      // `null` limpia el dato y `version: null` es la primera vez que la persona tiene valores: los dos viajan tal cual.
      { method: "PUT", path: `${base}/members/m%2F1`, query: {}, idem: null, body: { values: { [zona]: norte, [legajo]: null }, version: null } },
    ]);
  });

  it("las tres listas para elegir piden la página, el tamaño y la búsqueda, sin orden, y nombran cada fila por su id", async () => {
    const urls: URL[] = [];
    const catalogs = { ...emptyPage, items: [{ id: zonas, name: "Zonas", optionsCount: 4 }], totalCount: 1, totalPages: 1 };
    const options = { ...emptyPage, items: [{ id: zona, name: "Zona", catalogId: zonas }], totalCount: 1, totalPages: 1 };
    const choices = { ...emptyPage, items: [{ id: norte, text: "Norte" }], totalCount: 1, totalPages: 1 };
    server.use(
      http.get(`${base}/catalogs`, ({ request }) => { urls.push(new URL(request.url)); return HttpResponse.json(catalogs); }),
      http.get(`${base}/options`, ({ request }) => { urls.push(new URL(request.url)); return HttpResponse.json(options); }),
      http.get(`${base}/:id/options`, ({ request }) => { urls.push(new URL(request.url)); return HttpResponse.json(choices); }),
    );
    const query = { page: 2, pageSize: 10 as const, sort: "name", search: "nor" };

    await expect(personDataCatalogOptions.queryFn(query)).resolves.toEqual(catalogs);
    await expect(personDataOptions.queryFn(query)).resolves.toEqual(options);
    await expect(personDataChoiceOptions("dato/1").queryFn({ page: 1, pageSize: 20 })).resolves.toEqual(choices);

    expect(urls.map((url) => url.pathname)).toEqual([`${base}/catalogs`, `${base}/options`, `${base}/dato%2F1/options`]);
    expect(Object.fromEntries(urls[0].searchParams)).toEqual({ page: "2", pageSize: "10", search: "nor" });
    expect(Object.fromEntries(urls[1].searchParams)).toEqual({ page: "2", pageSize: "10", search: "nor" });
    expect(Object.fromEntries(urls[2].searchParams)).toEqual({ page: "1", pageSize: "20" });
    expect(personDataCatalogOptions.id(catalogs.items[0])).toBe(zonas);
    expect(personDataOptions.id(options.items[0])).toBe(zona);
    expect(personDataChoiceOptions(zona).id(choices.items[0])).toBe(norte);
  });

  it("valida con zod estricto contra openapi.json y examples/forms.json las rutas de los datos de las personas", () => {
    for (const route of [
      "/api/organization/forms/person-data",
      "/api/organization/forms/person-data/{id}",
      "/api/organization/forms/person-data/catalogs",
      "/api/organization/forms/person-data/values",
      "/api/organization/forms/person-data/options",
      "/api/organization/forms/person-data/{id}/options",
      "/api/organization/forms/person-data/members/{memberId}",
    ]) {
      expect(openapi.paths).toHaveProperty([route]);
    }
    for (const [name, schema] of componentSchemas) {
      expect(Object.keys(schema.shape).sort(), name).toEqual(Object.keys(openapi.components.schemas[name].properties ?? {}).sort());
    }
    expect(openapi.components.schemas.FormPersonDataType.enum).toEqual(personDataTypeSchema.options);
    expect(openapi.components.schemas.OrganizationUserState.enum).toEqual(userStateSchema.options);

    const recorded = JSON.parse(readFileSync(path.join(contractsRoot, "examples/forms.json"), "utf8")) as {
      examples: Array<{ name?: string; method: string; path: string; status: number; body?: unknown }>;
    };
    for (const example of recorded.examples) {
      const schema = responseSchemasByRoute[`${example.method} ${example.path} ${example.status}`];
      if (!schema) continue;
      const result = schema.safeParse(example.body);
      expect(result.success, `${example.method} ${example.path} (${example.name ?? ""}): ${result.success ? "" : result.error.message}`).toBe(true);
    }

    expect(personDataRowSchema.safeParse(zonaRow).success).toBe(true);
    expect(personDataRowSchema.safeParse(legajoRow).success).toBe(true);
    // Un campo que el contrato no declara, un tipo fuera del enum o un valor sin `inactive` se rechazan.
    expect(personDataRowSchema.safeParse({ ...zonaRow, undeclared: true }).success).toBe(false);
    expect(personDataRowSchema.safeParse({ ...zonaRow, type: "catalog" }).success).toBe(false);
    expect(memberPersonDataSchema.safeParse({ definitions: [], values: { [zona]: { value: norte, label: "Norte" } }, version: null }).success).toBe(false);
    expect(valuesRowSchema.safeParse({ memberId: ana, name: "Ana", roles: [], status: "Active", values: {}, version: null }).success).toBe(true);
  });
});
