import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { assertE23TopicTransport } from "@/test/assistant-e23-transport";
import { server } from "@/test/mocks/server";
import { dismissAssistantSuggestion, pinConversation, sendAssistantSuggestion, type OrganizationChatsScope } from "../../chats/api/chats";
import { saveWhatsAppAgent, testWhatsAppAgent } from "./agent";
import { unansweredTopics } from "./unansweredTopics";

const whatsapp = "/api/organization/whatsapp";
const agent = whatsapp + "/assistant/agent";

describe("transporte del asistente de WhatsApp", () => {
  it("envía las versiones y omite el conocimiento intacto, y prueba lo guardado por bandeja", async () => {
    const limits = { maxReplyLength: 400, repliesPerDay: 20, formOffersPerDay: 2 };
    const request = { profile: null, cases: [], limits: { customers: limits, internal: limits }, version: 8, knowledgeVersion: 2 };
    server.use(
      http.put(agent, async ({ request: sent }) => {
        expect(await sent.json()).toEqual(request);
        return HttpResponse.json({ version: 9, knowledgeVersion: 2 });
      }),
      http.post(`${agent}/test`, async ({ request: sent }) => {
        expect(await sent.json()).toEqual({ inbox: "Internal", messages: ["Hola", "¿A qué hora abren?"] });
        return HttpResponse.json({ actions: [{ preview: { kind: "ExactReply", text: "Desde las nueve." } }] });
      }),
    );
    expect(await saveWhatsAppAgent(request)).toEqual({ version: 9, knowledgeVersion: 2 });
    expect(await testWhatsAppAgent({ inbox: "Internal", messages: ["Hola", "¿A qué hora abren?"] })).toEqual({
      actions: [{ preview: { kind: "ExactReply", text: "Desde las nueve." } }],
    });
  });

  it("actúa en la bandeja elegida y reusa la clave exclusiva de enviar la sugerencia", async () => {
    const scope: OrganizationChatsScope = { kind: "organization", inbox: "internal" };
    const conversation = `${whatsapp}/internal/conversations/c%2F9`;
    server.use(
      http.post(`${conversation}/pin`, async ({ request }) => {
        expect(await request.json()).toEqual({ pinned: false, version: 4 });
        return HttpResponse.json({ version: 5 });
      }),
      http.post(`${conversation}/suggestions/s%2F1/send`, async ({ request }) => {
        expect(request.headers.get("Idempotency-Key")).toBe("conservar-clave");
        expect(await request.text()).toBe("");
        return new HttpResponse(null, { status: 202 });
      }),
      http.post(`${conversation}/suggestions/s%2F1/dismiss`, ({ request }) => {
        expect(request.headers.has("Idempotency-Key")).toBe(false);
        return new HttpResponse(null, { status: 204 });
      }),
    );
    expect(await pinConversation(scope, "c/9", { pinned: false, version: 4 })).toEqual({ version: 5 });
    expect(await sendAssistantSuggestion(scope, "c/9", "s/1", "conservar-clave")).toBeUndefined();
    expect(await dismissAssistantSuggestion(scope, "c/9", "s/1")).toBeUndefined();
  });

  it("separa los filtros de los conteos y manda la versión al revisar un tema", () =>
    assertE23TopicTransport(whatsapp + "/unanswered-topics", unansweredTopics));
});
