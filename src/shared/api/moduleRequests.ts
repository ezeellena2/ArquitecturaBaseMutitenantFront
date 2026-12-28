// La bandeja y Para resolver leen los mismos pedidos de módulos en Plataforma.
import { platformInbox } from "./platformInbox";
import type { ModuleRequestFilterCounts, ModuleRequestState, PagedRequest, PagedResultOfPlatformModuleRequestResponse } from "./types";

export const platformModulesPath = "/api/platform/modules";
export const platformModulesQueryRoot = ["platform-modules"] as const;
export interface ModuleRequestsQuery extends PagedRequest { key?: string; status?: ModuleRequestState }
export const moduleRequestsQueryRoot = [...platformModulesQueryRoot, "requests"] as const;
export const moduleInbox = platformInbox<ModuleRequestsQuery, PagedResultOfPlatformModuleRequestResponse, ModuleRequestFilterCounts>(
  `${platformModulesPath}/requests`, moduleRequestsQueryRoot,
);
