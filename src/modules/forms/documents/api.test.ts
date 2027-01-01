import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { ApiError } from "@/shared/api/ApiError";
import { server } from "@/test/mocks/server";
import { documentSenderOptions, searchDocuments, sendDocument, sameDocumentOperation } from "./api";
import { duplicateDocumentRecord } from "./lib/duplicateDocument";
import { documentSearch, documentSort } from "./lib/documentFilters";

const documentId = "00000000-0000-4000-8000-000000000002";
const formId = "00000000-0000-4000-8000-000000000003";
const personId = "00000000-0000-4000-8000-000000000004";
const base = "/api/organization/forms/documents";

describe("contrato de documentos recibidos", () => {
  it("ordena por formulario y regresa al orden de llegada para las claves de datos privados", () => {
    expect(documentSort("formName")).toBe("formName");
    expect(documentSort("-formName")).toBe("-formName");
    expect(documentSort("fileName")).toBe("-receivedAtUtc");
    expect(documentSort("-fileName")).toBe("-receivedAtUtc");
    expect(documentSort("summary")).toBe("-receivedAtUtc");
  });

  it("manda la búsqueda y el remitente en el cuerpo, sin trasladar el nombre ni contenido a la dirección", async () => {
    server.use(http.post(base + "/search", async ({ request }) => {
      expect(new URL(request.url).search).toBe("");
      expect(await request.json()).toEqual({ search: "monto privado", senders: [{ kind: "Member", id: personId }], page: 1, sort: "-receivedAtUtc" });
      return HttpResponse.json({ items: [], page: 1, totalCount: 0 });
    }));
    const request = documentSearch({ senders: [{ kind: "Member", id: personId, label: "Persona privada" }] }, " monto privado ");
    await expect(searchDocuments({ ...request, page: 1, sort: documentSort("Persona privada") })).resolves.toMatchObject({ items: [] });
  });

  it("busca remitentes por páginas, sin traer un directorio ni confundir tipos con el mismo id", async () => {
    const items = [{ id: personId, kind: "Member", label: "Persona" }, { id: personId, kind: "Contact", label: "Contacto" }] as const;
    server.use(http.post(base + "/options/senders", async ({ request }) => {
      expect(new URL(request.url).search).toBe("");
      expect(await request.json()).toEqual({ page: 2, pageSize: 10, search: "Per" });
      return HttpResponse.json({ items, page: 2, pageSize: 10, totalCount: 12, totalPages: 2, hasNext: false, hasPrevious: true });
    }));
    const source = documentSenderOptions("operator:organization");
    const result = await source.queryFn({ page: 2, pageSize: 10, search: "Per", sort: "name" });
    expect(result.items.map(source.id)).toEqual(["Member:" + personId, "Contact:" + personId]);
  });

  it("conserva la versión del documento y solo confirma el repetido después de la decisión", async () => {
    const original = { id: "00000000-0000-4000-8000-000000000007", definitionId: formId, displayNumber: "REC-12",
      submittedAtUtc: "2026-12-10T12:30:00Z" };
    const attempts: unknown[] = [];
    const keys: Array<string | null> = [];
    server.use(http.post(base + "/" + documentId + "/record", async ({ request }) => {
      keys.push(request.headers.get("Idempotency-Key"));
      const body: unknown = await request.json();
      attempts.push(body);
      if (attempts.length === 1) return HttpResponse.json({ code: "Forms.Document.Duplicate", record: original }, { status: 409 });
      return HttpResponse.json({ recordId: documentId, displayNumber: "REC-15", version: 8 });
    }));
    const first = { documentId, version: 7 };
    const confirmed = { ...first, confirmRepeated: true };
    const error = await sendDocument(first, "intent-one").catch((error: unknown) => error);
    expect(duplicateDocumentRecord(error)).toEqual(original);
    expect(duplicateDocumentRecord(ApiError.client(409, "Forms.Document.NotDiscarded"))).toBeUndefined();
    expect(sameDocumentOperation(first, confirmed)).toBe(false);
    await expect(sendDocument(confirmed, "intent-two")).resolves.toMatchObject({ displayNumber: "REC-15" });
    expect(attempts).toEqual([{ version: 7 }, { version: 7, confirmRepeated: true }]);
    expect(keys).toEqual(["intent-one", "intent-two"]);
  });

  it("en multipart conserva versión y confirmación del documento sin volver a adjuntar el original", async () => {
    const fieldId = "00000000-0000-4000-8000-000000000006";
    server.use(http.post(base + "/" + documentId + "/record", async ({ request }) => {
      const body = await request.formData();
      expect(body.get("version")).toBe("7");
      expect(body.get("versionId")).toBeNull();
      expect(body.get("confirmRepeated")).toBe("true");
      expect(JSON.parse(String(body.get("answers")))).toEqual([{ fieldId, value: "250.00" }]);
      expect([...body.keys()]).toEqual(["answers", "version", "confirmRepeated"]);
      return HttpResponse.json({ recordId: documentId, displayNumber: "REC-15", version: 8 });
    }));
    await sendDocument({ documentId, version: 7, confirmRepeated: true,
      entry: { formId, versionId: "not-a-request-field", answers: [{ fieldId, value: "250.00" }], files: [] } }, "intent-two");
  });
});
