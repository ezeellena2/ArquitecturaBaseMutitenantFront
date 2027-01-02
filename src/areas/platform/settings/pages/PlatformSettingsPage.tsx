import { Building2, Mail, MailOpen, Settings2, ShieldCheck } from "lucide-react";
import { SettingsNavigation } from "../components/SettingsNavigation";
import { JiraConnection } from "../components/JiraConnection";
import { OpenRouterConnection, OpenRouterConnectionProvider } from "@/shared/openrouter/OpenRouterConnection";
import { platformOpenRouter } from "../api/openRouterConnection";
import { createRequestUuid } from "@/shared/api/requestUuid";
import { validationConstraints } from "@/shared/api/generated/validation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { TFunction } from "i18next";
import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useController, useWatch, type Control } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toastSuccess } from "@/shared/ui/sonner";
import { z } from "zod";
import { currentUserQueryKey, useCurrentUser } from "@/auth/useCurrentUser";
import { usePermissions } from "@/auth/usePermissions";
import { ApiError } from "@/shared/api/ApiError";
import { apiErrorMessage, isConcurrencyConflict } from "@/shared/api/errorMessage";
import { applyApiErrorToForm } from "@/shared/api/formErrors";
import type { MeResponse, PlatformSettingsResponse, VersionResponse } from "@/shared/api/types";
import { useEditForm } from "@/shared/hooks/useEditForm";
import { useEditPage } from "@/shared/hooks/useEditPage";
import { useMountedRef } from "@/shared/hooks/useMountedRef";
import { useResourceAction } from "@/shared/hooks/useResourceAction";
import { ReasonDialog, type ReasonDialogValues } from "@/shared/platform/ReasonDialog";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { EmailField } from "@/shared/ui/fields/EmailField";
import { NumberField } from "@/shared/ui/fields/NumberField";
import { FormError } from "@/shared/ui/FormError";
import { FormField } from "@/shared/ui/FormField";
import { LoadErrorPage } from "@/shared/ui/LoadErrorPage";
import { FormSkeleton } from "@/shared/ui/FormSkeleton";
import { Page } from "@/shared/ui/Page";
import { Section, SectionFields } from "@/shared/ui/Section";
import { Picker } from "@/shared/ui/Picker";
import { fetchPlatformSettings, platformSettingsKey, updatePlatformSettings } from "../api/platformSettings";
import { EmailPreview } from "../components/EmailPreview";
import { emailNameMaxLength, isEmailLogoUrl, retentionBounds, retentionFields, type RetentionField } from "../lib/rules";
import { RateLimitsSection } from "../components/RateLimitsSection";
import { OutboxValiditySection } from "../components/OutboxValiditySection";
import { hasOutboxValidityValues, outboxValidityFields, outboxValiditySchema, sameOutboxValidity, type OutboxValidityField } from "../lib/outboxValidity";
import { draftsOf, rateLimitBounds, rateLimitProfiles, rateLimitsInput, sameRateLimits, validPermitLimit, validWindow } from "../lib/rateLimits";
import { useFormat, type FormatState } from "@/shared/format/useFormat";
import { useRecentAuthenticationPurpose, useVisiblePending } from "@/shared/api/recentAuthentication";
import type { PlatformSettingsPartHandle } from "@/shared/modules/types";
import { useModulePlatformSettings } from "@/shared/modules/useModules";

function settingsFormSchema(t: TFunction, format: FormatState) {
  // Validación exacta del tablero Config-Plat; NumberField y EmailField normalizan la entrada.
  const email = z.string().nullable().refine((value) => value !== null && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value), t("platformSettings:validation.email"));
  // Límites de uso (E9): pedidos de 1 a 1.000.000 y «cada» de 1 segundo a 24 horas; sin cero para apagar uno.
  const permits = t("platformSettings:rateLimits.validation.requests", { min: format.formatInteger(rateLimitBounds.permitLimit.minimum), max: format.formatInteger(rateLimitBounds.permitLimit.maximum) });
  const quota = z.object({ permitLimit: z.number().nullable().refine(validPermitLimit, permits), amount: z.number().nullable(), unit: z.enum(["s", "m", "h"]) })
    .superRefine((value, context) => { if (!validWindow(value)) context.addIssue({ code: "custom", path: ["amount"], message: t("platformSettings:rateLimits.validation.every") }); });
  const within = (field: RetentionField) => { const { min, max } = retentionBounds[field];
    return z.number().nullable().refine((value) => value !== null && Number.isInteger(value) && value >= min && value <= max, t("platformSettings:validation.between", { min: format.formatInteger(min), max: format.formatInteger(max) })); };
  const name = z.string().refine((value) => value.trim().length > 0 && value.trim().length <= emailNameMaxLength, t("platformSettings:validation.name", { max: format.formatInteger(emailNameMaxLength) }));
  return z.object({ consumerSignup: z.enum(["Open", "Closed"]), businessSignup: z.enum(["Open", "RequiresApproval", "Closed"]),
    maxOwnedOrganizations: z.number().nullable().refine((value) => value !== null && Number.isInteger(value) && value >= validationConstraints.UpdatePlatformSettingsHttpRequest.maxOwnedOrganizations.minimum && value <= validationConstraints.UpdatePlatformSettingsHttpRequest.maxOwnedOrganizations.maximum, t("platformSettings:validation.range")), salesEmail: email, supportEmail: email,
    appName: name, senderName: name, emailLogoUrl: z.string().refine((value) => value.trim() === "" || isEmailLogoUrl(value), t("platformSettings:validation.logo")),
    loginAuditRetentionMonths: within("loginAuditRetentionMonths"), loginCodeRetentionDays: within("loginCodeRetentionDays"), closedInvitationRetentionDays: within("closedInvitationRetentionDays"), integrationFeedbackRetentionDays: within("integrationFeedbackRetentionDays"),
    outboxValidity: outboxValiditySchema(t, format),
    rateLimits: z.object({ ip: quota, publicIp: quota, identity: quota, tenant: quota, loginCode: quota, loginVerify: quota, invitationPreview: quota, invitationAccept: quota,
      assistantQuickQuery: quota, assistantConversation: quota, assistantNewKey: quota, whatsAppWebhook: quota, integrationCall: quota }) });
}
export type SettingsForm = z.infer<ReturnType<typeof settingsFormSchema>>;
type SettingsConfirmation = { changes: string[]; values: SettingsForm; version: number; draft: number; read: PlatformSettingsResponse; includesOutboxValidity: boolean };
type SettingsField = keyof SettingsForm | `outboxValidity.${OutboxValidityField}` | `rateLimits.${(typeof rateLimitProfiles)[number]["key"]}.${"permitLimit" | "amount"}`;
const serverFields: Record<string, SettingsField> = { consumerSignup: "consumerSignup", businessSignup: "businessSignup", maxOwnedOrganizations: "maxOwnedOrganizations", salesEmail: "salesEmail", supportEmail: "supportEmail",
  appName: "appName", senderName: "senderName", emailLogoUrl: "emailLogoUrl", loginAuditRetentionMonths: "loginAuditRetentionMonths", loginCodeRetentionDays: "loginCodeRetentionDays", closedInvitationRetentionDays: "closedInvitationRetentionDays", integrationFeedbackRetentionDays: "integrationFeedbackRetentionDays",
  ...Object.fromEntries(outboxValidityFields.map((field) => [`outboxValidity.${field}`, `outboxValidity.${field}`])),
  ...Object.fromEntries(rateLimitProfiles.flatMap(({ key }) => [[`rateLimits.${key}.permitLimit`, `rateLimits.${key}.permitLimit`], [`rateLimits.${key}.windowSeconds`, `rateLimits.${key}.amount`]])) };
function valuesFromSettings(settings: PlatformSettingsResponse): SettingsForm {
  return { consumerSignup: settings.consumerSignup, businessSignup: settings.businessSignup, maxOwnedOrganizations: settings.maxOwnedOrganizations,
    salesEmail: settings.salesEmail ?? null, supportEmail: settings.supportEmail ?? null, appName: settings.appName, senderName: settings.senderName, emailLogoUrl: settings.emailLogoUrl ?? "",
    loginAuditRetentionMonths: settings.loginAuditRetentionMonths, loginCodeRetentionDays: settings.loginCodeRetentionDays, closedInvitationRetentionDays: settings.closedInvitationRetentionDays, integrationFeedbackRetentionDays: settings.integrationFeedbackRetentionDays ?? 90,
    outboxValidity: settings.outboxValidity ?? null, rateLimits: draftsOf(settings.rateLimits) };
}
function sameValues(left: SettingsForm, right: SettingsForm) {
  return left.consumerSignup === right.consumerSignup && left.businessSignup === right.businessSignup && left.maxOwnedOrganizations === right.maxOwnedOrganizations && left.salesEmail === right.salesEmail && left.supportEmail === right.supportEmail
    && left.appName === right.appName && left.senderName === right.senderName && left.emailLogoUrl === right.emailLogoUrl && retentionFields.every((field) => left[field] === right[field])
    && sameOutboxValidity(left.outboxValidity, right.outboxValidity) && sameRateLimits(left.rateLimits, right.rateLimits);
}
function sameRead(left: PlatformSettingsResponse, right: PlatformSettingsResponse) {
  return left.version === right.version && sameValues(valuesFromSettings(left), valuesFromSettings(right));
}

function revealOutboxConflict(container: HTMLDivElement | null) {
  // En el teléfono, el botón fijo permite guardar desde el final y el aviso queda arriba en el contenido.
  container?.querySelector('[role="alert"]')?.scrollIntoView({ block: "center" });
}

/// Edición de parámetros de Plataforma e integraciones con guardado independiente.
export function PlatformSettingsPage() {
  const { t } = useTranslation(["platformSettings", "common"]);
  const { canPlatform } = usePermissions();
  const settings = useQuery({ queryKey: platformSettingsKey, queryFn: fetchPlatformSettings, meta: { silent: true, blocksView: true } });
  if (settings.isError && !settings.data) return <LoadErrorPage onRetry={() => { void settings.refetch(); }} />;
  if (!settings.data) return <Page title={t("platformSettings:title")}><FormSkeleton zones={3} /></Page>;
  return <SettingsEditor key={String(canPlatform("platform.settings.manage"))} settings={settings.data} loadError={settings.error} reload={async () => { const result = await settings.refetch(); return result.isSuccess ? result.data : undefined; }} />;
}

function SettingsEditor({ settings, loadError, reload }: { settings: PlatformSettingsResponse; loadError: unknown; reload: () => Promise<PlatformSettingsResponse | undefined> }) {
  const { t } = useTranslation(["platformSettings", "common"]); const client = useQueryClient(); const { phone } = useAppChrome(); const { canPlatform } = usePermissions();
  // «Confirmá que sos vos» (Config-Plat): «Para guardar la configuración, …».
  useRecentAuthenticationPurpose(t("platformSettings:reauthPurpose"));
  const canManage = canPlatform("platform.settings.manage");
  const { data: operator } = useCurrentUser();
  const [jiraDirty, setJiraDirty] = useState(false);
  const retireJira = useRef<(() => void) | null>(null);
  const [connectionDirty, setConnectionDirty] = useState(false);
  const retireConnection = useRef<((mode?: "discard") => void) | null>(null);
  const connectionKey = useMemo(() => createRequestUuid(), [operator?.id, canManage]);
  const format = useFormat();
  const schema = useMemo(() => settingsFormSchema(t, format), [t, format]);
  const { form, version, resetTo, wrote } = useEditForm({ read: settings, toValues: valuesFromSettings, resolver: zodResolver(schema) });
  const consumer = useController({ control: form.control, name: "consumerSignup" }); const business = useController({ control: form.control, name: "businessSignup" });
  const count = useController({ control: form.control, name: "maxOwnedOrganizations" }); const sales = useController({ control: form.control, name: "salesEmail" }); const support = useController({ control: form.control, name: "supportEmail" });
  const [failure, setFailure] = useState<{ error: unknown; revealOutboxConflict?: boolean }>(); const [confirmation, setConfirmation] = useState<SettingsConfirmation | null>(null); const [busy, setBusy] = useState(false);
  // Mientras espera «Confirmá que sos vos», «Guardar cambios» se ve como antes (tablero Config-Plat).
  const [savingParts, setSavingParts] = useState(false);
  const visiblyBusy = useVisiblePending(busy || savingParts);
  const [partial, setPartial] = useState<{ coreSaved: boolean; pending: PlatformSettingsPartHandle[] }>();
  const coreRequest = useRef<AbortController | null>(null);
  useLayoutEffect(() => () => coreRequest.current?.abort(), []);
  const [outboxFieldsKey, setOutboxFieldsKey] = useState(0);
  const active = useMountedRef(); const draft = useRef(0); const choice = useRef<SettingsConfirmation | null>(null);
  const ownRead = useRef<{ previous: PlatformSettingsResponse; saved: PlatformSettingsResponse } | null>(null);
  // Las partes de los módulos (Config-Plat-Base2: WhatsApp y las conversaciones del Inicio), cada una con su formulario y su versión.
  const moduleParts = useModulePlatformSettings();
  const [handles, setHandles] = useState<Readonly<Record<string, PlatformSettingsPartHandle>>>({});
  const parts = useRef(handles); useLayoutEffect(() => { parts.current = handles; });
  // Un `register` estable por parte: la parte se vuelve a anotar solo cuando cambia si tiene cambios.
  const partKeys = moduleParts.map((part) => part.key).join(" ");
  const registers = useMemo(() => new Map(partKeys.split(" ").map((key) => [key, (handle: PlatformSettingsPartHandle | null) =>
    setHandles((all) => { const next = { ...all }; delete next[key]; if (handle) next[key] = handle; return next; })] as const)), [partKeys]);
  const dirtyParts = () => Object.values(parts.current).filter((part) => part.isDirty);
  function authorized(): boolean { return active.current
    && (client.getQueryData<MeResponse>(currentUserQueryKey)?.effectivePermissions.platform.includes("platform.settings.manage") ?? false); }
  function eligible(): boolean { return authorized() && edit.canAct(); }
  // Atrás retira la confirmación y los envíos siguientes. La respuesta ya en vuelo aún pertenece al
  // borrador hasta que se edita, se descarta o se desmonta el editor (también al perder gestión).
  const closeReason = useCallback(() => { draft.current++; choice.current = null; setConfirmation(null); setBusy(false); }, []);
  const abandon = useCallback(() => {
    coreRequest.current?.abort();
    coreRequest.current = null;
    closeReason();
  }, [closeReason]);
  const serverSupportsOutbox = () => Boolean(client.getQueryData<PlatformSettingsResponse>(platformSettingsKey)?.outboxValidity);
  const current = (sent: SettingsConfirmation) => eligible() && choice.current === sent && draft.current === sent.draft && sameValues(sent.values, form.getValues())
    && (!sent.includesOutboxValidity || serverSupportsOutbox());
  function resetSettings(read: PlatformSettingsResponse) {
    resetTo(read);
    // NumberField conserva la entrada que quedó sin parsear hasta que se descarta el borrador.
    setOutboxFieldsKey(draft.current);
  }
  const seeNew = async () => {
    if (!eligible()) return;
    abandon(); const readingDraft = draft.current;
    const fresh = await reload();
    if (!eligible() || readingDraft !== draft.current || !fresh) return;
    ownRead.current = null; setPartial(undefined); resetSettings(fresh); setFailure(undefined);
    await Promise.all(Object.values(parts.current).map((part) => part.reload()));
  };
  const coreDirty = canManage && form.formState.isDirty;
  const isDirty = coreDirty || (canManage && Object.values(handles).some((part) => part.isDirty));
  const leave = useCallback(() => {
    closeReason();
    retireJira.current?.();
    retireConnection.current?.();
  }, [closeReason]);
  const edit = useEditPage({ isDirty: isDirty || jiraDirty || connectionDirty, error: failure?.error, onNavigationAttempt: leave, onSeeNew: () => { void seeNew(); }, onContinueEditing: () => { abandon(); setFailure(undefined); } });

  function changed(field: SettingsField) { abandon(); form.clearErrors(field); setFailure(undefined); }
  function discard() {
    retireConnection.current?.("discard");
    abandon(); setPartial(undefined); const own = ownRead.current;
    // La versión es un token opaco: sólo la misma instantánea previa requiere la respuesta propia.
    if (own && sameRead(settings, own.previous)) resetSettings(own.saved);
    else { ownRead.current = null; resetSettings(settings); }
    Object.values(parts.current).forEach((part) => part.discard());
    setFailure(undefined);
  }
  /** Guarda las partes con cambios, una por una; la primera que falla frena y su falla la muestra la página (un 409, el cartel). */
  async function saveParts(coreSaved = false) {
    const savingDraft = draft.current;
    const pending = dirtyParts();
    let saved = 0;
    function reportPartial() {
      if (authorized() && (coreSaved || saved)) setPartial({ coreSaved, pending: pending.slice(saved) });
    }
    setSavingParts(true);
    try {
      for (const part of pending) {
        if (!eligible() || draft.current !== savingDraft || !dirtyParts().includes(part)) { reportPartial(); return; }
        if (!(await part.save())) { reportPartial(); return; }
        saved++;
      }
      if (eligible() && draft.current === savingDraft) { setPartial(undefined); toastSuccess(t("platformSettings:saved")); }
    } catch (error) { if (authorized()) { reportPartial(); setFailure({ error }); } }
    finally { if (active.current) setSavingParts(false); }
  }
  const outboxChanges = form.formState.dirtyFields.outboxValidity;
  const outboxValidityEdited = typeof outboxChanges === "object" && outboxValidityFields.some((field) => outboxChanges[field]);
  function submit(event: React.FormEvent<HTMLFormElement>) {
    if (!eligible() || !isDirty || busy || savingParts || confirmation) { event.preventDefault(); return; }
    const submittedDraft = draft.current; const coreChanged = coreDirty;
    // Se validan todas: el núcleo y cada parte con cambios marcan sus campos a la vez.
    const partsValid = Promise.all(dirtyParts().map((part) => part.validate())).then((results) => results.every(Boolean));
    return form.handleSubmit(async (values) => {
      if (!(await partsValid) || !eligible() || draft.current !== submittedDraft || busy) return;
      abandon(); setFailure(undefined);
      // Solo las partes: su guardado no lleva motivo.
      if (!coreChanged) { void saveParts(); return; }
      if (outboxValidityEdited && !serverSupportsOutbox()) {
        form.setError("outboxValidity", { type: "server", message: t("platformSettings:outboxValidity.unavailable") });
        return;
      }
      const changes = (Object.keys(form.formState.dirtyFields) as (keyof SettingsForm)[]).map((key) => {
        if (key === "rateLimits") return t("platformSettings:rateLimits.title");
        if (key === "outboxValidity") return t("platformSettings:outboxValidity.title");
        const field = t(`platformSettings:fields.${key}`);
        const before = form.formState.defaultValues?.maxOwnedOrganizations;
        return key === "maxOwnedOrganizations" && before != null && values.maxOwnedOrganizations != null
          ? t("platformSettings:transition", { field, before: format.formatInteger(before), after: format.formatInteger(values.maxOwnedOrganizations) })
          : field;
      });
      const next = { changes, values, version, draft: draft.current, read: { ...settings }, includesOutboxValidity: outboxValidityEdited };
      choice.current = next; setConfirmation(next);
    }, () => { void partsValid; })(event);
  }
  async function execute(sent: SettingsConfirmation, reason: ReasonDialogValues, reasonCurrent: () => boolean): Promise<VersionResponse> {
    const valid = () => current(sent) && reasonCurrent();
    if (!valid() || sent.values.maxOwnedOrganizations === null || retentionFields.some((field) => sent.values[field] === null)) throw new DOMException("", "AbortError");
    const request = new AbortController();
    coreRequest.current = request;
    const interrupted = () => choice.current !== sent && coreRequest.current === request && !request.signal.aborted && authorized();
    setBusy(true);
    try {
      const { rateLimits, outboxValidity: periods, ...fields } = sent.values;
      const outboxValidity = sent.includesOutboxValidity && hasOutboxValidityValues(periods) ? periods : undefined;
      if (sent.includesOutboxValidity && !outboxValidity) throw new DOMException("", "AbortError");
      // Si la zona no cambió, el PUT conserva las vigencias actuales, incluso durante la convivencia de versiones.
      const outboxUpdate = outboxValidity ? { outboxValidity } : {};
      // El nombre, el remitente y el logo van sin espacios a los lados; el logo vacío lo quita (273).
      const rest = { ...fields, appName: fields.appName.trim(), senderName: fields.senderName.trim(), emailLogoUrl: fields.emailLogoUrl.trim() };
      // La pantalla envía todos los perfiles junto con la versión de configuración.
      const response = await updatePlatformSettings({ ...rest, ...outboxUpdate, rateLimits: rateLimitsInput(rateLimits), version: sent.version, reason: reason.reason }, request.signal);
      const stopped = interrupted();
      if (!stopped && !valid()) throw new DOMException("", "AbortError");
      // La escritura propia cambia la base antes de cualquier invalidación/GET; una lectura vieja nunca la reemplaza.
      wrote(sent.version, response.version, undefined); form.reset(sent.values, { keepSubmitCount: true });
      ownRead.current = { previous: sent.read, saved: { ...sent.read, ...rest, ...outboxUpdate, maxOwnedOrganizations: sent.values.maxOwnedOrganizations, emailLogoUrl: rest.emailLogoUrl || null,
        loginAuditRetentionMonths: sent.values.loginAuditRetentionMonths!, loginCodeRetentionDays: sent.values.loginCodeRetentionDays!, closedInvitationRetentionDays: sent.values.closedInvitationRetentionDays!, integrationFeedbackRetentionDays: sent.values.integrationFeedbackRetentionDays!,
        rateLimits: rateLimitsInput(rateLimits), version: response.version } };
      const pending = dirtyParts();
      setFailure(undefined);
      if (stopped && pending.length) setPartial({ coreSaved: true, pending });
      if (!stopped && !pending.length) toastSuccess(t("platformSettings:saved"));
      closeReason();
      void client.invalidateQueries({ queryKey: platformSettingsKey, refetchType: stopped ? "none" : "active" });
      // Después del núcleo, las partes con cambios, cada una con su versión.
      if (!stopped && pending.length) void saveParts(true);
      return response;
    } catch (error) {
      if (!interrupted() && !valid()) throw new DOMException("", "AbortError");
      setBusy(false);
      if (isConcurrencyConflict(error)) {
        abandon();
        setFailure({ error, revealOutboxConflict: sent.includesOutboxValidity });
      }
      else if (error instanceof ApiError && applyApiErrorToForm(error, form.setError, serverFields)) abandon();
      else if (interrupted()) setFailure({ error });
      throw error;
    } finally {
      if (coreRequest.current === request) coreRequest.current = null;
    }
  }
  const errors = form.formState.errors;
  const formRef = useRef<HTMLFormElement>(null);
  const attempts = form.formState.submitCount;
  useEffect(() => {
    if (!attempts || confirmation || savingParts || edit.isBlocked || !active.current) return;
    // Al cerrar el motivo, el diálogo primero le devuelve el foco a Guardar.
    const timer = setTimeout(() => {
      const field = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]:enabled');
      field?.focus({ preventScroll: true });
      field?.scrollIntoView({ block: "center" });
    }, 0);
    return () => clearTimeout(timer);
  }, [attempts, confirmation, savingParts, edit.isBlocked, active]);
  const [appName, senderName, logoUrl] = useWatch({ control: form.control, name: ["appName", "senderName", "emailLogoUrl"] });
  const partChanged = () => { abandon(); setFailure(undefined); };
  const bounds = validationConstraints.UpdatePlatformSettingsHttpRequest.maxOwnedOrganizations;
  const section = (key: string) => ({ id: "settings-" + key, "data-settings-section": key, tabIndex: -1 });
  const partsAt = (placement: "privacy" | "section") => moduleParts.filter((part) => part.placement === placement)
    .map((part) => {
      const content = <Suspense key={part.key} fallback={null}><part.Part register={registers.get(part.key) ?? (() => {})} onChange={partChanged} /></Suspense>;
      return placement === "section" ? <div key={part.key} {...section(part.key)}>{content}</div> : content;
    });
  return <>
    <Page title={t("platformSettings:title")} cover={{ leading: <Settings2 className="size-5" /> }}
      summary={<>{t("platformSettings:scope")}{isDirty ? <span className="ml-2 font-semibold">{t("platformSettings:unsaved")}</span> : null}</>}
      phoneSubtitle={t("platformSettings:administration")}
      backTo={phone ? { to: "/plataforma/mas", label: t("platformSettings:back") } : undefined}
      banner={phone && failure?.revealOutboxConflict ? <div className="contents" ref={revealOutboxConflict}>{edit.banner}</div> : edit.banner}
      actions={canManage ? <><Button type="button" variant="outline" disabled={savingParts} onClick={discard}>{t("platformSettings:discard")}</Button><Button type="submit" form="platform-settings-editor" disabled={!isDirty} pending={visiblyBusy} pendingLabel={t("platformSettings:saving")}>{t("platformSettings:save")}</Button></> : undefined}>
      {loadError ? <FormError message={apiErrorMessage(loadError, t)} /> : null}{edit.formError}
      {partial && Object.values(handles).some((part) => partial.pending.includes(part)) ?
        <p role="status">{partial.coreSaved ? t("platformSettings:partial") : t("platformSettings:partialModules")}</p> : null}
      {canManage ? null : <p role="status" className="text-sm text-[var(--t2)]">{t("platformSettings:readOnly")}</p>}
      <form ref={formRef} id="platform-settings-editor" noValidate aria-label={t("platformSettings:title")} onSubmit={(event) => { void submit(event); }} className="flex flex-col gap-3.5 [&_[data-settings-section]]:scroll-mt-24 max-md:[&_[data-settings-section]]:scroll-mt-40">
        <SettingsNavigation integrations={canManage} modules={moduleParts.filter((part) => part.placement === "section")} />
        <fieldset disabled={savingParts} className="m-0 flex min-w-0 flex-col gap-3.5 border-0 p-0">
        <fieldset disabled={!canManage} className="m-0 flex min-w-0 flex-col gap-3.5 border-0 p-0">
        <div {...section("registration")}><Section headingIcon={<Building2 className="size-4" />} title={t("platformSettings:signupTitle")} phone="inset"><SectionFields className="grid gap-3.5 lg:grid-cols-2 lg:gap-x-5">
          <FormField label={t("platformSettings:fields.consumerSignup")} error={errors.consumerSignup?.message}>
            <Picker value={consumer.field.value} onChange={(value) => { if (value === consumer.field.value) return; changed("consumerSignup"); consumer.field.onChange(value); }}
              options={(["Open", "Closed"] as const).map((value) => ({ value, label: t(`platformSettings:consumer.${value}.label`), description: t(`platformSettings:consumer.${value}.description`) }))} />
          </FormField>
          <FormField label={t("platformSettings:fields.businessSignup")} error={errors.businessSignup?.message}>
            <Picker value={business.field.value} onChange={(value) => { if (value === business.field.value) return; changed("businessSignup"); business.field.onChange(value); }}
              options={(["Open", "RequiresApproval", "Closed"] as const).map((value) => ({ value, label: t(`platformSettings:business.${value}.label`), description: t(`platformSettings:business.${value}.description`) }))} />
          </FormField>
          <FormField label={t("platformSettings:fields.maxOwnedOrganizations")} help={t("platformSettings:capHelp", { min: format.formatInteger(bounds.minimum), max: format.formatInteger(bounds.maximum) })} error={errors.maxOwnedOrganizations?.message}>
            <NumberField name={count.field.name} value={count.field.value} onChange={(value) => { changed("maxOwnedOrganizations"); count.field.onChange(value); }} />
          </FormField>
        </SectionFields></Section></div>
        <div {...section("contact")}><Section headingIcon={<Mail className="size-4" />} title={t("platformSettings:contactTitle")} phone="inset"><SectionFields className="grid gap-3.5 lg:grid-cols-2 lg:gap-x-5">
          <FormField required label={t("platformSettings:fields.salesEmail")} error={errors.salesEmail?.message}>
            <EmailField name={sales.field.name} value={sales.field.value} onChange={(value) => { changed("salesEmail"); sales.field.onChange(value); }} />
          </FormField>
          <FormField required label={t("platformSettings:fields.supportEmail")} error={errors.supportEmail?.message}>
            <EmailField name={support.field.name} value={support.field.value} onChange={(value) => { changed("supportEmail"); support.field.onChange(value); }} />
          </FormField>
        </SectionFields></Section></div>
        {/* Tablero Config-Plat-Base2: «Nombre y correos» (273) con «Así llega», y «Privacidad y retención» (272). */}
        <div {...section("mail")}><Section headingIcon={<MailOpen className="size-4" />} title={t("platformSettings:namesTitle")} phone="inset"><SectionFields className="grid gap-3.5 lg:grid-cols-2 lg:gap-x-5">
          <FormField required label={t("platformSettings:fields.appName")} help={t("platformSettings:help.appName", { max: format.formatInteger(emailNameMaxLength) })} error={errors.appName?.message}>
            <Input {...form.register("appName")} onChangeCapture={() => changed("appName")} maxLength={emailNameMaxLength} autoComplete="off" />
          </FormField>
          <FormField required label={t("platformSettings:fields.senderName")} help={t("platformSettings:help.senderName", { max: format.formatInteger(emailNameMaxLength) })} error={errors.senderName?.message}>
            <Input {...form.register("senderName")} onChangeCapture={() => changed("senderName")} maxLength={emailNameMaxLength} autoComplete="off" />
          </FormField>
          <FormField label={t("platformSettings:fields.emailLogoUrl")} help={t("platformSettings:help.emailLogoUrl")} error={errors.emailLogoUrl?.message}>
            <Input {...form.register("emailLogoUrl")} onChangeCapture={() => changed("emailLogoUrl")} type="url" inputMode="url" placeholder="https://" autoComplete="off" />
          </FormField>
          <EmailPreview appName={appName} senderName={senderName} senderAddress={settings.senderAddress} logoUrl={logoUrl} />
        </SectionFields></Section></div>
        <div {...section("privacy")}><Section headingIcon={<ShieldCheck className="size-4" />} title={t("platformSettings:privacyTitle")} help={t("platformSettings:privacyHelp")} phone="inset"><SectionFields className="grid gap-3.5 lg:grid-cols-2 lg:gap-x-5">
          {retentionFields.map((field) => <RetentionInput key={field} field={field} control={form.control} error={errors[field]?.message} onChange={() => changed(field)} />)}
          {partsAt("privacy")}
        </SectionFields></Section></div>
        </fieldset>
        <div {...section("outbox")}><OutboxValiditySection key={outboxFieldsKey} control={form.control} canManage={canManage}
          serverSupportsOutbox={Boolean(settings.outboxValidity)} errors={errors.outboxValidity}
          onChange={(field) => changed(`outboxValidity.${field}`)} /></div>
        {canManage && operator && <div {...section("integrations")} className="grid min-w-0 gap-4" onKeyDown={event => {
          if (event.key === "Enter" && event.target instanceof HTMLInputElement) event.preventDefault();
        }}>
          <OpenRouterConnectionProvider value={platformOpenRouter}>
            <OpenRouterConnection key={connectionKey} scope="platform" sessionKey={connectionKey}
              onDirty={setConnectionDirty} ref={retireConnection} />
          </OpenRouterConnectionProvider>
          <JiraConnection key={operator.id} ref={retireJira} operator={operator.id} onDirty={setJiraDirty} />
        </div>}
        {partsAt("section")}
        <fieldset {...section("limits")} disabled={!canManage} className="m-0 min-w-0 border-0 p-0">
        <RateLimitsSection control={form.control} errors={errors.rateLimits} onChange={(profile) => { abandon(); form.clearErrors(`rateLimits.${profile}`); setFailure(undefined); }} />
        </fieldset>
        </fieldset>
      </form>
    </Page>
    {confirmation && !edit.isBlocked ? <SettingsReasonConfirmation confirmation={confirmation} current={() => current(confirmation)}
      onClose={() => { if (choice.current === confirmation) abandon(); }} execute={(reason, reasonCurrent) => execute(confirmation, reason, reasonCurrent)} /> : null}
    {edit.leaveDialog}
  </>;
}

/** Un plazo de «Privacidad y retención» con su unidad y su (i) con el rango (272). */
function RetentionInput({ field, control, error, onChange }: { field: RetentionField; control: Control<SettingsForm>; error?: string; onChange: () => void }) {
  const { t } = useTranslation("platformSettings"); const format = useFormat();
  const value = useController({ control, name: field }); const { min, max } = retentionBounds[field];
  const unit = field === "loginAuditRetentionMonths" ? "units.months" : "units.days";
  return <FormField label={t(`fields.${field}`)} help={t(`help.${field}`, { min: format.formatInteger(min), max: format.formatInteger(max) })} error={error}>
    <NumberField name={value.field.name} value={value.field.value} unit={t(unit, { count: value.field.value ?? 2 })}
      onChange={(next) => { onChange(); value.field.onChange(next); }} />
  </FormField>;
}

function SettingsReasonConfirmation({ confirmation, current, onClose, execute }: { confirmation: SettingsConfirmation; current: () => boolean; onClose: () => void;
  execute: (reason: ReasonDialogValues, reasonCurrent: () => boolean) => Promise<VersionResponse> }) {
  const { t } = useTranslation(["platformSettings", "common"]);
  const { phone } = useAppChrome();
  const outboxDescriptionKey = phone
    ? "platformSettings:outboxValidity.confirmDescriptionPhone"
    : "platformSettings:outboxValidity.confirmDescription";
  const active = useMountedRef(); const revision = useRef(0); const [reasonRevision, setReasonRevision] = useState(0);
  const reasonValue = useRef(""); const submittedRevision = useRef<number | null>(null); const submission = useRef(0);
  const resource = useResourceAction<ReasonDialogValues>();
  return <div onSubmitCapture={() => { submittedRevision.current = revision.current; submission.current++; }} onChangeCapture={(event) => {
    if (event.target instanceof HTMLTextAreaElement && event.target.name === "reason") { reasonValue.current = event.target.value.trim(); revision.current++; setReasonRevision(revision.current); }
  }}>
    <ReasonDialog title={t("platformSettings:confirmTitle")} description={<><span className="mb-2 block font-semibold">{t("platformSettings:changes")}</span>
      {confirmation.changes.map((label) => <span key={label} className="block">{label}</span>)}
      <span className="mt-2 block">{t("platformSettings:confirmDescription")}</span>
      {confirmation.includesOutboxValidity ? <span className="mt-2 block">{t(outboxDescriptionKey)}</span> : null}</>} confirmLabel={t("platformSettings:confirm")} pendingLabel={t("platformSettings:saving")}
      queryRoot={platformSettingsKey} meta={resource.meta} onClose={onClose} mutationFn={async (values) => {
        const sentRevision = submittedRevision.current; const sentSubmission = submission.current;
        const valid = () => active.current && current() && reasonRevision === revision.current && sentRevision === revision.current && sentSubmission === submission.current && values.reason === reasonValue.current;
        const owner = resource.bindCallbacks(values, valid);
        try {
          if (!owner) throw new DOMException("", "AbortError");
          const response = await execute(values, owner.valid); owner.protect(); return response;
        } catch (error) { if (owner) owner.protect(); throw error; }
      }} onSuccess={() => {}}
      key={confirmation.draft} />
  </div>;
}
