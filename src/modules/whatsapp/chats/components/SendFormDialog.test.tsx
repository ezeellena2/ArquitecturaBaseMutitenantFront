import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { invalidateOfferedForms } from "@/shared/api/resourceOptions";
import type { MeResponse } from "@/shared/api/types";
import { server } from "@/test/mocks/server";
import { pickerName } from "@/test/picker";
import { asPhone } from "@/test/utils/phone";
import type {
  WhatsAppChatMessageResponse,
  WhatsAppConversationListResponse,
  WhatsAppConversationResponse,
  WhatsAppConversationRowResponse,
  WhatsAppSendableFormResponse,
  WhatsAppFormPickerRow,
  WhatsAppSendableFormsResponse,
} from "../../api/types";
import { mountWhatsApp, whatsappOperator, whatsappOwner } from "../../test/support";

const org = "/api/organization/whatsapp";
const openWindow = "2099-09-28T13:28:00Z";
const closedWindow = "2020-01-01T00:00:00Z";

const ownerWithForms: MeResponse = {
  ...whatsappOwner,
  features: ["whatsapp", "forms"],
};

function chatRow(overrides: Partial<WhatsAppConversationRowResponse> = {}): WhatsAppConversationRowResponse {
  return {
    id: "c-tomas",
    inbox: "Internal",
    contactId: null,
    contactName: "Tomás Acosta",
    displayNumber: "+5491155554521",
    tags: ["Delta S.A."],
    lastMessagePreview: "Ya terminé la visita.",
    lastMessageAtUtc: "2026-09-27T13:28:00Z",
    unread: false,
    team: { id: "team-cargas", name: "Carga de pedidos" },
    assignee: { id: ownerWithForms.id, name: "Lucía Fernández" },
    linkedToAccount: false,
    windowOpenUntilUtc: openWindow,
    readOnly: false,
    accountId: null,
    version: 2,
    channel: { id: "number-delta", displayNumber: "+5493515550200", status: "Connected" },
    assignedToMe: true,
    ...overrides,
  };
}

function chatMessage(overrides: Partial<WhatsAppChatMessageResponse> = {}): WhatsAppChatMessageResponse {
  return {
    id: "m-1",
    kind: "Text",
    direction: "Inbound",
    author: null,
    text: "Ya terminé la visita.",
    mediaKind: null,
    status: "Received",
    failureReason: null,
    createdAtUtc: "2026-09-27T13:28:00Z",
    ...overrides,
  };
}

function sendableForm(overrides: Partial<WhatsAppSendableFormResponse> = {}): WhatsAppSendableFormResponse {
  return {
    definitionId: "f-visita",
    versionId: "v-visita-3",
    versionNumber: 3,
    name: "Visita a cliente",
    prefix: "VIS",
    questionCount: 7,
    optionCounts: [],
    offerProblems: [],
    ...overrides,
  };
}

function formsPayload(
  items: readonly WhatsAppFormPickerRow[],
  overrides: Partial<WhatsAppSendableFormsResponse> = {},
  pageSize = 20,
  page = 1,
  totalCount = items.length,
): WhatsAppSendableFormsResponse {
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  return {
    available: true,
    reason: null,
    culture: "es-AR",
    forms: {
      items: [...items],
      page,
      pageSize,
      totalCount,
      totalPages,
      hasPrevious: page > 1,
      hasNext: page < totalPages,
    },
    ...overrides,
  };
}

function setupOrgChat(
  conversation: WhatsAppConversationRowResponse,
  options: {
    messages?: WhatsAppChatMessageResponse[];
    rows?: WhatsAppConversationRowResponse[];
    forms?: WhatsAppSendableFormsResponse | ((url: URL) => WhatsAppSendableFormsResponse);
  } = {},
) {
  let currentConversation = conversation;
  let currentMessages = options.messages ?? [chatMessage()];
  const rows = options.rows ?? [conversation];
  const formsFn = typeof options.forms === "function"
    ? options.forms
    : () => options.forms ?? formsPayload([
        sendableForm({ definitionId: "f-control", versionId: "v-ctrl-1", versionNumber: 1, name: "Control de vehículo", prefix: "VEH", questionCount: 4 }),
        sendableForm({ definitionId: "f-entrega", versionId: "v-ent-1", versionNumber: 1, name: "Entrega de pedido", prefix: "ENT", questionCount: 5 }),
        sendableForm(),
      ]);

  const listBody = (): WhatsAppConversationListResponse => ({
    conversations: {
      items: rows.map((r) => (r.id === currentConversation.id ? currentConversation : r)),
      page: 1,
      pageSize: 10,
      totalCount: rows.length,
      totalPages: 1,
      hasPrevious: false,
      hasNext: false,
    },
    counts: { customers: 5, internal: 2, untaken: 0 },
  });
  const detailBody = (): WhatsAppConversationResponse => ({
    conversation: currentConversation,
    messages: {
      items: [...currentMessages].reverse(),
      page: 1,
      pageSize: 10,
      totalCount: currentMessages.length,
      totalPages: 1,
      hasPrevious: false,
      hasNext: false,
    },
  });

  server.use(
    http.get(`${org}/untaken`, () => HttpResponse.json({ customers: 0, internal: 0 })),
    http.get(`${org}/:inbox/inbox-teams`, () =>
      HttpResponse.json({ items: [{ id: "team-cargas", name: "Carga de pedidos" }], page: 1, pageSize: 10, totalCount: 1, totalPages: 1, hasPrevious: false, hasNext: false }),
    ),
    http.get(`${org}/:inbox/conversations`, () => HttpResponse.json(listBody())),
    http.get(`${org}/:inbox/conversations/:id`, () => HttpResponse.json(detailBody())),
    http.get(`${org}/:inbox/conversations/:id/forms`, ({ request }) => HttpResponse.json(formsFn(new URL(request.url)))),
  );

  return {
    setConversation: (next: WhatsAppConversationRowResponse) => {
      currentConversation = next;
    },
    setMessages: (next: WhatsAppChatMessageResponse[]) => {
      currentMessages = next;
    },
  };
}

async function openPicker(
  user: ReturnType<typeof mountWhatsApp>["user"],
  label: string,
  container: HTMLElement,
) {
  await user.click(within(container).getByRole("button", { name: pickerName(label) }));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Enviar formulario y lastForm en Chats (E14 · F8)", () => {
  it("no muestra «Enviar formulario» en Consultas de Plataforma ni cuando Forms no está disponible", async () => {
    const platformRow = chatRow({ id: "c-plat", inbox: null });
    server.use(
      http.get("/api/platform/whatsapp/untaken", () => HttpResponse.json({ untaken: 0 })),
      http.get("/api/platform/whatsapp/inbox-teams", () =>
        HttpResponse.json({ items: [], page: 1, pageSize: 10, totalCount: 0, totalPages: 1, hasPrevious: false, hasNext: false }),
      ),
      http.get("/api/platform/whatsapp/conversations", () =>
        HttpResponse.json({
          conversations: { items: [platformRow], page: 1, pageSize: 10, totalCount: 1, totalPages: 1, hasPrevious: false, hasNext: false },
          counts: { customers: 1, internal: 0, untaken: 0 },
        }),
      ),
      http.get("/api/platform/whatsapp/conversations/:id", () =>
        HttpResponse.json({
          conversation: platformRow,
          messages: { items: [chatMessage()], page: 1, pageSize: 10, totalCount: 1, totalPages: 1, hasPrevious: false, hasNext: false },
        }),
      ),
    );

    const plat = mountWhatsApp(whatsappOperator(), "/plataforma/whatsapp");
    expect(await screen.findByRole("heading", { level: 2, name: "Tomás Acosta" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Enviar formulario" })).not.toBeInTheDocument();
    plat.unmount();

    setupOrgChat(chatRow(), { forms: formsPayload([], { available: false, reason: null }) });
    mountWhatsApp(ownerWithForms, "/org/whatsapp/chats?inbox=internal");
    expect(await screen.findByRole("heading", { level: 2, name: "Tomás Acosta" })).toBeVisible();
    await waitFor(() => {
      expect(screen.queryByRole("button", { name: "Enviar formulario" })).not.toBeInTheDocument();
    });
  });

  it("abre sin formulario elegido (285), pagina de a 20 en Picker (262), propone el mensaje sin pisar lo escrito (165) y encola sin salir a Meta (H33)", async () => {
    const requestedPages: string[] = [];
    const page1 = Array.from({ length: 20 }, (_, i) =>
      sendableForm({ definitionId: `f-${i + 1}`, versionId: `v-${i + 1}`, name: `Formulario ${String(i + 1).padStart(2, "0")}` }),
    );
    const page2 = [sendableForm({ definitionId: "f-21", versionId: "v-21", versionNumber: 4, name: "Visita a cliente", questionCount: 7 })];

    let postedBody: unknown;
    const externalHosts: string[] = [];
    const originalFetch = globalThis.fetch;
    vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      const parsed = new URL(url, "http://localhost");
      if (parsed.hostname !== "localhost" && parsed.hostname !== "127.0.0.1") externalHosts.push(parsed.hostname);
      return originalFetch(input, init);
    });

    setupOrgChat(chatRow(), {
      forms: (url) => {
        const p = Number(url.searchParams.get("page") ?? "1");
        const ps = Number(url.searchParams.get("pageSize") ?? "20");
        const q = (url.searchParams.get("search") ?? "").trim();
        requestedPages.push(`${p}:${ps}:${q}`);
        if (q) return formsPayload(page2, {}, ps, 1, 1);
        return formsPayload(p === 1 ? page1 : page2, {}, ps, p, 21);
      },
    });
    server.use(
      http.post(`${org}/internal/conversations/c-tomas/forms`, async ({ request }) => {
        postedBody = await request.json();
        return HttpResponse.json({ sessionId: "s-1", messageId: "m-sent-1" }, { status: 202 });
      }),
    );

    const { container, user } = mountWhatsApp(ownerWithForms, "/org/whatsapp/chats?inbox=internal");
    const openBtn = await screen.findByRole("button", { name: "Enviar formulario" });
    await user.click(openBtn);

    const dialog = await screen.findByRole("dialog", { name: "Enviar un formulario a Tomás Acosta" });
    expect(within(dialog).getByRole("button", { name: pickerName("Formulario") })).toHaveTextContent("Elegí un formulario");
    expect(within(dialog).getByText("Se puede mandar hasta")).toBeVisible();
    const submitBtn = within(dialog).getByRole("button", { name: "Enviar formulario" });
    expect(submitBtn).toBeEnabled();
    await user.click(submitBtn);
    expect(await within(dialog).findByText("Completá este dato.")).toBeVisible();
    const messageBox = within(dialog).getByRole("textbox", { name: /Mensaje que lo acompaña/ });
    expect(messageBox).toHaveValue("Completá este formulario.");

    await openPicker(user, "Formulario", dialog);
    expect(await screen.findByRole("button", { name: "Mostrar 20 más" })).toBeVisible();
    expect(requestedPages).toContain("1:20:");
    await user.type(screen.getByRole("combobox", { name: "Buscar en Formulario" }), "Visita");
    await user.click(await screen.findByRole("option", { name: "Visita a cliente" }));
    expect(within(dialog).queryByText("Completá este dato.")).not.toBeInTheDocument();

    expect(within(dialog).getByText("Versión").nextElementSibling).toHaveTextContent("4");
    expect(within(dialog).getByText("Preguntas").nextElementSibling).toHaveTextContent("7");
    expect(messageBox).toHaveValue("Completá el formulario «Visita a cliente».");
    expect(await axe(container)).toHaveNoViolations();

    // Si aún no editó el mensaje, manda `text: null` (T10) o si lo edita, conserva lo escrito al cambiar de formulario (165).
    await user.clear(messageBox);
    await user.type(messageBox, "Tomás, completalo antes de irte.");
    await openPicker(user, "Formulario", dialog);
    // El elegido aparece primero aunque esté en la página 2 (262).
    const options = screen.getAllByRole("option");
    expect(options[0]).toHaveTextContent("Visita a cliente");
    await user.click(screen.getByRole("option", { name: "Formulario 01" }));
    expect(messageBox).toHaveValue("Tomás, completalo antes de irte.");

    await user.click(within(dialog).getByRole("button", { name: "Enviar formulario" }));
    await waitFor(() => expect(postedBody).toEqual({ definitionId: "f-1", versionId: "v-1", text: "Tomás, completalo antes de irte." }));
    expect(externalHosts).toEqual([]);
  });

  it("muestra cantidades y los seis problemas de oferta en DetailGrid dejando apagado el envío, y valida el mensaje vacío o al tope de 1024 (263, 269, 103)", async () => {
    const forms = [
      sendableForm({
        definitionId: "f-ok",
        versionId: "v-ok",
        name: "Con catálogo sano",
        optionCounts: [{ fieldId: "q-1", label: "Motivo", count: 3 }],
      }),
      sendableForm({
        definitionId: "f-200",
        versionId: "v-200",
        name: "Pasa 200",
        optionCounts: [{ fieldId: "q-2", label: "Supervisor", count: 201 }],
        offerProblems: [{ fieldId: "q-2", label: "Supervisor", code: "Forms.Offer.TooManyOptions", maxOptions: 200 }],
      }),
      // «Elegir varias» sobre un catálogo a mano de 500 activas: la cantidad es el total y el tope lo manda el back (20).
      sendableForm({
        definitionId: "f-20",
        versionId: "v-20",
        name: "Pasa 20 en varias",
        optionCounts: [{ fieldId: "q-3", label: "Fallas", count: 500 }],
        offerProblems: [{ fieldId: "q-3", label: "Fallas", code: "Forms.Offer.TooManyOptions", maxOptions: 20 }],
      }),
      // Una versión anterior del back no manda maxOptions: se deduce de la cantidad (regla 12, dos versiones conviven).
      sendableForm({
        definitionId: "f-old",
        versionId: "v-old",
        name: "Pasa 20 sin tope del servidor",
        optionCounts: [{ fieldId: "q-8", label: "Causas", count: 21 }],
        offerProblems: [{ fieldId: "q-8", label: "Causas", code: "Forms.Offer.TooManyOptions" }],
      }),
      sendableForm({
        definitionId: "f-none",
        versionId: "v-none",
        name: "Sin opciones",
        optionCounts: [{ fieldId: "q-4", label: "Rubro", count: 0 }],
        offerProblems: [{ fieldId: "q-4", label: "Rubro", code: "Forms.Offer.NoOptions" }],
      }),
      sendableForm({
        definitionId: "f-few",
        versionId: "v-few",
        name: "Pocas opciones",
        optionCounts: [{ fieldId: "q-5", label: "Equipos", count: 1 }],
        offerProblems: [{ fieldId: "q-5", label: "Equipos", code: "Forms.Offer.TooFewOptions", minSelections: 2 }],
      }),
      sendableForm({
        definitionId: "f-long",
        versionId: "v-long",
        name: "Opción larga",
        optionCounts: [{ fieldId: "q-6", label: "Producto", count: 4 }],
        offerProblems: [{ fieldId: "q-6", label: "Producto", code: "Forms.Offer.PresentationInvalid" }],
      }),
      sendableForm({
        definitionId: "f-unavail",
        versionId: "v-unavail",
        name: "Catálogo caído",
        optionCounts: [{ fieldId: "q-7", label: "Zona", count: 0 }],
        offerProblems: [{ fieldId: "q-7", label: "Zona", code: "Forms.Offer.CatalogUnavailable" }],
      }),
      sendableForm({
        definitionId: "f-waba",
        versionId: "v-waba",
        name: "Sin Flow en cuenta",
        offerProblems: [{ fieldId: null, label: null, code: "WhatsApp.Flow.NotPublishedForNumber" }],
      }),
    ];

    setupOrgChat(chatRow(), { forms: formsPayload(forms) });
    const { user } = mountWhatsApp(ownerWithForms, "/org/whatsapp/chats?inbox=internal");
    await user.click(await screen.findByRole("button", { name: "Enviar formulario" }));
    const dialog = await screen.findByRole("dialog", { name: "Enviar un formulario a Tomás Acosta" });
    const getSubmitBtn = () => within(dialog).getByRole("button", { name: "Enviar formulario" });

    const expectedProblems: readonly [string, string][] = [
      ["Pasa 200", "Supera las 200 opciones que admite WhatsApp. Ajustá el catálogo antes de mandar."],
      ["Pasa 20 en varias", "Supera las 20 opciones que admite WhatsApp. Ajustá el catálogo antes de mandar."],
      ["Pasa 20 sin tope del servidor", "Supera las 20 opciones que admite WhatsApp. Ajustá el catálogo antes de mandar."],
      ["Sin opciones", "No tiene opciones y la pregunta es obligatoria."],
      ["Pocas opciones", "Tiene 1 opción y se piden al menos 2."],
      ["Opción larga", "Una opción es más larga de lo que admite WhatsApp."],
      ["Catálogo caído", "El catálogo no se puede usar. Avisale a quien lo administra."],
      ["Sin Flow en cuenta", "No está publicado para este número. Avisale a quien publica los formularios."],
    ];

    for (const [formName, problemText] of expectedProblems) {
      await openPicker(user, "Formulario", dialog);
      await user.click(await screen.findByRole("option", { name: formName }));
      expect(within(dialog).getByText(problemText, { selector: ":not([hidden])" })).toBeVisible();
      expect(getSubmitBtn()).toHaveAttribute("aria-disabled", "true");
      expect(getSubmitBtn()).toHaveAccessibleDescription(problemText);
    }

    await openPicker(user, "Formulario", dialog);
    await user.click(await screen.findByRole("option", { name: "Con catálogo sano" }));
    expect(within(dialog).getByText("Motivo").nextElementSibling).toHaveTextContent("3 opciones");
    expect(getSubmitBtn()).not.toHaveAttribute("aria-disabled");

    const messageBox = within(dialog).getByRole("textbox", { name: /Mensaje que lo acompaña/ });
    await user.clear(messageBox);
    await user.type(messageBox, "   ");
    await user.click(getSubmitBtn());
    expect(await within(dialog).findByText("Escribí el mensaje que acompaña al formulario.")).toBeVisible();

    await user.clear(messageBox);
    const atMax = "a".repeat(1024);
    await user.click(messageBox);
    await user.paste(atMax);
    expect(within(dialog).getByText("1.024/1.024")).toBeVisible();
  });

  it("funciona en la bandeja Clientes (49, 50) y refleja formulario dado de baja (s16) y ventana cerrada al enviar (s15)", async () => {
    const customerRow = chatRow({ id: "c-cliente", inbox: "Customers", contactName: "Martina López" });
    setupOrgChat(customerRow, {
      forms: formsPayload([
        sendableForm({ definitionId: "f-reclamo", versionId: "v-rec-1", name: "Reclamo 100% <activo>" }),
        sendableForm({ definitionId: "f-encuesta", versionId: "v-enc-2", name: "Encuesta de entrega" }),
      ]),
    });
    let step: "unavail" | "closed" = "unavail";
    server.use(
      http.post(`${org}/customers/conversations/c-cliente/forms`, () => {
        if (step === "unavail") {
          step = "closed";
          return HttpResponse.json({ code: "WhatsApp.Chat.FormUnavailable", detail: "Ya no está disponible." }, { status: 409 });
        }
        return HttpResponse.json({ code: "WhatsApp.Conversation.WindowClosed", detail: "Ventana cerrada." }, { status: 409 });
      }),
    );

    const { container, user } = mountWhatsApp(ownerWithForms, "/org/whatsapp/chats?inbox=customers");
    await user.click(await screen.findByRole("button", { name: "Enviar formulario" }));
    const dialog = await screen.findByRole("dialog", { name: "Enviar un formulario a Martina López" });

    await openPicker(user, "Formulario", dialog);
    await user.click(await screen.findByRole("option", { name: "Reclamo 100% <activo>" }));
    expect(within(dialog).getByRole("textbox", { name: /Mensaje que lo acompaña/ })).toHaveValue(
      "Completá el formulario «Reclamo 100% <activo>».",
    );

    const getSubmitBtn = () => within(dialog).getByRole("button", { name: "Enviar formulario" });
    await user.click(getSubmitBtn());
    expect(
      await within(dialog).findByText("Reclamo 100% <activo> ya no está disponible para Martina López. Elegí otro.", {
        selector: ":not([hidden])",
      }),
    ).toBeVisible();
    expect(getSubmitBtn()).toHaveAttribute("aria-disabled", "true");

    await openPicker(user, "Formulario", dialog);
    await user.click(await screen.findByRole("option", { name: "Encuesta de entrega" }));
    expect(getSubmitBtn()).not.toHaveAttribute("aria-disabled");

    await user.click(getSubmitBtn());
    expect(
      await within(dialog).findByText("Pasaron 24 horas desde su último mensaje.", { selector: ":not([hidden])" }),
    ).toBeVisible();
    expect(getSubmitBtn()).toHaveAttribute("aria-disabled", "true");
    expect(await axe(container)).toHaveNoViolations();
  });

  it("O54 pide confirmar al salir con un intento pendiente y permite recuperar el recibo por teclado", async () => {
    const keys: string[] = [];
    let attempt = 0;
    const state = setupOrgChat(chatRow());

    server.use(
      http.post(`${org}/internal/conversations/c-tomas/forms`, ({ request }) => {
        attempt++;
        keys.push(request.headers.get("Idempotency-Key") ?? "");
        if (attempt === 1) return HttpResponse.error();
        return HttpResponse.json({ sessionId: "s-arrived", messageId: "m-form-arrived" },
          { status: 202, headers: { "Idempotent-Replayed": "true" } });
      }),
    );

    const { user } = mountWhatsApp(ownerWithForms, "/org/whatsapp/chats?inbox=internal");
    await user.click(await screen.findByRole("button", { name: "Enviar formulario" }));
    const dialog = await screen.findByRole("dialog", { name: "Enviar un formulario a Tomás Acosta" });

    // O54: elegir un formulario sin editar el mensaje NO pide confirmación al cancelar.
    await openPicker(user, "Formulario", dialog);
    await user.click(await screen.findByRole("option", { name: "Visita a cliente" }));
    await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    // Reabrimos y provocamos corte de red #1 (el envío NO figura al releer el chat).
    await user.click(screen.getByRole("button", { name: "Enviar formulario" }));
    const reopened = await screen.findByRole("dialog", { name: "Enviar un formulario a Tomás Acosta" });
    await openPicker(user, "Formulario", reopened);
    await user.click(await screen.findByRole("option", { name: "Visita a cliente" }));
    await user.click(within(reopened).getByRole("button", { name: "Enviar formulario" }));

    expect(await within(reopened).findByText("No pudimos conectarnos. Revisá tu conexión.")).toBeVisible();
    expect(keys).toHaveLength(1);

    // O54: con intento sin resolver, tocar Cancelar pide confirmación sin diálogo sobre diálogo.
    await user.click(within(reopened).getByRole("button", { name: "Cancelar" }));
    const confirm = await screen.findByRole("dialog", { name: /Salir sin enviar|Descartar/i });
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    await user.click(within(confirm).getByRole("button", { name: /Seguir|Volver/i }));
    const activeDialog = await screen.findByRole("dialog", { name: "Enviar un formulario a Tomás Acosta" });

    // El servidor ya tiene el envío y devuelve su recibo al repetir el pedido.
    state.setMessages([
      chatMessage(),
      chatMessage({
        id: "m-form-arrived",
        kind: "Form",
        direction: "Outbound",
        author: "Lucía Fernández",
        text: "Completá el formulario «Visita a cliente».",
        status: "Sent",
        createdAtUtc: "2026-09-27T13:35:00Z",
        form: { sessionId: "s-arrived", formName: "Visita a cliente", versionNumber: 3, state: "Waiting", canReadValues: true },
      }),
    ]);

    const retry = within(activeDialog).getByRole("button", { name: "Enviar formulario" });
    retry.focus();
    await user.keyboard("{Enter}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(keys[0]).toBeTruthy();
    expect(keys).toEqual([keys[0], keys[0]]);
    expect(await screen.findByRole("group", { name: "Formulario: Visita a cliente" })).toBeVisible();
  });

  it("una tarjeta ajena no confirma el envío común ni el que pide ubicación, aunque después se vean ambos mensajes", async () => {
    for (const withLocation of [false, true]) {
      const calls: { key: string | null; body: unknown }[] = [];
      const state = setupOrgChat(chatRow());
      const other = chatMessage({ id: "other-form", direction: "Outbound", kind: "Form", author: "María López",
        text: "Completá el formulario «Visita a cliente».", status: "Sent",
        form: { sessionId: "other-session", formName: "Visita a cliente", versionNumber: 3, state: "Waiting", canReadValues: true } });
      const location = chatMessage({ id: "location-request", direction: "Outbound", kind: "LocationRequest", text: null,
        locationRequest: { formName: "Visita a cliente", state: "Waiting" } });
      server.use(http.post(`${org}/internal/conversations/c-tomas/forms`, async ({ request }) => {
        calls.push({ key: request.headers.get("Idempotency-Key"), body: await request.json() });
        if (calls.length === 1 || (withLocation && calls.length === 2)) {
          state.setMessages(calls.length === 1 ? [other] : [other, location]);
          return HttpResponse.error();
        }
        const receipt = withLocation ? { sessionId: "s-location", messageId: location.id } : { sessionId: "s-own", messageId: "m-own" };
        return HttpResponse.json(receipt, { status: 202, headers: { "Idempotent-Replayed": "true" } });
      }));

      const { user, unmount } = mountWhatsApp(ownerWithForms, "/org/whatsapp/chats?inbox=internal");
      await user.click(await screen.findByRole("button", { name: "Enviar formulario" }));
      const dialog = await screen.findByRole("dialog", { name: "Enviar un formulario a Tomás Acosta" });
      await openPicker(user, "Formulario", dialog);
      await user.click(await screen.findByRole("option", { name: "Visita a cliente" }));
      const submit = () => within(dialog).getByRole("button", { name: "Enviar formulario" });
      for (const count of withLocation ? [1, 2] : [1]) {
        await user.click(submit());
        await waitFor(() => expect(screen.queryByText("No pudimos conectarnos. Revisá tu conexión.")).not.toBeNull());
        expect(dialog).toBeVisible();
        expect(calls).toHaveLength(count);
      }
      await user.click(submit());
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
      expect(calls[0].key).toBeTruthy();
      expect(calls[0].body).toEqual({ definitionId: "f-visita", versionId: "v-visita-3", text: null });
      expect(calls).toEqual(withLocation ? [calls[0], calls[0], calls[0]] : [calls[0], calls[0]]);
      unmount();
    }
  });

  it("en teléfono conserva el pedido si también falla la relectura y usa otra clave al cambiar el mensaje", async () => {
    asPhone();
    setupOrgChat(chatRow());
    const calls: { key: string | null; body: unknown }[] = [];
    const readAfterCut = vi.fn(() => HttpResponse.error());
    server.use(http.post(`${org}/internal/conversations/c-tomas/forms`, async ({ request }) => {
      calls.push({ key: request.headers.get("Idempotency-Key"), body: await request.json() });
      if (calls.length === 1) {
        server.use(http.get(`${org}/internal/conversations/c-tomas`, readAfterCut, { once: true }));
        return HttpResponse.error();
      }
      if (calls.length === 2) return HttpResponse.error();
      return HttpResponse.json({ sessionId: "s-new", messageId: "m-new" }, { status: 202 });
    }));
    const { user } = mountWhatsApp(ownerWithForms, "/org/whatsapp/chats/c-tomas?inbox=internal");
    await user.click(await screen.findByRole("button", { name: "Acciones de Tomás Acosta" }));
    await user.click(await screen.findByRole("menuitem", { name: "Enviar formulario" }));
    const dialog = await screen.findByRole("dialog");
    await openPicker(user, "Formulario", dialog);
    await user.click(await screen.findByRole("option", { name: "Visita a cliente" }));
    const submit = () => within(dialog).getByRole("button", { name: "Enviar formulario" });
    for (const count of [1, 2]) {
      await user.click(submit());
      expect(await within(dialog).findByText("No pudimos conectarnos. Revisá tu conexión.")).toBeVisible();
      expect(readAfterCut).toHaveBeenCalledOnce();
      expect(calls).toHaveLength(count);
    }
    expect(calls[0].key).toBeTruthy();
    expect(calls[1]).toEqual(calls[0]);
    const message = within(dialog).getByRole("textbox", { name: /Mensaje que lo acompaña/ });
    await user.clear(message);
    await user.paste("Nuevo pedido");
    await user.click(submit());
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(calls).toHaveLength(3);
    expect(calls[2].body).toMatchObject({ text: "Nuevo pedido" });
    expect(calls[2].key).toBeTruthy();
    expect(calls[2].key).not.toBe(calls[0].key);
  });

  it("dice en el diálogo un 5xx, un 429 y un corte de red al enviar, y deja volver a enviar", async () => {
    setupOrgChat(chatRow());
    const replies = [
      () => HttpResponse.json({ code: "General.Unexpected", detail: "Error interno." }, { status: 500 }),
      () => HttpResponse.json({ code: "Security.RateLimit.Exceeded", detail: "Too many requests." }, { status: 429 }),
      () => HttpResponse.error(),
    ];
    let attempt = 0;
    server.use(http.post(`${org}/internal/conversations/c-tomas/forms`, () => replies[attempt++]!()));

    const { user } = mountWhatsApp(ownerWithForms, "/org/whatsapp/chats?inbox=internal");
    await user.click(await screen.findByRole("button", { name: "Enviar formulario" }));
    const dialog = await screen.findByRole("dialog", { name: "Enviar un formulario a Tomás Acosta" });
    await openPicker(user, "Formulario", dialog);
    await user.click(await screen.findByRole("option", { name: "Visita a cliente" }));
    const submit = () => within(dialog).getByRole("button", { name: "Enviar formulario" });

    await user.click(submit());
    expect(await within(dialog).findByText("Algo salió mal. Probá de nuevo en un rato.")).toBeVisible();
    await user.click(submit());
    expect(await within(dialog).findByText("Hiciste muchos pedidos seguidos. Esperá un momento.")).toBeVisible();
    await user.click(submit());
    expect(await within(dialog).findByText("No pudimos conectarnos. Revisá tu conexión.")).toBeVisible();
    expect(submit()).not.toHaveAttribute("aria-disabled");
  });

  it("si el formulario se publica de nuevo con el diálogo abierto, manda la versión vigente sin volver a elegirlo", async () => {
    let version = { versionId: "v-visita-3", versionNumber: 3 };
    setupOrgChat(chatRow(), { forms: () => formsPayload([sendableForm(version)]) });
    const sent: string[] = [];
    server.use(
      http.post(`${org}/internal/conversations/c-tomas/forms`, async ({ request }) => {
        const body = (await request.json()) as { versionId: string };
        sent.push(body.versionId);
        if (body.versionId !== version.versionId) {
          return HttpResponse.json({ code: "WhatsApp.Chat.FormUnavailable", detail: "Ya no está disponible." }, { status: 409 });
        }
        return HttpResponse.json({ sessionId: "s-ok", messageId: "m-ok" }, { status: 202 });
      }),
    );

    const { user } = mountWhatsApp(ownerWithForms, "/org/whatsapp/chats?inbox=internal");
    await user.click(await screen.findByRole("button", { name: "Enviar formulario" }));
    const dialog = await screen.findByRole("dialog", { name: "Enviar un formulario a Tomás Acosta" });
    await openPicker(user, "Formulario", dialog);
    await user.click(await screen.findByRole("option", { name: "Visita a cliente" }));

    // Mientras la operadora escribe, un administrador publica la versión 4.
    version = { versionId: "v-visita-4", versionNumber: 4 };
    const submit = () => within(dialog).getByRole("button", { name: "Enviar formulario" });
    await user.click(submit());
    await waitFor(() => expect(within(dialog).getByText("4")).toBeVisible());
    await waitFor(() => expect(submit()).not.toHaveAttribute("aria-disabled"));

    await user.click(submit());
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(sent).toEqual(["v-visita-3", "v-visita-4"]);
  });

  it("cuando Formularios da de baja, borra, copia o reactiva uno, vuelve a leer los formularios ofrecidos y no ofrece el dado de baja (E17 · F5)", async () => {
    let offered = [sendableForm({ definitionId: "f-entrega", versionId: "v-ent-1", versionNumber: 1, name: "Entrega de pedido", prefix: "ENT" }), sendableForm()];
    let reads = 0;
    setupOrgChat(chatRow(), { forms: () => { reads += 1; return formsPayload(offered); } });

    const { user, client } = mountWhatsApp(ownerWithForms, "/org/whatsapp/chats?inbox=internal");
    await user.click(await screen.findByRole("button", { name: "Enviar formulario" }));
    const dialog = await screen.findByRole("dialog", { name: "Enviar un formulario a Tomás Acosta" });
    await openPicker(user, "Formulario", dialog);
    expect(await screen.findByRole("option", { name: "Visita a cliente" })).toBeVisible();
    await user.click(screen.getByRole("option", { name: "Entrega de pedido" }));

    // Otra persona da de baja «Visita a cliente» desde Formularios: la lista ofrecida vale 30 s, pero se vuelve a leer ya.
    offered = [offered[0]!];
    const before = reads;
    await invalidateOfferedForms(client);
    await waitFor(() => expect(reads).toBeGreaterThan(before));
    await openPicker(user, "Formulario", dialog);
    expect(await screen.findByRole("option", { name: "Entrega de pedido" })).toBeVisible();
    expect(screen.queryByRole("option", { name: "Visita a cliente" })).not.toBeInTheDocument();
  });

  it("si el formulario deja de estar disponible, la versión que quedó guardada de otra búsqueda no vuelve a habilitar el envío", async () => {
    let searched = false;
    let unpublished = false;
    let reread = 0;
    setupOrgChat(chatRow(), {
      forms: (url) => {
        // La búsqueda «Visita» quedó guardada con la versión 2; la lista sin buscar trae la 3 hasta que se da de baja.
        if ((url.searchParams.get("search") ?? "").trim()) {
          searched = true;
          return formsPayload([sendableForm({ versionId: "v-visita-2", versionNumber: 2 })]);
        }
        if (unpublished) reread++;
        return formsPayload(unpublished ? [] : [sendableForm()]);
      },
    });
    const sent: string[] = [];
    server.use(
      http.post(`${org}/internal/conversations/c-tomas/forms`, async ({ request }) => {
        sent.push(((await request.json()) as { versionId: string }).versionId);
        unpublished = true;
        return HttpResponse.json({ code: "WhatsApp.Chat.FormUnavailable", detail: "Ya no está disponible." }, { status: 409 });
      }),
    );

    const { user } = mountWhatsApp(ownerWithForms, "/org/whatsapp/chats?inbox=internal");
    await user.click(await screen.findByRole("button", { name: "Enviar formulario" }));
    const dialog = await screen.findByRole("dialog", { name: "Enviar un formulario a Tomás Acosta" });
    await openPicker(user, "Formulario", dialog);
    await user.type(screen.getByRole("combobox", { name: "Buscar en Formulario" }), "Visita");
    await waitFor(() => expect(searched).toBe(true));
    await user.click(await screen.findByRole("option", { name: "Visita a cliente" }));
    // Al cerrarse, el selector vuelve a la lista sin buscar, que trae la versión vigente.
    const version = () => within(dialog).getByText("Versión").nextElementSibling;
    await waitFor(() => expect(version()).toHaveTextContent("3"));

    const submit = () => within(dialog).getByRole("button", { name: "Enviar formulario" });
    await user.click(submit());
    // La lista releída ya no lo trae: lo único que queda es la versión 2 guardada de la búsqueda, que no lo habilita.
    await waitFor(() => expect(reread).toBeGreaterThan(0));
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(
      within(dialog).getByText("Visita a cliente ya no está disponible para Tomás Acosta. Elegí otro.", { selector: ":not([hidden])" }),
    ).toBeVisible();
    expect(submit()).toHaveAttribute("aria-disabled", "true");
    await user.click(submit());
    expect(sent).toEqual(["v-visita-3"]);
  });

  it("si se elige otro formulario mientras se manda, el aviso de no disponible no cae sobre el nuevo", async () => {
    setupOrgChat(chatRow());
    let release = () => {};
    const answered = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.use(
      http.post(`${org}/internal/conversations/c-tomas/forms`, async () => {
        await answered;
        return HttpResponse.json({ code: "WhatsApp.Chat.FormUnavailable", detail: "Ya no está disponible." }, { status: 409 });
      }),
    );

    const { user } = mountWhatsApp(ownerWithForms, "/org/whatsapp/chats?inbox=internal");
    await user.click(await screen.findByRole("button", { name: "Enviar formulario" }));
    const dialog = await screen.findByRole("dialog", { name: "Enviar un formulario a Tomás Acosta" });
    await openPicker(user, "Formulario", dialog);
    await user.click(await screen.findByRole("option", { name: "Visita a cliente" }));
    const submit = () => within(dialog).getByRole("button", { name: "Enviar formulario" });
    await user.click(submit());

    // Mientras sale «Visita a cliente», la operadora elige «Entrega de pedido»; después el servidor rechaza la primera.
    await openPicker(user, "Formulario", dialog);
    await user.click(await screen.findByRole("option", { name: "Entrega de pedido" }));
    release();
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "Cancelar" })).toBeEnabled());
    expect(within(dialog).queryByText(/ya no está disponible/)).not.toBeInTheDocument();
    expect(submit()).not.toHaveAttribute("aria-disabled");
  });

  it("en teléfono (390 y 320) ofrece «Enviar formulario» en el menú ⋮ con su motivo apagado, y dibuja todos los estados de lastForm manteniendo «Sin confirmar» al revisar (285)", async () => {
    for (const width of [390, 320] as const) {
      asPhone();
      Object.defineProperty(window, "innerWidth", { configurable: true, writable: true, value: width });
      setupOrgChat(chatRow({ windowOpenUntilUtc: closedWindow }));
      const { container, user, unmount } = mountWhatsApp(ownerWithForms, "/org/whatsapp/chats/c-tomas?inbox=internal");

      const actionsBtn = await screen.findByRole("button", { name: "Acciones de Tomás Acosta" });
      await user.click(actionsBtn);
      const sendItem = await screen.findByRole("menuitem", { name: "Enviar formulario" });
      expect(sendItem).toHaveAttribute("aria-disabled", "true");
      expect(await axe(container)).toHaveNoViolations();
      unmount();
    }

    // Desktop: todos los estados de lastForm en la bandeja, manteniendo «Sin confirmar» aunque el mensaje haya sido revisado (285).
    vi.unstubAllGlobals();
    const rows: WhatsAppConversationRowResponse[] = [
      chatRow({
        id: "r-unconf",
        contactName: "Ana Revisada",
        lastMessagePreview: null,
        lastForm: { formName: "Visita a cliente", state: "Unconfirmed" },
      }),
      chatRow({ id: "r-sent", contactName: "Bruno Enviado", lastMessagePreview: null, lastForm: { formName: "Control", state: "Sent" } }),
      chatRow({ id: "r-fail", contactName: "Carla Falló", lastMessagePreview: null, lastForm: { formName: "Control", state: "SendFailed" } }),
      chatRow({ id: "r-saving", contactName: "Diego Guardando", lastMessagePreview: null, lastForm: { formName: "Control", state: "Saving" } }),
      chatRow({ id: "r-saved", contactName: "Elena Respondió", lastMessagePreview: null, lastForm: { formName: "Pedido", state: "Saved" } }),
      chatRow({ id: "r-notsaved", contactName: "Fabio Rechazado", lastMessagePreview: null, lastForm: { formName: "Pedido", state: "NotSaved" } }),
      chatRow({ id: "r-unrec", contactName: "Gala Desconocida", lastMessagePreview: null, lastForm: { formName: null, state: "Unrecognized" } }),
    ];

    setupOrgChat(rows[0]!, {
      rows,
      messages: [
        chatMessage({
          id: "m-rev",
          kind: "Form",
          direction: "Outbound",
          status: "Uncertain",
          reviewedByName: "Ana Gómez",
          reviewedAtUtc: "2026-11-19T17:35:00Z",
          form: { sessionId: "s-rev", formName: "Visita a cliente", versionNumber: 3, state: "Waiting", canReadValues: true },
        }),
      ],
    });

    const { container } = mountWhatsApp(ownerWithForms, "/org/whatsapp/chats?inbox=internal");
    const listEl = await screen.findByRole("list", { name: "Conversaciones" });
    expect(await within(listEl).findByText("Sin confirmar")).toBeVisible();
    expect(within(listEl).getByText("Vos: Formulario · Visita a cliente")).toBeVisible();
    expect(within(listEl).getByText("Vos: Formulario · Control")).toBeVisible();
    expect(within(listEl).getByText("No se pudo mandar un formulario")).toBeVisible();
    expect(within(listEl).getByText("Envió un formulario · guardando")).toBeVisible();
    expect(within(listEl).getByText("Respondió Pedido")).toBeVisible();
    expect(within(listEl).getByText("No pudimos guardar un formulario")).toBeVisible();
    expect(within(listEl).getByText("Llegó un formulario que no se guardó")).toBeVisible();
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe("Enviar formulario con filtros por destinatario (E16 · F6)", () => {
  it("dice por qué no se puede mandar: le falta el dato (con el dato), el filtro no funciona y es un cliente", async () => {
    setupOrgChat(chatRow(), {
      forms: formsPayload([
        sendableForm({
          definitionId: "f-zona",
          versionId: "v-zona",
          name: "Visita a cliente",
          optionCounts: [{ fieldId: "q-prov", label: "Proveedores a consultar", count: 0 }],
          offerProblems: [
            { fieldId: "q-prov", label: "Proveedores a consultar", code: "Forms.Offer.RecipientDataMissing", dataName: "Zona" },
          ],
        }),
        sendableForm({
          definitionId: "f-filtro",
          versionId: "v-filtro",
          name: "Filtro caído",
          optionCounts: [{ fieldId: "q-prov", label: "Proveedores a consultar", count: 0 }],
          offerProblems: [{ fieldId: "q-prov", label: "Proveedores a consultar", code: "Forms.Offer.FilterUnavailable" }],
        }),
      ]),
    });
    const { user, container } = mountWhatsApp(ownerWithForms, "/org/whatsapp/chats?inbox=internal");
    await user.click(await screen.findByRole("button", { name: "Enviar formulario" }));
    const dialog = await screen.findByRole("dialog", { name: "Enviar un formulario a Tomás Acosta" });
    const submit = () => within(dialog).getByRole("button", { name: "Enviar formulario" });

    const expected: readonly [string, string][] = [
      ["Visita a cliente", "A Tomás Acosta le falta el dato «Zona». Cargalo en Datos de las personas."],
      ["Filtro caído", "El filtro dejó de funcionar. Avisale a quien administra los formularios."],
    ];
    for (const [formName, text] of expected) {
      await openPicker(user, "Formulario", dialog);
      await user.click(await screen.findByRole("option", { name: formName }));
      expect(within(dialog).getByText("Proveedores a consultar").nextElementSibling).toHaveTextContent(text);
      expect(submit()).toHaveAttribute("aria-disabled", "true");
      expect(submit()).toHaveAccessibleDescription(text);
    }
    expect(await axe(container)).toHaveNoViolations();
  });

  it("en Clientes, un formulario que depende de un dato de la persona no se manda, con su motivo", async () => {
    const customerRow = chatRow({ id: "c-cliente", inbox: "Customers", contactName: "Martina López" });
    setupOrgChat(customerRow, {
      forms: formsPayload([
        sendableForm({
          offerProblems: [{ fieldId: "q-prov", label: "Proveedores a consultar", code: "Forms.Offer.NotForCustomers" }],
        }),
      ]),
    });
    const { user } = mountWhatsApp(ownerWithForms, "/org/whatsapp/chats?inbox=customers");
    await user.click(await screen.findByRole("button", { name: "Enviar formulario" }));
    const dialog = await screen.findByRole("dialog", { name: "Enviar un formulario a Martina López" });
    await openPicker(user, "Formulario", dialog);
    await user.click(await screen.findByRole("option", { name: "Visita a cliente" }));
    const text = "Depende de un dato de la persona: no se le puede mandar a un cliente.";
    expect(within(dialog).getByText("Proveedores a consultar").nextElementSibling).toHaveTextContent(text);
    expect(within(dialog).getByRole("button", { name: "Enviar formulario" })).toHaveAccessibleDescription(text);
  });

  it("si el envío choca con que le falta el dato, lo dice con el dato y apaga el envío", async () => {
    setupOrgChat(chatRow(), { forms: formsPayload([sendableForm()]) });
    let posted = 0;
    server.use(
      http.post(`${org}/internal/conversations/c-tomas/forms`, () => {
        posted += 1;
        return HttpResponse.json(
          { status: 409, code: "Forms.Offer.RecipientDataMissing", detail: "A quien lo recibe le falta un dato.", dataName: "Zona" },
          { status: 409 },
        );
      }),
    );
    const { user } = mountWhatsApp(ownerWithForms, "/org/whatsapp/chats?inbox=internal");
    await user.click(await screen.findByRole("button", { name: "Enviar formulario" }));
    const dialog = await screen.findByRole("dialog", { name: "Enviar un formulario a Tomás Acosta" });
    await openPicker(user, "Formulario", dialog);
    await user.click(await screen.findByRole("option", { name: "Visita a cliente" }));
    const submit = () => within(dialog).getByRole("button", { name: "Enviar formulario" });
    await user.click(submit());

    const text = "A Tomás Acosta le falta el dato «Zona». Cargalo en Datos de las personas.";
    expect(await within(dialog).findByText(text, { selector: ":not([hidden])" })).toBeVisible();
    expect(submit()).toHaveAttribute("aria-disabled", "true");
    await user.click(submit());
    expect(posted).toBe(1);
  });
});

it("ofrece el formulario solo app apagado, sin poder elegirlo ni enviarlo", async () => {
  setupOrgChat(chatRow(), { forms: formsPayload([
    { definitionId: "f-app", appOnly: true, name: "Visita interna", prefix: "INT" },
    sendableForm(),
  ]) });
  const { user } = mountWhatsApp(ownerWithForms, "/org/whatsapp/chats?inbox=internal");
  await user.click(await screen.findByRole("button", { name: "Enviar formulario" }));
  const dialog = await screen.findByRole("dialog", { name: "Enviar un formulario a Tomás Acosta" });
  await openPicker(user, "Formulario", dialog);
  const disabled = await screen.findByRole("option", { name: /Visita interna/ });
  expect(disabled).toHaveAttribute("aria-disabled", "true");
  await user.click(disabled);
  expect(disabled).toHaveAttribute("aria-selected", "false");
});

it("muestra el pedido y la ubicación del chat con un enlace que no carga un mapa por su cuenta", async () => {
  setupOrgChat(chatRow(), { messages: [
    chatMessage({ id: "msg-request", kind: "LocationRequest", text: null, direction: "Outbound",
      locationRequest: { formName: "Visita a cliente", state: "Expired" } }),
    chatMessage({ id: "msg-location", kind: "Location", text: null,
      location: { latitude: -34.603722, longitude: -58.381592 } }),
  ] });
  mountWhatsApp(ownerWithForms, "/org/whatsapp/chats?inbox=internal");
  expect(await screen.findByText("El pedido de ubicación venció.")).toBeVisible();
  const map = screen.getByRole("link", { name: "Ver en el mapa" });
  expect(map).toHaveAttribute("rel", "noopener noreferrer");
  expect(map).toHaveAttribute("href", "https://www.google.com/maps/search/?api=1&query=-34.603722%2C%20-58.381592");
  expect(screen.queryByTitle(/mapa/i)).not.toBeInTheDocument();
});
