import { readFileSync } from "node:fs";
import path from "node:path";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { ApiError } from "@/shared/api/ApiError";
import { server } from "@/test/mocks/server";
import {
  exportFormRecords,
  fetchFormDashboard,
  fetchFormDashboardSettings,
  fetchFormRecord,
  fetchFormRecordFile,
  fetchFormRecordColumns,
  fetchFormRecordFacetOptions,
  fetchFormRecordFacets,
  fetchFormRecordNavigation,
  formDashboardQueryKey,
  formDashboardSettingsQueryKey,
  formRecordColumnsQueryKey,
  formRecordDetailQueryKey,
  formRecordFacetOptionsQueryKey,
  formRecordFacetsQueryKey,
  formRecordNavigationQueryKey,
  formRecordsByFormQueryRoot,
  formRecordsQueryRoot,
  formRecordsSearchQueryKey,
  searchFormRecords,
  updateFormDashboardSettings,
} from "./records";
import { calculationSchema, currencySchema, questionTypeSchema, recordMoneySchema, recordNumberSchema } from "./testSupport";
import type {
  FormDashboardBreakdownRowResponse,
  FormDashboardResponse,
  FormDashboardSettingsResponse,
  FormRecordChoiceFieldResponse,
  FormRecordChoiceResponse,
  FormRecordColumnResponse,
  FormRecordColumnsResponse,
  FormRecordDetailResponse,
  FormRecordFile,
  FormRecordFacetsResponse,
  FormRecordFiltersRequest,
  FormRecordNavigationResponse,
  FormRecordValueResponse,
  PagedResultOfFormRecordFacetOptionResponse,
  PagedResultOfFormRecordRowResponse,
} from "./types";

const base = "/api/organization/forms";
const contractsRoot = path.resolve(import.meta.dirname, "../../../../../ArquitecturaBaseMutitenant/docs/contracts");

const catalogFieldTypeSchema = z.enum(["Text", "WholeNumber", "DecimalNumber", "Date", "YesNo", "Catalog"]);
const respondentKindSchema = z.enum(["Member", "Contact"]);
const recordStateSchema = z.enum(["Received", "PendingApproval", "Approved", "Rejected", "Voided", "Superseded"]);
const workflowActor = z.strictObject({ name: z.string(), atUtc: z.iso.datetime({ offset: true }) });
// El papel de un campo de catálogo (E16): ausente es `Data`.
const catalogFieldRoleSchema = z.enum(["Data", "Filter"]);

const catalogFieldSchema = z.strictObject({
  id: z.guid(),
  key: z.string(),
  name: z.string(),
  role: catalogFieldRoleSchema.optional(),
});

const columnSchema: z.ZodType<FormRecordColumnResponse> = z.strictObject({
  key: z.string(),
  fieldId: z.guid(),
  label: z.string(),
  type: questionTypeSchema,
  retired: z.boolean(),
  sortable: z.boolean(),
  decimals: z.number().int().nullable().optional(),
  catalogField: catalogFieldSchema.nullable().optional(),
  currency: currencySchema.optional(),
  questions: z.lazy(() => z.array(columnSchema)).optional(),
});

const columnsResponseSchema: z.ZodType<FormRecordColumnsResponse> = z.strictObject({
  formName: z.string(),
  prefix: z.string(),
  activeVersionNumber: z.number().int().nullable().optional(),
  columns: z.array(columnSchema),
  versions: z.array(z.number().int()),
  searchLabels: z.array(z.string()),
  canLoad: z.boolean().optional(),
  deactivatedAtUtc: z.iso.datetime().nullable().optional(),
  approvals: z.boolean().nullable().optional(),
  unresolvedActionCount: z.number().int().nonnegative().nullable().optional(),
});

const choiceFieldSchema: z.ZodType<FormRecordChoiceFieldResponse> = z.strictObject({
  key: z.string(),
  name: z.string(),
  type: catalogFieldTypeSchema,
  value: z.union([z.string(), z.boolean()]),
  text: z.string().nullable().optional(),
  role: catalogFieldRoleSchema.optional(),
});

const choiceSchema: z.ZodType<FormRecordChoiceResponse> = z.strictObject({
  id: z.guid(),
  label: z.string(),
  code: z.string().nullable().optional(),
  detail: z.string().nullable().optional(),
  value: z.string().nullable().optional(),
  catalogName: z.string().nullable().optional(),
  fields: z.array(choiceFieldSchema),
});

const recordFileSchema = z.strictObject({
  id: z.guid(),
  fieldId: z.guid(),
  name: z.string(),
  kind: z.enum(["Image", "Document"]),
  mediaType: z.string(),
  size: z.number().int().nonnegative(),
  hasThumbnail: z.boolean(),
}) satisfies z.ZodType<FormRecordFile>;

const itemValueSchema = z.union([
  z.strictObject({ kind: z.literal("text").optional(), text: z.string() }),
  recordNumberSchema,
  z.strictObject({ kind: z.literal("date").optional(), date: z.iso.date() }),
  z.strictObject({ kind: z.literal("bool").optional(), bool: z.boolean() }),
  z.strictObject({ kind: z.literal("choices").optional(), choices: z.array(choiceSchema) }),
  z.strictObject({ kind: z.literal("hidden") }),
  recordMoneySchema,
]);

const recordValueSchema: z.ZodType<FormRecordValueResponse> = z.union([
  itemValueSchema,
  z.strictObject({ kind: z.literal("location"), latitude: z.number().min(-90).max(90), longitude: z.number().min(-180).max(180),
    accuracyMeters: z.number().min(0).max(100_000).optional() }),
  z.strictObject({ kind: z.literal("files"), files: z.array(recordFileSchema) }),
  z.strictObject({
    kind: z.literal("rows"),
    count: z.number().int().min(1).max(100),
    rows: z.array(z.strictObject({
      position: z.number().int().min(0).max(99),
      values: z.record(z.guid(), itemValueSchema.nullable()),
    })).max(100).optional(),
  }),
]);

const respondentSchema = z.strictObject({
  kind: respondentKindSchema,
  id: z.guid().nullable().optional(),
  name: z.string().nullable().optional(),
});

const companySchema = z.strictObject({
  id: z.guid(),
  name: z.string(),
});

const pagedRecordsSchema: z.ZodType<PagedResultOfFormRecordRowResponse> = z.strictObject({
  items: z.array(z.strictObject({
    id: z.guid(),
    displayNumber: z.string(),
    versionNumber: z.number().int(),
    submittedAtUtc: z.iso.datetime({ offset: true }),
    channel: z.string(),
    respondent: respondentSchema,
    companies: z.array(companySchema),
    values: z.record(z.string(), recordValueSchema.nullable()),
    state: recordStateSchema.nullable().optional(),
    corrected: z.boolean().optional(),
    hasPdf: z.boolean().optional(),
    hasUnresolvedActions: z.boolean().optional(),
  })),
  page: z.number().int(),
  pageSize: z.number().int(),
  totalCount: z.number().int(),
  totalPages: z.number().int().optional(),
  hasPrevious: z.boolean().optional(),
  hasNext: z.boolean().optional(),
});

const facetOptionSchema = z.strictObject({
  value: z.string(),
  label: z.string(),
  count: z.number().int(),
  retired: z.boolean(),
});

const facetsResponseSchema: z.ZodType<FormRecordFacetsResponse> = z.strictObject({
  total: z.number().int(),
  dimensions: z.array(z.strictObject({
    key: z.string(),
    options: z.array(facetOptionSchema),
    hasMore: z.boolean(),
    answered: z.number().int().nullable().optional(),
    unanswered: z.number().int().nullable().optional(),
    notAsked: z.number().int().nullable().optional(),
  })),
});

const pagedFacetOptionsSchema: z.ZodType<PagedResultOfFormRecordFacetOptionResponse> = z.strictObject({
  items: z.array(facetOptionSchema),
  page: z.number().int(),
  pageSize: z.number().int(),
  totalCount: z.number().int(),
  totalPages: z.number().int().optional(),
  hasPrevious: z.boolean().optional(),
  hasNext: z.boolean().optional(),
});

const recordDetailSchema: z.ZodType<FormRecordDetailResponse> = z.strictObject({
  id: z.guid(),
  displayNumber: z.string(),
  versionNumber: z.number().int(),
  submittedAtUtc: z.iso.datetime({ offset: true }),
  channel: z.string(),
  respondent: respondentSchema,
  companies: z.array(companySchema),
  formName: z.string(),
  questions: z.array(z.strictObject({
    fieldId: z.guid(),
    type: questionTypeSchema,
    label: z.string(),
    maxLength: z.number().int().nullable().optional(),
    decimals: z.number().int().nullable().optional(),
    catalogFields: z.array(catalogFieldSchema).nullable().optional(),
    calculation: calculationSchema.optional(),
    rowsOf: z.guid().optional(),
  })),
  titles: z.array(z.strictObject({
    titleId: z.guid(),
    text: z.string(),
    start: z.number().int(),
  })),
  values: z.record(z.string(), recordValueSchema.nullable()),
  sentBy: z.strictObject({
    name: z.string().nullable().optional(),
    atUtc: z.iso.datetime({ offset: true }),
  }).nullable().optional(),
  conversationId: z.guid().nullable().optional(),
  conversationInbox: z.enum(["customers", "internal"]).nullable().optional(),
  enteredBy: z.strictObject({ name: z.string().nullable(), atUtc: z.iso.datetime({ offset: true }) }).optional(),
  locationRequested: z.iso.datetime({ offset: true }).optional(),
  locationReceived: z.iso.datetime({ offset: true }).optional(),
  locationSkipped: z.iso.datetime({ offset: true }).optional(),
  state: recordStateSchema.nullable().optional(),
  corrected: z.boolean().optional(),
  correctedBy: workflowActor.nullable().optional(),
  previousRevisionId: z.guid().nullable().optional(),
  previousApproval: z.strictObject({
    name: z.string().nullable().optional(),
    atUtc: z.iso.datetime({ offset: true }),
  }).nullable().optional(),
  previousHasPdf: z.boolean().optional(),
  correctionReason: z.string().nullable().optional(),
  supersededBy: z.guid().nullable().optional(),
  voided: workflowActor.extend({ reason: z.string() }).nullable().optional(),
  canCorrect: z.boolean().optional(),
  canVoid: z.boolean().optional(),
  hasPdf: z.boolean().optional(),
  version: z.number().int().nullable().optional(),
  rejection: z.strictObject({ reason: z.string().nullable().optional(), atUtc: z.iso.datetime({ offset: true }) }).nullable().optional(),
});

const navigationSchema: z.ZodType<FormRecordNavigationResponse> = z.strictObject({
  previousId: z.guid().nullable().optional(),
  nextId: z.guid().nullable().optional(),
  position: z.number().int(),
  total: z.number().int(),
});

const breakdownRowSchema: z.ZodType<FormDashboardBreakdownRowResponse> = z.strictObject({
  label: z.string(),
  count: z.number().int(),
  share: z.number().nullable().optional(),
  sums: z.record(z.string(), z.string()),
  sumShares: z.record(z.string(), z.number().nullable()),
  kind: respondentKindSchema.nullable().optional(),
});

const dashboardSchema: z.ZodType<FormDashboardResponse> = z.strictObject({
  period: z.enum(["Day", "Week", "Month"]),
  total: z.number().int(),
  buckets: z.array(z.strictObject({
    start: z.iso.date(),
    count: z.number().int(),
  })),
  numbers: z.array(z.strictObject({
    fieldId: z.guid(),
    label: z.string(),
    decimals: z.number().int(),
    sum: z.string(),
    average: z.string().nullable().optional(),
    min: z.string().nullable().optional(),
    max: z.string().nullable().optional(),
    currency: currencySchema.optional(),
    buckets: z.array(z.strictObject({
      start: z.iso.date(),
      total: z.string(),
    })),
  })),
  choices: z.array(z.strictObject({
    fieldId: z.guid(),
    label: z.string(),
    type: questionTypeSchema,
    catalogName: z.string().nullable().optional(),
    answered: z.number().int(),
    options: z.array(breakdownRowSchema),
    others: breakdownRowSchema.nullable().optional(),
  })),
  respondents: z.array(breakdownRowSchema),
  respondentsOthers: breakdownRowSchema.nullable().optional(),
  states: z.array(z.strictObject({ state: recordStateSchema, count: z.number().int().nonnegative() })).nullable().optional(),
});

const dashboardSettingsSchema: z.ZodType<FormDashboardSettingsResponse> = z.strictObject({
  hiddenCards: z.array(z.string()),
  countBy: z.record(z.string(), z.string()),
});

const responseSchemasByRoute: Readonly<Record<string, z.ZodType>> = {
  "GET /api/organization/forms/{id}/records/columns 200": columnsResponseSchema,
  "POST /api/organization/forms/{id}/records/search 200": pagedRecordsSchema,
  "POST /api/organization/forms/{id}/records/facets 200": facetsResponseSchema,
  "POST /api/organization/forms/{id}/records/facet-options 200": pagedFacetOptionsSchema,
  "GET /api/organization/forms/{id}/records/{recordId} 200": recordDetailSchema,
  "POST /api/organization/forms/{id}/records/{recordId}/navigation 200": navigationSchema,
  "POST /api/organization/forms/{id}/records/dashboard 200": dashboardSchema,
  "GET /api/organization/forms/{id}/dashboard-settings 200": dashboardSettingsSchema,
};

describe("Contrato HTTP y cliente de Respuestas (E15 · F1)", () => {
  it("valida los nuevos valores y las columnas del bloque sin aceptar propiedades ajenas", () => {
    const fieldId = "00000000-0000-4000-8000-000000000101";
    const amount = { kind: "money", amount: 1250.50, currency: "ARS" };
    const rows = { kind: "rows", count: 1, rows: [{ position: 0, values: { [fieldId]: amount } }] };
    expect(recordValueSchema.parse(rows)).toEqual(rows);
    expect(recordValueSchema.parse({ kind: "rows", count: 1 })).toEqual({ kind: "rows", count: 1 });
    expect(recordValueSchema.parse({ kind: "hidden" })).toEqual({ kind: "hidden" });
    expect(recordValueSchema.safeParse({ ...amount, amount: "1250.50" }).success).toBe(false);
    expect(recordValueSchema.safeParse({ kind: "hidden", text: "No se mostró" }).success).toBe(false);
    const block = { key: "rows", fieldId, label: "Productos", type: "Rows", retired: false, sortable: false, questions: [
      { key: "amount", fieldId, label: "Total", type: "Calculation", retired: false, sortable: false, currency: "ARS" },
    ] };
    expect(columnSchema.parse(block)).toEqual(block);
    expect(columnSchema.safeParse({ ...block, questions: [{ ...block.questions[0], unrelated: 3 }] }).success).toBe(false);
  });

  it("valida una celda de archivos sin aceptar claves de almacenamiento", () => {
    const file = {
      id: "52db537f-ac60-4df5-a545-79425d95ce7c",
      fieldId: "ad50cd43-a38b-4629-9e56-3bc7f77ee4d8",
      name: "fachada.jpg",
      kind: "Image",
      mediaType: "image/jpeg",
      size: 8096,
      hasThumbnail: true,
    };
    expect(recordValueSchema.parse({ kind: "files", files: [file] })).toEqual({ kind: "files", files: [file] });
    expect(recordValueSchema.safeParse({ kind: "files", files: [{ ...file, storageKey: "private" }] }).success).toBe(false);
  });

  it.each(["all", "own"] as const)("pide la miniatura de alcance %s sin caché y codifica cada identificador", async (scope) => {
    const segment = scope === "own" ? "own-records" : "records";
    server.use(http.get(`/api/organization/forms/f%2F1/${segment}/r%2F2/files/a%2F3/thumbnail`, ({ request }) => {
      expect(request.cache).toBe("no-store");
      expect(request.headers.get("accept")).toBe("image/jpeg");
      return new HttpResponse("miniatura", { headers: { "content-type": "image/jpeg" } });
    }));
    const response = await fetchFormRecordFile("f/1", "r/2", "a/3", "thumbnail", undefined, scope);
    expect(await response.text()).toBe("miniatura");
  });

  it("lee respuestas propias con una clave separada y conserva el filtro de canal en el cuerpo", async () => {
    const prefix = "/api/organization/forms/f-1/own-records";
    const recordId = "00000000-0000-4000-8000-000000000301";
    const submittedAtUtc = "2026-12-11T12:00:00Z";
    const row = { id: recordId, displayNumber: "VIS-001", versionNumber: 4, submittedAtUtc, channel: "web", respondent: { kind: "Member" },
      companies: [], values: { point: { kind: "location", latitude: -34.6, longitude: -58.38, accuracyMeters: 23 } } };
    const detail = { ...row, formName: "Visita", questions: [], titles: [], enteredBy: { name: "Ana", atUtc: submittedAtUtc } };
    const page = { items: [row], page: 1, pageSize: 10, totalCount: 1 };
    const filters = { channel: ["web"] } satisfies FormRecordFiltersRequest;
    server.use(
      http.post(`${prefix}/search`, async ({ request }) => {
        expect(new URL(request.url).search).toBe("");
        expect(await request.json()).toEqual({ filters });
        return HttpResponse.json(page);
      }),
      http.get(`${prefix}/${recordId}`, () => HttpResponse.json(detail)),
    );
    expect(pagedRecordsSchema.parse(await searchFormRecords("f-1", { filters }, undefined, "own"))).toEqual(page);
    expect(recordDetailSchema.parse(await fetchFormRecord("f-1", recordId, undefined, "own"))).toEqual(detail);
    expect(formRecordDetailQueryKey("f-1", recordId, "own")).not.toEqual(formRecordDetailQueryKey("f-1", recordId));
  });
  it("arma las claves bajo formRecordsQueryRoot por formulario sin chocar con definiciones ni catálogos", () => {
    const searchReq = { page: 1, pageSize: 10 as const, sort: "-submittedAtUtc", filters: { search: "motor" } };
    const facetsReq = { dimensions: ["company", "version"], filters: { search: "motor" } };
    const facetOptsReq = { dimension: "respondent", search: "ana", page: 1, pageSize: 10 as const };
    const navReq = { sort: "-submittedAtUtc", filters: { versions: [1, 2] } };
    const dashReq = { period: "Week" as const, filters: { companies: ["none"] } };

    expect(formRecordsQueryRoot).toEqual(["forms", "records"]);
    expect(formRecordsByFormQueryRoot("f-1")).toEqual(["forms", "records", "f-1"]);
    expect(formRecordColumnsQueryKey("f-1")).toEqual(["forms", "records", "f-1", "columns"]);
    expect(formRecordsSearchQueryKey("f-1", searchReq)).toEqual(["forms", "records", "f-1", "search", searchReq]);
    expect(formRecordFacetsQueryKey("f-1", facetsReq)).toEqual(["forms", "records", "f-1", "facets", facetsReq]);
    expect(formRecordFacetOptionsQueryKey("f-1", facetOptsReq)).toEqual(["forms", "records", "f-1", "facet-options", facetOptsReq]);
    expect(formRecordDetailQueryKey("f-1", "r-1")).toEqual(["forms", "records", "f-1", "detail", "r-1"]);
    expect(formRecordNavigationQueryKey("f-1", "r-1", navReq)).toEqual(["forms", "records", "f-1", "navigation", "r-1", navReq]);
    expect(formDashboardQueryKey("f-1", dashReq)).toEqual(["forms", "records", "f-1", "dashboard", dashReq]);
    expect(formDashboardSettingsQueryKey("f-1")).toEqual(["forms", "records", "f-1", "dashboard-settings"]);
  });

  it("recorre columnas, planilla, facetas, opciones, detalle, navegación, tablero y ajustes con filtros solo en el cuerpo JSON", async () => {
    const calls: Array<{ method: string; path: string; query: string; idem: string | null; body?: unknown }> = [];
    const fieldText = "00000000-0000-4000-8000-000000000101";
    const fieldNum = "00000000-0000-4000-8000-000000000102";
    const fieldChoice = "00000000-0000-4000-8000-000000000103";
    const fieldOptional = "00000000-0000-4000-8000-000000000104";
    const catFieldId = "00000000-0000-4000-8000-000000000201";
    const recordId = "00000000-0000-4000-8000-000000000301";
    const nextRecordId = "00000000-0000-4000-8000-000000000302";
    const memberId = "00000000-0000-4000-8000-000000000401";
    const companyId = "00000000-0000-4000-8000-000000000501";
    const choiceId = "00000000-0000-4000-8000-000000000601";
    const titleId = "00000000-0000-4000-8000-000000000701";
    const conversationId = "00000000-0000-4000-8000-000000000801";

    const columnsResponse: FormRecordColumnsResponse = {
      formName: "Visita a cliente",
      prefix: "VIS",
      activeVersionNumber: 4,
      columns: [
        { key: `field:${fieldText}`, fieldId: fieldText, label: "Observaciones", type: "LongText", retired: false, sortable: true, decimals: null, catalogField: null },
        { key: `field:${fieldChoice}`, fieldId: fieldChoice, label: "Proveedor", type: "Choice", retired: false, sortable: true, decimals: null, catalogField: null },
        { key: `field:${fieldChoice}:cuit`, fieldId: fieldChoice, label: "Proveedor · CUIT", type: "Choice", retired: false, sortable: true, decimals: null, catalogField: { id: catFieldId, key: "cuit", name: "CUIT" } },
      ],
      versions: [4, 3, 1],
      searchLabels: ["Observaciones"],
    };

    const rowValues: FormRecordDetailResponse["values"] = {
      [fieldText]: { kind: "text", text: "Sin novedades" },
      [fieldNum]: { kind: "number", number: "1250.50" },
      [fieldChoice]: {
        kind: "choices",
        choices: [
          {
            id: choiceId,
            label: "Aceros Rosario",
            code: "PRV-01",
            detail: "Zona Sur",
            value: "Aceros Rosario",
            catalogName: "Proveedores",
            fields: [
              { key: "cuit", name: "CUIT", type: "Text", value: "30-71458236-9", text: null },
              { key: "activo", name: "Activo", type: "YesNo", value: true, text: null },
            ],
          },
        ],
      },
      [fieldOptional]: null,
    };

    const searchResponse: PagedResultOfFormRecordRowResponse = {
      items: [
        {
          id: recordId,
          displayNumber: "VIS-000130",
          versionNumber: 4,
          submittedAtUtc: "2026-10-15T19:20:00Z",
          channel: "whatsapp",
          respondent: { kind: "Member", id: memberId, name: "Ana Gómez" },
          companies: [{ id: companyId, name: "Sucursal Norte" }],
          values: rowValues,
        },
      ],
      page: 1,
      pageSize: 10,
      totalCount: 1,
      totalPages: 1,
      hasPrevious: false,
      hasNext: false,
    };

    const facetsResponse: FormRecordFacetsResponse = {
      total: 1,
      dimensions: [
        {
          key: `field:${fieldChoice}`,
          options: [{ value: choiceId, label: "Aceros Rosario", count: 1, retired: false }],
          hasMore: false,
          answered: 1,
          unanswered: 0,
          notAsked: 0,
        },
      ],
    };

    const facetOptionsResponse: PagedResultOfFormRecordFacetOptionResponse = {
      items: [{ value: `Member:${memberId}`, label: "Ana Gómez", count: 1, retired: false }],
      page: 1,
      pageSize: 10,
      totalCount: 1,
      totalPages: 1,
      hasPrevious: false,
      hasNext: false,
    };

    const detailResponse: FormRecordDetailResponse = {
      id: recordId,
      displayNumber: "VIS-000130",
      versionNumber: 4,
      submittedAtUtc: "2026-10-15T19:20:00Z",
      channel: "whatsapp",
      respondent: { kind: "Member", id: memberId, name: "Ana Gómez" },
      companies: [{ id: companyId, name: "Sucursal Norte" }],
      formName: "Visita a cliente",
      questions: [
        { fieldId: fieldText, type: "LongText", label: "Observaciones", maxLength: 500, decimals: null, catalogFields: null },
        { fieldId: fieldChoice, type: "Choice", label: "Proveedor", maxLength: null, decimals: null, catalogFields: [{ id: catFieldId, key: "cuit", name: "CUIT" }] },
      ],
      titles: [{ titleId, text: "Datos generales", start: 0 }],
      values: rowValues,
      sentBy: { name: "Lucía Fernández", atUtc: "2026-10-15T19:15:00Z" },
      conversationId,
      conversationInbox: "internal",
    };

    const navigationResponse: FormRecordNavigationResponse = {
      previousId: null,
      nextId: nextRecordId,
      position: 1,
      total: 2,
    };

    const dashboardResponse: FormDashboardResponse = {
      period: "Day",
      total: 1,
      buckets: [{ start: "2026-10-15", count: 1 }],
      numbers: [
        {
          fieldId: fieldNum,
          label: "Importe",
          decimals: 2,
          sum: "1250.50",
          average: "1250.50",
          min: "1250.50",
          max: "1250.50",
          buckets: [{ start: "2026-10-15", total: "1250.50" }],
        },
      ],
      choices: [
        {
          fieldId: fieldChoice,
          label: "Proveedor",
          type: "Choice",
          catalogName: "Proveedores",
          answered: 1,
          options: [{ label: "Aceros Rosario", count: 1, share: 1, sums: { [fieldNum]: "1250.50" }, sumShares: { [fieldNum]: 1 } }],
          others: null,
        },
      ],
      respondents: [{ label: "Ana Gómez", count: 1, share: 1, sums: { [fieldNum]: "1250.50" }, sumShares: { [fieldNum]: 1 } }],
      respondentsOthers: null,
    };

    const settingsResponse: FormDashboardSettingsResponse = {
      hiddenCards: ["respondents"],
      countBy: { [`choice:${fieldChoice}`]: `sum:${fieldNum}` },
    };

    const record = async (request: Request, withBody: boolean) => {
      const url = new URL(request.url);
      calls.push({
        method: request.method,
        path: url.pathname,
        query: url.search,
        idem: request.headers.get("Idempotency-Key"),
        ...(withBody ? { body: await request.json() } : {}),
      });
    };

    server.use(
      http.get(`${base}/f%2F1/records/columns`, async ({ request }) => {
        await record(request, false);
        return HttpResponse.json(columnsResponse);
      }),
      http.post(`${base}/f%2F1/records/search`, async ({ request }) => {
        await record(request, true);
        return HttpResponse.json(searchResponse);
      }),
      http.post(`${base}/f%2F1/records/facets`, async ({ request }) => {
        await record(request, true);
        return HttpResponse.json(facetsResponse);
      }),
      http.post(`${base}/f%2F1/records/facet-options`, async ({ request }) => {
        await record(request, true);
        return HttpResponse.json(facetOptionsResponse);
      }),
      http.get(`${base}/f%2F1/records/r%2F1`, async ({ request }) => {
        await record(request, false);
        return HttpResponse.json(detailResponse);
      }),
      http.post(`${base}/f%2F1/records/r%2F1/navigation`, async ({ request }) => {
        await record(request, true);
        return HttpResponse.json(navigationResponse);
      }),
      http.post(`${base}/f%2F1/records/dashboard`, async ({ request }) => {
        await record(request, true);
        return HttpResponse.json(dashboardResponse);
      }),
      http.get(`${base}/f%2F1/dashboard-settings`, async ({ request }) => {
        await record(request, false);
        return HttpResponse.json(settingsResponse);
      }),
      http.put(`${base}/f%2F1/dashboard-settings`, async ({ request }) => {
        await record(request, true);
        return new HttpResponse(null, { status: 204 });
      }),
    );

    const privateFilters: FormRecordFiltersRequest = {
      search: "secreto privado",
      respondents: [{ kind: "Member", id: memberId }],
      conditions: [{ fieldId: fieldChoice, operator: "in", values: [choiceId] }],
    };

    const cols = await fetchFormRecordColumns("f/1");
    const searched = await searchFormRecords("f/1", { filters: privateFilters, page: 1, pageSize: 10, sort: "-submittedAtUtc" });
    const facets = await fetchFormRecordFacets("f/1", { filters: privateFilters, dimensions: [`field:${fieldChoice}`] });
    const facetOptions = await fetchFormRecordFacetOptions("f/1", { filters: privateFilters, dimension: "respondent", search: "ana", page: 1, pageSize: 10 });
    const detail = await fetchFormRecord("f/1", "r/1");
    const nav = await fetchFormRecordNavigation("f/1", "r/1", { filters: privateFilters, sort: "-submittedAtUtc" });
    const dash = await fetchFormDashboard("f/1", { filters: privateFilters, period: "Day" });
    const settings = await fetchFormDashboardSettings("f/1");
    const savedSettings = await updateFormDashboardSettings("f/1", { hiddenCards: ["respondents"], countBy: { [`choice:${fieldChoice}`]: `sum:${fieldNum}` } });

    expect(columnsResponseSchema.parse(cols)).toEqual(columnsResponse);
    expect(pagedRecordsSchema.parse(searched)).toEqual(searchResponse);
    expect(facetsResponseSchema.parse(facets)).toEqual(facetsResponse);
    expect(pagedFacetOptionsSchema.parse(facetOptions)).toEqual(facetOptionsResponse);
    expect(recordDetailSchema.parse(detail)).toEqual(detailResponse);
    expect(navigationSchema.parse(nav)).toEqual(navigationResponse);
    expect(dashboardSchema.parse(dash)).toEqual(dashboardResponse);
    expect(dashboardSettingsSchema.parse(settings)).toEqual(settingsResponse);
    expect(savedSettings).toBeUndefined();

    // Ninguna ruta lleva filtros privados en la query ni Idempotency-Key en lecturas POST.
    for (const call of calls) {
      expect(call.query).toBe("");
      expect(call.idem).toBeNull();
    }
    expect(calls.map((call) => `${call.method} ${call.path}`)).toEqual([
      `GET ${base}/f%2F1/records/columns`,
      `POST ${base}/f%2F1/records/search`,
      `POST ${base}/f%2F1/records/facets`,
      `POST ${base}/f%2F1/records/facet-options`,
      `GET ${base}/f%2F1/records/r%2F1`,
      `POST ${base}/f%2F1/records/r%2F1/navigation`,
      `POST ${base}/f%2F1/records/dashboard`,
      `GET ${base}/f%2F1/dashboard-settings`,
      `PUT ${base}/f%2F1/dashboard-settings`,
    ]);
  });

  it("exportFormRecords baja el Excel como Blob, extrae el nombre UTF-8 o plano de Content-Disposition y propaga errores ProblemDetails", async () => {
    let exportQuery = "";
    let exportBody: unknown;
    const bytes = new Uint8Array([0x50, 0x4b, 0x03, 0x04]);

    server.use(
      http.post(`${base}/f-1/records/export`, async ({ request }) => {
        exportQuery = new URL(request.url).search;
        exportBody = await request.json();
        return new HttpResponse(bytes, {
          status: 200,
          headers: {
            "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            "Content-Disposition": "attachment; filename=\"visita-a-cliente-2026-10-15.xlsx\"; filename*=UTF-8''Inspecci%C3%B3n%20veh%C3%ADculo-2026-10-15.xlsx",
          },
        });
      }),
      http.post(`${base}/f-sin-header/records/export`, () => new HttpResponse(bytes, {
        status: 200,
        headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" },
      })),
      http.post(`${base}/f-ocupado/records/export`, () => HttpResponse.json(
        { code: "Forms.RecordExport.TooManyAtOnce", detail: "Hay muchas exportaciones en curso.", traceId: "00-1" },
        { status: 429, headers: { "Content-Type": "application/problem+json", "Retry-After": "12" } },
      )),
    );

    const downloaded = await exportFormRecords("f-1", {
      filters: { search: "motor" },
      sort: "catalogField",
      sortFieldId: "00000000-0000-4000-8000-000000000103",
      sortCatalogFieldId: "00000000-0000-4000-8000-000000000201",
      columns: "Visible",
      visibleKeys: ["submittedAtUtc", "field:00000000-0000-4000-8000-000000000103"],
    }, "respaldo.xlsx");

    expect(exportQuery).toBe("");
    expect(exportBody).toEqual({
      filters: { search: "motor" },
      sort: "catalogField",
      sortFieldId: "00000000-0000-4000-8000-000000000103",
      sortCatalogFieldId: "00000000-0000-4000-8000-000000000201",
      columns: "Visible",
      visibleKeys: ["submittedAtUtc", "field:00000000-0000-4000-8000-000000000103"],
    });
    expect(downloaded.fileName).toBe("Inspección vehículo-2026-10-15.xlsx");
    expect(downloaded.blob).toBeInstanceOf(Blob);
    expect(new Uint8Array(await downloaded.blob.arrayBuffer())).toEqual(bytes);

    const fallback = await exportFormRecords("f-sin-header", { columns: "All" }, "respaldo.xlsx");
    expect(fallback.fileName).toBe("respaldo.xlsx");

    await expect(exportFormRecords("f-ocupado", { columns: "All" })).rejects.toEqual(
      expect.objectContaining({ status: 429, code: "Forms.RecordExport.TooManyAtOnce", retryAfterSeconds: 12 }),
    );
    await expect(exportFormRecords("f-ocupado", { columns: "All" })).rejects.toBeInstanceOf(ApiError);
  });

  it("valida contra openapi.json y examples/forms.json con zod estricto todas las rutas publicadas de respuestas", () => {
    const openapi = JSON.parse(readFileSync(path.join(contractsRoot, "openapi.json"), "utf8")) as {
      paths: Record<string, Record<string, { responses?: Record<string, unknown> }>>;
    };
    for (const route of [
      "/api/organization/forms/overview",
      "/api/organization/forms/{id}/records/columns",
      "/api/organization/forms/{id}/records/search",
      "/api/organization/forms/{id}/records/facets",
      "/api/organization/forms/{id}/records/facet-options",
      "/api/organization/forms/{id}/records/{recordId}",
      "/api/organization/forms/{id}/records/{recordId}/navigation",
      "/api/organization/forms/{id}/records/export",
      "/api/organization/forms/{id}/records/dashboard",
      "/api/organization/forms/{id}/dashboard-settings",
    ]) {
      expect(openapi.paths).toHaveProperty([route]);
    }

    const recorded = JSON.parse(readFileSync(path.join(contractsRoot, "examples/forms.json"), "utf8")) as {
      examples: Array<{ name?: string; method: string; path: string; status: number; body?: unknown }>;
    };
    for (const example of recorded.examples) {
      const schema = responseSchemasByRoute[`${example.method} ${example.path} ${example.status}`];
      if (!schema) continue;
      const result = schema.safeParse(example.body);
      expect(result.success, `${example.method} ${example.path} (${example.name ?? ""}): ${result.success ? "" : result.error.message}`).toBe(true);
    }

    // Verifica que z.strictObject rechaza un campo no declarado o un enum fuera del contrato.
    expect(columnsResponseSchema.safeParse({
      formName: "Visita", prefix: "VIS", activeVersionNumber: 1, columns: [], versions: [1], searchLabels: [], undeclared: true,
    }).success).toBe(false);
    expect(dashboardSchema.safeParse({
      period: "day", total: 0, buckets: [], numbers: [], choices: [], respondents: [],
    }).success).toBe(false);
  });
});
