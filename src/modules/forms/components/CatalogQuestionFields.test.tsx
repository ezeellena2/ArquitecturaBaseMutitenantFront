import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { useState } from "react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { moduleComposition } from "@/app/moduleComposition";
import { AppProviders } from "@/app/providers";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { createQueryClient } from "@/shared/api/queryClient";
import type { MeResponse } from "@/shared/api/types";
import { AppChromeProvider } from "@/shared/ui/app/AppChrome";
import { choose, pickerName } from "@/test/picker";
import { pagedOptions } from "@/test/mocks/pagedOptions";
import { server } from "@/test/mocks/server";
import type { FormCatalogFieldDetail, FormCatalogOfferMaximumsResponse, FormCatalogOfferPreviewResponse, FormCatalogResponse } from "../api/types";
import type { FormFieldError } from "../errors";
import { createEmptyQuestion, type FormQuestionDraft, type QuestionLocalErrors } from "../lib/formDraft";
import type { RecipientFilterDraft } from "../lib/recipientFilters";
import { formsMember, withoutFields } from "../test/support";
import { CatalogQuestionFields } from "./CatalogQuestionFields";

function makeCatalog(extra: Partial<FormCatalogResponse> = {}): FormCatalogResponse {
  return {
    id: "cat-prov",
    name: "Proveedores",
    description: null,
    source: "Manual",
    valueType: "Text",
    isActive: true,
    usable: true,
    canManage: true,
    itemCounts: { total: 1097, active: 1097 },
    modifiedAtUtc: "2026-11-20T13:00:00Z",
    version: 2,
    ...withoutFields(),
    fields: [{ id: "f-cuit", key: "cuit", name: "CUIT", type: "Text", required: false, unique: false, isActive: true, valuesCount: 1097, inUse: false }],
    presentation: { title: ["text"], description: ["field:f-cuit"] },
    ...extra,
  };
}

function mountFields({
  initial,
  canReadCatalogs = true,
  localErrors,
  serverErrors = [],
  editable = true,
  me,
  phone = false,
}: {
  initial?: Partial<FormQuestionDraft>;
  canReadCatalogs?: boolean;
  localErrors?: QuestionLocalErrors;
  serverErrors?: readonly FormFieldError[];
  editable?: boolean;
  me?: MeResponse;
  phone?: boolean;
} = {}) {
  const start: FormQuestionDraft = {
    ...createEmptyQuestion("Catalog"),
    catalogId: "cat-prov",
    catalogName: "Proveedores",
    ...initial,
  };
  function Harness() {
    const [question, setQuestion] = useState<FormQuestionDraft>(start);
    return (
      <MemoryRouter>
        <AppChromeProvider value={{ phone, parent: null, subtitle: null, hideBottomNav: () => {} }}>
          <CatalogQuestionFields
            question={question}
            editable={editable}
            canReadCatalogs={canReadCatalogs}
            localErrors={localErrors}
            serverErrors={serverErrors}
            onChange={setQuestion}
          />
        </AppChromeProvider>
      </MemoryRouter>
    );
  }
  const client = createQueryClient({ queries: { retry: false } });
  if (me) client.setQueryData(currentUserQueryKey, me);
  return {
    user: userEvent.setup(),
    ...render(
      <AppProviders client={client} modules={moduleComposition}>
        <Harness />
      </AppProviders>,
    ),
  };
}

describe("CatalogQuestionFields (E14 · F4)", () => {
  it("arranca con «En WhatsApp» plegada mostrando su resumen, avisa si el catálogo supera 20 opciones con varias y permite personalizar la presentación (145)", async () => {
    server.use(
      http.get("/api/organization/forms/catalogs/filter-counts", () => HttpResponse.json({ all: 3, active: 3 })),
      http.get("/api/organization/forms/catalogs/cat-prov", () => HttpResponse.json(makeCatalog())),
      http.get("/api/organization/forms/catalogs/cat-prov/items", () =>
        HttpResponse.json({
          items: [
            {
              id: "i-1",
              position: 1,
              text: "Abrasivos del Sur",
              code: "ABR",
              detail: "Zona sur",
              value: null,
              isActive: true,
              textRepeated: false,
              fields: { "f-cuit": "30-71234567-1" },
            },
          ],
          page: 1,
          pageSize: 1,
          totalCount: 1097,
          totalPages: 1097,
          hasPrevious: false,
          hasNext: true,
        }),
      ),
    );

    const { user } = mountFields();

    expect(await screen.findByText(/Como en el catálogo · Texto · CUIT/)).toBeVisible();
    const toggleBtn = screen.getByRole("button", { name: "Expandir «En WhatsApp»" });
    expect(toggleBtn).toHaveAttribute("aria-expanded", "false");

    await user.click(screen.getByRole("checkbox", { name: "Permitir elegir varias" }));
    expect(await screen.findByText("Tiene 1.097 opciones. Con varias, WhatsApp muestra hasta 20.")).toBeVisible();

    await user.click(toggleBtn);
    await choose(user, "Qué viaja a WhatsApp", /Propio de esta pregunta/);
    expect(await screen.findByText("Por ejemplo")).toBeVisible();
    expect(screen.getByText("Abrasivos del Sur")).toBeVisible();
  });

  it("abre sola la zona «En WhatsApp» cuando hay un error o aviso de presentación (145)", async () => {
    server.use(
      http.get("/api/organization/forms/catalogs/filter-counts", () => HttpResponse.json({ all: 1, active: 1 })),
      http.get("/api/organization/forms/catalogs/cat-prov", () =>
        HttpResponse.json(
          makeCatalog({
            presentationIssues: {
              count: 2,
              examples: [{ itemId: "i-2", text: "Opción muy larga que no entra", issue: "TitleTooLong" }],
            },
          }),
        ),
      ),
      http.get("/api/organization/forms/catalogs/cat-prov/items", () =>
        HttpResponse.json({ items: [], page: 1, pageSize: 1, totalCount: 0, totalPages: 1, hasPrevious: false, hasNext: false }),
      ),
    );

    mountFields();

    expect(await screen.findByText("2 opciones superan los 30 caracteres del título.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Contraer «En WhatsApp»" })).toHaveAttribute("aria-expanded", "true");
  });

  it("muestra el aviso vacío con enlace «Ir a Catálogos» cuando no hay catálogos, y apaga el selector sin formcatalogs.read", async () => {
    server.use(http.get("/api/organization/forms/catalogs/filter-counts", () => HttpResponse.json({ all: 0, active: 0 })));

    const emptyView = mountFields({ initial: { catalogId: null, catalogName: null } });
    expect(await screen.findByText("Todavía no hay catálogos disponibles.")).toBeVisible();
    expect(screen.getByRole("link", { name: "Ir a Catálogos" })).toHaveAttribute("href", "/org/formularios/catalogos");
    emptyView.unmount();

    mountFields({ canReadCatalogs: false });
    const combo = await screen.findByRole("button", { name: pickerName("Catálogo") });
    expect(combo).toHaveAttribute("aria-disabled", "true");
  });
});

const zonaField: FormCatalogFieldDetail = {
  id: "f-zona", key: "zona", name: "Zona", type: "Catalog", sourceCatalogId: "cat-zonas", sourceCatalogName: "Zonas",
  required: false, unique: false, isActive: true, valuesCount: 30, inUse: false, role: "Filter",
};
const rubroField: FormCatalogFieldDetail = {
  id: "f-rubro", key: "rubro", name: "Rubro", type: "Catalog", sourceCatalogId: "cat-rubros", sourceCatalogName: "Rubros",
  required: false, unique: false, isActive: true, valuesCount: 30, inUse: false, role: "Filter",
};
const cuitField: FormCatalogFieldDetail = {
  id: "f-cuit", key: "cuit", name: "CUIT", type: "Text", required: false, unique: false, isActive: true, valuesCount: 30, inUse: false, role: "Data",
};

const fitsMax: FormCatalogOfferMaximumsResponse = {
  max: 18, maxLabel: "Centro", limit: 200, peopleWithoutData: [{ personDataId: "pd-zona", name: "Zona", count: 2 }],
};

/** Quien edita formularios, con «Datos de las personas» y «Administrar usuarios» (269), salvo que se pida otra cosa. */
const editor = formsMember(["forms.read", "forms.manage", "formcatalogs.read", "formpersondata.manage"]);

function recipientZona(extra: Partial<RecipientFilterDraft> = {}): RecipientFilterDraft {
  return {
    localKey: "rf-zona", mode: "recipient", fieldId: "f-zona", fieldName: "Zona", personDataId: "pd-zona", personDataName: "Zona",
    value: "", valueLabel: null, ...extra,
  };
}

/** Los pedidos de la zona: el catálogo con sus campos de filtro, los datos de las personas, el máximo y la vista previa. */
function filterHandlers({
  fields = [zonaField, rubroField, cuitField],
  personData = [{ id: "pd-zona", name: "Zona", catalogId: "cat-zonas" }, { id: "pd-suc", name: "Sucursal", catalogId: "cat-suc" }],
  maximums = () => fitsMax,
  preview = (): FormCatalogOfferPreviewResponse => ({ status: "Ready", total: 14, options: [], missingData: null }),
}: {
  fields?: FormCatalogFieldDetail[];
  personData?: { id: string; name: string; catalogId: string | null }[];
  maximums?: (body: { multiple?: boolean | null }) => FormCatalogOfferMaximumsResponse;
  preview?: () => FormCatalogOfferPreviewResponse;
} = {}) {
  const calls = { maximums: [] as unknown[], previews: [] as unknown[] };
  server.use(
    http.get("/api/organization/forms/catalogs/cat-prov", () => HttpResponse.json(makeCatalog({ fields, presentation: { title: ["text"], description: [] } }))),
    http.get("/api/organization/forms/catalogs/cat-prov/items", () => HttpResponse.json(pagedOptions([]))),
    http.get("/api/organization/forms/catalogs/cat-rubros/items", () => HttpResponse.json(pagedOptions([
      { id: "r-frio", position: 1, code: "FRI", text: "Frío", detail: null, value: null, isActive: true, textRepeated: false, fields: {} },
    ]))),
    http.get("/api/organization/forms/person-data/options", () => HttpResponse.json(pagedOptions(personData))),
    http.get("/api/organization/forms/catalogs/sample-members", () => HttpResponse.json(pagedOptions([
      { memberId: "m-juan", name: "Juan Gómez", companies: [], roles: ["Vendedor"] },
    ]))),
    http.post("/api/organization/forms/catalogs/cat-prov/offer-maximums", async ({ request }) => {
      const body = (await request.json()) as { multiple?: boolean | null };
      calls.maximums.push(body);
      return HttpResponse.json(maximums(body));
    }),
    http.post("/api/organization/forms/catalogs/cat-prov/offer-previews", async ({ request }) => {
      calls.previews.push(await request.json());
      return HttpResponse.json(preview());
    }),
  );
  return calls;
}

const zone = () => screen.getByRole("button", { name: /«Qué opciones ve cada persona»/ });

describe("CatalogQuestionFields · Qué opciones ve cada persona (E16 · F5)", () => {
  it("arranca plegada con lo configurado en su banda y, abierta, ofrece un solo «Agregar filtro ▾» con sus dos opciones y sus motivos (134, 145 y 262)", async () => {
    filterHandlers({ personData: [{ id: "pd-suc", name: "Sucursal", catalogId: "cat-suc" }] });
    const { user } = mountFields({ me: editor, initial: { recipientFilters: [recipientZona({ mode: "fixed", fieldId: "f-rubro", fieldName: "Rubro", personDataId: null, personDataName: null, value: "r-frio", valueLabel: "Frío" })] } });

    expect(await screen.findByText("Rubro es Frío")).toBeVisible();
    expect(zone()).toHaveAttribute("aria-expanded", "false");

    await user.click(zone());
    expect(screen.getAllByRole("button", { name: /^Agregar filtro/ })).toHaveLength(1);
    // Un botón de agregar lleva su «+» (tablero FRM-Editor-16: «+ Agregar filtro ⌄»).
    expect(screen.getByRole("button", { name: /^Agregar filtro/ }).querySelector(".lucide-plus")).not.toBeNull();
    const fixed = screen.getByRole("group", { name: "Filtro fijo" });
    expect(within(fixed).getByRole("button", { name: pickerName("Campo") })).toHaveTextContent("Rubro");
    expect(within(fixed).getByRole("button", { name: pickerName("Valor fijo") })).toHaveTextContent("Frío");

    await user.click(screen.getByRole("button", { name: /^Agregar filtro/ }));
    const recipient = await screen.findByRole("menuitem", { name: "Según quien lo recibe" });
    await waitFor(() => expect(recipient).toHaveAttribute("aria-disabled", "true"));
    expect(recipient).toHaveAccessibleDescription("Ningún dato de las personas elige de «Zonas».");
    await user.click(screen.getByRole("menuitem", { name: "Filtro fijo" }));

    // El único campo de filtro libre queda elegido; el valor fijo, en la pieza, con las opciones de su fuente.
    const added = screen.getAllByRole("group", { name: "Filtro fijo" })[1]!;
    expect(within(added).getByRole("button", { name: pickerName("Campo") })).toHaveTextContent("Zona");
    expect(screen.getByRole("button", { name: /^Agregar filtro/ })).toHaveAccessibleDescription("Cada campo de filtro ya tiene su filtro.");
    await user.click(within(added).getByRole("button", { name: "Quitar el filtro" }));
    expect(screen.getAllByRole("group", { name: "Filtro fijo" })).toHaveLength(1);
  });

  it("según quien lo recibe: el dato de otra fuente se ve apagado con su motivo, y elegirlo arma el filtro en la pieza (262)", async () => {
    filterHandlers();
    const { user } = mountFields({ me: editor });

    await user.click(await screen.findByRole("button", { name: /«Qué opciones ve cada persona»/ }));
    await user.click(screen.getByRole("button", { name: /^Agregar filtro/ }));
    await user.click(await screen.findByRole("menuitem", { name: "Según quien lo recibe" }));

    const box = screen.getByRole("group", { name: "Según quien lo recibe" });
    expect(within(box).getByRole("button", { name: pickerName("Campo") })).toHaveTextContent("Zona");
    await user.click(within(box).getByRole("button", { name: pickerName("Dato de la persona") }));
    const other = await screen.findByRole("option", { name: /Sucursal/ });
    expect(other).toHaveAttribute("aria-disabled", "true");
    expect(other).toHaveAccessibleDescription(/No elige de «Zonas»\./);
    await user.click(screen.getByRole("option", { name: /^Zona/ }));
    expect(within(box).getByRole("button", { name: pickerName("Dato de la persona") })).toHaveTextContent("Zona");

    await user.click(zone());
    expect(screen.getByText("Zona según quien lo recibe")).toBeVisible();
  });

  it("sin campos de filtro, «Agregar filtro ▾» queda grisado con su motivo", async () => {
    filterHandlers({ fields: [cuitField] });
    const { user } = mountFields({ me: editor });

    await user.click(await screen.findByRole("button", { name: /«Qué opciones ve cada persona»/ }));
    const add = screen.getByRole("button", { name: /^Agregar filtro/ });
    expect(add).toHaveAttribute("aria-disabled", "true");
    expect(add).toHaveAccessibleDescription("Este catálogo no tiene campos de filtro.");
  });

  it("en el teléfono, el título va solo en su renglón, debajo «Agregar filtro» y el ⌃ de 44, y agregar abre la hoja desde abajo (M-FRM-Editor-16)", async () => {
    filterHandlers();
    const { user } = mountFields({ me: editor, phone: true });

    await user.click(await screen.findByRole("button", { name: /«Qué opciones ve cada persona»/ }));
    const collapse = zone();
    const add = screen.getByRole("button", { name: "Agregar filtro" });
    // A 390 y a 320 el título con la (i), «Agregar filtro» y el ⌃ no entran en un renglón: el ⌃ quedaba afuera de la hoja.
    const actions = collapse.parentElement!;
    expect(actions).toContainElement(add);
    expect(actions.parentElement).toHaveClass("flex-col");
    expect(within(actions).queryByText("Qué opciones ve cada persona")).not.toBeInTheDocument();
    expect(collapse).toHaveClass("size-11");

    expect(add).toHaveAttribute("aria-haspopup", "dialog");
    await user.click(add);
    const sheet = await screen.findByRole("dialog", { name: "Agregar filtro" });
    const menu = within(sheet).getByRole("menu", { name: "Agregar filtro" });
    expect(within(menu).getAllByRole("menuitem").map((item) => item.getAttribute("aria-label"))).toEqual(["Según quien lo recibe", "Filtro fijo"]);
    await user.click(within(menu).getByRole("menuitem", { name: "Filtro fijo" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Agregar filtro" })).not.toBeInTheDocument());
    expect(screen.getAllByRole("group", { name: "Filtro fijo" })).toHaveLength(1);
  });

  it("un filtro sin completar abre la zona sola y marca solo lo que falta (O16 y 145)", async () => {
    filterHandlers();
    mountFields({
      me: editor,
      initial: { recipientFilters: [recipientZona({ personDataId: null, personDataName: null })] },
      localErrors: { recipientFilters: { "rf-zona": { personData: "Elegí el dato de la persona." } } },
    });

    expect(await screen.findByText("Elegí el dato de la persona.")).toBeVisible();
    expect(zone()).toHaveAttribute("aria-expanded", "true");
    expect(screen.queryByText("Elegí el campo.")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: pickerName("Como si lo recibiera") })).toBeVisible();
  });

  it("el rechazo del servidor de un filtro va en su recuadro y abre la zona", async () => {
    filterHandlers();
    mountFields({
      me: editor,
      initial: { recipientFilters: [recipientZona()] },
      serverErrors: [{ list: "questions", index: 0, field: "recipientFilter", filterIndex: 0, message: "El filtro no sirve." }],
    });

    const box = await screen.findByRole("group", { name: "Según quien lo recibe" });
    expect(within(box).getByText("El filtro no sirve.")).toBeVisible();
  });

  it("«Como si lo recibiera»: la persona y su resultado, y el máximo y las personas sin el dato se actualizan solos (138)", async () => {
    const calls = filterHandlers({
      maximums: (body) => (body.multiple ? { ...fitsMax, max: 24, limit: 20 } : fitsMax),
    });
    const { user } = mountFields({ me: editor, initial: { recipientFilters: [recipientZona()] } });

    await user.click(await screen.findByRole("button", { name: /«Qué opciones ve cada persona»/ }));
    expect(await screen.findByText("Como mucho 18 por persona (Centro, la más grande): entra en el desplegable (200).")).toBeVisible();
    expect(screen.getByText(/2 personas sin Zona/)).toBeVisible();
    expect(screen.getByRole("link", { name: "Cargar los datos" })).toHaveAttribute("href", "/org/datos-de-las-personas");

    await choose(user, "Como si lo recibiera", /Juan Gómez/);
    expect(await screen.findByText("14 opciones")).toBeVisible();
    expect(calls.previews[0]).toMatchObject({ sampleMemberId: "m-juan", multiple: false, filters: [{ fieldId: "f-zona", mode: "recipient", personDataId: "pd-zona" }] });

    await user.click(screen.getByRole("checkbox", { name: "Permitir elegir varias" }));
    expect(await screen.findByText("Como mucho 24 por persona (Centro, la más grande): no entra en el desplegable (20).")).toBeVisible();
    expect(calls.maximums.at(-1)).toMatchObject({ multiple: true });
  });

  it("cambiar el catálogo pregunta antes de quitar sus filtros, con cuántos se van, y cancelar los conserva (162)", async () => {
    filterHandlers();
    server.use(
      http.get("/api/organization/forms/catalogs", () => HttpResponse.json(pagedOptions([
        { id: "cat-prov", name: "Proveedores", source: "Manual", valueType: "Text", optionsCount: 1097, isActive: true, usable: true },
        { id: "cat-rubros", name: "Rubros", source: "Manual", valueType: "Text", optionsCount: 12, isActive: true, usable: true },
      ]))),
      http.get("/api/organization/forms/catalogs/cat-rubros", () => HttpResponse.json(makeCatalog({ id: "cat-rubros", name: "Rubros", fields: [], presentation: { title: ["text"], description: [] } }))),
      http.get("/api/organization/forms/catalogs/cat-rubros/items", () => HttpResponse.json(pagedOptions([]))),
    );
    const { user } = mountFields({ me: editor, initial: { recipientFilters: [
      recipientZona(),
      recipientZona({ localKey: "rf-rubro", mode: "fixed", fieldId: "f-rubro", fieldName: "Rubro", personDataId: null, personDataName: null, value: "r-frio", valueLabel: "Frío" }),
    ] } });
    expect(await screen.findByText("Zona según quien lo recibe · Rubro es Frío")).toBeVisible();

    await choose(user, "Catálogo", /Rubros/);
    const dialog = await screen.findByRole("dialog", { name: "¿Cambiar a «Rubros»?" });
    expect(dialog).toHaveTextContent("Se quitan los 2 filtros de «Qué opciones ve cada persona».");
    await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));
    expect(screen.getByRole("button", { name: pickerName("Catálogo") })).toHaveTextContent("Proveedores");
    expect(screen.getByText("Zona según quien lo recibe · Rubro es Frío")).toBeVisible();

    await choose(user, "Catálogo", /Rubros/);
    await user.click(within(await screen.findByRole("dialog", { name: "¿Cambiar a «Rubros»?" })).getByRole("button", { name: "Cambiar" }));
    await waitFor(() => expect(screen.getByRole("button", { name: pickerName("Catálogo") })).toHaveTextContent("Rubros"));
    expect(screen.queryByText("Zona según quien lo recibe · Rubro es Frío")).not.toBeInTheDocument();
  });

  it("un filtro fijo de número con decimales guardado se ve y se manda como se escribe en español, no canónico", async () => {
    const priceField: FormCatalogFieldDetail = {
      id: "f-precio", key: "precio", name: "Precio", type: "DecimalNumber", required: false, unique: false, isActive: true, valuesCount: 30,
      inUse: false, role: "Filter",
    };
    const calls = filterHandlers({ fields: [priceField, zonaField] });
    const { user } = mountFields({ me: editor, initial: { recipientFilters: [recipientZona({
      localKey: "rf-precio", mode: "fixed", fieldId: "f-precio", fieldName: "Precio", personDataId: null, personDataName: null,
      value: "2.125", valueLabel: "2,125",
    })] } });

    expect(await screen.findByText("Precio es 2,125")).toBeVisible();
    await user.click(zone());
    const fixed = screen.getByRole("group", { name: "Filtro fijo" });
    expect(within(fixed).getByRole("textbox", { name: "Valor fijo" })).toHaveValue("2,125");
    await waitFor(() => expect(calls.maximums.at(-1)).toMatchObject({ filters: [{ fieldId: "f-precio", mode: "fixed", value: "2,125" }] }));
  });

  it("a quien le falta el dato se le dice, con el dato y su valor en dos columnas (138)", async () => {
    filterHandlers({ preview: () => ({ status: "RecipientDataMissing", total: 0, options: [], missingData: "Zona" }) });
    const { user } = mountFields({ me: editor, initial: { recipientFilters: [recipientZona()] } });

    await user.click(await screen.findByRole("button", { name: /«Qué opciones ve cada persona»/ }));
    await choose(user, "Como si lo recibiera", /Juan Gómez/);
    expect(await screen.findByText("La persona no tiene el dato necesario; no se le puede mandar el formulario.")).toBeVisible();
    const term = screen.getByRole("term");
    expect(term).toHaveTextContent("Zona");
    expect(screen.getByRole("definition")).toHaveTextContent("—");
  });

  it("se abre sola con el aviso del máximo que no entra", async () => {
    filterHandlers({ maximums: () => ({ ...fitsMax, max: 240 }) });
    mountFields({ me: editor, initial: { recipientFilters: [recipientZona()] } });

    expect(await screen.findByText("Como mucho 240 por persona (Centro, la más grande): no entra en el desplegable (200).")).toBeVisible();
    expect(zone()).toHaveAttribute("aria-expanded", "true");
  });

  it("«Cargar los datos» solo con formpersondata.manage y users.manage (269)", async () => {
    filterHandlers();
    const withoutUsers = formsMember(["forms.read", "forms.manage", "formcatalogs.read", "formpersondata.manage"]);
    const me: MeResponse = { ...withoutUsers, effectivePermissions: { ...withoutUsers.effectivePermissions,
      organization: withoutUsers.effectivePermissions.organization.filter((permission) => permission !== "users.manage") } };
    const { user } = mountFields({ me, initial: { recipientFilters: [recipientZona()] } });

    await user.click(await screen.findByRole("button", { name: /«Qué opciones ve cada persona»/ }));
    expect(await screen.findByText("2 personas sin Zona")).toBeVisible();
    expect(screen.queryByRole("link", { name: "Cargar los datos" })).not.toBeInTheDocument();
  });

  it("«Como si lo recibiera» sin persona de ejemplo para quien no ve los datos de las personas, con el máximo igual (decisión del 2026-12-06)", async () => {
    const calls = filterHandlers();
    const designer = formsMember(["forms.read", "forms.manage", "formcatalogs.read"]);
    const hidden = ["users.manage", "users.read", "formpersondata.manage"];
    const me: MeResponse = { ...designer, effectivePermissions: { ...designer.effectivePermissions,
      organization: designer.effectivePermissions.organization.filter((permission) => !hidden.includes(permission)) } };
    const { user } = mountFields({ me, initial: { recipientFilters: [recipientZona()] } });

    await user.click(await screen.findByRole("button", { name: /«Qué opciones ve cada persona»/ }));
    expect(await screen.findByText("Como mucho 18 por persona (Centro, la más grande): entra en el desplegable (200).")).toBeVisible();
    expect(screen.queryByRole("button", { name: pickerName("Como si lo recibiera") })).not.toBeInTheDocument();
    expect(calls.previews).toHaveLength(0);
  });

  it("sin formcatalogs.read: los filtros guardados por su nombre, sin cambiarlos y sin vista previa", async () => {
    const calls = filterHandlers();
    const { user } = mountFields({
      me: editor,
      canReadCatalogs: false,
      initial: { recipientFilters: [recipientZona()] },
    });

    expect(await screen.findByText("Zona según quien lo recibe")).toBeVisible();
    await user.click(zone());
    const box = screen.getByRole("group", { name: "Según quien lo recibe" });
    expect(within(box).getByRole("button", { name: pickerName("Dato de la persona") })).toBeDisabled();
    expect(screen.queryByRole("button", { name: pickerName("Como si lo recibiera") })).not.toBeInTheDocument();
    expect(calls.maximums).toHaveLength(0);
  });
});
