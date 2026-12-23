import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { server } from "@/test/mocks/server";
import { asPhone } from "@/test/utils/phone";
import { mountWhatsApp, whatsappMember, whatsappOwner } from "../../test/support";
import type { WhatsAppBroadcastPauseReason, WhatsAppBroadcastResponse } from "../../api/types";
import { frameHandlers, paged, scheduled, sent } from "../test/fixtures";

beforeAll(async () => { await import("./BroadcastsPage"); await import("./BroadcastPage"); });
beforeEach(() => frameHandlers());
afterEach(() => vi.unstubAllGlobals());

const list = (items = [sent, scheduled], programmed = 1, pausedCount = 0) => ({ broadcasts: paged(items), scheduled: programmed, paused: pausedCount });
const pausedBroadcast = (
  reason: WhatsAppBroadcastPauseReason = "ChannelReconnectRequired",
  canResume = false,
  restrictedUntilUtc: string | null = null,
): WhatsAppBroadcastResponse => ({
  ...sent,
  id: "broadcast-paused",
  name: "Promo de fin de año",
  status: "Paused",
  recipients: 124,
  // Salieron 40; 2 se saltearon por no aceptar, 6 no llegaron y 3 están «Sin confirmar»: faltan 73.
  sent: 40, pending: 73,
  delivered: 40,
  read: 12,
  unsubscribed: 2,
  failed: 6,
  uncertain: 3,
  version: 9,
  pause: {
    reason,
    channelNumber: "+5493515550200",
    canResume,
    restrictedUntilUtc,
    pausedAtUtc: "2026-11-28T17:30:00Z",
  },
});

describe("Difusiones", () => {
  it("separa pendientes y casos en revisión al vencer y solo ofrece reprogramar o cancelar el envío", async () => {
    const item = { ...pausedBroadcast("WindowExpired"), canReschedule: true };
    server.use(http.get("/api/organization/whatsapp/broadcasts", () => HttpResponse.json(list([item], 0, 1))));
    const { user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/difusiones");
    expect(await screen.findByText(/Pausada por vencimiento · 73 pendientes · 3 en revisión/)).toBeVisible();
    screen.getByRole("button", { name: "Acciones de Promo de fin de año" }).focus();
    await user.keyboard("{Enter}");
    const menu = await screen.findByRole("menu");
    expect(within(menu).queryByRole("menuitem", { name: "Reanudar" })).not.toBeInTheDocument();
    expect(within(menu).getByRole("menuitem", { name: "Reprogramar pendientes" })).toBeVisible();
    expect(within(menu).getByRole("menuitem", { name: "Cancelar difusión" })).toBeVisible();
  });

  it("H09 separa fecha y estado, relee resultados y distingue cero de una difusión sin enviar", async () => {
    server.use(
      http.get("/api/organization/whatsapp/broadcasts", () => HttpResponse.json(list())),
      http.get("/api/organization/whatsapp/broadcasts/broadcast-sent", () => HttpResponse.json({ broadcast: { ...sent, read: 0 }, recipients: paged([]) })),
      http.get("/api/organization/whatsapp/broadcasts/broadcast-scheduled", () => HttpResponse.json({ broadcast: scheduled, recipients: paged([]) })),
    );
    const { container, user, router } = mountWhatsApp(whatsappOwner, "/org/whatsapp/difusiones?sort=-delivered");
    expect(await screen.findByRole("heading", { level: 1, name: "Difusiones" })).toBeVisible();
    expect(await screen.findByText("2 difusiones")).toBeVisible();
    expect(screen.getByText("1 programada")).toBeVisible();
    expect(screen.getAllByRole("columnheader").map((header) => header.textContent)).toEqual(["Difusión", "Estado", "Fecha", "Acciones"]);
    const identity = screen.getByRole("button", { name: "20 % en empanadas" });
    expect(within(identity.closest("tr")!).getAllByRole("cell")[2]).toHaveTextContent("25/09/2026, 09:00");
    expect(screen.getByRole("link", { name: "Nueva difusión" })).toHaveAttribute("href", "/org/whatsapp/difusiones/nueva");
    expect(await axe(container)).toHaveNoViolations();
    identity.focus();
    await user.keyboard("{Enter}");
    const detail = await screen.findByRole("dialog", { name: "Difusión" });
    expect(await within(detail).findByText("Promo semanal")).toBeVisible();
    expect(within(detail).getByText("Entregados").nextElementSibling).toHaveTextContent("118");
    expect(within(detail).getByText("Leídos").nextElementSibling).toHaveTextContent("0");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(identity).toHaveFocus());
    await user.click(screen.getByRole("button", { name: "Horario de fiestas" }));
    const next = await screen.findByRole("dialog", { name: "Difusión" });
    expect(await within(next).findByText("Todos los que aceptan")).toBeVisible();
    expect(within(next).getByText("Entregados").nextElementSibling).toHaveTextContent("—");
    await user.click(within(next).getByRole("link", { name: "Ver resultados" }));
    expect(await screen.findByRole("heading", { name: "Horario de fiestas" })).toBeVisible();
    await user.click(screen.getByRole("link", { name: "Volver a Difusiones" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Horario de fiestas" })).toHaveFocus());
    expect(router.state.location.search).toBe("?sort=-delivered");
  });

  it("el filtro «Estado» va a la URL y a la consulta", async () => {
    const requests: URL[] = [];
    server.use(http.get("/api/organization/whatsapp/broadcasts", ({ request }) => { requests.push(new URL(request.url)); return HttpResponse.json(list()); }));
    const { router, user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/difusiones");
    (await screen.findByRole("button", { name: "Estado: todos" })).focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("option", { name: "Programada" }));
    await waitFor(() => expect(router.state.location.search).toContain("status=Scheduled"));
    await waitFor(() => expect(requests.at(-1)?.searchParams.get("status")).toBe("Scheduled"));
    // 264: el orden de siempre viaja; «Entregados» ordena de mayor a menor al primer toque y conserva el filtro.
    expect(requests.at(-1)?.searchParams.get("sort")).toBe("-date");
    await user.click(screen.getByRole("button", { name: /^Ordenar por:/ }));
    await user.click(within(await screen.findByRole("dialog", { name: "Ordenar por" })).getByRole("button", { name: /^Columna/ }));
    await user.click(await screen.findByRole("option", { name: "Entregados" }));
    await waitFor(() => expect(requests.at(-1)?.searchParams.get("sort")).toBe("-delivered"));
    expect(requests.at(-1)?.searchParams.get("status")).toBe("Scheduled");
    expect(screen.getByRole("button", { name: "Ordenar por: Entregados, de mayor a menor" })).toBeInTheDocument();
  });

  it("V7F al cerrar el detalle actualiza las acciones de una difusión que ya salió", async () => {
    let read = false;
    const updated = { ...sent, id: scheduled.id, name: scheduled.name, version: scheduled.version + 1 };
    server.use(
      http.get("/api/organization/whatsapp/broadcasts", () => HttpResponse.json(list([read ? updated : scheduled]))),
      http.get("/api/organization/whatsapp/broadcasts/broadcast-scheduled", () => {
        read = true;
        return HttpResponse.json({ broadcast: updated, recipients: paged([]) });
      }),
    );
    const { user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/difusiones");
    await user.click(await screen.findByRole("button", { name: scheduled.name }));
    expect(await within(await screen.findByRole("dialog")).findByText("Enviada")).toBeVisible();
    await user.keyboard("{Escape}");
    expect(await within(screen.getByRole("table")).findByText("Enviada")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Acciones de Horario de fiestas" }));
    expect(await screen.findByRole("menuitem", { name: "Ver resultados" })).toBeVisible();
    expect(screen.queryByRole("menuitem", { name: "Cancelar difusión" })).not.toBeInTheDocument();
  });

  it("sin «Mandar difusiones» no se ve", async () => {
    const broadcasts = vi.fn(() => HttpResponse.json(list()));
    server.use(http.get("/api/organization/whatsapp/broadcasts", broadcasts));
    mountWhatsApp(whatsappMember("whatsapp.customers"), "/org/whatsapp/difusiones");
    expect(await screen.findByText("No tenés permiso.")).toBeVisible();
    expect(screen.getByRole("heading", { level: 1, name: "Difusiones" })).toBeVisible();
    expect(broadcasts).not.toHaveBeenCalled();
  });

  it("cancelar una programada manda su versión y un 409 se avisa con el texto del back", async () => {
    const sentBodies: unknown[] = [];
    server.use(
      http.get("/api/organization/whatsapp/broadcasts", () => HttpResponse.json(list())),
      http.post("/api/organization/whatsapp/broadcasts/broadcast-scheduled/cancel", async ({ request }) => {
        sentBodies.push(await request.json());
        return HttpResponse.json({ status: 409, code: "WhatsApp.Broadcast.NotCancellable", detail: "Esta difusión ya empezó a salir y no se puede cancelar." }, { status: 409 });
      }),
    );
    const { user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/difusiones");
    // La enviada no se cancela: su ⋮ solo duplica.
    (await screen.findByRole("button", { name: "Acciones de 20 % en empanadas" })).focus();
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("menuitem", { name: "Duplicar" })).toBeVisible();
    expect(screen.queryByRole("menuitem", { name: "Cancelar difusión" })).not.toBeInTheDocument();
    await user.keyboard("{Escape}");

    screen.getByRole("button", { name: "Acciones de Horario de fiestas" }).focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("menuitem", { name: "Cancelar difusión" }));
    const dialog = await screen.findByRole("dialog", { name: "¿Cancelar «Horario de fiestas»?" });
    expect(within(dialog).getByText("No se va a mandar a los 48 contactos. Podés duplicarla para programarla de nuevo.")).toBeVisible();
    await user.click(within(dialog).getByRole("button", { name: "Cancelar difusión" }));
    expect(await screen.findByText("Esta difusión ya empezó a salir y no se puede cancelar.")).toBeVisible();
    expect(sentBodies).toEqual([{ version: 7 }]);
  });

  it("a 390 px conserva fecha, estado y acciones junto a la consulta breve", async () => {
    asPhone();
    server.use(
      http.get("/api/organization/whatsapp/broadcasts", () => HttpResponse.json(list([sent], 0))),
      http.get("/api/organization/whatsapp/broadcasts/broadcast-sent", () => HttpResponse.json({ broadcast: sent, recipients: paged([]) })),
    );
    const { container, user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/difusiones");
    const row = await screen.findByRole("button", { name: "20 % en empanadas" });
    expect(row.closest("li")!).toHaveTextContent("25/09/2026, 09:00");
    expect(row.closest("li")!).toHaveTextContent("Enviada");
    await user.click(row);
    const detail = await screen.findByRole("dialog", { name: "Difusión" });
    expect((await within(detail).findByText("Entregados")).nextElementSibling).toHaveTextContent("118");
    expect(within(detail).getByText("Leídos").nextElementSibling).toHaveTextContent("86");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(row).toHaveFocus());
    expect(screen.getByRole("link", { name: "Nueva difusión" })).toHaveAttribute("href", "/org/whatsapp/difusiones/nueva");
    await waitFor(() => expect(screen.queryByText(/programada/)).not.toBeInTheDocument());
    expect(await axe(container)).toHaveNoViolations();
  });

  it.each([
    ["ChannelReconnectRequired", null, "0351 15-555-0200 necesita reconectarse"],
    ["ChannelPaymentMissing", null, "0351 15-555-0200 no tiene medio de pago en Meta"],
    ["ChannelRestricted", "2026-12-05T12:00:00Z", "Meta restringió 0351 15-555-0200 hasta el 05/12/2026"],
    ["ChannelRestricted", null, "Meta restringió 0351 15-555-0200"],
    ["ChannelUnavailable", null, "El número dejó de estar disponible"],
  ] as const)("difusión pausada: muestra entregados/leídos, resumen, filtro Paused y PausedBroadcastDialog (%s)", async (reason, until, expectedReason) => {
    const item = pausedBroadcast(reason, false, until);
    const requests: URL[] = [];
    server.use(http.get("/api/organization/whatsapp/broadcasts", ({ request }) => {
      requests.push(new URL(request.url));
      return HttpResponse.json(list([item], 0, 1));
    }));
    const { container, router, user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/difusiones");
    expect(await screen.findByText("1 pausada")).toBeVisible();
    const row = screen.getByRole("button", { name: "Promo de fin de año" }).closest("tr")!;
    server.use(http.get("/api/organization/whatsapp/broadcasts/broadcast-paused", () => HttpResponse.json({ broadcast: item, recipients: paged([]) })));
    await user.click(within(row).getByRole("button", { name: "Promo de fin de año" }));
    const info = await screen.findByRole("dialog", { name: "Difusión" });
    expect((await within(info).findByText("Entregados")).nextElementSibling).toHaveTextContent("40");
    expect(within(info).getByText("Leídos").nextElementSibling).toHaveTextContent("12");
    await user.keyboard("{Escape}");

    await user.click(within(row).getByRole("button", { name: "Por qué está pausada" }));
    const dialog = await screen.findByRole("dialog", { name: "«Promo de fin de año» está pausada" });
    expect(within(dialog).getByText(expectedReason)).toBeVisible();
    expect(within(dialog).getByText("Salieron 40 de 124. El resto espera a que la reanudes.")).toBeVisible();
    expect(await axe(container)).toHaveNoViolations();
    await user.click(within(dialog).getByRole("button", { name: "Entendido" }));

    screen.getByRole("button", { name: "Estado: todos" }).focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("option", { name: "Pausada" }));
    await waitFor(() => expect(router.state.location.search).toContain("status=Paused"));
    await waitFor(() => expect(requests.at(-1)?.searchParams.get("status")).toBe("Paused"));
  });

  it("en pausada: Reanudar apagado muestra disabledReason; habilitado reanuda idempotente; Cancelar informa faltantes sin salteados, fallidos ni «Sin confirmar»", async () => {
    const blocked = pausedBroadcast("ChannelReconnectRequired", false);
    const ready = pausedBroadcast("ChannelReconnectRequired", true);
    let current = blocked;
    const resumed: { body: unknown; key: string | null }[] = [];
    const cancelled: unknown[] = [];
    server.use(
      http.get("/api/organization/whatsapp/broadcasts", () => HttpResponse.json(list([current], 0, 1))),
      http.post("/api/organization/whatsapp/broadcasts/broadcast-paused/resume", async ({ request }) => {
        resumed.push({ body: await request.json(), key: request.headers.get("Idempotency-Key") });
        current = { ...ready, status: "Sending", pause: null, version: 10 };
        return HttpResponse.json(current);
      }),
      http.post("/api/organization/whatsapp/broadcasts/broadcast-paused/cancel", async ({ request }) => {
        cancelled.push(await request.json());
        return HttpResponse.json({ ...ready, status: "Cancelled", pause: null, version: 10 });
      }),
    );
    const { container, user, client } = mountWhatsApp(whatsappOwner, "/org/whatsapp/difusiones");
    (await screen.findByRole("button", { name: "Acciones de Promo de fin de año" })).focus();
    await user.keyboard("{Enter}");
    const menuBlocked = await screen.findByRole("menu");
    const resumeDisabled = within(menuBlocked).getByRole("menuitem", { name: "Reanudar" });
    expect(resumeDisabled).toHaveAttribute("aria-disabled", "true");
    expect(resumeDisabled).toHaveAccessibleDescription("0351 15-555-0200 todavía necesita reconectarse.");
    expect(within(menuBlocked).getByRole("menuitem", { name: "Cancelar difusión" })).toBeVisible();
    await user.keyboard("{Escape}");
    if (screen.queryByRole("menu")) await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());

    current = ready;
    await client.invalidateQueries();
    (await screen.findByRole("button", { name: "Acciones de Promo de fin de año" })).focus();
    await user.keyboard("{Enter}");
    await waitFor(() => expect(screen.getByRole("menuitem", { name: "Reanudar" })).not.toHaveAttribute("aria-disabled", "true"));
    await user.click(screen.getByRole("menuitem", { name: "Reanudar" }));
    expect(await screen.findByText("«Promo de fin de año» sigue enviándose.")).toBeVisible();
    expect(resumed).toHaveLength(1);
    expect(resumed[0]?.body).toEqual({ version: 9 });
    expect(resumed[0]?.key).toBeTruthy();

    current = ready;
    await client.invalidateQueries();
    screen.getByRole("button", { name: "Acciones de Promo de fin de año" }).focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("menuitem", { name: "Cancelar difusión" }));
    const cancelDialog = await screen.findByRole("dialog", { name: "¿Cancelar «Promo de fin de año»?" });
    expect(within(cancelDialog).getByText("No se va a mandar a los 73 contactos que faltan. Podés duplicarla para programarla de nuevo.")).toBeVisible();
    expect(await axe(container)).toHaveNoViolations();
    await user.click(within(cancelDialog).getByRole("button", { name: "Cancelar difusión" }));
    expect(await screen.findByText("Cancelamos «Promo de fin de año».")).toBeVisible();
    expect(cancelled).toEqual([{ version: 9 }]);
  });

  it("a 390 px una difusión pausada muestra Pausada, ⓘ y acciones móviles con vitest-axe", async () => {
    asPhone();
    const item = pausedBroadcast("ChannelPaymentMissing", true);
    server.use(http.get("/api/organization/whatsapp/broadcasts", () => HttpResponse.json(list([item], 0, 1))));
    const { container, user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/difusiones");
    const row = (await screen.findByRole("button", { name: "Promo de fin de año" })).closest("li")!;
    expect(within(row).getByText("Pausada")).toBeVisible();
    expect(within(row).getByRole("button", { name: "Por qué está pausada" })).toBeVisible();
    await user.click(within(row).getByRole("button", { name: "Por qué está pausada" }));
    const dialog = await screen.findByRole("dialog", { name: "«Promo de fin de año» está pausada" });
    expect(within(dialog).getByText("Después, tocá la difusión y elegí «Reanudar»")).toBeVisible();
    expect(await axe(container)).toHaveNoViolations();
  });
});
