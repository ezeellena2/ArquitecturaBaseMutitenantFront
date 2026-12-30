/** El diálogo fija la versión que vio la persona. Restablecer nunca reenvía una fecha escrita en otro pedido. */
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Bell } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { sessionSignal } from "@/auth/sessionScope";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import type { ApiError } from "@/shared/api/ApiError";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import type { MeResponse } from "@/shared/api/types";
import { useRetryAfterOf } from "@/shared/api/useRetryAfterCountdown";
import { useFormat } from "@/shared/format/useFormat";
import { useResourceAction } from "@/shared/hooks/useResourceAction";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { isPast, nowUtc } from "@/shared/time/serverClock";
import { Button } from "@/shared/ui/button";
import { CheckboxField } from "@/shared/ui/CheckboxField";
import { ConcurrencyBanner } from "@/shared/ui/ConcurrencyBanner";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { DateTimeField } from "@/shared/ui/fields/DateTimeField";
import { FormError } from "@/shared/ui/FormError";
import { FormField } from "@/shared/ui/FormField";
import { requestAccess } from "../access";
import { saveRequestMute } from "../api/noticePreferences";

interface Props {
  id: string;
  me: MeResponse;
  heading: string;
  version: number;
  until: string | null;
  changed: boolean;
  onRefresh: () => void;
  onLost: () => void;
  onClose: () => void;
}

interface Submission { untilUtc: string | null; signal: AbortSignal }

export function RequestNoticesDialog({ id, me, heading, version, until, changed, onRefresh, onLost, onClose }: Props) {
  const { t } = useTranslation(["helpdeskNotices", "common", "errors"]);
  const format = useFormat();
  const client = useQueryClient();
  const restore = useRestoreFocusOnClose();
  const [failure, setFailure] = useState<ApiError>();
  const wait = useRetryAfterOf(failure);
  const current = useRef<AbortController | null>(null);
  useEffect(() => () => current.current?.abort(), []);
  const form = useForm({
    defaultValues: { mute: !!until, until },
    resolver: zodResolver(z.object({ mute: z.boolean(), until: z.string().nullable() })
      .refine(value => !value.mute || (!!value.until && !isPast(value.until)), {
        path: ["until"], message: t("request.future", { time: format.formatDateTime(nowUtc()) }),
      })),
  });
  const mute = useWatch({ control: form.control, name: "mute" });
  const conflict = changed || failure?.status === 409;

  function active({ signal }: Submission) {
    const account = client.getQueryData<MeResponse>(currentUserQueryKey);
    return !signal.aborted && account?.id === me.id && account.activeTenantId === me.activeTenantId
      && requestAccess(account) === "allowed";
  }
  const action = useResourceAction<Submission>({
    isCurrent: active,
    onError(error) {
      if ([401, 403, 404].includes(error.status)) onLost();
      else setFailure(error);
    },
  });
  const save = useMutation({
    mutationFn: action.guarded(({ untilUtc, signal }) => saveRequestMute(id, { untilUtc, version }, signal), onRefresh),
    gcTime: 0, retry: false, meta: { ...action.meta, handlesError: true },
  });
  const busy = action.isPending || save.isPending;
  const blocked = busy || conflict || wait.isRunning;
  function submit(untilUtc: string | null) {
    if (blocked || current.current) return;
    const controller = new AbortController();
    const sent = { untilUtc, signal: AbortSignal.any([controller.signal, sessionSignal()]) };
    if (!active(sent)) return;
    current.current = controller;
    setFailure(undefined);
    save.mutate(sent, { onSettled: () => { current.current = null; save.reset(); } });
  }

  return <Dialog open onOpenChange={open => { if (!open && !busy) onClose(); }}>
    <DialogContent onCloseAutoFocus={restore}>
      <form noValidate onSubmit={event => {
        event.stopPropagation();
        void form.handleSubmit(value => submit(value.mute ? value.until : null))(event);
      }}>
        <DialogHeader><DialogTitle>{t("request.title")}</DialogTitle></DialogHeader>
        <DialogBody className="grid min-w-0 gap-4">
          <strong className="flex items-center gap-2 wrap-anywhere"><Bell aria-hidden="true" className="size-4 shrink-0" />{heading}</strong>
          <DialogDescription>{t("request.inbox")}</DialogDescription>
          <Controller control={form.control} name="mute" render={({ field }) =>
            <CheckboxField label={t("request.mute")} checked={field.value} disabled={busy || conflict}
              onCheckedChange={checked => { field.onChange(checked); form.clearErrors("until"); }} />} />
          <Controller control={form.control} name="until" render={({ field, fieldState }) =>
            <FormField required={mute} error={fieldState.error?.message}
              label={t("request.until", { zone: format.timeZone ? format.formatTimeZone(format.timeZone) : "" })}>
              <DateTimeField required={mute} inputMode="text" disabled={!mute || busy || conflict} value={field.value} onChange={field.onChange} />
            </FormField>} />
          <p className="text-sm text-[var(--t2)]">{t("request.permission")}</p>
          {conflict ? <ConcurrencyBanner conflict isDirty={false} onSeeNew={onRefresh} onContinueEditing={onClose}
            texts={{ message: t("request.conflict"), seeNew: t("errors:concurrency.seeNew") }} />
            : failure && <FormError message={[apiErrorMessage(failure, t), wait.label].filter(Boolean).join(" ")} />}
        </DialogBody>
        <DialogFooter>
          <Button type="button" variant="outline" disabled={blocked} onClick={() => submit(null)}>{t("request.reset")}</Button>
          {!conflict && <Button type="submit" disabled={wait.isRunning} pending={busy}>{t("common:actions.save")}</Button>}
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>;
}
