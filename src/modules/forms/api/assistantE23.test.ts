import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { assertE23TopicTransport } from "@/test/assistant-e23-transport";
import { server } from "@/test/mocks/server";
import { missingFormTopics } from "./missingTopics";
import { fetchSuggestionDestinationQuestions, formSuggestionDestinationOptions, proposeFormRule } from "./suggestions";

const form = "/api/organization/forms";
describe("transporte de formularios y sugerencias", () => {
  it("separa los filtros de los conteos y manda la versión al revisar un tema", () =>
    assertE23TopicTransport(form + "/missing", missingFormTopics));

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
    expect(await proposeFormRule("f/1", { text: "Aprobá las visitas urgentes" })).toEqual(draft);
  });
});
