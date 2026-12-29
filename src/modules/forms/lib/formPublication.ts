/** Unifica el destino, los avisos y los motivos de bloqueo que muestran la ficha y el diálogo al publicar un formulario. */
import type { TFunction } from "i18next";
import type { FormatState } from "@/shared/format/useFormat";
import type {
  FormDetailResponse,
  FormPublicationIssueResponse,
  FormPublicationResponse,
  FormPublicationState,
  FormPublicationWarningResponse,
  FormQuestionResponse,
  FormQuestionType,
} from "../api/types";
import { isFileQuestion, type FormEditorItem } from "./formDraft";

/**
 * Pedido `POST /{id}/publications` cuya respuesta de red se cortó y aún no apareció al releer `GET /{id}` (§9, 175). Repetirlo
 * manda el mismo cuerpo: el `contentHash` y el `reactivate` que dijo el chequeo (revisión de la E17).
 */
export interface UnansweredPublicationAttempt {
  readonly idempotencyKey: string;
  readonly contentHash: string;
  readonly reactivate: boolean;
  readonly versionNumber: number;
}

export type PublicationIssueTarget =
  | { readonly kind: "question"; readonly fieldId: string }
  | { readonly kind: "title"; readonly titleId: string }
  | { readonly kind: "form" };

export interface FormattedPublicationIssue {
  readonly subject: string;
  readonly detail: string;
  readonly target: PublicationIssueTarget;
  readonly actionLabel?: string;
}

export interface PublicationIssueFormatContext {
  readonly form: Pick<FormDetailResponse, "questions" | "titles"> & Partial<Pick<FormDetailResponse, "audience">>;
  readonly catalogNames?: ReadonlyMap<string, string>;
  readonly t: TFunction;
  readonly formatInteger: (value: number) => string;
  readonly formatEnum: (group: "FormQuestionType", value: FormQuestionType) => string;
  readonly format?: Pick<FormatState, "formatDate" | "formatDecimalText" | "formatBoolean">;
}

/** Estados en los que el worker sigue trabajando y el editor sigue los avisos en vivo (`FRM-Publicando` s0). */
export function isPublicationInProgress(state: FormPublicationState | null | undefined): boolean {
  return state === "Accepted" || state === "Preparing" || state === "Publishing" || state === "ActivationPending";
}

const optionPathIndex = /\.options(?:\[(\d+)\]|\.(\d+))/;
const questionPathIndex = /^questions(?:\[(\d+)\]|\.(\d+))/;
const titlePathIndex = /^titles(?:\[(\d+)\]|\.(\d+))/;
const conditionPathIndex = /\.visibleIf(?:\[(\d+)\]|\.(\d+))/;

function resolveQuestion(
  issue: FormPublicationIssueResponse,
  questions: readonly FormQuestionResponse[],
): FormQuestionResponse | undefined {
  if (issue.fieldId) {
    const byId = questions.find((q) => q.fieldId === issue.fieldId);
    if (byId) return byId;
  }
  const byIndex = questionPathIndex.exec(issue.path);
  if (!byIndex) return undefined;
  const idx = Number(byIndex[1] ?? byIndex[2]);
  return questions[idx];
}

function resolveOptionLabel(
  issue: FormPublicationIssueResponse,
  question: FormQuestionResponse | undefined,
  formatInteger: (value: number) => string,
): string | null {
  if (issue.choiceId && question) {
    const match = question.options.find((opt) => opt.choiceId === issue.choiceId);
    if (match) return match.label;
  }
  const matchIdx = optionPathIndex.exec(issue.path);
  if (matchIdx) {
    const idx = Number(matchIdx[1] ?? matchIdx[2]);
    const opt = question?.options[idx];
    return opt?.label.trim() || formatInteger(idx + 1);
  }
  if (issue.choiceId) return "";
  return null;
}

function conditionLabel(issue: FormPublicationIssueResponse, question: FormQuestionResponse | undefined, ctx: PublicationIssueFormatContext) {
  const match = conditionPathIndex.exec(issue.path);
  const condition = match && question?.visibleIf?.[Number(match[1] ?? match[2])];
  const source = condition && ctx.form.questions.find((candidate) => candidate.fieldId === condition.fieldId);
  if (!condition || !source?.label.trim()) return null;
  const values = condition.values.flatMap((value) => {
    if (source.type === "Date") return ctx.format?.formatDate(value) || [];
    if (source.type === "Number") return ctx.format?.formatDecimalText(value) || [];
    if (source.type === "YesNo") return ctx.format?.formatBoolean(value === "true") || [];
    return source.options.find((option) => option.choiceId === value)?.label ?? [];
  });
  const operator = ctx.t(`forms:formEditor.logic.operator.${condition.operator}`);
  const names = values.length ? ctx.t("forms:publishDialog.what.list", { items: values }) : "";
  return [source.label, operator, names].filter(Boolean).join(" ");
}

function describeIssueDetail(
  issue: FormPublicationIssueResponse,
  question: FormQuestionResponse | undefined,
  titleEmpty: boolean,
  ctx: PublicationIssueFormatContext,
): string {
  const { t, formatInteger, formatEnum, catalogNames } = ctx;
  const hasCounts = issue.limit != null && issue.length != null;
  const limit = issue.limit != null ? formatInteger(issue.limit) : "";
  const length = issue.length != null ? formatInteger(issue.length) : "";
  const isHelp = issue.path === "help" || issue.path.endsWith(".help");
  const optionLabel = resolveOptionLabel(issue, question, formatInteger);

  switch (issue.code) {
    case "WhatsApp.Flow.TextTooLong": {
      if (optionLabel !== null) {
        return hasCounts
          ? t("forms:publishDialog.issues.optionTooLong", { option: optionLabel, limit, length })
          : t("forms:publishDialog.issues.optionTooLongGeneric", { option: optionLabel });
      }
      if (isHelp) {
        return hasCounts
          ? t("forms:publishDialog.issues.helpTooLong", { limit, length })
          : t("forms:publishDialog.issues.helpTooLongGeneric");
      }
      if (issue.path === "name" && hasCounts) {
        return t("forms:publishDialog.issues.nameTooLong", { limit, length });
      }
      if (issue.path === "submitLabel" && hasCounts) {
        return t("forms:publishDialog.issues.submitLabelTooLong", { limit, length });
      }
      return hasCounts
        ? t("forms:publishDialog.issues.textTooLong", { limit, length })
        : t("forms:publishDialog.issues.textTooLongGeneric");
    }
    case "WhatsApp.Flow.UnsupportedConfiguration": {
      if (question && isHelp && !question.catalogId) {
        return t("forms:publishDialog.issues.unsupportedHelp", {
          type: formatEnum("FormQuestionType", question.type),
        });
      }
      return t("forms:publishDialog.issues.unsupportedGeneric");
    }
    case "Forms.Draft.CatalogTooLarge": {
      if (hasCounts) {
        // Con filtros fijos y sin uno según quien lo recibe, la cuenta es la de las opciones que deja el filtro (E16).
        const filters = question?.recipientFilters ?? [];
        const fixed = filters.every((filter) => filter.mode !== "recipient") ? filters : [];
        const [single] = fixed;
        if (fixed.length === 1 && single) {
          const summary = t("forms:formEditor.catalogQuestion.filters.summaryFixed", {
            field: single.fieldName,
            value: single.valueLabel ?? single.value ?? "",
          });
          return t("forms:publishDialog.issues.catalogTooLargeFilter", { filter: summary, length, limit });
        }
        if (fixed.length > 1) return t("forms:publishDialog.issues.catalogTooLargeFilters", { length, limit });
        const catalogName = question?.catalogId ? catalogNames?.get(question.catalogId) : undefined;
        return catalogName
          ? t("forms:publishDialog.issues.catalogTooLargeNamed", { catalog: catalogName, length, limit })
          : t("forms:publishDialog.issues.catalogTooLargeCounts", { length, limit });
      }
      return t("forms:publishDialog.issues.catalogTooLargeGeneric");
    }
    case "Forms.Draft.CatalogUnavailable":
      return t("forms:publishDialog.issues.catalogUnavailable");
    case "Forms.Draft.CatalogPresentationInvalid":
      return t("forms:publishDialog.issues.catalogPresentationInvalid");
    case "Forms.Publication.Incomplete": {
      if (issue.titleId || titlePathIndex.test(issue.path)) {
        return titleEmpty
          ? t("forms:publishDialog.issues.titleEmptyText")
          : t("forms:publishDialog.issues.titleNoQuestions");
      }
      if (!issue.fieldId && issue.path === "questions") {
        return t("forms:publishDialog.issues.noQuestions");
      }
      return t("forms:publishDialog.issues.questionIncomplete");
    }
    case "WhatsApp.Flow.TooManyComponents":
      return issue.limit != null
        ? t("forms:publishDialog.issues.tooManyComponentsLimit", { limit })
        : t("forms:publishDialog.issues.tooManyComponents");
    case "WhatsApp.Flow.ResponseTooLarge":
      return t("forms:publishDialog.issues.responseTooLarge");
    case "WhatsApp.Flow.ConditionNotSupported": {
      const reason = issue.reason ? t(`forms:formEditor.logic.whatsapp.${issue.reason}`)
        : t("forms:publishDialog.issues.unsupportedGeneric");
      const condition = conditionLabel(issue, question, ctx);
      return condition ? t("forms:publishDialog.issues.quotedCondition", { reason: reason.replace(/\.$/, ""), condition }) : reason;
    }
    case "WhatsApp.Flow.DependentListNotSupported":
      return t("forms:publishDialog.issues.dependentListNotSupported");
    case "WhatsApp.Flow.TooManyLocations":
      return t("forms:publishDialog.issues.tooManyLocations");
    case "WhatsApp.Flow.RowsMinimumOverLimit":
      return t("forms:publishDialog.issues.rowsMinimum", { limit, minimum: formatInteger(issue.minimum ?? 0) });
    case "Forms.Draft.RowsEmpty":
      return t("forms:publishDialog.issues.rowsEmpty");
    case "Forms.Draft.ConditionInvalid":
      return t("forms:publishDialog.issues.conditionInvalid");
    case "Forms.Draft.FormulaInvalid":
      return t("forms:publishDialog.issues.formulaInvalid");
    case "Forms.Draft.RowsInvalid":
      return t("forms:formEditor.rows.range");
    case "WhatsApp.Flow.ValidationUnlocated":
      return t("forms:publishDialog.issues.validationUnlocated");
    default:
      return t("forms:publishDialog.issues.generic");
  }
}

/** Arma el sujeto («En WhatsApp», «Título «…»» o la pregunta), el detalle concreto (T26) y el salto de un problema (285). */
export function formatPublicationIssue(
  issue: FormPublicationIssueResponse,
  ctx: PublicationIssueFormatContext,
): FormattedPublicationIssue {
  const { form, t } = ctx;

  if (issue.code === "Forms.Publication.ChannelUnavailable" && form.audience === "Customers") {
    return {
      subject: t("forms:publishDialog.issues.channelUnavailableTitle"),
      detail: t("forms:publishDialog.issues.channelUnavailable"),
      target: { kind: "form" },
    };
  }

  if (issue.code === "WhatsApp.Flow.ValidationUnlocated") {
    return {
      subject: t("forms:publishDialog.issues.whatsApp"),
      detail: t("forms:publishDialog.issues.validationUnlocated"),
      target: { kind: "form" },
    };
  }

  if (issue.code === "Forms.Draft.TooManyFiles") {
    const firstFileQuestion = form.questions.find((item) => isFileQuestion(item.type));
    return {
      subject: t("forms:publishDialog.issues.tooManyFilesTitle"),
      detail: t("forms:publishDialog.issues.tooManyFiles"),
      actionLabel: t("forms:publishDialog.issues.goToQuestions"),
      target: firstFileQuestion ? { kind: "question", fieldId: firstFileQuestion.fieldId } : { kind: "form" },
    };
  }
  if (issue.code === "Forms.Publication.FilesUnavailable") {
    return {
      subject: t("forms:publishDialog.issues.noStorageTitle"),
      detail: t("forms:publishDialog.issues.noStorage"),
      target: { kind: "form" },
    };
  }

  if (issue.titleId) {
    const foundTitle = form.titles.find((item) => item.titleId === issue.titleId);
    const rawText = foundTitle?.text.trim() ?? "";
    const subject = t("forms:publishDialog.issues.sectionTitle", {
      text: rawText || t("forms:formEditor.questions.untitledSection"),
    });
    return {
      subject,
      detail: describeIssueDetail(issue, undefined, rawText.length === 0, ctx),
      target: { kind: "title", titleId: issue.titleId },
    };
  }

  const byTitleIdx = titlePathIndex.exec(issue.path);
  if (byTitleIdx) {
    const foundTitle = form.titles[Number(byTitleIdx[1] ?? byTitleIdx[2])];
    const rawText = foundTitle?.text.trim() ?? "";
    return {
      subject: t("forms:publishDialog.issues.sectionTitle", {
        text: rawText || t("forms:formEditor.questions.untitledSection"),
      }),
      detail: describeIssueDetail(issue, undefined, rawText.length === 0, ctx),
      target: foundTitle ? { kind: "title", titleId: foundTitle.titleId } : { kind: "form" },
    };
  }

  const question = resolveQuestion(issue, form.questions);
  if (issue.fieldId || question) {
    const fieldId = issue.fieldId ?? question!.fieldId;
    const subject = question?.label.trim() || t("forms:formEditor.questions.untitled");
    return {
      subject,
      detail: describeIssueDetail(issue, question, false, ctx),
      target: { kind: "question", fieldId },
    };
  }

  return {
    subject: t("forms:publishDialog.issues.whatsApp"),
    detail: describeIssueDetail(issue, undefined, false, ctx),
    target: { kind: "form" },
  };
}

export interface FormattedPublicationWarning {
  readonly subject: string;
  readonly detail: string;
}

function describeWarningDetail(warning: FormPublicationWarningResponse, t: TFunction, formatInteger: (value: number) => string) {
  switch (warning.code) {
    case "MaxOptionsPerRecipient": {
      if (warning.max == null || warning.limit == null) return null;
      if (warning.max === 0) return t("forms:publishDialog.warnings.noOptions");
      if (warning.max <= warning.limit) return null;
      const values = { max: formatInteger(warning.max), limit: formatInteger(warning.limit) };
      return warning.maxLabel
        ? t("forms:publishDialog.warnings.maxOptions", { ...values, label: warning.maxLabel })
        : t("forms:publishDialog.warnings.maxOptionsUnlabeled", values);
    }
    case "NoOptionsForRecipients":
      return t("forms:publishDialog.warnings.noOptions");
    case "PeopleWithoutData": {
      if (!warning.people) return null;
      const count = { count: warning.people, n: formatInteger(warning.people) };
      return warning.dataName
        ? t("forms:publishDialog.warnings.peopleWithoutData", { ...count, name: warning.dataName })
        : t("forms:publishDialog.warnings.peopleWithoutDataUnnamed", count);
    }
    case "NotForCustomers":
      return t("forms:publishDialog.warnings.notForCustomers");
    case "NoConnectedNumber":
      return t("forms:publishDialog.warnings.noConnectedNumber");
    case "RowsOverLimit":
      return warning.max != null && warning.limit != null
        ? t("forms:publishDialog.warnings.tooManyRows", { limit: formatInteger(warning.limit), max: formatInteger(warning.max) })
        : null;
    default:
      return null;
  }
}

/**
 * Un aviso de publicar (E16, 37 y 112), que no frena: la pregunta y lo que pasa. El máximo por persona se dice solo si no
 * entra en el límite de WhatsApp o da cero (157); si entra, `null`, aunque llegue así de otra versión del back.
 */
export function formatPublicationWarning(
  warning: FormPublicationWarningResponse,
  ctx: Pick<PublicationIssueFormatContext, "form" | "t" | "formatInteger">,
): FormattedPublicationWarning | null {
  const { form, t, formatInteger } = ctx;
  const detail = describeWarningDetail(warning, t, formatInteger);
  if (detail === null) return null;
  const question = form.questions.find((q) => q.fieldId === warning.fieldId);
  return { subject: question?.label.trim() || (warning.code === "NoConnectedNumber"
    ? t("forms:publishDialog.warnings.appOnlyTitle") : t("forms:formEditor.questions.untitled")), detail };
}

/** Agrupa por `localKey` del editor los problemas devueltos cuando la última publicación falló (`FRM-Publicando` s3). */
export function groupChannelIssuesByItemKey(
  issues: readonly FormPublicationIssueResponse[] | null | undefined,
  items: readonly FormEditorItem[],
  ctx: PublicationIssueFormatContext,
): Readonly<Record<string, readonly string[]>> {
  if (!issues || issues.length === 0) return {};
  const grouped: Record<string, string[]> = {};
  for (const issue of issues) {
    const formatted = formatPublicationIssue(issue, ctx);
    let itemKey: string | null = null;
    if (formatted.target.kind === "question") {
      const targetId = formatted.target.fieldId;
      const found = items.find((it) => it.itemKind === "question" && it.question.fieldId === targetId);
      if (found && found.itemKind === "question") itemKey = found.question.localKey;
    } else if (formatted.target.kind === "title") {
      const targetId = formatted.target.titleId;
      const found = items.find((it) => it.itemKind === "title" && it.title.titleId === targetId);
      if (found && found.itemKind === "title") itemKey = found.title.localKey;
    }
    if (!itemKey) continue;
    grouped[itemKey] ??= [];
    if (!grouped[itemKey].includes(formatted.detail)) {
      grouped[itemKey].push(formatted.detail);
    }
  }
  return grouped;
}

/** Motivo visible en el tooltip sobre «Publicar en WhatsApp» apagado en escritorio y en el pie fijo del teléfono (§9, 211). */
export function publishDisabledReason({
  canPublish,
  unansweredVersion,
  publication,
  isDirty,
  saving,
  hasConnectedNumber,
  t,
  formatInteger,
}: {
  readonly canPublish: boolean;
  readonly unansweredVersion: number | null;
  readonly publication: FormPublicationResponse | null | undefined;
  readonly isDirty: boolean;
  readonly saving: boolean;
  readonly hasConnectedNumber: boolean;
  readonly t: TFunction;
  readonly formatInteger: (value: number) => string;
}): string | undefined {
  if (!canPublish) return t("forms:publication.reasons.noPermission");
  if (unansweredVersion !== null) {
    return t("forms:publication.reasons.unanswered", { n: formatInteger(unansweredVersion) });
  }
  if (isPublicationInProgress(publication?.state)) {
    return t("forms:publication.reasons.inProgress");
  }
  if (publication?.state === "Unconfirmed") {
    return t("forms:publication.reasons.unconfirmed", { n: formatInteger(publication.versionNumber) });
  }
  if (publication?.state === "NeedsReview") {
    return t("forms:publication.reasons.needsReview");
  }
  if (isDirty || saving) {
    return t("forms:publication.reasons.unsavedChanges");
  }
  if (!hasConnectedNumber) {
    return t("forms:publication.reasons.noConnectedNumber");
  }
  return undefined;
}

/** Destino que anuncia la ficha hasta que el servidor comprueba la publicación. */
export function showsAppOnlyDestination(form: Pick<FormDetailResponse, "appOnly" | "whatsAppConnected">): boolean {
  return form.appOnly === true || form.whatsAppConnected === false;
}

/**
 * El motivo de «Publicar en WhatsApp», o de «Reactivar» en un dado de baja (E17, 175), apagado en la ficha: lo de la ficha
 * más lo que sabe el editor de su borrador y de un intento sin respuesta. Lo usan la banda y el ⋮ del teléfono.
 */
export function formPublishDisabledReason(
  form: Pick<FormDetailResponse, "canPublish" | "publication" | "hasConnectedNumber" | "appOnly" | "whatsAppConnected">,
  editor: {
    readonly isDirty: boolean;
    readonly saving: boolean;
    readonly unansweredAttempt: UnansweredPublicationAttempt | null;
  },
  t: TFunction,
  formatInteger: (value: number) => string,
): string | undefined {
  return publishDisabledReason({
    canPublish: form.canPublish,
    unansweredVersion: editor.unansweredAttempt?.versionNumber ?? null,
    publication: form.publication,
    isDirty: editor.isDirty,
    saving: editor.saving,
    hasConnectedNumber: form.whatsAppConnected !== undefined || form.appOnly === true || form.hasConnectedNumber,
    t,
    formatInteger,
  });
}
