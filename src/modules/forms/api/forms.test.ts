import { readFileSync } from "node:fs";
import path from "node:path";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { server } from "@/test/mocks/server";
import {
  catalogUsedByQueryKey,
  checkFormPublication,
  createForm,
  createFormPublication,
  discardFormPublication,
  fetchCatalogUsedBy,
  fetchForm,
  fetchFormFilterCounts,
  fetchFormPreview,
  fetchFormPublication,
  fetchForms,
  fetchFormsOverview,
  formFilterCountsQueryKey,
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
import type {
  FormLastRecordSummaryResponse,
  FormOverviewResponse,
  FormSummaryResponse,
  PagedResultOfFormOverviewResponse,
  PagedResultOfFormSummaryResponse,
} from "./types";

const base = "/api/organization/forms";
const examplesPath = path.resolve(import.meta.dirname, "../../../../../ArquitecturaBaseMutitenant/docs/contracts/examples/forms.json");

const lastRecordSchema: z.ZodType<FormLastRecordSummaryResponse> = z.strictObject({
  id: z.guid(),
  displayNumber: z.string(),
  submittedAtUtc: z.iso.datetime({ offset: true }),
});

const formSummarySchema: z.ZodType<FormSummaryResponse> = z.strictObject({
  id: z.guid(),
  name: z.string(),
  prefix: z.string(),
  audience: z.enum(["Employees", "Customers", "Both"]),
  status: z.enum(["Published", "Draft"]),
  questionCount: z.number().int(),
  updatedAtUtc: z.iso.datetime({ offset: true }),
  activeVersionNumber: z.number().int().nullable().optional(),
  publishedAtUtc: z.iso.datetime({ offset: true }).nullable().optional(),
  publication: z.strictObject({
    state: z.enum(["Accepted", "Preparing", "Publishing", "Unconfirmed", "NeedsReview", "ActivationPending", "Published", "Failed"]),
    versionNumber: z.number().int(),
  }).nullable().optional(),
  recordCount: z.number().int().nullable().optional(),
  lastRecord: lastRecordSchema.nullable().optional(),
});

const pagedFormSummarySchema: z.ZodType<PagedResultOfFormSummaryResponse> = z.strictObject({
  items: z.array(formSummarySchema),
  page: z.number().int(),
  pageSize: z.number().int(),
  totalCount: z.number().int(),
  totalPages: z.number().int().optional(),
  hasPrevious: z.boolean().optional(),
  hasNext: z.boolean().optional(),
});

const formOverviewSchema: z.ZodType<FormOverviewResponse> = z.strictObject({
  id: z.guid(),
  name: z.string(),
  prefix: z.string(),
  recordCount: z.number().int(),
  lastRecord: lastRecordSchema.nullable().optional(),
});

const pagedFormOverviewSchema: z.ZodType<PagedResultOfFormOverviewResponse> = z.strictObject({
  items: z.array(formOverviewSchema),
  page: z.number().int(),
  pageSize: z.number().int(),
  totalCount: z.number().int(),
  totalPages: z.number().int().optional(),
  hasPrevious: z.boolean().optional(),
  hasNext: z.boolean().optional(),
});

describe("Contrato HTTP y cliente de Formularios (E14 · F1)", () => {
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
      http.get(`${base}/filter-counts`, () => HttpResponse.json({ all: 4 })),
    );

    await fetchForms({ page: 1, pageSize: 10, sort: "-updatedAtUtc", search: "visita", status: "Published" });
    await fetchForms({ page: 2, pageSize: 20 });
    const counts = await fetchFormFilterCounts();

    expect(Object.fromEntries(urls[0].searchParams)).toEqual({
      page: "1", pageSize: "10", sort: "-updatedAtUtc", search: "visita", status: "Published",
    });
    expect(Object.fromEntries(urls[1].searchParams)).toEqual({ page: "2", pageSize: "20" });
    expect(counts).toEqual({ all: 4 });
  });

  it("createForm, fetchForm y updateFormDraft envían el borrador, Idempotency-Key y la versión", async () => {
    let createHeaders: Headers | undefined;
    let createBody: unknown;
    let draftBody: unknown;
    const detail = {
      id: "00000000-0000-4000-8000-000000000010", name: "Visita a cliente", prefix: "VIS", prefixLocked: false,
      audience: "Employees" as const, submitLabel: "Enviar", questions: [], titles: [], activeVersion: null, publication: null,
      canManage: true, canPublish: true, hasConnectedNumber: true, modifiedAtUtc: "2026-12-03T12:00:00Z", modifiedBy: "Lucía Fernández", version: 1,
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
    expect(draftBody).toEqual({
      name: "Visita a cliente", prefix: "VIS", audience: "Employees", submitLabel: "Enviar", questions: [], titles: [], version: 1,
    });
    expect(updated.version).toBe(2);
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
          issues: [], changes: [],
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

    await checkFormPublication("f-1");
    await createFormPublication("f-1", { contentHash: "abc123" }, "idem-pub-1");
    await fetchFormPublication("f-1", "p-1");
    await refreshFormPublication("f-1", "p-1");
    await resolveFormPublication("f-1", "p-1", { outcome: "Published" });
    await discardFormPublication("f-1", "p-1");
    const preview = await fetchFormPreview("f-1", "v-1");
    const usedBy = await fetchCatalogUsedBy("c-1", { page: 1, pageSize: 10, sort: "name" });

    expect(calls).toEqual([
      { method: "POST", path: `${base}/f-1/publication-checks`, idem: null },
      { method: "POST", path: `${base}/f-1/publications`, idem: "idem-pub-1", body: { contentHash: "abc123" } },
      { method: "GET", path: `${base}/f-1/publications/p-1`, idem: null },
      { method: "POST", path: `${base}/f-1/publications/p-1/check`, idem: null },
      { method: "POST", path: `${base}/f-1/publications/p-1/resolution`, idem: null, body: { outcome: "Published" } },
      { method: "POST", path: `${base}/f-1/publications/p-1/discard`, idem: null },
      { method: "GET", path: `${base}/f-1/versions/v-1/preview`, idem: null },
      { method: "GET", path: `${base}/catalogs/c-1/used-by?page=1&pageSize=10&sort=name`, idem: null },
    ]);
    expect(preview.url).toContain("business.facebook.com");
    expect(usedBy.items).toEqual([{ formId: "f-1", name: "Visita a cliente" }]);
  });

  it("suma los órdenes de respuestas en fetchForms, fetchFormsOverview y valida con zod estricto contra examples/forms.json", async () => {
    expect(formsOverviewQueryKey({ page: 1, pageSize: 10, sort: "-recordCount" })).toEqual([
      "forms", "definitions", "overview", { page: 1, pageSize: 10, sort: "-recordCount" },
    ]);

    const urls: URL[] = [];
    const summaryPayload: PagedResultOfFormSummaryResponse = {
      items: [
        {
          id: "00000000-0000-4000-8000-000000000020",
          name: "Visita a cliente",
          prefix: "VIS",
          audience: "Employees",
          status: "Published",
          questionCount: 7,
          updatedAtUtc: "2026-10-15T19:20:00Z",
          activeVersionNumber: 4,
          publishedAtUtc: "2026-10-15T19:00:00Z",
          publication: { state: "Published", versionNumber: 4 },
          recordCount: 24,
          lastRecord: {
            id: "00000000-0000-4000-8000-000000000130",
            displayNumber: "VIS-000130",
            submittedAtUtc: "2026-10-15T19:20:00Z",
          },
        },
      ],
      page: 1,
      pageSize: 10,
      totalCount: 1,
      totalPages: 1,
      hasPrevious: false,
      hasNext: false,
    };
    const overviewPayload: PagedResultOfFormOverviewResponse = {
      items: [
        {
          id: "00000000-0000-4000-8000-000000000020",
          name: "Visita a cliente",
          prefix: "VIS",
          recordCount: 24,
          lastRecord: {
            id: "00000000-0000-4000-8000-000000000130",
            displayNumber: "VIS-000130",
            submittedAtUtc: "2026-10-15T19:20:00Z",
          },
        },
      ],
      page: 1,
      pageSize: 10,
      totalCount: 1,
      totalPages: 1,
      hasPrevious: false,
      hasNext: false,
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

    const listed = await fetchForms({ page: 1, pageSize: 10, sort: "-lastRecordAtUtc" });
    const overview = await fetchFormsOverview({ page: 1, pageSize: 10, sort: "-recordCount", search: "visita" });

    expect(Object.fromEntries(urls[0].searchParams)).toEqual({ page: "1", pageSize: "10", sort: "-lastRecordAtUtc" });
    expect(Object.fromEntries(urls[1].searchParams)).toEqual({ page: "1", pageSize: "10", sort: "-recordCount", search: "visita" });
    expect(pagedFormSummarySchema.parse(listed)).toEqual(summaryPayload);
    expect(pagedFormOverviewSchema.parse(overview)).toEqual(overviewPayload);

    const recorded = JSON.parse(readFileSync(examplesPath, "utf8")) as {
      examples: Array<{ name?: string; method: string; path: string; status: number; body?: unknown }>;
    };
    const listExamples = recorded.examples.filter((item) => item.method === "GET" && item.path === base && item.status === 200);
    expect(listExamples.length).toBeGreaterThan(0);
    for (const example of listExamples) {
      expect(pagedFormSummarySchema.safeParse(example.body).success).toBe(true);
    }
    const overviewExamples = recorded.examples.filter((item) => item.method === "GET" && item.path === `${base}/overview` && item.status === 200);
    for (const example of overviewExamples) {
      expect(pagedFormOverviewSchema.safeParse(example.body).success).toBe(true);
    }
  });
});
