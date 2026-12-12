import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { server } from "@/test/mocks/server";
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
      current = { ...current, revision: written.revision + 1, rules: written.rules };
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

  it("marca una opción dada de baja con el texto del servidor y mantiene lo escrito", async () => {
    const edited: FormRulesResponse = { ...initial,
      questions: [{ fieldId, type: "Choice", label: "Proveedor", hasCatalogOptions: true }],
      selectedOptions: { ...initial.selectedOptions, questionOptions: [{ fieldId, id: roleId, label: "Aceros Rosario", available: false }] },
      rules: [{ event: "Received", conditions: [{ fieldId, operator: "in", values: [roleId] }],
        actions: [{ kind: "NotifySubmitter", text: "Recibimos {number}." }] }],
    };
    setup(edited);
    server.use(http.put(api, () => HttpResponse.json({ code: "Forms.Rules.OptionUnavailable", errors: {
      "rules[0].conditions[0].values": ["«Aceros Rosario» ya no está disponible. Elegí otra opción."],
    } }, { status: 400 })));
    const { user } = mountForms(formsMember(["formrules.manage"], ["forms"]), path);
    await user.click(await screen.findByRole("button", { name: "Editar la regla 1" }));
    expect(await screen.findByText("«Aceros Rosario» ya no está disponible.")).toBeVisible();
    const message = screen.getByRole("textbox", { name: "Mensaje" });
    await user.type(message, " ¡Gracias!");
    await user.click(screen.getByRole("button", { name: "Guardar reglas" }));
    expect(await screen.findByText("«Aceros Rosario» ya no está disponible. Elegí otra opción.")).toBeVisible();
    expect(message).toHaveTextContent("¡Gracias!");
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
