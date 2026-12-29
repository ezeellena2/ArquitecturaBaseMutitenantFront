import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { server } from "@/test/mocks/server";
import { asPhone } from "@/test/utils/phone";
import { renderWithProviders } from "@/test/utils/renderWithProviders";
import type {
  CreateFormPublicationRequest,
  FormCatalogResponse,
  FormDetailResponse,
  PublicationCheckResponse,
} from "../api/types";
import { formsMember, mountForms } from "../test/support";
import { PublishDialog } from "./PublishDialog";

function gateOf() {
  let release!: () => void;
  const opened = new Promise<void>((resolve) => { release = resolve; });
  return { opened, release };
}

const formPublisher = formsMember(["forms.read", "forms.manage", "forms.publish", "formcatalogs.read"]);

function makeForm(extra: Partial<FormDetailResponse> = {}): FormDetailResponse {
  return {
    id: "f-visita",
    name: "Visita a cliente",
    prefix: "VIS",
    prefixLocked: true,
    audience: "Employees",
    submitLabel: "Enviar",
    questions: [
      {
        fieldId: "q-hectareas",
        type: "Number",
        label: "Hectáreas aplicadas (ha)",
        help: null,
        required: true,
        maxLength: null,
        decimals: 2,
        minSelections: null,
        maxSelections: null,
        catalogId: null,
        presentation: null,
        options: [],
      },
      {
        fieldId: "q-motivo",
        type: "Choice",
        label: "Motivo",
        help: "Elegí el motivo principal",
        required: false,
        maxLength: null,
        decimals: null,
        minSelections: null,
        maxSelections: null,
        catalogId: null,
        presentation: null,
        options: [
          { choiceId: "c-seg", label: "Seguimiento comercial con visita programada" },
          { choiceId: "c-cob", label: "Cobranza" },
        ],
      },
      {
        fieldId: "q-proveedor",
        type: "Choice",
        label: "Proveedor",
        help: null,
        required: false,
        maxLength: null,
        decimals: null,
        minSelections: null,
        maxSelections: null,
        catalogId: "cat-prov",
        presentation: null,
        options: [],
      },
      {
        fieldId: "q-obs",
        type: "LongText",
        label: "Observaciones",
        help: "Anotá todo detalle relevante para el seguimiento del equipo comercial de la sucursal.",
        required: false,
        maxLength: null,
        decimals: null,
        minSelections: null,
        maxSelections: null,
        catalogId: null,
        presentation: null,
        options: [],
      },
    ],
    titles: [{ titleId: "t-cierre", text: "Cierre de la visita", start: 4 }],
    activeVersion: { id: "v3", number: 3, publishedAtUtc: "2026-09-20T12:00:00Z" },
    publication: null,
    canManage: true,
    canPublish: true,
    hasConnectedNumber: true,
    hasRecords: false,
    modifiedAtUtc: "2026-09-27T13:38:00Z",
    modifiedBy: "Lucía Fernández",
    version: 3,
    ...extra,
  };
}

function makeCheck(extra: Partial<PublicationCheckResponse> = {}): PublicationCheckResponse {
  return {
    contentHash: "hash-v4",
    canPublish: true,
    nextVersionNumber: 4,
    hasConnectedNumber: true,
    hasAccountWithoutFlow: false,
    issues: [],
    changes: [
      { kind: "Added", fieldId: "q-obs", label: "Observaciones" },
      { kind: "Changed", fieldId: "q-motivo", label: "Motivo" },
      { kind: "Changed", fieldId: "q-proveedor", label: "Fallas" },
      { kind: "Removed", fieldId: "q-firma", label: "Firma" },
    ],
    warnings: [],
    nextRecordNumber: "VIS-000025",
    reactivates: false,
    ...extra,
  };
}

const providersCatalog: FormCatalogResponse = {
  id: "cat-prov",
  name: "Proveedores",
  description: null,
  source: "Manual",
  valueType: "Text",
  filters: null,
  roles: null,
  companies: null,
  sample: null,
  isActive: true,
  usable: true,
  unusableReason: null,
  canManage: true,
  itemCounts: { total: 1097, active: 1097 },
  modifiedAtUtc: "2026-09-25T10:00:00Z",
  modifiedBy: null,
  version: 1,
  fields: [],
  presentation: { title: ["text"], description: [] },
  presentationIssues: { count: 0, examples: [] },
  usedByCount: 1,
};

beforeAll(async () => {
  await import("../pages/FormPage");
  await import("../pages/FormEditorPage");
});

beforeEach(() => {
  server.use(http.get("/api/organization/whatsapp/untaken", () => HttpResponse.json({ customers: 0, internal: null })));
});

describe("PublishDialog (E14 · F5)", () => {
  it("explica los problemas E19 y distingue las preguntas que pasan al bloque de sus avisos", async () => {
    const form = makeForm();
    form.questions[3]!.visibleIf = [{ fieldId: "q-hectareas", operator: "gte", values: ["0"] }];
    form.questions.push({ fieldId: "block", type: "Rows", label: "Productos", required: true, options: [], rows: { minRows: 15, maxRows: 20 } });
    server.use(
      http.get("/api/organization/forms/f-visita", () => HttpResponse.json(form)),
      http.post("/api/organization/forms/f-visita/publication-checks", () => HttpResponse.json(makeCheck({
        canPublish: false,
        changes: [{ kind: "movedToBlock", fieldId: "q-motivo", label: "Motivo" }],
        issues: [
          { code: "WhatsApp.Flow.ConditionNotSupported", reason: "number", fieldId: "q-obs", path: "questions.3.visibleIf.0" },
          { code: "Forms.Draft.RowsEmpty", fieldId: "block", path: "questions.4" },
          { code: "WhatsApp.Flow.RowsMinimumOverLimit", fieldId: "block", path: "questions.4.rows", limit: 10, minimum: 15 },
          { code: "WhatsApp.Flow.ValidationUnlocated", path: "channel" },
        ],
        warnings: [{ code: "RowsOverLimit", fieldId: "block", max: 20, limit: 10 }],
      }))),
    );
    const { user } = mountForms(formPublisher, "/org/formularios/f-visita");
    await user.click(await screen.findByRole("button", { name: "Publicar en WhatsApp" }));
    const dialog = await screen.findByRole("dialog", { name: "Publicar la versión 4 en WhatsApp" });
    expect(await within(dialog).findByText(/WhatsApp no muestra una condición con números: «Hectáreas aplicadas/)).toBeVisible();
    expect(within(dialog).getByText("Agregá al menos una pregunta al bloque.")).toBeVisible();
    expect(within(dialog).getByText("En WhatsApp se cargan hasta 10 ítems; el mínimo es 15.")).toBeVisible();
    expect(within(dialog).getByText("En WhatsApp se cargan hasta 10 ítems; el máximo es 20.")).toBeVisible();
    expect(within(dialog).getByText(/WhatsApp no aceptó cómo la app armó el formulario/)).toBeVisible();
    expect(within(dialog).getByText("Pasan al bloque")).toBeVisible();
    expect(within(dialog).getAllByRole("button", { name: "Ir a la pregunta" })).toHaveLength(3);
  });

  it("muestra el esqueleto «Comprobando…», arma «Qué se publica» en primera publicación (prefijo fijo) y en versión nueva (agregadas, cambiadas y quitadas) y pasa axe en 1440 y 390", async () => {
    let releaseCheck!: () => void;
    const gate = new Promise<void>((resolve) => {
      releaseCheck = resolve;
    });

    server.use(
      http.get("/api/organization/forms/f-visita", () =>
        HttpResponse.json(
          makeForm({
            prefixLocked: false,
            activeVersion: null,
          }),
        ),
      ),
      http.post("/api/organization/forms/f-visita/publication-checks", async () => {
        await gate;
        return HttpResponse.json(
          makeCheck({
            nextVersionNumber: 1,
            changes: [],
          }),
        );
      }),
    );

    const { user, container, unmount } = mountForms(formPublisher, "/org/formularios/f-visita");
    await screen.findByRole("heading", { level: 1, name: "Visita a cliente" });

    await user.click(screen.getByRole("button", { name: "Publicar en WhatsApp" }));
    const dialog = await screen.findByRole("dialog", { name: "Publicar la versión 1 en WhatsApp" });
    expect(dialog.querySelector("[data-slot='publish-check-skeleton']")).not.toBeNull();
    expect(within(dialog).getByRole("button", { name: /Comprobando…/ })).toHaveAttribute("aria-busy", "true");

    releaseCheck();
    expect(await within(dialog).findByText("Queda fijo al publicar")).toBeVisible();
    expect(within(dialog).getByText("VIS")).toBeVisible();
    expect(within(dialog).getByText("4")).toBeVisible();
    expect(await axe(container)).toHaveNoViolations();
    unmount();

    server.use(
      http.get("/api/organization/forms/f-visita", () => HttpResponse.json(makeForm())),
      http.post("/api/organization/forms/f-visita/publication-checks", () => HttpResponse.json(makeCheck())),
    );

    const restorePhone = asPhone();
    try {
      const mobile = mountForms(formPublisher, "/org/formularios/f-visita");
      await screen.findByRole("heading", { level: 1, name: "Visita a cliente" });
      await mobile.user.click(screen.getByRole("button", { name: "Publicar en WhatsApp" }));

      const phoneSheet = await screen.findByRole("dialog", { name: "Publicar la versión 4" });
      expect(await within(phoneSheet).findByText("Motivo y Fallas")).toBeVisible();
      expect(within(phoneSheet).getByText("Observaciones")).toBeVisible();
      expect(within(phoneSheet).getByText("Firma")).toBeVisible();
      expect(within(phoneSheet).queryByText("Queda fijo al publicar")).not.toBeInTheDocument();
      expect(await axe(mobile.container)).toHaveNoViolations();
      mobile.unmount();
    } finally {
      restorePhone();
    }
  });

  it("lista la zona «Problemas» con «Hectáreas aplicadas (ha)» (121), opción/ayuda largas, catálogo grande, «En WhatsApp» (285) y salta a pregunta o título (T24)", async () => {
    server.use(
      http.get("/api/organization/forms/f-visita", () => HttpResponse.json(makeForm())),
      http.get("/api/organization/forms/catalogs/cat-prov", () => HttpResponse.json(providersCatalog)),
      http.post("/api/organization/forms/f-visita/publication-checks", () =>
        HttpResponse.json(
          makeCheck({
            canPublish: false,
            issues: [
              {
                fieldId: "q-hectareas",
                path: "questions.0.label",
                code: "WhatsApp.Flow.TextTooLong",
                limit: 20,
                length: 24,
              },
              {
                fieldId: "q-motivo",
                choiceId: "c-seg",
                path: "questions.1.options.0.label",
                code: "WhatsApp.Flow.TextTooLong",
                limit: 30,
                length: 43,
              },
              {
                fieldId: "q-obs",
                path: "questions.3.help",
                code: "WhatsApp.Flow.TextTooLong",
                limit: 80,
                length: 84,
              },
              {
                fieldId: "q-motivo",
                path: "questions.1.help",
                code: "WhatsApp.Flow.UnsupportedConfiguration",
              },
              {
                fieldId: "q-proveedor",
                path: "questions.2.catalogId",
                code: "Forms.Draft.CatalogTooLarge",
                limit: 200,
                length: 1097,
              },
              {
                titleId: "t-cierre",
                path: "titles.0",
                code: "Forms.Publication.Incomplete",
              },
              {
                path: "form",
                code: "WhatsApp.Flow.TooManyComponents",
                limit: 50,
                length: 53,
              },
            ],
          }),
        ),
      ),
    );

    const { user, container } = mountForms(formPublisher, "/org/formularios/f-visita");
    await screen.findByRole("heading", { level: 1, name: "Visita a cliente" });
    await user.click(screen.getByRole("button", { name: "Publicar en WhatsApp" }));

    const dialog = await screen.findByRole("dialog", { name: "Publicar la versión 4 en WhatsApp" });
    expect(await within(dialog).findByText("Hasta 20 caracteres; tiene 24.")).toBeVisible();
    expect(
      within(dialog).getByText("La opción «Seguimiento comercial con visita programada»: hasta 30 caracteres; tiene 43."),
    ).toBeVisible();
    expect(within(dialog).getByText("La ayuda: hasta 80 caracteres; tiene 84.")).toBeVisible();
    expect(within(dialog).getByText("Una pregunta «Elegir una» no puede llevar ayuda en WhatsApp.")).toBeVisible();
    expect(
      await within(dialog).findByText("«Proveedores» tiene 1.097 opciones, y WhatsApp muestra hasta 200."),
    ).toBeVisible();
    expect(within(dialog).getByText("Título «Cierre de la visita»")).toBeVisible();
    expect(within(dialog).getByText("No tiene preguntas debajo.")).toBeVisible();
    expect(within(dialog).getByText("En WhatsApp")).toBeVisible();
    expect(within(dialog).getByText("Supera los 50 elementos que admite WhatsApp.")).toBeVisible();

    const publishConfirm = within(dialog).getByRole("button", { name: "Publicar versión 4" });
    expect(publishConfirm).toHaveAttribute("aria-disabled", "true");
    await user.click(publishConfirm);
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Resolvé los problemas para publicar.");

    expect(await axe(container)).toHaveNoViolations();

    // «Ir al título» cierra el diálogo y abre la edición del título de sección.
    await user.click(within(dialog).getByRole("button", { name: "Ir al título" }));
    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Publicar la versión 4 en WhatsApp" })).not.toBeInTheDocument(),
    );
    expect(screen.getByRole("textbox", { name: /^Título/ })).toHaveValue("Cierre de la visita");

    // Reabrimos y saltamos a la primera pregunta con «Ir a la pregunta».
    await user.click(screen.getByRole("button", { name: "Publicar en WhatsApp" }));
    const reopened = await screen.findByRole("dialog", { name: "Publicar la versión 4 en WhatsApp" });
    const goButtons = await within(reopened).findAllByRole("button", { name: "Ir a la pregunta" });
    await user.click(goButtons[0]!);
    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Publicar la versión 4 en WhatsApp" })).not.toBeInTheDocument(),
    );
    expect(screen.getByRole("textbox", { name: /^Pregunta/ })).toHaveValue("Hectáreas aplicadas (ha)");
  });

  it("contempla cuenta sin el formulario (103), sin cambios, «Cambió después de comprobar» (`DraftChanged`) y «Ya se está publicando» (`InProgress`, 225)", async () => {
    let currentForm = makeForm();
    let checkMode: "accountWithoutFlow" | "nothing" | "ready" = "accountWithoutFlow";
    let postOutcome: "draftChanged" | "inProgress" = "draftChanged";

    server.use(
      http.get("/api/organization/forms/f-visita", () => HttpResponse.json(currentForm)),
      http.post("/api/organization/forms/f-visita/publication-checks", () => {
        if (checkMode === "accountWithoutFlow") {
          return HttpResponse.json(
            makeCheck({
              canPublish: true,
              hasAccountWithoutFlow: true,
              changes: [],
            }),
          );
        }
        if (checkMode === "nothing") {
          return HttpResponse.json(
            makeCheck({
              canPublish: false,
              hasAccountWithoutFlow: false,
              changes: [],
            }),
          );
        }
        return HttpResponse.json(makeCheck());
      }),
      http.post("/api/organization/forms/f-visita/publications", () => {
        if (postOutcome === "draftChanged") {
          currentForm = makeForm({
            name: "Visita a cliente actualizada",
            modifiedBy: "Laura Ríos",
            modifiedAtUtc: "2026-09-27T13:43:00Z",
            version: 4,
          });
          return HttpResponse.json(
            {
              status: 409,
              code: "Forms.Publication.DraftChanged",
              detail: "El borrador cambió; revisalo.",
            },
            { status: 409 },
          );
        }
        currentForm = makeForm({
          publication: {
            id: "pub-abierta",
            state: "Unconfirmed",
            versionNumber: 4,
            requestedBy: "Tomás Acosta",
          },
        });
        return HttpResponse.json(
          {
            status: 409,
            code: "Forms.Publication.InProgress",
            detail: "Ya hay una publicación en curso.",
            publicationId: "pub-abierta",
          },
          { status: 409 },
        );
      }),
    );

    const { user, container } = mountForms(formPublisher, "/org/formularios/f-visita");
    await screen.findByRole("heading", { level: 1, name: "Visita a cliente" });

    // 1. Cuenta conectada sin el Flow (103) -> muestra «Por qué» y permite publicar; al enviar choca con `DraftChanged`.
    await user.click(screen.getByRole("button", { name: "Publicar en WhatsApp" }));
    const dlg1 = await screen.findByRole("dialog", { name: "Publicar la versión 4 en WhatsApp" });
    expect(await within(dlg1).findByText("Una cuenta de WhatsApp conectada no tiene este formulario.")).toBeVisible();
    await user.click(within(dlg1).getByRole("button", { name: "Publicar versión 4" }));

    expect(await within(dlg1).findByText(/Laura Ríos guardó cambios en este formulario/)).toBeVisible();
    expect(await axe(container)).toHaveNoViolations();

    await user.click(within(dlg1).getByRole("button", { name: "Revisar cambios" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Visita a cliente actualizada" })).toBeVisible();

    // 2. Sin cambios (`NothingToPublish`) -> avisa y deshabilita confirmar.
    checkMode = "nothing";
    await user.click(screen.getByRole("button", { name: "Publicar en WhatsApp" }));
    const dlg2 = await screen.findByRole("dialog", { name: "Publicar la versión 4 en WhatsApp" });
    expect(await within(dlg2).findByRole("status")).toHaveTextContent(
      "No hay cambios respecto de la versión publicada.",
    );
    expect(within(dlg2).getByRole("button", { name: "Publicar versión 4" })).toHaveAttribute("aria-disabled", "true");
    await user.click(within(dlg2).getByRole("button", { name: "Cancelar" }));

    // 3. `InProgress` -> muestra quién está publicando y sincroniza la publicación abierta (llega a «Descartar esta publicación»).
    checkMode = "ready";
    postOutcome = "inProgress";
    await user.click(screen.getByRole("button", { name: "Publicar en WhatsApp" }));
    const dlg3 = await screen.findByRole("dialog", { name: "Publicar la versión 4 en WhatsApp" });
    await within(dlg3).findByText("Observaciones");
    await user.click(within(dlg3).getByRole("button", { name: "Publicar versión 4" }));

    expect(await within(dlg3).findByText("Tomás Acosta está publicando la versión 4.")).toBeVisible();
    await user.click(within(dlg3).getAllByRole("button", { name: "Cerrar" }).at(-1)!);
    expect(screen.getByText("Sin confirmar · versión 4")).toBeVisible();
    expect(screen.getByRole("button", { name: "Descartar esta publicación" })).toBeVisible();
  });
});

describe("PublishDialog (E16 · F6)", () => {
  const filteredForm = () => {
    const form = makeForm();
    return {
      ...form,
      questions: form.questions.map((q) =>
        q.fieldId === "q-proveedor"
          ? {
              ...q,
              label: "Proveedores a consultar",
              recipientFilters: [
                { fieldId: "fld-rubro", fieldName: "Rubro", mode: "fixed" as const, value: "opt-frio", valueLabel: "Frío" },
              ],
            }
          : q,
      ),
    };
  };

  it("solo avisos: la zona «Avisos» no frena, y el máximo se dice solo si no entra (157)", async () => {
    let posted = 0;
    server.use(
      http.get("/api/organization/forms/f-visita", () => HttpResponse.json(filteredForm())),
      http.post("/api/organization/forms/f-visita/publication-checks", () =>
        HttpResponse.json(
          makeCheck({
            warnings: [
              { fieldId: "q-proveedor", code: "MaxOptionsPerRecipient", max: 18, maxLabel: "Norte", limit: 200 },
              { fieldId: "q-proveedor", code: "MaxOptionsPerRecipient", max: 240, maxLabel: "Centro", limit: 200 },
              { fieldId: "q-proveedor", code: "PeopleWithoutData", people: 2, dataName: "Zona" },
              { fieldId: "q-proveedor", code: "NotForCustomers" },
            ],
          }),
        ),
      ),
      http.post("/api/organization/forms/f-visita/publications", () => {
        posted += 1;
        return HttpResponse.json(
          { status: 409, code: "Forms.Publication.InProgress", detail: "Ya hay una publicación en curso.", publicationId: "pub-x" },
          { status: 409 },
        );
      }),
    );

    const { user, container } = mountForms(formPublisher, "/org/formularios/f-visita");
    await screen.findByRole("heading", { level: 1, name: "Visita a cliente" });
    await user.click(screen.getByRole("button", { name: "Publicar en WhatsApp" }));
    const dialog = await screen.findByRole("dialog", { name: "Publicar la versión 4 en WhatsApp" });

    const warnings = await within(dialog).findByRole("region", { name: "Avisos" });
    expect(within(warnings).getByText("Como mucho 240 opciones por persona (Centro), de un límite de 200.")).toBeVisible();
    expect(within(warnings).queryByText(/Como mucho 18/)).not.toBeInTheDocument();
    expect(
      within(warnings).getByText("2 personas sin Zona. No se les va a poder mandar hasta que tengan el dato."),
    ).toBeVisible();
    expect(
      within(warnings).getByText("No se le va a poder mandar a un cliente: depende de un dato de la persona."),
    ).toBeVisible();
    expect(within(warnings).getAllByText("Proveedores a consultar")).toHaveLength(3);
    expect(within(warnings).queryByRole("button", { name: "Ir a la pregunta" })).not.toBeInTheDocument();
    expect(within(dialog).queryByRole("region", { name: "Problemas" })).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    const publish = within(dialog).getByRole("button", { name: "Publicar versión 4" });
    expect(publish).not.toHaveAttribute("aria-disabled");
    await user.click(publish);
    await waitFor(() => expect(posted).toBe(1));
  });

  it("problemas y avisos juntos: el filtro fijo que no entra frena, el máximo que da cero avisa, y «Avisos» va entre las dos zonas", async () => {
    server.use(
      http.get("/api/organization/forms/f-visita", () => HttpResponse.json(filteredForm())),
      http.post("/api/organization/forms/f-visita/publication-checks", () =>
        HttpResponse.json(
          makeCheck({
            canPublish: false,
            issues: [
              { fieldId: "q-proveedor", path: "questions.2.catalogId", code: "Forms.Draft.CatalogTooLarge", limit: 200, length: 240 },
            ],
            warnings: [
              { fieldId: "q-proveedor", code: "NoOptionsForRecipients", max: 0, limit: 200 },
              { fieldId: "q-proveedor", code: "PeopleWithoutData", people: 1, dataName: "Zona" },
            ],
          }),
        ),
      ),
    );

    const { user, container } = mountForms(formPublisher, "/org/formularios/f-visita");
    await screen.findByRole("heading", { level: 1, name: "Visita a cliente" });
    await user.click(screen.getByRole("button", { name: "Publicar en WhatsApp" }));
    const dialog = await screen.findByRole("dialog", { name: "Publicar la versión 4 en WhatsApp" });

    const issues = await within(dialog).findByRole("region", { name: "Problemas" });
    expect(
      within(issues).getByText("El filtro «Rubro es Frío» deja 240 opciones, y WhatsApp muestra hasta 200."),
    ).toBeVisible();
    const warnings = within(dialog).getByRole("region", { name: "Avisos" });
    expect(within(warnings).getByText("Con estos filtros nadie ve ninguna opción.")).toBeVisible();
    expect(
      within(warnings).getByText("1 persona sin Zona. No se le va a poder mandar hasta que tenga el dato."),
    ).toBeVisible();

    const what = within(dialog).getByRole("region", { name: "Qué se publica" });
    expect(issues.compareDocumentPosition(warnings) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(warnings.compareDocumentPosition(what) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    expect(within(dialog).getByRole("button", { name: "Publicar versión 4" })).toHaveAttribute("aria-disabled", "true");
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe("Reactivar (E17 · F3, FRM-Reactivar-Eliminar, 131)", () => {
  const deactivated = makeForm({ deactivated: { byName: "Ana Gómez", atUtc: "2026-10-09T13:12:00Z" } });
  const noop = () => {};

  function mountReactivate(form: FormDetailResponse = deactivated) {
    const view = renderWithProviders(
      <PublishDialog
        open
        onOpenChange={noop}
        form={form}
        onJumpToQuestion={noop}
        onJumpToTitle={noop}
        onAccepted={noop}
        onNetworkCut={async () => {}}
        onReloadSaved={noop}
        onSyncPublication={noop}
      />,
      { as: "business-e6-admin" },
    );
    return { ...view, user: userEvent.setup() };
  }

  it("sin cambios: «Reactivar «…»» con la próxima respuesta y sin «No hay cambios», y mientras trabaja «Reactivando…»; axe", async () => {
    const checked = gateOf();
    const posted = gateOf();
    server.use(
      http.post("/api/organization/forms/f-visita/publication-checks", async () => {
        await checked.opened;
        return HttpResponse.json(makeCheck({ changes: [], nextRecordNumber: "VIS-000025", reactivates: true }));
      }),
      http.post("/api/organization/forms/f-visita/publications", async () => {
        await posted.opened;
        return HttpResponse.json({ publicationId: "pub-4", state: "Accepted", versionNumber: 4 }, { status: 202 });
      }),
    );
    const { container, user } = mountReactivate();

    const dialog = await screen.findByRole("dialog", { name: "Reactivar «Visita a cliente»" });
    expect(within(dialog).getByRole("button", { name: /Comprobando…/ })).toHaveAttribute("aria-busy", "true");
    checked.release();
    const what = await within(dialog).findByRole("region", { name: "Qué se publica" });
    expect(await within(what).findByText("Próxima respuesta")).toBeVisible();
    expect(within(what).getByText("VIS-000025")).toBeVisible();
    expect(within(dialog).queryByText("No hay cambios respecto de la versión publicada.")).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    const reactivate = within(dialog).getByRole("button", { name: "Reactivar con la versión 4" });
    expect(reactivate).not.toHaveAttribute("aria-disabled");
    await user.click(reactivate);
    expect(await within(dialog).findByRole("button", { name: /Reactivando…/ })).toHaveAttribute("aria-busy", "true");
    posted.release();
  });

  it("con algo que corregir: «Problemas» dice que hay que resolverlos para reactivar y el botón queda apagado con su motivo", async () => {
    server.use(
      http.post("/api/organization/forms/f-visita/publication-checks", () =>
        HttpResponse.json(makeCheck({
          canPublish: false,
          issues: [{ fieldId: "q-motivo", path: "questions.1.options.0.label", code: "WhatsApp.Flow.TextTooLong", limit: 30, length: 42 }],
          reactivates: true,
        }))),
    );
    mountReactivate();

    const dialog = await screen.findByRole("dialog", { name: "Reactivar «Visita a cliente»" });
    const issues = await within(dialog).findByRole("region", { name: "Problemas" });
    expect(within(issues).getByRole("button", { name: /Problemas/ })).toHaveAccessibleDescription("Hay que resolverlos para reactivar.");
    const reactivate = within(dialog).getByRole("button", { name: "Reactivar con la versión 4" });
    expect(reactivate).toHaveAttribute("aria-disabled", "true");
    expect(reactivate).toHaveAccessibleDescription("Resolvé los problemas para reactivar.");
  });
});

describe("Reactivar desde un editor abierto antes de la baja (revisión de la E17, decisión del 2026-12-07)", () => {
  const noop = () => {};
  const publishedAt = (bodies: CreateFormPublicationRequest[], keys: Array<string | null>) =>
    http.post("/api/organization/forms/f-visita/publications", async ({ request }) => {
      bodies.push((await request.json()) as CreateFormPublicationRequest);
      keys.push(request.headers.get("Idempotency-Key"));
      return HttpResponse.json({ publicationId: "pub-4", state: "Accepted" }, { status: 202 });
    });

  function mountDialog(form: FormDetailResponse) {
    const view = renderWithProviders(
      <PublishDialog
        open
        onOpenChange={noop}
        form={form}
        onJumpToQuestion={noop}
        onJumpToTitle={noop}
        onAccepted={noop}
        onNetworkCut={async () => {}}
        onReloadSaved={noop}
        onSyncPublication={noop}
      />,
      { as: "business-e6-admin" },
    );
    return { ...view, user: userEvent.setup() };
  }

  it("con la ficha activa y el chequeo que dice que reactiva, pasa a «Reactivar «…»» con la próxima respuesta y confirmar manda reactivate: true", async () => {
    const checked = gateOf();
    const bodies: CreateFormPublicationRequest[] = [];
    server.use(
      http.post("/api/organization/forms/f-visita/publication-checks", async () => {
        await checked.opened;
        return HttpResponse.json(makeCheck({ changes: [], reactivates: true }));
      }),
      publishedAt(bodies, []),
    );
    const { user } = mountDialog(makeForm());

    // Mientras el chequeo carga, vale lo que dice la ficha: activa.
    expect(await screen.findByRole("dialog", { name: "Publicar la versión 4 en WhatsApp" })).toBeVisible();
    checked.release();
    const dialog = await screen.findByRole("dialog", { name: "Reactivar «Visita a cliente»" });
    expect(await within(dialog).findByText("Próxima respuesta")).toBeVisible();
    expect(within(dialog).queryByText("No hay cambios respecto de la versión publicada.")).not.toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Reactivar con la versión 4" }));
    await waitFor(() => expect(bodies).toEqual([{ contentHash: "hash-v4", reactivate: true }]));
  });

  it("con la ficha activa y el chequeo que no reactiva, dice «Publicar…» y manda reactivate: false", async () => {
    const bodies: CreateFormPublicationRequest[] = [];
    server.use(
      http.post("/api/organization/forms/f-visita/publication-checks", () => HttpResponse.json(makeCheck())),
      publishedAt(bodies, []),
    );
    const { user } = mountDialog(makeForm());

    const dialog = await screen.findByRole("dialog", { name: "Publicar la versión 4 en WhatsApp" });
    await within(dialog).findByText("Observaciones");
    expect(within(dialog).queryByText("Próxima respuesta")).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Publicar versión 4" }));
    await waitFor(() => expect(bodies).toEqual([{ contentHash: "hash-v4", reactivate: false }]));
  });

  it("un 409 General.ConcurrencyConflict al confirmar relee el chequeo y la ficha, y el diálogo queda en «Reactivar» sin cerrarse con un error", async () => {
    let deactivated = false;
    const current = () => (deactivated
      ? makeForm({ deactivated: { byName: "Ana Gómez", atUtc: "2026-12-07T12:40:00Z" }, retirement: { state: "Pending" } })
      : makeForm());
    const bodies: CreateFormPublicationRequest[] = [];
    const keys: Array<string | null> = [];
    let checks = 0;
    server.use(
      http.get("/api/organization/forms/f-visita", () => HttpResponse.json(current())),
      http.post("/api/organization/forms/f-visita/publication-checks", () => {
        checks += 1;
        return HttpResponse.json(makeCheck({ reactivates: deactivated }));
      }),
      http.post("/api/organization/forms/f-visita/publications", async ({ request }) => {
        bodies.push((await request.json()) as CreateFormPublicationRequest);
        keys.push(request.headers.get("Idempotency-Key"));
        if (bodies.length === 1) {
          return HttpResponse.json(
            { status: 409, code: "General.ConcurrencyConflict", detail: "Otra persona cambió esto mientras lo editabas.", traceId: "t" },
            { status: 409 },
          );
        }
        return HttpResponse.json({ publicationId: "pub-4", state: "Accepted" }, { status: 202 });
      }),
    );

    const { user, container } = mountForms(formPublisher, "/org/formularios/f-visita");
    await screen.findByRole("heading", { level: 1, name: "Visita a cliente" });
    await user.click(screen.getByRole("button", { name: "Publicar en WhatsApp" }));
    const dialog = await screen.findByRole("dialog", { name: "Publicar la versión 4 en WhatsApp" });
    await within(dialog).findByText("Observaciones");

    // Ana lo da de baja desde la lista; Beto, con el editor abierto, confirma «Publicar».
    deactivated = true;
    await user.click(within(dialog).getByRole("button", { name: "Publicar versión 4" }));

    const reactivating = await screen.findByRole("dialog", { name: "Reactivar «Visita a cliente»" });
    expect(within(reactivating).getByRole("status")).toHaveTextContent(
      "Cambió la situación del formulario. Revisá lo que se publica antes de confirmar.",
    );
    expect(within(reactivating).queryByRole("alert")).not.toBeInTheDocument();
    expect(await within(reactivating).findByText("Próxima respuesta")).toBeVisible();
    expect(checks).toBe(2);
    // La ficha también se relee: la banda del editor dice que está de baja.
    expect(await screen.findByText("De baja · versión 3")).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    await user.click(within(reactivating).getByRole("button", { name: "Reactivar con la versión 4" }));
    await waitFor(() => expect(bodies).toHaveLength(2));
    expect(bodies).toEqual([{ contentHash: "hash-v4", reactivate: false }, { contentHash: "hash-v4", reactivate: true }]);
    // Otro pedido, otra clave: el 409 no la guardó, pero el cuerpo cambió.
    expect(keys[1]).not.toBe(keys[0]);
  });
});

it.each([
  [400, "Forms.Draft.TooManyFiles", "Más de 10 archivos"],
  [503, "Forms.Publication.FilesUnavailable", "Sin almacenamiento"],
])("presenta el problema de archivos %s y deshabilita la publicación", async (status, code, message) => {
  server.use(
    http.get("/api/organization/forms/f-visita", () => HttpResponse.json(makeForm())),
    http.post("/api/organization/forms/f-visita/publication-checks", () =>
      HttpResponse.json({ status, code, title: "Problem" }, { status })),
  );
  const { user } = mountForms(formPublisher, "/org/formularios/f-visita");
  await user.click(await screen.findByRole("button", { name: "Publicar en WhatsApp" }));
  const dialog = await screen.findByRole("dialog");
  expect(await within(dialog).findByText(message)).toBeVisible();
  expect(within(dialog).getByRole("button", { name: "Publicar versión 4" })).toHaveAttribute("aria-disabled", "true");
});

it.each([
  { whatsAppConnected: false, inicial: "la app", appOnly: true, final: "la app" },
  { whatsAppConnected: true, inicial: "WhatsApp", appOnly: false, final: "WhatsApp" },
  { whatsAppConnected: false, inicial: "la app", appOnly: false, final: "WhatsApp" },
  { whatsAppConnected: true, inicial: "WhatsApp", appOnly: true, final: "la app" },
])("anuncia $inicial al abrir y $final al terminar la comprobación", async ({ whatsAppConnected, inicial, appOnly, final }) => {
  const checked = gateOf();
  const form = makeForm({
    prefixLocked: false, activeVersion: null, appOnly: false, whatsAppConnected, hasConnectedNumber: whatsAppConnected,
  });
  server.use(
    http.get("/api/organization/forms/f-visita", () => HttpResponse.json(form)),
    http.post("/api/organization/forms/f-visita/publication-checks", async () => {
      await checked.opened;
      return HttpResponse.json(makeCheck({ nextVersionNumber: 1, changes: [], appOnly, hasConnectedNumber: !appOnly }));
    }),
  );
  const { user } = mountForms(formPublisher, "/org/formularios/f-visita");
  await user.click(await screen.findByRole("button", { name: `Publicar en ${inicial}` }));
  const dialog = await screen.findByRole("dialog");
  try {
    expect(within(dialog).getByRole("button", { name: /Comprobando…/ })).toHaveAttribute("aria-busy", "true");
    expect(dialog).toHaveAccessibleName(`Publicar la versión 1 en ${inicial}`);
  } finally {
    checked.release();
  }
  expect(await within(dialog).findByText(appOnly ? "Solo en la app" : "En la app y por WhatsApp")).toBeVisible();
  expect(dialog).toHaveAccessibleName(`Publicar la versión 1 en ${final}`);
});

it("guarda el cambio a Solo en la app, vuelve a comprobar y recibe la publicación final 200", async () => {
  let current = makeForm({ whatsAppConnected: true });
  let puts = 0;
  let posts = 0;
  server.use(
    http.get("/api/organization/forms/f-visita", () => HttpResponse.json(current)),
    http.post("/api/organization/forms/f-visita/publication-checks", () =>
      HttpResponse.json(current.appOnly
        ? makeCheck({ appOnly: true, contentHash: "hash-app" })
        : makeCheck({ appOnly: false, canPublish: false, issues: [
          { code: "WhatsApp.Flow.DependentListNotSupported", fieldId: "q-proveedor", path: "questions.2", whatsApp: true },
        ] }))),
    http.put("/api/organization/forms/f-visita/draft", async ({ request }) => {
      expect(await request.json()).toMatchObject({ appOnly: true, version: 3 });
      puts += 1;
      current = { ...current, appOnly: true, version: 4 };
      return HttpResponse.json({ version: 4, questions: current.questions, titles: current.titles, appOnly: true, whatsAppConnected: true });
    }),
    http.post("/api/organization/forms/f-visita/publications", async ({ request }) => {
      expect(await request.json()).toEqual({ contentHash: "hash-app", reactivate: false });
      posts += 1;
      current = { ...current, activeVersion: { id: "v4", number: 4, appOnly: true, publishedAtUtc: "2026-12-11T12:00:00Z" } };
      return HttpResponse.json({ publicationId: "pub-app", state: "Published" });
    }),
  );
  const { user } = mountForms(formPublisher, "/org/formularios/f-visita");
  await user.click(await screen.findByRole("button", { name: "Publicar en WhatsApp" }));
  const problem = await screen.findByText("Usa una lista dependiente, y WhatsApp no las muestra.");
  expect(problem).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Pasar a «Solo en la app»" }));
  const dialog = await screen.findByRole("dialog", { name: "Publicar la versión 4 en la app" });
  await user.click(within(dialog).getByRole("button", { name: /^Publicar/ }));
  await waitFor(() => expect(posts).toBe(1));
  expect(puts).toBe(1);
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});
