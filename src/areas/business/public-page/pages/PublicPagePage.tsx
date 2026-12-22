import { validationConstraints } from "@/shared/api/generated/validation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PanelTop } from "lucide-react";
import { useCurrentUser } from "@/auth/useCurrentUser";
import { activeOrganization } from "@/tenancy/access";
import { GlobeIcon, MailIcon } from "@/shared/ui/icons";
import { useId, useState, type ComponentProps } from "react";
import { useController, useWatch } from "react-hook-form";
import { Trans, useTranslation } from "react-i18next";
import { z } from "zod";
import { ApiError } from "@/shared/api/ApiError";
import { apiErrorMessage, toastActionError } from "@/shared/api/errorMessage";
import { applyApiErrorToForm } from "@/shared/api/formErrors";
import type { PublicPageResponse, TenantSlugAvailability, UpdatePublicPageRequest } from "@/shared/api/types";
import { useDebouncedValue } from "@/shared/hooks/useDebouncedValue";
import { useEditForm } from "@/shared/hooks/useEditForm";
import { useEditPage } from "@/shared/hooks/useEditPage";
import { Button, buttonVariants } from "@/shared/ui/button";
import { ImportantNotice } from "@/shared/ui/ImportantNotice";
import { InfoButton } from "@/shared/ui/InfoButton";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { FormError } from "@/shared/ui/FormError";
import { FormField } from "@/shared/ui/FormField";
import { LoadErrorPage } from "@/shared/ui/LoadErrorPage";
import { Input } from "@/shared/ui/input";
import { phoneDraftFromE164, phoneE164FromDraft } from "@/shared/phone/phoneInput";
import { PhoneField, type PhoneDraft } from "@/shared/ui/fields/PhoneField";
import { FormSkeleton } from "@/shared/ui/FormSkeleton";
import { Page } from "@/shared/ui/Page";
import { PublicPageCard, publicPageBackdropClass } from "@/shared/ui/PublicPageCard";
import { Section, SectionFields } from "@/shared/ui/Section";
import { Switch } from "@/shared/ui/switch";
import { Textarea } from "@/shared/ui/textarea";
import { DateText } from "@/shared/ui/format/DateText";
import { initials } from "@/shared/lib/initials";
import { cn } from "@/shared/lib/utils";
import { toastError, toastSuccess } from "@/shared/ui/sonner";
import { publicSiteHost, publicSiteSuffix, publicSiteUrl } from "@/tenancy/publicSite";
import { checkOrganizationSlug, fetchPublicPage, publicPageQueryKey, setPublicPagePublished, slugAvailabilityQueryKey, updatePublicPage } from "../api/publicPage";

/// La página pública no tiene reglas propias en la pantalla: lo que el back rechaza de un dato va debajo de ese dato, y
/// lo demás (la dirección tomada, el logo), en la franja. El logo es lo que se ve, la imagen nueva o el pedido de quitarlo.
const pageFormSchema = z.object({
  slug: z.string(),
  name: z.string(),
  description: z.string(),
  contactEmail: z.string(),
  contactPhone: z.custom<PhoneDraft>().nullable(),
  address: z.string(),
  website: z.string(),
  logo: z.object({ dataUri: z.string().nullable(), base64: z.string().nullable(), contentType: z.string().nullable(), remove: z.boolean() }),
});
type PageForm = z.infer<typeof pageFormSchema>;

// Los errores de validación del back, en camelCase, a su campo.
const serverFields: Record<string, keyof PageForm> = {
  slug: "slug", name: "name", description: "description", contactEmail: "contactEmail", contactPhone: "contactPhone",
  "contactPhone.country": "contactPhone", "contactPhone.number": "contactPhone", address: "address", website: "website",
};

function valuesFromPage(page: PublicPageResponse): PageForm {
  return {
    slug: page.slug ?? "", name: page.name, description: page.description ?? "", contactEmail: page.contactEmail ?? "",
    contactPhone: phoneDraftFromE164(page.contactPhone), address: page.address ?? "", website: page.website ?? "",
    logo: { dataUri: page.logoDataUri ?? null, base64: null, contentType: null, remove: false },
  };
}

function pageRequest(values: PageForm, version: number): UpdatePublicPageRequest {
  return {
    slug: values.slug.trim(), name: values.name, description: values.description, contactEmail: values.contactEmail,
    contactPhone: values.contactPhone?.number.trim() ? { country: values.contactPhone.country, number: values.contactPhone.number } : null,
    address: values.address, website: values.website,
    logoBase64: values.logo.base64, logoContentType: values.logo.contentType, removeLogo: values.logo.remove, version,
  };
}

async function readImage(file: File): Promise<{ dataUri: string; base64: string }> {
  const dataUri = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("No se pudo leer la imagen"));
    reader.onerror = () => reject(new Error("No se pudo leer la imagen"));
    reader.readAsDataURL(file);
  });
  return { dataUri, base64: dataUri.slice(dataUri.indexOf(",") + 1) };
}

function slugStateText(state: TenantSlugAvailability | undefined, t: (key: string) => string): string | undefined {
  if (!state) return undefined;
  return t(`publicPage:slug.${state}`);
}

// El sufijo ocupa su ancho real, sin tapar lo escrito ni el error del servidor.
function PageAddressInput(props: ComponentProps<"input">) {
  const suffixId = useId();
  return <div className="flex items-stretch overflow-hidden rounded-lg border border-[var(--borde2)] focus-within:border-[var(--marca)] focus-within:ring-[3px] focus-within:ring-[var(--foco-halo)] has-[[aria-invalid=true]]:border-destructive max-md:rounded-xl">
    <Input {...props} aria-describedby={[props["aria-describedby"], suffixId].filter(Boolean).join(" ")}
      className="min-w-0 flex-1 rounded-none border-0 focus-visible:ring-0 max-md:rounded-none" />
    <span id={suffixId} className="flex max-w-[60%] items-center border-l border-[var(--borde)] bg-[var(--s2)] px-2 text-[0.8125rem] wrap-anywhere text-[var(--t2)] max-md:text-sm">{publicSiteSuffix}</span>
  </div>;
}

export function PublicPagePage() {
  const { t } = useTranslation(["publicPage", "common"]);
  const page = useQuery({ queryKey: publicPageQueryKey, queryFn: fetchPublicPage, meta: { silent: true, blocksView: true } });

  // «Criterio · Avisos» (Pantalla de error): la página no cargó y no hay nada que mostrar.
  if (page.isError && !page.data) return <LoadErrorPage onRetry={() => { void page.refetch(); }} />;
  if (!page.data) return <Page title={t("publicPage:title")}><FormSkeleton zones={3} /></Page>;
  return <PublicPageEditor page={page.data} loadError={page.error} reload={async () => (await page.refetch()).data} />;
}

/// La página pública de la organización (tableros Pagina-Org y M-Pagina-Org), como el editor de Roles: React Hook Form
/// con zod, la versión de `useEditForm`, y el 409, la franja y «¿Salir sin guardar?» de `useEditPage`. La publicación se aplica al momento, sin esperar a «Guardar cambios».
function PublicPageEditor({ page, loadError, reload }: { page: PublicPageResponse; loadError: unknown; reload: () => Promise<PublicPageResponse | undefined> }) {
  const { t } = useTranslation(["publicPage", "common"]);
  const client = useQueryClient();
  const { data: currentUser } = useCurrentUser();
  const organization = activeOrganization(currentUser)?.name;
  const visibleId = useId();
  const { form, version, resetTo, wrote } = useEditForm({ read: page, toValues: valuesFromPage, resolver: zodResolver(pageFormSchema) });
  const { errors } = form.formState;
  const slugField = useController({ control: form.control, name: "slug" });
  const phoneField = useController({ control: form.control, name: "contactPhone" });
  const [slug, name, description, contactEmail, contactPhone, address, website, logo] = useWatch({
    control: form.control, name: ["slug", "name", "description", "contactEmail", "contactPhone", "address", "website", "logo"],
  });
  const [failure, setFailure] = useState<unknown>();
  const isDirty = form.formState.isDirty;
  // Tableros Pagina-Org y Avisos: el 409 en su cartel, el error de guardado en la franja del formulario y «¿Salir sin
  // guardar?» antes de irse con cambios. La banda dice solo el estado (base de la 12).
  const edit = useEditPage({
    isDirty, error: failure,
    onSeeNew: () => { void reload().then((fresh) => { if (fresh) resetTo(fresh); setFailure(undefined); }); },
    onContinueEditing: () => setFailure(undefined),
  });
  const savedSlug = page.slug ?? "";
  const debouncedSlug = useDebouncedValue(slug.trim());
  const slugChanged = slug.trim() !== savedSlug;
  const checkSlug = slugChanged && slug.trim() === debouncedSlug && debouncedSlug.length > 0;
  const slugAvailability = useQuery({
    queryKey: slugAvailabilityQueryKey(debouncedSlug),
    queryFn: () => checkOrganizationSlug(debouncedSlug),
    enabled: checkSlug,
    meta: { silent: true },
  });
  const [previewOpen, setPreviewOpen] = useState(false);
  const [readingLogo, setReadingLogo] = useState(false);
  const [blockedInfoOpen, setBlockedInfoOpen] = useState(false);
  // El retiro se confirma para la dirección y versión que se mostraron al abrir el diálogo.
  const [retiring, setRetiring] = useState<Pick<PublicPageResponse, "slug" | "version"> | null>(null);
  const update = useMutation({
    mutationFn: ({ values, sentVersion }: { values: PageForm; sentVersion: number }) => updatePublicPage(pageRequest(values, sentVersion)),
    onSuccess: (result, { values, sentVersion }) => saved(values, sentVersion, result.version),
    onError: rejected,
  });
  // Tablero Pagina-Org: el interruptor de «Publicación» se aplica al momento, sin esperar a «Guardar cambios», sobre la
  // última lectura; si partió de lo que se está editando, la versión que respondió pasa a ser la base y lo escrito se
  // conserva.
  const publication = useMutation({
    mutationFn: async ({ published, sent }: { published: boolean; sent: number }) => {
      const { version: saved } = await setPublicPagePublished(published, { version: sent });
      return { sent, saved };
    },
    onSuccess: async ({ sent, saved }, { published }) => {
      toastSuccess(t(published ? "publicPage:published" : "publicPage:unpublished"));
      await client.invalidateQueries({ queryKey: publicPageQueryKey });
      wrote(sent, saved, client.getQueryData<PublicPageResponse>(publicPageQueryKey));
    },
    onError: (error) => toastActionError(error, t),
    // «Despublicar» espera la respuesta y se cierra con ella, sea cual sea («Criterio · Diálogos»).
    onSettled: () => setRetiring(null),
  });

  const blocked = page.publishBlockedAtUtc != null;
  const writing = update.isPending || publication.isPending;
  // «Criterio · Avisos»: lo que no se puede usar queda apagado y abre lo mismo que el ⓘ. La publicación se traba si la
  // plataforma la despublicó o si la página todavía no tiene una dirección guardada.
  const locked = blocked || !savedSlug;
  const slugState = checkSlug ? slugAvailability.data?.availability : undefined;

  async function chooseLogo(file: File | undefined) {
    if (!file || readingLogo || update.isPending) return;
    if (file.size > 512 * 1024 || !["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      toastError(t("publicPage:invalidLogo"));
      return;
    }
    try {
      setReadingLogo(true);
      const image = await readImage(file);
      form.setValue("logo", { dataUri: image.dataUri, base64: image.base64, contentType: file.type, remove: false }, { shouldDirty: true });
    } catch {
      toastError(t("publicPage:invalidLogo"));
    } finally {
      setReadingLogo(false);
    }
  }

  function rejected(error: unknown) {
    if (error instanceof ApiError && applyApiErrorToForm(error, form.setError, serverFields)) return;
    setFailure(error);
  }

  // La ficha queda limpia con lo guardado y la base es la versión que respondió el guardado (`useEditForm`).
  async function saved(values: PageForm, sentVersion: number, savedVersion: number) {
    setFailure(undefined);
    form.reset(values);
    toastSuccess(t("publicPage:saved"));
    await client.invalidateQueries({ queryKey: publicPageQueryKey });
    wrote(sentVersion, savedVersion, client.getQueryData<PublicPageResponse>(publicPageQueryKey));
  }

  const submit = form.handleSubmit((values) => {
    if (!isDirty || writing || readingLogo) return;
    setFailure(undefined);
    update.mutate({ values, sentVersion: version });
  });

  // «Descartar cambios» vuelve a la última lectura de lo guardado, con su versión.
  function discard() {
    resetTo(page);
    setFailure(undefined);
  }

  const stateText = t(blocked ? "publicPage:states.blocked" : page.isPublished ? "publicPage:states.published" : "publicPage:states.draft");
  const summary = <>{organization && <>{organization}{" · "}</>}<span>{stateText}</span></>;
  const savedHost = publicSiteHost(savedSlug);
  const publicationHint = blocked ? <Trans ns="publicPage" i18nKey="blockedOn" components={{ date: <DateText value={page.publishBlockedAtUtc} kind="date" /> }} />
    : !savedSlug ? t("publicPage:saveAddress")
    : page.isPublished ? t("publicPage:visibleToAll") : t("publicPage:publishSaved");

  return <>
    <Page
      title={t("publicPage:title")}
      banner={edit.banner}
      summary={summary}
      footerActions
      cover={{ leading: <PanelTop className="size-5" /> }}
      phoneSubtitle={stateText}
      phoneBody="gray"
      barAction={page.isPublished && page.slug
        ? { label: t("publicPage:view"), href: publicSiteUrl(page.slug) }
        : { label: t("publicPage:preview"), onClick: () => setPreviewOpen(true) }}
      actions={<>
        <Button type="button" variant="outline" disabled={writing || readingLogo} onClick={discard}>{t("publicPage:discard")}</Button>
        <Button type="submit" form="public-page-editor" disabled={!isDirty} pending={writing || readingLogo}
          pendingLabel={readingLogo ? t("common:states.loading") : undefined}>{t("publicPage:save")}</Button>
      </>}
    >
      {/* Tablero M-Pagina-Org: los campos van adentro de la tarjeta blanca, uno debajo del otro. */}
      <form id="public-page-editor" noValidate aria-label={t("publicPage:title")} onSubmit={(event) => { void submit(event); }} className="@container flex flex-col gap-4 max-md:gap-3">
        {loadError ? <FormError message={apiErrorMessage(loadError, t)} /> : null}
        {/* La franja del error de guardado; en el teléfono va en la banda debajo de la barra (M-Pagina-Org, v106). */}
        {edit.formError}
        {page.isPublished && slugChanged && savedSlug && <p role="status" className="wrap-anywhere rounded-xl bg-[var(--marca-t)] px-4 py-3 text-sm text-[var(--marca-tx)] max-md:mx-4">
          {t("publicPage:addressPending", { host: savedHost })}
        </p>}
        <Section title={t("publicPage:publicationTitle")}>
          {/* Pagina-Org (.w-it): la fila mide 56 como mínimo, con el interruptor a 12 del borde. */}
          <div className="flex min-h-14 items-center gap-3 py-1.5 pr-3 pl-5 max-md:py-2 max-md:pr-3.5 max-md:pl-4">
            <GlobeIcon className="size-4 shrink-0 text-[var(--t3)] max-md:hidden" />
            {/* Pagina-Org (.o-fila-tit, .o-i): la ⓘ va a 6 de la dirección, en su grupo; con los 12 del interruptor, en el
                teléfono la dirección se cortaba. */}
            <div className="min-w-0">
              <span className="flex min-w-0 items-center gap-1.5">
                <span id={visibleId} className="min-w-0 wrap-anywhere text-[0.8125rem] font-medium text-[var(--t1)] max-md:text-[0.96875rem]">{savedSlug ? t("publicPage:visibleAt", { host: savedHost }) : t("publicPage:missingAddress")}</span>
                {locked ? <InfoButton label={t("publicPage:blockedInfo")} onClick={() => setBlockedInfoOpen(true)} /> : null}
              </span>
              <span className="block text-[0.8125rem] text-[var(--t2)]">{publicationHint}</span>
            </div>
            {/* Trabado, el interruptor se ve apagado pero se puede tocar: abre el aviso, como la ⓘ, y no publica. */}
            <Switch className="ml-auto" aria-labelledby={visibleId} checked={page.isPublished} disabled={!locked && writing}
              aria-disabled={locked || undefined}
              onClick={(event) => { if (!locked) return; event.preventDefault(); setBlockedInfoOpen(true); }}
              onCheckedChange={(checked) => { if (checked) publication.mutate({ published: true, sent: page.version }); else setRetiring({ slug: page.slug, version: page.version }); }} />
          </div>
        </Section>

        <fieldset disabled={update.isPending} className="grid min-w-0 grid-cols-1 items-start gap-4 @4xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] max-md:mx-4 max-md:gap-3">
          <Section title={t("publicPage:pageTitle")} headingIcon={<PanelTop className="size-4" />}>
            <div className="flex min-h-14 flex-wrap items-center gap-3 border-b border-[var(--borde)] px-4 py-1.5 md:px-5 max-md:min-h-0 max-md:gap-3.5 max-md:border-0 max-md:px-4 max-md:pt-3.5 max-md:pb-0">
              {/* Pagina-Org (.o-logo-chico): el logo de 40, con radio 10 y la sigla en 14. */}
              {logo.dataUri ? <img src={logo.dataUri} alt={t("publicPage:logoAlt")} className="size-10 rounded-[0.625rem] object-contain max-md:size-14 max-md:rounded-[0.875rem]" />
                : <span aria-hidden="true" className="flex size-10 items-center justify-center rounded-[0.625rem] bg-[var(--marca-t)] text-[0.875rem] font-bold text-[var(--marca-tx)] max-md:size-14 max-md:rounded-[0.875rem] max-md:bg-[var(--marca)] max-md:text-[1.125rem] max-md:font-bold max-md:text-[var(--superficie)]">{initials(name)}</span>}
              <div className="min-w-0 flex-1 basis-32 text-[0.8125rem] text-[var(--t2)]">
                <span className="block font-medium text-[var(--t1)]">{t("publicPage:logoTitle")}</span>
                {t("publicPage:logoHint")}
              </div>
              <span className="ml-auto flex flex-wrap items-center gap-2 max-md:ml-0">
                {logo.dataUri ? <Button type="button" disabled={readingLogo} variant="outline" size="sm" className="max-md:h-10 max-md:rounded-[0.625rem] max-md:px-3.5 max-md:text-[0.875rem]"
                  onClick={() => form.setValue("logo", { dataUri: null, base64: null, contentType: null, remove: true }, { shouldDirty: true })}>{t("publicPage:removeLogo")}</Button> : null}
                {/* Tablero Pagina-Org: «Subir imagen» es el botón chico con borde, como «Quitar logo». */}
                <label className={cn(buttonVariants({ variant: "outline", size: "sm" }), "cursor-pointer focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--foco)] max-md:h-10 max-md:rounded-[0.625rem] max-md:px-3.5 max-md:text-[0.875rem]")}>
                  {t("publicPage:uploadLogo")}
                  <input type="file" disabled={readingLogo} accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(event) => { void chooseLogo(event.target.files?.[0]); }} />
                </label>
              </span>
            </div>
            <SectionFields className="grid grid-cols-1 gap-3 max-md:gap-3.5">
              <div className="flex flex-col gap-1.5">
                <FormField label={t("publicPage:fields.slug")} required error={errors.slug?.message}>
                  <PageAddressInput name={slugField.field.name} value={slugField.field.value} onBlur={slugField.field.onBlur}
                    maxLength={validationConstraints.UpdatePublicPageHttpRequest.slug.maxLength} autoComplete="off"
                    onChange={(event) => slugField.field.onChange(event.target.value.toLowerCase())} />
                </FormField>
                {slugState ? <p className={`text-[0.8125rem] ${slugState === "Available" ? "text-[var(--ok)]" : "text-[var(--peligro)]"}`}>{slugStateText(slugState, t)}</p> : null}
              </div>
              <FormField label={t("publicPage:fields.name")} required error={errors.name?.message}><Input {...form.register("name")} maxLength={validationConstraints.UpdatePublicPageHttpRequest.name.maxLength} /></FormField>
              <FormField label={t("publicPage:fields.description")} error={errors.description?.message}><Textarea {...form.register("description")} maxLength={validationConstraints.UpdatePublicPageHttpRequest.description.maxLength} /></FormField>
            </SectionFields>
          </Section>

          <Section title={t("publicPage:contactTitle")} headingIcon={<MailIcon className="size-4" />}>
            <SectionFields className="grid grid-cols-1 gap-3 max-md:gap-3.5">
              <FormField label={t("publicPage:fields.email")} error={errors.contactEmail?.message}><Input type="email" {...form.register("contactEmail")} maxLength={validationConstraints.UpdatePublicPageHttpRequest.contactEmail.maxLength} /></FormField>
              <FormField label={t("publicPage:fields.phone")} error={errors.contactPhone?.message}><PhoneField value={phoneField.field.value} onChange={phoneField.field.onChange} /></FormField>
              <FormField label={t("publicPage:fields.address")} error={errors.address?.message}><Input {...form.register("address")} maxLength={validationConstraints.UpdatePublicPageHttpRequest.address.maxLength} /></FormField>
              <FormField label={t("publicPage:fields.website")} error={errors.website?.message}><Input type="url" {...form.register("website")} maxLength={validationConstraints.UpdatePublicPageHttpRequest.website.maxLength} /></FormField>
            </SectionFields>
          </Section>
        </fieldset>
      </form>
    </Page>

    <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
      {/* Tableros Pagina-Org y M-Pagina-Org («Borrador: vista previa», v107): el diálogo de 640 (la excepción de «Criterio ·
          Diálogos») con la tarjeta de la página pública tal cual, sobre su fondo, y «Cerrar»; en el teléfono, la hoja
          desde abajo. Muestra lo que está escrito, aunque todavía no esté guardado. En el teléfono (v108) la hoja arranca
          debajo de la barra de estado, a 52 de arriba, y se desplaza solo el cuerpo: el título y «Cerrar» quedan quietos. */}
      <DialogContent size="preview" className="max-md:top-13 max-md:flex max-md:flex-col max-md:overflow-hidden">
        <DialogHeader><DialogTitle>{t("publicPage:preview")}</DialogTitle><DialogDescription className="sr-only">{t("publicPage:previewDescription")}</DialogDescription></DialogHeader>
        <div data-slot="preview-body" className="max-md:min-h-0 max-md:flex-1 max-md:overflow-y-auto max-md:pt-2 max-md:pb-4">
          <div className={cn(publicPageBackdropClass, "flex justify-center px-10 py-6 max-md:p-4")}>
            <PublicPageCard page={{ name, description, contactEmail, address, website, logoDataUri: logo.dataUri, contactPhone: phoneE164FromDraft(contactPhone) }} />
          </div>
        </div>
        <DialogFooter><Button type="button" onClick={() => setPreviewOpen(false)}>{t("common:actions.close")}</Button></DialogFooter>
      </DialogContent>
    </Dialog>

    {/* Tablero Pagina-Org (despublicada, aviso abierto): el aviso importante compartido. */}
    {blocked ? <ImportantNotice open={blockedInfoOpen} onOpenChange={setBlockedInfoOpen} title={t("publicPage:blockedTitle")}
      reason={page.publishBlockedReason ?? t("publicPage:blockedFallback")}
      detail={<Trans ns="publicPage" i18nKey="blockedOn" components={{ date: <DateText value={page.publishBlockedAtUtc} kind="date" /> }} />}
      steps={[t("publicPage:blockedStep1"), t("publicPage:blockedStep2")]} />
      // Sin dirección guardada: el mismo aviso importante, con el motivo y los pasos para publicarla.
      : <ImportantNotice open={blockedInfoOpen} onOpenChange={setBlockedInfoOpen} title={t("publicPage:noAddressTitle")}
        reason={t("publicPage:noAddressReason")} steps={[t("publicPage:noAddressStep1"), t("publicPage:noAddressStep2")]} />}

    <ConfirmDialog open={retiring !== null} onOpenChange={(open) => { if (!open) setRetiring(null); }} title={t("publicPage:unpublishTitle")}
      description={t("publicPage:unpublishDescription", { host: publicSiteHost(retiring?.slug ?? savedSlug) })} confirmLabel={t("publicPage:unpublish")} destructive
      pending={publication.isPending} pendingLabel={t("publicPage:unpublishing")}
      onConfirm={() => { if (retiring) publication.mutate({ published: false, sent: retiring.version }); }} />
    {edit.leaveDialog}
  </>;
}
