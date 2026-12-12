import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { server } from "@/test/mocks/server";
import { asPhone } from "@/test/utils/phone";
import type { FormRulesResponse, FormRulesUpdateRequest } from "../api/types";
import { formsMember, mountForms } from "../test/support";

const roleId = "10000000-0000-4000-8000-000000000001";
const fieldId = "10000000-0000-4000-8000-000000000002";
const path = "/org/formularios/f-visita/reglas";
const api = "/api/organization/forms/f-visita/rules";
const initial: FormRulesResponse = { name: "Visita a cliente", revision: 1, hasPublishedVersion: true, rules: [],
  questions: [{ fieldId, type: "ShortText", label: "Observaciones" }],
  selectedOptions: { roles: [], members: [], templates: [], questionOptions: [] } };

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

describe("Reglas de Formularios · E21 F2", () => {
  it("oculta Respuestas y Tablero en un borrador aunque ya tenga preguntas", async () => {
    setup({ ...initial, hasPublishedVersion: false });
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
    expect(await screen.findByText("Pedir aprobación")).toBeVisible();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("lee cada regla en pasos con su ícono y guarda desde el encabezado de la caja, como el tablero", async () => {
    setup({ ...initial, rules: [{ event: "Approved", conditions: [{ fieldId, operator: "answered", values: [] }],
      actions: [{ kind: "BuildPdf" }, { kind: "NotifySubmitter", text: "Aprobada." }] }] });
    mountForms(formsMember(["formrules.manage"], ["forms"]), path);
    const box = await screen.findByRole("region", { name: "Reglas" });
    expect(within(box).getByRole("button", { name: "Guardar reglas" })).toBeDisabled();
    expect(within(box).getByRole("button", { name: "Historial" })).toBeVisible();
    const steps = within(box).getAllByRole("list")[0];
    const items = within(steps).getAllByRole("listitem").filter((item) => item.parentElement === steps);
    expect(items.map((item) => item.querySelector("svg")?.getAttribute("class")?.split(" ").find((name) => name.startsWith("lucide-"))))
      .toEqual(["lucide-check", "lucide-list-filter", "lucide-file", "lucide-message-square"]);
    expect(items[0]).toHaveTextContent("Al aprobarla");
    expect(items[3]).toHaveTextContent("Aprobada.");
  });

  it("lee una revisión desde Historial sin cambiar las reglas actuales", async () => {
    setup();
    server.use(http.get(`${api}/revisions`, () => HttpResponse.json({
      items: [{ revision: 1, savedAtUtc: "2026-12-01T13:00:00Z", savedBy: "Lucía" }], hasNext: false, hasPrevious: false,
    })), http.get(`${api}/revisions/1`, () => HttpResponse.json({ ...initial, rules: [{ event: "Received", conditions: [], actions: [{ kind: "BuildPdf" }] }] })));
    const { user } = mountForms(formsMember(["formrules.manage"], ["forms"]), path);
    await user.click(await screen.findByRole("button", { name: "Historial" }));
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
    await user.click(await screen.findByRole("button", { name: "Editar la regla 1" }));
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
    await user.click(await screen.findByRole("button", { name: "Editar la regla 1" }));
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
    await user.click(await screen.findByRole("button", { name: "Editar la regla 1" }));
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
    await user.click(await screen.findByRole("button", { name: "Editar la regla 1" }));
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
      const history = screen.getByRole("button", { name: "Historial" });
      expect(history).toHaveAttribute("aria-disabled", "true");
      expect(save).toBeEnabled();
      await user.click(save);
      expect(await screen.findByText("Elegí un rol.")).toBeVisible();
      expect(writes).toEqual([]);
      await user.click(screen.getByRole("button", { name: /Rol Sugerido: Supervisor/u }));
      await user.click(await screen.findByRole("option", { name: /Supervisor Sugerido/u }));
      await user.click(screen.getByRole("button", { name: "Guardar reglas" }));
      await waitFor(() => expect(writes).toEqual([{ revision: 0, rules: [{ event: "Received", conditions: [],
        actions: [{ kind: "RequestApproval", roleId }] }] }]));
      await waitFor(() => expect(screen.getByRole("button", { name: "Historial" })).not.toHaveAttribute("aria-disabled", "true"));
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
    const save = await screen.findByRole("button", { name: "Guardar reglas" });
    const picker = () => screen.getByRole("button", { name: /Valor.*Opción no disponible/u });
    expect(screen.getByText("Opción no disponible, Norte")).toBeVisible();
    await user.click(save);
    expect(await screen.findByText("Completá esta condición.")).toBeVisible();
    expect(picker()).toBeVisible();
    expect(writes).toEqual([]);
    await user.click(picker());
    await user.click(await screen.findByRole("option", { name: "Oeste" }));
    await user.keyboard("{Escape}");
    await user.click(save);
    expect(writes).toEqual([]);
    await user.click(picker());
    await user.click(await screen.findByRole("option", { name: "Opción no disponible" }));
    await user.keyboard("{Escape}");
    await user.click(save);
    await waitFor(() => expect(writes).toEqual([{ revision: 0, rules: [{ event: "Received",
      conditions: [{ fieldId, operator: "in", values: [live, replacement] }], actions: [{ kind: "NotifySubmitter", text: "Se recibió la visita." }] }] }]));
  });

  it("mantiene el mensaje precargado si el servidor exige Ver respuestas al guardarlo", async () => {
    setup({ ...suggested, suggestedRules: [{ event: "Received", conditions: [],
      actions: [{ kind: "NotifySubmitter", text: `Dato: {${fieldId}}` }] }] });
    server.use(http.put(api, () => HttpResponse.json({ code: "Forms.Rules.RecordsReadRequired",
      detail: "Para guardar esta regla necesitás Ver respuestas.",
    }, { status: 403 })));
    const { user } = mountForms(formsMember(["formrules.manage"], ["forms"]), path);
    await user.click(await screen.findByRole("button", { name: "Guardar reglas" }));
    expect(await screen.findByText("Para guardar esta regla necesitás Ver respuestas.")).toBeVisible();
    expect(screen.getByText("Observaciones", { selector: "strong" })).toBeVisible();
  });

  it("muestra el acceso prohibido sin pedir las sugerencias sin Administrar reglas", async () => {
    const reads: string[] = [];
    server.use(http.get(api, () => { reads.push(api); return HttpResponse.json(suggested); }));
    mountForms(formsMember(["forms.read", "forms.manage"], ["forms"]), path);
    expect(await screen.findByText("No tenés permiso.")).toBeVisible();
    expect(reads).toEqual([]);
  });
});
