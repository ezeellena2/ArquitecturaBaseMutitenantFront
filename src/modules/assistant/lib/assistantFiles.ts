import { schemaEnumValues } from "@/shared/api/generated/validation";
import type { AssistantAuthoringKind, AssistantStateResponse } from "@/modules/assistant/api/types";

const authoringExtensions = [".docx", ".xlsx", ".csv"] as const;
const wordMediaType = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const authoringMediaTypes = [
  wordMediaType,
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "text/csv",
];
const formExampleMediaTypes = new Set(["image/jpeg", "image/png", "application/pdf", wordMediaType]);

export function isAssistantFormExample(kind: AssistantAuthoringKind | undefined, mediaType: string | undefined) {
  return mediaType !== undefined && (kind === "Form" && formExampleMediaTypes.has(mediaType)
    || kind === undefined && mediaType === wordMediaType);
}

export const assistantDownloadTypes = schemaEnumValues.AssistantAttachmentSummaryResponse.mediaType;
export const assistantAttachmentTypes = assistantDownloadTypes
  .filter((type) => !authoringMediaTypes.includes(type));
export const assistantFileAccept = (allowAuthoring: boolean) =>
  [...assistantAttachmentTypes, ...(allowAuthoring ? [...authoringExtensions, ".xls"] : [])].join(",");
export const isAuthoringAttachment = (file: File) => authoringMediaTypes.includes(file.type)
  || authoringExtensions.some((extension) => file.name.toLowerCase().endsWith(extension));
export const isAllowedAssistantFile = (file: File, allowAuthoring: boolean) =>
  isAuthoringAttachment(file) ? allowAuthoring : (assistantAttachmentTypes as readonly string[]).includes(file.type);
export type AssistantAttachmentLimits = Pick<AssistantStateResponse, "maxAttachments" | "maxAttachmentBytes">;
export interface PendingAssistantFile { id: string; file: File; invalid?: "tooLarge" }
export type AssistantAttachmentIssue = "tooMany" | "tooLarge" | "invalidType" | "legacySpreadsheet" | "oneDocument";

export function validateAssistantFiles(files: readonly File[], count: number, limits: AssistantAttachmentLimits, allowAuthoring = false,
  hasAuthoringFile = false): AssistantAttachmentIssue | null {
  if (files.some((file) => file.name.toLowerCase().endsWith(".xls"))) return "legacySpreadsheet";
  if ((hasAuthoringFile || files.some(isAuthoringAttachment)) && count + files.length > 1) return "oneDocument";
  if (count + files.length > limits.maxAttachments) return "tooMany";
  if (files.some((file) => file.size > limits.maxAttachmentBytes)) return "tooLarge";
  if (files.some((file) => !isAllowedAssistantFile(file, allowAuthoring))) return "invalidType";
  return null;
}
