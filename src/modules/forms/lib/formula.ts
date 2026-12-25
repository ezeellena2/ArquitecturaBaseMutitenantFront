import type { FormCalculation, FormFormulaToken } from "../api/types";
import { decimalOperation, exactDecimal, roundDecimal, type ExactDecimal } from "./decimal";
import type { FormEditorItem, FormQuestionDraft } from "./formDraft";
import { questionReferenceId } from "./formDraftLogic";

/** Los enteros que guarda el servidor en una respuesta numérica (`StructuredAnswerRules.MaxNumberIntegerDigits`). */
export const maxNumberIntegerDigits = 15;

export type FormulaOperator = Extract<FormFormulaToken, { kind: "op" }>["op"];
type ValueToken = Extract<FormFormulaToken, { kind: "number" | "question" | "catalogField" | "rowSum" }>;
type OperationToken = Extract<FormFormulaToken, { kind: "op" }>;
type OpenToken = Extract<FormFormulaToken, { kind: "open" }>;
type Instruction = ValueToken | OperationToken;

export type FormulaSyntax =
  | { readonly state: "invalid" }
  | { readonly state: "operand"; readonly operator?: FormulaOperator }
  | { readonly state: "close" }
  | { readonly state: "complete"; readonly output: readonly Instruction[] };

export const operatorSymbols: Readonly<Record<FormulaOperator, string>> = { "+": "+", "-": "−", "*": "×", "/": "÷" };

const precedence = (operator: FormulaOperator) => operator === "*" || operator === "/" ? 2 : 1;

/** Convierte tokens a orden de evaluación o identifica el primer punto incompleto del borrador. */
export function compileFormula(tokens: readonly FormFormulaToken[]): FormulaSyntax {
  const output: Instruction[] = [];
  const operators: (OperationToken | OpenToken)[] = [];
  let expectsValue = true;
  for (const token of tokens) {
    if (token.kind === "open") {
      if (!expectsValue) return { state: "invalid" };
      operators.push(token);
    } else if (token.kind === "close") {
      if (expectsValue) return { state: "invalid" };
      while (operators.at(-1)?.kind === "op") output.push(operators.pop() as OperationToken);
      if (operators.pop()?.kind !== "open") return { state: "invalid" };
    } else if (token.kind === "op") {
      if (expectsValue) return { state: "invalid" };
      for (let prior = operators.at(-1); prior?.kind === "op" && precedence(prior.op) >= precedence(token.op); prior = operators.at(-1)) {
        output.push(prior);
        operators.pop();
      }
      operators.push(token);
      expectsValue = true;
    } else {
      if (!expectsValue) return { state: "invalid" };
      output.push(token);
      expectsValue = false;
    }
  }
  if (expectsValue) {
    const last = tokens.at(-1);
    return { state: "operand", operator: last?.kind === "op" ? last.op : undefined };
  }
  while (operators.length) {
    const next = operators.pop()!;
    if (next.kind === "open") return { state: "close" };
    output.push(next);
  }
  return { state: "complete", output };
}

export interface FormulaData {
  readonly question: (fieldId: string) => string | null;
  readonly catalogField: (fieldId: string, catalogFieldId: string) => string | null;
  readonly rowSum: (fieldId: string) => readonly (string | null)[];
}

function readValue(token: ValueToken, data: FormulaData): ExactDecimal | null {
  if (token.kind === "rowSum") {
    let sum: ExactDecimal | null = null;
    for (const raw of data.rowSum(token.fieldId)) {
      if (raw == null) continue;
      const value = exactDecimal(raw);
      if (!value) return null;
      sum = sum ? decimalOperation(sum, "+", value) : value;
      if (!sum) return null;
    }
    return sum;
  }
  const raw = token.kind === "number" ? token.value : token.kind === "question" ? data.question(token.fieldId)
    : data.catalogField(token.fieldId, token.catalogFieldId);
  return raw == null ? null : exactDecimal(raw);
}

export type FormulaTrial =
  | { readonly value: string; /** El resultado exacto tenía más decimales. */ readonly rounded: boolean }
  | { readonly value: null; readonly reason: "incomplete" | "missing" | "zeroDivisor" | "outOfRange" };

/** La cuenta de la vista previa con el motivo cuando no da resultado, para «Probar cálculo». */
export function tryFormula(calculation: FormCalculation, data: FormulaData): FormulaTrial {
  const compiled = compileFormula(calculation.tokens);
  if (compiled.state !== "complete") return { value: null, reason: "incomplete" };
  const stack: ExactDecimal[] = [];
  for (const token of compiled.output) {
    const right = token.kind === "op" ? stack.pop()! : null;
    if (token.kind === "op" && token.op === "/" && right!.units === 0n) return { value: null, reason: "zeroDivisor" };
    const next = token.kind === "op" ? decimalOperation(stack.pop()!, token.op, right!) : readValue(token, data);
    if (!next) return { value: null, reason: token.kind === "op" ? "outOfRange" : "missing" };
    stack.push(next);
  }
  const exact = stack[0]!;
  const value = roundDecimal(exact, calculation.decimals, calculation.currency ? 13 : maxNumberIntegerDigits);
  return value === null ? { value, reason: "outOfRange" }
    : { value, rounded: exact.scale > calculation.decimals && exact.units % 10n ** BigInt(exact.scale - calculation.decimals) !== 0n };
}

/** Solo para simular la carga. Las respuestas guardadas se leen tal como las selló el servidor. */
export const evaluateFormula = (calculation: FormCalculation, data: FormulaData): string | null => tryFormula(calculation, data).value;

/** Las piezas de la fórmula que ya no apuntan a un dato que pueda usar: una pregunta quitada, movida o que cambió de tipo. */
export function brokenFormulaTokens(tokens: readonly FormFormulaToken[], sources: ReturnType<typeof formulaSources>): Set<number> {
  const has = (list: readonly FormQuestionDraft[], fieldId: string) => list.some((source) => questionReferenceId(source) === fieldId);
  const broken = new Set<number>();
  tokens.forEach((token, index) => {
    if (token.kind === "question" && !has(sources.questions, token.fieldId)) broken.add(index);
    if (token.kind === "rowSum" && !has(sources.rowSums, token.fieldId)) broken.add(index);
    if (token.kind === "catalogField" && !has(sources.catalogs, token.fieldId)) broken.add(index);
  });
  return broken;
}

export const hasBrokenFormula = (question: FormQuestionDraft, items: readonly FormEditorItem[]): boolean =>
  question.kind === "Calculation" && brokenFormulaTokens(question.calculation?.tokens ?? [], formulaSources(items, question)).size > 0;

export function formulaSources(items: readonly FormEditorItem[], target: FormQuestionDraft) {
  const index = items.findIndex((item) => item.itemKind === "question" && item.question.localKey === target.localKey);
  const prior = (index < 0 ? items : items.slice(0, index)).flatMap((item) => item.itemKind === "question" ? [item.question] : []);
  const withinScope = prior.filter((question) => question.rowsOf === target.rowsOf);
  const numeric = (question: FormQuestionDraft) => question.kind === "Number" || question.kind === "Calculation";
  return {
    questions: withinScope.filter(numeric),
    catalogs: withinScope.filter((question) => question.kind === "Catalog" && question.catalogId != null && !question.catalogMultiple),
    rowSums: target.rowsOf ? [] : prior.filter((question) => question.rowsOf && numeric(question)),
    blocks: prior.filter((question) => question.kind === "Rows"),
  };
}
