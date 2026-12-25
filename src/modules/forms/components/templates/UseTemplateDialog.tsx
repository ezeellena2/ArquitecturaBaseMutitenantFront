import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useId, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { ApiError } from "@/shared/api/ApiError";
import { apiErrorMessage, isNotFoundError, isPermissionLossError } from "@/shared/api/errorMessage";
import { currentUserQueryKey } from "@/shared/api/queryKeys";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import { useRetryAfterOf } from "@/shared/api/useRetryAfterCountdown";
import { countOf } from "@/shared/format/countOf";
import { useFormat } from "@/shared/format/useFormat";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { FormError } from "@/shared/ui/FormError";
import { FormField } from "@/shared/ui/FormField";
import { FormSkeleton } from "@/shared/ui/FormSkeleton";
import { formsQueryRoot } from "../../api/catalogs";
import { formQueryKey } from "../../api/forms";
import { fetchTemplateUseProposal, templatesQueryRoot, templateUseProposalQueryKey, useTemplate as createFromTemplate,
  type FormLibraryDetail, type TemplateUseProposal } from "../../api/templates";
import { isValidPrefix, normalizePrefixInput } from "../../lib/formDraft";
import { formLimits } from "../../lib/formLimits";
import { formTabPath } from "../../lib/formTabs";
import { templateLibraryPath } from "../../registration";
import { MaxLengthInput } from "../catalog/CatalogCells";

export function UseTemplateDialog({ template, onClose, create, returnFocusTo }: {
  readonly template: FormLibraryDetail;
  readonly onClose: () => void;
  readonly create?: (body: TemplateUseProposal, key: string) => ReturnType<typeof createFromTemplate>;
  /** El ⋮ de la fila que lo abrió: la opción se fue con el menú. */
  readonly returnFocusTo?: HTMLElement | null;
}) {
  const { t } = useTranslation(["forms", "common", "errors"]);
  const client = useQueryClient();
  const navigate = useNavigate();
  const format = useFormat();
  const form = useId();
  const nameInput = useRef<HTMLInputElement>(null);
  const prefixInput = useRef<HTMLInputElement>(null);
  const sending = useRef(false);
  const restoreFocus = useRestoreFocusOnClose(true, returnFocusTo);
  const [draft, setDraft] = useState<TemplateUseProposal | null>(null);
  const [attempted, setAttempted] = useState(false);
  const [gone, setGone] = useState(false);
  const proposal = useQuery({ queryKey: templateUseProposalQueryKey(template.id),
    queryFn: ({ signal }) => fetchTemplateUseProposal(template.id, signal), staleTime: 0, meta: { silent: true } });
  const { isPending } = proposal;
  const copy = useIdempotentMutation((body: TemplateUseProposal, key) => create ? create(body, key) : createFromTemplate(template.id, body, key), {
    sameOperation: (first, second) => first.name === second.name && first.prefix === second.prefix,
    meta: { handlesError: true }, gcTime: 0,
  });
  const unavailable = gone || isNotFoundError(proposal.error);
  const values = draft ?? proposal.data;
  const wait = useRetryAfterOf(values ? copy.error : proposal.error);
  const name = values?.name.trim() ?? "";
  const prefix = values?.prefix.trim() ?? "";
  const nameError = attempted && !name ? t("forms:templateLibrary.nameRequired") : copy.error?.errors?.name?.[0];
  const prefixError = attempted && !isValidPrefix(prefix) ? t(prefix ? "forms:formEditor.errors.prefixInvalid" : "forms:lifecycle.copy.required")
    : copy.error?.errors?.prefix?.[0] ?? (copy.error?.code === "Forms.Definition.PrefixTaken" ? apiErrorMessage(copy.error, t) : undefined);

  function change(update: Partial<TemplateUseProposal>) {
    if (!values) return;
    setDraft({ ...values, ...update });
    if (copy.error) copy.reset();
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!values || unavailable || sending.current || wait.isRunning) return;
    setAttempted(true);
    if (!name) { nameInput.current?.focus(); return; }
    if (!isValidPrefix(prefix)) { prefixInput.current?.focus(); return; }
    sending.current = true;
    try {
      const created = await copy.mutateAsync({ name, prefix });
      client.setQueryData(formQueryKey(created.id), created);
      void client.invalidateQueries({ queryKey: formsQueryRoot });
      onClose();
      void navigate(formTabPath(created.id, "design"));
    } catch (error) {
      if (isNotFoundError(error)) {
        setGone(true);
      } else if (error instanceof ApiError && (error.code === "Forms.Template.CatalogPermissionRequired" || isPermissionLossError(error))) {
        await client.invalidateQueries({ queryKey: currentUserQueryKey });
        onClose();
      }
    } finally {
      sending.current = false;
    }
  }

  const writeError = copy.error && !nameError && !prefixError ? apiErrorMessage(copy.error, t) : null;
  const readError = !values && proposal.error ? apiErrorMessage(proposal.error, t) : null;
  const prefixHelp = proposal.data && proposal.data.prefix !== template.suggestedPrefix
    ? t("forms:templateLibrary.prefixTaken", { suggested: template.suggestedPrefix, proposed: proposal.data.prefix })
    : t("forms:lifecycle.copy.prefixHelp", { prefix: isValidPrefix(prefix) ? prefix : template.suggestedPrefix });
  return <Dialog open onOpenChange={(open) => { if (!open && !copy.isPending && !unavailable) onClose(); }}>
    <DialogContent showCloseButton={!copy.isPending && !unavailable} onCloseAutoFocus={restoreFocus}>
      <DialogHeader><DialogTitle>{t("forms:templateLibrary.useTitle", { name: template.name })}</DialogTitle></DialogHeader>
      <DialogBody>
        {unavailable ? <DialogDescription>{t("forms:templateLibrary.retired")}</DialogDescription> : <>
          <DialogDescription>{t(template.rules.length > 0 ? "forms:templateLibrary.copyDetailsWithRules" : "forms:templateLibrary.copyDetails", {
            questions: t("forms:templateLibrary.copyQuestions", countOf(format, template.questions.length)),
            catalogs: t("forms:templateLibrary.copyCatalogs", countOf(format, template.catalogs.length)),
          })}</DialogDescription>
          <FormError message={writeError ?? readError} />
          {values ? <form id={form} className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,9rem)]" noValidate onSubmit={(event) => void submit(event)}>
            <FormField label={t("forms:formEditor.fields.name")} required error={nameError}>
              <MaxLengthInput ref={nameInput} value={values.name} maxLength={formLimits.name} autoComplete="off" readOnly={copy.isPending}
                onChange={(event) => change({ name: event.target.value })} />
            </FormField>
            <FormField label={t("forms:formEditor.fields.prefix")} required help={prefixHelp} error={prefixError}>
              <MaxLengthInput ref={prefixInput} value={values.prefix} maxLength={formLimits.prefix} autoComplete="off" readOnly={copy.isPending}
                onChange={(event) => change({ prefix: normalizePrefixInput(event.target.value) })} />
            </FormField>
          </form> : proposal.isPending ? <FormSkeleton zones={1} /> : <Button type="button" variant="outline"
            disabled={wait.isRunning} onClick={() => void proposal.refetch()}>{wait.label ?? t("common:actions.retry")}</Button>}
        </>}
      </DialogBody>
      <DialogFooter>
        {unavailable ? create ? <Button type="button" onClick={onClose}>{t("common:actions.close")}</Button> : <Button asChild><Link to={templateLibraryPath} replace
          onClick={() => void client.invalidateQueries({ queryKey: templatesQueryRoot, refetchType: "none" })}>{t("forms:templateLibrary.back")}</Link></Button> : <>
          <Button type="button" variant="outline" disabled={copy.isPending} onClick={onClose}>{t("common:actions.cancel")}</Button>
          {readError ? null : <Button form={form} type="submit" disabled={isPending || wait.isRunning} pending={copy.isPending}
            pendingLabel={t("forms:templateLibrary.creating")}>{wait.label ?? t("forms:templateLibrary.create")}</Button>}
        </>}
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}
