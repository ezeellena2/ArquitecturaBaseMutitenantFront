import { readFileSync } from "node:fs";
import path from "node:path";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { server } from "@/test/mocks/server";
import {
  decideFormApproval, fetchFormApproval, fetchFormRules, fetchRecordCorrectionOptions,
  formRuleMemberOptions, previewFormPdf, sendFormCorrection, updateFormRules, voidFormRecord,
} from "./workflow";

const forms = "/api/organization/forms";
const rules = `${forms}/f%2F1/rules`;
const receipt = { taskId: "10000000-0000-4000-8000-000000000001", recordId: "10000000-0000-4000-8000-000000000002",
  displayNumber: "VIS-000126", submittedAtUtc: "2026-12-01T13:00:00Z", roleName: "Supervisor", respondent: null,
  version: 1, reasonRequired: true, formName: "Visita a cliente" };
const utc = z.iso.datetime();
const version = z.strictObject({ version: z.number().int() });
const revision = z.strictObject({ revision: z.number().int() });
const namedOption = z.strictObject({ id: z.guid(), name: z.string() });
const memberOption = z.strictObject({ userId: z.guid(), name: z.string() });
const templateOption = namedOption.extend({ language: z.string(), documentHeader: z.boolean(), variables: z.array(z.strictObject({ label: z.string() })) });
const nullableId = z.guid().nullable().optional();
const nullableText = z.string().nullable().optional();
const ruleActionKind = z.enum(["RequestApproval", "BuildPdf", "NotifySubmitter", "NotifyRole", "NotifyMember", "SendEmail", "SendCustomerPdf"]);
const formRules = revision.extend({
  name: z.string(),
  hasPublishedVersion: z.boolean(),
  rules: z.array(z.strictObject({
    event: z.enum(["Received", "Approved", "Rejected"]),
    conditions: z.array(z.strictObject({ fieldId: z.guid(), operator: z.string(), values: z.array(z.string()) })),
    actions: z.array(z.strictObject({
      kind: ruleActionKind, roleId: nullableId, userId: nullableId, fieldId: nullableId, text: nullableText,
      attachPdf: z.boolean().nullable().optional(), submitterMayDecide: z.boolean().nullable().optional(), rejectReasonRequired: z.boolean().nullable().optional(),
      template: z.strictObject({ templateId: z.guid(), variables: z.array(z.string()) }).nullable().optional(),
      emailRecipient: z.strictObject({ kind: z.enum(["Submitter", "Role", "Member", "Address", "Answer"]), roleId: nullableId,
        userId: nullableId, fieldId: nullableId, address: nullableText }).nullable().optional(),
    })),
  })),
  questions: z.array(z.strictObject({ fieldId: z.guid(), type: z.string(), label: z.string(), rowsOf: nullableId,
    choices: z.array(z.strictObject({ choiceId: z.guid(), label: z.string() })).nullable().optional(),
    hasCatalogOptions: z.boolean().nullable().optional(), contactCatalog: z.boolean().nullable().optional() })),
  selectedOptions: z.strictObject({ roles: z.array(namedOption), members: z.array(memberOption), templates: z.array(templateOption),
    questionOptions: z.array(z.strictObject({ fieldId: z.guid(), id: z.guid(), label: z.string(), available: z.boolean() })) }),
});
const pdfDesign = revision.extend({
  design: z.strictObject({ name: z.string(), style: z.enum(["Classic", "Modern", "Compact"]), color: nullableText, includeOrganizationHeader: z.boolean(),
    sections: z.array(z.strictObject({ title: nullableText, fieldIds: z.array(z.guid()) })), includePhotos: z.boolean(), includeApprover: z.boolean(),
    signatures: z.array(z.string()).max(3), footer: nullableText }),
  organization: z.strictObject({ name: z.string(), logoDataUri: nullableText, contact: nullableText }),
});
const approval = z.strictObject({ taskId: z.guid(), recordId: z.guid(), displayNumber: z.string(), submittedAtUtc: utc, roleName: z.string(),
  respondent: z.strictObject({ kind: z.enum(["Member", "Contact"]), name: nullableText }).nullable() });
const approvalDetail = approval.extend({ version: z.number().int(), reasonRequired: z.boolean(), formName: z.string() });
const recordState = z.enum(["Received", "PendingApproval", "Approved", "Rejected", "Voided", "Superseded"]);

describe("contrato HTTP de reglas, aprobación y corrección (E21 F1)", () => {
  it("valida ejemplos del OpenAPI con formas cerradas, también la tarea sin permiso de leer respuestas", () => {
    const root = path.resolve(import.meta.dirname, "../../../../../ArquitecturaBaseMutitenant/docs/contracts/openapi.json");
    const contract = JSON.parse(readFileSync(root, "utf8")) as {
      paths: Record<string, Record<string, { responses: Record<string, { content: Record<string, {
        examples: Record<string, { value: unknown }>;
      }> }> }>>;
    };
    const check = (method: string, suffix: string, schema: z.ZodType) => {
      const example = contract.paths[`${forms}/${suffix}`][method].responses["200"].content["application/json"].examples["e21.contract"].value;
      expect(schema.safeParse(example).success, `${method} ${suffix}`).toBe(true);
    };
    check("get", "{id}/rules", formRules);
    check("put", "{id}/rules", revision);
    check("get", "{id}/rules/revisions/{revision}", formRules);
    check("get", "{id}/pdf-design", pdfDesign);
    check("put", "{id}/pdf-design", revision);
    check("get", "{id}/approvals/{taskId}", approvalDetail);
    check("get", "{id}/approvals/{taskId}/continuation", z.strictObject({ items: z.array(approval), position: z.number().int(), total: z.number().int() }));
    check("post", "{id}/records/{recordId}/decision", version.extend({ state: recordState }));
    check("post", "{id}/own-records/{recordId}/void", version);
    expect(approvalDetail.safeParse({ ...receipt, answers: {} }).success).toBe(false);
  });

  it("lee la revisión y pagina la búsqueda de miembros con el permiso de reglas", async () => {
    const response = { name: "Visita", revision: 1, hasPublishedVersion: true, rules: [], questions: [],
      selectedOptions: { roles: [], members: [], templates: [], questionOptions: [] } };
    const body = { revision: 1, rules: [{ event: "Received" as const, conditions: [], actions: [{ kind: "RequestApproval" as const,
      roleId: receipt.taskId, submitterMayDecide: true, rejectReasonRequired: false }] }] };
    server.use(
      http.get(rules, () => HttpResponse.json(response)),
      http.put(rules, async ({ request }) => {
        expect(await request.json()).toEqual(body);
        return HttpResponse.json({ revision: 2 });
      }),
      http.get(`${rules}/options/members`, ({ request }) => {
        expect(Object.fromEntries(new URL(request.url).searchParams)).toEqual({ page: "2", pageSize: "10", search: "María" });
        return HttpResponse.json({ items: [{ userId: receipt.taskId, name: "María" }], page: 2, pageSize: 10, totalCount: 11, hasNext: false });
      }),
    );
    expect(formRules.parse(await fetchFormRules("f/1"))).toEqual(response);
    expect(await updateFormRules("f/1", body)).toEqual({ revision: 2 });
    const members = formRuleMemberOptions("f/1");
    const found = await members.queryFn({ page: 2, pageSize: 10, search: "María", sort: "name" });
    expect(members.id(found.items[0])).toBe(receipt.taskId);
  });

  it("confirma con la revisión y clave dadas, y pide el PDF binario sin guardar", async () => {
    const body = { decision: "Reject" as const, reason: "No se completó", version: 1 };
    const design = { name: "Visita", style: "Classic" as const, includeOrganizationHeader: false, sections: [],
      includePhotos: false, includeApprover: true, signatures: [] };
    server.use(
      http.get(`${forms}/f1/approvals/t1`, () => HttpResponse.json(receipt)),
      http.post(`${forms}/f1/records/r1/decision`, async ({ request }) => {
        expect(request.headers.get("Idempotency-Key")).toBe("decision-key");
        expect(await request.json()).toEqual(body);
        return HttpResponse.json({ version: 2, state: "Rejected" });
      }),
      http.post(`${forms}/f1/pdf-design/preview`, async ({ request }) => {
        expect(request.headers.get("accept")).toContain("application/pdf");
        expect(request.headers.has("Idempotency-Key")).toBe(false);
        expect(await request.json()).toEqual({ design });
        return new HttpResponse("%PDF-1.4", { headers: { "Content-Type": "application/pdf" } });
      }),
    );
    expect(approvalDetail.parse(await fetchFormApproval("f1", "t1"))).toEqual(receipt);
    expect(await decideFormApproval("f1", "r1", body, "decision-key")).toEqual({ version: 2, state: "Rejected" });
    expect(await (await previewFormPdf("f1", design)).text()).toBe("%PDF-1.4");
  });

  it("la corrección propia pagina sus opciones y manda multipart con archivos conservados y clave", async () => {
    const own = `${forms}/f1/own-records/r1`;
    server.use(
      http.get(`${own}/correction/questions/field/options`, ({ request }) => {
        expect(Object.fromEntries(new URL(request.url).searchParams)).toEqual({ page: "1", pageSize: "1", dependsOn: receipt.taskId });
        return HttpResponse.json({ items: [], totalCount: 0 });
      }),
      http.post(`${own}/corrections`, async ({ request }) => {
        expect(request.headers.get("Idempotency-Key")).toBe("correct-key");
        const body = await request.formData();
        expect(body.get("versionId")).toBe("v1");
        expect(body.get("version")).toBe("1");
        expect(body.get("reason")).toBe("Se midió de nuevo");
        expect(body.getAll("keepFileIds[]")).toEqual([receipt.taskId, receipt.recordId]);
        expect(JSON.parse(String(body.get("answers")))).toEqual([{ fieldId: "field", value: "2" }]);
        return HttpResponse.json({ recordId: "r2", displayNumber: "VIS-000126", version: 2, calculations: [] });
      }),
      http.post(`${own}/void`, async ({ request }) => {
        expect(request.headers.get("Idempotency-Key")).toBe("void-key");
        expect(await request.json()).toEqual({ version: 2, reason: "Se duplicó la carga" });
        return HttpResponse.json({ version: 3 });
      }),
    );
    const opts = await fetchRecordCorrectionOptions("f1", "r1", "field", { page: 1, pageSize: 1, dependsOn: receipt.taskId }, undefined, "own");
    expect(opts.totalCount).toBe(0);
    const response = await sendFormCorrection({ formId: "f1", recordId: "r1", scope: "own", versionId: "v1", version: 1,
      reason: "Se midió de nuevo", keepFileIds: [receipt.taskId, receipt.recordId], files: [], answers: [{ fieldId: "field", value: "2" }] }, "correct-key");
    expect(response).toMatchObject({ recordId: "r2", version: 2 });
    expect(await voidFormRecord("f1", "r1", { version: 2, reason: "Se duplicó la carga" }, "void-key", "own")).toEqual({ version: 3 });
  });
});
