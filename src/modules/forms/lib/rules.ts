import type { FormRule, FormRuleAction, FormRuleCondition, FormRuleQuestion, FormRulesResponse } from "../api/types";
import { locationPresenceOperators } from "./recordFilters";
import { isFileQuestion } from "./values";

export type RuleActionKind = NonNullable<FormRuleAction["kind"]>;
export const ruleEvents = ["Received", "Approved", "Rejected"] as const satisfies readonly FormRule["event"][];
export const ruleActionKinds = ["RequestApproval", "BuildPdf", "NotifySubmitter", "NotifyRole", "NotifyMember", "SendEmail", "SendCustomerPdf"] as const satisfies readonly RuleActionKind[];
export const emailRecipientKinds = ["Submitter", "Role", "Member", "Address", "Answer"] as const;
export const ruleLimit = 20;
export const ruleStepLimit = 10;

export const ruleNeedsMessage = (kind: FormRuleAction["kind"]) => kind != null && kind !== "BuildPdf" && kind !== "RequestApproval";
export const ruleUsesTemplate = (kind: FormRuleAction["kind"]) => ruleNeedsMessage(kind) && kind !== "SendEmail";
export const ruleAttachesPdf = (kind: FormRuleAction["kind"]) => ruleNeedsMessage(kind) && kind !== "SendCustomerPdf";

export function conditionOperatorsForRule(question: FormRuleQuestion): readonly string[] {
  switch (question.type) {
    case "Rows": case "Location": case "Photo": case "Document": return locationPresenceOperators;
    default: {
      const values = question.type === "Choice" ? ["in"]
        : question.type === "MultiChoice" ? ["anyOf"]
          : question.type === "YesNo" ? ["equals"]
            : question.type === "Number" || question.type === "Date" || question.type === "Calculation" ? ["equals", "gte", "lte"]
              : ["contains", "equals"];
      return question.rowsOf ? values : [...values, ...locationPresenceOperators];
    }
  }
}

export function ruleMessageQuestions(questions: readonly FormRuleQuestion[]): FormRuleQuestion[] {
  return questions.filter((question) => !question.rowsOf && !isFileQuestion(question.type));
}

export type RuleMessagePart = { readonly text: string } | { readonly key: string };

export function ruleMessageParts(message: string): RuleMessagePart[] {
  const parts: RuleMessagePart[] = [];
  let from = 0;
  for (const match of message.matchAll(/\{([^{}]+)\}/gu)) {
    if (match.index > from) parts.push({ text: message.slice(from, match.index) });
    parts.push({ key: match[1] });
    from = match.index + match[0].length;
  }
  if (from < message.length) parts.push({ text: message.slice(from) });
  return parts;
}

export function pdfEvent(rules: readonly FormRule[]): FormRule["event"] {
  return rules.some((rule) => rule.actions.some(({ kind }) => kind === "RequestApproval")) ? "Approved" : "Received";
}

export function rulePdfIssue(rule: FormRule, index: number, event: FormRule["event"]) {
  const action = rule.actions[index];
  if (!action) return undefined;
  const attached = action.kind === "SendCustomerPdf" || (ruleAttachesPdf(action.kind) && action.attachPdf);
  if (!attached && action.kind !== "BuildPdf") return undefined;
  if (rule.event !== event) return event === "Approved" ? "pdfOnApproval" : "pdfOnReceived";
  if (attached && !rule.actions.slice(0, index).some(({ kind }) => kind === "BuildPdf")) return "pdfBeforeAttachment";
}

export function fixRulePdfOrder(rule: FormRule, index: number): FormRule {
  const later = rule.actions.findIndex(({ kind }, position) => position > index && kind === "BuildPdf");
  const actions = rule.actions.filter((_, position) => position !== later);
  actions.splice(index, 0, later >= 0 ? rule.actions[later] : { kind: "BuildPdf" });
  return { ...rule, actions };
}

interface RuleIssue {
  readonly rule: number;
  readonly action?: number;
  readonly condition?: number;
  readonly code: string;
  /** La opción retirada que nombra `optionUnavailable`, como la nombra el servidor. */
  readonly name?: string;
}

/** Las opciones que el servidor ya marcó no disponibles (dadas de baja o fuera de la versión), por pregunta: el servidor
 * rechaza guardar una condición que las use (`Forms.Rules.OptionUnavailable`), y la pantalla lo frena antes (269). */
export function withdrawnRuleOptions(options: FormRulesResponse["selectedOptions"]["questionOptions"]) {
  const withdrawn = new Map<string, Map<string, string>>();
  for (const { fieldId, id, label, available } of options) {
    if (!available) withdrawn.set(fieldId, (withdrawn.get(fieldId) ?? new Map<string, string>()).set(id, label));
  }
  return withdrawn;
}

/** En una revisión precargada un valor sin opción sigue pendiente mientras se conserve en la condición. */
export function unavailableSuggestionOptions(data: Pick<FormRulesResponse, "suggestedRules" | "questions" | "selectedOptions">) {
  const questions = new Map(data.questions.map((question) => [question.fieldId, question]));
  const unavailable = new Map<string, Set<string>>();
  for (const rule of data.suggestedRules ?? []) {
    for (const condition of rule.conditions) {
      const question = questions.get(condition.fieldId);
      if (!condition.unavailable || !question) continue;
      const valid = condition.catalogRef ? data.selectedOptions.questionOptions.filter(({ fieldId, available }) => fieldId === question.fieldId && available).map(({ id }) => id)
        : (question.choices ?? []).map(({ choiceId }) => choiceId);
      const missing = unavailable.get(question.fieldId) ?? new Set<string>();
      for (const value of condition.values) if (!valid.includes(value)) missing.add(value);
      unavailable.set(question.fieldId, missing);
    }
  }
  return unavailable;
}

export function prepareRuleConditions(conditions: readonly FormRuleCondition[], questions: ReadonlyMap<string, FormRuleQuestion>,
  unavailableOptions?: ReadonlyMap<string, ReadonlySet<string>>) {
  const invalid: number[] = [];
  const prepared = conditions.map((condition, index) => {
    const question = questions.get(condition.fieldId);
    // El contrato también ofrece "in" para Sí/No, incluso con los dos valores.
    const storedBooleanChoice = question?.type === "YesNo" && condition.operator === "in";
    const presence = locationPresenceOperators.some((operator) => operator === condition.operator);
    const values = presence ? [] : condition.values.map((value) => value.trim()).filter(Boolean);
    const unavailable = unavailableOptions?.get(condition.fieldId);
    if (!question || (!storedBooleanChoice && !conditionOperatorsForRule(question).includes(condition.operator)) ||
      (!presence && (values.length === 0 || values.some((value) => unavailable?.has(value))))) invalid.push(index);
    return { ...condition, values };
  });
  return { conditions: prepared, invalid };
}

export function prepareRules(rules: readonly FormRule[], questions: readonly FormRuleQuestion[],
  unavailableOptions?: ReadonlyMap<string, ReadonlySet<string>>, withdrawn?: ReadonlyMap<string, ReadonlyMap<string, string>>) {
  const issues: RuleIssue[] = [];
  const blocked = new Map<string, ReadonlySet<string>>(unavailableOptions);
  for (const [fieldId, options] of withdrawn ?? []) blocked.set(fieldId, new Set([...blocked.get(fieldId) ?? [], ...options.keys()]));
  const questionMap = new Map(questions.map((question) => [question.fieldId, question]));
  const messageQuestions = new Set(ruleMessageQuestions(questions).map(({ fieldId }) => fieldId));
  const pdfAllowed = pdfEvent(rules);
  function missingKey(text: string, event: FormRule["event"], template: boolean) {
    return ruleMessageParts(text).some((part) => {
      if (!("key" in part) || part.key === "number" || (part.key === "reason" && event === "Rejected")) return false;
      if (!messageQuestions.has(part.key)) return true;
      const type = questionMap.get(part.key)?.type;
      return template && (type === "Rows" || type === "Location");
    });
  }
  const prepared = rules.map((rule, ruleIndex): FormRule => {
    const { conditions, invalid } = prepareRuleConditions(rule.conditions, questionMap, blocked);
    for (const condition of invalid) {
      const { fieldId, values } = conditions[condition];
      const name = values.map((value) => withdrawn?.get(fieldId)?.get(value)).find((label) => label !== undefined);
      issues.push(name === undefined ? { rule: ruleIndex, condition, code: "invalidCondition" } : { rule: ruleIndex, condition, code: "optionUnavailable", name });
    }
    if (rule.actions.length === 0) issues.push({ rule: ruleIndex, code: "actionRequired" });
    const actions = rule.actions.map((action, index): FormRuleAction => {
      const report = (code: string) => issues.push({ rule: ruleIndex, action: index, code });
      const { kind } = action;
      const approval = kind === "RequestApproval";
      const needsRole = kind === "NotifyRole" || approval;
      if (!kind) report("actionRequired");
      if (approval && (rule.event !== "Received" || index !== rule.actions.length - 1)) report("approvalOrder");
      if (needsRole && !action.roleId) report("roleRequired");
      if (kind === "NotifyMember" && !action.userId) report("memberRequired");
      if (kind === "SendCustomerPdf" && !questionMap.get(action.fieldId ?? "")?.contactCatalog) report("contactRequired");
      const issue = rulePdfIssue(rule, index, pdfAllowed);
      if (issue) report(issue);

      const text = ruleNeedsMessage(kind) ? action.text?.trim() ?? "" : undefined;
      if (text === "") report("messageRequired");
      const template = ruleUsesTemplate(kind) ? action.template : undefined;
      if ((text && missingKey(text, rule.event, false)) || template?.variables.some((variable) => missingKey(variable, rule.event, true))) {
        report("missingQuestion");
      }
      const email = kind === "SendEmail" ? action.emailRecipient : undefined;
      if (kind === "SendEmail" && (!email || (email.kind === "Role" && !email.roleId) || (email.kind === "Member" && !email.userId)
        || (email.kind === "Address" && !email.address?.trim()) || (email.kind === "Answer" && !email.fieldId))) report("emailRequired");
      return {
        kind,
        ...(needsRole && action.roleId ? { roleId: action.roleId } : {}),
        ...(kind === "NotifyMember" && action.userId ? { userId: action.userId } : {}),
        ...(kind === "SendCustomerPdf" && action.fieldId ? { fieldId: action.fieldId } : {}),
        ...(text ? { text } : {}),
        ...(template ? { template } : {}),
        ...(email ? { emailRecipient: {
          kind: email.kind,
          ...(email.kind === "Role" ? { roleId: email.roleId } : {}),
          ...(email.kind === "Member" ? { userId: email.userId } : {}),
          ...(email.kind === "Address" ? { address: email.address?.trim() } : {}),
          ...(email.kind === "Answer" ? { fieldId: email.fieldId } : {}),
        } } : {}),
        ...(ruleAttachesPdf(kind) && action.attachPdf ? { attachPdf: true } : {}),
        ...(approval && action.submitterMayDecide ? { submitterMayDecide: true } : {}),
        ...(approval && action.rejectReasonRequired === false ? { rejectReasonRequired: false } : {}),
      };
    });
    return { event: rule.event, conditions, actions };
  });
  return { rules: prepared, issues };
}
