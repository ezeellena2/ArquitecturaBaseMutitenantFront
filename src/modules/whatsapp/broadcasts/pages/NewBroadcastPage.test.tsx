import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import type { CreateWhatsAppBroadcastRequest, WhatsAppTemplateOptionResponse } from "../../api/types";
import { server } from "@/test/mocks/server";
import { asPhone } from "@/test/utils/phone";
import { mountWhatsApp, whatsappOwner } from "../../test/support";
import { frameHandlers, paged, promoTemplate, scheduled } from "../test/fixtures";
import { pickerName } from "@/test/picker";

beforeAll(async () => { await import("./NewBroadcastPage"); await import("./BroadcastPage"); });
afterEach(() => vi.unstubAllGlobals());

let estimates: URL[] = [];
beforeEach(() => {
  frameHandlers();
  estimates = [];
  server.use(
    http.get("/api/organization/whatsapp/broadcasts/template-options", () => HttpResponse.json(paged([promoTemplate]))),
    http.get("/api/organization/whatsapp/broadcasts/tags", () => HttpResponse.json(paged(["Mayorista", "Minorista"]))),
    // El back dice cuántos aceptan y cuánto cuesta: 48 × 0,06 no es 2,97, y el front muestra lo que llega.
    http.get("/api/organization/whatsapp/broadcasts/estimate", ({ request }) => {
      const url = new URL(request.url);
      estimates.push(url);
      return HttpResponse.json(url.searchParams.get("kind") === "Tag"
        ? { recipients: 48, estimatedCost: { amount: 2.97, currency: "ARS" }, country: "AR", maxValidityHours: 24, isApproximate: false }
        : { recipients: 312, estimatedCost: { amount: 19.28, currency: "ARS" }, country: "AR", maxValidityHours: 24, isApproximate: false });
    }),
  );
});

describe("Nueva difusión", () => {
  it("pide la estimación con la audiencia elegida y muestra el costo tal como llega, sin calcularlo", async () => {
    const { user, container } = mountWhatsApp(whatsappOwner, "/org/whatsapp/difusiones/nueva");
    expect(await screen.findByRole("heading", { level: 1, name: "Nueva difusión" })).toBeVisible();
    await user.type(await screen.findByLabelText(/^Nombre/, { selector: "input[name=name]" }), "Horario de fiestas");
    await user.click(screen.getByRole("button", { name: pickerName("Plantilla") }));
    await user.click(await screen.findByRole("option", { name: "Aviso de horario · Marketing" }));
    await user.type(await screen.findByLabelText(/^Nombre/, { selector: "input[name='variables.0']" }), "Martina");
    expect(await screen.findByText(/Hola Martina, el 24 y el 31 atendemos de 9 a 13\./)).toBeVisible();
    expect(await screen.findByText("312 contactos")).toBeVisible();
    expect(estimates.at(-1)?.searchParams.get("kind")).toBe("AllAccepting");
    expect(estimates.at(-1)?.searchParams.has("tag")).toBe(false);

    await user.click(screen.getByRole("button", { name: pickerName("Destinatarios") })); await user.click(await screen.findByRole("option", { name: "Una etiqueta" }));
    await user.click(screen.getByRole("button", { name: pickerName("Etiqueta") }));
    await user.click(await screen.findByRole("option", { name: "Mayorista" }));
    expect(await screen.findByText("48 contactos")).toBeVisible();
    expect(screen.getByText("Tienen la etiqueta «Mayorista» y aceptan promociones")).toBeVisible();
    expect(screen.getByText("$ 2,97")).toBeVisible();
    // CC16: el país de la tarifa, con su nombre del catálogo de referencia.
    expect(screen.getByText("Costo estimado, según los precios de Meta para Argentina")).toBeVisible();
    expect(estimates.at(-1)?.searchParams.get("templateId")).toBe("template-hours");
    expect(estimates.at(-1)?.searchParams.get("tag")).toBe("Mayorista");
    expect(await axe(container)).toHaveNoViolations();
  });

  it("programar confirma con la zona de la cuenta y un reintento sin conexión manda la misma clave", async () => {
    const bodies: CreateWhatsAppBroadcastRequest[] = [];
    const keys: (string | null)[] = [];
    server.use(
      http.post("/api/organization/whatsapp/broadcasts", async ({ request }) => {
        bodies.push(await request.json() as CreateWhatsAppBroadcastRequest);
        keys.push(request.headers.get("Idempotency-Key"));
        return bodies.length === 1 ? HttpResponse.error() : HttpResponse.json({ ...scheduled, id: "broadcast-new" }, { status: 201 });
      }),
      http.get("/api/organization/whatsapp/broadcasts/broadcast-new", () => HttpResponse.json({ broadcast: { ...scheduled, id: "broadcast-new" }, recipients: paged([]) })),
    );
    const app = mountWhatsApp(whatsappOwner, "/org/whatsapp/difusiones/nueva");
    const { user } = app;
    fireEvent.change(await screen.findByLabelText(/^Nombre/, { selector: "input[name=name]" }), { target: { value: "Horario de fiestas" } });
    await user.click(screen.getByRole("button", { name: pickerName("Plantilla") }));
    await user.click(await screen.findByRole("option", { name: "Aviso de horario · Marketing" }));
    fireEvent.change(await screen.findByLabelText(/^Nombre/, { selector: "input[name='variables.0']" }), { target: { value: "Martina" } });
    await user.click(screen.getByRole("button", { name: pickerName("Cuándo") })); await user.click(await screen.findByRole("option", { name: "Programar" }));
    fireEvent.change(await screen.findByRole("textbox", { name: /Fecha y hora/ }), { target: { value: "20/12/2038, 09:00" } });
    await screen.findByText("312 contactos");
    const end = screen.getByRole("textbox", { name: /Enviar hasta/ });
    fireEvent.change(end, { target: { value: "20/12/2038, 09:00" } });
    const review = screen.getByRole("button", { name: "Revisar programación" });
    expect(review).toBeEnabled();
    await user.click(review);
    expect(await screen.findByText(/El límite debe ser posterior al inicio/)).toBeVisible();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(bodies).toHaveLength(0);
    fireEvent.change(end, { target: { value: "20/12/2038, 12:00" } });
    await user.click(screen.getByRole("button", { name: "Revisar programación" }));

    const dialog = await screen.findByRole("dialog", { name: "¿Programar «Horario de fiestas»?" });
    expect(within(dialog).getByText("20/12/2038 a las 09:00, hora de Buenos Aires (GMT−3)")).toBeVisible();
    expect(within(dialog).getByText("312 contactos que aceptan promociones")).toBeVisible();
    expect(within(dialog).getByText("$ 19,28")).toBeVisible();
    await user.click(within(dialog).getByRole("button", { name: "Programar" }));
    fireEvent.click(await screen.findByRole("button", { name: "Reintentar" }));
    await waitFor(() => expect(app.router.state.location.pathname).toBe("/org/whatsapp/difusiones/broadcast-new"));
    expect(bodies).toHaveLength(2);
    expect(bodies[0]).toEqual({ name: "Horario de fiestas", templateId: "template-hours", variables: ["Martina"],
      audience: { kind: "AllAccepting", tag: null }, scheduledAtUtc: "2038-12-20T12:00:00Z", sendUntilUtc: "2038-12-20T15:00:00Z" });
    expect(keys[1]).toBe(keys[0]);
  });

  // CC17 y CC23: «Duplicar» arranca con el nombre, la plantilla (si sigue aprobada), los valores de sus variables y a quiénes.
  it("duplicar arranca con los datos de la original, también los valores de sus variables", async () => {
    server.use(http.get("/api/organization/whatsapp/broadcasts/broadcast-scheduled", () => HttpResponse.json({ broadcast: scheduled, recipients: paged([]) })));
    mountWhatsApp(whatsappOwner, "/org/whatsapp/difusiones/nueva?desde=broadcast-scheduled");
    expect(await screen.findByLabelText(/^Nombre/, { selector: "input[name=name]" })).toHaveValue("Horario de fiestas");
    expect(await screen.findByLabelText(/^Nombre/, { selector: "input[name='variables.0']" })).toHaveValue("Martina");
    expect(await screen.findByText(/Hola Martina, el 24 y el 31 atendemos de 9 a 13\./)).toBeVisible();
  });

  it("si nadie acepta, el rechazo del back queda en «Destinatarios»", async () => {
    server.use(http.post("/api/organization/whatsapp/broadcasts", () => HttpResponse.json(
      { status: 400, code: "WhatsApp.Broadcast.NoRecipients", detail: "Ningún contacto con esa etiqueta acepta promociones." }, { status: 400 })));
    const { user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/difusiones/nueva");
    fireEvent.change(await screen.findByLabelText(/^Nombre/, { selector: "input[name=name]" }), { target: { value: "Horario de fiestas" } });
    await user.click(screen.getByRole("button", { name: pickerName("Plantilla") }));
    await user.click(await screen.findByRole("option", { name: "Aviso de horario · Marketing" }));
    fireEvent.change(await screen.findByLabelText(/^Nombre/, { selector: "input[name='variables.0']" }), { target: { value: "Martina" } });
    await user.click(screen.getByRole("button", { name: "Mandar" }));
    const dialog = await screen.findByRole("dialog", { name: "¿Mandar «Horario de fiestas»?" });
    expect(within(dialog).getByText("Ahora")).toBeVisible();
    await user.click(within(dialog).getByRole("button", { name: "Mandar" }));
    expect(await screen.findByText("Ningún contacto con esa etiqueta acepta promociones.")).toBeVisible();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getByRole("button", { name: pickerName("Destinatarios") })).toHaveAttribute("aria-invalid", "true");
  });

  it("una plantilla que Meta pasó a Marketing sin el botón de baja: el rechazo del back queda en «Plantilla» (KAN-45)", async () => {
    const detail = "Esa plantilla no sirve para difusiones: Meta la pasó a Marketing y no tiene el botón «No recibir más». Creá una plantilla de Marketing.";
    server.use(http.post("/api/organization/whatsapp/broadcasts", () => HttpResponse.json(
      { status: 409, code: "WhatsApp.Broadcast.TemplateWithoutUnsubscribe", detail, errors: { templateId: [detail] } }, { status: 409 })));
    const { user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/difusiones/nueva");
    fireEvent.change(await screen.findByLabelText(/^Nombre/, { selector: "input[name=name]" }), { target: { value: "Horario de fiestas" } });
    await user.click(screen.getByRole("button", { name: pickerName("Plantilla") }));
    await user.click(await screen.findByRole("option", { name: "Aviso de horario · Marketing" }));
    fireEvent.change(await screen.findByLabelText(/^Nombre/, { selector: "input[name='variables.0']" }), { target: { value: "Martina" } });
    await user.click(screen.getByRole("button", { name: "Mandar" }));
    const dialog = await screen.findByRole("dialog", { name: "¿Mandar «Horario de fiestas»?" });
    await user.click(within(dialog).getByRole("button", { name: "Mandar" }));
    expect(await screen.findByText(detail)).toBeVisible();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getByRole("button", { name: pickerName("Plantilla") })).toHaveAttribute("aria-invalid", "true");
  });

  // Ninguna elección se descarta en silencio (162): cambiar la plantilla conserva lo escrito en las variables de cada una, y
  // «Una etiqueta» y «Programar» conservan la etiqueta y la fecha aunque se cambie de opción. Se manda solo lo elegido.
  describe("lo escrito de cada opción", () => {
    const weekly: WhatsAppTemplateOptionResponse = { templateId: "template-weekly", name: "Promo semanal", category: "Marketing",
      body: "Hola {{1}}, esta semana tenés {{2}} de descuento.", variables: ["Nombre", "Descuento"], estimatedCost: { amount: 0.06, currency: "ARS" }, isApproximate: false };
    const variable = (label: string, index: number) => screen.findByLabelText(new RegExp(`^${label}`), { selector: `input[name='variables.${index}']` });

    /** La pantalla con dos plantillas, con el nombre ya escrito; `send` la manda ahora y devuelve lo que llegó al back. */
    async function start() {
      const bodies: CreateWhatsAppBroadcastRequest[] = [];
      server.use(
        http.get("/api/organization/whatsapp/broadcasts/template-options", () => HttpResponse.json(paged([promoTemplate, weekly]))),
        http.post("/api/organization/whatsapp/broadcasts", async ({ request }) => {
          bodies.push(await request.json() as CreateWhatsAppBroadcastRequest);
          return HttpResponse.json({ ...scheduled, id: "broadcast-new" }, { status: 201 });
        }),
        http.get("/api/organization/whatsapp/broadcasts/broadcast-new", () => HttpResponse.json({ broadcast: { ...scheduled, id: "broadcast-new" }, recipients: paged([]) })),
      );
      const app = mountWhatsApp(whatsappOwner, "/org/whatsapp/difusiones/nueva");
      fireEvent.change(await screen.findByLabelText(/^Nombre/, { selector: "input[name=name]" }), { target: { value: "Horario de fiestas" } });
      return {
        user: app.user,
        async chooseTemplate(name: string) {
          await app.user.click(screen.getByRole("button", { name: pickerName("Plantilla") }));
          await app.user.click(await screen.findByRole("option", { name }));
        },
        async send() {
          await app.user.click(screen.getByRole("button", { name: "Mandar" }));
          await app.user.click(within(await screen.findByRole("dialog", { name: "¿Mandar «Horario de fiestas»?" })).getByRole("button", { name: "Mandar" }));
          await waitFor(() => expect(app.router.state.location.pathname).toBe("/org/whatsapp/difusiones/broadcast-new"));
          return bodies;
        },
      };
    }

    it("cambiar la plantilla conserva las variables escritas de cada una y manda solo las de la elegida", async () => {
      const page = await start();
      await page.chooseTemplate("Promo semanal · Marketing");
      fireEvent.change(await variable("Nombre", 0), { target: { value: "Ana" } });
      fireEvent.change(await variable("Descuento", 1), { target: { value: "20 %" } });
      await page.chooseTemplate("Aviso de horario · Marketing");
      expect(await variable("Nombre", 0)).toHaveValue("");
      expect(screen.queryByLabelText(/^Descuento/)).not.toBeInTheDocument();
      fireEvent.change(await variable("Nombre", 0), { target: { value: "Martina" } });

      await page.chooseTemplate("Promo semanal · Marketing");
      expect(await variable("Nombre", 0)).toHaveValue("Ana");
      expect(await variable("Descuento", 1)).toHaveValue("20 %");

      expect(await page.send()).toEqual([{ name: "Horario de fiestas", templateId: "template-weekly", variables: ["Ana", "20 %"],
        audience: { kind: "AllAccepting", tag: null }, scheduledAtUtc: null }]);
    });

    it("«Una etiqueta» conserva la etiqueta al pasar a «Todos los que aceptan» y volver, y se manda sin ella", async () => {
      const page = await start();
      const { user } = page;
      await page.chooseTemplate("Aviso de horario · Marketing");
      fireEvent.change(await variable("Nombre", 0), { target: { value: "Martina" } });

      await user.click(screen.getByRole("button", { name: pickerName("Destinatarios") })); await user.click(await screen.findByRole("option", { name: "Una etiqueta" }));
      await user.click(screen.getByRole("button", { name: pickerName("Etiqueta") }));
      await user.click(await screen.findByRole("option", { name: "Mayorista" }));
      await user.click(screen.getByRole("button", { name: pickerName("Destinatarios") })); await user.click(await screen.findByRole("option", { name: "Todos los que aceptan" }));
      expect(screen.queryByRole("button", { name: pickerName("Etiqueta") })).not.toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: pickerName("Destinatarios") })); await user.click(await screen.findByRole("option", { name: "Una etiqueta" }));
      expect(screen.getByRole("button", { name: pickerName("Etiqueta") })).toHaveTextContent("Mayorista");
      await user.click(screen.getByRole("button", { name: pickerName("Destinatarios") })); await user.click(await screen.findByRole("option", { name: "Todos los que aceptan" }));

      expect(await page.send()).toEqual([{ name: "Horario de fiestas", templateId: "template-hours", variables: ["Martina"],
        audience: { kind: "AllAccepting", tag: null }, scheduledAtUtc: null }]);
    });

    it("«Programar» conserva la fecha al pasar a «Ahora» y volver, y se manda sin ella", async () => {
      const page = await start();
      const { user } = page;
      await page.chooseTemplate("Aviso de horario · Marketing");
      fireEvent.change(await variable("Nombre", 0), { target: { value: "Martina" } });

      await user.click(screen.getByRole("button", { name: pickerName("Cuándo") })); await user.click(await screen.findByRole("option", { name: "Programar" }));
      fireEvent.change(await screen.findByRole("textbox", { name: /Fecha y hora/ }), { target: { value: "20/12/2038, 09:00" } });
      await user.click(screen.getByRole("button", { name: pickerName("Cuándo") })); await user.click(await screen.findByRole("option", { name: "Ahora" }));
      expect(screen.queryByRole("textbox", { name: /Fecha y hora/ })).not.toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: pickerName("Cuándo") })); await user.click(await screen.findByRole("option", { name: "Programar" }));
      expect((await screen.findByRole("textbox", { name: /Fecha y hora/ }) as HTMLInputElement).value).toMatch(/^20\/12\/2038\D+09:00$/);
      await user.click(screen.getByRole("button", { name: pickerName("Cuándo") })); await user.click(await screen.findByRole("option", { name: "Ahora" }));

      expect(await page.send()).toEqual([{ name: "Horario de fiestas", templateId: "template-hours", variables: ["Martina"],
        audience: { kind: "AllAccepting", tag: null }, scheduledAtUtc: null }]);
    });
  });

  it("a 390 px el costo va abajo, junto a «Mandar»", async () => {
    asPhone();
    const { container, user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/difusiones/nueva");
    await user.click(await screen.findByRole("button", { name: pickerName("Plantilla") }));
    await user.click(await screen.findByRole("option", { name: "Aviso de horario · Marketing" }));
    expect(await screen.findByText(/312 contactos/)).toBeVisible();
    expect(screen.getByRole("button", { name: pickerName("Destinatarios") })).toHaveAccessibleName("Destinatarios Los que aceptan");
    expect(screen.getByRole("button", { name: "Mandar" })).toBeVisible();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("indica costo aproximado cuando usó tarifa de respaldo y distingue la leyenda en vista previa y confirmación", async () => {
    server.use(
      http.get("/api/organization/whatsapp/broadcasts/estimate", () =>
        HttpResponse.json({ recipients: 312, estimatedCost: { amount: 19.28, currency: "ARS" }, country: "AR", maxValidityHours: 24, isApproximate: true })),
    );
    const { user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/difusiones/nueva");
    await user.type(await screen.findByLabelText(/^Nombre/, { selector: "input[name=name]" }), "Promo regional");
    await user.click(screen.getByRole("button", { name: pickerName("Plantilla") }));
    await user.click(await screen.findByRole("option", { name: "Aviso de horario · Marketing" }));
    await user.type(await screen.findByLabelText(/^Nombre/, { selector: "input[name='variables.0']" }), "Martina");
    expect(await screen.findByText("Costo aproximado con tarifa de respaldo, según los precios de Meta para Argentina")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Mandar" }));
    const dialog = await screen.findByRole("dialog", { name: "¿Mandar «Promo regional»?" });
    expect(within(dialog).getByText("Costo aproximado (respaldo)")).toBeVisible();
  });

  it("muestra «Sin tarifa disponible» sin apagar «Mandar» cuando estimatedCost es null (el 409 al confirmar lo explica)", async () => {
    server.use(
      http.get("/api/organization/whatsapp/broadcasts/template-options", () =>
        HttpResponse.json(paged([{ ...promoTemplate, estimatedCost: null }]))),
      http.get("/api/organization/whatsapp/broadcasts/estimate", () =>
        HttpResponse.json({ recipients: 312, estimatedCost: null, country: null, isApproximate: false })),
    );
    const { user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/difusiones/nueva");
    await user.click(await screen.findByRole("button", { name: pickerName("Plantilla") }));
    await user.click(await screen.findByRole("option", { name: "Aviso de horario · Marketing" }));
    expect(await screen.findByText("Sin tarifa disponible")).toBeVisible();
    expect(screen.getByText("No hay tarifas activas de WhatsApp para calcular el costo.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Mandar" })).toBeEnabled();
  });

  it("si al confirmar faltaron tarifas en el back (409 WhatsApp.Rates.Unavailable) muestra el aviso en la confirmación", async () => {
    server.use(
      http.post("/api/organization/whatsapp/broadcasts", () =>
        HttpResponse.json({ status: 409, code: "WhatsApp.Rates.Unavailable", detail: "No hay tarifas activas de WhatsApp para calcular el costo de la difusión." }, { status: 409 })),
    );
    const { user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/difusiones/nueva");
    await user.type(await screen.findByLabelText(/^Nombre/, { selector: "input[name=name]" }), "Sin tarifa al confirmar");
    await user.click(screen.getByRole("button", { name: pickerName("Plantilla") }));
    await user.click(await screen.findByRole("option", { name: "Aviso de horario · Marketing" }));
    await user.type(await screen.findByLabelText(/^Nombre/, { selector: "input[name='variables.0']" }), "Martina");
    await user.click(screen.getByRole("button", { name: "Mandar" }));
    const dialog = await screen.findByRole("dialog", { name: "¿Mandar «Sin tarifa al confirmar»?" });
    await user.click(within(dialog).getByRole("button", { name: "Mandar" }));
    expect(await within(dialog).findByText("No hay tarifas activas de WhatsApp para calcular el costo de la difusión.")).toBeVisible();
  });
});

