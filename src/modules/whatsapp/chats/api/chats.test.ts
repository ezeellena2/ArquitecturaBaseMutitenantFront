import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { server } from "@/test/mocks/server";
import { fetchSendableForms, sendForm, sendableFormOptions } from "./chats";

describe("Contrato HTTP de formularios en conversaciones de WhatsApp (E14 · F1)", () => {
  it("consulta formularios enviables solo en bandejas de organización (customers e internal), con página y búsqueda", async () => {
    const urls: URL[] = [];
    const payload = {
      available: true, reason: null, culture: "es-AR",
      forms: {
        items: [{
          definitionId: "f-1", versionId: "v-1", versionNumber: 2, name: "Visita a cliente", prefix: "VIS",
          questionCount: 5, optionCounts: [], offerProblems: [],
        }],
        page: 1, pageSize: 10, totalCount: 1, totalPages: 1, hasPrevious: false, hasNext: false,
      },
    };
    server.use(
      http.get("/api/organization/whatsapp/customers/conversations/conv-1/forms", ({ request }) => {
        urls.push(new URL(request.url));
        return HttpResponse.json(payload);
      }),
      http.get("/api/organization/whatsapp/internal/conversations/conv-2/forms", ({ request }) => {
        urls.push(new URL(request.url));
        return HttpResponse.json(payload);
      }),
    );

    const customers = await fetchSendableForms({ kind: "organization", inbox: "customers" }, "conv-1", { page: 1, pageSize: 20, search: "visita" });
    const options = sendableFormOptions({ kind: "organization", inbox: "internal" }, "conv-2");
    const page = await options.queryFn({ page: 2, pageSize: options.pageSize ?? 10 });

    expect(customers.available).toBe(true);
    expect(options.pageSize).toBe(20);
    expect(options.id(payload.forms.items[0])).toBe("f-1");
    expect(page.items).toHaveLength(1);
    expect(urls[0].pathname).toBe("/api/organization/whatsapp/customers/conversations/conv-1/forms");
    expect(Object.fromEntries(urls[0].searchParams)).toEqual({ page: "1", pageSize: "20", search: "visita" });
    expect(urls[1].pathname).toBe("/api/organization/whatsapp/internal/conversations/conv-2/forms");
    expect(Object.fromEntries(urls[1].searchParams)).toEqual({ page: "2", pageSize: "20" });
  });

  it("sendForm envía POST a la bandeja de organización con Idempotency-Key y devuelve sessionId + messageId", async () => {
    let headers: Headers | undefined;
    let body: unknown;
    server.use(
      http.post("/api/organization/whatsapp/internal/conversations/conv%2F9/forms", async ({ request }) => {
        headers = request.headers;
        body = await request.json();
        return HttpResponse.json({ sessionId: "s-1", messageId: "m-1" }, { status: 202 });
      }),
    );

    const result = await sendForm(
      { kind: "organization", inbox: "internal" },
      "conv/9",
      { definitionId: "f-1", versionId: "v-1", text: null },
      "idem-send-form-1",
    );

    expect(headers?.get("Idempotency-Key")).toBe("idem-send-form-1");
    expect(body).toEqual({ definitionId: "f-1", versionId: "v-1", text: null });
    expect(result).toEqual({ sessionId: "s-1", messageId: "m-1" });
  });
});
