import { parseEmail } from "@/shared/format/email";
import { sameList } from "@/shared/lib/sameList";
import type { FormLogicCondition, FormPublicationIssueResponse } from "../api/types";
import { compareCanonicalDecimals } from "./catalogValues";
import { apiTypeOfQuestion, isFileQuestion, type FormEditorItem, type FormQuestionDraft } from "./formDraft";
import { choiceReferenceId, questionReferenceId } from "./formDraftLogic";

export type ConditionOperator = FormLogicCondition["operator"];
export type ConditionAnswer = string | readonly string[];
type ChannelReason = NonNullable<FormPublicationIssueResponse["reason"]>;

const presenceOperators = ["answered", "unanswered"] as const;
const rangeOperators = ["equals", "gte", "lte", ...presenceOperators] as const;
const choiceOperators = ["in", ...presenceOperators] as const;
const multipleOperators = ["anyOf", ...presenceOperators] as const;

export function conditionOperators(question: FormQuestionDraft): readonly ConditionOperator[] {
  if (question.rowsOf) return [];
  switch (apiTypeOfQuestion(question)) {
    case "Number":
    case "Date": return rangeOperators;
    case "Email": return ["equals", ...presenceOperators];
    case "YesNo":
    case "Choice": return choiceOperators;
    case "MultiChoice": return multipleOperators;
    case "Rows":
    case "Location":
    case "Calculation": return [];
    default: return presenceOperators;
  }
}

export function conditionSources(items: readonly FormEditorItem[], target: FormQuestionDraft): FormQuestionDraft[] {
  const index = items.findIndex((item) => item.itemKind === "question" && item.question.localKey === target.localKey);
  return (index < 0 ? items : items.slice(0, index)).flatMap((item) =>
    item.itemKind === "question" && conditionOperators(item.question).length ? [item.question] : []);
}

export function hasBrokenConditions(question: FormQuestionDraft, sources: readonly FormQuestionDraft[]): boolean {
  return (question.visibleIf ?? []).some((condition) => conditionReferenceProblem(
    condition, sources.find((source) => questionReferenceId(source) === condition.fieldId),
  ) !== null);
}

export const isPresenceCondition = (operator: ConditionOperator): boolean =>
  operator === "answered" || operator === "unanswered";

export function conditionReferenceProblem(condition: FormLogicCondition, source: FormQuestionDraft | undefined) {
  if (!source || !conditionOperators(source).includes(condition.operator)) return "question";
  if ((source.kind === "Choice" || source.kind === "MultiChoice") && !isPresenceCondition(condition.operator)) {
    const validIds = new Set(source.options.map(choiceReferenceId));
    if (condition.values.some((value) => !validIds.has(value))) return "option";
  }
  return null;
}

/** Una ausente, oculta o vacía cumple solo «Sin respuesta». 0 y false son datos. */
export function conditionMatches(
  condition: FormLogicCondition,
  question: Pick<FormQuestionDraft, "kind">,
  answer: ConditionAnswer | undefined,
): boolean {
  const { operator, values } = condition;
  const answered = typeof answer === "string" ? answer.trim() !== "" : (answer?.length ?? 0) > 0;
  if (operator === "answered") return answered;
  if (operator === "unanswered") return !answered;
  if (!answered || answer === undefined) return false;
  if (operator === "in" || operator === "anyOf") {
    const received = typeof answer === "string" ? [answer] : answer;
    return received.some((value) => values.includes(value));
  }
  if (typeof answer !== "string" || !values[0]) return false;
  const target = values[0];
  if (question.kind === "Email") {
    const received = parseEmail(answer);
    return received !== null && received.canonical === parseEmail(target)?.canonical;
  }
  const order = question.kind === "Number" ? compareCanonicalDecimals(answer, target) : answer === target ? 0 : answer < target ? -1 : 1;
  if (operator === "gte") return order >= 0;
  if (operator === "lte") return order <= 0;
  return order === 0;
}

export function evaluateVisibility(
  questions: readonly FormQuestionDraft[],
  answers: ReadonlyMap<string, ConditionAnswer>,
): ReadonlySet<string> {
  const earlier = new Map<string, FormQuestionDraft>();
  const visible = new Set<string>();
  for (const question of questions) {
    const id = questionReferenceId(question);
    if ((question.visibleIf ?? []).every((condition) => {
      const source = earlier.get(condition.fieldId);
      return source && !conditionReferenceProblem(condition, source)
        && conditionMatches(condition, source, visible.has(condition.fieldId) ? answers.get(condition.fieldId) : undefined);
    })) visible.add(id);
    earlier.set(id, question);
  }
  return visible;
}

export function shareConditions(questions: readonly FormQuestionDraft[]): boolean {
  const first = questions[0]?.visibleIf ?? [];
  return first.length > 0 && questions.every((question) => {
    const conditions = question.visibleIf ?? [];
    return conditions.length === first.length && conditions.every((condition, i) =>
      condition.fieldId === first[i]!.fieldId && condition.operator === first[i]!.operator && sameList(condition.values, first[i]!.values));
  });
}

/** La profundidad crece solo por referencias anteriores. Una referencia rota nunca forma un ciclo. */
function chainDepth(id: string, earlier: readonly FormQuestionDraft[]): number {
  const depths = new Map<string, number>();
  for (const question of earlier) {
    const conditions = question.visibleIf ?? [];
    const precedingDepth = Math.max(0, ...conditions.map((condition) => depths.get(condition.fieldId) ?? 0));
    depths.set(questionReferenceId(question), conditions.length + precedingDepth);
  }
  return depths.get(id) ?? 0;
}

export function whatsappConditionReason(
  source: FormQuestionDraft,
  condition: FormLogicCondition,
  earlier: readonly FormQuestionDraft[],
  conditionCount: number,
): ChannelReason | null {
  const { operator, values, fieldId } = condition;
  if (isFileQuestion(source.kind)) return "file";
  // Número y Elegir varias no se muestran en WhatsApp con ningún operador, tampoco «respondida» o «sin responder»: así lo
  // frena el servidor al publicar, y el aviso tiene que decir lo mismo.
  if (source.kind === "Number") return "number";
  if (apiTypeOfQuestion(source) === "MultiChoice") return "multiple";
  if (operator === "unanswered" && source.visibleIf?.length) return "unansweredConditional";
  if (!isPresenceCondition(operator)) {
    if (source.kind === "Email" && operator === "equals") return "email";
    if (source.kind === "Date" && (operator === "gte" || operator === "lte")) return "date";
    if (source.kind === "Catalog" && values.length > 1) return "catalogValues";
  }
  return conditionCount + chainDepth(fieldId, earlier) > 3 ? "chain" : null;
}
