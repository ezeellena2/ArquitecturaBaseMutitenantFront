import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { server } from "@/test/mocks/server";
import { choose } from "@/test/picker";
import { asPhone } from "@/test/utils/phone";
import { formQueryKey } from "../api/forms";
import type { CreateFormRequest, FormDetailResponse, UpdateFormDraftRequest } from "../api/types";
import { formLimits } from "../lib/formLimits";
import { formsMember, mountForms } from "../test/support";

const formDesigner = formsMember(["forms.read", "forms.manage", "forms.publish"]);
const formReader = formsMember(["forms.read"]);

function makeForm(extra: Partial<FormDetailResponse> = {}): FormDetailResponse {
  return {
    id: "f-visita",
    name: "Visita a cliente",
    prefix: "VIS",
    prefixLocked: false,
    audience: "Employees",
    submitLabel: "Enviar",
    questions: [
      {
        fieldId: "q-cliente",
        type: "ShortText",
        label: "Cliente",
        help: null,
        required: true,
        maxLength: null,
        decimals: null,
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
        help: null,
        required: false,
        maxLength: null,
        decimals: null,
        minSelections: null,
        maxSelections: null,
        catalogId: null,
        presentation: null,
        options: [
          { choiceId: "c-seg", label: "Seguimiento" },
          { choiceId: "c-cob", label: "Cobranza" },
        ],
      },
    ],
    titles: [{ titleId: "t-res", text: "Resultado", start: 1 }],
    activeVersion: null,
    publication: null,
    canManage: true,
    canPublish: true,
    hasConnectedNumber: true,
    hasRecords: false,
    modifiedAtUtc: "2026-10-08T17:20:00Z",
    modifiedBy: "Lucía Fernández",
    version: 3,
    ...extra,
  };
}

beforeAll(async () => {
  await import("./FormPage");
  await import("./FormEditorPage");
});

beforeEach(() => {
  server.use(http.get("/api/organization/whatsapp/untaken", () => HttpResponse.json({ customers: 0, internal: null })));
});

describe("FormEditorPage (E14 · F3)", { timeout: 15_000 }, () => {
  it("crea un formulario en /org/formularios/nuevo mandando prefix null si va vacío, muestra el tope 80/80 al llegar (269) y pasa axe", async () => {
    let createdBody: CreateFormRequest | null = null;
    const detail = makeForm({ id: "f-nuevo", name: "Relevamiento comercial", prefix: "REL", questions: [], titles: [], version: 1 });
    server.use(
      http.post("/api/organization/forms", async ({ request }) => {
        createdBody = (await request.json()) as CreateFormRequest;
        return HttpResponse.json(detail, { status: 201 });
      }),
      http.get("/api/organization/forms/f-nuevo", () => HttpResponse.json(detail)),
    );

    const { user, container } = mountForms(formDesigner, "/org/formularios/nuevo");
    const nameInput = await screen.findByRole("textbox", { name: /^Nombre/ });
    expect(await axe(container)).toHaveNoViolations();

    const eightyChars = "A".repeat(80);
    await user.type(nameInput, eightyChars);
    expect(screen.getByText("80/80")).toBeVisible();
    // El texto del botón final toma su tope del contrato, como el nombre (269).
    expect(screen.getByRole("textbox", { name: /^Texto del botón final/ })).toHaveAttribute("maxlength", String(formLimits.submitLabel));

    await user.clear(nameInput);
    await user.type(nameInput, "Relevamiento comercial");
    await choose(user, "Para quién es", "Clientes");
    await user.click(screen.getByRole("button", { name: "Guardar borrador" }));

    await waitFor(() => expect(createdBody).not.toBeNull());
    expect(createdBody).toMatchObject({
      name: "Relevamiento comercial",
      prefix: null,
      audience: "Customers",
      submitLabel: "Enviar",
    });
    expect(await screen.findByRole("heading", { level: 1, name: "Relevamiento comercial" })).toBeVisible();
  });

  it("el alta dice «Borrador» bajo el título, con su punto, y en el teléfono es el subtítulo de la barra (FRM-Editor s7, M-FRM-Editor s25)", async () => {
    const desktop = mountForms(formDesigner, "/org/formularios/nuevo");
    await screen.findByRole("heading", { level: 1, name: "Nuevo formulario" });
    const subline = desktop.container.querySelector('[data-slot="page-subline"]');
    expect(subline).toHaveTextContent("Borrador");
    expect(subline!.querySelector('[data-slot="status-dot"]')).toBeInTheDocument();
    desktop.unmount();

    const restore = asPhone();
    try {
      mountForms(formDesigner, "/org/formularios/nuevo");
      await screen.findByRole("heading", { level: 1, name: "Nuevo formulario" });
      expect(screen.getByText("Borrador")).toBeVisible();
      expect(screen.queryByText("Gestión de formularios")).not.toBeInTheDocument();
    } finally {
      restore();
    }
  });

  it("edita el borrador, bloquea el prefijo cuando hay versión publicada, muestra PrefixTaken en el campo, descarta con confirmación y respeta solo lectura y teléfono", async () => {
    const puts: UpdateFormDraftRequest[] = [];
    server.use(
      http.get("/api/organization/forms/f-visita", () => HttpResponse.json(makeForm())),
      http.put("/api/organization/forms/f-visita/draft", async ({ request }) => {
        const body = (await request.json()) as UpdateFormDraftRequest;
        puts.push(body);
        if (body.prefix === "USO") {
          return HttpResponse.json(
            { status: 409, code: "Forms.Definition.PrefixTaken", title: "Prefijo ocupado", detail: "Otro formulario ya usa ese prefijo." },
            { status: 409 },
          );
        }
        return HttpResponse.json({
          version: 4,
          questions: (body.questions ?? []).map((q, idx) => ({
            fieldId: q.fieldId ?? `q-new-${idx}`,
            type: q.type ?? "ShortText",
            label: q.label ?? "",
            help: q.help ?? null,
            required: q.required ?? false,
            maxLength: q.maxLength ?? null,
            decimals: q.decimals ?? null,
            minSelections: q.minSelections ?? null,
            maxSelections: q.maxSelections ?? null,
            catalogId: q.catalogId ?? null,
            presentation: null,
            options: (q.options ?? []).map((o, oIdx) => ({
              choiceId: o.choiceId ?? `c-new-${oIdx}`,
              label: o.label ?? "",
            })),
          })),
          titles: (body.titles ?? []).map((t, idx) => ({
            titleId: t.titleId ?? `t-new-${idx}`,
            text: t.text ?? "",
            start: t.start ?? 0,
          })),
        });
      }),
    );

    const { user, container, unmount } = mountForms(formDesigner, "/org/formularios/f-visita");
    const prefixInput = await screen.findByRole("textbox", { name: /^Prefijo de numeración/ });
    expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeDisabled();
    expect(await axe(container)).toHaveNoViolations();

    await user.clear(prefixInput);
    await user.type(prefixInput, "uso");
    expect(prefixInput).toHaveValue("USO");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    expect(await screen.findByText("Otro formulario ya usa ese prefijo.")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Descartar" }));
    const discardDialog = await screen.findByRole("dialog", { name: "¿Descartar los cambios?" });
    await user.click(within(discardDialog).getByRole("button", { name: "Descartar cambios" }));
    expect(prefixInput).toHaveValue("VIS");
    unmount();

    server.use(
      http.get("/api/organization/forms/f-visita", () =>
        HttpResponse.json(makeForm({ prefixLocked: true, activeVersion: { id: "v3", number: 3, publishedAtUtc: "2026-10-08T17:00:00Z" }, canManage: false })),
      ),
    );
    const restore = asPhone();
    try {
      const readonlyPhone = mountForms(formReader, "/org/formularios/f-visita");
      expect(await screen.findByRole("heading", { level: 1, name: "Visita a cliente" })).toBeVisible();
      expect(screen.queryByRole("button", { name: "Guardar cambios" })).not.toBeInTheDocument();
      expect(await axe(readonlyPhone.container)).toHaveNoViolations();
      readonlyPhone.unmount();
    } finally {
      restore();
    }
  });

  it("resuelve un 409 mostrando solo lo distinto y «Quitada» lado a lado, con «Usar lo guardado» y «Conservar mis cambios»", async () => {
    let current = makeForm({ version: 3 });
    const freshOnServer = makeForm({
      name: "Visita técnica",
      version: 5,
      modifiedBy: "Martín Gómez",
      modifiedAtUtc: "2026-10-09T14:30:00Z",
      questions: [
        {
          fieldId: "q-cliente",
          type: "ShortText",
          label: "Cliente",
          help: null,
          required: true,
          maxLength: null,
          decimals: null,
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
          help: null,
          required: false,
          maxLength: null,
          decimals: null,
          minSelections: null,
          maxSelections: null,
          catalogId: null,
          presentation: null,
          options: [{ choiceId: "c-seg", label: "Seguimiento" }],
        },
      ],
    });

    let conflictTriggered = false;
    let lastSavedBody: UpdateFormDraftRequest | null = null;
    server.use(
      http.get("/api/organization/forms/f-visita", () => HttpResponse.json(current)),
      http.put("/api/organization/forms/f-visita/draft", async ({ request }) => {
        const body = (await request.json()) as UpdateFormDraftRequest;
        if (!conflictTriggered) {
          conflictTriggered = true;
          current = freshOnServer;
          return HttpResponse.json({ status: 409, code: "General.ConcurrencyConflict", title: "Conflicto" }, { status: 409 });
        }
        lastSavedBody = body;
        return HttpResponse.json({
          version: 6,
          questions: (body.questions ?? []).map((q, i) => ({
            fieldId: q.fieldId ?? `q-${i}`,
            type: q.type ?? "ShortText",
            label: q.label ?? "",
            help: q.help ?? null,
            required: q.required ?? false,
            maxLength: q.maxLength ?? null,
            decimals: q.decimals ?? null,
            minSelections: q.minSelections ?? null,
            maxSelections: q.maxSelections ?? null,
            catalogId: q.catalogId ?? null,
            presentation: null,
            options: (q.options ?? []).map((o, j) => ({
              choiceId: o.choiceId ?? `c-${j}`,
              label: o.label ?? "",
            })),
          })),
          titles: (body.titles ?? []).map((t, i) => ({
            titleId: t.titleId ?? `t-${i}`,
            text: t.text ?? "",
            start: t.start ?? 0,
          })),
        });
      }),
    );

    const { user } = mountForms(formDesigner, "/org/formularios/f-visita");
    const nameInput = await screen.findByRole("textbox", { name: /^Nombre/ });
    await user.clear(nameInput);
    await user.type(nameInput, "Visita comercial");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

    const dialog = await screen.findByRole("dialog", { name: "Revisar los cambios" });
    expect(within(dialog).getByText(/Martín Gómez/)).toBeVisible();
    expect(within(dialog).getByText("Visita técnica")).toBeVisible();
    expect(within(dialog).getByText("Visita comercial")).toBeVisible();
    expect(within(dialog).getByText("Quitada")).toBeVisible();

    await user.click(within(dialog).getByRole("button", { name: "Conservar mis cambios" }));
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(lastSavedBody).not.toBeNull());
    expect(lastSavedBody!.version).toBe(5);
    const motivoSent = lastSavedBody!.questions?.find((q) => q.fieldId === "q-motivo");
    expect(motivoSent?.options?.map((o) => o.choiceId)).toEqual(["c-seg"]);
  });

  it("ante un corte de red al guardar relee y compara solo el contenido: si coincide adopta versión e identidades, y si no conserva lo escrito y la versión previa", async () => {
    let serverForm = makeForm({ version: 3 });
    let cutMode: "not-saved" | "already-saved" = "not-saved";

    server.use(
      http.get("/api/organization/forms/f-visita", () => HttpResponse.json(serverForm)),
      http.put("/api/organization/forms/f-visita/draft", async ({ request }) => {
        const body = (await request.json()) as UpdateFormDraftRequest;
        if (cutMode === "already-saved") {
          serverForm = {
            ...serverForm,
            name: body.name ?? serverForm.name,
            version: 9,
            questions: (body.questions ?? []).map((q, idx) => ({
              fieldId: q.fieldId ?? `server-issued-q-${idx}`,
              type: q.type ?? "ShortText",
              label: q.label ?? "",
              help: q.help ?? null,
              required: q.required ?? false,
              maxLength: q.maxLength ?? null,
              decimals: q.type === "Number" ? (q.decimals ?? 0) : null,
              minSelections: q.minSelections ?? null,
              maxSelections: q.maxSelections ?? null,
              catalogId: q.catalogId ?? null,
              presentation: q.presentation ? { title: q.presentation.title ?? [], description: q.presentation.description ?? [] } : null,
              options: (q.options ?? []).map((o, oIdx) => ({
                choiceId: o.choiceId ?? `server-issued-c-${oIdx}`,
                label: o.label ?? "",
              })),
            })),
          };
        }
        return HttpResponse.error();
      }),
    );

    const { user } = mountForms(formDesigner, "/org/formularios/f-visita");
    const nameInput = await screen.findByRole("textbox", { name: /^Nombre/ });
    await user.clear(nameInput);
    await user.type(nameInput, "Visita con pregunta nueva");
    await user.click(screen.getByRole("button", { name: "Agregar pregunta" }));
    await user.type(screen.getByRole("textbox", { name: /^Pregunta/ }), "Comentarios");
    await user.click(screen.getByRole("button", { name: "Listo" }));

    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    expect(await screen.findByText("No pudimos guardar los cambios. Lo escrito se conserva.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeEnabled();
    expect(nameInput).toHaveValue("Visita con pregunta nueva");

    cutMode = "already-saved";
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeDisabled());
    expect(screen.getByRole("heading", { level: 1, name: "Visita con pregunta nueva" })).toBeVisible();
  });

  it("lo que se escribe mientras se guarda queda como cambio sin guardar, y el alta no deja editar mientras crea", async () => {
    let releaseSave!: () => void;
    const saveGate = new Promise<void>((resolve) => {
      releaseSave = resolve;
    });
    const bodies: UpdateFormDraftRequest[] = [];
    server.use(
      http.get("/api/organization/forms/f-visita", () => HttpResponse.json(makeForm())),
      http.put("/api/organization/forms/f-visita/draft", async ({ request }) => {
        const body = (await request.json()) as UpdateFormDraftRequest;
        bodies.push(body);
        if (bodies.length === 1) await saveGate;
        const saved = makeForm();
        return HttpResponse.json({ version: 3 + bodies.length, questions: saved.questions, titles: saved.titles });
      }),
    );

    const saving = mountForms(formDesigner, "/org/formularios/f-visita");
    const nameInput = await screen.findByRole("textbox", { name: /^Nombre/ });
    await saving.user.clear(nameInput);
    await saving.user.type(nameInput, "Visita comercial");
    await saving.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(bodies).toHaveLength(1));

    // Con la conexión lenta sigue escribiendo: al llegar el 200, lo suyo queda y se puede volver a guardar.
    await saving.user.type(nameInput, " y técnica");
    releaseSave();
    expect(await screen.findByRole("heading", { level: 1, name: "Visita comercial" })).toBeVisible();
    expect(nameInput).toHaveValue("Visita comercial y técnica");
    await saving.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(bodies).toHaveLength(2));
    expect(bodies[1]).toMatchObject({ name: "Visita comercial y técnica", version: 4 });
    saving.unmount();

    let releaseCreate!: () => void;
    const createGate = new Promise<void>((resolve) => {
      releaseCreate = resolve;
    });
    const created = makeForm({ id: "f-alta", name: "Alta de cliente", questions: [], titles: [], version: 1 });
    server.use(
      http.post("/api/organization/forms", async () => {
        await createGate;
        return HttpResponse.json(created, { status: 201 });
      }),
      http.get("/api/organization/forms/f-alta", () => HttpResponse.json(created)),
    );
    const creating = mountForms(formDesigner, "/org/formularios/nuevo");
    const newName = await screen.findByRole("textbox", { name: /^Nombre/ });
    await creating.user.type(newName, "Alta de cliente");
    await creating.user.click(screen.getByRole("button", { name: "Guardar borrador" }));
    await waitFor(() => expect(newName).toBeDisabled());
    expect(screen.getByRole("button", { name: "Agregar pregunta" })).toBeDisabled();
    releaseCreate();
    expect(await screen.findByRole("heading", { level: 1, name: "Alta de cliente" })).toBeVisible();
  });

  it("un guardado que responde tarde no pisa en la caché la ficha que guardó otra persona, y el borrador sigue sobre su propio guardado", async () => {
    let releaseSave!: () => void;
    const saveGate = new Promise<void>((resolve) => {
      releaseSave = resolve;
    });
    const bodies: UpdateFormDraftRequest[] = [];
    server.use(
      http.get("/api/organization/forms/f-visita", () => HttpResponse.json(makeForm())),
      http.put("/api/organization/forms/f-visita/draft", async ({ request }) => {
        const body = (await request.json()) as UpdateFormDraftRequest;
        bodies.push(body);
        if (bodies.length === 1) await saveGate;
        const saved = makeForm();
        return HttpResponse.json({ version: (body.version ?? 0) + 1, questions: saved.questions, titles: saved.titles });
      }),
    );

    const page = mountForms(formDesigner, "/org/formularios/f-visita");
    const nameInput = await screen.findByRole("textbox", { name: /^Nombre/ });
    await page.user.clear(nameInput);
    await page.user.type(nameInput, "Visita comercial");
    await page.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(bodies).toHaveLength(1));

    // Mientras el 200 (versión 4) viene en camino, una relectura deja en la caché lo que guardó otra persona después. Su
    // versión es menor a propósito: es opaca (xmin) y no dice cuál es más nueva.
    page.client.setQueryData(formQueryKey("f-visita"), makeForm({ name: "Visita de Laura", submitLabel: "Mandar", version: 2 }));
    releaseSave();
    await waitFor(() => expect(page.client.isMutating()).toBe(0));
    expect(page.client.getQueryData<FormDetailResponse>(formQueryKey("f-visita"))).toMatchObject({ name: "Visita de Laura", version: 2 });
    expect(nameInput).toHaveValue("Visita comercial");
    expect(screen.getByRole("textbox", { name: /^Texto del botón final/ })).toHaveValue("Enviar");

    // El próximo guardado parte del propio (versión 4): el servidor, que tiene el de Laura, respondería 409 con el conflicto.
    await page.user.type(nameInput, " y técnica");
    await page.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(bodies).toHaveLength(2));
    expect(bodies[1]).toMatchObject({ name: "Visita comercial y técnica", submitLabel: "Enviar", version: 4 });
  });

  it("valida entradas hostiles (prefijo inválido y decimales fuera de rango), permite cerrar con «Listo» la pregunta autoabierta y bloquea al llegar a 40 preguntas", async () => {
    const fortyQuestions = Array.from({ length: 40 }, (_, i) => ({
      fieldId: `q-${i + 1}`,
      type: (i === 0 ? "Number" : "ShortText") as FormDetailResponse["questions"][number]["type"],
      label: `Pregunta ${i + 1}`,
      help: null,
      required: false,
      maxLength: null,
      decimals: i === 0 ? 0 : null,
      minSelections: null,
      maxSelections: null,
      catalogId: null,
      presentation: null,
      options: [],
    }));
    server.use(http.get("/api/organization/forms/f-visita", () => HttpResponse.json(makeForm({ questions: fortyQuestions, titles: [] }))));

    const { user } = mountForms(formDesigner, "/org/formularios/f-visita");
    const addBtn = await screen.findByRole("button", { name: "Agregar pregunta" });
    expect(addBtn).toHaveAttribute("aria-disabled", "true");

    const prefixInput = screen.getByRole("textbox", { name: /^Prefijo de numeración/ });
    await user.clear(prefixInput);
    await user.type(prefixInput, "123");

    await user.click(screen.getByRole("button", { name: "Editar Pregunta 1" }));
    const decimalsInput = screen.getByRole("textbox", { name: /^Decimales/ });
    await user.clear(decimalsInput);
    await user.type(decimalsInput, "9");
    await user.click(screen.getByRole("button", { name: "Listo" }));
    expect(screen.queryByRole("textbox", { name: /^Decimales/ })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    expect(await screen.findByText(/Empezá con una letra mayúscula/)).toBeVisible();
    expect(await screen.findByText("Escribí un entero de 0 a 6.")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Listo" }));
    expect(screen.queryByRole("textbox", { name: /^Decimales/ })).not.toBeInTheDocument();
  });

  it("permite configurar una pregunta «Elegir de un catálogo» con varias opciones (columna Tipo «Elegir de un catálogo, varias, hasta N») y la apaga sin formcatalogs.read", async () => {
    const designerWithCatalogs = formsMember(["forms.read", "forms.manage", "formcatalogs.read"]);
    let savedBody: UpdateFormDraftRequest | null = null;

    server.use(
      http.get("/api/organization/forms/f-visita", () => HttpResponse.json(makeForm({ questions: [], titles: [] }))),
      http.get("/api/organization/forms/catalogs/filter-counts", () => HttpResponse.json({ all: 2, active: 2 })),
      http.get("/api/organization/forms/catalogs", () =>
        HttpResponse.json({
          items: [
            { id: "cat-sup", name: "Supervisores", source: "Members", valueType: "Text", optionsCount: null, isActive: true, usable: true },
          ],
          page: 1,
          pageSize: 10,
          totalCount: 1,
          totalPages: 1,
          hasPrevious: false,
          hasNext: false,
        }),
      ),
      http.get("/api/organization/forms/catalogs/cat-sup", () =>
        HttpResponse.json({
          id: "cat-sup",
          name: "Supervisores",
          description: null,
          source: "Members",
          valueType: "Text",
          isActive: true,
          usable: true,
          canManage: false,
          itemCounts: { total: 0, active: 0 },
          modifiedAtUtc: "2026-11-20T13:00:00Z",
          version: 1,
          fields: [],
          presentation: { title: ["text"], description: ["detail"] },
          presentationIssues: { count: 0, examples: [] },
        }),
      ),
      http.put("/api/organization/forms/f-visita/draft", async ({ request }) => {
        savedBody = (await request.json()) as UpdateFormDraftRequest;
        return HttpResponse.json({
          version: 4,
          questions: (savedBody.questions ?? []).map((q) => ({
            fieldId: "q-sup",
            type: q.type ?? "MultiChoice",
            label: q.label ?? "",
            help: q.help ?? null,
            required: q.required ?? true,
            maxLength: null,
            decimals: null,
            minSelections: q.minSelections ?? 1,
            maxSelections: q.maxSelections ?? 3,
            catalogId: q.catalogId ?? null,
            presentation: q.presentation ? { title: q.presentation.title ?? [], description: q.presentation.description ?? [] } : null,
            options: [],
          })),
          titles: [],
        });
      }),
    );

    const { user, unmount } = mountForms(designerWithCatalogs, "/org/formularios/f-visita");
    await user.click(await screen.findByRole("button", { name: "Agregar pregunta" }));
    await user.type(screen.getByRole("textbox", { name: /^Pregunta/ }), "Supervisor");
    await choose(user, "Tipo de respuesta", "Elegir de un catálogo");
    await choose(user, "Catálogo", /Supervisores/);
    await user.click(screen.getByRole("checkbox", { name: "Permitir elegir varias" }));
    await user.click(screen.getByRole("button", { name: "Listo" }));

    expect(screen.getByText("Elegir de un catálogo, varias, hasta 3")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(savedBody).not.toBeNull());
    expect(savedBody!.questions?.[0]).toMatchObject({
      type: "MultiChoice",
      label: "Supervisor",
      catalogId: "cat-sup",
      minSelections: 1,
      maxSelections: 3,
      required: true,
      options: [],
    });
    unmount();

    const withoutCatalogPerm = mountForms(formDesigner, "/org/formularios/f-visita");
    await withoutCatalogPerm.user.click(await screen.findByRole("button", { name: "Agregar pregunta" }));
    await withoutCatalogPerm.user.click(screen.getByRole("button", { name: /^Tipo de respuesta/ }));
    expect(screen.getByRole("option", { name: /Elegir de un catálogo/ })).toHaveAttribute("aria-disabled", "true");
    withoutCatalogPerm.unmount();
  });
});
