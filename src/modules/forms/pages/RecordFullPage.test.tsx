import { onlineManager } from "@tanstack/react-query";
import { act, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { server } from "@/test/mocks/server";
import { asPhone } from "@/test/utils/phone";
import type {
  FormRecordColumnsResponse,
  FormRecordCorrection,
  FormRecordDetailResponse,
  FormRecordNavigationRequest,
  FormRecordNavigationResponse,
  PagedResultOfFormRecordRowResponse,
  SearchFormRecordsRequest,
} from "../api/types";
import { clearAccessError } from "@/shared/api/accessErrorStore";
import { currentUserQueryKey } from "@/shared/api/queryKeys";
import { formRecordDetailQueryKey, formRecordsByFormQueryRoot } from "../api/records";
import { clearAllFormRecordStates } from "../hooks/useFormRecordViewState";
import { recordVoidAction } from "../lib/recordVoidProposal";
import { formsAssistantActions } from "../registration";
import { formsMember, mountForms } from "../test/support";

const formId = "f-visita";
const rec1 = "00000000-0000-4000-8000-000000000301";
const rec2 = "00000000-0000-4000-8000-000000000302";
const rec3 = "00000000-0000-4000-8000-000000000303";
const recMissing = "00000000-0000-4000-8000-000000000399";
const qClient = "00000000-0000-4000-8000-000000000101";
const qNotes = "00000000-0000-4000-8000-000000000107";
const convInternal = "00000000-0000-4000-8000-000000000802";
const convCustomers = "00000000-0000-4000-8000-000000000801";

const columnsResponse: FormRecordColumnsResponse = {
  formName: "Visita a cliente",
  prefix: "VIS",
  activeVersionNumber: 4,
  columns: [
    { key: `field:${qClient}`, fieldId: qClient, label: "Cliente", type: "ShortText", retired: false, sortable: true, decimals: null, catalogField: null },
    { key: `field:${qNotes}`, fieldId: qNotes, label: "Observaciones", type: "LongText", retired: false, sortable: true, decimals: null, catalogField: null },
  ],
  versions: [4, 3],
  searchLabels: ["Observaciones"],
};

const tomas = { kind: "Member" as const, id: "00000000-0000-4000-8000-000000000402", name: "Tomás Acosta" };

function detail(overrides: Partial<FormRecordDetailResponse> = {}): FormRecordDetailResponse {
  return {
    id: rec2,
    displayNumber: "VIS-000126",
    versionNumber: 4,
    submittedAtUtc: "2026-10-13T18:30:00Z",
    channel: "whatsapp",
    respondent: tomas,
    companies: [],
    formName: "Visita a cliente",
    questions: [
      { fieldId: qClient, type: "ShortText", label: "Cliente", maxLength: 80, decimals: null, catalogFields: null },
      { fieldId: qNotes, type: "LongText", label: "Observaciones", maxLength: null, decimals: null, catalogFields: null },
    ],
    titles: [],
    values: { [qClient]: { kind: "text", text: "Ferretería Rosales" }, [qNotes]: { kind: "text", text: "Cerramos el pedido de octubre." } },
    sentBy: { name: "Lucía Fernández", atUtc: "2026-10-13T14:20:00Z" },
    conversationId: convInternal,
    conversationInbox: "internal",
    ...overrides,
  };
}

const detailsById: Record<string, FormRecordDetailResponse> = {
  [rec1]: detail({ id: rec1, displayNumber: "VIS-000130", sentBy: null, conversationId: null, conversationInbox: null }),
  [rec2]: detail(),
  [rec3]: detail({ id: rec3, displayNumber: "VIS-000123", versionNumber: 3, conversationId: convCustomers, conversationInbox: "customers" }),
};

const defaultNav: Record<string, FormRecordNavigationResponse> = {
  [rec1]: { previousId: null, nextId: rec2, position: 1, total: 3 },
  [rec2]: { previousId: rec1, nextId: rec3, position: 2, total: 3 },
  [rec3]: { previousId: rec2, nextId: null, position: 3, total: 3 },
};

function row(id: string) {
  const found = detailsById[id]!;
  return {
    id,
    displayNumber: found.displayNumber,
    versionNumber: found.versionNumber,
    submittedAtUtc: found.submittedAtUtc,
    channel: found.channel,
    respondent: found.respondent,
    companies: [],
    values: found.values,
  };
}

const rowsResponse: PagedResultOfFormRecordRowResponse = {
  items: [row(rec1), row(rec2), row(rec3)],
  page: 1,
  pageSize: 10,
  totalCount: 24,
  totalPages: 3,
  hasPrevious: false,
  hasNext: true,
};

const notFoundBody = { status: 404, code: "Forms.Record.NotFound", detail: "No existe." };

/** La planilla y las rutas de detalle y navegación con los esquemas del contrato. */
function setupHandlers({ onSearch, onNavigation, nav = defaultNav, scope = "records" }: {
  onSearch?: (body: SearchFormRecordsRequest) => void;
  onNavigation?: (recordId: string, body: FormRecordNavigationRequest) => void;
  nav?: Record<string, FormRecordNavigationResponse>;
  scope?: "records" | "own-records";
} = {}) {
  const path = `/api/organization/forms/${formId}/${scope}`;
  server.use(
    http.get(`${path}/columns`, () => HttpResponse.json(columnsResponse)),
    http.post(`${path}/facets`, () => HttpResponse.json({ total: 24, dimensions: [] })),
    http.post(`${path}/search`, async ({ request }) => {
      const body = (await request.json()) as SearchFormRecordsRequest;
      onSearch?.(body);
      const page = body.page ?? 1;
      return HttpResponse.json({ ...rowsResponse, page, hasPrevious: page > 1 });
    }),
    http.get(`${path}/:recordId`, ({ params }) => {
      const found = detailsById[String(params.recordId)];
      return found ? HttpResponse.json(found) : HttpResponse.json(notFoundBody, { status: 404 });
    }),
    http.post(`${path}/:recordId/navigation`, async ({ params, request }) => {
      const recordId = String(params.recordId);
      onNavigation?.(recordId, (await request.json()) as FormRecordNavigationRequest);
      const found = nav[recordId];
      return found ? HttpResponse.json(found) : HttpResponse.json(notFoundBody, { status: 404 });
    }),
  );
}

const fullPath = (recordId: string, search = "") => `/org/formularios/${formId}/respuestas/${recordId}/completa${search}`;

const proposedFormId = "00000000-0000-4000-8000-000000000728";
const proposedRecordPath = `/org/formularios/${proposedFormId}/respuestas/${rec2}/completa`;
const proposedVoidPath = "/api/organization/assistant/proposals/propuesta-anular";

function voidProposal(version = 7, targetId = rec2, requestedFormId = proposedFormId) {
  return {
    id: "propuesta-anular", conversationId: "c-1", kind: "action", action: "formrecords.void", version: 1, state: "new",
    values: [{ field: "formId", value: requestedFormId, label: "Visita a cliente" }, { field: "reason", value: "Se cargó por duplicado" }],
    target: { id: targetId, label: "VIS-000126", version },
  };
}

function serveVoidProposal(proposal = voidProposal()) {
  const root = `/api/organization/forms/${proposedFormId}/records`;
  const path = `${root}/${rec2}`;
  const writes = { applied: [] as unknown[], voided: [] as { body: unknown; key: string | null }[] };
  let voided = false;
  server.use(
    http.get(proposedVoidPath, () => HttpResponse.json(proposal)),
    http.post(`${proposedVoidPath}/applied`, async ({ request }) => {
      writes.applied.push(await request.json());
      return HttpResponse.json({ ...proposal, state: "applied" });
    }),
    http.get(`${root}/columns`, () => HttpResponse.json(columnsResponse)),
    http.get(path, () => HttpResponse.json(detail(voided ? { state: "Voided", version: 8, canVoid: false,
      voided: { name: "Lucía Fernández", atUtc: "2026-10-13T18:45:00Z", reason: "Se cargó por duplicado" } }
      : { state: "Received", version: 7, canVoid: true }))),
    http.get(`${path}/workflow`, () => HttpResponse.json({ activity: [] })),
    http.post(`${path}/navigation`, () => HttpResponse.json(defaultNav[rec2])),
    http.post(`${path}/void`, async ({ request }) => {
      writes.voided.push({ body: await request.json(), key: request.headers.get("Idempotency-Key") });
      voided = true;
      return HttpResponse.json({ version: 8 });
    }),
  );
  return writes;
}

it("el asistente lleva a la ficha por formulario y respuesta y abre su misma confirmación con el motivo", async () => {
  const proposal = voidProposal();
  const adapter = formsAssistantActions.find(({ action }) => action === recordVoidAction);
  expect(adapter?.href(proposal)).toBe(proposedRecordPath);
  expect(adapter?.href(voidProposal(7, "../otro"))).toBe("/org/formularios");
  const writes = serveVoidProposal(proposal);
  const { user, router } = mountForms(formsMember(["formrecords.read", "formrecords.correct"], ["forms"]), `${proposedRecordPath}?proposal=${proposal.id}`);
  const dialog = await screen.findByRole("dialog", { name: "¿Anular VIS-000126?" });
  expect(within(dialog).getByText("Propuesta del asistente")).toBeVisible();
  expect(within(dialog).getByText("Visita a cliente")).toBeVisible();
  expect(within(dialog).getByRole("textbox", { name: /Motivo/u })).toHaveValue("Se cargó por duplicado");
  expect(writes.voided).toEqual([]);
  await user.click(within(dialog).getByRole("button", { name: "Anular respuesta" }));
  await waitFor(() => expect(writes.applied).toEqual([{}]));
  expect(writes.voided).toEqual([{ body: { version: 7, reason: "Se cargó por duplicado" }, key: expect.any(String) }]);
  await waitFor(() => expect(router.state.location.search).toBe(""));
  expect(router.state.location.pathname).toBe(proposedRecordPath);
  expect((await screen.findAllByText("Anulada", { exact: true }))[0]).toBeVisible();
});

it.each([["vieja", voidProposal(6)], ["de otro formulario", voidProposal(7, rec2, rec1)], ["de otra respuesta", voidProposal(7, rec1)]] as const)(
  "la propuesta %s nunca abre la confirmación", async (_, proposal) => {
    const writes = serveVoidProposal(proposal);
    const path = `${proposedRecordPath}?proposal=propuesta-anular`;
    const { client } = mountForms(formsMember(["formrecords.read", "formrecords.correct"], ["forms"]), path);
    expect(await screen.findByText("Ferretería Rosales")).toBeVisible();
    await waitFor(() => expect(client.getQueryCache().findAll().some((query) => query.state.status === "success"
      && query.queryKey.includes("propuesta-anular"))).toBe(true));
    expect(screen.queryByRole("dialog", { name: "¿Anular VIS-000126?" })).not.toBeInTheDocument();
    expect(writes.voided).toEqual([]);
  });
const reader = formsMember(["forms.read", "formrecords.read"]);
const searchboxName = "Buscar en textos largos";
const editVersion: FormRecordCorrection = {
  versionId: "version-5", versionNumber: 5, version: 7, name: "Visita a cliente",
  submitLabel: "Enviar", maxFileBytes: 400_000,
  questions: [
    { fieldId: qClient, type: "ShortText", label: "Cliente", required: true },
    { fieldId: qNotes, type: "Choice", label: "Proveedor", catalogId: "proveedores", required: false },
    { fieldId: "photo", type: "Photo", label: "Foto de la visita", required: true, maxFiles: 2 },
  ],
  titles: [], answers: { [qClient]: { kind: "text", text: "Ferretería Rosales" } }, rows: [],
  files: [{ id: "previous-file", name: "foto.jpg", fieldId: "photo", kind: "Image", mediaType: "image/jpeg", size: 86_000, hasThumbnail: true }],
};

beforeEach(() => {
  clearAllFormRecordStates();
  window.localStorage.clear();
  window.sessionStorage.clear();
});

it("lee la planilla común, corrige lo propio en la misma pantalla y conserva archivos por id", async () => {
  setupHandlers();
  const origin = `/api/organization/forms/${formId}`;
  const base = `${origin}/own-records`;
  const writes: { body: FormData; key: string | null }[] = [];
  server.use(
    http.get(`${origin}/records/${rec2}`, () => HttpResponse.json(detail({ canCorrect: true, version: 7 }))),
    http.get(`${base}/${rec2}/correction`, () => HttpResponse.json(editVersion)),
    http.get(`${base}/${rec2}/correction/questions/${qNotes}/options`, () => HttpResponse.json({
      items: [{ id: "supplier", text: "Sur S.A." }], page: 1, pageSize: 50, totalCount: 1,
    })),
    http.post(`${base}/${rec2}/corrections`, async ({ request }) => {
      writes.push({ body: await request.formData(), key: request.headers.get("Idempotency-Key") });
      return HttpResponse.json({ recordId: rec3, version: 8, displayNumber: "VIS-000126", submittedAtUtc: detail().submittedAtUtc, calculations: [] });
    }),
    http.get(`${origin}/records/${rec3}`, () => HttpResponse.json(detail({ id: rec3, corrected: true,
      correctedBy: { name: "Tomás Acosta", atUtc: "2026-12-11T14:35:00Z" }, version: 8 }))),
    http.get(`${origin}/records/${rec3}/history`, () => HttpResponse.json({ items: [
      { id: rec3, superseded: false, reason: "Nombre revisado" }, { id: rec2, superseded: true },
    ] })),
  );
  const { user, router } = mountForms(formsMember(["formrecords.read", "formrecords.create"], ["forms"]), fullPath(rec2));
  await user.click(await screen.findByRole("button", { name: "Corregir" }));
  expect(await screen.findByRole("heading", { name: "Corregir VIS-000126" })).toBeVisible();
  expect(router.state.location.pathname).toBe(fullPath(rec2));
  expect(screen.queryByRole("button", { name: "Respuesta siguiente" })).not.toBeInTheDocument();
  expect(await screen.findByText(/Ya cargado · 8[46]/u)).toBeVisible();
  const save = await screen.findByRole("button", { name: "Guardar corrección" });
  expect(within(save.closest<HTMLElement>("[data-slot=page-actions]")!).getByRole("button", { name: "Cancelar" })).toBeVisible();
  await user.click(save);
  expect(await screen.findByText("Escribí el motivo.")).toBeVisible();
  expect(writes).toHaveLength(0);
  const client = screen.getByRole("textbox", { name: "Cliente" });
  await user.clear(client);
  await user.type(client, "Ferretería Sur");
  expect(screen.getByText("Ferretería Rosales").parentElement).toHaveTextContent("Antes:");
  await user.click(screen.getByRole("button", { name: /^Proveedor/u }));
  await user.click(await screen.findByRole("option", { name: "Sur S.A." }));
  await user.click(screen.getByRole("button", { name: "Cancelar" }));
  await user.click(within(await screen.findByRole("dialog", { name: "¿Descartar la corrección?" })).getByRole("button", { name: "Seguir corrigiendo" }));
  expect(client).toHaveValue("Ferretería Sur");
  await user.type(screen.getByRole("textbox", { name: "Motivo de la corrección" }), "Nombre revisado");
  await user.click(screen.getByRole("button", { name: "Guardar corrección" }));
  await waitFor(() => expect(router.state.location.pathname).toBe(fullPath(rec3)));
  expect(writes[0]?.key).toBeTruthy();
  expect(writes[0]?.body.get("versionId")).toBe("version-5");
  expect(writes[0]?.body.getAll("keepFileIds[]")).toEqual(["previous-file"]);
  expect(writes[0]?.body.getAll("files")).toEqual([]);
  expect(writes[0]?.body.get("reason")).toBe("Nombre revisado");
  expect(await screen.findByText(/^La corrigió Tomás Acosta/u)).toBeVisible();
  expect(await screen.findByText("Nombre revisado")).toBeVisible();
});

it("muestra el motivo y abre la revisión previa sin depender de la primera página del historial", async () => {
  setupHandlers({ scope: "own-records" });
  const base = `/api/organization/forms/${formId}/own-records`;
  let historyReads = 0;
  server.use(
    http.get(`${base}/${rec2}`, () => HttpResponse.json({ ...detail({ corrected: true }),
      previousRevisionId: rec1, correctionReason: "Corrección histórica fuera de página" })),
    http.get(`${base}/${rec1}`, () => HttpResponse.json(detail({ id: rec1 }))),
    http.get(`${base}/${rec2}/history`, () => { historyReads++; return HttpResponse.json({ items: [], hasNext: true }); }),
  );
  const { router, user } = mountForms(formsMember(["formrecords.create"], ["forms"]), fullPath(rec2));
  const reason = await screen.findByText("Corrección histórica fuera de página");
  const row = reason.closest("tr");
  expect(row).not.toBeNull();
  within(row!).getByRole("button", { name: /^Acciones de/ }).focus();
  await user.keyboard("{Enter}");
  await user.click(await screen.findByRole("menuitem", { name: "Ver la versión anterior" }));
  await waitFor(() => expect(router.state.location.pathname).toBe(fullPath(rec1)));
  expect(historyReads).toBe(0);
});

it("conserva la aprobación y el PDF de la respuesta anterior cuando vuelve a aprobación", async () => {
  setupHandlers({ scope: "own-records" });
  const base = `/api/organization/forms/${formId}/own-records`;
  const pdfReads: string[] = [];
  server.use(
    http.get(`${base}/${rec2}`, () => HttpResponse.json(detail({
      state: "PendingApproval", corrected: true, previousRevisionId: rec1, previousHasPdf: true,
      previousApproval: { atUtc: "2026-10-13T19:00:00Z" }, correctionReason: "Corregí los datos del pedido",
    }))),
    http.get(`${base}/:id/pdf`, ({ params }) => {
      pdfReads.push(String(params.id));
      return HttpResponse.json({ status: 404, code: "Forms.Pdf.NotFound" }, { status: 404 });
    }),
  );
  const { user } = mountForms(formsMember(["formrecords.create"], ["forms"]), fullPath(rec2));
  const activity = within(await screen.findByRole("region", { name: "Actividad" }));
  expect(await activity.findByText("Aprobada")).toBeVisible();
  expect(activity.getByText("Por aprobar otra vez")).toBeVisible();
  expect(activity.getByText("El PDF nuevo sale al aprobarla.")).toBeVisible();
  const row = activity.getByText("Corregí los datos del pedido").closest("tr");
  expect(row).not.toBeNull();
  within(row!).getByRole("button", { name: /^Acciones de/ }).focus();
  await user.keyboard("{Enter}");
  await user.click(await screen.findByRole("menuitem", { name: "Ver PDF" }));
  await waitFor(() => expect(pdfReads).toEqual([rec1]));
});

it("un 409 no pierde lo escrito: se sigue editando o, confirmando el descarte, se abre la corrección que la reemplazó", async () => {
  setupHandlers({ scope: "own-records" });
  const base = `/api/organization/forms/${formId}/own-records`;
  let changed = false;
  server.use(
    http.get(`${base}/${rec2}`, () => HttpResponse.json(detail({
      canCorrect: !changed, version: 7, ...(changed ? { state: "Superseded", supersededBy: rec3 } : {}),
    }))),
    http.get(`${base}/${rec2}/correction`, () => changed
      ? HttpResponse.json({ status: 409, code: "Forms.Record.Superseded" }, { status: 409 }) : HttpResponse.json(editVersion)),
    http.post(`${base}/${rec2}/corrections`, () => {
      changed = true;
      return HttpResponse.json({ status: 409, code: "Forms.Record.Superseded" }, { status: 409 });
    }),
    http.get(`${base}/${rec2}/history`, () => HttpResponse.json({ items: [{ id: rec3, superseded: false }] })),
  );
  const { user, router } = mountForms(formsMember(["formrecords.create"], ["forms"]), fullPath(rec2));
  await user.click(await screen.findByRole("button", { name: "Corregir" }));
  await user.type(await screen.findByRole("textbox", { name: "Motivo de la corrección" }), "Dato revisado");
  await user.click(screen.getByRole("button", { name: "Guardar corrección" }));
  expect(await screen.findByText(changedText)).toBeVisible();
  const reason = () => screen.getByRole("textbox", { name: "Motivo de la corrección" });
  expect(reason()).toHaveValue("Dato revisado");
  await user.click(screen.getByRole("button", { name: "Seguir editando" }));
  expect(screen.queryByText(changedText)).not.toBeInTheDocument();
  await user.type(reason(), " otra vez");
  await user.click(screen.getByRole("button", { name: "Guardar corrección" }));
  await user.click(await screen.findByRole("button", { name: "Ver lo nuevo" }));
  const discard = () => screen.findByRole("dialog", { name: "¿Descartar la corrección?" });
  await user.click(within(await discard()).getByRole("button", { name: "Seguir corrigiendo" }));
  expect(reason()).toHaveValue("Dato revisado otra vez");
  await user.click(screen.getByRole("button", { name: "Ver lo nuevo" }));
  await user.click(within(await discard()).getByRole("button", { name: "Descartar" }));
  await waitFor(() => expect(router.state.location.pathname).toBe(fullPath(rec3)));
  expect(await screen.findByRole("heading", { level: 1, name: "VIS-000123" })).toBeVisible();
  expect(screen.queryByText("Esta respuesta ya no se puede corregir.")).not.toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Ver la actual" })).not.toBeInTheDocument();
});

const changedText = "Otra persona cambió esto mientras lo editabas.";
const ownRecords = `/api/organization/forms/${formId}/own-records`;
const reasonField = () => screen.getByRole("textbox", { name: "Motivo de la corrección" });
const saveCorrection = () => screen.getByRole("button", { name: "Guardar corrección" });
/** Se corta la conexión y vuelve: lo que está a la vista se vuelve a leer. */
const reconnect = () => act(async () => {
  onlineManager.setOnline(false);
  onlineManager.setOnline(true);
  await new Promise((resolve) => setTimeout(resolve, 60));
});

/** Abre la corrección de una respuesta propia y escribe el motivo. `stored` es lo que tiene el servidor en cada pedido. */
async function writeCorrection(stored: Partial<FormRecordDetailResponse> & { version: number }, onSend: (body: FormData, key: string | null) => Response) {
  setupHandlers({ scope: "own-records" });
  server.use(
    http.get(`${ownRecords}/${rec2}`, () => HttpResponse.json(detail({ canCorrect: true, ...stored }))),
    http.get(`${ownRecords}/${rec2}/correction`, () => HttpResponse.json({ ...editVersion, version: stored.version })),
    http.get(`${ownRecords}/${rec2}/history`, () => HttpResponse.json({ items: [{ id: rec3, superseded: false }] })),
    http.post(`${ownRecords}/${rec2}/corrections`, async ({ request }) => onSend(await request.formData(), request.headers.get("Idempotency-Key"))),
  );
  const mounted = mountForms(formsMember(["formrecords.create"], ["forms"]), fullPath(rec2));
  await mounted.user.click(await screen.findByRole("button", { name: "Corregir" }));
  await mounted.user.type(await screen.findByRole("textbox", { name: "Motivo de la corrección" }), "Dato revisado");
  return mounted;
}

it("si otra persona la aprueba mientras se corrige, avisa al volver la conexión y manda la versión que se leyó al abrir", async () => {
  const stored = { version: 7 } as Parameters<typeof writeCorrection>[0];
  const sent: FormDataEntryValue[] = [];
  const { user } = await writeCorrection(stored, (body) => {
    sent.push(body.get("version")!);
    return HttpResponse.json({ status: 409, code: "General.ConcurrencyConflict" }, { status: 409 });
  });
  Object.assign(stored, { version: 8, state: "Approved" });
  await reconnect();
  expect(await screen.findByText(changedText)).toBeVisible();
  expect(reasonField()).toHaveValue("Dato revisado");
  await user.click(screen.getByRole("button", { name: "Seguir editando" }));
  await user.click(saveCorrection());
  expect(await screen.findByText(changedText)).toBeVisible();
  expect(sent).toEqual(["7"]);
  // «Ver lo nuevo» relee la misma respuesta: todavía se puede corregir, ahora desde la versión nueva.
  await user.click(screen.getByRole("button", { name: "Ver lo nuevo" }));
  await user.click(within(await screen.findByRole("dialog", { name: "¿Descartar la corrección?" })).getByRole("button", { name: "Descartar" }));
  expect(await screen.findByRole("button", { name: "Corregir" })).toBeVisible();
  expect(screen.queryByText("Esta respuesta ya no se puede corregir.")).not.toBeInTheDocument();
});

it("sin la respuesta de un envío no culpa a otra persona: al repetirlo dice que quedó guardada", async () => {
  const stored = { version: 7 } as Parameters<typeof writeCorrection>[0];
  const keys: (string | null)[] = [];
  const { user, client, router } = await writeCorrection(stored, (_, key) => {
    keys.push(key);
    if (keys.length > 1) return HttpResponse.json({ recordId: rec3, version: 9, displayNumber: "VIS-000126", submittedAtUtc: detail().submittedAtUtc, calculations: [] });
    Object.assign(stored, { version: 8, state: "Superseded", supersededBy: rec3, canCorrect: false });
    return HttpResponse.error();
  });
  await user.click(saveCorrection());
  expect(await screen.findByText("No pudimos conectarnos. Revisá tu conexión.")).toBeVisible();
  await reconnect();
  await act(() => client.invalidateQueries());
  expect(screen.queryByText(changedText)).not.toBeInTheDocument();
  await user.click(saveCorrection());
  await waitFor(() => expect(router.state.location.pathname).toBe(fullPath(rec3)));
  expect(keys[1]).toBe(keys[0]);
  expect(screen.getByText("Se corrigió VIS-000126")).toBeVisible();
});

it.each([
  [403, "Http.Forbidden", "Ya no tenés permiso para corregir respuestas. La corrección no se guardó."],
  [404, "Forms.Record.NotFound", "No encontramos esa respuesta."],
])("si guardar da %s, dice por qué, lo escrito sigue ahí y al salir se vuelve a leer la ficha", async (status, code, text) => {
  const stored = { version: 7 } as Parameters<typeof writeCorrection>[0];
  const { user } = await writeCorrection(stored, () => {
    stored.canCorrect = false;
    return HttpResponse.json({ status, code, detail: status === 403 ? "No tenés permiso para realizar esta acción." : text }, { status });
  });
  let sessions = 0;
  server.use(http.get("/api/me", () => { sessions++; return HttpResponse.json(formsMember(["formrecords.create"], ["forms"])); }));
  await user.click(saveCorrection());
  expect(await screen.findByText(text)).toBeVisible();
  expect(reasonField()).toHaveValue("Dato revisado");
  expect(sessions).toBe(0);
  await user.click(screen.getByRole("button", { name: "Cancelar" }));
  await user.click(within(await screen.findByRole("dialog", { name: "¿Descartar la corrección?" })).getByRole("button", { name: "Descartar" }));
  await waitFor(() => expect(screen.queryByRole("button", { name: "Corregir" })).not.toBeInTheDocument());
  expect(sessions).toBe(status === 403 ? 1 : 0);
});

it("si la pérdida del permiso llega por otra lectura y cambia la pantalla, dice que la corrección no se guardó", async () => {
  const { client } = await writeCorrection({ version: 7 }, () => new HttpResponse(null, { status: 500 }));
  setupHandlers();
  act(() => { client.setQueryData(currentUserQueryKey, formsMember(["formrecords.read"], ["forms"])); });
  expect(await screen.findByText("Ya no tenés permiso para corregir respuestas. La corrección no se guardó.")).toBeVisible();
  expect(screen.queryByRole("textbox", { name: "Motivo de la corrección" })).not.toBeInTheDocument();
});

it("si «Ver lo nuevo» no puede leer la respuesta, lo dice y no suelta lo escrito", async () => {
  const stored = { version: 7 } as Parameters<typeof writeCorrection>[0];
  const { user } = await writeCorrection(stored, () => HttpResponse.json({ status: 409, code: "Forms.Record.Superseded" }, { status: 409 }));
  await user.click(saveCorrection());
  await user.click(await screen.findByRole("button", { name: "Ver lo nuevo" }));
  server.use(http.get(`${ownRecords}/${rec2}`, () => HttpResponse.error()));
  await user.click(within(await screen.findByRole("dialog", { name: "¿Descartar la corrección?" })).getByRole("button", { name: "Descartar" }));
  expect(await screen.findByText("No pudimos conectarnos. Revisá tu conexión.")).toBeVisible();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(reasonField()).toHaveValue("Dato revisado");
  expect(screen.getByText(changedText)).toBeVisible();
});

it("en el teléfono el aviso va pegado a la barra, y una respuesta reemplazada no deja vacío el renglón de ↑ ↓", async () => {
  const undoPhone = asPhone();
  try {
    const stored = { version: 7 } as Parameters<typeof writeCorrection>[0];
    const { user, router } = await writeCorrection(stored, () => HttpResponse.json({ status: 409, code: "Forms.Record.Superseded" }, { status: 409 }));
    await user.click(saveCorrection());
    const notice = await screen.findByRole("alert");
    expect(notice.closest("[data-slot=page-banner]")).not.toBeNull();
    expect(within(notice).getAllByRole("button").map((button) => button.textContent)).toEqual(["Seguir editando", "Ver lo nuevo"]);
    Object.assign(stored, { version: 8, state: "Superseded", supersededBy: rec3, canCorrect: false });
    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    await user.click(within(await screen.findByRole("dialog", { name: "¿Descartar la corrección?" })).getByRole("button", { name: "Descartar" }));
    expect(await screen.findByRole("link", { name: "Ver la actual" })).toBeVisible();
    expect(router.state.location.pathname).toBe(fullPath(rec2));
    const cover = document.querySelector("[data-slot=page-cover]")!;
    expect(cover).toHaveTextContent("Reemplazada");
    expect(cover.nextElementSibling!.firstElementChild).toHaveTextContent(/^Versión anterior de VIS-000126/u);
  } finally {
    undoPhone();
  }
});

it("si otra pestaña la corrige, una relectura de fondo avisa sin cerrar lo que se está escribiendo", async () => {
  setupHandlers({ scope: "own-records" });
  const base = `/api/organization/forms/${formId}/own-records`;
  let changed = false;
  server.use(
    http.get(`${base}/${rec2}`, () => HttpResponse.json(detail({ canCorrect: true, version: 7 }))),
    http.get(`${base}/${rec2}/correction`, () => changed
      ? HttpResponse.json({ status: 409, code: "Forms.Record.Superseded" }, { status: 409 }) : HttpResponse.json(editVersion)),
  );
  const { user, client } = mountForms(formsMember(["formrecords.create"], ["forms"]), fullPath(rec2));
  await user.click(await screen.findByRole("button", { name: "Corregir" }));
  await user.type(await screen.findByRole("textbox", { name: "Motivo de la corrección" }), "Dato revisado");
  changed = true;
  await act(() => client.invalidateQueries());
  expect(await screen.findByText("Otra persona cambió esto mientras lo editabas.")).toBeVisible();
  expect(screen.getByRole("textbox", { name: "Motivo de la corrección" })).toHaveValue("Dato revisado");
});

it.each([
  ["Forms.Record.OptionWithdrawn", "Elegiste una opción que se dio de baja."],
  ["Forms.Entry.VersionChanged", "Hay una versión nueva del formulario."],
])("con %s sigue en la corrección y conserva lo editado", async (code, detailText) => {
  setupHandlers({ scope: "own-records" });
  const base = `/api/organization/forms/${formId}/own-records`;
  server.use(
    http.get(`${base}/${rec2}`, () => HttpResponse.json(detail({ canCorrect: true, version: 7 }))),
    http.get(`${base}/${rec2}/correction`, () => HttpResponse.json(editVersion)),
    http.post(`${base}/${rec2}/corrections`, () =>
      HttpResponse.json({ status: 409, code, detail: detailText }, { status: 409 })),
  );
  const { user } = mountForms(formsMember(["formrecords.create"], ["forms"]), fullPath(rec2));
  await user.click(await screen.findByRole("button", { name: "Corregir" }));
  await user.type(await screen.findByRole("textbox", { name: "Motivo de la corrección" }), "Dato revisado");
  await user.click(screen.getByRole("button", { name: "Guardar corrección" }));
  expect(await screen.findByText(detailText)).toBeVisible();
  expect(screen.queryByText("Esta respuesta ya no se puede corregir.")).not.toBeInTheDocument();
  expect(screen.getByRole("textbox", { name: "Motivo de la corrección" })).toHaveValue("Dato revisado");
});

it("con una versión nueva pasa a ella sin perder lo editado y guarda la corrección en esa versión", async () => {
  setupHandlers({ scope: "own-records" });
  const base = `/api/organization/forms/${formId}/own-records`;
  const writes: FormData[] = [];
  let published = false;
  server.use(
    http.get(`${base}/${rec2}`, () => HttpResponse.json(detail({ canCorrect: true, version: 7 }))),
    http.get(`${base}/${rec2}/correction`, () => HttpResponse.json(published
      ? { ...editVersion, versionId: "version-6", versionNumber: 6 } : editVersion)),
    http.post(`${base}/${rec2}/corrections`, async ({ request }) => {
      writes.push(await request.formData());
      if (writes.length === 1) {
        published = true;
        return HttpResponse.json({ status: 409, code: "Forms.Entry.VersionChanged", detail: "Hay una versión nueva." }, { status: 409 });
      }
      return HttpResponse.json({ recordId: rec3, version: 9, displayNumber: "VIS-000126", submittedAtUtc: detail().submittedAtUtc, calculations: [] });
    }),
  );
  const { user } = mountForms(formsMember(["formrecords.create"], ["forms"]), fullPath(rec2));
  await user.click(await screen.findByRole("button", { name: "Corregir" }));
  const client = await screen.findByRole("textbox", { name: "Cliente" });
  await user.clear(client);
  await user.type(client, "Ferretería Sur");
  await user.type(screen.getByRole("textbox", { name: "Motivo de la corrección" }), "Dato revisado");
  await user.click(screen.getByRole("button", { name: "Guardar corrección" }));
  await user.click(await screen.findByRole("button", { name: "Pasar a la versión nueva" }));
  expect(await screen.findByText(/La vas a corregir en la versión 6/u)).toBeVisible();
  expect(screen.getByRole("textbox", { name: "Cliente" })).toHaveValue("Ferretería Sur");
  expect(screen.getByRole("textbox", { name: "Motivo de la corrección" })).toHaveValue("Dato revisado");
  expect(screen.queryByRole("button", { name: "Pasar a la versión nueva" })).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Guardar corrección" }));
  await waitFor(() => expect(writes).toHaveLength(2));
  expect(writes[1]?.get("versionId")).toBe("version-6");
  expect(writes[1]?.get("version")).toBe("7");
  expect(writes[1]?.get("reason")).toBe("Dato revisado");
  expect(writes[1]?.getAll("keepFileIds[]")).toEqual(["previous-file"]);
});

it("anula con un motivo y mantiene la confirmación en el alcance de respuestas propias", async () => {
  setupHandlers({ scope: "own-records" });
  const base = `/api/organization/forms/${formId}/own-records`;
  const writes: unknown[] = [];
  server.use(
    http.get(`${base}/${rec2}`, () => HttpResponse.json(detail({ canVoid: true, version: 4 }))),
    http.post(`${base}/${rec2}/void`, async ({ request }) => {
      writes.push(await request.json());
      return HttpResponse.json({ version: 5 });
    }),
  );
  const { user, router } = mountForms(formsMember(["formrecords.create"], ["forms"]), fullPath(rec2));
  (await screen.findByRole("button", { name: "Más acciones" })).focus();
  await user.keyboard("{Enter}");
  await user.click(await screen.findByRole("menuitem", { name: "Anular" }));
  const dialog = await screen.findByRole("dialog", { name: "¿Anular VIS-000126?" });
  expect(within(dialog).getByRole("button", { name: "Cancelar" })).toHaveFocus();
  await user.type(within(dialog).getByRole("textbox", { name: "Motivo" }), "Carga duplicada");
  await user.click(within(dialog).getByRole("button", { name: "Anular respuesta" }));
  await waitFor(() => expect(router.state.location.pathname).toBe(`/org/formularios/${formId}/respuestas`));
  expect(writes).toEqual([{ version: 4, reason: "Carga duplicada" }]);
});

it("si la respuesta cambió, anular requiere volver a confirmar con la versión nueva", async () => {
  setupHandlers({ scope: "own-records" });
  const path = `/api/organization/forms/${formId}/own-records/${rec2}`;
  const writes: unknown[] = [];
  let version = 4;
  server.use(
    http.get(path, () => HttpResponse.json(detail({ canVoid: true, version }))),
    http.post(`${path}/void`, async ({ request }) => {
      writes.push(await request.json());
      if (version > 4) return HttpResponse.json({ version: 6 });
      version = 5;
      return HttpResponse.json({ status: 409, code: "General.ConcurrencyConflict", detail: "La respuesta cambió." }, { status: 409 });
    }),
  );
  const { user } = mountForms(formsMember(["formrecords.create"], ["forms"]), fullPath(rec2));
  async function openConfirmation() {
    (await screen.findByRole("button", { name: "Más acciones" })).focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("menuitem", { name: "Anular" }));
    return await screen.findByRole("dialog", { name: "¿Anular VIS-000126?" });
  }
  const first = await openConfirmation();
  await user.type(within(first).getByRole("textbox", { name: "Motivo" }), "Carga duplicada");
  await user.click(within(first).getByRole("button", { name: "Anular respuesta" }));
  await waitFor(() => expect(first).not.toBeInTheDocument());
  expect(await screen.findByText("La respuesta cambió.")).toBeVisible();
  const next = await openConfirmation();
  expect(within(next).getByRole("textbox", { name: "Motivo" })).toHaveValue("");
  await user.type(within(next).getByRole("textbox", { name: "Motivo" }), "Carga duplicada revisada");
  await user.click(within(next).getByRole("button", { name: "Anular respuesta" }));
  await waitFor(() => expect(writes).toEqual([
    { version: 4, reason: "Carga duplicada" }, { version: 5, reason: "Carga duplicada revisada" },
  ]));
});

describe("La pantalla completa de una respuesta (E15 · F6 · KAN-362)", () => {
  it("atribuye el envío al asistente y muestra las propuestas y los vínculos de la respuesta", async () => {
    server.use(http.get(`/api/organization/forms/${formId}/records/${rec2}`, () => HttpResponse.json(detail({
      sentBy: { name: null, atUtc: "2026-10-13T14:20:00Z", byAssistant: true },
      origin: { proposed: [{ fieldId: qClient, value: { kind: "text", text: "Nombre propuesto" }, corrected: true }] },
      chain: [{ recordId: rec1, definitionId: formId, displayNumber: "VIS-000130", formName: "Visita a cliente", relation: "Previous" }],
    }))));
    const { user } = mountForms(formsMember(["formrecords.read"], ["forms"]), fullPath(rec2));
    const button = await screen.findByRole("button", { name: "Ver los datos propuestos" });
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByText("Nombre propuesto")).not.toBeVisible();
    await user.click(button);
    expect(screen.getByText("Nombre propuesto")).toBeVisible();
    expect(screen.getByText("Corregido al completar")).toBeVisible();
    expect(screen.getByRole("link", { name: "VIS-000130" })).toHaveAttribute("href", fullPath(rec1));
    expect(screen.getAllByText("El asistente")).toHaveLength(2);
  });

  it("«Cómo empezó» nombra al asistente que la preparó, como «La mandó»", async () => {
    server.use(http.get(`/api/organization/forms/${formId}/records/${rec2}`, () => HttpResponse.json(detail({
      sentBy: { name: null, atUtc: "2026-10-13T14:20:00Z", byAssistant: true, assistantName: "Delta Soporte" },
    }))));
    mountForms(formsMember(["formrecords.read"], ["forms"]), fullPath(rec2));
    expect(await screen.findByText("La preparó")).toBeVisible();
    expect(screen.getAllByText("Delta Soporte")).toHaveLength(2);
    expect(screen.queryByText("El asistente")).not.toBeInTheDocument();
  });

  it.each(["records", "own-records"] as const)("descarga el documento en el alcance %s y respeta el nombre del servidor", async (scope) => {
    setupHandlers({ scope });
    const requests: string[] = [];
    const downloads: string[] = [];
    const record = detail({
      questions: [{ fieldId: "signed", label: "Remito firmado", type: "Document" }],
      values: { signed: { kind: "files", files: [
        { id: "document", fieldId: "signed", name: "remito.pdf", kind: "Document", mediaType: "application/pdf", size: 40, hasThumbnail: false },
      ] } },
    });
    server.use(
      http.get(`/api/organization/forms/${formId}/${scope}/${rec2}`, () => HttpResponse.json(record)),
      http.get(`/api/organization/forms/${formId}/${scope}/${rec2}/files/:fileId/content`, ({ request, params }) => {
        requests.push(`${String(params.fileId)}${new URL(request.url).search}`);
        return new HttpResponse("pdf", { headers: { "Content-Disposition": "attachment; filename*=UTF-8''remito%20firmado.pdf" } });
      }),
    );
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      downloads.push(this.download);
    });
    const objectUrl = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:record-file");
    const revoke = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    try {
      const me = scope === "own-records" ? formsMember(["formrecords.create"]) : reader;
      const { user } = mountForms(me, fullPath(rec2));
      (await screen.findByRole("button", { name: "Descargar" })).focus();
      await user.keyboard("{Enter}");
      expect(requests).toEqual([]);
      await user.click(await screen.findByRole("menuitem", { name: /remito\.pdf/ }));
      await waitFor(() => expect(downloads).toEqual(["remito firmado.pdf"]));
      expect(requests).toEqual(["document"]);
    } finally {
      click.mockRestore();
      objectUrl.mockRestore();
      revoke.mockRestore();
    }
  });

  it("una entrada directa arranca sin los filtros privados que quedaron en memoria y sin lo que no es público de la dirección", async () => {
    const navCalls: Array<{ recordId: string; body: FormRecordNavigationRequest }> = [];
    setupHandlers({ onNavigation: (recordId, body) => navCalls.push({ recordId, body }) });
    const { router, user } = mountForms(reader, `/org/formularios/${formId}/respuestas?versions=4`);

    // En la planilla queda una búsqueda privada en memoria.
    await user.type(await screen.findByRole("searchbox", { name: searchboxName }), "pedido");
    await waitFor(() => expect(screen.getByRole("searchbox", { name: searchboxName })).toHaveValue("pedido"));

    // Un enlace compartido (sin la marca de la planilla), con basura en la dirección.
    await act(async () => {
      await router.navigate(fullPath(rec2, `?versions=4&respuesta=${rec3}&search=pedido&page=3`));
    });
    expect(await screen.findByRole("heading", { level: 1, name: "VIS-000126" })).toBeInTheDocument();
    await waitFor(() => expect(navCalls.some((call) => call.recordId === rec2)).toBe(true));
    const navigation = navCalls.find((call) => call.recordId === rec2)!.body;
    expect(navigation.filters).toEqual({ versions: [4] });
    expect(navigation.sort).toBe("-submittedAtUtc");

    // Al volver, la planilla tampoco tiene la búsqueda: lo que recorren ↑ ↓ es lo que muestra.
    const back = screen.getAllByRole("link", { name: "Volver a las respuestas" })[0]!;
    expect(back).toHaveAttribute("href", `/org/formularios/${formId}/respuestas?versions=4`);
    await user.click(back);
    expect(await screen.findByRole("searchbox", { name: searchboxName })).toHaveValue("");
  });

  it("«Volver» regresa a la misma fila, página, filtros y orden, con el foco en la fila", async () => {
    const searches: SearchFormRecordsRequest[] = [];
    const navCalls: Array<{ recordId: string; body: FormRecordNavigationRequest }> = [];
    setupHandlers({
      onSearch: (body) => searches.push(body),
      onNavigation: (recordId, body) => navCalls.push({ recordId, body }),
      nav: { ...defaultNav, [rec2]: { previousId: rec1, nextId: rec3, position: 12, total: 24 } },
    });
    const { router, user } = mountForms(reader, `/org/formularios/${formId}/respuestas?sort=field:${qClient}&versions=4`);

    await user.type(await screen.findByRole("searchbox", { name: searchboxName }), "pedido");
    await waitFor(() => expect(searches.at(-1)?.filters?.search).toBe("pedido"));

    // De la planilla a la vista rápida, y de ahí a la pantalla completa.
    await user.click(await screen.findByRole("link", { name: "VIS-000126" }));
    const dialog = await screen.findByRole("dialog", { name: "Respuesta VIS-000126" });
    await user.click(within(dialog).getByRole("link", { name: "Abrir en pantalla completa" }));
    await waitFor(() => expect(router.state.location.pathname).toBe(fullPath(rec2)));
    expect(await screen.findByText("12 de 24")).toBeInTheDocument();
    // Desde la planilla usa sus filtros y traduce su orden.
    const navigation = navCalls.filter((call) => call.recordId === rec2).at(-1)!.body;
    expect(navigation.filters?.search).toBe("pedido");
    expect(navigation).toMatchObject({ sort: "field", sortFieldId: qClient });

    await user.click(screen.getAllByRole("link", { name: "Volver a las respuestas" })[0]!);
    await waitFor(() => expect(router.state.location.pathname).toBe(`/org/formularios/${formId}/respuestas`));
    expect(new URLSearchParams(router.state.location.search).get("sort")).toBe(`field:${qClient}`);
    expect(new URLSearchParams(router.state.location.search).get("respuesta")).toBeNull();
    expect(await screen.findByRole("searchbox", { name: searchboxName })).toHaveValue("pedido");
    await waitFor(() => expect(searches.at(-1)).toMatchObject({ page: 2, sort: "field", sortFieldId: qClient, filters: { search: "pedido" } }));
    await waitFor(() => expect(document.querySelector(`[data-record-link="${rec2}"]`)).toHaveFocus());
  });

  it("muestra el número con su versión, quién y cuándo, las zonas y la actividad en ocho columnas con su banda y «—»", async () => {
    setupHandlers();
    const { container } = mountForms(reader, fullPath(rec2, "?versions=4"));

    expect(await screen.findByRole("heading", { level: 1, name: "VIS-000126" })).toBeInTheDocument();
    expect(screen.getByText("Versión 4")).toBeInTheDocument();
    expect(screen.getByText("La respondió Tomás Acosta por WhatsApp el 13/10/2026, 15:30")).toBeInTheDocument();
    expect(screen.getByText("Ferretería Rosales")).toBeInTheDocument();
    expect(await screen.findByText("2 de 3")).toBeInTheDocument();

    const activity = screen.getByRole("region", { name: "Actividad" });
    expect(within(activity).getAllByRole("columnheader").map((header) => header.textContent)).toEqual([
      "Fecha", "Hora", "Qué pasó", "Quién", "Canal", "Detalle", "Estado", "Acciones",
    ]);
    expect(within(activity).queryAllByRole("columnheader").some((header) => header.hasAttribute("aria-sort"))).toBe(false);
    expect(within(activity).getByText("Al recibirla")).toBeInTheDocument();
    expect(within(activity).getByText("La mandó")).toBeInTheDocument();
    expect(within(activity).getByText("La respondió")).toBeInTheDocument();
    expect(within(activity).getByText("Lucía Fernández")).toBeInTheDocument();
    expect(within(activity).getAllByRole("img", { name: "Sin dato" })).toHaveLength(2);
    expect(within(activity).getAllByText("Hecho")).toHaveLength(2);

    // Las migas terminan en el formulario.
    expect(within(screen.getByRole("navigation", { name: "Migas de pan" })).getByText("Visita a cliente")).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("↑ ↓ reemplazan la dirección y «Abrir conversación» va a su bandeja solo si hay conversación", async () => {
    setupHandlers();
    const { router, user } = mountForms(reader, fullPath(rec2, "?versions=4"));

    expect(await screen.findByRole("link", { name: "Abrir conversación" }))
      .toHaveAttribute("href", `/org/whatsapp/chats/${convInternal}?inbox=internal`);
    expect(await screen.findByText("2 de 3")).toBeInTheDocument();

    const next = screen.getByRole("button", { name: "Respuesta siguiente" });
    await user.click(next);
    await waitFor(() => expect(router.state.location.pathname).toBe(fullPath(rec3)));
    expect(router.state.historyAction).toBe("REPLACE");
    expect(router.state.location.search).toBe("?versions=4");
    expect(await screen.findByRole("heading", { level: 1, name: "VIS-000123" })).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "Abrir conversación" }))
      .toHaveAttribute("href", `/org/whatsapp/chats/${convCustomers}?inbox=customers`);
    // En el borde, la flecha se apaga sin soltar el foco.
    await waitFor(() => expect(screen.getByRole("button", { name: "Respuesta siguiente" })).toHaveAttribute("aria-disabled", "true"));
    expect(screen.getByRole("button", { name: "Respuesta siguiente" })).toHaveFocus();

    await user.click(screen.getByRole("button", { name: "Respuesta anterior" }));
    expect(await screen.findByRole("heading", { level: 1, name: "VIS-000126" })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: "Respuesta anterior" })).not.toHaveAttribute("aria-disabled"));
    await user.click(screen.getByRole("button", { name: "Respuesta anterior" }));
    expect(await screen.findByRole("heading", { level: 1, name: "VIS-000130" })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: "Respuesta anterior" })).toHaveAttribute("aria-disabled", "true"));
    expect(screen.queryByRole("link", { name: "Abrir conversación" })).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe(fullPath(rec1));
  });

  it("al ir y volver con ↑ ↓, cada respuesta muestra solo su documento de origen y quién lo revisó", async () => {
    setupHandlers();
    server.use(http.get(`/api/organization/forms/${formId}/records/${rec2}`, () => HttpResponse.json(detail({
      sourceDocument: { id: "document-2", fileName: "factura-delta.pdf", reviewedBy: "Marta Gil" },
    }))));
    const { user } = mountForms(reader, fullPath(rec2, "?versions=4"));
    const go = async (name: string, number: string) => {
      await waitFor(() => expect(screen.getByRole("button", { name })).not.toHaveAttribute("aria-disabled"));
      await user.click(screen.getByRole("button", { name }));
      await screen.findByRole("heading", { level: 1, name: number });
    };
    // «Revisó», en «Cómo empezó», y el documento en su renglón de la actividad.
    expect(await screen.findAllByText("Marta Gil")).toHaveLength(2);
    // La segunda vuelta va entre respuestas ya leídas: ahí quedaba a la vista lo de la otra.
    for (const _ of [1, 2]) {
      await go("Respuesta siguiente", "VIS-000123");
      await screen.findByRole("region", { name: "Actividad" });
      expect(screen.queryByText("Marta Gil")).not.toBeInTheDocument();
      expect(screen.queryByText("factura-delta.pdf")).not.toBeInTheDocument();
      await go("Respuesta anterior", "VIS-000126");
      expect(await screen.findAllByText("Marta Gil")).toHaveLength(2);
    }
  });

  it("en el teléfono la banda guarda su lugar mientras carga la siguiente y se va si no se pudo leer", async () => {
    const undoPhone = asPhone();
    try {
      setupHandlers();
      let answer: (response: Response) => void = () => {};
      const held = new Promise<Response>((resolve) => { answer = resolve; });
      server.use(http.get(`/api/organization/forms/${formId}/records/${rec3}`, () => held));
      const { user } = mountForms(reader, fullPath(rec2, "?versions=4"));
      expect(await screen.findByText("2 de 3")).toBeInTheDocument();
      const cover = () => document.querySelector("[data-slot=page-cover]");
      expect(cover()).toHaveTextContent(/^La respondió Tomás Acosta/u);
      await user.click(screen.getByRole("button", { name: "Respuesta siguiente" }));
      expect(await screen.findByRole("status", { name: "Cargando…" })).toBeInTheDocument();
      expect(cover()).toHaveTextContent(/^$/u);
      await act(async () => { answer(HttpResponse.json({ status: 500, code: "General.Unexpected" }, { status: 500 })); await held; });
      expect(await screen.findByText("No pudimos cargar la respuesta.")).toBeInTheDocument();
      expect(cover()).toBeNull();
    } finally {
      undoPhone();
    }
  });

  it("si no pudo ubicar la respuesta en la lista, la sigue mostrando y ofrece «Reintentar» junto a ↑ ↓, también en el teléfono", async () => {
    let navigationFails = true;
    setupHandlers();
    server.use(http.post(`/api/organization/forms/${formId}/records/:recordId/navigation`, ({ params }) => navigationFails
      ? HttpResponse.json({ status: 500, code: "General.Unexpected", detail: "Falló." }, { status: 500 })
      : HttpResponse.json(defaultNav[String(params.recordId)])));
    const { container, unmount, user } = mountForms(reader, fullPath(rec2, "?versions=4"));

    expect(await screen.findByRole("heading", { level: 1, name: "VIS-000126" })).toBeInTheDocument();
    const notice = await screen.findByRole("alert");
    expect(notice).toHaveTextContent("No pudimos cargar la anterior y la siguiente.");
    expect(screen.getByText("Ferretería Rosales")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Respuesta siguiente" })).toHaveAttribute("aria-disabled", "true");
    expect(await axe(container)).toHaveNoViolations();

    navigationFails = false;
    await user.click(within(notice).getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByText("2 de 3")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Respuesta siguiente" })).not.toHaveAttribute("aria-disabled");
    unmount();

    const undoPhone = asPhone();
    try {
      navigationFails = true;
      mountForms(reader, fullPath(rec2, "?versions=4"));
      expect(await screen.findByRole("heading", { level: 1, name: "VIS-000126" })).toBeInTheDocument();
      expect(await screen.findByRole("alert")).toHaveTextContent("No pudimos cargar la anterior y la siguiente.");
      expect(screen.getByText("Ferretería Rosales")).toBeInTheDocument();
    } finally {
      undoPhone();
    }
  });

  it("si fallan las columnas, que ordenan ↑ ↓, la respuesta sigue a la vista y el aviso junto a las flechas las vuelve a pedir", async () => {
    let columnsFail = true;
    let navigations = 0;
    setupHandlers({ onNavigation: () => { navigations += 1; } });
    server.use(http.get(`/api/organization/forms/${formId}/records/columns`, () => columnsFail
      ? HttpResponse.json({ status: 500, code: "General.Unexpected", detail: "Falló." }, { status: 500 })
      : HttpResponse.json(columnsResponse)));
    const { user } = mountForms(reader, fullPath(rec2, "?versions=4"));

    expect(await screen.findByRole("heading", { level: 1, name: "VIS-000126" })).toBeInTheDocument();
    const notice = await screen.findByRole("alert");
    expect(notice).toHaveTextContent("No pudimos cargar la anterior y la siguiente.");
    expect(screen.getByText("Ferretería Rosales")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Respuesta siguiente" })).toHaveAttribute("aria-disabled", "true");
    expect(navigations).toBe(0);

    columnsFail = false;
    await user.click(within(notice).getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByText("2 de 3")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Respuesta siguiente" })).not.toHaveAttribute("aria-disabled");
  });

  it("una respuesta que no existe dice que no la encontramos y vuelve a la planilla", async () => {
    setupHandlers();
    const { user, router } = mountForms(reader, fullPath(recMissing, "?sort=number"));

    expect(await screen.findByText("No encontramos esta respuesta.")).toBeInTheDocument();
    expect(await screen.findByRole("heading", { level: 1, name: "Visita a cliente" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Respuesta siguiente" })).not.toBeInTheDocument();
    const buttons = screen.getAllByRole("link", { name: "Volver a las respuestas" });
    await user.click(buttons.at(-1)!);
    await waitFor(() => expect(router.state.location.pathname).toBe(`/org/formularios/${formId}/respuestas`));
    expect(router.state.location.search).toBe("?sort=number");
  });

  it("si al volver a leerla responde 404, deja de mostrar lo leído y dice que no la encontramos", async () => {
    setupHandlers();
    const { client } = mountForms(reader, fullPath(rec2, "?versions=4"));
    expect(await screen.findByText("Ferretería Rosales")).toBeInTheDocument();
    expect(await screen.findByText("2 de 3")).toBeInTheDocument();

    server.use(http.get(`/api/organization/forms/${formId}/records/:recordId`, ({ params }) => String(params.recordId) === rec2
      ? HttpResponse.json(notFoundBody, { status: 404 })
      : undefined));
    await act(async () => {
      await client.refetchQueries({ queryKey: formRecordDetailQueryKey(formId, rec2) });
    });
    expect(await screen.findByText("No encontramos esta respuesta.")).toBeInTheDocument();
    expect(screen.queryByText("Ferretería Rosales")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Respuesta siguiente" })).not.toBeInTheDocument();
  });

  it("si al volver a leer las columnas responden 403, retira lo privado y las consultas del formulario aunque la respuesta no haya contestado", async () => {
    setupHandlers();
    const { client, router, user } = mountForms(reader, `/org/formularios/${formId}/respuestas?versions=4`);
    await user.type(await screen.findByRole("searchbox", { name: searchboxName }), "pedido");
    await waitFor(() => expect(screen.getByRole("searchbox", { name: searchboxName })).toHaveValue("pedido"));
    await user.click(await screen.findByRole("link", { name: "VIS-000126" }));
    const dialog = await screen.findByRole("dialog", { name: "Respuesta VIS-000126" });
    await user.click(within(dialog).getByRole("link", { name: "Abrir en pantalla completa" }));
    await waitFor(() => expect(router.state.location.pathname).toBe(fullPath(rec2)));
    expect(await screen.findByRole("heading", { level: 1, name: "VIS-000126" })).toBeInTheDocument();
    expect(await screen.findByText("2 de 3")).toBeInTheDocument();
    expect(screen.queryByRole("searchbox", { name: searchboxName })).not.toBeInTheDocument();

    // Le sacan «ver respuestas»: las columnas contestan 403 enseguida y la respuesta, después de que cambió la pantalla.
    const forbiddenBody = { status: 403, code: "Authorization.Forbidden", title: "Prohibido", detail: "No tenés permiso." };
    let releaseRecord = () => {};
    const recordGate = new Promise<void>((resolve) => { releaseRecord = resolve; });
    const slowForbidden = async () => {
      await recordGate;
      return HttpResponse.json(forbiddenBody, { status: 403 });
    };
    server.use(
      http.get(`/api/organization/forms/${formId}/records/columns`, () => HttpResponse.json(forbiddenBody, { status: 403 })),
      http.get(`/api/organization/forms/${formId}/records/:recordId`, slowForbidden),
      http.post(`/api/organization/forms/${formId}/records/:recordId/navigation`, slowForbidden),
    );
    act(() => {
      void client.invalidateQueries({ queryKey: formRecordsByFormQueryRoot(formId) });
    });
    expect(await screen.findByText("No tenés permiso.")).toBeVisible();
    expect(client.getQueryCache().findAll({ queryKey: formRecordsByFormQueryRoot(formId) })).toEqual([]);
    releaseRecord();

    // Con el permiso de vuelta, la planilla arranca sin la búsqueda privada de antes del 403.
    setupHandlers();
    act(() => clearAccessError());
    await act(() => router.navigate(`/org/formularios/${formId}/respuestas`));
    expect(await screen.findByRole("searchbox", { name: searchboxName })).toHaveValue("");
  });

  it("en el teléfono: la versión al lado del número, el renglón de ↑ ↓ y la actividad en recuadros", async () => {
    const undoPhone = asPhone();
    try {
      setupHandlers();
      const { container, router, user } = mountForms(reader, fullPath(rec2, "?versions=4"));

      const heading = await screen.findByRole("heading", { level: 1, name: "VIS-000126" });
      expect(heading.parentElement).toHaveTextContent("VIS-000126Versión 4");
      const line = screen.getByText("La respondió Tomás Acosta por WhatsApp el 13/10/2026, 15:30");
      expect(line.closest("[data-slot=page-cover]")).not.toBeNull();
      expect(await screen.findByText("2 de 3")).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Abrir conversación" }))
        .toHaveAttribute("href", `/org/whatsapp/chats/${convInternal}?inbox=internal`);
      // A 320 la posición, ↑ ↓ y «Abrir conversación» no entran en un renglón: el botón baja entero en vez de desplazar la
      // pantalla de costado (galería de la E15, m-frm-respuesta-*-320).
      expect(screen.getByRole("link", { name: "Abrir conversación" }).parentElement).toHaveClass("flex-wrap");

      const activity = screen.getByRole("region", { name: "Actividad" });
      expect(within(activity).queryByRole("table")).not.toBeInTheDocument();
      expect(within(activity).getByText("Al recibirla")).toBeInTheDocument();
      expect(within(activity).getAllByRole("term").map((term) => term.textContent).slice(0, 6))
        .toEqual(["Fecha", "Hora", "Quién", "Canal", "Detalle", "Estado"]);
      expect(await axe(container)).toHaveNoViolations();

      await user.click(screen.getByRole("button", { name: "Respuesta siguiente" }));
      await waitFor(() => expect(router.state.location.pathname).toBe(fullPath(rec3)));
      expect(await screen.findByRole("heading", { level: 1, name: "VIS-000123" })).toBeInTheDocument();
    } finally {
      undoPhone();
    }
  });

  it("en el teléfono, el ⋮ va en la barra de arriba y Corregir, en el renglón de la posición", async () => {
    const undoPhone = asPhone();
    try {
      setupHandlers();
      server.use(http.get(`/api/organization/forms/${formId}/records/${rec2}`, () => HttpResponse.json(detail({ canCorrect: true, canVoid: true, version: 7 }))));
      mountForms(formsMember(["formrecords.read", "formrecords.create"], ["forms"]), fullPath(rec2));
      const more = await screen.findByRole("button", { name: "Más acciones" });
      expect(more.closest("[data-slot=app-bar]")).not.toBeNull();
      expect(screen.getByRole("button", { name: "Corregir" }).closest("[data-slot=app-bar]")).toBeNull();
    } finally {
      undoPhone();
    }
  });

  it.each([true, false])("la banda dice si la respondió un cliente y sus empresas, que en el teléfono no están en la fila (teléfono: %s)", async (phone) => {
    const undoPhone = phone ? asPhone() : () => {};
    try {
      setupHandlers();
      server.use(http.get(`/api/organization/forms/${formId}/records/${rec2}`, () => HttpResponse.json(detail({
        respondent: { kind: "Contact", id: tomas.id, name: "Marta Gil" },
        companies: [{ id: "00000000-0000-4000-8000-000000000501", name: "Delta S.A." }, { id: "00000000-0000-4000-8000-000000000502", name: "Delta Sur S.R.L." }],
      }))));
      mountForms(reader, fullPath(rec2));
      const cover = (await screen.findByText(/^La respondió Marta Gil/u)).closest("[data-slot=page-cover]");
      expect(cover).toHaveTextContent("Es cliente");
      expect(cover).toHaveTextContent("Empresas: Delta S.A., Delta Sur S.R.L.");
    } finally {
      undoPhone();
    }
  });

  it("en el teléfono, una respuesta que no existe lleva «Respuesta» de título y el formulario debajo", async () => {
    const undoPhone = asPhone();
    try {
      setupHandlers();
      const { container } = mountForms(reader, fullPath(recMissing));
      expect(await screen.findByText("No encontramos esta respuesta.")).toBeInTheDocument();
      const heading = await screen.findByRole("heading", { level: 1, name: "Respuesta" });
      await waitFor(() => expect(heading.closest("[data-slot=app-bar-title]")).toHaveTextContent("Visita a cliente"));
      expect(await axe(container)).toHaveNoViolations();
    } finally {
      undoPhone();
    }
  });

  it("si otra persona corrige la respuesta mientras se escribe el motivo de anulación, el diálogo queda abierto con el motivo", async () => {
    setupHandlers();
    let superseded = false;
    server.use(
      http.get(`/api/organization/forms/${formId}/records/${rec2}`, () => HttpResponse.json(
        superseded ? detail({ canVoid: false, version: 8, state: "Superseded", supersededBy: rec3 })
          : detail({ canVoid: true, version: 7, state: "Received" }),
      )),
      http.get(`/api/organization/forms/${formId}/records/${rec2}/workflow`, () => HttpResponse.json({ activity: [] })),
    );
    const { user, client } = mountForms(formsMember(["formrecords.read", "formrecords.correct"], ["forms"]), fullPath(rec2));
    (await screen.findByRole("button", { name: "Más acciones" })).focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("menuitem", { name: "Anular" }));
    const dialog = await screen.findByRole("dialog", { name: "¿Anular VIS-000126?" });
    await user.type(within(dialog).getByRole("textbox", { name: /Motivo/u }), "Duplicada por error de carga.");

    superseded = true;
    await act(async () => { await client.invalidateQueries(); });

    const stillOpen = screen.getByRole("dialog", { name: "¿Anular VIS-000126?" });
    expect(stillOpen).toBeVisible();
    expect(await within(stillOpen).findByRole("alert")).toHaveTextContent(/Otra persona cambió esta respuesta/u);
    expect(within(stillOpen).getByRole("textbox", { name: /Motivo/u })).toHaveValue("Duplicada por error de carga.");
    expect(within(stillOpen).queryByRole("button", { name: "Anular respuesta" })).not.toBeInTheDocument();
    expect(await axe(stillOpen)).toHaveNoViolations();

    await user.click(within(stillOpen).getByRole("button", { name: "Cerrar" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "¿Anular VIS-000126?" })).not.toBeInTheDocument());
  });

  it.each([
    ["por 403 de la lectura (compu)", "http403", false],
    ["por 403 de la lectura (390 px)", "http403", true],
    ["al releer permisos sin formrecords.read", "me", false],
  ] as const)("si le sacan el permiso de ver la respuesta mientras la corrige (%s), avisa también que la corrección no se guardó", async (_, via, phone) => {
    const undoPhone = phone ? asPhone() : () => {};
    try {
      setupHandlers();
      const base = `/api/organization/forms/${formId}/records`;
      let readRevoked = false;
      server.use(
        http.get(`${base}/${rec2}`, () => readRevoked
          ? HttpResponse.json({ status: 403, code: "Authorization.Forbidden", detail: "No tenés permiso." }, { status: 403 })
          : HttpResponse.json(detail({ canCorrect: true, version: 7 }))),
        http.get(`${base}/${rec2}/correction`, () => HttpResponse.json(editVersion)),
        http.get(`${ownRecords}/${rec2}/correction`, () => HttpResponse.json(editVersion)),
        http.get(`${base}/${rec2}/workflow`, () => HttpResponse.json({ activity: [] })),
      );
      const initialPermissions = via === "me"
        ? ["formrecords.read", "formrecords.create"] as const
        : ["formrecords.read", "formrecords.correct"] as const;
      const { user, client } = mountForms(formsMember([...initialPermissions], ["forms"]), fullPath(rec2));
      await user.click(await screen.findByRole("button", { name: "Corregir" }));
      await user.type(await screen.findByRole("textbox", { name: "Motivo de la corrección" }), "Cambio importante");

      if (via === "http403") {
        readRevoked = true;
        await act(async () => { await client.invalidateQueries({ queryKey: formRecordsByFormQueryRoot(formId) }); });
        expect(await screen.findByText("No tenés permiso.")).toBeVisible();
      } else {
        setupHandlers({ scope: "own-records" });
        act(() => { client.setQueryData(currentUserQueryKey, formsMember(["formrecords.create"], ["forms"])); });
      }
      const lostView = "Ya no tenés permiso para ver esta respuesta. La corrección no se guardó.";
      expect(await screen.findByText(lostView)).toBeVisible();
      expect(screen.getAllByText(lostView)).toHaveLength(1);
    } finally {
      undoPhone();
    }
  });

  it("en pantalla completa (390 px), al tocar Corregir sobre una respuesta recién corregida abre la versión actual con aviso", async () => {
    const undoPhone = asPhone();
    try {
      setupHandlers();
      const base = `/api/organization/forms/${formId}/records`;
      let superseded = false;
      server.use(
        http.get(`${base}/${rec2}`, () => HttpResponse.json(superseded
          ? detail({ id: rec2, state: "Superseded", supersededBy: rec3, canCorrect: false, version: 8 })
          : detail({ id: rec2, canCorrect: true, version: 7, values: { [qClient]: { kind: "text", text: "Cliente Viejo" }, [qNotes]: { kind: "text", text: "Viejo" } } }))),
        http.get(`${base}/${rec2}/correction`, () => HttpResponse.json({ status: 409, code: "Forms.Record.Superseded" }, { status: 409 })),
        http.get(`${base}/${rec2}/history`, () => HttpResponse.json({ items: [{ id: rec3, superseded: false }] })),
        http.get(`${base}/${rec3}`, () => HttpResponse.json(detail({ id: rec3, displayNumber: "VIS-000126", corrected: true, canCorrect: true, version: 9,
          values: { [qClient]: { kind: "text", text: "Cliente Actual" }, [qNotes]: { kind: "text", text: "Actualizado" } } }))),
        http.get(`${base}/${rec3}/workflow`, () => HttpResponse.json({ activity: [] })),
        http.get(`${base}/${rec2}/workflow`, () => HttpResponse.json({ activity: [] })),
      );
      const { user, router, container } = mountForms(formsMember(["formrecords.read", "formrecords.correct"], ["forms"]), fullPath(rec2));
      expect(await screen.findByText("Cliente Viejo")).toBeVisible();
      superseded = true;
      await user.click(screen.getByRole("button", { name: "Corregir" }));

      expect(await screen.findByText("Cliente Actual")).toBeVisible();
      expect(screen.queryByText("Cliente Viejo")).not.toBeInTheDocument();
      expect(router.state.location.pathname).toBe(fullPath(rec3));
      expect(screen.getByText(/Otra persona corrigió esta respuesta hace instantes/u)).toBeVisible();
      expect(await axe(container)).toHaveNoViolations();
    } finally {
      undoPhone();
    }
  });
});
