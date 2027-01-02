import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState, type ComponentProps } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { currentUserQueryKey, useCurrentUser } from "@/auth/useCurrentUser";
import { sessionSignal } from "@/auth/sessionScope";
import { ApiError } from "@/shared/api/ApiError";
import { apiErrorMessage, isPermissionLossError } from "@/shared/api/errorMessage";
import type { MeResponse } from "@/shared/api/types";
import { useRetryAfterOf } from "@/shared/api/useRetryAfterCountdown";
import { useAssistantProposal, withAssistantProposal, type AssistantActionAdapter } from "@/shared/assistant-actions";
import { useMountedRef } from "@/shared/hooks/useMountedRef";
import { isPast } from "@/shared/time/serverClock";
import { Button } from "@/shared/ui/button";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { FormError } from "@/shared/ui/FormError";
import { requestAccess } from "../access";
import { createHelpdeskRequest, helpdeskQueryRoot } from "../api/helpdesk";
import { requestProposal, requestProposalKey } from "../lib/requestProposal";
import { helpdeskPath, newRequestPath } from "../paths";

type ReviewProps = ComponentProps<NonNullable<AssistantActionAdapter["Review"]>>;

// AssistantActionLimits.TextLength. El servidor decide si la propuesta debe pasar al formulario.
const shortText = 200;

/** El clic confirma exactamente los datos mostrados. La página recibe únicamente el id de la propuesta. */
export function RequestReview(props: ReviewProps) {
  const { t } = useTranslation("helpdeskNew");
  const { data: me } = useCurrentUser();
  if (!me?.activeTenantId || requestAccess(me) !== "allowed") return props.render(null, t("proposal.unavailable"));
  return <AuthorizedReview {...props} me={me} />;
}

function AuthorizedReview({ proposal, phone, render, me }: ReviewProps & { me: MeResponse }) {
  const { t } = useTranslation(["helpdeskNew", "errors"]);
  const [openedBy] = useState(() => ({ id: me.id, tenant: me.activeTenantId, session: sessionSignal() }));
  const client = useQueryClient();
  const mounted = useMountedRef();
  const action = useAssistantProposal(requestProposalKey, requestProposal, undefined, undefined, {
    messageProposalId: proposal.id, readOnMount: false, readReceipt: true,
  });
  const sending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [uncertain, setUncertain] = useState(false);
  const wait = useRetryAfterOf(error);
  if (openedBy.id !== me.id || openedBy.tenant !== me.activeTenantId || openedBy.session.aborted || isPermissionLossError(error)
    || action.status !== "ready" || action.proposal !== proposal || (proposal.expiresAtUtc && isPast(proposal.expiresAtUtc)))
    return render(null, t("proposal.unavailable"));
  const { type, title, description, visibility, attachments } = action.formValues;
  const shared = visibility === "Shared";
  const canSend = proposal.confirmIn === "chat" && shared && !attachments && description.length <= shortText
    && !proposal.values.some(value => value.doubt);
  const size = phone ? "lg" : "default";
  const send = async () => {
    if (sending.current || !canSend || wait.isRunning || uncertain) return;
    const session = openedBy.session;
    const current = () => {
      const account = client.getQueryData<MeResponse>(currentUserQueryKey);
      return !session.aborted && mounted.current && account && account.id === me.id
        && account.activeTenantId === me.activeTenantId && requestAccess(account) === "allowed";
    };
    if (!current()) return;
    sending.current = true;
    setBusy(true);
    setError(null);
    let posted = false;
    try {
      await action.send(key => {
        if (!current()) throw new DOMException("", "AbortError");
        posted = true;
        return createHelpdeskRequest({ type, title, description, visibility }, key, session);
      });
      if (current()) setUncertain(true);
    } catch (failure) {
      if (!current()) return;
      if (posted && (!(failure instanceof ApiError) || failure.isNetworkError || failure.status >= 500)) setUncertain(true);
      else if (!(failure instanceof DOMException && failure.name === "AbortError")) setError(failure);
      if (isPermissionLossError(failure)) void client.invalidateQueries({ queryKey: currentUserQueryKey });
    } finally {
      if (posted && !session.aborted) void client.invalidateQueries({ queryKey: [...helpdeskQueryRoot, "list"] });
      sending.current = false;
      if (mounted.current) setBusy(false);
    }
  };

  if (uncertain) return render(null, <Link to={helpdeskPath}>{t("proposal.check")}</Link>);
  return render(<div className="space-y-3 px-4 py-4">
    <DetailGrid layout="stacked" items={[
      { key: "type", label: t("type"), value: t(type === "Problem" ? "problem" : "improvement"), compact: !phone },
      { key: "visibility", label: t("privacy"), value: t(shared ? "shared" : "private"), compact: !phone },
      { key: "title", label: t("title"), value: title },
      { key: "description", label: t(type === "Problem" ? "problemDetail" : "improvementDetail"),
        value: description, valueClassName: "whitespace-pre-wrap" },
    ]} />
    <p>{t(shared ? "sharedAudience" : "privateAudience")}</p>
    <p>{t("proposal.recipient")}</p>
    {attachments && <p>{t("proposal.attach")}</p>}
    {proposal.effect && <p>{proposal.effect}</p>}
    {error != null && <FormError message={apiErrorMessage(error, t)} />}
  </div>, <div className="flex flex-col gap-2 @md:flex-row @md:items-center">
    <span className="flex-1">{t("proposal.pending")}</span>
    {!busy && <Button variant="outline" asChild size={size}>
      <Link to={withAssistantProposal(newRequestPath, proposal.id)}>{t(canSend ? "proposal.change" : "proposal.open")}</Link>
    </Button>}
    {canSend && <Button type="button" size={size} pending={busy} disabled={wait.isRunning}
      onClick={() => void send()}>{wait.label ?? t("sendToSupport")}</Button>}
  </div>);
}
