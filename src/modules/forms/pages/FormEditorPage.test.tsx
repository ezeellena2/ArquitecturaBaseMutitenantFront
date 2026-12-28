import { act, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { server } from "@/test/mocks/server";
import { choose } from "@/test/picker";
import { asPhone } from "@/test/utils/phone";
import { formQueryKey } from "../api/forms";
import { offeredFormsQueryPart } from "@/shared/api/resourceOptions";
import type { CreateFormRequest, FormDetailResponse, FormLifecycleResponse, UpdateFormDraftRequest } from "../api/types";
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
  it("mientras lee el formulario ya lleva la banda: la cabecera no cambia de forma al llegar", async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    server.use(http.get("/api/organization/forms/f-visita", async () => { await gate; return HttpResponse.json(makeForm()); }));
    const { container } = mountForms(formDesigner, "/org/formularios/f-visita");
    await screen.findByRole("heading", { level: 1, name: "Formulario" });
    expect(container.querySelector("[data-slot=page-cover]")).toBeInTheDocument();
    release();
    await screen.findByRole("group", { name: "Partes del diseño" });
    expect(container.querySelector("[data-slot=page-cover]")).toBeInTheDocument();
  });

  it("si se entró desde una carpeta, las migas la nombran, también después de sacar un parámetro de la dirección", async () => {
    server.use(http.get("/api/organization/forms/f-visita", () => HttpResponse.json(makeForm())), http.get("/api/organization/forms/folders/menu", () =>
      HttpResponse.json({ canManageFolders: false, folders: [{ id: "f-ventas", name: "Ventas", icon: "💼", systemKey: null, version: 1 }] })));
    const { router } = mountForms(formReader, "/org");
    await screen.findByRole("heading", { level: 1 });
    await act(() => router.navigate("/org/formularios/f-visita?reactivate=1", { state: { fromFolder: { organizationId: "empresa-a", rootId: "f-ventas", rootName: "Ventas" } } }));
    await waitFor(() => expect(router.state.location.search).toBe(""));
    expect(screen.getByRole("navigation", { name: "Migas de pan" })).toHaveTextContent("Inicio/Ventas/Visita a cliente");
  });

  it("en el teléfono deja de ofrecer la vista oficial de una versión previa cuando se apaga WhatsApp", async () => {
    const saved = makeForm({
      activeVersion: { id: "v3", number: 3, publishedAtUtc: "2026-10-08T17:00:00Z" },
      whatsAppConnected: false,
      hasConnectedNumber: false,
    });
    server.use(http.get("/api/organization/forms/f-visita", () => HttpResponse.json(saved)));
    const restore = asPhone();
    try {
      mountForms(formDesigner, "/org/formularios/f-visita");
      await screen.findByRole("heading", { level: 1, name: saved.name });
      expect(screen.queryByRole("button", { name: "Acciones de Visita a cliente" })).toBeNull();
      expect(screen.queryByRole("combobox", { name: /Dónde se completa/ })).not.toBeInTheDocument();
    } finally {
      restore();
    }
  });

  it("guarda el motivo de oferta como parte de Diseño y lo puede borrar sin publicar", async () => {
    const saved = makeForm({ offerWhen: "Cuando alguien visita un cliente." });
    const writes: UpdateFormDraftRequest[] = [];
    server.use(
      http.get("/api/organization/forms/f-visita", () => HttpResponse.json(saved)),
      http.put("/api/organization/forms/f-visita/draft", async ({ request }) => {
        writes.push(await request.json() as UpdateFormDraftRequest);
        return HttpResponse.json({ version: saved.version + writes.length, questions: saved.questions, titles: saved.titles });
      }),
    );
    const { user } = mountForms({ ...formDesigner, features: [...formDesigner.features, "assistant"] }, "/org/formularios/f-visita");
    await user.click(await screen.findByRole("button", { name: "Canales" }));
    const field = await screen.findByRole("textbox", { name: "Cuándo lo ofrece el asistente" });
    expect(field).toHaveValue(saved.offerWhen);
    await user.clear(field);
    await user.type(field, "Un vendedor visitó a un cliente.");
    const save = screen.getByRole("button", { name: "Guardar cambios" });
    await user.click(save);
    await waitFor(() => expect(writes).toHaveLength(1));
    expect(writes[0]).toMatchObject({ offerWhen: "Un vendedor visitó a un cliente.", version: 3 });
    await waitFor(() => expect(save).toBeDisabled());
    await user.clear(field);
    await user.click(save);
    await waitFor(() => expect(writes).toHaveLength(2));
    expect(writes[1]).toMatchObject({ offerWhen: "", version: 4 });
  });

  it("permite guardar solo para clientes si el borrador era solo app y WhatsApp se desconectó", async () => {
    const saved = makeForm({ appOnly: true, whatsAppConnected: false, hasConnectedNumber: false });
    const writes: UpdateFormDraftRequest[] = [];
    server.use(
      http.get("/api/organization/forms/f-visita", () => HttpResponse.json(saved)),
      http.put("/api/organization/forms/f-visita/draft", async ({ request }) => {
        writes.push(await request.json() as UpdateFormDraftRequest);
        return HttpResponse.json({ ...saved, audience: "Customers", appOnly: false, version: 4 });
      }),
    );
    const { user } = mountForms(formDesigner, "/org/formularios/f-visita");
    await screen.findByRole("heading", { level: 1, name: saved.name });
    expect(screen.queryByRole("combobox", { name: /Dónde se completa/ })).not.toBeInTheDocument();
    await user.click(await screen.findByRole("button", { name: "General" }));
    await choose(user, "Para quién es", "Clientes");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(writes).toHaveLength(1));
    expect(writes[0]).toMatchObject({ audience: "Customers", appOnly: false });
  });

  it("bloquea el guardado con decimales de cálculo fuera de rango y envía solo la precisión corregida", async () => {
    const calculation = { decimals: 0, tokens: [{ kind: "number" as const, value: "2.5" }] };
    const saved = makeForm({ titles: [], questions: [{
      fieldId: "q-total", type: "Calculation", label: "Total", required: false, presentation: null, recipientFilters: null,
      options: [], calculation,
    }] });
    const puts: UpdateFormDraftRequest[] = [];
    server.use(
      http.get("/api/organization/forms/f-visita", () => HttpResponse.json(saved)),
      http.put("/api/organization/forms/f-visita/draft", async ({ request }) => {
        const body = (await request.json()) as UpdateFormDraftRequest;
        puts.push(body);
        return HttpResponse.json({ ...saved, version: 4, questions: [{ ...saved.questions[0], calculation: body.questions?.[0]?.calculation }] });
      }),
    );
    const { user } = mountForms(formDesigner, "/org/formularios/f-visita");
    await user.click(await screen.findByRole("button", { name: "Editar Total" }));
    const decimals = screen.getByRole("textbox", { name: "Decimales" });
    await user.clear(decimals);
    await user.type(decimals, "7");
    const save = screen.getByRole("button", { name: "Guardar cambios" });
    expect(save).toBeEnabled();
    await user.click(save);
    expect(decimals).toHaveAttribute("aria-invalid", "true");
    expect(puts).toHaveLength(0);
    await user.clear(decimals);
    await user.type(decimals, "3");
    await user.click(save);
    await waitFor(() => expect(puts).toHaveLength(1));
    expect(puts[0]?.questions?.[0]?.calculation).toEqual({ ...calculation, decimals: 3 });
    expect(puts[0]?.questions?.[0]).not.toHaveProperty("calculationDecimalsInput");
  });

  it("tras perder la respuesta solo reutiliza la clave del mismo borrador", async () => {
    const keys: (string | null)[] = [];
    server.use(http.post("/api/organization/forms", ({ request }) => {
      keys.push(request.headers.get("Idempotency-Key"));
      return HttpResponse.error();
    }));
    const { user } = mountForms(formDesigner, "/org/formularios/nuevo");
    const name = await screen.findByRole("textbox", { name: /^Nombre/ });
    await user.type(name, "Pedido");
    const save = screen.getByRole("button", { name: "Guardar borrador" });
    for (const attempt of [1, 2, 3]) {
      if (attempt === 3) await user.type(name, " corregido");
      await user.click(save);
      await waitFor(() => { expect(keys).toHaveLength(attempt); expect(save).toBeEnabled(); });
    }
    expect(keys[0]).toBeTruthy();
    expect(keys[1]).toBe(keys[0]);
    expect(keys[2]).not.toBe(keys[0]);
  });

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

  it("el alta dice «Borrador» en su banda, también en el teléfono", async () => {
    const desktop = mountForms(formDesigner, "/org/formularios/nuevo");
    await screen.findByRole("heading", { level: 1, name: "Nuevo formulario" });
    const subline = desktop.container.querySelector('[data-slot="page-subline"]');
    expect(subline).toHaveTextContent("Borrador");
    desktop.unmount();

    const restore = asPhone();
    try {
      mountForms(formDesigner, "/org/formularios/nuevo");
      await screen.findByRole("heading", { level: 1, name: "Nuevo formulario" });
      expect(screen.getByText("Borrador")).toBeVisible();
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
    await user.click(await screen.findByRole("button", { name: "General" }));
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
    await user.click(await screen.findByRole("button", { name: "General" }));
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
    await user.click(await screen.findByRole("button", { name: "General" }));
    const nameInput = await screen.findByRole("textbox", { name: /^Nombre/ });
    await user.clear(nameInput);
    await user.type(nameInput, "Visita con pregunta nueva");
    await user.click(screen.getByRole("button", { name: "Preguntas" }));
    await user.click(screen.getByRole("button", { name: "Agregar pregunta" }));
    await user.type(screen.getByRole("textbox", { name: /^Pregunta/ }), "Comentarios");
    await user.click(screen.getByRole("button", { name: "Listo" }));

    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    expect(await screen.findByText("No pudimos guardar los cambios. Lo escrito se conserva.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeEnabled();
    // Cambiar de vista no pierde lo escrito, tampoco después de un guardado que falló.
    await user.click(screen.getByRole("button", { name: "General" }));
    expect(screen.getByRole("textbox", { name: /^Nombre/ })).toHaveValue("Visita con pregunta nueva");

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
    await saving.user.click(await screen.findByRole("button", { name: "General" }));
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
    await page.user.click(await screen.findByRole("button", { name: "General" }));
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

  it("en el alta, un error en los datos cierra la pregunta abierta y lleva al campo, también si lo rechaza el servidor", async () => {
    server.use(http.post("/api/organization/forms", () => HttpResponse.json(
      { status: 409, code: "Forms.Definition.PrefixTaken", title: "Prefijo ocupado", detail: "Otro formulario ya usa ese prefijo." }, { status: 409 })));
    const { user } = mountForms(formDesigner, "/org/formularios/nuevo");
    const addAndWrite = async (label: string) => {
      await user.click(await screen.findByRole("button", { name: "Agregar pregunta" }));
      await user.type(screen.getByRole("textbox", { name: /^Pregunta/ }), label);
    };
    await addAndWrite("Cliente");
    await user.click(screen.getByRole("button", { name: "Guardar borrador" }));
    expect(screen.getByText("Escribí el nombre del formulario.")).toBeVisible();
    await waitFor(() => expect(screen.getByRole("textbox", { name: /^Nombre/ })).toHaveFocus());

    await user.keyboard("Visita");
    await user.type(screen.getByRole("textbox", { name: /^Prefijo de numeración/ }), "USO");
    await addAndWrite("Motivo");
    await user.click(screen.getByRole("button", { name: "Guardar borrador" }));
    expect(await screen.findByText("Otro formulario ya usa ese prefijo.")).toBeVisible();
    await waitFor(() => expect(screen.getByRole("textbox", { name: /^Prefijo de numeración/ })).toHaveFocus());
    expect(screen.getByRole("button", { name: "Editar Motivo" })).toBeVisible();

    // Si rechaza una pregunta con otra abierta, se abre la rechazada con su error.
    server.use(http.post("/api/organization/forms", () => HttpResponse.json(
      { status: 400, code: "Forms.Definition.QuestionInvalid", title: "Pregunta", errors: { "questions.0": ["Revisá esta pregunta."] } }, { status: 400 })));
    await user.click(screen.getByRole("button", { name: "Editar Motivo" }));
    await user.click(screen.getByRole("button", { name: "Guardar borrador" }));
    expect(await screen.findByRole("group", { name: "Cliente" })).toBeVisible();
    expect(screen.getByText("Revisá esta pregunta.")).toBeVisible();
  });

  it.each([false, true])("«Más acciones» copia y da de baja desde el editor, apagadas con cambios sin guardar, y la vista «Diseño» cuenta preguntas y obligatorias (escribe mientras relee: %s)", async (writes) => {
    let current = makeForm({ activeVersion: { id: "v3", number: 3, publishedAtUtc: "2026-10-08T17:00:00Z" } });
    let releaseReads: Promise<void> | undefined;
    let release!: () => void;
    server.use(
      http.get("/api/organization/forms/f-visita", async () => {
        await releaseReads;
        return HttpResponse.json(current);
      }),
      http.get("/api/organization/forms/f-visita/lifecycle", () => HttpResponse.json({ appOnly: false, loadsInApp: true, openSends: 0, recordCount: 2 })),
      http.post("/api/organization/forms/f-visita/deactivation", () => {
        current = { ...current, version: 9, deactivated: { atUtc: "2026-10-09T12:00:00Z", byName: "Lucía Fernández" } };
        releaseReads = new Promise((resolve) => { release = resolve; });
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { user } = mountForms(formDesigner, "/org/formularios/f-visita");
    expect((await screen.findByText("Obligatorias")).nextElementSibling).toHaveTextContent("1");

    await user.click(screen.getByRole("button", { name: "Copiar" }));
    const copy = await screen.findByRole("dialog");
    expect(copy).toHaveAccessibleName(/Copiar/);
    await user.click(within(copy).getByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Copiar" })).toHaveFocus());

    await user.click(screen.getByRole("button", { name: "Editar Cliente" }));
    await user.type(screen.getByRole("textbox", { name: /^Pregunta/ }), " final");
    await user.click(screen.getByRole("button", { name: "Listo" }));
    for (const name of ["Copiar", "Dar de baja"]) {
      expect(screen.getByRole("button", { name })).toHaveAttribute("aria-disabled", "true");
      expect(screen.getByRole("button", { name })).toHaveAccessibleDescription(/Primero guardá los cambios\.$/);
    }
    await user.click(screen.getByRole("button", { name: "Descartar" }));
    await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Descartar cambios" }));

    await user.click(screen.getByRole("button", { name: "Dar de baja" }));
    const dialog = await screen.findByRole("dialog", { name: /Dar de baja/ });
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "Dar de baja" })).toBeEnabled());
    await user.click(within(dialog).getByRole("button", { name: "Dar de baja" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    if (writes) {
      // Lo que se escribe mientras se relee la ficha no se pierde, ni se le saca el foco.
      await user.click(screen.getByRole("button", { name: "Editar Cliente" }));
      await user.type(screen.getByRole("textbox", { name: /^Pregunta/ }), " nuevo");
    }
    release();
    expect(await screen.findByText("De baja · versión 3")).toBeVisible();
    if (writes) {
      expect(screen.getByRole("textbox", { name: /^Pregunta/ })).toHaveValue("Cliente nuevo");
      expect(screen.getByRole("textbox", { name: /^Pregunta/ })).toHaveFocus();
      await user.click(screen.getByRole("button", { name: "Listo" }));
    } else await waitFor(() => expect(screen.getByRole("button", { name: "Reactivar" })).toHaveFocus());
    expect(screen.queryByRole("heading", { name: "Más acciones" })).not.toBeInTheDocument();
  });

  it("quien solo mira no ve Copiar ni Dar de baja, y puede recorrer las vistas sin tocar nada", async () => {
    server.use(http.get("/api/organization/forms/f-visita", () => HttpResponse.json(makeForm({
      canManage: false, canPublish: false, activeVersion: { id: "v3", number: 3, publishedAtUtc: "2026-10-08T17:00:00Z" },
    }))));
    const { user } = mountForms(formReader, "/org/formularios/f-visita");
    await user.click(await screen.findByRole("button", { name: "Ver pregunta Motivo" }));
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Listo" }));
    expect(screen.queryByRole("button", { name: "Copiar" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Dar de baja" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "General" }));
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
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

    await user.click(await screen.findByRole("button", { name: "General" }));
    const prefixInput = screen.getByRole("textbox", { name: /^Prefijo de numeración/ });
    await user.clear(prefixInput);
    await user.type(prefixInput, "123");

    await user.click(screen.getByRole("button", { name: "Preguntas" }));
    await user.click(screen.getByRole("button", { name: "Editar Pregunta 1" }));
    const decimalsInput = screen.getByRole("textbox", { name: /^Decimales/ });
    await user.clear(decimalsInput);
    await user.type(decimalsInput, "9");
    await user.click(screen.getByRole("button", { name: "Listo" }));
    expect(screen.queryByRole("textbox", { name: /^Decimales/ })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    // Primero se abre la pregunta; «General» avisa que también tiene algo para corregir.
    expect(await screen.findByText("Escribí un entero de 0 a 6.")).toBeVisible();
    await user.clear(screen.getByRole("textbox", { name: /^Decimales/ }));
    await user.type(screen.getByRole("textbox", { name: /^Decimales/ }), "2");
    await user.click(screen.getByRole("button", { name: "Listo" }));
    expect(screen.queryByRole("textbox", { name: /^Decimales/ })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^General/ })).toHaveTextContent("Hay algo para corregir");

    // Sin preguntas con errores, guardar lleva a donde está el campo.
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    expect(await screen.findByText(/Empezá con una letra mayúscula/)).toBeVisible();
    expect(screen.getByRole("button", { name: /^General/ })).toHaveAttribute("aria-pressed", "true");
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

describe("El formulario dado de baja (E17 · F5)", { timeout: 20_000 }, () => {
  const details = "Quién lo dio de baja, cuándo y qué pasa en WhatsApp";
  const offeredKey = ["whatsapp", "chats", "internal", offeredFormsQueryPart, "c-tomas", {}] as const;

  function deactivatedForm(extra: Partial<FormDetailResponse> = {}): FormDetailResponse {
    return makeForm({
      prefixLocked: true,
      activeVersion: { id: "v2", number: 2, publishedAtUtc: "2026-09-20T12:00:00Z" },
      deactivated: { byName: "Ana Gómez", atUtc: "2026-10-09T13:12:00Z" },
      retirement: { state: "Pending" },
      ...extra,
    });
  }

  function serveDeactivated(form: () => FormDetailResponse, lifecycle: () => FormLifecycleResponse = () => ({ openSends: 0, recordCount: 0 })) {
    const lifecycleReads: string[] = [];
    server.use(
      http.get("/api/organization/forms/f-visita", () => HttpResponse.json(form())),
      http.get("/api/organization/forms/f-visita/lifecycle", ({ request }) => {
        lifecycleReads.push(request.url);
        return HttpResponse.json(lifecycle());
      }),
    );
    return lifecycleReads;
  }

  async function openDetails(user: ReturnType<typeof mountForms>["user"], name: string) {
    await user.click(await screen.findByRole("button", { name: details }));
    return screen.findByRole("dialog", { name });
  }

  it("dice «De baja · versión 2» con su ⓘ: quién y cuándo en una frase y lo que pasa en WhatsApp, en sus cuatro estados (175)", async () => {
    let form = deactivatedForm();
    let lifecycle: FormLifecycleResponse = { openSends: 2, lastExpiresAtUtc: "2026-10-10T21:40:00Z", recordCount: 12, retirement: { state: "Pending" } };
    const reads = serveDeactivated(() => form, () => lifecycle);

    // Pendiente, con envíos abiertos: los lee al abrir la ⓘ y dice cuándo vence el último.
    const pending = mountForms(formDesigner, "/org/formularios/f-visita");
    expect(await screen.findByText("De baja · versión 2")).toBeVisible();
    expect(reads).toHaveLength(0);
    const dialog = await openDetails(pending.user, "Visita a cliente · dado de baja");
    expect(within(dialog).getByText("Lo dio de baja Ana Gómez el 09/10/2026, 10:12.")).toBeVisible();
    // «En WhatsApp» es una fila de DetailGrid, con el valor a la derecha (FRM-Editor-Baja), nunca un subtítulo con el texto abajo.
    expect(within(dialog).queryByRole("heading", { name: "En WhatsApp" })).not.toBeInTheDocument();
    expect(within(dialog).getByRole("term")).toHaveTextContent("En WhatsApp");
    await waitFor(() => expect(within(dialog).getByRole("definition")).toHaveTextContent(
      "Se deprecan cuando venzan los 2 envíos abiertos. El último vence el 10/10/2026 a las 18:40."));
    expect(await axe(pending.container)).toHaveNoViolations();
    // En la compu lleva la × del encabezado y «Cerrar», abajo, como su tablero.
    const closes = within(dialog).getAllByRole("button", { name: "Cerrar" });
    expect(closes).toHaveLength(2);
    const cross = closes.find((button) => button.dataset.slot === "dialog-close")!;
    expect(cross).toBeDefined();
    expect(cross).not.toHaveClass("md:hidden");
    await pending.user.click(cross);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    pending.unmount();

    // Pendiente, sin envíos abiertos: el texto de «Dar de baja».
    lifecycle = { openSends: 0, lastExpiresAtUtc: null, recordCount: 12, retirement: { state: "Pending" } };
    const now = mountForms(formDesigner, "/org/formularios/f-visita");
    const nowDialog = await openDetails(now.user, "Visita a cliente · dado de baja");
    expect(await within(nowDialog).findByText("No hay envíos abiertos: se deprecan ahora sus Flows.")).toBeVisible();
    now.unmount();

    // Ya deprecados: la fecha y los efectos de la baja se consultan al abrir el detalle.
    form = deactivatedForm({ retirement: { state: "Deprecated", deprecatedAtUtc: "2026-10-12T21:45:00Z" } });
    const before = reads.length;
    const deprecated = mountForms(formDesigner, "/org/formularios/f-visita");
    const deprecatedDialog = await openDetails(deprecated.user, "Visita a cliente · dado de baja");
    expect(within(deprecatedDialog).getByText("Deprecados el 12/10/2026, 18:45.")).toBeVisible();
    await waitFor(() => expect(reads).toHaveLength(before + 1));
    deprecated.unmount();

    // Sin confirmar y «No se pudo»: van al lado, con su ⓘ de ayuda, sin la ⓘ que abre el detalle.
    for (const [state, label, help] of [
      ["Uncertain", "Sin confirmar en WhatsApp", "Lo seguimos consultando, sin pedirlo de nuevo."],
      ["NeedsAttention", "No se pudo deprecar en WhatsApp", "WhatsApp lo rechazó o no lo confirmó después de varios intentos. No frena nada del formulario."],
    ] as const) {
      form = deactivatedForm({ retirement: { state } });
      const mounted = mountForms(formDesigner, "/org/formularios/f-visita");
      expect(await screen.findByText(label)).toBeVisible();
      expect(screen.getByText("De baja · versión 2")).toBeVisible();
      expect(screen.getByRole("img", { name: help })).toBeVisible();
      expect(screen.queryByRole("button", { name: details })).not.toBeInTheDocument();
      mounted.unmount();
    }
  });

  it("muestra en la baja del editor la oferta detenida y las sugerencias que vuelven al reactivar", async () => {
    serveDeactivated(() => deactivatedForm(), () => ({ openSends: 0, assistantOffers: true, incomingSuggestions: 2 }));
    const { user } = mountForms(formDesigner, "/org/formularios/f-visita");
    const dialog = await openDetails(user, "Visita a cliente · dado de baja");
    expect(await within(dialog).findByText("No lo ofrece.")).toBeVisible();
    expect(within(dialog).getByText("2 hacia este formulario: no se ofrecen; vuelven si se reactiva.")).toBeVisible();
  });

  it("«Reactivar» va en el lugar de «Publicar», sin la vista oficial; el ⋮ lleva Copiar y Borrar, apagado con respuestas, y se edita y se guarda como siempre", async () => {
    const puts: UpdateFormDraftRequest[] = [];
    serveDeactivated(() => deactivatedForm({ hasRecords: true }));
    server.use(
      http.put("/api/organization/forms/f-visita/draft", async ({ request }) => {
        const body = (await request.json()) as UpdateFormDraftRequest;
        puts.push(body);
        return HttpResponse.json({ version: 4, questions: makeForm().questions, titles: makeForm().titles });
      }),
    );

    const { user, container } = mountForms(formDesigner, "/org/formularios/f-visita");
    const reactivate = await screen.findByRole("button", { name: "Reactivar" });
    expect(reactivate).not.toHaveAttribute("aria-disabled");
    expect(screen.queryByRole("button", { name: "Publicar en WhatsApp" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ver vista oficial" })).not.toBeInTheDocument();

    screen.getByRole("button", { name: "Acciones de Visita a cliente" }).focus();
    await user.keyboard("{Enter}");
    const menu = await screen.findByRole("menu");
    expect(within(menu).getAllByRole("menuitem")).toHaveLength(3);
    expect(within(menu).getByRole("menuitem", { name: "Carpetas…" })).not.toHaveAttribute("aria-disabled");
    expect(within(menu).getByRole("menuitem", { name: "Copiar" })).not.toHaveAttribute("aria-disabled");
    expect(within(menu).getByRole("menuitem", { name: "Borrar" })).toHaveAttribute("aria-disabled", "true");
    expect(within(menu).getByRole("menuitem", { name: "Borrar" })).toHaveAccessibleDescription("Tiene respuestas y no se puede borrar.");
    await user.keyboard("{Escape}");

    // Editar apaga «Reactivar» y «Copiar», que copia lo guardado, con su motivo; guardar los vuelve a prender.
    await user.click(await screen.findByRole("button", { name: "General" }));
    const name = screen.getByRole("textbox", { name: /^Nombre/ });
    await user.clear(name);
    await user.type(name, "Visita a cliente 2");
    expect(screen.getByRole("button", { name: "Reactivar" })).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByRole("button", { name: "Reactivar" })).toHaveAccessibleDescription("Primero guardá los cambios.");
    await user.click(screen.getByRole("button", { name: /^Acciones de Visita a cliente/ }));
    const dirtyMenu = await screen.findByRole("menu");
    expect(within(dirtyMenu).getByRole("menuitem", { name: "Copiar" })).toHaveAttribute("aria-disabled", "true");
    expect(within(dirtyMenu).getByRole("menuitem", { name: "Copiar" })).toHaveAccessibleDescription("Primero guardá los cambios.");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(puts).toHaveLength(1));
    expect(puts[0]).toMatchObject({ name: "Visita a cliente 2" });
    await waitFor(() => expect(screen.getByRole("button", { name: "Reactivar" })).not.toHaveAttribute("aria-disabled"));
    await user.click(screen.getByRole("button", { name: /^Acciones de Visita a cliente/ }));
    expect(within(await screen.findByRole("menu")).getByRole("menuitem", { name: "Copiar" })).not.toHaveAttribute("aria-disabled");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
    expect(await axe(container)).toHaveNoViolations();
  });

  it("en el teléfono la ⓘ de la barra abre «De baja» con el nombre y la versión, «Reactivar» está en la banda y el ⋮ lleva Copiar y Borrar, que dice su motivo con un toque (211)", async () => {
    serveDeactivated(() => deactivatedForm({ hasRecords: true, retirement: { state: "Deprecated", deprecatedAtUtc: "2026-10-12T21:45:00Z" } }));
    const restore = asPhone();
    try {
      const { user, container } = mountForms(formDesigner, "/org/formularios/f-visita");
      expect(await screen.findByText("De baja · versión 2")).toBeVisible();
      expect(screen.queryByRole("button", { name: "Así lo ve quien lo recibe" })).not.toBeInTheDocument();
      const dialog = await openDetails(user, "De baja");
      expect(within(dialog).getByText("Visita a cliente · versión 2")).toBeVisible();
      expect(within(dialog).getByRole("term")).toHaveTextContent("En WhatsApp");
      expect(within(dialog).getByRole("definition")).toHaveTextContent("Deprecados el 12/10/2026, 18:45.");
      await user.keyboard("{Escape}");
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
      expect(screen.getByRole("button", { name: "Reactivar" })).not.toHaveAttribute("aria-disabled");

      await user.click(screen.getByRole("button", { name: "Acciones de Visita a cliente" }));
      const sheet = await screen.findByRole("dialog", { name: "Visita a cliente" });
      expect(within(sheet).getAllByRole("menuitem")).toHaveLength(3);
      expect(within(sheet).getByRole("menuitem", { name: "Carpetas…" })).not.toHaveAttribute("aria-disabled");
      expect(within(sheet).getByRole("menuitem", { name: "Copiar" })).not.toHaveAttribute("aria-disabled");
      const remove = within(sheet).getByRole("menuitem", { name: "Borrar" });
      expect(remove).toHaveAttribute("aria-disabled", "true");
      await user.click(remove);
      expect(await screen.findByRole("tooltip")).toHaveTextContent("Tiene respuestas y no se puede borrar.");
      expect(await axe(container)).toHaveNoViolations();
    } finally {
      restore();
    }
  });

  it("«Reactivar» del ⋮ de la lista llega con ?reactivate=1 y abre acá su diálogo, una sola vez (131)", async () => {
    serveDeactivated(() => deactivatedForm());
    server.use(
      http.post("/api/organization/forms/f-visita/publication-checks", () => HttpResponse.json({
        contentHash: "hash-v3", canPublish: true, nextVersionNumber: 3, hasConnectedNumber: true, hasAccountWithoutFlow: false,
        issues: [], changes: [], warnings: [], nextRecordNumber: "VIS-000013", reactivates: true,
      })),
    );
    const { router } = mountForms(formDesigner, "/org/formularios/f-visita?reactivate=1");
    expect(await screen.findByRole("dialog", { name: "Reactivar «Visita a cliente»" })).toBeVisible();
    await waitFor(() => expect(router.state.location.search).toBe(""));
  });

  it("con envíos abiertos, «¿Borrar…?» dice por qué no se puede borrar, no que cambió la situación, y apaga «Borrar»", async () => {
    serveDeactivated(() => deactivatedForm(), () => ({ openSends: 2, recordCount: 0, retirement: { state: "Pending" } }));
    const { user } = mountForms(formDesigner, "/org/formularios/f-visita");
    (await screen.findByRole("button", { name: "Acciones de Visita a cliente" })).focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("menuitem", { name: "Borrar" }));
    const confirm = await screen.findByRole("dialog", { name: "¿Borrar «Visita a cliente»?" });
    expect(await within(confirm).findByRole("alert")).toHaveTextContent("Tiene envíos abiertos y no se puede borrar.");
    expect(within(confirm).queryByText(/Cambió la situación/)).not.toBeInTheDocument();
    expect(within(confirm).getByRole("button", { name: "Borrar" })).toBeDisabled();
  });

  it("cerrar «¿Borrar…?» después de un 409 vuelve a leer la ficha, y el siguiente intento borra con la versión nueva", async () => {
    let form = deactivatedForm({ version: 2 });
    serveDeactivated(() => form, () => ({ openSends: 0, recordCount: 0, retirement: { state: "Pending" } }));
    const deletes: string[] = [];
    server.use(
      http.delete("/api/organization/forms/f-visita", ({ request }) => {
        deletes.push(new URL(request.url).search);
        if (deletes.length === 1) {
          // Otra persona guardó el borrador mientras tanto: la ficha pasa a la versión 3.
          form = deactivatedForm({ version: 3 });
          return HttpResponse.json(
            { status: 409, code: "General.ConcurrencyConflict", detail: "Otra persona lo cambió.", traceId: "t" },
            { status: 409 },
          );
        }
        return new HttpResponse(null, { status: 204 });
      }),
      http.get("/api/organization/forms", () => HttpResponse.json({ items: [], page: 1, pageSize: 20, totalCount: 0, totalPages: 1, hasPrevious: false, hasNext: false })),
    );

    const { user, router } = mountForms(formDesigner, "/org/formularios/f-visita");
    const openRemove = async () => {
      (await screen.findByRole("button", { name: "Acciones de Visita a cliente" })).focus();
      await user.keyboard("{Enter}");
      await user.click(await screen.findByRole("menuitem", { name: "Borrar" }));
      const confirm = await screen.findByRole("dialog", { name: "¿Borrar «Visita a cliente»?" });
      await waitFor(() => expect(within(confirm).getByRole("button", { name: "Borrar" })).toBeEnabled());
      return confirm;
    };

    const first = await openRemove();
    await user.click(within(first).getByRole("button", { name: "Borrar" }));
    expect(await within(first).findByText("Cambió la situación del formulario. Cerrá este diálogo y revisalo antes de borrarlo.")).toBeVisible();
    expect(within(first).getByRole("button", { name: "Borrar" })).toBeDisabled();
    await user.click(within(first).getByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    const second = await openRemove();
    await user.click(within(second).getByRole("button", { name: "Borrar" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/org/formularios"));
    expect(deletes).toEqual(["?version=2", "?version=3"]);
  });

  it("borrar desde el ⋮ vuelve a la lista sin preguntar y vuelve a leer los formularios que ofrece «Enviar formulario» (lección 3)", async () => {
    serveDeactivated(() => deactivatedForm(), () => ({ openSends: 0, recordCount: 0, retirement: { state: "Pending" } }));
    let deleted = false;
    server.use(
      http.delete("/api/organization/forms/f-visita", () => {
        deleted = true;
        return new HttpResponse(null, { status: 204 });
      }),
      http.get("/api/organization/forms", () => HttpResponse.json({ items: [], page: 1, pageSize: 20, totalCount: 0, totalPages: 1, hasPrevious: false, hasNext: false })),
    );

    const { user, client, router } = mountForms(formDesigner, "/org/formularios/f-visita");
    client.setQueryData(offeredKey, { forms: [] });
    (await screen.findByRole("button", { name: "Acciones de Visita a cliente" })).focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("menuitem", { name: "Borrar" }));
    const confirm = await screen.findByRole("dialog", { name: "¿Borrar «Visita a cliente»?" });
    await waitFor(() => expect(within(confirm).getByRole("button", { name: "Borrar" })).not.toHaveAttribute("aria-disabled"));
    await user.click(within(confirm).getByRole("button", { name: "Borrar" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/org/formularios"));
    expect(deleted).toBe(true);
    expect(client.getQueryState(offeredKey)?.isInvalidated).toBe(true);
  });
});
