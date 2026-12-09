import type { TFunction } from "i18next";
import { z } from "zod";
import { validationConstraints } from "@/shared/api/generated/validation";
import type { ApiSchemas } from "@/shared/api/types";
import type { FormatState } from "@/shared/format/useFormat";

type OutboxValidityPeriods = ApiSchemas["OutboxValidityResponse"];

export const outboxValidityFields = [
  "botAutoReplyMinutes",
  "chatAndTemplatesHours",
  "broadcastsHours",
  "accountNoticesAndAlertsHours",
  "mandatoryLegalNoticesHours",
] as const satisfies readonly (keyof OutboxValidityPeriods)[];
export type OutboxValidityField = (typeof outboxValidityFields)[number];
type OutboxValidityDraft = Record<OutboxValidityField, number | null>;

// Se muestran mientras el GET proviene de una versión que todavía no publica estas reglas.
export const defaultOutboxValidity: OutboxValidityPeriods = {
  botAutoReplyMinutes: 15,
  chatAndTemplatesHours: 24,
  broadcastsHours: 24,
  accountNoticesAndAlertsHours: 24,
  mandatoryLegalNoticesHours: 72,
};

export const outboxValidityBounds = validationConstraints.OutboxValidityInput;

export function outboxValiditySchema(t: TFunction, format: FormatState) {
  const period = (field: OutboxValidityField) => {
    const { minimum, maximum } = outboxValidityBounds[field];
    return z.number().nullable().refine(
      (value) => value !== null && Number.isInteger(value) && value >= minimum && value <= maximum,
      t("platformSettings:validation.between", { min: format.formatInteger(minimum), max: format.formatInteger(maximum) }),
    );
  };
  return z.object({
    botAutoReplyMinutes: period("botAutoReplyMinutes"),
    chatAndTemplatesHours: period("chatAndTemplatesHours"),
    broadcastsHours: period("broadcastsHours"),
    accountNoticesAndAlertsHours: period("accountNoticesAndAlertsHours"),
    mandatoryLegalNoticesHours: period("mandatoryLegalNoticesHours"),
  }).nullable();
}

export function sameOutboxValidity(left: OutboxValidityDraft | null, right: OutboxValidityDraft | null) {
  return left === right || (left !== null && right !== null && outboxValidityFields.every((field) => left[field] === right[field]));
}

export function hasOutboxValidityValues(draft: OutboxValidityDraft | null): draft is OutboxValidityPeriods {
  return draft !== null && outboxValidityFields.every((field) => draft[field] !== null);
}
