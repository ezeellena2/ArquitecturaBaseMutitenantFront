import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { lazy, StrictMode, Suspense, type ReactElement, type ReactNode } from "react";
import { MemoryRouter, useLocation } from "react-router";
import { HttpResponse, http } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { renderWithProviders } from "@/test/utils/renderWithProviders";
import { rereadAll } from "@/test/utils/rereadAll";
import { server } from "@/test/mocks/server";
import { resetHttpClient } from "@/shared/api/httpClient";
import type { AssistantAttachmentSummaryResponse, AssistantConversationResponse, AssistantMessageResponse, AssistantQuickResponse, AssistantStateResponse, AssistantTurnResultResponse, SendAssistantMessageRequest } from "@/modules/assistant/api/types";
import { AssistantHome, type AssistantHomeProps } from "./AssistantHome";
import { AppChromeProvider } from "@/shared/ui/app/AppChrome";
import { File as FetchFile } from "node:buffer";
import { AssistantPhonePage } from "./AssistantPhonePage";
import { changeCulture, configureI18n } from "@/shared/i18n";
import * as modules from "@/shared/modules/useModules";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { readPanelMemory, rememberInPanel } from "../lib/panelMemory";

vi.mock("../lib/audioRecording", () => ({
  audioRecordingType: (available: unknown) => available ? "audio/webm" : undefined,
}));
vi.mock("../components/AudioRecorder", () => ({
  AudioRecorder: ({ onStart, onReady }: { onStart: () => void; onReady: (audio: { requestId: string; transcript: string }) => void }) => <>
    <button type="button" onClick={onStart}>{"Empezar audio de prueba"}</button>
    <button type="button" onClick={() => onReady({ requestId: "audio-1", transcript: "Para recibir mercadería" })}>{"Terminar audio de prueba"}</button>
  </>,
}));

const state: AssistantStateResponse = { configured: true, canConfigure: true, models: [], quickQueries: [{ key: "active_users", labelKey: "unknown" }], dailyLimit: 50,
  dailyResetAtUtc: "2026-10-10T21:00:00Z", dailyResetTimeZoneId: "America/Argentina/Buenos_Aires", remainingMessages: 40, noticeVersion: "v1", noticeAccepted: true, retentionDays: 30, maxAttachmentBytes: 10 * 1024 * 1024, maxAttachments: 5, monthlyBudgetProgress: null, monthlyLimitReached: false, monthlyResetAtUtc: null, context: true };
const message = (id: string, role: AssistantMessageResponse["role"], text: string, status: AssistantMessageResponse["status"] = "Complete"): AssistantMessageResponse => ({
  id, role, text, status, version: 1, createdAtUtc: "2026-10-10T12:00:00Z", attachments: [], links: [],
});
const detail = (): AssistantConversationResponse => ({ conversation: { id: "chat", title: "Mi consulta", version: 1, isSaved: false, createdAtUtc: "2026-10-10T12:00:00Z", lastActivityAtUtc: "2026-10-10T12:00:00Z", available: true, hasDeletedAccount: false }, messages: { items: [], hasMore: false }, activeTurnId: null });
const props: AssistantHomeProps = { scope: { access: "business", userId: "user", tenantId: "org" }, enabled: true, hasPermission: () => true, onPrivacy: () => {} };
/// La dirección y el `state` con que quedó la pantalla.
function Where() {
  const location = useLocation();
  return <output aria-label="ruta">{JSON.stringify([location.pathname, location.search, location.state])}</output>;
}
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => { resolve = done; });
  return { promise, resolve };
}
function setup(initial = state, phone = false, entry: { pathname: string; search?: string; state?: unknown } = { pathname: "/" }, wrap = (view: ReactElement) => view) {
  let currentState = initial;
  let current = detail();
  const requests: SendAssistantMessageRequest[] = [];
  let created = 0;
  server.use(http.get("/api/organization/assistant", () => HttpResponse.json(currentState)),
    http.get("/api/organization/assistant/conversations", ({ request }) => HttpResponse.json({ items: created && new URL(request.url).searchParams.get("saved") === String(current.conversation.isSaved) ? [current.conversation] : [], hasMore: false })),
    http.post("/api/organization/assistant/conversations", () => { created++; return HttpResponse.json(current.conversation); }),
    http.get("/api/organization/assistant/conversations/chat", () => HttpResponse.json(current)),
    http.post("/api/organization/assistant/conversations/chat/messages", async ({ request }) => {
      const body = await request.json() as SendAssistantMessageRequest; requests.push(body);
      const response = message("a", "assistant", "Respuesta **real**");
      current = { ...current, conversation: { ...current.conversation, version: 2 }, messages: { items: [message("u", "user", body.text ?? ""), response], hasMore: false } };
      const result: AssistantTurnResultResponse = { turnId: "turn", message: response, conversationVersion: 2, usage: { inputTokens: 1, outputTokens: 1, cacheReadTokens: 0, cacheWriteTokens: 0, cost: { amount: 0, currency: "USD" }, remainingMessages: 39 } };
      return HttpResponse.json(result);
    }));
  const view = (nextProps = props) => <MemoryRouter initialEntries={[entry]}><AppChromeProvider value={{ phone, parent: null, subtitle: null, hideBottomNav: () => {} }}>{phone ? <AssistantPhonePage {...nextProps} /> : <AssistantHome {...nextProps} />}</AppChromeProvider><Where /></MemoryRouter>;
  const result = renderWithProviders(wrap(view()));
  return { ...result, user: userEvent.setup(), requests, created: () => created, changeState: (next: AssistantStateResponse) => { currentState = next; }, changeDetail: (next: AssistantConversationResponse) => { current = next; created = 1; }, rerenderAssistant: (next: AssistantHomeProps) => result.rerender(view(next)) };
}
/// El turno empieza (o no) y falla con `code`, como lo manda el back en el evento `error`.
function failTurn(app: ReturnType<typeof setup>, code: string, start = true) {
  server.use(http.post("/api/organization/assistant/conversations/chat/messages", () => {
    if (start) app.changeDetail({ ...detail(), conversation: { ...detail().conversation, version: 2 }, messages: { items: [message("u", "user", "Consulta"), message("a", "assistant", "", "Failed")], hasMore: false } });
    const failed = `event: error\ndata: ${JSON.stringify({ turnId: start ? "turn" : null, code, traceId: "private-report", status: "Failed" })}\n\n`;
    const started = start ? `event: start\ndata: ${JSON.stringify({ turnId: "turn", userMessageId: "u", assistantMessageId: "a", conversationVersion: 2 })}\n\n` : "";
    return new HttpResponse(started + failed, { headers: { "Content-Type": "text/event-stream" } });
  }));
}
beforeEach(async () => { await configureI18n(referenceDataFixture().cultures); await changeCulture("es-AR"); Element.prototype.scrollTo = vi.fn(); URL.createObjectURL = vi.fn(() => "blob:private"); URL.revokeObjectURL = vi.fn(); });
afterEach(() => { vi.restoreAllMocks(); resetHttpClient(); vi.unstubAllGlobals(); });

describe("interfaz del asistente", () => {
  const questionId = "860d69f1-677f-4cc8-9075-bb85bda31091";
  const companies = [
    { id: "11dd0c43-472e-42db-a151-640fbcc75a43", label: "Centro · 2A19" },
    { id: "2507fbac-2db4-4fb3-a4f4-4664178fd1e2", label: "Centro · 9C12" },
  ];
  function offeredCompanies() {
    const app = setup(state, false, { pathname: "/org", state: { assistantConversationId: "chat" } });
    const chat = detail();
    const question = { ...message(questionId, "assistant", "¿De cuál?"), choices: companies };
    app.changeDetail({ ...chat, messages: { ...chat.messages, items: [
      message("u", "user", "¿Cuántos miembros hay?"), question,
      message("u2", "user", "¿Y administradores?"), { ...question, id: "cd823591-6cdc-4323-9093-3022c4c8ef0b" },
    ] } });
    return app;
  }

  it.each(companies)("elige la empresa homónima $label para la pregunta tocada y conserva el borrador", async ({ id, label }) => {
    const app = offeredCompanies();
    const [first] = await screen.findAllByRole("button", { name: label });
    app.rerenderAssistant({ ...props, getContext: () => ({ screen: "business.users" }) });
    const draft = screen.getByRole("textbox", { name: "Tu consulta" });
    await app.user.type(draft, label);
    await app.user.click(first!);
    await waitFor(() => expect(app.requests).toEqual([{ text: null, attachmentIds: [], conversationVersion: 1,
      choice: { messageId: questionId, choiceId: id } }]));
    await screen.findByText("real");
    expect(draft).toHaveValue(label);
  });

  it("omite el envío cuando la relectura de la pregunta ya no ofrece la empresa", async () => {
    const app = offeredCompanies();
    const [first] = await screen.findAllByRole("button", { name: companies[0]!.label });
    const chat = detail();
    app.changeDetail({ ...chat, messages: { ...chat.messages, items: [
      message("u", "user", "¿Cuántos miembros hay?"), message(questionId, "assistant", "¿De cuál?"),
    ] } });
    await app.user.click(first!);
    await waitFor(() => expect(screen.queryByRole("button", { name: companies[0]!.label })).not.toBeInTheDocument());
    await waitFor(() => expect(screen.getByRole("textbox", { name: "Tu consulta" })).toBeEnabled());
    expect(app.requests).toHaveLength(0);
  });

  it("reintenta por red con la misma elección y clave, incluso si repite el nombre en otras preguntas", async () => {
    const app = offeredCompanies();
    const attempts: { key: string | null; body: unknown }[] = [];
    server.use(http.post("/api/organization/assistant/conversations/chat/messages", async ({ request }) => {
      attempts.push({ key: request.headers.get("Idempotency-Key"), body: await request.json() });
      if (attempts.length === 1) return HttpResponse.error();
      const chat = detail();
      app.changeDetail({ ...chat, messages: { ...chat.messages, items: [
        message("u", "user", "¿Cuántos miembros hay?"), message(questionId, "assistant", "¿De cuál?"),
      ] } });
      return HttpResponse.json({ code: "Assistant.QuickQuery.NotAvailable", detail: "dato reservado" }, { status: 400 });
    }));
    const [, last] = await screen.findAllByRole("button", { name: companies[1]!.label });
    await app.user.click(last!);
    const assistant = within(screen.getByRole("region", { name: "Asistente" }));
    await app.user.click(await assistant.findByRole("button", { name: "Reintentar" }));
    await waitFor(() => expect(attempts).toHaveLength(2));
    expect(attempts[0]?.key).toBeTruthy();
    expect(attempts[1]).toEqual(attempts[0]);
    expect(attempts[1]?.body).toEqual({ text: null, attachmentIds: [], conversationVersion: 1,
      choice: { messageId: "cd823591-6cdc-4323-9093-3022c4c8ef0b", choiceId: companies[1]!.id } });
    expect(await screen.findByText("Ya no tenés permiso para ver eso.")).toBeVisible();
    expect(screen.queryByRole("button", { name: companies[1]!.label })).not.toBeInTheDocument();
    expect(screen.queryByText("dato reservado")).not.toBeInTheDocument();
  });

  it("una elección fallida del historial se repite desde las opciones y nunca como texto suelto", async () => {
    const app = offeredCompanies();
    const chat = detail();
    app.changeDetail({ ...chat, messages: { ...chat.messages, items: [
      message("u", "user", "¿Cuántos miembros hay?"),
      { ...message(questionId, "assistant", "¿De cuál?"), choices: companies },
      { ...message("u2", "user", companies[0]!.label), isChoice: true },
      message("a2", "assistant", "No se pudo terminar", "Failed"),
    ] } });
    await screen.findByText("No se pudo terminar");
    expect(screen.queryByRole("button", { name: "Reintentar" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: companies[0]!.label })).toBeEnabled();
  });

  it("F4 ofrece el catálogo de la organización sin iniciar un turno", async () => {
    const app = setup();
    expect(await screen.findByRole("link", { name: "Qué podés pedirme" })).toHaveAttribute("href", "/org/asistente/capacidades");
    expect(app.requests).toHaveLength(0);
  });

  it.each([
    ["Armame un formulario para…", "Form"],
    ["Armame un catálogo con una planilla…", "Catalog"],
  ])("envía la intención explícita de la sugerencia %s una sola vez", async (label, kind) => {
    vi.spyOn(modules, "useModuleAssistantProposal").mockReturnValue({ Content: undefined, allowAuthoring: true });
    const app = setup();
    await app.user.click(await screen.findByRole("button", { name: label }));
    await app.user.click(screen.getByRole("button", { name: "Enviar" }));
    await waitFor(() => expect(app.requests[0]?.authoringKind).toBe(kind));
    const input = screen.getByRole("textbox", { name: "Tu consulta" });
    await waitFor(() => expect(input).toBeEnabled());
    await app.user.type(input, "¿Cuántos somos?");
    await app.user.click(screen.getByRole("button", { name: "Enviar" }));
    await waitFor(() => expect(app.requests).toHaveLength(2));
    expect(app.requests[1]).not.toHaveProperty("authoringKind");
  });

  it("al volver a una entrada antigua no recupera ni envía el pedido de otra cuenta", async () => {
    vi.spyOn(modules, "useModuleAssistantProposal").mockReturnValue({ Content: undefined, allowAuthoring: true });
    const app = setup(state, false, {
      pathname: "/org",
      state: { authoringPrompt: "Pedido de otra organización", authoringKind: "Form" },
    });
    const input = await screen.findByRole<HTMLTextAreaElement>("textbox", { name: "Tu consulta" });
    expect(input.value).toBe("");
    expect(app.created()).toBe(0);
    expect(app.requests).toHaveLength(0);
  });

  it("borrar el pedido escrito quita la intención explícita", async () => {
    vi.spyOn(modules, "useModuleAssistantProposal").mockReturnValue({ Content: undefined, allowAuthoring: true });
    const app = setup();
    await app.user.click(await screen.findByRole("button", { name: "Armame un formulario para…" }));
    const input = screen.getByRole("textbox", { name: "Tu consulta" });
    await app.user.clear(input);
    await app.user.type(input, "¿Cuántos somos?");
    await app.user.click(screen.getByRole("button", { name: "Enviar" }));
    await waitFor(() => expect(app.requests[0]?.text).toBe("¿Cuántos somos?"));
    expect(app.requests[0]).not.toHaveProperty("authoringKind");
  });

  it("el dictado iniciado desde la sugerencia conserva su intención con el identificador de audio", async () => {
    vi.spyOn(modules, "useModuleAssistantProposal").mockReturnValue({ Content: undefined, allowAuthoring: true });
    const app = setup({ ...state, audioRecording: { mediaTypes: ["audio/webm"], maxBytes: 1024 } }, true);
    const playback = vi.fn();
    server.use(http.get("/api/organization/assistant/audio/audio-1/file", () => {
      playback();
      return playback.mock.calls.length === 1
        ? HttpResponse.json({ status: 503 }, { status: 503 })
        : new HttpResponse("audio", { headers: { "Content-Type": "audio/webm" } });
    }));
    await app.user.click(await screen.findByRole("button", { name: "Armame un formulario para…" }));
    await app.user.click(screen.getByRole("button", { name: "Empezar audio de prueba" }));
    await app.user.clear(screen.getByRole("textbox", { name: "Tu consulta" }));
    await app.user.click(screen.getByRole("button", { name: "Terminar audio de prueba" }));
    const play = await screen.findByRole("button", { name: "Reproducir audio" });
    expect(play).toHaveFocus();
    await app.user.click(play);
    await screen.findByRole("alert");
    await app.user.click(play);
    await waitFor(() => expect(URL.createObjectURL).toHaveBeenCalledTimes(1));
    expect(screen.getByLabelText("Reproducir audio")).toHaveFocus();
    expect(playback).toHaveBeenCalledTimes(2);
    expect(app.requests).toHaveLength(0);
    await app.user.click(screen.getByRole("button", { name: "Enviar" }));
    await waitFor(() => expect(app.requests[0]).toMatchObject({ text: "", audioRequestId: "audio-1", authoringKind: "Form" }));
  });
  it("explica cómo convertir un Excel .xls y no inicia un turno ni guarda el archivo", async () => {
    const app = setup();
    const input = await screen.findByLabelText("Adjuntar imágenes o PDF", { selector: "input" });
    const legacy = new File(["datos"], "resumen.xls", { type: "application/vnd.ms-excel" });
    await userEvent.setup({ applyAccept: false }).upload(input, legacy);
    expect(await screen.findByRole("alert")).toHaveTextContent("Guardá la planilla como .xlsx o .csv");
    expect(screen.queryByRole("button", { name: "Quitar resumen.xls" })).not.toBeInTheDocument();
    expect(app.created()).toBe(0);
    expect(app.requests).toHaveLength(0);
  });

  // errores.md: la pantalla de error es para cuando no hay nada que mostrar (la primera carga, en AssistantHome.core.test.tsx). Al volver
  // a la pestaña se relee, y el error se llevaba la caja con lo escrito.
  it("si falla la relectura de State, la caja sigue a la vista con lo escrito, sin detalle privado", async () => {
    const app = setup();
    await app.user.type(await screen.findByRole("textbox", { name: "Tu consulta" }), "Cuántas visitas hubo");
    server.use(http.get("/api/organization/assistant", () => HttpResponse.json({ code: "General.PrivateFailure", detail: "provider secret", traceId: "private-trace" }, { status: 503 })));
    const key = ["assistant", "business", "org", "user", "state"];
    await rereadAll(app.queryClient);
    expect(app.queryClient.getQueryState(key)?.status).toBe("error");
    expect(screen.getByRole("textbox", { name: "Tu consulta" })).toHaveValue("Cuántas visitas hubo");
    expect(screen.queryByRole("heading", { name: "No pudimos abrir esta pantalla" })).not.toBeInTheDocument();
    expect(screen.queryByText(/provider secret|private-trace|General.PrivateFailure/)).not.toBeInTheDocument();
  });
  it("en una tableta arranca con el historial plegado y permite abrirlo", async () => {
    const original = globalThis.matchMedia;
    const media = vi.spyOn(globalThis, "matchMedia").mockImplementation((query) =>
      query === "(max-width: 1023px)" ? { ...original(query), matches: true } : original(query));
    try {
      const app = setup();
      await app.user.click(await screen.findByRole("button", { name: "Mostrar las conversaciones" }));
      expect(screen.getByRole("button", { name: "Ocultar las conversaciones" })).toHaveAttribute("aria-expanded", "true");
    } finally { media.mockRestore(); }
  });

  it("separa el botón de nueva conversación del control para plegar el historial", async () => {
    const app = setup();
    const create = await screen.findByRole("button", { name: "Nueva conversación" });
    const hide = screen.getByRole("button", { name: "Ocultar las conversaciones" });
    expect(create.parentElement).toContainElement(hide);
    expect(create.parentElement).toHaveClass("flex", "gap-2", "shrink-0");
    await app.user.click(hide);
    const show = screen.getByRole("button", { name: "Mostrar las conversaciones" });
    expect(show).toHaveFocus();
    await app.user.click(show);
    expect(screen.getByRole("button", { name: "Ocultar las conversaciones" })).toHaveFocus();
    expect(screen.getByRole("button", { name: "Nueva conversación" })).toBeEnabled();
  });

  it("primera vez muestra un solo vacío de historial sin encabezados de grupos", async () => {
    setup();
    expect(await screen.findByText("Todavía no hay conversaciones")).toBeVisible();
    expect(screen.queryByRole("heading", { name: "Guardadas" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Recientes" })).not.toBeInTheDocument();
  });
  it.each([false, true])("la ayuda de retención usa botón accesible y una sola hoja; teléfono %s", async (phone) => {
    const app = setup(state, phone);
    app.changeDetail(detail());
    await screen.findByRole("textbox", { name: "Tu consulta" });
    if (phone) await app.user.click(screen.getByRole("button", { name: "Conversaciones" }));
    const info = await screen.findByRole("button", { name: "Se borran solas a los 30 días sin actividad. Las guardadas no vencen." });
    info.focus();
    await app.user.keyboard("{Enter}");
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByRole("heading", { name: "Recientes" })).toBeVisible();
    expect(within(dialog).getByText("Se borran solas a los 30 días sin actividad. Las guardadas no vencen.")).toBeVisible();
    await app.user.click(within(dialog).getByRole("button", { name: "Entendido" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(phone ? screen.getByRole("button", { name: "Conversaciones" }) : info).toHaveFocus();
  });
  it("usa los topes de State antes de crear o subir y muestra tamaño y cantidad actuales", async () => {
    const app = setup({ ...state, maxAttachments: 1, maxAttachmentBytes: 500_000 });
    const add = await screen.findByRole("button", { name: "Adjuntar imágenes o PDF" });
    await waitFor(() => expect(add).toHaveAttribute("title", "Imágenes o PDF, hasta 500 KB y 1 por consulta"));
    const input = app.container.querySelector<HTMLInputElement>('input[type="file"]')!;
    const first = new File(["pdf"], "a.pdf", { type: "application/pdf" });
    await app.user.upload(input, [first, new File(["png"], "b.png", { type: "image/png" })]);
    expect(await screen.findByRole("alert")).toHaveTextContent("Podés adjuntar hasta 1 archivo.");
    expect(screen.queryByRole("button", { name: "Quitar a.pdf" })).not.toBeInTheDocument();
    await app.user.upload(input, new File([new Uint8Array(500_001)], "large.pdf", { type: "application/pdf" }));
    expect(await screen.findByRole("button", { name: "Quitar large.pdf" })).toBeVisible();
    expect(screen.getByRole("alert")).toHaveTextContent("large.pdf pesa más de 500 KB.");
    await app.user.type(screen.getByRole("textbox", { name: "Tu consulta" }), "Leé el archivo");
    await app.user.click(screen.getByRole("button", { name: "Enviar" }));
    expect(app.created()).toBe(0);
    expect(app.requests).toHaveLength(0);
  });
  it.each([
    { culture: "es-AR", count: 1, text: "Te queda 1 consulta hoy." },
    { culture: "es-AR", count: 2, text: "Te quedan 2 consultas hoy." },
    { culture: "en-US", count: 1, text: "You have 1 query left today." },
    { culture: "en-US", count: 2, text: "You have 2 queries left today." },
  ])("$culture pluraliza el saldo $count con el número formateado", async ({ culture, count, text }) => {
    setup({ ...state, remainingMessages: count });
    await screen.findByRole("textbox", { name: "Tu consulta" });
    await act(async () => { await changeCulture(culture); });
    expect(await screen.findByText((_, element) => element?.tagName === "P" && element.textContent === text)).toBeVisible();
  });
  it("V7F: las consultas rápidas tienen nombre e icono, sin ofrecer las de otro acceso", async () => {
    setup({ ...state, quickQueries: [...state.quickQueries, { key: "today_security", labelKey: "unknown" }] }, true);
    const action = await screen.findByRole("button", { name: "Usuarios activos" });
    expect(action.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(screen.queryByRole("button", { name: "Seguridad de hoy" })).not.toBeInTheDocument();
  });
  it("el saldo de bienvenida queda debajo del saludo y antes de consultas fijas", async () => {
    setup({ ...state, remainingMessages: 1 });
    const remaining = await screen.findByText((_, element) => element?.tagName === "P" && element.textContent === "Te queda 1 consulta hoy.");
    const quick = screen.getByRole("button", { name: "Usuarios activos" });
    expect(remaining.compareDocumentPosition(quick) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
  it("un detalle 404 vuelve a bienvenida, avisa y relee historial sin dejar Inicio atrapado", async () => {
    const app = setup();
    app.changeDetail(detail());
    await act(async () => { await app.queryClient.invalidateQueries({ queryKey: ["assistant", "business", "org", "user", "conversations"] }); });
    await app.user.click(await screen.findByRole("button", { name: "Mi consulta" }));
    await waitFor(() => expect(screen.getByRole("textbox", { name: "Tu consulta" })).toBeEnabled());
    server.use(http.get("/api/organization/assistant/conversations/chat", () => HttpResponse.json({ code: "Assistant.Conversation.NotFound", detail: "No encontramos esa conversación." }, { status: 404 })),
      http.get("/api/organization/assistant/conversations", () => HttpResponse.json({ items: [], hasMore: false })));
    await act(async () => { await app.queryClient.invalidateQueries({ queryKey: ["assistant", "business", "org", "user", "detail", "chat"] }); });
    expect(await screen.findByRole("heading", { name: "¿Qué querés consultar?" })).toBeVisible();
    expect(await screen.findByText("No encontramos esa conversación.")).toBeVisible();
    await waitFor(() => expect(screen.queryByRole("button", { name: "Mi consulta" })).not.toBeInTheDocument());
    expect(screen.queryByRole("heading", { name: "No encontramos esta página" })).not.toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Tu consulta" })).toBeEnabled();
  });
  it.each([
    { code: "Assistant.Provider.ContextTooLarge", text: "La conversación o los adjuntos son demasiado grandes. Empezá una nueva.", retry: false },
    { code: "Assistant.Provider.Unavailable", text: "El asistente no responde ahora.", retry: true },
    // 0064 §7: un 5xx o una respuesta cortada pudieron llegar al proveedor. Se avisa el posible consumo y se puede volver a
    // probar, con un turno nuevo, como después de recargar.
    { code: "Assistant.Provider.Uncertain", text: "El pedido pudo llegar al proveedor, pero no hay una respuesta confirmada. Revisá el posible consumo antes de volver a probar.", retry: true },
    { code: "Unknown.PrivateProviderFailure", text: "Algo salió mal. Probá de nuevo en un rato.", retry: false },
  ])("el error SSE $code tiene un solo texto seguro y Retry sólo si corresponde", async ({ code, text, retry }) => {
    const app = setup();
    server.use(http.post("/api/organization/assistant/conversations/chat/messages", () => {
      const failed = message("a", "assistant", "", "Failed");
      app.changeDetail({ ...detail(), conversation: { ...detail().conversation, version: 2 }, messages: { items: [message("u", "user", "Consulta"), failed], hasMore: false } });
      const event = { turnId: "turn", code, traceId: "private-report", status: "Failed" };
      return new HttpResponse(`event: start\ndata: ${JSON.stringify({ turnId: "turn", userMessageId: "u", assistantMessageId: "a", conversationVersion: 2 })}\n\nevent: error\ndata: ${JSON.stringify(event)}\n\n`, { headers: { "Content-Type": "text/event-stream" } });
    }));
    await app.user.type(await screen.findByRole("textbox", { name: "Tu consulta" }), "Consulta");
    await app.user.click(screen.getByRole("button", { name: "Enviar" }));
    await screen.findByText(text);
    await waitFor(() => expect(screen.getByRole("textbox", { name: "Tu consulta" })).toBeEnabled());
    const assistant = within(screen.getByRole("region", { name: "Asistente" }));
    expect(assistant.getAllByText(text)).toHaveLength(1);
    expect(assistant.queryByRole("button", { name: "Reintentar" }) !== null).toBe(retry);
    if (retry) expect(assistant.getByRole("button", { name: "Reintentar" }).closest("[role=alert]")).toBe(assistant.getByText(text).closest("[role=alert]"));
    expect(assistant.queryByText("private-report")).not.toBeInTheDocument();
    expect(assistant.queryByText(code)).not.toBeInTheDocument();
    if (code !== "Assistant.Provider.Unavailable") expect(assistant.queryByText("El asistente no responde ahora.")).not.toBeInTheDocument();
  });
  // 0064 §7: cada falla del proveedor con el texto del back. Lo que arregla quien paga (la clave rechazada o ilegible, el cupo
  // de su cuenta y el proveedor desconocido) se dice como es solo a quien puede configurar el asistente (`canConfigure`); los
  // demás ven que no está disponible. Con la clave de la plataforma el back ya manda `PlatformUnavailable`. Sin Reintentar.
  const forNow = { es: "El asistente no está disponible por ahora.", en: "The assistant isn't available for now." };
  it.each([
    { code: "Assistant.Provider.CredentialRejected", fixer: "El proveedor rechazó la clave. Reemplazala.", other: forNow.es },
    { code: "Assistant.Provider.Limited", fixer: "La cuenta del proveedor llegó a su cupo. Revisá su facturación.", other: forNow.es },
    { code: "Assistant.Provider.KeyUnreadable", fixer: "No pudimos leer la clave guardada: reemplazala.", other: forNow.es },
    { code: "Assistant.Provider.UnsupportedProvider", fixer: "La conexión está pausada: el proveedor guardado no está disponible en esta versión. Guardá la configuración para descartarlo.", other: forNow.es },
    { code: "Assistant.Provider.ModelRejected", fixer: "El proveedor no aceptó el modelo, el archivo o el pedido.", other: "El proveedor no aceptó el modelo, el archivo o el pedido." },
    { code: "Assistant.Provider.Rejected", fixer: "El proveedor rechazó el pedido.", other: "El proveedor rechazó el pedido." },
    { code: "Assistant.Provider.PlatformUnavailable", fixer: forNow.es, other: forNow.es },
    // Le sacaron el permiso mientras contestaba: lo que faltaba no llega y la conversación sigue.
    { code: "Assistant.Turn.AccessRevoked", fixer: "Ya no tenés permiso para ver eso.", other: "Ya no tenés permiso para ver eso." },
  ].flatMap((row) => [true, false].map((canConfigure) => ({ code: row.code, canConfigure, text: canConfigure ? row.fixer : row.other }))))("la falla $code, con canConfigure $canConfigure, dice su texto sin Reintentar", async ({ code, canConfigure, text }) => {
    const app = setup({ ...state, canConfigure });
    failTurn(app, code);
    await app.user.type(await screen.findByRole("textbox", { name: "Tu consulta" }), "Consulta");
    await app.user.click(screen.getByRole("button", { name: "Enviar" }));
    const assistant = within(screen.getByRole("region", { name: "Asistente" }));
    expect(await assistant.findByText(text)).toBeVisible();
    expect(assistant.getAllByText(text)).toHaveLength(1);
    expect(assistant.queryByRole("button", { name: "Reintentar" })).not.toBeInTheDocument();
    expect(assistant.queryByText("Algo salió mal. Probá de nuevo en un rato.")).not.toBeInTheDocument();
    expect(assistant.queryByText(code)).not.toBeInTheDocument();
  });
  it.each([
    { canConfigure: true, start: true, text: "The provider rejected the key. Replace it." },
    { canConfigure: false, start: true, text: forNow.en },
    // Una falla antes del inicio del turno va debajo de la caja, con el mismo reparto.
    { canConfigure: true, start: false, text: "The provider rejected the key. Replace it." },
    { canConfigure: false, start: false, text: forNow.en },
  ])("en inglés, la clave rechazada con canConfigure $canConfigure y start $start", async ({ canConfigure, start, text }) => {
    const app = setup({ ...state, canConfigure });
    await act(async () => { await changeCulture("en-US"); });
    failTurn(app, "Assistant.Provider.CredentialRejected", start);
    await app.user.type(await screen.findByRole("textbox", { name: "Your query" }), "Query");
    await app.user.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByText(text)).toBeVisible();
    expect(screen.getAllByText(text)).toHaveLength(1);
  });
  it("el 429 mensual muestra el tope sin el aviso global de muchos pedidos", async () => {
    const app = setup();
    app.rerenderAssistant({ ...props, organizationName: "Gamma S.R.L." });
    server.use(http.post("/api/organization/assistant/conversations/chat/messages", () => HttpResponse.json({ code: "Assistant.Limit.MonthlyReached", detail: "Llegaste al tope del mes." }, { status: 429 })));
    await app.user.type(await screen.findByRole("textbox", { name: "Tu consulta" }), "Consulta");
    await app.user.click(screen.getByRole("button", { name: "Enviar" }));
    await screen.findByText("Gamma S.R.L. llegó al tope del mes del asistente.");
    expect(screen.queryByText("Hiciste muchos pedidos seguidos. Probá de nuevo en unos segundos.")).not.toBeInTheDocument();
  });
  it.each([false, true])("LimitReached publicado bloquea el envío libre y conserva consultas fijas (teléfono %s)", async (phone) => {
    // La fracción contradice deliberadamente al estado: sólo decide el estado publicado, sin cálculo en Front.
    const app = setup({ ...state, monthlyBudgetProgress: { fraction: 0.1, status: "LimitReached" } }, phone);
    app.rerenderAssistant({ ...props, organizationName: "Gamma S.R.L." });
    expect(await screen.findByText("Gamma S.R.L. llegó al tope del mes del asistente.")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Enviar" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Usuarios activos" })).toBeEnabled();
    expect(app.created()).toBe(0); expect(app.requests).toHaveLength(0);
  });
  it.each(["WithinLimit", "NearLimit"] as const)("%s no deriva un bloqueo de la fracción ni agrega un aviso", async (status) => {
    setup({ ...state, monthlyBudgetProgress: { fraction: 1.2, status } });
    await screen.findByRole("textbox", { name: "Tu consulta" });
    expect(screen.getByRole("button", { name: "Enviar" })).toBeEnabled();
    expect(screen.queryByText(/llegó al tope del mes/)).not.toBeInTheDocument();
  });
  it("Sin configurar conserva precedencia sobre el tope mensual publicado", async () => {
    setup({ ...state, configured: false, monthlyBudgetProgress: { fraction: 1, status: "LimitReached" } });
    expect(await screen.findByRole("heading", { name: "El asistente todavía no está configurado" })).toBeVisible();
    expect(screen.queryByText(/llegó al tope del mes/)).not.toBeInTheDocument();
  });
  it.each(["send", "stop"] as const)("el 5xx de %s se muestra una sola vez en el asistente", async (action) => {
    const app = setup();
    if (action === "stop") {
      app.changeDetail({ ...detail(), activeTurnId: "turn", messages: { items: [message("u", "user", "Consulta"), message("a", "assistant", "Parcial", "Generating")], hasMore: false } });
      server.use(http.post("/api/organization/assistant/conversations/chat/turns/turn/stop", () => HttpResponse.json({ code: "Assistant.Turn.StopFailed", traceId: "report" }, { status: 500 })));
      await app.user.click(await screen.findByRole("button", { name: "Mi consulta" }));
      await app.user.click(await screen.findByRole("button", { name: "Detener" }));
    } else {
      server.use(http.post("/api/organization/assistant/conversations/chat/messages", () => HttpResponse.json({ code: "Assistant.Provider.Unavailable", traceId: "report" }, { status: 503 })));
      await app.user.type(await screen.findByRole("textbox", { name: "Tu consulta" }), "Consulta");
      await app.user.click(screen.getByRole("button", { name: "Enviar" }));
    }
    await waitFor(() => expect(app.queryClient.getMutationCache().getAll().some((mutation) => mutation.state.status === "error")).toBe(true));
    expect(screen.getAllByText("Algo salió mal. Probá de nuevo en un rato.")).toHaveLength(1);
  });
  it("un rechazo antes de la admisión conserva texto y adjunto subido para corregir sin volver a subir", async () => {
    const nativeForm = await new Request("http://localhost/form", { method: "POST", headers: { "content-type": "multipart/form-data; boundary=test" }, body: "--test--\r\n" }).formData();
    vi.stubGlobal("FormData", nativeForm.constructor); vi.stubGlobal("File", FetchFile);
    const app = setup();
    let uploads = 0;
    const bodies: SendAssistantMessageRequest[] = [];
    const keys: Array<string | null> = [];
    server.use(http.post("/api/organization/assistant/conversations/chat/attachments", () => { uploads++; return HttpResponse.json({ id: "upload", fileName: "uno.pdf", mediaType: "application/pdf", byteLength: 3, version: 9 } satisfies AssistantAttachmentSummaryResponse); }),
      http.post("/api/organization/assistant/conversations/chat/messages", async ({ request }) => {
        const body = await request.json() as SendAssistantMessageRequest; bodies.push(body); keys.push(request.headers.get("Idempotency-Key"));
        if (bodies.length === 1) return HttpResponse.json({ code: "Assistant.Provider.ContextTooLarge", detail: "La consulta es demasiado larga." }, { status: 400 });
        const response = message("a", "assistant", "Corregida");
        app.changeDetail({ ...detail(), conversation: { ...detail().conversation, version: 2 }, messages: { items: [message("u", "user", body.text ?? ""), response], hasMore: false } });
        return HttpResponse.json({ turnId: "turn", message: response, conversationVersion: 2, usage: { inputTokens: 1, outputTokens: 1, cacheReadTokens: 0, cacheWriteTokens: 0, cost: { amount: 0, currency: "USD" }, remainingMessages: 39 } } satisfies AssistantTurnResultResponse);
      }));
    await screen.findByRole("textbox", { name: "Tu consulta" });
    await app.user.upload(screen.getByLabelText("Adjuntar imágenes o PDF", { selector: "input" }), new File(["pdf"], "uno.pdf", { type: "application/pdf" }));
    await app.user.type(screen.getByRole("textbox", { name: "Tu consulta" }), "Consulta original");
    await app.user.click(screen.getByRole("button", { name: "Enviar" }));
    await screen.findByText("La consulta es demasiado larga.");
    const input = screen.getByRole("textbox", { name: "Tu consulta" });
    await waitFor(() => expect(input).toHaveValue("Consulta original"));
    expect(screen.getByRole("button", { name: "Quitar uno.pdf" })).toBeVisible();
    expect(Object.values(app.queryClient.getQueryData<Record<string, AssistantAttachmentSummaryResponse>>(["assistant", "business", "org", "user", "pendingAttachments", "chat"]) ?? {})).toEqual([expect.objectContaining({ id: "upload" })]);
    await app.user.clear(input); await app.user.type(input, "Consulta corregida");
    await app.user.click(screen.getByRole("button", { name: "Enviar" }));
    await screen.findByText("Corregida");
    expect(uploads).toBe(1);
    expect(app.created()).toBe(1);
    expect(bodies).toEqual([{ text: "Consulta original", attachmentIds: ["upload"], conversationVersion: 1 }, { text: "Consulta corregida", attachmentIds: ["upload"], conversationVersion: 1 }]);
    expect(new Set(keys).size).toBe(2);
    expect(input).toHaveValue("");
  });
  it("el runtime conserva el borrador cuando falla preparar la conversación", async () => {
    const app = setup();
    let attempts = 0;
    server.use(http.post("/api/organization/assistant/conversations", () => { attempts++; return HttpResponse.json({ code: "General.ValidationError", detail: "No se pudo preparar la consulta." }, { status: 400 }); }));
    const input = await screen.findByRole("textbox", { name: "Tu consulta" });
    await app.user.type(input, "Borrador privado");
    await app.user.click(screen.getByRole("button", { name: "Enviar" }));
    await screen.findByText("No se pudo preparar la consulta.");
    await waitFor(() => expect(input).toHaveValue("Borrador privado"));
    expect(attempts).toBe(1);
    expect(app.requests).toEqual([]);
  });
  it("Copiar y valorar usan el SDK con el texto y la versión durables", async () => {
    const app = setup();
    const copy = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    const ratings: { rating: string | null; version: number }[] = [];
    server.use(http.put("/api/organization/assistant/conversations/chat/messages/a/feedback", async ({ request }) => {
      const body = await request.json() as { rating: string | null; version: number };
      ratings.push(body);
      app.changeDetail({ ...detail(), conversation: { ...detail().conversation, version: 2 }, messages: { items: [message("u", "user", "Consulta"), { ...message("a", "assistant", "Respuesta **real**"), rating: body.rating as AssistantMessageResponse["rating"], version: body.version + 1 }], hasMore: false } });
      return HttpResponse.json({ version: body.version + 1 });
    }));
    await app.user.type(await screen.findByRole("textbox", { name: "Tu consulta" }), "Consulta");
    await app.user.click(screen.getByRole("button", { name: "Enviar" }));
    await screen.findByText("real", { selector: "strong" });
    await app.user.click(screen.getByRole("button", { name: "Copiar" }));
    await waitFor(() => expect(copy).toHaveBeenCalledExactlyOnceWith("Respuesta **real**"));
    const positive = screen.getByRole("button", { name: "Me sirvió" });
    await app.user.click(positive);
    await waitFor(() => expect(positive).toHaveAttribute("aria-pressed", "true"));
    await app.user.click(positive);
    await waitFor(() => expect(positive).toHaveAttribute("aria-pressed", "false"));
    expect(ratings).toEqual([{ rating: "up", version: 1 }, { rating: null, version: 2 }]);
  });
  it("Enter envía una sola consulta por el runtime oficial con la versión leída", async () => {
    const app = setup();
    const input = await screen.findByRole("textbox", { name: "Tu consulta" });
    await app.user.type(input, "Consulta por teclado");
    await app.user.keyboard("{Enter}");
    await waitFor(() => expect(app.requests).toHaveLength(1));
    expect(app.requests[0]).toMatchObject({ text: "Consulta por teclado", attachmentIds: [], conversationVersion: 1 });
    expect(await screen.findByText("real")).toBeVisible();
  });
  it("crea, relee y entrega exactamente una primera consulta al runtime real", async () => {
    const app = setup();
    await app.user.type(await screen.findByRole("textbox", { name: "Tu consulta" }), "Cuántos usuarios hay");
    await app.user.click(screen.getByRole("button", { name: "Enviar" }));
    await screen.findByText("real", { selector: "strong" });
    expect(app.created()).toBe(1);
    expect(app.requests).toEqual([{ text: "Cuántos usuarios hay", attachmentIds: [], conversationVersion: 1 }]);
    expect(await axe(app.container)).toHaveNoViolations();
  });
  it("crear la conversación o empezar otra no corta la lectura en curso de Estado ni del historial", async () => {
    const app = setup();
    const input = await screen.findByRole("textbox", { name: "Tu consulta" });
    let held = deferred<void>();
    server.use(http.get("/api/organization/assistant", async () => { await held.promise; return HttpResponse.json(state); }),
      http.get("/api/organization/assistant/conversations", async ({ request }) => { await held.promise;
        return HttpResponse.json({ items: new URL(request.url).searchParams.get("saved") === "false" ? [detail().conversation] : [], hasMore: false }); }));
    const reread = () => act(() => { void app.queryClient.invalidateQueries({ queryKey: ["assistant"] }); });
    reread();
    await app.user.type(input, "Consulta");
    await app.user.click(screen.getByRole("button", { name: "Enviar" }));
    await screen.findByText("real", { selector: "strong" });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    held.resolve();
    expect(await screen.findByRole("button", { name: "Mi consulta" })).toBeVisible();
    held = deferred<void>();
    reread();
    await waitFor(() => expect(app.queryClient.isFetching({ queryKey: ["assistant", "business", "org", "user", "conversations"] })).toBe(2));
    await app.user.click(screen.getByRole("button", { name: "Nueva conversación" }));
    held.resolve();
    await waitFor(() => expect(app.queryClient.isFetching()).toBe(0));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Mi consulta" })).toBeVisible();
  });
  it("la primera propuesta espera su tarjeta en su lugar, sin esconder la conversación ni dejar un error", async () => {
    const code = deferred<{ default: () => ReactNode }>();
    vi.spyOn(modules, "useModuleAssistantProposal").mockReturnValue({ allowAuthoring: true, Content: lazy(() => code.promise) });
    const app = setup(state, false, undefined, (view) => <StrictMode><Suspense fallback={<p>{"Todo tapado"}</p>}>{view}</Suspense></StrictMode>);
    const read = deferred<void>();
    server.use(http.post("/api/organization/assistant/conversations/chat/messages", () => {
      const answer = message("a", "assistant", "Te preparé la propuesta.");
      const proposed = { ...answer, proposal: { id: "p", turnId: "turn", state: "new", kind: "form", content: {} } } as AssistantMessageResponse;
      app.changeDetail({ ...detail(), conversation: { ...detail().conversation, version: 2 }, messages: { items: [message("u", "user", "Armá un formulario"), proposed], hasMore: false } });
      // El envío termina al releer Estado: ahí llega la tarjeta.
      server.use(http.get("/api/organization/assistant", async () => { await read.promise; return HttpResponse.json(state); }));
      return HttpResponse.json({ turnId: "turn", message: answer, conversationVersion: 2, usage: { inputTokens: 1, outputTokens: 1, cacheReadTokens: 0, cacheWriteTokens: 0, cost: { amount: 0, currency: "USD" }, remainingMessages: 39 } });
    }));
    await app.user.type(await screen.findByRole("textbox", { name: "Tu consulta" }), "Armá un formulario");
    await app.user.click(screen.getByRole("button", { name: "Enviar" }));
    expect(await screen.findByText("Te preparé la propuesta.")).toBeVisible();
    await waitFor(() => expect(app.queryClient.isFetching({ queryKey: ["assistant", "business", "org", "user", "state"] })).toBe(1));
    expect(screen.queryByText("Todo tapado")).not.toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Tu consulta" })).toBeVisible();
    await act(async () => { code.resolve({ default: () => <p>{"Tarjeta de la propuesta"}</p> }); await code.promise; });
    expect(await screen.findByText("Tarjeta de la propuesta")).toBeVisible();
    read.resolve();
    await waitFor(() => expect(app.queryClient.isFetching()).toBe(0));
    expect(screen.queryByText("Algo salió mal. Probá de nuevo en un rato.")).not.toBeInTheDocument();
  });
  it("persiste Entendido antes de habilitar consulta o atajos", async () => {
    const app = setup({ ...state, noticeAccepted: false });
    let noticeBody: unknown;
    let historyReads = 0;
    server.use(http.get("/api/organization/assistant/conversations", () => { historyReads++; return HttpResponse.json({ items: [], hasMore: false }); }));
    server.use(http.post("/api/organization/assistant/notice", async ({ request }) => { noticeBody = await request.json(); app.changeState(state); return new HttpResponse(null, { status: 204 }); }));
    const dialog = await screen.findByRole("dialog");
    expect(screen.getByRole("button", { name: "Usuarios activos", hidden: true })).toBeDisabled();
    const unavailableSend = screen.getByRole("button", { name: "Enviar", hidden: true });
    expect(unavailableSend).toBeDisabled();
    expect(within(unavailableSend).queryByText("Guardando…")).not.toBeInTheDocument();
    expect(historyReads).toBe(0);
    await app.user.click(within(dialog).getByRole("button", { name: "Entendido" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(noticeBody).toEqual({ noticeVersion: "v1" });
    expect(screen.getByRole("button", { name: "Usuarios activos" })).toBeEnabled();
    await waitFor(() => expect(historyReads).toBe(2));
  });
  it("un módulo apagado no pide HTTP ni muestra datos y clear vacía el DOM", async () => {
    const app = setup();
    await screen.findByRole("textbox", { name: "Tu consulta" });
    await app.user.type(screen.getByRole("textbox", { name: "Tu consulta" }), "Privado");
    act(() => app.queryClient.clear());
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    app.rerenderAssistant({ ...props, enabled: false });
    expect(screen.queryByText("Privado")).not.toBeInTheDocument();
  });
  it("topes mantienen historial y consultas fijas; Ver uso requiere permiso independiente", async () => {
    const app = setup({ ...state, remainingMessages: 0 });
    await screen.findByRole("button", { name: "Usuarios activos" });
    expect(screen.getByRole("button", { name: "Usuarios activos" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: "Enviar" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Nueva conversación" })).toBeEnabled();
    expect(await axe(app.container)).toHaveNoViolations();
  });
  it("canConfigure es el único permiso para la acción Sin configurar", async () => {
    const configure = vi.fn();
    const app = setup({ ...state, configured: false, canConfigure: false });
    app.rerenderAssistant({ ...props, onConfigure: configure });
    await screen.findByRole("heading", { name: "El asistente todavía no está configurado" });
    expect(screen.queryByRole("button", { name: "Revisar configuración" })).not.toBeInTheDocument();
    expect(await screen.findByText("Todavía no hay conversaciones")).toBeVisible();
  });
  it("el historial del teléfono abre una hoja accesible por teclado", async () => {
    const app = setup(state, true);
    await screen.findByRole("textbox", { name: "Tu consulta" });
    screen.getByRole("button", { name: "Conversaciones" }).focus();
    await app.user.keyboard("{Enter}");
    expect(await screen.findByRole("dialog", { name: "Conversaciones" })).toBeInTheDocument();
    expect(await axe(document.body)).toHaveNoViolations();
    await app.user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("el teléfono reemplaza Historial por Acciones y Renombrar, con un solo diálogo", async () => {
    const app = setup(state, true);
    app.changeDetail(detail());
    await screen.findByRole("textbox", { name: "Tu consulta" });
    await app.user.click(screen.getByRole("button", { name: "Conversaciones" }));
    await app.user.click(await screen.findByRole("button", { name: "Acciones de Mi consulta" }));
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    await app.user.click(screen.getByRole("menuitem", { name: "Renombrar: Mi consulta" }));
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    expect(screen.getByRole("dialog", { name: "Renombrar la conversación" })).toBeInTheDocument();
    expect(await axe(document.body)).toHaveNoViolations();
    await app.user.click(screen.getByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Conversaciones" })).toHaveFocus());
  });

  // M-Asistente-Org, -Personal y -Plat (.as-tcuerpo y .as-tpie): en el teléfono, el hilo se desplaza solo y la caja de
  // escribir queda abajo, afuera del hilo. Cada caja entre la pantalla y el hilo se deja achicar (min-h-0): si una creciera
  // con los mensajes, se desplazaría el `main` del marco, la caja quedaría fuera de la vista y el SDK no bajaría al último.
  it("en el teléfono, el hilo se desplaza adentro y la caja de escribir queda abajo", async () => {
    const app = setup(state, true);
    app.changeDetail({ ...detail(), messages: { items: [message("u", "user", "Cuántos usuarios hay"), message("a", "assistant", "Hay 12")], hasMore: false } });
    await screen.findByRole("textbox", { name: "Tu consulta" });
    await app.user.click(screen.getByRole("button", { name: "Conversaciones" }));
    await app.user.click(await screen.findByRole("button", { name: "Mi consulta" }));
    const viewport = (await screen.findByRole("group", { name: "Asistente" })).firstElementChild!;
    expect(await within(viewport as HTMLElement).findByText("Hay 12")).toBeVisible();

    const page = screen.getByRole("heading", { level: 1, name: "Asistente" }).closest("header")!.parentElement!;
    expect(viewport).toHaveClass("overflow-auto");
    expect(viewport).not.toContainElement(screen.getByRole("textbox", { name: "Tu consulta" }));
    for (let box = viewport; box !== page; box = box.parentElement!) expect(box).toHaveClass("min-h-0");
    expect(page).toHaveClass("min-h-0", "flex-1");
    expect(page).not.toHaveClass("min-h-full");
  });

  it("crear tarde después de Nueva conversación no envía ni vuelve a seleccionar", async () => {
    const app = setup();
    let release!: () => void;
    let requested = false;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    server.use(http.post("/api/organization/assistant/conversations", async () => { requested = true; await gate; return HttpResponse.json(detail().conversation); }));
    await app.user.type(await screen.findByRole("textbox", { name: "Tu consulta" }), "Privado anterior");
    await app.user.click(screen.getByRole("button", { name: "Enviar" }));
    await waitFor(() => expect(requested).toBe(true));
    const sending = screen.getByRole("button", { name: "Guardando…" });
    expect(sending).toBeDisabled();
    // Un botón de ícono cambia su dibujo por el aro y conserva su nombre (base de la 12).
    expect(sending.querySelector("[data-slot='button-ring']")).not.toBeNull();
    await app.user.click(screen.getByRole("button", { name: "Nueva conversación" }));
    await act(async () => { release(); await gate; });
    expect(app.requests).toEqual([]);
    expect(screen.getByRole("textbox", { name: "Tu consulta" })).toHaveValue("");
    expect(app.queryClient.getQueryData(["assistant", "business", "org", "user", "detail", "chat", {}])).toBeUndefined();
  });

  it("consulta fija con tope relee la ficha completa y muestra el resultado del servidor", async () => {
    const app = setup({ ...state, remainingMessages: 0 });
    const complete = { ...detail(), messages: { items: [message("u", "user", "Usuarios activos"), message("a", "assistant", "Todavía no hay usuarios.")], hasMore: false } };
    server.use(http.post("/api/organization/assistant/quick/active_users", () => {
      app.changeDetail(complete);
      const result: AssistantQuickResponse = { conversation: complete.conversation, messages: complete.messages.items, result: { text: "Todavía no hay usuarios.", links: [], data: { people: [], totalCount: 0, hasMore: false } } };
      return HttpResponse.json(result);
    }));
    await app.user.click(await screen.findByRole("button", { name: "Usuarios activos" }));
    await screen.findByText("Todavía no hay usuarios.");
    expect(app.queryClient.getQueryData(["assistant", "business", "org", "user", "detail", "chat", {}])).toEqual(complete);
    expect(app.requests).toEqual([]);
  });

  // P2 (E9, Asistente-Org «Demasiadas consultas seguidas»): mandar es un ícono, así que la cuenta va en el aviso, arriba de
  // la caja; lo escrito queda y mandar espera. Nada se repite solo.
  it("una consulta que choca con un límite avisa con la cuenta y deja mandar a mano cuando termina", async () => {
    const app = setup();
    let calls = 0;
    server.use(http.post("/api/organization/assistant/quick/active_users", () => { calls++; return HttpResponse.json({ code: "Security.RateLimit.Exceeded", detail: "texto del back", retryAfter: 41 }, { status: 429, headers: { "Retry-After": "41" } }); }));
    await app.user.click(await screen.findByRole("button", { name: "Usuarios activos" }));
    expect(await screen.findByText("Hiciste muchas consultas seguidas. Probá de nuevo en 0:41.")).toBeVisible();
    await app.user.type(screen.getByRole("textbox", { name: "Tu consulta" }), "¿Quiénes entraron esta semana?");
    expect(screen.getByRole("textbox", { name: "Tu consulta" })).toHaveValue("¿Quiénes entraron esta semana?");
    expect(screen.getByRole("button", { name: "Enviar" })).toBeDisabled();
    expect(calls).toBe(1);
    // Solo la banda: sin el aviso flotante global, que en el teléfono tapa la caja (P2, Asistente-Org).
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 50)); });
    expect(screen.queryByText("Hiciste muchos pedidos seguidos. Probá de nuevo en unos segundos.")).not.toBeInTheDocument();
  });

  it("sube cada archivo por separado y usa versiones de conversación releídas", async () => {
    const nativeForm = await new Request("http://localhost/form", { method: "POST", headers: { "content-type": "multipart/form-data; boundary=test" }, body: "--test--\r\n" }).formData();
    vi.stubGlobal("FormData", nativeForm.constructor);
    vi.stubGlobal("File", FetchFile);
    const app = setup();
    const versions: string[] = [];
    const keys: Array<string | null> = [];
    let version = 1;
    server.use(http.get("/api/organization/assistant/conversations/chat", () => HttpResponse.json({ ...detail(), conversation: { ...detail().conversation, version } })),
      http.post("/api/organization/assistant/conversations/chat/attachments", async ({ request }) => {
        const body = await request.formData(); versions.push(String(body.get("conversationVersion"))); keys.push(request.headers.get("Idempotency-Key"));
        expect(body.getAll("file")).toHaveLength(1);
        version += 3;
        const attachment: AssistantAttachmentSummaryResponse = { id: `attachment-${version}`, fileName: "archivo.pdf", mediaType: "application/pdf", byteLength: 3, version: 999 };
        return HttpResponse.json(attachment);
      }));
    await screen.findByRole("textbox", { name: "Tu consulta" });
    const input = screen.getByLabelText("Adjuntar imágenes o PDF", { selector: "input" });
    await app.user.upload(input, [new File(["pdf"], "uno.pdf", { type: "application/pdf" }), new File(["pdf"], "dos.pdf", { type: "application/pdf" })]);
    await app.user.type(screen.getByRole("textbox", { name: "Tu consulta" }), "Leé los archivos");
    await app.user.click(screen.getByRole("button", { name: "Enviar" }));
    await waitFor(() => expect(app.requests).toHaveLength(1));
    expect(versions).toEqual(["1", "4"]);
    expect(new Set(keys).size).toBe(2);
    expect(app.requests[0]).toEqual({ text: "Leé los archivos", attachmentIds: ["attachment-4", "attachment-7"], conversationVersion: 7 });
    expect(screen.queryByRole("button", { name: "Quitar uno.pdf" })).not.toBeInTheDocument();
  });

  it("limita adjuntos temprano y revoca la vista previa al quitar y al limpiar Query", async () => {
    const app = setup();
    await screen.findByRole("textbox", { name: "Tu consulta" });
    const input = screen.getByLabelText("Adjuntar imágenes o PDF", { selector: "input" });
    const file = new File(["image"], "foto.png", { type: "image/png" });
    await app.user.upload(input, file);
    expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
    await app.user.click(screen.getByRole("button", { name: "Quitar foto.png" }));
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:private");
    await app.user.upload(input, file);
    act(() => app.queryClient.clear());
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(2);
    expect(screen.queryByAltText("foto.png")).not.toBeInTheDocument();
  });

  it("retiene el PDF excesivo, impide toda escritura y permite enviar el PNG al quitarlo", async () => {
    const nativeForm = await new Request("http://localhost/form", { method: "POST", headers: { "content-type": "multipart/form-data; boundary=test" }, body: "--test--\r\n" }).formData();
    vi.stubGlobal("FormData", nativeForm.constructor);
    vi.stubGlobal("File", FetchFile);
    const app = setup();
    const uploads: { name: string; size: number; version: string; key: string | null }[] = [];
    let version = 1;
    server.use(http.get("/api/organization/assistant/conversations/chat", () => HttpResponse.json({ ...detail(), conversation: { ...detail().conversation, version } })),
      http.post("/api/organization/assistant/conversations/chat/attachments", async ({ request }) => {
        const body = await request.formData();
        const file = body.get("file") as File;
        uploads.push({ name: file.name, size: file.size, version: String(body.get("conversationVersion")), key: request.headers.get("Idempotency-Key") });
        version = 4;
        expect(file.type).toBe("image/png");
        const attachment: AssistantAttachmentSummaryResponse = { id: "png", fileName: file.name, mediaType: "image/png", byteLength: file.size, version: 999 };
        return HttpResponse.json(attachment);
      }));
    await screen.findByRole("textbox", { name: "Tu consulta" });
    const input = screen.getByLabelText("Adjuntar imágenes o PDF", { selector: "input" });
    const png = new File(["png"], "captura.png", { type: "image/png" });
    const pdf = new File([new Uint8Array(10 * 1024 * 1024 + 1)], "planilla.pdf", { type: "application/pdf" });
    await app.user.upload(input, [png, pdf]);
    const removePdf = screen.getByRole("button", { name: "Quitar planilla.pdf" });
    expect(screen.getByRole("button", { name: "Quitar captura.png" })).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("planilla.pdf pesa más de 10,5 MB.");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(removePdf.closest("li")).toHaveAccessibleDescription("planilla.pdf pesa más de 10,5 MB.");
    expect(screen.getByRole("button", { name: "Enviar" })).toBeEnabled();
    expect(await axe(app.container)).toHaveNoViolations();
    await app.user.type(screen.getByRole("textbox", { name: "Tu consulta" }), "Leé la captura");
    expect(screen.getByRole("button", { name: "Enviar" })).toBeEnabled();
    await app.user.click(screen.getByRole("button", { name: "Enviar" }));
    expect(app.created()).toBe(0);
    expect(uploads).toEqual([]);
    expect(app.requests).toEqual([]);
    await app.user.upload(input, new File(["pdf"], "otra.pdf", { type: "application/pdf" }));
    expect(screen.getByRole("alert")).toHaveTextContent("planilla.pdf pesa más de 10,5 MB.");
    await app.user.click(screen.getByRole("button", { name: "Quitar otra.pdf" }));
    await app.user.click(removePdf);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(input).not.toHaveAttribute("aria-invalid", "true");
    await app.user.click(screen.getByRole("button", { name: "Enviar" }));
    await waitFor(() => expect(app.requests).toHaveLength(1));
    expect(app.created()).toBe(1);
    expect(uploads).toEqual([{ name: "captura.png", size: 3, version: "1", key: expect.any(String) }]);
    expect(app.requests[0]).toEqual({ text: "Leé la captura", attachmentIds: ["png"], conversationVersion: 4 });
  });

  it("acepta exactamente 10 MiB, conserva el máximo de cinco y limpia inválidos al cambiar de conversación", async () => {
    const app = setup();
    await screen.findByRole("textbox", { name: "Tu consulta" });
    const input = screen.getByLabelText("Adjuntar imágenes o PDF", { selector: "input" });
    await app.user.upload(input, new File([new Uint8Array(10 * 1024 * 1024)], "limite.pdf", { type: "application/pdf" }));
    expect(screen.getByRole("button", { name: "Quitar limite.pdf" })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await app.user.upload(input, Array.from({ length: 4 }, (_, i) => new File(["pdf"], `${i}.pdf`, { type: "application/pdf" })));
    await app.user.upload(input, new File([new Uint8Array(10 * 1024 * 1024 + 1)], "sexto.pdf", { type: "application/pdf" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Podés adjuntar hasta 5 archivos.");
    expect(screen.queryByRole("button", { name: "Quitar sexto.pdf" })).not.toBeInTheDocument();
    await app.user.click(screen.getByRole("button", { name: "Nueva conversación" }));
    await app.user.upload(screen.getByLabelText("Adjuntar imágenes o PDF", { selector: "input" }), [new File(["png"], "privada.png", { type: "image/png" }), new File([new Uint8Array(10 * 1024 * 1024 + 1)], "privado.pdf", { type: "application/pdf" })]);
    expect(screen.getByRole("alert")).toHaveTextContent("privado.pdf");
    await app.user.upload(screen.getByLabelText("Adjuntar imágenes o PDF", { selector: "input" }), new File([new Uint8Array(10 * 1024 * 1024 + 1)], "otro-privado.pdf", { type: "application/pdf" }));
    expect(screen.getByRole("button", { name: "Quitar otro-privado.pdf" }).closest("li")).toHaveAccessibleDescription("otro-privado.pdf pesa más de 10,5 MB.");
    await app.user.click(screen.getByRole("button", { name: "Quitar privado.pdf" }));
    expect(screen.getByRole("alert")).toHaveTextContent(/^otro-privado\.pdf pesa más de 10,5 MB\.$/u);
    await app.user.click(screen.getByRole("button", { name: "Nueva conversación" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Quitar privado.pdf" })).not.toBeInTheDocument();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:private");
    expect(app.created()).toBe(0);
  });

  it("no retiene MIME rechazados aunque el exceso oculte invalidType en la validación del lote", async () => {
    const app = setup();
    await screen.findByRole("textbox", { name: "Tu consulta" });
    await userEvent.setup({ applyAccept: false }).upload(screen.getByLabelText("Adjuntar imágenes o PDF", { selector: "input" }), [
      new File(["png"], "permitido.png", { type: "image/png" }),
      new File([new Uint8Array(10 * 1024 * 1024 + 1)], "rechazado.exe", { type: "application/octet-stream" }),
    ]);
    expect(screen.getByRole("alert")).toHaveTextContent("El archivo pesa más de 10,5 MB.");
    expect(screen.queryByRole("button", { name: "Quitar rechazado.exe" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Quitar permitido.png" })).not.toBeInTheDocument();
    expect(app.created()).toBe(0);
    expect(app.requests).toEqual([]);
  });

  it("conserva el aviso de máximo cinco además del error nombrado del inválido retenido", async () => {
    const app = setup();
    await screen.findByRole("textbox", { name: "Tu consulta" });
    const input = screen.getByLabelText("Adjuntar imágenes o PDF", { selector: "input" });
    await app.user.upload(input, [new File([new Uint8Array(10 * 1024 * 1024 + 1)], "excesivo.pdf", { type: "application/pdf" }),
      ...Array.from({ length: 4 }, (_, i) => new File(["pdf"], `${i}.pdf`, { type: "application/pdf" }))]);
    await app.user.upload(input, new File(["pdf"], "sexto.pdf", { type: "application/pdf" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Podés adjuntar hasta 5 archivos.");
    expect(screen.getByRole("alert")).toHaveTextContent("excesivo.pdf pesa más de 10,5 MB.");
    expect(screen.queryByRole("button", { name: "Quitar sexto.pdf" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Quitar excesivo.pdf" }).closest("li")).toHaveAccessibleDescription("excesivo.pdf pesa más de 10,5 MB.");
    expect(app.created()).toBe(0);
    expect(app.requests).toEqual([]);
  });

  it.each([false, true])("renombrar conserva versión y estado guardado %s originales aunque el historial cambie mientras se edita", async (isSaved) => {
    const app = setup();
    app.changeDetail({ ...detail(), conversation: { ...detail().conversation, isSaved } });
    (await screen.findByRole("button", { name: "Acciones de Mi consulta" })).focus();
    await app.user.keyboard("{Enter}");
    await app.user.click(await screen.findByRole("menuitem", { name: "Renombrar: Mi consulta" }));
    app.changeDetail({ ...detail(), conversation: { ...detail().conversation, version: 9, isSaved: !isSaved } });
    await act(async () => { await app.queryClient.invalidateQueries({ queryKey: ["assistant", "business", "org", "user", "conversations"] }); });
    let body: unknown;
    server.use(http.put("/api/organization/assistant/conversations/chat", async ({ request }) => { body = await request.json(); return HttpResponse.json({ version: 10 }); }));
    await app.user.clear(screen.getByRole("textbox", { name: "Nombre" }));
    await app.user.type(screen.getByRole("textbox", { name: "Nombre" }), "Otro nombre");
    await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(body).toEqual({ title: "Otro nombre", isSaved, version: 1 }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("Stop visible al reabrir no oculta un rechazo de persistencia", async () => {
    const app = setup();
    app.changeDetail({ ...detail(), activeTurnId: "turn", messages: { items: [message("u", "user", "Consulta"), message("a", "assistant", "Parcial", "Generating")], hasMore: false } });
    server.use(http.post("/api/organization/assistant/conversations/chat/turns/turn/stop", () => HttpResponse.json({ code: "Assistant.Turn.StopFailed", detail: "No se pudo detener." }, { status: 409 })));
    await app.user.click(await screen.findByRole("button", { name: "Mi consulta" }));
    await screen.findByText("Parcial");
    await app.user.click(await screen.findByRole("button", { name: "Detener" }));
    await screen.findByText("No se pudo detener.");
    expect(screen.getByText("Parcial")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Detener" })).toBeEnabled();
  });

  it("Retry de red conserva cuerpo y clave; respuesta Failed sin archivos exige otra operación", async () => {
    const app = setup();
    const bodies: unknown[] = [];
    const keys: Array<string | null> = [];
    server.use(http.post("/api/organization/assistant/conversations/chat/messages", async ({ request }) => {
      bodies.push(await request.json()); keys.push(request.headers.get("Idempotency-Key"));
      if (keys.length === 1) return HttpResponse.error();
      const answer = message("a", "assistant", "No se pudo terminar", "Failed");
      app.changeDetail({ ...detail(), conversation: { ...detail().conversation, version: 5 }, messages: { items: [message("u", "user", "Consulta original"), answer], hasMore: false } });
      const result: AssistantTurnResultResponse = { turnId: "turn", message: answer, conversationVersion: 5, usage: { inputTokens: 1, outputTokens: 1, cacheReadTokens: 0, cacheWriteTokens: 0, cost: { amount: 0, currency: "USD" }, remainingMessages: 39 } };
      return HttpResponse.json(result);
    }));
    await app.user.type(await screen.findByRole("textbox", { name: "Tu consulta" }), "Consulta original");
    await app.user.click(screen.getByRole("button", { name: "Enviar" }));
    await waitFor(() => expect(keys).toHaveLength(1));
    const assistant = within(screen.getByRole("region", { name: "Asistente" }));
    await app.user.click(await assistant.findByRole("button", { name: "Reintentar" }));
    await waitFor(() => expect(keys).toHaveLength(2));
    expect(keys[1]).toBe(keys[0]); expect(bodies[1]).toEqual(bodies[0]);
    await screen.findByText("No se pudo terminar");
    await app.user.click(within(screen.getByRole("region", { name: "Asistente" })).getByRole("button", { name: "Reintentar" }));
    await waitFor(() => expect(keys).toHaveLength(3));
    expect(keys[2]).not.toBe(keys[0]);
    expect(bodies[2]).toEqual({ text: "Consulta original", attachmentIds: [], conversationVersion: 5 });
  });

  it.each([false, true])("Retry Failed conserva los bytes de todos los adjuntos y nuevos ids (historical=%s)", async (historical) => {
    const nativeForm = await new Request("http://localhost", { method: "POST", body: "a=b", headers: { "content-type": "application/x-www-form-urlencoded" } }).formData();
    vi.stubGlobal("FormData", nativeForm.constructor); vi.stubGlobal("File", FetchFile);
    const app = setup();
    const attachments: AssistantAttachmentSummaryResponse[] = [
      { id: "pdf-old", fileName: "planilla.pdf", mediaType: "application/pdf", byteLength: 3, version: 1 },
      { id: "png-old", fileName: "captura.png", mediaType: "image/png", byteLength: 3, version: 1 },
    ];
    const failed = { ...detail(), conversation: { ...detail().conversation, version: 5 }, messages: { items: [{ ...message("u", "user", "Leé mis adjuntos"), attachments }, message("a", "assistant", "Falló", "Failed")], hasMore: false } };
    const bodies: SendAssistantMessageRequest[] = []; const keys: Array<string | null> = [];
    const uploads: { text: string; name: string; type: string; version: string; key: string | null }[] = [];
    let current = historical ? failed : detail();
    let initialUploads = 0;
    if (historical) app.changeDetail(failed);
    server.use(http.get("/api/organization/assistant/conversations/chat/attachments/:id", ({ params }) => {
      const attachment = attachments.find((item) => item.id === params.id)!;
      return new HttpResponse(attachment.mediaType === "application/pdf" ? "pdf" : "png", { headers: { "Content-Type": attachment.mediaType } });
    }), http.post("/api/organization/assistant/conversations/chat/attachments", async ({ request }) => {
      const data = await request.formData(); const file = data.get("file") as File;
      if (!historical && !bodies.length) {
        current = { ...current, conversation: { ...current.conversation, version: current.conversation.version + 1 } }; app.changeDetail(current);
        return HttpResponse.json(attachments[initialUploads++]);
      }
      uploads.push({ text: await file.text(), name: file.name, type: file.type, version: String(data.get("conversationVersion")), key: request.headers.get("Idempotency-Key") });
      current = { ...current, conversation: { ...current.conversation, version: current.conversation.version + 1 } }; app.changeDetail(current);
      return HttpResponse.json({ ...attachments[uploads.length - 1]!, id: `new-${uploads.length}` });
    }), http.post("/api/organization/assistant/conversations/chat/messages", async ({ request }) => {
      bodies.push(await request.json() as SendAssistantMessageRequest); keys.push(request.headers.get("Idempotency-Key"));
      const first = !historical && bodies.length === 1;
      const answer = first ? failed.messages.items[1]! : message("a2", "assistant", "Listo");
      current = first ? failed : { ...current, conversation: { ...current.conversation, version: 8 }, messages: { items: [...failed.messages.items, { ...message("u2", "user", "Leé mis adjuntos"), attachments: attachments.map((item, index) => ({ ...item, id: `new-${index + 1}` })) }, answer], hasMore: false } };
      app.changeDetail(current);
      return HttpResponse.json({ turnId: first ? "turn" : "turn2", message: answer, conversationVersion: current.conversation.version, usage: { inputTokens: 1, outputTokens: 1, cacheReadTokens: 0, cacheWriteTokens: 0, cost: { amount: 0, currency: "USD" } } } satisfies AssistantTurnResultResponse);
    }));
    if (historical) await app.user.click(await screen.findByRole("button", { name: "Mi consulta" }));
    else {
      await app.user.type(await screen.findByRole("textbox", { name: "Tu consulta" }), "Leé mis adjuntos");
      await app.user.upload(screen.getByLabelText("Adjuntar imágenes o PDF", { selector: "input" }), [new File(["pdf"], "planilla.pdf", { type: "application/pdf" }), new File(["png"], "captura.png", { type: "image/png" })]);
      await app.user.click(screen.getByRole("button", { name: "Enviar" }));
    }
    await app.user.click(await screen.findByRole("button", { name: "Reintentar" }));
    await waitFor(() => expect(bodies).toHaveLength(historical ? 1 : 2));
    expect(uploads).toEqual([
      { text: "pdf", name: "planilla.pdf", type: "application/pdf", version: "5", key: expect.any(String) },
      { text: "png", name: "captura.png", type: "image/png", version: "6", key: expect.any(String) },
    ]);
    expect(bodies.at(-1)).toEqual({ text: "Leé mis adjuntos", attachmentIds: ["new-1", "new-2"], conversationVersion: 7 });
    if (!historical) expect(bodies[0]).toEqual({ text: "Leé mis adjuntos", attachmentIds: ["pdf-old", "png-old"], conversationVersion: 3 });
    expect(new Set([...keys, ...uploads.map((item) => item.key)]).size).toBe(keys.length + uploads.length);
  });

  it.each(["missing", "leave"] as const)("un adjunto $0 impide el nuevo POST de Failed", async (failure) => {
    const app = setup();
    app.changeDetail({ ...detail(), messages: { items: [{ ...message("u", "user", "Con archivo"), attachments: [{ id: "old", fileName: "planilla.pdf", mediaType: "application/pdf", byteLength: 3, version: 1 }] }, message("a", "assistant", "Falló", "Failed")], hasMore: false } });
    let release!: () => void; let downloads = 0; let uploads = 0;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    server.use(http.get("/api/organization/assistant/conversations/chat/attachments/old", async () => {
      downloads++; if (failure === "leave") await gate;
      return failure === "missing" ? HttpResponse.json({ code: "Assistant.Attachment.NotFound", detail: "No encontramos ese adjunto." }, { status: 404 }) : new HttpResponse("pdf", { headers: { "Content-Type": "application/pdf" } });
    }), http.post("/api/organization/assistant/conversations/chat/attachments", () => { uploads++; return HttpResponse.json({}); }));
    await app.user.click(await screen.findByRole("button", { name: "Mi consulta" }));
    await app.user.click(await screen.findByRole("button", { name: "Reintentar" }));
    await waitFor(() => expect(downloads).toBe(1));
    if (failure === "missing") expect(await screen.findByText("No encontramos ese adjunto.")).toBeVisible();
    else {
      await app.user.click(screen.getByRole("button", { name: "Nueva conversación" }));
      await act(async () => { release(); await gate; });
      expect(await screen.findByRole("heading", { name: "¿Qué querés consultar?" })).toBeVisible();
    }
    expect(uploads).toBe(0);
    expect(app.requests).toEqual([]);
  });

  it("una consulta fija tardía no selecciona ni repuebla otro acceso", async () => {
    const app = setup();
    let release!: () => void;
    let requested = false;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    server.use(http.post("/api/organization/assistant/quick/active_users", async () => {
      requested = true; await gate;
      const response: AssistantQuickResponse = { conversation: detail().conversation, messages: [], result: { text: "Privado anterior", links: [], data: { people: [], totalCount: 0, hasMore: false } } };
      return HttpResponse.json(response);
    }), http.get("/api/me/assistant", () => HttpResponse.json({ ...state, quickQueries: [] })),
    http.get("/api/me/assistant/conversations", () => HttpResponse.json({ items: [], hasMore: false })));
    await app.user.click(await screen.findByRole("button", { name: "Usuarios activos" }));
    await waitFor(() => expect(requested).toBe(true));
    app.rerenderAssistant({ ...props, scope: { access: "consumer", userId: "another", tenantId: null } });
    await act(async () => { release(); await gate; });
    expect(screen.queryByText("Privado anterior")).not.toBeInTheDocument();
    expect(app.queryClient.getQueriesData({ queryKey: ["assistant", "business", "org", "user"] })).toEqual([]);
  });
});

it.each([false, true])("Borrar se confirma durante el SSE abierto sin esperar done (teléfono=%s)", async (phone) => {
  const app = setup(state, phone); app.changeDetail(detail());
  let current = detail(); let deleted = false; let streamOpen = false; let stream: ReadableStreamDefaultController<Uint8Array> | undefined;
  const versions: Array<string | null> = []; const encoder = new TextEncoder(); let releaseDelete!: () => void;
  const deleteReply = new Promise<void>((resolve) => { releaseDelete = resolve; });
  server.use(http.get("/api/organization/assistant/conversations", ({ request }) => HttpResponse.json({ items: !deleted && new URL(request.url).searchParams.get("saved") === "false" ? [detail().conversation] : [], hasMore: false })),
    http.get("/api/organization/assistant/conversations/chat", () => deleted ? HttpResponse.json({ code: "Assistant.Conversation.NotFound" }, { status: 404 }) : HttpResponse.json(current)),
    http.post("/api/organization/assistant/conversations/chat/messages", async ({ request }) => {
      const body = await request.json() as SendAssistantMessageRequest;
      current = { ...detail(), conversation: { ...detail().conversation, version: 23 }, activeTurnId: "own-turn",
        messages: { items: [message("own-question", "user", body.text ?? ""), message("own-answer", "assistant", "Parcial activo sin terminar", "Generating")], hasMore: false } };
      return new HttpResponse(new ReadableStream<Uint8Array>({ start(controller) {
        stream = controller; streamOpen = true;
        controller.enqueue(encoder.encode(`event: start\ndata: ${JSON.stringify({ turnId: "own-turn", userMessageId: "own-question", assistantMessageId: "own-answer", conversationVersion: 23 })}\n\nevent: delta\ndata: ${JSON.stringify({ turnId: "own-turn", sequence: 1, text: "Parcial activo sin terminar" })}\n\n`));
      }, cancel() { streamOpen = false; stream = undefined; } }), { headers: { "Content-Type": "text/event-stream" } });
    }), http.delete("/api/organization/assistant/conversations/chat", async ({ request }) => {
      expect(streamOpen).toBe(true); expect(current.messages.items.at(-1)?.status).toBe("Generating");
      versions.push(new URL(request.url).searchParams.get("version")); await deleteReply; deleted = true; return new HttpResponse(null, { status: 204 });
    }));
  try {
    if (phone) await app.user.click(await screen.findByRole("button", { name: "Conversaciones" }));
    await app.user.click(await screen.findByRole("button", { name: "Mi consulta" }));
    const input = await screen.findByRole("textbox", { name: "Tu consulta" }); await app.user.click(input); await app.user.paste("Borrar mientras la respuesta sigue activa");
    await app.user.click(screen.getByRole("button", { name: "Enviar" })); await screen.findByText("Parcial activo sin terminar");
    if (phone) await app.user.click(screen.getByRole("button", { name: "Conversaciones" }));
    (await screen.findByRole("button", { name: "Acciones de Mi consulta" })).focus(); await app.user.keyboard("{Enter}");
    await app.user.click(await screen.findByRole("menuitem", { name: "Borrar: Mi consulta" }));
    const dialog = await screen.findByRole("dialog", { name: "¿Borrar la conversación?" });
    const remove = within(dialog).getByRole("button", { name: /^Borr(?:ar|ando)/u });
    await waitFor(() => expect(remove).toBeEnabled()); expect(streamOpen).toBe(true);
    await app.user.click(remove); await waitFor(() => expect(versions).toEqual(["23"]));
    expect(within(dialog).getByRole("button", { name: /^Borrando/u })).toBeDisabled();
    expect(within(dialog).getByRole("button", { name: "Cancelar" })).toBeDisabled();
    await act(async () => { releaseDelete(); });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(await screen.findByRole("heading", { name: "¿Qué querés consultar?" })).toBeVisible();
  } finally { releaseDelete(); app.unmount(); stream?.close(); }
});

it.each(["Generating", "Complete"] as const)("Borrar abre con la versión actual de la conversación propia %s aunque su historial sea anterior", async (status) => {
  const app = setup(); app.changeDetail(detail());
  const current: AssistantConversationResponse = { ...detail(), conversation: { ...detail().conversation, version: 23 },
    activeTurnId: status === "Generating" ? "own-turn" : null, messages: { items: [message("own-answer", "assistant", "Respuesta propia", status)], hasMore: false } };
  let deleted = false; const versions: Array<string | null> = [];
  server.use(http.get("/api/organization/assistant/conversations/chat", () => HttpResponse.json(current)),
    http.delete("/api/organization/assistant/conversations/chat", ({ request }) => {
      const version = new URL(request.url).searchParams.get("version"); versions.push(version);
      if (version !== String(current.conversation.version)) return HttpResponse.json({ code: "General.ConcurrencyConflict", detail: "Otra persona cambió esto. Revisá la versión más reciente antes de guardar.", traceId: "stale-own-history" }, { status: 409 });
      deleted = true; return new HttpResponse(null, { status: 204 });
    }), http.get("/api/organization/assistant/conversations", ({ request }) => HttpResponse.json({ items: !deleted && new URL(request.url).searchParams.get("saved") === "false" ? [detail().conversation] : [], hasMore: false })));
  await app.user.click(await screen.findByRole("button", { name: "Mi consulta" }));
  await screen.findByText("Respuesta propia");
  screen.getByRole("button", { name: "Acciones de Mi consulta" }).focus(); await app.user.keyboard("{Enter}");
  await app.user.click(await screen.findByRole("menuitem", { name: "Borrar: Mi consulta" }));
  await app.user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Borrar" }));
  await waitFor(() => expect(versions).toHaveLength(1));
  expect(versions).toEqual(["23"]); expect(deleted).toBe(true);
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});

it("Borrar conserva la versión de apertura y rechaza una edición real posterior sin reintentar", async () => {
  const app = setup(); app.changeDetail(detail());
  let current: AssistantConversationResponse = { ...detail(), conversation: { ...detail().conversation, version: 23 } };
  let detailReads = 0; const versions: Array<string | null> = [];
  server.use(http.get("/api/organization/assistant/conversations/chat", () => { detailReads++; return HttpResponse.json(current); }),
    http.delete("/api/organization/assistant/conversations/chat", ({ request }) => {
      versions.push(new URL(request.url).searchParams.get("version"));
      return HttpResponse.json({ code: "General.ConcurrencyConflict", detail: "Otra persona cambió esto. Revisá la versión más reciente antes de guardar.", traceId: "concurrent-edit" }, { status: 409 });
    }));
  await app.user.click(await screen.findByRole("button", { name: "Mi consulta" }));
  screen.getByRole("button", { name: "Acciones de Mi consulta" }).focus(); await app.user.keyboard("{Enter}");
  await app.user.click(await screen.findByRole("menuitem", { name: "Borrar: Mi consulta" }));
  const dialog = await screen.findByRole("dialog"); const readsAtOpening = detailReads;
  current = { ...current, conversation: { ...current.conversation, version: 24, title: "Cambio en otra pestaña" } };
  await app.user.click(within(dialog).getByRole("button", { name: "Borrar" }));
  expect(await within(dialog).findByRole("alert")).toHaveTextContent("Otra persona cambió esto");
  expect(versions).toEqual(["23"]); expect(detailReads).toBe(readsAtOpening);
  expect(dialog).toBeVisible(); expect(within(dialog).getByRole("button", { name: "Borrar" })).toBeEnabled();
});

it("borrar una conversación del historial invalida su Retry anterior de exportación", async () => {
  const app = setup();
  app.changeDetail(detail());
  let exports = 0;
  let deleted = false;
  server.use(http.get("/api/organization/assistant/conversations/chat/export", () => {
    exports++;
    return exports === 1 ? HttpResponse.error() : new HttpResponse("private", { headers: { "content-type": "text/markdown" } });
  }), http.delete("/api/organization/assistant/conversations/chat", () => { deleted = true; return new HttpResponse(null, { status: 204 }); }),
  http.get("/api/organization/assistant/conversations", ({ request }) => HttpResponse.json({ items: !deleted && new URL(request.url).searchParams.get("saved") === "false" ? [detail().conversation] : [], hasMore: false })));
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  (await screen.findByRole("button", { name: "Acciones de Mi consulta" })).focus();
  await app.user.keyboard("{Enter}");
  await app.user.click(await screen.findByRole("menuitem", { name: "Exportar en Markdown: Mi consulta" }));
  await waitFor(() => expect(app.queryClient.getMutationCache().getAll().some((mutation) => mutation.state.status === "error")).toBe(true));
  const oldExport = app.queryClient.getMutationCache().getAll().find((mutation) => mutation.state.status === "error")!;
  screen.getByRole("button", { name: "Acciones de Mi consulta" }).focus();
  await app.user.keyboard("{Enter}");
  await app.user.click(await screen.findByRole("menuitem", { name: "Borrar: Mi consulta" }));
  await app.user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Borrar" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(deleted).toBe(true);
  await act(async () => { await oldExport.execute(oldExport.state.variables).catch(() => {}); });
  expect.soft(exports).toBe(1);
  expect.soft(URL.createObjectURL).not.toHaveBeenCalled();
});

it("borrar invalida un Blob tardío antes de releer historial y conserva el otro turno abierto", async () => {
  const app = setup();
  const other: AssistantConversationResponse = { ...detail(), conversation: { ...detail().conversation, id: "other", title: "Otra consulta" },
    activeTurnId: "other-turn", messages: { items: [message("other-answer", "assistant", "Parcial de otra conversación", "Generating")], hasMore: false } };
  let exports = 0;
  let deleted = false;
  let releaseDelete!: () => void;
  let releaseHistory!: () => void;
  let releaseBlob!: (blob: Blob) => void;
  const deleteGate = new Promise<void>((resolve) => { releaseDelete = resolve; });
  const historyGate = new Promise<void>((resolve) => { releaseHistory = resolve; });
  const blobGate = new Promise<Blob>((resolve) => { releaseBlob = resolve; });
  let blobStarted = false;
  const originalBlob = Response.prototype.blob;
  const blobSpy = vi.spyOn(Response.prototype, "blob").mockImplementation(function (this: Response) {
    if (this.headers.get("content-type") === "text/markdown") { blobStarted = true; return blobGate; }
    return originalBlob.call(this);
  });
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  server.use(http.get("/api/organization/assistant/conversations/other", () => HttpResponse.json(other)),
    http.get("/api/organization/assistant/conversations", async ({ request }) => {
      if (deleted) await historyGate;
      return HttpResponse.json({ items: new URL(request.url).searchParams.get("saved") === "false" ? deleted ? [other.conversation] : [detail().conversation, other.conversation] : [], hasMore: false });
    }), http.get("/api/organization/assistant/conversations/chat/export", () => {
      exports++;
      return exports === 1 ? HttpResponse.error() : new HttpResponse("private", { headers: { "content-type": "text/markdown" } });
    }), http.delete("/api/organization/assistant/conversations/chat", async () => { await deleteGate; deleted = true; return new HttpResponse(null, { status: 204 }); }));
  try {
    await app.user.click(await screen.findByRole("button", { name: "Otra consulta" }));
    await screen.findByText("Parcial de otra conversación");
    screen.getByRole("button", { name: "Acciones de Mi consulta" }).focus();
    await app.user.keyboard("{Enter}");
    await app.user.click(await screen.findByRole("menuitem", { name: "Exportar en Markdown: Mi consulta" }));
    await waitFor(() => expect(app.queryClient.getMutationCache().getAll().some((mutation) => mutation.state.status === "error")).toBe(true));
    const oldExport = app.queryClient.getMutationCache().getAll().find((mutation) => mutation.state.status === "error")!;
    screen.getByRole("button", { name: "Acciones de Mi consulta" }).focus();
    await app.user.keyboard("{Enter}");
    await app.user.click(await screen.findByRole("menuitem", { name: "Borrar: Mi consulta" }));
    await app.user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Borrar" }));
    let replay!: Promise<unknown>;
    act(() => { replay = oldExport.execute(oldExport.state.variables).catch((error: unknown) => error); });
    await waitFor(() => expect(blobStarted).toBe(true));
    act(() => releaseDelete());
    await waitFor(() => expect(deleted).toBe(true));
    // DELETE ya confirmó, pero invalidar el historial aún no terminó.
    await act(async () => { releaseBlob(new Blob(["private"])); await replay; });
    expect(URL.createObjectURL).not.toHaveBeenCalled();
    expect(click).not.toHaveBeenCalled();
    act(() => releaseHistory());
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getByText("Parcial de otra conversación")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Detener" })).toBeEnabled();
  } finally { releaseDelete(); releaseHistory(); releaseBlob(new Blob()); blobSpy.mockRestore(); click.mockRestore(); }
});


it("DELETE confirmado cierra el runtime seleccionado antes de releer el historial", async () => {
  const app = setup();
  app.changeDetail(detail());
  let sends = 0;
  let deleted = false;
  let historyStarted = false;
  let releaseHistory!: () => void;
  const historyGate = new Promise<void>((resolve) => { releaseHistory = resolve; });
  server.use(http.post("/api/organization/assistant/conversations/chat/messages", () => { sends++; return HttpResponse.error(); }),
    http.delete("/api/organization/assistant/conversations/chat", () => { deleted = true; return new HttpResponse(null, { status: 204 }); }),
    http.get("/api/organization/assistant/conversations", async ({ request }) => {
      if (deleted) { historyStarted = true; await historyGate; }
      return HttpResponse.json({ items: !deleted && new URL(request.url).searchParams.get("saved") === "false" ? [detail().conversation] : [], hasMore: false });
    }));
  try {
    await app.user.click(await screen.findByRole("button", { name: "Mi consulta" }));
    await app.user.type(await screen.findByRole("textbox", { name: "Tu consulta" }), "Consulta privada");
    await app.user.click(screen.getByRole("button", { name: "Enviar" }));
    await waitFor(() => expect(app.queryClient.getMutationCache().getAll().some((mutation) => mutation.state.status === "error")).toBe(true));
    const oldSend = app.queryClient.getMutationCache().getAll().find((mutation) => mutation.state.status === "error")!;
    screen.getByRole("button", { name: "Acciones de Mi consulta" }).focus();
    await app.user.keyboard("{Enter}");
    await app.user.click(await screen.findByRole("menuitem", { name: "Borrar: Mi consulta" }));
    await app.user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Borrar" }));
    await waitFor(() => expect(historyStarted).toBe(true));
    expect(deleted).toBe(true);
    await act(async () => { await oldSend.execute(oldSend.state.variables).catch(() => {}); });
    expect(sends).toBe(1);
  } finally { act(() => releaseHistory()); }
});

describe("KAN-49 y KAN-51 en el workspace del asistente", () => {
  it.each([false, true])("Personal al llegar al tope mensual (teléfono %s) muestra fecha UTC sin montos ni Ver uso y bloquea nuevos envíos", async (phone) => {
    const personalProps: AssistantHomeProps = { scope: { access: "consumer", userId: "user", tenantId: null }, enabled: true, hasPermission: () => false, onPrivacy: () => {}, onUsage: () => {} };
    const personalLimit: AssistantStateResponse = {
      ...state, canConfigure: false, monthlyBudget: null, usedCost: null, monthlyBudgetProgress: null,
      monthlyLimitReached: true, monthlyResetAtUtc: "2027-03-01T00:00:00Z",
    };
    server.use(
      http.get("/api/me/assistant", () => HttpResponse.json(personalLimit)),
      http.get("/api/me/assistant/conversations", () => HttpResponse.json({ items: [], hasMore: false })),
    );
    const view = <MemoryRouter><AppChromeProvider value={{ phone, parent: null, subtitle: null, hideBottomNav: () => {} }}>{phone ? <AssistantPhonePage {...personalProps} /> : <AssistantHome {...personalProps} />}</AppChromeProvider></MemoryRouter>;
    const { container } = renderWithProviders(view);
    const status = await screen.findByRole("status");
    expect(status).toHaveTextContent("El asistente llegó al cupo de uso de este mes. Vuelve a estar disponible el 01/03/2027.");
    expect(status.textContent).not.toMatch(/USD|organización/i);
    expect(screen.queryByRole("button", { name: "Ver uso" })).not.toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Tu consulta" })).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("429 Assistant.Limit.PersonalMonthlyReached usa la fecha del problema sobre state y muestra el banner Personal", async () => {
    const personalProps: AssistantHomeProps = { scope: { access: "consumer", userId: "user", tenantId: null }, enabled: true, hasPermission: () => false, onPrivacy: () => {} };
    server.use(
      http.get("/api/me/assistant", () => HttpResponse.json({ ...state, canConfigure: false })),
      http.get("/api/me/assistant/conversations", () => HttpResponse.json({ items: [], hasMore: false })),
      http.post("/api/me/assistant/conversations", () => HttpResponse.json(detail().conversation)),
      http.get("/api/me/assistant/conversations/chat", () => HttpResponse.json(detail())),
      http.post("/api/me/assistant/conversations/chat/messages", () => HttpResponse.json({
        code: "Assistant.Limit.PersonalMonthlyReached", detail: "Cupo del mes alcanzado.", monthlyResetAtUtc: "2027-04-01T00:00:00Z",
      }, { status: 429 })),
    );
    const user = userEvent.setup();
    renderWithProviders(<MemoryRouter><AppChromeProvider value={{ phone: false, parent: null, subtitle: null, hideBottomNav: () => {} }}><AssistantHome {...personalProps} /></AppChromeProvider></MemoryRouter>);
    await user.type(await screen.findByRole("textbox", { name: "Tu consulta" }), "Hola");
    await user.click(screen.getByRole("button", { name: "Enviar" }));
    expect(await screen.findByRole("status")).toHaveTextContent("El asistente llegó al cupo de uso de este mes. Vuelve a estar disponible el 01/04/2027.");
    expect(screen.queryByRole("textbox", { name: "Tu consulta" })).not.toBeInTheDocument();
  });

  it.each(["business", "consumer", "platform"] as const)("guardada con cuenta borrada (%s) muestra aviso fijo, oculta caja, conserva lectura/export y oculta Dejar de guardar", async (access) => {
    const prefix = access === "consumer" ? "/api/me/assistant" : access === "platform" ? "/api/platform/assistant" : "/api/organization/assistant";
    const deletedConv: AssistantConversationResponse = {
      conversation: { id: "deleted-conv", title: "Guardada con baja", version: 2, isSaved: true, createdAtUtc: "2026-10-10T12:00:00Z", lastActivityAtUtc: "2026-10-10T12:00:00Z", available: true, hasDeletedAccount: true },
      messages: { items: [message("u1", "user", "¿Quién aceptó?"), message("a1", "assistant", "Lo aceptó Lucía Gómez.")], hasMore: false },
      activeTurnId: null,
    };
    let exportedFormat: string | null = null;
    server.use(
      http.get(prefix, () => HttpResponse.json({ ...state, canConfigure: access !== "consumer" })),
      http.get(`${prefix}/conversations`, ({ request }) => HttpResponse.json({
        items: new URL(request.url).searchParams.get("saved") === "true" ? [deletedConv.conversation] : [], hasMore: false,
      })),
      http.get(`${prefix}/conversations/deleted-conv`, () => HttpResponse.json(deletedConv)),
      http.get(`${prefix}/conversations/deleted-conv/export`, ({ request }) => {
        exportedFormat = new URL(request.url).searchParams.get("format");
        return new HttpResponse("# Markdown", { headers: { "Content-Type": "text/markdown; charset=utf-8" } });
      }),
    );
    const scopeProps: AssistantHomeProps = {
      scope: { access, userId: "user", tenantId: access === "business" ? "org" : null },
      enabled: true, hasPermission: () => true, onPrivacy: () => {},
    };
    const user = userEvent.setup();
    const { container } = renderWithProviders(<MemoryRouter><AppChromeProvider value={{ phone: false, parent: null, subtitle: null, hideBottomNav: () => {} }}><AssistantHome {...scopeProps} /></AppChromeProvider></MemoryRouter>);
    await user.click(await screen.findByRole("button", { name: "Guardada con baja" }));
    expect(await screen.findByText("Lo aceptó Lucía Gómez.")).toBeVisible();
    const infoBanner = screen.getByRole("status");
    expect(infoBanner).toHaveTextContent("Contiene datos de una cuenta borrada. Podés leerla y exportarla, pero no seguir escribiendo en esta conversación.");
    expect(screen.queryByRole("textbox", { name: "Tu consulta" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Enviar" })).not.toBeInTheDocument();
    screen.getByRole("button", { name: "Acciones de Guardada con baja" }).focus();
    await user.keyboard("{Enter}");
    expect(screen.queryByRole("menuitem", { name: /Dejar de guardar/ })).not.toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Renombrar: Guardada con baja" })).toBeVisible();
    await user.click(screen.getByRole("menuitem", { name: "Exportar en Markdown: Guardada con baja" }));
    await waitFor(() => expect(exportedFormat).toBe("markdown"));
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe("volver a la conversación de una propuesta", () => {
  const back = { pathname: "/org", search: "?vista=1", state: { assistantConversationId: "chat", otro: "queda" } };
  const place = () => JSON.parse(screen.getByRole("status", { name: "ruta" }).textContent ?? "null") as unknown;

  it.each([false, true])("abre la conversación, la saca del historial y otra elección no la repone; teléfono %s", async (phone) => {
    const app = setup(state, phone, back);
    app.changeDetail({ ...detail(), messages: { items: [message("u", "user", "Invitá a Ana"), message("a", "assistant", "Te preparé la invitación.")], hasMore: false } });
    expect(await screen.findByText("Te preparé la invitación.")).toBeVisible();
    expect(place()).toEqual(["/org", "?vista=1", { otro: "queda" }]);
    await app.user.click(screen.getByRole("button", { name: "Nueva conversación" }));
    expect(await screen.findByRole("heading", { name: "¿Qué querés consultar?" })).toBeVisible();
    expect(screen.queryByText("Te preparé la invitación.")).not.toBeInTheDocument();
  });

  it("E2: el enlace de una respuesta por WhatsApp abre esa conversación, con su título en la lista, y sale de la dirección", async () => {
    const id = "3d1f0f64-1f0e-4c52-9d5d-0a3f6a1c7e11";
    const linked = { ...detail(), conversation: { ...detail().conversation, id, title: "Por WhatsApp · 26/12/2026" }, messages: { items: [message("a", "assistant", "Se vencieron dos.")], hasMore: false } };
    const app = setup(state, false, { pathname: "/org/asistente", search: `?tenant=t&conversation=${id}` });
    server.use(http.get(`/api/organization/assistant/conversations/${id}`, () => HttpResponse.json(linked)),
      http.get("/api/organization/assistant/conversations", () => HttpResponse.json({ items: [linked.conversation], page: 1, pageSize: 20, totalCount: 1, totalPages: 1, hasPrevious: false, hasNext: false })));
    expect(await screen.findByText("Se vencieron dos.")).toBeVisible();
    expect(place()).toEqual(["/org/asistente", "?tenant=t", null]);
    expect((await screen.findAllByText("Por WhatsApp · 26/12/2026"))[0]).toBeVisible();
    await app.user.click(screen.getByRole("button", { name: "Nueva conversación" }));
    expect(await screen.findByRole("heading", { name: "¿Qué querés consultar?" })).toBeVisible();
  });

  it("con la respuesta todavía en curso, un solo «Asistente» dice que está consultando", async () => {
    const app = setup(state, false, back);
    app.changeDetail({ ...detail(), activeTurnId: "turn", messages: { items: [message("u", "user", "Invitá a Ana"), message("a", "assistant", "", "Generating")], hasMore: false } });
    expect(await screen.findByText("Consultando…")).toBeVisible();
    const thread = within(screen.getByRole("group", { name: "Asistente" }));
    expect(thread.getAllByText("Asistente")).toHaveLength(1);
    app.unmount();
  });

  it("borrada o ajena (404): avisa y queda la bienvenida", async () => {
    const app = setup(state, false, back);
    server.use(http.get("/api/organization/assistant/conversations/chat", () => HttpResponse.json({ code: "Assistant.Conversation.NotFound", detail: "No encontramos esa conversación." }, { status: 404 })));
    expect(await screen.findByText("No encontramos esa conversación.")).toBeVisible();
    expect(await screen.findByRole("heading", { name: "¿Qué querés consultar?" })).toBeVisible();
    expect(screen.getByRole("textbox", { name: "Tu consulta" })).toBeEnabled();
    expect(app.requests).toHaveLength(0);
  });

  it("al cambiar de organización no la vuelve a abrir", async () => {
    const app = setup(state, false, back);
    app.changeDetail({ ...detail(), messages: { items: [message("a", "assistant", "Te preparé la invitación.")], hasMore: false } });
    await screen.findByText("Te preparé la invitación.");
    app.rerenderAssistant({ ...props, scope: { ...props.scope, tenantId: "otra" } });
    expect(await screen.findByRole("heading", { name: "¿Qué querés consultar?" })).toBeVisible();
    expect(screen.queryByText("Te preparé la invitación.")).not.toBeInTheDocument();
  });

  it.each([null, "chat", { assistantConversationId: 7 }, { assistantConversationId: "" }])("sin una conversación válida en el state (%j) abre la bienvenida", async (value) => {
    setup(state, false, { pathname: "/org", state: value });
    expect(await screen.findByRole("heading", { name: "¿Qué querés consultar?" })).toBeVisible();
  });
});

describe("guardar y borrar avisan al terminar", () => {
  async function choose(app: ReturnType<typeof setup>, option: string) {
    const actions = await screen.findByRole("button", { name: "Acciones de Mi consulta" });
    actions.focus();
    await app.user.keyboard("{Enter}");
    await app.user.click(await screen.findByRole("menuitem", { name: `${option}: Mi consulta` }));
  }
  it.each([
    [false, "Guardar", "Guardaste la conversación."],
    [true, "Dejar de guardar", "Dejaste de guardar la conversación."],
  ])("guardada %s: «%s» dice «%s»", async (isSaved, option, notice) => {
    const app = setup();
    app.changeDetail({ ...detail(), conversation: { ...detail().conversation, isSaved } });
    const saved: unknown[] = [];
    server.use(http.put("/api/organization/assistant/conversations/chat", async ({ request }) => { saved.push(await request.json()); return HttpResponse.json({ version: 2 }); }));
    await choose(app, option);
    expect(await screen.findByText(notice)).toBeVisible();
    expect(saved).toEqual([{ isSaved: !isSaved, version: 1 }]);
  });
  it("si no se pudo guardar, dice el error y no avisa que guardó", async () => {
    const app = setup();
    app.changeDetail(detail());
    server.use(http.put("/api/organization/assistant/conversations/chat", () => HttpResponse.json({ code: "General.ConcurrencyConflict", detail: "Otra persona cambió esto." }, { status: 409 })));
    await choose(app, "Guardar");
    expect(await screen.findByRole("alert")).toHaveTextContent("Otra persona cambió esto.");
    expect(screen.queryByText("Guardaste la conversación.")).not.toBeInTheDocument();
  });
  it("borrar confirma cuando el servidor respondió", async () => {
    const app = setup();
    app.changeDetail(detail());
    server.use(http.delete("/api/organization/assistant/conversations/chat", () => new HttpResponse(null, { status: 204 })));
    await choose(app, "Borrar");
    const dialog = await screen.findByRole("dialog", { name: "¿Borrar la conversación?" });
    expect(screen.queryByText("Borraste la conversación.")).not.toBeInTheDocument();
    await app.user.click(within(dialog).getByRole("button", { name: "Borrar" }));
    expect(await screen.findByText("Borraste la conversación.")).toBeVisible();
  });
  // Lo que el panel recuerda es suyo: el Inicio empieza de cero y no lo pisa, pero una conversación borrada no vuelve ahí.
  it("el Inicio no abre ni cambia lo que recuerda el panel, y borrar esa conversación la saca de ahí", async () => {
    const app = setup();
    app.changeDetail(detail());
    rememberInPanel(app.queryClient, props.scope, { conversationId: "chat", text: "a medias en el panel" });
    server.use(http.delete("/api/organization/assistant/conversations/chat", () => new HttpResponse(null, { status: 204 })));
    const input = await screen.findByRole("textbox", { name: "Tu consulta" });
    expect(input).toHaveValue("");
    expect(screen.getByRole("heading", { name: "¿Qué querés consultar?" })).toBeVisible();
    await app.user.type(input, "otra cosa");
    expect(readPanelMemory(app.queryClient, props.scope)).toEqual({ conversationId: "chat", text: "a medias en el panel" });

    await choose(app, "Borrar");
    await app.user.click(within(await screen.findByRole("dialog", { name: "¿Borrar la conversación?" })).getByRole("button", { name: "Borrar" }));
    expect(await screen.findByText("Borraste la conversación.")).toBeVisible();
    expect(readPanelMemory(app.queryClient, props.scope)).toEqual({ conversationId: null, text: "" });
  });
  it("el ⋮ de la barra ofrece las acciones de la conversación abierta", async () => {
    const app = setup();
    app.changeDetail(detail());
    await screen.findByRole("textbox", { name: "Tu consulta" });
    expect(screen.queryByRole("button", { name: "Más acciones de la conversación" })).not.toBeInTheDocument();
    await app.user.click(await screen.findByRole("button", { name: "Mi consulta" }));
    (await screen.findByRole("button", { name: "Más acciones de la conversación" })).focus();
    await app.user.keyboard("{Enter}");
    expect((await screen.findAllByRole("menuitem")).map((item) => item.textContent)).toEqual(["Guardar", "Renombrar", "Exportar en Markdown", "Exportar en PDF", "Borrar"]);
  });
});
