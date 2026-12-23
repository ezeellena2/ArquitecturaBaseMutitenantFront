import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { server } from "@/test/mocks/server";
import { asPhone } from "@/test/utils/phone";
import type { WhatsAppTemplateResponse } from "../../api/types";
import { mountWhatsApp, whatsappMember, whatsappOperator, whatsappOwner } from "../../test/support";
import { pickerName } from "@/test/picker";

const page = <T,>(items: T[]) => ({ items, page: 1, pageSize: 10, totalCount: items.length, totalPages: 1, hasPrevious: false, hasNext: false });
const template = (values: Partial<WhatsAppTemplateResponse>): WhatsAppTemplateResponse => ({
  id: "template-1", name: "Pedido listo", category: "Utility", languages: [{ culture: "es-AR", category: "Utility" }], body: "Hola {{1}}", variables: [{ label: "nombre", example: "Ana" }], status: "Approved",
  isSystem: false, updatedAtUtc: "2026-09-20T15:00:00Z", version: 2, ...values,
});
const ready = template({});
const promo = template({ id: "template-2", name: "Promo semanal", category: "Marketing", status: "Rejected", rejectionReason: "El formato no cumple las reglas de Meta", updatedAtUtc: "2026-09-29T15:00:00Z" });
const news = template({ id: "template-3", name: "Novedades", category: "Marketing", status: "Pending" });

beforeAll(async () => { await import("./TemplatesPage"); });
beforeEach(() => {
  server.use(
    http.get("/api/organization/whatsapp/untaken", () => HttpResponse.json({ customers: 0, internal: 0 })),
    http.get("/api/platform/whatsapp/untaken", () => HttpResponse.json({ untaken: 0 })),
    http.get("/api/organization/whatsapp/templates", () => HttpResponse.json({ templates: page([ready, news, promo]), approved: 1 })),
  );
});
afterEach(() => vi.unstubAllGlobals());

async function openActions(user: ReturnType<typeof mountWhatsApp>["user"], name: string) {
  (await screen.findByRole("button", { name: `Acciones de ${name}` })).focus();
  await user.keyboard("{Enter}");
}

describe("Plantillas de la organización", () => {
  it("en escritorio estrecho conserva las acciones y el orden en la lista", async () => {
    const media = window.matchMedia;
    vi.stubGlobal("matchMedia", (query: string) => query === "(max-width: 1279px)" ? { ...media(query), matches: true } : media(query));
    mountWhatsApp(whatsappOwner, "/org/whatsapp/plantillas");
    const row = (await screen.findByRole("button", { name: "Pedido listo" })).closest("li");
    expect(row).toHaveTextContent("Español (Argentina)");
    expect(within(row!).getByRole("button", { name: "Acciones de Pedido listo" })).toBeVisible();
    expect(screen.getByRole("button", { name: /^Ordenar por:/ })).toBeVisible();
  });

  it("lista el estado en Meta con el resumen del back, y el motivo del rechazo va detrás del ⓘ", async () => {
    const { user, container } = mountWhatsApp(whatsappOwner, "/org/whatsapp/plantillas");
    expect(await screen.findByText("Pedido listo")).toBeVisible();
    expect(screen.getByText("3 plantillas · 1 aprobada")).toBeVisible();
    expect(screen.getByText("En revisión")).toBeVisible();
    expect(screen.getAllByText("Español (Argentina)")).toHaveLength(3);
    expect(screen.queryByText("El formato no cumple las reglas de Meta")).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    await user.click(screen.getByRole("button", { name: "Por qué la rechazó Meta" }));
    const notice = await screen.findByRole("dialog", { name: "Meta rechazó «Promo semanal»" });
    expect(within(notice).getByText("El formato no cumple las reglas de Meta")).toBeVisible();
    expect(within(notice).getByText("Revisada el 29/09/2026")).toBeVisible();
    expect(within(notice).getByText("Duplicala y corregí el texto")).toBeVisible();
  });

  it("una aprobada no se edita: «Duplicar» abre «Nueva plantilla» con sus datos y crea otra", async () => {
    const bodies: unknown[] = [];
    const keys: (string | null)[] = [];
    server.use(http.post("/api/organization/whatsapp/templates", async ({ request }) => {
      bodies.push(await request.json());
      keys.push(request.headers.get("Idempotency-Key"));
      return HttpResponse.json(template({ id: "template-9", name: "Pedido listo_2", status: "Pending" }), { status: 201 });
    }));
    const { user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/plantillas");
    await openActions(user, "Pedido listo");
    const menu = await screen.findByRole("menu");
    expect(within(menu).queryByRole("menuitem", { name: /Editar/ })).not.toBeInTheDocument();
    await user.click(within(menu).getByRole("menuitem", { name: "Duplicar" }));
    const dialog = await screen.findByRole("dialog", { name: "Nueva plantilla" });
    // El nombre propuesto lleva «_2»; si ya terminara en «_N», el número siguiente.
    expect(within(dialog).getByRole("textbox", { name: "Nombre" })).toHaveValue("Pedido listo_2");
    expect(within(dialog).getByRole("textbox", { name: "Texto" })).toHaveValue("Hola {{1}}");
    // CC23: cada dato llega con su nombre y su ejemplo, el mismo par del alta.
    expect(within(dialog).getByRole("textbox", { name: "Dato 1" })).toHaveValue("nombre");
    expect(within(dialog).getByRole("textbox", { name: "Ejemplo del dato 1" })).toHaveValue("Ana");
    await user.click(within(dialog).getByRole("button", { name: "Mandar a Meta" }));
    await waitFor(() => expect(bodies).toEqual([{ name: "Pedido listo_2", category: "Utility", language: "es-AR", body: "Hola {{1}}", variables: [{ label: "nombre", example: "Ana" }] }]));
    expect(keys[0]).toMatch(/^[0-9a-f-]{36}$/i);
    expect(await screen.findByText("Mandamos «Pedido listo_2» a Meta para que la revise.")).toBeVisible();

    // Una en revisión no se duplica: solo se borra.
    await openActions(user, "Novedades");
    const pending = await screen.findByRole("menu");
    expect(within(pending).queryByRole("menuitem", { name: "Duplicar" })).not.toBeInTheDocument();
    expect(within(pending).getByRole("menuitem", { name: "Borrar" })).toBeVisible();
  });

  it("vista previa de Marketing anticipa la baja solo para ese tipo", async () => {
    const { user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/plantillas");
    await user.click(await screen.findByRole("button", { name: "Nueva plantilla" }));
    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByRole("textbox", { name: "Texto" }), "Novedades");
    const preview = within(dialog).getByRole("region", { name: "Así llega" });
    expect(preview).not.toHaveTextContent("No recibir más");
    await user.click(within(dialog).getByRole("button", { name: pickerName("Tipo") }));
    await user.click(await screen.findByRole("option", { name: "Marketing" }));
    expect(preview).toHaveTextContent("No recibir más");
  });

  it("«Nueva plantilla» numera los datos como Meta y, si Meta no la recibe, lo dice con su texto", async () => {
    const bodies: unknown[] = [];
    server.use(http.post("/api/organization/whatsapp/templates", async ({ request }) => {
      bodies.push(await request.json());
      return HttpResponse.json({ code: "WhatsApp.Number.MetaRejected", detail: "Meta no aceptó la plantilla (código 100)." }, { status: 503 });
    }));
    const { user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/plantillas");
    await user.click(await screen.findByRole("button", { name: "Nueva plantilla" }));
    const dialog = await screen.findByRole("dialog", { name: "Nueva plantilla" });
    await user.click(within(dialog).getByRole("textbox", { name: "Nombre" }));
    await user.paste("Pedido listo");
    await user.click(within(dialog).getByRole("button", { name: pickerName("Tipo") })); await user.click(await screen.findByRole("option", { name: "Marketing" }));
    await user.click(within(dialog).getByRole("textbox", { name: "Texto" }));
    await user.paste("Hola ");
    await user.click(within(dialog).getByRole("button", { name: "Nombre del contacto" }));
    expect(within(dialog).getByRole("textbox", { name: "Texto" })).toHaveValue("Hola {{1}}");
    expect(within(dialog).getByRole("textbox", { name: "Dato 1" })).toHaveValue("nombre");
    await user.click(within(dialog).getByRole("button", { name: "Mandar a Meta" }));
    expect(await within(dialog).findByText("Escribí un ejemplo: Meta lo pide para revisarla.")).toBeVisible();
    expect(bodies).toHaveLength(0);

    await user.click(within(dialog).getByRole("textbox", { name: "Ejemplo del dato 1" }));
    await user.paste("Ana");
    await user.click(within(dialog).getByRole("button", { name: "Mandar a Meta" }));
    expect(await within(dialog).findByText("Meta no aceptó la plantilla (código 100).")).toBeVisible();
    expect(bodies).toEqual([{ name: "Pedido listo", category: "Marketing", language: "es-AR", body: "Hola {{1}}", variables: [{ label: "nombre", example: "Ana" }] }]);
    expect(screen.queryByText("Algo salió mal. Probá de nuevo en un rato.")).not.toBeInTheDocument();
  });

  it("mantiene el documento al duplicar y cambia la clave de envío al cambiar el encabezado", async () => {
    const body = "Aprobaron {{1}}. Te mandamos el comprobante.";
    const document = template({
      name: "Comprobante",
      headerFormat: "Document",
      body,
      variables: [{ label: "respuesta", example: "VIS-000130" }],
    });
    const requests: { key: string | null; headerFormat?: string | null }[] = [];
    server.use(
      http.get("/api/organization/whatsapp/templates", () => HttpResponse.json({ templates: page([document]), approved: 1 })),
      http.post("/api/organization/whatsapp/templates", async ({ request }) => {
        const input = await request.json() as { headerFormat?: string | null };
        requests.push({ ...input, key: request.headers.get("Idempotency-Key") });
        return HttpResponse.json({ code: "WhatsApp.Number.MetaRejected", detail: "Meta no aceptó la plantilla." }, { status: 503 });
      }),
    );
    const { user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/plantillas");
    await openActions(user, "Comprobante");
    await user.click(await screen.findByRole("menuitem", { name: "Duplicar" }));
    const dialog = await screen.findByRole("dialog", { name: "Nueva plantilla" });
    const heading = within(dialog).getByRole("button", { name: pickerName("Encabezado") });
    expect(heading).toHaveTextContent("Documento (el PDF)");
    const preview = within(dialog).getByRole("region", { name: "Así llega" });
    const pdf = within(preview).getByText("VIS-000130.pdf");
    const message = within(preview).getByText("Aprobaron VIS-000130. Te mandamos el comprobante.");
    expect(pdf.compareDocumentPosition(message) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    const submit = within(dialog).getByRole("button", { name: "Mandar a Meta" });
    await user.click(submit);
    await within(dialog).findByText("Meta no aceptó la plantilla.");
    await user.click(submit);
    await waitFor(() => expect(requests).toHaveLength(2));
    expect(requests[0]).toMatchObject({ headerFormat: "Document", key: expect.any(String) });
    expect(requests[1]?.key).toBe(requests[0]?.key);

    await user.click(heading);
    await user.click(await screen.findByRole("option", { name: "Sin encabezado" }));
    expect(preview).not.toHaveTextContent(".pdf");
    await user.click(submit);
    await waitFor(() => expect(requests).toHaveLength(3));
    expect(requests[2]?.headerFormat).toBeUndefined();
    expect(requests[2]?.key).not.toBe(requests[0]?.key);
  });

  // 211: con los 10 datos que admite una plantilla, los dos botones que suman uno quedan apagados y dicen por qué.
  it("con el máximo de datos, «Nombre del contacto» y «Otro dato» se apagan con su motivo", async () => {
    const { user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/plantillas");
    await user.click(await screen.findByRole("button", { name: "Nueva plantilla" }));
    const dialog = await screen.findByRole("dialog", { name: "Nueva plantilla" });
    await user.click(within(dialog).getByRole("textbox", { name: "Texto" }));
    await user.paste(Array.from({ length: 10 }, (_, index) => `{{${index + 1}}}`).join(" "));
    for (const name of ["Nombre del contacto", "Otro dato"]) {
      const add = within(dialog).getByRole("button", { name });
      expect(add).toHaveAttribute("aria-disabled", "true");
      expect(add).toHaveAccessibleDescription("La plantilla ya tiene 10 datos, el máximo.");
      await user.click(add);
    }
    expect(within(dialog).getByRole("textbox", { name: "Texto" })).toHaveValue(Array.from({ length: 10 }, (_, index) => `{{${index + 1}}}`).join(" "));
  });

  // CC27: sin un número conectado, el alta responde 409 con su texto, que va en la franja del diálogo como los demás.
  it("sin número conectado, el 409 NumberRequired queda en la franja del diálogo", async () => {
    server.use(http.post("/api/organization/whatsapp/templates", () => HttpResponse.json(
      { status: 409, code: "WhatsApp.Template.NumberRequired", detail: "Conectá un número de WhatsApp antes de crear una plantilla." }, { status: 409 })));
    const { user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/plantillas");
    await user.click(await screen.findByRole("button", { name: "Nueva plantilla" }));
    const dialog = await screen.findByRole("dialog", { name: "Nueva plantilla" });
    await user.click(within(dialog).getByRole("textbox", { name: "Nombre" }));
    await user.paste("Pedido listo");
    await user.click(within(dialog).getByRole("textbox", { name: "Texto" }));
    await user.paste("Tu pedido está listo");
    await user.click(within(dialog).getByRole("button", { name: "Mandar a Meta" }));
    expect(await within(dialog).findByText("Conectá un número de WhatsApp antes de crear una plantilla.")).toBeVisible();
  });

  it("sin «Administrar WhatsApp» no se abre", async () => {
    mountWhatsApp(whatsappMember("whatsapp.broadcasts"), "/org/whatsapp/plantillas");
    expect(await screen.findByText("No tenés permiso.")).toBeVisible();
    expect(screen.getByRole("heading", { level: 1, name: "Plantillas" })).toBeVisible();
  });

  it("H11 conserva idioma y estado en el teléfono y relee el tipo, el texto y la fecha en el detalle", async () => {
    asPhone();
    const { user, container } = mountWhatsApp(whatsappOwner, "/org/whatsapp/plantillas");
    const identity = await screen.findByRole("button", { name: "Pedido listo" });
    const row = identity.closest("li")!;
    expect(row).toHaveTextContent("Aprobada");
    expect(row).toHaveTextContent("Español (Argentina)");
    expect(row).not.toHaveTextContent("Utilidad");
    expect(screen.getByRole("button", { name: "Nueva plantilla" })).toBeVisible();
    expect(await axe(container)).toHaveNoViolations();
    server.use(http.get("/api/organization/whatsapp/templates/template-1", () => HttpResponse.json(
      template({ body: "Nuevo texto", updatedAtUtc: "2026-09-28T15:00:00Z" }),
    )));
    await user.click(identity);
    const detail = await screen.findByRole("dialog", { name: "Detalle de la plantilla" });
    expect(await within(detail).findByText("Nuevo texto")).toBeVisible();
    expect(within(detail).getByText("Utilidad")).toBeVisible();
    expect(within(detail).getByText("28/09/2026")).toBeVisible();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(identity).toHaveFocus());
  });

  it("no ofrece duplicar una plantilla cuando la relectura ya la devuelve en revisión", async () => {
    const { user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/plantillas");
    const identity = await screen.findByRole("button", { name: "Pedido listo" });
    const pending = template({ status: "Pending", version: 3 });
    server.use(
      http.get("/api/organization/whatsapp/templates/template-1", () => HttpResponse.json(pending)),
      http.get("/api/organization/whatsapp/templates", () => HttpResponse.json({ templates: page([pending, news, promo]), approved: 0 })),
    );
    await user.click(identity);
    const detail = await screen.findByRole("dialog");
    expect(await within(detail).findByText("En revisión")).toBeVisible();
    await user.keyboard("{Escape}");
    expect(await screen.findByText("3 plantillas · 0 aprobadas")).toBeVisible();
    await openActions(user, "Pedido listo");
    const menu = await screen.findByRole("menu");
    expect(within(menu).queryByRole("menuitem", { name: "Duplicar" })).not.toBeInTheDocument();
    expect(within(menu).getByRole("menuitem", { name: "Borrar" })).toBeVisible();
  });

  it("explica por qué una plantilla en revisión no se duplica", async () => {
    const { user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/plantillas");
    server.use(http.get("/api/organization/whatsapp/templates/template-3", () => HttpResponse.json(news)));
    await user.click(await screen.findByRole("button", { name: "Novedades" }));
    const detail = await screen.findByRole("dialog");
    expect(await within(detail).findByText(/Mientras Meta la revisa/)).toBeVisible();
    expect(within(detail).queryByRole("button", { name: "Duplicar" })).not.toBeInTheDocument();
  });
});

describe("Plantillas de Plataforma", () => {
  const consultation = template({ id: "p-1", name: "Seguimos tu consulta" });
  const invitation = template({ id: "s-1", name: "invitacion_organizacion", title: "Invitación a una organización", category: "Marketing",
    languages: [{ culture: "es-AR", category: "Marketing" }, { culture: "en-US", category: "Utility" }], isSystem: true });
  const code = template({ id: "s-2", name: "codigo_ingreso", title: "Código de ingreso", category: "Authentication",
    languages: [{ culture: "es-AR", category: "Authentication" }, { culture: "en-US", category: "Authentication" }], isSystem: true });

  it("vista previa de Plataforma solo admite Utilidad, incluso al duplicar una reclasificada", async () => {
    const bodies: unknown[] = [];
    server.use(
      http.get("/api/platform/whatsapp/templates", () => HttpResponse.json({ templates: page([{ ...consultation, category: "Marketing" }]), approved: 1 })),
      http.post("/api/platform/whatsapp/templates", async ({ request }) => { bodies.push(await request.json()); return HttpResponse.json(consultation); }),
    );
    const { user } = mountWhatsApp(whatsappOperator(), "/plataforma/whatsapp/plantillas");
    await openActions(user, consultation.name);
    await user.click(await screen.findByRole("menuitem", { name: "Duplicar" }));
    const dialog = await screen.findByRole("dialog", { name: "Nueva plantilla" });
    expect(within(dialog).queryByRole("button", { name: pickerName("Tipo") })).not.toBeInTheDocument();
    expect(within(dialog).getByText("Utilidad")).toBeVisible();
    const preview = within(dialog).getByRole("region", { name: "Así llega" });
    expect(preview).toHaveTextContent("Hola Ana");
    expect(preview).not.toHaveTextContent("No recibir más");
    await user.click(within(dialog).getByRole("button", { name: "Mandar a Meta" }));
    await waitFor(() => expect(bodies).toEqual([expect.objectContaining({ category: "Utility", body: "Hola {{1}}" })]));
  });

  it("«Para consultas | Del sistema» va en la URL, y las del sistema son de solo lectura con la categoría del back", async () => {
    const groups: (string | null)[] = [];
    server.use(http.get("/api/platform/whatsapp/templates", ({ request }) => {
      const group = new URL(request.url).searchParams.get("group");
      groups.push(group);
      return HttpResponse.json({ templates: page(group === "System" ? [invitation, code] : [consultation]), approved: 3, consultations: 1, system: 2 });
    }));
    const { user, router, container } = mountWhatsApp(whatsappOperator(), "/plataforma/whatsapp/plantillas");
    expect(await screen.findByText("Seguimos tu consulta")).toBeVisible();
    // 262: el grupo es un filtro con su botón, sin cantidades.
    const view = screen.getByRole("button", { name: "Para consultas" });
    expect(view).toHaveAttribute("aria-haspopup", "listbox");
    expect(screen.getByText("3 plantillas · 3 aprobadas")).toBeVisible();
    expect(screen.getByRole("button", { name: "Acciones de Seguimos tu consulta" })).toBeVisible();
    expect(await axe(container)).toHaveNoViolations();

    await user.click(view);
    expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual(["Para consultas", "Del sistema"]);
    await user.click(screen.getByRole("option", { name: "Del sistema" }));
    expect(await screen.findByText("Invitación a una organización")).toBeVisible();
    expect(router.state.location.search).toBe("?grupo=sistema");
    expect(groups).toEqual(["Consultations", "System"]);
    const row = screen.getByText("Invitación a una organización").closest("tr");
    expect(row).not.toBeNull();
    // Tablero Plat-WA-Plantillas (base de la 12): un dato por celda; los idiomas en su columna, sin el nombre técnico.
    expect(row).toHaveTextContent("Español (Argentina), Inglés (Estados Unidos)");
    expect(row).not.toHaveTextContent("invitacion_organizacion");
    expect(within(row as HTMLElement).getByText("Marketing")).toBeVisible();
    const login = screen.getByText("Código de ingreso").closest("tr") as HTMLElement;
    expect(within(login).queryByText(/ en /)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Acciones de Invitación a una organización" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Nueva plantilla" })).not.toBeInTheDocument();
    server.use(http.get("/api/platform/whatsapp/templates/s-1", () => HttpResponse.json(invitation)));
    await user.click(screen.getByRole("button", { name: "Invitación a una organización" }));
    const detail = await screen.findByRole("dialog");
    expect(await within(detail).findByText("Marketing")).toBeVisible();
    expect(within(detail).getByText(/Utilidad en Inglés/)).toBeVisible();
    expect(within(detail).getByText(/solo lectura/i)).toBeVisible();
    expect(within(detail).queryByRole("button", { name: /Duplicar|Borrar/ })).not.toBeInTheDocument();
    expect(groups).toEqual(["Consultations", "System"]);
    await user.keyboard("{Escape}");
    expect(router.state.location.search).toBe("?grupo=sistema");
  });
});
