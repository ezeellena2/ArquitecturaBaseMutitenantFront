import { useMutation } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ApiError } from "@/shared/api/ApiError";
import { isNotFoundError, toastActionError } from "@/shared/api/errorMessage";
import { useFormat } from "@/shared/format/useFormat";
import { Button } from "@/shared/ui/button";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { ImportantNotice } from "@/shared/ui/ImportantNotice";
import { InfoButton } from "@/shared/ui/InfoButton";
import { toastSuccess } from "@/shared/ui/sonner";
import {
  discardFormPublication,
  refreshFormPublication,
  resolveFormPublication,
} from "../api/forms";
import type {
  FormDetailResponse,
  FormPublicationResolutionOutcome,
  FormPublicationResponse,
  FormSummaryResponse,
} from "../api/types";
import {
  isPublicationInProgress,
  publishDisabledReason,
  type UnansweredPublicationAttempt,
} from "../lib/formPublication";
import { FormWhatsAppStatus } from "./FormWhatsAppStatus";

export interface PublicationStatusHeaderProps {
  readonly form: FormDetailResponse;
  readonly phone: boolean;
}

/** Estado de publicación en el encabezado del editor con `ⓘ` para `AccountUnavailable` y `NeedsReview` (`FRM-Publicando` s4/s5/s9/s10 y `M-FRM-Editor` s18/s19). */
export function PublicationStatusHeader({ form, phone }: PublicationStatusHeaderProps) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const [noticeKind, setNoticeKind] = useState<"account" | "review" | null>(null);

  const pub = form.publication ?? null;
  const statusSummary = {
    status: (form.activeVersion ? "Published" : "Draft") as FormSummaryResponse["status"],
    activeVersionNumber: form.activeVersion?.number ?? null,
    publication: pub ? { state: pub.state, versionNumber: pub.versionNumber } : null,
  };

  const isAccountUnavailable = pub?.state === "Failed" && pub.errorCode === "WhatsApp.Flow.AccountUnavailable";
  const isNeedsReview = pub?.state === "NeedsReview";

  const statusAction: ReactNode = isAccountUnavailable ? (
    <InfoButton
      label={t("forms:publication.accountUnavailable.whyButton")}
      tone="danger"
      onClick={() => setNoticeKind("account")}
    />
  ) : isNeedsReview ? (
    <InfoButton
      label={
        phone
          ? t("forms:publication.needsReview.whatToDoPhoneLabel")
          : t("forms:publication.needsReview.whatToDoButton")
      }
      tone="danger"
      onClick={() => setNoticeKind("review")}
    />
  ) : undefined;

  const n = pub ? format.formatInteger(pub.versionNumber) : "";

  return (
    <>
      <FormWhatsAppStatus form={statusSummary} phone={phone} editor action={statusAction} />
      {pub && isAccountUnavailable ? (
        <ImportantNotice
          open={noticeKind === "account"}
          onOpenChange={(open) => {
            if (!open) setNoticeKind(null);
          }}
          title={t("forms:forms.status.failedVersion", { n })}
          reason={t("forms:publication.accountUnavailable.reason", { n })}
          detail={t("forms:publication.accountUnavailable.detail")}
          steps={[
            t("forms:publication.accountUnavailable.step1"),
            t("forms:publication.accountUnavailable.step2"),
          ]}
        />
      ) : null}
      {pub && isNeedsReview ? (
        <ImportantNotice
          open={noticeKind === "review"}
          onOpenChange={(open) => {
            if (!open) setNoticeKind(null);
          }}
          title={t("forms:forms.status.needsReviewVersion", { n })}
          reason={t("forms:publication.needsReview.reason", { n })}
          detail={
            pub.flowName
              ? t("forms:publication.needsReview.detailFlow", { flowName: pub.flowName })
              : undefined
          }
          steps={[
            pub.flowName
              ? t("forms:publication.needsReview.step1")
              : t("forms:publication.needsReview.step1WithoutFlow"),
            t("forms:publication.needsReview.step2"),
          ]}
        />
      ) : null}
    </>
  );
}

export interface PublicationBandProps {
  readonly form: FormDetailResponse;
  readonly phone: boolean;
  readonly isDirty: boolean;
  readonly saving: boolean;
  readonly pollingCut: boolean;
  readonly unansweredAttempt: UnansweredPublicationAttempt | null;
  readonly repeatingAttempt: boolean;
  readonly onDiscardDraft: () => void;
  readonly onSaveDraft: () => void;
  readonly onOpenPublish: () => void;
  readonly onOpenOfficialPreview: () => void;
  readonly onRepeatAttempt: () => void;
  readonly onPublicationChecked: (next: FormPublicationResponse) => Promise<void>;
  readonly onReloadForm: () => Promise<void>;
}

const phoneRowClass =
  "flex items-center gap-3 [&>[data-slot=button]]:h-12.5 [&>[data-slot=button]]:min-w-0 [&>[data-slot=button]]:flex-1 [&>[data-slot=button]]:rounded-[0.75rem] [&>[data-slot=button]]:px-2 [&>[data-slot=button]]:text-[1rem] [&>[data-slot=button]]:leading-tight [&>[data-slot=button]]:whitespace-normal";

/** Acciones de borrador y de publicación en la banda del editor y en el pie fijo del teléfono (`FRM-Publicando`, `M-FRM-Editor`, 175, 186, 211 y 225). */
export function PublicationBand({
  form,
  phone,
  isDirty,
  saving,
  pollingCut,
  unansweredAttempt,
  repeatingAttempt,
  onDiscardDraft,
  onSaveDraft,
  onOpenPublish,
  onOpenOfficialPreview,
  onRepeatAttempt,
  onPublicationChecked,
  onReloadForm,
}: PublicationBandProps): ReactNode {
  const { t } = useTranslation(["forms", "common", "errors"]);
  const format = useFormat();

  const [confirmKind, setConfirmKind] = useState<"discard" | "published" | "notPublished" | null>(null);

  const editable = form.canManage;
  const canPublish = form.canPublish;
  const pub = form.publication ?? null;

  const checkMutation = useMutation({
    mutationFn: (publicationId: string) => refreshFormPublication(form.id, publicationId),
    onSuccess: async (nextPub) => {
      await onPublicationChecked(nextPub);
    },
    onError: async (err) => {
      if (isNotFoundError(err)) {
        await onReloadForm();
      }
      toastActionError(err, t);
    },
  });

  const discardMutation = useMutation({
    mutationFn: (publicationId: string) => discardFormPublication(form.id, publicationId),
    onSuccess: async (nextPub) => {
      setConfirmKind(null);
      await onReloadForm();
      toastSuccess(t("forms:publication.toasts.discarded", { n: format.formatInteger(nextPub.versionNumber) }));
    },
    onError: async (err) => {
      setConfirmKind(null);
      if (err instanceof ApiError && err.code === "Forms.Publication.NotDiscardable") {
        await onReloadForm();
      }
      toastActionError(err, t);
    },
  });

  const resolveMutation = useMutation({
    mutationFn: ({
      publicationId,
      outcome,
    }: {
      readonly publicationId: string;
      readonly outcome: NonNullable<FormPublicationResolutionOutcome>;
    }) => resolveFormPublication(form.id, publicationId, { outcome }),
    onSuccess: async (nextPub, variables) => {
      setConfirmKind(null);
      await onReloadForm();
      if (variables.outcome === "Published") {
        toastSuccess(t("forms:publication.toasts.published", { n: format.formatInteger(nextPub.versionNumber) }));
      }
    },
    onError: async (err) => {
      setConfirmKind(null);
      if (err instanceof ApiError && err.code === "Forms.Publication.NotResolvable") {
        await onReloadForm();
      }
      toastActionError(err, t);
    },
  });

  const hasActiveVersion = form.activeVersion !== null && form.activeVersion !== undefined;

  const officialPreviewButton = hasActiveVersion ? (
    <Button type="button" variant="outline" onClick={onOpenOfficialPreview}>
      {t("forms:officialPreview.open")}
    </Button>
  ) : null;

  if (!editable && !canPublish) {
    return !phone && officialPreviewButton ? officialPreviewButton : undefined;
  }

  const showCheck = Boolean(
    canPublish
      && pub
      && (pub.state === "Unconfirmed"
        || pub.state === "NeedsReview"
        || (isPublicationInProgress(pub.state) && pollingCut)),
  );
  const showDiscardPublication = Boolean(canPublish && pub?.state === "Unconfirmed" && !isDirty && !saving);
  const showResolve = Boolean(canPublish && pub?.state === "NeedsReview");
  const showRepeatAttempt = Boolean(canPublish && unansweredAttempt !== null);

  const disabledReason = publishDisabledReason({
    canPublish,
    unansweredVersion: unansweredAttempt?.versionNumber ?? null,
    publication: pub,
    isDirty,
    saving,
    hasConnectedNumber: form.hasConnectedNumber,
    t,
    formatInteger: format.formatInteger,
  });

  const pubVersion = pub ? format.formatInteger(pub.versionNumber) : "";

  const publishButton = (
    <Button
      type="button"
      disabledReason={disabledReason}
      onClick={onOpenPublish}
    >
      {t("forms:publication.publish")}
    </Button>
  );

  const checkButton = pub ? (
    <Button
      type="button"
      variant="outline"
      pending={checkMutation.isPending}
      pendingLabel={t("forms:publication.checking")}
      disabled={discardMutation.isPending || resolveMutation.isPending}
      onClick={() => checkMutation.mutate(pub.id)}
    >
      {t("forms:publication.check")}
    </Button>
  ) : null;

  const discardPublicationButton = pub ? (
    <Button
      type="button"
      variant="outline"
      disabledReason={checkMutation.isPending ? t("forms:publication.reasons.waitCheck") : undefined}
      disabled={discardMutation.isPending}
      onClick={() => setConfirmKind("discard")}
    >
      {t("forms:publication.discard")}
    </Button>
  ) : null;

  const repeatAttemptButton = (
    <Button
      type="button"
      variant="outline"
      pending={repeatingAttempt}
      pendingLabel={t("forms:publication.repeating")}
      onClick={onRepeatAttempt}
    >
      {t("forms:publication.repeatAttempt")}
    </Button>
  );

  const didNotComeOutButton = (
    <Button
      type="button"
      variant="outline"
      disabled={checkMutation.isPending || resolveMutation.isPending}
      onClick={() => setConfirmKind("notPublished")}
    >
      {t("forms:publication.didNotComeOut")}
    </Button>
  );

  const cameOutButton = (
    <Button
      type="button"
      variant="outline"
      disabled={checkMutation.isPending || resolveMutation.isPending}
      onClick={() => setConfirmKind("published")}
    >
      {t("forms:publication.cameOut")}
    </Button>
  );

  const confirmDialogs = pub ? (
    <>
      <ConfirmDialog
        open={confirmKind === "discard"}
        onOpenChange={(open) => {
          if (!open) setConfirmKind(null);
        }}
        title={t("forms:publication.discardDialog.title", { n: pubVersion })}
        description={
          form.activeVersion
            ? t("forms:publication.discardDialog.descriptionWithActive", {
                active: format.formatInteger(form.activeVersion.number),
              })
            : t("forms:publication.discardDialog.descriptionWithoutActive")
        }
        confirmLabel={t("forms:publication.discardDialog.confirm")}
        destructive
        pending={discardMutation.isPending}
        pendingLabel={t("forms:publication.discarding")}
        onConfirm={() => discardMutation.mutate(pub.id)}
      />
      <ConfirmDialog
        open={confirmKind === "published"}
        onOpenChange={(open) => {
          if (!open) setConfirmKind(null);
        }}
        title={t("forms:publication.resolveDialog.cameOutTitle", { n: pubVersion })}
        description={pub.flowName ?? t("forms:publication.resolveDialog.fallbackDescription")}
        confirmLabel={t("forms:publication.cameOut")}
        pending={resolveMutation.isPending && confirmKind === "published"}
        pendingLabel={t("common:states.saving")}
        onConfirm={() => resolveMutation.mutate({ publicationId: pub.id, outcome: "Published" })}
      />
      <ConfirmDialog
        open={confirmKind === "notPublished"}
        onOpenChange={(open) => {
          if (!open) setConfirmKind(null);
        }}
        title={t("forms:publication.resolveDialog.didNotComeOutTitle", { n: pubVersion })}
        description={pub.flowName ?? t("forms:publication.resolveDialog.fallbackDescription")}
        confirmLabel={t("forms:publication.didNotComeOut")}
        pending={resolveMutation.isPending && confirmKind === "notPublished"}
        pendingLabel={t("common:states.saving")}
        onConfirm={() => resolveMutation.mutate({ publicationId: pub.id, outcome: "NotPublished" })}
      />
    </>
  ) : null;

  if (phone) {
    if (editable && (isDirty || saving)) {
      return (
        <>
          <Button
            type="button"
            variant="outline"
            disabled={!isDirty || saving}
            onClick={onDiscardDraft}
          >
            {t("forms:formEditor.discard")}
          </Button>
          <Button
            type="button"
            disabled={!isDirty}
            pending={saving}
            pendingLabel={t("common:states.saving")}
            onClick={onSaveDraft}
          >
            {t("forms:formEditor.save")}
          </Button>
          {confirmDialogs}
        </>
      );
    }

    if (showResolve) {
      return (
        <>
          <div data-slot="phone-publication-rows" className="flex h-auto! min-w-0 flex-1 flex-col gap-2.5 px-0!">
            <div className={phoneRowClass}>
              {didNotComeOutButton}
              {cameOutButton}
            </div>
            <div className={phoneRowClass}>{checkButton}</div>
            <div className={phoneRowClass}>{publishButton}</div>
          </div>
          {confirmDialogs}
        </>
      );
    }

    if (showDiscardPublication) {
      return (
        <>
          <div data-slot="phone-publication-rows" className="flex h-auto! min-w-0 flex-1 flex-col gap-2.5 px-0!">
            <div className={phoneRowClass}>{checkButton}</div>
            <div className={phoneRowClass}>{discardPublicationButton}</div>
            <div className={phoneRowClass}>{publishButton}</div>
          </div>
          {confirmDialogs}
        </>
      );
    }

    if (showRepeatAttempt) {
      return (
        <>
          <div data-slot="phone-publication-rows" className="flex h-auto! min-w-0 flex-1 flex-col gap-2.5 px-0!">
            <div className={phoneRowClass}>{repeatAttemptButton}</div>
            <div className={phoneRowClass}>{publishButton}</div>
          </div>
          {confirmDialogs}
        </>
      );
    }

    if (showCheck) {
      return (
        <>
          <div data-slot="phone-publication-rows" className="flex h-auto! min-w-0 flex-1 flex-col gap-2.5 px-0!">
            <div className={phoneRowClass}>{checkButton}</div>
            <div className={phoneRowClass}>{publishButton}</div>
          </div>
          {confirmDialogs}
        </>
      );
    }

    return (
      <>
        {publishButton}
        {confirmDialogs}
      </>
    );
  }

  return (
    <>
      {editable && !showDiscardPublication ? (
        <Button
          type="button"
          variant="outline"
          disabled={!isDirty || saving}
          onClick={onDiscardDraft}
        >
          {t("forms:formEditor.discard")}
        </Button>
      ) : null}
      {editable ? (
        <Button
          type="button"
          variant="outline"
          disabled={!isDirty}
          pending={saving}
          pendingLabel={t("common:states.saving")}
          onClick={onSaveDraft}
        >
          {t("forms:formEditor.save")}
        </Button>
      ) : null}
      {showRepeatAttempt ? repeatAttemptButton : null}
      {showCheck ? checkButton : null}
      {showDiscardPublication ? discardPublicationButton : null}
      {showResolve ? (
        <>
          {didNotComeOutButton}
          {cameOutButton}
        </>
      ) : null}
      {publishButton}
      {officialPreviewButton}
      {confirmDialogs}
    </>
  );
}
