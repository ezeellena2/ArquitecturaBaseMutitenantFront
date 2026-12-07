import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { useFormat } from "@/shared/format/useFormat";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { FormError } from "@/shared/ui/FormError";
import { Skeleton } from "@/shared/ui/skeleton";
import { formLifecycleQuery } from "../api/forms";
import type { FormDetailResponse } from "../api/types";

/** Lo que pasa con los Flows de un dado de baja en WhatsApp (175): con envíos abiertos, cuándo vence el último. */
function RetirementText({ form, open }: { readonly form: FormDetailResponse; readonly open: boolean }): ReactNode {
  const { t } = useTranslation(["forms", "common", "errors"]);
  const format = useFormat();
  const retirement = form.retirement ?? null;
  const lifecycle = useQuery({ ...formLifecycleQuery(form.id), enabled: open && retirement?.state === "Pending" });
  if (!retirement) return null;
  switch (retirement.state) {
    case "Pending": {
      if (lifecycle.isError) return <FormError message={apiErrorMessage(lifecycle.error, t)} />;
      if (!lifecycle.data) return <Skeleton data-slot="retirement-skeleton" className="h-4 w-64" />;
      const { openSends, lastExpiresAtUtc } = lifecycle.data;
      if (openSends === 0) return t("forms:forms.status.retirement.pendingNow");
      const count = { count: openSends, n: format.formatInteger(openSends) };
      const pending = t("forms:form.deactivation.pending", count);
      return lastExpiresAtUtc
        ? `${pending} ${t("forms:form.deactivation.lastExpires", {
            ...count,
            date: format.formatDate(lastExpiresAtUtc),
            time: format.formatTime(lastExpiresAtUtc),
          })}`
        : pending;
    }
    case "Deprecated":
      return retirement.deprecatedAtUtc
        ? t("forms:form.deactivation.deprecatedAt", { at: format.formatDateTime(retirement.deprecatedAtUtc) })
        : t("forms:form.deactivation.deprecated");
    case "Uncertain":
      return t("forms:forms.status.retirement.uncertain");
    case "NeedsAttention":
      return t("forms:forms.status.retirement.needsAttention");
  }
}

/**
 * La ⓘ de un dado de baja (FRM-Editor-Baja y M-FRM-Editor-Baja, 175): quién lo dio de baja y cuándo, en una frase, y debajo
 * «En WhatsApp», qué pasa con sus Flows; sin Flow, solo la frase. Los envíos abiertos se leen al abrirla, nunca de la caché.
 * En el teléfono es la hoja de abajo, «De baja» con el nombre y la versión, y se cierra con la ×.
 */
export function DeactivationDetailsDialog({ form, open, onOpenChange }: {
  readonly form: FormDetailResponse;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}): ReactNode {
  const { t } = useTranslation(["forms", "common"]);
  const format = useFormat();
  const { phone } = useAppChrome();
  const deactivated = form.deactivated;
  if (!deactivated) return null;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm" showCloseButton="phone">
        <DialogHeader>
          <DialogTitle>
            {phone ? t("forms:form.deactivation.titlePhone") : t("forms:form.deactivation.title", { name: form.name })}
          </DialogTitle>
          {phone ? (
            <DialogDescription>
              {t("forms:form.deactivation.subtitlePhone", {
                name: form.name,
                n: format.formatInteger(form.activeVersion?.number ?? 0),
              })}
            </DialogDescription>
          ) : null}
        </DialogHeader>
        <DialogBody className="gap-3.5 text-[0.84375rem] text-[var(--t1)] max-md:text-[0.9375rem]">
          <p>{t("forms:form.deactivation.by", { name: deactivated.byName, at: format.formatDateTime(deactivated.atUtc) })}</p>
          {form.retirement ? (
            <section className="flex flex-col gap-1">
              <h3 className="text-[0.78125rem] font-semibold text-[var(--t3)] max-md:text-[0.84375rem]">
                {t("forms:form.deactivation.whatsApp")}
              </h3>
              <div>
                <RetirementText form={form} open={open} />
              </div>
            </section>
          ) : null}
        </DialogBody>
        {phone ? null : (
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {t("common:actions.close")}
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
