// Plataforma muestra el acceso actual y confirma una sola decisión con su versión, motivo y segundo factor.
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { invalidateNotifications } from "@/layouts/notifications/api";
import { validationConstraints } from "@/shared/api/generated/validation";
import { ApiError } from "@/shared/api/ApiError";
import { actionErrorMessage, isConcurrencyConflict } from "@/shared/api/errorMessage";
import { useRecentAuthenticationPurpose } from "@/shared/api/recentAuthentication";
import type { PlatformModuleRequestResponse as RequestRow } from "@/shared/api/types";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import { useFormat } from "@/shared/format/useFormat";
import { ReasonDialog, type ReasonDialogValues } from "@/shared/platform/ReasonDialog";
import { Banner } from "@/shared/ui/Banner";
import { DetailGrid, type DetailGridItem } from "@/shared/ui/DetailGrid";
import { toastSuccess } from "@/shared/ui/sonner";
import { useApprovalBlock } from "./useApprovalBlock";
import { approveModuleRequest, platformModulesQueryRoot, rejectModuleRequest } from "./api/modules";

export interface Decision {
  row: RequestRow;
  action: "approve" | "reject";
  trigger: HTMLElement | null;
  search: string;
}

const conflicts = ["Features.Request.NotAllowed", "Features.Request.NotPending", "Features.Organization.Unavailable"];

export function DecisionDialog({ decision: { row, action, trigger }, close }: { decision: Decision; close: () => void }) {
  const { t } = useTranslation(["modules", "common"]);
  const format = useFormat();
  const client = useQueryClient();
  const approving = action === "approve";
  const subject = [row.organizationName, row.organizationSlug, row.moduleName].join(" · ");
  useRecentAuthenticationPurpose(t(approving ? "inbox.approveProof" : "inbox.rejectProof", { subject }));
  const mutation = useIdempotentMutation(({ reason, expiresOn }: ReasonDialogValues, key) => approving
    ? approveModuleRequest(row.id, { version: row.version, reason, expiresOn }, key)
    : rejectModuleRequest(row.id, { version: row.version, publicReason: reason }, key), {
    meta: { handlesError: true }, gcTime: 0,
    sameOperation: (a, b) => a.reason === b.reason && a.expiresOn === b.expiresOn,
  });
  function message(error: unknown) {
    if (isConcurrencyConflict(error) || error instanceof ApiError && error.code === "Features.Request.NotPending")
      return t("inbox.changed");
    return actionErrorMessage(error, t);
  }
  return <ReasonDialog title={t(approving ? "inbox.approveTitle" : "inbox.rejectTitle")}
    description={<>{subject}<span className="block">{t(approving ? "inbox.approveText" : "inbox.rejectText")}</span>
      {row.on && row.endsOn ? <span className="block">{t("untilDate", { date: format.formatDate(row.endsOn) })}</span> : null}</>}
    confirmLabel={t(approving ? "inbox.approve" : "inbox.reject")} pendingLabel={t("common:states.saving")}
    reasonMaxLength={approving ? validationConstraints.ApproveModuleHttpRequest.reason.maxLength : validationConstraints.RejectModuleHttpRequest.publicReason.maxLength}
    reasonLabel={t(approving ? "inbox.internal" : "inbox.public")} destructive={!approving} returnFocusTo={trigger}
    date={approving ? { optional: true, label: t("inbox.lastDay") } : undefined}
    stateConflictCodes={conflicts} queryRoot={platformModulesQueryRoot} errorMessage={message}
    codeFieldMap={{ "Features.Request.ExpiryInPast": "expiresOn", "Features.Request.ExpiryShortens": "expiresOn" }}
    onClose={close} mutationFn={(values) => mutation.mutateAsync(values)}
    onSuccess={async () => {
      toastSuccess(t(approving ? "inbox.approved" : "request.rejected"));
      await Promise.all([client.invalidateQueries({ queryKey: platformModulesQueryRoot }),
        client.invalidateQueries({ queryKey: ["platform-home"] }), invalidateNotifications(client)]);
    }} />;
}

export function RequestDetail({ row }: { row: RequestRow }) {
  const { t } = useTranslation("modules");
  const format = useFormat();
  const block = useApprovalBlock();
  const items: DetailGridItem[] = [
    { key: "organization", label: t("inbox.organization"), value: row.organizationName },
    { key: "slug", label: t("inbox.slug"), value: row.organizationSlug },
    { key: "module", label: t("module"), value: row.moduleName },
    { key: "status", label: t("inbox.state"), value: format.formatEnum("ModuleRequestState", row.state) },
    { key: "by", label: t("inbox.by"), value: row.requestedBy.name ?? t("inbox.deleted") },
    { key: "at", label: t("inbox.date"), value: format.formatDateTime(row.requestedAtUtc) },
    { key: "until", label: t("inbox.current"), value: !row.on ? t("inbox.off") : row.endsOn ?
      t("untilDate", { date: format.formatDate(row.endsOn) }) : t("noEnd") },
  ];
  if (row.decidedBy) items.push({ key: "operator", label: t("inbox.operator"), value: row.decidedBy.name ?? t("inbox.deleted") });
  if (row.decidedAtUtc) items.push({ key: "reply", label: t("reply"), value: format.formatDateTime(row.decidedAtUtc) });
  if (row.expiresOn) items.push({ key: "end", label: t("until"), value: format.formatDate(row.expiresOn) });
  if (row.reason) items.push({ key: "reason", label: t("inbox.internal"), value: row.reason });
  if (row.publicReason) items.push({ key: "public", label: t("inbox.public"), value: row.publicReason });
  if (row.previous) {
    const previous = row.previous;
    items.push({ key: "previous", label: t("inbox.previous"), value: [
      format.formatEnum("ModuleRequestState", previous.state), format.formatDateTime(previous.decidedAtUtc),
      previous.expiresOn && t("untilDate", { date: format.formatDate(previous.expiresOn) }), previous.publicReason, previous.reason,
    ].filter(Boolean).join(" · ") });
  }
  return <>
    <DetailGrid layout="summary" items={items} />
    {row.state === "Pending" && (!row.offered || row.organizationStatus !== "Active") ?
      <Banner tone="warning">{block(row)}</Banner> : null}
  </>;
}
