import { readFileSync } from "node:fs";
import path from "node:path";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { missingFormTopics } from "@/modules/forms/api/missingTopics";
import { fetchSuggestionDestinationQuestions, formSuggestionDestinationOptions, proposeFormRule } from "@/modules/forms/api/suggestions";
import { saveWhatsAppAgent, testWhatsAppAgent } from "@/modules/whatsapp/assistant/api/agent";
import { unansweredTopics } from "@/modules/whatsapp/assistant/api/unansweredTopics";
import { dismissAssistantSuggestion, pinConversation, sendAssistantSuggestion, type OrganizationChatsScope } from "@/modules/whatsapp/chats/api/chats";
import { server } from "@/test/mocks/server";

const form = "/api/organization/forms";
const whatsapp = "/api/organization/whatsapp";
const chat = `${whatsapp}/customers/conversations/{id}`;
const agent = `${whatsapp}/assistant/agent`;
const suggestions = `${form}/{id}/suggestions`;
const version = z.strictObject({ version: z.number().int().nonnegative() });
const revision = z.strictObject({ revision: z.number().int().nonnegative() });
const id = z.guid();
const nullableText = z.string().nullish();
const utc = z.iso.datetime();
const count = z.number().int().nonnegative();
const actionKind = z.enum(["OfferForm", "ExactReply", "AnswerFromKnowledge", "AskButtons", "Handoff", "Ignore"]);
const caseButton = z.strictObject({ id: z.string(), text: z.string(), formId: id.nullish() });
const inboxLimits = z.strictObject({ maxReplyLength: count, repliesPerDay: count, formOffersPerDay: count,
  reofferDeclinedAfterDays: count.nullish(), restrictedTopics: nullableText, forbiddenPromises: nullableText,
  allowedActions: z.array(actionKind).nullish() });
const limitConfig = z.strictObject({ customers: inboxLimits, internal: inboxLimits });
const profile = z.strictObject({ name: z.string(), presentation: z.string(), tone: z.string(), scope: z.string(),
  boundaries: z.string(), unknownResponse: z.string(), handoffMessage: z.string() });
const agentCase = z.strictObject({
  id, name: z.string(), when: z.string(), audience: z.enum(["Customers", "Internal", "Both"]), input: z.enum(["Any", "Text", "Audio"]),
  action: z.strictObject({ kind: actionKind, formId: id.nullish(), text: nullableText, buttons: z.array(caseButton).nullish() }),
  position: count, active: z.boolean(), isFallback: z.boolean().nullish(),
});
const day = { state: z.enum(["Unknown", "Open", "Closed", "AllDay"]),
  slots: z.array(z.strictObject({ from: z.string(), to: z.string(), nextDay: z.boolean() })) };
const knowledge = z.strictObject({
  business: z.strictObject({ name: z.string(), description: z.string() }),
  location: z.strictObject({ kind: z.enum(["Unknown", "Physical", "Area"]), address: nullableText, reference: nullableText, area: nullableText }),
  hours: z.strictObject({ days: z.array(z.strictObject(day)), specialDates: z.array(z.strictObject({ ...day, date: z.iso.date() })) }),
  products: nullableText, policies: nullableText, faq: z.array(z.strictObject({ id, question: z.string(), answer: z.string() })),
});
const agentWrite = version.extend({ profile: profile.nullish(), cases: z.array(agentCase).nullable(), limits: limitConfig,
  knowledge: knowledge.nullish(), knowledgeVersion: count.nullish() });
const agentView = agentWrite.extend({
  cases: z.array(agentCase),
  conversationQuota: z.strictObject({ used: count, limit: count, resetsAtUtc: utc, timeZoneId: z.string(), monthlyExhausted: z.boolean() }).nullish(),
  maximums: z.strictObject({ maxReplyLength: count, maxRepliesPerDay: count, maxFormOffersPerDay: count }).nullish(),
});
const usedField = z.strictObject({ formId: id, fieldId: id.nullish(), label: z.string() });
const agentTest = z.strictObject({ actions: z.array(z.strictObject({ caseId: id.nullish(), why: nullableText,
  used: z.array(usedField).nullish(), preview: z.strictObject({
    kind: actionKind, text: nullableText, buttons: z.array(caseButton).nullish(),
    form: z.strictObject({ id, name: z.string(),
      prefill: z.array(z.strictObject({ fieldId: id, label: z.string(), value: z.json() })).nullish() }).nullish(),
  }) })) });
const attention = version.extend({ mode: z.enum(["Assistant", "Person"]), returnRule: z.enum(["Idle", "Resolved", "Never"]), idleMinutes: count.nullish() });
const attentionConfig = z.strictObject({ customers: attention, internal: attention });
const pin = version.extend({ pinned: z.boolean() });
const why = z.strictObject({ caseName: nullableText, kind: actionKind, why: nullableText, used: z.array(usedField), text: nullableText, createdAtUtc: utc });

const topicItem = z.strictObject({ id, topic: z.string(), description: z.string(), questions: count, people: count, lastAtUtc: utc,
  state: z.enum(["Unreviewed", "Open", "Dismissed"]), reviewedBy: nullableText, reviewedAtUtc: utc.nullish(),
  dismissedBy: nullableText, dismissedAtUtc: utc.nullish(), version: count });
const totals = z.strictObject({ topics: count, questions: count });
const topicCounts = z.strictObject({ pending: totals, unreviewed: totals, open: totals, dismissed: totals });
const page = <T extends z.ZodType>(item: T) => z.strictObject({ items: z.array(item), page: count, pageSize: count,
  totalCount: count, totalPages: count, hasPrevious: z.boolean(), hasNext: z.boolean() });

const condition = z.strictObject({ fieldId: id, operator: z.string(), values: z.array(z.string()) });
const suggestionItem = z.strictObject({ id, destinationId: id, mode: z.enum(["Assistant", "Always"]), conditions: z.array(condition),
  mappings: z.array(z.strictObject({ fromFieldId: id, toFieldId: id })) });
const named = z.strictObject({ id, name: z.string() });
const question = z.strictObject({ id, label: z.string(), type: z.string() });
const suggestionsWrite = revision.extend({ suggestions: z.array(suggestionItem).nullable() });
const suggestionsView = suggestionsWrite.extend({
  suggestions: z.array(suggestionItem),
  source: z.strictObject({ name: z.string(), appOnly: z.boolean(),
    questions: z.array(z.strictObject({ fieldId: id, label: z.string(), type: z.string(), rowsOf: id.nullish(),
      choices: z.array(z.strictObject({ choiceId: id, label: z.string() })).nullish(),
      hasCatalogOptions: z.boolean().nullish(), contactCatalog: z.boolean().nullish() })),
    selectedOptions: z.array(z.strictObject({ fieldId: id, id, label: z.string(), available: z.boolean() })) }),
  selectedDestinations: z.array(named.extend({ state: z.enum(["Available", "Deactivated", "AppOnly", "Unavailable"]),
    selectedQuestions: z.array(question) })),
});
const ruleAction = z.strictObject({
  kind: z.enum(["RequestApproval", "BuildPdf", "NotifySubmitter", "NotifyRole", "NotifyMember", "SendEmail", "SendCustomerPdf"]),
  roleId: id.nullish(), userId: id.nullish(), fieldId: id.nullish(), text: nullableText,
  attachPdf: z.boolean().nullish(), submitterMayDecide: z.boolean().nullish(), rejectReasonRequired: z.boolean().nullish(),
  template: z.strictObject({ templateId: id, variables: z.array(z.string()) }).nullish(),
  emailRecipient: z.strictObject({ kind: z.enum(["Submitter", "Role", "Member", "Address", "Answer"]),
    roleId: id.nullish(), userId: id.nullish(), fieldId: id.nullish(), address: nullableText }).nullish(),
});
const proposal = z.strictObject({ rule: z.strictObject({ event: z.enum(["Received", "Approved", "Rejected"]),
  conditions: z.array(condition), actions: z.array(ruleAction) }) });

type JsonContent = { content: { "application/json"?: { examples?: Record<string, { value: unknown }> } } };
type Contract = { paths: Record<string, Record<string, { requestBody?: JsonContent; responses: Record<string, JsonContent> }>> };
function checkExample(source: JsonContent | undefined, schema: z.ZodType, label: string) {
  const examples = Object.values(source?.content?.["application/json"]?.examples ?? {});
  expect(examples.length, label).toBeGreaterThan(0);
  for (const example of examples) expect(schema.safeParse(example.value), label).toMatchObject({ success: true });
}

describe("contrato publicado del asistente de WhatsApp y de Formularios", () => {
  it("valida cada ejemplo JSON de E23 con objetos cerrados y los estados sin cuerpo", () => {
    const contractPath = process.env.CONTRACT_OPENAPI_PATH
      ?? path.resolve(import.meta.dirname, "../../../ArquitecturaBaseMutitenant/docs/contracts/openapi.json");
    const contract = JSON.parse(readFileSync(contractPath, "utf8")) as Contract;
    const check = (route: string, method: string, response: z.ZodType, request?: z.ZodType) => {
      const operation = contract.paths[route][method];
      checkExample(operation.responses["200"], response, `${method} ${route}`);
      if (request) checkExample(operation.requestBody, request, `${method} ${route} body`);
    };
    check(agent, "get", agentView);
    check(agent, "put", version.extend({ knowledgeVersion: count }), agentWrite);
    check(`${agent}/form-options`, "get", page(named.extend({ audience: z.enum(["Employees", "Customers", "Both"]) })));
    check(`${agent}/test`, "post", agentTest, z.strictObject({ inbox: z.enum(["Customers", "Internal"]), messages: z.array(z.string()).min(1).max(5) }));
    check(`${whatsapp}/attention`, "get", attentionConfig);
    check(`${whatsapp}/attention`, "put", attentionConfig, attentionConfig);
    check(`${chat}/assistant-mode`, "post", version, pin);
    check(`${chat}/pin`, "post", version, pin);
    check(`${chat}/resolve`, "post", version, version);
    check(`${chat}/actions/{actionId}`, "get", why);
    expect(contract.paths[`${chat}/suggestions/{suggestionId}/send`].post.responses).toHaveProperty("202");
    expect(contract.paths[`${chat}/suggestions/{suggestionId}/dismiss`].post.responses).toHaveProperty("204");
    for (const route of [`${whatsapp}/unanswered-topics`, `${form}/missing`]) {
      check(route, "get", page(topicItem));
      check(`${route}/filter-counts`, "get", topicCounts);
      check(`${route}/{id}/review`, "post", version, version);
      check(`${route}/{id}/dismiss`, "post", version, version);
    }
    check(suggestions, "get", suggestionsView);
    check(suggestions, "put", revision, suggestionsWrite);
    check(`${suggestions}/revisions`, "get", page(revision.extend({ savedBy: z.string(), savedAtUtc: utc })));
    check(`${suggestions}/revisions/{revision}`, "get", suggestionsView);
    check(`${suggestions}/options/forms`, "get", page(named));
    check(`${suggestions}/options/forms/{destinationId}/questions`, "get", z.strictObject({ questions: z.array(question) }));
    check(`${form}/{id}/rules/proposals`, "post", proposal, z.strictObject({ text: z.string() }));
  });

  it("envía las versiones y omite el conocimiento intacto, y prueba lo guardado por bandeja", async () => {
    const limits = { maxReplyLength: 400, repliesPerDay: 20, formOffersPerDay: 2 };
    const request = { profile: null, cases: [], limits: { customers: limits, internal: limits }, version: 8, knowledgeVersion: 2 };
    server.use(
      http.put(agent, async ({ request: sent }) => {
        expect(agentWrite.parse(await sent.json())).toEqual(request);
        return HttpResponse.json({ version: 9, knowledgeVersion: 2 });
      }),
      http.post(`${agent}/test`, async ({ request: sent }) => {
        expect(await sent.json()).toEqual({ inbox: "Internal", messages: ["Hola", "¿A qué hora abren?"] });
        return HttpResponse.json({ actions: [{ preview: { kind: "ExactReply", text: "Desde las nueve." } }] });
      }),
    );
    expect(await saveWhatsAppAgent(request)).toEqual({ version: 9, knowledgeVersion: 2 });
    expect(agentTest.parse(await testWhatsAppAgent({ inbox: "Internal", messages: ["Hola", "¿A qué hora abren?"] }))).toEqual({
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

  it.each([
    [`${whatsapp}/unanswered-topics`, unansweredTopics],
    [`${form}/missing`, missingFormTopics],
  ] as const)("separa el filtro paginado de los conteos y usa versión para revisar en %s", async (route, topics) => {
    const counts = { pending: { topics: 3, questions: 4 }, unreviewed: { topics: 2, questions: 3 },
      open: { topics: 1, questions: 1 }, dismissed: { topics: 0, questions: 0 } };
    const empty = { items: [], page: 2, pageSize: 10, totalCount: 0, totalPages: 0, hasPrevious: true, hasNext: false };
    server.use(
      http.get(route, ({ request }) => {
        expect(Object.fromEntries(new URL(request.url).searchParams)).toEqual({ page: "2", pageSize: "10", search: "horário", status: "pending", sort: "-lastAtUtc" });
        return HttpResponse.json(empty);
      }),
      http.get(`${route}/filter-counts`, ({ request }) => {
        expect(Object.fromEntries(new URL(request.url).searchParams)).toEqual({ search: "horário" });
        return HttpResponse.json(counts);
      }),
      http.post(`${route}/t%2F1/review`, async ({ request }) => {
        expect(await request.json()).toEqual({ version: 2 });
        return HttpResponse.json({ version: 3 });
      }),
    );
    expect(await topics.fetch({ page: 2, pageSize: 10, search: "horário", status: "pending", sort: "-lastAtUtc" })).toEqual(empty);
    expect(topicCounts.parse(await topics.counts("horário"))).toEqual(counts);
    expect(await topics.review("t/1", { version: 2 })).toEqual({ version: 3 });
  });

  it("busca destinos en páginas, lee solo las preguntas de un destino y propone sin guardar", async () => {
    const options = { items: [], page: 2, pageSize: 10, totalCount: 0, totalPages: 0, hasPrevious: true, hasNext: false };
    const config = `${form}/f%2F1/suggestions`;
    const draft = { rule: { event: "Received", conditions: [], actions: [] } };
    server.use(
      http.get(`${config}/options/forms`, ({ request }) => {
        expect(Object.fromEntries(new URL(request.url).searchParams)).toEqual({ page: "2", pageSize: "10", search: "revisión" });
        return HttpResponse.json(options);
      }),
      http.get(`${config}/options/forms/d%2F3/questions`, () => HttpResponse.json({ questions: [] })),
      http.post(`${form}/f%2F1/rules/proposals`, async ({ request }) => {
        expect(await request.json()).toEqual({ text: "Aprobá las visitas urgentes" });
        return HttpResponse.json(draft);
      }),
    );
    expect(await formSuggestionDestinationOptions("f/1").queryFn({ page: 2, pageSize: 10, search: "revisión", sort: "name" })).toEqual(options);
    expect(await fetchSuggestionDestinationQuestions("f/1", "d/3")).toEqual([]);
    expect(proposal.parse(await proposeFormRule("f/1", { text: "Aprobá las visitas urgentes" }))).toEqual(draft);
  });
});
