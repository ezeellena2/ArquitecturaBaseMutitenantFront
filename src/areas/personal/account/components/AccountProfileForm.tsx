import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { useController } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toastSuccess } from "@/shared/ui/sonner";
import { z } from "zod";
import { currentUserQueryKey, fetchCurrentUser } from "@/auth/useCurrentUser";
import { ApiError } from "@/shared/api/ApiError";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { applyApiErrorToForm } from "@/shared/api/formErrors";
import type { MeResponse } from "@/shared/api/types";
import { useEditForm } from "@/shared/hooks/useEditForm";
import { useEditPage } from "@/shared/hooks/useEditPage";
import { changeCulture } from "@/shared/i18n";
import { Button } from "@/shared/ui/button";
import { CultureSelect } from "@/shared/ui/fields/CultureSelect";
import { TimeZoneSelect } from "@/shared/ui/fields/TimeZoneSelect";
import { FormError } from "@/shared/ui/FormError";
import { UserIcon } from "@/shared/ui/icons";
import { FormField } from "@/shared/ui/FormField";
import { Input } from "@/shared/ui/input";
import { Page } from "@/shared/ui/Page";
import { Section, SectionFields } from "@/shared/ui/Section";
import { updateMe } from "../api/account";

/// «Tus datos» no tiene datos obligatorios: el nombre vacío se guarda como «sin nombre». La versión la lleva `useEditForm`:
/// es la de lo que se cargó y se conserva hasta guardar, «Ver lo nuevo» o descartar; después de un 409, el próximo
/// guardado vuelve a dar 409. Es la versión propia del perfil (`/api/me.version`, 0 si nunca se guardó, y el 0 es una
/// versión): cambiar un método de ingreso no la mueve.
const profileFormSchema = z.object({ firstName: z.string(), lastName: z.string(), culture: z.string(), timeZoneId: z.string() });
type ProfileForm = z.infer<typeof profileFormSchema>;

// Los errores de validación del back, en PascalCase o en camelCase, a su campo.
const serverFields: Record<string, keyof ProfileForm> = {
  FirstName: "firstName", firstName: "firstName", LastName: "lastName", lastName: "lastName", Culture: "culture", culture: "culture", TimeZoneId: "timeZoneId", timeZoneId: "timeZoneId",
};

function valuesFromAccount(account: MeResponse): ProfileForm {
  return { firstName: account.firstName ?? "", lastName: account.lastName ?? "", culture: account.culture, timeZoneId: account.timeZoneId };
}

/// «Tus datos» de Mi cuenta (tableros Cuenta y M-Cuenta), como el editor de Roles: React Hook Form con zod, la versión de
/// `useEditForm`, y el 409, «Cambios sin guardar», la franja y «¿Salir sin guardar?» de `useEditPage`.
export function AccountProfileForm({ account, children }: { account: MeResponse; children?: ReactNode }) {
  const { t } = useTranslation("account");
  const queryClient = useQueryClient();
  const { form, version, resetTo, wrote } = useEditForm({ read: account, toValues: valuesFromAccount, resolver: zodResolver(profileFormSchema) });
  const { errors, isDirty } = form.formState;
  const culture = useController({ control: form.control, name: "culture" });
  const timeZone = useController({ control: form.control, name: "timeZoneId" });
  const [failure, setFailure] = useState<unknown>();
  const [reloadFailure, setReloadFailure] = useState<unknown>();

  // La relectura va por TanStack Query y, como /api/me, en silencio: si falla, lo dice la franja (también sin conexión,
  // con apiErrorMessage, porque es una consulta y el MutationCache no la avisó), una sola vez. `adopt` le pasa la lectura
  // al formulario: «Ver lo nuevo» reinicia con ella y, después de guardar, es lo guardado si trae la versión que respondió.
  async function reload(adopt: (fresh: MeResponse) => void) {
    try {
      const fresh = await queryClient.fetchQuery({ queryKey: currentUserQueryKey, queryFn: fetchCurrentUser, staleTime: 0, meta: { silent: true, blocksView: true } });
      adopt(fresh);
      setFailure(undefined);
      setReloadFailure(undefined);
      await changeCulture(fresh.culture);
      return true;
    } catch (error) { setReloadFailure(error); return false; }
  }
  // El 409 en su cartel, «Cambios sin guardar» en la banda, el error en la franja y «¿Salir sin guardar?».
  const edit = useEditPage({ isDirty, error: failure, onSeeNew: () => { void reload(resetTo); }, onContinueEditing: () => setFailure(undefined) });
  // Por TanStack Query, como toda escritura: los términos nuevos (403) abren la aceptación también desde acá, y la
  // relectura va en onSuccess para que «Reintentar» (sin conexión) termine igual que un guardado al primer intento. La
  // ficha queda limpia con lo guardado y la base es la versión que respondió el guardado, también si la relectura falla.
  const update = useMutation({
    mutationFn: (request: ProfileForm & { version: number | undefined }) => updateMe({ ...request, firstName: request.firstName.trim() || null, lastName: request.lastName.trim() || null }),
    onSuccess: async (result, { version: sentVersion, ...values }) => {
      form.reset(values);
      const adopt = (fresh?: MeResponse) => { if (sentVersion !== undefined) wrote(sentVersion, result.version, fresh); };
      if (await reload(adopt)) toastSuccess(t("saved"));
      else adopt();
    },
  });

  function rejected(error: unknown) {
    if (error instanceof ApiError && applyApiErrorToForm(error, form.setError, serverFields)) return;
    setFailure(error);
  }

  const submit = form.handleSubmit((values) => {
    setFailure(undefined);
    setReloadFailure(undefined);
    update.mutate({ ...values, version }, { onError: rejected });
  });

  // «Descartar cambios» vuelve a la última lectura de lo guardado, con su versión.
  function discard() {
    resetTo(account);
    setFailure(undefined);
    setReloadFailure(undefined);
  }

  const formError = edit.formError ?? (reloadFailure ? <FormError message={apiErrorMessage(reloadFailure, t)} /> : null);
  const actions = <>
    <Button type="button" variant="outline" onClick={discard}>{t("discard")}</Button>
    <Button type="submit" form="account-profile" disabled={!isDirty} pending={update.isPending}>{t("save")}</Button>
  </>;
  return <>
    <Page title={t("title")} actions={actions} footerActions phoneBody="gray" banner={edit.banner}
      cover={{ leading: <UserIcon className="size-5" /> }} summary={t("preferences")}>
      {formError ? <div className="mb-3">{formError}</div> : null}
      <div className="grid min-w-0 grid-cols-1 items-start gap-4 lg:grid-cols-2 max-md:m-3 max-md:gap-3">
      <form id="account-profile" className="min-w-0" noValidate aria-label={t("title")} onSubmit={(event) => { void submit(event); }}>
        <Section title={t("data")} headingIcon={<UserIcon className="size-4" />}>
          <SectionFields className="grid grid-cols-1 items-start gap-4 min-[22.5rem]:grid-cols-2 max-md:gap-3.5">
            <div className="min-w-0"><FormField label={t("name")} error={errors.firstName?.message}><Input {...form.register("firstName")} autoComplete="given-name" /></FormField></div>
            <div className="min-w-0"><FormField label={t("lastName")} error={errors.lastName?.message}><Input {...form.register("lastName")} autoComplete="family-name" /></FormField></div>
            <div className="col-span-full min-w-0"><FormField label={t("culture")} error={errors.culture?.message}><CultureSelect value={culture.field.value} onChange={culture.field.onChange} placeholder={t("culture")} /></FormField></div>
            <div className="col-span-full min-w-0"><FormField label={t("timeZone")} error={errors.timeZoneId?.message}><TimeZoneSelect value={timeZone.field.value} onChange={timeZone.field.onChange} placeholder={t("timeZone")} /></FormField></div>
          </SectionFields>
        </Section>
      </form>
      {children}
      </div>
    </Page>
    {edit.leaveDialog}
  </>;
}
