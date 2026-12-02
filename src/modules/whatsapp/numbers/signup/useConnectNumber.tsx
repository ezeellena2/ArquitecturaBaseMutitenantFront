import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ApiError } from "@/shared/api/ApiError";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import { useFormat } from "@/shared/format/useFormat";
import { ImportantNotice } from "@/shared/ui/ImportantNotice";
import { toastError, toastInfo, toastSuccess } from "@/shared/ui/sonner";
import type { ConnectWhatsAppNumberRequest, WhatsAppNumberSelectionResponse, WhatsAppSignupConfigResponse } from "../../api/types";
import { formatPhoneOrRaw } from "../../lib/values";
import { contactQueryKey, fetchContact, isNumberSelection } from "../api/numbers";
import { MetaWindowNotice } from "../components/MetaWindowNotice";
import { ReconnectMismatchDialog } from "../components/ReconnectMismatchDialog";
import { SelectSignupNumberDialog } from "../components/SelectSignupNumberDialog";
import { TwoStepVerificationDialog } from "../components/TwoStepVerificationDialog";
import { useEmbeddedSignup } from "./useEmbeddedSignup";

type Failure =
  | { kind: "meta"; metaCode: string | null }
  | { kind: "reason"; reason: string }
  | { kind: "twoStep"; displayNumber: string | null; metaCode: string; isReconnect: boolean }
  | { kind: "mismatch"; selectedNumber: string | null; expectedNumber: string | null; fallbackDetail?: string };

interface SelectionState {
  response: WhatsAppNumberSelectionResponse;
  companyId?: string | null;
  expectedChannelId?: string | null;
  isReconnect: boolean;
}

const metaCodeOf = (error: ApiError): string | null => {
  const value = error.problem.metaCode;
  return typeof value === "string" || typeof value === "number" ? String(value) : null;
};

const problemText = (error: ApiError, key: string): string | null => {
  const value = error.problem[key];
  return typeof value === "string" && value.length > 0 ? value : null;
};

function connectedDisplayNumber(response: unknown): string | null {
  if (typeof response !== "object" || response === null) return null;
  if ("displayNumber" in response && typeof response.displayNumber === "string") return response.displayNumber;
  if ("number" in response && typeof response.number === "object" && response.number !== null
    && "displayNumber" in response.number && typeof response.number.displayNumber === "string") {
    return response.number.displayNumber;
  }
  return null;
}

const sameOperation = (previous: ConnectWhatsAppNumberRequest, next: ConnectWhatsAppNumberRequest) =>
  previous.code === next.code
  && previous.selectionToken === next.selectionToken
  && previous.selectedPhoneNumberId === next.selectedPhoneNumberId
  && previous.expectedChannelId === next.expectedChannelId;

/// El alta y la reconexión de un número de punta a punta (WA-Alta, Plat-WA-Alta, WA-Admin y sus M-*): abre la ventana
/// de Meta y manda `code` + ids; si Meta devuelve varios números en coexistencia (`202 Accepted`), abre el selector antes
/// de confirmar. Muestra avisos propios para verificación en dos pasos (`133005`) y número distinto al reconectar.
export function useConnectNumber<TResponse>({ variant, connect, onConnected, onAborted }: {
  variant: "organization" | "platform";
  connect: (request: ConnectWhatsAppNumberRequest, idempotencyKey: string) => Promise<TResponse | WhatsAppNumberSelectionResponse>;
  onConnected: () => Promise<void>;
  onAborted?: () => void;
}) {
  const { t } = useTranslation(["whatsapp", "common"]);
  const format = useFormat();
  const signup = useEmbeddedSignup();
  const [failure, setFailure] = useState<Failure | null>(null);
  const [selection, setSelection] = useState<SelectionState | null>(null);
  const mutation = useIdempotentMutation((request: ConnectWhatsAppNumberRequest, key: string) => connect(request, key),
    { meta: { handlesError: true }, sameOperation });
  const contact = useQuery({ queryKey: contactQueryKey, queryFn: ({ signal }) => fetchContact(signal), staleTime: Infinity,
    enabled: (failure?.kind === "meta" || failure?.kind === "reason") && variant === "organization", meta: { silent: true } });

  function handleResponse(result: TResponse | WhatsAppNumberSelectionResponse, context: Omit<SelectionState, "response">) {
    if (isNumberSelection(result)) {
      onAborted?.();
      setSelection({ response: result, ...context });
      return;
    }
    setSelection(null);
    const displayNumber = connectedDisplayNumber(result);
    if (context.isReconnect && displayNumber) {
      toastSuccess(t("whatsapp:numbers.connect.reconnected", { number: formatPhoneOrRaw(format, displayNumber) }));
    } else {
      toastSuccess(t("whatsapp:numbers.connect.connected"));
    }
    void onConnected();
  }

  function handleError(error: ApiError, isReconnect: boolean) {
    if (!error.isNetworkError && error.status < 500) setSelection(null);
    onAborted?.();
    const metaCode = metaCodeOf(error);
    if (error.code === "WhatsApp.Number.TwoStepVerification" || metaCode === "133005") {
      setFailure({ kind: "twoStep", displayNumber: problemText(error, "displayNumber"), metaCode: metaCode ?? "133005", isReconnect });
    } else if (error.code === "WhatsApp.Number.ReconnectMismatch") {
      setFailure({
        kind: "mismatch",
        selectedNumber: problemText(error, "selectedNumber"),
        expectedNumber: problemText(error, "expectedNumber"),
        fallbackDetail: error.detail,
      });
    } else if (error.code === "WhatsApp.Number.MetaRejected") {
      setFailure({ kind: "meta", metaCode });
    } else if (error.code === "WhatsApp.Number.SignupExpired" && error.detail) {
      setFailure({ kind: "reason", reason: error.detail });
    } else {
      toastError(apiErrorMessage(error, t));
    }
  }

  function startFlow(config: WhatsAppSignupConfigResponse, context: Omit<SelectionState, "response">) {
    setFailure(null);
    setSelection(null);
    signup.start(config, (outcome) => {
      if (outcome.kind === "cancelled") {
        onAborted?.();
        toastInfo(t("whatsapp:numbers.connect.cancelled"));
        return;
      }
      if (outcome.kind === "error") {
        onAborted?.();
        setFailure({ kind: "meta", metaCode: outcome.errorCode });
        return;
      }
      const request: ConnectWhatsAppNumberRequest = {
        code: outcome.code,
        phoneNumberId: outcome.phoneNumberId,
        wabaId: outcome.wabaId,
        coexistence: outcome.coexistence,
        ...(context.expectedChannelId ? { expectedChannelId: context.expectedChannelId } : {}),
        ...(variant === "organization" ? { companyId: context.companyId ?? null } : {}),
      };
      mutation.mutate(request, {
        onSuccess: (result) => handleResponse(result, context),
        onError: (error) => handleError(error, context.isReconnect),
      });
    });
  }

  function begin(config: WhatsAppSignupConfigResponse, companyId?: string | null) {
    startFlow(config, { companyId: companyId ?? null, expectedChannelId: null, isReconnect: false });
  }

  function reconnect(config: WhatsAppSignupConfigResponse, expectedChannelId: string, companyId?: string | null) {
    startFlow(config, { companyId: companyId ?? null, expectedChannelId, isReconnect: true });
  }

  function confirmSelection(selectedPhoneNumberId: string) {
    if (!selection) return;
    const context: Omit<SelectionState, "response"> = {
      companyId: selection.companyId,
      expectedChannelId: selection.expectedChannelId,
      isReconnect: selection.isReconnect,
    };
    const request: ConnectWhatsAppNumberRequest = {
      wabaId: selection.response.wabaId,
      selectionToken: selection.response.selectionToken,
      selectedPhoneNumberId,
      ...(context.expectedChannelId ? { expectedChannelId: context.expectedChannelId } : {}),
      ...(variant === "organization" ? { companyId: context.companyId ?? null } : {}),
    };
    mutation.mutate(request, {
      onSuccess: (result) => handleResponse(result, context),
      onError: (error) => handleError(error, context.isReconnect),
    });
  }

  const supportEmail = contact.data?.supportEmail;
  const steps = [t("whatsapp:numbers.metaError.retry"),
    ...(variant === "platform" ? [t("whatsapp:numbers.metaError.metaSupport")] : supportEmail ? [t("whatsapp:numbers.metaError.support", { email: supportEmail })] : [])];

  const ui = <>
    {signup.waiting ? <MetaWindowNotice onBack={signup.focus} onCancel={() => { signup.cancel(); onAborted?.(); }} /> : null}
    {selection ? <SelectSignupNumberDialog selection={selection.response} connecting={mutation.isPending}
      onConfirm={confirmSelection} onCancel={() => setSelection(null)} /> : null}
    {failure?.kind === "twoStep" ? <TwoStepVerificationDialog displayNumber={failure.displayNumber} metaCode={failure.metaCode}
      isReconnect={failure.isReconnect} onClose={() => setFailure(null)} /> : null}
    {failure?.kind === "mismatch" ? <ReconnectMismatchDialog selectedNumber={failure.selectedNumber} expectedNumber={failure.expectedNumber}
      fallbackDetail={failure.fallbackDetail} onClose={() => setFailure(null)} /> : null}
    {failure?.kind === "meta" || failure?.kind === "reason" ? <ImportantNotice open onOpenChange={(open) => { if (!open) setFailure(null); }}
      title={t("whatsapp:numbers.metaError.title")}
      reason={failure.kind === "reason" ? failure.reason : t("whatsapp:numbers.metaError.reason")}
      detail={failure.kind === "meta" && failure.metaCode ? t("whatsapp:numbers.metaError.code", { code: failure.metaCode }) : undefined}
      steps={steps} /> : null}
  </>;

  return { begin, reconnect, prepare: signup.prepare, waiting: signup.waiting, connecting: mutation.isPending, ui };
}
