import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, expect, it } from "vitest";
import { axe } from "vitest-axe";
import type { ApiSchemas } from "@/shared/api/types";
import { server } from "@/test/mocks/server";
import { choose, pickerName } from "@/test/picker";
import type { FormSuggestions, FormSuggestionsUpdate } from "../api/suggestions";
import { formsMember, mountForms } from "../test/support";

const endpoint = "/api/organization/forms/origen/suggestions";
const path = "/org/formularios/origen/sugerencias";
const actors = formsMember(["formsuggestions.manage", "formrecords.read"], ["forms", "assistant"]);
const available: FormSuggestions = {
  revision: 3, suggestions: [], selectedDestinations: [], source: { name: "Visita a cliente", appOnly: false, selectedOptions: [],
    questions: [{ fieldId: "f-zona", label: "Zona", type: "Choice", hasCatalogOptions: true },
      { fieldId: "f-canal", label: "Canal", type: "Choice", hasCatalogOptions: true }],
    hasPublishedVersion: false,
  },
};

beforeAll(async () => { await import("./FormSuggestionsPage"); });
beforeEach(() => {
  server.use(http.get("/api/organization/whatsapp/untaken", () => HttpResponse.json({ customers: 0, internal: null })));
});

it("usa los catálogos propios, respeta los pares de preguntas y guarda con la revisión de sugerencias", async () => {
  const writes: FormSuggestionsUpdate[] = [];
  let data = available;
  const page = <T,>(items: T[]) => ({ items, page: 1, pageSize: 10, totalCount: items.length, totalPages: 1, hasPrevious: false, hasNext: false });
  server.use(
    http.get(endpoint, () => HttpResponse.json(data)),
    http.get(`${endpoint}/options/forms`, () => HttpResponse.json(page([{ id: "destino", name: "Solicitud de servicio" }]))),
    http.get(`${endpoint}/options/forms/destino/questions`, () => HttpResponse.json({ questions: [
      { id: "d-zona", label: "Zona de servicio", type: "Choice", sourceQuestionIds: ["f-zona"] },
      { id: "d-canal", label: "Canal de contacto", type: "Choice", sourceQuestionIds: ["f-canal"] },
    ] })),
    http.get(`${endpoint}/options/questions/f-zona/options`, () => HttpResponse.json(page([{ id: "zona-norte", label: "Zona norte" }]))),
    http.put(endpoint, async ({ request }) => {
      const body = await request.json() as FormSuggestionsUpdate;
      writes.push(body);
      data = { ...data, revision: 4, suggestions: body.suggestions ?? [], selectedDestinations: [
        { id: "destino", name: "Solicitud de servicio", state: "Available", selectedQuestions: [] },
      ] };
      return HttpResponse.json({ revision: data.revision });
    }),
  );
  const { user, container } = mountForms(actors, path);
  await user.click(await screen.findByRole("button", { name: "Agregar sugerencia" }));
  expect(screen.queryByRole("tab", { name: /Respuestas/ })).not.toBeInTheDocument();
  await choose(user, "Formulario a sugerir", "Solicitud de servicio");
  await user.click(screen.getByRole("button", { name: "Agregar condición" }));
  await choose(user, "Pregunta", "Zona");
  await choose(user, "Valor", "Zona norte");
  await user.keyboard("{Escape}");
  await user.click(screen.getByRole("button", { name: "Agregar dato" }));
  await choose(user, "Pregunta de este formulario", "Zona");
  await user.click(screen.getByRole("button", { name: pickerName("Pregunta del otro formulario") }));
  expect(await screen.findByRole("option", { name: /Canal de contacto/ })).toHaveAttribute("aria-disabled", "true");
  await user.click(screen.getByRole("option", { name: "Zona de servicio" }));
  await user.click(screen.getByRole("button", { name: "Guardar sugerencias" }));
  await waitFor(() => expect(writes).toHaveLength(1));
  expect(writes[0]).toMatchObject({ revision: 3, suggestions: [{ destinationId: "destino", mode: "Assistant",
    conditions: [{ fieldId: "f-zona", values: ["zona-norte"] }], mappings: [{ fromFieldId: "f-zona", toFieldId: "d-zona" }] }] });
  const name = within(await screen.findByRole("region", { name: "Qué sugerir después" })).getByRole("button", { name: "Solicitud de servicio" });
  await waitFor(() => expect(name).toHaveFocus());
  expect(name.closest("li")).toHaveTextContent("La IA decide");
  expect(await axe(container)).toHaveNoViolations();
});

it("cada sugerencia es una tarjeta: su nombre o «Editar» la abren, «Volver» conserva lo escrito y «Quitar» espera a guardar", async () => {
  const destination = (id: string, name: string, state: "Available" | "Deactivated") => ({ id, name, state, selectedQuestions: [] });
  server.use(http.get(endpoint, () => HttpResponse.json({ ...available,
    suggestions: [{ id: "s-1", destinationId: "service", mode: "Assistant", conditions: [], mappings: [] }, { id: "s-2", destinationId: "control", mode: "Always", conditions: [], mappings: [] }],
    selectedDestinations: [destination("service", "Pedido de service", "Available"), destination("control", "Control de vehículo", "Deactivated")] })),
  http.get(`${endpoint}/options/forms/service/questions`, () => HttpResponse.json({ questions: [] })));
  const { container, user } = mountForms(actors, path);
  const box = await screen.findByRole("region", { name: "Qué sugerir después" });
  expect(within(box).getAllByRole("heading", { level: 3 }).map((item) => item.closest("li")?.textContent)).toEqual([
    "Pedido de serviceLa IA decide", "Control de vehículoPreguntar siempreEl formulario está dado de baja. La sugerencia vuelve si lo reactivás."]);
  expect(await axe(container)).toHaveNoViolations();

  await user.click(within(box).getByRole("button", { name: "Pedido de service" }));
  expect(await screen.findByRole("heading", { level: 1, name: "Pedido de service" })).toBeVisible();
  await choose(user, "Cómo se ofrece", /^Preguntar siempre/);
  await user.click(screen.getByRole("link", { name: "Volver" }));
  expect((await screen.findByRole("button", { name: "Pedido de service" })).closest("li")).toHaveTextContent("Preguntar siempre");
  expect(screen.getByRole("button", { name: "Guardar sugerencias" })).toBeEnabled();

  screen.getByRole("button", { name: "Acciones de Control de vehículo" }).focus();
  await user.keyboard("{Enter}");
  await user.click(await screen.findByRole("menuitem", { name: "Quitar" }));
  await waitFor(() => expect(screen.queryByText("Control de vehículo")).not.toBeInTheDocument());
});

it("muestra las sugerencias como consulta en un formulario que solo se completa en la app", async () => {
  server.use(http.get(endpoint, () => HttpResponse.json({ ...available, source: { ...available.source, appOnly: true } })));
  const { container } = mountForms(actors, path);
  const add = await screen.findByRole("button", { name: "Agregar sugerencia" });
  expect(add).toHaveAccessibleDescription(/Solo en la app/i);
  expect(add).toHaveAttribute("aria-disabled", "true");
  expect(await axe(container)).toHaveNoViolations();
});

it("sin el asistente permite sugerir desde Formularios con el modo Preguntar siempre", async () => {
  server.use(http.get(endpoint, () => HttpResponse.json(available)));
  const { user, container } = mountForms(formsMember(["formsuggestions.manage"], ["forms"]), path);
  await user.click(await screen.findByRole("button", { name: "Agregar sugerencia" }));
  expect(await screen.findByRole("button", { name: /Cómo se ofrece.*Preguntar siempre/u })).toBeDisabled();
  expect(await axe(container)).toHaveNoViolations();
});

it("distingue el cupo diario de reglas y abre lo que propone la IA sin guardarlo", async () => {
  const exhausted = { used: 20, limit: 20, resetsAtUtc: "2026-12-13T03:00:00Z", timeZoneId: "America/Argentina/Buenos_Aires", monthlyExhausted: false };
  const rules: ApiSchemas["FormRulesResponse"] = { name: "Visita a cliente", revision: 0, rules: [], questions: [],
    selectedOptions: { roles: [], members: [], templates: [], questionOptions: [] }, hasPublishedVersion: true, conversationQuota: exhausted };
  const author = formsMember(["formrules.manage"], ["forms", "assistant"]);
  const proposed: unknown[] = [];
  const endpoint = "/api/organization/forms/origen/rules";
  server.use(
    http.get(endpoint, () => HttpResponse.json(rules)),
    http.post(`${endpoint}/proposals`, async ({ request }) => {
      proposed.push(await request.json());
      return HttpResponse.json({ rule: { event: "Received", conditions: [], actions: [{ kind: "BuildPdf" }] } });
    }),
  );
  // La banda de la compu no lleva motivos: el cupo se lee en el diálogo, con «Armar» apagado.
  const first = mountForms(author, "/org/formularios/origen/reglas");
  await first.user.click(await screen.findByRole("button", { name: "Desde texto" }));
  expect(await screen.findByText(/^Usaste tus 20 consultas de hoy/, { selector: ":not([hidden])" })).toBeVisible();
  expect(screen.getByRole("textbox", { name: "Qué tiene que pasar" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Armar" })).toHaveAttribute("aria-disabled", "true");
  first.unmount();
  rules.conversationQuota = { ...exhausted, monthlyExhausted: true };
  const second = mountForms(author, "/org/formularios/origen/reglas");
  await second.user.click(await screen.findByRole("button", { name: "Desde texto" }));
  expect(await screen.findByRole("button", { name: "Armar" })).toHaveAccessibleDescription(/Se agotó el tope de IA del mes/);
  second.unmount();
  rules.conversationQuota = { ...exhausted, used: 19 };
  const { user, container } = mountForms(author, "/org/formularios/origen/reglas");
  await user.click(await screen.findByRole("button", { name: "Desde texto" }));
  const dialog = await screen.findByRole("dialog", { name: "Armar desde un texto" });
  await user.type(within(dialog).getByRole("textbox", { name: "Qué tiene que pasar" }), "Al recibir una visita, generá un PDF.");
  await user.click(within(dialog).getByRole("button", { name: "Armar" }));
  expect(await screen.findByRole("heading", { name: "Regla 1" })).toBeVisible();
  expect(screen.queryByRole("dialog", { name: "Armar desde un texto" })).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Guardar reglas" })).toBeEnabled();
  expect(proposed).toEqual([{ text: "Al recibir una visita, generá un PDF." }]);
  expect(await axe(container)).toHaveNoViolations();
});
