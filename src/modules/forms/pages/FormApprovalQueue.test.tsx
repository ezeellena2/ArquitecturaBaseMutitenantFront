import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { expect, it } from "vitest";
import { axe } from "vitest-axe";
import { server } from "@/test/mocks/server";
import type { FormApprovalDetail, FormApprovalItem, FormRecordColumnsResponse, FormRecordDetailResponse, SearchFormRecordsRequest } from "../api/types";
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
