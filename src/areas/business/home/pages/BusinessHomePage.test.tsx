import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import type { AssistantProposalResponse, HomeResponse } from "@/shared/api/types";
import { changeCulture, configureI18n } from "@/shared/i18n";
import { visualOwner } from "@/test/mocks/currentUsers";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { server } from "@/test/mocks/server";
import { emulatedScreen } from "@/test/utils/printMedia";
import { renderRouteWithProviders } from "@/test/utils/renderWithProviders";

// Datos del tablero Inicio-Org (lienzo v77), con «hoy» el 03/10/2026.
const organization: NonNullable<HomeResponse["organization"]> = {
  users: { total: 11 }, roles: { total: 7 }, companies: { total: 3 }, publicPage: { state: "Published" },
  settings: { domain: "delta.ejemplo.com" }, audit: { lastChangeAtUtc: "2026-10-03T13:42:00Z" },
};
const pending: HomeResponse["pending"] = [
  { area: "users", kind: "invitationExpired", subject: "carla.bianchi@delta.ejemplo.com", urgent: false,
    sinceUtc: "2026-09-25T15:00:00Z", dueAtUtc: null, targetId: "member-carla" },
  { area: "users", kind: "deletionRequested", subject: "Diego Ríos", urgent: false,
    sinceUtc: "2026-09-27T15:00:00Z", dueAtUtc: "2026-10-27T15:00:00Z", targetId: "member-diego" },
  { area: "settings", kind: "domainUnverified", subject: "delta.ejemplo.com", urgent: false,
    sinceUtc: "2026-10-01T15:00:00Z", dueAtUtc: null, targetId: "domain-1" },
  // Un módulo que el front todavía no conoce no muestra una fila sin texto.
  { area: "whatsapp", kind: "paymentMissing", subject: "+54 9 351 555-0200", urgent: true,
    sinceUtc: "2026-10-02T15:00:00Z", dueAtUtc: null, targetId: null },
];

function serveHome(body: HomeResponse) {
  server.use(http.get("/api/home", () => HttpResponse.json(body)));
}

function phone(on: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: on && query === "(max-width: 767px)", media: query,
    addEventListener: () => {}, removeEventListener: () => {},
  }));
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-10-03T18:00:00Z"));
  await configureI18n(referenceDataFixture().cultures);
  await changeCulture("es-AR");
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("BusinessHomePage", () => {
  it("D41: Ver menú abre Administración una sola vez y al cerrar vuelve al botón", async () => {
    const user = userEvent.setup();
    serveHome({ organization, companies: [], pending: [] });
    renderRouteWithProviders("/org", { as: "visual-owner" });
    const menu = await screen.findByRole("button", { name: "Ver menú" });
    await user.click(menu);
    const panel = screen.getByRole("navigation", { name: "Administración" });
    const close = within(panel).getByRole("button", { name: "Cerrar Administración" });
    expect(close).toHaveFocus();
    expect(within(panel).getByRole("link", { name: "Empresas" })).toHaveAttribute("href", "/org/empresas");
    await user.click(menu);
    expect(close).toHaveFocus();
    await user.click(close);
    expect(panel).not.toBeInTheDocument();
    expect(menu).toHaveFocus();
  });
  it("D41: sin Administración no ofrece abrir un panel vacío", async () => {
    serveHome({ organization: {}, companies: [], pending: [] });
    renderRouteWithProviders("/org", { as: "business-no-permissions" });
    await screen.findByRole("region", { name: "Para resolver" });
    expect(screen.queryByRole("button", { name: "Ver menú" })).not.toBeInTheDocument();
  });
  it("D41: el menú del teléfono abre Más y permite volver sin repetir el saludo", async () => {
    phone(true);
    const user = userEvent.setup();
    serveHome({ organization, companies: [], pending: [] });
    renderRouteWithProviders("/org", { as: "visual-owner" });
    const menu = await screen.findByRole("link", { name: "Ver menú" });
    expect(menu).toHaveAttribute("href", "/mas");
    await user.click(menu);
    expect(await screen.findByRole("heading", { name: "Más" })).toBeVisible();
    await user.click(screen.getByRole("link", { name: "Inicio" }));
    expect(await screen.findByText("Buen día, Lucía")).toBeVisible();
  });

  it.each([false, true])("D41: revisa el dominio antes de abrir la configuración filtrada, teléfono %s", async (mobile) => {
    phone(mobile);
    const user = userEvent.setup();
    let reads = 0;
    server.use(http.get("/api/home", () => {
      reads++;
      return HttpResponse.json({ organization, companies: [], pending: [pending[2]] });
    }));
    renderRouteWithProviders("/org", { as: "visual-owner" });
    const region = await screen.findByRole("region", { name: "Para resolver" });
    const detail = await within(region).findByRole("button", { name: "delta.ejemplo.com" });
    await user.click(detail);
    const dialog = await screen.findByRole("dialog", { name: "Pendiente" });
    expect(await within(dialog).findByText("delta.ejemplo.com")).toBeVisible();
    expect(reads).toBe(2);
    expect(within(dialog).getByText("Configuración")).toBeVisible();
    expect(within(dialog).getByRole("link", { name: "Verificar" })).toHaveAttribute("href", "/org/configuracion?domainStatus=Pending");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(detail).toHaveFocus());
  });
  it("D41: al perder el pendiente entre lecturas no expone el nuevo ocupante de la fila", async () => {
    const user = userEvent.setup();
    serveHome({ organization, companies: [], pending: [pending[2]!] });
    renderRouteWithProviders("/org", { as: "visual-owner" });
    const region = await screen.findByRole("region", { name: "Para resolver" });
    const detail = within(region).getByRole("button", { name: "delta.ejemplo.com" });
    vi.setSystemTime(new Date("2026-10-03T18:01:00Z"));
    serveHome({ organization, companies: [], pending: [{ ...pending[2]!, targetId: "otro", subject: "otro.example" }] });
    await user.click(detail);
    expect(await within(region).findByText("otro.example")).toBeVisible();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await waitFor(() => expect(within(region).getByRole("button", { name: "otro.example" })).toHaveFocus());
  });
  it.each([true, false])("D41: la urgencia de una página es explícita y no se deduce del texto, teléfono %s", async (mobile) => {
    phone(mobile);
    serveHome({ organization, companies: [], pending: [
      { area: "publicPage", kind: "publicPageBlocked", urgent: true },
      { area: "publicPage", kind: "publicPageDraft", urgent: false },
    ] });
    renderRouteWithProviders("/org", { as: "visual-owner" });
    if (!mobile) {
      const user = userEvent.setup();
      await user.click(await screen.findByRole("button", { name: "Ver menú" }));
      expect(screen.getByRole("navigation", { name: "Administración" })).toBeVisible();
    }
    const region = await screen.findByRole("region", { name: "Para resolver" });
    expect(within(region).getByText("Urgente").closest(mobile ? "li" : "tr")).toHaveTextContent("Despublicada por la plataforma");
    const state = within(region).getByText("Borrador");
    const draft = state.closest(mobile ? "li" : "tr")!;
    expect(state).toBeVisible();
    expect(draft).not.toHaveTextContent("Urgente");
    const action = within(draft).getByRole("link", { name: "Ver" });
    expect(action).toBeVisible();
    expect(action).toHaveAttribute("href", "/org/pagina");
    if (!mobile) {
      const headers = within(region).getAllByRole("columnheader");
      const cells = within(draft).getAllByRole("cell");
      expect(headers[1]).toHaveTextContent("Estado");
      expect(cells[1]).toContainElement(state);
      expect(cells[1]).toHaveClass("w-32");
      expect(headers.at(-1)).toHaveTextContent("Acción");
      expect(cells.at(-1)).toContainElement(action);
    }
  });
  it("al cambiar de acceso cancela la lectura tardía y retira grupos de la sesión anterior", async () => {
    let receivedSignal: AbortSignal | undefined;
    let release!: () => void;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    server.use(http.get("/api/home", async ({ request }) => {
      receivedSignal = request.signal; await gate;
      return HttpResponse.json({ organization, companies: [], pending: [pending[0]!] });
    }));
    const app = renderRouteWithProviders("/org", { as: "visual-owner" });
    await waitFor(() => expect(receivedSignal).toBeDefined());
    act(() => { app.queryClient.clear(); });
    expect(receivedSignal?.aborted).toBe(true);
    await act(async () => { release(); await gate; });
    expect(screen.queryByText("carla.bianchi@delta.ejemplo.com")).not.toBeInTheDocument();
    expect(app.queryClient.getQueryCache().findAll({ queryKey: ["organization-home"] }).some((query) => query.state.data !== undefined)).toBe(false);
  });
  it("legacy null conserva el total y acota cada tipo a diez filas", async () => {
    const items = Array.from({ length: 1000 }, (_, index) => ({ ...pending[0]!, subject: `Legacy ${index}` }));
    serveHome({ organization, companies: [], pending: items, pendingGroups: null });
    renderRouteWithProviders("/org", { as: "visual-owner" });
    const block = await screen.findByRole("region", { name: "Para resolver" });
    expect(within(block).getAllByText("1.000")).toHaveLength(2);
    expect(within(block).getAllByText(/^Legacy \d+$/)).toHaveLength(10);
    expect(within(block).getByRole("link", { name: "Ver todos" })).toHaveAttribute("href", "/org/usuarios?state=Expired");
  });
  it("el miembro en teléfono mantiene grupos por empresa con sus totales y enlaces filtrados", async () => {
    phone(true);
    const companies = [{ companyId: "company-a", name: "Empresa A", roles: ["Administrador"], memberCount: 3 },
      { companyId: "company-b", name: "Empresa B", roles: ["Administrador"], memberCount: 2 }];
    serveHome({ organization: null, companies, pending: [], pendingGroups: companies.map((company) => ({
      area: "users", kind: "invitationExpired", companyId: company.companyId, companyName: company.name, totalCount: 1000,
      items: Array.from({ length: 10 }, (_, index) => ({ ...pending[0]!, subject: `${company.name} invitación ${index}` })),
    })) });
    renderRouteWithProviders("/org", { as: "visual-error-org" });
    const block = await screen.findByRole("region", { name: "Para resolver" });
    expect(within(block).getByText("2.000")).toBeVisible();
    expect(within(block).getAllByText("1.000")).toHaveLength(2);
    expect(within(block).getAllByText("Invitaciones vencidas")).toHaveLength(2);
    expect(within(block).getAllByRole("link", { name: "Ver todos" }).map((link) => link.getAttribute("href")))
      .toEqual(["/org/empresas/company-a?state=Expired", "/org/empresas/company-b?state=Expired"]);
    expect(within(block).getAllByRole("listitem")).toHaveLength(20);
    expect(within(block).getAllByRole("link", { name: "Reenviar" })[0]).toHaveAttribute("href", "/org/empresas/company-a");
    expect(within(block).getAllByRole("listitem")[0]).not.toHaveTextContent("· Empresa A");
  });
  it.each([false, true])("total real y diez filas por grupo con mil pendientes, teléfono %s", async (onPhone) => {
    phone(onPhone);
    const items = Array.from({ length: 10 }, (_, index) => ({ ...pending[0]!, subject: `Invitada ${index}`, targetId: `member-${index}` }));
    serveHome({ organization, companies: [], pending: [], pendingGroups: [
      { area: "users", kind: "invitationExpired", totalCount: 1000, items },
      { area: "users", kind: "deletionRequested", totalCount: 10, items: Array.from({ length: 10 }, (_, index) => ({ ...pending[1]!, subject: `Baja ${index}` })) },
      { area: "unknown", kind: "unknown", totalCount: 999, items: [{ ...pending[0]!, kind: "unknown", subject: "No mostrar" }] },
    ] });
    renderRouteWithProviders("/org", { as: "visual-owner" });
    const block = await screen.findByRole("region", { name: "Para resolver" });
    expect(within(block).getByText("1.010")).toBeVisible();
    expect(within(block).getByText("1.000")).toBeVisible();
    expect(within(block).getByText("Invitaciones vencidas")).toBeVisible();
    expect(within(block).getByText("Cuentas por borrar")).toBeVisible();
    expect(within(block).getAllByRole("link", { name: "Ver todos" })).toHaveLength(1);
    expect(within(block).getByRole("link", { name: "Ver todos" })).toHaveAttribute("href", "/org/usuarios?state=Expired");
    expect(within(block).getAllByText(/^Invitada \d+$/)).toHaveLength(10);
    expect(within(block).getAllByText(/^Baja \d+$/)).toHaveLength(10);
    expect(block).not.toHaveTextContent("No mostrar");
    if (onPhone) {
      expect(within(screen.getByRole("navigation", { name: "Áreas de la organización" })).getByRole("link", { name: "Usuarios, 1010 para resolver" })).toBeVisible();
      expect(within(block).getByText("Invitada 0").closest("li")).not.toHaveTextContent("Usuarios");
    } else expect(within(block).getAllByRole("columnheader").map((header) => header.textContent)).toEqual(["Pendiente", "Estado", "Desde", "Acción"]);
  });
  // A 768 con el menú abierto, la columna de la acción partía «Reenviar» en tres renglones.
  it("por debajo de 1280, «Para resolver» usa la fila compacta con el pendiente, su estado, la fecha y la acción", async () => {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query === "(max-width: 1279px)", media: query,
      addEventListener: () => {}, removeEventListener: () => {} }));
    serveHome({ organization, companies: [], pending });
    const { container } = renderRouteWithProviders("/org", { as: "visual-owner" });
    const block = await screen.findByRole("region", { name: "Para resolver" });
    expect(within(block).queryByRole("table")).not.toBeInTheDocument();
    expect(within(block).getByText("Invitaciones vencidas")).toBeVisible();
    const invitation = within(block).getByText("carla.bianchi@delta.ejemplo.com").closest("li")!;
    expect(invitation).toHaveTextContent("Invitación vencida");
    expect(invitation).toHaveTextContent("25/09/2026");
    expect(within(invitation).getByRole("link", { name: "Reenviar" })).toHaveAttribute("href", "/org/usuarios?state=Expired");
    const user = userEvent.setup();
    const trigger = within(invitation).getByRole("button", { name: /carla\.bianchi/ });
    await user.click(trigger);
    expect(await screen.findByRole("dialog", { name: "Pendiente" })).toBeVisible();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(trigger).toHaveFocus());
    expect(await axe(container)).toHaveNoViolations();
  });
  // Tablero Inicio-Org (base de la 12): la tarjeta de Auditoría dice cuándo fue el último cambio, con fecha y hora completas,
  // nunca «hoy» ni «ayer».
  it("la tarjeta Auditoría dice la fecha y la hora completas del último cambio", async () => {
    serveHome({ organization: { ...organization, audit: { lastChangeAtUtc: "2026-10-01T13:42:00Z" } }, companies: [], pending });
    renderRouteWithProviders("/org", { as: "visual-owner" });

    const areas = await screen.findByRole("navigation", { name: "Áreas de la organización" });
    const audit = within(areas).getByRole("link", { name: /^Auditoría/ });
    expect(audit).toHaveTextContent("01/10/2026, 10:42");
    // D41 apila el dato debajo del título. Con un panel al costado usa solo las columnas que entran (174).
    expect(areas).toHaveClass("grid-cols-[repeat(auto-fit,minmax(min(100%,8.5rem),1fr))]");
    expect(audit).toHaveClass("flex-col");
    await userEvent.setup().click(screen.getByRole("button", { name: "Ver menú" }));
    expect(screen.getByRole("navigation", { name: "Administración" })).toBeVisible();
    expect(audit).toHaveTextContent("01/10/2026, 10:42");
    expect(areas.className).not.toMatch(/lg:grid-cols-4/);
    expect(audit).not.toHaveTextContent("Último cambio");
  });

  it("tablero Inicio-Org: cada área con su dato real y «Para resolver» con el enlace que lo resuelve", async () => {
    serveHome({ organization, companies: [], pending });
    const { container } = renderRouteWithProviders("/org", { as: "visual-owner" });

    const areas = await screen.findByRole("navigation", { name: "Áreas de la organización" });
    expect(screen.getByRole("heading", { level: 1, name: "Buen día, Lucía" })).toBeVisible();
    expect(screen.getByText("03/10/2026").closest('[data-slot="page-cover"]')).toHaveTextContent("Grupo Delta · 03/10/2026");
    const card = (name: string) => within(areas).getByRole("link", { name: new RegExp(`^${name}`) });
    expect(card("Usuarios")).toHaveAttribute("href", "/org/usuarios");
    expect(card("Usuarios")).toHaveTextContent("11 usuarios");
    expect(card("Roles y permisos")).toHaveAttribute("href", "/org/roles");
    expect(card("Roles y permisos")).toHaveTextContent("7 roles");
    expect(card("Empresas")).toHaveTextContent("3 empresas");
    expect(card("Página pública")).toHaveAttribute("href", "/org/pagina");
    expect(card("Página pública")).toHaveTextContent("Publicada");
    // El punto del tono que registra el Inicio para el estado de la página (statusTones), como la Página pública.
    expect(card("Página pública").querySelector("[data-slot='status-dot']")).toHaveClass("bg-[var(--punto-ok)]");
    expect(card("Configuración")).toHaveTextContent("delta.ejemplo.com");
    expect(card("Configuración").querySelectorAll("wbr")).toHaveLength(2);
    expect(card("Auditoría")).toHaveTextContent("03/10/2026, 10:42");
    expect(card("Auditoría")).not.toHaveTextContent("hoy");

    const toResolve = screen.getByRole("region", { name: "Para resolver" });
    expect(within(toResolve).getByText("3")).toBeVisible();
    expect(toResolve).not.toHaveTextContent("+54 9 351 555-0200");
    // Tablero Inicio-Org (.ini y .t-cab): los bloques del inicio van a 20 uno del otro, y el encabezado de «Para resolver»
    // lleva 12 arriba y abajo.
    expect(areas.parentElement).toHaveClass("gap-5");
    expect(within(toResolve).getByRole("heading", { name: "Para resolver" }).parentElement).toHaveClass("py-3");
    const invitation = within(toResolve).getByText("carla.bianchi@delta.ejemplo.com").closest("tr")!;
    expect(invitation.querySelectorAll("wbr")).toHaveLength(3);
    // Tablero Inicio-Org (base de la 12): un dato por celda; el pendiente va solo, sin la segunda línea gris.
    expect(invitation).not.toHaveTextContent(/^Invitación/);
    expect(document.querySelector('[data-slot="cell-detail"]')).toBeNull();
    expect(invitation).not.toHaveTextContent("Usuarios");
    expect(invitation).toHaveTextContent("Vencida");
    expect(invitation).toHaveTextContent("25/09/2026");
    expect(within(invitation).getByRole("link", { name: "Reenviar" })).toHaveAttribute("href", "/org/usuarios?state=Expired");
    const deletion = within(toResolve).getByText("Diego Ríos").closest("tr")!;
    expect(deletion).not.toHaveTextContent("Se borra el 27/10/2026");
    expect(deletion).toHaveTextContent("Por borrar");
    expect(within(deletion).getByRole("link", { name: "Ver" })).toHaveAttribute("href", "/org/usuarios/member-diego");
    // D41 identifica el dominio en los dos anchos.
    const domain = within(toResolve).getByText("delta.ejemplo.com").closest("tr")!;
    expect(domain.querySelectorAll("wbr")).toHaveLength(2);
    expect(domain).not.toHaveTextContent("Configuración");
    expect(domain).toHaveTextContent("Pendiente");
    expect(within(domain).getByRole("link", { name: "Verificar" })).toHaveAttribute("href", "/org/configuracion?domainStatus=Pending");
    expect(await axe(container)).toHaveNoViolations();
  });

  it.each([false, true])("D41: un solo saludo, zona de la cuenta y fecha en inglés, teléfono %s", async (onPhone) => {
    phone(onPhone);
    vi.setSystemTime(new Date("2026-10-04T02:59:00Z"));
    serveHome({ organization, companies: [], pending: [] });
    renderRouteWithProviders("/org", { as: "business-e6-admin-english" });

    await screen.findByRole("navigation", { name: "Organization areas" });
    const greeting = screen.getByText("Hello, Ana");
    const cover = greeting.closest('[data-slot="page-cover"]');
    expect(cover).toHaveTextContent("Empresa A · 10/03/2026");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(onPhone ? "Home" : "Hello, Ana");
  });

  it("D41: sin nombre, saluda sin mostrar el correo y actualiza el día al cruzar la medianoche", async () => {
    vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
    vi.setSystemTime(new Date("2026-10-04T02:59:30Z"));
    serveHome({ organization, companies: [], pending: [] });
    renderRouteWithProviders("/org", { as: "visual-owner", me: { ...visualOwner, firstName: null, displayName: null } });

    await screen.findByRole("navigation", { name: "Áreas de la organización" });
    const cover = screen.getByRole("heading", { level: 1, name: "Buen día" }).closest('[data-slot="page-cover"]');
    expect(cover).toHaveTextContent("Grupo Delta · 03/10/2026");
    expect(cover).not.toHaveTextContent("@");
    act(() => { vi.advanceTimersByTime(60_000); });
    expect(cover).toHaveTextContent("Grupo Delta · 04/10/2026");
  });

  it("sin pendientes dice «Nada para resolver»", async () => {
    serveHome({ organization, companies: [], pending: [] });
    renderRouteWithProviders("/org", { as: "visual-owner" });

    const toResolve = await screen.findByRole("region", { name: "Para resolver" });
    expect(within(toResolve).getByText("Nada para resolver")).toBeVisible();
    expect(within(toResolve).getByText("0")).toBeVisible();
    expect(within(toResolve).queryByRole("table")).not.toBeInTheDocument();
  });

  it("invitar desde la propuesta del asistente, sobre el Inicio, vuelve a leer el conteo de Usuarios", async () => {
    const user = userEvent.setup();
    let invited = 0;
    const proposal: AssistantProposalResponse = { id: "p-1", conversationId: "c-1", kind: "action", action: "users.invite", version: 1, state: "new",
      values: [{ field: "email", value: "ana.lopez@delta.ejemplo.com" }] };
    const emptyPage = { items: [], page: 1, pageSize: 100, totalCount: 0, totalPages: 1, hasPrevious: false, hasNext: false };
    server.use(
      // El total de Usuarios cuenta las invitaciones: después de invitar es uno más.
      http.get("/api/home", () => HttpResponse.json({ organization: { ...organization, users: { total: 11 + invited } }, companies: [], pending: [] })),
      http.get("/api/organization/assistant/proposals/p-1", () => HttpResponse.json(proposal)),
      http.post("/api/organization/assistant/proposals/p-1/attempts", () => HttpResponse.json({ idempotencyKey: "key-of-the-proposal" })),
      http.post("/api/organization/assistant/proposals/p-1/applied", () => HttpResponse.json({ ...proposal, state: "applied" })),
      http.get("/api/roles/paged", () => HttpResponse.json(emptyPage)),
      http.get("/api/companies/paged", () => HttpResponse.json(emptyPage)),
      http.post("/api/users/invitations", () => { invited += 1; return HttpResponse.json({ invitationId: "invitation-1", expiresAtUtc: "2026-10-10T15:00:00Z" }, { status: 201 }); }),
    );
    renderRouteWithProviders("/org?proposal=p-1", { as: "visual-owner" });
    // Con el diálogo abierto, el Inicio queda debajo, fuera del árbol accesible.
    const usersCard = async () => within(await screen.findByRole("navigation", { name: "Áreas de la organización", hidden: true }))
      .getByRole("link", { name: /^Usuarios/, hidden: true });
    expect(await usersCard()).toHaveTextContent("11 usuarios");

    const dialog = await screen.findByRole("dialog", { name: "Invitar usuario" });
    await user.click(within(dialog).getByRole("button", { name: "Invitar" }));

    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Invitar usuario" })).not.toBeInTheDocument());
    expect(invited).toBe(1);
    await waitFor(async () => expect(await usersCard()).toHaveTextContent("12 usuarios"));
  });

  it.each([false, true])("D44 consulta de pendiente por empresa, teléfono %s", async (mobile) => {
    phone(mobile);
    serveHome({ organization: null, companies: [{ companyId: "company-dn", name: "Delta Norte S.A.", roles: ["Administrador"], memberCount: 3 }], pending: [expiredInCompany] });
    renderRouteWithProviders("/org", { as: "visual-error-org" });
    const pending = await screen.findByRole("region", { name: "Para resolver" });
    const user = userEvent.setup();
    await user.click(within(pending).getByRole("button", { name: /martin.paz/ }));
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByText("Delta Norte S.A.")).toBeVisible();
    expect(within(dialog).getByRole("link", { name: "Reenviar" })).toHaveAttribute("href", "/org/empresas/company-dn");
  });

  it.each([true, false])("D44 revalida los roles sin inferir el tamaño del equipo, teléfono %s", async (mobile) => {
    phone(mobile);
    const company = { companyId: "company-dn", name: "Delta Norte S.A.", roles: ["Compras"], memberCount: 3 };
    serveHome({ organization: null, companies: [company], pending: [expiredInCompany] });
    renderRouteWithProviders("/org", { as: "visual-error-org" });
    const identity = await screen.findByRole("button", { name: /Delta Norte/ });
    expect(screen.getByRole("link", { name: "Reenviar" })).toBeVisible();
    serveHome({ organization: null, companies: [{ ...company, roles: ["Ventas"], memberCount: null }], pending: [] });
    const user = userEvent.setup();
    await user.click(identity);
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByText("Ventas")).toBeVisible();
    expect(dialog).not.toHaveTextContent(/Compras|miembros/i);
    expect(within(dialog).getByRole("link", { name: /Ir a empresa.*Delta Norte/ })).toHaveAttribute("href", "/org/empresas/company-dn");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    expect(screen.queryByText("Compras")).not.toBeInTheDocument();
    expect(screen.getByText("Ventas")).toBeVisible();
    expect(screen.queryByText("martin.paz@delta.ejemplo.com")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Reenviar" })).not.toBeInTheDocument();
  });

  it.each([true, false])("D44 distingue por rol la consulta y el enlace de empresas homónimas, teléfono %s", async (mobile) => {
    phone(mobile);
    const company = { companyId: "company-dn", name: "Delta Norte S.A.", roles: ["Compras"], memberCount: null };
    serveHome({ organization: null, companies: [company, { ...company, companyId: "company-ds", roles: ["Ventas"] }], pending: [] });
    renderRouteWithProviders("/org", { as: "visual-error-org" });
    await screen.findByText("Ventas");
    for (const [role, id] of [["Compras", "company-dn"], ["Ventas", "company-ds"]] as const) {
      const name = new RegExp("Delta Norte.*" + role);
      expect(screen.getByRole("button", { name })).toBeVisible();
      expect(screen.getByRole("link", { name })).toHaveAttribute("href", "/org/empresas/" + id);
    }
  });

  it("tablero Inicio-Miembro: «Tus empresas» y, si no puede resolver nada, sin tabla", async () => {
    serveHome({ organization: null, companies: [{ companyId: "company-dn", name: "Delta Norte S.A.", roles: ["Solo lectura"], memberCount: 3 }], pending: [] });
    const { container } = renderRouteWithProviders("/org", { as: "visual-error-org" });

    expect(await screen.findByRole("heading", { level: 2, name: "Tus empresas" })).toBeVisible();
    expect(screen.getByRole("heading", { level: 1, name: "Inicio" })).toBeVisible();
    expect(container.querySelector('[data-slot="page-cover"]')).toBeNull();
    const company = screen.getByRole("link", { name: /Delta Norte S\.A\./ });
    expect(company).toHaveAttribute("href", "/org/empresas/company-dn");
    const row = company.closest("li")!;
    expect(row).toHaveTextContent("DN");
    expect(row).toHaveTextContent("Solo lectura");
    expect(row).not.toHaveTextContent("3 miembros");
    await userEvent.setup().click(within(row).getByRole("button", { name: "Delta Norte S.A." }));
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByText("Solo lectura · 3 miembros")).toBeVisible();
    await userEvent.setup().keyboard("{Escape}");
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    expect(screen.queryByRole("region", { name: "Para resolver" })).not.toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Áreas de la organización" })).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("en la compu, imprimir en una hoja A4 vertical no la vuelve la billetera del teléfono (KAN-106)", async () => {
    const screenMedia = emulatedScreen(1440);
    serveHome({ organization, companies: [], pending });
    renderRouteWithProviders("/org", { as: "visual-owner" });
    expect(await screen.findByRole("navigation", { name: "Áreas de la organización" })).toBeVisible();

    screenMedia.print(718);
    expect(screen.getByRole("heading", { level: 1, name: "Buen día, Lucía" })).toBeVisible();
    expect(screen.queryByRole("link", { name: /^Avisos/ })).not.toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Áreas de la organización" })).toBeInTheDocument();
    screenMedia.endPrint();
    expect(screen.getByRole("navigation", { name: "Áreas de la organización" })).toBeInTheDocument();
  });

  it("tablero M-Inicio-Org: en el teléfono, saludo, atajos con sus pendientes y filas con botón", async () => {
    phone(true);
    serveHome({ organization, companies: [], pending });
    const { container } = renderRouteWithProviders("/org", { as: "visual-owner" });

    await screen.findByRole("navigation", { name: "Áreas de la organización" });
    expect(screen.getByRole("heading", { level: 1, name: "Inicio" })).toBeVisible();
    const cover = screen.getByText("Buen día, Lucía").closest('[data-slot="page-cover"]');
    expect(cover).toHaveTextContent("Grupo Delta · 03/10/2026");
    // D41 mantiene una sola campana, la que incluye la barra de Inicio.
    const bell = await screen.findByRole("link", { name: /^Avisos/ });
    expect(bell).toHaveAttribute("href", "/avisos");
    expect(bell).toHaveClass("size-11");
    expect(bell.closest('[data-slot="app-bar"]')).toHaveTextContent("Grupo Delta");
    const shortcuts = screen.getByRole("navigation", { name: "Áreas de la organización" });
    // .c-atajos a, .c-tit y .c-p: los rótulos de los atajos, el título y las dos líneas de cada fila con la altura normal
    // de su letra (las filas, de 60).
    expect(within(shortcuts).getByRole("link", { name: /^Roles/ })).toHaveClass("leading-[normal]");
    expect(screen.getByRole("heading", { level: 2, name: "Para resolver" })).toHaveClass("leading-[normal]");
    expect(screen.getByText("carla.bianchi@delta.ejemplo.com").parentElement).toHaveClass("leading-[normal]");
    const users = within(shortcuts).getByRole("link", { name: /^Usuarios/ });
    expect(users).toHaveAttribute("href", "/org/usuarios");
    expect(within(users).getByText("2")).toBeVisible();
    expect(within(within(shortcuts).getByRole("link", { name: /^Configuración/ })).getByText("1")).toBeVisible();
    expect(within(within(shortcuts).getByRole("link", { name: /^Roles/ })).queryByText(/\d/)).not.toBeInTheDocument();

    const toResolve = screen.getByRole("region", { name: "Para resolver" });
    const invitation = within(toResolve).getByText("carla.bianchi@delta.ejemplo.com").closest("li")!;
    expect(invitation.querySelectorAll("wbr")).toHaveLength(3);
    expect(within(toResolve).getByText("delta.ejemplo.com").querySelectorAll("wbr")).toHaveLength(2);
    expect(invitation).toHaveTextContent("Invitación vencida");
    expect(invitation).not.toHaveTextContent("Usuarios");
    expect(within(invitation).getByRole("link", { name: "Reenviar" })).toHaveAttribute("href", "/org/usuarios?state=Expired");
    expect(within(toResolve).getByText("delta.ejemplo.com").closest("li")).toHaveTextContent("Pendiente");
    expect(within(toResolve).getByText("delta.ejemplo.com").closest("li")).not.toHaveTextContent("Configuración");
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  // Tablero M-Inicio-Miembro (v106, «Solo lectura»): la billetera de M-Inicio-Org, con la cabecera de color, «Hola, …» y
  // la organización; abajo, «Tus empresas» en filas (las iniciales en un cuadrado de 40, el nombre y «rol · miembros»,
  // con ›). Sin atajos ni «Para resolver» si no puede resolver nada.
  it("tablero M-Inicio-Miembro: en el teléfono, la billetera con «Tus empresas» en filas", async () => {
    phone(true);
    serveHome({ organization: null, companies: [{ companyId: "company-dn", name: "Delta Norte S.A.", roles: ["Solo lectura"], memberCount: 3 }], pending: [] });
    const { container } = renderRouteWithProviders("/org", { as: "visual-error-org" });

    expect(await screen.findByText("Hola, Valentina")).toBeVisible();
    expect(screen.getByRole("heading", { level: 1, name: "Grupo Delta" })).toBeVisible();
    expect(screen.queryByRole("heading", { level: 1, name: "Inicio" })).not.toBeInTheDocument();
    const companies = screen.getByRole("region", { name: "Tus empresas" });
    expect(within(companies).getByRole("heading", { level: 2, name: "Tus empresas" })).toHaveClass("text-[1.125rem]", "font-bold");
    const company = within(companies).getByRole("link", { name: /Delta Norte S\.A\./ });
    expect(company).toHaveAttribute("href", "/org/empresas/company-dn");
    expect(company).toHaveClass("size-11");
    const row = company.closest("li")!;
    expect(within(row).getByText("DN")).toHaveClass("size-9", "font-bold");
    expect(within(row).getByRole("button", { name: "Delta Norte S.A." })).toHaveAttribute("aria-haspopup", "dialog");
    expect(within(row).getByText("Solo lectura")).toBeVisible();
    await userEvent.setup().click(within(row).getByRole("button"));
    expect(await within(await screen.findByRole("dialog")).findByText("Solo lectura · 3 miembros")).toBeVisible();
    await userEvent.setup().keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.queryByRole("region", { name: "Para resolver" })).not.toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Áreas de la organización" })).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  // Tablero M-Inicio-Miembro (v106, «Administra su empresa»): si administra su empresa, debajo de «Tus empresas» va su
  // «Para resolver», con las filas de M-Inicio-Org. B4 (ADR 0040): la fila dice la empresa que manda el back y
  // «Reenviar» lleva a la ficha de esa empresa (decisión 87).
  it("tablero M-Inicio-Miembro: si administra su empresa, abajo su «Para resolver» con la empresa", async () => {
    phone(true);
    serveHome({ organization: null, companies: [{ companyId: "company-dn", name: "Delta Norte S.A.", roles: ["Administrador"], memberCount: 3 }],
      pending: [expiredInCompany] });
    renderRouteWithProviders("/org", { as: "visual-error-org" });

    const companies = await screen.findByRole("region", { name: "Tus empresas" });
    expect(within(companies).getByRole("link", { name: /Delta Norte S\.A\./ }).closest("li")).toHaveTextContent("Administrador");
    const toResolve = screen.getByRole("region", { name: "Para resolver" });
    expect(within(toResolve).getAllByText("1")).toHaveLength(2);
    const invitation = within(toResolve).getByText("martin.paz@delta.ejemplo.com").closest("li")!;
    expect(invitation).toHaveTextContent("Invitación vencida");
    expect(invitation).not.toHaveTextContent("Delta Norte S.A.");
    expect(within(invitation).getByRole("link", { name: "Reenviar" })).toHaveAttribute("href", "/org/empresas/company-dn");
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  // Tablero Inicio-Miembro («Administra su empresa»): «Para resolver» lleva la columna Empresa en lugar de Área, con la
  // empresa de la fila (ADR 0040), y «Reenviar» abre la ficha de esa empresa.
  it("tablero Inicio-Miembro: si administra su empresa, «Para resolver» con la columna Empresa y «Reenviar» a su ficha", async () => {
    serveHome({ organization: null, companies: [{ companyId: "company-dn", name: "Delta Norte S.A.", roles: ["Administrador"], memberCount: 3 }],
      pending: [expiredInCompany] });
    const { container } = renderRouteWithProviders("/org", { as: "visual-error-org" });

    const toResolve = await screen.findByRole("region", { name: "Para resolver" });
    expect(within(toResolve).getAllByRole("columnheader").map((header) => header.textContent))
      .toEqual(["Pendiente", "Estado", "Desde", "Acción"]);
    const invitation = within(toResolve).getByText("martin.paz@delta.ejemplo.com").closest("tr")!;
    expect(within(toResolve).getByText("Delta Norte S.A.")).toBeVisible();
    expect(invitation).not.toHaveTextContent("Delta Norte S.A.");
    expect(invitation).not.toHaveTextContent("Usuarios");
    expect(invitation).toHaveTextContent("Vencida");
    expect(within(invitation).getByRole("link", { name: "Reenviar" })).toHaveAttribute("href", "/org/empresas/company-dn");
    expect(await axe(container)).toHaveNoViolations();
  });

  it.each([false, true])("tablero Inicio-Org con pendientes de WhatsApp (reconectar, restringido, sin medio de pago y difusiones pausadas), teléfono %s", async (onPhone) => {
    phone(onPhone);
    const whatsappPending: HomeResponse["pending"] = [
      { area: "whatsapp", kind: "numberReconnectRequired", subject: "0351 15-555-0200", urgent: true,
        sinceUtc: "2026-10-03T12:00:00Z", dueAtUtc: null, targetId: "num-reconn" },
      { area: "whatsapp", kind: "numberRestricted", subject: "011 15-5555-0300", urgent: true,
        sinceUtc: "2026-10-03T11:00:00Z", dueAtUtc: null, targetId: "num-restr" },
      { area: "whatsapp", kind: "numberPaymentMissing", subject: "011 15-5555-0400", urgent: true,
        sinceUtc: "2026-10-02T15:00:00Z", dueAtUtc: null, targetId: "num-pay" },
      { area: "whatsapp", kind: "broadcastPaused", subject: "Promo de fin de año", urgent: false,
        sinceUtc: "2026-10-03T10:00:00Z", dueAtUtc: null, targetId: "bc-paused" },
    ];
    serveHome({ organization, moduleCards: [{ key: "whatsapp", total: 3 }], companies: [], pending: whatsappPending });
    const { container } = renderRouteWithProviders("/org", { as: "visual-owner" });

    const block = await screen.findByRole("region", { name: "Para resolver" });
    expect(within(block).getByText("Números para reconectar")).toBeVisible();
    expect(within(block).getByText("Para reconectar")).toBeVisible();
    expect(within(block).getByRole("link", { name: "Reconectar" })).toHaveAttribute("href", "/org/whatsapp/numeros?numero=num-reconn");

    expect(within(block).getByText("Números restringidos por Meta")).toBeVisible();
    expect(within(block).getByText("Restringido por Meta")).toBeVisible();

    expect(within(block).getByText("Números sin medio de pago")).toBeVisible();
    expect(within(block).getByRole("link", { name: "Cargar" })).toHaveAttribute("href", "/org/whatsapp/numeros?numero=num-pay");

    expect(within(block).getByText("Difusiones pausadas")).toBeVisible();
    expect(within(block).getByText("Pausada")).toBeVisible();
    const verLinks = within(block).getAllByRole("link", { name: "Ver" }).map((link) => link.getAttribute("href"));
    expect(verLinks).toEqual(["/org/whatsapp/numeros?numero=num-restr", "/org/whatsapp/difusiones?status=Paused"]);
    expect(await axe(container)).toHaveNoViolations();
  });
});

// La invitación vencida de una empresa que administra (B4, decisión 86): el back la manda con la empresa.
const expiredInCompany: HomeResponse["pending"][number] = { area: "users", kind: "invitationExpired", subject: "martin.paz@delta.ejemplo.com",
  urgent: false, sinceUtc: "2026-09-25T15:00:00Z", dueAtUtc: null, targetId: "member-martin", companyId: "company-dn", companyName: "Delta Norte S.A." };
