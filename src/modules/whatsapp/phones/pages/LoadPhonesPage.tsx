import { Building2, ListChecks, Phone } from "lucide-react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { TFunction } from "i18next";
import { useMemo, useRef, useState, type ChangeEvent } from "react";
import { useController, useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { toastSuccess } from "@/shared/ui/sonner";
import { z } from "zod";
import { actionErrorMessage } from "@/shared/api/errorMessage";
import { validationConstraints } from "@/shared/api/generated/validation";
import { companyOptions, roleOptions, usersQueryRoot } from "@/shared/api/resourceOptions";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import { useRetryAfterCountdown } from "@/shared/api/useRetryAfterCountdown";
import { useFormat } from "@/shared/format/useFormat";
import { useBreadcrumbLeaf } from "@/shared/hooks/useBreadcrumbLeaf";
import { useResourceOptions } from "@/shared/hooks/useResourceOptions";
import { useUnsavedWork } from "@/shared/hooks/useUnsavedWork";
import { phoneCountryOptions } from "@/shared/phone/countries";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { ChoiceSheet, CheckRow, RadioRow } from "@/shared/ui/app/ChoiceSheet";
import { SettingsItem } from "@/shared/ui/app/SettingsGroup";
import { Button } from "@/shared/ui/button";
import { CheckboxField } from "@/shared/ui/CheckboxField";
import { PagedTable } from "@/shared/ui/PagedTable";
import { FormError } from "@/shared/ui/FormError";
import { FormField } from "@/shared/ui/FormField";
import { Page } from "@/shared/ui/Page";
import { RemoteOptionFooter, RemoteOptionSearch } from "@/shared/ui/RemoteOptionControls";
import { Picker } from "@/shared/ui/Picker";
import { Section, SectionFields } from "@/shared/ui/Section";
import { Textarea } from "@/shared/ui/textarea";
import type { WhatsAppPhoneImportPreviewRequest, WhatsAppPhoneImportPreviewResponse, WhatsAppPhoneImportRequest } from "../../api/types";
import { importPhones, previewPhoneImport } from "../api/phoneImports";
import { createPhoneImportColumns, phoneImportPhoneRow } from "../columns";
import { isConsentRequired, phoneImportErrorMessage } from "../errors";
import { phoneInputs, phoneLines, phoneLinesFromFile } from "../lib/phoneLines";

const usersPath = "/org/usuarios";
// «Ninguna» en el desplegable de Empresa: la empresa es opcional.
const noCompany = "none";
const maxPhones = validationConstraints.WhatsAppPhoneImportHttpRequest.phones.maxItems;

/// Se revisa al tocar «Revisar»: al menos un teléfono y hasta 200 (el tope del contrato).
function loadPhonesSchema(t: TFunction) {
  return z.object({
    text: z.string().superRefine((text, context) => {
      const count = phoneLines(text).length;
      if (count === 0) context.addIssue({ code: "custom", message: t("whatsapp:phones.form.phonesRequired") });
      else if (count > maxPhones) context.addIssue({ code: "custom", message: t("whatsapp:phones.form.tooMany", { count, max: maxPhones }) });
    }),
    companyId: z.string(),
    roleIds: z.array(z.string()),
  });
}

type LoadPhonesForm = z.input<ReturnType<typeof loadPhonesSchema>>;

/// Otro envío con lo mismo conserva la clave; con otra empresa, otros roles u otros teléfonos, va con una nueva.
function sameImport(previous: WhatsAppPhoneImportRequest, next: WhatsAppPhoneImportRequest): boolean {
  const phones = (request: WhatsAppPhoneImportRequest) => request.phones ?? [];
  const roles = (request: WhatsAppPhoneImportRequest) => request.roleIds ?? [];
  return previous.companyId === next.companyId && previous.consentConfirmed === next.consentConfirmed
    && roles(previous).length === roles(next).length && roles(previous).every((id, index) => id === roles(next)[index])
    && phones(previous).length === phones(next).length
    && phones(previous).every((phone, index) => phone.country === phones(next)[index]?.country && phone.number === phones(next)[index]?.number);
}

/// «6 teléfonos · 2 ya son miembros · 3 invitaciones · 1 inválido», con los conteos del back y sin los que son cero.
function previewSummary(preview: WhatsAppPhoneImportPreviewResponse, t: TFunction, short: boolean): string {
  const parts = [t("whatsapp:phones.summary.phones", { count: preview.rows.length })];
  if (!short && preview.alreadyMembers > 0) parts.push(t("whatsapp:phones.summary.members", { count: preview.alreadyMembers }));
  if (preview.invites > 0) parts.push(t("whatsapp:phones.summary.invites", { count: preview.invites }));
  if (!short && preview.invalid > 0) parts.push(t("whatsapp:phones.summary.invalid", { count: preview.invalid }));
  return parts.join(" · ");
}

/**
 * «Cargar teléfonos de empleados» (tableros WA-Telefonos y M-WA-Telefonos), desde Usuarios: se pegan o se suben hasta
 * 200 teléfonos, cada uno con su país, con la empresa y los roles opcionales de los que se invitan. «Revisar» muestra qué
 * va a pasar con cada uno —ya es miembro (queda vinculado), se invita por WhatsApp o es un número inválido— sin decir
 * nunca si un número tiene cuenta (ADR 0038, precisión del 11/10), y confirmar vincula e invita de una vez.
 */
export function LoadPhonesPage() {
  const { t } = useTranslation(["whatsapp", "common"]);
  const { phone } = useAppChrome();
  const narrow = useMediaQuery("(max-width: 1279px)", { ignorePrint: true });
  const navigate = useNavigate();
  const client = useQueryClient();
  const format = useFormat();
  useBreadcrumbLeaf(t("whatsapp:phones.breadcrumb"));
  const schema = useMemo(() => loadPhonesSchema(t), [t]);
  const form = useForm<LoadPhonesForm>({ resolver: zodResolver(schema), defaultValues: { text: "", companyId: "", roleIds: [] } });
  useUnsavedWork(form.formState.isDirty);
  const company = useController({ control: form.control, name: "companyId" });
  const roleIds = useController({ control: form.control, name: "roleIds" });
  const text = useWatch({ control: form.control, name: "text" });
  const lines = phoneLines(text);
  const companies = useResourceOptions(companyOptions);
  const companyRoles = useResourceOptions(roleOptions("Company", company.field.value || undefined), Boolean(company.field.value));
  const roles = companyRoles.items.filter((role) => role.scope === "AnyCompany" || role.companyId === company.field.value);
  // Tablero M-WA-Telefonos: en el teléfono, «Empresa» y «Roles» son filas con › que abren una hoja para elegir.
  const [sheet, setSheet] = useState<"company" | "roles" | null>(null);
  const companyName = companies.knownItems.find((item) => item.id === company.field.value)?.name;
  const roleNames = companyRoles.knownItems.filter((role) => roleIds.field.value.includes(role.id)).map((role) => role.name).join(", ");
  const chooseCompany = (value: string) => { company.field.onChange(value); roleIds.field.onChange([]); setSheet(null); };
  const file = useRef<HTMLInputElement>(null);
  const preview = useMutation({ mutationFn: (request: WhatsAppPhoneImportPreviewRequest) => previewPhoneImport(request) });
  const confirm = useIdempotentMutation((request: WhatsAppPhoneImportRequest, key) => importPhones(request, key), { meta: { handlesError: true }, sameOperation: sameImport });
  const [failure, setFailure] = useState<unknown>();
  // El tope diario de las invitaciones por WhatsApp (429), como el del correo al invitar (ADR 0063 §7): «Vincular y
  // mandar» cuenta la espera en horas y minutos y se apaga mientras tanto; la carga revisada queda como estaba. La espera
  // es de esa carga: al volver a editarla se corta, y la lista recortada se revisa y se manda de nuevo (B9).
  const limit = useRetryAfterCountdown();
  // Decisión 179: para invitar, quien carga confirma que cada persona aceptó recibir mensajes por WhatsApp. Sin la casilla,
  // el botón sigue habilitado y al tocarlo se marca el campo, sin mandar nada.
  const [consent, setConsent] = useState(false);
  const [consentError, setConsentError] = useState(false);
  const reviewed = preview.data;

  // Los teléfonos con el país de la cultura (telefonos.md, «País por defecto»); los que traen «+», con el suyo.
  function request(values: LoadPhonesForm, from: readonly string[]): WhatsAppPhoneImportPreviewRequest {
    const data = format.referenceData;
    const countries = phoneCountryOptions(data?.countries ?? []);
    const cultureCountry = data?.cultures.find((item) => item.code === format.culture)?.countryCode;
    const country = countries.find((item) => item.code === cultureCountry)?.code ?? countries[0]?.code ?? "";
    return { phones: phoneInputs(from, country, countries), companyId: values.companyId || null, roleIds: values.companyId ? values.roleIds : [] };
  }

  const review = form.handleSubmit((values) => {
    setFailure(undefined);
    preview.mutate(request(values, phoneLines(values.text)), { onError: setFailure });
  });

  function send() {
    setFailure(undefined);
    if (!consent) { setConsentError(true); return; }
    // Mientras se revisa, los teléfonos no se editan: son los mismos renglones que se revisaron.
    confirm.mutate({ ...request(form.getValues(), lines), consentConfirmed: true }, {
      onSuccess: (result) => {
        toastSuccess(t("whatsapp:phones.messages.done", { count: result.invited, linked: result.linked }));
        // Usuarios vuelve con las invitaciones nuevas en la lista y en sus cantidades.
        void client.invalidateQueries({ queryKey: usersQueryRoot });
        void navigate(usersPath);
      },
      onError: (error) => { limit.startFromError(error); if (isConsentRequired(error)) setConsentError(true); else setFailure(error); },
    });
  }

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const chosen = event.target.files?.[0];
    event.target.value = "";
    if (!chosen) return;
    form.setValue("text", phoneLinesFromFile(await chosen.text()).join("\n"), { shouldDirty: true, shouldValidate: form.formState.isSubmitted });
  }

  function back() {
    if (reviewed) { preview.reset(); setFailure(undefined); setConsent(false); setConsentError(false); limit.reset(); }
    else void navigate(usersPath);
  }

  const reachable = reviewed ? reviewed.alreadyMembers + reviewed.invites : 0;
  const primary = reviewed
    ? <Button type="button" onClick={send} disabled={reachable === 0 || limit.isRunning} pending={confirm.isPending} pendingLabel={t("whatsapp:phones.sending")}>
      {limit.label ?? t("whatsapp:phones.confirm", { count: reviewed.invites })}
    </Button>
    : <Button type="submit" form="load-phones" pending={preview.isPending} pendingLabel={t("whatsapp:phones.reviewing")}>
      {t("whatsapp:phones.review", { count: lines.length })}
    </Button>;
  // Un número que el back no entendió no trae teléfono: se muestra lo que se escribió en su renglón (`row`, desde 1).
  const typed = (row: { row: number }) => lines[row.row - 1] ?? "";
  const message = reviewed ? phoneImportErrorMessage(failure, t, format) : actionErrorMessage(failure, t);

  return <Page title={t(phone ? "whatsapp:phones.phoneTitle" : "whatsapp:phones.title")} backTo={{ to: usersPath, label: t("whatsapp:phones.back") }}
    cover={{ leading: <Phone className="size-5" />, phoneAction: reviewed ? <Button type="button" variant="outline" className="min-h-11 shrink-0 bg-[var(--superficie)] px-2 text-xs text-[var(--marca-tx)]" disabled={confirm.isPending} onClick={back}>{t("whatsapp:phones.edit")}</Button> : undefined }}
    phoneBody="gray" summary={reviewed ? previewSummary(reviewed, t, phone) : t("whatsapp:phones.step")}
    actions={phone ? primary : <><Button type="button" variant="outline" onClick={back}>{t("common:actions.cancel")}</Button>{primary}</>}>
    <form id="load-phones" noValidate onSubmit={(event) => { void review(event); }} className="flex flex-col gap-3.5 max-md:m-3">
      <FormError message={message} />
      {reviewed
        ? <Section title={t("whatsapp:phones.preview")} headingIcon={<ListChecks className="size-4" />}>
          <PagedTable preferList={narrow} columns={createPhoneImportColumns(t, typed)} rows={reviewed.rows} rowKey={(row) => String(row.row)}
            mobileRow={(row) => phoneImportPhoneRow(row, typed, t)} />
        </Section>
        : <Section title={t("whatsapp:phones.phones")} headingIcon={<Phone className="size-4" />}>
          <SectionFields>
            <FormField label={t("whatsapp:phones.form.phones", { max: maxPhones })} required error={form.formState.errors.text?.message}
              aside={<button type="button" onClick={() => file.current?.click()} className="min-h-11 text-[0.78125rem] font-semibold text-[var(--marca-tx)] hover:underline focus-visible:outline-2 focus-visible:outline-[var(--foco)] max-md:text-[0.84375rem]">
                {t("whatsapp:phones.form.upload")}
              </button>}>
              <Textarea className="min-h-47.5" {...form.register("text", { onChange: () => setFailure(undefined) })} />
            </FormField>
            <input ref={file} type="file" accept=".txt,.csv,text/plain,text/csv" className="hidden" aria-hidden="true" tabIndex={-1} onChange={(event) => { void upload(event); }} />
          </SectionFields>
        </Section>}
      <Section title={t("whatsapp:phones.invitees")} headingIcon={<Building2 className="size-4" />}>
        <SectionFields className="grid gap-3.5 md:grid-cols-2 md:gap-x-5">
          {phone ? <ul className="m-0 list-none p-0">
            <SettingsItem title={t("whatsapp:phones.form.company")} label={t("whatsapp:phones.form.company")} detail={companyName ?? t("whatsapp:phones.form.noCompany")} onClick={() => setSheet("company")} />
            <SettingsItem title={t("whatsapp:phones.form.roles")} label={t("whatsapp:phones.form.roles")} tone={company.field.value ? undefined : "muted"}
              detail={company.field.value ? roleNames || t("whatsapp:phones.form.noRoles") : t("whatsapp:phones.form.chooseCompanyFirst")}
              onClick={company.field.value ? () => setSheet("roles") : undefined} />
          </ul> : <>
          <FormField label={t("whatsapp:phones.form.company")}>
            <Picker value={company.field.value || noCompany} onChange={(value) => {
              const next = value === noCompany ? "" : value;
              if (next === company.field.value) return;
              company.field.onChange(next); roleIds.field.onChange([]);
            }} remote={companies.remote} first={{ value: noCompany, label: t("whatsapp:phones.form.noCompany") }}
              selectedOptions={companies.knownItems.filter((item) => item.id === company.field.value).map((item) => ({ value: item.id, label: item.name }))}
              options={companies.items.filter((item) => item.status === "Active").map((item) => ({ value: item.id, label: item.name }))} />
          </FormField>
          <FormField label={t("whatsapp:phones.form.roles")}>
            {company.field.value
              ? <Picker multiple remote={companyRoles.remote} value={roleIds.field.value} onChange={roleIds.field.onChange} placeholder={t("whatsapp:phones.form.noRoles")}
                selectedOptions={companyRoles.knownItems.map((role) => ({ value: role.id, label: role.name }))}
                options={roles.map((role) => ({ value: role.id, label: role.name, description: role.description ?? undefined }))} />
              : <Picker multiple disabled value={[]} options={[]} onChange={() => {}} placeholder={t("whatsapp:phones.form.chooseCompanyFirst")} />}
          </FormField>
          </>}
          {reviewed ? <div className="md:col-span-2">
            <CheckboxField label={t("whatsapp:phones.consent.label")} checked={consent}
              onCheckedChange={(checked) => { setConsent(checked); if (checked) setConsentError(false); }}
              error={consentError ? t("whatsapp:phones.consent.required") : undefined} />
          </div> : null}
        </SectionFields>
      </Section>
    </form>
    {/* Tablero M-WA-Telefonos: la empresa se elige y la hoja se cierra; los roles se marcan y «Listo» la cierra. */}
    <ChoiceSheet open={sheet === "company"} onOpenChange={(open) => { if (!open) setSheet(null); }} title={t("whatsapp:phones.form.company")}>
      <RemoteOptionSearch remote={companies.remote} />
      <RadioRow name="phones-company" label={t("whatsapp:phones.form.noCompany")} checked={!company.field.value} onChoose={() => chooseCompany("")} />
      {companies.items.filter((item) => item.status === "Active").map((item) => <RadioRow key={item.id} name="phones-company" label={item.name}
        checked={company.field.value === item.id} onChoose={() => chooseCompany(item.id)} />)}
      <RemoteOptionFooter remote={companies.remote} />
    </ChoiceSheet>
    <ChoiceSheet open={sheet === "roles"} onOpenChange={(open) => { if (!open) setSheet(null); }} title={t("whatsapp:phones.form.roles")}
      done={{ label: t("common:actions.done"), onClick: () => setSheet(null) }}>
      <RemoteOptionSearch remote={companyRoles.remote} />
      {roles.map((role) => <CheckRow key={role.id} label={role.name} checked={roleIds.field.value.includes(role.id)}
        onCheckedChange={(checked) => roleIds.field.onChange(checked ? [...roleIds.field.value, role.id] : roleIds.field.value.filter((id) => id !== role.id))} />)}
      <RemoteOptionFooter remote={companyRoles.remote} />
    </ChoiceSheet>
  </Page>;
}
