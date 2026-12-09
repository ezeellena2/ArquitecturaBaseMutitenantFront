import { api } from "@/shared/api/httpClient";
import type { VersionResponse } from "@/shared/api/types";
import { formsQueryRoot } from "./catalogs";
import type {
  FormOrganizationSettingsResponse,
  FormPlatformSettingsResponse,
  UpdateFormSettingsRequest,
} from "./types";

const organizationPath = "/api/organization/forms/settings";
const platformPath = "/api/platform/forms/settings";
export const organizationFormSettingsKey = [...formsQueryRoot, "settings", "organization"] as const;
export const platformFormSettingsKey = [...formsQueryRoot, "settings", "platform"] as const;

export const fetchOrganizationFormSettings = (signal?: AbortSignal) =>
  api.get<FormOrganizationSettingsResponse>(organizationPath, { signal });
export const updateOrganizationFormSettings = (request: UpdateFormSettingsRequest) =>
  api.put<VersionResponse>(organizationPath, request);

export const fetchPlatformFormSettings = (signal?: AbortSignal) =>
  api.get<FormPlatformSettingsResponse>(platformPath, { signal });
export const updatePlatformFormSettings = (request: UpdateFormSettingsRequest) =>
  api.put<VersionResponse>(platformPath, request);
