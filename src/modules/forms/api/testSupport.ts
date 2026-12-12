import { z } from "zod";
import type { FormCalculation, FormLogicCondition, FormQuestionType } from "./types";

export const questionTypeSchema = z.enum([
  "ShortText", "LongText", "Number", "Date", "YesNo", "Choice", "MultiChoice", "Photo", "Document", "Calculation", "Rows", "Location", "Email",
]) satisfies z.ZodType<FormQuestionType>;

export const currencySchema = z.string().regex(/^[A-Z]{3}$/);
export const recordNumberSchema = z.strictObject({ kind: z.literal("number").optional(), number: z.string() });
export const recordMoneySchema = z.strictObject({ kind: z.literal("money"), amount: z.number(), currency: currencySchema });

export const calculationSchema = z.strictObject({
  decimals: z.number().int().nonnegative(),
  currency: currencySchema.optional(),
  tokens: z.array(z.discriminatedUnion("kind", [
    z.strictObject({ kind: z.literal("number"), value: z.string() }),
    z.strictObject({ kind: z.literal("question"), fieldId: z.guid() }),
    z.strictObject({ kind: z.literal("catalogField"), fieldId: z.guid(), catalogFieldId: z.guid() }),
    z.strictObject({ kind: z.literal("rowSum"), fieldId: z.guid() }),
    z.strictObject({ kind: z.literal("op"), op: z.enum(["+", "-", "*", "/"]) }),
    z.strictObject({ kind: z.literal("open") }),
    z.strictObject({ kind: z.literal("close") }),
  ])),
}) satisfies z.ZodType<FormCalculation>;

export const logicConditionSchema = z.strictObject({
  fieldId: z.guid(),
  operator: z.enum(["in", "anyOf", "equals", "gte", "lte", "answered", "unanswered"]),
  values: z.array(z.string()),
}) satisfies z.ZodType<FormLogicCondition>;
