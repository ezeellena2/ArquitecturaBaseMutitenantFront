import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeAll, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { server } from "@/test/mocks/server";
import { asPhone } from "@/test/utils/phone";
import { rereadAll } from "@/test/utils/rereadAll";
import type { FormDetailResponse, FormRulesResponse, FormRulesUpdateRequest } from "../api/types";
import { formRulesQueryKey } from "../api/workflow";
import { formsMember, mountForms } from "../test/support";

const roleId = "10000000-0000-4000-8000-000000000001";
const fieldId = "10000000-0000-4000-8000-000000000002";
const path = "/org/formularios/f-visita/reglas";
const api = "/api/organization/forms/f-visita/rules";
const initial: FormRulesResponse = { name: "Visita a cliente", revision: 1, hasPublishedVersion: true, rules: [],
  questions: [{ fieldId, type: "ShortText", label: "Observaciones" }],
  selectedOptions: { roles: [], members: [], templates: [], questionOptions: [] } };

const savedForm: FormDetailResponse = { id: "f-visita", name: "Visita a cliente", prefix: "VIS", prefixLocked: true, audience: "Both", submitLabel: "Enviar",
  questions: [], titles: [], activeVersion: { id: "v-4", number: 4, publishedAtUtc: "2026-10-08T17:20:00Z" }, publication: null, canManage: true, canPublish: true,
  hasConnectedNumber: true, hasRecords: false, modifiedAtUtc: "2026-10-08T17:20:00Z", modifiedBy: "Lucía Fernández", version: 4 };

function setup(data: FormRulesResponse = initial) {
  let current = data;
  const writes: FormRulesUpdateRequest[] = [];
  server.use(
    http.get(api, () => HttpResponse.json(current)),
    http.put(api, async ({ request }) => {
      const written = await request.json() as FormRulesUpdateRequest;
      writes.push(written);
      current = { ...current, revision: written.revision + 1, rules: written.rules, suggestedRules: undefined };
      return HttpResponse.json({ revision: current.revision });
    }),
    http.get(`${api}/options/roles`, () => HttpResponse.json({ items: [{ id: roleId, name: "Supervisor" }], totalCount: 1, hasNext: false })),
  );
  return writes;
}

const visit = (kind: "BuildPdf" | "NotifySubmitter", extra: Partial<FormRulesResponse["rules"][number]> = {}): FormRulesResponse["rules"][number] =>
  ({ event: "Received", conditions: [], actions: [kind === "BuildPdf" ? { kind } : { kind, text: "Recibimos." }], ...extra });
type User = ReturnType<typeof mountForms>["user"];
async function openMenu(user: User, name: string) {
  (await screen.findByRole("button", { name })).focus();
  await user.keyboard("{Enter}");
}
async function ruleAction(user: User, n: number, action: string) {
  await openMenu(user, `Acciones de la regla ${n}`);
  await user.click(await screen.findByRole("menuitem", { name: action }));
}
async function bandAction(user: User, action: string) {
  await openMenu(user, "Acciones de Visita a cliente");
  return screen.findByRole("menuitem", { name: action });
}

// La pantalla se carga al entrar: acá, antes, para que la primera prueba entre en su tiempo.
beforeAll(() => import("./FormRulesPage"));

describe("Reglas de Formularios · E21 F2", () => {
  it("oculta Respuestas y Tablero en un borrador aunque ya tenga preguntas", async () => {
    setup({ ...initial, hasPublishedVersion: false });
    server.use(http.get("/api/organization/forms/f-visita", () => HttpResponse.json({ ...savedForm, activeVersion: null })));
    mountForms(formsMember(["formrules.manage", "formrecords.read", "forms.read"], ["forms"]), path);
    expect(await screen.findByRole("tab", { name: "Reglas" })).toBeVisible();
    expect(screen.getByRole("tab", { name: "Diseño" })).toBeVisible();
    expect(screen.queryByRole("tab", { name: "Respuestas" })).not.toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: "Tablero" })).not.toBeInTheDocument();
  });

  it("guarda una regla de aprobación con el permiso propio y sella las dos opciones", async () => {
    const writes = setup();
    const { container, user } = mountForms(formsMember(["formrules.manage"], ["forms"]), path);
    await user.click(await screen.findByRole("button", { name: "Agregar regla" }));
    await user.click(screen.getByRole("button", { name: "Agregar acción" }));
    await user.click(screen.getByRole("button", { name: /^Acción 1/u }));
    await user.click(await screen.findByRole("option", { name: "Pedir aprobación" }));
    await user.click(screen.getByRole("button", { name: /^Rol/u }));
    await user.click(await screen.findByRole("option", { name: "Supervisor" }));
    const submitter = screen.getByRole("checkbox", { name: "Puede decidir quien cargó" });
    const reason = screen.getByRole("checkbox", { name: "Exigir motivo al rechazar" });
    expect(submitter).not.toBeChecked();
    expect(reason).toBeChecked();
    await user.click(submitter);
    await user.click(reason);
    await user.click(screen.getByRole("button", { name: "Guardar reglas" }));
    await waitFor(() => expect(writes).toEqual([{ revision: 1, rules: [{ event: "Received", conditions: [],
      actions: [{ kind: "RequestApproval", roleId, submitterMayDecide: true, rejectReasonRequired: false }] }] }]));
    expect((await screen.findByRole("button", { name: "Regla 1: Se recibe" })).closest("tr")).toHaveTextContent("Pedir aprobación");
    expect(await axe(container)).toHaveNoViolations();
  });

  it("numera cada regla con cuándo y qué hace, y la ficha la muestra entera en pasos con su ícono", async () => {
    setup({ ...initial, rules: [{ event: "Approved", conditions: [{ fieldId, operator: "answered", values: [] }],
      actions: [{ kind: "BuildPdf" }, { kind: "NotifySubmitter", text: "Aprobada." }] }, { event: "Received", conditions: [], actions: [{ kind: "RequestApproval", roleId }] }] });
    const { container, user } = mountForms(formsMember(["formrules.manage"], ["forms"]), path);
    const box = await screen.findByRole("region", { name: "Reglas" });
    expect(within(box).getAllByRole("columnheader").map((header) => header.textContent)).toEqual(["Cuando la respuesta", "Acción", "Acciones"]);
    const first = within(box).getByRole("button", { name: "Regla 1: Se aprueba" });
    expect(first).toHaveAccessibleDescription("Con condiciones");
    expect(first.closest("tr")).toHaveTextContent("Armar el PDF, Avisar a quien la cargó");
    expect(within(box).getByRole("button", { name: "Regla 2: Se recibe" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Guardar reglas" })).toBeDisabled();
    expect(screen.getByRole("link", { name: "Volver" })).toHaveAttribute("href", "/org/formularios");
    expect(await axe(container)).toHaveNoViolations();

    await user.click(first);
    const detail = await screen.findByRole("dialog", { name: "Regla 1" });
    const steps = within(detail).getAllByRole("list")[0];
    const items = within(steps).getAllByRole("listitem").filter((item) => item.parentElement === steps);
    expect(items.map((item) => item.querySelector("svg")?.getAttribute("class")?.split(" ").find((name) => name.startsWith("lucide-"))))
      .toEqual(["lucide-check", "lucide-list-filter", "lucide-file", "lucide-message-square"]);
    expect(items[0]).toHaveTextContent("Al aprobarla");
    expect(items[3]).toHaveTextContent("Aprobada.");
    await user.click(within(detail).getByText("Cerrar", { selector: "button" }));
    expect(first).toHaveFocus();
  });

  it.each([false, true])("sube, baja y quita desde el ⋮ sin guardar hasta «Guardar reglas»: teléfono %s", async (phone) => {
    const restore = phone ? asPhone() : undefined;
    try {
      const [pdf, notice, approved] = [visit("BuildPdf"), visit("NotifySubmitter"), visit("NotifySubmitter", { event: "Approved" })];
      const writes = setup({ ...initial, rules: [pdf, notice, approved] });
      const { container, user } = mountForms(formsMember(["formrules.manage"], ["forms"]), path);
      await openMenu(user, "Acciones de la regla 1");
      expect((await screen.findAllByRole("menuitem")).map((item) => item.textContent)).toEqual(["Ver detalle", "Editar", "Bajar", "Quitar"]);
      await user.click(screen.getByRole("menuitem", { name: "Bajar" }));
      expect(await screen.findByText("La regla pasó al lugar 2.")).toBeInTheDocument();
      await ruleAction(user, 3, "Subir");
      await ruleAction(user, 3, "Quitar");
      expect(screen.getAllByRole("button", { name: /^Regla \d/u }).map((item) => item.getAttribute("aria-label"))).toEqual(["Regla 1: Se recibe", "Regla 2: Se aprueba"]);
      expect(writes).toEqual([]);
      expect(await axe(container)).toHaveNoViolations();
      await user.click(screen.getByRole("button", { name: "Guardar reglas" }));
      await waitFor(() => expect(writes).toEqual([{ revision: 1, rules: [notice, approved] }]));
    } finally { restore?.(); }
  });

  it("editar pasa el foco a la regla y volver lo devuelve a su nombre, con lo escrito sin guardar", async () => {
    setup({ ...initial, rules: [visit("BuildPdf"), visit("NotifySubmitter")] });
    const { user } = mountForms(formsMember(["formrules.manage"], ["forms"]), path);
    await ruleAction(user, 2, "Editar");
    expect(await screen.findByRole("heading", { level: 1, name: "Regla 2" })).toBeVisible();
    const message = screen.getByRole("textbox", { name: "Mensaje" });
    await waitFor(() => expect(document.activeElement).toContainElement(message));
    await user.type(message, " ¡Gracias!");
    await user.click(screen.getByRole("link", { name: "Volver" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Regla 2: Se recibe" })).toHaveFocus());
    expect(screen.getByRole("button", { name: "Guardar reglas" })).toBeEnabled();
    await user.keyboard("{Enter}");
    expect(await within(await screen.findByRole("dialog", { name: "Regla 2" })).findByText(/¡Gracias!/)).toBeVisible();
    await user.click(screen.getByText("Cerrar", { selector: "button" }));
    await user.click(screen.getByRole("link", { name: "Volver" }));
    expect(await screen.findByRole("button", { name: "Salir sin guardar" })).toBeVisible();
  });

  // errores.md: la pantalla de error es para cuando no hay nada que mostrar. Al volver a la pestaña se relee, y se llevaba lo editado.
  it("si falla una relectura, la regla que se estaba editando sigue a la vista con lo escrito", async () => {
    setup({ ...initial, rules: [visit("NotifySubmitter")] });
    const { client, user } = mountForms(formsMember(["formrules.manage"], ["forms"]), path);
    await ruleAction(user, 1, "Editar");
    await user.type(await screen.findByRole("textbox", { name: "Mensaje" }), " ¡Gracias!");
    server.use(http.get(api, () => new HttpResponse(null, { status: 503 })));
    await rereadAll(client);
    expect(client.getQueryState(formRulesQueryKey("f-visita"))?.status).toBe("error");
    expect(screen.getByRole("textbox", { name: "Mensaje" })).toHaveTextContent("¡Gracias!");
  });

  it("la banda dice el estado de la ficha como en «Diseño» y, sin «Ver formularios», solo si está publicado", async () => {
    setup();
    let reads = 0;
    server.use(http.get("/api/organization/forms/f-visita", () => { reads += 1; return HttpResponse.json(savedForm); }));
    const first = mountForms(formsMember(["formrules.manage", "forms.read"], ["forms"]), path);
    expect(await screen.findByText("Publicado · versión 4")).toBeVisible();
    first.unmount();
    reads = 0;
    mountForms(formsMember(["formrules.manage"], ["forms"]), path);
    expect(await screen.findByText("Publicado")).toBeVisible();
    expect(reads).toBe(0);
  });

  it("lee una revisión desde Historial sin cambiar las reglas actuales", async () => {
    setup();
    server.use(http.get(`${api}/revisions`, () => HttpResponse.json({
      items: [{ revision: 1, savedAtUtc: "2026-12-01T13:00:00Z", savedBy: "Lucía" }], hasNext: false, hasPrevious: false,
    })), http.get(`${api}/revisions/1`, () => HttpResponse.json({ ...initial, rules: [{ event: "Received", conditions: [], actions: [{ kind: "BuildPdf" }] }] })));
    const { user } = mountForms(formsMember(["formrules.manage"], ["forms"]), path);
    await user.click(await bandAction(user, "Historial"));
    const panel = await screen.findByRole("dialog", { name: "Historial de las reglas" });
    await user.click(await within(panel).findByRole("button", { name: "Revisión 1" }));
    expect(await within(panel).findByText("Armar el PDF")).toBeVisible();
    expect(screen.getByRole("button", { name: "Guardar reglas" })).toBeDisabled();
  });

  it("frena en la pantalla una opción dada de baja de una regla propia, con el texto del servidor, y mantiene lo escrito", async () => {
    const edited: FormRulesResponse = { ...initial,
      questions: [{ fieldId, type: "Choice", label: "Proveedor", hasCatalogOptions: true }],
      selectedOptions: { ...initial.selectedOptions, questionOptions: [{ fieldId, id: roleId, label: "Aceros Rosario", available: false }] },
      rules: [{ event: "Received", conditions: [{ fieldId, operator: "in", values: [roleId] }],
        actions: [{ kind: "NotifySubmitter", text: "Recibimos {number}." }] }],
    };
    const writes = setup(edited);
    const { user } = mountForms(formsMember(["formrules.manage"], ["forms"]), path);
    await ruleAction(user, 1, "Editar");
    expect(await screen.findByText("«Aceros Rosario» ya no está disponible.")).toBeVisible();
    const message = screen.getByRole("textbox", { name: "Mensaje" });
    await user.type(message, " ¡Gracias!");
    await user.click(screen.getByRole("button", { name: "Guardar reglas" }));
    expect(await screen.findByText("La opción «Aceros Rosario» ya no está: elegí otra.")).toBeVisible();
    expect(writes).toEqual([]);
    expect(message).toHaveTextContent("¡Gracias!");
  });

  it("muestra todos los errores de una acción, no solo el último", async () => {
    const writes = setup();
    const { user } = mountForms(formsMember(["formrules.manage"], ["forms"]), path);
    await user.click(await screen.findByRole("button", { name: "Agregar regla" }));
    await user.click(screen.getByRole("button", { name: "Agregar acción" }));
    await user.click(screen.getByRole("button", { name: /^Acción 1/u }));
    await user.click(await screen.findByRole("option", { name: "Avisar a un rol" }));
    await user.click(screen.getByRole("button", { name: "Guardar reglas" }));
    expect(await screen.findByText("Elegí un rol.")).toBeVisible();
    expect(screen.getByText("Escribí el mensaje.")).toBeVisible();
    expect(writes).toEqual([]);
  });

  it("ante el 409 al guardar avisa que otra persona cambió las reglas, conserva lo escrito y deja traer lo nuevo", async () => {
    const rule: FormRulesResponse["rules"][number] = { event: "Received", conditions: [], actions: [{ kind: "NotifySubmitter", text: "Recibimos." }] };
    setup({ ...initial, rules: [rule] });
    const newer: FormRulesResponse = { ...initial, revision: 2, rules: [{ event: "Received", conditions: [], actions: [{ kind: "BuildPdf" }] }] };
    let saved = false;
    server.use(
      http.get(api, () => HttpResponse.json(saved ? newer : { ...initial, rules: [rule] })),
      http.put(api, () => { saved = true; return HttpResponse.json({ code: "General.ConcurrencyConflict", title: "Conflicto" },
        { status: 409, headers: { "Content-Type": "application/problem+json" } }); }),
    );
    const { user } = mountForms(formsMember(["formrules.manage"], ["forms"]), path);
    await ruleAction(user, 1, "Editar");
    const message = screen.getByRole("textbox", { name: "Mensaje" });
    await user.type(message, " ¡Gracias!");
    await user.click(screen.getByRole("button", { name: "Guardar reglas" }));
    expect(await screen.findByText("Otra persona cambió esto mientras lo editabas.")).toBeVisible();
    expect(message).toHaveTextContent("¡Gracias!");
    await user.click(screen.getByRole("button", { name: "Ver lo nuevo" }));
    await user.click(await screen.findByRole("button", { name: "Salir sin guardar" }));
    expect(await screen.findByText("Armar el PDF")).toBeVisible();
    expect(screen.queryByText("Otra persona cambió esto mientras lo editabas.")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Guardar reglas" })).toBeDisabled();
  });

  it.each([{ values: ["true"] }, { values: ["true", "false"] }])("conserva la condición Sí/No con in y $values al editar un aviso", async ({ values }) => {
    const urgent = "10000000-0000-4000-8000-000000000003";
    const writes = setup({ ...initial,
      questions: [{ fieldId, type: "Rows", label: "Productos" }, { fieldId: urgent, type: "YesNo", label: "¿Urgente?", rowsOf: fieldId }],
      rules: [{ event: "Received", conditions: [{ fieldId: urgent, operator: "in", values }],
        actions: [{ kind: "NotifySubmitter", text: "Pedido recibido." }] }],
    });
    const { user } = mountForms(formsMember(["formrules.manage"], ["forms"]), path);
    await ruleAction(user, 1, "Editar");
    expect(screen.queryByText("Pregunta no disponible")).not.toBeInTheDocument();
    const message = screen.getByRole("textbox", { name: "Mensaje" });
    await user.clear(message);
    await user.type(message, "Gracias por el pedido.");
    await user.click(screen.getByRole("button", { name: "Guardar reglas" }));
    await waitFor(() => expect(writes).toEqual([{ revision: 1, rules: [{
      event: "Received", conditions: [{ fieldId: urgent, operator: "in", values }],
      actions: [{ kind: "NotifySubmitter", text: "Gracias por el pedido." }],
    }] }]));
  });

  it("inserta un bloque como un solo dato y muestra sus ítems en renglones separados", async () => {
    const product = "10000000-0000-4000-8000-000000000003";
    const data: FormRulesResponse = { ...initial,
      questions: [{ fieldId, type: "Rows", label: "Productos" }, { fieldId: product, type: "Number", label: "Cantidad", rowsOf: fieldId }],
      rules: [{ event: "Received", conditions: [], actions: [{ kind: "NotifySubmitter", text: "Recibimos los productos:" }] }],
    };
    const writes = setup(data);
    const { user } = mountForms(formsMember(["formrules.manage"], ["forms"]), path);
    await ruleAction(user, 1, "Editar");
    await user.click(screen.getByRole("button", { name: "Agregar dato" }));
    expect(screen.queryByRole("option", { name: "Cantidad" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("option", { name: "Productos" }));
    const message = screen.getByRole("textbox", { name: "Mensaje" });
    expect(within(message).getByText("Productos")).toHaveAttribute("contenteditable", "false");
    expect(screen.getByText("Así llega").parentElement).toHaveTextContent("1. 10 2. 10");
    await user.click(screen.getByRole("button", { name: "Guardar reglas" }));
    await waitFor(() => expect(writes[0]?.rules[0].actions[0].text).toContain(`{${fieldId}}`));
  });
});

describe("Reglas precargadas de una plantilla", () => {
  const suggested: FormRulesResponse = { ...initial, revision: 0, hasPublishedVersion: false,
    suggestedRules: [{ event: "Received", conditions: [], actions: [{ kind: "RequestApproval", roleHint: "Supervisor" }] }] };

  it.each([false, true])("propone el rol sin asignarlo, permite validar y recién guarda con el rol elegido: teléfono %s", async (phone) => {
    const restore = phone ? asPhone() : undefined;
    try {
      const writes = setup(suggested);
      const { container, user } = mountForms(formsMember(["formrules.manage"], ["forms"]), path);
      const save = await screen.findByRole("button", { name: "Guardar reglas" });
      expect(screen.getByRole("button", { name: "Regla 1: Se recibe" })).toHaveAccessibleDescription("Para revisar");
      expect(await bandAction(user, "Historial")).toHaveAttribute("aria-disabled", "true");
      // El primer Escape puede cerrar solo el motivo de la opción apagada.
      await user.keyboard("{Escape}{Escape}");
      expect(save).toBeEnabled();
      await user.click(save);
      expect(await screen.findByText("Elegí un rol.")).toBeVisible();
      expect(writes).toEqual([]);
      await user.click(screen.getByRole("button", { name: /Rol Sugerido: Supervisor/u }));
      await user.click(await screen.findByRole("option", { name: /Supervisor Sugerido/u }));
      await user.click(screen.getByRole("button", { name: "Guardar reglas" }));
      await waitFor(() => expect(writes).toEqual([{ revision: 0, rules: [{ event: "Received", conditions: [],
        actions: [{ kind: "RequestApproval", roleId }] }] }]));
      await screen.findByRole("button", { name: "Regla 1: Se recibe" });
      expect(await bandAction(user, "Historial")).not.toHaveAttribute("aria-disabled", "true");
      await user.keyboard("{Escape}");
      expect(await axe(container)).toHaveNoViolations();
    } finally { restore?.(); }
  });

  it("marca una pregunta borrada en la condición y en la etiqueta del mensaje", async () => {
    setup({ ...suggested, questions: [], suggestedRules: [{ event: "Received",
      conditions: [{ fieldId, operator: "present", values: [], unavailable: true }],
      actions: [{ kind: "NotifySubmitter", text: `Dato: {${fieldId}}` }] }] });
    const { user } = mountForms(formsMember(["formrules.manage"], ["forms"]), path);
    await user.click(await screen.findByRole("button", { name: "Guardar reglas" }));
    expect(await screen.findByRole("button", { name: /Pregunta no disponible/u })).toBeVisible();
    expect(within(screen.getByRole("textbox", { name: "Mensaje" })).getByText("Pregunta no disponible")).toBeVisible();
    expect(screen.getByText("Completá esta condición.")).toBeVisible();
  });

  it("requiere reemplazar una opción de plantilla retirada antes de guardar la regla", async () => {
    const retired = "10000000-0000-4000-8000-000000000003";
    const live = "10000000-0000-4000-8000-000000000004";
    const replacement = "10000000-0000-4000-8000-000000000005";
    const writes = setup({ ...suggested, questions: [{ fieldId, type: "Choice", label: "Sucursal",
      choices: [{ choiceId: live, label: "Norte" }, { choiceId: replacement, label: "Oeste" }] }],
    suggestedRules: [{ event: "Received", conditions: [{ fieldId, operator: "in", values: [retired, live], unavailable: true }],
      actions: [{ kind: "NotifySubmitter", text: "Se recibió la visita." }] }] });
    const { user } = mountForms(formsMember(["formrules.manage"], ["forms"]), path);
    const save = () => screen.getByRole("button", { name: "Guardar reglas" });
    const picker = () => screen.getByRole("button", { name: /Valor.*Opción no disponible/u });
    await user.click(await screen.findByRole("button", { name: "Regla 1: Se recibe" }));
    expect(await screen.findByText("Opción no disponible, Norte")).toBeVisible();
    await user.click(screen.getByText("Cerrar", { selector: "button" }));
    await user.click(save());
    expect(await screen.findByText("Completá esta condición.")).toBeVisible();
    expect(picker()).toBeVisible();
    expect(writes).toEqual([]);
    await user.click(picker());
    await user.click(await screen.findByRole("option", { name: "Oeste" }));
    await user.keyboard("{Escape}");
    await user.click(save());
    expect(writes).toEqual([]);
    await user.click(picker());
    await user.click(await screen.findByRole("option", { name: "Opción no disponible" }));
    await user.keyboard("{Escape}");
    await user.click(save());
    await waitFor(() => expect(writes).toEqual([{ revision: 0, rules: [{ event: "Received",
      conditions: [{ fieldId, operator: "in", values: [live, replacement] }], actions: [{ kind: "NotifySubmitter", text: "Se recibió la visita." }] }] }]));
  });

  it.each([false, true])("mantiene el mensaje precargado y dice el motivo si el servidor exige Ver respuestas al guardarlo (móvil: %s)", async (phone) => {
    const restore = phone ? asPhone() : undefined;
    try {
      setup({ ...suggested, suggestedRules: [{ event: "Received", conditions: [],
        actions: [{ kind: "NotifySubmitter", text: `Dato: {${fieldId}}` }] }] });
      server.use(http.put(api, () => HttpResponse.json({ code: "Forms.Rules.RecordsReadRequired",
        detail: "Para guardar esta regla necesitás Ver respuestas.",
      }, { status: 403 })));
      const { user } = mountForms(formsMember(["formrules.manage"], ["forms"]), path);
      await user.click(await screen.findByRole("button", { name: "Guardar reglas" }));
      expect(await screen.findByText("Para guardar esta regla necesitás Ver respuestas.")).toBeVisible();
      await user.click(screen.getByRole("button", { name: "Regla 1: Se recibe" }));
      expect(await screen.findByText("Observaciones", { selector: "strong" })).toBeVisible();
      // Guardar con la regla abierta dice el motivo ahí mismo, sin tener que volver a la lista.
      await user.keyboard("{Escape}");
      await ruleAction(user, 1, "Editar");
      await user.click(await screen.findByRole("button", { name: "Guardar reglas" }));
      expect(await screen.findByText("Para guardar esta regla necesitás Ver respuestas.")).toBeVisible();
      expect(screen.getByRole("textbox", { name: "Mensaje" })).toBeVisible();
    } finally {
      restore?.();
    }
  });

  it("muestra el acceso prohibido sin pedir las sugerencias sin Administrar reglas", async () => {
    const reads: string[] = [];
    server.use(http.get(api, () => { reads.push(api); return HttpResponse.json(suggested); }));
    mountForms(formsMember(["forms.read", "forms.manage"], ["forms"]), path);
    expect(await screen.findByText("No tenés permiso.")).toBeVisible();
    expect(reads).toEqual([]);
  });
});
