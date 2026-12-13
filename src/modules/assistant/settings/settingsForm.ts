import { validationConstraints } from "@/shared/api/generated/validation";
import type { TFunction } from "i18next";
import { z } from "zod";
import type { OrganizationAssistantSettingsResponse, PlatformAssistantSettingsResponse } from "@/modules/assistant/api/types";

export const assistantModelNameMaxLength = validationConstraints.CreateAssistantModelHttpRequest.name.maxLength;
export const assistantProviderModelIdMaxLength = validationConstraints.CreateAssistantModelHttpRequest.providerModelId.maxLength;
export const assistantKeyMaxLength = validationConstraints.UpdateOrganizationAssistantSettingsHttpRequest.apiKey.maxLength;
const platformConstraints = validationConstraints.UpdatePlatformAssistantSettingsHttpRequest;
export const whatsappLimitConstraints = {
  maxReplyLength: platformConstraints.maxReplyLength,
  maxRepliesPerDay: platformConstraints.maxRepliesPerDay,
  maxFormOffersPerDay: platformConstraints.maxFormOffersPerDay,
};
export const whatsappLimitFields = [
  { name: "maxReplyLength", label: "assistant:settings.whatsappLimits.maxReplyLength", unit: "assistant:settings.whatsappLimits.characters" },
  { name: "maxRepliesPerDay", label: "assistant:settings.whatsappLimits.maxRepliesPerDay", unit: "assistant:settings.whatsappLimits.replies" },
  { name: "maxFormOffersPerDay", label: "assistant:settings.whatsappLimits.maxFormOffersPerDay", unit: "assistant:settings.whatsappLimits.offers" },
] as const;
/** KAN-708: las consultas al Asistente a la vez, por organización y con la clave de IA de Plataforma. */
export const turnPlaceConstraints = {
  maxConcurrentTurnsPerOrganization: platformConstraints.maxConcurrentTurnsPerOrganization,
  maxConcurrentPlatformKeyTurns: platformConstraints.maxConcurrentPlatformKeyTurns,
};
export const turnPlaceFields = [
  { name: "maxConcurrentTurnsPerOrganization", label: "assistant:settings.turnPlaces.perOrganization", unit: "assistant:settings.turnPlaces.queries" },
  { name: "maxConcurrentPlatformKeyTurns", label: "assistant:settings.turnPlaces.platformKey", unit: "assistant:settings.turnPlaces.queries" },
] as const;
const moneySchema = (t: TFunction) => z.object({ amount: z.number(), currency: z.string() }).refine((value) => value.amount >= validationConstraints.AssistantInputMoney.amount.minimum && value.amount < validationConstraints.AssistantInputMoney.amount.exclusiveMaximum && value.currency.length > 0, t("assistant:settings.validation.money"));
export const assistantMoneySchema = (t: TFunction) => moneySchema(t).nullable().refine((value) => value !== null, t("assistant:settings.validation.money"));
export function settingsSchema(t: TFunction, platform: boolean, showWhatsAppLimits: boolean, showTurnPlaces = false) {
  const positiveInteger = z.number().int(t("assistant:settings.validation.limit")).min(1, t("assistant:settings.validation.limit")).max(validationConstraints.UpdatePlatformAssistantSettingsHttpRequest.dailyMessageLimit.maximum, t("assistant:settings.validation.limit")).nullable();
  const whatsappLimitError = t("assistant:settings.whatsappLimits.invalid");
  const whatsappLimit = ({ minimum, maximum }: { minimum: number; maximum: number }) => z.number()
    .int(whatsappLimitError).min(minimum, whatsappLimitError)
    .max(maximum, whatsappLimitError).nullable();
  return z.object({ mode: z.enum(["PlatformKey", "OwnKey"]), modelId: z.string(), effort: z.enum(["low", "medium", "high"]),
    dailyMessageLimit: positiveInteger, monthlyBudget: moneySchema(t).nullable(),
    monthlyPersonalBudget: moneySchema(t).nullable(),
    allowedModelIds: z.array(z.string()), personalEnabled: z.boolean(),
    // Las conversaciones del Inicio, de 1 a 30 días (Config-Plat-Base2): el tope que publica el contrato.
    retentionDays: positiveInteger.refine((value) => value === null || value <= validationConstraints.UpdatePlatformAssistantSettingsHttpRequest.retentionDays.maximum, t("assistant:settings.validation.limit")),
    maxReplyLength: whatsappLimit(whatsappLimitConstraints.maxReplyLength),
    maxRepliesPerDay: whatsappLimit(whatsappLimitConstraints.maxRepliesPerDay),
    maxFormOffersPerDay: whatsappLimit(whatsappLimitConstraints.maxFormOffersPerDay),
    maxConcurrentTurnsPerOrganization: whatsappLimit(turnPlaceConstraints.maxConcurrentTurnsPerOrganization),
    maxConcurrentPlatformKeyTurns: whatsappLimit(turnPlaceConstraints.maxConcurrentPlatformKeyTurns),
    keyAction: z.enum(["keep", "replace", "clear"]),
  }).superRefine((value, ctx) => {
    if (!value.modelId) ctx.addIssue({ code: "custom", path: ["modelId"], message: t("assistant:settings.validation.model") });
    if ((platform || value.mode === "OwnKey") && value.dailyMessageLimit === null) ctx.addIssue({ code: "custom", path: ["dailyMessageLimit"], message: t("assistant:settings.validation.limit") });
    if (platform && value.monthlyBudget === null) ctx.addIssue({ code: "custom", path: ["monthlyBudget"], message: t("assistant:settings.validation.money") });
    if (platform && value.monthlyPersonalBudget === null) ctx.addIssue({ code: "custom", path: ["monthlyPersonalBudget"], message: t("assistant:settings.validation.money") });
    if (platform && value.retentionDays === null) ctx.addIssue({ code: "custom", path: ["retentionDays"], message: t("assistant:settings.validation.limit") });
    if (showWhatsAppLimits) {
      for (const { name } of whatsappLimitFields) {
        if (value[name] === null) ctx.addIssue({ code: "custom", path: [name], message: whatsappLimitError });
      }
    }
    if (showTurnPlaces) {
      for (const { name } of turnPlaceFields) {
        if (value[name] === null) ctx.addIssue({ code: "custom", path: [name], message: whatsappLimitError });
      }
    }
  });
}
export type SettingsValues = z.infer<ReturnType<typeof settingsSchema>>;
export type SettingsRead = OrganizationAssistantSettingsResponse | PlatformAssistantSettingsResponse;
export function whatsAppMaximums(values: SettingsValues) {
  return { maxReplyLength: values.maxReplyLength, maxRepliesPerDay: values.maxRepliesPerDay, maxFormOffersPerDay: values.maxFormOffersPerDay };
}
export function turnPlaces(values: SettingsValues) {
  return { maxConcurrentTurnsPerOrganization: values.maxConcurrentTurnsPerOrganization, maxConcurrentPlatformKeyTurns: values.maxConcurrentPlatformKeyTurns };
}
export function settingsValues(settings: SettingsRead): SettingsValues {
  const platform = "defaultModelId" in settings;
  // Con un proveedor que esta versión no conoce (0064 §6), el modelo guardado es de ese proveedor: se elige otro.
  const paused = settings.unsupportedProvider && (platform || settings.mode === "OwnKey");
  return { mode: platform ? "PlatformKey" : settings.mode, modelId: paused ? "" : platform ? settings.defaultModelId : settings.modelId,
    effort: settings.effort, dailyMessageLimit: settings.dailyMessageLimit,
    monthlyBudget: platform ? settings.monthlyOrganizationBudget : settings.monthlyBudget ?? null,
    monthlyPersonalBudget: platform ? settings.monthlyPersonalBudget : null,
    allowedModelIds: platform ? settings.allowedModelIds : [], personalEnabled: platform ? settings.personalEnabled : false,
    retentionDays: settings.retentionDays, keyAction: "keep",
    maxReplyLength: platform ? settings.maxReplyLength ?? null : null,
    maxRepliesPerDay: platform ? settings.maxRepliesPerDay ?? null : null,
    maxFormOffersPerDay: platform ? settings.maxFormOffersPerDay ?? null : null,
    maxConcurrentTurnsPerOrganization: platform ? settings.maxConcurrentTurnsPerOrganization ?? null : null,
    maxConcurrentPlatformKeyTurns: platform ? settings.maxConcurrentPlatformKeyTurns ?? null : null };
}
