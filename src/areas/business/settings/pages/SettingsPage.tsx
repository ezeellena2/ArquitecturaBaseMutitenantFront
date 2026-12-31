import { validationConstraints } from "@/shared/api/generated/validation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, Globe, Trash2 } from "lucide-react";
import { Suspense, useRef, useState } from "react";
import { useController } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { currentUserQueryKey, useCurrentUser } from "@/auth/useCurrentUser";
import { useReferenceData } from "@/shared/referenceData/useReferenceData";
import { usePermissions } from "@/auth/usePermissions";
import { ApiError } from "@/shared/api/ApiError";
import { countOf } from "@/shared/format/countOf";
import { useFormat } from "@/shared/format/useFormat";
import { tenantDomainStatusTones } from "@/shared/format/statusTones";
import { StatusBadge, StatusMark } from "@/shared/ui/format/StatusBadge";
import { actionErrorMessage, apiErrorMessage, isNotFoundError, isStateConflict, toastActionError } from "@/shared/api/errorMessage";
import { applyApiErrorToForm } from "@/shared/api/formErrors";
import type { OrganizationDomainResponse, OrganizationSettingsResponse } from "@/shared/api/types";
import { usePagedQuery } from "@/shared/hooks/usePagedQuery";
import { Pagination } from "@/shared/ui/Pagination";
import { useEditForm } from "@/shared/hooks/useEditForm";
import { useEditPage } from "@/shared/hooks/useEditPage";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { OpenRouterConnection } from "@/shared/openrouter/OpenRouterConnection";
import { Banner } from "@/shared/ui/Banner";
import { Button } from "@/shared/ui/button";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { FormError } from "@/shared/ui/FormError";
import { FormField } from "@/shared/ui/FormField";
import { CopyIcon, ShieldCheckIcon, SlidersHorizontalIcon } from "@/shared/ui/icons";
import { LoadErrorPage } from "@/shared/ui/LoadErrorPage";
import { CultureSelect } from "@/shared/ui/fields/CultureSelect";
import { CurrencySelect } from "@/shared/ui/fields/CurrencySelect";
import { TimeZoneSelect } from "@/shared/ui/fields/TimeZoneSelect";
import { Input } from "@/shared/ui/input";
import { FormSkeleton } from "@/shared/ui/FormSkeleton";
import { Page } from "@/shared/ui/Page";
import { RowActions } from "@/shared/ui/RowActions";
import { Section, SectionFields } from "@/shared/ui/Section";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { copyToClipboard } from "@/shared/lib/clipboard";
import { cn } from "@/shared/lib/utils";
import { List, ListItem } from "@/shared/ui/List";
import { ReadOnlyField } from "@/shared/ui/ReadOnlyField";
import { CultureText } from "@/shared/ui/format/CultureText";
import { CurrencyText } from "@/shared/ui/format/CurrencyText";
import { TimeZoneText } from "@/shared/ui/format/TimeZoneText";
import { toastError, toastSuccess } from "@/shared/ui/sonner";
import {
  fetchOrganizationDomainsPage, organizationDomainsPageKey, fetchOrganizationSettings, organizationDomainsKey, organizationSettingsKey,
  removeOrganizationDomain, updateOrganizationSettings, verifyOrganizationDomain,
  type OrganizationDomainsQuery,
} from "../api/settings";
import { AddDomainDialog } from "../components/AddDomainDialog";
import { OrganizationOpenRouterConnection } from "../components/OrganizationOpenRouterConnection";
import { activeOrganization } from "@/tenancy/access";
import type { ReactNode } from "react";
import { useModuleOrganizationSettings } from "@/shared/modules/useModules";

/// Los datos de la organización no tienen reglas propias en la pantalla: lo que el back rechaza de un dato va debajo de
/// ese dato, y lo demás, en la franja.
const settingsFormSchema = z.object({ name: z.string(), defaultCulture: z.string(), defaultTimeZoneId: z.string(), defaultCurrency: z.string() });
const domainConflicts = ["Settings.TenantDomain.AlreadyVerified", "Settings.TenantDomain.AlreadyRemoved"] as const;
const domainFilterKeys = ["domainStatus"] as const;
type SettingsForm = z.infer<typeof settingsFormSchema>;

// Los errores de validación del back, en camelCase, a su campo.
const serverFields: Record<string, keyof SettingsForm> = {
  name: "name", defaultCulture: "defaultCulture", defaultTimeZoneId: "defaultTimeZoneId", defaultCurrency: "defaultCurrency",
};

function valuesFromSettings(settings: OrganizationSettingsResponse): SettingsForm {
  return { name: settings.name, defaultCulture: settings.defaultCulture, defaultTimeZoneId: settings.defaultTimeZoneId, defaultCurrency: settings.defaultCurrency };
}

/// La configuración de la organización y, abajo, la parte de cada módulo habilitado, que se ve con su propio permiso.
export function SettingsPage() {
  const { t } = useTranslation("settings");
  const { can } = usePermissions();
  const parts = useModuleOrganizationSettings();
  const zones = parts.map(({ id, me, Content }) => <Suspense key={id} fallback={<FormSkeleton zones={1} />}>
    <Content key={me.activeTenantId + ":" + me.id} me={me} />
  </Suspense>);
  // Una autorización nueva no recupera el borrador ni los diálogos de la autorización anterior.
  const canManage = can("settings.manage");
  return can("settings.read") ? <OrganizationSettingsRead key={canManage ? "manage" : "read"} canManage={canManage}>{zones}</OrganizationSettingsRead>
    : <Page title={t("title")}><div className="flex flex-col gap-4 max-md:gap-3.5">{zones}</div></Page>;
}

function OrganizationSettingsRead({ canManage, children }: { canManage: boolean; children: ReactNode }) {
  const { t } = useTranslation(["settings", "common"]);
  const settings = useQuery({ queryKey: organizationSettingsKey, queryFn: fetchOrganizationSettings, meta: { silent: true, blocksView: true } });

  // «Criterio · Avisos» (Pantalla de error): la configuración no cargó y no hay nada que mostrar.
  if (settings.isError && !settings.data) return <LoadErrorPage onRetry={() => { void settings.refetch(); }} />;
  if (!settings.data) return <Page title={t("settings:title")}><FormSkeleton zones={3} /></Page>;
  return <SettingsEditor settings={settings.data} canManage={canManage} loadError={settings.error} reload={async () => (await settings.refetch()).data}>{children}</SettingsEditor>;
}

/// Configuración (tableros Configuracion y M-Configuracion), como el editor de Roles: los datos con React Hook Form y zod,
/// la versión de `useEditForm`, y el 409, la franja y «¿Salir sin guardar?» de `useEditPage`. Los dominios se guardan al
/// momento, desde sus diálogos.
function SettingsEditor({ settings, canManage, loadError, reload, children }: {
  canManage: boolean;
  settings: OrganizationSettingsResponse;
  loadError: unknown;
  children: ReactNode;
  reload: () => Promise<OrganizationSettingsResponse | undefined>;
}) {
  const { t } = useTranslation(["settings", "common"]);
  const { data: currentUser } = useCurrentUser();
  const format = useFormat();
  const { data: referenceData } = useReferenceData();
  const organizationName = activeOrganization(currentUser)?.name ?? "";
  const { phone } = useAppChrome();
  const client = useQueryClient();
  const { result: domains, filters: domainFilters, pagination, query, paginationProps: domainPagination } = usePagedQuery({
    filterKeys: domainFilterKeys, defaultSort: "domain",
    toQuery: (page, values): OrganizationDomainsQuery => ({ ...page, status: values.domainStatus === "Pending" ? "Pending" : undefined }),
    queryKey: organizationDomainsPageKey, queryFn: fetchOrganizationDomainsPage, meta: { silent: true } });
  const { form, version, resetTo, wrote } = useEditForm({ read: settings, toValues: valuesFromSettings, resolver: zodResolver(settingsFormSchema) });
  const { errors } = form.formState;
  const culture = useController({ control: form.control, name: "defaultCulture" });
  const timeZone = useController({ control: form.control, name: "defaultTimeZoneId" });
  const currency = useController({ control: form.control, name: "defaultCurrency" });
  const [failure, setFailure] = useState<unknown>();
  const isDirty = canManage && form.formState.isDirty;
  const [connectionDirty, setConnectionDirty] = useState(false);
  const retireConnection = useRef<((mode?: "discard") => void) | null>(null);
  // Tableros Configuracion y Avisos: el 409 en su cartel, el error de guardado en la franja y «¿Salir sin guardar?» antes
  // de irse con cambios.
  const edit = useEditPage({
    isDirty: isDirty || connectionDirty, error: failure,
    onNavigationAttempt: () => retireConnection.current?.(),
    onSeeNew: () => { void reload().then((fresh) => { if (fresh) resetTo(fresh); setFailure(undefined); }); },
    onContinueEditing: () => setFailure(undefined),
  });
  const [addingDomain, setAddingDomain] = useState(false);
  const [domainToRemove, setDomainToRemove] = useState<OrganizationDomainResponse | null>(null);
  // Tablero Configuracion-Verificar: después de «Siguiente» o de «Verificar», el TXT va en un diálogo, no en la fila.
  const [domainToVerify, setDomainToVerify] = useState<OrganizationDomainResponse | null>(null);
  const [domainTrigger, setDomainTrigger] = useState<HTMLButtonElement | null>(null);
  const restoreDomainFocus = useRestoreFocusOnClose(domainToVerify !== null, domainTrigger);
  const [verifyFailure, setVerifyFailure] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const save = useMutation({
    mutationFn: (request: SettingsForm & { version: number }) => updateOrganizationSettings(request),
    onSuccess: (result, { version: sentVersion, ...values }) => saved(values, sentVersion, result.version),
  });
  const verifyDomain = useMutation({
    mutationFn: (domain: OrganizationDomainResponse) => verifyOrganizationDomain(domain.id),
    onSuccess: async (_result, domain) => { closeVerify(); toastSuccess(t("settings:domains.verified", { domain: domain.domain })); await client.invalidateQueries({ queryKey: organizationDomainsKey }); },
    onError: (error) => {
      if (isNotFoundError(error) || isStateConflict(error, domainConflicts)) {
        closeVerify();
        toastActionError(error, t);
        void client.invalidateQueries({ queryKey: organizationDomainsKey });
      } else setVerifyFailure(actionErrorMessage(error, t));
    },
  });
  const removeDomain = useMutation({
    mutationFn: (domain: OrganizationDomainResponse) => removeOrganizationDomain(domain.id, domain.version),
    onSuccess: async (_result, domain) => { setDomainToRemove(null); toastSuccess(t("settings:domains.removed", { domain: domain.domain })); await client.invalidateQueries({ queryKey: organizationDomainsKey }); },
    // La confirmación espera la respuesta y se cierra con ella, sea cual sea («Criterio · Diálogos»).
    onError: (error) => {
      setDomainToRemove(null);
      if (isStateConflict(error, domainConflicts) || isNotFoundError(error)) {
        toastError(t("settings:domains.changed"));
        void client.invalidateQueries({ queryKey: organizationDomainsKey });
      } else toastActionError(error, t);
    },
  });

  function rejected(error: unknown) {
    if (error instanceof ApiError && applyApiErrorToForm(error, form.setError, serverFields)) return;
    setFailure(error);
  }

  // Después de guardar, la ficha queda limpia con lo guardado, aunque la relectura todavía no lo traiga, y la base es la
  // versión que respondió el guardado (`useEditForm`).
  async function saved(values: SettingsForm, sentVersion: number, savedVersion: number) {
    setFailure(undefined);
    form.reset(values);
    toastSuccess(t("settings:saved"));
    const country = referenceData?.cultures.find((entry) => entry.code === values.defaultCulture)?.countryCode;
    // Inicio y el menú leen el nombre en el perfil, no en la ficha de Configuración.
    const refreshProfile = values.name !== organizationName || (country && country !== currentUser?.organizationCountryCode);
    await Promise.all([
      client.invalidateQueries({ queryKey: organizationSettingsKey }),
      refreshProfile && client.invalidateQueries({ queryKey: currentUserQueryKey }),
    ]);
    wrote(sentVersion, savedVersion, client.getQueryData<OrganizationSettingsResponse>(organizationSettingsKey));
  }

  const submit = form.handleSubmit((values) => {
    if (!isDirty || save.isPending) return;
    setFailure(undefined);
    save.mutate({ ...values, version }, { onError: rejected });
  });

  // «Descartar cambios» vuelve a la última lectura de lo guardado, con su versión.
  function discard() {
    retireConnection.current?.("discard");
    resetTo(settings);
    setFailure(undefined);
  }

  async function domainAdded(added: OrganizationDomainResponse) {
    setAddingDomain(false);
    openVerify(added);
    await client.invalidateQueries({ queryKey: organizationDomainsKey });
  }

  function openVerify(domain: OrganizationDomainResponse) {
    setDomainToVerify(domain);
    setVerifyFailure(null);
    setCopied(false);
  }

  function closeVerify() {
    setDomainToVerify(null);
    setVerifyFailure(null);
    setCopied(false);
  }

  function copyTxt(value: string) {
    void copyToClipboard(value).then((ok) => {
      if (ok) setCopied(true);
      else toastError(t("common:states.error"));
    });
  }

  const error = loadError ?? domains.error;
  const showGeneralError = loadError ? apiErrorMessage(loadError, t) : undefined;
  const activeDomains = (domains.data?.items ?? []).filter((domain) => domain.status !== "Removed");
  const summary = [settings.name];
  // V7D D01. Durante la demora de búsqueda pueden diferir la URL y la consulta enviada.
  if (!error && domains.isSuccess && !domains.isPlaceholderData && domains.fetchStatus === "idle"
    && !domainFilters.active.length && !pagination.search && !query.search
    && domainPagination?.page === 1 && domainPagination.totalPages === 1 && !domainPagination.hasNext && !domainPagination.hasPrevious
    && domains.data.items.length === domainPagination.totalCount) {
    const verified = activeDomains.filter((domain) => domain.status === "Verified").length;
    const pending = activeDomains.filter((domain) => domain.status === "Pending").length;
    if (verified) summary.push(t("settings:domains.verifiedCount", countOf(format, verified)));
    if (pending) summary.push(t(verified ? "settings:domains.pendingCount" : "settings:domains.pendingOnly", countOf(format, pending)));
  }

  return <>
    <Page banner={edit.banner} footerActions phoneBody="gray" phoneSubtitle={settings.name}
      title={t("settings:title")} cover={{ leading: <SlidersHorizontalIcon className="size-5" /> }} summary={summary.join(" · ")}
      actions={canManage ? <>
        <Button type="button" variant="outline" disabled={save.isPending} onClick={discard}>{t("settings:discard")}</Button>
        <Button type="submit" form="settings-editor" disabled={!isDirty} pending={save.isPending}>{t("settings:save")}</Button>
      </> : undefined}
    >
      <div className="flex flex-col gap-3.5 max-md:mx-3 max-md:mt-3">
        {showGeneralError ? <FormError message={showGeneralError} /> : null}
        {edit.formError}
        <Section title={t("settings:dataTitle")} headingIcon={<Building2 className="size-4" />}>
          <form id="settings-editor" className="@container" noValidate aria-label={t("settings:title")} onSubmit={(event) => { void submit(event); }}>
            <SectionFields className="grid grid-cols-1 gap-4 @3xl:grid-cols-2 max-md:gap-3.5">
              {/* «Criterio · Formularios», A11: sin permiso para cambiar, el mismo campo, apagado. */}
              {canManage ? <>
                <FormField label={t("settings:fields.name")} required error={errors.name?.message}><Input {...form.register("name")} disabled={save.isPending} maxLength={validationConstraints.UpdateOrganizationSettingsHttpRequest.name.maxLength} /></FormField>
                <FormField label={t("settings:fields.culture")} error={errors.defaultCulture?.message}><CultureSelect disabled={save.isPending} value={culture.field.value} onChange={culture.field.onChange} placeholder={t("settings:chooseCulture")} /></FormField>
                <FormField label={t("settings:fields.timeZone")} error={errors.defaultTimeZoneId?.message}><TimeZoneSelect disabled={save.isPending} value={timeZone.field.value} onChange={timeZone.field.onChange} placeholder={t("settings:chooseTimeZone")} /></FormField>
                <FormField label={t("settings:fields.currency")} error={errors.defaultCurrency?.message}><CurrencySelect disabled={save.isPending} value={currency.field.value} onChange={currency.field.onChange} placeholder={t("settings:chooseCurrency")} /></FormField>
              </> : <>
                <ReadOnlyField label={t("settings:fields.name")}>{settings.name}</ReadOnlyField>
                <ReadOnlyField control="select" label={t("settings:fields.culture")}><CultureText value={settings.defaultCulture} /></ReadOnlyField>
                <ReadOnlyField control="select" label={t("settings:fields.timeZone")}><TimeZoneText value={settings.defaultTimeZoneId} /></ReadOnlyField>
                <ReadOnlyField control="select" label={t("settings:fields.currency")}><CurrencyText value={settings.defaultCurrency} /></ReadOnlyField>
              </>}
            </SectionFields>
          </form>
        </Section>

        {canManage && <OrganizationOpenRouterConnection>
          {(sessionKey) => <OpenRouterConnection scope="organization" sessionKey={sessionKey}
            ref={retireConnection} onDirty={setConnectionDirty} />}
        </OrganizationOpenRouterConnection>}

        <Section title={t("settings:domains.title")} headingIcon={<Globe className="size-4" />}
          action={canManage ? { label: t("settings:domains.add"), onClick: () => { setDomainTrigger(document.activeElement instanceof HTMLButtonElement ? document.activeElement : null); setAddingDomain(true); } } : undefined}>
          {domainFilters.values.domainStatus === "Pending" ? <div className="flex items-center gap-3 px-4 py-2 text-[0.8125rem] text-[var(--t2)]">
            <span>{t("settings:domains.status.Pending")}</span><Button type="button" variant="link" size="sm" onClick={domainFilters.clear}>{t("common:actions.clearFilters")}</Button>
          </div> : null}
          {domains.isError ? <Banner tone="danger" action={<Button type="button" variant="link" size="sm"
            disabled={domains.isFetching} onClick={() => { void domains.refetch(); }}>{t("common:actions.retry")}</Button>}>
            {apiErrorMessage(domains.error, t) || t("common:states.error")}
          </Banner> : null}
          {domains.isPending ? <p role="status" className="p-4 text-[0.8125rem] text-[var(--t2)]">{t("common:states.loading")}</p>
            // Tableros Configuracion (.o-dom-vacio) y M-Configuracion-Dominio (.ap-it.apag): en el teléfono, una fila apagada.
            : domains.isError && !activeDomains.length ? null
            : activeDomains.length === 0 ? <p className="px-4 py-3.5 text-[0.8125rem] text-[var(--t3)] max-md:flex max-md:min-h-14 max-md:items-center max-md:py-2 max-md:pr-3.5 max-md:pl-4 max-md:text-[0.96875rem] max-md:font-medium max-md:text-[var(--t1)] max-md:opacity-55">{t("settings:domains.empty")}</p>
              : <List label={t("settings:domains.title")}>{activeDomains.map((domain) => <ListItem key={domain.id} icon={<Globe aria-hidden="true" />} title={domain.domain}
                detail={<span className="inline-flex items-center gap-1.5 max-md:block max-md:whitespace-normal">
                  {/* Tablero M-Configuracion: en el teléfono el estado lleva su punto, y la línea sigue abajo en lugar de cortarse. */}
                  <StatusMark tones={tenantDomainStatusTones} value={domain.status} className="hidden max-md:mr-1.5 max-md:inline-block max-md:align-middle" />
                  {/* Tableros Configuracion y M-Configuracion: el verificado dice cuántos correos administra la organización
                      («Verificado · 10 correos administrados por Grupo Delta», con managedEmailCount del back). */}
                  <span><span>{t(`settings:domains.status.${domain.status}`)}</span>{domain.status === "Verified" && domain.managedEmailCount > 0
                    ? ` · ${t("settings:domains.managedEmails", { count: domain.managedEmailCount, organization: organizationName })}` : null}</span>
                </span>}>
                {/* Criterio-Tablas-Base2 (261): ninguna fila lleva un botón con texto; «Verificar» va primero en su ⋮. */}
                {canManage && !domains.isError && !domains.isPlaceholderData ? <RowActions label={t("settings:domains.actions", { domain: domain.domain })} title={domain.domain} actions={[
                  { label: t("settings:domains.verify"), accessibleName: t("settings:domains.verify"), icon: ShieldCheckIcon,
                    hidden: domain.status !== "Pending" || !domain.txtRecordValue, onSelect: (trigger) => { setDomainTrigger(trigger); openVerify(domain); } },
                  { label: t("settings:domains.remove"), accessibleName: t("settings:domains.remove"), icon: Trash2, destructive: true, onSelect: (trigger) => { setDomainTrigger(trigger); setDomainToRemove(domain); } },
                ]} /> : null}
              </ListItem>)}</List>}
          {domainPagination ? <Pagination {...domainPagination} /> : null}
        </Section>
        {children}
      </div>
    </Page>

    {addingDomain ? <AddDomainDialog onClose={() => setAddingDomain(false)} onAdded={(added) => { void domainAdded(added); }} /> : null}

    <Dialog open={domainToVerify !== null} onOpenChange={(open) => { if (!open && !verifyDomain.isPending) closeVerify(); }}>
      <DialogContent onCloseAutoFocus={restoreDomainFocus} showCloseButton={!verifyDomain.isPending}>
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2">
            <DialogTitle className="min-w-0 wrap-anywhere">{t("settings:domains.verifyTitle", { domain: domainToVerify?.domain ?? "" })}</DialogTitle>
            {domainToVerify ? <StatusBadge tones={tenantDomainStatusTones} value={domainToVerify.status} /> : null}
          </div>
        </DialogHeader>
        <DialogBody>
          <DialogDescription>{t("settings:domains.verifyDescription")}</DialogDescription>
          {/* Tablero M-Configuracion-Verificar: en el teléfono, el rótulo como el de los campos (13,5 y gris), el registro en
              la caja gris de 48 sin borde y «Copiar» en texto verde con su ícono, como las acciones en texto (.ap-txt).
              Configuracion-Verificar (.rt y .o-codigo): el rótulo en 12,5 y gris medio, el registro en 13 en una caja de
              radio 8 con 10 y 12 de relleno. Los dos, con la altura normal de su letra. */}
          <div className="flex flex-col gap-1.5">
            <span className={cn("wrap-anywhere font-semibold text-[var(--t2)]", phone ? "text-[0.84375rem] leading-[normal]" : "text-[0.78125rem]")}>{t("settings:domains.txtLabel", { domain: domainToVerify?.domain ?? "" })}</span>
            <div className={phone ? "flex min-h-12 items-center gap-2 rounded-[0.75rem] bg-[var(--s3)] pl-3.5 pr-1.5" : "flex items-center gap-3 rounded-[0.5rem] border border-[var(--borde)] bg-[var(--s2)] px-3 py-2.5"}>
              <code className={cn("min-w-0 flex-1 break-all font-mono text-[var(--t1)]", phone ? "text-[0.875rem] leading-[normal]" : "text-[0.8125rem] leading-[normal]")}>{domainToVerify?.txtRecordValue}</code>
              {phone
                ? <button type="button" onClick={() => { if (domainToVerify?.txtRecordValue) copyTxt(domainToVerify.txtRecordValue); }}
                  className="inline-flex h-10 shrink-0 items-center gap-1.5 px-2.5 text-[0.96875rem] font-semibold text-[var(--marca-tx)] focus-visible:outline-2 focus-visible:outline-[var(--foco)]">
                  <CopyIcon className="size-4" />{copied ? t("settings:domains.copied") : t("settings:domains.copy")}
                </button>
                : <Button type="button" variant="outline" size="sm" onClick={() => { if (domainToVerify?.txtRecordValue) copyTxt(domainToVerify.txtRecordValue); }}>{copied ? t("settings:domains.copied") : t("settings:domains.copy")}</Button>}
            </div>
          </div>
          {verifyFailure ? <FormError message={verifyFailure} />
            : <Banner>{t("settings:domains.verifyEffect", { organization: organizationName })}</Banner>}
        </DialogBody>
        <DialogFooter>
          <Button type="button" variant="outline" disabled={verifyDomain.isPending} onClick={closeVerify}>{t("common:actions.cancel")}</Button>
          <Button type="button" pending={verifyDomain.isPending} pendingLabel={t("settings:domains.checking")} onClick={() => { if (domainToVerify) { setVerifyFailure(null); verifyDomain.mutate(domainToVerify); } }}>{t("settings:domains.check")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <ConfirmDialog
      open={domainToRemove !== null}
      wrapLongWords
      onOpenChange={(open) => { if (!open) setDomainToRemove(null); }}
      title={t("settings:domains.removeTitle", { domain: domainToRemove?.domain ?? "" })}
      returnFocusTo={domainTrigger}
      description={domainToRemove?.status === "Pending" ? t("settings:domains.removePending")
        : t("settings:domains.removeDescription", { domain: domainToRemove?.domain ?? "", organization: organizationName })}
      notice={domainToRemove?.status === "Verified" && domainToRemove.managedEmailCount > 0
        ? <Banner tone="warning">{t("settings:domains.removeKept", countOf(format, domainToRemove.managedEmailCount))}</Banner> : null}
      confirmLabel={t("settings:domains.remove")}
      destructive
      pending={removeDomain.isPending} pendingLabel={t("settings:domains.removing")}
      onConfirm={() => { if (domainToRemove) removeDomain.mutate(domainToRemove); }}
    />
    {edit.leaveDialog}
  </>;
}
