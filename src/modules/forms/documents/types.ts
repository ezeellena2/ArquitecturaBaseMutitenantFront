import type { components, paths } from "@/shared/api/generated/schema";

type Schemas = components["schemas"];

export type DocumentSenderOption = Schemas["FormDocumentSenderOptionResponse"];
export type DocumentSenderPage = Schemas["PagedResultOfFormDocumentSenderOptionResponse"];
export type FormDocumentFilters = Schemas["FormDocumentFiltersHttpRequest"];
export type FormDocumentRow = Schemas["FormDocumentRowResponse"];
export type FormDocumentPage = Schemas["PagedResultOfFormDocumentRowResponse"];
export type FormDocumentFacets = Schemas["FormDocumentFacetsResponse"];
export type FormDocumentDetail = Schemas["FormDocumentDetailResponse"];
export type FormDocumentField = Schemas["FormDocumentFieldResponse"];
export type FormDocumentState = Schemas["FormDocumentState"];
export type FormDocumentRecord = Schemas["FormDocumentRecordResponse"];
export type FormDocumentRecorded = Schemas["FormDocumentRecordedResponse"];
export type SaveFormDocument = Schemas["SaveFormDocumentHttpRequest"];
export type ReadFormDocument = Schemas["ReadFormDocumentHttpRequest"];
export type FormDocumentVersion = Schemas["ChangeFormDocumentHttpRequest"];
export type FormDocumentProposal = Schemas["FormDocumentBuildProposalResponse"];
export type CreateFormDocumentDraft = Schemas["CreateFormDocumentDraftHttpRequest"];

export type FormReading = Schemas["FormReadingResponse"];
export type FormReadingField = Schemas["FormReadingFieldResponse"];
export type FormReadingInput = Schemas["FormReadingHttpInput"];
export type FormReadingFieldInput = Schemas["FormReadingFieldHttpInput"];
export type FormReadingValidation = Schemas["FormFixedValidation"];
export type FormReadingStats = Schemas["FormReadingStatsResponse"];
export type FormReadingExample = Schemas["FormReadingExampleResponse"];
export type FormReadingExamples = Schemas["PagedResultOfFormReadingExampleResponse"];

export type CreateFromAssistant = Schemas["CreateFormFromAssistantHttpRequest"];

export type FormDocumentRecordInput =
  paths["/api/organization/forms/documents/{id}/record"]["post"]["requestBody"]["content"]["application/json"];
