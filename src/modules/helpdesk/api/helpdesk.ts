/** Separa pedidos propios, de la organización y de Plataforma. Cada captura se vuelve a autorizar al abrirla. */
import { api, type UploadProgress } from "@/shared/api/httpClient";
import { usersQueryRoot, type ResourceOptions } from "@/shared/api/resourceOptions";
import { toSearch } from "@/shared/api/toSearch";
import type {
  OrganizationUserResponse, PagedResultOfOrganizationUserHttpResponse, PagedResultOfPlatformTenantResponse, PlatformTenantResponse,
} from "@/shared/api/types";
import type {
  CreateHelpdeskRequest, HelpdeskCaptureVariant, HelpdeskCreatedResponse, HelpdeskLimitsResponse, HelpdeskQuery,
  HelpdeskRequestDetailResponse, PlatformHelpdeskRequestDetailResponse, HelpdeskSettingsResponse, HelpdeskRequestPageResponse,
  PlatformHelpdeskPageResponse, PlatformHelpdeskQuery, UpdateHelpdeskSettingsHttpRequest,
} from "./types";

const organization = "/api/organization/helpdesk";
const platform = "/api/platform/helpdesk";
const settingsPath = `${platform}/settings`;

export const helpdeskQueryRoot = ["helpdesk", "organization"] as const;
export const platformHelpdeskQueryRoot = ["helpdesk", "platform"] as const;
export const helpdeskLimitsQueryKey = [...helpdeskQueryRoot, "limits"] as const;
export const helpdeskSettingsQueryKey = [...platformHelpdeskQueryRoot, "settings"] as const;

// OpenAPI publica estos largos en la parte multipart, fuera de los componentes que genera validation.ts.
export const requestTitleLimit = 120;
export const requestDescriptionLimit = 4000;

export function fetchHelpdeskLimits(signal?: AbortSignal) {
  return api.get<HelpdeskLimitsResponse>(`${organization}/limits`, { signal, cache: "no-store" });
}

export function fetchHelpdeskRequests(scope: "own" | "all", query: HelpdeskQuery, signal?: AbortSignal) {
  const { requestedByUserId, ...common } = query;
  const route = scope === "own" ? "own-requests" : "requests";
  const search = toSearch(scope === "own" ? common : { ...common, requestedByUserId }, true);
  return api.get<HelpdeskRequestPageResponse>(`${organization}/${route}${search}`, { signal, cache: "no-store" });
}

export function helpdeskUserOptions(scope: string): ResourceOptions<OrganizationUserResponse> {
  return {
    queryKeyRoot: [...usersQueryRoot, "helpdesk", scope],
    id: (user) => user.userId ?? user.memberId,
    queryFn: (query, signal) => api.get<PagedResultOfOrganizationUserHttpResponse>(
      `/api/users/paged${toSearch({ ...query, sort: "displayName" }, true)}`, { signal, cache: "no-store" }),
  };
}

export function createHelpdeskRequest(
  input: CreateHelpdeskRequest, key: string, signal?: AbortSignal, onUploadProgress?: UploadProgress,
) {
  const form = new FormData();
  for (const field of ["type", "title", "description", "visibility", "screen", "screenPath", "lastTraceId", "videoGrantId"] as const) {
    const value = input[field];
    if (value != null) form.append(field, value);
  }
  for (const file of input.files ?? []) form.append("files[]", file);
  return api.postForm<HelpdeskCreatedResponse>(`${organization}/requests`, form, {
    headers: { "Idempotency-Key": key }, signal, onUploadProgress, cache: "no-store",
  });
}

/** useFileUpload ya compara cada captura por identidad y en orden. */
export function sameHelpdeskOperation(a: CreateHelpdeskRequest, b: CreateHelpdeskRequest) {
  return a.type === b.type && a.title === b.title && a.description === b.description && a.visibility === b.visibility
    && a.screen === b.screen && a.screenPath === b.screenPath && a.lastTraceId === b.lastTraceId
    && a.videoGrantId === b.videoGrantId;
}

export function platformHelpdeskOrganizations(scope: string): ResourceOptions<PlatformTenantResponse> {
  return {
    queryKeyRoot: ["platform-tenants", "helpdesk", scope],
    id: (organization) => organization.id,
    queryFn: (query, signal) => api.get<PagedResultOfPlatformTenantResponse>(
      `/api/platform/tenants/paged${toSearch(query, true)}`, { signal, cache: "no-store" }),
  };
}

export function fetchPlatformHelpdeskRequests(query: PlatformHelpdeskQuery, signal?: AbortSignal) {
  return api.get<PlatformHelpdeskPageResponse>(`${platform}/requests${toSearch(query, true)}`, { signal, cache: "no-store" });
}

type Access = "organization" | "platform";
export const requestPath = (access: Access, id: string) =>
  `${access === "platform" ? platform : organization}/requests/${encodeURIComponent(id)}`;

export function fetchHelpdeskRequest(access: Access, id: string, signal?: AbortSignal) {
  return api.get<HelpdeskRequestDetailResponse | PlatformHelpdeskRequestDetailResponse>(requestPath(access, id), { signal, cache: "no-store" });
}

export function fetchHelpdeskCapture(
  access: Access, id: string, fileId: string, signal?: AbortSignal, variant?: HelpdeskCaptureVariant,
) {
  const path = `${requestPath(access, id)}/captures/${encodeURIComponent(fileId)}`;
  return api.response(`${path}${toSearch({ variant }, true)}`, {
    method: "GET", signal, cache: "no-store", headers: { Accept: "image/jpeg, image/png" },
  });
}

export function fetchHelpdeskSettings(signal?: AbortSignal) {
  return api.get<HelpdeskSettingsResponse>(settingsPath, { signal, cache: "no-store" });
}

export function updateHelpdeskSettings(body: UpdateHelpdeskSettingsHttpRequest, signal?: AbortSignal) {
  return api.put<HelpdeskSettingsResponse>(settingsPath, body, { signal, cache: "no-store" });
}
