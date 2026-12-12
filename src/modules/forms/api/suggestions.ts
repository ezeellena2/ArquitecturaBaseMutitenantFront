import type { components, paths } from "@/shared/api/generated/schema";
import { api } from "@/shared/api/httpClient";
import { organizationFormPath } from "@/shared/api/recordFiles";
import type { ResourceOptions } from "@/shared/api/resourceOptions";
import { toSearch } from "@/shared/api/toSearch";
import { formsQueryRoot } from "./catalogs";

type Schemas = components["schemas"];

export type FormSuggestions = Schemas["FormSuggestionsResponse"];
export type FormSuggestion = Schemas["FormSuggestion"];
export type FormSuggestionDestination = Schemas["FormSuggestionDestinationResponse"];
export type FormSuggestionQuestion = Schemas["FormSuggestionQuestionResponse"];
export type FormSuggestionRevision = Schemas["FormSuggestionRevisionResponse"];
export type FormSuggestionsUpdate = Schemas["FormSuggestionsHttpRequest"];
export type FormRuleProposalRequest = Schemas["FormRuleProposalHttpRequest"];
type FormSuggestionsSaved = Schemas["FormSuggestionsUpdatedResponse"];
type FormRuleProposal = Schemas["FormRuleProposalResponse"];
type RevisionList = Schemas["PagedResultOfFormSuggestionRevisionResponse"];
type RevisionQuery = NonNullable<paths["/api/organization/forms/{id}/suggestions/revisions"]["get"]["parameters"]["query"]>;
type DestinationQuestions = paths["/api/organization/forms/{id}/suggestions/options/forms/{destinationId}/questions"]["get"]["responses"][200]["content"]["application/json"];

const suggestionsPath = (formId: string) => `${organizationFormPath(formId)}/suggestions`;

export const formSuggestionsQueryKey = (formId: string) => [...formsQueryRoot, "suggestions", formId] as const;
export const formSuggestionRevisionsKey = (formId: string, query: RevisionQuery) => [...formSuggestionsQueryKey(formId), "revisions", query] as const;
export const formSuggestionRevisionKey = (formId: string, revision: number) => [...formSuggestionsQueryKey(formId), "revision", revision] as const;
export const formSuggestionDestinationQuestionsKey = (formId: string, destinationId: string) =>
  [...formSuggestionsQueryKey(formId), "destination", destinationId, "questions"] as const;

export function fetchFormSuggestions(formId: string, signal?: AbortSignal): Promise<FormSuggestions> {
  return api.get(suggestionsPath(formId), { signal });
}

export function updateFormSuggestions(formId: string, request: FormSuggestionsUpdate, signal?: AbortSignal): Promise<FormSuggestionsSaved> {
  return api.put(suggestionsPath(formId), request, { signal });
}

export function fetchSuggestionRevisions(formId: string, query: RevisionQuery, signal?: AbortSignal): Promise<RevisionList> {
  return api.get(`${suggestionsPath(formId)}/revisions${toSearch(query, true)}`, { signal });
}

export function fetchSuggestionRevision(formId: string, revision: number, signal?: AbortSignal): Promise<FormSuggestions> {
  return api.get(`${suggestionsPath(formId)}/revisions/${revision}`, { signal });
}

export function formSuggestionDestinationOptions(formId: string): ResourceOptions<FormSuggestionDestination> {
  return {
    queryKeyRoot: [...formSuggestionsQueryKey(formId), "options", "forms"],
    id: (option) => option.id,
    queryFn: ({ page, pageSize, search }, signal) =>
      api.get(`${suggestionsPath(formId)}/options/forms${toSearch({ page, pageSize, search }, true)}`, { signal }),
  };
}

export function formSuggestionQuestionOptions(formId: string, fieldId: string): ResourceOptions<Schemas["FormRuleQuestionOptionResponse"]> {
  return {
    queryKeyRoot: [...formSuggestionsQueryKey(formId), "options", "questions", fieldId],
    id: (option) => option.id,
    queryFn: ({ page, pageSize, search }, signal) =>
      api.get(`${suggestionsPath(formId)}/options/questions/${encodeURIComponent(fieldId)}/options${toSearch({ page, pageSize, search }, true)}`, { signal }),
  };
}

export async function fetchSuggestionDestinationQuestions(formId: string, destinationId: string, signal?: AbortSignal): Promise<FormSuggestionQuestion[]> {
  const result = await api.get<DestinationQuestions>(`${suggestionsPath(formId)}/options/forms/${encodeURIComponent(destinationId)}/questions`, { signal });
  return result.questions;
}

export function proposeFormRule(formId: string, request: FormRuleProposalRequest, signal?: AbortSignal): Promise<FormRuleProposal> {
  return api.post(`${organizationFormPath(formId)}/rules/proposals`, request, { signal });
}
