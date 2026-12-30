import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { AppProviders } from "@/app/providers";
import { queryClient } from "@/shared/api/queryClient";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { ActionDetails } from "./ActionDetails";
import { ActionView } from "./ActionView";
import type { ActionState, Proposal, ViewMessages } from "./view";

const copy: ViewMessages = {
  unavailable: "Acción no disponible", editRows: "Corregí en la aplicación", invalid: "Dato inválido",
  cancel: "Cancelar", open: "Abrir en la aplicación", review: "Revisar", refresh: "Revisar cambios",
  pending: "Enviando…", before: "Antes", after: "Ahora", changes: "Qué cambia",
  operations: { add: "Se agrega", remove: "Se quita", change: "Se modifica" },
  done: "Hecha", unconfirmed: "Sin confirmar", check: "Verificá en la aplicación", noChanges: "No se guardaron cambios.",
  remaining: (seconds) => `Esperá ${seconds} s`,
  reasons: { accessLost: "Sin permiso", expired: "Conexión vencida", moduleOff: "Módulo apagado",
    clientDenied: "Claude no permitió continuar", secondPrompt: "No se puede pedir otro permiso", unsupported: "Vista incompatible" },
};
const intent = vi.fn();
const edit = vi.fn();
function view(state: ActionState) {
  return <AppProviders><ActionView model={state} messages={copy} onIntent={intent} onEdit={edit} /></AppProviders>;
}

const invite: Proposal = {
  id: "users.invite", version: 1, title: "Invitar usuario", button: "Invitar", effect: "Recibirá un correo.",
  confirmIn: "chat", connectionName: "Don Domingo",
  fields: [
    { name: "email", fieldName: "Correo", type: "email", required: true },
    { name: "company", fieldName: "Empresa", type: "record", required: false },
    { name: "companyRoles", fieldName: "Roles", type: "choices", required: false, dependsOn: "company" },
  ],
  values: [{ field: "email", value: "ana@example.test" }], details: ["Responder formularios"],
};
const role: Proposal = {
  id: "roles.edit", version: 1, title: "Editar rol", button: "Guardar cambios", effect: "", confirmIn: "screen",
  fields: [{ name: "name", fieldName: "Nombre", type: "text", required: true }],
  values: [{ field: "name", value: "Nuevo", before: "Original" }],
};
const remove: Proposal = {
  id: "users.remove", version: 1, title: "Quitar persona", button: "Quitar", effect: "Conserva su cuenta personal.",
  target: { label: "Ana", detail: "Norte" }, confirmIn: "screen", fields: [], values: [], details: ["Pierde los accesos"],
};
const cases = [
  { proposal: invite, issue: { code: "Rejected", field: "companyRoles", message: "No podés asignar Dueño" } },
  { proposal: role, issue: { code: "Repeated", field: "name", message: "El nombre ya existe" } },
  { proposal: remove, issue: { code: "Conflict", message: "Los accesos cambiaron" } },
];
const company = { value: "n", label: "Norte" };

beforeEach(() => { queryClient.clear(); localStorage.clear(); intent.mockClear(); edit.mockClear(); });

describe.each(cases)("$proposal.id", ({ proposal, issue }) => {
  it("preparada solo permite revisar y abrir la aplicación", async () => {
    render(view({ viewVersion: 1, state: "ready", proposal }));
    expect(screen.getByRole("button", { name: proposal.button })).toBeDisabled();
    expect(intent).not.toHaveBeenCalled();
    const open = screen.getByRole("button", { name: copy.open });
    open.focus();
    await userEvent.setup().keyboard("{Enter}");
    expect(intent).toHaveBeenCalledExactlyOnceWith("open");
  });
  it("revisar bloquea la acción y conserva Cancelar hasta recibir otra revisión", () => {
    const { rerender } = render(view({ viewVersion: 1, state: "review", proposal, issues: [issue] }));
    expect(screen.getByText(issue.message)).toBeVisible();
    expect(screen.getByRole("button", { name: proposal.button })).toBeDisabled();
    expect(screen.getByRole("button", { name: copy.cancel })).toBeEnabled();
    rerender(view({ viewVersion: 1, state: "ready", proposal }));
    expect(screen.queryByText(issue.message)).toBeNull();
    expect(intent).not.toHaveBeenCalled();
  });
  it("enviando impide el segundo toque", () => {
    render(view({ viewVersion: 1, state: "sending", proposal }));
    expect(screen.getByRole("region", { name: proposal.title })).toHaveAttribute("aria-busy", "true");
    for (const button of screen.getAllByRole("button")) {
      expect(button).toBeDisabled();
      fireEvent.click(button);
    }
    expect(intent).not.toHaveBeenCalled();
  });
  it("hecha solo muestra el resultado autorizado", () => {
    const { rerender } = render(view({ viewVersion: 1, state: "sending", proposal }));
    rerender(view({ viewVersion: 1, state: "done", summary: "Resultado comprobado" }));
    expect(screen.getByText("Resultado comprobado")).toBeVisible();
    expect(screen.queryByRole("button")).toBeNull();
  });
  it.each(["clientDenied", "secondPrompt"] as const)("ante %s previo al envío aclara que no se guardó y solo deja abrir la aplicación", (reason) => {
    const { rerender } = render(view({ viewVersion: 1, state: "ready", proposal }));
    rerender(view({ viewVersion: 1, state: "blocked", reason }));
    expect(screen.getByText(copy.reasons[reason])).toBeVisible();
    expect(screen.getByText(copy.noChanges)).toBeVisible();
    expect(screen.queryByText(proposal.title)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: copy.open }));
    expect(intent).toHaveBeenCalledExactlyOnceWith("open");
  });
  it("el bloqueo retira los datos y el botón", () => {
    const { rerender } = render(view({ viewVersion: 1, state: "ready", proposal }));
    rerender(view({ viewVersion: 1, state: "blocked", reason: "accessLost" }));
    expect(screen.getByText(copy.reasons.accessLost)).toBeVisible();
    expect(screen.queryByText(proposal.title)).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });
  it("sin confirmar no indica éxito ni ofrece reenvío", () => {
    const { rerender } = render(view({ viewVersion: 1, state: "sending", proposal }));
    rerender(view({ viewVersion: 1, state: "unconfirmed", currentSummary: "Estado actual" }));
    expect(screen.getByText(copy.unconfirmed)).toBeVisible();
    expect(screen.queryByText(copy.done)).toBeNull();
    expect(screen.queryByText(copy.noChanges)).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
    expect(intent).not.toHaveBeenCalled();
  });
});

it.each(["accessLost", "expired", "moduleOff", "unsupported"] as const)("ante %s no asegura que no hubo cambios", (reason) => {
  render(view({ viewVersion: 1, state: "blocked", reason }));
  expect(screen.getByText(copy.reasons[reason])).toBeVisible();
  expect(screen.queryByText(copy.noChanges)).toBeNull();
});

it.each(["ready", "review", "sending"] as const)("Invitar en %s distingue roles vacíos de no resueltos sin ocultar el error", (state) => {
  const proposal: Proposal = { ...invite, fields: [...invite.fields,
    { name: "roles", fieldName: "Roles de organización", type: "choices", required: false },
  ] };
  const issue = { ...cases[0]!.issue, field: "roles" };
  const model: ActionState = state === "review"
    ? { viewVersion: 1, state, proposal, issues: [issue] } : { viewVersion: 1, state, proposal };
  const roles = { noneLabel: "Ninguno", options: [{ value: "r", label: "Lectura" }] };
  const controls = { company: { selected: [company] }, companyRoles: roles, roles };
  render(<AppProviders><ActionView model={model} messages={copy} controls={controls} onEdit={edit} onIntent={intent} /></AppProviders>);
  const picker = screen.getByRole("button", { name: "Roles Ninguno" });
  expect(picker).toHaveTextContent("Ninguno");
  if (state === "sending") expect(picker).toBeDisabled();
  else expect(picker).toBeEnabled();
  if (state === "review") {
    expect(screen.getByRole("button", { name: "Roles de organización Ninguno" })).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText(issue.message)).toBeVisible();
    expect(screen.getByRole("button", { name: invite.button })).toBeDisabled();
  }
});

it("Invitar no presume roles vacíos si falta la empresa, la marca del adaptador o las opciones", () => {
  const options = [{ value: "r", label: "Lectura" }];
  const remote = { search: "", onSearch: vi.fn(), onLoadMore: vi.fn(), onRetry: vi.fn(), hasMore: false, loading: true, error: null };
  const { rerender } = render(view({ viewVersion: 1, state: "ready", proposal: invite }));
  for (const controls of [
    { company: {}, companyRoles: { noneLabel: "Ninguno", options } },
    { company: { selected: [company] }, companyRoles: { options } },
    { company: { selected: [company] }, companyRoles: { noneLabel: "Ninguno", options: [] } },
    { company: { selected: [company] }, companyRoles: { noneLabel: "Ninguno", options, remote } },
    { company: { selected: [company] }, companyRoles: { noneLabel: "Ninguno", options, remote: { ...remote, loading: false, error: new Error() } } },
  ]) {
    rerender(<AppProviders><ActionView model={{ viewVersion: 1, state: "ready", proposal: invite }}
      messages={copy} controls={controls} onEdit={edit} onIntent={intent} /></AppProviders>);
    expect(screen.getByRole("button", { name: /^Roles/ })).not.toHaveTextContent("Ninguno");
  }
});

it("Quitar distingue homónimos con el detalle autorizado vigente y omite lo que falta", () => {
  function member(detail?: string | null, targetDetailTitle?: string) {
    const proposal = { ...remove, target: { label: "Ana", detail } };
    return <AppProviders><ActionView model={{ viewVersion: 1, state: "ready", proposal }}
      messages={{ ...copy, targetTitle: "Persona", targetDetailTitle }} destructive onEdit={edit} onIntent={intent} /></AppProviders>;
  }
  const { rerender } = render(member("Norte", "Empresas"));
  expect(screen.getByText("Persona").nextElementSibling).toHaveTextContent("Ana");
  expect(screen.getByText("Empresas").nextElementSibling).toHaveTextContent("Norte");
  expect(screen.queryByText(/Correo|@|users\.remove/)).toBeNull();
  const detail = "Correo · ana@example.test\nEmpresas · Sur";
  rerender(member(detail));
  expect(screen.getByText(/ana@example.test/).textContent).toBe(detail);
  expect(screen.queryByText("Norte")).toBeNull();
  rerender(member(null, "Empresas"));
  expect(screen.getByText("Ana")).toBeVisible();
  expect(screen.queryByText(/Correo|@|Empresas|Sur|users\.remove/)).toBeNull();
});

it("al cambiar de empresa pide limpiar sus roles en la misma edición", async () => {
  const user = userEvent.setup();
  render(<AppProviders><ActionView messages={copy} model={{ viewVersion: 1, state: "ready", proposal: invite }}
    controls={{ company: { options: [{ value: "n", label: "Norte" }] } }} onEdit={edit} onIntent={intent} /></AppProviders>);
  expect(screen.getByRole("button", { name: /^Roles/ })).toBeDisabled();
  await user.click(screen.getByRole("button", { name: /^Empresa/ }));
  await user.click(await screen.findByRole("option", { name: /Norte/ }));
  expect(edit).toHaveBeenCalledExactlyOnceWith({ field: "company", value: "n", clear: ["companyRoles"] });
});

it("elegir la misma empresa conserva sus roles y elegir Ninguna los limpia", async () => {
  const user = userEvent.setup();
  const proposal = { ...invite, values: [
    { field: "company", value: "n" },
    { field: "companyRoles", value: { op: "add", id: "r" }, label: "Lectura" },
  ] };
  render(<AppProviders><ActionView messages={copy} model={{ viewVersion: 1, state: "ready", proposal }}
    controls={{ company: { options: [{ value: "n", label: "Norte" }], noneLabel: "Ninguna" } }}
    onEdit={edit} onIntent={intent} /></AppProviders>);
  const company = screen.getByRole("button", { name: "Empresa Norte" });
  await user.click(company);
  await user.click(await screen.findByRole("option", { name: /Norte/ }));
  expect(edit).not.toHaveBeenCalled();
  expect(screen.getByRole("button", { name: "Roles Lectura" })).toBeEnabled();
  await user.click(company);
  await user.click(await screen.findByRole("option", { name: /Ninguna/ }));
  expect(edit).toHaveBeenCalledExactlyOnceWith({ field: "company", value: null, clear: ["companyRoles"] });
});

const userEdit: Proposal = { ...invite, id: "users.edit", title: "Editar persona", fields: invite.fields.slice(1), values: [] };

it("al editar sin operación de empresa usa la selección vigente y solo limpia al cambiar", async () => {
  const user = userEvent.setup();
  const options = [company, { value: "s", label: "Sur" }];
  render(<AppProviders><ActionView messages={copy} model={{ viewVersion: 1, state: "ready", proposal: userEdit }}
    controls={{ company: { selected: [company], options } }} kind="edit" onEdit={edit} onIntent={intent} /></AppProviders>);
  const current = screen.getByRole("button", { name: "Empresa Norte" });
  expect(screen.getByRole("button", { name: /^Roles/ })).toBeEnabled();
  await user.click(current);
  await user.click(await screen.findByRole("option", { name: /Norte/ }));
  expect(edit).not.toHaveBeenCalled();
  await user.click(current);
  await user.click(await screen.findByRole("option", { name: /Sur/ }));
  expect(edit).toHaveBeenCalledExactlyOnceWith({ field: "company", value: "s", clear: ["companyRoles"] });
});

it.each([
  { reason: "nula", value: null },
  { reason: "sin resolver", value: "privada" },
  { reason: "con error", value: "n", error: "Ya no está disponible" },
  { reason: "con duda", value: "n", doubt: "Hay dos empresas" },
])("al editar bloquea Roles si la empresa está $reason", ({ value, error, doubt }) => {
  const proposal = { ...userEdit, values: [{ field: "company", value, doubt }] };
  const issues = error ? [{ field: "company", code: "Unavailable", message: error }] : [];
  render(<AppProviders><ActionView messages={copy} model={{ viewVersion: 1, state: "review", proposal, issues }}
    controls={{ company: { selected: [company] }, companyRoles: { noneLabel: "Ninguno", options: [{ value: "r", label: "Lectura" }] } }}
    kind="edit" onEdit={edit} onIntent={intent} /></AppProviders>);
  expect(screen.getByRole("button", { name: /^Roles/ })).toBeDisabled();
  expect(screen.getByRole("button", { name: /^Roles/ })).not.toHaveTextContent("Ninguno");
  if (value !== "n") expect(screen.queryByRole("button", { name: "Empresa Norte" })).toBeNull();
  expect(screen.queryByText(/privada/)).toBeNull();
});

it("Invitar con roles muestra los permisos concedidos sin repetirlos como cambios", () => {
  const proposal = { ...invite, values: [
    ...invite.values,
    { field: "company", value: "n", label: "Norte" },
    { field: "companyRoles", value: { op: "add", id: "r" }, label: "Lectura" },
  ] };
  render(<AppProviders><ActionView messages={copy} model={{ viewVersion: 1, state: "ready", proposal }}
    kind="create" onEdit={edit} onIntent={intent} /></AppProviders>);
  expect(screen.getByText("Responder formularios")).toBeVisible();
  expect(screen.queryByText(copy.changes)).toBeNull();
});

function editPermissions(values: Proposal["values"]) {
  const proposal: Proposal = { ...role, values,
    fields: [{ name: "permissions", type: "choices", fieldName: "Permisos", required: true }],
  };
  const controls = { permissions: { selected: [{ value: "id-actual", label: "Administrar" }] } };
  render(<AppProviders><ActionView messages={copy} model={{ viewVersion: 1, state: "ready", proposal }}
    controls={controls} kind="edit" onEdit={edit} onIntent={intent} /></AppProviders>);
}

it.each([undefined, "Administrar", "Obsoleto"])("Editar rol identifica la baja por su etiqueta vigente aunque reciba %s", (label) => {
  editPermissions([
    { field: "permissions", value: { op: "remove", id: "id-actual" }, label, before: label },
    { field: "permissions", value: { op: "add", id: "id-nuevo" }, label: "Consultar" },
  ]);
  expect(screen.getByText(copy.operations.remove).nextElementSibling).toHaveTextContent("Administrar");
  expect(screen.getByText(copy.operations.add).nextElementSibling).toHaveTextContent("Consultar");
  expect(screen.queryByText(/id-actual|id-nuevo|Obsoleto/)).toBeNull();
  expect(screen.queryByText(copy.after)).toBeNull();
  expect(screen.queryByText(copy.before)).toBeNull();
});

it.each([
  { op: "add", id: "id-actual", label: "Administrar" },
  { op: "remove", id: "id-ausente", label: "Consultar" },
])("Editar rol omite $op de $id cuando no cambia el conjunto", ({ op, id, label }) => {
  editPermissions([{ field: "permissions", value: { op, id }, label }]);
  expect(screen.getByRole("button", { name: "Permisos Administrar" })).toBeVisible();
  expect(screen.queryByText(copy.changes)).toBeNull();
});

it("identifica el cambio de fila con la etiqueta autorizada y sin mostrar la clave", () => {
  const proposal: Proposal = { ...role,
    fields: [{ name: "rows", type: "items", fieldName: "Filas", required: true, itemKey: "code",
      itemFields: [{ name: "name", fieldName: "Nombre", type: "text", required: true }] }],
    values: [{ field: "rows", value: { op: "change", key: "privada", row: { name: "Nueva" } }, label: "Sede", before: "Sede" }],
  };
  render(view({ viewVersion: 1, state: "ready", proposal }));
  expect(screen.getByText(copy.operations.change).nextElementSibling).toHaveTextContent("Sede");
  expect(screen.queryByText("privada")).toBeNull();
});

it("la comparación espera el formato de ambos teléfonos y oculta identificaciones sin tipo", async () => {
  const proposal: Proposal = { ...role, fields: [
    { name: "phone", type: "phone", fieldName: "Teléfono", required: true },
    { name: "number", type: "taxId", fieldName: "Documento", required: true },
  ], values: [
    { field: "phone", before: "+5491123456788", value: "+5491123456789" },
    { field: "number", before: "20123456786", value: "30712345671" },
  ] };
  const { rerender } = render(<AppProviders><ActionDetails messages={copy} proposal={proposal} /></AppProviders>);
  expect(screen.queryAllByText(/2345-?678[89]/)).toHaveLength(0);
  expect(await screen.findByText("011 15-2345-6789")).toBeVisible();
  expect(screen.getByText("011 15-2345-6788")).toBeVisible();
  expect(screen.queryByText("Documento")).toBeNull();
  rerender(<AppProviders><ActionDetails messages={copy} proposal={proposal}
    controls={{ number: { taxType: referenceDataFixture().taxIdTypes[0] } }} /></AppProviders>);
  expect(screen.getByText("20-12345678-6")).toBeVisible();
  expect(screen.getByText("30-71234567-1")).toBeVisible();
});

it("distingue una pérdida de acceso de los permisos concedidos", () => {
  render(<AppProviders><ActionView messages={{ ...copy, detailsTitle: "Qué pierde al salir" }}
    model={{ viewVersion: 1, state: "ready", proposal: remove }} destructive onEdit={edit} onIntent={intent} /></AppProviders>);
  expect(screen.getByRole("heading", { name: "Qué pierde al salir" })).toBeVisible();
  expect(screen.getByText("Pierde los accesos").querySelector("svg")).toBeNull();
});

it("revisar una baja no quita a la persona", () => {
  render(view({ viewVersion: 1, state: "review", proposal: remove, issues: [cases[2]!.issue] }));
  fireEvent.click(screen.getByRole("button", { name: copy.refresh }));
  expect(intent).toHaveBeenCalledExactlyOnceWith("review");
});

it("no infiere el valor anterior y oculta cambios idénticos", () => {
  const { rerender } = render(view({ viewVersion: 1, state: "ready", proposal: role }));
  expect(screen.getByText("Original")).toBeVisible();
  for (const before of [null, "Nuevo"]) {
    rerender(view({ viewVersion: 1, state: "ready", proposal: { ...role, values: [{ field: "name", value: "Nuevo", before }] } }));
    expect(screen.queryByText(copy.before)).toBeNull();
  }
});

it("la espera de cuota y el error son accesibles", async () => {
  const { container } = render(view({ viewVersion: 1, state: "review", proposal: role,
    issues: [{ code: "Quota", message: "Muchos pedidos", retryAfterSeconds: 12 }] }));
  expect(screen.getByText(copy.remaining(12))).toBeVisible();
  expect(screen.queryByRole("button", { name: copy.refresh })).toBeNull();
  expect((await axe(container)).violations).toEqual([]);
});
