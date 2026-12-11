import { sameList } from "@/shared/lib/sameList";
import type { FormFormulaToken, FormQuestionInput, FormQuestionResponse } from "../api/types";
import { compareCanonicalDecimals } from "./catalogValues";
import type { FormChoiceDraft, FormQuestionDraft } from "./formDraft";

type Logic = Pick<FormQuestionResponse, "visibleIf" | "calculation" | "rows" | "rowsOf">;

/** Las referencias del editor sobreviven al guardado que asigna los IDs definitivos. */
export const questionReferenceId = (question: FormQuestionDraft): string =>
  question.clientFieldId ?? question.fieldId ?? question.localKey;

export const choiceReferenceId = (option: FormChoiceDraft): string =>
  option.clientChoiceId ?? option.choiceId ?? option.localKey;

type ResolveField = (id: string) => string;
type ResolveChoice = (fieldId: string, id: string) => string;

function mapLogic(logic: Logic, field: ResolveField, choice: ResolveChoice): Logic {
  return {
    visibleIf: logic.visibleIf?.map((condition) => ({
      ...condition,
      fieldId: field(condition.fieldId),
      values: condition.operator === "in" || condition.operator === "anyOf"
        ? condition.values.map((id) => choice(condition.fieldId, id))
        : condition.values,
    })),
    calculation: logic.calculation && {
      ...logic.calculation,
      tokens: logic.calculation.tokens.map((token) =>
        "fieldId" in token ? { ...token, fieldId: field(token.fieldId) } : token),
    },
    rows: logic.rows,
    rowsOf: logic.rowsOf && field(logic.rowsOf),
  };
}

export function remapQuestionLogic(
  logic: Logic & Pick<FormQuestionDraft, "recipientFilters">,
  fields: ReadonlyMap<string, string>,
  choices: ReadonlyMap<string, ReadonlyMap<string, string>>,
): Logic & Pick<FormQuestionDraft, "recipientFilters"> {
  return {
    ...mapLogic(logic, (id) => fields.get(id) ?? id, (fieldId, id) => choices.get(fieldId)?.get(id) ?? id),
    ...(logic.recipientFilters && { recipientFilters: logic.recipientFilters.map((filter) =>
      filter.sourceFieldId ? { ...filter, sourceFieldId: fields.get(filter.sourceFieldId) ?? filter.sourceFieldId } : filter) }),
  };
}

/** Solo viajan alias de preguntas u opciones nuevas referenciadas en el pedido. */
export function withQuestionLogicInputs(
  drafts: readonly FormQuestionDraft[],
  inputs: FormQuestionInput[],
): FormQuestionInput[] {
  const byReference = new Map(drafts.map((question) => [questionReferenceId(question), question]));
  const usedFields = new Set<string>();
  const usedChoices = new Map<string, Set<string>>();
  const field: ResolveField = (id) => {
    const question = byReference.get(id);
    if (!question) return id;
    if (question.fieldId) return question.fieldId;
    if (question.clientFieldId) usedFields.add(question.clientFieldId);
    return id;
  };
  const choice: ResolveChoice = (fieldId, id) => {
    const option = byReference.get(fieldId)?.options.find((item) => choiceReferenceId(item) === id);
    if (!option) return id;
    if (option.choiceId) return option.choiceId;
    if (option.clientChoiceId) {
      const ids = usedChoices.get(fieldId) ?? new Set<string>();
      ids.add(option.clientChoiceId);
      usedChoices.set(fieldId, ids);
    }
    return id;
  };

  const logic = drafts.map((draft) => mapLogic(draft, field, choice));
  const filters = inputs.map((input) => input.recipientFilters?.map((filter) =>
    filter.sourceFieldId ? { ...filter, sourceFieldId: field(filter.sourceFieldId) } : filter));
  return inputs.map((input, i) => {
    const draft = drafts[i]!;
    const optionAliases = usedChoices.get(questionReferenceId(draft));
    const alias = draft.clientFieldId;
    return {
      ...input,
      ...logic[i],
      ...(filters[i] && { recipientFilters: filters[i] }),
      ...(alias && usedFields.has(alias) ? { clientFieldId: alias } : {}),
      ...(optionAliases && {
        options: input.options?.map((option, j) => {
          const optionAlias = draft.options[j]?.clientChoiceId;
          return optionAlias && optionAliases.has(optionAlias) ? { ...option, clientChoiceId: optionAlias } : option;
        }),
      }),
    };
  });
}

/** El alta y el guardado devuelven los IDs definitivos en el mismo orden del pedido. */
export function questionLogicFromSave(drafts: readonly FormQuestionDraft[], saved: readonly FormQuestionResponse[]): Logic[] {
  const draftsByField = new Map(saved.map((question, i) => [question.fieldId, drafts[i]]));
  const savedByField = new Map(saved.map((question) => [question.fieldId, question]));
  return saved.map((question) => mapLogic(
    question,
    (id) => {
      const draft = draftsByField.get(id);
      return draft ? questionReferenceId(draft) : id;
    },
    (fieldId, id) => {
      const index = savedByField.get(fieldId)?.options.findIndex((option) => option.choiceId === id) ?? -1;
      const draftOption = draftsByField.get(fieldId)?.options[index];
      return draftOption ? choiceReferenceId(draftOption) : id;
    },
  ));
}

export function savedLogicMatches(sent: readonly FormQuestionInput[], saved: readonly FormQuestionResponse[]): boolean {
  const fieldIds = new Map<string, string>();
  const choiceIds = new Map<string, Map<string, string>>();
  sent.forEach((question, i) => {
    const result = saved[i]!;
    if (question.clientFieldId) fieldIds.set(question.clientFieldId, result.fieldId);
    const aliases = new Map<string, string>();
    question.options?.forEach((option, j) => {
      const definitiveId = result.options[j]?.choiceId;
      if (option.clientChoiceId && definitiveId) aliases.set(option.clientChoiceId, definitiveId);
    });
    const source = question.clientFieldId ?? question.fieldId;
    if (source) choiceIds.set(source, aliases);
  });

  return sent.every((question, i) => {
    const left = mapLogic(question, (id) => fieldIds.get(id) ?? id, (fieldId, id) => choiceIds.get(fieldId)?.get(id) ?? id);
    const right = saved[i]!;
    return left.rowsOf === right.rowsOf
      && left.rows?.minRows === right.rows?.minRows && left.rows?.maxRows === right.rows?.maxRows
      && sameConditions(left, right)
      && left.calculation?.currency === right.calculation?.currency
      && left.calculation?.decimals === right.calculation?.decimals
      && sameFormula(left.calculation?.tokens ?? [], right.calculation?.tokens ?? []);
  });
}

function sameConditions(left: Logic, right: Logic): boolean {
  const before = left.visibleIf ?? [];
  const after = right.visibleIf ?? [];
  return before.length === after.length && before.every((condition, i) => {
    const other = after[i]!;
    return condition.fieldId === other.fieldId && condition.operator === other.operator && sameList(condition.values, other.values);
  });
}

function sameFormula(left: readonly FormFormulaToken[], right: readonly FormFormulaToken[]): boolean {
  return left.length === right.length && left.every((token, i) => {
    const other = right[i]!;
    if (token.kind !== other.kind) return false;
    switch (token.kind) {
      case "number": return other.kind === "number" && compareCanonicalDecimals(token.value, other.value) === 0;
      case "op": return other.kind === "op" && token.op === other.op;
      case "catalogField": return other.kind === "catalogField" && token.fieldId === other.fieldId && token.catalogFieldId === other.catalogFieldId;
      case "question":
      case "rowSum": return "fieldId" in other && token.fieldId === other.fieldId;
      case "open":
      case "close": return true;
    }
  });
}
