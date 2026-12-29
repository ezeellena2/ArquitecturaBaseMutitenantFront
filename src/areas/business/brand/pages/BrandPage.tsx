/** MO1–3. Se compara una copia local. Solo Guardar y Deshacer escriben, con la versión de la que partió la elección. */
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PanelsTopLeft, Type } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useController } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router";
import { currentUserQueryKey, useCurrentUser } from "@/auth/useCurrentUser";
import { permissionsOf, usePermissions } from "@/auth/usePermissions";
import { ApiError } from "@/shared/api/ApiError";
import { isPermissionLossError } from "@/shared/api/errorMessage";
import { applyApiErrorToForm } from "@/shared/api/formErrors";
import type { MeResponse, OrganizationBrandResponse } from "@/shared/api/types";
import {
  AssistantProposalMark, AssistantProposalReturn, assistantProposalParam, useAssistantProposal, useAssistantProposalFieldReview, useAssistantProposalQuery,
  useDropAssistantProposal, useLoadAssistantProposalOnce,
} from "@/shared/assistant-actions";
import { BrandPreview } from "@/shared/brand/BrandPreview";
import { brandFonts, brandFontStack, resolveBrandFont } from "@/shared/brand/fonts";
import { useFormat } from "@/shared/format/useFormat";
import { useEditForm } from "@/shared/hooks/useEditForm";
import { useEditPage } from "@/shared/hooks/useEditPage";
import { useMountedRef } from "@/shared/hooks/useMountedRef";
import { Banner } from "@/shared/ui/Banner";
import { Button } from "@/shared/ui/button";
import { ForbiddenPage } from "@/shared/ui/ForbiddenPage";
import { FormField } from "@/shared/ui/FormField";
import { FormSkeleton } from "@/shared/ui/FormSkeleton";
import { LoadErrorPage } from "@/shared/ui/LoadErrorPage";
import { Page } from "@/shared/ui/Page";
import { Picker } from "@/shared/ui/Picker";
import { Section, SectionFields } from "@/shared/ui/Section";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { PaletteIcon } from "@/shared/ui/icons";
import { dismissToast, toastSuccess } from "@/shared/ui/sonner";
import { activeOrganization, homeOf } from "@/tenancy/access";
import { brandKey, brandReadKey, fetchBrand, saveBrand } from "../api/brand";
import { BrandColors } from "../components/BrandColors";
import { BrandHistory } from "../components/BrandHistory";
import { brandSchema, brandValues, extras, fromProposal, pieces, proposalBase, type BrandValues, type Piece } from "../lib/brandValues";

const options = brandFonts.map(({ key, label }) => ({ value: key, label }));
const serverFields = { font: "font", ...Object.fromEntries(pieces.map((key) => ["colors." + key, `colors.${key}` as const])) } as const;
type Write = { values: BrandValues; previous: BrandValues; version: number; undo?: boolean };

export function BrandPage() {
  const { t } = useTranslation("brand");
  const { data: me } = useCurrentUser();
  const { can } = usePermissions();
  const readOnly = !can("settings.manage");
  const ready = me?.access === "business" && Boolean(me.activeTenantId);
  const query = useQuery({ queryKey: brandReadKey(me?.id, me?.activeTenantId), queryFn: fetchBrand,
    enabled: ready, meta: { silent: true, blocksView: true } });
  if (isPermissionLossError(query.error)) return <ForbiddenPage homePath={homeOf("business")} screen={t("title")} />;
  if ((query.isError && !query.data) || (query.data && query.data.id !== me?.activeTenantId)) {
    return <LoadErrorPage onRetry={() => { void query.refetch(); }} />;
  }
  if (!ready || !query.data) return <Page title={t("title")}><FormSkeleton zones={3} /></Page>;

  return <Editor key={[me.id, me.activeTenantId, readOnly].join(":")} account={me.id} read={query.data} readOnly={readOnly}
    organization={activeOrganization(me)?.name ?? ""} reload={async () => {
      const result = await query.refetch();
      return result.isSuccess && result.data.id === me.activeTenantId ? result.data : undefined;
    }} />;
}

function Editor({ account, read, readOnly, organization, reload }: {
  account: string;
  read: OrganizationBrandResponse;
  readOnly: boolean;
  organization: string;
  reload: () => Promise<OrganizationBrandResponse | undefined>;
}) {
  const { t } = useTranslation("brand");
  const { phone } = useAppChrome();
  const format = useFormat();
  const client = useQueryClient();
  const mounted = useMountedRef();
  const current = useMemo(() => brandValues(read), [read]);
  const { form, version, resetTo } = useEditForm<OrganizationBrandResponse, BrandValues>({ read, toValues: brandValues, resolver: zodResolver(brandSchema) });
  const colors = useController({ control: form.control, name: "colors" }).field.value;
  const font = useController({ control: form.control, name: "font" }).field.value;
  const { errors, isDirty: modified } = form.formState;
  const [invalid, setInvalid] = useState<Partial<Record<Piece, boolean>>>({});
  const invalidCode = Object.values(invalid).some(Boolean);
  const [failure, setFailure] = useState<unknown>();
  const [expanded, setExpanded] = useState(false);
  const [compare, setCompare] = useState(false);
  const [revision, setRevision] = useState(0);
  const [loaded, setLoaded] = useState<{ name: string; previous?: BrandValues }>();
  const [undo, setUndo] = useState<Write>();
  const isDirty = !readOnly && (modified || invalidCode);
  // Un ejemplo igual a lo guardado deja Guardar apagado, pero todavía puede tapar un borrador.
  const hasDraft = isDirty || Boolean(loaded?.previous);
  const dropProposal = useDropAssistantProposal();
  const base = useMemo(() => proposalBase(current), [current]);
  const [params] = useSearchParams();
  // El id de una propuesta puede seguir en la URL. Solo se carga después de comprobarla en la sesión de ahora.
  const proposalId = readOnly ? null : params.get(assistantProposalParam);
  const checked = useAssistantProposalQuery(proposalId);
  const proposal = useAssistantProposal("brand.edit@1", fromProposal, base, undefined, { readOnMount: false });
  const candidate = proposalId && checked.isFetchedAfterMount && checked.isSuccess && proposal.status === "ready"
    && proposal.proposal.target?.id === read.id ? proposal : undefined;
  const [reviewed, setReviewed] = useState<{ id: string; incorporated: boolean }>();
  const proposing = reviewed?.incorporated && reviewed.id === candidate?.proposalId ? candidate : undefined;
  const checking = Boolean(proposalId && (!checked.isFetchedAfterMount || (candidate && reviewed?.id !== candidate.proposalId)));
  const review = useAssistantProposalFieldReview();
  const fontReview = review([proposing?.doubtOf("font")]);

  const allowed = useCallback(() => {
    const session = client.getQueryData<MeResponse>(currentUserQueryKey);
    const rights = permissionsOf(session);
    return mounted.current && session?.access === "business" && session.id === account && session.activeTenantId === read.id
      && rights.can("settings.read") && rights.can("settings.manage");
  }, [client, mounted, account, read.id]);

  function clearDraft() {
    setInvalid({});
    setUndo(undefined);
    setCompare(false);
    setRevision((value) => value + 1);
    setLoaded(undefined);
    setFailure(undefined);
    form.clearErrors();
  }

  function discard(next: OrganizationBrandResponse) {
    clearDraft();
    resetTo(next);
    dropProposal();
  }

  const edit = useEditPage({
    isDirty: hasDraft, error: failure,
    onSeeNew: () => { void reload().then((fresh) => { if (mounted.current && fresh) discard(fresh); }); },
    onContinueEditing: () => setFailure(undefined),
  });

  function replace(values: BrandValues, name?: string) {
    const previous = loaded?.previous ?? (modified ? { colors, font } : undefined);
    clearDraft();
    if (name) setLoaded({ name, previous });
    form.setValue("colors", values.colors, { shouldDirty: true });
    form.setValue("font", values.font, { shouldDirty: true });
    if (extras.some((piece) => colors[piece] !== values.colors[piece])) setExpanded(true);
  }

  const save = useMutation({
    mutationFn: (operation: Write) => saveBrand({ ...operation.values, version: operation.version }),
    onError: (error) => {
      if (!mounted.current) return;
      if (error instanceof ApiError && error.errors) {
        if (extras.some((piece) => error.errors?.["colors." + piece])) setExpanded(true);
        if (applyApiErrorToForm(error, form.setError, serverFields)) return;
      }
      setFailure(error);
    },
    onSuccess: async (result, operation) => {
      if (!allowed()) return;
      if (!operation.undo && proposing) void proposing.markApplied(result.version);
      clearDraft();
      resetTo({ ...read, ...operation.values, version: result.version });
      if (operation.undo) toastSuccess(t("saved"));
      else setUndo({ version: result.version, previous: operation.values, values: operation.previous, undo: true });
      await Promise.all([client.invalidateQueries({ queryKey: currentUserQueryKey }), client.invalidateQueries({ queryKey: brandKey })]);
    },
  });

  const { mutate, isPending } = save;
  // Tras una lectura fallida puede llegar un reintento cuando la persona ya está editando.
  // Solo se identifica y se marca como aplicada la propuesta que efectivamente entró al formulario.
  useLoadAssistantProposalOnce(candidate, ({ proposalId: id, formValues }) => {
    const incorporated = !hasDraft && !isPending;
    if (incorporated) replace(formValues);
    setReviewed({ id, incorporated });
  });

  // No se ofrece Deshacer de otra sesión o sobre cambios sin guardar. La escritura conserva la versión exacta del guardado.
  const observed = useRef(read);
  useEffect(() => {
    if (observed.current === read || isPending) return;
    observed.current = read;
    // Una escritura desde otro canal puede llegar por la relectura. Nunca se promueve su versión sobre un borrador.
    if (version !== read.version && !hasDraft) resetTo(read);
  }, [read, isPending, hasDraft, version, resetTo]);
  useEffect(() => {
    if (!undo || isPending || isDirty || readOnly || version !== undo.version) return;
    const id = "brand-" + read.id;
    let active = true;
    toastSuccess(t("saved"), { id, action: { label: t("undo"), onClick: () => {
      if (active && allowed()) mutate(undo);
      setUndo(undefined);
    } } });
    return () => { active = false; dismissToast(id); };
  }, [undo, isPending, isDirty, readOnly, read.id, t, allowed, mutate, version]);

  const disabled = readOnly || isPending || checking;
  const submit = form.handleSubmit((values) => {
    if (disabled || !isDirty || !edit.canAct() || !allowed()) return;
    if (invalidCode) {
      for (const piece of pieces) if (invalid[piece]) form.setError(`colors.${piece}`, { message: t("invalid") });
      return;
    }
    setUndo(undefined);
    mutate({ values, version, previous: current });
  });
  const selected = compare && isDirty ? current : { colors, font };
  const summary = read.savedAtUtc ? t("modified", { date: format.formatDateTime(read.savedAtUtc), name: read.savedBy }) : t("factory");
  const changed = proposing && proposing.proposal.baseVersion != null && proposing.proposal.baseVersion !== read.version;
  const comparing = isDirty ? <div className="w-44 max-w-full">
    <SegmentedControl fullWidth aria-label={t("preview.compare")} options={[
      { key: "new", label: t("preview.new"), pressed: !compare, onSelect: () => setCompare(false) },
      { key: "current", label: t("preview.current"), pressed: compare, onSelect: () => setCompare(true) },
    ]} />
  </div> : undefined;

  return <>
    <Page title={t("title")} titleAside={proposing ? <AssistantProposalMark /> : undefined}
      cover={{ leading: <PaletteIcon className="size-5" /> }} banner={edit.banner} phoneSubtitle={organization}
      summary={phone ? summary : [organization, summary].join(" · ")} footerActions phoneBody="gray"
      actions={!readOnly ? <>
        <Button type="button" variant="outline" disabled={disabled} onClick={() => discard(read)}>{t("discard")}</Button>
        <Button type="submit" form="brand-editor" disabled={!isDirty} pending={isPending || checking}
          pendingLabel={checking ? t("save") : undefined}>{t("save")}</Button>
      </> : undefined}>
      <div className="@container flex flex-col gap-3.5 max-md:mx-3 max-md:mt-3">
        {edit.formError}
        {readOnly ? <Banner>{t("readOnly")}</Banner> : null}
        {changed ? <Banner tone="warning">{t("proposalChanged")}</Banner> : null}
        {loaded && hasDraft ? <Banner>{t(isDirty ? "loaded" : "matchesCurrent", { name: loaded.name })} {loaded.previous ?
          <Button type="button" variant="link" disabled={disabled} onClick={() => replace(loaded.previous!)}>{t("backToDraft")}</Button> : null}</Banner> : null}
        <div className="grid min-w-0 items-start gap-3.5 @min-[49rem]:grid-cols-[minmax(0,1.13fr)_minmax(0,1fr)]">
          <div className="sticky top-[calc(3.75rem+env(safe-area-inset-top))] z-10 min-w-0 bg-[var(--s2)] md:static md:bg-transparent @min-[49rem]:order-last @min-[49rem]:sticky @min-[49rem]:top-3 [@media(max-height:600px)]:static">
            <Section title={t("preview.title")} headingIcon={<PanelsTopLeft className="size-4" />} tools={comparing}>
              <div className="p-3.5 max-md:p-2">
                <p className="mb-2 text-[0.8125rem] text-[var(--t2)]">{t(isDirty && !compare ? "preview.private" : "preview.live")}</p>
                <BrandPreview {...selected} organization={organization} />
              </div>
            </Section>
          </div>
          <form id="brand-editor" aria-label={t("title")} noValidate onSubmit={(event) => { void submit(event); }}
            className="grid min-w-0 gap-3.5 max-md:[&_:focus]:scroll-mt-[24rem]">
            <BrandColors colors={colors} errors={errors.colors} readOnly={readOnly} disabled={disabled}
              expanded={expanded} onExpand={(open) => { if (open || !extras.some((piece) => invalid[piece])) setExpanded(open); }}
              revision={revision} doubtOf={proposing?.doubtOf}
              onValidity={(piece, valid) => { setUndo(undefined); setInvalid((last) => ({ ...last, [piece]: !valid })); }}
              onChange={(piece, value) => {
                setCompare(false);
                form.clearErrors(`colors.${piece}`);
                form.setValue("colors", { ...colors, [piece]: value }, { shouldDirty: true });
              }}
              onExample={(next, name) => replace({ colors: next, font }, name)} />
            <Section title={t("font")} headingIcon={<Type className="size-4" />}>
              <SectionFields className="grid gap-3">
                <FormField label={t("font")} warning={fontReview?.warning} error={errors.font?.message}>
                  <Picker options={options} value={font} disabled={disabled} adornment={fontReview?.adornment} className={fontReview?.className}
                    onChange={(value) => { setUndo(undefined); setCompare(false); form.clearErrors("font"); form.setValue("font", resolveBrandFont(value), { shouldDirty: true }); }} />
                </FormField>
                <p className="text-sm text-[var(--t2)]" style={{ fontFamily: brandFontStack(font) }}>
                  <b>{t("sampleTitle")}</b><br />{t("sample")}
                </p>
              </SectionFields>
            </Section>
            <BrandHistory revisions={read.revisions} readOnly={readOnly} pending={isPending || checking} onUse={replace} />
            {proposing ? <AssistantProposalReturn disabled={isPending} /> : null}
          </form>
        </div>
      </div>
    </Page>
    {edit.leaveDialog}
  </>;
}
