import { api, type UploadProgress } from "@/shared/api/httpClient";
import { formRecordPath, organizationFormPath, organizationFormsPath, type FormRecordScope } from "@/shared/api/recordFiles";
import type { ResourceOptions } from "@/shared/api/resourceOptions";
import { toSearch } from "@/shared/api/toSearch";
import type { ApiPaths, VersionResponse } from "@/shared/api/types";
import { sameList } from "@/shared/lib/sameList";
import { formsQueryRoot } from "./catalogs";
import { formEntryData, sameFormEntryOperation, type SendFormEntryInput } from "./entry";
import { formRecordsByFormQueryRoot } from "./records";
import type {
  FormApprovalContinuation, FormApprovalContinuationQuery, FormApprovalDecisionRequest, FormApprovalDecisionResponse, FormApprovalDetail,
  FormEntryOptionsQuery, FormPdfDesign, FormPdfDesignResponse, FormPdfDesignUpdateRequest, FormRecordCorrected, FormRecordCorrection,
  FormRecordVoidRequest, FormRecordWorkflow, FormRuleMemberOption, FormRuleQuestionOption, FormRuleRevisionUpdatedResponse, FormRuleRoleOption,
  FormRuleTemplateOption, FormRulesResponse, FormRulesUpdateRequest, FormWorkflowPageQuery, FormWorkflowSearchQuery, PagedFormApprovalItems,
  PagedFormEntryOptions, PagedFormRecordHistory, PagedFormRuleRevisions, PagedPendingFormApprovals,
} from "./types";

const rulesPath = (id: string) => `${organizationFormPath(id)}/rules`;
const pdfDesignPath = (id: string) => `${organizationFormPath(id)}/pdf-design`;
const approvalsPath = (id: string) => `${organizationFormPath(id)}/approvals`;
const approvalPath = (id: string, taskId: string) => `${approvalsPath(id)}/${encodeURIComponent(taskId)}`;
const pdfAccept = "application/pdf, application/problem+json";

export const formRulesQueryKey = (id: string) => [...formsQueryRoot, "rules", id] as const;

export function fetchFormRules(id: string, signal?: AbortSignal): Promise<FormRulesResponse> {
  return api.get(rulesPath(id), { signal });
}

export function updateFormRules(id: string, body: FormRulesUpdateRequest): Promise<FormRuleRevisionUpdatedResponse> {
  return api.put(rulesPath(id), body);
}

export function fetchFormRuleRevisions(id: string, query: FormWorkflowPageQuery, signal?: AbortSignal): Promise<PagedFormRuleRevisions> {
  return api.get(`${rulesPath(id)}/revisions${toSearch(query, true)}`, { signal });
}

export function fetchFormRuleRevision(id: string, revision: number, signal?: AbortSignal): Promise<FormRulesResponse> {
  return api.get(`${rulesPath(id)}/revisions/${revision}`, { signal });
}

function ruleOptions<T>(id: string, segment: string, identify: (item: T) => string): ResourceOptions<T> {
  return {
    queryKeyRoot: [...formRulesQueryKey(id), segment],
    id: identify,
    queryFn: ({ page, pageSize, search }, signal) => api.get(`${rulesPath(id)}/${segment}${toSearch({ page, pageSize, search }, true)}`, { signal }),
  };
}

export const formRuleRoleOptions = (id: string) => ruleOptions<FormRuleRoleOption>(id, "options/roles", (item) => item.id);
export const formRuleMemberOptions = (id: string) => ruleOptions<FormRuleMemberOption>(id, "options/members", (item) => item.userId);
export const formRuleTemplateOptions = (id: string) => ruleOptions<FormRuleTemplateOption>(id, "options/templates", (item) => item.id);
export const formRuleQuestionOptions = (id: string, fieldId: string) =>
  ruleOptions<FormRuleQuestionOption>(id, `questions/${encodeURIComponent(fieldId)}/options`, (item) => item.id);

export const formPdfDesignQueryKey = (id: string) => [...formsQueryRoot, "pdf-design", id] as const;

export function fetchFormPdfDesign(id: string, signal?: AbortSignal): Promise<FormPdfDesignResponse> {
  return api.get(pdfDesignPath(id), { signal });
}

export function updateFormPdfDesign(id: string, body: FormPdfDesignUpdateRequest): Promise<FormRuleRevisionUpdatedResponse> {
  return api.put(pdfDesignPath(id), body);
}

export function previewFormPdf(id: string, design: FormPdfDesign, signal?: AbortSignal): Promise<Response> {
  return api.response(`${pdfDesignPath(id)}/preview`, {
    method: "POST", cache: "no-store", headers: { Accept: pdfAccept, "Content-Type": "application/json" },
    body: JSON.stringify({ design }), signal,
  });
}

export const formApprovalsQueryRoot = [...formsQueryRoot, "approvals"] as const;
export const pendingFormApprovalsQueryKey = (query: FormWorkflowSearchQuery) => [...formApprovalsQueryRoot, "pending", query] as const;
export const formApprovalsQueryKey = (id: string, query: FormWorkflowPageQuery) => [...formApprovalsQueryRoot, id, "list", query] as const;
export const formApprovalQueryKey = (id: string, taskId: string) => [...formApprovalsQueryRoot, id, "task", taskId] as const;
export const formApprovalContinuationQueryKey = (id: string, taskId: string, query: FormApprovalContinuationQuery) =>
  [...formApprovalQueryKey(id, taskId), "continuation", query] as const;

export function fetchPendingFormApprovals(query: FormWorkflowSearchQuery, signal?: AbortSignal): Promise<PagedPendingFormApprovals> {
  return api.get(`${organizationFormsPath}/pending${toSearch(query, true)}`, { signal });
}

export function fetchFormApprovals(id: string, query: FormWorkflowPageQuery, signal?: AbortSignal): Promise<PagedFormApprovalItems> {
  return api.get(`${approvalsPath(id)}${toSearch(query, true)}`, { signal });
}

export function fetchFormApproval(id: string, taskId: string, signal?: AbortSignal): Promise<FormApprovalDetail> {
  return api.get(approvalPath(id, taskId), { signal });
}

export function fetchFormApprovalContinuation(
  id: string, taskId: string, query: FormApprovalContinuationQuery, signal?: AbortSignal,
): Promise<FormApprovalContinuation> {
  return api.get(`${approvalPath(id, taskId)}/continuation${toSearch(query, true)}`, { signal });
}

export function decideFormApproval(id: string, recordId: string, body: FormApprovalDecisionRequest, key: string): Promise<FormApprovalDecisionResponse> {
  return api.post(`${formRecordPath(id, recordId)}/decision`, body, { headers: { "Idempotency-Key": key } });
}

export const formRecordWorkflowQueryKey = (id: string, recordId: string) => [...formRecordsByFormQueryRoot(id), "workflow", recordId] as const;

type WorkflowQuery = ApiPaths["/api/organization/forms/{id}/records/{recordId}/workflow"]["get"]["parameters"]["query"];

export function fetchFormRecordWorkflow(id: string, recordId: string, query?: WorkflowQuery, signal?: AbortSignal): Promise<FormRecordWorkflow> {
  return api.get(`${formRecordPath(id, recordId)}/workflow${toSearch(query ?? {}, true)}`, { signal });
}

export function retryFormExecution(id: string, recordId: string, executionId: string, version: number, key: string, recipientId?: string): Promise<VersionResponse> {
  const execution = `${formRecordPath(id, recordId)}/executions/${encodeURIComponent(executionId)}`;
  const destination = recipientId === undefined ? execution : `${execution}/recipients/${encodeURIComponent(recipientId)}`;
  return api.post(`${destination}/retry`, { version }, { headers: { "Idempotency-Key": key } });
}

export function fetchFormRecordPdf(id: string, recordId: string, signal?: AbortSignal, scope?: FormRecordScope, documentId?: string): Promise<Response> {
  return api.response(`${formRecordPath(id, recordId, scope)}/pdf${toSearch({ documentId }, true)}`, {
    method: "GET", cache: "no-store", headers: { Accept: pdfAccept }, signal,
  });
}

export function fetchFormRecordHistory(
  id: string, recordId: string, query: FormWorkflowPageQuery, signal?: AbortSignal, scope?: FormRecordScope,
): Promise<PagedFormRecordHistory> {
  return api.get(`${formRecordPath(id, recordId, scope)}/history${toSearch(query, true)}`, { signal });
}

export const formRecordHistoryPage = { page: 1, pageSize: 10 } as const;

export const formRecordHistoryQueryKey = (id: string, recordId: string, scope: FormRecordScope) =>
  [...formRecordsByFormQueryRoot(id, scope), "history", recordId, formRecordHistoryPage] as const;

export function fetchFormRecordCorrection(id: string, recordId: string, signal?: AbortSignal, scope?: FormRecordScope): Promise<FormRecordCorrection> {
  return api.get(`${formRecordPath(id, recordId, scope)}/correction`, { signal });
}

export function fetchRecordCorrectionOptions(id: string, recordId: string, fieldId: string, query: FormEntryOptionsQuery,
  signal?: AbortSignal, scope?: FormRecordScope,
): Promise<PagedFormEntryOptions> {
  const fieldPath = `${formRecordPath(id, recordId, scope)}/correction/questions/${encodeURIComponent(fieldId)}`;
  return api.get(`${fieldPath}/options${toSearch(query, true)}`, { signal });
}

export interface SendFormCorrectionInput extends SendFormEntryInput {
  readonly recordId: string;
  readonly scope: FormRecordScope;
  readonly version: number;
  readonly reason: string;
  readonly keepFileIds: readonly string[];
}

export function sendFormCorrection(input: SendFormCorrectionInput, key: string, signal?: AbortSignal, onUploadProgress?: UploadProgress): Promise<FormRecordCorrected> {
  const body = formEntryData(input);
  body.append("version", String(input.version));
  body.append("reason", input.reason);
  for (const id of input.keepFileIds) body.append("keepFileIds[]", id);
  return api.postForm(`${formRecordPath(input.formId, input.recordId, input.scope)}/corrections`, body, {
    headers: { "Idempotency-Key": key }, signal, onUploadProgress,
  });
}

export function sameFormCorrectionOperation(a: SendFormCorrectionInput, b: SendFormCorrectionInput): boolean {
  return a.recordId === b.recordId && a.scope === b.scope && a.version === b.version && a.reason === b.reason
    && sameList(a.keepFileIds, b.keepFileIds) && sameFormEntryOperation(a, b);
}

export function voidFormRecord(id: string, recordId: string, body: FormRecordVoidRequest, key: string, scope?: FormRecordScope): Promise<VersionResponse> {
  return api.post(`${formRecordPath(id, recordId, scope)}/void`, body, { headers: { "Idempotency-Key": key } });
}
