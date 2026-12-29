/** MO1–4 y MO7. La elección queda local hasta guardar y la recuperación conserva el alcance y la versión de la lectura. */
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { assistantProposalQueryKey } from "@/shared/assistant-actions";
import { configureI18n, changeCulture } from "@/shared/i18n";
import { businessE6Admin } from "@/test/mocks/currentUsers";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { server } from "@/test/mocks/server";
import { atWidth } from "@/test/utils/phone";
import { renderRouteWithProviders } from "@/test/utils/renderWithProviders";
import { brandReadKey } from "../api/brand";

const path = "/api/organization/brand";
const saved = {
  version: 6, font: "inter",
  colors: { primary: "#00529A", menu: "#FFFFFF", menuAccent: null, topBar: "#00529A", header: null, alternateRow: null },
};
const brand = { ...saved, id: businessE6Admin.activeTenantId, adjustments: [],
  savedAtUtc: "2026-12-14T13:42:00Z", savedBy: "Lucía Fernández",
  revisions: [
    { ...saved, number: 7, savedAtUtc: "2026-12-14T13:42:00Z", savedBy: "Lucía Fernández" },
    { ...saved, number: 6, colors: { primary: "#A4452C" }, font: "public-sans", savedAtUtc: "2026-12-02T12:15:00Z", savedBy: "Tomás Acosta" },
  ] };
const code = () => screen.findByLabelText("Código de Color principal");
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const save = () => button("Guardar cambios");
const render = (suffix = "") => renderRouteWithProviders("/org/marca" + suffix, { as: "business-e6-admin" });
const permission = (organization: string[]) => ({ ...businessE6Admin, permissions: organization,
  effectivePermissions: { ...businessE6Admin.effectivePermissions, organization } });

function acceptWrites() {
  let current = brand;
  const writes: unknown[] = [];
  server.use(
    http.get(path, () => HttpResponse.json(current)),
    http.put(path, async ({ request }) => {
      const body = await request.json() as typeof saved;
      writes.push(body);
      current = { ...current, ...body, version: body.version + 1 };
      return HttpResponse.json({ version: current.version, adjustments: [] });
    }),
  );
  return writes;
}

beforeAll(async () => { await import("./BrandPage"); });
beforeEach(async () => {
  await configureI18n(referenceDataFixture().cultures);
  await changeCulture("es-AR");
  server.use(http.get(path, () => HttpResponse.json(brand)));
});

describe("Marca de la organización", () => {
  it.each([1440, 390, 320])("a %i permite cargar y corregir un código con avisos accesibles", async (width) => {
    const restore = atWidth(width);
    try {
      const { container } = render();
      const user = userEvent.setup();
      expect(await code()).toHaveValue(saved.colors.primary);
      expect(save()).toBeDisabled();
      expect(await axe(container)).toHaveNoViolations();
      fireEvent.change(await code(), { target: { value: "#12G" } });
      fireEvent.blur(await code());
      expect(await code()).toHaveAttribute("aria-invalid", "true");
      await user.click(save());
      expect(screen.getByRole("alert")).toHaveTextContent(/Tocá el cuadradito/);
      expect(await axe(container)).toHaveNoViolations();
      fireEvent.change(await code(), { target: { value: "a4452c" } });
      expect(screen.queryByText(/Tocá el cuadradito/)).toBeNull();
    } finally { restore(); }
  });

  it.each([1440, 390, 320])("a %i anuncia el contraste después de elegir y mantiene la pantalla accesible", async (width) => {
    const restore = atWidth(width);
    try {
      const { container } = render();
      fireEvent.change(await code(), { target: { value: "ffd400" } });
      fireEvent.blur(await code());
      expect(await code()).toHaveValue("#FFD400");
      await waitFor(() => expect(screen.getAllByText(/Los botones quedan.*#FFD400.*#7D6800/).some(
        (element) => element.getAttribute("role") === "status",
      )).toBe(true));
      expect(await axe(container)).toHaveNoViolations();
    } finally { restore(); }
  });

  it.each([1440, 390, 320])("a %i compara un ejemplo y permite recuperar el borrador", async (width) => {
    const restore = atWidth(width);
    try {
      render();
      const user = userEvent.setup();
      fireEvent.change(await code(), { target: { value: "ffd400" } });
      fireEvent.blur(await code());
      button("Terracota").focus();
      await user.keyboard("{Enter}");
      expect(await code()).not.toHaveValue("#FFD400");
      await user.click(button("La de ahora"));
      expect(button("La de ahora")).toHaveAttribute("aria-pressed", "true");
      await user.click(button("Volver a lo que tenías"));
      expect(await code()).toHaveValue("#FFD400");
      await user.click(button("Descartar cambios"));
      expect(await code()).toHaveValue(saved.colors.primary);
      expect(save()).toBeDisabled();
    } finally { restore(); }
  });

  it("elige con la muestra, cambia la letra, guarda para todos y deshace con la versión devuelta", async () => {
    const writes = acceptWrites();
    const user = userEvent.setup();
    render();
    await code();
    fireEvent.change(screen.getByLabelText("Color principal"), { target: { value: "#a4452c" } });
    await user.click(button(/^Letra/));
    await user.click(await screen.findByRole("option", { name: "Poppins" }));
    expect(writes).toEqual([]);
    await user.click(save());
    await user.click(await screen.findByRole("button", { name: "Deshacer" }));
    await waitFor(() => expect(writes).toEqual([
      { ...saved, colors: { ...saved.colors, primary: "#A4452C" }, font: "poppins" },
      { ...saved, version: 7 },
    ]));
  });

  it("Petróleo coincide con fábrica pero protege el borrador al salir y permite recuperarlo sin guardar", async () => {
    const writes = acceptWrites();
    server.use(http.get(path, () => HttpResponse.json({ ...brand, colors: {}, revisions: [], savedAtUtc: null, savedBy: null })));
    const user = userEvent.setup();
    const { router } = render();
    fireEvent.change(await code(), { target: { value: "ffd400" } });
    fireEvent.blur(await code());
    expect(save()).toBeEnabled();
    await user.click(button("Petróleo"));
    expect(save()).toBeDisabled();
    expect(screen.getByText(/Petróleo coincide con la marca actual/)).toBeVisible();
    expect(screen.queryByText(/Guardá para aplicarla/)).toBeNull();
    expect(button("Volver a lo que tenías")).toBeVisible();
    await act(() => router.navigate("/org/usuarios"));
    expect(await screen.findByRole("dialog", { name: "¿Salir sin guardar?" })).toBeVisible();
    await user.click(button("Seguir editando"));
    await user.click(button("Volver a lo que tenías"));
    expect(await code()).toHaveValue("#FFD400");
    expect(save()).toBeEnabled();
    expect(writes).toEqual([]);
  });

  it("carga una versión o la de fábrica sin guardar y la muestra sin la barra ni la letra heredadas", async () => {
    const writes = acceptWrites();
    const user = userEvent.setup();
    render();
    await code();
    await user.click(button(/Usar.*Tomás Acosta/));
    expect(await code()).toHaveValue("#A4452C");
    expect(button(/^Letra/)).toHaveTextContent("Public Sans");
    await user.click(button(/Usar.*fábrica/));
    await waitFor(() => expect(screen.getByRole("img", { name: /Cómo se ve la aplicación/ }).style.getPropertyValue("--cabecera-fondo")).not.toBe("#00529A"));
    expect(button(/^Letra/)).toHaveTextContent("Inter");
    expect(writes).toEqual([]);
    await user.click(save());
    await waitFor(() => expect(writes).toEqual([{ ...saved, colors: {
      primary: null, menu: null, menuAccent: null, topBar: null, header: null, alternateRow: null,
    } }]));
  });

  it("toma una marca nueva si no hay cambios, pero una relectura no pisa lo editado ni su versión", async () => {
    const writes = acceptWrites();
    const { queryClient } = render();
    const user = userEvent.setup();
    await code();
    const brandKey = brandReadKey(businessE6Admin.id, businessE6Admin.activeTenantId);
    const other = { ...brand, version: 7, colors: { ...brand.colors, primary: "#AC6611" } };
    act(() => { queryClient.setQueryData(brandKey, other); });
    await waitFor(async () => expect(await code()).toHaveValue("#AC6611"));
    await user.click(button("Terracota"));
    act(() => { queryClient.setQueryData(brandKey, { ...brand, version: 8 }); });
    await waitFor(() => expect(queryClient.getQueryData(brandKey)).toMatchObject({ version: 8 }));
    expect(await code()).toHaveValue("#A4452C");
    await user.click(save());
    await waitFor(() => expect(writes[0]).toMatchObject({ version: 7, colors: { primary: "#A4452C" } }));
  });

  it("409 permite conservar lo propio y no promueve a base la versión de otra persona", async () => {
    server.use(http.put(path, () => HttpResponse.json({ code: "General.ConcurrencyConflict", title: "Conflicto" }, { status: 409 })));
    const user = userEvent.setup();
    render();
    await code();
    await user.click(button("Terracota"));
    const chosen = (await code() as HTMLInputElement).value;
    await user.click(save());
    await user.click(await screen.findByRole("button", { name: "Seguir editando" }));
    expect(await code()).toHaveValue(chosen);
    await user.click(save());
    await user.click(await screen.findByRole("button", { name: "Ver lo nuevo" }));
    await user.click(await screen.findByRole("button", { name: "Salir sin guardar" }));
    await waitFor(() => expect(save()).toBeDisabled());
    expect(await code()).toHaveValue(saved.colors.primary);
  });

  it("si se retira gestión, borra el borrador y solo muestra lo guardado. Sin lectura cierra el editor", async () => {
    const { queryClient, container } = render();
    const user = userEvent.setup();
    await code();
    await user.click(button("Terracota"));
    act(() => { queryClient.setQueryData(currentUserQueryKey, permission(["settings.read"])); });
    expect(await screen.findByText(/La cambia quien tiene el permiso/)).toBeInTheDocument();
    expect(await code()).toHaveValue(saved.colors.primary);
    expect(screen.queryByRole("button", { name: "Guardar cambios" })).toBeNull();
    expect(await axe(container)).toHaveNoViolations();
    act(() => { queryClient.setQueryData(currentUserQueryKey, permission([])); });
    expect(await screen.findByText(/No tenés permiso/)).toBeInTheDocument();
    expect(screen.queryByText("Volver atrás")).toBeNull();
  });

  it.each(["cuenta", "organización"])("contexto al cambiar de %s en /me no conserva la ficha ni el borrador durante la relectura", async (kind) => {
    const { queryClient, container } = render();
    const user = userEvent.setup();
    await code();
    await user.click(button("Terracota"));
    const original = await code();
    expect(save()).toBeEnabled();
    const id = kind === "cuenta" ? businessE6Admin.activeTenantId : "empresa-b";
    const next = { ...businessE6Admin, activeTenantId: id, id: kind === "cuenta" ? "nueva-cuenta" : businessE6Admin.id,
      organizations: businessE6Admin.organizations.map((org) => ({ ...org, id, name: "Empresa B" })) };
    let release!: () => void;
    const pending = new Promise<void>((resolve) => { release = resolve; });
    server.use(http.get(path, async () => {
      await pending;
      return HttpResponse.json({ id, colors: { primary: "#247A55" }, version: 1, font: "inter", adjustments: [], revisions: [] });
    }));
    try {
      act(() => { queryClient.setQueryData(currentUserQueryKey, next); });
      await waitFor(() => expect(original).not.toBeInTheDocument());
      expect(screen.queryByRole("button", { name: "Guardar cambios" })).toBeNull();
      expect(screen.queryByText("Volver atrás")).toBeNull();
      expect(container.querySelector('[data-slot="form-skeleton"]')).not.toBeNull();
    } finally { release(); }
    await waitFor(async () => expect(await code()).toHaveValue("#247A55"));
    expect(save()).toBeDisabled();
  });

  it("rechaza el clic de guardado si /me ya cambió y el editor anterior sigue conectado", async () => {
    const writes = acceptWrites();
    const { queryClient } = render();
    await code();
    await userEvent.setup().click(button("Terracota"));
    const submit = save();
    expect(submit).toBeEnabled();
    act(() => {
      queryClient.setQueryData(currentUserQueryKey, permission(["settings.read"]));
      fireEvent.click(submit);
    });
    await screen.findByText(/La cambia quien tiene el permiso/);
    expect(writes).toEqual([]);
  });

  it("contexto no presenta una lectura de una organización distinta de la sesión", async () => {
    server.use(http.get(path, () => HttpResponse.json({ ...brand, id: "empresa-b" })));
    render();
    await screen.findByRole("button", { name: "Reintentar" });
    expect(screen.queryByText("Volver atrás")).toBeNull();
    expect(screen.queryByRole("button", { name: "Guardar cambios" })).toBeNull();
  });

  it("mientras carga no ofrece acciones ni datos, y una lectura denegada no revela el historial", async () => {
    let release!: () => void;
    const pending = new Promise<void>((resolve) => { release = resolve; });
    server.use(http.get(path, async () => {
      await pending;
      return HttpResponse.json({ code: "Authorization.Forbidden", title: "Sin acceso" }, { status: 403 });
    }));
    const { container } = render();
    try {
      await waitFor(() => expect(container.querySelector('[data-slot="form-skeleton"]')).not.toBeNull());
      expect(screen.queryByRole("button", { name: "Guardar cambios" })).toBeNull();
      expect(await axe(container)).toHaveNoViolations();
    } finally { release(); }
    expect(await screen.findByText(/No tenés permiso/)).toBeInTheDocument();
    expect(screen.queryByText("Volver atrás")).toBeNull();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("muestra el error del servidor junto al color y permite volverlo a automático", async () => {
    server.use(http.put(path, () => HttpResponse.json({ code: "Branding.Brand.ColorInvalid",
      errors: { "colors.topBar": ["Revisá este código."] } }, { status: 400 })));
    const user = userEvent.setup();
    render();
    await code();
    await user.click(button(/^Más colores/));
    const top = await screen.findByRole("textbox", { name: "Código de Barra de arriba" });
    fireEvent.change(top, { target: { value: "#112233" } });
    fireEvent.blur(top);
    await user.click(button(/^Más colores/));
    await user.click(save());
    expect(await screen.findByText("Revisá este código.")).toBeVisible();
    expect(top).toHaveAccessibleDescription(/Revisá este código/);
    await user.click(button("Volver Barra de arriba a automático"));
    expect(await screen.findByRole("textbox", { name: "Código de Barra de arriba" })).toHaveValue("");
    expect(screen.queryByText("Revisá este código.")).toBeNull();
  });

  it("permite volver a intentar una carga fallida", async () => {
    server.use(http.get(path, () => new HttpResponse(null, { status: 503 }), { once: true }));
    const user = userEvent.setup();
    const { container } = render();
    const retry = await screen.findByRole("button", { name: "Reintentar" });
    expect(await axe(container)).toHaveNoViolations();
    await user.click(retry);
    expect(await code()).toHaveValue(saved.colors.primary);
  });

  it.each([
    { id: "otra-organizacion", field: "primary", value: "#1D5FBF" },
    { id: brand.id, field: "primary", value: "url(otra-marca)" },
    { id: brand.id, field: "font", value: "sin-catalogo" },
  ])("no abre una propuesta inaplicable de $field para $id", async ({ id, field, value }) => {
    let read = false;
    const writes = acceptWrites();
    server.use(http.get("/api/organization/assistant/proposals/p-1", () => {
      read = true;
      return HttpResponse.json({ id: "p-1", conversationId: "c-1", kind: "action", action: "brand.edit", version: 1, state: "new",
        target: { id, label: "Empresa A", version: 6 }, baseVersion: 6, values: [{ field, value }] });
    }));
    const { queryClient } = render("?proposal=p-1");
    await waitFor(() => expect(read && queryClient.isFetching() === 0).toBe(true));
    expect(await code()).toHaveValue(saved.colors.primary);
    expect(button(/^Letra/)).toHaveTextContent("Inter");
    expect(save()).toBeDisabled();
    expect(writes).toEqual([]);
  });

  it("no ofrece una propuesta en caché para la misma organización mientras la nueva cuenta espera autorización", async () => {
    let release!: () => void;
    const pending = new Promise<void>((resolve) => { release = resolve; });
    let checked = false;
    server.use(http.get("/api/organization/assistant/proposals/p-1", async () => {
      checked = true;
      await pending;
      return HttpResponse.json({ id: "p-1", kind: "action", action: "brand.edit", version: 1, state: "unavailable" });
    }));
    const { queryClient } = render("?proposal=p-1");
    const key = assistantProposalQueryKey("p-1");
    queryClient.setQueryData(key, { id: "p-1", conversationId: "c-1", kind: "action", action: "brand.edit", version: 1, state: "new",
      target: { id: brand.id, label: "Empresa A", version: 6 }, baseVersion: 6, values: [{ field: "primary", value: "#A4452C" }] });
    try {
      await waitFor(() => expect(checked).toBe(true));
      expect(await code()).toHaveValue(saved.colors.primary);
      expect(save()).toBeDisabled();
    } finally { release(); }
    await waitFor(() => expect(queryClient.getQueryData(key)).toMatchObject({ state: "unavailable" }));
    expect(await code()).toHaveValue(saved.colors.primary);
    expect(save()).toBeDisabled();
  });

  it("espera la propuesta demorada antes de editar y marca aplicada solo tras guardar", async () => {
    const writes = acceptWrites();
    const proposal = "/api/organization/assistant/proposals/p-1";
    const body = { id: "p-1", conversationId: "c-1", kind: "action", action: "brand.edit", version: 1, state: "new",
      target: { id: brand.id, label: "Empresa A", version: 6 }, baseVersion: 6,
      values: [{ field: "primary", value: "#A4452C" }, { field: "topBar", value: "auto" }] };
    const applied: unknown[] = [];
    let release!: () => void;
    const pending = new Promise<void>((resolve) => { release = resolve; });
    let requested = false;
    server.use(http.get(proposal, async () => {
      requested = true;
      await pending;
      return HttpResponse.json(body);
    }), http.post(proposal + "/applied", async ({ request }) => {
      applied.push(await request.json());
      return HttpResponse.json({ ...body, state: "applied" });
    }));
    const user = userEvent.setup();
    render("?proposal=p-1");
    try {
      await waitFor(() => expect(requested).toBe(true));
      expect(await code()).toBeDisabled();
      expect(button(/^Letra/)).toBeDisabled();
      expect(button("Terracota")).toBeDisabled();
      expect(button(/Usar.*Tomás Acosta/)).toBeDisabled();
      expect(save()).toBeDisabled();
      expect(save()).toHaveAttribute("aria-busy", "true");
      await user.click(save());
      expect(writes).toEqual([]);
      expect(applied).toEqual([]);
    } finally { release(); }
    await waitFor(async () => expect(await code()).toHaveValue("#A4452C"));
    expect(await code()).toBeEnabled();
    expect(button(/^Letra/)).toHaveTextContent("Inter");
    expect(save()).toBeEnabled();
    expect(save()).not.toHaveAttribute("aria-busy");
    expect(writes).toEqual([]);
    expect(applied).toEqual([]);
    await user.click(save());
    await waitFor(() => expect(applied).toHaveLength(1));
    expect(writes).toEqual([{ ...saved, colors: { ...saved.colors, primary: "#A4452C", topBar: null } }]);
  });

  it("una propuesta demorada tras una lectura fallida no pisa la letra ni el código parcial ni figura aplicada", async () => {
    const writes = acceptWrites();
    const proposal = "/api/organization/assistant/proposals/p-1";
    const applied: unknown[] = [];
    let available = false;
    server.use(http.get(proposal, () => available
      ? HttpResponse.json({ id: "p-1", conversationId: "c-1", kind: "action", action: "brand.edit", version: 1, state: "new",
        target: { id: brand.id, label: "Empresa A", version: 6 }, baseVersion: 6, values: [{ field: "primary", value: "#A4452C" }] })
      : new HttpResponse(null, { status: 503 })),
    http.post(proposal + "/applied", async ({ request }) => {
      applied.push(await request.json());
      return HttpResponse.json({});
    }));
    const user = userEvent.setup();
    const { queryClient } = render("?proposal=p-1");
    const queryKey = assistantProposalQueryKey("p-1");
    await waitFor(() => expect(queryClient.getQueryState(queryKey)?.status).toBe("error"));
    await user.click(button(/^Letra/));
    await user.click(await screen.findByRole("option", { name: "Poppins" }));
    fireEvent.change(await code(), { target: { value: "#12" } });
    available = true;
    await act(() => queryClient.invalidateQueries({ queryKey }));
    await waitFor(() => expect(queryClient.getQueryData(queryKey)).toMatchObject({ state: "new" }));
    expect(button(/^Letra/)).toHaveTextContent("Poppins");
    expect(await code()).toHaveValue("#12");
    expect(writes).toEqual([]);
    fireEvent.change(await code(), { target: { value: "#123456" } });
    await user.click(save());
    await screen.findByRole("button", { name: "Deshacer" });
    expect(writes).toEqual([{ ...saved, colors: { ...saved.colors, primary: "#123456" }, font: "poppins" }]);
    expect(applied).toEqual([]);
  });
});
