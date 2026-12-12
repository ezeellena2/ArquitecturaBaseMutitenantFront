import { createRequestUuid } from "@/shared/api/requestUuid";
import { createEmptyQuestion, editorItemKey, isFileQuestion, type FormEditorItem, type FormQuestionDraft } from "./formDraft";
import { questionReferenceId, remapQuestionLogic } from "./formDraftLogic";

export function rowsBlock(items: readonly FormEditorItem[]): FormQuestionDraft | undefined {
  for (const item of items) {
    if (item.itemKind === "question" && item.question.kind === "Rows") return item.question;
  }
  return undefined;
}

export function createRowsBlock(label: string): FormQuestionDraft {
  return { ...createEmptyQuestion("Rows"), label, rows: { minRows: 1, maxRows: 20 }, required: true };
}

export function rowsChildren(items: readonly FormEditorItem[], block: FormQuestionDraft): FormQuestionDraft[] {
  const blockId = questionReferenceId(block);
  return items.flatMap((item) => item.itemKind === "question" && item.question.rowsOf === blockId ? [item.question] : []);
}

const entry = (question: FormQuestionDraft): FormEditorItem => ({ itemKind: "question", question });
const parent = (item: FormEditorItem | undefined) => item?.itemKind === "question" ? item.question.rowsOf : undefined;

export function canEnterRows(question: FormQuestionDraft) {
  return question.kind !== "Rows" && question.kind !== "MultiChoice" && question.kind !== "Location" && question.kind !== "Email" && !isFileQuestion(question.kind);
}

export function indexAfterBlock(items: readonly FormEditorItem[], block: FormQuestionDraft): number {
  return items.findIndex((item) => editorItemKey(item) === block.localKey) + 1 + rowsChildren(items, block).length;
}

export function appendRowsQuestion(items: readonly FormEditorItem[], block: FormQuestionDraft, question: FormQuestionDraft): FormEditorItem[] {
  const junction = indexAfterBlock(items, block);
  return [...items.slice(0, junction), entry({ ...question, rowsOf: questionReferenceId(block) }), ...items.slice(junction)];
}

/** La pregunta cambia de identidad al entrar o salir. Las respuestas anteriores conservan su columna. */
export function setBlockMembership(
  items: readonly FormEditorItem[], question: FormQuestionDraft, inRows: boolean, blockName: string,
): readonly FormEditorItem[] {
  if (Boolean(question.rowsOf) === inRows || !canEnterRows(question)) return items;
  const current = items.findIndex((item) => editorItemKey(item) === question.localKey);
  const without = items.filter((item) => editorItemKey(item) !== question.localKey);
  const existing = rowsBlock(items);
  const block = existing ?? createRowsBlock(blockName);
  const moved = {
    ...question,
    fieldId: null,
    clientFieldId: createRequestUuid(),
    rowsOf: undefined,
    visibleIf: inRows ? undefined : question.visibleIf,
    catalogMultiple: inRows ? false : question.catalogMultiple,
    options: question.options.map((option) => ({ ...option, choiceId: null, clientChoiceId: createRequestUuid() })),
  };
  if (inRows) {
    if (existing) return appendRowsQuestion(without, block, moved);
    const junction = current < 0 ? without.length : current;
    return [...without.slice(0, junction), entry(block), entry({ ...moved, rowsOf: questionReferenceId(block) }), ...without.slice(junction)];
  }
  const junction = indexAfterBlock(without, block);
  return [...without.slice(0, junction), entry(moved), ...without.slice(junction)];
}

/**
 * Reemplaza un ítem de la lista. Si la pregunta cambia de identidad (por ejemplo, un cálculo que pasa a otra moneda),
 * las condiciones, fórmulas y filtros de las demás que la nombraban pasan a la nueva, para no quedar rotos en silencio.
 */
export function replaceEditorItem(
  items: readonly FormEditorItem[], key: string, updater: (current: FormEditorItem) => FormEditorItem,
): FormEditorItem[] {
  let before: FormEditorItem | undefined;
  let after: FormEditorItem | undefined;
  const updated = items.map((current) => {
    if (editorItemKey(current) !== key) return current;
    before = current;
    after = updater(current);
    return after;
  });
  if (before?.itemKind !== "question" || after?.itemKind !== "question") return updated;
  const from = questionReferenceId(before.question);
  const to = questionReferenceId(after.question);
  if (from === to) return updated;
  const fields = new Map([[from, to]]);
  return updated.map((item) => item === after || item.itemKind !== "question" ? item
    : { itemKind: "question", question: { ...item.question, ...remapQuestionLogic(item.question, fields, new Map()) } });
}

export function removeEditorItem(items: readonly FormEditorItem[], localKey: string): FormEditorItem[] {
  const block = rowsBlock(items);
  const removeChildren = block?.localKey === localKey ? questionReferenceId(block) : undefined;
  return items.filter((item) => editorItemKey(item) !== localKey && (!removeChildren || parent(item) !== removeChildren));
}

function adjacentGroup(items: readonly FormEditorItem[], index: number, step: -1 | 1): number {
  const item = items[index];
  const blockId = parent(item);
  if (blockId) return parent(items[index + step]) === blockId ? index + step : index;
  if (step === -1) {
    let left = index - 1;
    while (parent(items[left])) left -= 1;
    return left;
  }
  return item?.itemKind === "question" && item.question.kind === "Rows" ? index + 1 + rowsChildren(items, item.question).length : index + 1;
}

export function canMoveEditorItem(items: readonly FormEditorItem[], index: number, step: -1 | 1): boolean {
  const target = adjacentGroup(items, index, step);
  return index !== target && target >= 0 && target < items.length;
}

export function moveEditorItem(items: readonly FormEditorItem[], index: number, step: -1 | 1): readonly FormEditorItem[] {
  if (!canMoveEditorItem(items, index, step)) return items;
  const item = items[index]!;
  const target = adjacentGroup(items, index, step);
  const middle = Math.max(index, target);
  const left = Math.min(index, target);
  const right = parent(item) ? middle + 1 : adjacentGroup(items, middle, 1);
  return [...items.slice(0, left), ...items.slice(middle, right), ...items.slice(left, middle), ...items.slice(right)];
}
