import type { TFunction } from "i18next";
import type {
  FormDetailResponse,
  FormPublicationIssueResponse,
  FormPublicationResponse,
  FormPublicationState,
  FormQuestionResponse,
  FormQuestionType,
} from "../api/types";
import type { FormEditorItem } from "./formDraft";

/** Pedido `POST /{id}/publications` cuya respuesta de red se cortó y aún no apareció al releer `GET /{id}` (§9, 175). */
export interface UnansweredPublicationAttempt {
  readonly idempotencyKey: string;
  readonly contentHash: string;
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
}

export interface PublicationIssueFormatContext {
  readonly form: Pick<FormDetailResponse, "questions" | "titles">;
  readonly catalogNames?: ReadonlyMap<string, string>;
  readonly t: TFunction;
  readonly formatInteger: (value: number) => string;
  readonly formatEnum: (group: "FormQuestionType", value: FormQuestionType) => string;
}

/** Estados en los que el worker sigue trabajando y el editor consulta periódicamente (`FRM-Publicando` s0). */
export function isPublicationInProgress(state: FormPublicationState | null | undefined): boolean {
  return state === "Accepted" || state === "Preparing" || state === "Publishing" || state === "ActivationPending";
}

/**
 * Cada cuánto vuelve a consultar el editor una publicación en curso, según cuántas consultas ya respondieron: la primera al
 * segundo (lo común es que Meta conteste enseguida) y después cada vez más espaciado, hasta el ritmo de las otras pantallas
 * (30 s), así una publicación que Meta deja pendiente no gasta la cuota de pedidos de la persona ni la de su organización.
 */
export function publicationPollDelayMs(answeredPolls: number): number {
  const doublings = Math.min(Math.max(0, answeredPolls - 1), 5);
  return Math.min(1_000 * 2 ** doublings, 30_000);
}

const optionPathIndex = /\.options(?:\[(\d+)\]|\.(\d+))/;
const questionPathIndex = /^questions(?:\[(\d+)\]|\.(\d+))/;
const titlePathIndex = /^titles(?:\[(\d+)\]|\.(\d+))/;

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
