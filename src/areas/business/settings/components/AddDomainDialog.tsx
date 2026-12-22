import { zodResolver } from "@hookform/resolvers/zod";
import type { TFunction } from "i18next";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { actionErrorMessage } from "@/shared/api/errorMessage";
import { applyApiErrorToForm } from "@/shared/api/formErrors";
import type { OrganizationDomainResponse } from "@/shared/api/types";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { Banner } from "@/shared/ui/Banner";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { FormError } from "@/shared/ui/FormError";
import { FormField } from "@/shared/ui/FormField";
import { Input } from "@/shared/ui/input";
import { registerOrganizationDomain } from "../api/settings";

/// Lo que se valida antes de mandar: el dominio es obligatorio y se manda sin espacios de más.
function domainFormSchema(t: TFunction) {
  return z.object({ domain: z.string().trim().min(1, t("settings:domains.domainRequired"))
    .refine((domain) => !domain.includes("@"), t("settings:domains.domainOnly")) });
}

type DomainForm = z.input<ReturnType<typeof domainFormSchema>>;
type DomainValues = z.output<ReturnType<typeof domainFormSchema>>;

/// «Agregar dominio» (tableros Configuracion-Dominio y M-Configuracion-Dominio). Se monta solo mientras está abierto: lo
/// escrito, el error y la clave del alta se van al cerrarlo. «Siguiente» no se apaga («Criterio · Botones»): sin dominio,
/// el campo dice qué falta. Registrado el dominio, la pantalla abre «Verificar» con el TXT.
export function AddDomainDialog({ onClose, onAdded }: { onClose: () => void; onAdded: (domain: OrganizationDomainResponse) => void }) {
  const { t } = useTranslation(["settings", "common"]);
  const restoreFocus = useRestoreFocusOnClose();
  const schema = useMemo(() => domainFormSchema(t), [t]);
  const form = useForm<DomainForm, unknown, DomainValues>({ resolver: zodResolver(schema), defaultValues: { domain: "" } });
  const [failure, setFailure] = useState<string | null>(null);
  const add = useIdempotentMutation((request: DomainValues, key) => registerOrganizationDomain(request, key), {
    sameOperation: (previous, next) => previous.domain === next.domain,
  });
  const submit = form.handleSubmit((values) => {
    if (add.isPending) return;
    setFailure(null);
    add.mutate(values, {
      onSuccess: onAdded,
      onError: (error) => {
        const mapped = applyApiErrorToForm<"domain">(error, form.setError, { domain: "domain" }, {
          "Settings.TenantDomain.InvalidDomain": "domain",
          "Settings.TenantDomain.AlreadyExists": { field: "domain", message: t("settings:domains.duplicate") },
        });
        if (!mapped) setFailure(actionErrorMessage(error, t));
      },
    });
  });

  return <Dialog open onOpenChange={(open) => { if (!open && !add.isPending) onClose(); }}>
    <DialogContent size="sm" showCloseButton={!add.isPending} onCloseAutoFocus={restoreFocus}>
      <DialogHeader><DialogTitle>{t("settings:domains.addTitle")}</DialogTitle></DialogHeader>
      <form noValidate onSubmit={(event) => { void submit(event); }} className="flex min-h-0 flex-col">
        {/* «Criterio · Diálogos»: el cuerpo común, y el error general en la franja arriba de los botones. */}
        <DialogBody>
          <FormField label={t("settings:domains.domain")} required error={form.formState.errors.domain?.message}>
            <Input autoComplete="off" autoCapitalize="none" spellCheck={false} readOnly={add.isPending} placeholder={t("settings:domains.example")} {...form.register("domain")} />
          </FormField>
          <Banner>{t("settings:domains.beforeVerification")}</Banner>
          <FormError message={failure} />
        </DialogBody>
        <DialogFooter>
          <Button type="button" variant="outline" disabled={add.isPending} onClick={onClose}>{t("common:actions.cancel")}</Button>
          <Button type="submit" pending={add.isPending}>{t("settings:domains.next")}</Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>;
}
