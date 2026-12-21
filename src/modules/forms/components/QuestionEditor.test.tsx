import { fireEvent, render, screen, within } from "@testing-library/react";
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
import { asPhone, cardData } from "@/test/utils/phone";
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
  it("edita el bloque móvil en una hoja con las preguntas de sus ítems y vuelve al bloque al terminar", async () => {
    const block = createRowsBlock("Productos");
    const initial = appendRowsQuestion(
      [{ itemKind: "question", question: block }, ...savedItems],
      block,
      { ...createEmptyQuestion("Number"), label: "Cantidad", required: true },
    );
    const { user } = mountEditor(initial, { phone: true });

    const trigger = screen.getByRole("button", { name: "Editar Productos" });
    await user.click(trigger);
    const sheet = within(screen.getByRole("dialog", { name: "Productos" }));
    expect(sheet.getByRole("textbox", { name: /^Nombre/ })).toHaveValue("Productos");
    expect(sheet.getByRole("textbox", { name: "Mínimo" })).toHaveValue("1");
    expect(sheet.getByRole("heading", { name: "Preguntas de cada ítem" })).toBeVisible();
    expect(sheet.getByText("Cantidad")).toBeVisible();
    expect(sheet.getByText("Número")).toBeVisible();
    expect(sheet.queryByText("Cliente")).not.toBeInTheDocument();
    expect(sheet.queryByRole("button", { name: "Cancelar" })).not.toBeInTheDocument();

    await user.click(sheet.getByRole("button", { name: "Listo" }));
    expect(trigger).toHaveFocus();
  });

  it("abre una pregunta en el lugar en escritorio con sus cuatro columnas de datos (263, 285), pide confirmación al cambiar el tipo de una guardada y al quitarla, y calcula start en los títulos (88)", async () => {
    const { user } = mountEditor(savedItems);

    expect(await screen.findByText("Elegir varias, hasta 3")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Agregar título" }));
    const titleInput = screen.getByRole("textbox", { name: /^Título/ });
    await user.type(titleInput, "Cierre");
    await user.click(screen.getByRole("button", { name: "Listo" }));
    expect(screen.getByTestId("starts")).toHaveTextContent('[{"text":"Cierre","start":2}]');

    await user.click(screen.getByRole("button", { name: "Subir Cierre" }));
    expect(screen.getByTestId("starts")).toHaveTextContent('[{"text":"Cierre","start":1}]');

    await user.click(screen.getByRole("button", { name: "Editar Cliente" }));
    await choose(user, "Tipo de respuesta", "Fecha");
    const changeDialog = await screen.findByRole("dialog", { name: "¿Cambiar el tipo de respuesta?" });
    expect(within(changeDialog).getByText(/Esta será una pregunta nueva/)).toBeVisible();
    await user.click(within(changeDialog).getByRole("button", { name: "Cambiar tipo" }));
    await user.click(screen.getByRole("button", { name: "Listo" }));
    expect(screen.getByText("Fecha")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Quitar Fallas" }));
    const removeDialog = await screen.findByRole("dialog", { name: "¿Quitar la pregunta?" });
    await user.click(within(removeDialog).getByRole("button", { name: "Quitar pregunta" }));
    expect(screen.queryByText("Fallas")).not.toBeInTheDocument();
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

  it("en el teléfono muestra tarjetas con DetailGrid y edita en hoja inferior con botones fijos abajo", async () => {
    const restore = asPhone();
    try {
      const { user, container } = mountEditor(savedItems, { phone: true });
      expect(await screen.findByText("Elegir varias, hasta 3")).toBeVisible();
      // M-FRM-Editor: como en el escritorio, «Agregar título» va antes que «Agregar pregunta».
      expect(screen.getAllByRole("button", { name: /^Agregar (título|pregunta)$/ }).map((button) => button.textContent)).toEqual([
        "Agregar título",
        "Agregar pregunta",
      ]);
      const cards = [...container.querySelectorAll("li")];
      expect(cards.length).toBe(2);
      expect(cardData(cards[1]!)).toEqual([
        ["Tipo", "Elegir varias, hasta 3"],
        ["Obligatoria", "Sí"],
      ]);

      await user.click(screen.getByRole("button", { name: "Editar Cliente" }));
      const sheet = await screen.findByRole("dialog", { name: "Editar pregunta" });
      const labelInput = within(sheet).getByRole("textbox", { name: /^Pregunta/ });
      await user.clear(labelInput);
      await user.type(labelInput, "Razón social");
      await user.click(within(sheet).getByRole("button", { name: "Listo" }));
      expect(screen.getByText("Razón social")).toBeVisible();
    } finally {
      restore();
    }
  });

  it("en el teléfono, «Listo» aplica la hoja sobre la pregunta de ahora: conserva los ids que asignó un guardado mientras estaba abierta", async () => {
    const restore = asPhone();
    try {
      const fallas = savedItems[1]!.itemKind === "question" ? savedItems[1]!.question : null;
      const unsaved: FormEditorItem = {
        itemKind: "question",
        question: { ...fallas!, fieldId: null, options: fallas!.options.map((option) => ({ ...option, choiceId: null })) },
      };
      function SavingHarness() {
        const [items, setItems] = useState<readonly FormEditorItem[]>([unsaved]);
        return (
          <>
            <QuestionEditor items={items} onChange={setItems} editable />
            <button type="button" data-testid="saved" onClick={() => setItems([savedItems[1]!])} />
            <output data-testid="items">{JSON.stringify(items)}</output>
          </>
        );
      }
      const user = userEvent.setup();
      render(
        <AppProviders client={createQueryClient({ queries: { retry: false } })} modules={moduleComposition}>
          <AppChromeProvider value={{ phone: true, parent: null, subtitle: null, hideBottomNav: () => {} }}>
            <SavingHarness />
          </AppChromeProvider>
        </AppProviders>,
      );

      await user.click(await screen.findByRole("button", { name: "Editar Fallas" }));
      const sheet = await screen.findByRole("dialog", { name: "Editar pregunta" });
      // Con la hoja abierta llega el 200 del guardado, que le asigna ids a la pregunta y a sus opciones.
      fireEvent.click(screen.getByTestId("saved"));
      const labelInput = within(sheet).getByRole("textbox", { name: /^Pregunta/ });
      await user.clear(labelInput);
      await user.type(labelInput, "Fallas del equipo");
      await user.click(within(sheet).getByRole("button", { name: "Listo" }));

      const [item] = JSON.parse(screen.getByTestId("items").textContent ?? "[]") as FormEditorItem[];
      expect(item?.itemKind === "question" && item.question).toMatchObject({
        label: "Fallas del equipo",
        fieldId: "f2",
        options: [{ localKey: "o1", choiceId: "c1" }, { localKey: "o2", choiceId: "c2" }],
      });
    } finally {
      restore();
    }
  });
});

describe("Mostrar si (E19 · F2)", () => {
  it("al cancelar en el teléfono descarta el texto y la casilla y vuelve a Editar Monto", async () => {
    const question = { ...createEmptyQuestion("Number"), label: "Monto", required: false };
    const { user } = mountEditor([{ itemKind: "question", question }], { phone: true });
    const edit = screen.getByRole("button", { name: "Editar Monto" });
    const sheet = () => within(screen.getByRole("dialog", { name: "Editar pregunta" }));
    const required = () => sheet().getByRole("checkbox", { name: "Obligatoria" });
    const label = () => sheet().getByRole("textbox", { name: /^Pregunta/ });

    await user.click(edit);
    await user.clear(label());
    await user.paste("Importe");
    await user.click(required());
    expect(required()).toBeChecked();
    await user.click(sheet().getByRole("button", { name: "Cancelar" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(edit).toHaveFocus();
    await user.click(edit);
    expect(label()).toHaveValue("Monto");
    expect(required()).not.toBeChecked();
  });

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
    await user.click(await screen.findByRole("button", { name: "Editar Detalle" }));
    expect(screen.getByText("La pregunta se quitó, cambió de tipo o ya no está antes. Elegí otra.")).toBeVisible();
    await choose(user, "Pregunta", "Comprobante");
    expect(screen.getByRole("button", { name: "Condición está respondida" })).toBeVisible();
    expect(screen.getByText("WhatsApp no muestra una condición sobre una foto o un documento, o no puede ocultarla acá.")).toBeVisible();
    expect(screen.queryByText("Corregir")).not.toBeInTheDocument();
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

      const sheet = within(screen.getByRole("dialog"));
      await user.type(sheet.getByRole("textbox", { name: /^Pregunta/ }), "Unidades");
      await user.click(sheet.getByRole("button", { name: "Listo" }));
      await user.click(screen.getByRole("button", { name: "Editar Unidades" }));
      expect(within(screen.getByRole("group", { name: "Fórmula" })).getByText("Cantidad")).toBeVisible();
    });

    it("ofrece las preguntas exteriores y la suma del bloque en un cálculo de todo el formulario", async () => {
      const { user } = mountEditor(initial, { phone: true });
      const sectionHeading = screen.getByRole("heading", { name: "Preguntas" });
      await user.click(within(sectionHeading.parentElement!).getByRole("button", { name: "Agregar pregunta" }));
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

    it("usa la nueva posición al sacar un cálculo guardado del bloque en la hoja móvil", async () => {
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

  it("conserva la edición móvil abierta si la precisión del cálculo es inválida", async () => {
    const restore = asPhone();
    try {
      const result = { ...createEmptyQuestion("Calculation"), label: "Total" };
      const { user } = mountEditor([{ itemKind: "question", question: result }], { phone: true });
      await user.click(await screen.findByRole("button", { name: "Editar Total" }));
      const dialog = await screen.findByRole("dialog");
      const field = within(dialog).getByRole("textbox", { name: "Decimales" });
      fireEvent.change(field, { target: { value: "7" } });
      await user.click(within(dialog).getByRole("button", { name: "Listo" }));
      expect(dialog).toBeVisible();
      expect(field).toHaveAttribute("aria-invalid", "true");
      fireEvent.change(field, { target: { value: "3" } });
      await user.click(within(dialog).getByRole("button", { name: "Listo" }));
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: "Editar Total" }));
      expect(within(await screen.findByRole("dialog")).getByRole("textbox", { name: "Decimales" })).toHaveValue("3");
    } finally {
      restore();
    }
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
    await user.click(await screen.findByRole("button", { name: "Agregar bloque" }));
    expect(screen.getByRole("button", { name: "Agregar bloque" })).toHaveAccessibleDescription("Ya hay un bloque.");
    expect(screen.getByRole("textbox", { name: "Mínimo" })).toHaveValue("1");
    expect(screen.getByRole("textbox", { name: "Máximo" })).toHaveValue("20");
    const minimum = screen.getByRole("textbox", { name: "Mínimo" });
    await user.clear(minimum);
    await user.type(minimum, "0");
    const rowsHeading = screen.getByText("Preguntas de cada ítem").closest("li")!;
    await user.click(within(rowsHeading).getByRole("button", { name: "Agregar pregunta" }));
    expect(screen.getByText("1.1")).toBeVisible();
    expect(screen.getByRole("checkbox", { name: "Se carga varias veces" })).toBeChecked();
    expect(await axe(container)).toHaveNoViolations();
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
  expect(screen.getByText("Foto, hasta 1")).toBeVisible();
  expect(screen.getByText("Sí")).toBeVisible();
});
