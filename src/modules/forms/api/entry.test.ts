import { File as FetchFile } from "node:buffer";
import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { server } from "@/test/mocks/server";
import { fetchFormEntries, fetchFormEntry, fetchFormEntryOptions, sameFormEntryOperation, sendFormEntry } from "./entry";
import { calculationSchema, logicConditionSchema, questionTypeSchema, recordMoneySchema, recordNumberSchema } from "./testSupport";

const base = "/api/organization/forms";
const formId = "10000000-0000-4000-8000-000000000001";
const fieldId = "10000000-0000-4000-8000-000000000002";
const versionId = "10000000-0000-4000-8000-000000000003";
const utc = z.iso.datetime();
const optionSchema = z.strictObject({
  id: z.guid(), text: z.string(), detail: z.string().nullable().optional(),
  fields: z.record(z.guid(), z.string().nullable()).nullable().optional(),
});

function pageSchema<T extends z.ZodType>(item: T) {
  return z.strictObject({ items: z.array(item), page: z.number().int(), pageSize: z.number().int(), totalCount: z.number().int(),
    totalPages: z.number().int(), hasPrevious: z.boolean(), hasNext: z.boolean() });
}

const entryItemSchema = z.strictObject({
  id: z.guid(), name: z.string(), canLoad: z.boolean(), deactivatedAtUtc: utc.nullable().optional(), ownCount: z.number().int(),
  lastOwn: z.strictObject({ id: z.guid(), displayNumber: z.string(), submittedAtUtc: utc }).nullable().optional(),
});

const nullableNumber = z.number().int().nullable().optional();
const questionSchema = z.strictObject({
  fieldId: z.guid(), type: questionTypeSchema, label: z.string(), required: z.boolean(), help: z.string().nullable().optional(),
  maxLength: nullableNumber, decimals: nullableNumber, minSelections: nullableNumber, maxSelections: nullableNumber,
  catalogId: z.guid().nullable().optional(),
  presentation: z.strictObject({ title: z.array(z.string()), description: z.array(z.string()) }).nullable().optional(),
  photoSource: z.enum(["CameraOrGallery", "CameraOnly"]).nullable().optional(), minFiles: nullableNumber, maxFiles: nullableNumber,
  visibleIf: z.array(logicConditionSchema).optional(), calculation: calculationSchema.optional(),
  rows: z.strictObject({ minRows: z.number().int(), maxRows: z.number().int() }).optional(), rowsOf: z.guid().optional(),
  choices: z.array(z.strictObject({ choiceId: z.guid(), label: z.string() })).nullable().optional(),
  options: z.strictObject({ total: z.number().int(), single: optionSchema.nullable().optional(), missingData: z.string().nullable().optional() }).nullable().optional(),
  dependsOnFieldId: z.guid().nullable().optional(),
});

const entrySchema = z.strictObject({
  versionId: z.guid(), versionNumber: z.number().int(), name: z.string(), submitLabel: z.string(), maxFileBytes: z.number().int(),
  questions: z.array(questionSchema), titles: z.array(z.strictObject({ titleId: z.guid(), text: z.string(), start: z.number().int() })),
});

describe("carga web de Formularios · contrato HTTP", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("lee la lista propia, la ficha y las opciones dependientes de a una página", async () => {
    const option = { id: fieldId, text: "Sucursal", fields: { [fieldId]: null } };
    const page = { page: 1, pageSize: 50, totalCount: 1, totalPages: 1, hasPrevious: false, hasNext: false };
    const form = { id: formId, name: "Visita", canLoad: true, ownCount: 0 };
    const entry = { versionId, versionNumber: 1, name: "Visita", submitLabel: "Enviar", maxFileBytes: 5_000_000,
      questions: [{ fieldId, type: "Choice", label: "Sucursal", required: true, options: { total: 1, single: option } }], titles: [] };
    server.use(
      http.get(`${base}/entry`, ({ request }) => {
        expect(Object.fromEntries(new URL(request.url).searchParams)).toEqual({ page: "1", pageSize: "50", sort: "-ownCount", status: "active" });
        return HttpResponse.json({ ...page, items: [form] });
      }),
      http.get(`${base}/${formId}/entry`, () => HttpResponse.json(entry)),
      http.get(`${base}/${formId}/entry/questions/${fieldId}/options`, ({ request }) => {
        expect(Object.fromEntries(new URL(request.url).searchParams)).toEqual({ page: "1", pageSize: "50", search: "centro", dependsOn: fieldId });
        return HttpResponse.json({ ...page, items: [option] });
      }),
    );

    expect(pageSchema(entryItemSchema).parse(await fetchFormEntries({ page: 1, pageSize: 50, sort: "-ownCount", status: "active" })).items).toEqual([form]);
    expect(entrySchema.parse(await fetchFormEntry(formId))).toEqual(entry);
    expect(pageSchema(optionSchema).parse(await fetchFormEntryOptions(formId, fieldId, { page: 1, pageSize: 50, search: "centro", dependsOn: fieldId })).items).toEqual([option]);
  });

  it("envía respuestas y partes repetidas sin fijar Content-Type y mantiene Idempotency-Key", async () => {
    // Fetch de Node necesita sus propias clases para codificar y decodificar binarios en MSW.
    const nativeForm = await new Request("http://localhost/form", {
      method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "fixture=1",
    }).formData();
    vi.stubGlobal("FormData", nativeForm.constructor);
    vi.stubGlobal("File", FetchFile);
    const answers = [{ fieldId, rows: [[{ fieldId, value: "1.5" }], []] }];
    const response = { recordId: fieldId, displayNumber: "VIS-001", submittedAtUtc: "2026-12-11T12:00:00Z",
      calculations: [{ fieldId, value: null }, { fieldId: versionId, value: { kind: "number", number: "1.50" } }] };
    const submittedSchema = z.strictObject({ recordId: z.guid(), displayNumber: z.string(), submittedAtUtc: utc,
      calculations: z.array(z.strictObject({ fieldId: z.guid(), value: z.union([recordNumberSchema, recordMoneySchema]).nullable().optional() })) });
    server.use(http.post(`${base}/${formId}/records`, async ({ request }) => {
      expect(request.headers.get("idempotency-key")).toBe("ide-1");
      expect(request.headers.get("content-type")).toMatch(/^multipart\/form-data;.*boundary=/u);
      const data = await request.formData();
      expect(data.get("versionId")).toBe(versionId);
      expect(JSON.parse(String(data.get("answers")))).toEqual(answers);
      expect(data.getAll(`file.${fieldId}`).map((part) => typeof part === "string" ? part : part.name)).toEqual(["uno.jpg", "dos.jpg"]);
      return HttpResponse.json(response, { status: 201 });
    }));
    const files = ["uno.jpg", "dos.jpg"].map((name) => ({ fieldId, file: new File([name], name) }));
    expect(submittedSchema.parse(await sendFormEntry({ formId, versionId, answers, files }, "ide-1"))).toEqual(response);
  });

  it("reconoce las mismas respuestas después de releer el editor y distingue ítems, versión y destino de archivos", () => {
    const file = new File(["x"], "uno.jpg");
    const input = { formId, versionId, answers: [{ fieldId, rows: [[{ fieldId, value: ["a", "b"] }], []] }], files: [{ fieldId, file }] };
    const same = { ...input, answers: structuredClone(input.answers), files: [{ fieldId, file }] };
    expect(sameFormEntryOperation(input, same)).toBe(true);
    expect(sameFormEntryOperation(input, { ...same, versionId: fieldId })).toBe(false);
    expect(sameFormEntryOperation(input, { ...same, files: [{ fieldId: versionId, file }] })).toBe(false);
    expect(sameFormEntryOperation(input, { ...same, answers: [{ fieldId, rows: [...input.answers[0].rows].reverse() }] })).toBe(false);
  });
});
