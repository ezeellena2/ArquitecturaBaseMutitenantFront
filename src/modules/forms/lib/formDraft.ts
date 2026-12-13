import type { FormReading } from "../documents/types";
import { readingRequest, readingWithoutRemovedQuestions } from "../documents/lib/documentReading";
import type { TFunction } from "i18next";
import { createRequestUuid } from "@/shared/api/requestUuid";
import type { FormatState } from "@/shared/format/useFormat";
import type {
  CreateFormRequest,
  FormAudience,
  FormCatalogPresentationDetail,
  FormChoiceInput,
  FormChoiceResponse,
  FormDetailResponse,
  FormDraftUpdatedResponse,
  FormCalculation,
  FormLogicCondition,
  FormQuestionInput,
  FormQuestionResponse,
  FormQuestionType,
  FormPhotoSource,
  FormRowsRange,
  FormSectionTitleInput,
  FormSectionTitleResponse,
  UpdateFormDraftRequest,
} from "../api/types";
import { formLimits } from "./formLimits";
import {
  choiceReferenceId, questionLogicFromSave, questionReferenceId, remapQuestionLogic, savedLogicMatches, withQuestionLogicInputs,
} from "./formDraftLogic";
import { compileFormula } from "./formula";
import {
  missingRecipientFilterParts,
  recipientFilterFromResponse,
  sameRecipientFilters,
  toRecipientFilterInput,
  type RecipientFilterDraft,
  type RecipientFilterErrors,
} from "./recipientFilters";

export type FormQuestionKind = FormQuestionType | "Catalog";

export function isFileQuestion(kind: FormQuestionKind): kind is "Photo" | "Document" {
  return kind === "Photo" || kind === "Document";
}

export interface FormChoiceDraft {
  readonly localKey: string;
  readonly choiceId: string | null;
  readonly clientChoiceId?: string;
  readonly label: string;
}

export interface FormQuestionDraft {
  readonly localKey: string;
  readonly fieldId: string | null;
  readonly clientFieldId?: string;
  readonly kind: FormQuestionKind;
  readonly catalogMultiple: boolean;
  readonly label: string;
  readonly help: string;
  readonly required: boolean;
  readonly maxLength: string;
  readonly decimals: string;
  readonly minSelections: string;
  readonly maxSelections: string;
  readonly photoSource?: FormPhotoSource;
  readonly minFiles?: string;
  readonly maxFiles?: string;
  readonly options: readonly FormChoiceDraft[];
  readonly catalogId: string | null;
  readonly catalogName: string | null;
  readonly presentation: FormCatalogPresentationDetail | null;
  /** «Qué opciones ve cada persona» (E16), solo en una pregunta de un catálogo; ausente es sin filtros, como en el contrato. */
  readonly recipientFilters?: readonly RecipientFilterDraft[];
  readonly visibleIf?: FormLogicCondition[];
  readonly calculation?: FormCalculation;
  readonly calculationAmount?: boolean;
  readonly calculationDecimalsInput?: string;
  readonly rows?: FormRowsRange;
  readonly rowsOf?: string;
}

export interface FormTitleDraft {
  readonly localKey: string;
  readonly titleId: string | null;
  readonly text: string;
}

export type FormEditorItem =
  | { readonly itemKind: "question"; readonly question: FormQuestionDraft }
  | { readonly itemKind: "title"; readonly title: FormTitleDraft };

export interface FormDraftState {
  readonly name: string;
  readonly prefix: string;
  readonly audience: FormAudience;
  readonly appOnly?: boolean;
  readonly offerWhen?: string;
  readonly reading?: FormReading | null;
  readonly autoLoad?: boolean;
  readonly submitLabel: string;
  readonly items: readonly FormEditorItem[];
}

export interface QuestionLocalErrors {
  readonly maxLength?: string;
  readonly decimals?: string;
  readonly minSelections?: string;
  readonly maxSelections?: string;
  readonly minFiles?: string;
  readonly maxFiles?: string;
  readonly options?: string;
  readonly catalog?: string;
  readonly calculation?: string;
  readonly rows?: string;
  readonly presentation?: string;
  /** Lo que le falta a cada filtro de la pregunta, por su clave local (O16). */
  readonly recipientFilters?: Readonly<Record<string, RecipientFilterErrors>>;
}

export interface FormLocalErrors {
  readonly name?: string;
  readonly prefix?: string;
  readonly byItemKey: Readonly<Record<string, QuestionLocalErrors>>;
}

const prefixPattern = /^[A-Z][A-Z0-9]{0,11}$/;

let keyCounter = 0;
export function nextEditorKey(prefix: string): string {
  keyCounter += 1;
  return `${prefix}-${keyCounter}`;
}

export function normalizePrefixInput(raw: string): string {
  return raw.replace(/[a-z]/g, (letter) => letter.toUpperCase());
}

export function isValidPrefix(value: string): boolean {
  return prefixPattern.test(value);
}

export function isMultiChoiceQuestion(question: Pick<FormQuestionDraft, "kind" | "catalogMultiple">): boolean {
  return question.kind === "MultiChoice" || (question.kind === "Catalog" && question.catalogMultiple);
}

export function apiTypeOfQuestion(question: Pick<FormQuestionDraft, "kind" | "catalogMultiple">): FormQuestionType {
  if (question.kind === "Catalog") return question.catalogMultiple ? "MultiChoice" : "Choice";
  return question.kind;
}

export function createEmptyChoice(): FormChoiceDraft {
  return { localKey: nextEditorKey("opt"), choiceId: null, clientChoiceId: createRequestUuid(), label: "" };
}

export function createEmptyQuestion(kind: FormQuestionKind = "ShortText"): FormQuestionDraft {
  return {
    localKey: nextEditorKey("q"),
    fieldId: null,
    clientFieldId: createRequestUuid(),
    kind,
    catalogMultiple: false,
    label: "",
    help: "",
    required: kind === "MultiChoice",
    maxLength: "",
    decimals: "0",
    minSelections: "1",
    maxSelections: "3",
    ...(isFileQuestion(kind) ? { minFiles: "0", maxFiles: "1" } : {}),
    ...(kind === "Photo" ? { photoSource: "CameraOrGallery" as const } : {}),
    options: kind === "Choice" || kind === "MultiChoice"
      ? [createEmptyChoice(), createEmptyChoice()]
      : [],
    catalogId: null,
    catalogName: null,
    presentation: null,
  };
}

export function createEmptyTitle(): FormTitleDraft {
  return {
    localKey: nextEditorKey("t"),
    titleId: null,
    text: "",
  };
}

export function emptyNewFormDraft(defaultSubmitLabel: string): FormDraftState {
  return {
    name: "",
    prefix: "",
    audience: "Employees",
    submitLabel: defaultSubmitLabel,
    items: [],
  };
}

function questionFromResponse(question: FormQuestionResponse): FormQuestionDraft {
  const isCatalog = question.catalogId != null;
  const kind: FormQuestionKind = isCatalog ? "Catalog" : question.type;
  const catalogMultiple = isCatalog && question.type === "MultiChoice";
  const minVal = question.minSelections ?? (question.required ? 1 : 0);
  const maxVal = question.maxSelections ?? 3;
  return {
    localKey: question.fieldId || nextEditorKey("q"),
    fieldId: question.fieldId,
    kind,
    catalogMultiple,
    label: question.label,
    help: question.help ?? "",
    required: question.type === "MultiChoice" ? minVal > 0
      : isFileQuestion(question.type) ? (question.minFiles ?? Number(question.required)) > 0 : question.required,
    maxLength: question.maxLength != null ? String(question.maxLength) : "",
    decimals: String(question.decimals ?? 0),
    minSelections: String(minVal),
    maxSelections: String(maxVal),
    ...(isFileQuestion(question.type) ? { minFiles: String(question.minFiles ?? Number(question.required)), maxFiles: String(question.maxFiles ?? 1) } : {}),
    ...(question.type === "Photo" ? { photoSource: question.photoSource ?? "CameraOrGallery" } : {}),
    options: question.options.map((opt: FormChoiceResponse) => ({
      localKey: opt.choiceId || nextEditorKey("opt"),
      choiceId: opt.choiceId,
      label: opt.label,
    })),
    catalogId: question.catalogId ?? null,
    catalogName: null,
    presentation: question.presentation
      ? { title: [...question.presentation.title], description: [...question.presentation.description] }
      : null,
    recipientFilters: (question.recipientFilters ?? []).map((filter) => recipientFilterFromResponse(filter, nextEditorKey("rf"))),
    visibleIf: question.visibleIf,
    calculation: question.calculation,
    rows: question.rows,
    rowsOf: question.rowsOf,
  };
}

function titleFromResponse(title: FormSectionTitleResponse): FormTitleDraft {
  return {
    localKey: title.titleId || nextEditorKey("t"),
    titleId: title.titleId,
    text: title.text,
  };
}

/**
 * Combina `questions` y `titles` según `title.start`, la posición entre preguntas principales. Las preguntas de un bloque
 * siguen a su encabezado y no ocupan otra posición para un título.
 */
export function draftFromFormDetail(detail: Pick<FormDetailResponse, "name" | "prefix" | "audience" | "submitLabel" | "appOnly" | "offerWhen" | "reading" | "autoLoad" | "questions" | "titles">): FormDraftState {
  const byStart = new Map<number, FormSectionTitleResponse[]>();
  const topLevelCount = detail.questions.filter((question) => !question.rowsOf).length;
  for (const title of detail.titles) {
    const clamped = Math.max(0, Math.min(topLevelCount, title.start));
    const bucket = byStart.get(clamped);
    if (bucket) bucket.push(title);
    else byStart.set(clamped, [title]);
  }
  const items: FormEditorItem[] = [];
  let position = 0;
  const appendTitles = () => {
    for (const title of byStart.get(position) ?? []) {
      items.push({ itemKind: "title", title: titleFromResponse(title) });
    }
  };
  for (const question of detail.questions) {
    if (!question.rowsOf) {
      appendTitles();
      position += 1;
    }
    items.push({ itemKind: "question", question: questionFromResponse(question) });
  }
  appendTitles();
  return {
    name: detail.name,
    prefix: detail.prefix,
    audience: detail.audience,
    ...(detail.appOnly !== undefined ? { appOnly: detail.appOnly } : {}),
    ...(detail.offerWhen != null ? { offerWhen: detail.offerWhen } : {}),
    ...(detail.reading !== undefined ? { reading: detail.reading } : {}),
    ...(detail.autoLoad !== undefined ? { autoLoad: detail.autoLoad } : {}),
    submitLabel: detail.submitLabel,
    items,
  };
}

export function splitEditorItems(items: readonly FormEditorItem[]): {
  questions: FormQuestionDraft[];
  titles: Array<FormTitleDraft & { start: number }>;
} {
  const questions: FormQuestionDraft[] = [];
  const titles: Array<FormTitleDraft & { start: number }> = [];
  let position = 0;
  for (const item of items) {
    if (item.itemKind === "question") {
      questions.push(item.question);
      if (!item.question.rowsOf) position += 1;
    } else {
      titles.push({ ...item.title, start: position });
    }
  }
  return { questions, titles };
}

function parseWholeNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

export function parseDecimalPlaces(raw: string): number | null {
  const decimals = parseWholeNumber(raw);
  return decimals !== null && decimals <= formLimits.maxDecimals ? decimals : null;
}

export function hasInvalidCalculationDecimals(question: FormQuestionDraft): boolean {
  return question.kind === "Calculation" && question.calculationDecimalsInput !== undefined
    && !(question.calculationAmount ?? Boolean(question.calculation?.currency))
    && parseDecimalPlaces(question.calculationDecimalsInput) === null;
}

/** La pregunta como viaja; con `format`, sus filtros fijos como los lee el servidor (`toRecipientFilterInput`). */
export function toQuestionInput(question: FormQuestionDraft, format?: FormatState): FormQuestionInput {
  const type = apiTypeOfQuestion(question);
  const isText = type === "ShortText" || type === "LongText";
  const isNumber = type === "Number";
  const isMulti = type === "MultiChoice";
  const isCatalog = question.kind === "Catalog";
  const isOwnChoice = !isCatalog && (type === "Choice" || type === "MultiChoice");

  const parsedMaxLength = isText && question.maxLength.trim() !== "" ? parseWholeNumber(question.maxLength) : null;
  const parsedDecimals = isNumber ? (parseWholeNumber(question.decimals) ?? 0) : null;
  const parsedMin = isMulti ? (parseWholeNumber(question.minSelections) ?? (question.required ? 1 : 0)) : null;
  const parsedMax = isMulti ? (parseWholeNumber(question.maxSelections) ?? 3) : null;
  const files = isFileQuestion(type);
  const minFiles = files ? (parseWholeNumber(question.minFiles ?? "0") ?? 0) : undefined;
  const maxFiles = files ? (parseWholeNumber(question.maxFiles ?? "1") ?? 1) : undefined;
  const required = type === "Calculation" ? false
    : type === "Rows" ? (question.rows?.minRows ?? 0) > 0
      : files ? (minFiles ?? 0) > 0 : isMulti ? (parsedMin ?? 0) > 0 : question.required;

  const options: FormChoiceInput[] = isOwnChoice
    ? question.options.map((opt) => ({
        choiceId: opt.choiceId,
        label: opt.label.trim(),
      }))
    : [];

  return {
    fieldId: question.fieldId,
    type,
    label: question.label.trim(),
    help: question.help.trim() ? question.help.trim() : null,
    required,
    maxLength: parsedMaxLength,
    decimals: parsedDecimals,
    minSelections: parsedMin,
    maxSelections: parsedMax,
    ...(files ? { minFiles, maxFiles } : {}),
    ...(type === "Photo" ? { photoSource: question.photoSource ?? "CameraOrGallery" } : {}),
    catalogId: isCatalog ? question.catalogId : null,
    presentation: isCatalog && question.presentation
      ? { title: [...question.presentation.title], description: [...question.presentation.description] }
      : null,
    recipientFilters: isCatalog ? (question.recipientFilters ?? []).map((filter) => toRecipientFilterInput(filter, format)) : null,
    options,
  };
}

/**
 * El `PUT` del borrador. Sin `format`, como se compara con la lectura (lo sucio, el corte de red); con él, como viaja: un filtro
 * fijo guardado, como lo escribe la persona (`writtenRecipientFilterValue`).
 */
export function toUpdateDraftRequest(draft: FormDraftState, version: number, lockedPrefix?: string, format?: FormatState, savedOfferWhen?: string | null): UpdateFormDraftRequest {
  const { questions, titles } = splitEditorItems(draft.items);
  const questionInputs = withQuestionLogicInputs(questions, questions.map((question) => toQuestionInput(question, format)));
  const titleInputs: FormSectionTitleInput[] = titles.map((title) => ({
    titleId: title.titleId,
    text: title.text.trim(),
    start: title.start,
  }));
  return {
    name: draft.name.trim(),
    prefix: lockedPrefix ?? draft.prefix.trim(),
    audience: draft.audience,
    ...(draft.appOnly !== undefined ? { appOnly: draft.appOnly } : {}),
    ...(draft.offerWhen !== undefined && draft.offerWhen.trim() !== (savedOfferWhen ?? "") ? { offerWhen: draft.offerWhen.trim() } : {}),
    ...(draft.reading !== undefined ? { reading: readingRequest(draft.reading, questions) } : {}),
    ...(draft.autoLoad !== undefined ? { autoLoad: draft.autoLoad } : {}),
    submitLabel: draft.submitLabel.trim(),
    questions: questionInputs,
    titles: titleInputs,
    version,
  };
}

export function toCreateFormRequest(draft: FormDraftState): CreateFormRequest {
  const { questions, titles } = splitEditorItems(draft.items);
  const trimmedPrefix = draft.prefix.trim();
  return {
    name: draft.name.trim(),
    prefix: trimmedPrefix === "" ? null : trimmedPrefix,
    audience: draft.audience,
    submitLabel: draft.submitLabel.trim(),
    questions: withQuestionLogicInputs(questions, questions.map((question) => toQuestionInput(question))),
    titles: titles.map((title) => ({
      titleId: null,
      text: title.text.trim(),
      start: title.start,
    })),
  };
}

function samePresentation(
  left: { readonly title?: readonly string[] | null; readonly description?: readonly string[] | null } | null | undefined,
  right: { readonly title?: readonly string[] | null; readonly description?: readonly string[] | null } | null | undefined,
): boolean {
  if (!left && !right) return true;
  if (!left || !right) return false;
  const lt = left.title ?? [];
  const rt = right.title ?? [];
  const ld = left.description ?? [];
  const rd = right.description ?? [];
  return lt.length === rt.length
    && ld.length === rd.length
    && lt.every((item, index) => item === rt[index])
    && ld.every((item, index) => item === rd[index]);
}

function sameQuestionContent(sent: FormQuestionInput, saved: FormQuestionResponse): boolean {
  const sentHelp = sent.help?.trim() ? sent.help.trim() : null;
  const savedHelp = saved.help?.trim() ? saved.help.trim() : null;
  const sentDecimals = sent.type === "Number" ? (sent.decimals ?? 0) : null;
  const savedDecimals = saved.type === "Number" ? (saved.decimals ?? 0) : null;
  const sentOptions = sent.options ?? [];
  if (
    sent.type !== saved.type
    || (sent.label ?? "").trim() !== saved.label.trim()
    || sentHelp !== savedHelp
    || Boolean(sent.required) !== saved.required
    || (sent.maxLength ?? null) !== (saved.maxLength ?? null)
    || sentDecimals !== savedDecimals
    || (sent.minSelections ?? null) !== (saved.minSelections ?? null)
    || (sent.maxSelections ?? null) !== (saved.maxSelections ?? null)
    || (sent.minFiles ?? null) !== (saved.minFiles ?? null)
    || (sent.maxFiles ?? null) !== (saved.maxFiles ?? null)
    || (sent.photoSource ?? null) !== (saved.photoSource ?? null)
    || (sent.catalogId ?? null) !== (saved.catalogId ?? null)
    || !samePresentation(sent.presentation, saved.presentation)
    || !sameRecipientFilters(sent.recipientFilters, saved.recipientFilters)
    || sentOptions.length !== saved.options.length
  ) {
    return false;
  }
  return sentOptions.every((opt, index) => (opt.label ?? "").trim() === saved.options[index]?.label.trim());
}

/**
 * Compara solo el contenido del borrador enviado contra la relectura del servidor, ignorando `version` y las identidades
 * emitidas por el servidor (`fieldId`, `choiceId`, `titleId`). Se usa exclusivamente para recuperar un corte de red al guardar.
 */
export function matchesSavedContentIgnoringIds(sent: UpdateFormDraftRequest, fresh: FormDetailResponse): boolean {
  const sentQuestions = sent.questions ?? [];
  const sentTitles = sent.titles ?? [];
  if (
    (sent.name ?? "").trim() !== fresh.name.trim()
    || (sent.prefix ?? "").trim() !== fresh.prefix.trim()
    || sent.audience !== fresh.audience
    || (sent.appOnly !== undefined && sent.appOnly !== Boolean(fresh.appOnly))
    || (sent.offerWhen != null && sent.offerWhen !== (fresh.offerWhen ?? ""))
    || (sent.submitLabel ?? "").trim() !== fresh.submitLabel.trim()
    || sentQuestions.length !== fresh.questions.length
    || sentTitles.length !== fresh.titles.length
  ) {
    return false;
  }
  const aliases = new Map(sentQuestions.flatMap((question, index) =>
    question.clientFieldId && fresh.questions[index] ? [[question.clientFieldId, fresh.questions[index].fieldId]] : []));
  const freshDraft = draftFromFormDetail(fresh);
  const canonicalReading = freshDraft.reading == null ? null : readingRequest(freshDraft.reading, splitEditorItems(freshDraft.items).questions);
  const adjustedReading = sent.reading && {
    ...sent.reading,
    fields: sent.reading.fields?.map((field) => ({ ...field, fieldId: aliases.get(field.fieldId) ?? field.fieldId })),
    duplicateFieldIds: sent.reading.duplicateFieldIds?.map((id) => aliases.get(id) ?? id),
    attachmentFieldId: sent.reading.attachmentFieldId ? aliases.get(sent.reading.attachmentFieldId) ?? sent.reading.attachmentFieldId : null,
  };
  if (sent.reading !== undefined && JSON.stringify(adjustedReading) !== JSON.stringify(canonicalReading)) return false;
  if (sent.autoLoad != null && sent.autoLoad !== Boolean(fresh.autoLoad)) return false;
  if (!sentQuestions.every((q, index) => fresh.questions[index] !== undefined && sameQuestionContent({
    ...q,
    recipientFilters: q.recipientFilters?.map((filter) => filter.sourceFieldId
      ? { ...filter, sourceFieldId: aliases.get(filter.sourceFieldId) ?? filter.sourceFieldId }
      : filter) ?? q.recipientFilters,
  }, fresh.questions[index]))) {
    return false;
  }
  if (!savedLogicMatches(sentQuestions, fresh.questions)) return false;
  return sentTitles.every((title, index) => {
    const other = fresh.titles[index];
    return other !== undefined && (title.text ?? "").trim() === other.text.trim() && title.start === other.start;
  });
}

/** Determina si el borrador actual difiere de lo guardado (incluyendo reordenamientos o cambios de identidad). */
export function isDraftDirty(draft: FormDraftState, saved: FormDetailResponse): boolean {
  if (draft.items.some((item) => item.itemKind === "question" && hasInvalidCalculationDecimals(item.question))) return true;
  const candidate = toUpdateDraftRequest(draft, saved.version, saved.prefixLocked ? saved.prefix : undefined, undefined, saved.offerWhen);
  if (!matchesSavedContentIgnoringIds(candidate, saved)) return true;
  const sentQuestions = candidate.questions ?? [];
  const sentTitles = candidate.titles ?? [];
  for (let i = 0; i < sentQuestions.length; i += 1) {
    const q = sentQuestions[i]!;
    const sq = saved.questions[i]!;
    if ((q.fieldId ?? null) !== sq.fieldId) return true;
    const opts = q.options ?? [];
    for (let j = 0; j < opts.length; j += 1) {
      if ((opts[j]!.choiceId ?? null) !== sq.options[j]!.choiceId) return true;
    }
  }
  for (let i = 0; i < sentTitles.length; i += 1) {
    if ((sentTitles[i]!.titleId ?? null) !== saved.titles[i]!.titleId) return true;
  }
  return false;
}

/** Actualiza el borrador y la ficha guardada con las identidades y la versión devueltas por `PUT /{id}/draft`. */
export function applyDraftUpdated(
  draft: FormDraftState,
  saved: FormDetailResponse,
  sent: UpdateFormDraftRequest,
  updated: FormDraftUpdatedResponse,
): { nextDraft: FormDraftState; nextSaved: FormDetailResponse } {
  let qIndex = 0;
  let tIndex = 0;
  const logic = questionLogicFromSave(splitEditorItems(draft.items).questions, updated.questions);
  const nextItems: FormEditorItem[] = draft.items.map((item): FormEditorItem => {
    if (item.itemKind === "question") {
      const updatedLogic = logic[qIndex];
      const updatedQuestion = updated.questions[qIndex];
      qIndex += 1;
      const nextFieldId = updatedQuestion?.fieldId ?? item.question.fieldId;
      const nextOptions = item.question.options.map((opt, optIdx) => ({
        ...opt,
        choiceId: updatedQuestion?.options[optIdx]?.choiceId ?? opt.choiceId,
        label: opt.label.trim(),
      }));
      // Los filtros, como los guardó el back (un valor fijo normalizado y sus nombres), con las claves locales de antes.
      const nextFilters = updatedQuestion
        ? (updatedQuestion.recipientFilters ?? []).map((filter, filterIdx) =>
            recipientFilterFromResponse(filter, item.question.recipientFilters?.[filterIdx]?.localKey ?? nextEditorKey("rf")))
        : item.question.recipientFilters;
      return {
        itemKind: "question",
        question: {
          ...item.question,
          ...updatedLogic,
          fieldId: nextFieldId,
          label: item.question.label.trim(),
          help: item.question.help.trim(),
          options: nextOptions,
          recipientFilters: nextFilters,
        },
      };
    }
    const updatedTitle = updated.titles[tIndex];
    tIndex += 1;
    return {
      itemKind: "title",
      title: {
        ...item.title,
        titleId: updatedTitle?.titleId ?? item.title.titleId,
        text: item.title.text.trim(),
      },
    };
  });

  const offerWhen = sent.offerWhen ?? saved.offerWhen;
  const reading = draft.reading == null ? draft.reading === null ? null : saved.reading
    : readingWithoutRemovedQuestions(draft.reading, splitEditorItems(draft.items).questions);
  const autoLoad = sent.autoLoad ?? saved.autoLoad;
  const normalizedDraft: FormDraftState = {
    name: sent.name ?? draft.name.trim(),
    prefix: sent.prefix ?? draft.prefix.trim(),
    audience: sent.audience ?? draft.audience,
    ...((sent.appOnly !== undefined || updated.appOnly !== undefined) ? { appOnly: updated.appOnly ?? false } : {}),
    ...(offerWhen ? { offerWhen } : {}),
    ...(reading !== undefined ? { reading } : {}),
    ...(autoLoad !== undefined ? { autoLoad } : {}),
    submitLabel: sent.submitLabel ?? draft.submitLabel.trim(),
    items: nextItems,
  };

  const nextSaved: FormDetailResponse = {
    ...saved,
    name: normalizedDraft.name,
    prefix: normalizedDraft.prefix,
    audience: normalizedDraft.audience,
    appOnly: normalizedDraft.appOnly ?? saved.appOnly,
    ...(offerWhen !== undefined ? { offerWhen: offerWhen || null } : {}),
    reading,
    autoLoad,
    whatsAppConnected: updated.whatsAppConnected ?? saved.whatsAppConnected,
    submitLabel: normalizedDraft.submitLabel,
    questions: updated.questions,
    titles: updated.titles,
    version: updated.version,
  };

  return { nextDraft: normalizedDraft, nextSaved };
}

/**
 * El borrador que se ve cuando termina un guardado: si nada cambió desde el clic, el guardado (`saved`); si la persona siguió
 * escribiendo, lo suyo, que queda como cambio sin guardar, con las identidades que asignó el servidor a las preguntas,
 * opciones y títulos que ya viajaron, buscadas por su clave local (no por su lugar, que pudo cambiar).
 */
export function keepEditsMadeWhileSaving(current: FormDraftState, sent: FormDraftState, saved: FormDraftState): FormDraftState {
  if (current === sent) return saved;
  const sentItems = new Map(sent.items.map((item) => [editorItemKey(item), item]));
  const savedItems = new Map(saved.items.map((item) => [editorItemKey(item), item]));
  const items = current.items.map((item) =>
    withIdsAssignedSince(item, sentItems.get(editorItemKey(item)), savedItems.get(editorItemKey(item))));
  return { ...current, items };
}

/**
 * `edited`, que se armó sobre `before`, con las identidades que tiene ahora `latest` (un guardado pudo asignarlas mientras
 * tanto): la de la pregunta o el título, y la de cada opción por su clave local, solo donde la edición no las cambió. Un
 * cambio de tipo vuelve otra la pregunta (`applyQuestionKindChange` le borra los ids): no toma los de antes.
 */
export function withIdsAssignedSince(
  edited: FormEditorItem,
  before: FormEditorItem | undefined,
  latest: FormEditorItem | undefined,
): FormEditorItem {
  if (edited.itemKind === "title") {
    if (before?.itemKind !== "title" || latest?.itemKind !== "title" || edited.title.titleId !== before.title.titleId) return edited;
    return { itemKind: "title", title: { ...edited.title, titleId: latest.title.titleId } };
  }
  if (before?.itemKind !== "question" || latest?.itemKind !== "question") return edited;
  const question = edited.question;
  if (question.fieldId !== before.question.fieldId || question.kind !== before.question.kind
    || latest.question.kind !== before.question.kind || question.clientFieldId !== before.question.clientFieldId
    || latest.question.clientFieldId !== before.question.clientFieldId) return edited;
  const choiceIdsBefore = new Map(before.question.options.map((option) => [option.localKey, option.choiceId]));
  const choiceIdsNow = new Map(latest.question.options.map((option) => [option.localKey, option.choiceId]));
  return {
    itemKind: "question",
    question: {
      ...question,
      fieldId: latest.question.fieldId,
      options: question.options.map((option) =>
        choiceIdsNow.has(option.localKey) && choiceIdsBefore.get(option.localKey) === option.choiceId
          ? { ...option, choiceId: choiceIdsNow.get(option.localKey) ?? null }
          : option),
    },
  };
}

/** La clave local de una pregunta o un título del editor. */
export function editorItemKey(item: FormEditorItem): string {
  return item.itemKind === "question" ? item.question.localKey : item.title.localKey;
}

/**
 * Al conservar los cambios tras un 409, recrea las preguntas quitadas con alias nuevos para el próximo `PUT`.
 * Si la pregunta sigue en lo guardado, retira las opciones eliminadas tal como avisa el diálogo.
 */
export function reconcileDraftWithFresh(draft: FormDraftState, fresh: FormDetailResponse): FormDraftState {
  const freshQuestions = new Map(fresh.questions.map((q) => [q.fieldId, q]));
  const freshTitleIds = new Set(fresh.titles.map((title) => title.titleId));
  const fieldAliases = new Map<string, string>();
  const choiceAliases = new Map<string, Map<string, string>>();
  const nextItems: FormEditorItem[] = draft.items.map((item) => {
    if (item.itemKind === "title") {
      if (item.title.titleId && !freshTitleIds.has(item.title.titleId)) {
        return { itemKind: "title", title: { ...item.title, titleId: null } };
      }
      return item;
    }
    const q = item.question;
    if (!q.fieldId) return item;
    const freshQuestion = freshQuestions.get(q.fieldId);
    if (!freshQuestion) {
      const previousReference = questionReferenceId(q);
      const clientFieldId = createRequestUuid();
      const aliases = new Map<string, string>();
      fieldAliases.set(previousReference, clientFieldId);
      choiceAliases.set(previousReference, aliases);
      return {
        itemKind: "question",
        question: {
          ...q,
          fieldId: null,
          clientFieldId,
          options: q.options.map((option) => {
            if (!option.choiceId && option.clientChoiceId) return option;
            const clientChoiceId = createRequestUuid();
            aliases.set(choiceReferenceId(option), clientChoiceId);
            return { ...option, choiceId: null, clientChoiceId };
          }),
        },
      };
    }
    const freshChoiceIds = new Set(freshQuestion.options.map((opt) => opt.choiceId));
    return {
      itemKind: "question",
      question: {
        ...q,
        options: q.options.filter((opt) => !opt.choiceId || freshChoiceIds.has(opt.choiceId)),
      },
    };
  });
  return {
    ...draft,
    prefix: fresh.prefixLocked ? fresh.prefix : draft.prefix,
    items: fieldAliases.size === 0 ? nextItems : nextItems.map((item) => item.itemKind === "title" ? item : {
      ...item, question: { ...item.question, ...remapQuestionLogic(item.question, fieldAliases, choiceAliases) },
    }),
  };
}

/** Resumen de la columna «Tipo» (decisión 285: sin catálogo ni sus detalles; con varias muestra «…, hasta N»). */
export function questionTypeSummary(
  question: Pick<FormQuestionDraft, "kind" | "catalogMultiple" | "maxSelections" | "maxFiles">,
  t: TFunction,
  formatEnum: (enumName: string, value: string) => string,
  formatInteger: (value: number) => string,
): string {
  const max = parseWholeNumber(question.maxSelections) ?? 3;
  if (question.kind === "Catalog") {
    return question.catalogMultiple
      ? t("forms:formEditor.catalogQuestion.typeMultiUpTo", {
          n: formatInteger(max),
          defaultValue: `Elegir de un catálogo, varias, hasta ${formatInteger(max)}`,
        })
      : t("forms:formEditor.catalogQuestion.typeSingle", { defaultValue: "Elegir de un catálogo" });
  }
  if (question.kind === "MultiChoice") {
    return t("forms:formEditor.questions.types.multiUpTo", { n: formatInteger(max) });
  }
  const label = formatEnum("FormQuestionType", question.kind);
  return isFileQuestion(question.kind) ? t("forms:formEditor.questions.files.summary", {
    label, max: formatInteger(parseWholeNumber(question.maxFiles ?? "1") ?? 1),
  }) : label;
}

export function canHaveConditions(question: Pick<FormQuestionDraft, "kind" | "rowsOf">): boolean {
  return !question.rowsOf && question.kind !== "Rows" && question.kind !== "Calculation" && question.kind !== "Location";
}

export function dropsConditionsOnKindChange(question: FormQuestionDraft, nextKind: FormQuestionKind): boolean {
  return Boolean(question.visibleIf?.length) && canHaveConditions(question)
    && !canHaveConditions({ kind: nextKind, rowsOf: question.rowsOf });
}

/** Cambia el tipo de una pregunta conservando los datos compatibles (decisión 162). */
export function applyQuestionKindChange(question: FormQuestionDraft, nextKind: FormQuestionKind): FormQuestionDraft {
  const isChoice = nextKind === "Choice" || nextKind === "MultiChoice";
  const maxOwn = nextKind === "MultiChoice" ? formLimits.multiChoiceOptions : formLimits.choiceOptions;
  const preservedOptions = isChoice
    ? (question.options.length > 0
        ? question.options.slice(0, maxOwn).map((opt) => ({ ...opt, choiceId: null, clientChoiceId: createRequestUuid() }))
        : [createEmptyChoice(), createEmptyChoice()])
    : [];
  const required = isFileQuestion(question.kind) ? (parseWholeNumber(question.minFiles ?? "0") ?? 0) > 0 : question.required;
  const nextRequired = nextKind === "MultiChoice" || required;
  const nextMin = nextKind === "MultiChoice" ? (nextRequired ? "1" : "0") : "1";
  return {
    ...question,
    fieldId: null,
    clientFieldId: createRequestUuid(),
    kind: nextKind,
    catalogMultiple: false,
    required: nextRequired,
    maxLength: nextKind === "ShortText" || nextKind === "LongText" ? question.maxLength : "",
    decimals: nextKind === "Number" ? question.decimals : "0",
    minSelections: nextMin,
    maxSelections: "3",
    minFiles: isFileQuestion(nextKind) ? String(Number(required)) : undefined,
    maxFiles: isFileQuestion(nextKind) ? "1" : undefined,
    photoSource: nextKind === "Photo" ? "CameraOrGallery" : undefined,
    options: preservedOptions,
    catalogId: null,
    catalogName: null,
    presentation: null,
    recipientFilters: [],
    visibleIf: dropsConditionsOnKindChange(question, nextKind) ? undefined : question.visibleIf,
    calculation: undefined,
    calculationAmount: undefined,
    calculationDecimalsInput: undefined,
    rows: undefined,
  };
}

/** Validación local al enviar (decisión del 2026-10-24: nada va en rojo antes de tocar Guardar). */
export function validateFormDraft(
  draft: FormDraftState,
  options: { isNew: boolean; prefixLocked: boolean },
  t: TFunction,
  formatInteger: (value: number) => string,
): { valid: boolean; errors: FormLocalErrors } {
  let nameError: string | undefined;
  let prefixError: string | undefined;
  const byItemKey: Record<string, QuestionLocalErrors> = {};

  if (!draft.name.trim()) {
    nameError = t("forms:formEditor.errors.nameRequired");
  }
  if (!options.prefixLocked) {
    const trimmedPrefix = draft.prefix.trim();
    if (!options.isNew && !trimmedPrefix) {
      prefixError = t("forms:formEditor.errors.prefixRequired");
    } else if (trimmedPrefix && !isValidPrefix(trimmedPrefix)) {
      prefixError = t("forms:formEditor.errors.prefixInvalid");
    }
  }

  for (const item of draft.items) {
    if (item.itemKind !== "question") continue;
    const q = item.question;
    let qErr: QuestionLocalErrors = {};
    if ((q.kind === "ShortText" || q.kind === "LongText") && q.maxLength.trim() !== "") {
      const parsed = parseWholeNumber(q.maxLength);
      if (parsed === null || parsed < 1 || parsed > formLimits.maxTextLength) {
        qErr = { ...qErr, maxLength: t("forms:formEditor.errors.maxLengthRange", { max: formatInteger(formLimits.maxTextLength) }) };
      }
    }
    if ((q.kind === "Number" && q.decimals.trim() !== "" && parseDecimalPlaces(q.decimals) === null)
      || hasInvalidCalculationDecimals(q)) {
      qErr = { ...qErr, decimals: t("forms:formEditor.errors.decimalsRange", { max: formatInteger(formLimits.maxDecimals) }) };
    }
    if (q.kind === "Calculation") {
      if (q.calculationAmount && !q.calculation?.currency) {
        qErr = { ...qErr, calculation: t("forms:formEditor.calculation.chooseCurrency") };
      } else if (q.calculation && compileFormula(q.calculation.tokens).state === "invalid") {
        qErr = { ...qErr, calculation: t("forms:formEditor.calculation.invalidFormula") };
      }
    }
    if (q.kind === "Rows") {
      const min = q.rows?.minRows ?? -1;
      const max = q.rows?.maxRows ?? -1;
      if (!Number.isInteger(min) || !Number.isInteger(max)
        || min < formLimits.rowsMin || min > max || max < 1 || max > formLimits.rowsMax) {
        qErr = { ...qErr, rows: t("forms:formEditor.rows.range") };
      }
    }
    if (isFileQuestion(q.kind)) {
      const min = parseWholeNumber(q.minFiles ?? "0");
      const max = parseWholeNumber(q.maxFiles ?? "1");
      const cap = formLimits.filesPerResponse;
      if (min === null || min < 0 || min > cap) {
        qErr = { ...qErr, minFiles: t("forms:formEditor.errors.minRange", { max: formatInteger(cap) }) };
      }
      if (max === null || max < 1 || max > cap) {
        qErr = { ...qErr, maxFiles: t("forms:formEditor.errors.maxRange", { max: formatInteger(cap) }) };
      } else if (min !== null && min > max && min <= cap) {
        qErr = { ...qErr, minFiles: t("forms:formEditor.errors.minGreaterThanMax") };
      }
    }
    if (isMultiChoiceQuestion(q)) {
      const min = parseWholeNumber(q.minSelections);
      const max = parseWholeNumber(q.maxSelections);
      const maxCap = formLimits.multiChoiceOptions;
      if (min === null || min < 0 || min > maxCap) {
        qErr = { ...qErr, minSelections: t("forms:formEditor.errors.minRange", { max: formatInteger(maxCap) }) };
      }
      if (max === null || max < 1 || max > maxCap) {
        qErr = { ...qErr, maxSelections: t("forms:formEditor.errors.maxRange", { max: formatInteger(maxCap) }) };
      } else if (min !== null && min > max) {
        qErr = { ...qErr, minSelections: t("forms:formEditor.errors.minGreaterThanMax") };
      }
    }
    if (q.kind === "Catalog") {
      if (!q.catalogId) {
        qErr = { ...qErr, catalog: t("forms:catalog.fieldsDialog.catalogRequired") };
      }
      if (q.presentation && q.presentation.title.length === 0) {
        qErr = { ...qErr, presentation: t("forms:catalog.presentation.titleNeedsOne") };
      }
      const filterErrors: Record<string, RecipientFilterErrors> = {};
      for (const filter of q.recipientFilters ?? []) {
        const missing = missingRecipientFilterParts(filter, t);
        if (missing) filterErrors[filter.localKey] = missing;
      }
      if (Object.keys(filterErrors).length > 0) {
        qErr = { ...qErr, recipientFilters: filterErrors };
      }
    }
    if (Object.keys(qErr).length > 0) {
      byItemKey[q.localKey] = qErr;
    }
  }

  const valid = !nameError && !prefixError && Object.keys(byItemKey).length === 0;
  return { valid, errors: { name: nameError, prefix: prefixError, byItemKey } };
}
