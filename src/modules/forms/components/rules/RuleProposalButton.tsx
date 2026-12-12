import { useMutation } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import type { ApiSchemas } from "@/shared/api/types";
import { useDateInTimeZone } from "@/shared/format/useDateInTimeZone";
import { useFormat } from "@/shared/format/useFormat";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { FormError } from "@/shared/ui/FormError";
import { FormField } from "@/shared/ui/FormField";
import { Textarea } from "@/shared/ui/textarea";
import { proposeFormRule } from "../../api/suggestions";
import type { FormRule } from "../../api/types";

export function RuleProposalButton({ id, quota, organization, disabledReason, onProposed, refreshQuota }: {
  readonly id: string;
  readonly quota?: ApiSchemas["ConversationQuotaResponse"] | null;
  readonly organization?: string;
  readonly disabledReason?: string;
  readonly onProposed: (rule: FormRule) => void;
  readonly refreshQuota: () => void;
}) {
  const { t } = useTranslation(["forms", "common", "errors"]);
  const format = useFormat();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const date = useDateInTimeZone(quota?.resetsAtUtc, quota?.timeZoneId ?? "UTC");
  const time = useDateInTimeZone(quota?.resetsAtUtc, quota?.timeZoneId ?? "UTC", "time");
  const reason = disabledReason ?? (quota?.monthlyExhausted ? t("forms:rules.proposal.monthly")
    : quota && quota.used >= quota.limit ? t("forms:rules.proposal.daily", {
      organization, queries: format.formatInteger(quota.limit), date: date ?? "", time: time ?? "",
    }) : undefined);
  const proposal = useMutation({
    mutationFn: () => proposeFormRule(id, { text: text.trim() }),
    meta: { handlesError: true },
    onSuccess: ({ rule }) => {
      onProposed(rule);
      setOpen(false);
      setText("");
    },
    onSettled: refreshQuota,
  });
  const changeOpen = (next: boolean) => {
    if (!proposal.isPending) {
      setOpen(next);
      if (next) proposal.reset();
    }
  };
  const title = t("forms:rules.proposal.title");
  return <>
    <Button type="button" variant="outline" disabledReason={reason} onClick={() => changeOpen(true)}>
      <Sparkles aria-hidden="true" />{title}
    </Button>
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogContent showCloseButton={!proposal.isPending} aria-describedby={undefined}>
        <DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>
        <DialogBody>
          <FormField label={t("forms:rules.proposal.text")} help={t("forms:rules.proposal.help")} required>
            <Textarea value={text} disabled={proposal.isPending} onChange={(event) => { setText(event.target.value); proposal.reset(); }} />
          </FormField>
          {proposal.error ? <FormError message={apiErrorMessage(proposal.error, t)} /> : null}
        </DialogBody>
        <DialogFooter>
          <Button type="button" variant="outline" disabled={proposal.isPending} onClick={() => changeOpen(false)}>{t("common:actions.cancel")}</Button>
          <Button type="button" disabled={text.trim().length === 0} disabledReason={reason} pending={proposal.isPending}
            onClick={() => proposal.mutate()}>{t("forms:rules.proposal.make")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </>;
}
