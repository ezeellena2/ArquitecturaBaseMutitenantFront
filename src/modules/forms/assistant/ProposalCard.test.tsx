import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { MemoryRouter } from "react-router";
import { beforeEach, expect, it, vi } from "vitest";
import { changeCulture, configureI18n } from "@/shared/i18n";
import type { ModuleAssistantProposalProps } from "@/shared/modules/types";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { server } from "@/test/mocks/server";
import { renderWithProviders } from "@/test/utils/renderWithProviders";
import { formsMember } from "../test/support";
import { ProposalCard } from "./ProposalCard";

const turnId = "00000000-0000-4000-8000-000000000041";
const proposalId = "00000000-0000-4000-8000-000000000042";
const formId = "00000000-0000-4000-8000-000000000043";
const receiverId = "00000000-0000-4000-8000-000000000044";
const blockId = "00000000-0000-4000-8000-000000000045";
const templateId = "00000000-0000-4000-8000-000000000046";
const choiceId = "00000000-0000-4000-8000-000000000047";
const proposal = { id: proposalId, kind: "form", turnId, state: "new",
  content: { name: "Recepción de remitos", prefix: "REM", titles: [], audience: "Employees", submitLabel: "Enviar", questions: [
    { fieldId: receiverId, type: "ShortText", label: "Quién lo recibió", required: true, options: [] },
    { fieldId: blockId, type: "Rows", label: "Productos", required: false, options: [], rows: { minRows: 1, maxRows: 1 } },
    { fieldId: formId, type: "Choice", label: "Estado del producto", required: false, rowsOf: blockId, options: [{ choiceId, label: "Íntegro" }] },
  ] } } satisfies ModuleAssistantProposalProps["proposal"];

beforeEach(async () => {
  await configureI18n(referenceDataFixture().cultures);
  await changeCulture("es-AR");
});

function renderProposal(value: ModuleAssistantProposalProps["proposal"], permissions: Parameters<typeof formsMember>[0] = ["forms.manage"]) {
  const designer = formsMember(permissions, ["forms", "assistant"]);
  const me = { ...designer, effectivePermissions: { ...designer.effectivePermissions,
    organization: [...designer.effectivePermissions.organization, "assistant.use"] } };
  return renderWithProviders(<MemoryRouter><ProposalCard proposal={value} /></MemoryRouter>, { as: "business-e6-admin", me });
}

it("permite revisar antes de que crear envíe el turno sellado y muestre el borrador real", async () => {
  const create = vi.fn();
  server.use(http.post("/api/organization/forms/assistant-proposals", async ({ request }) => {
    create(await request.json(), request.headers.get("Idempotency-Key"));
    return HttpResponse.json({ id: formId }, { status: 201 });
  }));
  const user = userEvent.setup();
  const revised = { ...proposal, changedQuestionIds: [receiverId] };
  renderProposal(revised);
  expect(await screen.findByText("REM")).toBeVisible();
  const questions = await screen.findByRole("table", { name: "3 preguntas" });
  // Las columnas miden lo que llevan y ninguna parte sus palabras: ni anchos fijos ni el corte en cualquier letra.
  expect(questions).not.toHaveClass("table-fixed");
  for (const cell of within(questions).getAllByRole("cell")) expect(cell).not.toHaveClass("[overflow-wrap:anywhere]");
  const receiver = within(questions).getByRole("row", { name: /1 Quién lo recibió/ });
  expect(within(receiver).getByText("Nueva")).toBeVisible();
  expect(within(receiver).getByText("Texto corto")).toBeVisible();
  expect(within(receiver).getByText("Sí")).toBeVisible();
  // En una tarjeta angosta no entra Obligatoria: va con la pregunta, y la columna vuelve con más ancho.
  expect(within(receiver).getByText(", Obligatoria").parentElement).toHaveClass("@lg:hidden");
  expect(within(questions).getByRole("columnheader", { name: "Obligatoria" })).toHaveClass("hidden", "@lg:table-cell");
  expect(within(within(questions).getByRole("row", { name: /2\.1 Estado del producto/ })).queryByText(", Obligatoria")).not.toBeInTheDocument();
  // Las opciones van siempre en su columna, sin una segunda línea en la celda de la pregunta (263).
  const headers = within(questions).getAllByRole("columnheader");
  const options = headers.findIndex((header) => header.textContent === "Opciones");
  expect(headers[options]).not.toHaveClass("hidden");
  const stateCells = within(within(questions).getByRole("row", { name: /2\.1 Estado del producto.*Íntegro/ })).getAllByRole("cell");
  expect(stateCells.map((cell) => cell.textContent)).toEqual(["2.1", "Estado del producto", "Elegir una", "Íntegro", "No"]);
  expect(stateCells[options]).toHaveTextContent("Íntegro");
  await user.click(await screen.findByRole("button", { name: "Ver cómo queda" }));
  const preview = await screen.findByRole("dialog", { name: "Cómo queda · Recepción de remitos" });
  expect(within(preview).queryByRole("table")).not.toBeInTheDocument();
  expect(within(preview).getByText("Quién lo recibió")).toBeVisible();
  await user.click(within(preview).getByRole("button", { name: "Continuar" }));
  expect(within(preview).getByText(/Estado del producto/u)).toBeVisible();
  expect(within(preview).getByText("Elegí una opción")).toBeVisible();
  expect(create).not.toHaveBeenCalled();
  await user.click(within(preview).getByRole("button", { name: "Cerrar" }));
  await user.click(screen.getByRole("button", { name: "Crear borrador" }));
  await waitFor(() => expect(create).toHaveBeenCalledExactlyOnceWith({ turnId, proposalId }, expect.any(String)));
  expect(await screen.findByRole("link", { name: "Abrir borrador" })).toHaveAttribute("href", expect.stringContaining(formId));
  expect(screen.queryByText("Quién lo recibió")).not.toBeInTheDocument();
});

it("sin ninguna pregunta con opciones no muestra la columna Opciones", async () => {
  renderProposal({ ...proposal, content: { ...proposal.content, questions: proposal.content.questions.slice(0, 1) } });
  const questions = await screen.findByRole("table", { name: "1 pregunta" });
  expect(within(questions).getAllByRole("columnheader").map((header) => header.textContent)).toEqual(["N.º", "Pregunta", "Tipo", "Obligatoria"]);
  expect(within(questions).getAllByRole("cell")).toHaveLength(4);
});

it("conserva la tarjeta cuando falta el turno y deja indisponible la escritura", async () => {
  renderProposal({ ...proposal, turnId: undefined });
  expect(await screen.findByText("Ya no disponible")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Crear borrador" })).not.toBeInTheDocument();
});

it("pone la muestra en su pregunta y sólo ofrece la plantilla al conservar ambos permisos", async () => {
  const detail = vi.fn();
  const copy = vi.fn();
  server.use(
    http.get(`/api/organization/forms/templates/${templateId}`, () => {
      detail();
      return HttpResponse.json({ id: templateId, name: "Remito de materiales", versionNumber: 2,
        suggestedPrefix: "MAT", questions: [], catalogs: [], rules: [] });
    }),
    http.get(`/api/organization/forms/templates/${templateId}/use-proposal`, () =>
      HttpResponse.json({ name: "Remito de materiales", prefix: "MAT" })),
    http.post(`/api/organization/forms/templates/${templateId}/use`, () => {
      copy();
      return HttpResponse.json({ id: formId }, { status: 201 });
    }),
  );
  const example = { ...proposal, content: { ...proposal.content,
    reading: { recognition: "Remito de materiales", writtenByAi: true, fields: [], duplicateFieldIds: [] },
    samples: [
      { fieldId: receiverId, label: "Quién lo recibió", state: "Read", validationCodes: [], proposed: { kind: "text", text: "Lucía Fernández" } },
      { fieldId: templateId, label: "Otro dato", state: "Read", validationCodes: [], proposed: { kind: "text", text: "Muestra sin pregunta" } },
    ],
    similarTemplate: { id: templateId, name: "Remito de materiales", versionNumber: 2 },
  } } satisfies ModuleAssistantProposalProps["proposal"];
  const user = userEvent.setup();
  const authorized = renderProposal(example, ["forms.read", "forms.manage"]);
  expect(await screen.findByText("Lee documentos")).toBeVisible();
  const questions = screen.getByRole("table", { name: "3 preguntas" });
  expect(within(questions).getByRole("columnheader", { name: "Leído en el ejemplo" })).toBeVisible();
  expect(within(questions).getByRole("row", { name: /Quién lo recibió.*Lucía Fernández/u })).toBeVisible();
  expect(screen.queryByText("Muestra sin pregunta")).not.toBeInTheDocument();
  expect(detail).not.toHaveBeenCalled();
  await user.click(screen.getByRole("button", { name: "Usar la plantilla" }));
  expect(await screen.findByRole("dialog", { name: /Remito de materiales/u })).toBeVisible();
  expect(detail).toHaveBeenCalledOnce();
  expect(copy).not.toHaveBeenCalled();
  authorized.unmount();

  const onlyDesigner = renderProposal(example, ["forms.manage"]);
  expect(await screen.findByText("Lucía Fernández")).toBeVisible();
  expect(screen.queryByText("Remito de materiales")).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Usar la plantilla" })).not.toBeInTheDocument();
  onlyDesigner.unmount();

  renderProposal(example, ["forms.read"]);
  expect(await screen.findByText("Ya no disponible")).toBeVisible();
  expect(screen.queryByText("Lucía Fernández")).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Usar la plantilla" })).not.toBeInTheDocument();
});

it("muestra el mapeo y sólo las tres filas de ejemplo de la planilla en el hilo", async () => {
  renderProposal({ ...proposal, kind: "catalogImport", catalogId: formId, content: {
    name: "Proveedores", source: "Manual", valueType: "Text", total: 86,
    fields: [{ key: "taxId", name: "CUIT", type: "Text" }, { key: "region", name: "Zona", type: "Text" }],
    columns: [{ key: "code", column: 1 }, { key: "text", column: 1 }, { key: "taxId", column: 27, header: "Identificador fiscal" }],
    rows: [
      { code: "Uno", text: "Uno", fields: { taxId: "20-00000000-0", region: null } },
      { code: "Dos", text: "Dos" }, { code: "Tres", text: "Tres" }, { code: "Cuatro", text: "Cuatro" },
    ],
  } }, ["formcatalogs.manage"]);
  expect(await screen.findByText("Texto · 2 campos · 86 filas")).toBeVisible();
  expect(screen.getByText("Columna A", { exact: true })).toBeVisible();
  expect(screen.getByText("Columna AA · Identificador fiscal", { exact: true })).toBeVisible();
  const sample = screen.getByRole("table", { name: "Filas de muestra" });
  expect(within(sample).getByRole("columnheader", { name: "Código y opción" })).toBeVisible();
  expect(within(sample).getByText("Uno")).toBeVisible();
  expect(within(sample).queryByText("Cuatro")).not.toBeInTheDocument();
  expect(screen.getByText("y 83 filas más")).toBeVisible();
  expect(screen.getByRole("link", { name: "Revisar la importación" })).toBeVisible();
});

it("mantiene compacta la tarjeta reemplazada y oculta las preguntas si se pierde el permiso", async () => {
  const replaced = renderProposal({ ...proposal, state: "replaced" });
  expect(await screen.findByText("Reemplazada")).toBeVisible();
  expect(screen.queryByText("Quién lo recibió")).not.toBeInTheDocument();
  replaced.unmount();
  renderProposal(proposal, []);
  expect(await screen.findByText("Ya no tenés permiso para usar esta propuesta.")).toBeVisible();
  expect(screen.queryByText("Quién lo recibió")).not.toBeInTheDocument();
});
