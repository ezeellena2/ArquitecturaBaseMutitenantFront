import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { AppProviders } from "@/app/providers";
import { moduleComposition } from "@/app/moduleComposition";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { configureHttpClient, resetHttpClient } from "@/shared/api/httpClient";
import { createQueryClient } from "@/shared/api/queryClient";
import { fixtureAuth } from "@/test/mocks/authContext";
import { meHandlerFor } from "@/test/mocks/handlers";
import { server } from "@/test/mocks/server";
import type { WhatsAppChatMessageResponse } from "../../api/types";
import { whatsappOwner } from "../../test/support";
import type { ChatFileLocation } from "../lib/chatAttachments";
import { MessageThread, type ThreadPerspective } from "./MessageThread";

function mediaMessage(overrides: Partial<WhatsAppChatMessageResponse> = {}): WhatsAppChatMessageResponse {
  return {
    id: "m-media-1",
    kind: "Media",
    direction: "Inbound",
    author: null,
    text: null,
    mediaKind: "Image",
    status: "Received",
    failureReason: null,
    createdAtUtc: "2026-10-12T13:39:00Z",
    ...overrides,
  };
}

const fileLocation: ChatFileLocation = { scope: { kind: "organization", inbox: "customers" }, conversationId: "thread" };

function mountThread(messages: readonly WhatsAppChatMessageResponse[], perspective: ThreadPerspective = { kind: "team" },
  location = fileLocation, phone = false) {
  server.use(meHandlerFor(whatsappOwner));
  const client = createQueryClient({ queries: { retry: false }, mutations: { retry: false } });
  client.setQueryData(currentUserQueryKey, whatsappOwner);
  return render(
    <MemoryRouter>
      <AppProviders client={client} authContext={fixtureAuth("business-e6-admin")} modules={moduleComposition}>
        <MessageThread
          messages={messages}
          perspective={perspective}
          label="Mensajes"
          phone={phone}
          hasEarlier={false}
          loadingEarlier={false}
          onLoadEarlier={() => {}}
          fileLocation={location}
        />
      </AppProviders>
    </MemoryRouter>,
  );
}

describe("MessageThread (multimedia con y sin texto adjunto)", () => {
  afterEach(() => { vi.restoreAllMocks(); resetHttpClient(); });

  it("muestra la tarjeta de un contacto recibido sólo en el chat de la organización", async () => {
    const incoming = mediaMessage({ mediaKind: "Other", sharedContact: { name: "Carlos Ibáñez", phone: "+5491155557788" } });
    const { unmount } = mountThread([incoming], { kind: "team" }, fileLocation, true);
    const card = await screen.findByRole("group", { name: "Contacto compartido" });
    expect(within(card).getByText("Carlos Ibáñez")).toBeVisible();
    expect(await within(card).findByText(/7788$/)).toBeVisible();
    expect(within(card).queryByText("+5491155557788")).not.toBeInTheDocument();
    unmount();

    const personal = mountThread([incoming], { kind: "person", organizationName: "Grupo Delta" });
    expect(screen.queryByText("Carlos Ibáñez")).not.toBeInTheDocument();
    personal.unmount();
    mountThread([incoming], { kind: "team" }, { ...fileLocation, scope: { kind: "platform" } });
    expect(screen.queryByText("Carlos Ibáñez")).not.toBeInTheDocument();
  });

  it("lee el motivo documental solo al abrirlo y lo conserva fuera del chat personal", async () => {
    const id = "019b1d8c-c6c2-7000-8000-000000000025";
    const invoked = vi.fn();
    server.use(http.get(`/api/organization/whatsapp/customers/conversations/thread/actions/${id}`, ({ request }) => {
      invoked(request.cache);
      return HttpResponse.json({ kind: "ExactReply", used: [], createdAtUtc: "2026-10-12T13:39:00Z",
        documentReason: { recognized: "Recibo de materiales", read: "14 de 16 datos" } });
    }));
    const inbound = mediaMessage({ mediaKind: "Document", assistantActionId: id, documentAction: "Proposed" });
    const outbound = mediaMessage({ id: "ask", kind: "Text", direction: "Outbound", text: "¿De qué obra es?", assistantActionId: id,
      documentAction: "Asked" });
    const { unmount } = mountThread([inbound, outbound]);
    await screen.findByRole("button", { name: "Por qué preguntó" });
    expect(invoked).not.toHaveBeenCalled();
    await userEvent.setup().click(screen.getByRole("button", { name: "Por qué lo propuso" }));
    const detail = await screen.findByRole("dialog", { name: "Por qué lo propuso" });
    expect(await within(detail).findByText("Recibo de materiales")).toBeVisible();
    expect(within(detail).getByText("14 de 16 datos")).toBeVisible();
    expect(invoked).toHaveBeenCalledExactlyOnceWith("no-store");
    unmount();
    mountThread([inbound, outbound], { kind: "person", organizationName: "Grupo Delta" });
    await screen.findByText("¿De qué obra es?");
    expect(screen.queryByRole("button", { name: "Por qué preguntó" })).not.toBeInTheDocument();
    expect(invoked).toHaveBeenCalledTimes(1);
  });

  it("carga el motivo de una respuesta solo al abrirlo en el chat de la organización", async () => {
    const id = "019b1d8c-c6c2-7000-8000-000000000001";
    const invoked = vi.fn();
    server.use(http.get(`/api/organization/whatsapp/customers/conversations/thread/actions/${id}`, () => {
      invoked();
      return HttpResponse.json({
        assistantName: "Delta Soporte", caseName: "Horario", kind: "ExactReply", why: "Consultó el horario publicado", used: [],
        text: "Abrimos el lunes", createdAtUtc: "2026-10-12T13:39:00Z",
      });
    }));
    const outbound = mediaMessage({ kind: "Text", direction: "Outbound", status: "Sent", text: "Abrimos el lunes", assistantActionId: id, assistantName: "Delta Soporte" });
    const user = userEvent.setup();
    const { unmount } = mountThread([outbound]);
    const action = await screen.findByRole("button", { name: "Por qué respondió esto" });
    expect(screen.getByText(/^Delta Soporte ·/)).toBeVisible();
    expect(invoked).not.toHaveBeenCalled();
    await user.click(action);
    const detail = await screen.findByRole("dialog", { name: "Por qué respondió esto" });
    expect(await within(detail).findByText("Consultó el horario publicado")).toBeVisible();
    expect(within(detail).getByText("Delta Soporte")).toBeVisible();
    expect(invoked).toHaveBeenCalledTimes(1);

    unmount();
    mountThread([outbound], { kind: "person", organizationName: "Grupo Delta" });
    expect(await screen.findByText("Abrimos el lunes")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Por qué respondió esto" })).not.toBeInTheDocument();
    expect(screen.queryByText(/Delta Soporte/)).not.toBeInTheDocument();
    expect(invoked).toHaveBeenCalledTimes(1);
  });

  it("distingue el aviso de una regla, el de la app y una respuesta habitual del bot", async () => {
    const form = { kind: "Rule", formName: "Visita a cliente" } as const;
    const stalled = { kind: "Stalled", formName: "Pedido de materiales" } as const;
    const rule = { ...mediaMessage({ id: "rule", kind: "Text", direction: "Outbound", status: "Read", text: "Recibimos VIS-000126." }), formNotice: form };
    const app = { ...mediaMessage({ id: "stalled", kind: "Text", direction: "Outbound", status: "Delivered", text: "Tu respuesta quedó frenada." }), formNotice: stalled };
    const ordinary = mediaMessage({ id: "bot", kind: "Text", direction: "Outbound", status: "Sent", text: "Recibimos VIS-000126." });
    const { container } = mountThread([rule, app, ordinary]);

    const ruleCard = await screen.findByRole("group", { name: "Acción del formulario" });
    expect(within(ruleCard).getByText("Aviso automático")).toBeVisible();
    expect(within(ruleCard).getByText("Visita a cliente")).toBeVisible();
    const appCard = screen.getByRole("group", { name: "Aviso de la app" });
    expect(within(appCard).getByText("Regla frenada")).toBeVisible();
    expect(within(appCard).getByText("Pedido de materiales")).toBeVisible();
    expect(screen.getByText("Automático · 10:39 · Leído")).toBeVisible();
    expect(screen.getByText("Respuesta automática · 10:39")).toBeVisible();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("mantiene el texto y el remitente en Mensajes de la persona", async () => {
    const rule = { ...mediaMessage({ id: "rule", kind: "Text", direction: "Outbound", status: "Sent", text: "Recibimos VIS-000126." }),
      formNotice: { kind: "Rule", formName: "Visita a cliente" } as const };
    mountThread([rule], { kind: "person", organizationName: "Grupo Delta" });
    expect(await screen.findByText("Recibimos VIS-000126.")).toBeVisible();
    expect(screen.getByText("Grupo Delta · 10:39")).toBeVisible();
    expect(screen.queryByRole("group", { name: "Acción del formulario" })).not.toBeInTheDocument();
  });

  it("carga el audio en privado al pedir reproducir y libera su URL al desmontar", async () => {
    const load = vi.fn((_request: Request) =>
      new HttpResponse(new Uint8Array([1, 2]), { headers: { "Content-Type": "audio/mpeg" } }));
    server.use(http.get("/api/organization/whatsapp/customers/conversations/thread/files/file-audio/content", ({ request }) => load(request)));
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:local-player");
    const revoke = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    const user = userEvent.setup();
    const { container, unmount } = mountThread([mediaMessage({
      mediaKind: "Audio",
      transcript: "Quería confirmar el horario.",
      file: { id: "file-audio", kind: "Audio", name: "voz.mp3", size: 320_000, state: "Stored", hasThumbnail: false },
    })]);
    const play = await screen.findByRole("button", { name: "Reproducir el audio" });
    expect(screen.getByText("320 KB")).toBeVisible();
    expect(screen.getByText("Quería confirmar el horario.")).toBeVisible();
    expect(load).not.toHaveBeenCalled();
    configureHttpClient({ getAccessToken: () => "private-media-test" });
    await user.click(play);
    await waitFor(() => expect(container.querySelector("audio")).toHaveAttribute("src", "blob:local-player"));
    expect(load.mock.calls[0]?.[0].headers.get("Authorization")).toBe("Bearer private-media-test");
    expect(container.querySelector("audio")).toHaveAttribute("controls");
    unmount();
    expect(revoke).toHaveBeenCalledWith("blob:local-player");
  });

  it("distingue la foto pendiente y fallida del adjunto sin descarga", async () => {
    mountThread([
      mediaMessage({ id: "pending", file: { id: "file-pending", kind: "Image", state: "Pending", hasThumbnail: false } }),
      mediaMessage({ id: "failed", file: { id: "file-failed", kind: "Image", state: "Failed", hasThumbnail: false } }),
      mediaMessage({ id: "skipped", mediaKind: "Document", file: { id: "file-skipped", kind: "Document", state: "Skipped", hasThumbnail: false } }),
    ]);
    expect(await screen.findByText("Bajando la foto…")).toBeVisible();
    expect(screen.getByText("No pudimos bajar la foto")).toBeVisible();
    expect(screen.getByText("Mandó un documento")).toBeVisible();
    expect(screen.queryByRole("button", { name: /Descargar|Ver Foto/ })).not.toBeInTheDocument();
  });

  // WA-Chats-Audio: al costado, a 768 dejaba «Mandó un audio» en cuatro renglones.
  it.each([[{ transcript: "Quería confirmar el horario." }, "Quería confirmar el horario."], [{ transcriptionFailed: true }, "No pudimos pasar este audio a texto"]])(
    "sin el archivo, lo que se oyó en el audio va debajo de lo que llegó (%o)", async (heard, text) => {
      mountThread([mediaMessage({ mediaKind: "Audio", ...heard })]);
      const bubble = (await screen.findByText("Mandó un audio")).parentElement!;
      expect(bubble).toHaveClass("flex", "flex-col");
      expect(bubble).toContainElement(screen.getByText(text));
    });

  it("Personal solo muestra el tipo aunque lleguen metadatos de un archivo", async () => {
    mountThread([mediaMessage({
      mediaKind: "Document",
      file: { id: "file-store", kind: "Document", name: "privado.pdf", state: "Stored", hasThumbnail: false },
    })], { kind: "person", organizationName: "Organización" });
    expect(await screen.findByText("Mandó un documento")).toBeVisible();
    expect(screen.queryByText("privado.pdf")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Descargar/ })).not.toBeInTheDocument();
  });

  it("muestra el aviso del archivo y debajo su caption dentro del mismo globo en foto, documento y video", async () => {
    const { container } = mountThread([
      mediaMessage({ id: "m-1", mediaKind: "Image", text: "Este es el comprobante" }),
      mediaMessage({ id: "m-2", mediaKind: "Document", text: "Factura octubre" }),
      mediaMessage({ id: "m-3", mediaKind: "Video", direction: "Outbound", status: "Sent", sentFromPhone: true, text: "Video de muestra" }),
      mediaMessage({ id: "m-4", mediaKind: "Image", text: null }),
    ]);

    const photoLabel = await screen.findAllByText("Mandó una foto");
    expect(photoLabel).toHaveLength(2);
    expect(screen.getByText("Este es el comprobante")).toBeVisible();
    expect(screen.getByText("Mandó un documento")).toBeVisible();
    expect(screen.getByText("Factura octubre")).toBeVisible();
    expect(screen.getByText("Mandó un video")).toBeVisible();
    expect(screen.getByText("Video de muestra")).toBeVisible();

    const withCaptionBubble = photoLabel[0]!.parentElement!;
    expect(withCaptionBubble).toHaveTextContent("Mandó una foto");
    expect(withCaptionBubble).toHaveTextContent("Este es el comprobante");

    expect(await axe(container)).toHaveNoViolations();
  });
});
