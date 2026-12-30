import type { components, paths } from "./generated/schema";

export type ApiPaths = paths;
export type ApiSchemas = components["schemas"];
export type ReferenceDataResponse = ApiSchemas["ReferenceDataHttpResponse"];
export type ApiProblemDetails = ApiSchemas["ProblemDetails"];
export type OrganizationSummary = ApiSchemas["OrganizationSummary"];
export type MeResponse = ApiSchemas["MeResponse"];
export type UpdateMeRequest = ApiSchemas["UpdateMeHttpRequest"];
/** Lo que responde un guardado con versión: la versión que quedó, la base del próximo guardado (concurrencia.md). */
export type VersionResponse = ApiSchemas["VersionResponse"];
export type LoginMethodsResponse = ApiSchemas["LoginMethodsResponse"];
/**
 * Contrato neutral de la propuesta de una acción del asistente (ADR 0068): mientras el módulo `Assistant` esté
 * instalado usa el tipo exacto generado en `schema.d.ts` (`proposalTypes.test.ts` comprueba la paridad); al retirarlo
 * y regenerar contratos, conserva el puerto neutral sin romper las pantallas del núcleo.
 */
type AssistantProposalSchemaOr<Name extends string, Neutral> = Name extends keyof ApiSchemas ? ApiSchemas[Name] : Neutral;

export interface NeutralAssistantProposalContracts {
  readonly AssistantProposalValueResponse: {
    field: string;
    value: unknown;
    label?: null | string;
    doubt?: null | string;
    fieldName?: null | string;
    before?: null | string;
  };
  readonly AssistantProposalResponse: {
    id: string;
    conversationId: string;
    kind: "action";
    action: string;
    version: number;
    state: "new" | "replaced" | "applied" | "unconfirmed" | "unavailable";
    unavailableReason?: null | "permission" | "module" | "version" | "target" | "subject";
    values: NeutralAssistantProposalContracts["AssistantProposalValueResponse"][];
    target?: null | {
      id: string;
      label: string;
      version: number;
      detail?: null | string;
    };
    baseVersion?: null | number;
    appliedLocation?: null | string;
    title?: null | string;
    button?: null | string;
    effect?: null | string;
    confirmIn?: null | string;
    expiresAtUtc?: null | string;
  };
  readonly AssistantProposalAttemptResponse: {
    idempotencyKey: string;
  };
  readonly AssistantProposalAppliedHttpRequest: {
    version?: null | number;
  };
}

/** La propuesta de una acción del asistente (ADR 0068): la leen las pantallas de las áreas por `shared/assistant-actions`. */
export type AssistantProposalResponse = AssistantProposalSchemaOr<
  "AssistantProposalResponse",
  NeutralAssistantProposalContracts["AssistantProposalResponse"]
>;
export type AssistantProposalValueResponse = AssistantProposalSchemaOr<
  "AssistantProposalValueResponse",
  NeutralAssistantProposalContracts["AssistantProposalValueResponse"]
>;
export type AssistantProposalAttemptResponse = AssistantProposalSchemaOr<
  "AssistantProposalAttemptResponse",
  NeutralAssistantProposalContracts["AssistantProposalAttemptResponse"]
>;
export type AssistantProposalAppliedRequest = AssistantProposalSchemaOr<
  "AssistantProposalAppliedHttpRequest",
  NeutralAssistantProposalContracts["AssistantProposalAppliedHttpRequest"]
>;
export type LoginChannelAvailability = ApiSchemas["LoginChannelAvailability"];
export type PhoneInputRequest = ApiSchemas["PhoneInputHttpRequest"];
export type PhoneDraft = Required<{ [Key in keyof PhoneInputRequest]: NonNullable<PhoneInputRequest[Key]> }>;
export type LoginDestination = { type: "email"; email: string } | { type: "phone"; phone: PhoneDraft };
export type LoginDestinationRequest = { email: string; phone?: never; channel?: "email" }
  | { phone: PhoneDraft; email?: never; channel: "whatsapp" };
export type RequestLoginCodeRequest = ApiSchemas["RequestLoginCodeHttpRequest"];
export type GoogleSignupAntiforgeryResponse = ApiSchemas["GoogleSignupAntiforgeryHttpResponse"];
export type RequestLoginCodeResponse = ApiSchemas["RequestLoginCodeResponse"];
export type PlatformFactorChallengeResponse = ApiSchemas["PlatformFactorChallengeResponse"];
export type VerifyPlatformFactorRequest = ApiSchemas["VerifyPlatformFactorHttpRequest"];
export type VerifyPlatformFactorResponse = ApiSchemas["VerifyPlatformFactorResponse"];
export type CompletePlatformFactorResponse = ApiSchemas["CompletePlatformFactorResponse"];
export type TwoFactorMethod = ApiSchemas["TwoFactorMethod"];
export type RequestRecoveryCodeRequest = ApiSchemas["RequestRecoveryCodeHttpRequest"];
export type PreviewAccountRecoveryRequest = ApiSchemas["PreviewAccountRecoveryHttpRequest"];
export type VerifyRecoveryCodeRequest = ApiSchemas["VerifyRecoveryCodeHttpRequest"];
export type SubmitAccountRecoveryRequest = ApiSchemas["SubmitAccountRecoveryHttpRequest"];
export type VerifyLoginCodeRequest = ApiSchemas["VerifyLoginCodeHttpRequest"];
export type VerifyLoginCodeResponse = ApiSchemas["VerifyLoginCodeResponse"];
export type SignupRequest = ApiSchemas["SignupHttpRequest"];
export type SignupResponse = ApiSchemas["RequestLoginCodeResponse"];
export type VerifySignupRequest = ApiSchemas["VerifySignupHttpRequest"];
export type BusinessSignupRequest = ApiSchemas["BusinessSignupHttpRequest"];
export type BusinessSignupTaxId = ApiSchemas["BusinessSignupTaxIdHttpRequest"];
export type BusinessSignupResponse = ApiSchemas["BusinessSignupResponse"];
export type TenantSlugAvailabilityResponse = ApiSchemas["TenantSlugAvailabilityResponse"];
export type TenantSlugAvailability = ApiSchemas["TenantSlugAvailability"];
export type LegalDocumentResponse = ApiSchemas["LegalDocumentRow"];
export type LegalDocumentKind = ApiSchemas["LegalDocumentKind"];
export type PlatformLegalDocumentGroupResponse = ApiSchemas["PlatformLegalDocumentGroupResponse"];
export type PublishLegalDocumentRequest = ApiSchemas["PublishLegalDocumentHttpRequest"];
export type PublishedLegalDocumentResponse = ApiSchemas["PublishedLegalDocumentResponse"];
export type AccountLoginMethodsResponse = ApiSchemas["AccountLoginMethodsResponse"];
export type AccountLoginMethod = ApiSchemas["AccountLoginMethodResponse"];
export type AddLoginMethodRequest = ApiSchemas["AddLoginMethodHttpRequest"];
/** Alias compatible del flujo de correo actual; el contrato permite el nuevo destino Phone. */
export type AddLoginEmailRequest = AddLoginMethodRequest;
export type LoginMethodCodeResponse = ApiSchemas["LoginMethodCodeResponse"];
export type VerifyLoginMethodRequest = ApiSchemas["VerifyLoginMethodHttpRequest"];
export type GoogleChallengeResponse = ApiSchemas["GoogleChallengeResponse"];
export type AcceptLegalRequest = ApiSchemas["AcceptLegalHttpRequest"];
export type PendingLegalDocument = ApiSchemas["PendingLegalDocumentResponse"];
export type RequestAccountDeletionRequest = ApiSchemas["RequestAccountDeletionHttpRequest"];
export type AccountDeletionResponse = ApiSchemas["AccountDeletionResponse"];
export type RequestDataExportRequest = ApiSchemas["RequestDataExportHttpRequest"];
export type DataExportResponse = ApiSchemas["DataExportResponse"];
export type CancelAccountDeletionRequest = ApiSchemas["CancelAccountDeletionHttpRequest"];
export type CancelAccountDeletionResponse = ApiSchemas["CancelAccountDeletionHttpResponse"];
export type PendingDeletionState = ApiSchemas["PendingDeletionState"];
export type PagedRequest = ApiSchemas["PagedRequest"];
export type DirectoryEntryRow = ApiSchemas["DirectoryEntryRow"];
export type RoleResponse = ApiSchemas["RoleResponse"];
export type RoleFilterCountsResponse = ApiSchemas["RoleFilterCountsResponse"];
export type PermissionGroupResponse = ApiSchemas["PermissionGroupResponse"];
export type PermissionItem = ApiSchemas["PermissionItem"];
export type RoleScope = ApiSchemas["RoleScope"];
export type RoleScopeFilter = ApiSchemas["RoleScopeFilter"];
export type CreateRoleRequest = ApiSchemas["CreateRoleHttpRequest"];
export type UpdateRoleRequest = ApiSchemas["UpdateRoleHttpRequest"];
export type PreviewInvitationRequest = ApiSchemas["PreviewInvitationHttpRequest"];
export type InvitationPreviewResponse = ApiSchemas["InvitationPreviewResponse"];
export type InvitationPreviewState = ApiSchemas["InvitationPreviewState"];
export type AcceptInvitationRequest = ApiSchemas["AcceptInvitationHttpRequest"];
export type AcceptInvitationResponse = ApiSchemas["AcceptInvitationResponse"];
export type InvitationAntiforgeryResponse = ApiSchemas["GoogleSignupAntiforgeryHttpResponse"];
export type OrganizationUserResponse = ApiSchemas["OrganizationUserHttpResponse"];
export type OrganizationUserState = ApiSchemas["OrganizationUserState"];
export type OrganizationUserFilterCountsResponse = ApiSchemas["OrganizationUserFilterCountsResponse"];
export type InviteOrganizationUserRequest = ApiSchemas["InviteOrganizationUserHttpRequest"];
export type HomeResponse = ApiSchemas["HomeResponse"];
export type HomeOrganizationSummary = ApiSchemas["HomeOrganizationSummary"];
export type HomeCompanyCard = ApiSchemas["HomeCompanyCard"];
export type PendingItem = ApiSchemas["PendingItem"];
export type PendingGroup = ApiSchemas["PendingGroup"];
/** La campana (K1 de la base de la 12): los avisos de quien mira, en los tres accesos. */
export type NotificationItem = ApiSchemas["NotificationItem"];
export type NotificationListResponse = ApiSchemas["NotificationListResponse"];
export type OrganizationInvitationIssuedResponse = ApiSchemas["OrganizationInvitationIssuedResponse"];
/** La entrega de una invitación pendiente (0066 §4), en Usuarios, los miembros de una empresa y las cuentas de Plataforma. */
export type InvitationDeliveryStatus = NonNullable<ApiSchemas["InvitationDeliveryStatus"]>;
export type UpdateOrganizationUserRequest = ApiSchemas["UpdateOrganizationUserHttpRequest"];
export type ChangeOrganizationUserStatusRequest = ApiSchemas["ChangeOrganizationUserStatusHttpRequest"];
export type CompanyResponse = ApiSchemas["CompanyResponse"];
export type CompanyFilterCountsResponse = ApiSchemas["CompanyFilterCountsResponse"];
export type CompanyStatus = ApiSchemas["CompanyStatus"];
export type CreateCompanyRequest = ApiSchemas["CreateCompanyHttpRequest"];
export type UpdateCompanyRequest = ApiSchemas["UpdateCompanyHttpRequest"];
export type ChangeCompanyStatusRequest = ApiSchemas["ChangeCompanyStatusHttpRequest"];
export type CompanyMemberResponse = ApiSchemas["CompanyMemberHttpResponse"];
export type CompanyCandidateResponse = ApiSchemas["CompanyCandidateResponse"];
export type CompanyMemberFilterCountsResponse = ApiSchemas["CompanyMemberFilterCountsResponse"];
export type CompanyMemberState = ApiSchemas["CompanyMemberState"];
export type CompanyMembershipStatus = ApiSchemas["CompanyMembershipStatus"];
export type AddCompanyMemberRequest = ApiSchemas["AddCompanyMemberHttpRequest"];
export type UpdateCompanyMemberRolesRequest = ApiSchemas["UpdateCompanyMemberRolesHttpRequest"];
export type ChangeCompanyMemberStatusRequest = ApiSchemas["ChangeCompanyMemberStatusHttpRequest"];
export type OrganizationSettingsResponse = ApiSchemas["OrganizationSettingsResponse"];
export type UpdateOrganizationSettingsRequest = ApiSchemas["UpdateOrganizationSettingsHttpRequest"];
export type OrganizationBrandColorsResponse = ApiSchemas["OrganizationBrandColorsResponse"];
export type BrandAdjustmentResponse = ApiSchemas["BrandAdjustmentResponse"];
export type OrganizationBrandRevisionResponse = ApiSchemas["OrganizationBrandRevisionResponse"];
export type OrganizationBrandResponse = ApiSchemas["OrganizationBrandResponse"];
export type OrganizationBrandSummary = ApiSchemas["OrganizationBrandSummary"];
export type UpdateOrganizationBrandRequest = ApiSchemas["UpdateOrganizationBrandHttpRequest"];
export type UpdateOrganizationBrandResponse = ApiSchemas["UpdateOrganizationBrandResponse"];
export type OrganizationDomainResponse = ApiSchemas["OrganizationDomainResponse"];
export type OrganizationDomainPageResponse = ApiSchemas["PagedResultOfOrganizationDomainResponse"];
export type TenantDomainStatus = ApiSchemas["TenantDomainStatus"];
export type RegisterOrganizationDomainRequest = ApiSchemas["RegisterOrganizationDomainHttpRequest"];
export type PublicPageResponse = ApiSchemas["PublicPageHttpResponse"];
/** Proyección publicada: sin ids, versión ni estado de moderación. */
export type PublicSiteResponse = ApiSchemas["PublicSiteHttpResponse"];
export type UpdatePublicPageRequest = ApiSchemas["UpdatePublicPageHttpRequest"];
export type SetPublicPagePublicationRequest = ApiSchemas["SetPublicPagePublicationHttpRequest"];
export type OrganizationAuditEntryResponse = ApiSchemas["OrganizationAuditEntryResponse"];
export type OrganizationAuditActorResponse = ApiSchemas["OrganizationAuditActorResponse"];
export type PagedResultOfOrganizationAuditActorResponse = ApiSchemas["PagedResultOfOrganizationAuditActorResponse"];
export type OrganizationAuditChangeResponse = ApiSchemas["OrganizationAuditChangeResponse"];
export type OrganizationAuditCursorResponse = ApiSchemas["CursorResultOfOrganizationAuditEntryResponse"];
export type PlatformTenantResponse = ApiSchemas["PlatformTenantResponse"];
export type PlatformTenantDetailResponse = ApiSchemas["PlatformTenantDetailResponse"];
export type PlatformTenantOwnerResponse = ApiSchemas["PlatformTenantOwnerResponse"];
export type PlatformTenantHistoryResponse = ApiSchemas["PlatformTenantHistoryResponse"];
export type PlatformTenantHistoryCursorResponse = ApiSchemas["CursorResultOfPlatformTenantHistoryResponse"];
export type PlatformTenantFilterCounts = ApiSchemas["PlatformTenantFilterCounts"];
export type TenantStatus = ApiSchemas["TenantStatus"];
export type TenantRegistrationSource = ApiSchemas["TenantRegistrationSource"];
export type CreatePlatformTenantRequest = ApiSchemas["CreatePlatformTenantHttpRequest"];
export type CreatedPlatformTenantResponse = ApiSchemas["CreatedPlatformTenantResponse"];
export type PlatformTenantStateRequest = ApiSchemas["PlatformTenantStateHttpRequest"];
export type PlatformTenantRetryRequest = ApiSchemas["PlatformTenantRetryHttpRequest"];
export type OrganizationModuleResponse = ApiSchemas["OrganizationModuleResponse"];
export type ModuleRequestedResponse = ApiSchemas["ModuleRequestedResponse"];
export type ModuleRequestState = ApiSchemas["ModuleRequestState"];
export type PlatformModuleResponse = ApiSchemas["PlatformModuleResponse"];
export type PlatformModuleRequestResponse = ApiSchemas["PlatformModuleRequestResponse"];
export type PagedResultOfPlatformModuleRequestResponse = ApiSchemas["PagedResultOfPlatformModuleRequestResponse"];
export type ModuleRequestFilterCounts = ApiSchemas["ModuleRequestFilterCounts"];
export type UpdateModuleOfferRequest = ApiSchemas["UpdateModuleOfferHttpRequest"];
export type ApproveModuleRequest = ApiSchemas["ApproveModuleHttpRequest"];
export type RejectModuleRequest = ApiSchemas["RejectModuleHttpRequest"];
export type PlatformFeatureResponse = ApiSchemas["PlatformFeatureResponse"];
export type UpdatePlatformFeatureRequest = ApiSchemas["UpdatePlatformFeatureHttpRequest"];
export type TenantFeatureSource = ApiSchemas["TenantFeatureSource"];
export type PlatformPublicSiteResponse = ApiSchemas["PlatformPublicSiteResponse"];
export type PlatformAccountResponse = ApiSchemas["PlatformAccountResponse"];
export type PlatformAccountDetailResponse = ApiSchemas["PlatformAccountDetailResponse"];
export type PlatformAccountState = ApiSchemas["PlatformAccountState"];
export type PlatformAccountKind = ApiSchemas["PlatformAccountKind"];
export type PlatformAccountFilterCounts = ApiSchemas["PlatformAccountFilterCounts"];
export type PlatformAccountReasonRequest = ApiSchemas["PlatformAccountReasonHttpRequest"];
export type InvitePlatformOperatorRequest = ApiSchemas["InvitePlatformOperatorHttpRequest"];
export type PlatformOperatorInvitationResponse = ApiSchemas["PlatformOperatorInvitationResponse"];
export type ChangePlatformOperatorRequest = ApiSchemas["ChangePlatformOperatorHttpRequest"];
export type PlatformAccountActionRequest = ApiSchemas["PlatformAccountActionHttpRequest"];
export type PlatformAccountLoginMethodResponse = ApiSchemas["PlatformAccountLoginMethodResponse"];
export type PlatformAccountMembershipResponse = ApiSchemas["PlatformAccountMembershipResponse"];
export type PlatformAuditEventResponse = ApiSchemas["PlatformAuditEventResponse"];
export type PlatformAuditOrganizationResponse = ApiSchemas["PlatformAuditOrganizationResponse"];
export type PagedResultOfPlatformAuditOrganizationResponse = ApiSchemas["PagedResultOfPlatformAuditOrganizationResponse"];
export type PlatformAuditCursorResponse = ApiSchemas["PlatformAuditListResponse"];
export type WorkState = ApiSchemas["WorkState"];
export type JobScheduleKind = ApiSchemas["JobScheduleKind"];
export type JobRunReason = ApiSchemas["JobRunReason"];
export type JobRunOrigin = ApiSchemas["JobRunOrigin"];
export type JobScheduleResponse = ApiSchemas["JobScheduleResponse"];
export type JobFunctionResponse = ApiSchemas["JobFunctionResponse"];
export type JobExecutionResponse = ApiSchemas["JobExecutionResponse"];
export type ScheduledJobRunResponse = ApiSchemas["ScheduledJobRunResponse"];
export type ScheduledJobsResponse = ApiSchemas["ScheduledJobsResponse"];
export type ScheduledJobResponse = ApiSchemas["ScheduledJobResponse"];
export type ScheduledJobDetailResponse = ApiSchemas["ScheduledJobDetailResponse"];
export type StuckWorkResponse = ApiSchemas["StuckWorkResponse"];
export type WorkFunctionResponse = ApiSchemas["WorkFunctionResponse"];
export type WorkBreakdownResponse = ApiSchemas["WorkBreakdownResponse"];
export type WorkJobResponse = ApiSchemas["WorkJobResponse"];
export type TechnicalWorkResponse = ApiSchemas["TechnicalWorkResponse"];
export type WorkQueueResponse = ApiSchemas["WorkQueueResponse"];
export type WorkMessageResponse = ApiSchemas["WorkMessageResponse"];
export type ScheduledJobRunsCursorResponse = ApiSchemas["CursorResultOfScheduledJobRunResponse"];
export type AccountRecoveryStatus = ApiSchemas["AccountRecoveryStatus"];
export type PlatformRecoveryResponse = ApiSchemas["PlatformRecoveryResponse"];
export type PlatformRecoveryFilterCounts = ApiSchemas["PlatformRecoveryFilterCounts"];
export type PlatformSettingsResponse = ApiSchemas["PlatformSettingsResponse"];
export type UpdatePlatformSettingsRequest = ApiSchemas["UpdatePlatformSettingsHttpRequest"];
export type ConsumerSignupMode = ApiSchemas["ConsumerSignupMode"];
export type BusinessSignupMode = ApiSchemas["BusinessSignupMode"];

/** Contrato E8b T01: sobres de transporte SSE; data conserva el payload JSON de cada evento. */
export type ModuleCapabilityResponse = ApiSchemas["ModuleCapabilityResponse"];

export type PagedResultOfRoleResponse = ApiSchemas["PagedResultOfRoleResponse"];

export type PagedResultOfDirectoryEntryRow = ApiSchemas["PagedResultOfDirectoryEntryRow"];

export type PagedResultOfOrganizationUserHttpResponse = ApiSchemas["PagedResultOfOrganizationUserHttpResponse"];

export type PagedResultOfCompanyResponse = ApiSchemas["PagedResultOfCompanyResponse"];

export type PagedResultOfCompanyMemberHttpResponse = ApiSchemas["PagedResultOfCompanyMemberHttpResponse"];

export type PagedResultOfPlatformTenantResponse = ApiSchemas["PagedResultOfPlatformTenantResponse"];

export type PagedResultOfPlatformAccountResponse = ApiSchemas["PagedResultOfPlatformAccountResponse"];

export type PagedResultOfPlatformRecoveryResponse = ApiSchemas["PagedResultOfPlatformRecoveryResponse"];
