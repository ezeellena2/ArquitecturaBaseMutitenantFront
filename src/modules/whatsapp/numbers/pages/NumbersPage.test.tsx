import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { changeCulture, configureI18n } from "@/shared/i18n";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { server } from "@/test/mocks/server";
import { asPhone } from "@/test/utils/phone";
import { pickerName } from "@/test/picker";
import type { ConnectWhatsAppNumberRequest, WhatsAppNumberListResponse, WhatsAppNumberResponse, WhatsAppNumberSelectionResponse } from "../../api/types";
import type { FacebookSdk } from "../signup/embeddedSignup";
import { mountWhatsApp, whatsappMember, whatsappOwner } from "../../test/support";

const central: WhatsAppNumberResponse = { id: "11111111-1111-4111-8111-111111111111", displayNumber: "+5491155550100", verifiedName: "Grupo Delta",
  company: null, status: "Connected", coexistence: true, serviceMessagesThisMonth: 1240, freeServiceMessages: 1000, chargedServiceMessagesThisMonth: 240,
  connectedAtUtc: "2026-01-12T13:00:00Z", version: 3, qualityRating: "Green", qualityFlagged: false, restrictedUntilUtc: null, isPermanentlyRestricted: false };
const south: WhatsAppNumberResponse = { ...central, id: "22222222-2222-4222-8222-222222222222", displayNumber: "+5493515550200", verifiedName: "Delta Sur",
  company: { id: "company-2", name: "Delta Sur S.R.L." }, status: "PaymentMissing", coexistence: false, serviceMessagesThisMonth: 310,
  chargedServiceMessagesThisMonth: 0, version: 7 };
const signup = { appId: "1105469744", configId: "cfg-42", sdkVersion: "v26.0" };
const list = (items: WhatsAppNumberResponse[] = [central, south], paymentMissing = 1, reconnectRequired = 0, restricted = 0): WhatsAppNumberListResponse => ({
  numbers: { items, page: 1, pageSize: 10, totalCount: items.length, totalPages: 1, hasPrevious: false, hasNext: false },
  paymentMissing, reconnectRequired, restricted, signup,
});
const companies = { items: [{ id: "company-2", name: "Delta Sur S.R.L." }], page: 1, pageSize: 10, totalCount: 1, totalPages: 1, hasPrevious: false, hasNext: false };

function handlers(response = list()) {
  server.use(
    http.get("/api/organization/whatsapp/untaken", () => HttpResponse.json({ customers: 0, internal: 0 })),
    http.get("/api/organization/whatsapp/numbers", () => HttpResponse.json(response)),
    http.get("/api/organization/whatsapp/numbers/company-options", () => HttpResponse.json(companies)),
    http.get("/api/organization/whatsapp/numbers/:id", ({ params }) => HttpResponse.json(response.numbers.items.find((item) => item.id === params.id))),
    http.get("/api/contact", () => HttpResponse.json({ supportEmail: "soporte@delta.ejemplo.com" })),
  );
}

/** El SDK de Facebook simulado: el script de verdad nunca se carga en los tests. */
function fakeFacebook() {
  const logins: Parameters<FacebookSdk["login"]>[] = [];
  const sdk: FacebookSdk = { init: vi.fn(), login: (callback, options) => { logins.push([callback, options]); } };
  Object.assign(window, { FB: sdk });
  return {
    logins,
    post: (data: object) => window.dispatchEvent(new MessageEvent("message", { origin: "https://www.facebook.com", data: JSON.stringify({ type: "WA_EMBEDDED_SIGNUP", ...data }) })),
    respond: (code: string | null) => logins[0][0]({ authResponse: code ? { code } : null }),
  };
}

beforeAll(async () => { await import("./NumbersPage"); });
beforeEach(async () => {
  await configureI18n(referenceDataFixture().cultures);
  await changeCulture("es-AR");
});
afterEach(() => { Reflect.deleteProperty(window, "FB"); });

async function openMeta(me = whatsappOwner, company?: string) {
  const page = mountWhatsApp(me, "/org/whatsapp/numeros");
  await page.user.click(await screen.findByRole("button", { name: "Conectar número" }));
  const dialog = await screen.findByRole("dialog", { name: "Conectar número" });
  if (company) {
    within(dialog).getByRole("button", { name: /^Atiende a / }).focus();
    await page.user.keyboard("{Enter}");
    await page.user.click(await screen.findByRole("option", { name: company }));
  }
  await page.user.click(within(dialog).getByRole("button", { name: "Seguir en Meta" }));
  return page;
}

describe("Números", () => {
  it("H13: consulta por identidad, relee el dato y conserva el resumen y el foco", async () => {
    handlers();
    const { container, user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/numeros");
    const identity = await screen.findByRole("button", { name: /^•••• 0100 · Toda la organización/ });
    expect(screen.queryByText("011 15-5555-0100")).not.toBeInTheDocument();
    expect(screen.queryByText("240 se cobran")).not.toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Nombre verificado" })).not.toBeInTheDocument();
    await user.click(identity);
    const detail = within(await screen.findByRole("dialog", { name: "Detalle del número" }));
    expect(await detail.findByText("1.240 ·", { exact: false })).toBeVisible();
    expect(detail.getByText("240 se cobran")).toBeVisible();
    expect(detail.getByText("011 15-5555-0100")).toBeVisible();
    expect(detail.getByText("Grupo Delta")).toBeVisible();
    expect(detail.getByText("Toda la organización")).toBeVisible();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(identity).toHaveFocus());
    server.use(http.get("/api/organization/whatsapp/numbers/:id", () => HttpResponse.json({ ...central, verifiedName: "Nombre actualizado" })));
    await user.click(identity);
    expect(await screen.findByText("Nombre actualizado")).toBeVisible();
    expect(screen.queryByText("Grupo Delta")).not.toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(document.querySelector("[data-slot=page-subline]")).toHaveTextContent("2 números·1 sin medio de pago");
    // El SDK de Facebook no se pide al abrir la pantalla.
    expect(document.querySelector("script[src*='connect.facebook.net']")).toBeNull();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("sin el permiso de administrar no se ve, y con el módulo apagado no existe", async () => {
    handlers();
    mountWhatsApp(whatsappMember("whatsapp.customers"), "/org/whatsapp/numeros");
    expect(await screen.findByText("No tenés permiso.")).toBeVisible();
    expect(screen.getByRole("heading", { level: 1, name: "Números" })).toBeVisible();
  });

  it("con el módulo apagado es un 404", async () => {
    handlers();
    mountWhatsApp({ ...whatsappOwner, features: [] }, "/org/whatsapp/numeros");
    expect(await screen.findByRole("heading", { name: "No encontramos esta página" })).toBeVisible();
  });

  // CC21: las empresas salen de Números; alcanza con «Administrar WhatsApp», sin permisos de Empresas.
  it("conectado: con el code y los ids de FINISH manda el alta idempotente con a quién atiende", async () => {
    handlers();
    const meta = fakeFacebook();
    const sent: { body: ConnectWhatsAppNumberRequest; key: string | null }[] = [];
    server.use(http.post("/api/organization/whatsapp/numbers", async ({ request }) => {
      sent.push({ body: await request.json() as ConnectWhatsAppNumberRequest, key: request.headers.get("Idempotency-Key") });
      return HttpResponse.json(central, { status: 201 });
    }));
    await openMeta(whatsappMember("whatsapp.manage"), "Delta Sur S.R.L.");
    expect(await screen.findByText("Ventana de Meta abierta")).toBeVisible();
    meta.post({ event: "FINISH", data: { phone_number_id: "106540352242922", waba_id: "524126980791429" } });
    meta.respond("AQBx-code");
    expect(await screen.findByText("Número conectado")).toBeVisible();
    expect(sent).toEqual([{ body: { code: "AQBx-code", phoneNumberId: "106540352242922", wabaId: "524126980791429", coexistence: false, companyId: "company-2" },
      key: expect.any(String) as string }]);
    expect(screen.queryByText("Ventana de Meta abierta")).toBeNull();
  });

  it("cancelado: avisa que no se conectó y no manda nada", async () => {
    handlers();
    const meta = fakeFacebook();
    let posts = 0;
    server.use(http.post("/api/organization/whatsapp/numbers", () => { posts += 1; return HttpResponse.json(central, { status: 201 }); }));
    await openMeta();
    meta.post({ event: "CANCEL", data: { current_step: "PHONE_NUMBER_SETUP" } });
    expect(await screen.findByText("No se conectó el número")).toBeVisible();
    expect(posts).toBe(0);
  });

  it("error de Meta: el aviso con su código y el correo de soporte", async () => {
    handlers();
    const meta = fakeFacebook();
    const page = await openMeta();
    meta.post({ event: "ERROR", data: { error_message: "Falló", error_id: "524126" } });
    const notice = await screen.findByRole("dialog", { name: "No se pudo conectar el número" });
    expect(within(notice).getByText("Meta informó un error")).toBeVisible();
    expect(within(notice).getByText("Código 524126")).toBeVisible();
    expect(await within(notice).findByText("Si vuelve a pasar, escribí a soporte@delta.ejemplo.com")).toBeVisible();
    expect(await axe(page.container)).toHaveNoViolations();
  });

  it("el code vencido va al aviso con el texto del back; un número ya conectado, al aviso rojo", async () => {
    handlers();
    let meta = fakeFacebook();
    const responses = [
      HttpResponse.json({ code: "WhatsApp.Number.SignupExpired", detail: "El alta de Meta venció. Volvé a conectar el número.", errors: { code: ["WhatsApp.Number.SignupExpired"] } }, { status: 400 }),
      HttpResponse.json({ code: "WhatsApp.Number.AlreadyConnected", detail: "Ese número ya está conectado." }, { status: 409 }),
    ];
    server.use(http.post("/api/organization/whatsapp/numbers", () => responses.shift()));
    const page = await openMeta();
    meta.post({ event: "FINISH", data: { phone_number_id: "1", waba_id: "2" } });
    meta.respond("viejo");
    const notice = await screen.findByRole("dialog", { name: "No se pudo conectar el número" });
    expect(within(notice).getByText("El alta de Meta venció. Volvé a conectar el número.")).toBeVisible();
    await page.user.click(within(notice).getByRole("button", { name: "Entendido" }));

    meta = fakeFacebook();
    await page.user.click(screen.getByRole("button", { name: "Conectar número" }));
    await page.user.click(within(await screen.findByRole("dialog", { name: "Conectar número" })).getByRole("button", { name: "Seguir en Meta" }));
    meta.post({ event: "FINISH", data: { phone_number_id: "1", waba_id: "2" } });
    meta.respond("nuevo");
    expect(await screen.findByText("Ese número ya está conectado.")).toBeVisible();
  });

  it("H13: dos terminaciones iguales del mismo destino se distinguen antes de cambiar la asignación", async () => {
    const other = { ...central, id: south.id, displayNumber: "+5491155560100" };
    handlers(list([central, other], 0));
    const sent: unknown[] = [];
    server.use(http.put("/api/organization/whatsapp/numbers/:id", async ({ params, request }) => {
      sent.push([params.id, await request.json()]);
      return HttpResponse.json({ ...other, company: south.company, version: 4 });
    }));
    const { user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/numeros");
    expect(await screen.findByRole("button", { name: /^011 15-5555-0100 ·/ })).toBeVisible();
    screen.getByRole("button", { name: /Acciones de .*5556-0100/ }).focus();
    await user.keyboard("{Enter}");
    expect(await screen.findByText("011 15-5556-0100 · Toda la organización", { selector: "[data-slot=dropdown-menu-label]" })).toBeVisible();
    await user.click(await screen.findByRole("menuitem", { name: "Cambiar a quién atiende" }));
    const dialog = within(await screen.findByRole("dialog", { name: /A quién atiende .*5556-0100/ }));
    await user.click(dialog.getByRole("button", { name: /^Atiende a / }));
    await user.click(await screen.findByRole("option", { name: "Delta Sur S.R.L." }));
    await user.click(dialog.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(sent).toEqual([[other.id, { companyId: "company-2", version: 3 }]]));
  });

  it("desconectar confirma en rojo y manda la versión", async () => {
    handlers();
    const deleted: string[] = [];
    server.use(http.delete("/api/organization/whatsapp/numbers/:id", ({ request }) => { deleted.push(request.url); return new HttpResponse(null, { status: 204 }); }));
    const page = mountWhatsApp(whatsappOwner, "/org/whatsapp/numeros");
    (await screen.findByRole("button", { name: /Acciones de .*0200/ })).focus();
    await page.user.keyboard("{Enter}");
    const menu = await screen.findByRole("menu");
    expect(within(menu).getAllByRole("menuitem").map((item) => item.textContent)).toEqual(["Ver detalle", "Cambiar a quién atiende", "Comprobar medio de pago", "Desconectar"]);
    await page.user.click(within(menu).getByRole("menuitem", { name: "Desconectar" }));
    const confirm = await screen.findByRole("dialog", { name: /¿Desconectar .*555-0200\?/ });
    expect(within(confirm).getByText("Sus chats quedan para leer, sin responder. Para volver a atender, conectalo de nuevo.")).toBeVisible();
    expect(within(confirm).queryByRole("button", { name: "Cerrar" })).toBeNull();
    await page.user.click(within(confirm).getByRole("button", { name: "Desconectar" }));
    await waitFor(() => expect(deleted).toHaveLength(1));
    expect(new URL(deleted[0]).pathname).toBe(`/api/organization/whatsapp/numbers/${south.id}`);
    expect(new URL(deleted[0]).searchParams.get("version")).toBe("7");
  });

  it("desde «Para resolver» abre el aviso de sin medio de pago y «Comprobar» manda la versión", async () => {
    handlers();
    const checks: unknown[] = [];
    server.use(
      http.get("/api/organization/whatsapp/numbers/:id", () => HttpResponse.json(south)),
      http.post("/api/organization/whatsapp/numbers/:id/check", async ({ request }) => { checks.push(await request.json()); return HttpResponse.json({ ...south, status: "Connected", version: 8 }); }),
    );
    const page = mountWhatsApp(whatsappOwner, `/org/whatsapp/numeros?numero=${south.id}`);
    const notice = await screen.findByRole("dialog", { name: /no tiene medio de pago/ });
    expect(within(notice).getByText("Responde hasta 1.000 mensajes por mes. Sin medio de pago no manda plantillas ni difusiones")).toBeVisible();
    expect(within(notice).getByRole("link", { name: "Ir a Meta" })).toHaveAttribute("target", "_blank");
    await page.user.click(within(notice).getByRole("button", { name: "Comprobar" }));
    expect(await screen.findByText("El número ya tiene medio de pago")).toBeVisible();
    expect(checks).toEqual([{ version: 7 }]);
    await waitFor(() => expect(page.router.state.location.search).toBe(""));
  });

  it("en el teléfono la acción de conectar está en la banda", async () => {
    const restore = asPhone();
    try {
      handlers();
      const { container } = mountWhatsApp(whatsappOwner, "/org/whatsapp/numeros");
      expect(await screen.findByRole("button", { name: /^•••• 0200 · Delta Sur/ })).toBeVisible();
      expect(screen.getByRole("button", { name: "Conectar número" })).toBeVisible();
      expect(await axe(container)).toHaveNoViolations();
    } finally { restore(); }
  });

  it("sin números, el vacío del tablero", async () => {
    handlers(list([], 0));
    mountWhatsApp(whatsappOwner, "/org/whatsapp/numeros");
    expect(await screen.findByText("Todavía no hay números conectados.")).toBeVisible();
    expect(screen.getByText("Sin números")).toBeVisible();
  });

  it("muestra calidad Alta/Media/Baja o — y el diálogo de calidad baja con vitest-axe", async () => {
    const medium: WhatsAppNumberResponse = { ...central, qualityRating: "Yellow" };
    const low: WhatsAppNumberResponse = { ...south, status: "Connected", qualityRating: "Red", qualityFlagged: true };
    const unknown: WhatsAppNumberResponse = { ...central, id: "33333333-3333-4333-8333-333333333333", displayNumber: "+5491155550300", qualityRating: "Unknown" };
    const disconnected: WhatsAppNumberResponse = { ...central, id: "44444444-4444-4444-8444-444444444444", displayNumber: "+5491155550400", status: "Disconnected", qualityRating: "Red" };
    handlers(list([medium, low, unknown, disconnected], 0));
    const { container, user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/numeros");
    const inspect = async (ending: string) => {
      await user.click(await screen.findByRole("button", { name: new RegExp("^•••• " + ending + " ·") }));
      const detail = within(await screen.findByRole("dialog", { name: "Detalle del número" }));
      await detail.findByText("Calidad");
      return detail;
    };
    expect((await inspect("0100")).getByText("Media")).toBeVisible();
    await user.keyboard("{Escape}");
    const lowDetail = await inspect("0200");
    expect(lowDetail.getByText("Baja")).toBeVisible();
    await user.click(lowDetail.getByRole("button", { name: "Qué significa la calidad" }));
    const dialog = await screen.findByRole("dialog", { name: "La calidad de 0351 15-555-0200 es baja" });
    expect(within(dialog).getByText("Muchas personas bloquearon o reportaron sus mensajes en los últimos 7 días")).toBeVisible();
    expect(within(dialog).getByText("Mandá difusiones solo a quienes aceptan promociones")).toBeVisible();
    expect(await axe(container)).toHaveNoViolations();

    await user.click(within(dialog).getByRole("button", { name: "Entendido" }));
    await waitFor(() => expect(screen.getByRole("button", { name: /^•••• 0200 ·/ })).toHaveFocus());
    // Desconectado y Unknown muestran raya (Sin dato), no Baja.
    expect((await inspect("0300")).getByLabelText("Sin dato")).toBeVisible();
    await user.keyboard("{Escape}");
    const disconnectedDetail = await inspect("0400");
    expect(disconnectedDetail.getAllByLabelText("Sin dato").length).toBeGreaterThanOrEqual(2);
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("button", { name: /Acciones de .*0400/ })).not.toBeInTheDocument();
  });

  it("para reconectar: muestra diálogo, menú sin Comprobar, reconecta con expectedChannelId y toast", async () => {
    const reconnectNum: WhatsAppNumberResponse = { ...south, status: "ReconnectRequired", version: 9 };
    handlers(list([central, reconnectNum], 0, 1, 0));
    const sent: { body: ConnectWhatsAppNumberRequest; key: string | null }[] = [];
    server.use(
      http.get("/api/organization/whatsapp/numbers/:id", () => HttpResponse.json(reconnectNum)),
      http.post("/api/organization/whatsapp/numbers", async ({ request }) => {
        sent.push({ body: await request.json() as ConnectWhatsAppNumberRequest, key: request.headers.get("Idempotency-Key") });
        return HttpResponse.json({ ...reconnectNum, status: "Connected", version: 10 }, { status: 201 });
      }),
    );
    const meta = fakeFacebook();
    const { container, router, user } = mountWhatsApp(whatsappOwner, `/org/whatsapp/numeros?numero=${reconnectNum.id}`);
    const notice = await screen.findByRole("dialog", { name: "0351 15-555-0200 necesita reconectarse" });
    expect(document.querySelector("[data-slot=page-subline]")).toHaveTextContent("2 números·1 para reconectar");
    expect(within(notice).getByText("Meta dejó de aceptar el permiso de este número")).toBeVisible();
    expect(await axe(container)).toHaveNoViolations();

    // Tras la consulta, la primera acción es reconectar y no aparece «Comprobar medio de pago».
    await user.click(within(notice).getByRole("button", { name: "Cerrar" }));
    screen.getByRole("button", { name: /Acciones de .*0200/ }).focus();
    await user.keyboard("{Enter}");
    const menu = await screen.findByRole("menu");
    expect(within(menu).getAllByRole("menuitem").map((item) => item.textContent)).toEqual(["Ver detalle", "Reconectar", "Cambiar a quién atiende", "Desconectar"]);
    await user.click(within(menu).getByRole("menuitem", { name: "Reconectar" }));

    expect(await screen.findByText("Ventana de Meta abierta")).toBeVisible();
    meta.post({ event: "FINISH", data: { phone_number_id: "pn-2", waba_id: "waba-2" } });
    meta.respond("reconnect-code");
    expect(await screen.findByText("0351 15-555-0200 está conectado de nuevo")).toBeVisible();
    expect(sent[0]?.body).toEqual({
      code: "reconnect-code", phoneNumberId: "pn-2", wabaId: "waba-2", coexistence: false,
      expectedChannelId: reconnectNum.id, companyId: "company-2",
    });
    expect(router.state.location.search).toBe("");
  });

  it("reconectar con otro número (ReconnectMismatch) abre aviso con ambos números y vitest-axe", async () => {
    const reconnectNum: WhatsAppNumberResponse = { ...south, status: "ReconnectRequired" };
    handlers(list([reconnectNum], 0, 1, 0));
    server.use(http.post("/api/organization/whatsapp/numbers", () => HttpResponse.json({
      code: "WhatsApp.Number.ReconnectMismatch",
      selectedNumber: "+5491155550300",
      expectedNumber: "+5493515550200",
      detail: "Elegiste otro número.",
    }, { status: 409 })));
    const meta = fakeFacebook();
    const { container, user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/numeros");
    await user.click(await screen.findByRole("button", { name: "Qué significa" }));
    await user.click(within(await screen.findByRole("dialog", { name: /necesita reconectarse/ })).getByRole("button", { name: "Reconectar" }));
    meta.post({ event: "FINISH", data: { phone_number_id: "other-pn", waba_id: "waba-2" } });
    meta.respond("mismatch-code");

    const mismatch = await screen.findByRole("dialog", { name: "No se pudo reconectar" });
    expect(within(mismatch).getByText("Elegiste otro número en la ventana de Meta")).toBeVisible();
    expect(within(mismatch).getByText("Elegiste 011 15-5555-0300 y este es 0351 15-555-0200.")).toBeVisible();
    expect(within(mismatch).getByText("En la ventana de Meta, elegí 0351 15-555-0200")).toBeVisible();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("comprobar medio de pago que devuelve ReconnectRequired abre diálogo de reconexión", async () => {
    handlers();
    server.use(http.post("/api/organization/whatsapp/numbers/:id/check", () =>
      HttpResponse.json({ ...south, status: "ReconnectRequired", version: 8 })));
    const { user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/numeros");
    await user.click(await screen.findByRole("button", { name: "Qué significa" }));
    await user.click(within(await screen.findByRole("dialog", { name: /no tiene medio de pago/ })).getByRole("button", { name: "Comprobar" }));
    expect(await screen.findByRole("dialog", { name: "0351 15-555-0200 necesita reconectarse" })).toBeVisible();
    expect(screen.queryByText("El número ya tiene medio de pago")).not.toBeInTheDocument();
  });

  it("restringido por Meta muestra fecha y link externo seguro, o respaldo permanente sin fecha", async () => {
    const tempRestricted: WhatsAppNumberResponse = {
      ...south, status: "Restricted", qualityRating: "Red", restrictedUntilUtc: "2026-12-05T12:00:00Z", isPermanentlyRestricted: false,
    };
    const permRestricted: WhatsAppNumberResponse = {
      ...central, id: "55555555-5555-4555-8555-555555555555", status: "Restricted", restrictedUntilUtc: null, isPermanentlyRestricted: true,
    };
    handlers(list([tempRestricted, permRestricted], 0, 0, 2));
    const { container, user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/numeros");
    const rowTemp = (await screen.findByRole("button", { name: /^•••• 0200 ·/ })).closest("tr")!;
    expect(document.querySelector("[data-slot=page-subline]")).toHaveTextContent("2 números·2 restringidos");
    await user.click(within(rowTemp).getByRole("button", { name: /^•••• 0200 ·/ }));
    expect(await screen.findByRole("button", { name: "Qué significa la calidad" })).toBeVisible();
    await user.keyboard("{Escape}");
    await user.click(within(rowTemp).getByRole("button", { name: "Qué significa" }));
    const dialogTemp = await screen.findByRole("dialog", { name: "Meta restringió 0351 15-555-0200" });
    expect(within(dialogTemp).getByText("No puede mandar plantillas ni difusiones hasta el 05/12/2026")).toBeVisible();
    const goMeta = within(dialogTemp).getByRole("link", { name: "Ir a Meta" });
    expect(goMeta).toHaveAttribute("href", "https://business.facebook.com/latest/whatsapp_manager/");
    expect(goMeta).toHaveAttribute("target", "_blank");
    expect(goMeta).toHaveAttribute("rel", "noopener noreferrer");
    expect(await axe(container)).toHaveNoViolations();

    await user.click(within(dialogTemp).getByRole("button", { name: "Cerrar" }));
    const rowPerm = screen.getByRole("button", { name: /^•••• 0100 ·/ }).closest("tr")!;
    await user.click(within(rowPerm).getByRole("button", { name: "Qué significa" }));
    const dialogPerm = await screen.findByRole("dialog", { name: "Meta restringió 011 15-5555-0100" });
    expect(within(dialogPerm).getByText("No puede mandar plantillas ni difusiones")).toBeVisible();
  });

  it("coexistencia multi-número (202 Accepted) abre selector con opciones deshabilitadas y confirma el elegido", async () => {
    handlers();
    const selection: WhatsAppNumberSelectionResponse = {
      selectionToken: "sel-tok-1",
      wabaId: "waba-1",
      wabaName: "Grupo Delta",
      candidates: [
        { phoneNumberId: "pn-3", displayNumber: "+5491155550300", verifiedName: "Delta Norte", alreadyConnected: false, qualityRating: "Green" },
        { phoneNumberId: "pn-1", displayNumber: "+5491155550100", verifiedName: "Grupo Delta", alreadyConnected: true, qualityRating: "Green" },
      ],
    };
    const requests: ConnectWhatsAppNumberRequest[] = [];
    server.use(http.post("/api/organization/whatsapp/numbers", async ({ request }) => {
      const body = await request.json() as ConnectWhatsAppNumberRequest;
      requests.push(body);
      return body.selectionToken ? HttpResponse.json(central, { status: 201 }) : HttpResponse.json(selection, { status: 202 });
    }));
    const meta = fakeFacebook();
    const { container, user } = await openMeta(whatsappOwner, "Delta Sur S.R.L.");
    meta.post({ event: "FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING", data: { waba_id: "waba-1" } });
    meta.respond("coex-code");

    const dialog = await screen.findByRole("dialog", { name: "Elegí qué número conectar" });
    expect(within(dialog).getByText("Grupo Delta")).toBeVisible();
    const connectBtn = within(dialog).getByRole("button", { name: "Conectar" });
    expect(connectBtn).toHaveAttribute("aria-disabled", "true");
    expect(connectBtn).toHaveAccessibleDescription("Elegí un número");
    await user.click(within(dialog).getByRole("button", { name: pickerName("Número") }));
    const alreadyOption = await screen.findByRole("option", { name: /011 15-5555-0100/ });
    expect(alreadyOption).toHaveAttribute("aria-disabled", "true");
    expect(alreadyOption).toHaveAccessibleDescription(/Ya está conectado/);
    expect(await axe(container)).toHaveNoViolations();

    await user.click(screen.getByRole("option", { name: /011 15-5555-0300/ }));
    await user.click(within(dialog).getByRole("button", { name: "Conectar" }));
    expect(await screen.findByText("Número conectado")).toBeVisible();
    expect(requests[1]).toEqual({ wabaId: "waba-1", selectionToken: "sel-tok-1", selectedPhoneNumberId: "pn-3", companyId: "company-2" });
  });

  it("verificación en dos pasos (133005) y WABA ya conectada muestran sus errores propios", async () => {
    handlers();
    let meta = fakeFacebook();
    const responses = [
      HttpResponse.json({ code: "WhatsApp.Number.TwoStepVerification", metaCode: "133005", displayNumber: "+5491155550300" }, { status: 409 }),
      HttpResponse.json({ code: "WhatsApp.Waba.AlreadyConnected", detail: "Esta cuenta de WhatsApp ya está conectada en otra organización." }, { status: 409 }),
    ];
    server.use(http.post("/api/organization/whatsapp/numbers", () => responses.shift()));
    const page = await openMeta();
    meta.post({ event: "FINISH", data: { phone_number_id: "3", waba_id: "w3" } });
    meta.respond("code-2fa");

    const twoStep = await screen.findByRole("dialog", { name: "No se pudo conectar el número" });
    expect(within(twoStep).getByText("011 15-5555-0300 tiene la verificación en dos pasos")).toBeVisible();
    expect(within(twoStep).getByText("Código 133005")).toBeVisible();
    expect(within(twoStep).getByText("En tu WhatsApp Manager de Meta, desactivá la verificación en dos pasos de ese número")).toBeVisible();
    expect(await axe(page.container)).toHaveNoViolations();
    await page.user.click(within(twoStep).getByRole("button", { name: "Entendido" }));

    meta = fakeFacebook();
    await page.user.click(screen.getByRole("button", { name: "Conectar número" }));
    await page.user.click(within(await screen.findByRole("dialog", { name: "Conectar número" })).getByRole("button", { name: "Seguir en Meta" }));
    meta.post({ event: "FINISH", data: { phone_number_id: "4", waba_id: "w4" } });
    meta.respond("code-waba");
    expect(await screen.findByText("Esta cuenta de WhatsApp ya está conectada en otra organización.")).toBeVisible();
  });

  /** Abre «Reconectar» desde el ⋮ del número, sin pasar antes por su aviso. */
  async function reconnectFromMenu(user: ReturnType<typeof mountWhatsApp>["user"]) {
    (await screen.findByRole("button", { name: /Acciones de .*0200/ })).focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("menuitem", { name: "Reconectar" }));
    expect(await screen.findByText("Ventana de Meta abierta")).toBeVisible();
  }

  const reconnecting: WhatsAppNumberResponse = { ...south, status: "ReconnectRequired", version: 9 };
  const coexistence = (selectionToken: string, candidates: WhatsAppNumberSelectionResponse["candidates"]): WhatsAppNumberSelectionResponse =>
    ({ selectionToken, wabaId: "waba-1", wabaName: "Grupo Delta", candidates });
  const north = { phoneNumberId: "pn-3", displayNumber: "+5491155550300", verifiedName: "Delta Norte", alreadyConnected: false, qualityRating: "Green" } as const;

  async function chooseNumber(dialog: HTMLElement, user: ReturnType<typeof mountWhatsApp>["user"], option: RegExp) {
    await user.click(within(dialog).getByRole("button", { name: pickerName("Número") }));
    await user.click(await screen.findByRole("option", { name: option }));
    await user.click(within(dialog).getByRole("button", { name: "Conectar" }));
  }

  it("reconectar desde el ⋮ y cancelar en Meta no deja ningún diálogo abierto", async () => {
    handlers(list([central, reconnecting], 0, 1, 0));
    let posts = 0;
    server.use(http.post("/api/organization/whatsapp/numbers", () => { posts += 1; return HttpResponse.json(central, { status: 201 }); }));
    const meta = fakeFacebook();
    const { user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/numeros");
    await reconnectFromMenu(user);

    meta.post({ event: "CANCEL", data: { current_step: "PHONE_NUMBER_SETUP" } });
    expect(await screen.findByText("No se conectó el número")).toBeVisible();
    expect(screen.queryByText("Ventana de Meta abierta")).toBeNull();
    expect(screen.queryAllByRole("dialog")).toEqual([]);
    expect(posts).toBe(0);
  });

  it("reconectar desde el ⋮ con varios números (202): queda solo el selector, el esperado se elige y el segundo pedido lleva expectedChannelId", async () => {
    handlers(list([central, reconnecting], 0, 1, 0));
    const selection = coexistence("sel-rec", [
      { phoneNumberId: "pn-2", displayNumber: "+5493515550200", verifiedName: "Delta Sur", alreadyConnected: false, qualityRating: "Green" },
      { phoneNumberId: "pn-1", displayNumber: "+5491155550100", verifiedName: "Grupo Delta", alreadyConnected: true, qualityRating: "Green" },
    ]);
    const requests: ConnectWhatsAppNumberRequest[] = [];
    server.use(http.post("/api/organization/whatsapp/numbers", async ({ request }) => {
      const body = await request.json() as ConnectWhatsAppNumberRequest;
      requests.push(body);
      return body.selectionToken ? HttpResponse.json({ ...reconnecting, status: "Connected", version: 10 }, { status: 201 }) : HttpResponse.json(selection, { status: 202 });
    }));
    const meta = fakeFacebook();
    const { user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/numeros");
    await reconnectFromMenu(user);
    meta.post({ event: "FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING", data: { waba_id: "waba-1" } });
    meta.respond("rec-code");

    const dialog = await screen.findByRole("dialog", { name: "Elegí qué número conectar" });
    expect(screen.getAllByRole("dialog")).toEqual([dialog]);
    await user.click(within(dialog).getByRole("button", { name: pickerName("Número") }));
    const expected = await screen.findByRole("option", { name: /0351 15-555-0200/ });
    expect(expected).not.toHaveAttribute("aria-disabled", "true");
    await user.click(expected);
    await user.click(within(dialog).getByRole("button", { name: "Conectar" }));
    expect(await screen.findByText("0351 15-555-0200 está conectado de nuevo")).toBeVisible();
    expect(requests[0]).toMatchObject({ code: "rec-code", expectedChannelId: reconnecting.id });
    expect(requests[1]).toEqual({ wabaId: "waba-1", selectionToken: "sel-rec", selectedPhoneNumberId: "pn-2", expectedChannelId: reconnecting.id,
      companyId: "company-2" });
    await waitFor(() => expect(screen.queryAllByRole("dialog")).toEqual([]));
  });

  it("un 503 de Meta al confirmar el elegido queda dentro del selector, que sigue abierto para reintentar con la misma clave", async () => {
    handlers();
    const sent: { body: ConnectWhatsAppNumberRequest; key: string | null }[] = [];
    const responses = [
      HttpResponse.json(coexistence("sel-503", [north]), { status: 202 }),
      HttpResponse.json({ code: "WhatsApp.Number.MetaRejected", metaCode: "131000", detail: "Meta rechazó la conexión." }, { status: 503 }),
      HttpResponse.json(central, { status: 201 }),
    ];
    server.use(http.post("/api/organization/whatsapp/numbers", async ({ request }) => {
      sent.push({ body: await request.json() as ConnectWhatsAppNumberRequest, key: request.headers.get("Idempotency-Key") });
      return responses.shift();
    }));
    const meta = fakeFacebook();
    const { container, user } = await openMeta();
    meta.post({ event: "FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING", data: { waba_id: "waba-1" } });
    meta.respond("coex-code");
    const dialog = await screen.findByRole("dialog", { name: "Elegí qué número conectar" });
    await chooseNumber(dialog, user, /011 15-5555-0300/);

    expect(await within(dialog).findByText("Meta informó un error (código 131000). Probá de nuevo.")).toBeVisible();
    expect(screen.getAllByRole("dialog")).toEqual([dialog]);
    expect(await axe(container)).toHaveNoViolations();

    await user.click(within(dialog).getByRole("button", { name: "Conectar" }));
    expect(await screen.findByText("Número conectado")).toBeVisible();
    expect(sent.map(({ body }) => body.selectionToken ?? null)).toEqual([null, "sel-503", "sel-503"]);
    expect(sent[2]?.key).toBe(sent[1]?.key);
    await waitFor(() => expect(screen.queryAllByRole("dialog")).toEqual([]));
  });

  it("al confirmar el elegido, un número ya conectado queda en el selector y una elección vencida lo cierra con su aviso", async () => {
    handlers();
    const responses = [
      HttpResponse.json(coexistence("sel-409", [north]), { status: 202 }),
      HttpResponse.json({ code: "WhatsApp.Number.AlreadyConnected", detail: "Ese número ya está conectado." }, { status: 409 }),
      HttpResponse.json({ code: "WhatsApp.Number.SelectionExpired", detail: "La elección del número venció. Volvé a conectarlo." }, { status: 409 }),
    ];
    server.use(http.post("/api/organization/whatsapp/numbers", () => responses.shift()));
    const meta = fakeFacebook();
    const { user } = await openMeta();
    meta.post({ event: "FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING", data: { waba_id: "waba-1" } });
    meta.respond("coex-code");
    const dialog = await screen.findByRole("dialog", { name: "Elegí qué número conectar" });
    await chooseNumber(dialog, user, /011 15-5555-0300/);

    expect(await within(dialog).findByText("Ese número ya está conectado.")).toBeVisible();
    expect(screen.getAllByRole("dialog")).toEqual([dialog]);

    await user.click(within(dialog).getByRole("button", { name: "Conectar" }));
    expect(await screen.findByText("La elección del número venció. Volvé a conectarlo.")).toBeVisible();
    await waitFor(() => expect(screen.queryAllByRole("dialog")).toEqual([]));
  });

  it("390 px: menú y terminación llevan a la misma consulta autorizada", async () => {
    const restore = asPhone();
    try {
      handlers();
      const { container, user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/numeros");
      const row = (await screen.findByRole("button", { name: /^•••• 0200 · Delta Sur/ })).closest("li")!;
      const trigger = within(row).getByRole("button", { name: /Acciones de .*0200/ });
      await user.click(trigger);
      await user.click(await screen.findByRole("menuitem", { name: "Ver detalle" }));
      expect(await screen.findByText("310 de 1.000 gratis")).toBeVisible();
      const detail = within(screen.getByRole("dialog", { name: "Detalle del número" }));
      for (const field of ["Estado", "Calidad", "Atiende a", "Nombre verificado", "Este mes"]) expect(detail.getByText(field)).toBeVisible();
      await user.keyboard("{Escape}");
      await waitFor(() => expect(trigger).toHaveFocus());
      expect(await axe(container)).toHaveNoViolations();
    } finally { restore(); }
  });
});
