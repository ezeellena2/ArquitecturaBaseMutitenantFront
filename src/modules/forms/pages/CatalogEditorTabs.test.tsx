import { act, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { server } from "@/test/mocks/server";
import { choose, pickerName } from "@/test/picker";
import { asPhone } from "@/test/utils/phone";
import type { FormCatalogFieldDetail, FormCatalogResponse, UpdateFormCatalogRequest } from "../api/types";
import { formsMember, formsOwner, formsReader, mountForms, withoutFields } from "../test/support";

// Las pestañas de un catálogo guardado (V4A-Manual): un solo borrador, que se guarda junto desde cualquiera.
const base = "/api/organization/forms/catalogs";
const url = "/org/formularios/catalogos/c-1";
const withForms = formsMember(["formcatalogs.read", "formcatalogs.manage", "forms.read"]);
const zona: FormCatalogFieldDetail = { id: "f-zona", key: "zona", name: "Zona", type: "Text", required: false, unique: false, isActive: true, valuesCount: 0, inUse: false };
const manual = (extra: Partial<FormCatalogResponse> = {}): FormCatalogResponse => ({
  id: "c-1", name: "Motivos", description: null, source: "Manual", valueType: "Text", isActive: true, usable: true, canManage: true,
  itemCounts: { total: 2, active: 2 }, modifiedAtUtc: "2026-11-20T13:00:00Z", version: 7, ...withoutFields(), ...extra,
});
const members = (extra: Partial<FormCatalogResponse> = {}) => manual({ name: "Supervisores", source: "Members", itemCounts: { total: 0, active: 0 },
  filters: { sourceVersion: 1, excludeRecipient: true, detail: null, sort: { column: "name", descending: false },
    conditions: [{ column: "active", operator: "is", values: ["true"] }] },
  roles: [], companies: [], sample: { id: "m-tomas", name: "Tomás Acosta", detail: null }, ...extra });
const paged = <T,>(items: T[]) => ({ items, page: 1, pageSize: 10, totalCount: items.length, totalPages: 1, hasPrevious: false, hasNext: false });
const options = [
  { id: "i-seg", position: 1, text: "Seguimiento", code: "SEG", detail: null, value: null, isActive: true, textRepeated: false, fields: {} },
  { id: "i-ven", position: 2, text: "Venta nueva", code: "VEN", detail: null, value: null, isActive: true, textRepeated: false, fields: {} },
];

let puts: UpdateFormCatalogRequest[] = [];
function serve(detail = manual(), put = () => HttpResponse.json({ version: 8, itemIdentityMap: [] })) {
  puts = [];
  server.use(
    http.get(`${base}/c-1`, () => HttpResponse.json(detail)),
    http.get(`${base}/c-1/items`, () => HttpResponse.json(paged(options))),
    http.get(`${base}/c-1/used-by`, () => HttpResponse.json(paged([{ formId: "f-1", name: "Visita a cliente" }]))),
    http.get(`${base}/sources/members`, () => HttpResponse.json({ version: 1, columns: [
      { key: "name", type: "Text", operators: ["contains"], canDetail: false, canSort: true }, { key: "active", type: "Boolean", operators: ["is"], canDetail: false, canSort: false }] })),
    http.post(`${base}/previews`, () => HttpResponse.json({ total: 1, exceedsLimit: false, options: [{ text: "Martín Paz", detail: null }] })),
    http.put(`${base}/c-1`, async ({ request }) => { puts.push(await request.json() as UpdateFormCatalogRequest); return put(); }),
  );
}
const rejected = (status: number, body: object) => HttpResponse.json({ status, title: "Error", traceId: "t", ...body }, { status });

const tab = (name: string) => screen.getByRole("tab", { name });
const tabNames = () => screen.getAllByRole("tab").map((item) => item.textContent);
const selected = () => screen.getByRole("tab", { selected: true }).textContent;
const saveButton = () => screen.getByRole("button", { name: "Guardar cambios" });
const nameField = () => screen.getByRole("textbox", { name: /^Nombre/ });
async function mount(search = "", me = withForms) {
  const mounted = mountForms(me, `${url}${search}`);
  await screen.findByRole("tablist", { name: "Secciones del catálogo" });
  return mounted;
}

beforeAll(async () => { await import("./CatalogEditorPage"); });
beforeEach(() => serve());

describe("las pestañas del catálogo", () => {
  it.each([
    ["a mano", manual(), withForms, ["Resumen", "Campos", "Opciones", "Lo usan", "WhatsApp"]],
    ["a mano, sin permiso para ver formularios", manual(), formsOwner, ["Resumen", "Campos", "Opciones", "WhatsApp"]],
    ["de solo lectura y sin campos", manual({ canManage: false }), formsReader, ["Resumen", "Opciones", "WhatsApp"]],
    ["de solo lectura y con campos", manual({ canManage: false, fields: [zona] }), formsReader, ["Resumen", "Campos", "Opciones", "WhatsApp"]],
    ["dado de baja y sin campos", manual({ isActive: false }), formsOwner, ["Resumen", "Opciones", "WhatsApp"]],
    ["de los miembros", members(), withForms, ["Resumen", "Destinatario", "Lo usan"]],
  ])("uno %s muestra solo las que tienen contenido", async (_name, detail, me, expected) => {
    serve(detail);
    await mount("", me);
    expect(tabNames()).toEqual(expected);
    expect(selected()).toBe("Resumen");
  });

  it.each([
    ["?tab=usedBy", withForms, "Lo usan"], ["#lo-usan", withForms, "Lo usan"], ["?tab=whatsapp", withForms, "WhatsApp"],
    ["?tab=usedBy", formsOwner, "Resumen"], ["?tab=recipient", withForms, "Resumen"], ["?tab=otra", withForms, "Resumen"],
  ])("%s abre lo que se puede ver, y si no, Resumen", async (search, me, expected) => {
    await mount(search, me);
    expect(selected()).toBe(expected);
  });

  it("cambiar de pestaña reemplaza la dirección y conserva lo demás de la URL y su estado", async () => {
    const { user, router } = await mount();
    await act(() => router.navigate(`${url}?otra=1`, { replace: true, state: { listOrigin: "x" } }));
    const { key } = router.state.location;
    await user.click(tab("Opciones"));
    await waitFor(() => expect(router.state.location.search).toBe("?otra=1&tab=options"));
    expect(router.state.historyAction).toBe("REPLACE");
    expect(router.state.location.state).toEqual({ listOrigin: "x" });
    expect(router.state.location.key).not.toBe(key);
  });

  it("cada pestaña pasa el control de accesibilidad, en la compu y en el teléfono", async () => {
    serve(manual({ fields: [zona] }));
    const check = async () => {
      const { user, container, unmount } = await mount();
      for (const name of tabNames()) {
        await user.click(tab(name!));
        await waitFor(() => expect(selected()).toBe(name));
        expect(await axe(container)).toHaveNoViolations();
      }
      unmount();
    };
    await check();
    const restore = asPhone();
    try { await check(); } finally { restore(); }
  }, 60_000);
});

describe("los cambios sin guardar entre pestañas", () => {
  async function editTwoTabs() {
    const mounted = await mount();
    const { user } = mounted;
    await user.clear(nameField());
    await user.paste("Motivos 2027");
    await user.click(tab("Opciones"));
    const option = await screen.findByRole("textbox", { name: "Texto de Seguimiento" });
    await user.clear(option);
    await user.paste("Control");
    await user.click(tab("WhatsApp"));
    expect(screen.queryByRole("dialog", { name: "¿Salir sin guardar?" })).not.toBeInTheDocument();
    return mounted;
  }

  it("lo escrito en dos pestañas sigue al volver y viaja junto en un solo PUT, guardado desde una tercera", async () => {
    const { user } = await editTwoTabs();
    await user.click(tab("Resumen"));
    expect(nameField()).toHaveValue("Motivos 2027");
    await user.click(tab("Opciones"));
    expect(screen.getByRole("textbox", { name: "Texto de Control" })).toHaveValue("Control");
    await user.click(tab("WhatsApp"));
    await user.click(saveButton());
    expect(await screen.findByText("Guardamos el catálogo.")).toBeVisible();
    expect(puts).toHaveLength(1);
    expect(puts[0]).toMatchObject({ version: 7, name: "Motivos 2027", items: [{ itemId: "i-seg", text: "Control" }] });
    // Guardar conserva el lugar.
    expect(selected()).toBe("WhatsApp");
    expect(saveButton()).toBeDisabled();
  });

  it("salir desde otra pestaña pregunta antes, y quedarse conserva lo escrito", async () => {
    const { user } = await editTwoTabs();
    await user.click(screen.getByRole("link", { name: "Volver a Catálogos" }));
    const dialog = await screen.findByRole("dialog", { name: "¿Salir sin guardar?" });
    await user.click(within(dialog).getByRole("button", { name: "Seguir editando" }));
    expect(selected()).toBe("WhatsApp");
    await user.click(tab("Resumen"));
    expect(nameField()).toHaveValue("Motivos 2027");
  });

  it("si otra persona guardó, la revisión se abre en cualquier pestaña y «Seguir editando» no mueve ni pierde nada", async () => {
    serve(manual(), () => rejected(409, { code: "General.ConcurrencyConflict" }));
    const { user } = await editTwoTabs();
    await user.click(saveButton());
    const dialog = await screen.findByRole("dialog", { name: "Otra persona guardó el catálogo" });
    await user.click(within(dialog).getByRole("button", { name: "Seguir editando" }));
    expect(selected()).toBe("WhatsApp");
    await user.click(tab("Resumen"));
    expect(nameField()).toHaveValue("Motivos 2027");
    await user.click(tab("Opciones"));
    expect(screen.getByRole("textbox", { name: "Texto de Control" })).toHaveValue("Control");
  });
});

it("en el teléfono, una propuesta por aprobar lleva abajo solo «Aprobar y activar» y, con cambios, descartarlos o guardarlos", async () => {
  serve(manual({ isActive: false, usable: false, isProposal: true, proposal: { channel: "home", requestedAtUtc: "2026-12-10T13:30:00Z", requestedBy: "Lucía" } }));
  const restore = asPhone();
  try {
    const { user, container } = await mount();
    const footer = () => within(container.querySelector<HTMLElement>("[data-slot=fixed-actions]")!).getAllByRole("button").map((button) => button.textContent);
    expect(footer()).toEqual(["Aprobar y activar"]);
    await user.type(nameField(), " 2027");
    expect(footer()).toEqual(["Descartar", "Guardar cambios"]);
    await user.click(screen.getByRole("button", { name: "Descartar" }));
    expect(footer()).toEqual(["Aprobar y activar"]);
    await user.click(screen.getByRole("button", { name: "Acciones de Motivos" }));
    await user.click(await screen.findByRole("menuitem", { name: "Descartar propuesta" }));
    expect(await screen.findByRole("dialog", { name: "¿Descartar la propuesta «Motivos»?" })).toBeVisible();
  } finally { restore(); }
});

describe("un error en una pestaña que no se ve", () => {
  it("sin nombre, guardar desde «Opciones» lleva a «Resumen» con el foco en el campo, sin mandar nada", async () => {
    const { user } = await mount();
    await user.clear(nameField());
    await user.click(tab("Opciones"));
    await user.click(saveButton());
    await waitFor(() => expect(nameField()).toHaveFocus());
    expect(selected()).toBe("Resumen");
    expect(nameField()).toHaveAccessibleDescription("Escribí el nombre del catálogo.");
    expect(puts).toHaveLength(0);
    // Con el error ya a la vista, moverse a otra pestaña no devuelve a esta.
    await user.click(tab("Campos"));
    expect(selected()).toBe("Campos");
    // Otro intento vuelve a llevar.
    await user.click(saveButton());
    await waitFor(() => expect(nameField()).toHaveFocus());
  });

  it("lo que el servidor rechaza de «En WhatsApp» lleva a esa pestaña", async () => {
    serve(manual(), () => rejected(400, { code: "Forms.Catalog.PresentationInvalid", errors: { presentation: ["Revisá qué muestra."] } }));
    const { user } = await mount();
    await user.type(nameField(), " 2027");
    await user.click(saveButton());
    await waitFor(() => expect(screen.getByRole("button", { name: pickerName("Título · hasta 30 caracteres") })).toHaveFocus());
    expect(selected()).toBe("WhatsApp");
    expect(screen.getByText("Revisá qué muestra.")).toBeVisible();
  });

  it("un código repetido abre «Opciones» con el modal en la primera con problemas", async () => {
    const { user } = await mount("?tab=options");
    const code = await screen.findByRole("textbox", { name: "Código de Venta nueva" });
    await user.clear(code);
    await user.paste("SEG");
    await user.click(tab("Resumen"));
    await user.click(saveButton());
    expect(await screen.findByRole("dialog", { name: "Opciones de «Motivos»" })).toBeVisible();
    await waitFor(() => expect(screen.getByRole("tab", { selected: true, hidden: true })).toHaveTextContent("Opciones"));
    expect(puts).toHaveLength(0);
  });

  it("una condición rechazada lleva a «Destinatario», y sin persona de ejemplo, al campo que falta", async () => {
    serve(members(), () => rejected(400, { code: "Forms.Catalog.FiltersInvalid", errors: { "conditions.0": ["Revisá esta condición."] } }));
    const { user, unmount } = await mount("?tab=recipient");
    await choose(user, "Orden", "Nombre, de la Z a la A");
    await user.click(tab("Resumen"));
    await user.click(saveButton());
    await waitFor(() => expect(selected()).toBe("Destinatario"));
    expect(screen.getByText("Revisá esta condición.")).toBeVisible();
    expect(puts).toHaveLength(1);
    unmount();

    serve(members({ sample: null }));
    const missing = await mount("?tab=recipient");
    await choose(missing.user, "Orden", "Nombre, de la Z a la A");
    await missing.user.click(tab("Resumen"));
    await missing.user.click(saveButton());
    await waitFor(() => expect(screen.getByRole("button", { name: pickerName("Persona") })).toHaveFocus());
    expect(selected()).toBe("Destinatario");
    expect(puts).toHaveLength(0);
  });
});
