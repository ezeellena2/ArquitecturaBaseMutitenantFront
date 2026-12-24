import { api } from "@/shared/api/httpClient";
import type { ResourceOptions } from "@/shared/api/resourceOptions";
import { toSearch } from "@/shared/api/toSearch";
import type { ApiPaths, ApiSchemas } from "@/shared/api/types";
import { formsQueryRoot } from "./catalogs";
import type { FormDetailResponse } from "./types";

type OrganizationTemplatePaths = "/api/organization/forms/templates" | "/api/organization/forms/template-categories";
type ListQuery<T extends OrganizationTemplatePaths> = NonNullable<ApiPaths[T]["get"]["parameters"]["query"]>;

export type TemplateListQuery = ListQuery<"/api/organization/forms/templates">;
export type TemplateCategoryQuery = ListQuery<"/api/organization/forms/template-categories">;
export type FormLibraryItem = ApiSchemas["FormLibraryItemResponse"];
export type FormLibraryDetail = ApiSchemas["FormLibraryDetailResponse"];
export type FormLibraryCategory = ApiSchemas["FormLibraryCategoryResponse"];
export type FormTemplateRule = ApiSchemas["FormTemplateRule"];
export type TemplateUseProposal = ApiSchemas["FormTemplateUseProposalResponse"];
export type UseTemplateRequest = ApiSchemas["UseFormTemplateHttpRequest"];

const base = "/api/organization/forms";
const path = (id: string) => base + "/templates/" + encodeURIComponent(id);

export const templatesQueryRoot = [...formsQueryRoot, "templates"] as const;
export const templatesQueryKey = (query: TemplateListQuery) => [...templatesQueryRoot, "list", query] as const;
export const templateQueryKey = (id: string) => [...templatesQueryRoot, "detail", id] as const;
export const templateUseProposalQueryKey = (id: string) => [...templateQueryKey(id), "use-proposal"] as const;

export function fetchTemplates(query: TemplateListQuery, signal?: AbortSignal) {
  return api.get<ApiSchemas["PagedResultOfFormLibraryItemResponse"]>(base + "/templates" + toSearch(query, true), { signal });
}
export function fetchTemplateCategories(query: TemplateCategoryQuery, signal?: AbortSignal) {
  return api.get<ApiSchemas["PagedResultOfFormLibraryCategoryResponse"]>(base + "/template-categories" + toSearch(query, true), { signal });
}
/** Las categorías con alguna plantilla publicada, para el filtro: la misma llave que la biblioteca (`forms.manage`). */
export const templateCategoryOptions: ResourceOptions<FormLibraryCategory> = {
  queryKeyRoot: [...templatesQueryRoot, "categories"], id: (category) => category.id,
  queryFn: ({ page, pageSize, search }, signal) => fetchTemplateCategories({ page, pageSize, search: search ?? undefined }, signal),
};
export function fetchTemplate(id: string, signal?: AbortSignal) {
  return api.get<FormLibraryDetail>(path(id), { signal });
}
export function fetchTemplateUseProposal(id: string, signal?: AbortSignal) {
  return api.get<TemplateUseProposal>(path(id) + "/use-proposal", { signal });
}
export function useTemplate(id: string, body: UseTemplateRequest, key: string) {
  return api.post<FormDetailResponse>(path(id) + "/use", body, { headers: { "Idempotency-Key": key } });
}
