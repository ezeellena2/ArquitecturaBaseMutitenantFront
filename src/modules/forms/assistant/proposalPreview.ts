import { z } from "zod";
import { schemaEnums, schemaEnumValues } from "@/shared/api/generated/validation";
import { draftFromFormDetail, type FormDraftState } from "../lib/formDraft";

function normalizeEnum<T extends string>(values: readonly T[], value: unknown): unknown {
  return typeof value === "string"
    ? values.find((option) => option.toLowerCase() === value.toLowerCase()) ?? value
    : value;
}

const questionTypes = schemaEnums.FormQuestionType;
const photoSources = schemaEnums.FormPhotoSource.filter((source) => source !== null);
const catalogTypes = schemaEnums.FormCatalogValueType;
const catalogColumn = z.object({ key: z.string(), column: z.number().int().positive(), header: z.string().nullable().optional() });
const sampleValue = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("text"), text: z.string() }),
  z.object({ kind: z.literal("number"), number: z.string().regex(/^-?\d+(?:\.\d+)?$/u) }),
  z.object({ kind: z.literal("date"), date: z.iso.date() }),
  z.object({ kind: z.literal("bool"), bool: z.boolean() }),
]);
const sample = z.object({ fieldId: z.string().min(1), proposed: sampleValue });

export const changedQuestionIdsSchema = z.array(z.string());

export const proposalPreviewSchema = z.object({
  name: z.string().min(1),
  prefix: z.string().optional(),
  submitLabel: z.string().optional(),
  audience: z.preprocess((value) => normalizeEnum(schemaEnums.FormAudience, value), z.enum(schemaEnums.FormAudience)).optional(),
  titles: z.array(z.object({ titleId: z.string().min(1), text: z.string(), start: z.number().int().nonnegative() })).optional(),
  hasImportSource: z.boolean().optional(),
  description: z.string().nullable().optional(),
  reading: z.object({}).nullable().optional(),
  samples: z.array(sample.nullable().catch(null)).nullable().optional().catch(undefined),
  similarTemplate: z.object({ id: z.uuid(), name: z.string().min(1) }).nullable().optional().catch(undefined),
  questions: z.array(z.object({
    fieldId: z.string().min(1), label: z.string(),
    type: z.preprocess((value) => normalizeEnum(questionTypes, value), z.enum(questionTypes)),
    rowsOf: z.string().nullable().optional(),
    decimals: z.number().int().nonnegative().nullable().optional(),
    required: z.boolean().optional(),
    options: z.array(z.object({ choiceId: z.string().min(1).optional(), label: z.string() })).optional(),
    help: z.string().nullable().optional(),
    minSelections: z.number().int().nonnegative().nullable().optional(),
    maxSelections: z.number().int().nonnegative().nullable().optional(),
    minFiles: z.number().int().nonnegative().nullable().optional(),
    maxFiles: z.number().int().nonnegative().nullable().optional(),
    photoSource: z.preprocess((value) => normalizeEnum(photoSources, value), z.enum(photoSources).nullable()).optional(),
    rows: z.object({ minRows: z.number().int().nonnegative(), maxRows: z.number().int().nonnegative() }).optional(),
    visibleIf: z.array(z.object({
      fieldId: z.string().min(1), operator: z.enum(schemaEnumValues.FormLogicCondition.operator), values: z.array(z.string()),
    })).optional(),
    catalogId: z.string().nullable().optional(),
    catalogName: z.string().nullable().optional(),
  })).optional(),
  valueType: z.preprocess((value) => normalizeEnum(catalogTypes, value), z.enum(catalogTypes)).optional(),
  fields: z.array(z.object({ key: z.string(), name: z.string() })).optional(),
  columns: z.array(z.union([catalogColumn, z.string()])).optional(),
  rows: z.array(z.object({
    code: z.string().nullable().optional(), text: z.string(), detail: z.string().nullable().optional(),
    value: z.string().nullable().optional(), fields: z.record(z.string(), z.string().nullable()).optional(),
  })).optional(),
  total: z.number().int().nonnegative().optional(),
});

export type ProposalPreview = z.infer<typeof proposalPreviewSchema>;

export function draftFromProposalPreview(preview: ProposalPreview): FormDraftState {
  return draftFromFormDetail({
    name: preview.name,
    prefix: preview.prefix ?? "",
    audience: preview.audience ?? "Employees",
    submitLabel: preview.submitLabel ?? "",
    titles: preview.titles ?? [],
    questions: (preview.questions ?? []).map((question) => ({
      ...question,
      rowsOf: question.rowsOf ?? undefined,
      required: question.required ?? false,
      // El contrato actual trae la identidad de la opción. Las vistas guardadas antes podían traer sólo su rótulo.
      options: (question.options ?? []).map((option, index) => ({ ...option, choiceId: option.choiceId ?? `${question.fieldId}:${index}` })),
    })),
  });
}
