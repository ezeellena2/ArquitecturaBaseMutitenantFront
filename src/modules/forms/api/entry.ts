import { api, type UploadProgress } from "@/shared/api/httpClient";
import { formRecordsPath, organizationFormPath, organizationFormsPath } from "@/shared/api/recordFiles";
import type { ResourceOptions } from "@/shared/api/resourceOptions";
import { toSearch } from "@/shared/api/toSearch";
import { sameList } from "@/shared/lib/sameList";
import { formsQueryRoot } from "./catalogs";
import type {
  FormEntry, FormEntryAnswer, FormEntryListQuery, FormEntryOption, FormEntryOptionsQuery, FormEntrySubmitted, PagedFormEntries, PagedFormEntryOptions,
} from "./types";

export const formEntryQueryRoot = [...formsQueryRoot, "entry"] as const;
export const formEntriesQueryKey = (query: FormEntryListQuery) => [...formEntryQueryRoot, "list", query] as const;
export const formEntryQueryKey = (formId: string) => [...formEntryQueryRoot, "detail", formId] as const;
export const formEntryOptionsQueryRoot = (formId: string, versionId: string) => [...formEntryQueryKey(formId), "options", versionId] as const;

export function fetchFormEntries(query: FormEntryListQuery, signal?: AbortSignal): Promise<PagedFormEntries> {
  return api.get(`${organizationFormsPath}/entry${toSearch(query, true)}`, { signal });
}

export function fetchFormEntry(formId: string, signal?: AbortSignal): Promise<FormEntry> {
  return api.get(`${organizationFormPath(formId)}/entry`, { signal });
}

export function fetchFormEntryOptions(
  formId: string, fieldId: string, query: FormEntryOptionsQuery, signal?: AbortSignal,
): Promise<PagedFormEntryOptions> {
  return api.get(`${organizationFormPath(formId)}/entry/questions/${encodeURIComponent(fieldId)}/options${toSearch(query, true)}`, { signal });
}

export interface FormEntryOptionSource {
  readonly queryKeyRoot: readonly unknown[];
  readonly fetch: (fieldId: string, query: FormEntryOptionsQuery, signal?: AbortSignal) => Promise<PagedFormEntryOptions>;
}

export function formEntryOptionSource(formId: string, versionId: string): FormEntryOptionSource {
  return { queryKeyRoot: formEntryOptionsQueryRoot(formId, versionId),
    fetch: (fieldId, query, signal) => fetchFormEntryOptions(formId, fieldId, query, signal) };
}

export function formEntryOptionPages(source: FormEntryOptionSource, fieldId: string, dependsOn?: string): ResourceOptions<FormEntryOption> {
  const pageSize = 50;
  return {
    queryKeyRoot: [...source.queryKeyRoot, fieldId, dependsOn],
    pageSize,
    id: (item) => item.id,
    queryFn: async ({ page, search }, signal) => {
      const response = await source.fetch(fieldId, { page, pageSize, search: search ?? undefined, dependsOn }, signal);
      return { ...response, totalPages: response.totalPages ?? Math.ceil(response.totalCount / response.pageSize),
        hasPrevious: response.hasPrevious ?? response.page > 1,
        hasNext: response.hasNext ?? response.page * response.pageSize < response.totalCount };
    },
  };
}

export interface SendFormEntryInput {
  readonly formId: string;
  readonly versionId: string;
  readonly answers: readonly FormEntryAnswer[];
  readonly files: readonly { fieldId: string; file: File }[];
}

export function formEntryData({ versionId, answers, files }: SendFormEntryInput): FormData {
  const form = new FormData();
  form.append("versionId", versionId);
  form.append("answers", JSON.stringify(answers));
  for (const { fieldId, file } of files) form.append(`file.${fieldId}`, file);
  return form;
}

export function sendFormEntry(
  input: SendFormEntryInput, key: string, signal?: AbortSignal, onUploadProgress?: UploadProgress,
): Promise<FormEntrySubmitted> {
  return api.postForm(formRecordsPath(input.formId), formEntryData(input), { headers: { "Idempotency-Key": key }, signal, onUploadProgress });
}

type AnswerValue = Extract<FormEntryAnswer, { value: unknown }>["value"];

function sameValue(a: AnswerValue, b: AnswerValue): boolean {
  if (a === b) return true;
  if (Array.isArray(a)) return Array.isArray(b) && sameList(a, b);
  return a !== null && b !== null && typeof a === "object" && typeof b === "object" && !Array.isArray(b)
    && a.latitude === b.latitude && a.longitude === b.longitude && a.accuracyMeters === b.accuracyMeters;
}

function sameAnswers(a: readonly FormEntryAnswer[], b: readonly FormEntryAnswer[]): boolean {
  return a.length === b.length && a.every((answer, index) => {
    const other = b[index];
    if (answer.fieldId !== other.fieldId) return false;
    if ("rows" in answer) {
      return "rows" in other && answer.rows.length === other.rows.length
        && answer.rows.every((row, position) => sameAnswers(row, other.rows[position]));
    }
    return "value" in other && sameValue(answer.value, other.value);
  });
}

/** El hook compara la identidad de cada archivo. El destino de cada parte viaja también en el cuerpo. */
export function sameFormEntryOperation(a: SendFormEntryInput, b: SendFormEntryInput): boolean {
  return a.formId === b.formId && a.versionId === b.versionId && sameAnswers(a.answers, b.answers)
    && a.files.length === b.files.length && a.files.every(({ fieldId }, index) => fieldId === b.files[index].fieldId);
}
