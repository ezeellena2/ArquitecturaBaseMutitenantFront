import { useListReturn } from "@/shared/hooks/useListReturn";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Suspense, useEffect, useRef, useState, type ComponentType } from "react";
import { useTranslation } from "react-i18next";
import { usePagedQuery } from "@/shared/hooks/usePagedQuery";
import { useParams } from "react-router";
import { Landmark, Power, RotateCw, Trash2 } from "lucide-react";
import { toastSuccess } from "@/shared/ui/sonner";
import { usePermissions } from "@/auth/usePermissions";
import { invalidateNotifications } from "@/layouts/notifications/api";
import { isNotFoundError, toastActionError } from "@/shared/api/errorMessage";
import type { PlatformTenantDetailResponse, TenantStatus } from "@/shared/api/types";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import { maskEmail } from "@/shared/format/personalData";
import { useFormat } from "@/shared/format/useFormat";
import { useBreadcrumbLeaf } from "@/shared/hooks/useBreadcrumbLeaf";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { InfoTip } from "@/shared/ui/InfoTip";
import { endWithPeriod } from "@/shared/format/phrase";
import { Button } from "@/shared/ui/button";
import { CheckIcon, CloseIcon } from "@/shared/ui/icons";
import { DateText } from "@/shared/ui/format/DateText";
import { StatusBadge } from "@/shared/ui/format/StatusBadge";
import { LoadErrorPage } from "@/shared/ui/LoadErrorPage";
import { NotFoundPage } from "@/shared/ui/NotFoundPage";
import { Page, SublineSeparator } from "@/shared/ui/Page";
import { FormSkeleton } from "@/shared/ui/FormSkeleton";
import { homeOf } from "@/tenancy/access";
import { useModuleHome, useModulePlatformOrganizationTabs } from "@/shared/modules/useModules";
import { fetchTenant, fetchTenantDomainsPage, tenantDomainsPageKey, fetchTenantFeatures, fetchTenantPublicPage, retryTenantProvisioning, tenantFeaturesQueryKey, tenantPublicPageQueryKey, tenantQueryKey, tenantsQueryRoot, type TenantAction } from "../api/tenants";
import { organizationOwners, tenantStatusTones } from "../columns";
import { useOrganizationStateProposal } from "../components/useOrganizationStateProposal";
import { OrganizationStateDialog, type OrganizationStateConfirmation } from "../components/OrganizationStateDialog";
import { OrganizationHistoryTab } from "../tabs/OrganizationHistoryTab";
import { OrganizationOwnersTab } from "../tabs/OrganizationOwnersTab";
import { OrganizationModulesTab, type OwnFeatureWrite } from "../tabs/OrganizationModulesTab";
import { OrganizationDomainTab, type OwnDomainWrite } from "../tabs/OrganizationDomainTab";
import { OrganizationPublicPageTab, type OwnPublicPageWrite } from "../tabs/OrganizationPublicPageTab";

interface OwnWrite { version: number; status: TenantStatus }
type Confirmation = OrganizationStateConfirmation<PlatformTenantDetailResponse>;

export function OrganizationPage() {
  const { id = "" } = useParams();
  return <OrganizationDetail key={id} id={id} />;
}

function OrganizationDetail({ id }: { id: string }) {
  const { t } = useTranslation(["platformTenants", "common"]);
  const { canPlatform } = usePermissions();
  const { phone } = useAppChrome();
  const moduleHome = useModuleHome("platform");
  const moduleTabs = useModulePlatformOrganizationTabs();
  const format = useFormat();
  const client = useQueryClient();
  const canManage = canPlatform("platform.tenants.manage");
  const organization = useQuery({ queryKey: tenantQueryKey(id), queryFn: () => fetchTenant(id), enabled: Boolean(id) && canPlatform("platform.tenants.read"), meta: { silent: true, blocksView: true } });
  useBreadcrumbLeaf(organization.data?.name);
  const [tab, setTab] = useState("history");
  const features = useQuery({ queryKey: tenantFeaturesQueryKey(id), queryFn: () => fetchTenantFeatures(id), enabled: Boolean(organization.data), meta: { silent: true } });
  // Estas lecturas registran la entrada al alcance privado: jamás se anticipan para contar pestañas.
  const { result: domains, pagination: domainOrder, paginationProps: domainPagination } = usePagedQuery({ filterKeys: [] as const, defaultSort: "domain",
    toQuery: (page) => page, queryKey: (query) => tenantDomainsPageKey(id, query), queryFn: (query) => fetchTenantDomainsPage(id, query),
    enabled: canManage && Boolean(organization.data) && tab === "domains", meta: { silent: true } });
  const publicPage = useQuery({ queryKey: tenantPublicPageQueryKey(id), queryFn: () => fetchTenantPublicPage(id), enabled: canManage && Boolean(organization.data) && tab === "publicPage", meta: { silent: true } });
  const [featureWrites, setFeatureWrites] = useState(() => new Map<string, OwnFeatureWrite>());
  const [moduleWrites, setModuleWrites] = useState(() => new Map<string, unknown>());
  const [domainWrites, setDomainWrites] = useState(() => new Map<string, OwnDomainWrite>());
  const [publicPageWrite, setPublicPageWrite] = useState<OwnPublicPageWrite>();
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const proposal = useOrganizationStateProposal(id);
  const wasConfirming = useRef(false);
  if (!canManage && confirmation) setConfirmation(null);
  useEffect(() => {
    // Con el permiso se va también el botón que abrió la confirmación.
    if (!canManage && wasConfirming.current && document.activeElement === document.body) {
      document.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus();
    }
    wasConfirming.current = Boolean(confirmation);
  }, [canManage, confirmation]);
  const [ownWrites, setOwnWrites] = useState(() => new Map<string, OwnWrite>());
  // Un cambio de estado también resuelve la organización que esperaba aprobación en la campana.
  const invalidate = () => Promise.all([client.invalidateQueries({ queryKey: tenantsQueryRoot }), invalidateNotifications(client)]);
  function wrote(version: number, status: TenantStatus) {
    setOwnWrites((previous) => new Map(previous).set(id, { version, status }));
    // La respuesta sólo trae versión: no inventa cuándo cambió ni reutiliza un evento anterior.
    client.setQueryData<PlatformTenantDetailResponse>(tenantQueryKey(id), (data) => data ? { ...data, version, status, lastStateChange: null } : data);
  }
  const retry = useIdempotentMutation((data: PlatformTenantDetailResponse, key) => retryTenantProvisioning(data.id, { version: data.version }, key), { sameOperation: (previous, next) => previous.id === next.id && previous.version === next.version });
  const back = { ...useListReturn(moduleHome ? "/plataforma/organizaciones" : homeOf("platform")), label: t("platformTenants:detail.back") };
  if (organization.isPending) return <Page title={t("platformTenants:detail.loading")} backTo={back}><p role="status" className="p-4 text-[0.8125rem] text-[var(--t2)]">{t("common:states.loading")}</p></Page>;
  if (!organization.data) return isNotFoundError(organization.error)
    ? <NotFoundPage homePath={homeOf("platform")} back={back} />
    : <LoadErrorPage onRetry={() => { void organization.refetch(); }} screen={t("platformTenants:detail.title")} back={back} />;
  const written = ownWrites.get(id);
  const data = written ? { ...organization.data, ...written, lastStateChange: organization.data.status === written.status ? organization.data.lastStateChange : null } : organization.data;
  const open = (action: TenantAction, trigger: HTMLElement | null) => setConfirmation({ organization: data, action, trigger });
  const retryProvisioning = () => retry.mutate(data, { onSuccess: (response) => { wrote(response.version, "Active"); toastSuccess(t("platformTenants:messages.retried", { name: data.name })); void invalidate(); }, onError: (error) => toastActionError(error, t) });
  // 209 («Criterio · Botones» y «Criterio · Menús»): a la vista, lo que espera una decisión (rechazar y aprobar) y reintentar el
  // alta; suspender, reactivar y cerrar van en el ⋮ de la banda, con lo destructivo al final y en rojo. En el teléfono, todo en el ⋮.
  const decisions = canManage && data.status === "PendingApproval" ? ["reject", "approve"] as const : [];
  const menuActions = canManage ? data.status === "Active" ? ["suspend"] as const : data.status === "Suspended" ? ["reactivate", "close"] as const : [] : [];
  // La propuesta del asistente abre la misma confirmación de los botones, y solo un cambio que la ficha ofrece ahora.
  const offered: readonly TenantAction[] = [...decisions, ...menuActions];
  const proposed = !confirmation && proposal.open && offered.includes(proposal.open.state) ? proposal.open : undefined;
  // Con la versión que mostró la propuesta: si la organización cambió en el medio, el servidor no guarda.
  const confirming: Confirmation | null = confirmation ?? (proposed ? { organization: { ...data, version: proposed.proposal.target?.version ?? data.version }, action: proposed.state, trigger: null } : null);
  const actionIcons: Record<TenantAction, ComponentType<{ className?: string }>> = { approve: CheckIcon, reject: CloseIcon, suspend: Power, reactivate: Power, close: Trash2 };
  const counts = data.companyCount === 0 ? t("platformTenants:columns.noCompanies") : t("platformTenants:detail.counts", { companies: format.formatInteger(data.companyCount), companyLabel: t("platformTenants:columns.company", { count: data.companyCount }), members: format.formatInteger(data.memberCount), memberLabel: t("platformTenants:columns.member", { count: data.memberCount }) });
  // Tablero Organizacion (175): el estado una vez; cuándo y por qué, en la frase de su (i).
  const why = (data.status === "Suspended" || data.status === "Closed") && data.lastStateChange?.atUtc
    ? t(`platformTenants:detail.why.${data.status}`, { date: format.formatDateTime(data.lastStateChange.atUtc),
      reason: data.lastStateChange.reason ? endWithPeriod(data.lastStateChange.reason) : format.formatEmpty() }) : null;
  return <>
    <Page title={data.name} backTo={back} phoneBody="flush" cover={{ leading: <Landmark className="size-5" /> }}
      summary={<><StatusBadge tones={tenantStatusTones} value={data.status} className="rounded-full bg-[var(--superficie)] px-2 py-0.5" />{why ? <InfoTip standalone className="ml-1" text={why} title={format.formatEnum("TenantStatus", data.status)} /> : null}<SublineSeparator /><span>{t(data.status === "PendingApproval" || data.status === "Provisioning" ? "platformTenants:detail.requested" : "platformTenants:detail.created")} <DateText value={data.createdAtUtc} /> {t(`platformTenants:detail.source.${data.source}`)}{" · "}{counts}</span></>}
      phoneSubtitle={t("common:navigation.platform")}
      actions={!phone && canManage ? <>{decisions.map((action) => <Button key={action} variant={action === "reject" ? "danger" : "default"} onClick={(event) => open(action, event.currentTarget)}>{t(`platformTenants:actions.${action}`)}</Button>)}{data.status === "Provisioning" ? <Button pending={retry.isPending} onClick={retryProvisioning}>{t("platformTenants:actions.retry")}</Button> : null}</> : undefined}
      moreActions={canManage ? { label: t("platformTenants:rowActions", { name: data.name }), pending: phone && retry.isPending, items: [
        ...decisions.map((action) => ({ label: t(`platformTenants:actions.${action}`), icon: actionIcons[action], hidden: !phone, destructive: action === "reject", onSelect: (trigger: HTMLButtonElement | null) => open(action, trigger) })),
        ...menuActions.map((action) => ({ label: t(`platformTenants:actions.${action}`), icon: actionIcons[action], destructive: action !== "reactivate", onSelect: (trigger: HTMLButtonElement | null) => open(action, trigger) })),
        { label: t("platformTenants:actions.retry"), icon: RotateCw, hidden: !phone || data.status !== "Provisioning", onSelect: retryProvisioning },
      ] } : undefined}
      tabs={{ label: t("platformTenants:detail.tabsLabel"), value: tab, onValueChange: setTab, items: [
        { value: "history", label: t("platformTenants:detail.history"), content: <OrganizationHistoryTab id={id} /> },
        { value: "owners", label: t("platformTenants:detail.owners"), count: organizationOwners(data).length, content: <OrganizationOwnersTab organization={data} refreshing={organization.isFetching} /> },
        { value: "modules", label: t("platformTenants:modules.title"), count: features.data?.length, hidden: features.data?.length === 0,
          content: <OrganizationModulesTab organization={data} query={features} writes={featureWrites} onWrite={(key, write) => setFeatureWrites((previous) => new Map(previous).set(key, write))}
            moduleWrites={moduleWrites} onModuleWrite={(key, write) => setModuleWrites((previous) => new Map(previous).set(key, write))}
            onModuleConflict={(key) => setModuleWrites((previous) => { const next = new Map(previous); next.delete(key); return next; })}
            onConflict={(key) => setFeatureWrites((previous) => { const next = new Map(previous); next.delete(key); return next; })} /> },
        { value: "domains", label: t("platformTenants:domains.title"), hidden: !canManage,
          content: <OrganizationDomainTab organization={data} query={domains} paginationProps={domainPagination} sort={domainOrder.sort} onSortChange={domainOrder.setSort} writes={domainWrites} onWrite={(domain, write) => setDomainWrites((previous) => new Map(previous).set(domain, write))}
            onConflict={(domain) => setDomainWrites((previous) => { const next = new Map(previous); next.delete(domain); return next; })} /> },
        { value: "publicPage", label: t("platformTenants:publicPage.title"), hidden: !canManage,
          content: <OrganizationPublicPageTab organization={data} query={publicPage} write={publicPageWrite} onWrite={setPublicPageWrite} onConflict={() => setPublicPageWrite(undefined)} /> },
        ...moduleTabs.map(({ value, labelKey, moduleId, Content, me }) => ({
          value, label: t(labelKey),
          content: <Suspense fallback={<FormSkeleton zones={1} />}>
            <Content me={me} organization={data} feature={features.data?.find((feature) => feature.key === moduleId)} />
          </Suspense>,
        })),
      ] }} />
    {confirming && canManage ? <OrganizationStateDialog key={proposed?.proposalId ?? "page"} confirmation={confirming} fromProposal={Boolean(proposed)} onClose={(conflicted) => {
      if (conflicted) { setOwnWrites((previous) => { const next = new Map(previous); next.delete(confirming.organization.id); return next; }); void invalidateNotifications(client); }
      if (proposed) proposal.close(proposed.proposalId);
      setConfirmation((current) => current === confirmation ? null : current);
    }} onSuccess={(response, status) => {
      if (proposed) {
        void proposed.markApplied();
        // El estado nuevo ya no ofrece este cambio: se cierra acá y la dirección queda sin la propuesta.
        proposal.close(proposed.proposalId);
      }
      wrote(response.version, status);
      toastSuccess(t(confirming.action === "approve" && confirming.organization.owners.length > 1 ? "platformTenants:messages.approveOwners" : `platformTenants:messages.${confirming.action}`, { name: confirming.organization.name, email: maskEmail(confirming.organization.ownerEmail ?? "") }));
      void invalidate();
    }} /> : null}
  </>;
}
