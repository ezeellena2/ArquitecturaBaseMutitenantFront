import { describe, expect, it } from "vitest";
import { createEmptyQuestion, splitEditorItems, type FormEditorItem } from "./formDraft";
import { questionReferenceId } from "./formDraftLogic";
import { createRowsBlock, moveEditorItem, removeEditorItem, setBlockMembership } from "./rows";

describe("bloque de preguntas", () => {
  const entry = (question: ReturnType<typeof createEmptyQuestion>): FormEditorItem => ({ itemKind: "question", question });
  const block = createRowsBlock("Productos");
  const initialItem = { ...createEmptyQuestion("Number"), label: "Cantidad", fieldId: "guardada" };
  const standalone = createEmptyQuestion("ShortText");

  it("crea un bloque o mueve la pregunta al existente con otra identidad", () => {
    const items = setBlockMembership([entry(initialItem), entry(standalone)], initialItem, true, "Bloque");
    const { questions } = splitEditorItems(items);
    const [created, moved, outside] = questions;
    expect(created).toMatchObject({ kind: "Rows", label: "Bloque", rows: { minRows: 1, maxRows: 20 } });
    expect(moved).toMatchObject({ localKey: initialItem.localKey, fieldId: null, rowsOf: questionReferenceId(created!) });
    expect(questionReferenceId(moved!)).not.toBe(questionReferenceId(initialItem));
    expect(outside).toBe(standalone);
    const back = setBlockMembership(items, moved!, false, "Bloque");
    expect(splitEditorItems(back).questions[1]?.rowsOf).toBeUndefined();
  });

  it("mueve un bloque con sus preguntas, quita ambas y cuenta un solo lugar para los títulos", () => {
    const child = { ...initialItem, rowsOf: questionReferenceId(block) };
    const items = [entry(block), entry(child), entry(standalone)];
    expect(moveEditorItem(items, 0, 1)).toEqual([entry(standalone), entry(block), entry(child)]);
    expect(removeEditorItem(items, block.localKey)).toEqual([entry(standalone)]);
    const title: FormEditorItem = { itemKind: "title", title: { localKey: "title", titleId: null, text: "Cierre" } };
    expect(splitEditorItems([entry(block), entry(child), title, entry(standalone)]).titles[0]?.start).toBe(1);
  });
});
