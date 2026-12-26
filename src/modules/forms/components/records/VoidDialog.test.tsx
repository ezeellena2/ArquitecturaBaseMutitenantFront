import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { expect, it } from "vitest";
import { axe } from "vitest-axe";
import { currentUserQueryKey } from "@/shared/api/queryKeys";
import { server } from "@/test/mocks/server";
import { asPhone } from "@/test/utils/phone";
import { rereadAll } from "@/test/utils/rereadAll";
import type { FormApprovalDetail, FormApprovalItem, FormRecordColumnsResponse, FormRecordDetailResponse, FormRecordWorkflow } from "../../api/types";
import { formsMember, mountForms } from "../../test/support";

// Nadie pierde el motivo que escribió para anular (formularios.md): qué pasa si, mientras tanto, otra persona cambia la respuesta,
// le sacan un permiso o se corta la conexión.
const formId = "00000000-0000-4000-8000-000000000728";
const oldId = "00000000-0000-4000-8000-000000000302";
const currentId = "00000000-0000-4000-8000-000000000309";
const base = "/api/organization/forms";
const root = `${base}/${formId}`;
const sheet = `/org/formularios/${formId}/respuestas`;
const full = `${sheet}/${oldId}/completa`;
const task: FormApprovalItem = { taskId: "task-1", recordId: oldId, displayNumber: "VIS-000130", submittedAtUtc: "2026-12-11T19:15:00Z",
  roleName: "Supervisión", respondent: { kind: "Contact", name: "Paula Méndez" } };
const columns: FormRecordColumnsResponse = { formName: "Visita a cliente", prefix: "VIS", columns: [], versions: [2], searchLabels: [],
  activeVersionNumber: 2, approvals: true };
const reason = "Duplicada por error de carga.";
const changed = /Otra persona cambió esta respuesta mientras escribías\. Tu anulación no se guardó\./u;
const paged = <T,>(items: readonly T[]) => ({ items, page: 1, pageSize: 10, totalCount: items.length, totalPages: 1, hasPrevious: false, hasNext: false });

function record(overrides: Partial<FormRecordDetailResponse> = {}): FormRecordDetailResponse {
  return { id: oldId, displayNumber: "VIS-000130", submittedAtUtc: task.submittedAtUtc, respondent: { kind: "Member" }, canCorrect: true, canVoid: true,
    version: 2, formName: "Visita a cliente", versionNumber: 2, state: "PendingApproval", channel: "web", questions: [], titles: [], companies: [], values: {},
    ...overrides };
}
const serveRecord = (overrides?: Partial<FormRecordDetailResponse>) => http.get(`${root}/records/${oldId}`, () => HttpResponse.json(record(overrides)));
const voidRoute = `${root}/records/${oldId}/void`;
const supervisor = formsMember(["formapprovals.decide", "formrecords.read", "formrecords.correct"], ["forms"]);

function serveForm() {
  server.use(
    http.post(`${base}/documents/facets`, () => HttpResponse.json({ total: 0, dimensions: [] })),
    http.get(`${base}/pending`, () => HttpResponse.json(paged([{ id: formId, name: "Visita a cliente", pending: 1 }]))),
    http.get(`${root}/approvals`, () => HttpResponse.json(paged([task]))),
    http.get(`${root}/approvals/:taskId`, () => HttpResponse.json({ ...task, formName: "Visita a cliente", reasonRequired: true, version: 2 } satisfies FormApprovalDetail)),
    http.get(`${root}/approvals/:taskId/continuation`, () => HttpResponse.json({ items: [], position: 1, total: 1 })),
    http.get(`${root}/records/columns`, () => HttpResponse.json(columns)),
    http.post(`${root}/records/facets`, () => HttpResponse.json({ dimensions: [], total: 1 })),
    http.post(`${root}/records/search`, () => HttpResponse.json(paged([]))),
    http.post(`${root}/records/:recordId/navigation`, () => HttpResponse.json({ previousId: null, nextId: null, position: 1, total: 1 })),
    http.get(`${root}/records/:recordId/workflow`, () => HttpResponse.json({ activity: [] } satisfies FormRecordWorkflow)),
    http.get(`${root}/records/:recordId/history`, () => HttpResponse.json({ items: [{ id: currentId, superseded: false }] })),
    http.get(`${root}/records/${currentId}`, () => HttpResponse.json(record({ id: currentId, version: 9, state: "Received", corrected: true }))),
    serveRecord(),
  );
}
async function openVoid(path = full) {
  serveForm();
  const mounted = mountForms(supervisor, path);
  (await screen.findByRole("button", { name: "Más acciones" })).focus();
  await mounted.user.keyboard("{Enter}");
  await mounted.user.click(await screen.findByRole("menuitem", { name: "Anular" }));
  await mounted.user.type(within(await dialog()).getByRole("textbox", { name: /Motivo/u }), reason);
  return mounted;
}
const dialog = () => screen.findByRole("dialog", { name: "¿Anular VIS-000130?" });
const confirm = async () => within(await dialog()).getByRole("button", { name: "Anular respuesta" });
/** Lo escrito sigue y ya no se puede mandar. */
async function expectKept() {
  const open = await dialog();
  expect(within(open).getByRole("textbox", { name: /Motivo/u })).toHaveValue(reason);
  expect(within(open).queryByRole("button", { name: "Anular respuesta" })).not.toBeInTheDocument();
  return open;
}

it.each([
  ["en la cola", `${sheet}?vista=por-aprobar&respuesta=task-1`, `${sheet}?vista=todas&respuesta=${currentId}`],
  ["en la pantalla completa", full, `${sheet}/${currentId}/completa`],
])("%s, si otra persona la corrige mientras se escribe el motivo, no se pierde, y al cerrar se ve la versión actual", async (_, path, after) => {
  const { user, client, router } = await openVoid(path);
  server.use(
    serveRecord({ state: "Superseded", supersededBy: currentId, version: 3, canCorrect: false, canVoid: false }),
    http.get(`${root}/approvals/:taskId`, () => HttpResponse.json({ status: 404, code: "Forms.Approval.NotFound" }, { status: 404 })),
  );
  await rereadAll(client);

  const open = await expectKept();
  expect(within(open).getByRole("alert")).toHaveTextContent(changed);
  expect(await axe(open)).toHaveNoViolations();
  await user.click(within(open).getByRole("button", { name: "Cerrar" }));
  expect(await screen.findByText(/Estás viendo los datos actuales/u)).toBeVisible();
  expect(router.state.location.pathname + router.state.location.search).toBe(after);
});

it.each([
  ["General.ConcurrencyConflict", { state: "Approved", version: 3 }],
  ["Forms.Record.AlreadyVoided", { state: "Voided", version: 3, canCorrect: false, canVoid: false }],
] as const)("si al enviarla otra persona ya la había cambiado (%s), conserva el motivo y no se manda dos veces", async (code, now) => {
  const { user } = await openVoid();
  let sent = 0;
  server.use(serveRecord(now), http.post(voidRoute, () => { sent++; return HttpResponse.json({ status: 409, code }, { status: 409 }); }));
  await user.dblClick(await confirm());

  await waitFor(async () => expect(within(await dialog()).getByRole("alert")).toHaveTextContent(changed));
  await expectKept();
  expect(sent).toBe(1);
});

it("sin la respuesta del envío no dice que no se anuló, y repetirlo con la misma clave lo confirma", async () => {
  const { user, client } = await openVoid();
  const keys: (string | null)[] = [];
  server.use(http.post(voidRoute, ({ request }) => {
    keys.push(request.headers.get("Idempotency-Key"));
    return keys.length === 1 ? HttpResponse.error() : HttpResponse.json({ version: 3 });
  }));
  await user.click(await confirm());
  expect(await screen.findByText("No pudimos conectarnos. Revisá tu conexión.")).toBeVisible();

  // Se había guardado: al volver la conexión, la pantalla la lee anulada. Tampoco lo dice si toca el motivo.
  server.use(serveRecord({ state: "Voided", version: 3, canCorrect: false, canVoid: false }));
  await rereadAll(client);
  const field = within(await dialog()).getByRole("textbox", { name: /Motivo/u });
  await user.type(field, "x");
  expect(screen.queryByText(/no se guardó/u)).not.toBeInTheDocument();
  await user.type(field, "{Backspace}");
  await user.click(await confirm());
  expect(await screen.findByText("Se anuló VIS-000130")).toBeVisible();
  expect(keys).toEqual([keys[0], keys[0]]);
});

it("si le sacan el permiso de anular, dice eso y no que otra persona la cambió", async () => {
  const { user, client } = await openVoid();
  const without = formsMember(["formapprovals.decide", "formrecords.read"], ["forms"]);
  server.use(serveRecord({ canCorrect: false, canVoid: false }), http.get("/api/me", () => HttpResponse.json(without)));
  await rereadAll(client);

  const open = await expectKept();
  expect(within(open).getByRole("alert")).toHaveTextContent("Ya no tenés permiso para anular respuestas. Tu anulación no se guardó.");
  expect(within(open).queryByText(changed)).not.toBeInTheDocument();
  await user.click(within(open).getByRole("button", { name: "Cerrar" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it.each([
  ["la lectura responde 403", "http403", false],
  ["la lectura responde 403, a 390 px", "http403", true],
  ["cambian sus permisos", "me", false],
] as const)("si pierde el permiso de ver respuestas (%s), además dice que la anulación no se guardó, una sola vez", async (_, via, phone) => {
  const restore = phone ? asPhone() : () => {};
  try {
    const { client } = await openVoid();
    server.use(http.get(`${root}/records/${oldId}`, () => HttpResponse.json({ status: 403, code: "Authorization.Forbidden" }, { status: 403 })));
    if (via === "me") server.use(http.get("/api/me", () => HttpResponse.json(formsMember(["formapprovals.decide"], ["forms"]))));
    await (via === "me" ? client.invalidateQueries({ queryKey: currentUserQueryKey }) : rereadAll(client));

    const notice = "Ya no tenés permiso para anular respuestas. Tu anulación no se guardó.";
    expect(await screen.findByText(notice)).toBeVisible();
    expect(screen.getAllByText(notice)).toHaveLength(1);
    expect(screen.queryByRole("dialog", { name: "¿Anular VIS-000130?" })).not.toBeInTheDocument();
  } finally {
    restore();
  }
});

it("la anulación que propuso el asistente tampoco se cierra sola: el motivo editado sigue", async () => {
  const proposal = { id: "propuesta-anular", conversationId: "c-1", kind: "action", action: "formrecords.void", version: 1, state: "new",
    values: [{ field: "formId", value: formId, label: "Visita a cliente" }, { field: "reason", value: "Se cargó por duplicado" }],
    target: { id: oldId, label: "VIS-000130", version: 2 } };
  const proposalPath = `/api/organization/assistant/proposals/${proposal.id}`;
  serveForm();
  server.use(http.get(proposalPath, () => HttpResponse.json(proposal)));
  const { user, client } = mountForms(supervisor, `${full}?proposal=${proposal.id}`);
  const field = within(await dialog()).getByRole("textbox", { name: /Motivo/u });
  await user.clear(field);
  await user.type(field, reason);
  server.use(serveRecord({ state: "Superseded", supersededBy: currentId, version: 3, canCorrect: false, canVoid: false }),
    http.get(proposalPath, () => HttpResponse.json({ ...proposal, state: "unavailable", unavailableReason: "version" })));
  await rereadAll(client);

  const open = await expectKept();
  expect(within(open).getByRole("alert")).toHaveTextContent(changed);
  await user.click(within(open).getByRole("button", { name: "Cerrar" }));
  expect(await screen.findByText(/Estás viendo los datos actuales/u)).toBeVisible();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it("cancelar no avisa nada", async () => {
  const { user } = await openVoid();
  await user.click(within(await dialog()).getByRole("button", { name: "Cancelar" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(screen.queryByText(/no se guardó/u)).not.toBeInTheDocument();
});
