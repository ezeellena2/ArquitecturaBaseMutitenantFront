import { readingWithoutRemovedQuestions } from "../documents/lib/documentReading";
import { createRequestUuid } from "@/shared/api/requestUuid";
import type { FormTemplateDraft, FormTemplateQuestion, PlatformTemplate } from "../api/platformTemplates";
import type { FormQuestionResponse } from "../api/types";
import { draftFromFormDetail, splitEditorItems, toQuestionInput, type FormEditorItem } from "./formDraft";

export function templateFormDraft(draft: FormTemplateDraft) {
  const catalogs = new Map(draft.catalogs.map(({ catalogRef, name }) => [catalogRef, name]));
  const questions: FormQuestionResponse[] = draft.questions.map((question) => ({
    fieldId: question.fieldId, label: question.label, type: question.type, required: question.required, help: question.help,
    maxLength: question.maxLength, decimals: question.decimals, minSelections: question.minSelections, maxSelections: question.maxSelections,
    catalogId: question.catalogRef, presentation: question.presentation, options: question.options ?? [],
    minFiles: question.minFiles ?? undefined, maxFiles: question.maxFiles ?? undefined, photoSource: question.photoSource ?? undefined,
    visibleIf: question.visibleIf ?? undefined, calculation: question.calculation ?? undefined,
    rows: question.rows ?? undefined, rowsOf: question.rowsOf ?? undefined,
    recipientFilters: question.recipientFilters?.map((filter) => ({ ...filter,
      fieldName: draft.catalogs.find(({ catalogRef }) => catalogRef === question.catalogRef)?.fields.find(({ id }) => id === filter.fieldId)?.name ?? "",
    })) ?? [],
  }));
  const read = draftFromFormDetail({ name: draft.name ?? "", prefix: draft.suggestedPrefix ?? "",
    audience: draft.audience, submitLabel: draft.submitLabel ?? "", questions, titles: draft.titles });
  return { ...read, items: read.items.map((item): FormEditorItem => item.itemKind !== "question" ? item
    : { ...item, question: { ...item.question, catalogName: catalogs.get(item.question.catalogId ?? "") ?? null } }) };
}

/** Los IDs se asignan cuando se incorpora una pieza al editor y siguen siendo los mismos al guardar el paquete. */
export function fillTemplateIds(items: readonly FormEditorItem[]): FormEditorItem[] {
  return items.map((item) => item.itemKind === "title"
    ? { ...item, title: { ...item.title, titleId: item.title.titleId ?? createRequestUuid() } }
    : { ...item, question: { ...item.question,
      fieldId: item.question.fieldId ?? item.question.clientFieldId ?? createRequestUuid(),
      options: item.question.options.map((choice) => ({ ...choice, choiceId: choice.choiceId ?? choice.clientChoiceId ?? createRequestUuid() })),
    } });
}

export function templateEditorValues(read: PlatformTemplate) {
  const { items } = templateFormDraft(read.draft);
  return { draft: read.draft, items, categoryId: read.category.id, categoryName: read.category.name };
}

export type TemplateEditorValues = ReturnType<typeof templateEditorValues>;

export function hasIncompleteTemplateFilters(values: TemplateEditorValues): boolean {
  return values.items.some((item) => item.itemKind === "question" && item.question.recipientFilters?.some((filter) =>
    filter.mode !== "answer" || !filter.fieldId || !filter.sourceFieldId));
}

export function templateDraftBody(values: TemplateEditorValues): FormTemplateDraft {
  const { questions, titles } = splitEditorItems(values.items);
  const ready: FormTemplateQuestion[] = questions.map((question) => {
    const { catalogId, recipientFilters, options, type, label, required, help, maxLength, decimals, minSelections, maxSelections,
      photoSource, minFiles, maxFiles } = toQuestionInput(question);
    return {
      fieldId: question.fieldId ?? question.clientFieldId ?? createRequestUuid(), type: type ?? "ShortText", label: label ?? "", required: required === true,
      help, maxLength, decimals, minSelections, maxSelections, catalogRef: catalogId, presentation: question.presentation,
      options: options?.map((choice) => ({ choiceId: choice.choiceId ?? createRequestUuid(), label: choice.label ?? "" })),
      recipientFilters: recipientFilters?.flatMap(({ mode, fieldId, sourceFieldId }) => mode === "answer" && fieldId && sourceFieldId
        ? [{ mode, fieldId, sourceFieldId }] : []),
      photoSource, minFiles, maxFiles, visibleIf: question.visibleIf, calculation: question.calculation,
      rows: question.rows, rowsOf: question.rowsOf,
    };
  });
  const reading = values.draft.reading;
  return { ...values.draft, format: 1, questions: ready,
    ...(reading ? { reading: readingWithoutRemovedQuestions(reading, questions) } : {}),
    titles: titles.map(({ titleId, text, start }) => ({ titleId: titleId ?? createRequestUuid(), text: text.trim(), start })) };
}
