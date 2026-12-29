import { render, screen } from "@testing-library/react";
import { createInstance } from "i18next";
import { I18nextProvider } from "react-i18next";
import { expect, it } from "vitest";
import { axe } from "vitest-axe";
import es from "@/modules/assistant/locales/es/assistant.json";
import en from "@/modules/assistant/locales/en/assistant.json";
import type { AssistantToolEventResponse } from "@/modules/assistant/api/types";
import { isAssistantFormExample } from "../lib/assistantFiles";
import { beginAssistantTurn, reduceAssistantTurn } from "../runtime/assistantTurnState";
import { ToolStatus } from "./ToolStatus";

const event = (labelKey: string, state: AssistantToolEventResponse["state"] = "running", toolKey = labelKey): AssistantToolEventResponse => ({ turnId: "turn", toolKey, labelKey, state });
const started = () => reduceAssistantTurn(beginAssistantTurn("chat", { text: "Consulta" }), { event: "start", data: { turnId: "turn", userMessageId: "user", assistantMessageId: "answer", conversationVersion: 1 } });

it("dice que lee sólo durante la consulta inicial con un archivo de ejemplo del formulario", async () => {
  const instance = createInstance();
  await instance.init({ lng: "es", resources: { es: { assistant: es } } });
  const view = (turn: ReturnType<typeof started>, pending = true) => <I18nextProvider i18n={instance}><ToolStatus turn={turn} pending={pending} /></I18nextProvider>;
  const beginning = started();
  const app = render(view(beginning));
  expect(screen.getByRole("status")).toHaveTextContent("Consultando…");
  const reading = { ...beginning, documentExample: isAssistantFormExample("Form", "application/pdf") };
  app.rerender(view(reading));
  expect(screen.getByRole("status")).toHaveTextContent("Leyendo el documento…");
  const writing = reduceAssistantTurn(reading, { event: "delta", data: { turnId: "turn", sequence: 1, text: "Preparé" } });
  app.rerender(view(writing));
  expect(screen.getByRole("status")).not.toHaveTextContent("Leyendo el documento");
  app.rerender(view(writing, false));
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
});

it("dice cuántas consultas tiene antes mientras espera su lugar y lo deja al empezar (KAN-708)", async () => {
  const instance = createInstance();
  await instance.init({ lng: "es", resources: { es: { assistant: es }, en: { assistant: en } } });
  const view = (turn: ReturnType<typeof started>) => <I18nextProvider i18n={instance}><ToolStatus turn={turn} pending /></I18nextProvider>;
  const queue = (waiting: boolean, ahead: number, turnId = "turn") => ({ event: "queue" as const, data: { turnId, waiting, ahead } });
  const waiting = reduceAssistantTurn(started(), queue(true, 3));
  const app = render(view(waiting));
  expect(screen.getByRole("status")).toHaveTextContent("Tu consulta está en espera, hay 3 antes.");
  app.rerender(view(reduceAssistantTurn(waiting, queue(true, 1))));
  expect(screen.getByRole("status")).toHaveTextContent("Tu consulta está en espera, hay 1 antes.");
  app.rerender(view(reduceAssistantTurn(waiting, queue(true, 0))));
  expect(screen.getByRole("status")).toHaveTextContent("Tu consulta está en espera; es la próxima.");
  expect(reduceAssistantTurn(waiting, queue(true, 5, "other"))).toBe(waiting);
  const startedAgain = reduceAssistantTurn(waiting, queue(false, 0));
  expect(startedAgain.queue).toBeUndefined();
  app.rerender(view(startedAgain));
  expect(screen.getByRole("status")).toHaveTextContent("Consultando…");
  expect(reduceAssistantTurn(waiting, { event: "delta", data: { turnId: "turn", sequence: 1, text: "Hola" } }).queue).toBeUndefined();
  await instance.changeLanguage("en");
  app.rerender(view(reduceAssistantTurn(waiting, queue(true, 2))));
  expect(screen.getByRole("status")).toHaveTextContent("Your question is waiting, 2 ahead of it.");
});

it("sólo identifica como ejemplo el PDF o foto de autoría y el Word que admite el motor de Formularios", () => {
  const word = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  for (const type of ["image/jpeg", "image/png", "application/pdf", word]) expect(isAssistantFormExample("Form", type)).toBe(true);
  expect(isAssistantFormExample(undefined, word)).toBe(true);
  expect(isAssistantFormExample(undefined, "application/pdf")).toBe(false);
  expect(isAssistantFormExample("Form", "image/webp")).toBe(false);
  expect(isAssistantFormExample("Catalog", word)).toBe(false);
  expect(isAssistantFormExample("Catalog", "text/csv")).toBe(false);
});
async function mount(tools: AssistantToolEventResponse[], language = "es") {
  const instance = createInstance();
  await instance.init({ lng: language, fallbackLng: false, resources: { es: { assistant: es }, en: { assistant: en } }, interpolation: { escapeValue: false } });
  const view = (events: AssistantToolEventResponse[]) => <I18nextProvider i18n={instance}><ToolStatus turn={{ ...started(), tools: events }} pending /></I18nextProvider>;
  const result = render(view(tools));
  return { ...result, update: (events: AssistantToolEventResponse[]) => result.rerender(view(events)) };
}

it.each(["es", "en"])("traduce el catálogo publicado completo y oculta identificadores en %s", async (language) => {
  // Claves cotejadas con Assistant.resx; el CI del front no tiene checkout del back.
  const published = Object.keys(es.tools.labels).map((key) => `Tool.${key}`);
  const app = await mount(published.map((key, index) => event(key, "running", `private-${index}`)), language);
  expect(screen.getAllByRole("status")).toHaveLength(published.length);
  expect(published).toHaveLength(22);
  expect(screen.getByText(language === "es" ? "Consultando la marca…" : "Reading the brand…")).toBeVisible();
  expect(screen.getByText(language === "es" ? "Simulando la marca…" : "Previewing the brand…")).toBeVisible();
  for (const key of published) expect(app.container.textContent).not.toContain(key);
  expect(app.container.textContent).not.toMatch(/private-|tools\.|Consultando información|Looking up information/);
  expect(screen.getByText(language === "es" ? "Consultando tus organizaciones…" : "Looking up your organizations…")).toBeVisible();
  expect(screen.getByText(language === "es" ? "Consultando el uso del asistente…" : "Looking up assistant usage…")).toBeVisible();
  expect(await axe(app.container)).toHaveNoViolations();
});

it.each(["es", "en"])("completa y agrupa la pareja aprobada sin perder otros estados ni orden en %s", async (language) => {
  let turn = started();
  const send = (data: AssistantToolEventResponse) => { turn = reduceAssistantTurn(turn, { event: "tool", data }); };
  send(event("Tool.org_companies", "complete", "companies"));
  send(event("Tool.org_users", "running", "users"));
  const app = await mount([...turn.tools], language);
  expect(screen.getAllByRole("status").map((node) => node.textContent)).toEqual(language === "es" ? ["Consultó Empresas", "Consultando usuarios…"] : ["Looked up companies", "Looking up users…"]);
  send(event("Tool.org_users", "complete", "users"));
  send(event("Tool.org_users", "running", "users")); // Replay antiguo no revierte el resultado.
  send(event("Tool.org_roles", "failed", "roles"));
  app.update([...turn.tools]);
  expect(screen.getAllByRole("status").map((node) => node.textContent)).toEqual(language === "es" ? ["Consultó Empresas y Usuarios", "No se pudo consultar roles."] : ["Looked up Companies and Users", "Could not look up roles."]);
  expect(turn.tools.map((tool) => tool.toolKey)).toEqual(["companies", "users", "roles"]);
});

it("claves y estados desconocidos usan texto genérico sin revelar identificadores", async () => {
  const app = await mount([event("private.Tool.payload"), event("__proto__", "failed"), event("Tool.org_users", "private-state" as AssistantToolEventResponse["state"])]);
  expect(screen.getAllByRole("status").map((node) => node.textContent)).toEqual(["Consultando información…", "No se pudo consultar la información.", "Consultando información…"]);
  expect(app.container.textContent).not.toMatch(/private|__proto__|org_users|tools\./);
});

it.each([
  ["es", "Armando el reporte…", "Reporte listo", "No se pudo armar el reporte."],
  ["en", "Building the report…", "Report ready", "Could not build the report."],
])("muestra el estado del reporte en %s sin el identificador", async (language, running, complete, failed) => {
  const app = await mount([event("Tool.report", "running", "r1")], language);
  expect(screen.getByRole("status")).toHaveTextContent(running);
  app.update([event("Tool.report", "complete", "r1")]);
  expect(screen.getByRole("status")).toHaveTextContent(complete);
  app.update([event("Tool.report", "failed", "r1")]);
  expect(screen.getByRole("status")).toHaveTextContent(failed);
  expect(app.container.textContent).not.toMatch(/Tool\.report|tools\./);
});

it("muestra el texto label enviado por el servidor para lecturas nuevas sin lista cerrada, y cae al texto genérico si falta", async () => {
  const withServerLabel: AssistantToolEventResponse = {
    turnId: "turn", toolKey: "org_branches", labelKey: "Tool.org_branches", state: "running", label: "Consultando sucursales…",
  };
  const app = await mount([withServerLabel], "es");
  expect(screen.getByRole("status")).toHaveTextContent("Consultando sucursales…");
  app.update([{ ...withServerLabel, state: "complete" }]);
  expect(screen.getByRole("status")).toHaveTextContent("Información consultada");
  app.update([{ turnId: "turn", toolKey: "org_branches", labelKey: "Tool.org_branches", state: "running" }]);
  expect(screen.getByRole("status")).toHaveTextContent("Consultando información…");
});
