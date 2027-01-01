import { act, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { changeCulture, configureI18n } from "@/shared/i18n";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { server } from "@/test/mocks/server";
import { asPhone } from "@/test/utils/phone";
import { pickerName } from "@/test/picker";
import type { PlatformWhatsAppBotResponse, UpdatePlatformWhatsAppBotRequest } from "../../api/types";
import { mountWhatsApp, whatsappOperator } from "../../test/support";
import { botQueryRoot } from "../api/bot";

const previousBot: Omit<PlatformWhatsAppBotResponse, "supportAvailable"> = { welcome: "Hola, somos ArquitecturaBase.", outOfHours: "Ahora no atendemos.", version: 2,
  schedule: { timeZoneId: "America/Argentina/Buenos_Aires", days: [{ day: "Monday", from: "09:00:00", to: "18:00:00" }] },
  menu: [
    { id: "s1", label: "Entrar a mi cuenta", action: "Reply", reply: null, isSystem: true },
    { id: "o2", label: "No me llega el código", action: "Team", teamId: "t-support", isSystem: false },
  ] };
const bot: PlatformWhatsAppBotResponse = { ...previousBot, supportAvailable: true };
const teams = { items: [{ id: "t-support", name: "Soporte", inbox: "Customers", memberCount: 3, memberPreview: [], version: 1 }], page: 1, pageSize: 100, totalCount: 1, totalPages: 1, hasPrevious: false, hasNext: false };

function handlers() {
  const sent: UpdatePlatformWhatsAppBotRequest[] = [];
  server.use(
    http.get("/api/platform/whatsapp/untaken", () => HttpResponse.json({ untaken: 0 })),
    http.get("/api/platform/whatsapp/bot", () => HttpResponse.json(bot)),
    http.get("/api/platform/whatsapp/teams", () => HttpResponse.json(teams)),
    http.put("/api/platform/whatsapp/bot", async ({ request }) => { sent.push(await request.json() as UpdatePlatformWhatsAppBotRequest); return HttpResponse.json({ ...bot, version: 3 }); }),
  );
  return sent;
}

beforeAll(async () => { await import("./PlatformBotPage"); });
beforeEach(async () => {
  await configureI18n(referenceDataFixture().cultures);
  await changeCulture("es-AR");
});

const operator = whatsappOperator("platform.whatsapp.manage");

describe("Bot de Plataforma", () => {
  const support = { id: "o3", label: "Ayuda técnica", action: "Support", isSystem: false };
  function setupSupport(enabled: boolean, existing = false) {
    const sent = handlers();
    const data = { ...bot, supportAvailable: enabled, menu: existing ? [...bot.menu, support] : bot.menu };
    server.use(http.get("/api/platform/whatsapp/bot", () => HttpResponse.json(data)));
    const page = mountWhatsApp(operator, "/plataforma/whatsapp/bot");
    return { ...page, sent, data };
  }

  async function openActions(user: ReturnType<typeof mountWhatsApp>["user"], dialog: HTMLElement) {
    await user.click(within(dialog).getByRole("button", { name: pickerName("Qué hace") }));
    return screen.findByRole("option", { name: "Abre Soporte" });
  }

  it.each([false, true])("F13 · agrega Soporte con rótulo propio y conserva ingreso y equipo (teléfono %s)", async phone => {
    const restore = phone ? asPhone() : undefined;
    try {
      const { user, sent } = setupSupport(true);
      await user.click(await screen.findByRole("button", { name: "Agregar opción" }));
      const dialog = await screen.findByRole("dialog", { name: "Agregar opción" });
      await user.click(await openActions(user, dialog));
      const fields = within(dialog);
      expect(await fields.findByText(/Guía a la persona paso a paso/)).toBeVisible();
      expect(fields.queryByRole("textbox", { name: "Texto" })).toBeNull();
      expect(fields.queryByRole("button", { name: pickerName("Equipo") })).toBeNull();
      await user.type(fields.getByRole("textbox", { name: "Texto de la opción" }), "Necesito ayuda");
      expect(await axe(dialog)).toHaveNoViolations();
      await user.click(fields.getByRole("button", { name: "Guardar" }));
      await waitFor(() => expect(sent).toHaveLength(1));
      expect(sent[0]).toEqual({ welcome: bot.welcome, outOfHours: bot.outOfHours, schedule: bot.schedule, version: 2,
        menu: [
          { id: "o2", label: "No me llega el código", action: "Team", teamId: "t-support", reply: null },
          { id: null, label: "Necesito ayuda", action: "Support", teamId: null, reply: null },
        ] });
    } finally { restore?.(); }
  });

  it("F13 · sin la señal del servidor anterior conserva el menú original sin ofrecer Soporte", async () => {
    handlers();
    server.use(http.get("/api/platform/whatsapp/bot", () => HttpResponse.json(previousBot)));
    const { user } = mountWhatsApp(operator, "/plataforma/whatsapp/bot");
    await user.click(await screen.findByRole("button", { name: "Agregar opción" }));
    const dialog = within(await screen.findByRole("dialog", { name: "Agregar opción" }));
    await user.click(dialog.getByRole("button", { name: pickerName("Qué hace") }));
    expect(await screen.findByRole("option", { name: "Contesta un texto" })).toBeVisible();
    expect(screen.queryByRole("option", { name: "Abre Soporte" })).toBeNull();
  });

  it("F13 · explica por qué no se puede elegir Soporte y conserva la acción anterior", async () => {
    const { user, sent } = setupSupport(false);
    await user.click(await screen.findByRole("button", { name: "Agregar opción" }));
    const dialog = await screen.findByRole("dialog");
    const item = await openActions(user, dialog);
    expect(item).toHaveAttribute("aria-disabled", "true");
    expect(item).toHaveAccessibleDescription(/Soporte está desactivado/);
    await user.click(item);
    expect(item).toHaveAttribute("aria-selected", "false");
    expect(sent).toHaveLength(0);
  });

  it("F13 · una relectura que apaga Soporte impide guardar la opción en curso", async () => {
    const { user, client, sent, data } = setupSupport(true);
    await user.click(await screen.findByRole("button", { name: "Agregar opción" }));
    const dialog = await screen.findByRole("dialog");
    await user.click(await openActions(user, dialog));
    const fields = within(dialog);
    await user.type(fields.getByRole("textbox", { name: "Texto de la opción" }), "Atención");
    data.supportAvailable = false;
    await act(async () => { await client.refetchQueries({ queryKey: botQueryRoot }); });
    const save = await fields.findByRole("button", { name: "Guardar", description: /Soporte está desactivado/ });
    await user.click(save);
    await user.keyboard("{Enter}");
    expect(sent).toHaveLength(0);
    expect(fields.getByDisplayValue("Atención")).toBeVisible();
  });

  it("F13 · con Soporte apagado se puede quitar la opción guardada sin modificarla desde el teléfono", async () => {
    const restore = asPhone();
    try {
      const { user, sent } = setupSupport(false, true);
      await user.click(await screen.findByRole("button", { name: /Ayuda técnica/ }));
      const dialog = within(await screen.findByRole("dialog", { name: "Editar opción 3" }));
      expect(dialog.getByRole("textbox", { name: "Texto de la opción" })).toHaveAttribute("readonly");
      expect(dialog.getByRole("button", { name: "Guardar" })).toHaveAccessibleDescription(/Soporte está desactivado/);
      await user.click(dialog.getByRole("button", { name: "Quitar opción" }));
      await waitFor(() => expect(sent).toHaveLength(1));
      expect(sent[0].menu?.map(item => item.id)).toEqual(["o2"]);
    } finally { restore(); }
  });

  it("F13 · pide confirmación antes de reemplazar un equipo y conserva la opción de Soporte existente", async () => {
    const { user, sent } = setupSupport(true, true);
    (await screen.findByRole("button", { name: "Acciones de No me llega el código" })).focus();
    await user.keyboard("{Enter}");
    await user.click(within(await screen.findByRole("menu")).getByRole("menuitem", { name: "Editar" }));
    const dialog = await screen.findByRole("dialog");
    await user.click(await openActions(user, dialog));
    const confirmation = within(await screen.findByRole("alertdialog"));
    expect(confirmation.getByText("Se quita el equipo.")).toBeVisible();
    await user.click(confirmation.getByRole("button", { name: "Cancelar" }));
    expect(within(dialog).getByRole("button", { name: pickerName("Equipo") })).toHaveTextContent("Soporte");
    expect(sent).toHaveLength(0);
  });

  it("F13 · al desactivar durante la confirmación conserva el texto y no manda cambios", async () => {
    const { user, client, data, sent } = setupSupport(true);
    await user.click(await screen.findByRole("button", { name: "Agregar opción" }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: pickerName("Qué hace") }));
    await user.click(await screen.findByRole("option", { name: "Contesta un texto" }));
    await user.type(within(dialog).getByRole("textbox", { name: "Texto" }), "Lunes");
    await user.click(await openActions(user, dialog));
    const question = await screen.findByRole("alertdialog");
    expect(question).toHaveAccessibleDescription("Se quita el texto.");
    data.supportAvailable = false;
    await act(async () => { await client.refetchQueries({ queryKey: botQueryRoot }); });
    const change = await within(question).findByRole("button", { name: "Cambiar", description: /Soporte está desactivado/ });
    await user.click(change);
    expect(question).toBeVisible();
    await user.click(within(question).getByRole("button", { name: "Cancelar" }));
    expect(within(dialog).getByDisplayValue("Lunes")).toBeVisible();
    expect(sent).toHaveLength(0);
  });

  it("F13 · al modificar otra opción con Soporte apagado conserva su rótulo, id y destino", async () => {
    const { user, sent } = setupSupport(false, true);
    (await screen.findByRole("button", { name: "Acciones de No me llega el código" })).focus();
    await user.keyboard("{Enter}");
    await user.click(within(await screen.findByRole("menu")).getByRole("menuitem", { name: "Editar" }));
    const fields = within(await screen.findByRole("dialog"));
    const label = fields.getByRole("textbox", { name: "Texto de la opción" });
    await user.clear(label);
    await user.type(label, "Ingreso");
    await user.click(fields.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0].menu).toEqual([
      { id: "o2", label: "Ingreso", action: "Team", teamId: "t-support", reply: null },
      { id: "o3", label: support.label, action: "Support", teamId: null, reply: null },
    ]);
  });

  it.each([true, false])("F13 · Recorrido muestra solo las opciones que se ofrecen (Soporte %s)", async enabled => {
    const { user, sent } = setupSupport(enabled, true);
    expect(await screen.findByText(support.label)).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Recorrido" }));
    expect(await screen.findByText("Botón para ir al ingreso")).toBeVisible();
    expect(screen.getByText("No me llega el código")).toBeVisible();
    expect(screen.getByText(enabled ? "3 opciones en el menú" : "2 opciones en el menú")).toBeVisible();
    expect(screen.queryByText(support.label) !== null).toBe(enabled);
    expect(screen.queryByText("Abre Soporte") !== null).toBe(enabled);
    expect(sent).toHaveLength(0);
  });

  it("la opción del sistema se ve y no se edita; sin Atención; guardar no la manda", async () => {
    const sent = handlers();
    const page = mountWhatsApp(operator, "/plataforma/whatsapp/bot");
    expect(await screen.findByText("Manda el botón para ir al ingreso")).toBeVisible();
    expect(screen.getByRole("heading", { level: 1, name: "Bot" })).toBeVisible();
    expect(screen.getByText("Del sistema")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Acciones de Entrar a mi cuenta" })).toBeNull();
    expect(screen.queryByText("Atención")).toBeNull();
    expect(screen.queryAllByRole("switch")).toEqual([]);
    expect(await axe(page.container)).toHaveNoViolations();

    (screen.getByRole("button", { name: "Acciones de No me llega el código" })).focus();
    await page.user.keyboard("{Enter}");
    await page.user.click(within(await screen.findByRole("menu")).getByRole("menuitem", { name: "Quitar" }));
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toEqual({ welcome: bot.welcome, outOfHours: bot.outOfHours, schedule: bot.schedule, menu: [], version: 2 });
  });

  it("el recorrido de Plataforma no pregunta si es un empleado", async () => {
    handlers();
    const page = mountWhatsApp(operator, "/plataforma/whatsapp/bot?vista=recorrido");
    expect(await screen.findByText("Botón para ir al ingreso")).toBeVisible();
    expect(screen.getByText("Soporte")).toBeVisible();
    expect(screen.queryByText("¿Es un empleado?")).toBeNull();
    await page.user.click(screen.getByRole("button", { name: pickerName("Vista previa") }));
    expect(screen.queryByRole("option", { name: "Internos" })).toBeNull();
    expect(screen.queryByRole("option", { name: "Promociones" })).toBeNull();
    await page.user.click(screen.getByRole("option", { name: "Fuera de horario" }));
    expect(screen.getByText(bot.outOfHours)).toBeVisible();
    expect(screen.getByText("Botón para ir al ingreso")).toBeVisible();
    expect(screen.getByText("Soporte")).toBeVisible();
    expect(await axe(page.container)).toHaveNoViolations();
  });

  it("sin el permiso de administrar no se ve", async () => {
    handlers();
    mountWhatsApp(whatsappOperator("platform.whatsapp.attend"), "/plataforma/whatsapp/bot");
    expect(await screen.findByText("No tenés permiso.")).toBeVisible();
    expect(screen.getByRole("heading", { level: 1, name: "Bot" })).toBeVisible();
  });

  it("en el teléfono se quita una opción propia desde su diálogo; la del sistema no se abre", async () => {
    const restore = asPhone();
    try {
      const sent = handlers();
      const page = mountWhatsApp(operator, "/plataforma/whatsapp/bot");
      await page.user.click(await screen.findByRole("button", { name: /No me llega el código/ }));
      await page.user.click(within(await screen.findByRole("dialog", { name: "Editar opción 2" })).getByRole("button", { name: "Quitar opción" }));
      await waitFor(() => expect(sent).toHaveLength(1));
      expect(sent[0].menu?.map((item) => item.label)).toEqual([]);
      expect(screen.queryByRole("button", { name: /Entrar a mi cuenta/ })).not.toBeInTheDocument();
    } finally { restore(); }
  });

  it("en el teléfono, el segmentado y los grupos de la app", async () => {
    const restore = asPhone();
    try {
      handlers();
      const page = mountWhatsApp(operator, "/plataforma/whatsapp/bot");
      expect(await screen.findByText("Pasa a Soporte")).toBeVisible();
      await page.user.click(screen.getByRole("button", { name: "Recorrido" }));
      expect(await screen.findByText("Lo manda el bot")).toBeVisible();
      expect(await axe(page.container)).toHaveNoViolations();
    } finally { restore(); }
  });

  it("si el bot de Plataforma cambia y se relee con «Bienvenida» abierto, manda la versión original y muestra el 409", async () => {
    let current: PlatformWhatsAppBotResponse = bot;
    const reads: number[] = [];
    const sent: UpdatePlatformWhatsAppBotRequest[] = [];
    server.use(
      http.get("/api/platform/whatsapp/untaken", () => HttpResponse.json({ untaken: 0 })),
      http.get("/api/platform/whatsapp/bot", () => { reads.push(current.version); return HttpResponse.json(current); }),
      http.get("/api/platform/whatsapp/teams", () => HttpResponse.json(teams)),
      http.put("/api/platform/whatsapp/bot", async ({ request }) => {
        const body = await request.json() as UpdatePlatformWhatsAppBotRequest;
        sent.push(body);
        if (body.version !== current.version) {
          return HttpResponse.json({ code: "General.ConcurrencyConflict", detail: "Alguien cambió esto mientras lo editabas." }, { status: 409 });
        }
        return HttpResponse.json({ ...current, version: current.version + 1 });
      }),
    );

    const page = mountWhatsApp(operator, "/plataforma/whatsapp/bot");
    (await screen.findByRole("button", { name: "Acciones de Bienvenida" })).focus();
    await page.user.keyboard("{Enter}");
    await page.user.click(within(await screen.findByRole("menu")).getByRole("menuitem", { name: "Editar" }));
    const dialog = await screen.findByRole("dialog", { name: "Bienvenida" });

    current = { ...bot, welcome: "Otro saludo de otra persona.", outOfHours: "Otro cierre.", version: 3 };
    const beforeRefetch = reads.length;
    await act(async () => { await page.client.refetchQueries({ queryKey: botQueryRoot }); });
    expect(reads.length).toBeGreaterThan(beforeRefetch);

    const text = within(dialog).getByRole("textbox", { name: "Texto" });
    await page.user.clear(text);
    await page.user.paste("Mi nueva bienvenida de Plataforma");
    await page.user.click(within(dialog).getByRole("button", { name: "Guardar cambios" }));

    expect(await within(dialog).findByText("Alguien cambió esto mientras lo editabas.")).toBeVisible();
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ welcome: "Mi nueva bienvenida de Plataforma", outOfHours: "Ahora no atendemos.", version: 2 });

    const beforeClose = reads.length;
    await page.user.click(within(dialog).getByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(reads.length).toBeGreaterThan(beforeClose));
  });

  it("editar una opción de Plataforma mientras otro borró la anterior y releyó manda la versión original y el id correcto", async () => {
    const initial: PlatformWhatsAppBotResponse = {
      ...bot,
      menu: [
        ...bot.menu,
        { id: "o3", label: "Hablar con alguien", action: "Team", teamId: "t-support", isSystem: false },
      ],
    };
    let current: PlatformWhatsAppBotResponse = initial;
    const reads: number[] = [];
    const sent: UpdatePlatformWhatsAppBotRequest[] = [];
    server.use(
      http.get("/api/platform/whatsapp/untaken", () => HttpResponse.json({ untaken: 0 })),
      http.get("/api/platform/whatsapp/bot", () => { reads.push(current.version); return HttpResponse.json(current); }),
      http.get("/api/platform/whatsapp/teams", () => HttpResponse.json(teams)),
      http.put("/api/platform/whatsapp/bot", async ({ request }) => {
        const body = await request.json() as UpdatePlatformWhatsAppBotRequest;
        sent.push(body);
        if (body.version !== current.version) {
          return HttpResponse.json({ code: "General.ConcurrencyConflict", detail: "Alguien cambió esto mientras lo editabas." }, { status: 409 });
        }
        return HttpResponse.json({ ...current, version: current.version + 1 });
      }),
    );

    const page = mountWhatsApp(operator, "/plataforma/whatsapp/bot");
    (await screen.findByRole("button", { name: "Acciones de Hablar con alguien" })).focus();
    await page.user.keyboard("{Enter}");
    await page.user.click(within(await screen.findByRole("menu")).getByRole("menuitem", { name: "Editar" }));
    const dialog = await screen.findByRole("dialog", { name: "Editar opción 3" });

    // Otra persona borró la opción 2 («No me llega el código») y el bot subió a versión 3.
    current = { ...initial, menu: [initial.menu[0], initial.menu[2]], version: 3 };
    const beforeRefetch = reads.length;
    await act(async () => { await page.client.refetchQueries({ queryKey: botQueryRoot }); });
    expect(reads.length).toBeGreaterThan(beforeRefetch);

    const label = within(dialog).getByRole("textbox", { name: "Texto de la opción" });
    await page.user.clear(label);
    await page.user.paste("Atención general");
    await page.user.click(within(dialog).getByRole("button", { name: "Guardar" }));

    expect(await within(dialog).findByText("Alguien cambió esto mientras lo editabas.")).toBeVisible();
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ version: 2 });
    expect(sent[0].menu).toEqual([
      { id: "o2", label: "No me llega el código", action: "Team", teamId: "t-support", reply: null },
      { id: "o3", label: "Atención general", action: "Team", teamId: "t-support", reply: null },
    ]);
  });
});
