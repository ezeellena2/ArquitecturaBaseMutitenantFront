import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { server } from "@/test/mocks/server";
import type { CopyFormRequest, FormDetailResponse, FormSummaryResponse } from "../api/types";
import { formsMember, mountForms } from "../test/support";

const listPath = "/org/formularios";
const formDesigner = formsMember(["forms.read", "forms.manage", "forms.publish"]);

// Tablero FRM-Copiar: «Visita a cliente», publicado con el prefijo VIS, y la propuesta «Visita a cliente (copia)» con VIS2.
const original: FormSummaryResponse = {
  id: "f-visita",
  name: "Visita a cliente",
  prefix: "VIS",
  audience: "Employees",
  status: "Published",
  questionCount: 5,
  updatedAtUtc: "2026-10-02T12:15:00Z",
  activeVersionNumber: 3,
  publishedAtUtc: "2026-10-02T12:15:00Z",
  publication: null,
  hasRecords: true,
  openSends: 0,
};

const copied = (request: CopyFormRequest): FormDetailResponse => ({
  id: "f-copia",
  name: request.name ?? "",
  prefix: request.prefix ?? "",
  prefixLocked: false,
  audience: "Employees",
  submitLabel: "Enviar",
  questions: [],
  titles: [],
  activeVersion: null,
  publication: null,
  canManage: true,
  canPublish: true,
  hasConnectedNumber: true,
  hasRecords: false,
  modifiedAtUtc: "2026-10-09T19:30:00Z",
  modifiedBy: null,
  version: 1,
});

interface CopyCall {
  readonly key: string | null;
  readonly body: CopyFormRequest;
}

let calls: CopyCall[] = [];

/** Cada `POST …/copies` con su clave y su cuerpo; `answer` decide la respuesta de cada intento, contando desde 0. */
function serveCopies(answer: (attempt: number, body: CopyFormRequest) => Response | Promise<Response>) {
  server.use(http.post("/api/organization/forms/f-visita/copies", async ({ request }) => {
    const body = (await request.json()) as CopyFormRequest;
    calls.push({ key: request.headers.get("Idempotency-Key"), body });
    return answer(calls.length - 1, body);
  }));
}

const created = (body: CopyFormRequest) => HttpResponse.json(copied(body), { status: 201, headers: { Location: "/api/organization/forms/f-copia" } });

async function openCopy(user: ReturnType<typeof mountForms>["user"]) {
  await screen.findByRole("button", { name: "Acciones de Visita a cliente" });
  screen.getByRole("button", { name: "Acciones de Visita a cliente" }).focus();
  await user.keyboard("{Enter}");
  await user.click(await screen.findByRole("menuitem", { name: "Copiar" }));
  const dialog = await screen.findByRole("dialog", { name: "Copiar «Visita a cliente»" });
  await within(dialog).findByRole("textbox", { name: /^Nombre/ });
  return dialog;
}

function gate() {
  let release!: () => void;
  const opened = new Promise<void>((resolve) => { release = resolve; });
  return { opened, release };
}

beforeAll(async () => {
  await import("../pages/FormsPage");
  await import("../pages/FormPage");
  await import("../pages/FormEditorPage");
});

beforeEach(() => {
  calls = [];
  server.use(
    http.get("/api/organization/whatsapp/untaken", () => HttpResponse.json({ customers: 0, internal: null })),
    http.get("/api/organization/forms", () =>
      HttpResponse.json({ items: [original], page: 1, pageSize: 10, totalCount: 1, totalPages: 1, hasPrevious: false, hasNext: false })),
    http.get("/api/organization/forms/filter-counts", () => HttpResponse.json({ all: 1, deactivated: 0 })),
    http.get("/api/organization/forms/f-visita/copy-proposal", () => HttpResponse.json({ name: "Visita a cliente (copia)", prefix: "VIS2" })),
  );
});

describe("Copiar (FRM-Copiar, 74)", () => {
  it("lee la propuesta al abrir, con el esqueleto; el título y el prefijo llevan su (i), el foco va al nombre y pasa axe", async () => {
    const read = gate();
    server.use(http.get("/api/organization/forms/f-visita/copy-proposal", async () => {
      await read.opened;
      return HttpResponse.json({ name: "Visita a cliente (copia)", prefix: "VIS2" });
    }));
    const { container, user } = mountForms(formDesigner, listPath);
    await screen.findByRole("button", { name: "Acciones de Visita a cliente" });
    screen.getByRole("button", { name: "Acciones de Visita a cliente" }).focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("menuitem", { name: "Copiar" }));

    const dialog = await screen.findByRole("dialog", { name: "Copiar «Visita a cliente»" });
    expect(dialog.querySelector("[data-slot='copy-skeleton']")).not.toBeNull();
    expect(within(dialog).getByRole("button", { name: "Copiar" })).toBeDisabled();
    expect(dialog).toHaveAccessibleDescription("Se copia el borrador, con sus preguntas, y queda en borrador. No se copian versiones ni respuestas.");

    read.release();
    const name = await within(dialog).findByRole("textbox", { name: /^Nombre/ });
    expect(name).toHaveValue("Visita a cliente (copia)");
    await waitFor(() => expect(name).toHaveFocus());
    const prefix = within(dialog).getByRole("textbox", { name: /^Prefijo de numeración/ });
    expect(prefix).toHaveValue("VIS2");
    expect(prefix).toHaveAccessibleDescription("Las respuestas se numeran VIS2-000001. Se puede cambiar hasta publicar por primera vez.");
    expect(within(dialog).getByRole("button", { name: "Copiar" })).toBeEnabled();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("sin nombre dice «Completá este dato.» en su campo, con el foco ahí, y no manda nada", async () => {
    serveCopies((_attempt, body) => created(body));
    const { user } = mountForms(formDesigner, listPath);
    const dialog = await openCopy(user);
    const name = within(dialog).getByRole("textbox", { name: /^Nombre/ });

    await user.clear(name);
    await user.type(name, "   ");
    await user.click(within(dialog).getByRole("button", { name: "Copiar" }));

    expect(within(dialog).getByRole("alert")).toHaveTextContent("Completá este dato.");
    expect(name).toHaveAttribute("aria-invalid", "true");
    expect(name).toHaveFocus();
    expect(calls).toHaveLength(0);
  });

  it("el prefijo ocupado se dice en su campo, sin franja; al cambiarlo se va el error y copia con otra clave", async () => {
    serveCopies((attempt, body) => attempt === 0
      ? HttpResponse.json({ status: 409, code: "Forms.Definition.PrefixTaken", detail: "Otro formulario ya usa ese prefijo.", traceId: "t" }, { status: 409 })
      : created(body));
    server.use(http.get("/api/organization/forms/f-copia", () => HttpResponse.json(copied({ name: "Visita a cliente (copia)", prefix: "VIS3" }))));
    const { user, router } = mountForms(formDesigner, listPath);
    const dialog = await openCopy(user);
    const prefix = within(dialog).getByRole("textbox", { name: /^Prefijo de numeración/ });

    await user.click(within(dialog).getByRole("button", { name: "Copiar" }));
    expect(await within(dialog).findByText("Ya hay un formulario con ese prefijo. Elegí otro.")).toBeVisible();
    expect(within(dialog).getAllByRole("alert")).toHaveLength(1);
    expect(prefix).toHaveAttribute("aria-invalid", "true");

    await user.clear(prefix);
    await user.type(prefix, "vis3");
    expect(prefix).toHaveValue("VIS3");
    expect(within(dialog).queryByText("Ya hay un formulario con ese prefijo. Elegí otro.")).not.toBeInTheDocument();
    expect(prefix).toHaveAccessibleDescription("Las respuestas se numeran VIS3-000001. Se puede cambiar hasta publicar por primera vez.");

    await user.click(within(dialog).getByRole("button", { name: "Copiar" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/org/formularios/f-copia"));
    expect(calls.map((call) => call.body)).toEqual([
      { name: "Visita a cliente (copia)", prefix: "VIS2" },
      { name: "Visita a cliente (copia)", prefix: "VIS3" },
    ]);
    expect(calls[1]!.key).not.toBe(calls[0]!.key);
  });

  it("un 500 se reintenta con la misma clave y lo mismo; mientras copia, «Copiando…» sin poder cancelar ni cerrar", async () => {
    const post = gate();
    serveCopies(async (attempt, body) => {
      if (attempt === 0) return HttpResponse.json({ status: 500, code: "General.Unexpected", traceId: "t" }, { status: 500 });
      await post.opened;
      return created(body);
    });
    server.use(http.get("/api/organization/forms/f-copia", () => HttpResponse.json(copied({ name: "Visita a cliente (copia)", prefix: "VIS2" }))));
    const { user, router, client } = mountForms(formDesigner, listPath);
    const dialog = await openCopy(user);

    await user.click(within(dialog).getByRole("button", { name: "Copiar" }));
    expect(await within(dialog).findByRole("alert")).toBeVisible();
    expect(router.state.location.pathname).toBe(listPath);
    // Lo que queda del intento en la caché de mutaciones no guarda lo escrito (lección 4).
    expect(JSON.stringify(client.getMutationCache().getAll().map((mutation) => mutation.state))).not.toContain("(copia)");

    await user.click(within(dialog).getByRole("button", { name: "Copiar" }));
    const working = await within(dialog).findByRole("button", { name: /Copiando…/ });
    expect(working).toHaveAttribute("aria-busy", "true");
    expect(within(dialog).getByRole("button", { name: "Cancelar" })).toBeDisabled();
    expect(within(dialog).queryByRole("button", { name: "Cerrar" })).not.toBeInTheDocument();
    await user.click(working);
    expect(calls).toHaveLength(2);

    post.release();
    await waitFor(() => expect(router.state.location.pathname).toBe("/org/formularios/f-copia"));
    expect(calls[1]).toEqual(calls[0]);
    expect(calls[0]!.key).toEqual(expect.any(String));
  });

  it("al terminar abre el editor de la copia, con su nombre, y la caché de mutaciones queda vacía", async () => {
    serveCopies((_attempt, body) => created(body));
    server.use(http.get("/api/organization/forms/f-copia", () => HttpResponse.json(copied({ name: "Visita al depósito", prefix: "VIS2" }))));
    const { user, router, client } = mountForms(formDesigner, listPath);
    const dialog = await openCopy(user);
    const name = within(dialog).getByRole("textbox", { name: /^Nombre/ });

    await user.clear(name);
    await user.type(name, "Visita al depósito");
    await user.click(within(dialog).getByRole("button", { name: "Copiar" }));

    expect(await screen.findByRole("heading", { level: 1, name: "Visita al depósito" })).toBeVisible();
    expect(router.state.location.pathname).toBe("/org/formularios/f-copia");
    expect(screen.queryByRole("dialog", { name: "Copiar «Visita a cliente»" })).not.toBeInTheDocument();
    expect(calls.map((call) => call.body)).toEqual([{ name: "Visita al depósito", prefix: "VIS2" }]);
    await waitFor(() => expect(client.getMutationCache().getAll()).toEqual([]));
  });
});
