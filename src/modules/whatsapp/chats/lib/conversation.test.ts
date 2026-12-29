import { describe, expect, it } from "vitest";
import type { WhatsAppChatMessageResponse, WhatsAppConversationRowResponse } from "../../api/types";
import { chronological, composerState, initialsOf, lastInbound, pruneComposerFlags, rowAssignment, rowDescriptors, templatePreview, whatsappLink } from "./conversation";

const at = (id: string, createdAtUtc: string, direction: WhatsAppChatMessageResponse["direction"] = "Inbound"): WhatsAppChatMessageResponse =>
  ({ id, kind: "Text", direction, author: null, text: id, mediaKind: null, status: "Received", failureReason: null, createdAtUtc });

describe("orden del hilo", () => {
  it("muestra el adjunto y la elección antes de sus respuestas dentro del mismo segundo", () => {
    const page = [
      at("horario", "2026-12-29T14:46:44.231456Z", "Outbound"),
      at("elección", "2026-12-29T14:46:44Z"),
      at("opciones", "2026-12-29T14:46:43.1Z", "Outbound"),
      at("foto", "2026-12-29T14:46:43Z"),
    ];
    expect(chronological(page).map(({ id }) => id)).toEqual(["foto", "opciones", "elección", "horario"]);
    expect(page[0].id).toBe("horario");
  });

  it("conserva el orden de fracciones de diferente longitud y precisión menor a un milisegundo", () => {
    const page = [at("tres", "2026-12-29T14:46:43.100002Z"), at("dos", "2026-12-29T14:46:43.100001Z"), at("uno", "2026-12-29T14:46:43.1Z")];
    expect(chronological(page).map(({ id }) => id)).toEqual(["uno", "dos", "tres"]);
  });

  it("la página llega con lo más nuevo primero (CC15) y el hilo va del más viejo al más nuevo, como WhatsApp", () => {
    const page = [at("respuesta", "2026-10-15T21:00:05Z", "Outbound"), at("hola", "2026-10-15T21:00:00Z"), at("ayer", "2026-10-14T20:46:00Z")];
    expect(chronological(page).map((message) => message.id)).toEqual(["ayer", "hola", "respuesta"]);
    expect(lastInbound(chronological(page))?.id).toBe("hola");
  });

  it("a la misma hora da vuelta el orden del contrato", () => {
    expect(chronological([at("segundo", "2026-10-15T21:00:00Z"), at("primero", "2026-10-15T21:00:00Z")]).map((message) => message.id)).toEqual(["primero", "segundo"]);
  });
});

const row = (overrides: Partial<WhatsAppConversationRowResponse> = {}): WhatsAppConversationRowResponse => ({
  id: "c", inbox: "Customers", contactId: null, contactName: "Martina López", displayNumber: "+5491155556203", tags: [], lastMessagePreview: null,
  lastMessageAtUtc: "2026-10-12T13:42:00Z", unread: false, team: { id: "t", name: "Ventas" }, assignee: { id: "yo", name: "Lucía Fernández" },
  linkedToAccount: false, windowOpenUntilUtc: "2999-01-01T00:00:00Z", readOnly: false, accountId: null, version: 1,
  channel: { id: "n", displayNumber: "+5493515550200", status: "Connected" }, assignedToMe: true, ...overrides,
});
const none = { paymentRequired: false, windowClosed: false };

describe("estado del compositor", () => {
  it("el número desconectado manda sobre todo lo demás (D7)", () => {
    expect(composerState(row({ readOnly: true, assignee: { id: "otra", name: "Tomás" }, assignedToMe: false, windowOpenUntilUtc: null }), { paymentRequired: true, windowClosed: true }))
      .toEqual({ kind: "readOnly" });
    expect(composerState(row({ channel: { id: "n", displayNumber: "+5493515550200", status: "Disconnected" } }), none)).toEqual({ kind: "readOnly" });
  });

  it("si lo atiende otra persona solo queda la nota: lo dice `assignedToMe` (CC13)", () => {
    expect(composerState(row({ assignee: { id: "otra", name: "Tomás Acosta" }, assignedToMe: false }), none)).toEqual({ kind: "takenByOther", name: "Tomás Acosta" });
    expect(composerState(row({ assignee: { id: "otra", name: "Lucía Fernández" }, assignedToMe: true }), none)).toEqual({ kind: "open" });
  });

  it("sin tomar se puede escribir: mandar lo toma", () => {
    expect(composerState(row({ assignee: null, assignedToMe: false }), none)).toEqual({ kind: "open" });
  });

  it("pasadas las 24 h, o sin ventana, o si el back lo dijo, solo plantilla", () => {
    expect(composerState(row({ windowOpenUntilUtc: "2020-01-01T00:00:00Z" }), none)).toEqual({ kind: "windowClosed" });
    expect(composerState(row({ windowOpenUntilUtc: null }), none)).toEqual({ kind: "windowClosed" });
    expect(composerState(row(), { paymentRequired: false, windowClosed: true })).toEqual({ kind: "windowClosed" });
  });

  // D1: sin medio de pago el número responde hasta los 1.000 gratis del mes; las plantillas siempre lo exigen.
  it("sin medio de pago se responde dentro de las 24 h; pasadas, o con el 409 del tope, no sale nada", () => {
    const missing = { channel: { id: "n", displayNumber: "+5493515550200", status: "PaymentMissing" as const } };
    expect(composerState(row(missing), none)).toEqual({ kind: "open" });
    expect(composerState(row({ ...missing, windowOpenUntilUtc: null }), none)).toEqual({ kind: "paymentRequired", reason: "template" });
    expect(composerState(row(), { paymentRequired: true, windowClosed: false })).toEqual({ kind: "paymentRequired", reason: "freeLimit" });
  });

  // KAN-93: las marcas locales de un 409 se despejan cuando el servidor trae la ventana nueva o el canal conectado.
  it("windowClosed se limpia cuando llega una ventana futura nueva y sigue cerrado mientras siga la misma", () => {
    const rejected = { windowClosed: { windowOpenUntilUtc: "2999-01-01T00:00:00Z" } };
    expect(composerState(row({ windowOpenUntilUtc: "2999-01-01T00:00:00Z" }), rejected)).toEqual({ kind: "windowClosed" });
    expect(composerState(row({ windowOpenUntilUtc: "2999-01-02T00:00:00Z" }), rejected)).toEqual({ kind: "open" });
    expect(pruneComposerFlags(row({ windowOpenUntilUtc: "2999-01-02T00:00:00Z" }), rejected)).toEqual({});
    expect(composerState(row({ windowOpenUntilUtc: "2999-01-01T00:00:00Z" }), { windowClosed: { windowOpenUntilUtc: null } })).toEqual({ kind: "open" });
  });

  it("paymentRequired se limpia cuando el canal sale de PaymentMissing y vuelve a Connected", () => {
    const missing = row({ channel: { id: "n", displayNumber: "+5493515550200", status: "PaymentMissing" } });
    const connected = row({ channel: { id: "n", displayNumber: "+5493515550200", status: "Connected" } });
    const fromMissing = { paymentRequired: { channelStatus: "PaymentMissing" as const, rejectedAt: 1 } };
    expect(composerState(missing, fromMissing, 1)).toEqual({ kind: "paymentRequired", reason: "freeLimit" });
    expect(composerState(connected, fromMissing, 2)).toEqual({ kind: "open" });
    expect(pruneComposerFlags(connected, fromMissing, 2)).toEqual({});

    // Si el 409 ocurrió con caché vieja en Connected, bloquea hasta la siguiente lectura en Connected.
    const fromStaleConnected = { paymentRequired: { channelStatus: "Connected" as const, rejectedAt: 1 } };
    expect(composerState(connected, fromStaleConnected, 1)).toEqual({ kind: "paymentRequired", reason: "freeLimit" });
    expect(composerState(missing, fromStaleConnected, 2)).toEqual({ kind: "paymentRequired", reason: "freeLimit" });
    expect(composerState(connected, fromStaleConnected, 3)).toEqual({ kind: "open" });
  });

  it("readOnly local se limpia cuando una lectura posterior trae el chat editable y el canal conectado", () => {
    const flag = { readOnly: { rejectedAt: 1 } };
    expect(composerState(row(), flag, 1)).toEqual({ kind: "readOnly" });
    expect(composerState(row({ readOnly: true }), flag, 2)).toEqual({ kind: "readOnly" });
    expect(composerState(row(), flag, 2)).toEqual({ kind: "open" });
    expect(pruneComposerFlags(row(), flag, 2)).toEqual({});
  });

  it("reconnectRequired bloquea envíos salvo nota interna y se limpia cuando el canal vuelve a Connected; Restricted deja responder dentro de 24h", () => {
    expect(composerState(row({ channel: { id: "n", displayNumber: "+5493515550200", status: "ReconnectRequired" } }), none))
      .toEqual({ kind: "reconnectRequired" });
    expect(composerState(row({ channel: { id: "n", displayNumber: "+5493515550200", status: "Restricted" } }), none))
      .toEqual({ kind: "open" });
    const flag = { reconnectRequired: { rejectedAt: 1 } };
    expect(composerState(row(), flag, 1)).toEqual({ kind: "reconnectRequired" });
    expect(composerState(row({ channel: { id: "n", displayNumber: "+5493515550200", status: "ReconnectRequired" } }), flag, 2))
      .toEqual({ kind: "reconnectRequired" });
    expect(composerState(row(), flag, 2)).toEqual({ kind: "open" });
    expect(pruneComposerFlags(row(), flag, 2)).toEqual({});
  });
});

describe("encabezado y fila", () => {
  const texts = { untaken: "Sin tomar", linked: "Vinculada a su cuenta", employee: "Empleado" };
  it("sin tomar dice el equipo; si no, lo que se sabe del contacto o quién lo atiende", () => {
    expect(rowDescriptors(row({ assignee: null, assignedToMe: false }), texts)).toEqual(["Sin tomar", "Ventas"]);
    expect(rowDescriptors(row({ linkedToAccount: true, tags: ["Mayorista"] }), texts)).toEqual(["Vinculada a su cuenta", "Mayorista"]);
    expect(rowDescriptors(row({ inbox: "Internal" }), texts)).toEqual(["Empleado"]);
    expect(rowDescriptors(row(), texts)).toEqual(["Ventas", "Lucía Fernández"]);
    expect(rowAssignment(row({ assignee: null, assignedToMe: false }), "Sin tomar")).toBe("Ventas · Sin tomar");
    expect(initialsOf("Martina López")).toBe("ML");
  });
});

describe("plantilla", () => {
  it("la vista previa reemplaza cada variable por lo escrito y deja las vacías como están", () => {
    expect(templatePreview("Hola {{1}}, tu pedido {{2}} está listo.", ["Martina", " "])).toEqual([
      { kind: "text", text: "Hola " }, { kind: "variable", index: 0, text: "Martina" }, { kind: "text", text: ", tu pedido " },
      { kind: "variable", index: 1, text: "{{2}}" }, { kind: "text", text: " está listo." },
    ]);
  });
});

it("«Seguir en WhatsApp» abre wa.me con los dígitos", () => {
  expect(whatsappLink("+54 9 11 5555-0300")).toBe("https://wa.me/5491155550300");
});
