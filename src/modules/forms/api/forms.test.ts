import { readFileSync } from "node:fs";
import path from "node:path";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { schemaEnumValues } from "@/shared/api/generated/validation";
import { server } from "@/test/mocks/server";
import {
  catalogUsedByQueryKey,
  checkFormPublication,
  copyForm,
  createForm,
  createFormPublication,
  deactivateForm,
  deleteForm,
  discardFormPublication,
  fetchCatalogUsedBy,
  fetchForm,
  fetchFormCopyProposal,
  fetchFormFilterCounts,
  fetchFormLifecycle,
  fetchFormPreview,
  fetchFormPublication,
  fetchForms,
  fetchFormsOverview,
  formCopyProposalQueryKey,
  formFilterCountsQueryKey,
  formLifecycleQueryKey,
  formPreviewQueryKey,
  formPublicationQueryKey,
  formQueryKey,
  formsDefinitionsQueryRoot,
  formsOverviewQueryKey,
  formsQueryKey,
  refreshFormPublication,
  resolveFormPublication,
  updateFormDraft,
} from "./forms";
import { calculationSchema, logicConditionSchema, questionTypeSchema } from "./testSupport";
import type {
  CopyFormRequest,
  CreateFormRequest,
  CreateFormPublicationRequest,
  FormCopyProposalResponse,
  FormDeactivatedResponse,
  FormDeactivationResponse,
  FormDetailResponse,
  FormFilterCountsResponse,
  FormFolderBadge,
  FormLastRecordSummaryResponse,
  FormLifecycleResponse,
  FormOverviewResponse,
  FormQuestionResponse,
  FormRetirementResponse,
  FormSummaryResponse,
  PagedResultOfFormOverviewResponse,
  PagedResultOfFormSummaryResponse,
  PublicationCheckResponse,
} from "./types";

const base = "/api/organization/forms";
const contractsRoot = path.resolve(import.meta.dirname, "../../../../../ArquitecturaBaseMutitenant/docs/contracts");

interface OpenApiSchema { properties?: Record<string, unknown>; enum?: unknown[] }
interface OpenApi {
  paths: Record<string, Record<string, unknown>>;
  components: { schemas: Record<string, OpenApiSchema> };
}
const openapi = JSON.parse(readFileSync(path.join(contractsRoot, "openapi.json"), "utf8")) as OpenApi;

const utc = z.iso.datetime({ offset: true });
const audienceSchema = z.enum(["Employees", "Customers", "Both"]);
const publicationStateSchema = z.enum(["Accepted", "Preparing", "Publishing", "Unconfirmed", "NeedsReview", "ActivationPending", "Published", "Failed"]);
const retirementStateSchema = z.enum(["Pending", "Uncertain", "Deprecated", "NeedsAttention"]);
const statusFilterSchema = z.enum(["All", "Published", "Drafts", "Deactivated", "pendingApproval"]);
const overviewStatusFilterSchema = z.enum(["Active", "Deactivated", "pendingApproval"]);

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

const lastRecordSchema = z.strictObject({
  id: z.guid(),
  displayNumber: z.string(),
  submittedAtUtc: utc,
}) satisfies z.ZodType<FormLastRecordSummaryResponse>;

/** `retirement` (E17): solo de uno dado de baja que tuvo un Flow; entre varias versiones prima `NeedsAttention`. */
const retirementSchema = z.strictObject({
  state: retirementStateSchema,
  deprecatedAtUtc: utc.nullable().optional(),
}) satisfies z.ZodType<FormRetirementResponse>;

/** Las carpetas de la fila (E26): hasta tres y cuántas son. */
const rowFoldersSchema = z.array(z.strictObject({
  id: z.guid(),
  name: z.string(),
  icon: z.string(),
  parentName: z.string().nullable().optional(),
})) satisfies z.ZodType<FormFolderBadge[]>;

const formSummarySchema = z.strictObject({
  id: z.guid(),
  name: z.string(),
  prefix: z.string(),
  audience: audienceSchema,
  status: z.enum(["Published", "Draft"]),
  questionCount: z.number().int(),
  updatedAtUtc: utc,
  activeVersionNumber: z.number().int().nullable().optional(),
  publishedAtUtc: utc.nullable().optional(),
  publication: z.strictObject({ state: publicationStateSchema, versionNumber: z.number().int() }).nullable().optional(),
  recordCount: z.number().int().nullable().optional(),
  lastRecord: lastRecordSchema.nullable().optional(),
  deactivatedAtUtc: utc.nullable().optional(),
  hasRecords: z.boolean(),
  openSends: z.number().int().nonnegative().nullable().optional(),
  retirement: retirementSchema.nullable().optional(),
  canLoad: z.boolean().optional(),
  appOnly: z.boolean().optional(),
  whatsAppConnected: z.boolean().optional(),
  pending: z.number().int().nonnegative().nullable().optional(),
  folders: rowFoldersSchema.optional(),
  folderCount: z.number().int().nonnegative().optional(),
}) satisfies z.ZodType<FormSummaryResponse>;

const formOverviewSchema = z.strictObject({
  id: z.guid(),
  name: z.string(),
  prefix: z.string(),
  recordCount: z.number().int(),
  lastRecord: lastRecordSchema.nullable().optional(),
  deactivatedAtUtc: utc.nullable().optional(),
  canLoad: z.boolean().optional(),
  appOnly: z.boolean().optional(),
  whatsAppConnected: z.boolean().optional(),
  pending: z.number().int().nonnegative().nullable().optional(),
  folders: rowFoldersSchema.optional(),
  folderCount: z.number().int().nonnegative().optional(),
}) satisfies z.ZodType<FormOverviewResponse>;

const filterCountsSchema = z.strictObject({
  all: z.number().int().nonnegative(),
  deactivated: z.number().int().nonnegative(),
}) satisfies z.ZodType<FormFilterCountsResponse>;

const issueSchema = z.strictObject({
  fieldId: z.guid().nullable().optional(),
  titleId: z.guid().nullable().optional(),
  choiceId: z.guid().nullable().optional(),
  path: z.string(),
  code: z.string(),
  limit: z.number().int().nullable().optional(),
  length: z.number().int().nullable().optional(),
  reason: z.enum(schemaEnumValues.FormPublicationIssueResponse.reason).optional(),
  minimum: z.number().int().optional(),
  whatsApp: z.boolean().optional(),
});

const deactivatedSchema = z.strictObject({
  byName: z.string(),
  atUtc: utc,
}) satisfies z.ZodType<FormDeactivatedResponse>;

const formQuestionSchema = z.strictObject({
  fieldId: z.guid(),
  type: questionTypeSchema,
  label: z.string(),
  help: z.string().nullable().optional(),
  required: z.boolean(),
  maxLength: z.number().int().nullable().optional(),
  decimals: z.number().int().nullable().optional(),
  minSelections: z.number().int().nullable().optional(),
  maxSelections: z.number().int().nullable().optional(),
  catalogId: z.guid().nullable().optional(),
  catalogName: z.string().nullable().optional(),
  presentation: z.strictObject({ title: z.array(z.string()), description: z.array(z.string()) }).nullable().optional(),
  options: z.array(z.strictObject({ choiceId: z.guid(), label: z.string() })),
  recipientFilters: z.array(z.strictObject({
    fieldId: z.guid(),
    fieldName: z.string(),
    mode: z.enum(["fixed", "recipient", "answer"]),
    sourceFieldId: z.guid().optional(),
    personDataId: z.guid().nullable().optional(),
    personDataName: z.string().nullable().optional(),
    value: z.string().nullable().optional(),
    valueLabel: z.string().nullable().optional(),
  })).nullable().optional(),
  photoSource: z.enum(["CameraOrGallery", "CameraOnly"]).nullable().optional(),
  minFiles: z.number().int().nullable().optional(),
  maxFiles: z.number().int().nullable().optional(),
  visibleIf: z.array(logicConditionSchema).max(10).optional(),
  calculation: calculationSchema.optional(),
  rows: z.strictObject({ minRows: z.number().int().min(0).max(100), maxRows: z.number().int().min(1).max(100) }).optional(),
  rowsOf: z.guid().optional(),
}) satisfies z.ZodType<FormQuestionResponse>;

const formReadingSchema = z.strictObject({
  recognition: z.string(),
  writtenByAi: z.boolean(),
  fields: z.array(z.strictObject({
    fieldId: z.guid(),
    data: z.string(),
    validations: z.array(z.enum(["CbuCvu", "TaxId", "BankFromAccount", "Amount", "Date"])).max(5),
    catalogMatch: z.strictObject({
      catalogId: z.guid(),
      catalogFieldId: z.guid().nullable().optional(),
    }).nullable().optional(),
  })),
  duplicateFieldIds: z.array(z.guid()),
  attachmentFieldId: z.guid().nullable().optional(),
});

const formReadingTemplateSchema = z.strictObject({
  id: z.guid(),
  version: z.number().int(),
  name: z.string().nullable().optional(),
});

const formDetailSchema = z.strictObject({
  id: z.guid(),
  name: z.string(),
  prefix: z.string(),
  prefixLocked: z.boolean(),
  audience: audienceSchema,
  submitLabel: z.string(),
  questions: z.array(formQuestionSchema),
  titles: z.array(z.strictObject({ titleId: z.guid(), text: z.string(), start: z.number().int() })),
  activeVersion: z.strictObject({ id: z.guid(), number: z.number().int(), publishedAtUtc: utc, appOnly: z.boolean().optional() }).nullable().optional(),
  publication: z.strictObject({
    id: z.guid(),
    state: publicationStateSchema,
    versionNumber: z.number().int(),
    flowName: z.string().nullable().optional(),
    errorCode: z.string().nullable().optional(),
    issues: z.array(issueSchema).nullable().optional(),
    requestedBy: z.string().nullable().optional(),
  }).nullable().optional(),
  canManage: z.boolean(),
  canPublish: z.boolean(),
  hasConnectedNumber: z.boolean(),
  modifiedAtUtc: utc,
  modifiedBy: z.string().nullable().optional(),
  version: z.number().int(),
  deactivated: deactivatedSchema.nullable().optional(),
  hasRecords: z.boolean(),
  retirement: retirementSchema.nullable().optional(),
  maxFileMiB: z.number().int().min(1).max(25).nullable().optional(),
  whatsAppConnected: z.boolean().optional(),
  appOnly: z.boolean().optional(),
  offerWhen: z.string().nullable().optional(),
  reading: formReadingSchema.nullable().optional(),
  readingTemplate: formReadingTemplateSchema.nullable().optional(),
  autoLoad: z.boolean().optional(),
  autoLoadBlockedReason: z.string().nullable().optional(),
}) satisfies z.ZodType<FormDetailResponse>;

const publicationCheckSchema = z.strictObject({
  contentHash: z.string(),
  canPublish: z.boolean(),
  nextVersionNumber: z.number().int(),
  hasConnectedNumber: z.boolean(),
  hasAccountWithoutFlow: z.boolean(),
  issues: z.array(issueSchema),
  changes: z.array(z.strictObject({ kind: z.enum(["Added", "Changed", "Removed", "movedToBlock"]), fieldId: z.guid(), label: z.string() })),
  warnings: z.array(z.strictObject({
    fieldId: z.guid(),
    code: z.enum(["MaxOptionsPerRecipient", "NoOptionsForRecipients", "PeopleWithoutData", "NotForCustomers", "RowsOverLimit"]),
    max: z.number().int().nullable().optional(),
    maxLabel: z.string().nullable().optional(),
    limit: z.number().int().nullable().optional(),
    people: z.number().int().nullable().optional(),
    dataName: z.string().nullable().optional(),
  })),
  nextRecordNumber: z.string(),
  /** Si publicar esto reactiva uno dado de baja (revisión de la E17): el diálogo pasa a «Reactivar» y lo devuelve al publicar. */
  reactivates: z.boolean(),
  componentCount: z.number().int().nonnegative().optional(),
  appOnly: z.boolean().optional(),
}) satisfies z.ZodType<PublicationCheckResponse>;

/** `reactivate` repite el `reactivates` del chequeo; ausente vale `false`, y si no coincide con la baja, 409. */
const createPublicationRequestSchema = z.strictObject({
  contentHash: z.string().nullable().optional(),
  reactivate: z.boolean().nullable().optional(),
}) satisfies z.ZodType<CreateFormPublicationRequest>;

const lifecycleSchema = z.strictObject({
  openSends: z.number().int().nonnegative(),
  lastExpiresAtUtc: utc.nullable().optional(),
  recordCount: z.number().int().nonnegative().nullable().optional(),
  hasFiles: z.boolean().nullable().optional(),
  pendingApprovals: z.number().int().nonnegative().nullable().optional(),
  hasWorkflow: z.boolean().nullable().optional(),
  retirement: retirementSchema.nullable().optional(),
  appOnly: z.boolean().optional(),
  loadsInApp: z.boolean().optional(),
  assistantOffers: z.boolean().nullable().optional(),
  incomingSuggestions: z.number().int().nonnegative().nullable().optional(),
}) satisfies z.ZodType<FormLifecycleResponse>;

const deactivationSchema = z.strictObject({ deactivatedAtUtc: utc }) satisfies z.ZodType<FormDeactivationResponse>;
const copyProposalSchema = z.strictObject({ name: z.string().min(1), prefix: z.string().min(1) }) satisfies z.ZodType<FormCopyProposalResponse>;
const copyRequestSchema = z.strictObject({
  name: z.string().nullable().optional(),
  prefix: z.string().nullable().optional(),
}) satisfies z.ZodType<CopyFormRequest>;

const pagedFormSummarySchema = pagedOf(formSummarySchema) satisfies z.ZodType<PagedResultOfFormSummaryResponse>;
const pagedFormOverviewSchema = pagedOf(formOverviewSchema) satisfies z.ZodType<PagedResultOfFormOverviewResponse>;

/** Cada zod estricto, con el nombre de su componente en openapi.json: sus claves tienen que ser las mismas. */
const componentSchemas: ReadonlyArray<readonly [string, z.ZodObject]> = [
  ["FormSummaryResponse", formSummarySchema],
  ["FormOverviewResponse", formOverviewSchema],
  ["FormFilterCountsResponse", filterCountsSchema],
  ["FormDetailResponse", formDetailSchema],
  ["FormReadingResponse", formReadingSchema],
  ["FormReadingTemplateResponse", formReadingTemplateSchema],
  ["FormQuestionResponse", formQuestionSchema],
  ["FormPublicationIssueResponse", issueSchema],
  ["FormDeactivatedResponse", deactivatedSchema],
  ["FormRetirementResponse", retirementSchema],
  ["PublicationCheckResponse", publicationCheckSchema],
  ["CreateFormPublicationHttpRequest", createPublicationRequestSchema],
  ["FormLifecycleResponse", lifecycleSchema],
  ["FormDeactivationResponse", deactivationSchema],
  ["FormCopyProposalResponse", copyProposalSchema],
  ["CopyFormHttpRequest", copyRequestSchema],
  ["PagedResultOfFormSummaryResponse", pagedFormSummarySchema],
  ["PagedResultOfFormOverviewResponse", pagedFormOverviewSchema],
];

/** Las rutas que ya tienen ejemplos exportados; las nuevas de la E17 se validan en cuanto B12 los exporta. */
const responseSchemasByRoute: Readonly<Record<string, z.ZodType>> = {
  [`GET ${base} 200`]: pagedFormSummarySchema,
  [`GET ${base}/overview 200`]: pagedFormOverviewSchema,
  [`GET ${base}/filter-counts 200`]: filterCountsSchema,
  [`GET ${base}/{id} 200`]: formDetailSchema,
  [`POST ${base} 201`]: formDetailSchema,
  [`POST ${base}/{id}/publication-checks 200`]: publicationCheckSchema,
  [`GET ${base}/{id}/lifecycle 200`]: lifecycleSchema,
  [`POST ${base}/{id}/deactivation 200`]: deactivationSchema,
  [`GET ${base}/{id}/copy-proposal 200`]: copyProposalSchema,
  [`POST ${base}/{id}/copies 201`]: formDetailSchema,
};
const routesWithExamples = [
  `GET ${base} 200`,
  `GET ${base}/overview 200`,
  `GET ${base}/filter-counts 200`,
  `GET ${base}/{id} 200`,
  `POST ${base} 201`,
  `POST ${base}/{id}/publication-checks 200`,
];

const formId = "00000000-0000-4000-8000-000000000020";
const emptyPage = { page: 1, pageSize: 10 as const, totalCount: 1, totalPages: 1, hasPrevious: false, hasNext: false };
const lastRecord: FormLastRecordSummaryResponse = {
  id: "00000000-0000-4000-8000-000000000130",
  displayNumber: "VIS-000130",
  submittedAtUtc: "2026-10-15T19:20:00Z",
};
/** «Visita a cliente» dada de baja, con respuestas y envíos abiertos: la fila del listado con todo lo que suma la E17. */
const deactivatedRow: FormSummaryResponse = {
  id: formId,
  name: "Visita a cliente",
  prefix: "VIS",
  audience: "Employees",
  status: "Published",
  questionCount: 7,
  updatedAtUtc: "2026-10-15T19:20:00Z",
  activeVersionNumber: 2,
  publishedAtUtc: "2026-10-15T19:00:00Z",
  publication: { state: "Published", versionNumber: 2 },
  recordCount: 24,
  lastRecord,
  deactivatedAtUtc: "2026-11-02T14:00:00Z",
  hasRecords: true,
  openSends: 3,
  retirement: { state: "Pending", deprecatedAtUtc: null },
};
const deactivatedDetail: FormDetailResponse = {
  id: formId, name: "Visita a cliente", prefix: "VIS", prefixLocked: true, audience: "Employees", submitLabel: "Enviar",
  questions: [], titles: [], activeVersion: { id: "00000000-0000-4000-8000-000000000031", number: 2, publishedAtUtc: "2026-10-15T19:00:00Z" },
  publication: null, canManage: true, canPublish: true, hasConnectedNumber: true, modifiedAtUtc: "2026-11-02T14:00:00Z",
  modifiedBy: "Lucía Fernández", version: 5,
  deactivated: { byName: "Lucía Fernández", atUtc: "2026-11-02T14:00:00Z" }, hasRecords: true,
  retirement: { state: "Deprecated", deprecatedAtUtc: "2026-11-03T09:00:00Z" },
};

describe("Contrato HTTP y cliente de Formularios (E14 · F1, E17 · F1)", () => {
  it("arma las claves bajo formsQueryRoot sin chocar con los catálogos", () => {
    expect(formsDefinitionsQueryRoot).toEqual(["forms", "definitions"]);
    expect(formsQueryKey({ page: 1, pageSize: 10, sort: "name", status: "Published" })).toEqual([
      "forms", "definitions", "list", { page: 1, pageSize: 10, sort: "name", status: "Published" },
    ]);
    expect(formFilterCountsQueryKey).toEqual(["forms", "definitions", "filter-counts"]);
    expect(formQueryKey("f-1")).toEqual(["forms", "definitions", "detail", "f-1"]);
    expect(formPublicationQueryKey("f-1", "p-1")).toEqual(["forms", "definitions", "detail", "f-1", "publications", "p-1"]);
    expect(formPreviewQueryKey("f-1", "v-1")).toEqual(["forms", "definitions", "detail", "f-1", "versions", "v-1", "preview"]);
    expect(catalogUsedByQueryKey("c-1", { page: 2, pageSize: 10 })).toEqual(["forms", "definitions", "used-by", "c-1", { page: 2, pageSize: 10 }]);
  });

  it("fetchForms y fetchFormFilterCounts piden el listado con sus parámetros y el conteo total", async () => {
    const urls: URL[] = [];
    server.use(
      http.get(base, ({ request }) => {
        urls.push(new URL(request.url));
        return HttpResponse.json({ items: [], page: 1, pageSize: 10, totalCount: 0, totalPages: 0, hasPrevious: false, hasNext: false });
      }),
      http.get(`${base}/filter-counts`, () => HttpResponse.json({ all: 4, deactivated: 1 })),
    );

    await fetchForms({ page: 1, pageSize: 10, sort: "-updatedAtUtc", search: "visita", status: "Published" });
    await fetchForms({ page: 2, pageSize: 20 });
    const counts = await fetchFormFilterCounts();

    expect(Object.fromEntries(urls[0].searchParams)).toEqual({
      page: "1", pageSize: "10", sort: "-updatedAtUtc", search: "visita", status: "Published",
    });
    expect(Object.fromEntries(urls[1].searchParams)).toEqual({ page: "2", pageSize: "20" });
    expect(counts).toEqual({ all: 4, deactivated: 1 });
  });

  it("createForm, fetchForm y updateFormDraft envían el borrador, Idempotency-Key y la versión", async () => {
    let createHeaders: Headers | undefined;
    let createBody: unknown;
    let draftBody: unknown;
    const detail = {
      id: "00000000-0000-4000-8000-000000000010", name: "Visita a cliente", prefix: "VIS", prefixLocked: false,
      audience: "Employees" as const, submitLabel: "Enviar", questions: [], titles: [], activeVersion: null, publication: null,
      canManage: true, canPublish: true, hasConnectedNumber: true, modifiedAtUtc: "2026-12-03T12:00:00Z", modifiedBy: "Lucía Fernández", version: 1,
      hasRecords: false,
    };

    server.use(
      http.post(base, async ({ request }) => {
        createHeaders = request.headers;
        createBody = await request.json();
        return HttpResponse.json(detail, { status: 201 });
      }),
      http.get(`${base}/f%2F1`, () => HttpResponse.json(detail)),
      http.put(`${base}/f%2F1/draft`, async ({ request }) => {
        draftBody = await request.json();
        return HttpResponse.json({ version: 2, questions: [], titles: [] });
      }),
    );

    const created = await createForm({
      name: "Visita a cliente", audience: "Employees", submitLabel: "Enviar", questions: [], titles: [],
    }, "idem-form-1");
    const loaded = await fetchForm("f/1");
    const updated = await updateFormDraft("f/1", {
      name: "Visita a cliente", prefix: "VIS", audience: "Employees", submitLabel: "Enviar", questions: [], titles: [], version: 1,
    });

    expect(createHeaders?.get("Idempotency-Key")).toBe("idem-form-1");
    expect(createBody).toEqual({ name: "Visita a cliente", audience: "Employees", submitLabel: "Enviar", questions: [], titles: [] });
    expect(created.id).toBe(detail.id);
    expect(loaded.prefix).toBe("VIS");
    expect(formDetailSchema.safeParse(loaded).success).toBe(true);
    expect(draftBody).toEqual({
      name: "Visita a cliente", prefix: "VIS", audience: "Employees", submitLabel: "Enviar", questions: [], titles: [], version: 1,
    });
    expect(updated.version).toBe(2);
  });

  it("envía una referencia de borrador por alias y lee solo las identidades definitivas del API", async () => {
    const sourceAlias = "00000000-0000-4000-8000-000000000901";
    const choiceAlias = "00000000-0000-4000-8000-000000000902";
    const detailId = "00000000-0000-4000-8000-000000000903";
    const fieldId = "00000000-0000-4000-8000-000000000904";
    const choiceId = "00000000-0000-4000-8000-000000000905";
    const baseQuestion = { type: "Choice", label: "Motivo", required: true, options: [] } as const;
    const request: CreateFormRequest = {
      name: "Visita", audience: "Employees", submitLabel: "Enviar",
      questions: [{
        ...baseQuestion, fieldId: null, clientFieldId: sourceAlias,
        options: [{ choiceId: null, clientChoiceId: choiceAlias, label: "Pedido" }],
      }, {
        type: "ShortText", label: "Detalle", visibleIf: [{ fieldId: sourceAlias, operator: "in", values: [choiceAlias] }],
      }],
    };
    const responseQuestions: FormQuestionResponse[] = [
      { ...baseQuestion, fieldId, options: [{ choiceId, label: "Pedido" }] },
      { fieldId: detailId, type: "ShortText", required: false, label: "Detalle", options: [],
        visibleIf: [{ fieldId, operator: "in", values: [choiceId] }] },
    ];
    server.use(http.put(`${base}/f-1/draft`, async ({ request: sent }) => {
      expect(await sent.json()).toEqual({ ...request, prefix: "VIS", version: 1 });
      return HttpResponse.json({ version: 2, questions: responseQuestions, titles: [] });
    }));
    const result = await updateFormDraft("f-1", { ...request, prefix: "VIS", version: 1 });
    expect(result.questions.map((question) => formQuestionSchema.parse(question))).toEqual(responseQuestions);
    expect(formQuestionSchema.safeParse({ ...responseQuestions[0], clientFieldId: sourceAlias }).success).toBe(false);
  });

  it("recorre las rutas de comprobación, publicación, consulta, resolución, descarte, vista oficial y used-by", async () => {
    const calls: Array<{ method: string; path: string; idem: string | null; body?: unknown }> = [];
    const publication = {
      id: "00000000-0000-4000-8000-000000000020", state: "Published" as const, versionNumber: 1,
      flowName: "Visita a cliente · v1 · ab63a1f9", errorCode: null, issues: null, requestedBy: "Lucía Fernández",
    };

    server.use(
      http.post(`${base}/f-1/publication-checks`, ({ request }) => {
        calls.push({ method: request.method, path: new URL(request.url).pathname, idem: request.headers.get("Idempotency-Key") });
        return HttpResponse.json({
          contentHash: "abc123", canPublish: true, nextVersionNumber: 1, hasConnectedNumber: true, hasAccountWithoutFlow: false,
          issues: [], changes: [], warnings: [], nextRecordNumber: "VIS-000025", reactivates: true,
        });
      }),
      http.post(`${base}/f-1/publications`, async ({ request }) => {
        calls.push({
          method: request.method, path: new URL(request.url).pathname,
          idem: request.headers.get("Idempotency-Key"), body: await request.json(),
        });
        return HttpResponse.json({ publicationId: publication.id, state: "Accepted" }, { status: 202 });
      }),
      http.get(`${base}/f-1/publications/p-1`, ({ request }) => {
        calls.push({ method: request.method, path: new URL(request.url).pathname, idem: request.headers.get("Idempotency-Key") });
        return HttpResponse.json(publication);
      }),
      http.post(`${base}/f-1/publications/p-1/check`, ({ request }) => {
        calls.push({ method: request.method, path: new URL(request.url).pathname, idem: request.headers.get("Idempotency-Key") });
        return HttpResponse.json(publication);
      }),
      http.post(`${base}/f-1/publications/p-1/resolution`, async ({ request }) => {
        calls.push({
          method: request.method, path: new URL(request.url).pathname,
          idem: request.headers.get("Idempotency-Key"), body: await request.json(),
        });
        return HttpResponse.json(publication);
      }),
      http.post(`${base}/f-1/publications/p-1/discard`, ({ request }) => {
        calls.push({ method: request.method, path: new URL(request.url).pathname, idem: request.headers.get("Idempotency-Key") });
        return HttpResponse.json({ ...publication, state: "Failed" });
      }),
      http.get(`${base}/f-1/versions/v-1/preview`, ({ request }) => {
        calls.push({ method: request.method, path: new URL(request.url).pathname, idem: request.headers.get("Idempotency-Key") });
        return HttpResponse.json({ url: "https://business.facebook.com/wa/manage/flows/1/preview/", expiresAtUtc: "2026-12-03T13:00:00Z" });
      }),
      http.get(`${base}/catalogs/c-1/used-by`, ({ request }) => {
        calls.push({ method: request.method, path: `${new URL(request.url).pathname}?${new URL(request.url).searchParams.toString()}`, idem: null });
        return HttpResponse.json({ items: [{ formId: "f-1", name: "Visita a cliente" }], page: 1, pageSize: 10, totalCount: 1, totalPages: 1, hasPrevious: false, hasNext: false });
      }),
    );

    const check = await checkFormPublication("f-1");
    await createFormPublication("f-1", { contentHash: "abc123", reactivate: check.reactivates }, "idem-pub-1");
    await fetchFormPublication("f-1", "p-1");
    await refreshFormPublication("f-1", "p-1");
    await resolveFormPublication("f-1", "p-1", { outcome: "Published" });
    await discardFormPublication("f-1", "p-1");
    const preview = await fetchFormPreview("f-1", "v-1");
    const usedBy = await fetchCatalogUsedBy("c-1", { page: 1, pageSize: 10, sort: "name" });

    expect(calls).toEqual([
      { method: "POST", path: `${base}/f-1/publication-checks`, idem: null },
      { method: "POST", path: `${base}/f-1/publications`, idem: "idem-pub-1", body: { contentHash: "abc123", reactivate: true } },
      { method: "GET", path: `${base}/f-1/publications/p-1`, idem: null },
      { method: "POST", path: `${base}/f-1/publications/p-1/check`, idem: null },
      { method: "POST", path: `${base}/f-1/publications/p-1/resolution`, idem: null, body: { outcome: "Published" } },
      { method: "POST", path: `${base}/f-1/publications/p-1/discard`, idem: null },
      { method: "GET", path: `${base}/f-1/versions/v-1/preview`, idem: null },
      { method: "GET", path: `${base}/catalogs/c-1/used-by?page=1&pageSize=10&sort=name`, idem: null },
    ]);
    // «Próxima respuesta» del diálogo de reactivar (131) sale de `nextRecordNumber`.
    expect(check.nextRecordNumber).toBe("VIS-000025");
    expect(preview.url).toContain("business.facebook.com");
    expect(usedBy.items).toEqual([{ formId: "f-1", name: "Visita a cliente" }]);
  });

  it("suma los órdenes de respuestas en fetchForms y el filtro de estado (E17) en fetchFormsOverview", async () => {
    expect(formsOverviewQueryKey({ page: 1, pageSize: 10, sort: "-recordCount", status: "Deactivated" })).toEqual([
      "forms", "definitions", "overview", { page: 1, pageSize: 10, sort: "-recordCount", status: "Deactivated" },
    ]);

    const urls: URL[] = [];
    const summaryPayload: PagedResultOfFormSummaryResponse = { ...emptyPage, items: [deactivatedRow] };
    const overviewPayload: PagedResultOfFormOverviewResponse = {
      ...emptyPage,
      items: [{ id: formId, name: "Visita a cliente", prefix: "VIS", recordCount: 24, lastRecord, deactivatedAtUtc: "2026-11-02T14:00:00Z" }],
    };

    server.use(
      http.get(base, ({ request }) => {
        urls.push(new URL(request.url));
        return HttpResponse.json(summaryPayload);
      }),
      http.get(`${base}/overview`, ({ request }) => {
        urls.push(new URL(request.url));
        return HttpResponse.json(overviewPayload);
      }),
    );

    const listed = await fetchForms({ page: 1, pageSize: 10, sort: "-lastRecordAtUtc", status: "Deactivated" });
    const overview = await fetchFormsOverview({ page: 1, pageSize: 10, sort: "-recordCount", search: "visita", status: "Deactivated" });
    await fetchFormsOverview({ page: 1, pageSize: 10, status: null });

    expect(Object.fromEntries(urls[0].searchParams)).toEqual({ page: "1", pageSize: "10", sort: "-lastRecordAtUtc", status: "Deactivated" });
    expect(Object.fromEntries(urls[1].searchParams)).toEqual({
      page: "1", pageSize: "10", sort: "-recordCount", search: "visita", status: "Deactivated",
    });
    // Sin filtro no viaja `status`: el back devuelve todos.
    expect(Object.fromEntries(urls[2].searchParams)).toEqual({ page: "1", pageSize: "10" });
    expect(pagedFormSummarySchema.parse(listed)).toEqual(summaryPayload);
    expect(pagedFormOverviewSchema.parse(overview)).toEqual(overviewPayload);
  });

  it("lee el ciclo de vida, da de baja sin cuerpo, borra con la versión, propone y copia con Idempotency-Key (E17)", async () => {
    const calls: Array<{ method: string; path: string; query: Record<string, string>; idem: string | null; body?: unknown }> = [];
    const record = async (request: Request) => {
      const url = new URL(request.url);
      const text = request.method === "GET" ? "" : await request.text();
      calls.push({
        method: request.method,
        path: url.pathname,
        query: Object.fromEntries(url.searchParams),
        idem: request.headers.get("Idempotency-Key"),
        body: text ? JSON.parse(text) : undefined,
      });
    };
    const lifecycle: FormLifecycleResponse = {
      openSends: 3, lastExpiresAtUtc: "2026-11-09T14:00:00Z", recordCount: null, retirement: { state: "Uncertain", deprecatedAtUtc: null },
    };
    const proposal: FormCopyProposalResponse = { name: "Visita a cliente (copia)", prefix: "VIS2" };
    const copy: FormDetailResponse = {
      ...deactivatedDetail, id: "00000000-0000-4000-8000-000000000040", name: proposal.name, prefix: proposal.prefix, prefixLocked: false,
      activeVersion: null, deactivated: null, hasRecords: false, retirement: null, version: 1,
    };

    server.use(
      http.get(`${base}/:id/lifecycle`, async ({ request }) => { await record(request); return HttpResponse.json(lifecycle); }),
      http.post(`${base}/:id/deactivation`, async ({ request }) => {
        await record(request);
        return HttpResponse.json({ deactivatedAtUtc: "2026-11-02T14:00:00Z" });
      }),
      http.delete(`${base}/:id`, async ({ request }) => { await record(request); return new HttpResponse(null, { status: 204 }); }),
      http.get(`${base}/:id/copy-proposal`, async ({ request }) => { await record(request); return HttpResponse.json(proposal); }),
      http.post(`${base}/:id/copies`, async ({ request }) => {
        await record(request);
        return HttpResponse.json(copy, { status: 201, headers: { Location: `${base}/${copy.id}` } });
      }),
    );

    await expect(fetchFormLifecycle("f/1")).resolves.toEqual(lifecycle);
    await expect(deactivateForm("f/1")).resolves.toEqual({ deactivatedAtUtc: "2026-11-02T14:00:00Z" });
    await expect(deleteForm("f/1", 5)).resolves.toBeUndefined();
    await expect(fetchFormCopyProposal("f/1")).resolves.toEqual(proposal);
    await expect(copyForm("f/1", { name: "Visita a cliente (copia)", prefix: "VIS2" }, "idem-copia-1")).resolves.toEqual(copy);

    expect(calls).toEqual([
      { method: "GET", path: `${base}/f%2F1/lifecycle`, query: {}, idem: null, body: undefined },
      // Dar de baja no lleva cuerpo, versión ni Idempotency-Key: lo protege el estado (T7).
      { method: "POST", path: `${base}/f%2F1/deactivation`, query: {}, idem: null, body: undefined },
      { method: "DELETE", path: `${base}/f%2F1`, query: { version: "5" }, idem: null, body: undefined },
      { method: "GET", path: `${base}/f%2F1/copy-proposal`, query: {}, idem: null, body: undefined },
      { method: "POST", path: `${base}/f%2F1/copies`, query: {}, idem: "idem-copia-1", body: { name: "Visita a cliente (copia)", prefix: "VIS2" } },
    ]);
    // Los diálogos leen al abrirse y cuelgan del detalle: invalidar el formulario los vuelve a leer.
    expect(formLifecycleQueryKey("f-1")).toEqual(["forms", "definitions", "detail", "f-1", "lifecycle"]);
    expect(formCopyProposalQueryKey("f-1")).toEqual(["forms", "definitions", "detail", "f-1", "copy-proposal"]);
  });

  it("valida con zod estricto contra openapi.json y examples/forms.json las rutas de los formularios", () => {
    for (const route of [
      base,
      `${base}/overview`,
      `${base}/filter-counts`,
      `${base}/{id}`,
      `${base}/{id}/publication-checks`,
      `${base}/{id}/lifecycle`,
      `${base}/{id}/deactivation`,
      `${base}/{id}/copy-proposal`,
      `${base}/{id}/copies`,
    ]) {
      expect(openapi.paths).toHaveProperty([route]);
    }
    expect(openapi.paths[`${base}/{id}`]).toHaveProperty("delete");
    for (const [name, schema] of componentSchemas) {
      expect(Object.keys(schema.shape).sort(), name).toEqual(Object.keys(openapi.components.schemas[name].properties ?? {}).sort());
    }
    const enumOf = (name: string) => (openapi.components.schemas[name].enum ?? []).filter((value) => value !== null);
    expect(enumOf("FormQuestionType")).toEqual(questionTypeSchema.options);
    expect(enumOf("FormRetirementState")).toEqual(retirementStateSchema.options);
    expect(enumOf("FormStatusFilter")).toEqual(statusFilterSchema.options);
    expect(enumOf("FormOverviewStatusFilter")).toEqual(overviewStatusFilterSchema.options);

    const recorded = JSON.parse(readFileSync(path.join(contractsRoot, "examples/forms.json"), "utf8")) as {
      examples: Array<{ name?: string; method: string; path: string; status: number; body?: unknown }>;
    };
    const seen = new Set<string>();
    for (const example of recorded.examples) {
      const route = `${example.method} ${example.path} ${example.status}`;
      const schema = responseSchemasByRoute[route];
      if (!schema) continue;
      seen.add(route);
      const result = schema.safeParse(example.body);
      expect(result.success, `${route} (${example.name ?? ""}): ${result.success ? "" : result.error.message}`).toBe(true);
    }
    for (const route of routesWithExamples) expect(seen, route).toContain(route);

    expect(formSummarySchema.safeParse(deactivatedRow).success).toBe(true);
    expect(formDetailSchema.safeParse(deactivatedDetail).success).toBe(true);
    // Un campo que el contrato no declara, un estado del retiro fuera del enum o una fila sin `hasRecords` se rechazan.
    expect(formSummarySchema.safeParse({ ...deactivatedRow, undeclared: true }).success).toBe(false);
    expect(formSummarySchema.safeParse({ ...deactivatedRow, retirement: { state: "Retired" } }).success).toBe(false);
    const { hasRecords: _omitted, ...withoutHasRecords } = deactivatedRow;
    expect(formSummarySchema.safeParse(withoutHasRecords).success).toBe(false);
    expect(filterCountsSchema.safeParse({ all: 4 }).success).toBe(false);
    expect(lifecycleSchema.safeParse({ openSends: 0 }).success).toBe(true);
  });
});
