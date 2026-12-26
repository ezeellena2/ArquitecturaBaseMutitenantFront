import { File as FetchFile } from "node:buffer";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { toast } from "sonner";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { cutLiveNotices, organizationProblemResponse } from "@/test/mocks/organizationAvailability";
import { server } from "@/test/mocks/server";
import { asPhone } from "@/test/utils/phone";
import { rereadAll } from "@/test/utils/rereadAll";
import type {
  WhatsAppChatMessageResponse, WhatsAppConversationListResponse, WhatsAppConversationResponse, WhatsAppConversationRowResponse, WhatsAppTemplateOptionResponse,
} from "../../api/types";
import { sendFailures } from "../../test/sendFailures";
import { mountWhatsApp, whatsappMember, whatsappOperator, whatsappOwner } from "../../test/support";
import { pickerName } from "@/test/picker";

beforeAll(async () => { await import("./ChatsPage"); });
afterEach(() => { vi.unstubAllGlobals(); });

const open = "2999-01-01T00:00:00Z";
const closed = "2020-01-01T00:00:00Z";
const org = "/api/organization/whatsapp";

function row(overrides: Partial<WhatsAppConversationRowResponse> = {}): WhatsAppConversationRowResponse {
  return {
    id: "c-martina", inbox: "Customers", contactId: "contact-martina", contactName: "Martina López", displayNumber: "+5491155556203", tags: ["Mayorista"],
    lastMessagePreview: "2 cajas de tornillos. ¿Atienden hasta las 18?", lastMessageAtUtc: "2026-10-12T13:42:00Z", unread: false,
    team: { id: "team-ventas", name: "Ventas" }, assignee: { id: whatsappOwner.id, name: "Lucía Fernández" }, linkedToAccount: true,
    windowOpenUntilUtc: open, readOnly: false, accountId: null, version: 3,
    channel: { id: "number-delta", displayNumber: "+5493515550200", status: "Connected" }, assignedToMe: true, ...overrides,
  };
}
function message(overrides: Partial<WhatsAppChatMessageResponse> = {}): WhatsAppChatMessageResponse {
  return { id: "m-1", kind: "Text", direction: "Inbound", author: null, text: "Hola, buen día. Quiero hacer un pedido.", mediaKind: null, status: "Received",
    failureReason: null, createdAtUtc: "2026-10-12T13:39:00Z", ...overrides };
}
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
function list(rows: WhatsAppConversationRowResponse[], counts = { customers: 5, internal: 2, untaken: 2 }): WhatsAppConversationListResponse {
  return { conversations: paged(rows), counts };
}
const detail = (conversation: WhatsAppConversationRowResponse, messages = [message()]): WhatsAppConversationResponse => ({ conversation, messages: paged(messages) });

/** La bandeja y su conversación, con el contador del menú. Devuelve las bandejas pedidas. */
function inbox(conversation: WhatsAppConversationRowResponse, messages?: WhatsAppChatMessageResponse[]) {
  const requested: string[] = [];
  server.use(
    http.get(`${org}/untaken`, () => HttpResponse.json({ customers: 2, internal: 0 })),
    http.get(`${org}/unanswered-topics/filter-counts`, () => HttpResponse.json({ pending: { topics: 0, questions: 0 } })),
    http.get(`${org}/:inbox/inbox-teams`, ({ params }) => { requested.push(`${String(params.inbox)}/inbox-teams`); return HttpResponse.json(paged([{ id: "team-ventas", name: "Ventas" }])); }),
    http.get(`${org}/:inbox/conversations`, ({ params }) => { requested.push(String(params.inbox)); return HttpResponse.json(list([conversation])); }),
    http.get(`${org}/:inbox/conversations/:id`, () => HttpResponse.json(detail(conversation, messages))),
  );
  return requested;
}

describe("Chats de la organización", () => {
  it("muestra quién atiende y habilita el compositor al tomar la atención manual", async () => {
    let conversation = row({ attentionMode: "Assistant", assistantName: "Delta Soporte" });
    inbox(conversation);
    server.use(
      http.get(`${org}/:inbox/conversations/:id`, () => HttpResponse.json(detail(conversation))),
      http.post(`${org}/:inbox/conversations/:id/take`, () => {
        conversation = { ...conversation, attentionMode: "Person", version: conversation.version + 1 };
        return HttpResponse.json(conversation);
      }),
    );
    const me = { ...whatsappOwner, features: [...new Set([...whatsappOwner.features, "assistant"])] };
    const { user } = mountWhatsApp(me, "/org/whatsapp/chats/c-martina");
    expect(await screen.findByText("Delta Soporte", { selector: "header span" })).toBeVisible();
    expect(screen.queryByRole("textbox", { name: "Mensaje" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Tomar atención manual" }));
    expect(await screen.findByRole("textbox", { name: "Mensaje" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Tomar atención manual" })).not.toBeInTheDocument();
  });

  it("cambia a Asistente, fija el modo y resuelve con la versión leída de la conversación", async () => {
    let conversation = row({ attentionMode: "Person", pinned: false, needsPerson: { atUtc: open, reason: "DailyReplyLimit", limit: 20 } });
    inbox(conversation);
    const called: { action: string; body: unknown }[] = [];
    server.use(
      http.get(`${org}/:inbox/conversations/:id`, () => HttpResponse.json(detail(conversation))),
      http.post(`${org}/:inbox/conversations/:id/:action`, async ({ params, request }) => {
        const action = String(params.action);
        called.push({ action, body: await request.json() });
        conversation = {
          ...conversation,
          version: conversation.version + 1,
          attentionMode: action === "assistant-mode" ? "Assistant" : conversation.attentionMode,
          pinned: action === "pin" || conversation.pinned,
          needsPerson: action === "resolve" ? null : conversation.needsPerson,
        };
        return HttpResponse.json({ version: conversation.version });
      }),
    );
    const me = { ...whatsappOwner, features: [...new Set([...whatsappOwner.features, "assistant"])] };
    const { user } = mountWhatsApp(me, "/org/whatsapp/chats/c-martina");
    expect(await screen.findByText("Llegó al tope de 20 respuestas de hoy")).toBeVisible();
    for (const [label, ready] of [
      ["Pasar a modo Asistente", "Asistente"],
      ["Fijar el modo Asistente", "Fijada"],
      ["Marcar como resuelta", null],
    ] as const) {
      screen.getByRole("button", { name: "Acciones de Martina López" }).focus();
      await user.keyboard("{Enter}");
      await user.click(await screen.findByRole("menuitem", { name: label }));
      if (ready) expect(await screen.findByText(ready, { selector: "header span" })).toBeVisible();
    }
    await waitFor(() => expect(screen.queryByText("Llegó al tope de 20 respuestas de hoy")).not.toBeInTheDocument());
    expect(called).toEqual([
      { action: "assistant-mode", body: { pinned: false, version: 3 } },
      { action: "pin", body: { pinned: true, version: 4 } },
      { action: "resolve", body: { version: 5 } },
    ]);
  });

  it("filtra los chats que necesitan una persona sin mezclar el estado local con la búsqueda", async () => {
    const pending = row({ attentionMode: "Person", needsPerson: { atUtc: open, reason: "DailyOfferLimit" } });
    inbox(pending);
    const states: (string | null)[] = [];
    server.use(http.get(`${org}/:inbox/conversations`, ({ request }) => {
      const state = new URL(request.url).searchParams.get("state");
      states.push(state);
      return HttpResponse.json(list(state === "NeedsPerson" ? [pending] : [pending, row({ id: "c-julia", contactName: "Julia Ruiz" })]));
    }));
    const me = { ...whatsappOwner, features: [...new Set([...whatsappOwner.features, "assistant"])] };
    const { user } = mountWhatsApp(me, "/org/whatsapp/chats");
    const conversations = await screen.findByRole("list", { name: "Conversaciones" });
    expect(await within(conversations).findByText("Julia Ruiz")).toBeVisible();
    expect(within(conversations).getByText("Necesita una persona")).toBeVisible();
    expect(await screen.findByText("Llegó al tope de ofrecimientos del día")).toBeVisible();

    await user.click(screen.getByRole("button", { name: /Estado: todos|^Todos$/i }));
    await user.click(await screen.findByRole("option", { name: "Necesita una persona" }));
    await waitFor(() => expect(states).toContain("NeedsPerson"));
    await waitFor(() => expect(within(conversations).queryByText("Julia Ruiz")).not.toBeInTheDocument());
  });

  // K1: el mantenimiento puede empezar sin que la persona toque nada, cuando se cortan los avisos en vivo.
  it("si la organización entra en mantenimiento, el mensaje a medio escribir queda con un solo aviso; al vaciarlo, sigue el mantenimiento", async () => {
    inbox(row());
    const cut = cutLiveNotices("Tenancy.Tenant.Maintenance");
    const { user, client } = mountWhatsApp(whatsappOwner, "/org/whatsapp/chats/c-martina");
    const composer = await screen.findByRole("textbox", { name: "Mensaje" });
    await user.type(composer, "Te paso el presupuesto");
    cut();
    expect(await screen.findByText(/^Empresa A está en mantenimiento y todavía no se puede guardar\./)).toBeInTheDocument();
    server.use(http.all(`${org}/*`, () => organizationProblemResponse("Tenancy.Tenant.Maintenance")));
    await user.click(screen.getByRole("button", { name: "Enviar" }));
    await rereadAll(client);
    expect(screen.getByRole("textbox", { name: "Mensaje" })).toHaveValue("Te paso el presupuesto");
    expect(toast.getToasts()).toHaveLength(1);

    await user.clear(composer);
    await act(() => client.invalidateQueries());
    expect(await screen.findByRole("heading", { name: "Empresa A está en mantenimiento" })).toBeVisible();
    expect(toast.getToasts()).toHaveLength(0);
  });

  it("adopta el borrador del asistente sin reemplazar un mensaje empezado ni enviarlo", async () => {
    const conversation = row({ attentionMode: "Person" });
    const draft = "Hacemos envíos de lunes a viernes.";
    const sent = vi.fn();
    inbox(conversation);
    server.use(
      http.get(`${org}/:inbox/conversations/:id`, () => HttpResponse.json({
        ...detail(conversation), assistantDraft: { sourceMessageId: "019b1d8c-c6c2-7000-8000-000000000001", text: draft },
      })),
      http.post(`${org}/:inbox/conversations/:id/messages`, () => { sent(); return HttpResponse.json({}, { status: 202 }); }),
    );
    const me = { ...whatsappOwner, features: [...new Set([...whatsappOwner.features, "assistant"])] };
    const { user } = mountWhatsApp(me, "/org/whatsapp/chats/c-martina");
    expect(await screen.findByText(draft)).toBeVisible();
    const composer = screen.getByRole("textbox", { name: "Mensaje" });
    await user.type(composer, "Consulta en curso");
    expect(screen.getByRole("button", { name: "Usar el borrador" })).toHaveAttribute("aria-disabled", "true");
    expect(composer).toHaveValue("Consulta en curso");
    await user.clear(composer);
    await user.click(screen.getByRole("button", { name: "Usar el borrador" }));
    expect(composer).toHaveValue(draft);
    expect(sent).not.toHaveBeenCalled();
  });

  it("envía sólo los datos elegidos de una sugerencia y permite descartar la siguiente", async () => {
    const conversation = row({ attentionMode: "Person" });
    const send = vi.fn();
    const dismiss = vi.fn();
    inbox(conversation);
    const offered = {
      id: "suggestion-one", definitionId: "f-visit", versionId: "v-visit", name: "Visita comercial", versionNumber: 4,
      prefill: [{ fieldId: "amount", label: "Monto estimado", value: { number: "125500.00" } },
        { fieldId: "sale", label: "Venta concretada", value: { bool: true } }],
    };
    let suggestions = [offered, { ...offered, id: "suggestion-two", name: "Control final" }];
    server.use(
      http.get(`${org}/:inbox/conversations/:id`, () => HttpResponse.json({ ...detail(conversation), suggestions })),
      http.get(`${org}/:inbox/conversations/:id/forms`, () => HttpResponse.json({ available: true, forms: paged([]) })),
      http.post(`${org}/:inbox/conversations/:id/suggestions/:suggestionId/send`, async ({ request, params }) => {
        send(params.suggestionId, await request.json(), request.headers.get("Idempotency-Key"));
        suggestions = suggestions.filter((item) => item.id !== params.suggestionId);
        return new HttpResponse(null, { status: 202 });
      }),
      http.post(`${org}/:inbox/conversations/:id/suggestions/:suggestionId/dismiss`, ({ params }) => {
        dismiss(params.suggestionId);
        suggestions = suggestions.filter((item) => item.id !== params.suggestionId);
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const me = { ...whatsappOwner, features: [...new Set([...whatsappOwner.features, "forms"])] };
    const { user } = mountWhatsApp(me, "/org/whatsapp/chats/c-martina");
    const cards = await screen.findAllByRole("region", { name: "Sugerencia del asistente" });
    await user.click(within(cards[0]).getByRole("button", { name: "Revisar y enviar" }));
    const dialog = await screen.findByRole("dialog", { name: "Enviar un formulario a Martina López" });
    expect(within(dialog).getByText("Visita comercial · versión 4")).toBeVisible();
    await user.click(within(dialog).getByRole("checkbox", { name: /Monto estimado/u }));
    await user.click(within(dialog).getByRole("button", { name: "Enviar formulario" }));
    await waitFor(() => expect(send).toHaveBeenCalledWith("suggestion-one", { fieldIds: ["sale"] }, expect.stringMatching(/^[0-9a-f-]{36}$/iu)));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    const remaining = await screen.findByRole("region", { name: "Sugerencia del asistente" });
    await user.click(within(remaining).getByRole("button", { name: "No, gracias" }));
    await waitFor(() => expect(dismiss).toHaveBeenCalledWith("suggestion-two"));
    await waitFor(() => expect(screen.queryByRole("region", { name: "Sugerencia del asistente" })).not.toBeInTheDocument());
  });

  it.each([
    { limited: false, test: "manda un adjunto con texto y mantiene la vista previa genérica" },
    { limited: true, test: "espera el Retry-After del adjunto y solo vuelve a mandar si se pulsa Enviar" },
  ])("$test", async ({ limited }) => {
    vi.stubGlobal("File", FetchFile);
    const fixture = await new Request("http://localhost/form", {
      method: "POST",
      headers: { "content-type": "multipart/form-data; boundary=fixture" },
      body: '--fixture\r\nContent-Disposition: form-data; name="file"; filename="interno.pdf"\r\nContent-Type: application/pdf\r\n\r\nPrueba de archivo\r\n--fixture--\r\n',
    }).formData();
    vi.stubGlobal("FormData", fixture.constructor);
    const file = fixture.get("file");
    if (!file || typeof file === "string") throw new Error("Missing fixture file");
    inbox(row({ lastMessagePreview: "Vos: Documento" }));
    const sent: string[] = [];
    const keys: (string | null)[] = [];
    server.use(http.post(`${org}/:inbox/conversations/:id/attachments`, async ({ request }) => {
      sent.push(await request.text());
      keys.push(request.headers.get("Idempotency-Key"));
      if (limited && sent.length === 1) {
        return HttpResponse.json({ code: "WhatsApp.Chat.UploadBusy", detail: "Hay otro archivo en carga." }, {
          status: 429, headers: { "Retry-After": "1" },
        });
      }
      return HttpResponse.json({ messageId: "new-message" }, { status: 202 });
    }));
    const { user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/chats");
    const clip = await screen.findByRole("button", { name: "Adjuntar un archivo" });
    const list = screen.getByRole("list", { name: "Conversaciones" });
    expect(within(list).getByText("Vos: Documento")).toBeVisible();
    await user.click(clip);
    await user.upload(screen.getByLabelText("Adjuntar un archivo", { selector: "input" }), file);
    const dialog = await screen.findByRole("dialog", { name: "Mandar un archivo a Martina López" });
    expect(within(dialog).getByText("interno.pdf")).toBeVisible();
    expect(within(list).queryByText("interno.pdf")).not.toBeInTheDocument();
    await user.type(within(dialog).getByRole("textbox", { name: "Texto" }), "Te paso el archivo.");
    const send = within(dialog).getByRole("button", { name: "Enviar" });
    await user.click(send);
    if (limited) {
      expect(await within(dialog).findByText(/Reintentá en 0:01/)).toBeVisible();
      expect(send).toBeDisabled();
      expect(within(dialog).getByRole("textbox", { name: "Texto" })).toHaveValue("Te paso el archivo.");
      await waitFor(() => expect(send).toBeEnabled(), { timeout: 2000 });
      expect(sent).toHaveLength(1);
      await user.click(send);
    }
    await waitFor(() => expect(sent).toHaveLength(limited ? 2 : 1));
    for (const body of sent) {
      expect(body).toContain('name="file"; filename="interno.pdf"');
      expect(body).toContain('name="text"\r\n\r\nTe paso el archivo.');
    }
    expect(keys.every((key) => /^[0-9a-f-]{36}$/.test(key ?? ""))).toBe(true);
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    expect(clip).toHaveFocus();
  });

  it("deja el clip apagado con motivo cuando pasaron las 24 horas", async () => {
    inbox(row({ windowOpenUntilUtc: closed }));
    const { user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/chats");
    const clip = await screen.findByRole("button", { name: "Adjuntar un archivo" });
    expect(clip).toHaveAttribute("aria-disabled", "true");
    expect(clip).toHaveAccessibleDescription(/24 horas/);
    await user.click(clip);
    expect(screen.queryByRole("dialog", { name: /Mandar un archivo/ })).not.toBeInTheDocument();
  });

  it.each([["frente.jpg", "image/jpeg"], ["frente.png", "image/png"]])(
    "muestra la foto %s al abrir el diálogo y libera su vista previa al cancelar",
    async (name, type) => {
      inbox(row());
      const previewUrl = "blob:chat-attachment-preview";
      const createPreview = vi.spyOn(URL, "createObjectURL").mockReturnValue(previewUrl);
      const releasePreview = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
      try {
        const { user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/chats");
        await screen.findByRole("button", { name: "Adjuntar un archivo" });
        const file = new File(["foto de prueba"], name, { type });
        await user.upload(screen.getByLabelText("Adjuntar un archivo", { selector: "input" }), file);
        const dialog = await screen.findByRole("dialog", { name: "Mandar un archivo a Martina López" });
        expect(within(dialog).getByAltText("")).toHaveAttribute("src", previewUrl);
        expect(createPreview).toHaveBeenCalledWith(file);
        await user.type(within(dialog).getByRole("textbox", { name: "Texto" }), "Así quedó el frente.");
        expect(createPreview).toHaveBeenCalledTimes(1);
        await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));
        expect(releasePreview).toHaveBeenCalledExactlyOnceWith(previewUrl);
      } finally {
        createPreview.mockRestore();
        releasePreview.mockRestore();
      }
    },
  );

  it("acepta el límite decimal de 5 MB y frena un byte adicional antes de subir", async () => {
    inbox(row());
    const post = vi.fn(() => HttpResponse.json({ messageId: "unexpected" }, { status: 202 }));
    server.use(http.post(`${org}/:inbox/conversations/:id/attachments`, post));
    const { user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/chats");
    const fileInput = () => screen.getByLabelText("Adjuntar un archivo", { selector: "input" });
    await screen.findByRole("button", { name: "Adjuntar un archivo" });
    for (const [bytes, allowed] of [[5_000_000, true], [5_000_001, false]] as const) {
      await user.upload(fileInput(), new File([new Uint8Array(bytes)], "limite.jpg", { type: "image/jpeg" }));
      const dialog = await screen.findByRole("dialog", { name: "Mandar un archivo a Martina López" });
      const send = within(dialog).getByRole("button", { name: "Enviar" });
      if (allowed) expect(send).toBeEnabled();
      else {
        expect(send).toBeDisabled();
        expect(within(dialog).getByText(/Una foto puede pesar hasta 5 MB/)).toBeVisible();
        await user.click(send);
      }
      await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));
    }
    expect(post).not.toHaveBeenCalled();
  });

  it("V7F: la fila ofrece acciones sin abrir el hilo y conserva el aviso sin vista previa", async () => {
    asPhone();
    inbox(row({ unread: true, lastMessagePreview: null, assignedToMe: false, assignee: null }));
    const { user, router } = mountWhatsApp(whatsappOwner, "/org/whatsapp/chats");
    const list = await screen.findByRole("list", { name: /conversaciones/i });
    expect(await within(list).findByRole("img", { name: /sin leer/i })).toBeVisible();
    await user.click(within(list).getByRole("button", { name: "Opciones de Martina López" }));
    const menu = await screen.findByRole("dialog");
    expect(within(menu).getByText("Tomar")).toBeVisible();
    expect(within(menu).getByText("Pasar")).toBeVisible();
    expect(router.state.location.pathname).toBe("/org/whatsapp/chats");
  });

  it("la Dueña ve las dos bandejas con su cantidad y la conversación abierta al lado", async () => {
    const requested = inbox(row());
    const { container, user, router } = mountWhatsApp(whatsappOwner, "/org/whatsapp/chats");
    const inboxes = await screen.findByRole("group", { name: "Bandeja" });
    expect(await within(inboxes).findByRole("button", { name: /Clientes\s*5/ })).toHaveAttribute("aria-pressed", "true");
    expect(within(inboxes).getByRole("button", { name: /Internos\s*2/ })).toHaveAttribute("aria-pressed", "false");
    expect(await screen.findByRole("heading", { level: 2, name: "Martina López" })).toBeVisible();
    expect(screen.getByText(/Vinculada a su cuenta · Mayorista/)).toBeVisible();
    expect(screen.getByText("Hola, buen día. Quiero hacer un pedido.")).toBeVisible();
    expect(screen.getByText(/5 conversaciones/)).toBeVisible();
    // «Lo elegido» (142): la conversación abierta lleva el tinte de la marca y una barra de 3 al inicio (.w-conv.on).
    const open = [...container.querySelectorAll("a[aria-current='page']")].find((link) => link.textContent?.includes("Martina López"));
    expect(open).toHaveTextContent("Martina López");
    expect(open).toHaveClass("bg-[var(--marca-t)]", "shadow-[inset_3px_0_0_var(--marca)]");
    expect(await axe(container)).toHaveNoViolations();
    await user.click(within(inboxes).getByRole("button", { name: /Internos/ }));
    await waitFor(() => expect(requested).toContain("internal"));
    expect(router.state.location.search).toBe("?inbox=internal");
  });

  // KAN-30: la lista trae solo los sin tomar de la bandeja abierta y los copia al menú. Al recargar en Clientes (2) con 3
  // en Internos, el menú no se queda con los de Clientes: pide `/untaken` y dice 5.
  it("al recargar en Clientes, el contador del menú suma también los sin tomar de Internos", async () => {
    const conversation = row();
    server.use(
      http.get(`${org}/untaken`, () => HttpResponse.json({ customers: 2, internal: 3 })),
      http.get(`${org}/:inbox/inbox-teams`, () => HttpResponse.json(paged([{ id: "team-ventas", name: "Ventas" }]))),
      http.get(`${org}/:inbox/conversations`, () => HttpResponse.json(list([conversation], { customers: 5, internal: 4, untaken: 2 }))),
      http.get(`${org}/:inbox/conversations/:id`, () => HttpResponse.json(detail(conversation))),
    );
    mountWhatsApp(whatsappOwner, "/org/whatsapp/chats");

    expect(await screen.findByText(/2 sin tomar/)).toBeVisible();
    expect(await screen.findByRole("button", { name: /WhatsApp\s*5/ })).toBeVisible();
    expect(await screen.findByRole("link", { name: /Chats\s*5/ })).toBeVisible();
  });

  // WA-Chats (base de la 12): los filtros en una fila, y la vista previa del último mensaje en un renglón, cortada con «…»
  // (188): es la única excepción al texto entero; el nombre y quién la atiende bajan de renglón.
  it("los filtros van en una fila y la vista previa del último mensaje, en un renglón con «…»", async () => {
    inbox(row());
    const { container } = mountWhatsApp(whatsappOwner, "/org/whatsapp/chats");
    const preview = await screen.findByText("2 cajas de tornillos. ¿Atienden hasta las 18?");
    expect(preview).toHaveAttribute("data-slot", "chat-preview");
    expect(preview).toHaveClass("truncate");
    const list = screen.getByRole("list", { name: /conversaciones/i });
    expect(within(list).getAllByText("Martina López").every((name) => !name.classList.contains("truncate"))).toBe(true);
    const filterRow = container.querySelector('[role="search"] > div')!;
    expect(filterRow).toHaveClass("md:flex-nowrap");
    expect(container.querySelector('[data-slot="filter-pills"]')).toHaveClass("flex-nowrap");
  });

  it("quien atiende solo internos no ve el segmentado y lee solo esa bandeja", async () => {
    const requested = inbox(row({ inbox: "Internal", tags: [], linkedToAccount: false }));
    mountWhatsApp(whatsappMember("whatsapp.internal"), "/org/whatsapp/chats");
    expect(await screen.findByRole("heading", { level: 2, name: "Martina López" })).toBeVisible();
    expect(screen.getByText(/Empleado/)).toBeVisible();
    expect(screen.queryByRole("group", { name: "Bandeja" })).not.toBeInTheDocument();
    // CC14: el filtro «Equipo» lo ve quien atiende la bandeja, con los equipos de esa bandeja.
    const teams = screen.getByRole("button", { name: /Equipo: todos/ });
    expect(teams).toBeVisible();
    expect(new Set(requested)).toEqual(new Set(["internal"]));
    teams.focus();
    await userEvent.setup().keyboard("{Enter}");
    await waitFor(() => expect(new Set(requested)).toEqual(new Set(["internal", "internal/inbox-teams"])));
    // Sin «Atender clientes» no hay ficha de contacto que abrir.
    expect(screen.queryByRole("button", { name: "Acciones de Martina López" })).not.toBeInTheDocument();
  });

  it("tomar un chat que otra persona tomó antes avisa quién y relee la conversación", async () => {
    let reads = 0;
    const untaken = row({ id: "c-nuevo", contactName: null, contactId: null, displayNumber: "+5493515550192", assignee: null, assignedToMe: false, tags: [], linkedToAccount: false });
    inbox(untaken);
    server.use(http.get(`${org}/customers/conversations/c-nuevo`, () => { reads++; return HttpResponse.json(detail(reads > 1 ? { ...untaken, assignee: { id: "tomas", name: "Tomás Acosta" }, assignedToMe: false } : untaken)); }),
      http.post(`${org}/customers/conversations/c-nuevo/take`, () => HttpResponse.json(
        { code: "WhatsApp.Conversation.TakenByOther", detail: "Otra persona tomó esta conversación y tu mensaje no salió.", takenBy: "Tomás Acosta" }, { status: 409 })));
    const { user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/chats");
    await user.click(await screen.findByRole("button", { name: "Tomar" }));
    expect(await screen.findByText("No pudimos tomar el chat: Tomás Acosta lo tomó antes.")).toBeVisible();
    expect(await screen.findByText("Lo atiende Tomás Acosta")).toBeVisible();
    expect(screen.queryByRole("textbox", { name: "Mensaje" })).not.toBeInTheDocument();
  });

  it("si otra persona lo tomó mientras escribía, el mensaje no sale y lo dice", async () => {
    const untaken = row({ assignee: null, assignedToMe: false });
    inbox(untaken);
    let sent = 0;
    server.use(http.post(`${org}/customers/conversations/c-martina/messages`, ({ request }) => {
      sent++;
      expect(request.headers.get("Idempotency-Key")).toBeTruthy();
      return HttpResponse.json({ code: "WhatsApp.Conversation.TakenByOther", takenBy: "Tomás Acosta" }, { status: 409 });
    }));
    const { user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/chats");
    await user.type(await screen.findByRole("textbox", { name: "Mensaje" }), "Hola, Martina");
    await user.click(screen.getByRole("button", { name: "Enviar" }));
    expect(await screen.findByText("No pudimos mandar tu mensaje: Tomás Acosta tomó el chat antes.")).toBeVisible();
    expect(sent).toBe(1);
  });

  it("mandar un mensaje con la ventana cerrada pasa a «Pasaron 24 horas» con su explicación", async () => {
    inbox(row());
    server.use(http.post(`${org}/customers/conversations/c-martina/messages`, () => HttpResponse.json({ code: "WhatsApp.Conversation.WindowClosed" }, { status: 409 })));
    const { user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/chats");
    await user.type(await screen.findByRole("textbox", { name: "Mensaje" }), "Hola{Enter}");
    expect(await screen.findByText("Pasaron 24 horas")).toBeVisible();
    expect(screen.queryByRole("textbox", { name: "Mensaje" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Qué significa" }));
    const notice = await screen.findByRole("dialog", { name: "Pasaron 24 horas" });
    expect(within(notice).getByText(/Martina López escribió por última vez/)).toBeVisible();
    expect(within(notice).getByText("Tocá «Elegir plantilla» y mandale una")).toBeVisible();
  });

  it("pasadas las 24 h solo deja mandar una plantilla, con la vista previa y el costo que manda el back", async () => {
    inbox(row({ windowOpenUntilUtc: closed }));
    const option: WhatsAppTemplateOptionResponse = { templateId: "t-pedido", name: "Pedido listo", category: "Utility",
      body: "Hola {{1}}, tu pedido {{2}} está listo.", variables: ["Nombre", "Número de pedido"], estimatedCost: { amount: 0.0312, currency: "USD" }, isApproximate: false };
    let body: unknown;
    const reference = referenceDataFixture();
    server.use(
      http.get("/api/reference-data", () => HttpResponse.json({ ...reference, currencies: [...reference.currencies,
        { ...reference.currencies[0], code: "USD", name: "Dólar estadounidense", displaySymbol: "US$", symbol: "US$", minorUnits: 2 }] })),
      http.get(`${org}/customers/conversations/c-martina/template-options`, () => HttpResponse.json(paged([option]))),
      http.post(`${org}/customers/conversations/c-martina/templates`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(message({ id: "m-t", kind: "Template", direction: "Outbound", text: "Hola Martina", status: "Pending" }), { status: 201 });
      }),
    );
    const { user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/chats");
    expect(await screen.findByText("Pasaron 24 horas")).toBeVisible();
    expect(screen.queryByRole("textbox", { name: "Mensaje" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Elegir plantilla" }));
    const dialog = await screen.findByRole("dialog", { name: "Mandar plantilla a Martina López" });
    await user.click(within(dialog).getByRole("button", { name: pickerName("Plantilla") }));
    await user.click(await screen.findByRole("option", { name: /Pedido listo/ }));
    await user.type(within(dialog).getByRole("textbox", { name: "Nombre" }), "Martina");
    await user.type(within(dialog).getByRole("textbox", { name: "Número de pedido" }), "1043");
    expect(within(dialog).getByLabelText("Vista previa")).toHaveTextContent("Hola Martina, tu pedido 1043 está listo.");
    // El costo es el que calculó el back, con su moneda: el front no lo redondea ni lo multiplica.
    expect(within(dialog).getByText(/Costo estimado:/)).toHaveTextContent(/US\$\s?0,03/);
    await user.click(within(dialog).getByRole("button", { name: "Mandar" }));
    await waitFor(() => expect(body).toEqual({ templateId: "t-pedido", variables: ["Martina", "1043"] }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Mandar plantilla a Martina López" })).not.toBeInTheDocument());
    expect(await axe(document.body)).toHaveNoViolations();
  });

  // Ninguna elección se descarta en silencio (162): pasar de una plantilla a otra conserva lo escrito en cada una, y se
  // manda solo lo de la elegida, como en «Nueva difusión».
  it("cambiar de plantilla conserva lo escrito en cada una y manda solo lo de la elegida", async () => {
    inbox(row({ windowOpenUntilUtc: closed }));
    const pedido: WhatsAppTemplateOptionResponse = { templateId: "t-pedido", name: "Pedido listo", category: "Utility",
      body: "Hola {{1}}, tu pedido {{2}} está listo.", variables: ["Nombre", "Número de pedido"], estimatedCost: { amount: 30, currency: "ARS" }, isApproximate: false };
    const turno: WhatsAppTemplateOptionResponse = { templateId: "t-turno", name: "Turno confirmado", category: "Utility",
      body: "{{1}}, tu turno es el {{2}}.", variables: ["Nombre", "Día"], estimatedCost: { amount: 30, currency: "ARS" }, isApproximate: false };
    let body: unknown;
    server.use(
      http.get(`${org}/customers/conversations/c-martina/template-options`, () => HttpResponse.json(paged([pedido, turno]))),
      http.post(`${org}/customers/conversations/c-martina/templates`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(message({ id: "m-t", kind: "Template", direction: "Outbound", text: "Hola Martina", status: "Pending" }), { status: 201 });
      }),
    );
    const { user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/chats");
    await user.click(await screen.findByRole("button", { name: "Elegir plantilla" }));
    const dialog = await screen.findByRole("dialog", { name: "Mandar plantilla a Martina López" });
    const choose = async (name: RegExp) => {
      await user.click(within(dialog).getByRole("button", { name: pickerName("Plantilla") }));
      await user.click(await screen.findByRole("option", { name }));
    };
    await choose(/Pedido listo/);
    await user.type(within(dialog).getByRole("textbox", { name: "Nombre" }), "Martina");
    await user.type(within(dialog).getByRole("textbox", { name: "Número de pedido" }), "1043");
    await choose(/Turno confirmado/);
    expect(within(dialog).getByRole("textbox", { name: "Nombre" })).toHaveValue("");
    await user.type(within(dialog).getByRole("textbox", { name: "Día" }), "lunes");
    await choose(/Pedido listo/);
    expect(within(dialog).getByRole("textbox", { name: "Nombre" })).toHaveValue("Martina");
    expect(within(dialog).getByRole("textbox", { name: "Número de pedido" })).toHaveValue("1043");
    await choose(/Turno confirmado/);
    expect(within(dialog).getByRole("textbox", { name: "Día" })).toHaveValue("lunes");
    await choose(/Pedido listo/);
    await user.click(within(dialog).getByRole("button", { name: "Mandar" }));
    await waitFor(() => expect(body).toEqual({ templateId: "t-pedido", variables: ["Martina", "1043"] }));
  });

  it("la nota interna va a notas y nunca sale como mensaje", async () => {
    inbox(row());
    let note: unknown; let messages = 0;
    server.use(
      http.post(`${org}/customers/conversations/c-martina/notes`, async ({ request }) => {
        note = await request.json();
        return HttpResponse.json(message({ id: "m-n", kind: "Note", direction: "Outbound", author: "Lucía Fernández", text: "Confirmar precio" }), { status: 201 });
      }),
      http.post(`${org}/customers/conversations/c-martina/messages`, () => { messages++; return HttpResponse.json({}, { status: 500 }); }),
    );
    const { user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/chats");
    await user.click(await screen.findByRole("button", { name: "Nota interna" }));
    await user.type(screen.getByRole("textbox", { name: "Nota interna" }), "Confirmar precio");
    await user.click(screen.getByRole("button", { name: "Guardar nota" }));
    await waitFor(() => expect(note).toEqual({ text: "Confirmar precio" }));
    expect(messages).toBe(0);
  });

  it("el hilo va del más viejo al más nuevo aunque la página llegue con lo más nuevo primero", async () => {
    inbox(row(), [
      message({ id: "m-bot", direction: "Outbound", text: "Gracias por escribirnos.", status: "Delivered", createdAtUtc: "2026-10-12T13:40:00Z" }),
      message({ id: "m-hola", text: "Hola, buen día.", createdAtUtc: "2026-10-12T13:39:00Z" }),
    ]);
    mountWhatsApp(whatsappOwner, "/org/whatsapp/chats");
    const log = await screen.findByRole("log");
    const hola = await within(log).findByText("Hola, buen día.");
    const bot = within(log).getByText("Gracias por escribirnos.");
    expect(hola.compareDocumentPosition(bot) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  // Decisión 2 de los arreglos de la revisión: lo que la organización mandó desde la app del celular, en coexistencia, dice
  // «Enviado desde el celular» donde va el autor, en escritorio y en el teléfono; no pasa por respuesta del bot.
  it.each([["en escritorio", false], ["en el teléfono", true]] as const)("lo mandado desde el celular dice «Enviado desde el celular», no «Respuesta automática»: %s", async (_where, onPhone) => {
    if (onPhone) asPhone();
    inbox(row(), [message(), message({ id: "m-cel", direction: "Outbound", text: "Sí, te las preparo.", status: "Delivered", sentFromPhone: true,
      createdAtUtc: "2026-10-12T13:43:00Z" })]);
    const { user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/chats");
    if (onPhone) await user.click(await screen.findByRole("link", { name: /Martina López/ }));
    const log = await screen.findByRole("log", { name: "Mensajes con Martina López" });
    expect(await within(log).findByText(/^Enviado desde el celular · /)).toBeVisible();
    expect(within(log).queryByText(/Respuesta automática/)).not.toBeInTheDocument();
  });

  // WA-Chats-Base2 (0066 §3): «No se pudo mandar» lleva debajo su motivo, en su propio renglón, con el texto que manda el back.
  it.each(sendFailures)("«No se pudo mandar» lleva debajo su motivo: %s", async (_code, reason) => {
    inbox(row(), [message(), message({ id: "m-2", direction: "Outbound", author: "Lucía Fernández", text: "Sí, hasta las 18. ¿Te las preparo?",
      status: "Failed", failureReason: reason, createdAtUtc: "2026-10-12T13:43:00Z" })]);
    mountWhatsApp(whatsappOwner, "/org/whatsapp/chats");
    const log = await screen.findByRole("log", { name: "Mensajes con Martina López" });
    const failed = await within(log).findByText("No se pudo mandar");
    expect(failed.nextElementSibling?.textContent).toBe(reason);
    expect(within(log).getByText(reason)).toBeVisible();
  });

  // WA-Chats-Base2 (0066): un mensaje «Sin confirmar» lleva su (i) y «Marcar como revisado», que lo marca sin reenviarlo;
  // revisado, dice quién y cuándo, sin la (i).
  it("«Sin confirmar» lleva su (i) y «Marcar como revisado»; revisado, quién y cuándo", async () => {
    const sent = message({ id: "m-2", direction: "Outbound", author: "Lucía Fernández", text: "Sí, hasta las 18. ¿Te las preparo?",
      status: "Uncertain", createdAtUtc: "2026-10-12T13:43:00Z" });
    let reviewed = false;
    const reviews: string[] = [];
    inbox(row(), [message(), sent]);
    server.use(
      http.get(`${org}/:inbox/conversations/:id`, () => HttpResponse.json(detail(row(), [message(), reviewed
        ? { ...sent, reviewedByName: "Ana Gómez", reviewedAtUtc: "2026-11-19T17:35:00Z" } : sent]))),
      http.post(`${org}/customers/conversations/c-martina/messages/m-2/review`, ({ request }) => {
        reviews.push(request.headers.get("Idempotency-Key") ?? "sin clave");
        reviewed = true;
        return HttpResponse.json({ ...sent, reviewedByName: "Ana Gómez", reviewedAtUtc: "2026-11-19T17:35:00Z" });
      }),
    );
    const { container, user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/chats");
    const log = await screen.findByRole("log", { name: "Mensajes con Martina López" });
    expect(await within(log).findByText("Sin confirmar")).toBeVisible();
    expect(within(log).queryByText("No se pudo mandar")).not.toBeInTheDocument();
    const info = within(log).getByRole("button", { name: "Más información sobre Sin confirmar" });
    expect(info).toHaveAccessibleDescription(/No sabemos si salió: WhatsApp no confirmó el envío\..*Marcarlo como revisado no lo reenvía\./u);
    expect(await axe(container)).toHaveNoViolations();
    await user.click(within(log).getByRole("button", { name: "Marcar como revisado" }));
    expect(await within(log).findByText("Lo revisó Ana Gómez · 19/11/2026, 14:35")).toBeVisible();
    expect(reviews).toEqual(["sin clave"]);
    expect(within(log).getByText("Sin confirmar")).toBeVisible();
    expect(within(log).queryByRole("button", { name: "Marcar como revisado" })).not.toBeInTheDocument();
    expect(within(log).queryByRole("button", { name: "Más información sobre Sin confirmar" })).not.toBeInTheDocument();
  });

  it("si el mensaje ya no está «Sin confirmar», el 409 se avisa y el chat se relee", async () => {
    const sent = message({ id: "m-2", direction: "Outbound", author: "Lucía Fernández", text: "Sí, hasta las 18.", status: "Uncertain", createdAtUtc: "2026-10-12T13:43:00Z" });
    let delivered = false;
    inbox(row(), [message(), sent]);
    server.use(
      http.get(`${org}/:inbox/conversations/:id`, () => HttpResponse.json(detail(row(), [message(), delivered ? { ...sent, status: "Delivered" } : sent]))),
      http.post(`${org}/customers/conversations/c-martina/messages/m-2/review`, () => {
        delivered = true;
        return HttpResponse.json({ code: "WhatsApp.Message.NotUncertain", detail: "El mensaje ya no está sin confirmar.", status: 409 }, { status: 409 });
      }),
    );
    const { user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/chats");
    const log = await screen.findByRole("log", { name: "Mensajes con Martina López" });
    await user.click(await within(log).findByRole("button", { name: "Marcar como revisado" }));
    expect(await screen.findByText("El mensaje ya no está sin confirmar.")).toBeVisible();
    await waitFor(() => expect(within(log).queryByText("Sin confirmar")).not.toBeInTheDocument());
  });

  it("lo que se escribe mientras sale un mensaje no se borra cuando ese mensaje termina", async () => {
    inbox(row());
    let release!: () => void;
    const answered = new Promise<void>((resolve) => { release = resolve; });
    server.use(http.post(`${org}/customers/conversations/c-martina/messages`, async () => {
      await answered;
      return HttpResponse.json(message({ id: "m-a", direction: "Outbound", author: "Lucía Fernández", text: "Primero", status: "Pending" }), { status: 201 });
    }));
    const { user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/chats");
    const field = await screen.findByRole("textbox", { name: "Mensaje" });
    await user.type(field, "Primero{Enter}");
    await user.clear(field);
    await user.type(field, "Segundo");
    release();
    await waitFor(() => expect(screen.getByRole("button", { name: "Enviar" })).not.toHaveAttribute("aria-busy", "true"));
    expect(field).toHaveValue("Segundo");
  });

  it("con el número desconectado solo se lee: sin escribir, sin nota, sin tomar ni pasar", async () => {
    inbox(row({ readOnly: true, assignee: null, assignedToMe: false, channel: { id: "number-delta", displayNumber: "+5493515550200", status: "Disconnected" } }),
      [message(), message({ id: "m-2", kind: "Media", mediaKind: "Audio", text: null })]);
    const { user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/chats");
    expect(await screen.findByText("Número desconectado")).toBeVisible();
    expect(screen.getByText("Mandó un audio")).toBeVisible();
    expect(screen.queryByRole("textbox", { name: "Mensaje" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Nota interna" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Tomar" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Pasar" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Qué significa" }));
    const notice = await screen.findByRole("dialog", { name: "Martina López escribió a un número desconectado" });
    // CC13: el aviso nombra el número de la organización, como el tablero.
    expect(within(notice).getByText(/está desconectado/)).toHaveTextContent(/555-0200/);
  });

  // D1: sin medio de pago se responde igual dentro de las 24 h (hasta el tope gratis, que dice el back con su 409); pasadas,
  // solo queda una plantilla, que exige medio de pago: el chat lo dice desde que se abre, con su número en el aviso.
  it("un número sin medio de pago deja responder dentro de las 24 h y, pasadas, lo dice desde que se abre", async () => {
    const missing = { channel: { id: "number-delta", displayNumber: "+5493515550200", status: "PaymentMissing" as const } };
    inbox(row(missing));
    const first = mountWhatsApp(whatsappOwner, "/org/whatsapp/chats");
    expect(await screen.findByRole("textbox", { name: "Mensaje" })).toBeVisible();
    expect(screen.queryByText("Sin medio de pago")).not.toBeInTheDocument();
    first.unmount();

    inbox(row({ ...missing, windowOpenUntilUtc: closed }));
    const { user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/chats");
    expect(await screen.findByText("Sin medio de pago")).toBeVisible();
    expect(screen.queryByRole("textbox", { name: "Mensaje" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Elegir plantilla" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Qué significa" }));
    const notice = await screen.findByRole("dialog", { name: "No se puede responder a Martina López" });
    expect(within(notice).getByText("Falta medio de pago en Meta")).toBeVisible();
    expect(within(notice).getByText(/solo se puede mandar una plantilla/)).toHaveTextContent(/555-0200/);
  });

  it("pasar a otro equipo manda la versión de la fila y relee la bandeja", async () => {
    inbox(row());
    let body: unknown;
    server.use(
      http.get(`${org}/customers/conversations/c-martina/transfer-options/teams`, () => HttpResponse.json(paged([{ id: "team-soporte", name: "Soporte", memberCount: 2 }]))),
      http.get(`${org}/customers/conversations/c-martina/transfer-options/people`, () => HttpResponse.json(paged([{ id: "carolina", name: "Carolina Vega", takenCount: 3 }]))),
      http.post(`${org}/customers/conversations/c-martina/transfer`, async ({ request }) => { body = await request.json(); return HttpResponse.json(row({ team: { id: "team-soporte", name: "Soporte" } })); }),
    );
    const { user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/chats");
    // Los desplegables de Radix se abren con el teclado (tests.md).
    (await screen.findByRole("button", { name: "Pasar" })).focus();
    await user.keyboard("{Enter}");
    const menu = await screen.findByRole("menu");
    expect(within(menu).getByText("Personas de Ventas")).toBeVisible();
    expect(within(menu).getByText("3 chats tomados")).toBeVisible();
    await user.click(within(menu).getByRole("menuitem", { name: /Soporte/ }));
    await waitFor(() => expect(body).toEqual({ teamId: "team-soporte", version: 3 }));
  });

  // R05 (datos-y-api): si la respuesta se pierde, repetir el mismo texto conserva la clave y corregirlo es otro mensaje.
  it("mandar: respuesta perdida, reintento idéntico con la misma clave y corrección con otra", async () => {
    inbox(row());
    const sent: { key: string | null; text: unknown }[] = [];
    server.use(http.post(`${org}/customers/conversations/c-martina/messages`, async ({ request }) => {
      const body = await request.json() as { text?: unknown };
      sent.push({ key: request.headers.get("Idempotency-Key"), text: body.text });
      return sent.length < 3 ? HttpResponse.error() : HttpResponse.json(message({ id: "m-s", direction: "Outbound", text: String(body.text), status: "Pending" }), { status: 201 });
    }));
    const { user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/chats");
    const box = await screen.findByRole("textbox", { name: "Mensaje" });
    await user.type(box, "Hola");
    await user.click(screen.getByRole("button", { name: "Enviar" }));
    await waitFor(() => expect(sent).toHaveLength(1));
    await waitFor(() => expect(screen.getByRole("button", { name: "Enviar" })).toBeEnabled());
    await user.click(screen.getByRole("button", { name: "Enviar" }));
    await waitFor(() => expect(sent).toHaveLength(2));
    await waitFor(() => expect(screen.getByRole("button", { name: "Enviar" })).toBeEnabled());
    await user.type(box, ", Martina");
    await user.click(screen.getByRole("button", { name: "Enviar" }));
    await waitFor(() => expect(box).toHaveValue(""));
    expect(sent.map((call) => call.text)).toEqual(["Hola", "Hola", "Hola, Martina"]);
    expect(sent[1].key).toBe(sent[0].key);
    expect(sent[2].key).not.toBe(sent[0].key);
  });

  it("indica costo aproximado y «Sin tarifa disponible» al elegir plantilla sin tarifa propia o sin tarifas", async () => {
    inbox(row({ windowOpenUntilUtc: closed }));
    const approx: WhatsAppTemplateOptionResponse = { templateId: "t-approx", name: "Aviso respaldo", category: "Utility",
      body: "Hola {{1}}.", variables: ["Nombre"], estimatedCost: { amount: 30, currency: "ARS" }, isApproximate: true };
    const missing: WhatsAppTemplateOptionResponse = { templateId: "t-none", name: "Sin tarifa", category: "Utility",
      body: "Hola.", variables: [], estimatedCost: null, isApproximate: false };
    server.use(
      http.get(`${org}/customers/conversations/c-martina/template-options`, () => HttpResponse.json(paged([approx, missing]))),
    );
    const { user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/chats");
    await user.click(await screen.findByRole("button", { name: "Elegir plantilla" }));
    const dialog = await screen.findByRole("dialog", { name: "Mandar plantilla a Martina López" });
    await user.click(within(dialog).getByRole("button", { name: pickerName("Plantilla") }));
    await user.click(await screen.findByRole("option", { name: /Aviso respaldo/ }));
    expect(within(dialog).getByText(/Costo aproximado \(tarifa de respaldo\):/)).toBeVisible();

    await user.click(within(dialog).getByRole("button", { name: pickerName("Plantilla") }));
    await user.click(await screen.findByRole("option", { name: /Sin tarifa/ }));
    expect(within(dialog).getByText(/Sin tarifa disponible/)).toBeVisible();
  });

  // R05: lo mismo con una plantilla: otra variable es otro envío con otra clave.
  it("plantilla: respuesta perdida, reintento idéntico con la misma clave y corrección con otra", async () => {
    inbox(row({ windowOpenUntilUtc: closed }));
    const option: WhatsAppTemplateOptionResponse = { templateId: "t-pedido", name: "Pedido listo", category: "Utility",
      body: "Hola {{1}}.", variables: ["Nombre"], estimatedCost: { amount: 10, currency: "ARS" }, isApproximate: false };
    const sent: { key: string | null; variables: unknown }[] = [];
    server.use(
      http.get(`${org}/customers/conversations/c-martina/template-options`, () => HttpResponse.json(paged([option]))),
      http.post(`${org}/customers/conversations/c-martina/templates`, async ({ request }) => {
        const body = await request.json() as { variables?: unknown };
        sent.push({ key: request.headers.get("Idempotency-Key"), variables: body.variables });
        return sent.length < 3 ? HttpResponse.error() : HttpResponse.json(message({ id: "m-t", kind: "Template", direction: "Outbound", text: "Hola", status: "Pending" }), { status: 201 });
      }),
    );
    const { user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/chats");
    await user.click(await screen.findByRole("button", { name: "Elegir plantilla" }));
    const dialog = await screen.findByRole("dialog", { name: "Mandar plantilla a Martina López" });
    await user.click(within(dialog).getByRole("button", { name: pickerName("Plantilla") }));
    await user.click(await screen.findByRole("option", { name: /Pedido listo/ }));
    const name = within(dialog).getByRole("textbox", { name: "Nombre" });
    await user.type(name, "Martina");
    const send = () => user.click(within(dialog).getByRole("button", { name: "Mandar" }));
    await send();
    await waitFor(() => expect(sent).toHaveLength(1));
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "Mandar" })).toBeEnabled());
    await send();
    await waitFor(() => expect(sent).toHaveLength(2));
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "Mandar" })).toBeEnabled());
    await user.type(name, " López");
    await send();
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Mandar plantilla a Martina López" })).not.toBeInTheDocument());
    expect(sent.map((call) => call.variables)).toEqual([["Martina"], ["Martina"], ["Martina López"]]);
    expect(sent[1].key).toBe(sent[0].key);
    expect(sent[2].key).not.toBe(sent[0].key);
  });

  // R01 (formularios, concurrencia): «Pasar» manda la versión de cuando se abrió, aunque el sondeo relea la fila con el menú
  // o la hoja abiertos; si otra persona la cambió, el back responde 409 y no se pisa ese cambio.
  it.each([["la compu", false], ["el teléfono", true]] as const)("en %s, pasar manda la versión de apertura aunque llegue una relectura", async (_, phone) => {
    if (phone) asPhone();
    let current = row();
    const bodies: unknown[] = [];
    server.use(
      http.get(`${org}/untaken`, () => HttpResponse.json({ customers: 2, internal: 0 })),
      http.get(`${org}/:inbox/inbox-teams`, () => HttpResponse.json(paged([{ id: "team-ventas", name: "Ventas" }]))),
      http.get(`${org}/:inbox/conversations`, () => HttpResponse.json(list([current]))),
      http.get(`${org}/:inbox/conversations/:id`, () => HttpResponse.json(detail(current))),
      http.get(`${org}/customers/conversations/c-martina/transfer-options/teams`, () => HttpResponse.json(paged([{ id: "team-soporte", name: "Soporte", memberCount: 2 }]))),
      http.get(`${org}/customers/conversations/c-martina/transfer-options/people`, () => HttpResponse.json(paged([]))),
      http.post(`${org}/customers/conversations/c-martina/transfer`, async ({ request }) => {
        bodies.push(await request.json());
        return HttpResponse.json({ code: "General.ConcurrencyConflict", detail: "Otra persona cambió este chat." }, { status: 409 });
      }),
    );
    const { user, client } = mountWhatsApp(whatsappOwner, phone ? "/org/whatsapp/chats/c-martina" : "/org/whatsapp/chats");
    if (phone) {
      (await screen.findByRole("button", { name: "Acciones de Martina López" })).focus();
      await user.keyboard("{Enter}");
      await user.click(await screen.findByRole("menuitem", { name: "Pasar" }));
      await screen.findByRole("dialog", { name: "Pasar a" });
    } else {
      (await screen.findByRole("button", { name: "Pasar" })).focus();
      await user.keyboard("{Enter}");
      await screen.findByRole("menu");
    }
    // Llega la relectura: otra persona lo tomó y la fila pasa a la versión 4.
    current = row({ version: 4, assignee: { id: "otra", name: "Tomás Acosta" }, assignedToMe: false });
    await client.invalidateQueries();
    await waitFor(() => expect(client.getQueriesData<{ conversation: { version: number } }>({ predicate: (query) => query.queryKey.includes("c-martina") })
      .some(([, data]) => data?.conversation?.version === 4)).toBe(true));
    await user.click(await screen.findByRole(phone ? "button" : "menuitem", { name: /Soporte/ }));
    await waitFor(() => expect(bodies).toEqual([{ teamId: "team-soporte", version: 3 }]));
    expect(await screen.findByText("Otra persona cambió este chat.")).toBeVisible();
  });

  it("V7F: en un panel angosto de escritorio espera la elección y vuelve a la búsqueda", async ({ onTestFinished }) => {
    const width = vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(392);
    onTestFinished(() => { width.mockRestore(); });
    inbox(row());
    const { user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/chats?search=Martina");
    const link = await screen.findByRole("link", { name: /Martina López/ });
    expect(link).not.toHaveAttribute("aria-current");
    expect(screen.queryByRole("log")).not.toBeInTheDocument();
    await user.click(link);
    expect(await screen.findByRole("log", { name: "Mensajes con Martina López" })).toBeVisible();
    expect(screen.queryByRole("list", { name: "Conversaciones" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("link", { name: "Volver a Chats" }));
    expect(await screen.findByRole("searchbox", { name: "Buscar por nombre o número" })).toHaveValue("Martina");
    expect(screen.queryByRole("log")).not.toBeInTheDocument();
  });

  it("en el teléfono la bandeja es una lista y la conversación, otra pantalla", async () => {
    asPhone();
    inbox(row());
    const { container, user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/chats");
    const link = await screen.findByRole("link", { name: /Martina López/ });
    expect(screen.queryByRole("log")).not.toBeInTheDocument();
    const tools = screen.getByRole("search", { name: "Filtros de chats" });
    const filter = within(tools).getByRole("button", { name: "Filtros de chats" });
    await user.click(filter);
    await user.keyboard("{Escape}");
    await waitFor(() => expect(filter).toHaveFocus());
    const search = within(tools).getByRole("searchbox", { name: "Buscar por nombre o número" });
    await user.click(search);
    await user.paste("Martina");
    expect(link.querySelector("time")).toHaveTextContent(/12\/10\/2026.*10:42/);
    expect(await axe(container)).toHaveNoViolations();
    await user.click(link);
    expect(await screen.findByRole("log", { name: "Mensajes con Martina López" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Volver a Chats" })).toBeVisible();
    expect(screen.getByRole("textbox", { name: "Mensaje" })).toBeVisible();
    await user.click(screen.getByRole("link", { name: "Volver a Chats" }));
    expect(await screen.findByRole("searchbox", { name: "Buscar por nombre o número" })).toHaveValue("Martina");
  });

  // KAN-93: un 409 WindowClosed no deja la caja trabada si el contacto vuelve a escribir y abre una ventana futura nueva.
  it("tras 409 WindowClosed, un refresco con una ventana futura nueva vuelve a habilitar la caja", async () => {
    let current = row({ windowOpenUntilUtc: "2999-01-01T00:00:00Z" });
    inbox(current);
    server.use(
      http.get(`${org}/:inbox/conversations`, () => HttpResponse.json(list([current]))),
      http.get(`${org}/:inbox/conversations/:id`, () => HttpResponse.json(detail(current))),
      http.post(`${org}/customers/conversations/c-martina/messages`, () => HttpResponse.json({ code: "WhatsApp.Conversation.WindowClosed" }, { status: 409 })),
    );
    const { user, client } = mountWhatsApp(whatsappOwner, "/org/whatsapp/chats");
    await user.type(await screen.findByRole("textbox", { name: "Mensaje" }), "Hola{Enter}");
    expect(await screen.findByText("Pasaron 24 horas")).toBeVisible();
    expect(screen.queryByRole("textbox", { name: "Mensaje" })).not.toBeInTheDocument();

    current = row({ windowOpenUntilUtc: "2999-01-02T00:00:00Z" });
    await client.invalidateQueries();
    const box = await screen.findByRole("textbox", { name: "Mensaje" });
    expect(box).toBeVisible();
    expect(box).toHaveValue("Hola");
    expect(screen.queryByText("Pasaron 24 horas")).not.toBeInTheDocument();
  });

  // KAN-93: un 409 PaymentRequired deja de bloquear cuando el canal sale de PaymentMissing y vuelve a Connected.
  it("tras 409 PaymentRequired, un refresco con el canal Connected vuelve a habilitar la caja", async () => {
    let current = row({ channel: { id: "number-delta", displayNumber: "+5493515550200", status: "PaymentMissing" } });
    inbox(current);
    server.use(
      http.get(`${org}/:inbox/conversations`, () => HttpResponse.json(list([current]))),
      http.get(`${org}/:inbox/conversations/:id`, () => HttpResponse.json(detail(current))),
      http.post(`${org}/customers/conversations/c-martina/messages`, () => HttpResponse.json({ code: "WhatsApp.Conversation.PaymentRequired" }, { status: 409 })),
    );
    const { user, client } = mountWhatsApp(whatsappOwner, "/org/whatsapp/chats");
    await user.type(await screen.findByRole("textbox", { name: "Mensaje" }), "Hola{Enter}");
    expect(await screen.findByText("Sin medio de pago")).toBeVisible();
    expect(screen.queryByRole("textbox", { name: "Mensaje" })).not.toBeInTheDocument();

    current = row({ channel: { id: "number-delta", displayNumber: "+5493515550200", status: "Connected" } });
    await client.invalidateQueries();
    expect(await screen.findByRole("textbox", { name: "Mensaje" })).toBeVisible();
    expect(screen.queryByText("Sin medio de pago")).not.toBeInTheDocument();
  });

  // KAN-93: si otra persona toma el chat mientras se redacta, el borrador se conserva (incluso si se guarda una nota) y vuelve al recuperarlo.
  it("conserva el borrador del mensaje si otra persona toma el chat y luego vuelve a estar disponible", async () => {
    let current = row();
    inbox(current);
    server.use(
      http.get(`${org}/:inbox/conversations`, () => HttpResponse.json(list([current]))),
      http.get(`${org}/:inbox/conversations/:id`, () => HttpResponse.json(detail(current))),
      http.post(`${org}/customers/conversations/c-martina/notes`, async ({ request }) => {
        const body = await request.json() as { text: string };
        return HttpResponse.json(message({ id: "m-note", kind: "Note", direction: "Outbound", author: "Lucía Fernández", text: body.text }), { status: 201 });
      }),
    );
    const { user, client } = mountWhatsApp(whatsappOwner, "/org/whatsapp/chats");
    const box = await screen.findByRole("textbox", { name: "Mensaje" });
    await user.type(box, "Te confirmo el envío");

    current = row({ assignee: { id: "tomas", name: "Tomás Acosta" }, assignedToMe: false });
    await client.invalidateQueries();
    expect(await screen.findByText("Lo atiende Tomás Acosta")).toBeVisible();
    expect(screen.queryByRole("textbox", { name: "Mensaje" })).not.toBeInTheDocument();

    // Escribir y guardar una nota interna mientras tanto no mezcla ni borra el borrador del mensaje.
    await user.click(screen.getByRole("button", { name: "Nota interna" }));
    const noteBox = screen.getByRole("textbox", { name: "Nota interna" });
    expect(noteBox).toHaveValue("");
    await user.type(noteBox, "Avisar a Tomás");
    await user.click(screen.getByRole("button", { name: "Guardar nota" }));
    await waitFor(() => expect(screen.queryByRole("textbox", { name: "Nota interna" })).not.toBeInTheDocument());

    current = row({ assignee: { id: whatsappOwner.id, name: "Lucía Fernández" }, assignedToMe: true });
    await client.invalidateQueries();
    expect(await screen.findByRole("textbox", { name: "Mensaje" })).toHaveValue("Te confirmo el envío");
  });

  // KAN-28: el hilo acumula páginas sucesivas sin tope en 100 mensajes.
  it("ver mensajes anteriores acumula páginas hasta mostrar los 150 mensajes del hilo", async () => {
    const allMessages = Array.from({ length: 150 }, (_, index) => {
      const number = 150 - index;
      return message({ id: `m-${number}`, text: `Mensaje ${number}`, createdAtUtc: isoMinute(number - 1) });
    });
    const current = row();
    inbox(current);
    server.use(
      http.get(`${org}/:inbox/conversations/:id`, ({ request }) =>
        HttpResponse.json({ conversation: current, messages: slicePage(allMessages, request.url) })),
    );
    const { user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/chats");
    const log = await screen.findByRole("log", { name: "Mensajes con Martina López" });
    expect(await within(log).findByText("Mensaje 150")).toBeVisible();
    expect(within(log).getByText("Mensaje 101")).toBeVisible();
    expect(within(log).queryByText("Mensaje 1")).not.toBeInTheDocument();

    await user.click(within(log).getByRole("button", { name: "Ver mensajes anteriores" }));
    expect(await within(log).findByText("Mensaje 51")).toBeVisible();
    expect(within(log).getByText("Mensaje 150")).toBeVisible();
    expect(within(log).getByRole("button", { name: "Ver mensajes anteriores" })).toBeVisible();

    await user.click(within(log).getByRole("button", { name: "Ver mensajes anteriores" }));
    const oldest = await within(log).findByText("Mensaje 1");
    const newest = within(log).getByText("Mensaje 150");
    expect(oldest.compareDocumentPosition(newest) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(log).queryByRole("button", { name: "Ver mensajes anteriores" })).not.toBeInTheDocument();
  });

  // KAN-28: «Cargar más» en la bandeja acumula páginas sin reemplazar las primeras 100 conversaciones.
  it("cargar más en la bandeja acumula las 150 conversaciones sin reemplazar las primeras", async () => {
    const allRows = Array.from({ length: 150 }, (_, index) => {
      const number = index + 1;
      return row({ id: `c-${number}`, contactName: `Contacto ${number}`, lastMessageAtUtc: isoMinute(150 - number) });
    });
    inbox(allRows[0]);
    server.use(
      http.get(`${org}/:inbox/conversations`, ({ request }) =>
        HttpResponse.json({ conversations: slicePage(allRows, request.url), counts: { customers: 150, internal: 0, untaken: 0 } })),
      http.get(`${org}/:inbox/conversations/:id`, ({ params }) => {
        const found = allRows.find((item) => item.id === params.id) ?? allRows[0];
        return HttpResponse.json(detail(found));
      }),
    );
    const { user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/chats");
    const ul = await screen.findByRole("list", { name: "Conversaciones" });
    await waitFor(() => expect(within(ul).getAllByRole("listitem")).toHaveLength(50));
    expect(within(ul).getByText("Contacto 1")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Cargar más" }));
    await waitFor(() => expect(within(ul).getAllByRole("listitem")).toHaveLength(100));
    expect(within(ul).getByText("Contacto 1")).toBeVisible();
    expect(within(ul).getByText("Contacto 100")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Cargar más" }));
    await waitFor(() => expect(within(ul).getAllByRole("listitem")).toHaveLength(150));
    expect(within(ul).getByText("Contacto 1")).toBeVisible();
    expect(within(ul).getByText("Contacto 100")).toBeVisible();
    expect(within(ul).getByText("Contacto 150")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Cargar más" })).not.toBeInTheDocument();
  });

  // «Lo que carga no mueve lo que ya se ve» (datos-y-api): mientras llega la búsqueda, la bandeja, el resumen y el chat
  // abierto (con lo que se estaba escribiendo) siguen ahí.
  it("buscar no vacía la bandeja ni cierra el chat abierto mientras llega la respuesta", async () => {
    const martina = row();
    const perez = row({ id: "c-perez", contactName: "Juan Pérez", contactId: "contact-perez" });
    inbox(martina);
    let release!: () => void;
    const searched = new Promise<void>((resolve) => { release = resolve; });
    const searches: string[] = [];
    server.use(http.get(`${org}/:inbox/conversations`, async ({ request }) => {
      const search = new URL(request.url).searchParams.get("search");
      if (!search) return HttpResponse.json(list([martina]));
      searches.push(search);
      await searched;
      return HttpResponse.json(list([perez]));
    }));
    const { user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/chats");
    const composer = await screen.findByRole("textbox", { name: "Mensaje" });
    await user.type(composer, "Te paso el precio");

    await user.type(screen.getByRole("searchbox", { name: "Buscar por nombre o número" }), "pere");
    await waitFor(() => expect(searches).toEqual(["pere"]));
    const ul = screen.getByRole("list", { name: "Conversaciones" });
    expect(within(ul).getByText("Martina López")).toBeVisible();
    expect(screen.getByText(/5 conversaciones/)).toBeVisible();
    expect(screen.getByRole("heading", { level: 2, name: "Martina López" })).toBeVisible();
    expect(screen.getByRole("textbox", { name: "Mensaje" })).toHaveValue("Te paso el precio");
    expect(screen.queryByText("Cargando…")).not.toBeInTheDocument();

    release();
    expect(await within(ul).findByText("Juan Pérez")).toBeVisible();
  });

  it("con el canal en ReconnectRequired muestra «Número para reconectar», conserva notas internas, avisa en diálogo y recupera al reconectarse", async () => {
    let current = row();
    inbox(current);
    server.use(
      http.get(`${org}/:inbox/conversations`, () => HttpResponse.json(list([current]))),
      http.get(`${org}/:inbox/conversations/:id`, () => HttpResponse.json(detail(current))),
      http.post(`${org}/customers/conversations/c-martina/messages`, () => {
        current = row({ channel: { id: "number-delta", displayNumber: "+5493515550200", status: "ReconnectRequired" } });
        return HttpResponse.json({ code: "WhatsApp.Conversation.ReconnectRequired" }, { status: 409 });
      }),
    );
    const { container, user, client } = mountWhatsApp(whatsappOwner, "/org/whatsapp/chats");
    await user.type(await screen.findByRole("textbox", { name: "Mensaje" }), "Hola{Enter}");
    expect(await screen.findByText("Número para reconectar")).toBeVisible();
    expect(screen.getByRole("button", { name: "Nota interna" })).toBeVisible();
    expect(await axe(container)).toHaveNoViolations();

    await user.click(screen.getByRole("button", { name: "Qué significa" }));
    const notice = await screen.findByRole("dialog", { name: "No se puede responder a Martina López" });
    expect(within(notice).getByText((_, node) => node?.tagName === "STRONG" && node.textContent === "0351 15-555-0200 necesita reconectarse")).toBeVisible();
    expect(within(notice).getByText("Meta dejó de aceptar su permiso. Los mensajes siguen llegando")).toBeVisible();
    await user.click(within(notice).getByRole("button", { name: "Entendido" }));

    current = row({ channel: { id: "number-delta", displayNumber: "+5493515550200", status: "Connected" } });
    await client.invalidateQueries();
    expect(await screen.findByRole("textbox", { name: "Mensaje" })).toHaveValue("Hola");
  });

  it("TemplateDialog muestra restricción con fecha (y respaldo sin fecha) en 409 WhatsApp.Conversation.NumberRestricted", async () => {
    inbox(row({ windowOpenUntilUtc: closed }));
    const option: WhatsAppTemplateOptionResponse = { templateId: "t-pedido", name: "Pedido listo", category: "Utility",
      body: "Hola {{1}}.", variables: ["Nombre"], estimatedCost: { amount: 10, currency: "ARS" }, isApproximate: false };
    const responses = [
      HttpResponse.json({ code: "WhatsApp.Conversation.NumberRestricted", restrictedUntilUtc: "2026-12-05T12:00:00Z" }, { status: 409 }),
      HttpResponse.json({ code: "WhatsApp.Conversation.NumberRestricted", restrictedUntilUtc: null }, { status: 409 }),
    ];
    server.use(
      http.get(`${org}/customers/conversations/c-martina/template-options`, () => HttpResponse.json(paged([option]))),
      http.post(`${org}/customers/conversations/c-martina/templates`, () => responses.shift()),
    );
    const { user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/chats");
    await user.click(await screen.findByRole("button", { name: "Elegir plantilla" }));
    const dialog = await screen.findByRole("dialog", { name: "Mandar plantilla a Martina López" });
    await user.click(within(dialog).getByRole("button", { name: pickerName("Plantilla") }));
    await user.click(await screen.findByRole("option", { name: /Pedido listo/ }));
    await user.type(within(dialog).getByRole("textbox", { name: "Nombre" }), "Martina");

    await user.click(within(dialog).getByRole("button", { name: "Mandar" }));
    expect(await within(dialog).findByText("Meta restringió 0351 15-555-0200 hasta el 05/12/2026. No se pueden mandar plantillas.")).toBeVisible();
    expect(await axe(dialog)).toHaveNoViolations();

    await user.click(within(dialog).getByRole("button", { name: "Mandar" }));
    expect(await within(dialog).findByText("Meta restringió 0351 15-555-0200. No se pueden mandar plantillas.")).toBeVisible();
  });

  // KAN-282: sin conversación en la dirección, una relectura donde otro cliente pasa primero no cambia el chat abierto ni borra el borrador.
  it("en escritorio sin conversación en la URL, mantiene el chat inicial y su borrador aunque otro pase primero", async () => {
    const martina = row();
    const perez = row({
      id: "c-perez", contactName: "Juan Pérez", contactId: "contact-perez",
      lastMessagePreview: "Recién te escribo", lastMessageAtUtc: "2026-10-12T13:50:00Z",
    });
    let reordered = false;
    let sentTo: string | null = null;
    inbox(martina);
    server.use(
      http.get(`${org}/:inbox/conversations`, () => HttpResponse.json(list(reordered ? [perez, martina] : [martina, perez]))),
      http.get(`${org}/:inbox/conversations/:id`, ({ params }) => HttpResponse.json(detail(params.id === "c-perez" ? perez : martina))),
      http.post(`${org}/:inbox/conversations/:id/messages`, ({ params }) => {
        sentTo = String(params.id);
        return HttpResponse.json(message({ id: "m-sent", direction: "Outbound", text: "Te paso el total" }), { status: 201 });
      }),
    );

    const { client, user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/chats");
    const composer = await screen.findByRole("textbox", { name: "Mensaje" });
    await user.type(composer, "Te paso el total");

    reordered = true;
    await client.invalidateQueries({ queryKey: ["whatsapp", "chats"] });

    const ul = screen.getByRole("list", { name: "Conversaciones" });
    await waitFor(() => expect(within(ul).getAllByRole("listitem")[0]).toHaveTextContent("Juan Pérez"));
    expect(screen.getByRole("heading", { level: 2, name: "Martina López" })).toBeVisible();
    expect(within(ul).getByRole("link", { current: "page" })).toHaveTextContent("Martina López");
    expect(screen.getByRole("textbox", { name: "Mensaje" })).toHaveValue("Te paso el total");

    await user.click(screen.getByRole("button", { name: "Enviar" }));
    await waitFor(() => expect(sentTo).toBe("c-martina"));
  });
});

describe("Consultas de Plataforma", () => {
  const platform = "/api/platform/whatsapp/conversations";
  function consultations(conversation: WhatsAppConversationRowResponse) {
    server.use(
      // Plataforma tiene una sola bandeja: el total es `customers`, aunque `internal` llegara con algo.
      http.get(platform, () => HttpResponse.json(list([conversation], { customers: 4, internal: 3, untaken: 2 }))),
      http.get(`${platform}/:id`, () => HttpResponse.json(detail(conversation))),
      http.get("/api/platform/whatsapp/inbox-teams", () => HttpResponse.json(paged([]))),
    );
  }

  it("V7F: en un panel angosto la consulta de Plataforma regresa a Consultas", async ({ onTestFinished }) => {
    const width = vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(392);
    onTestFinished(() => { width.mockRestore(); });
    consultations(row({ inbox: null, accountId: "account-lucia", contactName: "Lucía Fernández", tags: [], contactId: null }));
    const { user } = mountWhatsApp(whatsappOperator(), "/plataforma/whatsapp?search=Luc");
    const link = await screen.findByRole("link", { name: /Lucía Fernández/ });
    expect(link).not.toHaveAttribute("aria-current");
    await user.click(link);
    expect(await screen.findByRole("link", { name: "Ver la cuenta" })).toHaveAttribute("href", "/plataforma/cuentas/account-lucia");
    expect(screen.getByRole("link", { name: "Volver a Consultas" })).toHaveAttribute("href", "/plataforma/whatsapp?search=Luc");
  });

  it("sin bandejas y con «Ver la cuenta» para quien lee cuentas", async () => {
    consultations(row({ inbox: null, accountId: "account-lucia", contactName: "Lucía Fernández", tags: [], contactId: null }));
    const { container } = mountWhatsApp(whatsappOperator(), "/plataforma/whatsapp");
    expect(await screen.findByRole("heading", { level: 2, name: "Lucía Fernández" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Ver la cuenta" })).toHaveAttribute("href", "/plataforma/cuentas/account-lucia");
    expect(screen.queryByRole("group", { name: "Bandeja" })).not.toBeInTheDocument();
    expect(screen.getByText(/4 conversaciones/)).toBeVisible();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("«No se pudo mandar» lleva debajo su motivo, como en la organización", async () => {
    const [, reason] = sendFailures[4];
    const conversation = row({ inbox: null, accountId: "account-lucia", contactName: "Lucía Fernández", tags: [], contactId: null });
    consultations(conversation);
    server.use(http.get(`${platform}/:id`, () => HttpResponse.json(detail(conversation, [message(), message({ id: "m-2", direction: "Outbound",
      author: "Tomás Acosta", text: "Hola, Lucía. Ya lo revisamos.", status: "Failed", failureReason: reason, createdAtUtc: "2026-10-12T13:43:00Z" })]))));
    mountWhatsApp(whatsappOperator(), "/plataforma/whatsapp");
    const log = await screen.findByRole("log", { name: "Mensajes con Lucía Fernández" });
    const failed = await within(log).findByText("No se pudo mandar");
    expect(failed.nextElementSibling?.textContent).toBe(reason);
  });

  it("«Marcar como revisado» va a las Consultas de Plataforma", async () => {
    const conversation = row({ inbox: null, accountId: "account-lucia", contactName: "Lucía Fernández", tags: [], contactId: null });
    const sent = message({ id: "m-2", direction: "Outbound", author: "Tomás Acosta", text: "Hola, Lucía.", status: "Uncertain", createdAtUtc: "2026-10-12T13:43:00Z" });
    let reviewed = 0;
    consultations(conversation);
    server.use(
      http.get(`${platform}/:id`, () => HttpResponse.json(detail(conversation, [message(), reviewed
        ? { ...sent, reviewedByName: "Ana Gómez", reviewedAtUtc: "2026-11-19T17:35:00Z" } : sent]))),
      http.post(`${platform}/:id/messages/m-2/review`, () => { reviewed++; return HttpResponse.json({ ...sent, reviewedByName: "Ana Gómez", reviewedAtUtc: "2026-11-19T17:35:00Z" }); }),
    );
    const { user } = mountWhatsApp(whatsappOperator(), "/plataforma/whatsapp");
    const log = await screen.findByRole("log", { name: "Mensajes con Lucía Fernández" });
    await user.click(await within(log).findByRole("button", { name: "Marcar como revisado" }));
    expect(await within(log).findByText("Lo revisó Ana Gómez · 19/11/2026, 14:35")).toBeVisible();
    expect(reviewed).toBe(1);
  });

  it("sin permiso para leer cuentas no ofrece la ficha", async () => {
    consultations(row({ inbox: null, accountId: "account-lucia", contactName: "Lucía Fernández", tags: [], contactId: null }));
    const operator = whatsappOperator("platform.whatsapp.attend");
    mountWhatsApp({ ...operator, effectivePermissions: { ...operator.effectivePermissions, platform: ["platform.whatsapp.attend"] } }, "/plataforma/whatsapp");
    expect(await screen.findByRole("heading", { level: 2, name: "Lucía Fernández" })).toBeVisible();
    expect(screen.queryByRole("link", { name: "Ver la cuenta" })).not.toBeInTheDocument();
  });

  // KAN-28: «Cargar más» en Consultas de Plataforma también acumula más allá de 100 sin reemplazar las primeras.
  it("cargar más acumula las 150 consultas de Plataforma sin reemplazar las primeras", async () => {
    const allRows = Array.from({ length: 150 }, (_, index) => {
      const number = index + 1;
      return row({ id: `p-${number}`, inbox: null, accountId: `account-${number}`, contactName: `Consulta ${number}`, tags: [], contactId: null, lastMessageAtUtc: isoMinute(150 - number) });
    });
    server.use(
      http.get(platform, ({ request }) => HttpResponse.json({ conversations: slicePage(allRows, request.url), counts: { customers: 150, internal: 0, untaken: 0 } })),
      http.get(`${platform}/:id`, ({ params }) => {
        const found = allRows.find((item) => item.id === params.id) ?? allRows[0];
        return HttpResponse.json(detail(found));
      }),
      http.get("/api/platform/whatsapp/inbox-teams", () => HttpResponse.json(paged([]))),
    );
    const { user } = mountWhatsApp(whatsappOperator(), "/plataforma/whatsapp");
    const ul = await screen.findByRole("list", { name: "Conversaciones" });
    await waitFor(() => expect(within(ul).getAllByRole("listitem")).toHaveLength(50));

    await user.click(screen.getByRole("button", { name: "Cargar más" }));
    await waitFor(() => expect(within(ul).getAllByRole("listitem")).toHaveLength(100));
    await user.click(screen.getByRole("button", { name: "Cargar más" }));
    await waitFor(() => expect(within(ul).getAllByRole("listitem")).toHaveLength(150));
    expect(within(ul).getByText("Consulta 1")).toBeVisible();
    expect(within(ul).getByText("Consulta 150")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Cargar más" })).not.toBeInTheDocument();
  });
});
