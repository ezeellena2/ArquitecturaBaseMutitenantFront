import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { server } from "@/test/mocks/server";
import { asPhone } from "@/test/utils/phone";
import type { PersonalWhatsAppConversationResponse, WhatsAppChatMessageResponse } from "../../api/types";
import { mountWhatsApp, whatsappPerson } from "../../test/support";

beforeAll(async () => { await import("./MessagesPage"); });
afterEach(() => { vi.unstubAllGlobals(); });

const base = "/api/me/whatsapp/conversations";
const clementina: PersonalWhatsAppConversationResponse = {
  id: "link-clementina", organizationName: "La Clementina", linkedAtUtc: "2026-09-20T15:00:00Z", lastMessageAtUtc: "2026-10-12T13:42:00Z",
  lastMessagePreview: "Vos: Gracias, paso a las 17.", displayNumber: "+5491155550300",
};
const messages: WhatsAppChatMessageResponse[] = [
  { id: "m-1", kind: "Text", direction: "Inbound", author: null, text: "Hola, ¿tienen empanadas de humita para hoy?", mediaKind: null, status: "Received", failureReason: null, createdAtUtc: "2026-10-12T13:30:00Z" },
  { id: "m-2", kind: "Text", direction: "Outbound", author: "Carla", text: "Hola Lucía, sí. ¿Cuántas querés?", mediaKind: null, status: "Read", failureReason: null, createdAtUtc: "2026-10-12T13:35:00Z" },
];
const paged = <T,>(items: T[]) => ({ items, page: 1, pageSize: 10, totalCount: items.length, totalPages: 1, hasPrevious: false, hasNext: false });
function slicePage<T>(all: readonly T[], requestUrl: string) {
  const params = new URL(requestUrl).searchParams;
  const page = Number(params.get("page") ?? "1");
  const pageSize = Number(params.get("pageSize") ?? "50");
  const start = (page - 1) * pageSize;
  const totalPages = Math.max(1, Math.ceil(all.length / pageSize));
  return { items: all.slice(start, start + pageSize), page, pageSize, totalCount: all.length, totalPages, hasPrevious: page > 1, hasNext: page < totalPages };
}
const isoMinute = (n: number) => `2026-10-12T${String(10 + Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}:00Z`;

function messagesHandlers(items = [clementina]) {
  server.use(
    http.get(base, () => HttpResponse.json(paged(items))),
    http.get(`${base}/:id`, () => HttpResponse.json({ conversation: clementina, messages: paged(messages) })),
    http.get(`${base}/:id/assistant`, () => HttpResponse.json({ code: "WhatsApp.Link.NotFound" }, { status: 404 })),
  );
}

describe("Mensajes de la persona", () => {
  it("muestra la conversación de solo lectura, con lo suyo a la derecha y lo de la organización con su nombre", async () => {
    messagesHandlers();
    const { container } = mountWhatsApp(whatsappPerson, "/mensajes");
    expect(await screen.findByRole("heading", { level: 2, name: "La Clementina" })).toBeVisible();
    expect(screen.getByText(/Vinculada desde el 20\/09\/2026/)).toBeVisible();
    expect(screen.getByText("La Clementina · 10:35")).toBeVisible();
    expect(screen.getByRole("link", { name: "Seguir en WhatsApp" })).toHaveAttribute("href", "https://wa.me/5491155550300");
    expect(screen.queryByRole("textbox", { name: "Mensaje" })).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("V7F: el menú de la lista permite cancelar la desvinculación sin salir de Mensajes", async () => {
    asPhone();
    messagesHandlers();
    const { user, router } = mountWhatsApp(whatsappPerson, "/mensajes");
    await user.click(await screen.findByRole("button", { name: "Opciones de La Clementina" }));
    await user.click(await screen.findByText("Desvincular"));
    const dialog = await screen.findByRole("dialog", { name: "¿Desvincular la conversación con La Clementina?" });
    await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));
    expect(screen.getByRole("link", { name: /La Clementina/ })).toBeVisible();
    expect(router.state.location.pathname).toBe("/mensajes");
  });

  it.each([[true, null], [false, "2026-12-26T15:00:00Z"], [false, null]])("E2: el ⋮ lleva al Asistente por WhatsApp si se ofrece (%s) o ya estaba permitido (%s)", async (enabled, allowedAtUtc) => {
    messagesHandlers();
    let reads = 0;
    server.use(http.get(`${base}/:id/assistant`, () => { reads += 1; return HttpResponse.json({ enabled, organizationName: "La Clementina", linked: true, ending: "6203", allowedAtUtc }); }));
    const { user, router } = mountWhatsApp(whatsappPerson, "/mensajes/link-clementina");
    await waitFor(() => expect(reads).toBe(1));
    (await screen.findByRole("button", { name: "Acciones de La Clementina" })).focus();
    await user.keyboard("{Enter}");
    await screen.findByRole("menuitem", { name: "Desvincular" });
    const option = screen.queryByRole("menuitem", { name: "Tu Asistente por WhatsApp" });
    if (!enabled && !allowedAtUtc) { expect(option).not.toBeInTheDocument(); return; }
    await user.click(option!);
    expect(router.state.location.pathname + router.state.location.search).toBe("/mensajes/asistente?chat=link-clementina");
  });

  it("sin conversaciones lo dice", async () => {
    messagesHandlers([]);
    mountWhatsApp(whatsappPerson, "/mensajes");
    expect(await screen.findByText("Todavía no tenés mensajes con organizaciones")).toBeVisible();
    expect(screen.getByText("Ninguna organización")).toBeVisible();
  });

  it("desvincular se confirma, borra el vínculo y vuelve a la lista", async () => {
    messagesHandlers();
    let unlinked = "";
    server.use(http.delete(`${base}/:id/link`, ({ params }) => { unlinked = String(params.id); return new HttpResponse(null, { status: 204 }); }));
    const { user, router } = mountWhatsApp(whatsappPerson, "/mensajes/link-clementina");
    (await screen.findByRole("button", { name: "Acciones de La Clementina" })).focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("menuitem", { name: "Desvincular" }));
    const dialog = await screen.findByRole("dialog", { name: "¿Desvincular la conversación con La Clementina?" });
    expect(within(dialog).queryByRole("button", { name: "Cerrar" })).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Desvincular" }));
    await waitFor(() => expect(unlinked).toBe("link-clementina"));
    await waitFor(() => expect(router.state.location.pathname).toBe("/mensajes"));
  });

  it("V7F: en un panel angosto Mensajes espera la elección y conserva el regreso desde el hilo", async ({ onTestFinished }) => {
    const width = vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(392);
    onTestFinished(() => { width.mockRestore(); });
    messagesHandlers();
    const { user } = mountWhatsApp(whatsappPerson, "/mensajes?search=Clementina");
    const link = await screen.findByRole("link", { name: /La Clementina/ });
    expect(link).not.toHaveAttribute("aria-current");
    await user.click(link);
    expect(await screen.findByRole("log", { name: "Mensajes con La Clementina" })).toBeVisible();
    expect(screen.queryByRole("list", { name: "Conversaciones con organizaciones" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("link", { name: "Volver a Mensajes" }));
    expect(await screen.findByRole("searchbox", { name: "Buscar por organización" })).toHaveValue("Clementina");
  });

  it("en el teléfono la lista lleva a la conversación, con «Seguir en WhatsApp» abajo", async () => {
    asPhone();
    messagesHandlers();
    const { container, user } = mountWhatsApp(whatsappPerson, "/mensajes");
    const row = await screen.findByRole("link", { name: /La Clementina/ });
    const tools = screen.getByRole("search", { name: "Buscar en Mensajes" });
    expect(within(tools).queryByRole("button", { name: /filtros/i })).not.toBeInTheDocument();
    await user.click(within(tools).getByRole("searchbox", { name: "Buscar por organización" }));
    await user.paste("Clementina");
    expect(await axe(container)).toHaveNoViolations();
    await user.click(row);
    expect(await screen.findByRole("log", { name: "Mensajes con La Clementina" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Seguir en WhatsApp" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Volver a Mensajes" })).toBeVisible();
    await user.click(screen.getByRole("link", { name: "Volver a Mensajes" }));
    expect(await screen.findByRole("searchbox", { name: "Buscar por organización" })).toHaveValue("Clementina");
  });

  // KAN-28: «Cargar más» en Mensajes de la persona acumula páginas sin reemplazar las primeras 100.
  it("cargar más acumula las 150 conversaciones personales sin reemplazar las primeras", async () => {
    const allConversations: PersonalWhatsAppConversationResponse[] = Array.from({ length: 150 }, (_, index) => {
      const number = index + 1;
      return { ...clementina, id: `link-${number}`, organizationName: `Organización ${number}`, lastMessageAtUtc: isoMinute(150 - number) };
    });
    server.use(
      http.get(base, ({ request }) => HttpResponse.json(slicePage(allConversations, request.url))),
      http.get(`${base}/:id`, ({ params }) => {
        const found = allConversations.find((item) => item.id === params.id) ?? allConversations[0];
        return HttpResponse.json({ conversation: found, messages: paged(messages) });
      }),
    );
    const { user } = mountWhatsApp(whatsappPerson, "/mensajes");
    const ul = await screen.findByRole("list", { name: "Conversaciones con organizaciones" });
    await waitFor(() => expect(within(ul).getAllByRole("listitem")).toHaveLength(50));

    await user.click(screen.getByRole("button", { name: "Cargar más" }));
    await waitFor(() => expect(within(ul).getAllByRole("listitem")).toHaveLength(100));
    await user.click(screen.getByRole("button", { name: "Cargar más" }));
    await waitFor(() => expect(within(ul).getAllByRole("listitem")).toHaveLength(150));
    expect(within(ul).getByText("Organización 1")).toBeVisible();
    expect(within(ul).getByText("Organización 150")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Cargar más" })).not.toBeInTheDocument();
  });

  // KAN-28: el hilo de Mensajes personales también acumula más allá de 100 mensajes.
  it("ver mensajes anteriores en Mensajes personales llega a los 150 mensajes sin tope en 100", async () => {
    const allMessages: WhatsAppChatMessageResponse[] = Array.from({ length: 150 }, (_, index) => {
      const number = 150 - index;
      return { ...messages[0], id: `pm-${number}`, text: `Mensaje ${number}`, createdAtUtc: isoMinute(number - 1) };
    });
    server.use(
      http.get(base, () => HttpResponse.json(paged([clementina]))),
      http.get(`${base}/:id`, ({ request }) =>
        HttpResponse.json({ conversation: clementina, messages: slicePage(allMessages, request.url) })),
    );
    const { user } = mountWhatsApp(whatsappPerson, "/mensajes");
    const log = await screen.findByRole("log", { name: "Mensajes con La Clementina" });
    expect(await within(log).findByText("Mensaje 150")).toBeVisible();
    expect(within(log).queryByText("Mensaje 1")).not.toBeInTheDocument();

    await user.click(within(log).getByRole("button", { name: "Ver mensajes anteriores" }));
    expect(await within(log).findByText("Mensaje 51")).toBeVisible();
    await user.click(within(log).getByRole("button", { name: "Ver mensajes anteriores" }));
    const oldest = await within(log).findByText("Mensaje 1");
    const newest = within(log).getByText("Mensaje 150");
    expect(oldest.compareDocumentPosition(newest) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(log).queryByRole("button", { name: "Ver mensajes anteriores" })).not.toBeInTheDocument();
  });

  // WA-Mensajes-14 y M-WA-Mensaje-14 (E14 · F9): «Vos: Respondiste …» en la lista y la tarjeta propia con «Tu respuesta» y «Guardada como …».
  it.each([
    ["escritorio (1440)", false, 1440],
    ["teléfono (390)", true, 390],
    ["teléfono angosto (320)", true, 320],
  ] as const)("muestra «Vos: Respondiste …» en la lista y la tarjeta de respuesta propia en %s", async (_label, onPhone, width) => {
    if (onPhone) {
      asPhone();
      Object.defineProperty(window, "innerWidth", { configurable: true, writable: true, value: width });
    }
    const clementinaWithForm: PersonalWhatsAppConversationResponse = {
      ...clementina,
      lastMessageAtUtc: "2026-09-27T20:12:00Z",
      lastMessagePreview: null,
      lastForm: { formName: "Retiro de pedido" },
    };
    const formThread: WhatsAppChatMessageResponse[] = [
      {
        id: "pm-sent",
        kind: "Form",
        direction: "Outbound",
        author: "Carla",
        text: "Completá el formulario «Retiro de pedido».",
        mediaKind: null,
        status: "Read",
        failureReason: null,
        createdAtUtc: "2026-09-27T20:10:00Z",
        form: {
          sessionId: "s-ret-1",
          formName: "Retiro de pedido",
          versionNumber: 2,
          state: "Answered",
          canReadValues: true,
        },
      },
      {
        id: "pm-reply",
        kind: "Form",
        direction: "Inbound",
        author: null,
        text: null,
        mediaKind: null,
        status: "Received",
        failureReason: null,
        createdAtUtc: "2026-09-27T20:12:00Z",
        form: {
          sessionId: "s-ret-1",
          formName: "Retiro de pedido",
          versionNumber: 2,
          state: "Saved",
          displayNumber: "RET-000018",
          canReadValues: true,
          values: [
            { fieldId: "q-1", label: "¿Retiraste el pedido?", type: "YesNo", value: "true" },
            { fieldId: "q-2", label: "Cantidad", type: "Number", value: "12" },
            { fieldId: "q-3", label: "¿Cómo estuvo?", type: "Choice", value: "Muy bien" },
          ],
        },
      },
    ];
    server.use(
      http.get(base, () => HttpResponse.json(paged([clementinaWithForm]))),
      http.get(`${base}/:id`, () =>
        HttpResponse.json({ conversation: clementinaWithForm, messages: paged([...formThread].reverse()) })),
    );

    const { container, user } = mountWhatsApp(whatsappPerson, "/mensajes");
    expect(await screen.findByText("Vos: Respondiste Retiro de pedido")).toBeVisible();
    expect(await axe(container)).toHaveNoViolations();

    if (onPhone) {
      await user.click(screen.getByRole("link", { name: /La Clementina/ }));
    }

    const log = await screen.findByRole("log", { name: "Mensajes con La Clementina" });
    expect(await within(log).findByText("Tu respuesta")).toBeVisible();
    expect(within(log).queryByText("Versión")).not.toBeInTheDocument();
    expect(within(log).getByText("¿Retiraste el pedido?").nextElementSibling).toHaveTextContent("Sí");
    expect(within(log).getByText("Cantidad").nextElementSibling).toHaveTextContent("12");
    expect(within(log).getByText("¿Cómo estuvo?").nextElementSibling).toHaveTextContent("Muy bien");
    expect(within(log).getByText(/Guardada como/)).toHaveTextContent("Guardada como RET-000018");
    expect(await axe(container)).toHaveNoViolations();
  });

  it("si lastForm no trae nombre usa el genérico y con más de tres respuestas ofrece ver todas", async () => {
    const unnamed: PersonalWhatsAppConversationResponse = {
      ...clementina,
      lastMessagePreview: null,
      lastForm: { formName: "   " },
    };
    const manyAnswers: WhatsAppChatMessageResponse[] = [
      {
        id: "pm-reply-many",
        kind: "Form",
        direction: "Inbound",
        author: null,
        text: null,
        mediaKind: null,
        status: "Received",
        failureReason: null,
        createdAtUtc: "2026-09-27T20:12:00Z",
        form: {
          sessionId: "s-ret-2",
          formName: null,
          versionNumber: 1,
          state: "Saved",
          displayNumber: "RET-000019",
          canReadValues: true,
          values: [
            { fieldId: "q-1", label: "Pregunta 1", type: "ShortText", value: "Uno" },
            { fieldId: "q-2", label: "Pregunta 2", type: "ShortText", value: "Dos" },
            { fieldId: "q-3", label: "Pregunta 3", type: "ShortText", value: "Tres" },
            { fieldId: "q-4", label: "Pregunta 4", type: "ShortText", value: "Cuatro" },
          ],
        },
      },
    ];
    server.use(
      http.get(base, () => HttpResponse.json(paged([unnamed]))),
      http.get(`${base}/:id`, () =>
        HttpResponse.json({ conversation: unnamed, messages: paged(manyAnswers) })),
    );
    const { user } = mountWhatsApp(whatsappPerson, "/mensajes");
    expect(await screen.findByText("Vos: Respondiste un formulario")).toBeVisible();
    const log = await screen.findByRole("log", { name: "Mensajes con La Clementina" });
    expect(within(log).queryByText("Pregunta 4")).not.toBeInTheDocument();
    await user.click(within(log).getByRole("button", { name: "Ver las 4 respuestas" }));
    expect(await within(log).findByText("Pregunta 4")).toBeVisible();
  });
});
