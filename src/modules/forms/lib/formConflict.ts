import type { TFunction } from "i18next";
import type { DetailGridItem } from "@/shared/ui/DetailGrid";
import type { FormDetailResponse } from "../api/types";
import {
  draftFromFormDetail,
  questionTypeSummary,
  splitEditorItems,
  toQuestionInput,
  type FormDraftState,
  type FormQuestionDraft,
} from "./formDraft";

export type FormConflictCell =
  | { readonly kind: "text"; readonly text: string; readonly mono?: boolean; readonly note?: string }
  | { readonly kind: "empty" }
  | { readonly kind: "removed" }
  | { readonly kind: "summary"; readonly items: readonly DetailGridItem[] };

export interface FormConflictRow {
  readonly key: string;
  readonly what: string;
  readonly field: string | null;
  readonly saved: FormConflictCell;
  readonly yours: FormConflictCell;
}

interface ConflictFormatters {
  readonly t: TFunction;
  readonly formatBoolean: (value: boolean) => string;
  readonly formatInteger: (value: number) => string;
  readonly formatEnum: (enumName: string, value: string) => string;
}

function textOrEmpty(value: string | null | undefined, mono = false): FormConflictCell {
  const trimmed = value?.trim() ?? "";
  return trimmed ? { kind: "text", text: trimmed, mono } : { kind: "empty" };
}

function summaryItemsOf(question: FormQuestionDraft, fmt: ConflictFormatters): DetailGridItem[] {
  const { t, formatBoolean, formatInteger, formatEnum } = fmt;
  const input = toQuestionInput(question);
  const items: DetailGridItem[] = [
    {
      key: "type",
      label: t("forms:formEditor.questions.columns.type"),
      value: questionTypeSummary(question, t, formatEnum, formatInteger),
    },
  ];
  if (input.type === "Number" && input.decimals != null) {
    items.push({
      key: "decimals",
      label: t("forms:formEditor.questions.fields.decimals"),
      value: formatInteger(input.decimals),
    });
  }
  if ((input.type === "ShortText" || input.type === "LongText") && input.maxLength != null) {
    items.push({
      key: "maxLength",
      label: t("forms:formEditor.questions.fields.maxLength"),
      value: formatInteger(input.maxLength),
    });
  }
  items.push({
    key: "required",
    label: t("forms:formEditor.questions.columns.required"),
    value: formatBoolean(Boolean(input.required)),
  });
  return items;
}

function questionName(question: FormQuestionDraft, t: TFunction): string {
  return question.label.trim() || t("forms:formEditor.conflict.newQuestion");
}

function compareQuestions(
  what: string,
  savedQ: FormQuestionDraft,
  yourQ: FormQuestionDraft,
  fmt: ConflictFormatters,
  keyPrefix: string,
): FormConflictRow[] {
  const { t, formatBoolean, formatInteger, formatEnum } = fmt;
  const rows: FormConflictRow[] = [];
  const savedInput = toQuestionInput(savedQ);
  const yourInput = toQuestionInput(yourQ);

  if ((savedInput.label ?? "") !== (yourInput.label ?? "")) {
    rows.push({
      key: `${keyPrefix}-label`,
      what,
      field: t("forms:formEditor.questions.fields.label"),
      saved: textOrEmpty(savedInput.label),
      yours: textOrEmpty(yourInput.label),
    });
  }

  const savedTypeText = questionTypeSummary(savedQ, t, formatEnum, formatInteger);
  const yourTypeText = questionTypeSummary(yourQ, t, formatEnum, formatInteger);
  if (savedTypeText !== yourTypeText) {
    rows.push({
      key: `${keyPrefix}-type`,
      what,
      field: t("forms:formEditor.questions.columns.type"),
      saved: { kind: "text", text: savedTypeText },
      yours: { kind: "text", text: yourTypeText },
    });
  }

  if (Boolean(savedInput.required) !== Boolean(yourInput.required)) {
    rows.push({
      key: `${keyPrefix}-required`,
      what,
      field: t("forms:formEditor.questions.columns.required"),
      saved: { kind: "text", text: formatBoolean(Boolean(savedInput.required)) },
      yours: { kind: "text", text: formatBoolean(Boolean(yourInput.required)) },
    });
  }

  if ((savedInput.help ?? null) !== (yourInput.help ?? null)) {
    rows.push({
      key: `${keyPrefix}-help`,
      what,
      field: t("forms:formEditor.questions.fields.help"),
      saved: textOrEmpty(savedInput.help),
      yours: textOrEmpty(yourInput.help),
    });
  }

  if ((savedInput.maxLength ?? null) !== (yourInput.maxLength ?? null)) {
    rows.push({
      key: `${keyPrefix}-maxLength`,
      what,
      field: t("forms:formEditor.questions.fields.maxLength"),
      saved: savedInput.maxLength != null ? { kind: "text", text: formatInteger(savedInput.maxLength) } : { kind: "empty" },
      yours: yourInput.maxLength != null ? { kind: "text", text: formatInteger(yourInput.maxLength) } : { kind: "empty" },
    });
  }

  if ((savedInput.decimals ?? null) !== (yourInput.decimals ?? null)) {
    rows.push({
      key: `${keyPrefix}-decimals`,
      what,
      field: t("forms:formEditor.questions.fields.decimals"),
      saved: savedInput.decimals != null ? { kind: "text", text: formatInteger(savedInput.decimals) } : { kind: "empty" },
      yours: yourInput.decimals != null ? { kind: "text", text: formatInteger(yourInput.decimals) } : { kind: "empty" },
    });
  }

  if ((savedInput.minSelections ?? null) !== (yourInput.minSelections ?? null)) {
    rows.push({
      key: `${keyPrefix}-min`,
      what,
      field: t("forms:formEditor.questions.fields.min"),
      saved: savedInput.minSelections != null ? { kind: "text", text: formatInteger(savedInput.minSelections) } : { kind: "empty" },
      yours: yourInput.minSelections != null ? { kind: "text", text: formatInteger(yourInput.minSelections) } : { kind: "empty" },
    });
  }

  if ((savedInput.maxSelections ?? null) !== (yourInput.maxSelections ?? null)) {
    rows.push({
      key: `${keyPrefix}-max`,
      what,
      field: t("forms:formEditor.questions.fields.max"),
      saved: savedInput.maxSelections != null ? { kind: "text", text: formatInteger(savedInput.maxSelections) } : { kind: "empty" },
      yours: yourInput.maxSelections != null ? { kind: "text", text: formatInteger(yourInput.maxSelections) } : { kind: "empty" },
    });
  }

  if ((savedInput.catalogId ?? null) !== (yourInput.catalogId ?? null)) {
    rows.push({
      key: `${keyPrefix}-catalog`,
      what,
      field: t("forms:catalog.fieldsDialog.labels.catalog"),
      saved: textOrEmpty(savedQ.catalogName ?? savedInput.catalogId),
      yours: textOrEmpty(yourQ.catalogName ?? yourInput.catalogId),
    });
  }

  const savedById = new Map(savedQ.options.filter((o) => o.choiceId).map((o) => [o.choiceId!, o]));
  const yourById = new Map(yourQ.options.filter((o) => o.choiceId).map((o) => [o.choiceId!, o]));
  const seenIds = new Set<string>();

  yourQ.options.forEach((opt, index) => {
    const labelField = t("forms:formEditor.questions.fields.optionLabel", { n: formatInteger(index + 1) });
    if (!opt.choiceId) {
      rows.push({
        key: `${keyPrefix}-opt-new-${opt.localKey}`,
        what,
        field: labelField,
        saved: { kind: "removed" },
        yours: textOrEmpty(opt.label),
      });
      return;
    }
    seenIds.add(opt.choiceId);
    const savedOpt = savedById.get(opt.choiceId);
    if (!savedOpt) {
      rows.push({
        key: `${keyPrefix}-opt-gone-${opt.choiceId}`,
        what,
        field: labelField,
        saved: { kind: "removed" },
        yours: {
          kind: "text",
          text: opt.label.trim() || "—",
          note: t("forms:formEditor.conflict.optionCannotKeep"),
        },
      });
      return;
    }
    if (savedOpt.label.trim() !== opt.label.trim()) {
      rows.push({
        key: `${keyPrefix}-opt-${opt.choiceId}`,
        what,
        field: labelField,
        saved: textOrEmpty(savedOpt.label),
        yours: textOrEmpty(opt.label),
      });
    }
  });

  savedQ.options.forEach((savedOpt, index) => {
    if (!savedOpt.choiceId || seenIds.has(savedOpt.choiceId)) return;
    if (!yourById.has(savedOpt.choiceId)) {
      rows.push({
        key: `${keyPrefix}-opt-removed-${savedOpt.choiceId}`,
        what,
        field: t("forms:formEditor.questions.fields.optionLabel", { n: formatInteger(index + 1) }),
        saved: textOrEmpty(savedOpt.label),
        yours: { kind: "removed" },
      });
    }
  });

  return rows;
}

/** Calcula únicamente las diferencias entre lo guardado actualmente en el servidor (`fresh`) y el borrador local (`yours`). */
export function buildFormConflictRows(
  fresh: FormDetailResponse,
  yours: FormDraftState,
  fmt: ConflictFormatters,
  showOfferWhen = false,
): FormConflictRow[] {
  const { t, formatEnum } = fmt;
  const rows: FormConflictRow[] = [];
  const freshDraft = draftFromFormDetail(fresh);

  if (fresh.name.trim() !== yours.name.trim()) {
    rows.push({
      key: "form-name",
      what: t("forms:formEditor.fields.name"),
      field: null,
      saved: textOrEmpty(fresh.name),
      yours: textOrEmpty(yours.name),
    });
  }

  const yourPrefix = fresh.prefixLocked ? fresh.prefix : yours.prefix.trim();
  if (fresh.prefix.trim() !== yourPrefix) {
    rows.push({
      key: "form-prefix",
      what: t("forms:formEditor.fields.prefix"),
      field: null,
      saved: textOrEmpty(fresh.prefix, true),
      yours: textOrEmpty(yourPrefix, true),
    });
  }

  if (fresh.audience !== yours.audience) {
    rows.push({
      key: "form-audience",
      what: t("forms:formEditor.fields.audience"),
      field: null,
      saved: { kind: "text", text: formatEnum("FormAudience", fresh.audience) },
      yours: { kind: "text", text: formatEnum("FormAudience", yours.audience) },
    });
  }

  if (fresh.submitLabel.trim() !== yours.submitLabel.trim()) {
    rows.push({
      key: "form-submit",
      what: t("forms:formEditor.fields.submitLabel"),
      field: null,
      saved: textOrEmpty(fresh.submitLabel),
      yours: textOrEmpty(yours.submitLabel),
    });
  }

  if (showOfferWhen && (fresh.offerWhen ?? "") !== (yours.offerWhen ?? "").trim()) {
    rows.push({ key: "form-offer", what: t("forms:formEditor.fields.offerWhen"), field: null,
      saved: textOrEmpty(fresh.offerWhen ?? ""), yours: textOrEmpty(yours.offerWhen ?? "") });
  }

  const freshSplit = splitEditorItems(freshDraft.items);
  const yourSplit = splitEditorItems(yours.items);
  const freshQById = new Map(freshSplit.questions.filter((q) => q.fieldId).map((q) => [q.fieldId!, q]));
  const seenFieldIds = new Set<string>();

  for (const yourQ of yourSplit.questions) {
    if (!yourQ.fieldId) {
      rows.push({
        key: `q-new-${yourQ.localKey}`,
        what: questionName(yourQ, t),
        field: null,
        saved: { kind: "removed" },
        yours: { kind: "summary", items: summaryItemsOf(yourQ, fmt) },
      });
      continue;
    }
    seenFieldIds.add(yourQ.fieldId);
    const savedQ = freshQById.get(yourQ.fieldId);
    if (!savedQ) {
      rows.push({
        key: `q-gone-${yourQ.fieldId}`,
        what: questionName(yourQ, t),
        field: null,
        saved: { kind: "removed" },
        yours: { kind: "summary", items: summaryItemsOf(yourQ, fmt) },
      });
      continue;
    }
    rows.push(...compareQuestions(questionName(savedQ, t), savedQ, yourQ, fmt, `q-${yourQ.fieldId}`));
  }

  for (const savedQ of freshSplit.questions) {
    if (savedQ.fieldId && seenFieldIds.has(savedQ.fieldId)) continue;
    rows.push({
      key: `q-theirs-${savedQ.fieldId ?? savedQ.localKey}`,
      what: questionName(savedQ, t),
      field: null,
      saved: { kind: "summary", items: summaryItemsOf(savedQ, fmt) },
      yours: { kind: "removed" },
    });
  }

  const freshTitleById = new Map(freshSplit.titles.filter((item) => item.titleId).map((item) => [item.titleId!, item]));
  const seenTitleIds = new Set<string>();

  for (const yourT of yourSplit.titles) {
    const label = yourT.text.trim()
      ? t("forms:formEditor.conflict.sectionTitle", { text: yourT.text.trim() })
      : t("forms:formEditor.conflict.newTitle");
    if (!yourT.titleId) {
      rows.push({
        key: `t-new-${yourT.localKey}`,
        what: label,
        field: null,
        saved: { kind: "removed" },
        yours: textOrEmpty(yourT.text),
      });
      continue;
    }
    seenTitleIds.add(yourT.titleId);
    const savedT = freshTitleById.get(yourT.titleId);
    if (!savedT) {
      rows.push({
        key: `t-gone-${yourT.titleId}`,
        what: label,
        field: null,
        saved: { kind: "removed" },
        yours: textOrEmpty(yourT.text),
      });
      continue;
    }
    if (savedT.text.trim() !== yourT.text.trim()) {
      rows.push({
        key: `t-diff-${yourT.titleId}`,
        what: t("forms:formEditor.conflict.sectionTitle", { text: savedT.text.trim() || "—" }),
        field: t("forms:formEditor.questions.fields.sectionTitle"),
        saved: textOrEmpty(savedT.text),
        yours: textOrEmpty(yourT.text),
      });
    }
  }

  for (const savedT of freshSplit.titles) {
    if (savedT.titleId && seenTitleIds.has(savedT.titleId)) continue;
    rows.push({
      key: `t-theirs-${savedT.titleId ?? savedT.localKey}`,
      what: t("forms:formEditor.conflict.sectionTitle", { text: savedT.text.trim() || "—" }),
      field: null,
      saved: textOrEmpty(savedT.text),
      yours: { kind: "removed" },
    });
  }

  return rows;
}
