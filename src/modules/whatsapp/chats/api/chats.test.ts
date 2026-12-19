import { File as FetchFile } from "node:buffer";
import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import { configureHttpClient, resetHttpClient } from "@/shared/api/httpClient";
import { server } from "@/test/mocks/server";
import type { WhatsAppSendableFormsResponse } from "../../api/types";
import { fetchChatFile, fetchSendableForms, sendChatAttachment, sendForm, sendableFormOptions } from "./chats";
import type { ChatsScope } from "./chats";

describe("Contrato HTTP de formularios en conversaciones de WhatsApp (E14 · F1)", () => {
  it("consulta formularios enviables solo en bandejas de organización (customers e internal), con página y búsqueda", async () => {
    const urls: URL[] = [];
    const sendable = {
      definitionId: "f-1", versionId: "v-1", versionNumber: 2, name: "Visita a cliente", prefix: "VIS",
      questionCount: 5, optionCounts: [], offerProblems: [],
    };
    const payload = {
      available: true, reason: null, culture: "es-AR",
      forms: {
        items: [sendable, { definitionId: "f-2", name: "Visita interna", prefix: "INT", appOnly: true }],
        page: 1, pageSize: 20, totalCount: 2, totalPages: 1, hasPrevious: false, hasNext: false,
      },
    } satisfies WhatsAppSendableFormsResponse;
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
    expect(customers.forms).toEqual(payload.forms);
    expect(options.pageSize).toBe(20);
    expect(options.id(sendable)).toBe("f-1");
    expect(page).toEqual(payload.forms);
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

  it("mantiene sin confirmar un envío con recibo vacío, incompleto o cortado", async () => {
    for (const body of [null, '{"sessionId":"s-1"}', '{"messageId":"m-1"}', '{"sessionId":']) {
      server.use(http.post("/api/organization/whatsapp/customers/conversations/conv-1/forms",
        () => new HttpResponse(body, { status: 202 }), { once: true }));
      await expect(sendForm({ kind: "organization", inbox: "customers" }, "conv-1",
        { definitionId: "f-1", versionId: "v-1", text: null }, "idem-send-form-1"))
        .rejects.toMatchObject({ isNetworkError: true });
    }
  });
});

describe("Adjuntos de la conversación (E18 · F1)", () => {
  afterEach(() => { resetHttpClient(); vi.unstubAllGlobals(); });

  it("manda multipart con la misma clave de idempotencia al renovar la sesión", async () => {
    vi.stubGlobal("File", FetchFile);
    const fixture = await new Request("http://localhost/form", {
      method: "POST", headers: { "content-type": "multipart/form-data; boundary=fixture" },
      body: '--fixture\r\nContent-Disposition: form-data; name="file"; filename="photo.jpg"\r\nContent-Type: image/jpeg\r\n\r\nbytes\r\n--fixture--\r\n',
    }).formData();
    vi.stubGlobal("FormData", fixture.constructor);
    const file = fixture.get("file");
    if (!file || typeof file === "string") throw new Error("Missing fixture file");

    const attempts: unknown[] = [];
    server.use(http.post("/api/organization/whatsapp/customers/conversations/ch%2Fat/attachments", async ({ request }) => {
      const form = await request.formData();
      const uploaded = form.get("file");
      if (!uploaded || typeof uploaded === "string") throw new Error("Missing upload");
      attempts.push({
        bearer: request.headers.get("authorization"), key: request.headers.get("idempotency-key"),
        name: uploaded.name, text: form.get("text"), bytes: await uploaded.text(),
      });
      return attempts.length === 1 ? HttpResponse.json({ code: "Http.Unauthorized" }, { status: 401 })
        : HttpResponse.json({ messageId: "77df3efa-31e2-4dc3-89f7-629bc035b88a" }, { status: 202 });
    }));
    configureHttpClient({ getAccessToken: () => "old", renewAccessToken: async () => "new" });
    await expect(sendChatAttachment({ kind: "organization", inbox: "customers" }, "ch/at", { file, text: "Listo" }, "idem-1"))
      .resolves.toEqual({ messageId: "77df3efa-31e2-4dc3-89f7-629bc035b88a" });
    expect(attempts).toEqual(["old", "new"].map((token) => ({
      bearer: `Bearer ${token}`, key: "idem-1", name: "photo.jpg", text: "Listo", bytes: "bytes",
    })));
  });

  it.each([
    [{ kind: "organization", inbox: "customers" }, "/api/organization/whatsapp/customers/conversations"],
    [{ kind: "organization", inbox: "internal" }, "/api/organization/whatsapp/internal/conversations"],
    [{ kind: "platform" }, "/api/platform/whatsapp/conversations"],
  ] satisfies [ChatsScope, string][])("pide el binario privado en el alcance %j", async (scope, base) => {
    server.use(http.get(`${base}/ch%2Fat/files/a%2Fb/content`, ({ request }) => {
      expect(request.cache).toBe("no-store");
      expect(new URL(request.url).search).toBe("");
      return new HttpResponse("archivo");
    }));
    const response = await fetchChatFile(scope, "ch/at", "a/b", "content");
    expect(await response.text()).toBe("archivo");
  });
});
