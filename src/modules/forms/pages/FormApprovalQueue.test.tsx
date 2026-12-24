import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { expect, it } from "vitest";
import { axe } from "vitest-axe";
import { server } from "@/test/mocks/server";
import { asPhone } from "@/test/utils/phone";
import { formRecordsByFormQueryRoot } from "../api/records";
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
