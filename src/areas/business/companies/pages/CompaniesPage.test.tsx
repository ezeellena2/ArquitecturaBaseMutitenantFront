import { asPhone } from "@/test/utils/phone";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { currentUsers } from "@/test/mocks/currentUsers";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { axe } from "vitest-axe";
import { configureI18n, changeCulture } from "@/shared/i18n";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { server } from "@/test/mocks/server";
import { renderRouteWithProviders } from "@/test/utils/renderWithProviders";

const company = {
  id: "company-1", name: "Delta S.A.", taxId: { country: "AR", type: "AR-CUIT", number: "30712345671" },
  timeZoneId: "America/Argentina/Buenos_Aires", status: "Active" as const, memberCount: 1,
  version: 3, createdAtUtc: "2026-09-27T12:00:00Z",
};

// La ruta carga la pantalla con lazyPage: se importa antes de las pruebas para que la primera no pague, dentro de su
// límite, la carga del módulo, que con la máquina cargada la pasaba de 5 s.
beforeAll(async () => { await import("./CompaniesPage"); });

beforeEach(async () => {
  await configureI18n(referenceDataFixture().cultures);
  await changeCulture("es-AR");
});

describe("CompaniesPage", () => {
  it.each([true, false])("V7C revisión distingue homónimas por CUIT en la fila, el menú y la baja (celular %s)", async (phone) => {
    if (phone) {
      onTestFinished(asPhone());
      const phoneMedia = window.matchMedia;
      vi.stubGlobal("matchMedia", (query: string) => query === "(max-width: 1279px)"
        ? { ...phoneMedia(query), matches: true } : phoneMedia(query));
    }
    const user = userEvent.setup();
    const other = { ...company, id: "company-2", taxId: { ...company.taxId, number: "20123456786" } };
    server.use(
      http.get("/api/companies/paged", () => HttpResponse.json({ items: [company, other], page: 1, pageSize: 10, totalCount: 2, totalPages: 1 })),
      http.get("/api/companies/filter-counts", () => HttpResponse.json({ all: 2, active: 2, inactive: 0 })),
    );
    renderRouteWithProviders("/org/empresas", { as: "business-e6-admin" });
    const name = "Delta S.A. · 20-12345678-6";
    const trigger = await screen.findByRole("button", { name: `Acciones para ${name}` });
    expect(trigger.closest(phone ? "li" : "tr")).toHaveTextContent("20-12345678-6");
    expect(screen.getByRole("button", { name: "Acciones para Delta S.A. · 30-71234567-1" })).toBeVisible();
    if (phone) await user.click(trigger);
    else { trigger.focus(); await user.keyboard("{Enter}"); }
    expect(await screen.findByText(name)).toBeVisible();
    await user.click(screen.getByRole("menuitem", { name: "Dar de baja" }));
    expect(await screen.findByRole("dialog", { name: `¿Dar de baja ${name}?` })).toBeVisible();
  });

  it("presenta una empresa, sus conteos y el filtro de estado del servidor", async () => {
    const user = userEvent.setup();
    const requests: URL[] = [];
    server.use(
      http.get("/api/companies/paged", ({ request }) => {
        requests.push(new URL(request.url));
        return HttpResponse.json({ items: [company], page: 1, pageSize: 10, totalCount: 1, totalPages: 1, hasPrevious: false, hasNext: false });
      }),
      http.get("/api/companies/filter-counts", () => HttpResponse.json({ all: 1, active: 1, inactive: 0 })),
    );

    const { router, container } = renderRouteWithProviders("/org/empresas", { as: "business-e6-admin" });

    expect(await screen.findByRole("heading", { level: 1, name: "Empresas" })).toBeVisible();
    const identity = await screen.findByRole("button", { name: "Delta S.A." });
    expect(identity).toHaveAttribute("data-detail-id", "company-1");
    expect(identity).toHaveAccessibleDescription("Activa");
    expect(screen.getAllByRole("columnheader").map((header) => header.textContent)).toEqual(["Empresa↑", "CUIT", "Acciones"]);
    expect(screen.getByText("30-71234567-1")).toHaveClass("whitespace-nowrap");
    expect(screen.getAllByRole("row")[1]).toHaveClass("h-10");
    // Tablero Empresas: «1 empresa · 1 activa» y el filtro «Estado: todas».
    expect(screen.getByText("1 empresa · 1 activa")).toBeVisible();
    expect(screen.getByRole("search").parentElement).toHaveClass("overflow-hidden");
    expect(await axe(container)).toHaveNoViolations();

    await user.click(screen.getByRole("button", { name: "Estado: todas" }));
    // 143: las opciones de un filtro no dicen cuántas filas traen.
    expect((await screen.findAllByRole("option")).map((option) => option.textContent)).toEqual(["Todas", "Activas", "Dadas de baja"]);
    await user.click(await screen.findByRole("option", { name: /Dadas de baja/ }));
    await waitFor(() => expect(requests.at(-1)?.searchParams.get("status")).toBe("Inactive"));
    expect(router.state.location.search).toContain("status=Inactive");
  });

  it("muestra 50 empresas cuando la URL pide una página de 50", async () => {
    const companies = Array.from({ length: 50 }, (_item, index) => ({ ...company, id: `company-${index + 1}`, name: `Empresa ${index + 1}`, taxId: index === 49 ? null : company.taxId }));
    server.use(
      http.get("/api/companies/paged", ({ request }) => {
        const url = new URL(request.url);
        const pageSize = Number(url.searchParams.get("pageSize"));
        return HttpResponse.json({ items: companies.slice(0, pageSize), page: 1, pageSize, totalCount: 50, totalPages: Math.ceil(50 / pageSize), hasPrevious: false, hasNext: false });
      }),
      http.get("/api/companies/filter-counts", () => HttpResponse.json({ all: 50, active: 50, inactive: 0 })),
    );

    const { container } = renderRouteWithProviders("/org/empresas?pageSize=50", { as: "business-e6-admin" });
    expect(await screen.findByRole("button", { name: "Empresa 50" })).toHaveAttribute("data-detail-id", "company-50");
    expect(screen.getAllByRole("row")).toHaveLength(51);
    expect(screen.getByText(/50 empresas/)).toBeVisible();
    expect(document.querySelector('[data-slot="cell-detail"]')).toBeNull();
    expect(container.querySelector("table")).toBeVisible();
  });

  // R05 (datos-y-api): si la respuesta se pierde, repetir lo mismo conserva la clave y corregir un dato es otra operación
  // con otra clave; el aviso es el del intento que salió bien.
  it("crear empresa: respuesta perdida, reintento idéntico con la misma clave y corrección con otra", async () => {
    const sent: Array<{ key: string | null; name: unknown }> = [];
    server.use(
      http.get("/api/companies/paged", () => HttpResponse.json({ items: [], page: 1, pageSize: 10, totalCount: 0, totalPages: 0, hasPrevious: false, hasNext: false })),
      http.get("/api/companies/filter-counts", () => HttpResponse.json({ all: 0, active: 0, inactive: 0 })),
      http.post("/api/companies", async ({ request }) => {
        const body = await request.json() as { name?: unknown };
        sent.push({ key: request.headers.get("Idempotency-Key"), name: body.name });
        return sent.length < 3 ? HttpResponse.error() : HttpResponse.json("company-created", { status: 201 });
      }),
    );
    const user = userEvent.setup();
    renderRouteWithProviders("/org/empresas", { as: "business-e6-admin" });
    await user.click(await screen.findByRole("button", { name: "Crear empresa" }));
    const dialog = await screen.findByRole("dialog", { name: "Crear empresa" });
    const name = within(dialog).getByRole("textbox", { name: "Nombre" });
    await user.type(name, "Delta");
    const create = () => user.click(within(dialog).getByRole("button", { name: "Crear empresa" }));
    await create();
    await waitFor(() => expect(sent).toHaveLength(1));
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "Crear empresa" })).toBeEnabled());
    await create();
    await waitFor(() => expect(sent).toHaveLength(2));
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "Crear empresa" })).toBeEnabled());
    await user.type(name, " Sur");
    await create();

    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Crear empresa" })).not.toBeInTheDocument());
    expect(sent.map((call) => call.name)).toEqual(["Delta", "Delta", "Delta Sur"]);
    expect(sent[1].key).toBe(sent[0].key);
    expect(sent[2].key).not.toBe(sent[0].key);
  }, 10_000);

  it("crea una empresa como el tablero: Nombre y CUIT, y «Zona de negocio» con «La de la organización»", async () => {
    const bodies: unknown[] = [];
    const keys: (string | null)[] = [];
    server.use(
      http.get("/api/companies/paged", () => HttpResponse.json({ items: [], page: 1, pageSize: 10, totalCount: 0, totalPages: 0, hasPrevious: false, hasNext: false })),
      http.get("/api/companies/filter-counts", () => HttpResponse.json({ all: 0, active: 0, inactive: 0 })),
      http.post("/api/companies", async ({ request }) => {
        bodies.push(await request.json());
        keys.push(request.headers.get("Idempotency-Key"));
        return HttpResponse.json("company-created", { status: 201 });
      }),
    );

    const user = userEvent.setup();
    renderRouteWithProviders("/org/empresas", { as: "business-e6-admin" });
    await user.click(await screen.findByRole("button", { name: "Crear empresa" }));
    const dialog = await screen.findByRole("dialog", { name: "Crear empresa" });
    expect(dialog).not.toHaveTextContent("Completá los datos");
    // Tablero M-Empresas (v106): en el teléfono, una hoja que sube desde abajo con su alto, no a pantalla completa.
    expect(dialog).toHaveClass("bottom-0", "rounded-t-[1.25rem]");
    expect(dialog).not.toHaveClass("min-h-[calc(100dvh-1rem)]");
    expect(within(dialog).getByRole("textbox", { name: "Nombre" }).closest("[data-slot='dialog-body']")).not.toBeNull();
    expect(within(dialog).getByRole("textbox", { name: "CUIT" })).toHaveAttribute("placeholder", "99-99999999-9");
    expect(within(dialog).getByRole("button", { name: /^Zona de negocio / })).toHaveTextContent("La de la organización");

    // Solo el nombre: la zona queda la de la organización.
    await user.click(within(dialog).getByRole("textbox", { name: "Nombre" }));
    await user.paste("Empresa Nueva S.A.");
    await user.click(within(dialog).getByRole("button", { name: "Crear empresa" }));
    await waitFor(() => expect(bodies.at(-1)).toEqual({ name: "Empresa Nueva S.A.", taxIdNumber: null, timeZoneId: null }));
    expect(keys.at(-1)).toMatch(/^[0-9a-f-]{36}$/i);
    expect(await screen.findByText("Creamos Empresa Nueva S.A. Quedaste con el rol Administrador.")).toBeVisible();

    // Con CUIT: se guarda como tipo + número.
    await user.click(screen.getByRole("button", { name: "Crear empresa" }));
    const again = await screen.findByRole("dialog", { name: "Crear empresa" });
    await user.click(within(again).getByRole("textbox", { name: "Nombre" }));
    await user.paste("Delta Norte S.A.");
    await user.click(within(again).getByRole("textbox", { name: "CUIT" }));
    await user.paste("30-12345678-9");
    // «Criterio · Formularios»: el CUIT se revisa al tocar «Crear empresa», no mientras se escribe.
    expect(within(again).queryByText("Ese CUIT no es válido: revisá los números.")).not.toBeInTheDocument();
    await user.click(within(again).getByRole("button", { name: "Crear empresa" }));
    expect(await within(again).findByText("Ese CUIT no es válido: revisá los números.")).toBeVisible();
    expect(bodies).toHaveLength(1);
    // Después del primer error, se corrige mientras escribís.
    await user.clear(within(again).getByRole("textbox", { name: "CUIT" }));
    await user.click(within(again).getByRole("textbox", { name: "CUIT" }));
    await user.paste("30712345671");
    expect(within(again).queryByText("Ese CUIT no es válido: revisá los números.")).not.toBeInTheDocument();
    await user.click(within(again).getByRole("button", { name: "Crear empresa" }));
    await waitFor(() => expect(bodies.at(-1)).toEqual({ name: "Delta Norte S.A.", taxIdNumber: "30712345671", timeZoneId: null }));
  });

  // Tableros Empresas y M-Empresas, «Criterio · Formularios»: sin nombre, «Crear empresa» no lo frena el navegador; al
  // tocarlo, el campo queda en rojo con «Escribí el nombre de la empresa.», no se manda nada y el error se va al escribir.
  it("«Crear empresa» sin nombre marca el campo con «Escribí el nombre de la empresa.»", async () => {
    let posts = 0;
    server.use(
      http.get("/api/companies/paged", () => HttpResponse.json({ items: [], page: 1, pageSize: 10, totalCount: 0, totalPages: 0, hasPrevious: false, hasNext: false })),
      http.get("/api/companies/filter-counts", () => HttpResponse.json({ all: 0, active: 0, inactive: 0 })),
      http.post("/api/companies", () => { posts += 1; return HttpResponse.json("company-created", { status: 201 }); }),
    );
    const user = userEvent.setup();
    renderRouteWithProviders("/org/empresas", { as: "business-e6-admin" });
    await user.click(await screen.findByRole("button", { name: "Crear empresa" }));
    const dialog = await screen.findByRole("dialog", { name: "Crear empresa" });
    const name = within(dialog).getByRole("textbox", { name: "Nombre" });
    expect(name).not.toHaveAttribute("required");
    expect(name).toHaveAttribute("aria-required", "true");

    await user.click(within(dialog).getByRole("button", { name: "Crear empresa" }));
    expect(name).toHaveAttribute("aria-invalid", "true");
    expect(name).toHaveAccessibleDescription("Escribí el nombre de la empresa.");
    expect(posts).toBe(0);

    await user.type(name, "D");
    expect(within(dialog).queryByText("Escribí el nombre de la empresa.")).not.toBeInTheDocument();
  });

  // «Criterio · Botones»: «Crear empresa» no se apaga con el CUIT mal; no manda nada y el campo dice qué corregir.
  it("con el CUIT mal, «Crear empresa» sigue activo, no manda nada y el campo dice qué corregir", async () => {
    let posts = 0;
    server.use(
      http.get("/api/companies/paged", () => HttpResponse.json({ items: [], page: 1, pageSize: 10, totalCount: 0, totalPages: 0, hasPrevious: false, hasNext: false })),
      http.get("/api/companies/filter-counts", () => HttpResponse.json({ all: 0, active: 0, inactive: 0 })),
      http.post("/api/companies", () => { posts += 1; return HttpResponse.json("company-created", { status: 201 }); }),
    );
    const user = userEvent.setup();
    renderRouteWithProviders("/org/empresas", { as: "business-e6-admin" });
    await user.click(await screen.findByRole("button", { name: "Crear empresa" }));
    const dialog = await screen.findByRole("dialog", { name: "Crear empresa" });
    await user.click(within(dialog).getByRole("textbox", { name: "Nombre" }));
    await user.paste("Delta Norte S.A.");
    await user.click(within(dialog).getByRole("textbox", { name: "CUIT" }));
    await user.paste("3071234567");

    const create = within(dialog).getByRole("button", { name: "Crear empresa" });
    expect(create).toBeEnabled();
    await user.click(create);
    expect(within(dialog).getByRole("textbox", { name: "CUIT" })).toHaveAccessibleDescription("Revisá el CUIT: son 11 números.");
    expect(posts).toBe(0);
  });

  // «Criterio · Diálogos» y «Criterio · Formularios»: el error general del diálogo, como el 409 de otra persona, va en la
  // franja arriba de los botones, no arriba de los campos.
  it("un error general va en la franja del diálogo, arriba de los botones", async () => {
    server.use(
      http.get("/api/companies/paged", () => HttpResponse.json({ items: [company], page: 1, pageSize: 10, totalCount: 1, totalPages: 1, hasPrevious: false, hasNext: false })),
      http.get("/api/companies/filter-counts", () => HttpResponse.json({ all: 1, active: 1, inactive: 0 })),
      http.put("/api/companies/company-1", () => HttpResponse.json({ status: 409, code: "General.ConcurrencyConflict", title: "Conflicto",
        detail: "Otra persona cambió esto. Revisá la versión más reciente antes de guardar." }, { status: 409 })),
    );
    const user = userEvent.setup();
    renderRouteWithProviders("/org/empresas", { as: "business-e6-admin" });
    (await screen.findByRole("button", { name: "Acciones para Delta S.A." })).focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("menuitem", { name: "Editar" }));
    const dialog = await screen.findByRole("dialog", { name: "Editar empresa" });
    await user.type(within(dialog).getByRole("textbox", { name: "Nombre" }), " Norte");
    await user.click(within(dialog).getByRole("button", { name: "Guardar cambios" }));

    const alert = await within(dialog).findByRole("alert");
    expect(alert).toHaveTextContent("Otra persona cambió esto. Revisá la versión más reciente antes de guardar.");
    const following = (from: Node, to: Node) => Boolean(from.compareDocumentPosition(to) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(following(within(dialog).getByRole("button", { name: /^Zona de negocio / }), alert)).toBe(true);
    expect(following(alert, within(dialog).getByRole("button", { name: "Cancelar" }))).toBe(true);
    expect(screen.getAllByRole("alert", { hidden: true })).toHaveLength(1);
  });

  // Diseño, siguiendo formularios.md: el CUIT repetido es un rechazo de ese dato y va debajo del CUIT, con el borde rojo y
  // el texto del back (`errors.ts`), no en la franja.
  it("el CUIT repetido va debajo del CUIT, con el texto del back y sin franja", async () => {
    server.use(
      http.get("/api/companies/paged", () => HttpResponse.json({ items: [], page: 1, pageSize: 10, totalCount: 0, totalPages: 0, hasPrevious: false, hasNext: false })),
      http.get("/api/companies/filter-counts", () => HttpResponse.json({ all: 0, active: 0, inactive: 0 })),
      http.post("/api/companies", () => HttpResponse.json({ status: 409, code: "Tenancy.Company.TaxIdAlreadyUsed", title: "Conflicto",
        detail: "Ya hay una empresa con esa identificación fiscal." }, { status: 409 })),
    );
    const user = userEvent.setup();
    renderRouteWithProviders("/org/empresas", { as: "business-e6-admin" });
    await user.click(await screen.findByRole("button", { name: "Crear empresa" }));
    const dialog = await screen.findByRole("dialog", { name: "Crear empresa" });
    await user.click(within(dialog).getByRole("textbox", { name: "Nombre" }));
    await user.paste("Delta Norte S.A.");
    const cuit = within(dialog).getByRole("textbox", { name: "CUIT" });
    await user.click(cuit);
    await user.paste("30712345671");
    await user.click(within(dialog).getByRole("button", { name: "Crear empresa" }));

    await waitFor(() => expect(cuit).toHaveAccessibleDescription("Ya hay una empresa con esa identificación fiscal."));
    expect(cuit).toHaveAttribute("aria-invalid", "true");
    expect(screen.getAllByRole("alert", { hidden: true })).toHaveLength(1);
  });

  // formularios.md y errores.md: lo que el back rechaza de un dato va debajo de ese dato, con el texto del back
  // (`errors.ts`); la franja queda para lo demás, como el 409 de otra persona.
  it("el CUIT que rechaza el back va debajo del CUIT, con el texto del back", async () => {
    server.use(
      http.get("/api/companies/paged", () => HttpResponse.json({ items: [], page: 1, pageSize: 10, totalCount: 0, totalPages: 0, hasPrevious: false, hasNext: false })),
      http.get("/api/companies/filter-counts", () => HttpResponse.json({ all: 0, active: 0, inactive: 0 })),
      http.post("/api/companies", () => HttpResponse.json({ status: 400, code: "TaxIds.TaxId.Invalid", title: "Datos inválidos",
        detail: "Ingresá una identificación fiscal válida." }, { status: 400 })),
    );
    const user = userEvent.setup();
    renderRouteWithProviders("/org/empresas", { as: "business-e6-admin" });
    await user.click(await screen.findByRole("button", { name: "Crear empresa" }));
    const dialog = await screen.findByRole("dialog", { name: "Crear empresa" });
    await user.click(within(dialog).getByRole("textbox", { name: "Nombre" }));
    await user.paste("Delta Norte S.A.");
    const cuit = within(dialog).getByRole("textbox", { name: "CUIT" });
    await user.click(cuit);
    await user.paste("30712345671");
    await user.click(within(dialog).getByRole("button", { name: "Crear empresa" }));

    await waitFor(() => expect(cuit).toHaveAccessibleDescription("Ingresá una identificación fiscal válida."));
    expect(cuit).toHaveAttribute("aria-invalid", "true");
    expect(screen.getAllByRole("alert", { hidden: true })).toHaveLength(1);
  });

  it("inactiva una empresa con su versión y confirmación", async () => {
    let requestBody: unknown;
    server.use(
      http.get("/api/companies/paged", () => HttpResponse.json({ items: [company], page: 1, pageSize: 10, totalCount: 1, totalPages: 1, hasPrevious: false, hasNext: false })),
      http.get("/api/companies/filter-counts", () => HttpResponse.json({ all: 1, active: 1, inactive: 0 })),
      http.put("/api/companies/company-1/status", async ({ request }) => {
        requestBody = await request.json();
        return HttpResponse.json({ version: 4 });
      }),
    );

    const user = userEvent.setup();
    renderRouteWithProviders("/org/empresas", { as: "business-e6-admin" });
    const rowActions = await screen.findByRole("button", { name: "Acciones para Delta S.A." });
    rowActions.focus();
    await user.keyboard("{Enter}");
    // Tablero Empresas: «Ver ficha», «Editar» y, después de la franja, «Dar de baja» en rojo.
    expect((await screen.findAllByRole("menuitem")).map((item) => item.textContent)).toEqual(["Ver detalle", "Ver miembros", "Ver roles de la empresa", "Editar", "Dar de baja"]);
    await user.click(await screen.findByRole("menuitem", { name: "Dar de baja" }));
    const confirm = await screen.findByRole("dialog", { name: "¿Dar de baja Delta S.A.?" });
    expect(confirm).toHaveTextContent("Nadie entra a esta empresa mientras esté de baja. Sus datos y sus miembros se conservan.");
    await user.click(within(confirm).getByRole("button", { name: "Dar de baja" }));

    await waitFor(() => expect(requestBody).toEqual({ status: "Inactive", version: 3 }));
    expect(await screen.findByText("Dimos de baja Delta S.A.")).toBeVisible();
  });

  // accesibilidad.md: «Crear empresa» le devuelve el foco a su botón; «Editar» y «Dar de baja», al ⋮ de la fila, porque la
  // opción se va con el menú. El diálogo es el mismo que el de la ficha (CompanyDialog).
  it("los diálogos de Empresas le devuelven el foco a lo que los abrió", async () => {
    server.use(
      http.get("/api/companies/paged", () => HttpResponse.json({ items: [company], page: 1, pageSize: 10, totalCount: 1, totalPages: 1, hasPrevious: false, hasNext: false })),
      http.get("/api/companies/filter-counts", () => HttpResponse.json({ all: 1, active: 1, inactive: 0 })),
    );
    const user = userEvent.setup();
    renderRouteWithProviders("/org/empresas", { as: "business-e6-admin" });

    const create = await screen.findByRole("button", { name: "Crear empresa" });
    await user.click(create);
    await user.click(within(await screen.findByRole("dialog", { name: "Crear empresa" })).getByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(create).toHaveFocus());

    const rowActions = await screen.findByRole("button", { name: "Acciones para Delta S.A." });
    rowActions.focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("menuitem", { name: "Editar" }));
    const edit = await screen.findByRole("dialog", { name: "Editar empresa" });
    expect(within(edit).getByRole("textbox", { name: "Nombre" })).toHaveValue("Delta S.A.");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(rowActions).toHaveFocus());

    rowActions.focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("menuitem", { name: "Dar de baja" }));
    await user.click(within(await screen.findByRole("dialog", { name: "¿Dar de baja Delta S.A.?" })).getByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(rowActions).toHaveFocus());
  });
});

it("al consultar la empresa se lee su ficha vigente sin entrar a gestión", async () => {
  const user = userEvent.setup();
  let reads = 0;
  server.use(
    http.get("/api/companies/paged", () => HttpResponse.json({ items: [company], page: 1, pageSize: 10, totalCount: 1, totalPages: 1 })),
    http.get("/api/companies/filter-counts", () => HttpResponse.json({ all: 1, active: 1, inactive: 0 })),
    http.get("/api/companies/company-1", () => { reads++; return HttpResponse.json({ ...company, memberCount: 7 }); }),
  );
  const { router } = renderRouteWithProviders("/org/empresas", { as: "business-e6-admin" });
  const name = await screen.findByRole("button", { name: company.name });
  expect(reads).toBe(0);
  await user.click(name);
  const dialog = await screen.findByRole("dialog", { name: "Detalle de la empresa" });
  expect(await within(dialog).findByText("7")).toBeVisible();
  expect(dialog).toHaveTextContent("30-71234567-1");
  expect(dialog).toHaveTextContent("Buenos Aires");
  expect(reads).toBe(1);
  expect(router.state.location.pathname).toBe("/org/empresas");
  await user.keyboard("{Escape}");
  await waitFor(() => expect(name).toHaveFocus());
});

it("V7C vigencia al perder gestión de companies con la baja abierta", async () => {
  const user = userEvent.setup();
  server.use(http.get("/api/companies/filter-counts", () => HttpResponse.json({ all: 1, active: 1, inactive: 0 })),
    http.get("/api/companies/paged", () => HttpResponse.json({ items: [company], page: 1, pageSize: 10, totalCount: 1, totalPages: 1 })));
  const { queryClient } = renderRouteWithProviders("/org/empresas", { as: "business-e6-admin" });
  (await screen.findByRole("button", { name: "Acciones para Delta S.A." })).focus();
  await user.keyboard("{Enter}");
  await user.click(await screen.findByRole("menuitem", { name: "Dar de baja" }));
  await screen.findByRole("dialog", { name: /¿Dar de baja/ });
  act(() => { queryClient.setQueryData(currentUserQueryKey, { ...currentUsers["business-e6-admin"],
    effectivePermissions: { organization: ["companies.read"], companies: {}, platform: [] } }); });
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(screen.getByRole("button", { name: "Delta S.A." })).toBeVisible();
});
