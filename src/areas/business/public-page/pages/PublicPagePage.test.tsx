import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { configureI18n, changeCulture } from "@/shared/i18n";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { server } from "@/test/mocks/server";
import { renderRouteWithProviders } from "@/test/utils/renderWithProviders";
import { asPhone } from "@/test/utils/phone";

const page = {
  slug: "grupo-delta", name: "Grupo Delta", description: "Servicios del grupo", logoDataUri: null,
  contactEmail: "contacto@example.test", contactPhone: null as string | null, address: null as string | null, website: null as string | null,
  isPublished: true, publishBlockedAtUtc: null as string | null, publishBlockedReason: null as string | null, version: 8,
};

function api(current: typeof page, calls: string[] = []) {
  server.use(
    http.get("/api/organization/public-page", () => HttpResponse.json(current)),
    http.post("/api/organization/public-page/publish", async ({ request }) => { calls.push(`publish ${JSON.stringify(await request.json())}`); return HttpResponse.json({ version: 9 }); }),
    http.post("/api/organization/public-page/unpublish", async ({ request }) => { calls.push(`unpublish ${JSON.stringify(await request.json())}`); return HttpResponse.json({ version: 9 }); }),
  );
}

// Como el back (concurrencia.md): guarda y publica solo con la versión vigente, si no responde 409, y cada escritura
// sube la versión y responde la nueva. `current` es lo que tiene el servidor: la prueba lo cambia para simular a otra
// persona, también con `afterWrite`, que guarda justo después de una escritura (la relectura ya trae su cambio).
function versionedApi(initial: typeof page) {
  const backend = { current: initial, writes: [] as Array<{ version: number }>, afterWrite: undefined as (() => void) | undefined };
  const saved = () => {
    const version = backend.current.version;
    backend.afterWrite?.();
    return HttpResponse.json({ version });
  };
  const conflict = () => HttpResponse.json({ code: "General.ConcurrencyConflict", title: "Conflicto" },
    { status: 409, headers: { "Content-Type": "application/problem+json" } });
  server.use(
    http.get("/api/organization/public-page", () => HttpResponse.json(backend.current)),
    http.put("/api/organization/public-page", async ({ request }) => {
      const body = await request.json() as { version: number; name: string };
      backend.writes.push(body);
      if (body.version !== backend.current.version) return conflict();
      backend.current = { ...backend.current, name: body.name, version: backend.current.version + 1 };
      return saved();
    }),
    http.post("/api/organization/public-page/publish", async ({ request }) => {
      const body = await request.json() as { version: number };
      backend.writes.push(body);
      if (body.version !== backend.current.version) return conflict();
      backend.current = { ...backend.current, isPublished: true, version: backend.current.version + 1 };
      return saved();
    }),
  );
  return backend;
}

function subline() {
  return screen.getByRole("heading", { level: 1, name: "Página pública" }).parentElement!.querySelector<HTMLElement>("[data-slot='page-subline']")!;
}

beforeEach(async () => {
  await configureI18n(referenceDataFixture().cultures);
  await changeCulture("es-AR");
  server.use(http.get("/api/public-site/slug-availability", () => HttpResponse.json({ availability: "Available" })));
});

describe("PublicPagePage (tablero Pagina-Org)", () => {
  it("D05 distingue la lectura del logo del guardado y no envía un borrador a medio cargar", async () => {
    const user = userEvent.setup();
    const backend = versionedApi(page);
    renderRouteWithProviders("/org/pagina", { as: "business-e6-admin" });
    const name = await screen.findByRole("textbox", { name: "Nombre de la página" });
    const save = screen.getByRole("button", { name: "Guardar cambios" });
    expect(save).toBeDisabled();
    await user.type(name, " Sur");
    expect(save).toBeEnabled();
    const read = FileReader.prototype.readAsDataURL;
    let release!: () => void;
    const reader = vi.spyOn(FileReader.prototype, "readAsDataURL").mockImplementationOnce(function (this: FileReader, file) {
      release = () => read.call(this, file);
    });
    try {
      await user.upload(screen.getByLabelText("Subir imagen"), new File(["a"], "logo.png", { type: "image/png" }));
      expect(save).toBeDisabled();
      expect(save).toHaveAccessibleName("Cargando…");
      expect(screen.getByRole("button", { name: "Descartar cambios" })).toBeDisabled();
      fireEvent.submit(screen.getByRole("form", { name: "Página pública" }));
      await user.click(save);
      expect(backend.writes).toHaveLength(0);
      release();
      await waitFor(() => expect(save).toBeEnabled());
      await user.click(save);
      await waitFor(() => expect(backend.writes).toMatchObject([{ name: "Grupo Delta Sur", logoBase64: "YQ==" }]));
    } finally {
      reader.mockRestore();
    }
  });

  it("D05 protege los campos, el logo y el descarte mientras espera el PUT y no reenvía", async () => {
    const user = userEvent.setup();
    const current = { ...page, logoDataUri: "data:image/png;base64,YQ==" };
    const versions: number[] = [];
    let release!: () => void;
    const pending = new Promise<void>((resolve) => { release = resolve; });
    server.use(
      http.get("/api/organization/public-page", () => HttpResponse.json(current)),
      http.put("/api/organization/public-page", async ({ request }) => {
        const body = await request.json() as { name: string; version: number };
        versions.push(body.version);
        await pending;
        current.name = body.name;
        current.version = body.version + 1;
        return HttpResponse.json({ version: current.version });
      }),
    );
    renderRouteWithProviders("/org/pagina", { as: "business-e6-admin" });
    const name = await screen.findByRole("textbox", { name: "Nombre de la página" });
    const discard = screen.getByRole("button", { name: "Descartar cambios" });
    await user.type(name, " Sur");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    try {
      await waitFor(() => expect(versions).toEqual([8]));
      await user.type(name, " Norte");
      expect.soft(name).toHaveValue("Grupo Delta Sur");
      expect.soft(discard).toBeDisabled();
      expect.soft(screen.getByRole("button", { name: "Guardando…" })).toBeDisabled();
      for (const input of screen.getAllByRole("textbox")) expect.soft(input).toBeDisabled();
      expect.soft(screen.getByLabelText("Subir imagen")).toBeDisabled();
      expect.soft(screen.getByRole("button", { name: "Quitar imagen" })).toBeDisabled();
      fireEvent.submit(screen.getByRole("form", { name: "Página pública" }));
      await user.click(discard);
      expect.soft(name).toHaveValue("Grupo Delta Sur");
    } finally {
      release();
    }
    await waitFor(() => expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeDisabled());
    expect(versions).toEqual([8]);
    expect(name).toHaveValue("Grupo Delta Sur");
    expect(discard).toBeEnabled();
    await user.type(name, " 2");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(versions).toEqual([8, 9]));
  });

  it("D05 y D06: distingue la organización, la versión que se publica y los cambios locales de la vista previa", async () => {
    const user = userEvent.setup();
    const calls: string[] = [];
    api({ ...page, isPublished: false }, calls);
    renderRouteWithProviders("/org/pagina", { as: "business-e6-admin" });
    const name = await screen.findByRole("textbox", { name: "Nombre de la página" });
    await user.clear(name);
    await user.type(name, "Mi vista local");
    expect(subline()).toHaveTextContent("Empresa A · Borrador");
    expect(within(subline()).getByText("Borrador", { exact: true })).toBeVisible();
    expect(subline().closest('[data-slot="page-cover"]')).toBeVisible();
    expect(screen.getByText("Al publicar se usa la versión guardada.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Guardar cambios" }).closest('[data-slot="page-actions"]')).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Vista previa" }));
    const preview = await screen.findByRole("dialog", { name: "Vista previa" });
    expect(preview).toHaveTextContent("Mi vista local");
    expect(preview).not.toHaveTextContent("Empresa A");
    await user.click(within(preview.querySelector<HTMLElement>("[data-slot=dialog-footer]")!).getByRole("button", { name: "Cerrar" }));
    expect(calls).toEqual([]);
  });

  it("D07: editar la dirección no cambia lo que se abre y cancelar el retiro no escribe", async () => {
    const user = userEvent.setup();
    const calls: string[] = [];
    api(page, calls);
    renderRouteWithProviders("/org/pagina", { as: "business-e6-admin" });
    const slug = await screen.findByRole("textbox", { name: "Dirección de la página" });
    await user.clear(slug);
    await user.type(slug, "nuevo");
    expect(screen.getByText("La página sigue visible en grupo-delta.localtest.me:5174 hasta que guardes la nueva dirección.")).toBeVisible();
    expect(screen.getByRole("link", { name: "Ver página" })).toHaveAttribute("href", "https://grupo-delta.localtest.me:5174/");
    await user.click(screen.getByRole("switch"));
    const dialog = await screen.findByRole("dialog", { name: "¿Despublicar la página?" });
    expect(dialog).toHaveTextContent("grupo-delta.localtest.me:5174");
    await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));
    expect(slug).toHaveValue("nuevo");
    expect(slug).toHaveAccessibleDescription(".localtest.me:5174");
    expect(calls).toEqual([]);
  });

  it("D08: una relectura no reemplaza la dirección ni la versión del retiro abierto", async () => {
    const user = userEvent.setup();
    const backend = versionedApi(page);
    server.use(http.post("/api/organization/public-page/unpublish", async ({ request }) => {
      const body = await request.json() as { version: number };
      backend.writes.push(body);
      return HttpResponse.json({ code: "General.ConcurrencyConflict" }, { status: 409, headers: { "Content-Type": "application/problem+json" } });
    }));
    const { queryClient } = renderRouteWithProviders("/org/pagina", { as: "business-e6-admin" });
    await user.click(await screen.findByRole("switch"));
    const dialog = await screen.findByRole("dialog", { name: "¿Despublicar la página?" });
    backend.current = { ...page, slug: "otro", version: 9 };
    await act(() => queryClient.invalidateQueries({ queryKey: ["organization-public-page"] }));
    await waitFor(() => expect(screen.getByText("Ver página").closest("a")).toHaveAttribute("href", "https://otro.localtest.me:5174/"));
    expect(dialog).toHaveTextContent("grupo-delta.localtest.me:5174");
    await user.click(within(dialog).getByRole("button", { name: "Despublicar" }));
    await waitFor(() => expect(backend.writes).toEqual([{ version: 8 }]));
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    expect(screen.getByRole("switch")).toBeChecked();
  });

  it("la descripción limita el pegado al máximo que acepta el servidor", async () => {
    api(page);
    renderRouteWithProviders("/org/pagina", { as: "business-e6-admin" });
    const description = await screen.findByRole("textbox", { name: "Descripción" });
    expect(description).toHaveAttribute("maxlength", "500");
    const user = userEvent.setup();
    await user.clear(description);
    await user.click(description);
    await user.paste("x".repeat(600));
    expect(description).toHaveValue("x".repeat(500));
  });
  // Tablero M-Pagina-Org: en el teléfono, grupos con el título gris y tarjetas blancas sobre gris; «Ver página» en
  // texto en la barra, el estado debajo del título y «Descartar cambios» y «Guardar cambios» fijos abajo.
  it("en el teléfono son grupos sobre gris, con «Ver página» en la barra", async () => {
    const restore = asPhone();
    try {
      api(page);
      renderRouteWithProviders("/org/pagina", { as: "business-e6-admin" });

      await screen.findByRole("switch", { name: "Visible en grupo-delta.localtest.me:5174" });
      const bar = screen.getByRole("heading", { level: 1, name: "Página pública" }).closest("header")!;
      expect(bar).toHaveTextContent("Publicada");
      expect(within(bar).getByRole("link", { name: "Ver página" })).toHaveClass("text-[0.96875rem]", "text-[var(--marca-tx)]");
      expect(screen.getByRole("heading", { level: 2, name: "Publicación" })).toHaveClass("text-[0.84375rem]");
      expect(screen.getByRole("switch")).toHaveClass("max-md:data-[size=default]:w-12.5");
      const fixed = screen.getByRole("button", { name: "Guardar cambios" }).parentElement!;
      expect(fixed).toHaveAttribute("data-slot", "fixed-actions");
      expect(within(fixed).getByRole("button", { name: "Descartar cambios" })).toBeVisible();
      expect(within(fixed).queryByRole("link", { name: "Ver página" })).not.toBeInTheDocument();
    } finally {
      restore();
    }
  });

  it("publicada: el interruptor de «Publicación» está prendido y apagarlo pide confirmación", async () => {
    const user = userEvent.setup();
    const calls: string[] = [];
    api(page, calls);
    const { container } = renderRouteWithProviders("/org/pagina", { as: "business-e6-admin" });

    const visible = await screen.findByRole("switch", { name: "Visible en grupo-delta.localtest.me:5174" });
    expect(visible).toBeChecked();
    // Tablero Pagina-Org (.w-it, .w-sw y .o-logo-chico): la fila de «Publicación» mide 56 como mínimo; el interruptor, 36
    // por 20, gris claro si está apagado; el logo, 40 con radio 10 y la sigla en 14.
    expect(visible.parentElement).toHaveClass("min-h-14");
    expect(visible).toHaveClass("data-[size=default]:w-9", "data-[size=default]:h-5", "data-[state=unchecked]:bg-[var(--borde2)]");
    expect(screen.getByText("GD")).toHaveClass("size-10", "rounded-[0.625rem]", "text-[0.875rem]");
    expect(subline()).toHaveTextContent(/^Empresa A · Publicada$/);
    expect(screen.getByRole("link", { name: "Ver página" })).toHaveAttribute("href", "https://grupo-delta.localtest.me:5174/");
    expect(screen.queryByRole("button", { name: "Despublicar" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeDisabled();
    expect(await axe(container)).toHaveNoViolations();

    await user.click(visible);
    const dialog = await screen.findByRole("dialog", { name: "¿Despublicar la página?" });
    expect(dialog).toHaveTextContent("Deja de verse en grupo-delta.localtest.me:5174. La podés volver a publicar cuando quieras.");
    await user.click(within(dialog).getByRole("button", { name: "Despublicar" }));
    await waitFor(() => expect(calls).toEqual(["unpublish {\"version\":8}"]));
    expect(await screen.findByText("Despublicamos tu página.")).toBeVisible();
  });

  // «Criterio · Avisos» (Pantalla de error): si la página no carga, no se puede mostrar nada; «Reintentar» la vuelve a pedir.
  it("si la página no carga, dice que no se pudo abrir y «Reintentar» la vuelve a pedir", async () => {
    const user = userEvent.setup();
    let fail = true;
    server.use(http.get("/api/organization/public-page", () => fail
      ? HttpResponse.json({ status: 500, title: "Error", traceId: "00-abc-01" }, { status: 500 })
      : HttpResponse.json(page)));
    renderRouteWithProviders("/org/pagina", { as: "business-e6-admin" });

    expect(await screen.findByRole("heading", { name: "No pudimos abrir esta pantalla" })).toBeVisible();
    fail = false;
    await user.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByRole("textbox", { name: "Nombre de la página" })).toHaveValue("Grupo Delta");
  });

  it("borrador: prender el interruptor publica al momento", async () => {
    const user = userEvent.setup();
    const calls: string[] = [];
    api({ ...page, isPublished: false }, calls);
    renderRouteWithProviders("/org/pagina", { as: "business-e6-admin" });

    const visible = await screen.findByRole("switch", { name: "Visible en grupo-delta.localtest.me:5174" });
    expect(visible).not.toBeChecked();
    expect(subline()).toHaveTextContent(/^Empresa A · Borrador$/);
    expect(screen.getByRole("button", { name: "Vista previa" })).toBeVisible();
    await user.click(visible);
    await waitFor(() => expect(calls).toEqual(["publish {\"version\":8}"]));
    expect(await screen.findByText("Publicamos tu página.")).toBeVisible();
  });

  // Tablero Pagina-Org («Borrador: vista previa», v107): «Vista previa» abre el diálogo de 640 con la tarjeta de la
  // página pública sobre su fondo. La tarjeta lleva solo lo que la organización cargó (acá, sin sitio web), lo que está
  // escrito aunque no esté guardado, e «Ingresá para continuar» sin acción. «Cerrar», el principal, la cierra.
  it("borrador: «Vista previa» muestra la tarjeta con los datos cargados y «Cerrar» la cierra", async () => {
    const user = userEvent.setup();
    api({ ...page, isPublished: false, contactPhone: "+541143215678", address: "Av. Corrientes 1234, piso 5, Buenos Aires" });
    renderRouteWithProviders("/org/pagina", { as: "business-e6-admin" });

    const description = await screen.findByRole("textbox", { name: "Descripción" });
    await user.clear(description);
    await user.type(description, "Grupo Delta y sus empresas, en un solo lugar.");
    await user.click(screen.getByRole("button", { name: "Vista previa" }));
    const preview = await screen.findByRole("dialog", { name: "Vista previa" });
    expect(preview).toHaveClass("md:max-w-160");
    expect(await within(preview).findByText("011 4321-5678")).toBeVisible();
    expect(within(preview).getByRole("heading", { level: 1, name: "Grupo Delta" })).toBeVisible();
    expect(within(preview).getByText("Grupo Delta y sus empresas, en un solo lugar.")).toBeVisible();
    expect(within(preview).getAllByRole("listitem").map((row) => row.textContent)).toEqual([
      "DirecciónAv. Corrientes 1234, piso 5, Buenos Aires", "Teléfono011 4321-5678", "Correocontacto@example.test",
    ]);
    expect(within(preview).getByText("Ingresá para continuar")).toBeVisible();
    expect(within(preview).queryByRole("link")).not.toBeInTheDocument();
    expect(await axe(preview)).toHaveNoViolations();

    const close = within(preview.querySelector<HTMLElement>("[data-slot='dialog-footer']")!).getByRole("button", { name: "Cerrar" });
    expect(close).not.toHaveClass("border-[var(--borde2)]");
    await user.click(close);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  // Tablero M-Pagina-Org («Borrador: vista previa», v107): en el teléfono, «Vista previa» va en la barra y abre la hoja
  // desde abajo, con la tarjeta de M-Pagina-Publica y «Cerrar» a lo ancho.
  it("en el teléfono, «Vista previa» abre la hoja desde abajo con la tarjeta y «Cerrar»", async () => {
    const restore = asPhone();
    try {
      const user = userEvent.setup();
      api({ ...page, isPublished: false });
      renderRouteWithProviders("/org/pagina", { as: "business-e6-admin" });

      await screen.findByRole("switch", { name: "Visible en grupo-delta.localtest.me:5174" });
      const bar = screen.getByRole("heading", { level: 1, name: "Página pública" }).closest("header")!;
      await user.click(within(bar).getByRole("button", { name: "Vista previa" }));
      const sheet = await screen.findByRole("dialog", { name: "Vista previa" });
      expect(sheet).toHaveClass("bottom-0", "rounded-t-[1.25rem]");
      // M-Pagina-Org (v108): la hoja arranca debajo de la barra de estado, a 52 de arriba, y lo que se desplaza es el cuerpo
      // con la tarjeta; el título y «Cerrar» quedan quietos.
      expect(sheet).toHaveClass("max-md:top-13", "max-md:flex", "max-md:flex-col", "max-md:overflow-hidden");
      const body = within(sheet).getByRole("heading", { level: 1, name: "Grupo Delta" }).closest("[data-slot='preview-body']");
      expect(body).toHaveClass("max-md:min-h-0", "max-md:flex-1", "max-md:overflow-y-auto");
      expect(within(sheet).getByRole("heading", { level: 1, name: "Grupo Delta" })).toHaveClass("max-md:text-[1.625rem]");
      expect(within(sheet).getAllByRole("listitem").map((row) => row.textContent)).toEqual(["Correocontacto@example.test"]);
      const footer = sheet.querySelector<HTMLElement>("[data-slot='dialog-footer']")!;
      expect(footer).toHaveClass("max-md:[&_button]:flex-1");
      const close = within(footer).getByRole("button", { name: "Cerrar" });
      expect(await axe(sheet)).toHaveNoViolations();
      await user.click(close);
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    } finally {
      restore();
    }
  });

  it("despublicada por la plataforma: interruptor trabado y la ⓘ abre el aviso con motivo, fecha y pasos", async () => {
    const user = userEvent.setup();
    api({ ...page, isPublished: false, publishBlockedAtUtc: "2026-09-26T15:00:00Z", publishBlockedReason: "Datos de contacto falsos" });
    renderRouteWithProviders("/org/pagina", { as: "business-e6-admin" });

    // «Criterio · Avisos»: lo que no se puede usar queda apagado y abre lo mismo que el ⓘ; no se apaga del todo, así se
    // puede tocar (y enfocar) para saber por qué.
    const toggle = await screen.findByRole("switch", { name: "Visible en grupo-delta.localtest.me:5174" });
    expect(toggle).toHaveAttribute("aria-disabled", "true");
    expect(toggle).not.toBeDisabled();
    expect(subline()).toHaveTextContent(/^Empresa A · Despublicada por la plataforma$/);
    // Tablero Pagina-Org (.o-fila-tit, .o-i): la ⓘ va a 6 de la dirección, en su mismo grupo, y el interruptor aparte; en
    // el teléfono la dirección entra entera.
    const info = screen.getByRole("button", { name: "Ver el motivo y qué podés hacer" });
    expect(info.parentElement).toHaveClass("gap-1.5", "min-w-0");
    expect(info.previousElementSibling).toHaveTextContent("Visible en grupo-delta.localtest.me:5174");
    await user.click(info);
    const notice = await screen.findByRole("dialog", { name: "Página despublicada" });
    expect(notice).toHaveTextContent("Datos de contacto falsos");
    // Como el tablero: el motivo en bordó y negrita; los números de los pasos en un círculo gris relleno.
    expect(within(notice).getByText("Datos de contacto falsos")).toHaveClass("font-semibold");
    expect(within(notice).getByText("Datos de contacto falsos").closest("[class*='peligro-tx']")).not.toBeNull();
    for (const number of notice.querySelectorAll("[data-step-number]")) expect(number).toHaveClass("bg-[var(--s3)]");
    expect(notice).toHaveTextContent("Despublicada por la plataforma el 26/09/2026");
    expect(notice).toHaveTextContent("Qué podés hacer");
    expect(within(notice).getAllByRole("listitem").map((item) => item.textContent?.replace(/^\d/, ""))).toEqual(["Corregí los datos de la página", "Pedí a la plataforma que la habilite"]);
    await user.click(within(notice).getByRole("button", { name: "Entendido" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Página despublicada" })).not.toBeInTheDocument());
  });

  // «Criterio · Avisos»: el interruptor trabado abre el mismo aviso que la ⓘ y no publica.
  it("despublicada por la plataforma: tocar el interruptor trabado abre el aviso y no publica", async () => {
    const user = userEvent.setup();
    const calls: string[] = [];
    api({ ...page, isPublished: false, publishBlockedAtUtc: "2026-09-26T15:00:00Z", publishBlockedReason: "Datos de contacto falsos" }, calls);
    renderRouteWithProviders("/org/pagina", { as: "business-e6-admin" });

    const toggle = await screen.findByRole("switch", { name: "Visible en grupo-delta.localtest.me:5174" });
    await user.click(toggle);
    const notice = await screen.findByRole("dialog", { name: "Página despublicada" });
    expect(notice).toHaveTextContent("Datos de contacto falsos");
    expect(toggle).toHaveAttribute("aria-checked", "false");
    expect(calls).toEqual([]);
  });

  // Sin dirección guardada la página no se puede publicar: el interruptor queda trabado y, con la ⓘ, abre su aviso con
  // el motivo y qué hacer.
  it("sin dirección: el interruptor trabado y la ⓘ abren el aviso de la dirección y no publica", async () => {
    const user = userEvent.setup();
    const calls: string[] = [];
    api({ ...page, slug: null as unknown as string, isPublished: false }, calls);
    renderRouteWithProviders("/org/pagina", { as: "business-e6-admin" });

    const toggle = await screen.findByRole("switch", { name: "Sin dirección guardada" });
    expect(toggle).toHaveAttribute("aria-disabled", "true");
    await user.click(toggle);
    const notice = await screen.findByRole("dialog", { name: "Página sin dirección" });
    expect(notice).toHaveTextContent("Para publicarla, la página necesita una dirección.");
    expect(within(notice).getAllByRole("listitem").map((item) => item.textContent?.replace(/^\d/, ""))).toEqual(["Elegí la dirección de la página", "Guardá los cambios"]);
    expect(calls).toEqual([]);
    await user.click(within(notice).getByRole("button", { name: "Entendido" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Página sin dirección" })).not.toBeInTheDocument());

    await user.click(screen.getByRole("button", { name: "Ver el motivo y qué podés hacer" }));
    expect(await screen.findByRole("dialog", { name: "Página sin dirección" })).toBeVisible();
  });

  // Paquete 2: Página pública también avisa con el cartel de concurrencia, debajo de la banda, y no con un aviso
  // que se va solo.
  it("si otra persona cambió la página, muestra el cartel y conserva lo escrito", async () => {
    const user = userEvent.setup();
    api(page);
    server.use(http.put("/api/organization/public-page", () => HttpResponse.json(
      { code: "General.ConcurrencyConflict", title: "Conflicto" }, { status: 409, headers: { "Content-Type": "application/problem+json" } })));
    renderRouteWithProviders("/org/pagina", { as: "business-e6-admin" });

    const name = await within(await screen.findByRole("region", { name: "Página" })).findByRole("textbox", { name: "Nombre de la página" });
    await user.clear(name);
    await user.type(name, "Grupo Delta Norte");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

    expect(await screen.findByText("Otra persona cambió esto mientras lo editabas.")).toBeVisible();
    expect(name).toHaveValue("Grupo Delta Norte");
    await user.click(screen.getByRole("button", { name: "Seguir editando" }));
    expect(screen.queryByText("Otra persona cambió esto mientras lo editabas.")).not.toBeInTheDocument();
  });

  // Tableros Pagina-Org y Avisos: con cambios, la banda sigue diciendo solo el estado (nunca «Cambios sin guardar», base de
  // la 12) y un enlace del menú pregunta «¿Salir sin guardar?».
  it("con cambios, la banda no dice «Cambios sin guardar» y salir pregunta antes", async () => {
    const user = userEvent.setup();
    api(page);
    const { router } = renderRouteWithProviders("/org/pagina", { as: "business-e6-admin" });

    const name = await within(await screen.findByRole("region", { name: "Página" })).findByRole("textbox", { name: "Nombre de la página" });
    expect(subline()).toHaveTextContent(/^Empresa A · Publicada$/);
    await user.clear(name);
    await user.type(name, "Grupo Delta Norte");
    expect(subline()).toHaveTextContent(/^Empresa A · Publicada$/);

    await user.click(screen.getByRole("link", { name: "Empresas" }));
    expect(await screen.findByRole("dialog", { name: "¿Salir sin guardar?" })).toBeVisible();
    expect(router.state.location.pathname).toBe("/org/pagina");
  });

  // «Criterio · Avisos y errores»: el error de un formulario va en su franja, no en un aviso abajo.
  it("un error al guardar va en la franja del formulario, no en un aviso", async () => {
    const user = userEvent.setup();
    api(page);
    server.use(http.put("/api/organization/public-page", () => HttpResponse.json(
      { code: "Tenancy.TenantSlug.Taken", title: "Conflicto", detail: "Esta dirección ya está en uso." },
      { status: 409, headers: { "Content-Type": "application/problem+json" } })));
    renderRouteWithProviders("/org/pagina", { as: "business-e6-admin" });

    const name = await within(await screen.findByRole("region", { name: "Página" })).findByRole("textbox", { name: "Nombre de la página" });
    await user.clear(name);
    await user.type(name, "Grupo Delta Norte");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

    const message = await screen.findByText("Esta dirección ya está en uso.");
    expect(message.closest("[role='alert']")).not.toBeNull();
    expect(message.closest("[data-sonner-toast]")).toBeNull();
    expect(screen.getAllByText("Esta dirección ya está en uso.")).toHaveLength(1);
    expect(name).toHaveValue("Grupo Delta Norte");
  });

  it("el logo va en «Página», el contacto en «Contacto», y guarda con la versión actual", async () => {
    const user = userEvent.setup();
    let updateBody: unknown;
    const checkedSlugs: string[] = [];
    api({ ...page, contactPhone: "+541143215678" as never });
    server.use(
      http.get("/api/public-site/slug-availability", ({ request }) => {
        const slug = new URL(request.url).searchParams.get("slug") ?? "";
        checkedSlugs.push(slug);
        return HttpResponse.json({ slug, availability: "Available" });
      }),
      http.put("/api/organization/public-page", async ({ request }) => { updateBody = await request.json(); return HttpResponse.json({ version: 9 }); }),
    );
    renderRouteWithProviders("/org/pagina", { as: "business-e6-admin" });

    const pageBox = await screen.findByRole("region", { name: "Página" });
    expect(within(pageBox).getByText("Logo")).toBeVisible();
    // Sin imagen, la inicial de cada palabra, como el tablero («GD»).
    expect(within(pageBox).getByText("GD")).toBeVisible();
    expect(within(pageBox).getByText("Subir imagen")).toBeVisible();
    expect(within(pageBox).getByText(".localtest.me:5174")).toBeVisible();
    expect(screen.getByRole("region", { name: "Contacto" })).toBeVisible();
    expect(screen.queryByRole("region", { name: "Logo" })).not.toBeInTheDocument();
    // Tablero Pagina-Org: la caja de «Descripción» crece con el texto y no tiene el tirador para cambiarle el tamaño.
    const description = within(pageBox).getByRole("textbox", { name: "Descripción" });
    expect(description).toHaveClass("resize-none");
    expect(description).not.toHaveClass("resize-y");

    const slug = within(pageBox).getByRole("textbox", { name: "Dirección de la página" });
    await user.clear(slug);
    await user.type(slug, "grupo-nuevo");
    await waitFor(() => expect(checkedSlugs.at(-1)).toBe("grupo-nuevo"), { timeout: 3_000 });
    // Teléfono como país + número (telefonos.md): el E.164 guardado se edita en formato nacional.
    const phone = within(screen.getByRole("region", { name: "Contacto" })).getByRole("textbox", { name: "Teléfono" });
    expect(phone).toHaveValue("011 4321-5678");
    await user.clear(phone);
    await user.type(phone, "011 4321-5679");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(updateBody).toMatchObject({ slug: "grupo-nuevo", version: 8, removeLogo: false,
      contactPhone: { country: "AR", number: "011 4321-5679" } }));
    expect(await screen.findByText("Guardamos la página.")).toBeVisible();
  });

  // concurrencia.md (E7): la relectura de fondo trae la descripción que cambió otra persona, pero la ficha sigue con lo
  // que se empezó a editar; el guardado manda la versión de eso y sale el 409 en vez de volver la descripción atrás.
  it("una relectura de fondo no cambia la versión que manda el guardado: sale el 409 y no pisa lo de la otra persona", async () => {
    const user = userEvent.setup();
    const backend = versionedApi(page);
    const { queryClient } = renderRouteWithProviders("/org/pagina", { as: "business-e6-admin" });
    const name = await within(await screen.findByRole("region", { name: "Página" })).findByRole("textbox", { name: "Nombre de la página" });

    backend.current = { ...page, description: "Lo cambió otra persona.", version: 9 };
    await act(() => queryClient.invalidateQueries({ queryKey: ["organization-public-page"] }));
    await user.clear(name);
    await user.type(name, "Grupo Delta Norte");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

    expect(await screen.findByText("Otra persona cambió esto mientras lo editabas.")).toBeVisible();
    expect(backend.writes).toEqual([expect.objectContaining({ name: "Grupo Delta Norte", description: "Servicios del grupo", version: 8 })]);
  });

  it.each(["guardar", "publicar"] as const)("espera la relectura de %s antes de permitir otra escritura propia", async (first) => {
    const user = userEvent.setup();
    const backend = versionedApi({ ...page, isPublished: false });
    let release!: () => void;
    let reading!: () => void;
    const pendingRead = new Promise<void>((resolve) => { release = resolve; });
    const readStarted = new Promise<void>((resolve) => { reading = resolve; });
    server.use(http.get("/api/organization/public-page", async () => {
      if (backend.current.version > page.version) { reading(); await pendingRead; }
      return HttpResponse.json(backend.current);
    }));
    renderRouteWithProviders("/org/pagina", { as: "business-e6-admin" });
    const name = await screen.findByRole("textbox", { name: "Nombre de la página" });
    await user.clear(name);
    await user.type(name, "Delta Norte");
    const toggle = screen.getByRole("switch", { name: "Visible en grupo-delta.localtest.me:5174" });
    try {
      await user.click(first === "guardar" ? screen.getByRole("button", { name: "Guardar cambios" }) : toggle);
      await readStarted;
      expect(toggle).toBeDisabled();
      expect(screen.getByRole("button", { name: "Guardando…" })).toBeDisabled();
      expect(backend.writes.map((write) => write.version)).toEqual([8]);
      release();
      await waitFor(() => expect(toggle).not.toBeDisabled());
      await user.click(first === "guardar" ? toggle : screen.getByRole("button", { name: "Guardar cambios" }));
      await waitFor(() => expect(backend.writes.map((write) => write.version)).toEqual([8, 9]));
      await waitFor(() => { expect(toggle).not.toBeDisabled(); expect(toggle).toHaveAttribute("aria-checked", "true"); });
      expect(screen.queryByText("Otra persona cambió esto mientras lo editabas.")).not.toBeInTheDocument();
    } finally {
      release();
    }
  });

  // Publicar se aplica al momento y parte de lo que se está editando: la versión que respondió pasa a ser la base, lo
  // escrito se conserva y «Guardar cambios» no choca con la escritura propia.
  it("publicar con cambios sin guardar no hace chocar después a «Guardar cambios»", async () => {
    const user = userEvent.setup();
    const backend = versionedApi({ ...page, isPublished: false });
    renderRouteWithProviders("/org/pagina", { as: "business-e6-admin" });
    const name = await within(await screen.findByRole("region", { name: "Página" })).findByRole("textbox", { name: "Nombre de la página" });
    await user.clear(name);
    await user.type(name, "Grupo Delta Norte");

    await user.click(screen.getByRole("switch", { name: "Visible en grupo-delta.localtest.me:5174" }));
    expect(await screen.findByText("Publicamos tu página.")).toBeVisible();
    await waitFor(() => expect(subline()).toHaveTextContent(/^Empresa A · Publicada$/));
    expect(name).toHaveValue("Grupo Delta Norte");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

    expect(await screen.findByText("Guardamos la página.")).toBeVisible();
    expect(backend.writes.map((write) => write.version)).toEqual([8, 9]);
    expect(screen.queryByText("Otra persona cambió esto mientras lo editabas.")).not.toBeInTheDocument();
  });

  // concurrencia.md (E7): después de guardar, la base es la versión que respondió el guardado. Si otra persona guardó
  // justo después, la relectura trae su cambio con otra versión: no pisa lo que se ve y el próximo guardado da 409.
  it("después de guardar, el próximo guardado manda la versión que respondió el guardado, no la de la relectura", async () => {
    const user = userEvent.setup();
    const backend = versionedApi(page);
    backend.afterWrite = () => { backend.current = { ...backend.current, description: "Lo cambió otra persona.", version: backend.current.version + 1 }; };
    renderRouteWithProviders("/org/pagina", { as: "business-e6-admin" });
    const name = await within(await screen.findByRole("region", { name: "Página" })).findByRole("textbox", { name: "Nombre de la página" });
    await user.clear(name);
    await user.type(name, "Grupo Delta Norte");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    expect(await screen.findByText("Guardamos la página.")).toBeVisible();

    backend.afterWrite = undefined;
    await user.type(name, " y Sur");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

    expect(await screen.findByText("Otra persona cambió esto mientras lo editabas.")).toBeVisible();
    expect(screen.getByRole("textbox", { name: "Descripción" })).toHaveValue("Servicios del grupo");
    expect(backend.writes.map((write) => write.version)).toEqual([8, 9]);
  });

  // Publicar también responde la versión nueva: si partió de lo que se está editando, esa es la base. La relectura con
  // otra versión trae el cambio de otra persona y «Guardar cambios» da 409.
  it("después de publicar, «Guardar cambios» manda la versión que respondió la publicación, no la de la relectura", async () => {
    const user = userEvent.setup();
    const backend = versionedApi({ ...page, isPublished: false });
    backend.afterWrite = () => { backend.current = { ...backend.current, description: "Lo cambió otra persona.", version: backend.current.version + 1 }; };
    renderRouteWithProviders("/org/pagina", { as: "business-e6-admin" });
    const name = await within(await screen.findByRole("region", { name: "Página" })).findByRole("textbox", { name: "Nombre de la página" });
    await user.clear(name);
    await user.type(name, "Grupo Delta Norte");

    await user.click(screen.getByRole("switch", { name: "Visible en grupo-delta.localtest.me:5174" }));
    expect(await screen.findByText("Publicamos tu página.")).toBeVisible();
    backend.afterWrite = undefined;
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

    expect(await screen.findByText("Otra persona cambió esto mientras lo editabas.")).toBeVisible();
    expect(backend.writes.map((write) => write.version)).toEqual([8, 9]);
  });
});
