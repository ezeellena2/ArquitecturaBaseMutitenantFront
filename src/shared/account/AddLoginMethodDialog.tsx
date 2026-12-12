import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import type { TFunction } from "i18next";
import { useEffect, useMemo, useRef, useState } from "react";
import { Controller, useController, useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toastSuccess } from "@/shared/ui/sonner";
import { z } from "zod";
import { ApiError } from "@/shared/api/ApiError";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { applyApiErrorToForm } from "@/shared/api/formErrors";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import { useRetryAfterCountdown } from "@/shared/api/useRetryAfterCountdown";
import { useCountdown } from "@/shared/hooks/useCountdown";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import type { AccountLoginMethod, LoginDestination } from "@/shared/api/types";
import { maskEmail, maskPhone } from "@/shared/format/personalData";
import { Button } from "@/shared/ui/button";
import { FormField } from "@/shared/ui/FormField";
import { FormError } from "@/shared/ui/FormError";
import { EmailField } from "@/shared/ui/fields/EmailField";
import { PhoneField } from "@/shared/ui/fields/PhoneField";
import { OtpInput } from "@/shared/ui/OtpInput";
import { Picker } from "@/shared/ui/Picker";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { accountMethodsQueryKey, addLoginMethod, sendLoginMethodCode, verifyLoginMethod } from "./api/loginMethods";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { invalidateNotifications } from "@/layouts/notifications/api";
import { loginMethodErrorField } from "./errors";
import { useHasLoginChannel } from "./useLoginChannels";
import { useAppChrome } from "@/shared/ui/app/AppChrome";

interface AccountCodeVerification {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly successMessage: string;
  sendCode(key: string): Promise<{ readonly resendAfterSeconds: number }>;
  verifyCode(code: string, key: string): Promise<void>;
}
interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onComplete: () => void;
  returnFocusTo?: HTMLElement | null;
  method?: AccountLoginMethod;
  /** Otro recorrido de verificación de WhatsApp comparte el diálogo, con su propio destinatario y operaciones. */
  verification?: AccountCodeVerification;
}
const codeLength = 6;

/// Ninguna elección se descarta en silencio (162): el correo y el número quedan escritos los dos mientras el diálogo está
/// abierto, y pasar entre «Correo» y «WhatsApp» no borra ninguno. Se valida y se manda solo el del canal elegido, como en
/// el ingreso (`authDestinationSchema`).
function destinationSchema(t: TFunction) {
  return z.object({
    type: z.enum(["email", "phone"]),
    email: z.string(),
    phone: z.object({ country: z.string(), number: z.string() }),
  }).superRefine((value, context) => {
    if (value.type === "email" && !z.email().safeParse(value.email).success) {
      context.addIssue({ code: "custom", path: ["email"], message: t("auth:login.emailInvalid") });
    }
    if (value.type === "phone" && (value.phone.country === "" || value.phone.number.trim() === "")) {
      context.addIssue({ code: "custom", path: ["phone"], message: t("common:phone.invalid") });
    }
  });
}
type DestinationFields = z.infer<ReturnType<typeof destinationSchema>>;
const destinationOf = (values: DestinationFields): LoginDestination => values.type === "phone"
  ? { type: "phone", phone: { ...values.phone } } : { type: "email", email: values.email };
function codeSchema(t: TFunction) { return z.object({ code: z.string().length(codeLength, t("common:code.incomplete")) }); }
type CodeForm = z.infer<ReturnType<typeof codeSchema>>;
type SendOperation = { revision: number } & ({ destination: LoginDestination; methodId?: string } | { destination: null; methodId: string });
interface VerifyOperation { revision: number; methodId: string; code: string }
function sameSend(a: SendOperation, b: SendOperation) {
  if (a.revision !== b.revision || a.methodId !== b.methodId) return false;
  if (!a.destination || !b.destination) return a.destination === b.destination;
  return a.destination.type === "email" && b.destination.type === "email" ? a.destination.email === b.destination.email
    : a.destination.type === "phone" && b.destination.type === "phone" && a.destination.phone.country === b.destination.phone.country && a.destination.phone.number === b.destination.phone.number;
}

/** Un recorrido nuevo al abrir o cambiar de método; ningún dato personal sale de la memoria del diálogo. */
export function AddLoginMethodDialog(props: Props) {
  return props.open ? <AddLoginMethodFlow key={props.verification?.id ?? props.method?.id ?? "new"} {...props} /> : null;
}

function AddLoginMethodFlow({ onOpenChange, onComplete, method, verification, returnFocusTo }: Props) {
  const { t } = useTranslation(["account", "auth", "common", "errors"]);
  const restoreFocus = useRestoreFocusOnClose(true, returnFocusTo);
  const whatsApp = useHasLoginChannel("whatsapp");
  const queryClient = useQueryClient();
  const { phone: isPhone } = useAppChrome();
  const [step, setStep] = useState<SendOperation | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const schema = useMemo(() => destinationSchema(t), [t]);
  const otpSchema = useMemo(() => codeSchema(t), [t]);
  const form = useForm<DestinationFields>({ resolver: zodResolver(schema), reValidateMode: "onSubmit",
    defaultValues: { type: "email", email: method?.value ?? "", phone: { country: "", number: "" } } });
  const codeForm = useForm<CodeForm>({ resolver: zodResolver(otpSchema), defaultValues: { code: "" }, reValidateMode: "onSubmit" });
  const code = useController({ control: codeForm.control, name: "code" });
  const type = useWatch({ control: form.control, name: "type" });
  const retry = useRetryAfterCountdown();
  const resend = useCountdown(0);
  const revision = useRef(0);
  const alive = useRef(true);
  const started = useRef(false);
  const existingId = verification?.id ?? method?.id;
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  // Los métodos, la cuenta y la campana, que pide un método propio mientras no lo hay.
  function refreshAccount() {
    void queryClient.invalidateQueries({ queryKey: accountMethodsQueryKey });
    void queryClient.invalidateQueries({ queryKey: currentUserQueryKey });
    void invalidateNotifications(queryClient);
  }
  const request = useIdempotentMutation(async (operation: SendOperation, key) => {
    if (verification) return { methodId: verification.id, ...await verification.sendCode(key) };
    if (operation.destination === null) return sendLoginMethodCode(operation.methodId, key);
    if (operation.methodId) return sendLoginMethodCode(operation.methodId, key);
    const result = await addLoginMethod(operation.destination.type === "phone" ? { phone: operation.destination.phone, channel: "whatsapp" } : { email: operation.destination.email }, key);
    refreshAccount();
    return result;
  },
  { meta: { handlesError: true }, sameOperation: sameSend });
  const verify = useIdempotentMutation(async (operation: VerifyOperation, key) => {
    if (verification) { await verification.verifyCode(operation.code, key); return; }
    await verifyLoginMethod(operation.methodId, { code: operation.code }, key);
    // Reconciliar antes de que el helper descarte la respuesta de un diálogo desmontado.
    refreshAccount();
  },
    { meta: { handlesError: true }, sameOperation: (a, b) => a.revision === b.revision && a.methodId === b.methodId && a.code === b.code });
  const busy = request.isPending || verify.isPending;
  const phone = Boolean(verification) || method?.type === "Phone" || (step?.destination?.type ?? type) === "phone";
  function current(operation: { revision: number }) { return alive.current && operation.revision === revision.current; }
  function edit() { revision.current++; form.clearErrors(); setFailure(null); }
  function close() { alive.current = false; revision.current++; onOpenChange(false); }
  function sendExisting() {
    if (existingId) send({ revision: revision.current, methodId: existingId, destination: null });
  }

  function sendRejected(error: unknown) {
    retry.startFromError(error);
    if (!existingId && !step && error instanceof ApiError) {
      if (applyApiErrorToForm(error, form.setError, { email: "email", phone: "phone" })) return;
      // Con campos desconocidos, el error general también se muestra; nunca pisa el mensaje ya ubicado.
      if (error.errors?.phone?.[0] || error.errors?.email?.[0]) { setFailure(apiErrorMessage(error, t)); return; }
    }
    if (!existingId && !step && loginMethodErrorField(error) === "phone") form.setError("phone", { type: "server", message: apiErrorMessage(error, t) });
    else setFailure(apiErrorMessage(error, t));
  }
  function send(operation: SendOperation) {
    setFailure(null);
    request.mutate(operation, {
      onSuccess: (result) => {
        if (!current(operation)) return;
        // Un reenvío aceptado invalida también el intento de verificación anterior.
        revision.current++;
        setStep({ ...operation, revision: revision.current, methodId: result.methodId });
        codeForm.reset({ code: "" });
        resend.restart(result.resendAfterSeconds);
      },
      onError: (error) => { if (current(operation)) sendRejected(error); },
    });
  }
  useEffect(() => {
    if (existingId && !started.current) {
      started.current = true;
      // Un Phone pendiente ya fue normalizado: /code recibe sólo su id y no vuelve a validar países de alta.
      sendExisting();
    }
  });
  function confirm(values: CodeForm) {
    if (!step?.methodId) return;
    setFailure(null);
    const operation = { revision: revision.current, methodId: step.methodId, code: values.code };
    verify.mutate(operation, {
      onSuccess: () => {
        if (!current(operation)) return;
        const value = phone ? maskPhone(destination) : destination;
        toastSuccess(verification?.successMessage ?? t(method ? "account:verifiedToast" : phone ? "account:phoneAdded" : "account:added", { value }));
        onComplete(); close();
      },
      onError: (error) => {
        if (!current(operation)) return;
        retry.startFromError(error);
        if (error instanceof ApiError && applyApiErrorToForm(error, codeForm.setError, { code: "code" })) return;
        if (loginMethodErrorField(error) === "code") codeForm.setError("code", { type: "server", message: apiErrorMessage(error, t) });
        else setFailure(apiErrorMessage(error, t));
      },
    });
  }
  const destination = method?.value ?? (step?.destination?.type === "phone" ? step.destination.phone.number : step?.destination?.email ?? "");
  const hint = verification?.description ?? t(phone ? "account:phoneSentHint" : "account:sentHint", { value: phone ? maskPhone(destination) : maskEmail(destination) });
  const resendAction = step ? <Button type="button" variant="link" className="self-start md:mr-auto" disabled={busy || resend.isRunning || retry.isRunning}
    onClick={() => send({ ...step, revision: revision.current })}>{retry.label ?? (resend.isRunning ? t("common:code.resendIn", { seconds: resend.seconds }) : t("common:code.resend"))}</Button> : null;
  return <Dialog open onOpenChange={(open) => { if (!open) close(); }}>
    <DialogContent size="sm" onCloseAutoFocus={restoreFocus} aria-describedby={step ? "method-code-hint" : undefined}>
      <form noValidate onSubmit={(event) => {
        if (existingId && !step) { event.preventDefault(); sendExisting(); }
        else void (step ? codeForm.handleSubmit(confirm) : form.handleSubmit((values) => send({ destination: destinationOf(values), revision: revision.current })))(event);
      }}>
        <DialogHeader><DialogTitle>{verification?.title ?? t(method || step ? phone ? "account:verifyPhoneTitle" : "account:verifyTitle" : whatsApp ? "account:add" : "account:addEmail")}</DialogTitle></DialogHeader>
        <DialogBody>
          {step ? <>
            <DialogDescription id="method-code-hint">{hint}</DialogDescription>
            <OtpInput length={codeLength} value={code.field.value} label={t("common:code.label")} autoFocus disabled={busy} error={codeForm.formState.errors.code?.message}
              aria-describedby="method-code-hint" onChange={(value) => { revision.current++; code.field.onChange(value); codeForm.clearErrors("code"); setFailure(null); }} />
            {phone ? <p className="text-xs text-[var(--t3)]">{t("common:code.whatsappNotice")}</p> : null}
            {isPhone ? resendAction : null}
          </> : existingId ? <DialogDescription>{request.isPending ? t("common:code.sending")
            : verification?.description ?? (phone ? maskPhone(method?.value ?? "") : maskEmail(method?.value ?? ""))}</DialogDescription> : <>
            {/* 262: el correo o el teléfono se elige en la pieza, como todo lo que se elige de una lista. */}
            {whatsApp ? <FormField label={t("account:chooseMethod")}>
              <Picker disabled={busy} value={type} onChange={(choice) => { if (choice !== type) { edit(); form.setValue("type", choice as "email" | "phone"); } }}
                options={(["email", "phone"] as const).map((choice) => ({ value: choice, label: t(choice === "phone" ? "account:phone" : "account:email") }))} />
            </FormField> : null}
            {type === "phone" && whatsApp ? <Controller control={form.control} name="phone" render={({ field }) => <FormField label={t("account:phoneNumber")} error={form.getFieldState("phone", form.formState).error?.message}>
              <PhoneField usage="whatsapp" name={field.name} value={field.value} onChange={(value) => { edit(); field.onChange(value); }} disabled={busy} />
            </FormField>} /> : <Controller control={form.control} name="email" render={({ field }) => <FormField label={t("account:email")} error={form.getFieldState("email", form.formState).error?.message}>
              <EmailField name={field.name} ref={field.ref} value={field.value ?? ""} onChange={(value) => { edit(); field.onChange(value); }} onBlur={field.onBlur} disabled={busy} />
            </FormField>} />}
          </>}
          <FormError message={failure} />
        </DialogBody>
        <DialogFooter>
          {!isPhone ? resendAction : null}
          <Button type="button" variant="outline" onClick={close}>{t("account:cancel")}</Button>
          <Button type="submit" disabled={retry.isRunning} pending={busy} pendingLabel={t(step ? "common:code.verifying" : "common:code.sending")}>{retry.label ?? t(step ? "common:code.verify" : "common:code.send")}</Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>;
}
