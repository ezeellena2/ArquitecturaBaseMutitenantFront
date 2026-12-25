import { Monitor, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { useController, type UseFormReturn } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useResourceOptions } from "@/shared/hooks/useResourceOptions";
import { FormField } from "@/shared/ui/FormField";
import { Input } from "@/shared/ui/input";
import { Picker, type PickerOption } from "@/shared/ui/Picker";
import { ReadOnlyField } from "@/shared/ui/ReadOnlyField";
import { Section, SectionFields } from "@/shared/ui/Section";
import { Textarea } from "@/shared/ui/textarea";
import { integrationCompanyOptions, integrationRoleOptions, type IntegrationCredentialDetail, type IntegrationScope } from "../api/credentials";
import { credentialDescriptionLength, credentialNameLength, credentialReasonLength, type CredentialFormValues } from "../lib/credentialForm";
import { credentialRolesText } from "../lib/credentialRoles";
import { IntegrationExpiryPicker } from "./IntegrationExpiryPicker";

const noCompany = "none";
const options = (items: readonly { id: string; name: string }[]): PickerOption[] => items.map(({ id, name }) => ({ value: id, label: name }));

export function IntegrationCredentialFields({ form, credential, scope, pending }: {
  form: UseFormReturn<CredentialFormValues>;
  credential?: IntegrationCredentialDetail;
  scope?: IntegrationScope;
  pending: boolean;
}) {
  const { t } = useTranslation("integrations");
  const readOnly = credential?.status === "revoked";
  const expiration = useController({ control: form.control, name: "expiresInDays" });
  const { errors } = form.formState;
  return <>
    <Section title={t("form.system")} phone={scope ? "loose" : "card"} headingIcon={scope ? undefined : <Monitor className="size-4" />}>
      <SectionFields className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
        {readOnly ? <ReadOnlyField label={t("columns.name")}>{credential.name}</ReadOnlyField>
          : <FormField label={t("columns.name")} required error={errors.name?.message}>
            <Input {...form.register("name")} maxLength={credentialNameLength} disabled={pending} />
          </FormField>}
        <div className="md:col-span-2">{readOnly ? <ReadOnlyField label={t("form.description")}>{credential.description}</ReadOnlyField>
          : <FormField label={t("form.description")} help={t("form.descriptionHelp")} error={errors.description?.message}>
            <Textarea {...form.register("description")} maxLength={credentialDescriptionLength} disabled={pending} />
          </FormField>}</div>
        {credential ? null : <div className="md:col-start-2 md:row-start-1">
          <IntegrationExpiryPicker value={expiration.field.value} onChange={expiration.field.onChange} disabled={pending} error={errors.expiresInDays?.message} />
        </div>}
      </SectionFields>
    </Section>
    <IntegrationRoleFields form={form} credential={credential} scope={scope} pending={pending} />
    {scope ? <FormField label={t("form.reason")} required error={errors.reason?.message}>
      <Textarea {...form.register("reason")} maxLength={credentialReasonLength} disabled={pending} />
    </FormField> : null}
  </>;
}

function IntegrationRoleFields({ form, credential, scope, pending }: {
  form: UseFormReturn<CredentialFormValues>;
  credential?: IntegrationCredentialDetail;
  scope?: IntegrationScope;
  pending: boolean;
}) {
  const { t } = useTranslation("integrations");
  const roles = useController({ control: form.control, name: "roles" });
  const [companyId, setCompanyId] = useState<string>(() => credential?.roles.find((assignment) => assignment.companyId)?.companyId ?? noCompany);
  const [companiesOpen, setCompaniesOpen] = useState(false);
  const [organizationRolesOpen, setOrganizationRolesOpen] = useState(false);
  const [companyRolesOpen, setCompanyRolesOpen] = useState(false);
  const companies = useResourceOptions(integrationCompanyOptions(scope), companiesOpen);
  const organizationRoles = useResourceOptions(integrationRoleOptions(undefined, scope), organizationRolesOpen);
  const companyRoles = useResourceOptions(integrationRoleOptions(companyId, scope), companyId !== noCompany && companyRolesOpen);
  const assignments = credential?.roles ?? [];
  const selectedCompanies = assignments.flatMap((role) => role.companyId && role.companyName ? [{ value: role.companyId, label: role.companyName }] : []);
  const savedRoles = (company: string | null) => assignments.filter((role) => (role.companyId ?? null) === company)
    .map((role) => ({ value: role.roleId, label: role.roleName }));
  const chosen = (company: string | null) => roles.field.value.filter((role) => role.companyId === company).map((role) => role.roleId);
  function assign(company: string | null, roleIds: string[]) {
    // Un nombre ya elegido se conserva: las opciones que lo trajeron pueden haber salido de la caché.
    const current = roles.field.value.filter((role) => role.companyId === company);
    const known = [...(company ? companyRoles : organizationRoles).knownItems, ...(company ? companyRoles : organizationRoles).items];
    const companyName = company === null ? null : current[0]?.companyName ?? [...companies.knownItems, ...companies.items].find(({ id }) => id === company)?.name
      ?? selectedCompanies.find(({ value }) => value === company)?.label ?? null;
    roles.field.onChange([...roles.field.value.filter((role) => role.companyId !== company), ...roleIds.map((roleId) => ({
      roleId, companyId: company, companyName,
      roleName: current.find((role) => role.roleId === roleId)?.roleName ?? savedRoles(company).find(({ value }) => value === roleId)?.label ?? known.find(({ id }) => id === roleId)?.name ?? "",
    }))]);
  }
  return <Section title={t("form.ownRoles")} help={t("form.rolesHelp")} phone={scope ? "loose" : "card"} headingIcon={scope ? undefined : <ShieldCheck className="size-4" />}>
    <SectionFields className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
      {credential?.status === "revoked" ? <ReadOnlyField label={t("columns.roles")}>
        {credentialRolesText(assignments, t)}
      </ReadOnlyField> : <>
        <div className="md:col-span-2"><FormField label={t("form.organizationRoles")} error={roles.fieldState.error?.message}>
          <Picker multiple disabled={pending} value={chosen(null)} onChange={(ids) => assign(null, ids)}
            options={options(organizationRoles.items)} selectedOptions={[...options(organizationRoles.knownItems), ...savedRoles(null)]}
            remote={organizationRoles.remote} onOpenChange={setOrganizationRolesOpen} placeholder={t("form.noRoles")} />
        </FormField></div>
        <FormField label={t("form.company")}>
          <Picker disabled={pending} value={companyId} onChange={setCompanyId} options={options(companies.items)}
            selectedOptions={[...options(companies.knownItems), ...selectedCompanies]} remote={companies.remote}
            first={{ value: noCompany, label: t("form.noCompany") }} onOpenChange={setCompaniesOpen} />
        </FormField>
        <FormField label={t("form.companyRoles")}>
          <Picker multiple key={companyId} disabled={pending || companyId === noCompany} value={chosen(companyId)} onChange={(ids) => assign(companyId, ids)}
            options={options(companyRoles.items)} selectedOptions={[...options(companyRoles.knownItems), ...savedRoles(companyId)]}
            remote={companyRoles.remote} onOpenChange={setCompanyRolesOpen}
            placeholder={t(companyId === noCompany ? "form.chooseCompany" : "form.noRoles")} />
        </FormField>
      </>}
    </SectionFields>
  </Section>;
}
