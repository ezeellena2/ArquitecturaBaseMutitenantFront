import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { moduleComposition } from "@/app/moduleComposition";
import { AppProviders } from "@/app/providers";
import { createQueryClient } from "@/shared/api/queryClient";
import { FormPreviewPhone } from "./FormPreviewPhone";
import { createEmptyQuestion, emptyNewFormDraft, type FormDraftState } from "../lib/formDraft";
import { questionReferenceId } from "../lib/formDraftLogic";
import { createRowsBlock } from "../lib/rows";

function mountPreview(draft: FormDraftState) {
  const client = createQueryClient({ queries: { retry: false } });
  return render(
    <AppProviders client={client} modules={moduleComposition}>
      <FormPreviewPhone draft={draft} />
    </AppProviders>,
  );
}

describe("FormPreviewPhone (E14 · F3)", () => {
  it("dibuja el encabezado, los subtítulos de sección, los tipos propios, «(opcional)» y el texto del botón final", async () => {
    const draft: FormDraftState = {
      name: "Visita a cliente",
      prefix: "VIS",
      audience: "Employees",
      submitLabel: "Mandar visita",
      items: [
        {
          itemKind: "question",
          question: {
            localKey: "q1",
            fieldId: "f1",
            kind: "ShortText",
            catalogMultiple: false,
            label: "Cliente",
            help: "Nombre comercial",
            required: true,
            maxLength: "",
            decimals: "0",
            minSelections: "1",
            maxSelections: "3",
            options: [],
            catalogId: null,
            catalogName: null,
            presentation: null,
          },
        },
        {
          itemKind: "title",
          title: { localKey: "t1", titleId: "st1", text: "Resultado de la visita" },
        },
        {
          itemKind: "question",
          question: {
            localKey: "q2",
            fieldId: "f2",
            kind: "YesNo",
            catalogMultiple: false,
            label: "¿Se concretó la venta?",
            help: "",
            required: false,
            maxLength: "",
            decimals: "0",
            minSelections: "1",
            maxSelections: "3",
            options: [],
            catalogId: null,
            catalogName: null,
            presentation: null,
          },
        },
        {
          itemKind: "question",
          question: {
            localKey: "q3",
            fieldId: "f3",
            kind: "MultiChoice",
            catalogMultiple: false,
            label: "Fallas",
            help: "",
            required: true,
            maxLength: "",
            decimals: "0",
            minSelections: "1",
            maxSelections: "3",
            options: [
              { localKey: "o1", choiceId: "c1", label: "Frío" },
              { localKey: "o2", choiceId: "c2", label: "Ruido" },
            ],
            catalogId: null,
            catalogName: null,
            presentation: null,
          },
        },
      ],
    };

    mountPreview(draft);

    const group = await screen.findByRole("group", { name: "Así lo ve quien lo recibe" });
    expect(await within(group).findByText("Elegí hasta 3")).toBeVisible();
    expect(within(group).getByText("Visita a cliente")).toBeVisible();
    expect(within(group).getByText("Cliente")).toBeVisible();
    expect(within(group).getByText("Nombre comercial")).toBeVisible();
    expect(within(group).getByText("Resultado de la visita")).toBeVisible();
    expect(within(group).getByText("¿Se concretó la venta? (opcional)")).toBeVisible();
    expect(within(group).getByText("Frío")).toBeVisible();
    expect(within(group).getByText("Ruido")).toBeVisible();
    expect(within(group).getByText("Mandar visita")).toBeVisible();
  });
});

it("separa las preguntas de archivo del formulario común y reserva Enviar para la última", async () => {
  const user = userEvent.setup();
  mountPreview({ ...emptyNewFormDraft("Enviar"), items: [
    { itemKind: "question", question: { ...createEmptyQuestion("ShortText"), label: "Nombre" } },
    { itemKind: "question", question: { ...createEmptyQuestion("Photo"), label: "Comprobante", photoSource: "CameraOnly", maxFiles: "2" } },
    { itemKind: "question", question: { ...createEmptyQuestion("Document"), label: "Factura" } },
  ] });
  await screen.findByText("Pantalla 1 de 3");
  expect(screen.queryByText("Comprobante (opcional)")).toBeNull();
  await user.click(screen.getByRole("button", { name: "Continuar" }));
  expect(screen.getByText("Sacar una foto")).toBeVisible();
  expect(screen.getByText("Hasta 2")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Continuar" }));
  expect(screen.getByText("Adjuntar documento")).toBeVisible();
  expect(screen.getByText("Enviar")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Atrás" }));
  expect(screen.getByText("Pantalla 2 de 3")).toBeVisible();
});

it.each(["Photo", "Document"] as const)("conserva el orden cuando hay un archivo %s intercalado", async (kind) => {
  const user = userEvent.setup();
  mountPreview({ ...emptyNewFormDraft("Enviar"), name: "Visita ficticia", items: [
    { itemKind: "question", question: { ...createEmptyQuestion("ShortText"), label: "Nombre" } },
    { itemKind: "question", question: { ...createEmptyQuestion(kind), label: "Comprobante" } },
    { itemKind: "question", question: { ...createEmptyQuestion("ShortText"), label: "Observaciones" } },
  ] });

  const preview = within(await screen.findByRole("group", { name: "Así lo ve quien lo recibe" }));
  expect(preview.getByText("Nombre (opcional)")).toBeVisible();
  expect(preview.queryByText("Observaciones (opcional)")).not.toBeInTheDocument();
  expect(preview.queryByText("Comprobante (opcional)")).not.toBeInTheDocument();

  await user.click(preview.getByRole("button", { name: "Continuar" }));
  const file = preview.getByText("Comprobante (opcional)");
  const notes = preview.getByText("Observaciones (opcional)");
  expect(file).toBeVisible();
  expect(notes).toBeVisible();
  expect(file.compareDocumentPosition(notes) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(preview.getByText("Enviar")).toBeVisible();
});

it("muestra una pregunta y su título con la respuesta seleccionada en la vista previa", async () => {
  const user = userEvent.setup();
  const visited = { ...createEmptyQuestion("YesNo"), label: "¿Visitaste al cliente?" };
  mountPreview({ ...emptyNewFormDraft("Enviar"), items: [
    { itemKind: "question", question: visited },
    { itemKind: "title", title: { localKey: "comment", titleId: null, text: "Resultado" } },
    { itemKind: "question", question: { ...createEmptyQuestion(), label: "Observaciones",
      visibleIf: [{ fieldId: questionReferenceId(visited), operator: "in", values: ["true"] }] } },
  ] });
  const preview = await screen.findByRole("group", { name: "Así lo ve quien lo recibe" });
  expect(within(preview).queryByText("Resultado")).not.toBeInTheDocument();
  await user.click(within(preview).getByRole("button", { name: "Sí" }));
  expect(within(preview).getByText("Resultado")).toBeVisible();
  expect(within(preview).getByText("Observaciones (opcional)")).toBeVisible();
  await user.click(within(preview).getByRole("button", { name: "No" }));
  expect(within(preview).queryByText("Observaciones (opcional)")).not.toBeInTheDocument();
});

it("navega desde un ítem final al cierre si se elige No y puede volver al mismo ítem", async () => {
  const user = userEvent.setup();
  const products = { ...createRowsBlock("Productos"), rows: { minRows: 0, maxRows: 2 } };
  mountPreview({ ...emptyNewFormDraft("Enviar"), name: "Pedido", items: [
    { itemKind: "question", question: products },
    { itemKind: "question", question: { ...createEmptyQuestion("Number"), label: "Cantidad", rowsOf: questionReferenceId(products) } },
  ] });
  expect(await screen.findByText("¿Agregás un ítem?")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Sí" }));
  await user.click(screen.getByRole("button", { name: "Continuar" }));
  expect(screen.getByText("Productos · ítem 1")).toBeVisible();
  expect(screen.getByText("¿Agregás otro ítem?")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "No" }));
  await user.click(screen.getByRole("button", { name: "Continuar" }));
  expect(screen.getByText("Tocá «Enviar» para mandar el formulario.")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Atrás" }));
  expect(screen.getByText("Productos · ítem 1")).toBeVisible();
});

it("muestra la pantalla de la pregunta abierta en el editor, la de un ítem si es del bloque, y al cerrarla vuelve al principio", async () => {
  const products = { ...createRowsBlock("Productos"), rows: { minRows: 0, maxRows: 2 } };
  const draft: FormDraftState = { ...emptyNewFormDraft("Enviar"), name: "Pedido", items: [
    { itemKind: "question", question: { ...createEmptyQuestion("ShortText"), label: "Cliente" } },
    { itemKind: "question", question: products },
    { itemKind: "question", question: { ...createEmptyQuestion("Number"), label: "Cantidad", localKey: "cantidad", rowsOf: questionReferenceId(products) } },
    { itemKind: "question", question: { ...createEmptyQuestion("LongText"), label: "Observaciones", localKey: "observaciones" } },
  ] };
  const client = createQueryClient({ queries: { retry: false } });
  const phone = (focusKey: string | null) => <AppProviders client={client} modules={moduleComposition}>
    <FormPreviewPhone draft={draft} focusKey={focusKey} />
  </AppProviders>;
  const { rerender } = render(phone(null));
  expect(await screen.findByText("Cliente (opcional)")).toBeVisible();

  for (const key of [products.localKey, "cantidad"]) {
    rerender(phone(key));
    expect(await screen.findByText("Productos · ítem 1")).toBeVisible();
  }
  rerender(phone("observaciones"));
  expect(screen.getByText("Observaciones (opcional)")).toBeVisible();

  rerender(phone(null));
  expect(screen.getByText("Cliente (opcional)")).toBeVisible();
});

it.each(["Photo", "Document"] as const)("termina en la pantalla de cierre con o sin el archivo final %s", async (kind) => {
  const user = userEvent.setup();
  const attach = { ...createEmptyQuestion("YesNo"), label: "¿Adjuntás un comprobante?" };
  const file = { ...createEmptyQuestion(kind), label: "Comprobante", visibleIf: [
    { fieldId: questionReferenceId(attach), operator: "in" as const, values: ["true"] },
  ] };
  mountPreview({ ...emptyNewFormDraft("Enviar"), items: [
    { itemKind: "question", question: attach },
    { itemKind: "title", title: { localKey: "files", titleId: null, text: "Adjuntos" } },
    { itemKind: "question", question: file },
  ] });

  await user.click(await screen.findByRole("button", { name: "No" }));
  expect(screen.queryByText("Adjuntos")).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Continuar" }));
  expect(screen.queryByText("Comprobante (opcional)")).not.toBeInTheDocument();
  expect(screen.getByText("Tocá «Enviar» para mandar el formulario.")).toBeVisible();

  await user.click(screen.getByRole("button", { name: "Atrás" }));
  await user.click(screen.getByRole("button", { name: "Sí" }));
  await user.click(screen.getByRole("button", { name: "Continuar" }));
  expect(screen.getByText("Adjuntos")).toBeVisible();
  expect(screen.getByText("Comprobante (opcional)")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Continuar" }));
  expect(screen.getByText("Tocá «Enviar» para mandar el formulario.")).toBeVisible();
});

it("mantiene el título compartido y la pregunta común aunque se saltee el archivo condicional", async () => {
  const user = userEvent.setup();
  const attach = { ...createEmptyQuestion("YesNo"), label: "¿Adjuntás un comprobante?" };
  const file = { ...createEmptyQuestion("Photo"), label: "Comprobante", visibleIf: [
    { fieldId: questionReferenceId(attach), operator: "in" as const, values: ["true"] },
  ] };
  mountPreview({ ...emptyNewFormDraft("Enviar"), items: [
    { itemKind: "question", question: attach },
    { itemKind: "title", title: { localKey: "details", titleId: null, text: "Detalles de la visita" } },
    { itemKind: "question", question: file },
    { itemKind: "question", question: { ...createEmptyQuestion("ShortText"), label: "Observaciones" } },
  ] });

  await user.click(await screen.findByRole("button", { name: "No" }));
  expect(screen.getByText("Detalles de la visita")).toBeVisible();
  expect(screen.queryByText("Observaciones (opcional)")).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Continuar" }));
  expect(screen.queryByText("Comprobante (opcional)")).not.toBeInTheDocument();
  expect(screen.getByText("Observaciones (opcional)")).toBeVisible();
  expect(screen.getByText("Enviar")).toBeVisible();
  expect(screen.queryByText("Tocá «Enviar» para mandar el formulario.")).not.toBeInTheDocument();

  await user.click(screen.getByRole("button", { name: "Atrás" }));
  await user.click(screen.getByRole("button", { name: "Sí" }));
  expect(screen.getByText("Detalles de la visita")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Continuar" }));
  expect(screen.queryByText("Detalles de la visita")).not.toBeInTheDocument();
  expect(screen.getByText("Comprobante (opcional)")).toBeVisible();
  expect(screen.queryByText("Observaciones (opcional)")).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Continuar" }));
  expect(screen.getByText("Observaciones (opcional)")).toBeVisible();
  expect(screen.getByText("Enviar")).toBeVisible();
});
