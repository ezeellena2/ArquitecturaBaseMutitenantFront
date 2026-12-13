import { z } from "zod";
import { ApiError } from "@/shared/api/ApiError";
import type { FormDocumentRecord } from "../types";

const existingRecord = z.strictObject({
  definitionId: z.guid(),
  id: z.guid(),
  displayNumber: z.string(),
  submittedAtUtc: z.iso.datetime(),
}) satisfies z.ZodType<FormDocumentRecord>;

export function duplicateDocumentRecord(error: unknown): FormDocumentRecord | undefined {
  if (!(error instanceof ApiError) || error.code !== "Forms.Document.Duplicate") return undefined;
  return existingRecord.safeParse(error.problem.record).data;
}
