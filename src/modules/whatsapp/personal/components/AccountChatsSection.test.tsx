import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { server } from "@/test/mocks/server";
import { asPhone } from "@/test/utils/phone";
import { mountWhatsApp, whatsappPerson } from "../../test/support";
import type { AccountWhatsAppChat } from "../api/chats";

const path = "/api/me/whatsapp/chats";
const unlinked: AccountWhatsAppChat = {
  organizationId: "clementina", organizationName: "La Clementina", organizationStatus: "Active", link: "Unlinked", linkId: "chat-especifico",
};

function list(items: AccountWhatsAppChat[]) {
  return { items, page: 1, pageSize: 50, totalCount: items.length, totalPages: 1, hasPrevious: false, hasNext: false };
}

describe("Chat de WhatsApp en Mi cuenta", () => {
  it("distingue los estados, la ventana de avisos y el enlace al chat público", async () => {
    server.use(http.get(path, () => HttpResponse.json(list([
      unlinked,
      { ...unlinked, organizationId: "activa", organizationName: "Grupo Delta", link: "Linked", noticesUntilUtc: "2099-10-16T12:40:00Z" },
      { ...unlinked, organizationId: "ventana-cerrada", organizationName: "La Tienda", link: "Linked", noticesUntilUtc: "2000-10-16T12:40:00Z" },
      { ...unlinked, organizationId: "sin-chat", organizationName: "La Panadería", link: "NoChat", linkId: null, displayNumber: "+5491155550300" },
      { ...unlinked, organizationId: "suspendida", organizationName: "Beta S.R.L.", organizationStatus: "Suspended", link: "Linked" },
    ]))));
    const { container } = mountWhatsApp(whatsappPerson, "/cuenta");
    const section = await screen.findByRole("region", { name: "Chat de WhatsApp" });
    expect(within(section).getByRole("heading", { name: "Chat de WhatsApp" }).querySelector("svg")).toBeInTheDocument();
    expect(await within(section).findByText(/Llegan hasta el 16\/10\/2099, 09:40/)).toBeVisible();
    expect(within(section).getAllByText("Vinculado", { exact: true })).toHaveLength(2);
    expect(within(section).getByText("Solo con plantilla")).toBeVisible();
    expect(within(section).getByText("Suspendida")).toBeVisible();
    expect(within(section).getByText("Sin chat todavía")).toBeVisible();
    expect(within(section).getByRole("link", { name: "Abrir el chat" })).toHaveAttribute("href", "https://wa.me/5491155550300");
    expect(within(section).getAllByRole("button", { name: /^Acciones de/ })).toHaveLength(1);
    expect(await axe(container)).toHaveNoViolations();
  });

  it("desde la hoja móvil verifica el chat exacto sin tocar Cómo entrás", async () => {
    asPhone();
    let linked = false;
    const writes: [string, string | null][] = [];
    server.use(
      http.get(path, () => HttpResponse.json(list([{ ...unlinked, link: linked ? "Linked" : "Unlinked" }]))),
      http.post(`${path}/:id/code`, ({ params, request }) => {
        writes.push([String(params.id), request.headers.get("Idempotency-Key")]);
        return HttpResponse.json({ resendAfterSeconds: 60 }, { status: 202 });
      }),
      http.post(`${path}/:id/link`, async ({ params, request }) => {
        writes.push([String(params.id), request.headers.get("Idempotency-Key")]);
        expect(await request.json()).toEqual({ code: "123456" });
        linked = true;
        return HttpResponse.json({ ...unlinked, link: "Linked" });
      }),
    );
    const { user } = mountWhatsApp(whatsappPerson, "/cuenta");
    await user.click(await screen.findByRole("button", { name: "Acciones de La Clementina" }));
    await user.click(await screen.findByRole("menuitem", { name: "Vincular" }));
    const dialog = await screen.findByRole("dialog", { name: "Vincular Chat de WhatsApp" });
    await user.type(await within(dialog).findByRole("textbox", { name: "Código 1" }), "123456");
    await user.click(within(dialog).getByRole("button", { name: "Verificar" }));
    expect(await screen.findByText("Vinculado", { exact: true })).toBeVisible();
    expect(writes).toEqual([["chat-especifico", expect.any(String)], ["chat-especifico", expect.any(String)]]);
  });

  it("mantiene abierto el diálogo de código cuando hay que esperar por cupo", async () => {
    server.use(
      http.get(path, () => HttpResponse.json(list([unlinked]))),
      http.post(`${path}/:id/code`, () => HttpResponse.json({ title: "Limitado", status: 429 }, { status: 429, headers: { "Retry-After": "60" } })),
    );
    const { user } = mountWhatsApp(whatsappPerson, "/cuenta");
    (await screen.findByRole("button", { name: "Acciones de La Clementina" })).focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("menuitem", { name: "Vincular" }));
    const dialog = await screen.findByRole("dialog", { name: "Vincular Chat de WhatsApp" });
    expect(await within(dialog).findByRole("button", { name: /Reintentá en/ })).toBeDisabled();
    await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Acciones de La Clementina" })).toHaveFocus());
  });

  it("oculta la sección sin WhatsApp", async () => {
    let reads = 0;
    server.use(http.get(path, () => { reads++; return HttpResponse.json(list([])); }));
    mountWhatsApp({ ...whatsappPerson, features: [] }, "/cuenta");
    expect(await screen.findByRole("heading", { name: "Cómo entrás" })).toBeVisible();
    expect(screen.queryByRole("region", { name: "Chat de WhatsApp" })).not.toBeInTheDocument();
    expect(reads).toBe(0);
  });
});
