/** El contrato de Soporte sale de OpenAPI. En el navegador cada parte binaria del alta es un archivo. */
import type { components, paths } from "@/shared/api/generated/schema";

type Schemas = components["schemas"];
type Requests = paths["/api/organization/helpdesk/requests"];
type Multipart = Requests["post"]["requestBody"]["content"]["multipart/form-data"];

export type HelpdeskQuery = NonNullable<Requests["get"]["parameters"]["query"]>;
export type PlatformHelpdeskQuery = NonNullable<paths["/api/platform/helpdesk/requests"]["get"]["parameters"]["query"]>;
export type HelpdeskCaptureVariant = NonNullable<Schemas["StoredFileVariant"]>;
export type CreateHelpdeskRequest = Omit<Multipart, "files[]"> & { files?: readonly File[] };
export type HelpdeskCaptureResponse = Schemas["HelpdeskCaptureResponse"];
export type HelpdeskCreatedResponse = Schemas["HelpdeskCreatedResponse"];
export type HelpdeskDeliveryState = Schemas["HelpdeskDeliveryState"];
export type HelpdeskLimitsResponse = Schemas["HelpdeskLimitsResponse"];
export type VideoGrantResponse = Schemas["HelpdeskVideoGrantResponse"];
export type VideoReservation = Schemas["HelpdeskVideoHttpRequest"];
export type HelpdeskRequestCapabilities = Schemas["HelpdeskRequestCapabilities"];
export type HelpdeskRequestDetailResponse = Schemas["HelpdeskRequestDetailResponse"];
export type HelpdeskRequestListItemResponse = Schemas["HelpdeskRequestListItemResponse"];
export type HelpdeskRequestOrigin = Schemas["HelpdeskRequestOrigin"];
export type HelpdeskRequestStatus = Schemas["HelpdeskRequestStatus"];
export type HelpdeskRequestType = Schemas["HelpdeskRequestType"];
export type HelpdeskFailureSummary = Schemas["HelpdeskFailureSummary"];
export type PlatformIncidentsQuery = NonNullable<paths["/api/platform/helpdesk/incidents"]["get"]["parameters"]["query"]>;
export type PlatformHelpdeskIncidentsResponse = Schemas["PlatformHelpdeskIncidentsResponse"];
export type PlatformHelpdeskIncidentDetailResponse = Schemas["PlatformHelpdeskIncidentDetailResponse"];
export type HelpdeskSettingsResponse = Schemas["HelpdeskSettingsResponse"];
export type HelpdeskStatusFilter = Schemas["HelpdeskStatusFilter"];
export type HelpdeskVisibility = Schemas["HelpdeskVisibility"];
export type HelpdeskRequestPageResponse = Schemas["HelpdeskRequestPageResponse"];
export type PlatformHelpdeskRequestsResponse = Schemas["PlatformHelpdeskRequestsResponse"];
export type PlatformHelpdeskPageResponse = Schemas["PlatformHelpdeskPageResponse"];
export type PlatformHelpdeskRequestDetailResponse = Schemas["PlatformHelpdeskRequestDetailResponse"];
export type PlatformHelpdeskRequestResponse = Schemas["PlatformHelpdeskRequestResponse"];
export type UpdateHelpdeskSettingsHttpRequest = Schemas["UpdateHelpdeskSettingsHttpRequest"];
