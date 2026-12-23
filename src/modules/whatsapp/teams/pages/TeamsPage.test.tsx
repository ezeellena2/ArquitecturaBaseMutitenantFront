import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { server } from "@/test/mocks/server";
import { asPhone } from "@/test/utils/phone";
import type { WhatsAppTeamResponse } from "../../api/types";
import { mountWhatsApp, whatsappMember, whatsappOperator, whatsappOwner } from "../../test/support";
import { pickerName } from "@/test/picker";

const page = <T,>(items: T[]) => ({ items, page: 1, pageSize: 10, totalCount: items.length, totalPages: 1, hasPrevious: false, hasNext: false });
const sales: WhatsAppTeamResponse = { id: "team-1", name: "Ventas", inbox: "Customers", memberCount: 2, memberPreview: ["Lucía Fernández", "Carolina Vega"], notifyAfterMinutes: 10, version: 3 };
const orders: WhatsAppTeamResponse = { id: "team-2", name: "Carga de pedidos", inbox: "Internal", memberCount: 1, memberPreview: ["Martín Paz"], notifyAfterMinutes: null, version: 1 };
const members = page([{ id: "member-1", name: "Carolina Vega" }, { id: "member-2", name: "Paula Méndez" }]);

beforeAll(async () => { await import("./TeamsPage"); });
beforeEach(() => {
  server.use(
    http.get("/api/organization/whatsapp/untaken", () => HttpResponse.json({ customers: 0, internal: 0 })),
    http.get("/api/platform/whatsapp/untaken", () => HttpResponse.json({ untaken: 0 })),
    http.get("/api/organization/whatsapp/teams", () => HttpResponse.json(page([sales, orders]))),
    http.get("/api/organization/whatsapp/teams/member-options", () => HttpResponse.json(members)),
  );
});
afterEach(() => vi.unstubAllGlobals());

describe("Equipos de la organización", () => {
  it("en escritorio estrecho conserva las acciones y el orden en la lista", async () => {
    const media = window.matchMedia;
    vi.stubGlobal("matchMedia", (query: string) => query === "(max-width: 1279px)" ? { ...media(query), matches: true } : media(query));
    mountWhatsApp(whatsappOwner, "/org/whatsapp/equipos");
    const row = (await screen.findByRole("button", { name: "Ventas" })).closest("li");
    expect(row).toHaveTextContent("Clientes");
    expect(row).toHaveTextContent("A los 10 min");
    expect(within(row!).getByRole("button", { name: "Acciones de Ventas" })).toBeVisible();
    expect(screen.getByRole("button", { name: /^Ordenar por:/ })).toBeVisible();
  });

  it("H10 conserva bandeja y plazo, lee todas las personas desde el nombre y devuelve el foco", async () => {
    server.use(http.get("/api/organization/whatsapp/teams/team-1", () => HttpResponse.json({ ...sales, members: members.items })));
    const { user, container } = mountWhatsApp(whatsappOwner, "/org/whatsapp/equipos");
    expect(await screen.findByRole("heading", { name: "Equipos" })).toBeVisible();
    const identity = await screen.findByRole("button", { name: "Ventas" });
    expect(screen.getByText("2 equipos")).toBeVisible();
    expect(screen.getByText("Bandeja Clientes")).toBeVisible();
    expect(screen.getByText("A los 10 minutos")).toBeVisible();
    expect(screen.getByText("Sin aviso")).toBeVisible();
    expect(screen.queryByText(/Lucía Fernández/)).not.toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Bandeja" })).toBeVisible();
    expect(screen.queryByRole("columnheader", { name: "Cantidad" })).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
    identity.focus();
    await user.keyboard("{Enter}");
    const detail = await screen.findByRole("dialog", { name: "Detalle del equipo" });
    expect(await within(detail).findByText("Paula Méndez")).toBeVisible();
    expect(within(detail).getByText("Carolina Vega")).toBeVisible();
    expect(within(detail).getByText("2")).toBeVisible();
    expect(within(detail).queryByText("Guardar cambios")).not.toBeInTheDocument();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(identity).toHaveFocus());
  });

  it("sin «Administrar WhatsApp» no se abre, y con el módulo apagado no existe", async () => {
    const reads = vi.fn();
    server.use(http.get("/api/organization/whatsapp/teams", () => { reads(); return HttpResponse.json(page([])); }));
    const first = mountWhatsApp(whatsappMember("whatsapp.customers"), "/org/whatsapp/equipos");
    expect(await screen.findByText("No tenés permiso.")).toBeVisible();
    expect(screen.getByRole("heading", { level: 1, name: "Equipos" })).toBeVisible();
    first.unmount();
    mountWhatsApp({ ...whatsappOwner, features: [] }, "/org/whatsapp/equipos");
    expect(await screen.findByRole("heading", { name: "No encontramos esta página" })).toBeVisible();
    expect(reads).not.toHaveBeenCalled();
  });

  it("crea un equipo: el reintento manda la misma clave, el nombre repetido va en su campo y «No avisar» va como null", async () => {
    const bodies: unknown[] = [];
    const keys: (string | null)[] = [];
    server.use(http.post("/api/organization/whatsapp/teams", async ({ request }) => {
      bodies.push(await request.json());
      keys.push(request.headers.get("Idempotency-Key"));
      return keys.length === 1 ? HttpResponse.error()
        : HttpResponse.json({ code: "WhatsApp.Team.NameTaken", detail: "Ya hay un equipo con ese nombre." }, { status: 409 });
    }));
    const { user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/equipos");
    await user.click(await screen.findByRole("button", { name: "Crear equipo" }));
    const dialog = await screen.findByRole("dialog", { name: "Crear equipo" });
    await user.click(within(dialog).getByRole("button", { name: "Crear equipo" }));
    expect(await within(dialog).findByText("Escribí el nombre del equipo.")).toBeVisible();
    expect(within(dialog).getByText("Elegí al menos una persona.")).toBeVisible();
    expect(bodies).toHaveLength(0);

    await user.click(within(dialog).getByRole("textbox", { name: "Nombre" }));
    await user.paste("Ventas");
    await user.click(within(dialog).getByRole("button", { name: pickerName("Bandeja") })); await user.click(await screen.findByRole("option", { name: "Internos" }));
    await user.click(within(dialog).getByRole("button", { name: pickerName("Personas") }));
    await user.click(await screen.findByRole("option", { name: "Carolina Vega" }));
    await user.keyboard("{Escape}");
    await user.click(within(dialog).getByRole("button", { name: pickerName("Aviso por correo si nadie lo toma") }));
    await user.click(await screen.findByRole("option", { name: "No avisar" }));
    await user.click(within(dialog).getByRole("button", { name: "Crear equipo" }));
    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]).toEqual({ name: "Ventas", inbox: "Internal", memberIds: ["member-1"], notifyAfterMinutes: null });

    await user.click(within(dialog).getByRole("button", { name: "Crear equipo" }));
    expect(await within(dialog).findByText("Ya hay un equipo con ese nombre.")).toBeVisible();
    expect(within(dialog).getByRole("textbox", { name: "Nombre" })).toHaveAttribute("aria-invalid", "true");
    expect(keys[1]).toBe(keys[0]);
  });

  it("edita con la versión de su lectura, sin cambiar la bandeja", async () => {
    const puts: unknown[] = [];
    server.use(
      http.get("/api/organization/whatsapp/teams/team-1", () => HttpResponse.json({ ...sales, members: [{ id: "member-1", name: "Carolina Vega" }] })),
      http.put("/api/organization/whatsapp/teams/team-1", async ({ request }) => { puts.push(await request.json()); return HttpResponse.json({ ...sales, notifyAfterMinutes: 30, version: 4 }); }),
    );
    const { user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/equipos");
    (await screen.findByRole("button", { name: "Acciones de Ventas" })).focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("menuitem", { name: "Editar" }));
    const dialog = await screen.findByRole("dialog", { name: "Editar equipo" });
    expect(await within(dialog).findByRole("button", { name: pickerName("Personas") })).toHaveTextContent("Carolina Vega");
    expect(within(dialog).queryByRole("button", { name: pickerName("Bandeja") })).not.toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Guardar cambios" })).toBeDisabled();
    await user.click(within(dialog).getByRole("button", { name: pickerName("Aviso por correo si nadie lo toma") }));
    await user.click(await screen.findByRole("option", { name: "A los 30 minutos" }));
    await user.click(within(dialog).getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(puts).toEqual([{ name: "Ventas", memberIds: ["member-1"], notifyAfterMinutes: 30, version: 3 }]));
  });


  it("elige un asistente activo y reintenta la asignación con la versión del cambio de equipo ya guardado", async () => {
    const writes: { kind: string; body: unknown }[] = [];
    const main = { id: "principal", name: "Delta", isPrimary: true, isActive: true, teams: [], teamCount: 0 };
    const secondary = { id: "s-1", name: "Delta Ventas", isPrimary: false, isActive: true, teams: [{ id: "team-1", name: "Ventas" }], teamCount: 1 };
    const support = { id: "s-2", name: "Delta Soporte", isPrimary: false, isActive: true,
      teams: [{ id: "team-3", name: "Soporte" }], teamCount: 3 };
    const retired = { id: "d-1", name: "Delta Obras", isPrimary: false, isActive: false, teams: [], teamCount: 0 };
    const teamPath = "/api/organization/whatsapp/teams/team-1";
    let unavailable = false;
    server.use(
      http.get("/api/organization/whatsapp/unanswered-topics/filter-counts", () => HttpResponse.json({ pending: { topics: 0, questions: 0 } })),
      http.get("/api/organization/whatsapp/assistant/agents", () => HttpResponse.json(page([main,
        unavailable ? { ...secondary, isActive: false } : secondary, support, retired]))),
      http.get(teamPath, () => HttpResponse.json({ ...sales, members: [{ id: "member-1", name: "Carolina Vega" }] })),
      http.put(teamPath, async ({ request }) => {
        writes.push({ kind: "team", body: await request.json() });
        return HttpResponse.json({ ...sales, notifyAfterMinutes: 30, version: 4 });
      }),
      http.put(teamPath + "/assistant", async ({ request }) => {
        writes.push({ kind: "assistant", body: await request.json() });
        if (writes.length > 2) return HttpResponse.json({ version: 5 });
        unavailable = true;
        // La forma real: `FieldErrors.On(..., "assistantId")` en WhatsAppTeamService.
        return HttpResponse.json({ code: "WhatsApp.Team.AssistantUnavailable", detail: "La selección necesita revisión.",
          errors: { assistantId: ["Ese asistente está de baja. Elegí otro."] } }, { status: 400 });
      }),
    );
    const { user } = mountWhatsApp({ ...whatsappOwner, features: ["whatsapp", "assistant"] }, "/org/whatsapp/equipos");
    (await screen.findByRole("button", { name: "Acciones de Ventas" })).focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("menuitem", { name: "Editar" }));
    const dialog = within(await screen.findByRole("dialog", { name: "Editar equipo" }));
    const assistant = await dialog.findByRole("button", { name: pickerName("Asistente de este equipo") });
    expect(assistant).toHaveTextContent("Contesta el principal");
    await user.click(assistant);
    expect(await screen.findByRole("option", { name: "Delta Obras" })).toHaveAttribute("aria-disabled", "true");
    // WA-Equipo-Asistente: debajo de cada uno, dónde contesta; con más equipos que los que trae la fila, «+N».
    expect(screen.getByRole("option", { name: "Delta Ventas" })).toHaveTextContent("Contesta en Ventas");
    expect(screen.getByRole("option", { name: "Delta Soporte" })).toHaveTextContent("Contesta en Soporte +2");
    await user.click(screen.getByRole("option", { name: "Delta Ventas" }));
    await user.click(dialog.getByRole("button", { name: pickerName("Aviso por correo si nadie lo toma") }));
    await user.click(await screen.findByRole("option", { name: "A los 30 minutos" }));
    await user.click(dialog.getByRole("button", { name: "Guardar cambios" }));
    expect(await dialog.findByText("Ese asistente está de baja. Elegí otro.")).toBeVisible();
    expect(dialog.getByRole("button", { name: pickerName("Asistente de este equipo") })).toHaveAttribute("aria-invalid", "true");
    // El selector se relee: el que se dio de baja aparece apagado.
    await user.click(dialog.getByRole("button", { name: pickerName("Asistente de este equipo") }));
    await waitFor(() => expect(screen.getByRole("option", { name: "Delta Ventas" })).toHaveAttribute("aria-disabled", "true"));
    await user.click(screen.getByRole("option", { name: "Delta Soporte" }));
    await user.click(dialog.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(writes).toEqual([
      { kind: "team", body: { name: "Ventas", memberIds: ["member-1"], notifyAfterMinutes: 30, version: 3 } },
      { kind: "assistant", body: { assistantId: "s-1", version: 4 } },
      { kind: "assistant", body: { assistantId: "s-2", version: 4 } },
    ]));
  });

  it("avisa que el asistente del equipo está de baja aunque no esté en la primera página de opciones", async () => {
    const reads: string[] = [];
    const teamPath = "/api/organization/whatsapp/teams/team-1";
    const listed = Array.from({ length: 10 }, (_, index) => ({ id: `a-${index}`, name: `Asistente ${index}`, isPrimary: index === 0,
      isActive: true, teams: [], teamCount: 0 }));
    server.use(
      http.get("/api/organization/whatsapp/unanswered-topics/filter-counts", () => HttpResponse.json({ pending: { topics: 0, questions: 0 } })),
      http.get("/api/organization/whatsapp/assistant/agents", () => HttpResponse.json({ ...page(listed), totalCount: 30, totalPages: 3, hasNext: true })),
      http.get("/api/organization/whatsapp/assistant/agents/:id", ({ params }) => {
        reads.push(String(params.id));
        return HttpResponse.json({ id: "d-9", name: "Delta Archivo", isPrimary: false, isActive: false, cases: [], limits: {}, version: 2 });
      }),
      http.get(teamPath, () => HttpResponse.json({ ...sales, assistantId: "d-9", assistantName: "Delta Archivo",
        members: [{ id: "member-1", name: "Carolina Vega" }] })),
    );
    const { user } = mountWhatsApp({ ...whatsappOwner, features: ["whatsapp", "assistant"] }, "/org/whatsapp/equipos");
    (await screen.findByRole("button", { name: "Acciones de Ventas" })).focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("menuitem", { name: "Editar" }));
    const dialog = within(await screen.findByRole("dialog", { name: "Editar equipo" }));
    const picker = await dialog.findByRole("button", { name: pickerName("Asistente de este equipo") });
    expect(picker).toHaveTextContent("Delta Archivo");
    // El aviso va en la ayuda del campo (el «i» junto al nombre, como el tooltip del tablero) y la oye el lector.
    await waitFor(() => expect(picker).toHaveAccessibleDescription(expect.stringContaining(
      "Está de baja: mientras tanto contesta el principal. Si lo reactivás en Asistentes, vuelve a contestar en este equipo.")));
    expect(reads).toEqual(["d-9"]);
  });

  it.each([{ label: "vacío", teamMembers: [] }, { label: "con integrantes", teamMembers: members.items }])(
    "abre el equipo $label de la propuesta y guarda su asignación sólo al confirmar", async ({ teamMembers }) => {
    const teamId = "00000000-0000-4000-8000-000000002401";
    const assistantId = "00000000-0000-4000-8000-000000002402";
    const teamPath = `/api/organization/whatsapp/teams/${teamId}`;
    const proposalPath = "/api/organization/assistant/proposals/assign-ventas";
    const proposal = { id: "assign-ventas", kind: "action", action: "whatsappteams.assistant.edit", version: 1,
      state: "new", target: { id: teamId, label: "Ventas", version: 3 }, baseVersion: 3,
      values: [{ field: "assistantId", value: assistantId, label: "Delta Ventas" }] };
    const writes: unknown[] = [];
    server.use(http.get(proposalPath, () => HttpResponse.json(proposal)),
      http.get(teamPath, () => HttpResponse.json({ ...sales, id: teamId, members: teamMembers })),
      http.get("/api/organization/whatsapp/assistant/agents", () => HttpResponse.json(page([{ id: assistantId, name: "Delta Ventas",
        isPrimary: false, isActive: true, teams: [], teamCount: 0 }]))),
      http.get("/api/organization/whatsapp/unanswered-topics/filter-counts", () => HttpResponse.json({ pending: { topics: 0, questions: 0 } })),
      http.put(teamPath + "/assistant", async ({ request }) => {
        writes.push(await request.json());
        return HttpResponse.json({ version: 4 });
      }), http.post(proposalPath + "/applied", async ({ request }) => {
        writes.push(await request.json());
        return HttpResponse.json({ ...proposal, state: "applied" });
      }));
    const { user } = mountWhatsApp({ ...whatsappOwner, features: ["whatsapp", "assistant"] }, "/org/whatsapp/equipos?proposal=assign-ventas");
    const dialog = within(await screen.findByRole("dialog", { name: "Editar equipo" }));
    expect(dialog.getByText("Propuesta del asistente")).toBeVisible();
    expect(writes).toEqual([]);
    const confirm = await dialog.findByRole("button", { name: "Guardar cambios" });
    await waitFor(() => expect(confirm).toBeEnabled());
    await user.click(confirm);
    await waitFor(() => expect(writes).toEqual([{ assistantId, version: 3 }, { version: 4 }]));
  });

  // M-Filas-Base2 (M-WA-Equipos, 263): una tarjeta con la bandeja, el aviso y quiénes lo forman, cada dato con su nombre.
  it("en el teléfono muestra bandeja y aviso, busca por nombre y descarta un detalle ajeno", async () => {
    asPhone();
    server.use(http.get("/api/organization/whatsapp/teams/team-1", () => HttpResponse.json({ ...orders, members: members.items })));
    const { user, container, router } = mountWhatsApp(whatsappOwner, "/org/whatsapp/equipos");
    const identity = await screen.findByRole("button", { name: "Ventas" });
    const row = identity.closest("li")!;
    expect(row).toHaveTextContent("Clientes");
    expect(row).toHaveTextContent("A los 10 min");
    expect(row).not.toHaveTextContent("Lucía Fernández");
    expect(screen.getByRole("button", { name: "Crear equipo" })).toBeVisible();
    expect(await axe(container)).toHaveNoViolations();
    await user.type(screen.getByRole("searchbox"), "Ventas");
    await waitFor(() => expect(router.state.location.search).toContain("Ventas"));
    await user.click(identity);
    await screen.findByText("Este registro ya no está disponible.");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.queryByText("Paula Méndez")).not.toBeInTheDocument();
  });
});

describe("Equipos de Plataforma", () => {
  it.each([false, true])("identifica por correo al operador sin nombre y permite seleccionarlo con teclado (teléfono: %s)", async (phone) => {
    if (phone) asPhone();
    const bodies: unknown[] = [];
    const email = "gestor@example.test";
    server.use(
      http.get("/api/platform/whatsapp/teams", () => HttpResponse.json(page([]))),
      http.get("/api/platform/whatsapp/teams/member-options", () => HttpResponse.json(page([{ id: "operator-1", name: email }]))),
      http.post("/api/platform/whatsapp/teams", async ({ request }) => { bodies.push(await request.json()); return HttpResponse.json({ ...sales, inbox: null, memberPreview: [email] }, { status: 201 }); }),
    );
    const { user } = mountWhatsApp(whatsappOperator(), "/plataforma/whatsapp/equipos");
    await user.click(await screen.findByRole("button", { name: "Crear equipo" }));
    const dialog = await screen.findByRole("dialog", { name: "Crear equipo" });
    await user.click(within(dialog).getByRole("textbox", { name: "Nombre" }));
    await user.paste("Soporte");
    within(dialog).getByRole("button", { name: pickerName("Operadores") }).focus();
    await user.keyboard("{ArrowDown}");
    const option = await screen.findByRole("option", { name: email });
    expect(option).toHaveAccessibleName(email);
    expect(screen.queryByRole("option", { name: "" })).not.toBeInTheDocument();
    expect(await axe(screen.getByRole("listbox"))).toHaveNoViolations();
    // En el teléfono, varias se aplican con «Listo (N)»; en la compu, al marcar.
    if (phone) { await user.keyboard("{Enter}"); await user.click(screen.getByRole("button", { name: "Listo (1)" })); }
    else await user.keyboard("{Enter}{Escape}");
    expect(within(dialog).getByRole("button", { name: pickerName("Operadores") })).toHaveTextContent(email);
    expect(await axe(dialog)).toHaveNoViolations();
    await user.click(within(dialog).getByRole("button", { name: "Crear equipo" }));
    await waitFor(() => expect(bodies).toEqual([{ name: "Soporte", inbox: null, memberIds: ["operator-1"], notifyAfterMinutes: 10 }]));
  });

  it("son de operadores y se crean sin bandeja", async () => {
    const bodies: unknown[] = [];
    server.use(
      http.get("/api/platform/whatsapp/teams", () => HttpResponse.json(page([{ ...sales, name: "Soporte", inbox: null, memberPreview: ["Martín Sosa", "Laura Díaz"] }]))),
      http.get("/api/platform/whatsapp/teams/member-options", () => HttpResponse.json(page([{ id: "operator-1", name: "Martín Sosa" }]))),
      http.post("/api/platform/whatsapp/teams", async ({ request }) => { bodies.push(await request.json()); return HttpResponse.json({ ...sales, id: "team-9", name: "Cuentas", inbox: null }, { status: 201 }); }),
    );
    const { user, container } = mountWhatsApp(whatsappOperator(), "/plataforma/whatsapp/equipos");
    expect(await screen.findByText("Soporte")).toBeVisible();
    expect(screen.queryByRole("columnheader", { name: "Operadores" })).not.toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Cantidad" })).not.toBeInTheDocument();
    server.use(http.get("/api/platform/whatsapp/teams/team-1", () => HttpResponse.json({ ...sales, name: "Soporte", inbox: null, members: [{ id: "operator-1", name: "Martín Sosa" }] })));
    await user.click(screen.getByRole("button", { name: "Soporte" }));
    const detail = await screen.findByRole("dialog");
    expect(await within(detail).findByText("Martín Sosa")).toBeVisible();
    expect(within(detail).getByText("Operadores")).toBeVisible();
    expect(within(detail).queryByText("Bandeja")).not.toBeInTheDocument();
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "Acciones de Soporte" }));
    await user.click(await screen.findByRole("menuitem", { name: "Borrar" }));
    expect(await screen.findByText(/conversaciones se conservan/)).toBeVisible();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("columnheader", { name: "Bandeja" })).not.toBeInTheDocument();
    expect(screen.queryByText("Bandeja Clientes")).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    await user.click(screen.getByRole("button", { name: "Crear equipo" }));
    const dialog = await screen.findByRole("dialog", { name: "Crear equipo" });
    expect(within(dialog).queryByRole("button", { name: pickerName("Bandeja") })).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole("textbox", { name: "Nombre" }));
    await user.paste("Cuentas");
    await user.click(within(dialog).getByRole("button", { name: pickerName("Operadores") }));
    await user.click(await screen.findByRole("option", { name: "Martín Sosa" }));
    await user.keyboard("{Escape}");
    await user.click(within(dialog).getByRole("button", { name: "Crear equipo" }));
    await waitFor(() => expect(bodies).toEqual([{ name: "Cuentas", inbox: null, memberIds: ["operator-1"], notifyAfterMinutes: 10 }]));
  });
});
