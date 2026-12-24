import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { server } from "@/test/mocks/server";
import type { FormDetailResponse, FormLifecycleResponse, FormSummaryResponse } from "../api/types";
import { formsMember, mountForms } from "../test/support";

const listPath = "/org/formularios";
const formDesigner = formsMember(["forms.read", "forms.manage", "forms.publish", "formrecords.read"]);

const row = (id: string, name: string, extra: Partial<FormSummaryResponse> = {}): FormSummaryResponse => ({
  id,
  name,
  prefix: "FRM",
  audience: "Employees",
  status: "Published",
  questionCount: 5,
  updatedAtUtc: "2026-10-02T12:15:00Z",
  activeVersionNumber: 1,
  publishedAtUtc: "2026-10-02T12:15:00Z",
  publication: null,
  hasRecords: false,
  openSends: 0,
  ...extra,
});

// Tableros FRM-Dar-De-Baja y FRM-Reactivar-Eliminar: el publicado que se da de baja, el borrador y el publicado que se borran.
const rows: FormSummaryResponse[] = [
  row("f-visita", "Visita a cliente", { prefix: "VIS", activeVersionNumber: 3, hasRecords: true, openSends: 2 }),
  row("f-reclamo", "Reclamo", { prefix: "REC", status: "Draft", activeVersionNumber: null, publishedAtUtc: null, openSends: null }),
  row("f-herramientas", "Pedido de herramientas", { prefix: "HER", activeVersionNumber: 1 }),
];

const detail = (summary: FormSummaryResponse, extra: Partial<FormDetailResponse> = {}): FormDetailResponse => ({
  id: summary.id,
  name: summary.name,
  prefix: summary.prefix,
  prefixLocked: summary.activeVersionNumber != null,
  audience: "Employees",
  submitLabel: "Enviar",
  questions: [],
  titles: [],
  activeVersion: summary.activeVersionNumber != null
    ? { id: `${summary.id}-v`, number: summary.activeVersionNumber, publishedAtUtc: "2026-10-02T12:15:00Z" }
    : null,
  publication: null,
  canManage: true,
  canPublish: true,
  hasConnectedNumber: true,
  hasRecords: summary.hasRecords,
  modifiedAtUtc: "2026-10-09T19:30:00Z",
  modifiedBy: null,
  version: 2,
  ...extra,
});

const lifecycle = (extra: Partial<FormLifecycleResponse> = {}): FormLifecycleResponse => ({
  openSends: 0,
  lastExpiresAtUtc: null,
  recordCount: 0,
  retirement: null,
  ...extra,
});

const conflict = (code: string, detailText: string) =>
  HttpResponse.json({ status: 409, code, detail: detailText, traceId: "t" }, { status: 409 });

let listReads = 0;

function serveList() {
  listReads = 0;
  server.use(
    http.get("/api/organization/forms", () => {
      listReads++;
      return HttpResponse.json({ items: rows, page: 1, pageSize: 10, totalCount: rows.length, totalPages: 1, hasPrevious: false, hasNext: false });
    }),
    http.get("/api/organization/forms/filter-counts", () => HttpResponse.json({ all: rows.length, deactivated: 0 })),
  );
}

async function openFromMenu(user: ReturnType<typeof mountForms>["user"], name: string, option: "Dar de baja" | "Borrar") {
  await screen.findByRole("button", { name: `Acciones de ${name}` });
  screen.getByRole("button", { name: `Acciones de ${name}` }).focus();
  await user.keyboard("{Enter}");
  await user.click(await screen.findByRole("menuitem", { name: option }));
}

function gate() {
  let release!: () => void;
  const opened = new Promise<void>((resolve) => { release = resolve; });
  return { opened, release };
}

beforeAll(async () => {
  await import("../pages/FormsPage");
});

beforeEach(() => {
  server.use(http.get("/api/organization/whatsapp/untaken", () => HttpResponse.json({ customers: 0, internal: null })));
  serveList();
});

describe("Dar de baja (FRM-Dar-De-Baja, 213)", () => {
  it("explica solo las ofertas y sugerencias que se detienen cuando forman parte del formulario", async () => {
    server.use(http.get("/api/organization/forms/f-visita/lifecycle", () => HttpResponse.json(lifecycle({ assistantOffers: true, incomingSuggestions: 2 }))));
    const { user } = mountForms(formDesigner, listPath);
    await openFromMenu(user, "Visita a cliente", "Dar de baja");
    const stops = await screen.findByRole("region", { name: "Deja de pasar" });
    expect(within(stops).getByText("No lo ofrece más")).toBeVisible();
    expect(within(stops).getByText("2 hacia este formulario")).toBeVisible();
  });

  it("mantiene las aprobaciones pendientes y los PDF al dar de baja la carga en App", async () => {
    const workflow = { hasWorkflow: true, pendingApprovals: 3 };
    server.use(http.get("/api/organization/forms/f-visita/lifecycle", () =>
      HttpResponse.json(lifecycle({ ...workflow, recordCount: 24, hasFiles: true, loadsInApp: true }))));
    const { user } = mountForms(formDesigner, listPath);
    await openFromMenu(user, "Visita a cliente", "Dar de baja");
    const dialog = await screen.findByRole("dialog", { name: "Dar de baja «Visita a cliente»" });
    const kept = await within(dialog).findByRole("region", { name: "Se conserva" });
    expect(within(dialog).getByText("No se carga más")).toBeVisible();
    expect(within(kept).getByText("24, con sus fotos, documentos, PDF y aprobaciones")).toBeVisible();
    expect(within(kept).getByText("Aprobaciones pendientes")).toBeVisible();
    expect(within(kept).getByText("3, se pueden seguir aprobando o rechazando")).toBeVisible();
  });

  it("consulta con el esqueleto, dice «Deja de pasar» y «Se conserva» con los envíos abiertos y su vencimiento, con el foco en «Cancelar», y pasa axe", async () => {
    const read = gate();
    server.use(http.get("/api/organization/forms/f-visita/lifecycle", async () => {
      await read.opened;
      return HttpResponse.json(lifecycle({ openSends: 2, lastExpiresAtUtc: "2026-10-25T21:40:00Z", recordCount: 24, hasFiles: true }));
    }));
    const { container, user } = mountForms(formDesigner, listPath);
    await openFromMenu(user, "Visita a cliente", "Dar de baja");

    const dialog = await screen.findByRole("dialog", { name: "Dar de baja «Visita a cliente»" });
    expect(dialog.querySelector("[data-slot='lifecycle-skeleton']")).not.toBeNull();
    expect(within(dialog).getByRole("button", { name: "Dar de baja" })).toBeDisabled();
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "Cancelar" })).toHaveFocus());

    read.release();
    const stops = await within(dialog).findByRole("region", { name: "Deja de pasar" });
    expect(within(stops).getByText("Chat")).toBeVisible();
    expect(within(stops).getByText("No se manda más")).toBeVisible();
    const kept = within(dialog).getByRole("region", { name: "Se conserva" });
    expect(within(kept).getByText("Respuestas")).toBeVisible();
    expect(within(kept).getByText("24, con sus fotos y documentos")).toBeVisible();
    expect(within(kept).getByText("2, se pueden responder hasta que vencen")).toBeVisible();
    expect(within(dialog).getByRole("status")).toHaveTextContent(
      "En WhatsApp no se deshace. El último envío abierto vence el 25/10/2026, 18:40; después se deprecan sus Flows. Para volver a usarlo, se reactiva con una versión nueva.",
    );
    expect(within(dialog).getByRole("button", { name: "Dar de baja" })).toBeEnabled();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("sin envíos abiertos dice que se deprecan ahora; mientras trabaja, «Dando de baja…» sin poder cancelar, y al salir avisa y relee la lista", async () => {
    const post = gate();
    let posts = 0;
    server.use(
      http.get("/api/organization/forms/f-visita/lifecycle", () => HttpResponse.json(lifecycle({ recordCount: 24 }))),
      http.post("/api/organization/forms/f-visita/deactivation", async () => {
        posts++;
        await post.opened;
        return HttpResponse.json({ deactivatedAtUtc: "2026-10-09T13:12:00Z" });
      }),
    );
    const { user } = mountForms(formDesigner, listPath);
    await openFromMenu(user, "Visita a cliente", "Dar de baja");
    const dialog = await screen.findByRole("dialog", { name: "Dar de baja «Visita a cliente»" });
    expect(await within(dialog).findByRole("status")).toHaveTextContent(
      "En WhatsApp no se deshace. No hay envíos abiertos: se deprecan ahora sus Flows. Para volver a usarlo, se reactiva con una versión nueva.",
    );
    expect(within(dialog).queryByText("Envíos abiertos")).not.toBeInTheDocument();
    const readsBefore = listReads;

    await user.click(within(dialog).getByRole("button", { name: "Dar de baja" }));
    const working = within(dialog).getByRole("button", { name: /Dando de baja…/ });
    expect(working).toHaveAttribute("aria-busy", "true");
    expect(within(dialog).getByRole("button", { name: "Cancelar" })).toBeDisabled();
    await user.click(working);
    expect(posts).toBe(1);

    post.release();
    expect(await screen.findByText("Dimos de baja «Visita a cliente».")).toBeVisible();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(listReads).toBeGreaterThan(readsBefore));
    expect(screen.getByRole("button", { name: "Acciones de Visita a cliente" })).toHaveFocus();
  });

  it("si no se sabe si salió, relee: con la baja hecha cierra como si hubiera salido; sin ella, el error queda en el diálogo", async () => {
    let deactivated = true;
    server.use(
      http.get("/api/organization/forms/f-visita/lifecycle", () => HttpResponse.json(lifecycle({ recordCount: 24 }))),
      http.post("/api/organization/forms/f-visita/deactivation", () => HttpResponse.error()),
      http.get("/api/organization/forms/f-visita", () => HttpResponse.json(detail(rows[0]!, {
        deactivated: deactivated ? { byName: "Lucía Fernández", atUtc: "2026-10-09T13:12:00Z" } : null,
      }))),
    );
    const { user } = mountForms(formDesigner, listPath);
    await openFromMenu(user, "Visita a cliente", "Dar de baja");
    let dialog = await screen.findByRole("dialog", { name: "Dar de baja «Visita a cliente»" });
    await within(dialog).findByRole("status");
    await user.click(within(dialog).getByRole("button", { name: "Dar de baja" }));
    expect(await screen.findByText("Dimos de baja «Visita a cliente».")).toBeVisible();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    deactivated = false;
    await openFromMenu(user, "Visita a cliente", "Dar de baja");
    dialog = await screen.findByRole("dialog", { name: "Dar de baja «Visita a cliente»" });
    await within(dialog).findByRole("status");
    await user.click(within(dialog).getByRole("button", { name: "Dar de baja" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("No pudimos darlo de baja. No cambió nada.");
    expect(within(dialog).getByRole("region", { name: "Deja de pasar" })).toBeVisible();
    expect(within(dialog).getByRole("button", { name: "Dar de baja" })).toBeEnabled();
  });

  it("si ya estaba dado de baja, lo dice en el diálogo, apaga «Dar de baja» y al cerrar relee la lista", async () => {
    server.use(
      http.get("/api/organization/forms/f-visita/lifecycle", () => HttpResponse.json(lifecycle({ recordCount: 24 }))),
      http.post("/api/organization/forms/f-visita/deactivation", () =>
        conflict("Forms.Definition.AlreadyDeactivated", "El formulario ya está dado de baja.")),
    );
    const { user } = mountForms(formDesigner, listPath);
    await openFromMenu(user, "Visita a cliente", "Dar de baja");
    const dialog = await screen.findByRole("dialog", { name: "Dar de baja «Visita a cliente»" });
    await within(dialog).findByRole("status");
    await user.click(within(dialog).getByRole("button", { name: "Dar de baja" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("El formulario ya está dado de baja.");
    expect(within(dialog).getByRole("button", { name: "Dar de baja" })).toBeDisabled();

    const readsBefore = listReads;
    await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(listReads).toBeGreaterThan(readsBefore));
  });
});

describe("Borrar (FRM-Reactivar-Eliminar, 213)", () => {
  it("un borrador: una frase con el prefijo reservado, sin la línea de WhatsApp, con el foco en «Cancelar» y axe; borra con la versión leída", async () => {
    let deleted: string | null = null;
    server.use(
      http.get("/api/organization/forms/f-reclamo/lifecycle", () => HttpResponse.json(lifecycle())),
      http.get("/api/organization/forms/f-reclamo", () => HttpResponse.json(detail(rows[1]!, { version: 7 }))),
      http.delete("/api/organization/forms/f-reclamo", ({ request }) => {
        deleted = new URL(request.url).search;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { container, user } = mountForms(formDesigner, listPath);
    await openFromMenu(user, "Reclamo", "Borrar");

    const dialog = await screen.findByRole("dialog", { name: "¿Borrar «Reclamo»?" });
    expect(within(dialog).getByText("Deja de aparecer en la lista, no se puede volver a usar y el prefijo REC queda reservado.")).toBeVisible();
    expect(within(dialog).queryByText(/En WhatsApp no se deshace/)).not.toBeInTheDocument();
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "Cancelar" })).toHaveFocus());
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "Borrar" })).toBeEnabled());
    expect(await axe(container)).toHaveNoViolations();

    await user.click(within(dialog).getByRole("button", { name: "Borrar" }));
    expect(await screen.findByText("Borramos «Reclamo».")).toBeVisible();
    expect(deleted).toBe("?version=7");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("un publicado suma la línea de WhatsApp; mientras trabaja dice «Borrando…», y si no se sabe si salió relee: borrado, avisa; si sigue, el error queda", async () => {
    const del = gate();
    let exists = false;
    server.use(
      http.get("/api/organization/forms/f-herramientas/lifecycle", () => HttpResponse.json(lifecycle())),
      http.get("/api/organization/forms/f-herramientas", () =>
        exists ? HttpResponse.json(detail(rows[2]!)) : HttpResponse.json({ status: 404, code: "Forms.Definition.NotFound", traceId: "t" }, { status: 404 })),
      http.delete("/api/organization/forms/f-herramientas", async () => {
        await del.opened;
        return HttpResponse.error();
      }),
    );
    exists = true;
    const { user } = mountForms(formDesigner, listPath);
    await openFromMenu(user, "Pedido de herramientas", "Borrar");
    let dialog = await screen.findByRole("dialog", { name: "¿Borrar «Pedido de herramientas»?" });
    expect(within(dialog).getByRole("status")).toHaveTextContent("En WhatsApp no se deshace: sus Flows se deprecan cuando no queden envíos abiertos.");
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "Borrar" })).toBeEnabled());

    await user.click(within(dialog).getByRole("button", { name: "Borrar" }));
    expect(within(dialog).getByRole("button", { name: /Borrando…/ })).toHaveAttribute("aria-busy", "true");
    expect(within(dialog).getByRole("button", { name: "Cancelar" })).toBeDisabled();
    del.release();
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("No pudimos borrarlo. No cambió nada.");
    expect(within(dialog).getByRole("button", { name: "Borrar" })).toBeEnabled();
    await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    exists = false;
    server.use(http.get("/api/organization/forms/f-herramientas", () =>
      HttpResponse.json(detail(rows[2]!)), { once: true }));
    await openFromMenu(user, "Pedido de herramientas", "Borrar");
    dialog = await screen.findByRole("dialog", { name: "¿Borrar «Pedido de herramientas»?" });
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "Borrar" })).toBeEnabled());
    await user.click(within(dialog).getByRole("button", { name: "Borrar" }));
    expect(await screen.findByText("Borramos «Pedido de herramientas».")).toBeVisible();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("si cambió la situación lo dice en la franja y apaga «Borrar»: al abrir (envíos abiertos) y al borrar (tiene respuestas)", async () => {
    let openSends = 1;
    server.use(
      http.get("/api/organization/forms/f-reclamo/lifecycle", () => HttpResponse.json(lifecycle({ openSends }))),
      http.get("/api/organization/forms/f-reclamo", () => HttpResponse.json(detail(rows[1]!))),
      http.delete("/api/organization/forms/f-reclamo", () =>
        conflict("Forms.Definition.HasRecords", "Tiene respuestas y no se puede borrar.")),
    );
    const { user } = mountForms(formDesigner, listPath);
    await openFromMenu(user, "Reclamo", "Borrar");
    let dialog = await screen.findByRole("dialog", { name: "¿Borrar «Reclamo»?" });
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Cambió la situación del formulario. Cerrá este diálogo y revisalo antes de borrarlo.",
    );
    expect(within(dialog).getByRole("button", { name: "Borrar" })).toBeDisabled();
    const readsBefore = listReads;
    await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(listReads).toBeGreaterThan(readsBefore));

    openSends = 0;
    await openFromMenu(user, "Reclamo", "Borrar");
    dialog = await screen.findByRole("dialog", { name: "¿Borrar «Reclamo»?" });
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "Borrar" })).toBeEnabled());
    await user.click(within(dialog).getByRole("button", { name: "Borrar" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Cambió la situación del formulario. Cerrá este diálogo y revisalo antes de borrarlo.",
    );
    expect(within(dialog).getByRole("button", { name: "Borrar" })).toBeDisabled();
  });
});

// Las propuestas del asistente (B13, ADR 0068 §9): dar de baja, en su diálogo sobre el Inicio, y borrar, en la confirmación
// de la lista, con «Propuesta del asistente» junto al título. Todo lo propuesto se ve (el formulario que nombra) y se manda
// lo que se ve (ese formulario y, al borrar, la versión que leyó la propuesta).
describe("Las propuestas del asistente (B13)", () => {
  const proposalPath = "/api/organization/assistant/proposals/p-1";

  function proposalApi(action: "forms.deactivate" | "forms.remove", target: { id: string; label: string; version: number }, overrides: Record<string, unknown> = {}) {
    const writes = { applied: [] as unknown[] };
    const read = { id: "p-1", conversationId: "c-1", kind: "action", action, version: 1, state: "new", values: [], target, ...overrides };
    server.use(
      http.get(proposalPath, () => HttpResponse.json(read)),
      http.post(`${proposalPath}/applied`, async ({ request }) => {
        writes.applied.push(await request.json());
        return HttpResponse.json({ ...read, state: "applied" });
      }),
    );
    return writes;
  }

  it("dar de baja abre sobre el Inicio el formulario que nombra, con «Propuesta del asistente», y al confirmar da de baja ese y la marca aplicada", async () => {
    const writes = proposalApi("forms.deactivate", { id: "f-visita", label: "Visita a cliente", version: 4 });
    const posts: unknown[] = [];
    server.use(
      http.get("/api/organization/forms/f-visita/lifecycle", () => HttpResponse.json(lifecycle({ openSends: 2, lastExpiresAtUtc: "2026-10-25T21:40:00Z", recordCount: 24 }))),
      http.post("/api/organization/forms/f-visita/deactivation", async ({ request }) => {
        posts.push(await request.text());
        return HttpResponse.json({ deactivatedAtUtc: "2026-10-09T13:12:00Z" });
      }),
    );
    const { router, user } = mountForms(formDesigner, "/org?proposal=p-1");

    const dialog = await screen.findByRole("dialog", { name: /Dar de baja «Visita a cliente»/ });
    expect(within(dialog).getByText("Propuesta del asistente")).toBeVisible();
    expect(await within(dialog).findByRole("status")).toHaveTextContent("El último envío abierto vence el");
    expect(await axe(dialog)).toHaveNoViolations();
    await user.click(within(dialog).getByRole("button", { name: "Dar de baja" }));

    expect(await screen.findByText("Dimos de baja «Visita a cliente».")).toBeVisible();
    expect(posts).toEqual([""]);
    await waitFor(() => expect(writes.applied).toEqual([{}]));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(router.state.location.search).toBe("");
  });

  it("si la baja no sale, el error queda en el diálogo y la propuesta no se marca aplicada; cerrar no da de baja", async () => {
    const writes = proposalApi("forms.deactivate", { id: "f-visita", label: "Visita a cliente", version: 4 });
    server.use(
      http.get("/api/organization/forms/f-visita/lifecycle", () => HttpResponse.json(lifecycle({ recordCount: 24 }))),
      http.post("/api/organization/forms/f-visita/deactivation", () =>
        conflict("Forms.Definition.AlreadyDeactivated", "El formulario ya está dado de baja.")),
    );
    const { router, user } = mountForms(formDesigner, "/org?proposal=p-1");

    const dialog = await screen.findByRole("dialog", { name: /Dar de baja «Visita a cliente»/ });
    await within(dialog).findByRole("status");
    await user.click(within(dialog).getByRole("button", { name: "Dar de baja" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("El formulario ya está dado de baja.");
    await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(router.state.location.search).toBe("");
    expect(writes.applied).toEqual([]);
  });

  it("borrar abre la confirmación de la lista sobre el formulario que nombra, con su prefijo y la línea de WhatsApp, y borra con la versión de la propuesta", async () => {
    const writes = proposalApi("forms.remove", { id: "f-herramientas", label: "Pedido de herramientas", version: 5 });
    let deleted: string | null = null;
    server.use(
      http.get("/api/organization/forms/f-herramientas/lifecycle", () => HttpResponse.json(lifecycle())),
      http.get("/api/organization/forms/f-herramientas", () => HttpResponse.json(detail(rows[2]!, { version: 5 }))),
      http.delete("/api/organization/forms/f-herramientas", ({ request }) => {
        deleted = new URL(request.url).search;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { router, user } = mountForms(formDesigner, `${listPath}?proposal=p-1`);

    const dialog = await screen.findByRole("dialog", { name: /¿Borrar «Pedido de herramientas»\?/ });
    expect(within(dialog).getByText("Propuesta del asistente")).toBeVisible();
    expect(within(dialog).getByText("Deja de aparecer en la lista, no se puede volver a usar y el prefijo HER queda reservado.")).toBeVisible();
    expect(within(dialog).getByRole("status")).toHaveTextContent("En WhatsApp no se deshace");
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "Borrar" })).toBeEnabled());
    expect(await axe(dialog)).toHaveNoViolations();
    await user.click(within(dialog).getByRole("button", { name: "Borrar" }));

    expect(await screen.findByText("Borramos «Pedido de herramientas».")).toBeVisible();
    expect(deleted).toBe("?version=5");
    await waitFor(() => expect(writes.applied).toEqual([{}]));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(router.state.location.search).toBe("");
  });

  it("una propuesta de borrar uno con envíos abiertos dice por qué no se puede borrar y apaga «Borrar»", async () => {
    const writes = proposalApi("forms.remove", { id: "f-herramientas", label: "Pedido de herramientas", version: 5 });
    server.use(
      http.get("/api/organization/forms/f-herramientas/lifecycle", () => HttpResponse.json(lifecycle({ openSends: 3 }))),
      http.get("/api/organization/forms/f-herramientas", () => HttpResponse.json(detail(rows[2]!, { version: 5 }))),
    );
    mountForms(formDesigner, `${listPath}?proposal=p-1`);

    const dialog = await screen.findByRole("dialog", { name: /¿Borrar «Pedido de herramientas»\?/ });
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Tiene envíos abiertos y no se puede borrar.");
    expect(within(dialog).queryByText(/Cambió la situación/)).not.toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Borrar" })).toBeDisabled();
    expect(writes.applied).toEqual([]);
  });

  it("cerrar la confirmación de borrar no borra, saca la propuesta y deja la lista de siempre", async () => {
    const writes = proposalApi("forms.remove", { id: "f-herramientas", label: "Pedido de herramientas", version: 5 });
    let deletes = 0;
    server.use(
      http.get("/api/organization/forms/f-herramientas/lifecycle", () => HttpResponse.json(lifecycle())),
      http.get("/api/organization/forms/f-herramientas", () => HttpResponse.json(detail(rows[2]!, { version: 5 }))),
      http.delete("/api/organization/forms/f-herramientas", () => { deletes++; return new HttpResponse(null, { status: 204 }); }),
    );
    const { router, user } = mountForms(formDesigner, `${listPath}?proposal=p-1`);

    const dialog = await screen.findByRole("dialog", { name: /¿Borrar «Pedido de herramientas»\?/ });
    await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(router.state.location.search).toBe("");
    expect(await screen.findByRole("button", { name: "Acciones de Pedido de herramientas" })).toBeVisible();
    expect(deletes).toBe(0);
    expect(writes.applied).toEqual([]);
  });

  it("una propuesta de borrar que ya no está disponible no abre la confirmación", async () => {
    proposalApi("forms.remove", { id: "f-herramientas", label: "Pedido de herramientas", version: 5 }, { state: "unavailable", unavailableReason: "target" });
    mountForms(formDesigner, `${listPath}?proposal=p-1`);

    await screen.findByRole("button", { name: "Acciones de Pedido de herramientas" });
    expect(screen.queryByRole("dialog", { name: /¿Borrar/ })).not.toBeInTheDocument();
  });
});
