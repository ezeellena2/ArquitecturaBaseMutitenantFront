import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { moduleComposition } from "@/app/moduleComposition";
import { AppProviders } from "@/app/providers";
import { createQueryClient } from "@/shared/api/queryClient";
import { AppChromeProvider } from "@/shared/ui/app/AppChrome";
import { server } from "@/test/mocks/server";
import { choose, pickerName } from "@/test/picker";
import { QuestionEditor } from "./QuestionEditor";
import { createEmptyQuestion, splitEditorItems, type FormEditorItem } from "../lib/formDraft";
import { formLimits } from "../lib/formLimits";
import { appendRowsQuestion, createRowsBlock } from "../lib/rows";

function Harness({ initial, editable = true, filesAvailable = false, withoutAnswers = false }: {
  initial: readonly FormEditorItem[]; editable?: boolean; filesAvailable?: boolean; withoutAnswers?: boolean;
}) {
  const [items, setItems] = useState<readonly FormEditorItem[]>(initial);
  const split = splitEditorItems(items);
  return (
    <>
      <QuestionEditor items={items} onChange={setItems} editable={editable} filesAvailable={filesAvailable} maxFileMiB={10}
        withoutAnswers={withoutAnswers} />
      <output data-testid="starts">{JSON.stringify(split.titles.map((title) => ({ text: title.text, start: title.start })))}</output>
    </>
  );
}

function mountEditor(initial: readonly FormEditorItem[], { editable = true, phone = false, filesAvailable = false, withoutAnswers = false } = {}) {
  const client = createQueryClient({ queries: { retry: false } });
  const content = <Harness initial={initial} editable={editable} filesAvailable={filesAvailable} withoutAnswers={withoutAnswers} />;
  return {
    user: userEvent.setup(),
    ...render(
      <AppProviders client={client} modules={moduleComposition}>
        {phone ? (
          <AppChromeProvider value={{ phone: true, parent: null, subtitle: null, hideBottomNav: () => {} }}>
            {content}
          </AppChromeProvider>
        ) : (
          content
        )}
      </AppProviders>,
    ),
  };
}

/** Título y bloque se agregan desde el ⋮ del encabezado. */
async function addFromMenu(user: ReturnType<typeof userEvent.setup>, name: string) {
  (await screen.findByRole("button", { name: "Más para agregar" })).focus();
  await user.keyboard("{Enter}");
  await user.click(await screen.findByRole("menuitem", { name }));
}

const savedItems: readonly FormEditorItem[] = [
  {
    itemKind: "question",
    question: {
      localKey: "q1",
      fieldId: "f1",
      kind: "ShortText",
      catalogMultiple: false,
      label: "Cliente",
      help: "",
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
    itemKind: "question",
    question: {
      localKey: "q2",
      fieldId: "f2",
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
];

describe("QuestionEditor (E14 · F3)", () => {
  it.each([false, true])("edita el bloque en lugar de la lista, con las preguntas de sus ítems, y vuelve a su fila al terminar (móvil: %s)", async (phone) => {
    const block = createRowsBlock("Productos");
    const initial = appendRowsQuestion(
      [{ itemKind: "question", question: block }, ...savedItems],
      block,
      { ...createEmptyQuestion("Number"), label: "Cantidad", required: true },
    );
    const { user } = mountEditor(initial, { phone });

    await user.click(await screen.findByRole("button", { name: "Editar Productos" }));
    const panel = screen.getByRole("group", { name: "Productos" });
    expect(panel).toHaveFocus();
    expect(within(panel).getByRole("textbox", { name: /^Nombre/ })).toHaveValue("Productos");
    expect(within(panel).getByRole("textbox", { name: "Mínimo" })).toHaveValue("1");
    expect(within(panel).getByRole("heading", { name: "Preguntas de cada ítem" })).toBeVisible();
    expect(within(panel).getByRole("button", { name: "Editar Cantidad" })).toHaveAccessibleDescription("Número, Obligatoria");
    expect(screen.queryByText("Cliente")).not.toBeInTheDocument();

    await user.click(within(panel).getByRole("button", { name: "Listo" }));
    expect(screen.getByRole("button", { name: "Editar Productos" })).toHaveFocus();
  });

  it("lista las preguntas numeradas con su tipo, abre cada una en lugar de la lista, pide confirmación al cambiar el tipo de una guardada y al quitarla, y calcula start en los títulos (88)", async () => {
    const { user } = mountEditor(savedItems);

    expect(await screen.findByText("Elegir varias, hasta 3")).toBeVisible();

    await addFromMenu(user, "Agregar título");
    const titleInput = screen.getByRole("textbox", { name: /^Título/ });
    await user.type(titleInput, "Cierre");
    await user.click(screen.getByRole("button", { name: "Listo" }));
    expect(screen.getByTestId("starts")).toHaveTextContent('[{"text":"Cierre","start":2}]');

    await user.click(screen.getByRole("button", { name: "Cambiar el orden" }));
    expect(screen.getByRole("heading", { name: "Orden de preguntas" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Editar Cliente" })).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: "Listo" })).toHaveFocus());
    await user.click(screen.getByRole("button", { name: "Subir Cierre" }));
    expect(screen.getByText("Ahora está en el lugar 2 de 3.")).toHaveAttribute("role", "status");
    // En la punta, la flecha usada se apaga y el foco pasa a la otra.
    await user.click(screen.getByRole("button", { name: "Subir Fallas" }));
    await user.click(screen.getByRole("button", { name: "Subir Fallas" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Bajar Fallas" })).toHaveFocus());
    await user.click(screen.getByRole("button", { name: "Bajar Fallas" }));
    await user.click(screen.getByRole("button", { name: "Bajar Fallas" }));
    await user.click(screen.getByRole("button", { name: "Listo" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Cambiar el orden" })).toHaveFocus());
    expect(screen.getByTestId("starts")).toHaveTextContent('[{"text":"Cierre","start":1}]');

    await user.click(screen.getByRole("button", { name: "Editar Cliente" }));
    await choose(user, "Tipo de respuesta", "Fecha");
    const changeDialog = await screen.findByRole("dialog", { name: "¿Cambiar el tipo de respuesta?" });
    expect(within(changeDialog).getByText(/Esta será una pregunta nueva/)).toBeVisible();
    await user.click(within(changeDialog).getByRole("button", { name: "Cambiar tipo" }));
    await user.click(screen.getByRole("button", { name: "Listo" }));
    expect(screen.getByText("Fecha")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Editar Fallas" }));
    await user.click(screen.getByRole("button", { name: "Quitar Fallas" }));
    const removeDialog = await screen.findByRole("dialog", { name: "¿Quitar la pregunta?" });
    await user.click(within(removeDialog).getByRole("button", { name: "Quitar pregunta" }));
    expect(screen.queryByText("Fallas")).not.toBeInTheDocument();
    // Quitada la última, el foco queda en la fila anterior y no se pierde.
    await waitFor(() => expect(screen.getByRole("button", { name: "Editar Cierre" })).toHaveFocus());
    expect(screen.getByTestId("starts")).toHaveTextContent('[{"text":"Cierre","start":1}]');
  });

  it("en una plantilla de Plataforma cambia el tipo sin avisar de respuestas que no existen", async () => {
    const { user } = mountEditor(savedItems, { withoutAnswers: true });
    await user.click(screen.getByRole("button", { name: "Editar Cliente" }));
    await choose(user, "Tipo de respuesta", "Fecha");
    expect(screen.queryByRole("dialog", { name: "¿Cambiar el tipo de respuesta?" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Listo" }));
    expect(screen.getByText("Fecha")).toBeVisible();
  });

  it("toma del contrato los topes de la pregunta, su ayuda y sus opciones, y muestra el contador al llegar (269)", async () => {
    const { user } = mountEditor(savedItems);

    await user.click(await screen.findByRole("button", { name: "Editar Fallas" }));
    const labelInput = screen.getByRole("textbox", { name: /^Pregunta/ });
    expect(labelInput).toHaveAttribute("maxlength", String(formLimits.questionLabel));
    expect(screen.getByRole("textbox", { name: /^Ayuda para quien lo recibe/ })).toHaveAttribute("maxlength", String(formLimits.questionHelp));
    expect(screen.getByRole("textbox", { name: "Opción 1" })).toHaveAttribute("maxlength", String(formLimits.choiceLabel));

    await user.clear(labelInput);
    await user.click(labelInput);
    await user.paste("P".repeat(formLimits.questionLabel));
    expect(screen.getByText(`${formLimits.questionLabel}/${formLimits.questionLabel}`)).toBeVisible();
  });

  it("solo lectura: abre la pregunta sin poder tocarla, y no ofrece agregar, ordenar ni quitar", async () => {
    const { user } = mountEditor(savedItems, { editable: false });
    await user.click(await screen.findByRole("button", { name: "Ver pregunta Fallas" }));
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Quitar Fallas" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Listo" }));
    expect(screen.getAllByRole("button").map((button) => button.getAttribute("aria-label"))).toEqual(["Ver pregunta Cliente", "Ver pregunta Fallas"]);
  });

  it("al confirmar el tipo conserva los ids que asignó un guardado mientras el aviso estaba abierto", async () => {
    const unsaved = { ...createEmptyQuestion("Choice"), localKey: "q2", label: "Fallas", options: [{ localKey: "o1", choiceId: null, label: "Frío" }] };
    function SavingHarness() {
      const [items, setItems] = useState<readonly FormEditorItem[]>([{ itemKind: "question", question: unsaved }]);
      return <>
        <QuestionEditor items={items} onChange={setItems} editable />
        <button type="button" data-testid="saved" onClick={() => setItems([savedItems[1]!])} />
        <output data-testid="items">{JSON.stringify(items)}</output>
      </>;
    }
    const user = userEvent.setup();
    render(<AppProviders client={createQueryClient({ queries: { retry: false } })} modules={moduleComposition}><SavingHarness /></AppProviders>);
    await user.click(await screen.findByRole("button", { name: "Editar Fallas" }));
    await choose(user, "Tipo de respuesta", "Fecha");
    fireEvent.click(screen.getByTestId("saved"));
    await user.click(screen.getByRole("button", { name: "Cambiar tipo" }));
    const [item] = JSON.parse(screen.getByTestId("items").textContent ?? "[]") as FormEditorItem[];
    expect(item?.itemKind === "question" && item.question.kind).toBe("Date");
    expect(item?.itemKind === "question" && item.question.maxSelections).toBe("3");
  });
});

describe("Mostrar si (E19 · F2)", () => {
  it.each([false, true])("confirma la pérdida de Mostrar si al convertir a Cálculo (móvil: %s)", async (phone) => {
    const source = { ...createEmptyQuestion(), fieldId: "motivo", clientFieldId: undefined, label: "Motivo" };
    const target = { ...createEmptyQuestion(), fieldId: phone ? "detalle" : null, label: "Detalle", visibleIf: [
      { fieldId: source.fieldId, operator: "answered" as const, values: [] },
    ] };
    const { user } = mountEditor([source, target].map((question) => ({ itemKind: "question", question })), { phone });

    await user.click(await screen.findByRole("button", { name: "Editar Detalle" }));
    await choose(user, "Tipo de respuesta", "Cálculo");
    const confirmation = () => within(screen.getByRole("dialog", { name: "¿Cambiar el tipo de respuesta?" }));
    expect(confirmation().getByText(/Se quitan sus condiciones/)).toBeVisible();
    await user.click(confirmation().getByRole("button", { name: "Cancelar" }));
    expect(screen.getByRole("button", { name: "Condición está respondida" })).toBeVisible();
    expect(screen.queryByText("Corregir")).not.toBeInTheDocument();

    await choose(user, "Tipo de respuesta", "Cálculo");
    await user.click(confirmation().getByRole("button", { name: "Cambiar tipo" }));
    expect(screen.getByRole("group", { name: "Fórmula" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Agregar condición" })).not.toBeInTheDocument();
  });
  it("agrupa los controles y abre la ayuda de visibilidad con el teclado", async () => {
    const source = { ...createEmptyQuestion("YesNo"), label: "¿Se concretó la venta?" };
    const amount = { ...createEmptyQuestion("Number"), label: "Monto" };
    const { user } = mountEditor([source, amount].map((question) => ({ itemKind: "question", question })));
    await user.click(await screen.findByRole("button", { name: "Editar Monto" }));
    const group = screen.getByRole("group", { name: "Mostrar si" });
    expect(within(group).getByRole("button", { name: "Agregar condición" })).toBeEnabled();
    const help = within(group).getByRole("button", { name: "Más información sobre Mostrar si" });
    const description = `La pregunta aparece si se cumplen todas las condiciones, hasta ${formLimits.conditions}. Solo se usan las preguntas de arriba.`;
    expect(group).toHaveAccessibleDescription(description);
    expect(help).toHaveAccessibleDescription(description);
    help.focus();
    await user.keyboard("{Escape}{Enter}");
    expect(await screen.findByRole("tooltip")).toHaveTextContent(description);
    await user.keyboard("{Escape}");
    expect(help).toHaveFocus();
  });

  it("ofrece preguntas anteriores, avisa por un número ambiguo y muestra por qué WhatsApp no lo admite", async () => {
    const amount = { ...createEmptyQuestion("Number"), label: "Monto", decimals: "3" };
    const details = { ...createEmptyQuestion(), label: "Detalle" };
    const late = { ...createEmptyQuestion("YesNo"), label: "Queda después" };
    const { user } = mountEditor([amount, details, late].map((question) => ({ itemKind: "question", question })));
    await user.click(await screen.findByRole("button", { name: "Editar Monto" }));
    expect(screen.getByRole("button", { name: "Agregar condición" })).toHaveAccessibleDescription("No hay preguntas anteriores que sirvan.");
    await user.click(screen.getByRole("button", { name: "Listo" }));
    await user.click(screen.getByRole("button", { name: "Editar Detalle" }));
    await user.click(screen.getByRole("button", { name: "Agregar condición" }));
    await user.click(screen.getByRole("button", { name: pickerName("Pregunta") }));
    expect(screen.getByRole("option", { name: "Monto" })).toBeVisible();
    expect(screen.queryByRole("option", { name: "Queda después" })).not.toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.getByText("WhatsApp no muestra una condición con números.")).toBeVisible();
    await user.type(screen.getByRole("textbox", { name: "Valor" }), "1.500");
    expect(screen.getByRole("textbox", { name: "Valor" })).toHaveAttribute("aria-invalid", "true");
  });

  it("marca una referencia rota y admite comprobar presencia de una foto", async () => {
    const photo = { ...createEmptyQuestion("Photo"), label: "Comprobante" };
    const detail = { ...createEmptyQuestion(), label: "Detalle", visibleIf: [
      { fieldId: "pregunta-quitada", operator: "answered" as const, values: [] },
    ] };
    const { user } = mountEditor([photo, detail].map((question) => ({ itemKind: "question", question })), { filesAvailable: true });
    expect(await screen.findByText("Corregir")).toBeVisible();
    expect(screen.getByRole("button", { name: "Editar Detalle" })).toHaveAccessibleDescription(/Con «Mostrar si».*Corregir/);
    await user.click(await screen.findByRole("button", { name: "Editar Detalle" }));
    expect(screen.getByText("La pregunta se quitó, cambió de tipo o ya no está antes. Elegí otra.")).toBeVisible();
    await choose(user, "Pregunta", "Comprobante");
    expect(screen.getByRole("button", { name: "Condición está respondida" })).toBeVisible();
    expect(screen.getByText("WhatsApp no muestra una condición sobre una foto o un documento, o no puede ocultarla acá.")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Listo" }));
    expect(screen.queryByText("Corregir")).not.toBeInTheDocument();
    expect(screen.getByText("Con «Mostrar si»")).toBeVisible();
  });
});

describe("Ubicación (E20 · F10)", () => {
  it("aparece al final de los tipos y solo ofrece Obligatoria fuera del bloque", async () => {
    const question = { ...createEmptyQuestion("ShortText"), label: "Visita" };
    const { user } = mountEditor([{ itemKind: "question", question }], { phone: true });
    await user.click(screen.getByRole("button", { name: "Editar Visita" }));
    await user.click(screen.getByRole("button", { name: pickerName("Tipo de respuesta") }));
    const options = await screen.findAllByRole("option");
    expect(options.at(-1)).toHaveTextContent("Ubicación");
    await user.click(options.at(-1)!);
    expect(screen.getByRole("checkbox", { name: "Obligatoria" })).toBeVisible();
    expect(screen.queryByRole("textbox", { name: "Ayuda" })).not.toBeInTheDocument();
    expect(screen.queryByText("Mostrar si")).not.toBeInTheDocument();
    expect(screen.queryByRole("checkbox", { name: "Se carga varias veces" })).not.toBeInTheDocument();
  });

  it("apaga el tipo dentro del bloque", async () => {
    const block = createRowsBlock("Productos");
    const initial = appendRowsQuestion([{ itemKind: "question", question: block }], block,
      { ...createEmptyQuestion("ShortText"), label: "Detalle" });
    const { user } = mountEditor(initial, { phone: true });
    await user.click(screen.getByRole("button", { name: "Editar Detalle" }));
    await user.click(screen.getByRole("button", { name: pickerName("Tipo de respuesta") }));
    expect(await screen.findByRole("option", { name: "Ubicación" })).toHaveAttribute("aria-disabled", "true");
  });
});

describe("Cálculo (E19 · F3)", () => {
  describe("alta móvil", () => {
    const outside = { ...createEmptyQuestion("Number"), label: "Descuento" };
    const block = createRowsBlock("Productos");
    const initial = appendRowsQuestion(
      [{ itemKind: "question", question: block }, { itemKind: "question", question: outside }],
      block,
      { ...createEmptyQuestion("Number"), label: "Cantidad" },
    );

    it("ofrece solo las preguntas del ítem antes de tocar Listo", async () => {
      const { user } = mountEditor(initial, { phone: true });
      const rowsHeading = screen.getByText("Preguntas de cada ítem").closest("li")!;
      await user.click(within(rowsHeading).getByRole("button", { name: "Agregar pregunta" }));
      await choose(user, "Tipo de respuesta", "Cálculo");

      await user.click(screen.getByRole("button", { name: pickerName("Agregar dato") }));
      expect.soft(screen.queryByRole("option", { name: "La suma de una pregunta del bloque" })).not.toBeInTheDocument();
      await user.click(screen.getByRole("option", { name: "Pregunta" }));
      await user.click(screen.getByRole("button", { name: pickerName("Pregunta") }));
      expect.soft(screen.queryByRole("option", { name: "Descuento" })).not.toBeInTheDocument();
      await user.click(screen.getByRole("option", { name: "Cantidad" }));

      await user.type(screen.getByRole("textbox", { name: /^Pregunta/ }), "Unidades");
      await user.click(screen.getByRole("button", { name: "Listo" }));
      await user.click(screen.getByRole("button", { name: "Editar Unidades" }));
      expect(within(screen.getByRole("group", { name: "Fórmula" })).getByText("Cantidad")).toBeVisible();
    });

    it("ofrece las preguntas exteriores y la suma del bloque en un cálculo de todo el formulario", async () => {
      const { user } = mountEditor(initial, { phone: true });
      // El «+» del encabezado, antes que «Agregar pregunta» del bloque.
      await user.click(screen.getAllByRole("button", { name: "Agregar pregunta" })[0]!);
      await choose(user, "Tipo de respuesta", "Cálculo");
      await choose(user, "Agregar dato", "Pregunta");
      await user.click(screen.getByRole("button", { name: pickerName("Pregunta") }));
      expect(screen.getByRole("option", { name: "Descuento" })).toBeVisible();
      expect(screen.queryByRole("option", { name: "Cantidad" })).not.toBeInTheDocument();
      await user.click(screen.getByRole("option", { name: "Descuento" }));

      await user.click(screen.getByRole("button", { name: "Suma" }));
      await choose(user, "Agregar dato", "La suma de una pregunta del bloque");
      await choose(user, "La suma de una pregunta del bloque", "Suma de Productos · Cantidad");
      expect(within(screen.getByRole("group", { name: "Fórmula" })).getByText("Suma de Productos · Cantidad")).toBeVisible();
    });

    it("usa la nueva posición al sacar un cálculo guardado del bloque", async () => {
      const subtotal = { ...createEmptyQuestion("Calculation"), fieldId: "subtotal-guardado", label: "Subtotal" };
      const { user } = mountEditor(appendRowsQuestion(initial, block, subtotal), { phone: true });
      await user.click(screen.getByRole("button", { name: "Editar Subtotal" }));
      await user.click(screen.getByRole("checkbox", { name: "Se carga varias veces" }));
      await user.click(screen.getByRole("button", { name: pickerName("Agregar dato") }));
      expect(screen.getByRole("option", { name: "Pregunta" })).toHaveAttribute("aria-disabled", "true");
      await user.click(screen.getByRole("option", { name: "La suma de una pregunta del bloque" }));
      await user.click(screen.getByRole("button", { name: pickerName("La suma de una pregunta del bloque") }));
      expect(screen.getByRole("option", { name: "Suma de Productos · Cantidad" })).toBeVisible();
      expect(screen.queryByRole("option", { name: "Suma de Productos · Subtotal" })).not.toBeInTheDocument();
    });
  });

  it("ofrece solamente los campos numéricos activos del catálogo", async () => {
    server.use(http.get("/api/organization/forms/catalogs/productos", () => HttpResponse.json({ fields: [
      { id: "activo", name: "Precio vigente", type: "DecimalNumber", isActive: true },
      { id: "inactivo", name: "Precio anterior", type: "DecimalNumber", isActive: false },
      { id: "texto", name: "Descripción", type: "Text", isActive: true },
    ] })));
    const source = { ...createEmptyQuestion("Catalog"), label: "Producto", catalogId: "productos", catalogName: "Productos" };
    const result = { ...createEmptyQuestion("Calculation"), label: "Total" };
    const { user } = mountEditor([source, result].map((question) => ({ itemKind: "question", question })));
    await user.click(await screen.findByRole("button", { name: "Editar Total" }));
    await choose(user, "Agregar dato", "Un campo del catálogo");
    await choose(user, "Pregunta", "Producto");
    const picker = await screen.findByRole("button", { name: pickerName("Un campo del catálogo") });
    await user.click(picker);
    expect(await screen.findByRole("option", { name: "Precio vigente" })).toBeVisible();
    expect(screen.queryByRole("option", { name: "Precio anterior" })).not.toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Descripción" })).not.toBeInTheDocument();
  });

  it("prueba el cálculo con valores de ejemplo: resultado con su moneda, dato faltante, divisor cero y redondeo al par, sin tocar el formulario", async () => {
    const amount = { ...createEmptyQuestion("Number"), label: "Importe" };
    const units = { ...createEmptyQuestion("Number"), label: "Unidades" };
    const result = { ...createEmptyQuestion("Calculation"), label: "Precio", calculationAmount: true, calculation: {
      decimals: 2, currency: "ARS",
      tokens: [{ kind: "question" as const, fieldId: amount.clientFieldId! }, { kind: "op" as const, op: "/" as const }, { kind: "question" as const, fieldId: units.clientFieldId! }],
    } };
    const { user } = mountEditor([amount, units, result].map((question) => ({ itemKind: "question", question })));
    await user.click(await screen.findByRole("button", { name: "Editar Precio" }));
    const trial = within(screen.getByRole("group", { name: "Probar cálculo" }));
    await user.type(trial.getByRole("textbox", { name: "Importe" }), "20,15");
    expect(trial.getByText("Sin respuesta")).toBeVisible();
    expect(trial.getByText("Falta un dato. La carga puede continuar.")).toBeVisible();
    await user.type(trial.getByRole("textbox", { name: "Unidades" }), "2");
    // Rótulo, caja y error comparten renglones: el error de una caja no corre la otra.
    expect(trial.getByRole("textbox", { name: "Unidades" }).parentElement!.parentElement).toHaveClass("[&>div]:grid-rows-subgrid");
    expect(trial.getByRole("status")).toHaveTextContent(/\$\s*10,08/);
    expect(trial.getByText("Se redondea a 2 decimales; un empate va al número par.")).toBeVisible();
    await user.clear(trial.getByRole("textbox", { name: "Unidades" }));
    await user.type(trial.getByRole("textbox", { name: "Unidades" }), "0");
    expect(trial.getByText("El divisor es cero. La carga puede continuar.")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Quitar pieza 3" }));
    expect(trial.getByText("Completá la fórmula para probarla.")).toBeVisible();
  });

  it("compone la fórmula en el editor y obtiene los decimales de la moneda elegida", async () => {
    const amount = { ...createEmptyQuestion("Number"), label: "Monto" };
    const result = { ...createEmptyQuestion("Calculation"), label: "Total" };
    const { user } = mountEditor([amount, result].map((question) => ({ itemKind: "question", question })));
    await user.click(await screen.findByRole("button", { name: "Editar Total" }));
    await choose(user, "Agregar dato", "Pregunta");
    await choose(user, "Pregunta", "Monto");
    await user.click(screen.getByRole("button", { name: "Suma" }));
    expect(screen.getByText("Falta un dato después de «+».")).toBeVisible();
    await choose(user, "Agregar dato", "Un número");
    const fixed = screen.getByRole("textbox", { name: "Un número" });
    await user.type(fixed, "1.500");
    expect(fixed).toHaveAttribute("aria-invalid", "true");
    await user.clear(fixed);
    await user.type(fixed, "2,205");
    await user.click(screen.getByRole("button", { name: "Agregar" }));
    expect(screen.queryByText("Falta un dato después de «+».")).not.toBeInTheDocument();
    await user.click(screen.getByRole("checkbox", { name: "Es un monto" }));
    await choose(user, "Moneda", /Peso argentino.*ARS/);
    expect(within(screen.getByRole("group", { name: "Decimales" })).getByText("2")).toBeVisible();
  });
});

describe("Bloque de preguntas (E19 · F4)", () => {
  it("abre el bloque, deriva obligatoriedad del mínimo, agrega una pregunta numerada y lo quita con confirmación", async () => {
    const { user, container } = mountEditor([]);
    await addFromMenu(user, "Agregar bloque");
    expect(screen.getByRole("textbox", { name: "Mínimo" })).toHaveValue("1");
    expect(screen.getByRole("textbox", { name: "Máximo" })).toHaveValue("20");
    const minimum = screen.getByRole("textbox", { name: "Mínimo" });
    await user.clear(minimum);
    await user.type(minimum, "0");
    await user.click(screen.getByRole("button", { name: "Agregar pregunta" }));
    expect(screen.getByText("1.1")).toBeVisible();
    expect(screen.getByRole("checkbox", { name: "Se carga varias veces" })).toBeChecked();
    expect(await axe(container)).toHaveNoViolations();
    await user.click(screen.getByRole("button", { name: "Listo" }));
    screen.getByRole("button", { name: "Más para agregar" }).focus();
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("menuitem", { name: "Agregar bloque" })).toHaveAccessibleDescription("Ya hay un bloque.");
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "Editar Bloque" }));
    await user.click(screen.getByRole("button", { name: "Quitar Bloque" }));
    const dialog = await screen.findByRole("dialog", { name: "¿Quitar el bloque?" });
    expect(within(dialog).getByText("Se quitan el bloque «Bloque» y su pregunta.")).toBeVisible();
    await user.click(within(dialog).getByRole("button", { name: "Quitar el bloque" }));
    expect(screen.queryByText("1.1")).not.toBeInTheDocument();
  });

  it("avisa qué se pierde al pasar una pregunta con condición al bloque", async () => {
    const first = { ...createEmptyQuestion("YesNo"), label: "¿Confirmado?" };
    const amount = { ...createEmptyQuestion("Number"), label: "Monto", visibleIf: [
      { fieldId: first.clientFieldId!, operator: "in" as const, values: ["true"] },
    ] };
    const { user } = mountEditor([first, amount].map((question) => ({ itemKind: "question", question })));
    await user.click(await screen.findByRole("button", { name: "Editar Monto" }));
    await user.click(screen.getByRole("checkbox", { name: "Se carga varias veces" }));
    const dialog = await screen.findByRole("dialog", { name: "¿Pasar «Monto» al bloque?" });
    expect(within(dialog).getByText("Se quitan sus condiciones.")).toBeVisible();
    await user.click(within(dialog).getByRole("button", { name: "Pasar al bloque" }));
    expect(screen.getByText("2.1")).toBeVisible();
    expect(screen.queryByText("Mostrar si")).not.toBeInTheDocument();
  });
});

it("mantiene Foto y Documento visibles con motivo cuando falta almacenamiento", async () => {
  const { user } = mountEditor(savedItems);
  await user.click(await screen.findByRole("button", { name: "Editar Cliente" }));
  await user.click(screen.getByRole("button", { name: pickerName("Tipo de respuesta") }));
  expect(await screen.findByRole("option", { name: /^Foto/ })).toHaveAttribute("aria-disabled", "true");
  expect(screen.getByRole("option", { name: /^Documento/ })).toHaveAttribute("aria-disabled", "true");
});

it("elige el origen en la pieza y deriva la obligatoriedad a partir del mínimo", async () => {
  const { user } = mountEditor([], { filesAvailable: true });
  await user.click(await screen.findByRole("button", { name: "Agregar pregunta" }));
  await choose(user, "Tipo de respuesta", "Foto");
  await choose(user, "De dónde sale la foto", "Solo cámara");
  expect(screen.getByRole("button", { name: "De dónde sale la foto Solo cámara" })).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Más información sobre Cuántas fotos" }));
  const help = await screen.findByRole("tooltip");
  expect(help).toHaveTextContent("Con mínimo 0, la pregunta es opcional. Con mínimo 1 o más, es obligatoria.");
  expect(help).toHaveTextContent("Cada foto, hasta 10 MB");
  expect(help).toHaveTextContent("hasta 10 archivos por respuesta");
  const min = screen.getByRole("textbox", { name: /^Mínimo/ });
  await user.clear(min);
  await user.type(min, "1");
  await user.click(screen.getByRole("button", { name: "Listo" }));
  expect(screen.getByRole("button", { name: "Editar Pregunta sin texto" })).toHaveAccessibleDescription("Foto, hasta 1, Obligatoria");
});
