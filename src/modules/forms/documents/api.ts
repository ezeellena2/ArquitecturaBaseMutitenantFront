import type { VersionResponse } from "@/shared/api/types";
import { api, type UploadProgress } from "@/shared/api/httpClient";
import { organizationFormPath, organizationFormsPath } from "@/shared/api/recordFiles";
import type { ResourceOptions } from "@/shared/api/resourceOptions";
import { toSearch } from "@/shared/api/toSearch";
import { contentDispositionFileName } from "@/shared/lib/saveFile";
import { formsQueryRoot } from "../api/catalogs";
import { formEntryData, sameFormEntryOperation, type SendFormEntryInput } from "../api/entry";
import type { FormCatalogResponse, FormDetailResponse } from "../api/types";
import type {
  CreateFormDocumentDraft, CreateFromAssistant, DocumentSenderOption, DocumentSenderPage, FormDocumentDetail, FormDocumentState, FormDocumentFacets, FormDocumentFilters,
  FormDocumentPage, FormDocumentProposal, FormDocumentRecorded, FormDocumentRecordInput, FormDocumentVersion,
  FormReadingExamples, FormReadingStats, ReadFormDocument, SaveFormDocument,
} from "./types";

const documentsPath = `${organizationFormsPath}/documents`;
const documentPath = (id: string) => `${documentsPath}/${encodeURIComponent(id)}`;
export const documentsQueryRoot = [...formsQueryRoot, "documents"] as const;
export const documentsQueryKey = (scope: string) => [...documentsQueryRoot, scope] as const;
export const documentDetailKey = (scope: string, id: string) => [...documentsQueryKey(scope), "detail", id] as const;

export function documentSenderOptions(scope: string): ResourceOptions<DocumentSenderOption> {
  return {
    queryKeyRoot: [...documentsQueryKey(scope), "sender-options"],
    id: ({ id, kind }) => kind + ":" + id,
    queryFn: ({ page, pageSize, search }, signal) => api.post<DocumentSenderPage>
      (documentsPath + "/options/senders", { page, pageSize, search }, { signal }),
  };
}

export function searchDocuments(filters: FormDocumentFilters, signal?: AbortSignal): Promise<FormDocumentPage> {
  return api.post(`${documentsPath}/search`, filters, { signal });
}

export function fetchDocumentFacets(filters: FormDocumentFilters, signal?: AbortSignal): Promise<FormDocumentFacets> {
  return api.post(`${documentsPath}/facets`, filters, { signal });
}

export function fetchDocument(id: string, signal?: AbortSignal): Promise<FormDocumentDetail> {
  return api.get(documentPath(id), { signal });
}

export async function fetchDocumentContent(id: string, fallbackName: string, signal?: AbortSignal): Promise<{ blob: Blob; fileName: string }> {
  const response = await api.response(`${documentPath(id)}/content`, {
    method: "GET", cache: "no-store", signal, headers: { Accept: "application/octet-stream, application/problem+json" },
  });
  return { blob: await response.blob(), fileName: contentDispositionFileName(response.headers.get("content-disposition"), fallbackName) };
}

export function saveDocument(id: string, input: SaveFormDocument): Promise<VersionResponse> {
  return api.put(documentPath(id), input);
}

export function readDocument(id: string, input: ReadFormDocument): Promise<VersionResponse> {
  return api.post(`${documentPath(id)}/reading`, input);
}

export function changeDocumentState(id: string, action: "discard" | "reopen", input: FormDocumentVersion): Promise<VersionResponse> {
  return api.post(`${documentPath(id)}/${action}`, input);
}

export interface SendDocumentInput extends FormDocumentRecordInput {
  readonly documentId: string;
  readonly entry?: SendFormEntryInput;
}

export function sendDocument(input: SendDocumentInput, key: string, signal?: AbortSignal,
  onUploadProgress?: UploadProgress): Promise<FormDocumentRecorded> {
  const { documentId, version, confirmRepeated, entry } = input;
  const path = `${documentPath(documentId)}/record`;
  const headers = { "Idempotency-Key": key };
  if (!entry) return api.post(path, { version, confirmRepeated }, { headers, signal });
  const form = formEntryData(entry);
  form.delete("versionId");
  form.append("version", String(version));
  if (confirmRepeated !== undefined) form.append("confirmRepeated", String(confirmRepeated));
  return api.postForm(path, form, { headers, signal, onUploadProgress });
}

export function sameDocumentOperation(a: SendDocumentInput, b: SendDocumentInput): boolean {
  return a.documentId === b.documentId && a.version === b.version && a.confirmRepeated === b.confirmRepeated
    && (a.entry === undefined || b.entry === undefined ? a.entry === b.entry : sameFormEntryOperation(a.entry, b.entry));
}

export function proposeFormFromDocument(id: string): Promise<FormDocumentProposal> {
  return api.post(`${documentPath(id)}/form-proposal`, undefined);
}

export function createDraftFromDocument(id: string, input: CreateFormDocumentDraft, key: string): Promise<FormDetailResponse> {
  return api.post(`${documentPath(id)}/form-drafts`, input, { headers: { "Idempotency-Key": key } });
}

export const readingQueryRoot = (scope: string, id: string) => [...formsQueryRoot, "reading", scope, id] as const;

export function fetchReadingStats(id: string, signal?: AbortSignal): Promise<FormReadingStats> {
  return api.get(`${organizationFormPath(id)}/reading/stats`, { signal });
}

export function fetchReadingExamples(id: string, page: number, pageSize: number, signal?: AbortSignal): Promise<FormReadingExamples> {
  return api.get(`${organizationFormPath(id)}/reading/examples${toSearch({ page, pageSize }, true)}`, { signal });
}

export function createFormFromAssistant(input: CreateFromAssistant, key: string, signal?: AbortSignal): Promise<FormDetailResponse> {
  return api.post(`${organizationFormsPath}/assistant-proposals`, input, { headers: { "Idempotency-Key": key }, signal });
}

export function createCatalogFromAssistant(input: CreateFromAssistant, key: string, signal?: AbortSignal): Promise<FormCatalogResponse> {
  return api.post(`${organizationFormsPath}/catalogs/assistant-proposals`, input, { headers: { "Idempotency-Key": key }, signal });
}

export const openDocumentStates: FormDocumentState[] = ["Received", "Proposed", "Unclassified"];

export function approveProposedCatalog(id: string, input: { version: number }): Promise<VersionResponse> {
  return api.post(organizationFormsPath + "/catalogs/" + encodeURIComponent(id) + "/approval", input);
}

export function discardProposedCatalog(id: string, version: number): Promise<void> {
  return api.delete(organizationFormsPath + "/catalogs/" + encodeURIComponent(id) + toSearch({ version }, true));
}
