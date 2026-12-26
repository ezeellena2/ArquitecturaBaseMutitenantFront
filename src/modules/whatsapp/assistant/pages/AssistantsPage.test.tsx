
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { delay, http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { server } from "@/test/mocks/server";
import { asPhone, cardData } from "@/test/utils/phone";
import { mountWhatsApp, whatsappMember } from "../../test/support";
import type { WhatsAppAgentListItem } from "../api/agent";
import { assistantsPath } from "../paths";

const agents = "/api/organization/whatsapp/assistant/agents";
const me = () => ({ ...whatsappMember("whatsapp.manage", "whatsapp.customers"), features: ["whatsapp", "assistant"] });
const primary: WhatsAppAgentListItem = { id: "p-1", name: "Delta", isPrimary: true, isActive: true, teamCount: 0, teams: [] };
const support: WhatsAppAgentListItem = { id: "s-2", name: "Delta Soporte", isPrimary: false, isActive: true, teamCount: 1, teams: [{ id: "t-1", name: "Soporte" }] };
const page = (items: readonly WhatsAppAgentListItem[]) => ({ items, page: 1, pageSize: 10, totalCount: items.length });

describe("Lista de asistentes de WhatsApp", () => {
  let restorePhone: (() => void) | undefined;
  afterEach(() => { restorePhone?.(); restorePhone = undefined; });

  beforeEach(() => {
    server.use(
      http.get("/api/organization/whatsapp/untaken", () => HttpResponse.json({ customers: 0, internal: null })),
      http.get("/api/organization/whatsapp/unanswered-topics/filter-counts", () => HttpResponse.json({ pending: { topics: 0, questions: 0 } })),
      http.get(agents, () => HttpResponse.json(page([primary, support]))),
      http.get(agents + "/filter-counts", () => HttpResponse.json({ all: 2, active: 2, inactive: 0 })),
    );
  });

  it("abre el editor del principal desde el enlace anterior, aun sin pestaña", async () => {
    server.use(http.get(agents + "/" + primary.id, () => new Promise<never>(() => undefined)));
    const { router } = mountWhatsApp(me(), "/org/whatsapp/asistente?probar=1");
    await waitFor(() => expect(router.state.location.pathname).toBe(assistantsPath + "/" + primary.id));
    expect(router.state.location.search).toBe("?probar=1");
  });

  it("en una organización nueva cuenta el principal que crea la primera lectura de la lista", async () => {
    let created = false;
    server.use(
      http.get(agents, async () => { await delay(30); created = true; return HttpResponse.json(page([primary])); }),
      http.get(agents + "/filter-counts", () => HttpResponse.json({ all: created ? 1 : 0, active: created ? 1 : 0, inactive: 0 })),
    );
    mountWhatsApp(me(), assistantsPath);
    expect((await screen.findAllByText((_, element) => element?.textContent === "1 asistente"))[0]).toBeVisible();
  });

  it("protege de bajas al principal", async () => {
    const { container, user } = mountWhatsApp(me(), assistantsPath);
    const row = await screen.findByRole("row", { name: /Delta Soporte/ });
    expect(within(row).getByText("Activo")).toBeInTheDocument();
    expect(within(row).getByRole("cell", { name: "Soporte" })).toBeVisible();
    expect(within(screen.getByRole("row", { name: /^Delta\b(?! Soporte)/ })).getByRole("cell", { name: "Principal" })).toBeVisible();
    expect(await axe(container)).toHaveNoViolations();
    await user.click(screen.getByRole("button", { name: "Acciones de Delta" }));
    expect(await screen.findByRole("menuitem", { name: "Dar de baja" })).toHaveAttribute("aria-disabled", "true");
  });

  it("el nombre abre la consulta con lo que atiende y su ficha, y lo de baja se distingue en la fila", async () => {
    const retired = { ...support, isActive: false };
    server.use(http.get(agents, () => HttpResponse.json(page([primary, retired]))),
      http.get(agents + "/" + retired.id, () => HttpResponse.json({ ...retired, version: 4,
        profile: { name: retired.name, presentation: "Atiende reclamos", tone: "", scope: "", boundaries: "", unknownResponse: "", handoffMessage: "" },
        cases: [{ id: "c-1", isFallback: false }, { id: "c-2", isFallback: true }] })));
    const { container, router, user } = mountWhatsApp(me(), assistantsPath);
    const name = await screen.findByRole("button", { name: retired.name });
    expect(within(screen.getByRole("row", { name: /Delta Soporte/ })).getByText("De baja")).toBeVisible();
    await user.click(name);
    const dialog = await screen.findByRole("dialog", { name: "Detalle del asistente" });
    const link = await within(dialog).findByRole("link", { name: "Editar" });
    expect(Object.fromEntries(cardData(dialog))).toMatchObject({ Estado: "De baja", Principal: "No", Equipos: "Soporte", "Cómo se presenta": "Atiende reclamos", Casos: "1" });
    expect(await axe(container)).toHaveNoViolations();
    server.use(http.get(agents + "/" + retired.id, () => new Promise<never>(() => undefined)));
    await user.click(link);
    await waitFor(() => expect(router.state.location.pathname).toBe(assistantsPath + "/" + retired.id));
  });

  it("si el asistente ya no está, cierra la consulta y relee la lista", async () => {
    let gone = false;
    server.use(http.get(agents, () => HttpResponse.json(page(gone ? [primary] : [primary, support]))),
      http.get(agents + "/" + support.id, () => HttpResponse.json({ ...support, version: 4, cases: [] })));
    const { user } = mountWhatsApp(me(), assistantsPath);
    const name = await screen.findByRole("button", { name: support.name });
    gone = true;
    await user.click(name);
    await waitFor(() => expect(screen.queryByRole("button", { name: support.name })).not.toBeInTheDocument());
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("conserva la elección al confirmar una baja con la versión de su detalle", async () => {
    const versions: unknown[] = [];
    server.use(http.get(agents + "/" + support.id, () => HttpResponse.json({ ...support, version: 7 })),
      http.post(agents + "/" + support.id + "/deactivation", async ({ request }) => {
        versions.push(await request.json());
        return HttpResponse.json({ version: 8 });
      }));
    const { user } = mountWhatsApp(me(), assistantsPath);
    (await screen.findByRole("button", { name: "Acciones de Delta Soporte" })).focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("menuitem", { name: "Dar de baja" }));
    const dialog = await screen.findByRole("dialog", { name: /Dar de baja.*Delta Soporte/ });
    expect(versions).toHaveLength(0);
    const confirm = within(dialog).getByRole("button", { name: "Dar de baja" });
    await waitFor(() => expect(confirm).toBeEnabled());
    fireEvent.click(confirm);
    await waitFor(() => expect(versions).toEqual([{ version: 7 }]));
  });

  it("confirma la baja propuesta con su versión y marca la tarjeta aplicada después de guardar", async () => {
    const url = "/api/organization/assistant/proposals/retire-support";
    const proposal = { id: "retire-support", kind: "action", conversationId: "c-1", action: "assistants.remove", version: 1,
      state: "new", target: { id: support.id, label: support.name, version: 7 }, baseVersion: 7, values: [] };
    const writes: unknown[] = [];
    server.use(http.get(url, () => HttpResponse.json(proposal)),
      http.get(agents + "/" + support.id, () => HttpResponse.json({ ...support, version: 7 })),
      http.post(agents + "/" + support.id + "/deactivation", async ({ request }) => {
        writes.push(await request.json());
        return HttpResponse.json({ version: 8 });
      }), http.post(url + "/applied", async ({ request }) => {
        writes.push(await request.json());
        return HttpResponse.json({ ...proposal, state: "applied" });
      }));
    const { user } = mountWhatsApp(me(), assistantsPath + "?proposal=retire-support");
    const dialog = within(await screen.findByRole("dialog", { name: /Dar de baja.*Delta Soporte/ }));
    expect(dialog.getByText("Propuesta del asistente")).toBeVisible();
    expect(writes).toEqual([]);
    const confirm = dialog.getByRole("button", { name: "Dar de baja" });
    await waitFor(() => expect(confirm).toBeEnabled());
    await user.click(confirm);
    await waitFor(() => expect(writes).toEqual([{ version: 7 }, {}]));
  });

  it("no deja confirmar una baja propuesta sobre una versión vieja y lo dice en la franja", async () => {
    const url = "/api/organization/assistant/proposals/retire-old";
    const proposal = { id: "retire-old", kind: "action", conversationId: "c-1", action: "assistants.remove", version: 1,
      state: "new", target: { id: support.id, label: support.name, version: 7 }, baseVersion: 7, values: [] };
    const writes: unknown[] = [];
    server.use(http.get(url, () => HttpResponse.json(proposal)),
      http.get(agents + "/" + support.id, () => HttpResponse.json({ ...support, version: 9 })),
      http.post(agents + "/" + support.id + "/deactivation", async ({ request }) => {
        writes.push(await request.json());
        return HttpResponse.json({ version: 10 });
      }));
    mountWhatsApp(me(), assistantsPath + "?proposal=retire-old");
    const dialog = within(await screen.findByRole("dialog", { name: /Dar de baja.*Delta Soporte/ }));
    expect(await dialog.findByText("Otra persona cambió esto mientras lo editabas.")).toBeVisible();
    expect(dialog.getByRole("button", { name: "Dar de baja" })).toBeDisabled();
    expect(writes).toEqual([]);
  });

  it("reactiva en un clic con la versión de su ficha", async () => {
    const retired = { ...support, id: "s-3", name: "Delta Obras", isActive: false };
    const writes: unknown[] = [];
    server.use(http.get(agents, () => HttpResponse.json(page([primary, retired]))),
      http.get(agents + "/" + retired.id, () => HttpResponse.json({ ...retired, version: 4 })),
      http.post(agents + "/" + retired.id + "/reactivation", async ({ request }) => {
        writes.push(await request.json());
        return HttpResponse.json({ version: 5 });
      }));
    const { user } = mountWhatsApp(me(), assistantsPath);
    (await screen.findByRole("button", { name: "Acciones de Delta Obras" })).focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("menuitem", { name: "Reactivar" }));
    await waitFor(() => expect(writes).toEqual([{ version: 4 }]));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("no reactiva si otra persona ya lo reactivó: lo avisa como un cambio ajeno y relee la lista", async () => {
    const retired = { ...support, id: "s-3", name: "Delta Obras", isActive: false };
    let lists = 0;
    const writes: unknown[] = [];
    server.use(http.get(agents, () => { lists++; return HttpResponse.json(page([primary, retired])); }),
      http.get(agents + "/" + retired.id, () => HttpResponse.json({ ...retired, isActive: true, version: 5 })),
      http.post(agents + "/" + retired.id + "/reactivation", async ({ request }) => {
        writes.push(await request.json());
        return HttpResponse.json({ version: 6 });
      }));
    const { user } = mountWhatsApp(me(), assistantsPath);
    (await screen.findByRole("button", { name: "Acciones de Delta Obras" })).focus();
    await user.keyboard("{Enter}");
    const before = lists;
    await user.click(await screen.findByRole("menuitem", { name: "Reactivar" }));
    expect(await screen.findByText("Otra persona cambió esto mientras lo editabas.")).toBeVisible();
    await waitFor(() => expect(lists).toBeGreaterThan(before));
    expect(writes).toEqual([]);
  });

  it("ante un 409 al reactivar, avisa con el texto del back y relee la lista", async () => {
    const retired = { ...support, id: "s-3", name: "Delta Obras", isActive: false };
    server.use(http.get(agents, () => HttpResponse.json(page([primary, retired]))),
      http.get(agents + "/" + retired.id, () => HttpResponse.json({ ...retired, version: 4 })),
      http.post(agents + "/" + retired.id + "/reactivation", () => HttpResponse.json(
        { code: "General.ConcurrencyConflict", detail: "Otra persona cambió este asistente." }, { status: 409 })));
    const { user } = mountWhatsApp(me(), assistantsPath);
    (await screen.findByRole("button", { name: "Acciones de Delta Obras" })).focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("menuitem", { name: "Reactivar" }));
    expect(await screen.findByText("Otra persona cambió este asistente.")).toBeVisible();
  });

  it("el alta dice «Creando…» mientras espera", async () => {
    server.use(http.post(agents, () => new Promise<never>(() => undefined)));
    mountWhatsApp(me(), assistantsPath);
    fireEvent.click(await screen.findByRole("button", { name: "Nuevo asistente" }));
    const form = within(await screen.findByRole("dialog", { name: "Nuevo asistente" }));
    fireEvent.change(form.getByRole("textbox", { name: "Nombre" }), { target: { value: "Delta Obras" } });
    fireEvent.click(form.getByRole("button", { name: "Crear asistente" }));
    expect(await form.findByText("Creando…")).toBeVisible();
    expect(form.queryByText("Guardando…")).not.toBeInTheDocument();
  });

  it("en teléfono pide el nombre y deja corregir un nombre repetido sin cerrar el alta", async () => {
    restorePhone = asPhone();
    let writes = 0;
    server.use(http.post(agents, () => {
      writes++;
      return HttpResponse.json({ code: "Assistant.Agent.NameDuplicate", errors: { name: ["Ya existe un asistente con ese nombre."] } }, { status: 400 });
    }));
    mountWhatsApp(me(), assistantsPath);
    fireEvent.click(await screen.findByRole("button", { name: "Nuevo asistente" }));
    const form = within(await screen.findByRole("dialog", { name: "Nuevo asistente" }));
    fireEvent.click(form.getByRole("button", { name: "Crear asistente" }));
    expect(await form.findByText("Escribí el nombre.")).toBeVisible();
    expect(writes).toBe(0);
    fireEvent.change(form.getByRole("textbox", { name: "Nombre" }), { target: { value: support.name } });
    fireEvent.click(form.getByRole("button", { name: "Crear asistente" }));
    expect(await form.findByText("Ya existe un asistente con ese nombre.")).toBeVisible();
    expect(writes).toBe(1);
  });

  it("si falla el servidor al reactivar un asistente, muestra el aviso en lugar de quedar en silencio", async () => {
    const retired = { ...support, id: "s-3", name: "Delta Obras", isActive: false };
    server.use(
      http.get(agents, () => HttpResponse.json(page([primary, retired]))),
      http.get(`${agents}/${retired.id}`, () => HttpResponse.json({ ...retired, version: 4 })),
      http.post(`${agents}/${retired.id}/reactivation`, () => HttpResponse.json({ status: 503, code: "General.Unexpected" }, { status: 503 })),
    );
    const { user } = mountWhatsApp(me(), assistantsPath);
    (await screen.findByRole("button", { name: "Acciones de Delta Obras" })).focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("menuitem", { name: "Reactivar" }));
    expect(await screen.findByText("Algo salió mal. Probá de nuevo en un rato.")).toBeVisible();
  });

  it("si al reactivar no se puede leer la ficha, avisa una sola vez y «Reintentar» termina de reactivarlo", async () => {
    const retired = { ...support, id: "s-3", name: "Delta Obras", isActive: false };
    let reads = 0;
    const writes: unknown[] = [];
    server.use(
      http.get(agents, () => HttpResponse.json(page([primary, retired]))),
      http.get(`${agents}/${retired.id}`, () => ++reads === 1 ? HttpResponse.error() : HttpResponse.json({ ...retired, version: 4 })),
      http.post(`${agents}/${retired.id}/reactivation`, async ({ request }) => {
        writes.push(await request.json());
        return HttpResponse.json({ version: 5 });
      }),
    );
    const { user } = mountWhatsApp(me(), assistantsPath);
    (await screen.findByRole("button", { name: "Acciones de Delta Obras" })).focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("menuitem", { name: "Reactivar" }));
    expect(await screen.findByText("No pudimos conectarnos. Revisá tu conexión.")).toBeVisible();
    expect(screen.getAllByText("No pudimos conectarnos. Revisá tu conexión.")).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: "Reintentar" }));
    await waitFor(() => expect(writes).toEqual([{ version: 4 }]));
  });
});
