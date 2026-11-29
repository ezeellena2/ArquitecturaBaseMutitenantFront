import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { AppProviders } from "@/app/providers";
import { moduleComposition } from "@/app/moduleComposition";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { createQueryClient } from "@/shared/api/queryClient";
import { fixtureAuth } from "@/test/mocks/authContext";
import { meHandlerFor } from "@/test/mocks/handlers";
import { server } from "@/test/mocks/server";
import type { WhatsAppChatMessageResponse } from "../../api/types";
import { whatsappOwner } from "../../test/support";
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

function mountThread(messages: readonly WhatsAppChatMessageResponse[], perspective: ThreadPerspective = { kind: "team" }) {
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
          phone={false}
          hasEarlier={false}
          loadingEarlier={false}
          onLoadEarlier={() => {}}
        />
      </AppProviders>
    </MemoryRouter>,
  );
}

describe("MessageThread (multimedia con y sin texto adjunto)", () => {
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
