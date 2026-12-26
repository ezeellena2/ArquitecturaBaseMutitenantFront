import { invalidateLiveNotices } from "@/shared/api/liveNotices";
import { act, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { offeredFormsQueryPart } from "@/shared/api/resourceOptions";
import { organizationProblemResponse } from "@/test/mocks/organizationAvailability";
import { server } from "@/test/mocks/server";
import { asPhone } from "@/test/utils/phone";
import { rereadAll } from "@/test/utils/rereadAll";
import { formQueryKey } from "../api/forms";
import type {
  CreateFormPublicationRequest,
  FormDetailResponse,
  FormPublicationResponse,
  PublicationCheckResponse,
  ResolveFormPublicationRequest,
  UpdateFormDraftRequest,
} from "../api/types";
import { formsMember, mountForms } from "../test/support";

const toastMocks = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
}));

vi.mock("@/shared/ui/sonner", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared/ui/sonner")>();
  return {
    ...actual,
    toastSuccess: (...args: Parameters<typeof actual.toastSuccess>) => {
      toastMocks.success(...args);
      return actual.toastSuccess(...args);
    },
    toastError: (...args: Parameters<typeof actual.toastError>) => {
      toastMocks.error(...args);
      return actual.toastError(...args);
    },
  };
});

const formPublisher = formsMember(["forms.read", "forms.manage", "forms.publish"]);
const formManagerNoPublish = formsMember(["forms.read", "forms.manage"]);

function asNarrowPhone320(): () => void {
  const restorePhone = asPhone();
  const prevWidth = window.innerWidth;
  Object.defineProperty(window, "innerWidth", { configurable: true, writable: true, value: 320 });
  return () => {
    Object.defineProperty(window, "innerWidth", { configurable: true, writable: true, value: prevWidth });
    restorePhone();
  };
}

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
        fieldId: "q-obs",
        type: "LongText",
        label: "Observaciones",
        help: "Ayuda extensa",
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
    titles: [],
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

const readyCheck: PublicationCheckResponse = {
  contentHash: "hash-fijo-v4",
  canPublish: true,
  nextVersionNumber: 4,
  hasConnectedNumber: true,
  hasAccountWithoutFlow: false,
  issues: [],
  changes: [{ kind: "Added", fieldId: "q-obs", label: "Observaciones" }],
  warnings: [],
  nextRecordNumber: "VIS-000025",
  reactivates: false,
};

beforeAll(async () => {
  await import("../pages/FormPage");
  await import("../pages/FormEditorPage");
});

beforeEach(() => {
  toastMocks.success.mockClear();
  toastMocks.error.mockClear();
  server.use(http.get("/api/organization/whatsapp/untaken", () => HttpResponse.json({ customers: 0, internal: null })));
});

describe("PublicationBand + cierre de publicación en FormEditorPage (E14 · F5)", { timeout: 15_000 }, () => {
  it("sigue la publicación con avisos en vivo, ante un corte ofrece «Consultar publicación» («Consultando…», nunca «Reintentar») y avisa «Publicamos la versión N.» solo en el editor donde empezó", async () => {
    let currentForm = makeForm();
    let publicationReads = 0;
    let releaseManualCheck!: () => void;
    const manualCheckGate = new Promise<void>((resolve) => {
      releaseManualCheck = resolve;
    });

    server.use(
      http.get("/api/organization/forms/f-visita", () => HttpResponse.json(currentForm)),
      http.post("/api/organization/forms/f-visita/publication-checks", () => HttpResponse.json(readyCheck)),
      http.post("/api/organization/forms/f-visita/publications", () => {
        currentForm = makeForm({ publication: { id: "pub-4", state: "Publishing", versionNumber: 4 } });
        return HttpResponse.json({ publicationId: "pub-4", state: "Accepted" }, { status: 202 });
      }),
      http.get("/api/organization/forms/f-visita/publications/pub-4", () => {
        publicationReads += 1;
        if (publicationReads === 1) {
          return HttpResponse.json<FormPublicationResponse>({
            id: "pub-4",
            state: "Publishing",
            versionNumber: 4,
          });
        }
        return HttpResponse.error();
      }),
      http.post("/api/organization/forms/f-visita/publications/pub-4/check", async () => {
        await manualCheckGate;
        currentForm = makeForm({
          activeVersion: { id: "v4", number: 4, publishedAtUtc: "2026-09-27T13:45:00Z" },
          publication: { id: "pub-4", state: "Published", versionNumber: 4 },
        });
        return HttpResponse.json<FormPublicationResponse>({
          id: "pub-4",
          state: "Published",
          versionNumber: 4,
        });
      }),
    );

    const { user, container, unmount, client } = mountForms(formPublisher, "/org/formularios/f-visita");
    await screen.findByRole("heading", { level: 1, name: "Visita a cliente" });

    await user.click(screen.getByRole("button", { name: "Publicar en WhatsApp" }));
    const dlg = await screen.findByRole("dialog", { name: "Publicar la versión 4 en WhatsApp" });
    await within(dlg).findByText("Observaciones");
    await user.click(within(dlg).getByRole("button", { name: "Publicar versión 4" }));

    expect(await screen.findByText("Publicando la versión 4")).toBeVisible();
    const disabledPublish = screen.getByRole("button", { name: "Publicar en WhatsApp" });
    expect(disabledPublish).toHaveAttribute("aria-disabled", "true");

    await waitFor(() => expect(publicationReads).toBe(1));
    await act(() => invalidateLiveNotices(client, { access: "business", tenantId: formPublisher.activeTenantId ?? null, userId: formPublisher.id }, "forms"));

    // Si falla una lectura, muestra «Consultar publicación».
    await waitFor(
      () => expect(toastMocks.error).toHaveBeenCalledWith("No pudimos actualizar el estado de la publicación."),
      { timeout: 3_000 },
    );
    const checkBtn = await screen.findByRole("button", { name: "Consultar publicación" });
    expect(screen.queryByRole("button", { name: "Reintentar" })).not.toBeInTheDocument();

    await user.click(checkBtn);
    expect(screen.getByRole("button", { name: /Consultando…/ })).toHaveAttribute("aria-busy", "true");

    releaseManualCheck();
    expect(await screen.findByText("Publicado · versión 4")).toBeVisible();
    expect(toastMocks.success).toHaveBeenCalledWith("Publicamos la versión 4.");
    expect(await axe(container)).toHaveNoViolations();
    unmount();

    // Otro operador que abre el editor con la publicación ya iniciada NO recibe el toast de origen al terminar.
    toastMocks.success.mockClear();
    let otherEditorForm = makeForm({
      publication: { id: "pub-5", state: "Publishing", versionNumber: 5 },
    });
    server.use(
      http.get("/api/organization/forms/f-visita", () => HttpResponse.json(otherEditorForm)),
      http.get("/api/organization/forms/f-visita/publications/pub-5", () => {
        otherEditorForm = makeForm({
          activeVersion: { id: "v5", number: 5, publishedAtUtc: "2026-09-27T14:00:00Z" },
          publication: { id: "pub-5", state: "Published", versionNumber: 5 },
        });
        return HttpResponse.json<FormPublicationResponse>({
          id: "pub-5",
          state: "Published",
          versionNumber: 5,
        });
      }),
    );

    const other = mountForms(formPublisher, "/org/formularios/f-visita");
    expect(await screen.findByText("Publicado · versión 5")).toBeVisible();
    expect(toastMocks.success).not.toHaveBeenCalled();
    other.unmount();
  });

  it("si otra persona guarda mientras se publica, guardar lo escrito en ese rato responde 409 con el conflicto lado a lado y no pisa lo suyo", async () => {
    let currentForm = makeForm();
    const sentVersions: number[] = [];
    server.use(
      http.get("/api/organization/forms/f-visita", () => HttpResponse.json(currentForm)),
      http.post("/api/organization/forms/f-visita/publication-checks", () => HttpResponse.json(readyCheck)),
      http.post("/api/organization/forms/f-visita/publications", () =>
        HttpResponse.json({ publicationId: "pub-4", state: "Accepted" }, { status: 202 }),
      ),
      http.get("/api/organization/forms/f-visita/publications/pub-4", () =>
        HttpResponse.json<FormPublicationResponse>(
          currentForm.publication ?? { id: "pub-4", state: "Publishing", versionNumber: 4 },
        ),
      ),
      http.put("/api/organization/forms/f-visita/draft", async ({ request }) => {
        const body = (await request.json()) as UpdateFormDraftRequest;
        sentVersions.push(Number(body.version));
        if (body.version !== currentForm.version) {
          return HttpResponse.json({ status: 409, code: "General.ConcurrencyConflict", title: "Conflicto" }, { status: 409 });
        }
        return HttpResponse.json({ version: currentForm.version + 1, questions: currentForm.questions, titles: currentForm.titles });
      }),
    );

    const { user, client } = mountForms(formPublisher, "/org/formularios/f-visita");
    await user.click(await screen.findByRole("button", { name: "General" }));
    const nameInput = await screen.findByRole("textbox", { name: /^Nombre/ });
    await user.click(screen.getByRole("button", { name: "Publicar en WhatsApp" }));
    const dlg = await screen.findByRole("dialog", { name: "Publicar la versión 4 en WhatsApp" });
    await within(dlg).findByText("Observaciones");
    await user.click(within(dlg).getByRole("button", { name: "Publicar versión 4" }));
    expect(await screen.findByText("Publicando la versión 4")).toBeVisible();

    // Ana cambia el nombre y no guarda; en ese rato Beto cambia el texto del botón y guarda, y la publicación termina.
    await user.clear(nameInput);
    await user.type(nameInput, "Visita de Ana");
    currentForm = makeForm({
      submitLabel: "Mandar",
      version: 4,
      modifiedBy: "Beto Ruiz",
      activeVersion: { id: "v4", number: 4, publishedAtUtc: "2026-09-27T13:45:00Z" },
      publication: { id: "pub-4", state: "Published", versionNumber: 4 },
    });
    await act(() => invalidateLiveNotices(client, { access: "business", tenantId: formPublisher.activeTenantId ?? null, userId: formPublisher.id }, "forms"));
    expect(await screen.findByText("Publicado · versión 4")).toBeVisible();
    expect(nameInput).toHaveValue("Visita de Ana");

    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    const conflict = await screen.findByRole("dialog", { name: "Revisar los cambios" });
    expect(within(conflict).getByText(/Beto Ruiz/)).toBeVisible();
    expect(sentVersions).toEqual([3]);
  });

  it("ante corte de red al publicar relee el formulario y, si no figura, ofrece «Repetir el mismo intento» con la misma Idempotency-Key y contentHash (también en teléfono 320)", async () => {
    const sentAttempts: Array<{ key: string | null; body: CreateFormPublicationRequest }> = [];
    let currentForm = makeForm();
    let failNetwork = true;

    server.use(
      http.get("/api/organization/forms/f-visita", () => HttpResponse.json(currentForm)),
      http.post("/api/organization/forms/f-visita/publication-checks", () => HttpResponse.json(readyCheck)),
      http.post("/api/organization/forms/f-visita/publications", async ({ request }) => {
        const body = (await request.json()) as CreateFormPublicationRequest;
        sentAttempts.push({ key: request.headers.get("Idempotency-Key"), body });
        if (failNetwork) {
          return HttpResponse.error();
        }
        currentForm = makeForm({
          activeVersion: { id: "v4", number: 4, publishedAtUtc: "2026-09-27T13:50:00Z" },
          publication: { id: "pub-4", state: "Published", versionNumber: 4 },
        });
        return HttpResponse.json({ publicationId: "pub-4", state: "Published" }, { status: 202 });
      }),
    );

    const restoreNarrow = asNarrowPhone320();
    try {
      const { user, container, unmount } = mountForms(formPublisher, "/org/formularios/f-visita");
      await screen.findByRole("heading", { level: 1, name: "Visita a cliente" });

      await user.click(screen.getByRole("button", { name: "Publicar en WhatsApp" }));
      const sheet = await screen.findByRole("dialog", { name: "Publicar la versión 4" });
      await within(sheet).findByText("Observaciones");
      await user.click(within(sheet).getByRole("button", { name: "Publicar versión 4" }));

      const repeatBtn = await screen.findByRole("button", { name: "Repetir el mismo intento" });
      expect(repeatBtn).toBeVisible();

      const publishOff = screen.getByRole("button", { name: "Publicar en WhatsApp" });
      expect(publishOff).toHaveAttribute("aria-disabled", "true");
      await user.click(publishOff);
      expect(await screen.findByRole("tooltip")).toHaveTextContent(
        "No sabemos si llegó el pedido de publicar la versión 4.",
      );
      expect(await axe(container)).toHaveNoViolations();

      failNetwork = false;
      await user.click(repeatBtn);

      expect(await screen.findByText("Publicado · versión 4")).toBeVisible();
      expect(sentAttempts).toHaveLength(2);
      expect(sentAttempts[0]?.key).toBeTruthy();
      expect(sentAttempts[1]?.key).toBe(sentAttempts[0]?.key);
      expect(sentAttempts[1]?.body.contentHash).toBe("hash-fijo-v4");
      // El mismo cuerpo, también `reactivate` (revisión de la E17): la misma clave con otro cuerpo no es el mismo intento.
      expect(sentAttempts[1]?.body).toEqual({ contentHash: "hash-fijo-v4", reactivate: false });
      expect(sentAttempts[1]?.body).toEqual(sentAttempts[0]?.body);
      unmount();
    } finally {
      restoreNarrow();
    }

    // Si la respuesta se corta pero al releer `GET /{id}` la publicación ya existe, la adopta sin «Repetir el mismo intento».
    currentForm = makeForm();
    server.use(
      http.get("/api/organization/forms/f-visita", () => HttpResponse.json(currentForm)),
      http.post("/api/organization/forms/f-visita/publication-checks", () =>
        HttpResponse.json({ ...readyCheck, nextVersionNumber: 5, contentHash: "hash-v5" }),
      ),
      http.post("/api/organization/forms/f-visita/publications", () => {
        currentForm = makeForm({
          publication: { id: "pub-5", state: "Unconfirmed", versionNumber: 5 },
        });
        return HttpResponse.error();
      }),
    );

    const recovered = mountForms(formPublisher, "/org/formularios/f-visita");
    await screen.findByRole("heading", { level: 1, name: "Visita a cliente" });
    await recovered.user.click(screen.getByRole("button", { name: "Publicar en WhatsApp" }));
    const dlg5 = await screen.findByRole("dialog", { name: "Publicar la versión 5 en WhatsApp" });
    await within(dlg5).findByText("Observaciones");
    await recovered.user.click(within(dlg5).getByRole("button", { name: "Publicar versión 5" }));

    expect(await screen.findByText("Sin confirmar · versión 5")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Repetir el mismo intento" })).not.toBeInTheDocument();
    recovered.unmount();

    // Si después de un pedido sin respuesta se modifica y guarda el borrador, limpia el intento viejo y habilita publicar el nuevo.
    currentForm = makeForm();
    server.use(
      http.get("/api/organization/forms/f-visita", () => HttpResponse.json(currentForm)),
      http.post("/api/organization/forms/f-visita/publication-checks", () => HttpResponse.json(readyCheck)),
      http.post("/api/organization/forms/f-visita/publications", () => HttpResponse.error()),
      http.put("/api/organization/forms/f-visita/draft", () =>
        HttpResponse.json({
          questions: currentForm.questions,
          titles: [],
          modifiedAtUtc: "2026-09-27T14:20:00Z",
          modifiedBy: "Laura Ríos",
          version: 8,
        }),
      ),
    );
    const savedNew = mountForms(formPublisher, "/org/formularios/f-visita");
    await screen.findByRole("heading", { level: 1, name: "Visita a cliente" });
    await savedNew.user.click(screen.getByRole("button", { name: "Publicar en WhatsApp" }));
    const dlgCut = await screen.findByRole("dialog", { name: "Publicar la versión 4 en WhatsApp" });
    await within(dlgCut).findByText("Observaciones");
    await savedNew.user.click(within(dlgCut).getByRole("button", { name: "Publicar versión 4" }));
    expect(await screen.findByRole("button", { name: "Repetir el mismo intento" })).toBeVisible();

    await savedNew.user.click(screen.getByRole("button", { name: "General" }));
    const submitInput = screen.getByLabelText(/Texto del botón final/);
    await savedNew.user.clear(submitInput);
    await savedNew.user.type(submitInput, "Confirmar");
    await savedNew.user.click(screen.getByRole("button", { name: "Guardar cambios" }));

    await waitFor(() => expect(screen.queryByRole("button", { name: "Repetir el mismo intento" })).not.toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Publicar en WhatsApp" })).not.toHaveAttribute("aria-disabled", "true");
    savedNew.unmount();
  });

  it("ante corte de red al publicar, si al releer otra persona ya guardó otra versión, no ofrece repetir el intento viejo", async () => {
    let currentForm = makeForm();
    let reads = 0;
    let readsAtCut: number | null = null;
    server.use(
      http.get("/api/organization/forms/f-visita", () => {
        reads += 1;
        return HttpResponse.json(currentForm);
      }),
      http.post("/api/organization/forms/f-visita/publication-checks", () => HttpResponse.json(readyCheck)),
      http.post("/api/organization/forms/f-visita/publications", () => {
        // El pedido se corta, y antes de la relectura Laura guarda el borrador: la versión ya no es la que se revisó.
        readsAtCut = reads;
        currentForm = makeForm({ submitLabel: "Mandar", modifiedBy: "Laura Ríos", version: 9 });
        return HttpResponse.error();
      }),
    );

    const { user } = mountForms(formPublisher, "/org/formularios/f-visita");
    await screen.findByRole("heading", { level: 1, name: "Visita a cliente" });
    await user.click(screen.getByRole("button", { name: "Publicar en WhatsApp" }));
    const sheet = await screen.findByRole("dialog", { name: "Publicar la versión 4 en WhatsApp" });
    await within(sheet).findByText("Observaciones");
    await user.click(within(sheet).getByRole("button", { name: "Publicar versión 4" }));

    await waitFor(() => expect(readsAtCut).not.toBeNull());
    await waitFor(() => expect(reads).toBe(readsAtCut! + 1));
    await expect(
      screen.findByRole("button", { name: "Repetir el mismo intento" }, { timeout: 300 }),
    ).rejects.toThrow();
    expect(screen.getByRole("button", { name: "Publicar en WhatsApp" })).not.toHaveAttribute("aria-disabled", "true");
  });

  it("una relectura de la ficha que salió antes de aceptar la publicación y llega después no la borra ni corta su seguimiento", async () => {
    let currentForm = makeForm();
    let readStarted = false;
    let releaseRead!: () => void;
    const readGate = new Promise<void>((resolve) => {
      releaseRead = resolve;
    });
    let holdNextRead = false;
    server.use(
      http.get("/api/organization/forms/f-visita", async () => {
        const snapshot = currentForm;
        if (holdNextRead) {
          holdNextRead = false;
          readStarted = true;
          await readGate;
        }
        return HttpResponse.json(snapshot);
      }),
      http.post("/api/organization/forms/f-visita/publication-checks", () => HttpResponse.json(readyCheck)),
      http.post("/api/organization/forms/f-visita/publications", () => {
        currentForm = makeForm({ publication: { id: "pub-4", state: "Accepted", versionNumber: 4 } });
        return HttpResponse.json({ publicationId: "pub-4", state: "Accepted" }, { status: 202 });
      }),
      http.get("/api/organization/forms/f-visita/publications/pub-4", () =>
        HttpResponse.json<FormPublicationResponse>({ id: "pub-4", state: "Publishing", versionNumber: 4 })),
    );

    const { user, client } = mountForms(formPublisher, "/org/formularios/f-visita");
    await screen.findByRole("heading", { level: 1, name: "Visita a cliente" });
    await user.click(screen.getByRole("button", { name: "Publicar en WhatsApp" }));
    const sheet = await screen.findByRole("dialog", { name: "Publicar la versión 4 en WhatsApp" });
    await within(sheet).findByText("Observaciones");

    // La pantalla vuelve a leer la ficha sola (por ejemplo, al volver a la ventana) antes de que el servidor tome el pedido.
    holdNextRead = true;
    void client.refetchQueries({ queryKey: formQueryKey("f-visita"), exact: true });
    await waitFor(() => expect(readStarted).toBe(true));

    await user.click(within(sheet).getByRole("button", { name: "Publicar versión 4" }));
    expect(await screen.findByText("Publicando la versión 4")).toBeVisible();

    releaseRead();
    await expect(
      waitFor(() => expect(screen.queryByText("Publicando la versión 4")).not.toBeInTheDocument(), { timeout: 300 }),
    ).rejects.toThrow();
    expect(screen.getByRole("button", { name: "Publicar en WhatsApp" })).toHaveAttribute("aria-disabled", "true");
  });

  // K1: con algo sin guardar la pantalla se queda y lo dice el aviso de la app. El de la publicación se sumaba, con otra indicación.
  it("si la organización entra en mantenimiento mientras se publica y hay cambios sin guardar, no agrega su propio aviso", async () => {
    const publication = { id: "pub-4", state: "Publishing", versionNumber: 4 } as const;
    server.use(
      http.get("/api/organization/forms/f-visita", () => HttpResponse.json(makeForm({ publication }))),
      http.get("/api/organization/forms/f-visita/publications/pub-4", () => HttpResponse.json<FormPublicationResponse>(publication)),
    );
    const { user, client } = mountForms(formPublisher, "/org/formularios/f-visita");
    await user.click(await screen.findByRole("button", { name: "General" }));
    await user.type(await screen.findByRole("textbox", { name: /^Nombre/ }), " nuevo");
    server.use(http.get("/api/organization/forms/f-visita/publications/pub-4", () => organizationProblemResponse("Tenancy.Tenant.Maintenance")));
    await rereadAll(client);
    expect(await screen.findByText(/está en mantenimiento y todavía no se puede guardar\./)).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: /^Nombre/ })).toHaveValue("Visita a cliente nuevo");
    expect(toastMocks.error).not.toHaveBeenCalledWith("No pudimos actualizar el estado de la publicación.");
  });

  it("en «Sin confirmar» muestra «Descartar esta publicación» solo sin cambios sin guardar, la apaga mientras consulta y confirma con foco en «Cancelar» (225)", async () => {
    let currentForm = makeForm({
      publication: { id: "pub-4", state: "Unconfirmed", versionNumber: 4 },
    });
    let releaseCheck!: () => void;
    const checkGate = new Promise<void>((resolve) => {
      releaseCheck = resolve;
    });

    server.use(
      http.get("/api/organization/forms/f-visita", () => HttpResponse.json(currentForm)),
      http.post("/api/organization/forms/f-visita/publications/pub-4/check", async () => {
        await checkGate;
        return HttpResponse.json<FormPublicationResponse>({
          id: "pub-4",
          state: "Unconfirmed",
          versionNumber: 4,
        });
      }),
      http.post("/api/organization/forms/f-visita/publications/pub-4/discard", () => {
        currentForm = makeForm({
          publication: null,
        });
        return HttpResponse.json<FormPublicationResponse>({
          id: "pub-4",
          state: "Failed",
          versionNumber: 4,
        });
      }),
    );

    const { user, container } = mountForms(formPublisher, "/org/formularios/f-visita");
    expect(await screen.findByText("Sin confirmar · versión 4")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Descartar" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Descartar esta publicación" })).toBeVisible();

    const publishBtn = screen.getByRole("button", { name: "Publicar en WhatsApp" });
    await user.click(publishBtn);
    expect(await screen.findByRole("tooltip")).toHaveTextContent(
      "Todavía no sabemos si WhatsApp recibió la versión 4.",
    );

    // Con cambios sin guardar en el borrador, «Descartar esta publicación» no aparece: primero se guardan o descartan.
    await user.click(await screen.findByRole("button", { name: "General" }));
    const nameInput = screen.getByRole("textbox", { name: /^Nombre/ });
    await user.type(nameInput, " X");
    expect(screen.queryByRole("button", { name: "Descartar esta publicación" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Descartar" })).toBeEnabled();

    await user.click(screen.getByRole("button", { name: "Descartar" }));
    const draftDiscardDlg = await screen.findByRole("dialog", { name: "¿Descartar los cambios?" });
    await user.click(within(draftDiscardDlg).getByRole("button", { name: "Descartar cambios" }));
    expect(screen.getByRole("button", { name: "Descartar esta publicación" })).toBeVisible();

    // Mientras «Consultar publicación» trabaja, «Descartar esta publicación» queda apagado con su motivo.
    await user.click(screen.getByRole("button", { name: "Consultar publicación" }));
    expect(screen.getByRole("button", { name: "Descartar esta publicación" })).toHaveAttribute("aria-disabled", "true");
    releaseCheck();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Descartar esta publicación" })).not.toHaveAttribute("aria-disabled"),
    );

    // Confirmar descarte con foco inicial en «Cancelar».
    await user.click(screen.getByRole("button", { name: "Descartar esta publicación" }));
    const confirmDlg = await screen.findByRole("dialog", { name: "¿Descartar la publicación de la versión 4?" });
    expect(within(confirmDlg).getByText("Queda como no publicada y en WhatsApp sigue la versión 3.")).toBeVisible();
    expect(document.activeElement).toBe(within(confirmDlg).getByRole("button", { name: "Cancelar" }));
    expect(await axe(container)).toHaveNoViolations();

    await user.click(within(confirmDlg).getByRole("button", { name: "Descartar publicación" }));
    expect(await screen.findByText("Publicado · versión 3")).toBeVisible();
    expect(toastMocks.success).toHaveBeenCalledWith("Descartamos la publicación de la versión 4.");
  });

  it("en «Necesita revisión» abre el aviso `ⓘ` con el nombre del Flow y confirma «Salió» y «No salió» con foco en «Cancelar» en escritorio y teléfono (175, 186, 211)", async () => {
    const outcomes: ResolveFormPublicationRequest["outcome"][] = [];
    let currentForm = makeForm({
      publication: {
        id: "pub-4",
        state: "NeedsReview",
        versionNumber: 4,
        flowName: "Visita a cliente · v4 · ab63a1f9",
      },
    });

    server.use(
      http.get("/api/organization/forms/f-visita", () => HttpResponse.json(currentForm)),
      http.post("/api/organization/forms/f-visita/publications/pub-4/resolution", async ({ request }) => {
        const body = (await request.json()) as ResolveFormPublicationRequest;
        outcomes.push(body.outcome);
        if (body.outcome === "Published") {
          currentForm = makeForm({
            activeVersion: { id: "v4", number: 4, publishedAtUtc: "2026-09-27T14:10:00Z" },
            publication: { id: "pub-4", state: "Published", versionNumber: 4 },
          });
          return HttpResponse.json<FormPublicationResponse>({
            id: "pub-4",
            state: "Published",
            versionNumber: 4,
          });
        }
        currentForm = makeForm({
          publication: { id: "pub-4", state: "Failed", versionNumber: 4 },
        });
        return HttpResponse.json<FormPublicationResponse>({
          id: "pub-4",
          state: "Failed",
          versionNumber: 4,
        });
      }),
    );

    const { user, container, unmount } = mountForms(formPublisher, "/org/formularios/f-visita");
    expect(await screen.findByText("Necesita revisión · versión 4")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Qué hacer" }));
    const notice = await screen.findByRole("dialog", { name: "Necesita revisión · versión 4" });
    expect(within(notice).getByText("En WhatsApp se llama «Visita a cliente · v4 · ab63a1f9».")).toBeVisible();
    expect(await axe(container)).toHaveNoViolations();
    await user.click(within(notice).getByRole("button", { name: "Entendido" }));

    await user.click(screen.getByRole("button", { name: "No salió" }));
    const notOutDlg = await screen.findByRole("dialog", { name: "¿La versión 4 no salió en WhatsApp?" });
    expect(within(notOutDlg).getByText("Visita a cliente · v4 · ab63a1f9")).toBeVisible();
    expect(document.activeElement).toBe(within(notOutDlg).getByRole("button", { name: "Cancelar" }));
    await user.click(within(notOutDlg).getByRole("button", { name: "Cancelar" }));

    await user.click(screen.getByRole("button", { name: "Salió" }));
    const outDlg = await screen.findByRole("dialog", { name: "¿La versión 4 salió en WhatsApp?" });
    expect(within(outDlg).getByText("Visita a cliente · v4 · ab63a1f9")).toBeVisible();
    expect(document.activeElement).toBe(within(outDlg).getByRole("button", { name: "Cancelar" }));
    await user.click(within(outDlg).getByRole("button", { name: "Salió" }));

    expect(await screen.findByText("Publicado · versión 4")).toBeVisible();
    expect(outcomes).toEqual(["Published"]);
    expect(toastMocks.success).toHaveBeenCalledWith("Publicamos la versión 4.");
    unmount();

    // En teléfono (390 px): hoja desde `ⓘ`, motivo en el botón apagado del pie fijo y «No salió».
    currentForm = makeForm({
      publication: {
        id: "pub-4",
        state: "NeedsReview",
        versionNumber: 4,
        flowName: "Visita a cliente · v4 · ab63a1f9",
      },
    });
    const restorePhone = asPhone();
    try {
      const mobile = mountForms(formPublisher, "/org/formularios/f-visita");
      expect(await screen.findByText("Necesita revisión · versión 4")).toBeVisible();

      const publishPhone = screen.getByRole("button", { name: "Publicar en WhatsApp" });
      await mobile.user.click(publishPhone);
      expect(await screen.findByRole("tooltip")).toHaveTextContent(
        "Esta publicación necesita revisión: decinos si salió.",
      );

      await mobile.user.click(screen.getByRole("button", { name: "Ver el detalle" }));
      const mobileNotice = await screen.findByRole("dialog", { name: "Necesita revisión · versión 4" });
      expect(await axe(mobile.container)).toHaveNoViolations();
      await mobile.user.click(within(mobileNotice).getByRole("button", { name: "Entendido" }));

      await mobile.user.click(screen.getByRole("button", { name: "No salió" }));
      const mobileNotOut = await screen.findByRole("dialog", { name: "¿La versión 4 no salió en WhatsApp?" });
      await mobile.user.click(within(mobileNotOut).getByRole("button", { name: "No salió" }));
      expect(await screen.findByText("No se pudo publicar la versión 4")).toBeVisible();
      expect(outcomes).toEqual(["Published", "NotPublished"]);
      mobile.unmount();
    } finally {
      restorePhone();
    }
  });

  it("marca rechazos por pregunta con «Corregir», abre el aviso `ⓘ` de `AccountUnavailable` y explica en el pie del teléfono por qué «Publicar en WhatsApp» está apagado (211)", async () => {
    let currentForm = makeForm({
      publication: {
        id: "pub-4",
        state: "Failed",
        versionNumber: 4,
        issues: [{ fieldId: "q-obs", path: "questions.1.help", code: "WhatsApp.Flow.TextTooLong" }],
      },
    });

    server.use(http.get("/api/organization/forms/f-visita", () => HttpResponse.json(currentForm)));

    const { container, unmount } = mountForms(formPublisher, "/org/formularios/f-visita");
    expect(await screen.findByText("No se pudo publicar la versión 4")).toBeVisible();
    expect(screen.getByText("Corregir")).toBeVisible();
    expect(screen.getByText("La ayuda es más larga de lo que admite WhatsApp.")).toBeVisible();
    expect(await axe(container)).toHaveNoViolations();
    unmount();

    // `AccountUnavailable` con `ⓘ` «Por qué no se publicó».
    currentForm = makeForm({
      publication: {
        id: "pub-4",
        state: "Failed",
        versionNumber: 4,
        errorCode: "WhatsApp.Flow.AccountUnavailable",
      },
    });
    const accountMount = mountForms(formPublisher, "/org/formularios/f-visita");
    expect(await screen.findByText("No se pudo publicar la versión 4")).toBeVisible();
    await accountMount.user.click(screen.getByRole("button", { name: "Por qué no se publicó" }));
    const accountNotice = await screen.findByRole("dialog", { name: "No se pudo publicar la versión 4" });
    expect(within(accountNotice).getByText("WhatsApp no aceptó la versión 4: la cuenta no está disponible.")).toBeVisible();
    expect(within(accountNotice).getByText("No es por una pregunta del formulario.")).toBeVisible();
    expect(await axe(accountMount.container)).toHaveNoViolations();
    accountMount.unmount();

    // Motivos en el pie fijo del teléfono: sin número conectado y sin permiso `forms.publish`.
    const restorePhone = asPhone();
    try {
      currentForm = makeForm({ hasConnectedNumber: false, publication: null });
      const noNumberPhone = mountForms(formPublisher, "/org/formularios/f-visita");
      await screen.findByRole("heading", { level: 1, name: "Visita a cliente" });
      await noNumberPhone.user.click(screen.getByRole("button", { name: "Publicar en WhatsApp" }));
      expect(await screen.findByRole("tooltip")).toHaveTextContent("Conectá un número de WhatsApp para publicar.");
      noNumberPhone.unmount();

      currentForm = makeForm({ canPublish: false, publication: null });
      const noPermPhone = mountForms(formManagerNoPublish, "/org/formularios/f-visita");
      await screen.findByRole("heading", { level: 1, name: "Visita a cliente" });
      await noPermPhone.user.click(screen.getByRole("button", { name: "Publicar en WhatsApp" }));
      expect(await screen.findByRole("tooltip")).toHaveTextContent("Necesitás el permiso «Publicar formularios».");
      noPermPhone.unmount();
    } finally {
      restorePhone();
    }
  });
});

describe("Reactivar un dado de baja desde la banda (E17 · F5)", () => {
  const deactivation = { byName: "Ana Gómez", atUtc: "2026-10-09T13:12:00Z" } as const;
  const reactivatingForm = (publication: FormPublicationResponse | null) => makeForm({
    activeVersion: { id: "v2", number: 2, publishedAtUtc: "2026-09-20T12:00:00Z" },
    deactivated: deactivation,
    retirement: { state: "Deprecated", deprecatedAtUtc: "2026-10-12T21:45:00Z" },
    publication,
  });

  it("al reactivar, la etiqueta dice el estado de la publicación con sus acciones, la ⓘ sigue diciendo quién lo dio de baja y «Reactivar» apagado dice su motivo (175 y 186)", async () => {
    let currentForm = reactivatingForm(null);
    server.use(
      http.get("/api/organization/forms/f-visita", () => HttpResponse.json(currentForm)),
      http.get("/api/organization/forms/f-visita/publications/pub-3", () =>
        HttpResponse.json<FormPublicationResponse>({ id: "pub-3", state: "Publishing", versionNumber: 3 })),
    );

    const cases: readonly [FormPublicationResponse["state"], string, string | null, readonly string[]][] = [
      ["Publishing", "Publicando la versión 3", "Ya hay una publicación en curso para este formulario.", []],
      ["Unconfirmed", "Sin confirmar · versión 3", "Todavía no sabemos si WhatsApp recibió la versión 3.", ["Consultar publicación", "Descartar esta publicación"]],
      ["NeedsReview", "Necesita revisión · versión 3", "Esta publicación necesita revisión: decinos si salió.", ["Consultar publicación", "No salió", "Salió"]],
      ["Failed", "No se pudo publicar la versión 3", null, []],
    ];
    for (const [state, label, reason, actions] of cases) {
      currentForm = reactivatingForm({ id: "pub-3", state, versionNumber: 3 });
      const { user, unmount } = mountForms(formPublisher, "/org/formularios/f-visita");
      expect(await screen.findByText(label)).toBeVisible();
      expect(screen.queryByText("De baja · versión 2")).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Quién lo dio de baja, cuándo y qué pasa en WhatsApp" })).toBeVisible();
      const reactivate = screen.getByRole("button", { name: "Reactivar" });
      if (reason) {
        expect(reactivate).toHaveAttribute("aria-disabled", "true");
        expect(reactivate).toHaveAccessibleDescription(reason);
      } else {
        expect(reactivate).not.toHaveAttribute("aria-disabled");
      }
      for (const action of actions) expect(screen.getByRole("button", { name: action })).toBeVisible();
      if (state === "Publishing") {
        await user.click(screen.getByRole("button", { name: "Quién lo dio de baja, cuándo y qué pasa en WhatsApp" }));
        const dialog = await screen.findByRole("dialog", { name: "Visita a cliente · dado de baja" });
        expect(within(dialog).getByText("Lo dio de baja Ana Gómez el 09/10/2026, 10:12.")).toBeVisible();
      }
      unmount();
    }

    // Con la versión confirmada, el back limpia la baja: «Publicado · versión 3» y vuelve «Publicar en WhatsApp».
    currentForm = makeForm({
      activeVersion: { id: "v3", number: 3, publishedAtUtc: "2026-10-13T12:00:00Z" },
      publication: { id: "pub-3", state: "Published", versionNumber: 3 },
    });
    mountForms(formPublisher, "/org/formularios/f-visita");
    expect(await screen.findByText("Publicado · versión 3")).toBeVisible();
    expect(screen.getByRole("button", { name: "Publicar en WhatsApp" })).toBeVisible();
  });

  it("«Descartar esta publicación» al reactivar confirma con su texto: sigue de baja y se retiran sus Flows; después vuelve «De baja» y se invalidan los formularios ofrecidos (225, lección 3)", async () => {
    let currentForm = reactivatingForm({ id: "pub-3", state: "Unconfirmed", versionNumber: 3 });
    server.use(
      http.get("/api/organization/forms/f-visita", () => HttpResponse.json(currentForm)),
      http.post("/api/organization/forms/f-visita/publications/pub-3/discard", () => {
        currentForm = reactivatingForm(null);
        return HttpResponse.json<FormPublicationResponse>({ id: "pub-3", state: "Failed", versionNumber: 3 });
      }),
    );
    const offeredKey = ["whatsapp", "chats", "internal", offeredFormsQueryPart, "c-tomas", {}] as const;

    const { user, container, client } = mountForms(formPublisher, "/org/formularios/f-visita");
    client.setQueryData(offeredKey, { forms: [] });
    await user.click(await screen.findByRole("button", { name: "Descartar esta publicación" }));
    const confirm = await screen.findByRole("dialog", { name: "¿Descartar la publicación de la versión 3?" });
    expect(within(confirm).getByText("El formulario sigue de baja y se retiran sus Flows de WhatsApp.")).toBeVisible();
    expect(await axe(container)).toHaveNoViolations();
    await user.click(within(confirm).getByRole("button", { name: "Descartar publicación" }));

    expect(await screen.findByText("De baja · versión 2")).toBeVisible();
    expect(toastMocks.success).toHaveBeenCalledWith("Descartamos la publicación de la versión 3.");
    expect(screen.getByRole("button", { name: "Reactivar" })).not.toHaveAttribute("aria-disabled");
    expect(client.getQueryState(offeredKey)?.isInvalidated).toBe(true);
  });

  it("en el teléfono, reactivando sin confirmar, el pie lleva «Consultar publicación», «Descartar esta publicación» y «Reactivar» apagado (M-FRM-Editor-Baja)", async () => {
    server.use(
      http.get("/api/organization/forms/f-visita", () =>
        HttpResponse.json(reactivatingForm({ id: "pub-3", state: "Unconfirmed", versionNumber: 3 }))),
    );
    const restore = asPhone();
    try {
      mountForms(formPublisher, "/org/formularios/f-visita");
      expect(await screen.findByText("Sin confirmar · versión 3")).toBeVisible();
      expect(screen.getByRole("button", { name: "Consultar publicación" })).toBeVisible();
      expect(screen.getByRole("button", { name: "Descartar esta publicación" })).toBeVisible();
      expect(screen.getAllByRole("button", { name: "Reactivar" })[0]).toHaveAttribute("aria-disabled", "true");
    } finally {
      restore();
    }
  });
});
