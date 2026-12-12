import { api } from "@/shared/api/httpClient";
import type { ResourceOptions } from "@/shared/api/resourceOptions";
import { toSearch } from "@/shared/api/toSearch";
import type { ApiPaths, ApiSchemas, VersionResponse } from "@/shared/api/types";

type ListPaths = "/api/platform/forms/templates" | "/api/platform/forms/template-categories" | "/api/platform/forms/templates/{id}/versions";
type Query<T extends ListPaths> = NonNullable<ApiPaths[T]["get"]["parameters"]["query"]>;

export type PlatformTemplatesQuery = Query<"/api/platform/forms/templates">;
export type PlatformTemplateCategoriesQuery = Query<"/api/platform/forms/template-categories">;
export type TemplateVersionsQuery = Query<"/api/platform/forms/templates/{id}/versions">;
export type TemplateCountsQuery = Pick<PlatformTemplatesQuery, "CategoryId" | "search">;
export type PlatformTemplate = ApiSchemas["FormTemplateDetailResponse"];
export type PlatformTemplateRow = ApiSchemas["FormTemplateListItemResponse"];
export type PlatformTemplateCategory = ApiSchemas["PlatformFormTemplateCategoryResponse"];
export type FormTemplateDraft = ApiSchemas["FormTemplateDraft"];
export type FormTemplateQuestion = ApiSchemas["FormTemplateQuestion"];
export type FormTemplateCatalog = ApiSchemas["FormTemplateCatalog"];
export type FormTemplatePdfDesign = ApiSchemas["FormTemplatePdfDesign"];
export type TemplateState = ApiSchemas["FormTemplateState"];

const base = "/api/platform/forms";
const templates = base + "/templates";
const categories = base + "/template-categories";
const templatePath = (id: string) => templates + "/" + encodeURIComponent(id);
const categoryPath = (id: string) => categories + "/" + encodeURIComponent(id);
const idempotencyHeaders = (key: string) => ({ "Idempotency-Key": key });

export const platformTemplatesQueryRoot = ["platform", "form-templates"] as const;
export const platformTemplatesQueryKey = (query: PlatformTemplatesQuery) => [...platformTemplatesQueryRoot, "list", query] as const;
export const platformTemplateCountsQueryKey = (query: TemplateCountsQuery) => [...platformTemplatesQueryRoot, "counts", query] as const;
export const platformTemplateQueryKey = (id: string) => [...platformTemplatesQueryRoot, "detail", id] as const;
export const platformTemplateVersionsQueryKey = (id: string) => [...platformTemplateQueryKey(id), "versions"] as const;
export const platformTemplateCategoriesQueryRoot = [...platformTemplatesQueryRoot, "categories"] as const;
export const platformTemplateCategoriesQueryKey = (query: PlatformTemplateCategoriesQuery) => [...platformTemplateCategoriesQueryRoot, query] as const;

export function fetchPlatformTemplates(query: PlatformTemplatesQuery, signal?: AbortSignal) {
  return api.get<ApiSchemas["PagedResultOfFormTemplateListItemResponse"]>(templates + toSearch(query, true), { signal });
}
export function fetchPlatformTemplateCounts(query: TemplateCountsQuery, signal?: AbortSignal) {
  return api.get<ApiSchemas["FormTemplateFilterCountsResponse"]>(templates + "/filter-counts" + toSearch(query, true), { signal });
}
export function fetchPlatformTemplate(id: string, signal?: AbortSignal) {
  return api.get<PlatformTemplate>(templatePath(id), { signal });
}
export function fetchPlatformTemplateVersions(id: string, query: TemplateVersionsQuery, signal?: AbortSignal) {
  return api.get<ApiSchemas["CursorResultOfFormTemplateVersionResponse"]>(templatePath(id) + "/versions" + toSearch(query, true), { signal });
}
export function createPlatformTemplate(body: ApiSchemas["CreateFormTemplateHttpRequest"], key: string) {
  return api.post<PlatformTemplate>(templates, body, { headers: idempotencyHeaders(key) });
}
export function savePlatformTemplateDraft(id: string, body: ApiSchemas["SaveFormTemplateDraftHttpRequest"]) {
  return api.put<VersionResponse>(templatePath(id) + "/draft", body);
}
export function checkTemplatePublication(id: string, signal?: AbortSignal) {
  return api.post<ApiSchemas["FormTemplatePublicationCheckResponse"]>(templatePath(id) + "/publication-checks", undefined, { signal });
}
export function publishPlatformTemplate(id: string, body: ApiSchemas["PublishFormTemplateHttpRequest"]) {
  return api.post<ApiSchemas["FormTemplatePublishResponse"]>(templatePath(id) + "/publish", body);
}
export function retirePlatformTemplate(id: string, body: ApiSchemas["RetireFormTemplateHttpRequest"]) {
  return api.post<VersionResponse>(templatePath(id) + "/retire", body);
}
export function fetchPlatformTemplateCategories(query: PlatformTemplateCategoriesQuery, signal?: AbortSignal) {
  return api.get<ApiSchemas["PagedResultOfPlatformFormTemplateCategoryResponse"]>(categories + toSearch(query, true), { signal });
}
export const platformTemplateCategoryOptions: ResourceOptions<PlatformTemplateCategory> = {
  queryKeyRoot: [...platformTemplateCategoriesQueryRoot, "options"],
  id: (item) => item.id,
  queryFn: ({ page, pageSize, search }, signal) => fetchPlatformTemplateCategories({ page, pageSize, search: search ?? undefined }, signal),
};
export function createPlatformTemplateCategory(body: ApiSchemas["CreateFormTemplateCategoryHttpRequest"], key: string) {
  return api.post<PlatformTemplateCategory>(categories, body, { headers: idempotencyHeaders(key) });
}
export function updatePlatformTemplateCategory(id: string, body: ApiSchemas["UpdateFormTemplateCategoryHttpRequest"]) {
  return api.put<VersionResponse>(categoryPath(id), body);
}
export function movePlatformTemplateCategory(id: string, body: ApiSchemas["MoveFormTemplateCategoryHttpRequest"]) {
  return api.post<VersionResponse>(categoryPath(id) + "/move", body);
}
export function deletePlatformTemplateCategory(id: string, body: ApiSchemas["DeleteFormTemplateCategoryHttpRequest"]) {
  return api.delete<void>(categoryPath(id), { body: JSON.stringify(body) });
}
