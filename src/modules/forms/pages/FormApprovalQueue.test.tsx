import { onlineManager } from "@tanstack/react-query";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { expect, it } from "vitest";
import { axe } from "vitest-axe";
import { currentUserQueryKey } from "@/shared/api/queryKeys";
import { server } from "@/test/mocks/server";
import { asPhone } from "@/test/utils/phone";
import { formRecordsByFormQueryRoot } from "../api/records";
import { formApprovalsQueryRoot, formRecordWorkflowQueryKey } from "../api/workflow";
import type { FormApprovalDecisionRequest, FormApprovalDetail, FormApprovalItem, FormRecordColumnsResponse, FormRecordDetailResponse, FormRecordWorkflow, SearchFormRecordsRequest } from "../api/types";
import { formsMember, mountForms } from "../test/support";

const formId = "f-visita";
const base = "/api/organization/forms";
const root = `${base}/${formId}`;
const planilla = `/org/formularios/${formId}/respuestas`;
const tasks: readonly FormApprovalItem[] = [
  { taskId: "task-1", recordId: "record-1", displayNumber: "VIS-000130", submittedAtUtc: "2026-12-11T19:15:00Z",
    roleName: "Supervisión", respondent: { kind: "Contact", name: "Paula Méndez" } },
  { taskId: "task-2", recordId: "record-2", displayNumber: "VIS-000131", submittedAtUtc: "2026-12-11T19:50:00Z",
    roleName: "Supervisión", respondent: { kind: "Member", name: "Lucía Gil" } },
];
const paged = <T,>(items: readonly T[]) => ({
  items, page: 1, pageSize: 10, totalCount: items.length, totalPages: 1, hasPrevious: false, hasNext: false,
});
const columns: FormRecordColumnsResponse = {
  formName: "Visita a cliente", prefix: "VIS", columns: [], versions: [2],
  searchLabels: [], activeVersionNumber: 2, approvals: true, unresolvedActionCount: 1,
};

function serveQueue(canRead: boolean) {
  const list = tasks.map((task) => ({ ...task, respondent: canRead ? task.respondent : null }));
  server.use(
    http.get(`${base}/pending`, () => HttpResponse.json(paged([{ id: formId, name: "Visita a cliente", pending: list.length }]))),
    http.get(`${root}/approvals`, () => HttpResponse.json(paged(list))),
    http.get(`${root}/approvals/:taskId`, ({ params }) => {
      const task = list.find(({ taskId }) => taskId === params.taskId);
      return task ? HttpResponse.json({ ...task, formName: "Visita a cliente", reasonRequired: true, version: 2 } satisfies FormApprovalDetail)
        : new HttpResponse(null, { status: 404 });
    }),
    http.get(`${root}/approvals/:taskId/continuation`, ({ request, params }) => {
      const index = list.findIndex(({ taskId }) => taskId === params.taskId);
      const step = new URL(request.url).searchParams.get("direction") === "next" ? 1 : -1;
      const next = list[index + step];
      return HttpResponse.json({ items: next ? [next] : [], position: index + 1, total: list.length });
    }),
  );
}

it("decide con el permiso de la tarea sin leer valores, y el conflicto exige volver a confirmar con la versión fresca", async () => {
  serveQueue(false);
  let version = 2;
  const decisions: FormApprovalDecisionRequest[] = [];
  const keys: (string | null)[] = [];
  server.use(
    http.get(`${root}/approvals/task-1`, () => HttpResponse.json({
      ...tasks[0], respondent: null, formName: "Visita a cliente", reasonRequired: true, version,
    } satisfies FormApprovalDetail)),
    http.post(`${root}/records/record-1/decision`, async ({ request }) => {
      decisions.push(await request.json() as FormApprovalDecisionRequest);
      keys.push(request.headers.get("Idempotency-Key"));
      if (decisions.length > 1) return HttpResponse.json({ version: 4, state: "Approved" });
      version = 3;
      return HttpResponse.json({ code: "Concurrency.Conflict", status: 409 }, { status: 409 });
    }),
  );
  const { user } = mountForms(formsMember(["formapprovals.decide"], ["forms"]), `${planilla}?vista=por-aprobar&respuesta=task-1`);
  const panel = await screen.findByRole("dialog", { name: /VIS-000130/u });
  await user.click(await within(panel).findByRole("button", { name: "Aprobar" }));
  const confirmation = () => screen.findByRole("dialog", { name: "¿Aprobar VIS-000130?" });
  const first = await confirmation();
  expect(within(first).getByRole("button", { name: "Cancelar" })).toHaveFocus();
  expect(within(first).queryByText("Paula Méndez")).not.toBeInTheDocument();
  await user.click(within(first).getByRole("button", { name: "Aprobar" }));
  await waitFor(() => expect(first).not.toBeInTheDocument());
  expect(decisions).toEqual([{ decision: "Approve", version: 2 }]);
  await user.click(await within(panel).findByRole("button", { name: "Aprobar" }));
  await user.click(within(await confirmation()).getByRole("button", { name: "Aprobar" }));
  await waitFor(() => expect(decisions).toEqual([{ decision: "Approve", version: 2 }, { decision: "Approve", version: 3 }]));
  expect(keys[0]).toBeTruthy();
  expect(keys[1]).toBeTruthy();
  expect(keys[1]).not.toBe(keys[0]);
});

it("las migas de la cola terminan en el nombre del formulario", async () => {
  serveQueue(false);
  mountForms(formsMember(["formapprovals.decide"], ["forms"]), `${planilla}?vista=por-aprobar&respuesta=task-1`);
  await waitFor(() => expect(within(screen.getByRole("navigation", { name: "Migas de pan" })).getByText("Visita a cliente")).toHaveAttribute("aria-current", "page"));
});

it("en el teléfono, la banda guarda su lugar mientras carga la cola y se va si no se pudo leer", async () => {
  const restore = asPhone();
  try {
    serveQueue(false);
    let fail = () => {};
    const held = new Promise<void>((resolve) => { fail = resolve; });
    server.use(http.get(`${root}/approvals`, async () => {
      await held;
      return HttpResponse.json({ code: "General.Unexpected", status: 500 }, { status: 500 });
    }));
    mountForms(formsMember(["formapprovals.decide"], ["forms"]), `${planilla}?vista=por-aprobar`);
    await screen.findByRole("heading", { level: 1 });
    const cover = () => document.querySelector("[data-slot=page-cover]");
    expect(cover()).toHaveTextContent(/^$/u);
    fail();
    expect(await screen.findByText("No pudimos cargar las respuestas.")).toBeInTheDocument();
    expect(cover()).toBeNull();
  } finally {
    restore();
  }
});

it("rechaza sólo después de completar el motivo cuando la tarea lo exige", async () => {
  serveQueue(false);
  const sent: FormApprovalDecisionRequest[] = [];
  server.use(http.post(`${root}/records/record-1/decision`, async ({ request }) => {
    sent.push(await request.json() as FormApprovalDecisionRequest);
    return HttpResponse.json({ version: 3, state: "Rejected" });
  }));
  const { user } = mountForms(formsMember(["formapprovals.decide"], ["forms"]), `${planilla}?vista=por-aprobar&respuesta=task-1`);
  const panel = await screen.findByRole("dialog", { name: /VIS-000130/u });
  await user.click(await within(panel).findByRole("button", { name: "Rechazar" }));
  const dialog = within(await screen.findByRole("dialog", { name: "Rechazar VIS-000130" }));
  const reason = dialog.getByRole("textbox", { name: /Motivo/u });
  await user.click(dialog.getByRole("button", { name: "Rechazar" }));
  expect(dialog.getByText("Escribí el motivo.")).toBeVisible();
  expect(reason).toHaveFocus();
  expect(sent).toEqual([]);
  await user.type(reason, "Falta la foto del frente.");
  await user.click(dialog.getByRole("button", { name: "Rechazar" }));
  await waitFor(() => expect(sent).toEqual([{ decision: "Reject", reason: "Falta la foto del frente.", version: 2 }]));
});

it("si pierde el permiso al decidir, cierra la confirmación y vuelve a leer los permisos y las tareas", async () => {
  serveQueue(false);
  let revoked = false;
  let lists = 0;
  let details = 0;
  let sessions = 0;
  const anonymousTasks = tasks.map((task) => ({ ...task, respondent: null }));
  server.use(
    http.get(`${root}/approvals`, () => {
      lists++;
      return revoked ? new HttpResponse(null, { status: 403 }) : HttpResponse.json(paged(anonymousTasks));
    }),
    http.get(`${root}/approvals/task-1`, () => {
      details++;
      return revoked ? new HttpResponse(null, { status: 403 })
        : HttpResponse.json({ ...anonymousTasks[0], formName: "Visita a cliente", reasonRequired: true, version: 2 } satisfies FormApprovalDetail);
    }),
    http.post(`${root}/records/record-1/decision`, () => {
      revoked = true;
      return HttpResponse.json({ status: 403, code: "Authorization.Forbidden" }, { status: 403 });
    }),
  );
  const me = formsMember(["formapprovals.decide"], ["forms"]);
  const { user } = mountForms(me, `${planilla}?vista=por-aprobar&respuesta=task-1`);
  const panel = await screen.findByRole("dialog", { name: /VIS-000130/u }, { timeout: 10_000 });
  await user.click(await within(panel).findByRole("button", { name: "Aprobar" }));
  const dialog = await screen.findByRole("dialog", { name: "¿Aprobar VIS-000130?" });
  await waitFor(() => expect(lists).toBeGreaterThan(0));
  const initial = { lists, details };
  server.use(http.get("/api/me", () => {
    sessions++;
    return HttpResponse.json(me);
  }));
  await user.click(within(dialog).getByRole("button", { name: "Aprobar" }));
  await waitFor(() => expect(dialog).not.toBeInTheDocument());
  expect(sessions).toBe(1);
  expect(lists).toBeGreaterThan(initial.lists);
  expect(details).toBeGreaterThan(initial.details);
  expect(screen.queryByRole("button", { name: "Aprobar" })).not.toBeInTheDocument();
  expect(await screen.findByText(permissionLost)).toBeVisible();
});

const permissionLost = "Ya no tenés permiso para aprobar o rechazar respuestas. La decisión no se guardó.";

it("si otra lectura trae la pérdida del permiso con el diálogo abierto, la pantalla cambia y lo explica una sola vez", async () => {
  serveQueue(false);
  server.use(
    http.get(`${root}/own-records/columns`, () => HttpResponse.json(columns)),
    http.post(`${root}/own-records/facets`, () => HttpResponse.json({ dimensions: [], total: 0 })),
    http.post(`${root}/own-records/search`, () => HttpResponse.json(paged([]))),
  );
  const { user, client } = mountForms(formsMember(["formapprovals.decide", "formrecords.create"], ["forms"]),
    `${planilla}?vista=por-aprobar&respuesta=task-1`);
  const panel = await screen.findByRole("dialog", { name: /VIS-000130/u });
  await user.click(await within(panel).findByRole("button", { name: "Aprobar" }));
  await screen.findByRole("dialog", { name: "¿Aprobar VIS-000130?" });
  act(() => { client.setQueryData(currentUserQueryKey, formsMember(["formrecords.create"], ["forms"])); });
  expect(await screen.findByText(permissionLost)).toBeVisible();
  expect(screen.getAllByText(permissionLost)).toHaveLength(1);
  expect(screen.queryByRole("dialog", { name: "¿Aprobar VIS-000130?" })).not.toBeInTheDocument();
});

const alreadyDecided = "Esta respuesta ya se resolvió.";
const decisionLate = `${alreadyDecided} Tu decisión no se guardó.`;

it("si alguien decidió primero, lo dice y vuelve a la cola sin dar la respuesta por perdida", async () => {
  serveQueue(false);
  let decided = false;
  server.use(
    http.get(`${root}/approvals/task-1`, () => decided ? HttpResponse.json({ status: 404, code: "Forms.Approval.NotFound" }, { status: 404 })
      : HttpResponse.json({ ...tasks[0], respondent: null, formName: "Visita a cliente", reasonRequired: true, version: 2 } satisfies FormApprovalDetail)),
    http.post(`${root}/records/record-1/decision`, () => {
      decided = true;
      return HttpResponse.json({ code: "Forms.Approval.AlreadyDecided", status: 409 }, { status: 409 });
    }),
  );
  const { user, router } = mountForms(formsMember(["formapprovals.decide"], ["forms"]), `${planilla}?vista=por-aprobar&respuesta=task-1`);
  const panel = await screen.findByRole("dialog", { name: /VIS-000130/u });
  await user.click(await within(panel).findByRole("button", { name: "Aprobar" }));
  await user.click(within(await screen.findByRole("dialog", { name: "¿Aprobar VIS-000130?" })).getByRole("button", { name: "Aprobar" }));
  expect(await screen.findByText(decisionLate)).toBeVisible();
  await waitFor(() => expect(router.state.location.search).toBe("?vista=por-aprobar"));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(screen.queryByText("No encontramos esta respuesta.")).not.toBeInTheDocument();
});

it("una tarea que se cerró mientras se miraba dice que ya se resolvió, y un enlace viejo, que ya no está por aprobar", async () => {
  serveQueue(false);
  const { client, router } = mountForms(formsMember(["formapprovals.decide"], ["forms"]), `${planilla}?vista=por-aprobar&respuesta=task-1`);
  await screen.findByRole("dialog", { name: /VIS-000130/u });
  server.use(http.get(`${root}/approvals/:taskId`, () => HttpResponse.json({ status: 404, code: "Forms.Approval.NotFound" }, { status: 404 })));
  await act(() => client.invalidateQueries());
  expect(await screen.findByText(alreadyDecided)).toBeVisible();
  await act(() => router.navigate(`${planilla}?vista=por-aprobar&respuesta=vieja`));
  expect(await screen.findByText("Esta respuesta ya no está por aprobar.")).toBeVisible();
});

/** La cola con respuestas que se pueden leer, corregir y decidir, también en su pantalla completa. */
function serveReadableQueue() {
  serveQueue(true);
  server.use(
    http.get(`${root}/records/columns`, () => HttpResponse.json(columns)),
    http.post(`${root}/records/facets`, () => HttpResponse.json({ dimensions: [], total: 2 })),
    ...tasks.flatMap(({ taskId, recordId, displayNumber, submittedAtUtc }) => [
      http.get(`${root}/records/${recordId}`, () => HttpResponse.json({
        id: recordId, displayNumber, submittedAtUtc, respondent: { kind: "Member" }, canCorrect: true, version: 2,
        formName: "Visita a cliente", versionNumber: 2, state: "PendingApproval", channel: "web", questions: [], titles: [], companies: [], values: {},
      } satisfies FormRecordDetailResponse)),
      http.post(`${root}/records/${recordId}/navigation`, () => HttpResponse.json({ previousId: null, nextId: null, position: 1, total: 1 })),
      http.get(`${root}/records/${recordId}/workflow`, () => HttpResponse.json({ activity: [], approval: { taskId, state: "Open",
        roleName: "Supervisión", canDecide: true, reasonRequired: true, requestedAtUtc: submittedAtUtc } } satisfies FormRecordWorkflow)),
      http.get(`${root}/records/${recordId}/correction`, () => HttpResponse.json({ versionId: "v2", versionNumber: 2, version: 2, name: "Visita a cliente",
        submitLabel: "Enviar", maxFileBytes: 1, questions: [], titles: [], answers: {}, rows: [], files: [] })),
    ]),
  );
}
const corrector = formsMember(["formapprovals.decide", "formrecords.read", "formrecords.correct"], ["forms"]);
const failWith = (status: number, code = "General.Unexpected") => () => HttpResponse.json({ status, code }, { status });
/** El aviso de las consultas llega a la pantalla en el turno siguiente. */
const settle = (run: () => unknown) => act(async () => { await run(); await new Promise((resolve) => setTimeout(resolve, 20)); });

it.each([
  [404, "Forms.Approval.NotFound", alreadyDecided],
  [403, "Forms.Approval.RoleRequired", "No pudimos cargar la respuesta."],
  [503, "General.Unexpected", null],
  [429, "Security.RateLimit.Exceeded", null],
] as const)("corregir desde la cola conserva lo escrito aunque releer la tarea dé %s", async (status, code, afterwards) => {
  serveReadableQueue();
  const { user, client } = mountForms(corrector, `${planilla}?vista=por-aprobar&respuesta=task-1`);
  await user.click(await screen.findByRole("button", { name: "Corregir" }));
  await user.type(await screen.findByRole("textbox", { name: "Motivo de la corrección" }), "Dato revisado");
  server.use(http.get(`${root}/approvals/:taskId`, failWith(status, code)));
  await settle(() => client.invalidateQueries({ queryKey: formApprovalsQueryRoot }));
  expect(screen.getByRole("textbox", { name: "Motivo de la corrección" })).toHaveValue("Dato revisado");
  await user.click(screen.getByRole("button", { name: "Cancelar" }));
  await user.click(within(await screen.findByRole("dialog", { name: "¿Descartar la corrección?" })).getByRole("button", { name: "Descartar" }));
  // Lo definitivo se dice al terminar; una falla del momento deja la tarea a la vista, con el aviso al lado de las flechas.
  if (afterwards) expect(await screen.findByText(afterwards)).toBeVisible();
  else {
    expect(await screen.findByRole("button", { name: "Aprobar" })).toBeVisible();
    const notice = screen.getByRole("alert");
    expect(notice).toHaveTextContent("No pudimos cargar la anterior y la siguiente.");
    // Al lado de los botones aplastaba el número.
    expect(notice.closest("header")).toBeNull();
  }
});

it.each([
  ["en la cola", `${planilla}?vista=por-aprobar&respuesta=task-1`],
  ["en la pantalla completa de la cola", `${planilla}/record-1/completa?vista=por-aprobar&respuesta=task-1`],
  ["en la pantalla completa desde la planilla", `${planilla}/record-1/completa`],
])("%s, el motivo de un rechazo sigue aunque releer falle o la tarea ya no esté, y qué pasó lo dice el envío", async (_, path) => {
  serveReadableQueue();
  const sent: FormApprovalDecisionRequest[] = [];
  server.use(http.post(`${root}/records/record-1/decision`, async ({ request }) => {
    sent.push(await request.json() as FormApprovalDecisionRequest);
    return HttpResponse.json({ code: "Forms.Approval.AlreadyDecided", status: 409 }, { status: 409 });
  }));
  const { user, client } = mountForms(corrector, path);
  await user.click(await screen.findByRole("button", { name: "Rechazar" }));
  const dialog = within(await screen.findByRole("dialog", { name: "Rechazar VIS-000130" }));
  await user.type(dialog.getByRole("textbox", { name: /Motivo/u }), "Falta la foto.");
  server.use(http.get(`${root}/approvals/:taskId`, failWith(503)), http.get(`${root}/records/record-1/workflow`, failWith(503)));
  await settle(() => client.invalidateQueries());
  server.use(http.get(`${root}/approvals/:taskId`, failWith(404, "Forms.Approval.NotFound")),
    http.get(`${root}/records/record-1/workflow`, () => HttpResponse.json({ activity: [], approval: { taskId: "task-1", state: "Approved",
      roleName: "Supervisión", canDecide: false, reasonRequired: true, requestedAtUtc: tasks[0].submittedAtUtc } } satisfies FormRecordWorkflow)));
  await settle(() => client.invalidateQueries());
  expect(dialog.getByRole("textbox", { name: /Motivo/u })).toHaveValue("Falta la foto.");
  await user.click(dialog.getByRole("button", { name: "Rechazar" }));
  expect(await screen.findByText(decisionLate)).toBeVisible();
  expect(sent).toEqual([{ decision: "Reject", reason: "Falta la foto.", version: 2 }]);
  await waitFor(() => expect(screen.queryByRole("button", { name: "Rechazar" })).not.toBeInTheDocument());
});

it.each([["sin cambios", null], ["con cambios", "Dato revisado"]])("con una corrección abierta %s, elegir otra respuesta de la cola la muestra", async (_, reason) => {
  serveReadableQueue();
  const { user } = mountForms(corrector, `${planilla}?vista=por-aprobar&respuesta=task-1`);
  await user.click(await screen.findByRole("button", { name: "Corregir" }));
  const box = await screen.findByRole("textbox", { name: "Motivo de la corrección" });
  if (reason) await user.type(box, reason);
  await user.click(screen.getByRole("button", { name: "VIS-000131" }));
  if (reason) await user.click(within(await screen.findByRole("dialog", { name: "¿Descartar la corrección?" })).getByRole("button", { name: "Descartar" }));
  expect(await screen.findByRole("dialog", { name: "Respuesta VIS-000131" })).toBeVisible();
  expect(screen.queryByRole("textbox", { name: "Motivo de la corrección" })).not.toBeInTheDocument();
});

it("en la pantalla completa, la confirmación abierta no pasa a otra respuesta", async () => {
  serveReadableQueue();
  const { user, router } = mountForms(corrector, `${planilla}/record-1/completa?vista=por-aprobar&respuesta=task-1`);
  await user.click(await screen.findByRole("button", { name: "Aprobar" }));
  expect(await screen.findByRole("dialog", { name: "¿Aprobar VIS-000130?" })).toBeVisible();
  await act(() => router.navigate(`${planilla}/record-2/completa?vista=por-aprobar&respuesta=task-2`));
  expect(await screen.findByRole("heading", { level: 1, name: /VIS-000131/u })).toBeInTheDocument();
  await waitFor(() => expect(screen.queryByRole("dialog", { name: "¿Aprobar VIS-000130?" })).not.toBeInTheDocument());
});

it("el permiso perdido se avisa una sola vez: descartar después de leerlo no lo repite", async () => {
  serveReadableQueue();
  server.use(http.post(`${root}/records/record-1/corrections`, failWith(403, "Http.Forbidden")));
  const { user, client } = mountForms(corrector, `${planilla}/record-1/completa`);
  await user.click(await screen.findByRole("button", { name: "Corregir" }));
  await user.type(await screen.findByRole("textbox", { name: "Motivo de la corrección" }), "Dato revisado");
  await user.click(screen.getByRole("button", { name: "Guardar corrección" }));
  const lost = "Ya no tenés permiso para corregir respuestas. La corrección no se guardó.";
  expect(await screen.findByText(lost)).toBeVisible();
  // Volver a la ventana relee la cuenta, que ya no trae el permiso.
  const without = formsMember(["formapprovals.decide", "formrecords.read"], ["forms"]);
  server.use(http.get("/api/me", () => HttpResponse.json(without)));
  await settle(() => client.setQueryData(currentUserQueryKey, without));
  expect(screen.getAllByText(lost)).toHaveLength(1);
  await user.click(screen.getByRole("button", { name: "Cancelar" }));
  await user.click(within(await screen.findByRole("dialog", { name: "¿Descartar la corrección?" })).getByRole("button", { name: "Descartar" }));
  await settle(() => undefined);
  expect(screen.queryByRole("textbox", { name: "Motivo de la corrección" })).not.toBeInTheDocument();
  expect(screen.queryByText(lost)).not.toBeInTheDocument();
});

it("sin conexión, «Ver lo nuevo» lo dice y no suelta lo escrito", async () => {
  serveReadableQueue();
  server.use(http.post(`${root}/records/record-1/corrections`, failWith(409, "General.ConcurrencyConflict")));
  const { user, client } = mountForms(corrector, `${planilla}/record-1/completa`);
  await user.click(await screen.findByRole("button", { name: "Corregir" }));
  await user.type(await screen.findByRole("textbox", { name: "Motivo de la corrección" }), "Dato revisado");
  await user.click(screen.getByRole("button", { name: "Guardar corrección" }));
  await user.click(await screen.findByRole("button", { name: "Ver lo nuevo" }));
  try {
    server.use(http.get(`${root}/records/record-1`, () => HttpResponse.error(), { once: true }));
    // Al volver a la ventana sin conexión, la ficha queda con una lectura en pausa.
    await settle(() => { onlineManager.setOnline(false); void client.invalidateQueries(); });
    await user.click(within(await screen.findByRole("dialog", { name: "¿Descartar la corrección?" })).getByRole("button", { name: "Descartar" }));
    expect(await screen.findByText(/No pudimos conectarnos/u)).toBeVisible();
    expect(screen.queryByRole("dialog", { name: "¿Descartar la corrección?" })).not.toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Motivo de la corrección" })).toHaveValue("Dato revisado");
  } finally {
    onlineManager.setOnline(true);
  }
});

it("«Ver lo nuevo» desde la cola abre la corrección que reemplazó a la respuesta, sin mostrar antes la reemplazada", async () => {
  serveReadableQueue();
  const current = { id: "record-9", displayNumber: "VIS-000130", submittedAtUtc: tasks[0].submittedAtUtc, respondent: { kind: "Member" }, canCorrect: true, version: 9,
    formName: "Visita a cliente", versionNumber: 2, state: "Received", corrected: true, correctedBy: { name: "Lucía Gil", atUtc: "2026-12-11T20:05:00Z" },
    channel: "web", questions: [], titles: [], companies: [], values: {} } satisfies FormRecordDetailResponse;
  server.use(
    http.post(`${root}/records/record-1/corrections`, () => {
      server.use(http.get(`${root}/records/record-1`, () => HttpResponse.json({ ...current, id: "record-1", state: "Superseded", supersededBy: "record-2", canCorrect: false })));
      return HttpResponse.json({ status: 409, code: "Forms.Record.Superseded" }, { status: 409 });
    }),
    http.get(`${root}/records/record-1/history`, () => HttpResponse.json({ items: [{ id: "record-9", superseded: false }, { id: "record-2", superseded: true }] })),
    http.get(`${root}/records/record-9`, () => HttpResponse.json(current)),
    http.get(`${root}/records/record-9/workflow`, () => HttpResponse.json({ activity: [] })),
    http.post(`${root}/records/record-9/navigation`, () => HttpResponse.json({ previousId: null, nextId: null, position: 1, total: 1 })),
    http.post(`${root}/records/search`, () => HttpResponse.json(paged([]))),
  );
  const { user, router } = mountForms(corrector, `${planilla}?vista=por-aprobar&respuesta=task-1`);
  await user.click(await screen.findByRole("button", { name: "Corregir" }));
  await user.type(await screen.findByRole("textbox", { name: "Motivo de la corrección" }), "Dato revisado");
  await user.click(screen.getByRole("button", { name: "Guardar corrección" }));
  await user.click(await screen.findByRole("button", { name: "Ver lo nuevo" }));
  const shown: string[] = [];
  const observer = new MutationObserver(() => { if (/Reemplazada|ya no se puede corregir/u.test(document.body.textContent ?? "")) shown.push("reemplazada"); });
  observer.observe(document.body, { childList: true, subtree: true });
  await user.click(within(await screen.findByRole("dialog", { name: "¿Descartar la corrección?" })).getByRole("button", { name: "Descartar" }));
  expect(await screen.findByText(/^La corrigió Lucía Gil/u)).toBeVisible();
  observer.disconnect();
  expect(router.state.location.search).toBe("?vista=todas&respuesta=record-9");
  expect(shown).toEqual([]);
});

it("si se corta la conexión después de aprobar, la confirmación sigue y al repetirla dice que quedó aprobada", async () => {
  serveReadableQueue();
  const keys: (string | null)[] = [];
  server.use(
    http.post(`${root}/records/record-1/decision`, ({ request }) => {
      keys.push(request.headers.get("Idempotency-Key"));
      return keys.length === 1 ? HttpResponse.error() : HttpResponse.json({ version: 3, state: "Approved" });
    }),
    http.get(`${root}/approvals/:taskId`, ({ params }) => keys.length > 0 ? failWith(404, "Forms.Approval.NotFound")()
      : HttpResponse.json({ ...tasks.find(({ taskId }) => taskId === params.taskId), formName: "Visita a cliente", reasonRequired: true, version: 2 })),
  );
  const { user, router } = mountForms(corrector, `${planilla}?vista=por-aprobar&respuesta=task-1`);
  await user.click(await screen.findByRole("button", { name: "Aprobar" }));
  const dialog = within(await screen.findByRole("dialog", { name: "¿Aprobar VIS-000130?" }));
  await user.click(dialog.getByRole("button", { name: "Aprobar" }));
  expect(await dialog.findByText("No pudimos conectarnos. Revisá tu conexión.")).toBeVisible();
  await settle(() => { onlineManager.setOnline(false); onlineManager.setOnline(true); });
  expect(screen.queryByText(alreadyDecided)).not.toBeInTheDocument();
  await user.click(dialog.getByRole("button", { name: "Aprobar" }));
  expect(await screen.findByText("Aprobada")).toBeVisible();
  expect(keys[1]).toBe(keys[0]);
  await waitFor(() => expect(router.state.location.search).toBe("?vista=por-aprobar"));
});

function serveFullRecord(workflow: FormRecordWorkflow) {
  server.use(
    http.get(`${root}/records/columns`, () => HttpResponse.json(columns)),
    http.get(`${root}/records/record-1`, () => HttpResponse.json({
      id: "record-1", displayNumber: "VIS-000130", submittedAtUtc: tasks[0].submittedAtUtc, respondent: { kind: "Member" },
      formName: "Visita a cliente", versionNumber: 2, state: "PendingApproval", channel: "web", questions: [], titles: [], companies: [], values: {},
    } satisfies FormRecordDetailResponse)),
    http.post(`${root}/records/record-1/navigation`, () => HttpResponse.json({ previousId: null, nextId: null, position: 1, total: 1 })),
    http.get(`${root}/records/record-1/workflow`, () => HttpResponse.json(workflow)),
  );
}

it("fuera de la cola el permiso solo no abre la tarea de otro rol", async () => {
  const accessed: string[] = [];
  serveFullRecord({ activity: [], approval: { taskId: "task-1", state: "Open", roleName: "Supervisión", canDecide: false,
    reasonRequired: true, requestedAtUtc: tasks[0].submittedAtUtc } });
  server.use(http.get(`${root}/approvals/:taskId`, ({ params }) => {
    accessed.push(String(params.taskId));
    return new HttpResponse(null, { status: 403 });
  }));
  mountForms(formsMember(["formapprovals.decide", "formrecords.read"], ["forms"]), `${planilla}/record-1/completa`);
  expect(await screen.findByText("Supervisión")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Aprobar" })).not.toBeInTheDocument();
  expect(accessed).toEqual([]);
});

it("un 403 al leer la actividad retira el detalle y su caché privada", async () => {
  serveFullRecord({ activity: [] });
  server.use(http.get(`${root}/records/record-1/workflow`, () => HttpResponse.json({
    status: 403, code: "Authorization.Forbidden", detail: "No tenés permiso.",
  }, { status: 403 })));
  const { client } = mountForms(formsMember(["formrecords.read"], ["forms"]), `${planilla}/record-1/completa`);
  expect(await screen.findByText("No tenés permiso.")).toBeVisible();
  expect(screen.queryByRole("region", { name: "Actividad" })).not.toBeInTheDocument();
  await waitFor(() => expect(client.getQueryCache().findAll({ queryKey: formRecordsByFormQueryRoot(formId) })).toEqual([]));
});

it("para un correo sin confirmar pide decidir antes de reintentar sólo esa dirección", async () => {
  const requests: { version: number }[] = [];
  const id = "correo-1";
  serveFullRecord({ ruleRevision: 2, activity: [{ moment: "Approved", kind: "Action", atUtc: tasks[0].submittedAtUtc,
    executionId: "ejecucion-1", actionKind: "SendEmail", canRetry: false,
    recipients: [{ id, executionId: "ejecucion-1", kind: "Address", channel: "Email", address: "guardia@example.test",
      state: "Unconfirmed", canRetry: true, version: 8 }],
  }] });
  server.use(http.post(`${root}/records/record-1/executions/ejecucion-1/recipients/${id}/retry`, async ({ request }) => {
    requests.push(await request.json() as { version: number });
    return HttpResponse.json({ version: 9 });
  }));
  const { user } = mountForms(formsMember(["formrecords.read", "formrules.manage"], ["forms"]), `${planilla}/record-1/completa`);
  (await screen.findByRole("button", { name: "Acciones de guardia@example.test" })).focus();
  await user.keyboard("{Enter}");
  await user.click(await screen.findByRole("menuitem", { name: "Reintentar" }));
  expect(await screen.findByText("Puede que ya le haya llegado. ¿Mandarlo otra vez?")).toBeVisible();
  expect(requests).toEqual([]);
  await user.click(within(await screen.findByRole("dialog", { name: "Reintentar el correo" })).getByRole("button", { name: "Reintentar" }));
  await waitFor(() => expect(requests).toEqual([{ version: 8 }]));
});

it("explica por qué el aviso dejó de aplicar, con el nombre del rol cuando está disponible", async () => {
  const notApplicable = { kind: "Member", channel: "WhatsApp", state: "NotApplicable", failureCode: "NoLongerInRole", canRetry: true, version: 3 } as const;
  serveFullRecord({ activity: [
    { moment: "Approved", kind: "Action", atUtc: tasks[0].submittedAtUtc, executionId: "exec-1", actionKind: "NotifyRole", roleName: "Supervisión", canRetry: false,
      recipients: [{ ...notApplicable, id: "rec-1", executionId: "exec-1", name: "Ana Gómez" }] },
    { moment: "Approved", kind: "Action", atUtc: tasks[0].submittedAtUtc, executionId: "exec-2", actionKind: "NotifyRole", canRetry: false,
      recipients: [{ ...notApplicable, id: "rec-2", executionId: "exec-2", name: "Martín Paz" }] },
  ] });
  mountForms(formsMember(["formrecords.read", "formrules.manage"], ["forms"]), `${planilla}/record-1/completa`);
  const named = await screen.findByRole("row", { name: /Ana Gómez/u });
  const unnamed = screen.getByRole("row", { name: /Martín Paz/u });
  expect(within(named).getByRole("button", { name: "Más información sobre No aplica" })).toHaveAccessibleDescription("Ya no tiene el rol Supervisión.");
  expect(within(unnamed).getByRole("button", { name: "Más información sobre No aplica" })).toHaveAccessibleDescription("Ya no tiene el rol.");
  expect(within(named).queryByRole("button", { name: "Acciones de Ana Gómez" })).not.toBeInTheDocument();
  expect(within(unnamed).queryByRole("button", { name: "Acciones de Martín Paz" })).not.toBeInTheDocument();
});

it("carga el historial de entrega por cursor y conserva las filas anteriores ante una falla", async () => {
  const retryAt = "2026-12-11T20:05:00Z";
  const reviewAt = "2026-12-11T20:02:00Z";
  const executionId = "exec-notice";
  const activity: FormRecordWorkflow["activity"] = [{ moment: "Approved", kind: "Action", atUtc: tasks[0].submittedAtUtc, executionId,
    actionKind: "NotifyRole", canRetry: false, lastRequest: { kind: "RetryRecipient", by: "Ana Gómez", atUtc: retryAt },
    recipients: [
      { id: "rec-1", executionId, kind: "Member", channel: "WhatsApp", name: "Tomás Acosta", state: "Sent", canRetry: false, version: 4,
        review: { by: "Lucía Fernández", atUtc: reviewAt } },
      { id: "rec-2", executionId, kind: "Member", channel: "WhatsApp", name: "Martín Paz", state: "Sent", canRetry: false, version: 2,
        review: { by: "Revisión anterior", atUtc: "2026-12-11T19:45:00Z" } },
    ] }];
  const newest = { id: "retry-2", kind: "RetryRecipient", moment: "Approved", executionId, recipientId: "rec-1", by: "Ana Gómez", atUtc: retryAt };
  const older = { id: "retry-1", kind: "Retry", moment: "Approved", executionId, by: "Miguel Ruiz", atUtc: "2026-12-11T19:40:00Z" };
  const review = { id: "reviewed", kind: "Review", moment: "Approved", executionId, recipientId: "rec-1", by: "Lucía Fernández", atUtc: reviewAt };
  serveFullRecord({ activity });
  const cursors: (string | null)[] = [];
  let failed = false;
  server.use(http.get(`${root}/records/record-1/workflow`, ({ request }) => {
    const cursor = new URL(request.url).searchParams.get("deliveryAfter");
    cursors.push(cursor);
    if (!cursor) return HttpResponse.json({ activity, deliveryHistory: { items: [newest, review], nextCursor: "cursor/+a=", hasMore: true } });
    if (!failed) { failed = true; return new HttpResponse(null, { status: 500 }); }
    return HttpResponse.json({ activity, deliveryHistory: { items: [review, older], hasMore: false } });
  }));
  const { user } = mountForms(formsMember(["formrecords.read"], ["forms"]), `${planilla}/record-1/completa`);
  const panel = within(await screen.findByRole("region", { name: "Actividad" }));
  expect(await panel.findByText(/^Ana Gómez pidió reintentar/u)).toBeVisible();
  expect(panel.getAllByText(/^Ana Gómez pidió reintentar/u)).toHaveLength(1);
  expect(panel.getAllByText(/^Lo revisó Lucía Fernández/u)).toHaveLength(1);
  expect(panel.getByText(/^Lo revisó Revisión anterior/u)).toBeVisible();
  await user.click(panel.getByRole("button", { name: "Cargar más" }));
  expect(panel.getByText(/^Ana Gómez pidió reintentar/u)).toBeVisible();
  await user.click(await panel.findByRole("button", { name: "Reintentar" }));
  expect(await panel.findByText(/^Miguel Ruiz pidió reintentar/u)).toBeVisible();
  expect(panel.getAllByText(/^Lo revisó Lucía Fernández/u)).toHaveLength(1);
  expect(panel.getByText(/^Lo revisó Revisión anterior/u)).toBeVisible();
  expect(panel.queryByRole("button", { name: "Cargar más" })).not.toBeInTheDocument();
  expect(cursors).toEqual([null, "cursor/+a=", "cursor/+a="]);
});

it("una revocación al cargar otra tanda retira también el historial ya leído", async () => {
  serveFullRecord({ activity: [] });
  server.use(http.get(`${root}/records/record-1/workflow`, ({ request }) => {
    if (new URL(request.url).searchParams.has("deliveryAfter")) return HttpResponse.json({
      status: 403, code: "Authorization.Forbidden", detail: "No tenés permiso.",
    }, { status: 403 });
    return HttpResponse.json({ activity: [], deliveryHistory: { hasMore: true, nextCursor: "otra-tanda", items: [
      { id: "reviewed", kind: "Review", moment: "Received", executionId: "exec-1", by: "Lucía Fernández", atUtc: tasks[0].submittedAtUtc },
    ] } });
  }));
  const { user, client } = mountForms(formsMember(["formrecords.read"], ["forms"]), `${planilla}/record-1/completa`);
  expect(await screen.findByText(/^Lo revisó Lucía Fernández/u)).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Cargar más" }));
  expect(await screen.findByText("No tenés permiso.")).toBeVisible();
  expect(screen.queryByText(/^Lo revisó Lucía Fernández/u)).not.toBeInTheDocument();
  await waitFor(() => expect(client.getQueryCache().findAll({ queryKey: formRecordsByFormQueryRoot(formId) })).toEqual([]));
});

it("quien solo decide usa la cola y recorre las tareas sin abrir la respuesta", async () => {
  serveQueue(false);
  const { container, user, router } = mountForms(formsMember(["formapprovals.decide"], ["forms"]), "/org/formularios");
  expect(await screen.findByRole("link", { name: "Visita a cliente" })).toHaveAttribute("href", `${planilla}?vista=por-aprobar`);
  expect(screen.queryByRole("columnheader", { name: "Última respuesta" })).not.toBeInTheDocument();
  await user.click(screen.getByRole("link", { name: "Visita a cliente" }));
  expect(await screen.findByRole("columnheader", { name: "Rol" })).toBeVisible();
  expect(screen.queryByRole("columnheader", { name: "Cargó" })).not.toBeInTheDocument();
  expect(screen.queryByRole("columnheader", { name: "Es cliente" })).not.toBeInTheDocument();
  (await screen.findByRole("button", { name: "Acciones de VIS-000130" })).focus();
  await user.keyboard("{Enter}");
  await user.click(await screen.findByRole("menuitem", { name: "Revisar" }));
  const first = await screen.findByRole("dialog", { name: /VIS-000130/u });
  expect(await within(first).findByText("1 de 2 por aprobar")).toBeVisible();
  expect(within(first).queryByRole("link", { name: "Abrir en pantalla completa" })).not.toBeInTheDocument();
  expect(router.state.location.search).toBe("?vista=por-aprobar&respuesta=task-1");
  await waitFor(() => expect(within(first).getByRole("button", { name: "Respuesta siguiente" })).not.toHaveAttribute("aria-disabled"));
  first.focus();
  await user.keyboard("{ArrowDown}");
  const second = await screen.findByRole("dialog", { name: /VIS-000131/u });
  expect(await within(second).findByText("2 de 2 por aprobar")).toBeVisible();
  expect(router.state.location.search).toBe("?vista=por-aprobar&respuesta=task-2");
  expect(await axe(container)).toHaveNoViolations();
});

it("abre por defecto la cola con trabajo y envía Por resolver a la planilla y al Excel", async () => {
  serveQueue(true);
  const requests: SearchFormRecordsRequest[] = [];
  server.use(
    http.get(`${root}/records/columns`, () => HttpResponse.json(columns)),
    http.post(`${root}/records/facets`, () => HttpResponse.json({ dimensions: [], total: 2 })),
    http.post(`${root}/records/search`, async ({ request }) => {
      const body = await request.json() as SearchFormRecordsRequest;
      requests.push(body);
      return HttpResponse.json(paged([{ id: "record-1", displayNumber: "VIS-000130", versionNumber: 2, submittedAtUtc: tasks[0].submittedAtUtc,
        channel: "web", respondent: tasks[0].respondent, companies: [], values: {}, state: "PendingApproval", hasUnresolvedActions: true,
        corrected: true, hasPdf: true }]));
    }),
  );
  const { user, router } = mountForms(formsMember(["formapprovals.decide", "formrecords.read", "formrules.manage", "formrecords.export"], ["forms"]), planilla);
  expect(await screen.findByRole("button", { name: /Por aprobar \(2\)/u })).toHaveAttribute("aria-pressed", "true");
  expect(await screen.findByRole("columnheader", { name: "Es cliente" })).toBeVisible();
  expect(requests).toHaveLength(0);
  await user.click(screen.getByRole("button", { name: /Por resolver \(1\)/u }));
  expect(await screen.findByRole("columnheader", { name: /^Reglas/u })).toBeVisible();
  expect(screen.getByRole("columnheader", { name: /^Corregida/u })).toBeVisible();
  expect(router.state.location.search).toContain("vista=por-resolver");
  await waitFor(() => expect(requests.at(-1)?.filters).toEqual({ unresolvedActions: true }));
  await user.click(screen.getByRole("button", { name: "Exportar a Excel" }));
  expect(within(await screen.findByRole("dialog", { name: "Exportar respuestas a Excel" })).getByText("Por resolver")).toBeVisible();
});

it("muestra la baja también en Por aprobar cuando se pueden leer las respuestas", async () => {
  serveQueue(true);
  server.use(
    http.get(`${root}/records/columns`, () => HttpResponse.json({ ...columns, deactivatedAtUtc: "2026-12-12T14:30:00Z" })),
    http.post(`${root}/records/facets`, () => HttpResponse.json({ dimensions: [], total: 2 })),
  );
  mountForms(formsMember(["formapprovals.decide", "formrecords.read"], ["forms"]), `${planilla}?vista=por-aprobar`);
  await waitFor(() => expect(screen.queryByText("De baja · versión 2")).not.toBeNull());
  expect(screen.queryByText("Versión 2 publicada")).not.toBeInTheDocument();
});

it("conserva la misma posición y el id de tarea al pasar de la vista rápida a la completa", async () => {
  serveQueue(true);
  server.use(
    http.get(`${root}/records/columns`, () => HttpResponse.json(columns)),
    http.post(`${root}/records/facets`, () => HttpResponse.json({ dimensions: [], total: 2 })),
    http.get(`${root}/records/:recordId`, ({ params }) => {
      const task = tasks.find(({ recordId }) => recordId === params.recordId);
      if (!task) return new HttpResponse(null, { status: 404 });
      return HttpResponse.json({
        id: task.recordId, displayNumber: task.displayNumber, submittedAtUtc: task.submittedAtUtc, respondent: { kind: "Member" },
        formName: "Visita a cliente", versionNumber: 2, channel: "web", questions: [], titles: [], companies: [], values: {},
      } satisfies FormRecordDetailResponse);
    }),
  );
  const { user, router } = mountForms(formsMember(["formapprovals.decide", "formrecords.read"], ["forms"]), `${planilla}?vista=por-aprobar&respuesta=task-1`);
  const quick = await screen.findByRole("dialog", { name: /VIS-000130/u });
  expect(await within(quick).findByText("1 de 2 por aprobar")).toBeVisible();
  await user.click(await within(quick).findByRole("link", { name: "Abrir en pantalla completa" }));
  await waitFor(() => {
    expect(router.state.location.pathname).toBe(`${planilla}/record-1/completa`);
    expect(screen.getByText("1 de 2 por aprobar")).toBeVisible();
  });
  expect(await screen.findByText("Versión 2")).toBeVisible();
  // Las decisiones van en el pie; la banda queda para recorrer.
  const footer = document.querySelector<HTMLElement>("[data-slot=page-actions]")!;
  expect(within(footer).getAllByRole("button").map((button) => button.textContent)).toEqual(["Rechazar", "Aprobar"]);
  expect(router.state.location.search).toBe("?vista=por-aprobar&respuesta=task-1");
  const nextButton = () => screen.getByRole("button", { name: "Respuesta siguiente" });
  await waitFor(() => expect(nextButton()).not.toHaveAttribute("aria-disabled"));
  fireEvent.click(nextButton());
  await waitFor(() => {
    expect(router.state.location.pathname).toBe(`${planilla}/record-2/completa`);
    expect(screen.getByText("2 de 2 por aprobar")).toBeVisible();
  });
  expect(router.state.location.search).toBe("?vista=por-aprobar&respuesta=task-2");
});

it.each([true, false])("en el teléfono cada tarea nombra quién la cargó y cuándo llegó, con quién solo si puede leer respuestas (%s)", async (canRead) => {
  const restore = asPhone();
  try {
    serveQueue(canRead);
    server.use(
      http.get(`${root}/records/columns`, () => HttpResponse.json(columns)),
      http.post(`${root}/records/facets`, () => HttpResponse.json({ dimensions: [], total: 2 })),
    );
    const permissions = canRead ? ["formapprovals.decide", "formrecords.read"] as const : ["formapprovals.decide"] as const;
    const { user, container } = mountForms(formsMember([...permissions], ["forms"]), `${planilla}?vista=por-aprobar`);
    const row = (await screen.findByText("VIS-000130")).closest("button")!;
    expect(row).toHaveTextContent(canRead ? /^VIS-000130Cargó Paula Méndez\s?Recibida 11\/12\/2026, 16:15$/u : /^VIS-000130Recibida 11\/12\/2026, 16:15$/u);
    expect(await axe(container)).toHaveNoViolations();
    if (canRead) return;
    // Sin lectura abre el panel de la tarea, que dice el rol; al cerrarlo, el foco vuelve a la fila.
    await user.click(row);
    expect(await within(await screen.findByRole("dialog", { name: /VIS-000130/u })).findByText("Supervisión")).toBeVisible();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.getByText("VIS-000130").closest("button")).toHaveFocus());
  } finally {
    restore();
  }
});

/** Otra persona corrigió record-1: quedó reemplazada por record-9 y su tarea ya no está. */
function supersedeRecord() {
  const answer = { displayNumber: "VIS-000130", submittedAtUtc: tasks[0].submittedAtUtc, respondent: { kind: "Member" },
    formName: "Visita a cliente", versionNumber: 2, channel: "web", questions: [], titles: [], companies: [], values: {} } as const;
  server.use(
    http.get(`${root}/records/record-1`, () => HttpResponse.json({ ...answer, id: "record-1", canCorrect: false, version: 3, state: "Superseded",
      supersededBy: "record-9", questions: [], titles: [], companies: [] } satisfies FormRecordDetailResponse)),
    http.get(`${root}/records/record-1/workflow`, () => HttpResponse.json({
      activity: [], approval: { taskId: "task-1", state: "Closed", roleName: "Supervisión", canDecide: false, reasonRequired: true, requestedAtUtc: tasks[0].submittedAtUtc },
    } satisfies FormRecordWorkflow)),
    http.get(`${root}/records/record-1/history`, () => HttpResponse.json({ items: [{ id: "record-9", superseded: false }] })),
    http.get(`${root}/approvals/:taskId`, failWith(404, "Forms.Approval.NotFound")),
    http.get(`${root}/records/record-9`, () => HttpResponse.json({ ...answer, id: "record-9", canCorrect: true, version: 9, state: "Received", corrected: true,
      questions: [], titles: [], companies: [] } satisfies FormRecordDetailResponse)),
    http.get(`${root}/records/record-9/workflow`, () => HttpResponse.json({ activity: [] })),
    http.post(`${root}/records/record-9/navigation`, () => HttpResponse.json({ previousId: null, nextId: null, position: 1, total: 1 })),
    http.post(`${root}/records/search`, () => HttpResponse.json(paged([]))),
  );
}

it.each([
  ["vista rápida", `${planilla}?vista=por-aprobar&respuesta=task-1`, `${planilla}?vista=todas&respuesta=record-9`, false],
  ["pantalla completa", `${planilla}/record-1/completa?vista=por-aprobar&respuesta=task-1`, `${planilla}/record-9/completa?vista=todas`, false],
  ["teléfono (390 px)", `${planilla}/record-1/completa?vista=por-aprobar&respuesta=task-1`, `${planilla}/record-9/completa?vista=todas`, true],
])("si otra persona corrige la respuesta mientras se escribe el motivo del rechazo (%s), el diálogo queda abierto con el motivo y al cerrarlo se ve la versión actual", async (_, path, after, phone) => {
  const restore = phone ? asPhone() : () => {};
  try {
    serveReadableQueue();
    const { user, client, router } = mountForms(corrector, path);
    await user.click(await screen.findByRole("button", { name: "Rechazar" }));
    const dialog = await screen.findByRole("dialog", { name: "Rechazar VIS-000130" });
    const reason = within(dialog).getByRole("textbox", { name: /Motivo/u });
    await user.type(reason, "Falta la foto del frente y la firma.");

    // Otra persona corrige la respuesta en otra pestaña y la pantalla vuelve a leer.
    supersedeRecord();
    await settle(() => client.invalidateQueries());

    // El diálogo NO se cierra solo ni borra el motivo escrito.
    const stillOpen = screen.getByRole("dialog", { name: "Rechazar VIS-000130" });
    expect(stillOpen).toBeVisible();
    expect(within(stillOpen).getByRole("textbox", { name: /Motivo/u })).toHaveValue("Falta la foto del frente y la firma.");
    expect(within(stillOpen).getByRole("alert")).toHaveTextContent(/Otra persona cambió esta respuesta/u);
    expect(within(stillOpen).queryByRole("button", { name: "Rechazar" })).not.toBeInTheDocument();
    expect(await axe(stillOpen)).toHaveNoViolations();

    await user.click(within(stillOpen).getByRole("button", { name: "Cerrar" }));
    expect(await screen.findByText(/Estás viendo los datos actuales/u)).toBeVisible();
    expect(router.state.location.pathname + router.state.location.search).toBe(after);
    expect(screen.queryByRole("dialog", { name: "Rechazar VIS-000130" })).not.toBeInTheDocument();
  } finally {
    restore();
  }
});

it("sin la respuesta del rechazo no dice que no se guardó, aunque después otra persona la corrija: repetirlo lo dice", async () => {
  serveReadableQueue();
  const keys: (string | null)[] = [];
  server.use(http.post(`${root}/records/record-1/decision`, ({ request }) => {
    keys.push(request.headers.get("Idempotency-Key"));
    return keys.length === 1 ? HttpResponse.error() : HttpResponse.json({ code: "Forms.Approval.AlreadyDecided", status: 409 }, { status: 409 });
  }));
  const { user, client } = mountForms(corrector, `${planilla}?vista=por-aprobar&respuesta=task-1`);
  await user.click(await screen.findByRole("button", { name: "Rechazar" }));
  const dialog = await screen.findByRole("dialog", { name: "Rechazar VIS-000130" });
  await user.type(within(dialog).getByRole("textbox", { name: /Motivo/u }), "Falta la foto.");
  await user.click(within(dialog).getByRole("button", { name: "Rechazar" }));
  expect(await within(dialog).findByText("No pudimos conectarnos. Revisá tu conexión.")).toBeVisible();

  supersedeRecord();
  await settle(() => client.invalidateQueries());
  expect(within(dialog).queryByText(/no se guardó/u)).not.toBeInTheDocument();
  await user.click(within(dialog).getByRole("button", { name: "Rechazar" }));
  expect(await within(dialog).findByText(/Otra persona cambió esta respuesta mientras escribías\. Tu decisión no se guardó\./u)).toBeVisible();
  expect(within(dialog).getByRole("textbox", { name: /Motivo/u })).toHaveValue("Falta la foto.");
  expect(keys).toEqual([keys[0], keys[0]]);
});

it("si al enviar un rechazo otra persona la corrigió (409), conserva el motivo escrito para copiarlo y no envía dos veces", async () => {
  serveReadableQueue();
  let calls = 0;
  server.use(http.post(`${root}/records/record-1/decision`, () => {
    calls++;
    return HttpResponse.json({ code: "Forms.Approval.AlreadyDecided", status: 409 }, { status: 409 });
  }));
  const { user } = mountForms(corrector, `${planilla}/record-1/completa`);
  await user.click(await screen.findByRole("button", { name: "Rechazar" }));
  const dialog = await screen.findByRole("dialog", { name: "Rechazar VIS-000130" });
  await user.type(within(dialog).getByRole("textbox", { name: /Motivo/u }), "Falta la foto del frente.");
  await user.dblClick(within(dialog).getByRole("button", { name: "Rechazar" }));

  const stillOpen = await screen.findByRole("dialog", { name: "Rechazar VIS-000130" });
  expect(within(stillOpen).getByRole("textbox", { name: /Motivo/u })).toHaveValue("Falta la foto del frente.");
  expect(within(stillOpen).getByRole("alert")).toHaveTextContent(/Esta respuesta ya se resolvió\. Tu decisión no se guardó\./u);
  expect(within(stillOpen).queryByRole("button", { name: "Rechazar" })).not.toBeInTheDocument();
  expect(calls).toBe(1);
  await user.click(within(stillOpen).getByRole("button", { name: "Cerrar" }));
  await waitFor(() => expect(screen.queryByRole("dialog", { name: "Rechazar VIS-000130" })).not.toBeInTheDocument());
});

it("sin conexión al rechazar conserva el motivo y al reintentar usa la misma clave de idempotencia", async () => {
  serveReadableQueue();
  const keys: (string | null)[] = [];
  server.use(http.post(`${root}/records/record-1/decision`, ({ request }) => {
    keys.push(request.headers.get("Idempotency-Key"));
    return keys.length === 1 ? HttpResponse.error() : HttpResponse.json({ version: 3, state: "Rejected" });
  }));
  const { user } = mountForms(corrector, `${planilla}/record-1/completa`);
  await user.click(await screen.findByRole("button", { name: "Rechazar" }));
  const dialog = await screen.findByRole("dialog", { name: "Rechazar VIS-000130" });
  await user.type(within(dialog).getByRole("textbox", { name: /Motivo/u }), "Falta la foto.");
  await user.click(within(dialog).getByRole("button", { name: "Rechazar" }));
  expect(await within(dialog).findByText("No pudimos conectarnos. Revisá tu conexión.")).toBeVisible();
  expect(within(dialog).getByRole("textbox", { name: /Motivo/u })).toHaveValue("Falta la foto.");
  await user.click(within(dialog).getByRole("button", { name: "Rechazar" }));
  expect(await screen.findByText("Rechazada")).toBeVisible();
  expect(keys).toHaveLength(2);
  expect(keys[1]).toBe(keys[0]);
});

it("si le sacan el permiso de ver respuestas mientras escribe un rechazo, avisa también que la decisión no se guardó", async () => {
  serveReadableQueue();
  const { user, client } = mountForms(formsMember(["formrecords.read", "formapprovals.decide"], ["forms"]), `${planilla}/record-1/completa`);
  await user.click(await screen.findByRole("button", { name: "Rechazar" }));
  const dialog = await screen.findByRole("dialog", { name: "Rechazar VIS-000130" });
  await user.type(within(dialog).getByRole("textbox", { name: /Motivo/u }), "Falta la foto.");

  server.use(
    http.get(`${root}/records/record-1`, () => HttpResponse.json({ status: 403, code: "Authorization.Forbidden", detail: "No tenés permiso." }, { status: 403 })),
  );
  await act(async () => { await client.invalidateQueries({ queryKey: formRecordsByFormQueryRoot(formId) }); });

  expect(await screen.findByText("No tenés permiso.")).toBeVisible();
  const lostView = "Ya no tenés permiso para ver esta respuesta. La decisión no se guardó.";
  expect(await screen.findByText(lostView)).toBeVisible();
  expect(screen.getAllByText(lostView)).toHaveLength(1);
});

it("al tocar Corregir desde Por aprobar en una respuesta recién corregida, abre la versión actual con aviso y permite corregir sobre ella", async () => {
  serveReadableQueue();
  let superseded = false;
  const qClient = "q-cliente";
  const oldDetail: FormRecordDetailResponse = {
    id: "record-1", displayNumber: "VIS-000130", submittedAtUtc: tasks[0].submittedAtUtc, respondent: { kind: "Member" },
    canCorrect: true, version: 2, formName: "Visita a cliente", versionNumber: 2, state: "PendingApproval", channel: "web",
    questions: [{ fieldId: qClient, type: "ShortText", label: "Cliente", maxLength: 80, decimals: null, catalogFields: null }],
    titles: [], companies: [], values: { [qClient]: { kind: "text", text: "Ferretería Vieja" } },
  };
  const currentDetail: FormRecordDetailResponse = {
    ...oldDetail, id: "record-9", version: 9, state: "Received", corrected: true,
    correctedBy: { name: "Lucía Gil", atUtc: "2026-12-11T20:05:00Z" },
    values: { [qClient]: { kind: "text", text: "Ferretería Nueva" } },
  };
  server.use(
    http.get(`${root}/records/record-1`, () => HttpResponse.json(superseded
      ? { ...oldDetail, state: "Superseded", supersededBy: "record-9", canCorrect: false, version: 3 }
      : oldDetail)),
    http.get(`${root}/records/record-1/correction`, () => HttpResponse.json({ status: 409, code: "Forms.Record.Superseded" }, { status: 409 })),
    http.get(`${root}/records/record-1/history`, () => HttpResponse.json({ items: [{ id: "record-9", superseded: false }] })),
    http.get(`${root}/records/record-9`, () => HttpResponse.json(currentDetail)),
    http.get(`${root}/records/record-9/workflow`, () => HttpResponse.json({ activity: [] })),
    http.post(`${root}/records/record-9/navigation`, () => HttpResponse.json({ previousId: null, nextId: null, position: 1, total: 1 })),
    http.get(`${root}/records/record-9/correction`, () => HttpResponse.json({
      versionId: "v2", versionNumber: 2, version: 9, name: "Visita a cliente", submitLabel: "Enviar", maxFileBytes: 1,
      questions: [{ fieldId: qClient, type: "ShortText", label: "Cliente", required: true }],
      titles: [], answers: { [qClient]: { kind: "text", text: "Ferretería Nueva" } }, rows: [], files: [],
    })),
    http.post(`${root}/records/search`, () => HttpResponse.json(paged([]))),
  );

  const { user, router } = mountForms(corrector, `${planilla}?vista=por-aprobar&respuesta=task-1`);
  expect(await screen.findByText("Ferretería Vieja")).toBeVisible();

  // Segundos antes otra persona corrigió record-1 -> record-9.
  superseded = true;
  await user.click(screen.getByRole("button", { name: "Corregir" }));

  // Termina en la versión actual (record-9) con datos actuales y aviso claro, nunca con los datos viejos.
  expect(await screen.findByText("Ferretería Nueva")).toBeVisible();
  expect(screen.queryByText("Ferretería Vieja")).not.toBeInTheDocument();
  expect(router.state.location.search).toBe("?vista=todas&respuesta=record-9");
  expect(screen.getByRole("status")).toHaveTextContent(/Otra persona corrigió esta respuesta hace instantes/u);

  // Y desde ahí puede corregir sobre los datos actuales.
  await user.click(screen.getByRole("button", { name: "Corregir" }));
  expect(await screen.findByRole("textbox", { name: "Cliente" })).toHaveValue("Ferretería Nueva");
});

it("al tocar Corregir desde Por aprobar en una respuesta aprobada hace segundos, refresca el estado y explica que ya no se puede corregir", async () => {
  serveReadableQueue();
  let approved = false;
  server.use(
    http.get(`${root}/records/record-1`, () => HttpResponse.json({
      id: "record-1", displayNumber: "VIS-000130", submittedAtUtc: tasks[0].submittedAtUtc, respondent: { kind: "Member" },
      canCorrect: !approved, version: approved ? 3 : 2, formName: "Visita a cliente", versionNumber: 2,
      state: approved ? "Approved" : "PendingApproval", channel: "web", questions: [], titles: [], companies: [], values: {},
    } satisfies FormRecordDetailResponse)),
    http.get(`${root}/records/record-1/correction`, () => HttpResponse.json({ status: 409, code: "Forms.Record.NotEditable" }, { status: 409 })),
    http.post(`${root}/records/search`, () => HttpResponse.json(paged([]))),
  );

  const { user, router } = mountForms(corrector, `${planilla}?vista=por-aprobar&respuesta=task-1`);
  await screen.findByRole("button", { name: "Corregir" });
  approved = true;
  await user.click(screen.getByRole("button", { name: "Corregir" }));

  expect(await screen.findByText("Esta respuesta ya no se puede corregir.")).toBeVisible();
  expect(router.state.location.search).toBe("?vista=todas&respuesta=record-1");
  expect(screen.queryByRole("button", { name: "Corregir" })).not.toBeInTheDocument();
});

it("si falla la conexión al comprobar la versión actual tras 409 al abrir Corregir, lo dice y permite reintentar sin mostrar datos viejos", async () => {
  serveReadableQueue();
  let online = false;
  server.use(
    http.get(`${root}/records/record-1`, () => online
      ? HttpResponse.json({
        id: "record-1", displayNumber: "VIS-000130", submittedAtUtc: tasks[0].submittedAtUtc, respondent: { kind: "Member" },
        canCorrect: false, version: 3, formName: "Visita a cliente", versionNumber: 2, state: "Superseded", supersededBy: "record-9",
        channel: "web", questions: [], titles: [], companies: [], values: {},
      } satisfies FormRecordDetailResponse)
      : HttpResponse.json({
        id: "record-1", displayNumber: "VIS-000130", submittedAtUtc: tasks[0].submittedAtUtc, respondent: { kind: "Member" },
        canCorrect: true, version: 2, formName: "Visita a cliente", versionNumber: 2, state: "PendingApproval",
        channel: "web", questions: [], titles: [], companies: [], values: {},
      } satisfies FormRecordDetailResponse)),
    http.get(`${root}/records/record-1/correction`, () => HttpResponse.json({ status: 409, code: "Forms.Record.Superseded" }, { status: 409 })),
    http.get(`${root}/records/record-1/history`, () => HttpResponse.json({ items: [{ id: "record-9", superseded: false }] })),
    http.get(`${root}/records/record-9`, () => HttpResponse.json({
      id: "record-9", displayNumber: "VIS-000130", submittedAtUtc: tasks[0].submittedAtUtc, respondent: { kind: "Member" },
      canCorrect: true, version: 9, formName: "Visita a cliente", versionNumber: 2, state: "Received", corrected: true,
      channel: "web", questions: [], titles: [], companies: [], values: {},
    } satisfies FormRecordDetailResponse)),
    http.get(`${root}/records/record-9/workflow`, () => HttpResponse.json({ activity: [] })),
    http.post(`${root}/records/record-9/navigation`, () => HttpResponse.json({ previousId: null, nextId: null, position: 1, total: 1 })),
    http.post(`${root}/records/search`, () => HttpResponse.json(paged([]))),
  );

  const { user, router } = mountForms(corrector, `${planilla}?vista=por-aprobar&respuesta=task-1`);
  await screen.findByRole("button", { name: "Corregir" });
  server.use(http.get(`${root}/records/record-1`, () => HttpResponse.error(), { once: true }));
  await user.click(screen.getByRole("button", { name: "Corregir" }));

  expect(await screen.findByText("No pudimos conectarnos. Revisá tu conexión.")).toBeVisible();
  expect(router.state.location.search).toBe("?vista=por-aprobar&respuesta=task-1");

  online = true;
  await user.click(screen.getByRole("button", { name: "Reintentar" }));
  const notice = await screen.findByText(/Otra persona corrigió esta respuesta hace instantes/u);
  expect(notice).toBeVisible();
  expect(notice.closest("[role=status]")).not.toBeNull();
  expect(router.state.location.search).toBe("?vista=todas&respuesta=record-9");
});

it("al perder solo aprobación mantiene lo escrito en la corrección de la planilla y al salir ya no permite decidir", async () => {
  serveReadableQueue();
  server.use(http.post(`${root}/records/search`, () => HttpResponse.json(paged([]))));
  const { user, client } = mountForms(corrector, `${planilla}?vista=todas&respuesta=record-1`);
  expect(await screen.findByRole("button", { name: "Aprobar" })).toBeVisible();
  await user.click(await screen.findByRole("button", { name: "Corregir" }));
  const reason = { name: "Motivo de la corrección" };
  await user.type(await screen.findByRole("textbox", reason), "Dato revisado");
  const without = formsMember(["formrecords.read", "formrecords.correct"], ["forms"]);
  server.use(
    http.get("/api/me", () => HttpResponse.json(without)),
    http.get(`${root}/records/record-1/workflow`, () => HttpResponse.json({ activity: [], approval: {
      taskId: "task-1", state: "Open", roleName: "Supervisión de visitas", canDecide: false,
      reasonRequired: true, requestedAtUtc: tasks[0].submittedAtUtc,
    } } satisfies FormRecordWorkflow)),
  );
  await settle(() => client.setQueryData(currentUserQueryKey, without));
  await client.invalidateQueries({ queryKey: formRecordWorkflowQueryKey(formId, "record-1") });
  expect(screen.getByRole("textbox", reason)).toHaveValue("Dato revisado");
  await user.click(screen.getByRole("button", { name: "Cancelar" }));
  await user.click(within(await screen.findByRole("dialog", { name: "¿Descartar la corrección?" })).getByRole("button", { name: "Descartar" }));
  // El nombre actualizado demuestra que volvimos al circuito abierto y ya se releyó.
  expect(await screen.findByText("Supervisión de visitas")).toBeVisible();
  expect(screen.getByRole("button", { name: "Corregir" })).toBeVisible();
  expect(screen.queryByRole("button", { name: "Aprobar" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Rechazar" })).not.toBeInTheDocument();
});
