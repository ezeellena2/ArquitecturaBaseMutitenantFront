import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { CircleAlert, Info } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useCurrentUser } from "@/auth/useCurrentUser";
import { ApiError } from "@/shared/api/ApiError";
import { apiErrorMessage, isConcurrencyConflict } from "@/shared/api/errorMessage";
import { retryWhileInProgress } from "@/shared/api/useIdempotentMutation";
import { useFormat } from "@/shared/format/useFormat";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Banner } from "@/shared/ui/Banner";
import { Button } from "@/shared/ui/button";
import { DetailGrid, type DetailGridItem } from "@/shared/ui/DetailGrid";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { InfoTip } from "@/shared/ui/InfoTip";
import { Skeleton } from "@/shared/ui/skeleton";
import { catalogQueryKey, fetchCatalog } from "../api/catalogs";
import {
  checkFormPublication,
  formPublicationCheckQueryKey,
  createFormPublication,
  fetchForm,
  fetchFormPublication,
  updateFormDraft,
} from "../api/forms";
import type {
  FormDetailResponse,
  FormPublicationIssueResponse,
  FormPublicationState,
} from "../api/types";
import { applyDraftUpdated, draftFromFormDetail, toUpdateDraftRequest } from "../lib/formDraft";
import { formPublicationInProgressId, formPublicationIssues } from "../errors";
import {
  formatPublicationIssue,
  formatPublicationWarning,
  showsAppOnlyDestination,
  type UnansweredPublicationAttempt,
} from "../lib/formPublication";

export interface PublishDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly form: FormDetailResponse;
  readonly onJumpToQuestion: (fieldId: string) => void;
  readonly onJumpToTitle: (titleId: string) => void;
  readonly onJumpToAudience?: () => void;
  readonly onAccepted: (accepted: {
    readonly publicationId: string;
    readonly state: FormPublicationState;
    readonly versionNumber: number;
  }) => void;
  readonly onNetworkCut: (attempt: UnansweredPublicationAttempt) => Promise<void>;
  readonly onReloadSaved: (fresh: FormDetailResponse) => void;
  /** Una relectura de fondo de la ficha, sin tocar el borrador: la publicación en curso o la baja que el editor no sabía. */
  readonly onSyncPublication: (fresh: FormDetailResponse) => void;
}

type PublishRaceView =
  | {
      readonly kind: "draftChanged";
      readonly fresh: FormDetailResponse | null;
    }
  | {
      readonly kind: "inProgress";
      readonly requestedBy: string | null;
      readonly versionNumber: number;
    };

function publicationFileIssue(error: unknown): FormPublicationIssueResponse[] | undefined {
  if (!(error instanceof ApiError)) return;
  if (error.code === "Forms.Draft.TooManyFiles" || error.code === "Forms.Publication.FilesUnavailable") {
    return [{ code: error.code, path: "questions" }];
  }
}

function WhatZoneSkeleton() {
  return (
    <div data-slot="publish-check-skeleton" className="flex flex-col gap-2.5 px-3.5 py-3">
      <Skeleton className="h-3.5 w-[85%]" />
      <Skeleton className="h-3.5 w-[60%]" />
      <Skeleton className="h-3.5 w-[75%]" />
    </div>
  );
}

/** Una zona del diálogo, «Problemas» o «Avisos» (112): su cabecera con la (i) y una fila por cosa que decir. */
function PublishZone({ headingId, title, help, children }: {
  readonly headingId: string;
  readonly title: string;
  readonly help: string;
  readonly children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={headingId}
      className="overflow-hidden rounded-[0.625rem] border border-[var(--borde)] bg-[var(--superficie)]"
    >
      <div className="flex min-h-9.5 items-center gap-1.5 border-b border-[var(--borde-cab)] bg-[var(--cab)] px-3.5 py-1.5 text-[0.8125rem] font-semibold text-[var(--t1)]">
        <h3 id={headingId}>{title}</h3>
        <InfoTip text={help} title={title} />
      </div>
      <ul>{children}</ul>
    </section>
  );
}

function PublishDialogSession({
  form,
  onClose,
  onSubmittingChange,
  onJumpToQuestion,
  onJumpToTitle,
  onJumpToAudience,
  onAccepted,
  onNetworkCut,
  onReloadSaved,
  onSyncPublication,
}: Omit<PublishDialogProps, "open" | "onOpenChange"> & {
  readonly onClose: () => void;
  readonly onSubmittingChange: (submitting: boolean) => void;
}) {
  const { t } = useTranslation(["forms", "common", "errors"]);
  const format = useFormat();
  const { phone } = useAppChrome();
  const me = useCurrentUser();
  const issuesHeadingId = useId();
  const warningsHeadingId = useId();
  const whatHeadingId = useId();

  const queryClient = useQueryClient();
  const lifetimeRef = useRef<AbortController | null>(null);
  // La clave vale para un mismo cuerpo: el mismo `contentHash` y el mismo `reactivate`.
  const keyByBodyRef = useRef<{ hash: string; reactivate: boolean; key: string } | null>(null);

  const [submitting, setSubmittingState] = useState(false);
  const setSubmitting = (next: boolean) => {
    setSubmittingState(next);
    onSubmittingChange(next);
  };
  const [submitFailure, setSubmitFailure] = useState<unknown>(null);
  const [overrideIssues, setOverrideIssues] = useState<readonly FormPublicationIssueResponse[] | null>(null);
  const [raceView, setRaceView] = useState<PublishRaceView | null>(null);
  // El servidor dijo que publicar reactiva, o ya no, al revés de lo que mostraba el diálogo: se releyó y se avisa arriba.
  const [situationChanged, setSituationChanged] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    lifetimeRef.current = controller;
    return () => controller.abort();
  }, []);

  const checkQueryKey = formPublicationCheckQueryKey(form.id);
  const checkQuery = useQuery({
    queryKey: checkQueryKey,
    queryFn: ({ signal }) => checkFormPublication(form.id, signal),
    staleTime: 0,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    meta: { silent: true },
  });

  const check = checkQuery.data;
  const appOnly = check?.appOnly ?? form.appOnly ?? false;
  const canSwitchToApp = form.canManage && form.audience !== "Customers" && !appOnly;
  const fileCheckIssue = publicationFileIssue(checkQuery.error);
  const effectiveIssues = overrideIssues ?? fileCheckIssue ?? check?.issues ?? [];

  const canReadCatalogs = me.data?.effectivePermissions.organization.includes("formcatalogs.read") ?? false;
  const catalogIdsToName = canReadCatalogs
    ? [
        ...new Set(
          effectiveIssues
            .filter((issue) => issue.code === "Forms.Draft.CatalogTooLarge" && issue.fieldId)
            .map((issue) => form.questions.find((q) => q.fieldId === issue.fieldId)?.catalogId)
            .filter((catalogId): catalogId is string => typeof catalogId === "string" && catalogId.length > 0),
        ),
      ]
    : [];

  const catalogQueries = useQueries({
    queries: catalogIdsToName.map((catalogId) => ({
      queryKey: catalogQueryKey(catalogId),
      queryFn: ({ signal }: { signal: AbortSignal }) => fetchCatalog(catalogId, signal),
      staleTime: 30_000,
      meta: { silent: true },
    })),
  });

  const catalogNames = new Map<string, string>();
  for (const query of catalogQueries) {
    if (query.data) catalogNames.set(query.data.id, query.data.name);
  }

  const versionNumber =
    raceView?.kind === "inProgress"
      ? raceView.versionNumber
      : (check?.nextVersionNumber ?? (form.activeVersion?.number ?? 0) + 1);
  const formattedVersion = format.formatInteger(versionNumber);
  // Publicar un dado de baja es reactivarlo (E17, 131): «Reactivar «…»», con la próxima respuesta, porque la numeración
  // sigue, y sin «No hay cambios»: los Flows viejos no se recuperan. Lo dice el chequeo (`reactivates`), no la ficha del
  // editor, que pudo abrirse antes de la baja (revisión de la E17); la ficha vale solo mientras el chequeo carga.
  const reactivating = check ? check.reactivates : form.deactivated != null;
  const titleAppOnly = check?.appOnly ?? showsAppOnlyDestination(form);
  const dialogTitle = reactivating
    ? t("forms:publishDialog.reactivate.title", { name: form.name })
    : phone
      ? t("forms:publishDialog.titlePhone", { n: formattedVersion })
      : t(titleAppOnly ? "forms:publishDialog.titleApp" : "forms:publishDialog.title", { n: formattedVersion });
  const confirmLabel = reactivating
    ? t("forms:publishDialog.reactivate.confirm", { n: formattedVersion })
    : t("forms:publishDialog.confirm", { n: formattedVersion });

  const formattedIssues = effectiveIssues.map((issue) =>
    formatPublicationIssue(issue, {
      form,
      catalogNames,
      t,
      format,
      formatInteger: format.formatInteger,
      formatEnum: format.formatEnum,
    }),
  );

  // Los avisos (E16, 37) no frenan: no cuentan para el motivo de «Publicar» apagado.
  const formattedWarnings = (check?.warnings ?? []).flatMap((warning) => {
    const formatted = formatPublicationWarning(warning, { form, t, formatInteger: format.formatInteger });
    return formatted ? [formatted] : [];
  });

  const isFirstPublication = !form.prefixLocked && !form.activeVersion;
  const changes = check?.changes ?? [];
  const addedLabels = changes.filter((c) => c.kind === "Added").map((c) => c.label);
  const changedLabels = changes.filter((c) => c.kind === "Changed").map((c) => c.label);
  const removedLabels = changes.filter((c) => c.kind === "Removed").map((c) => c.label);
  const movedLabels = changes.filter((c) => c.kind === "movedToBlock").map((c) => c.label);

  const whatItems: DetailGridItem[] = [
    ...(check?.appOnly !== undefined || form.whatsAppConnected !== undefined || form.appOnly ? [{
      key: "destination", label: t("forms:publication.destination.label"),
      value: t(appOnly ? "forms:publication.destination.app" : "forms:publication.destination.both"),
    }] : []),
    ...(reactivating && check?.nextRecordNumber
      ? [{ key: "nextRecord", label: t("forms:publishDialog.reactivate.nextRecord"), value: check.nextRecordNumber }]
      : []),
    {
      key: "draft",
      label: t("forms:publishDialog.what.draft"),
      value: t("forms:publishDialog.what.savedAt", { date: format.formatDateTime(form.modifiedAtUtc) }),
    },
    {
      key: "questions",
      label: t("forms:publishDialog.what.questions"),
      value: format.formatInteger(form.questions.filter((question) => question.type !== "Rows").length),
    },
    ...(isFirstPublication
      ? [
          {
            key: "prefix",
            label: t("forms:publishDialog.what.prefix"),
            value: (
              <span className="inline-flex flex-wrap items-center gap-1.5">
                <span className="font-mono">{form.prefix}</span>
                <span className="text-[var(--t3)]">{t("forms:publishDialog.what.prefixLocks")}</span>
                <InfoTip
                  standalone
                  text={t("forms:publishDialog.what.prefixHelp", { prefix: form.prefix })}
                  title={t("forms:publishDialog.what.prefix")}
                />
              </span>
            ),
          },
        ]
      : []),
    ...(addedLabels.length > 0
      ? [
          {
            key: "added",
            label: t("forms:publishDialog.what.added"),
            value: t("forms:publishDialog.what.list", { items: addedLabels }),
          },
        ]
      : []),
    ...(changedLabels.length > 0
      ? [
          {
            key: "changed",
            label: t("forms:publishDialog.what.changed"),
            value: t("forms:publishDialog.what.list", { items: changedLabels }),
          },
        ]
      : []),
    ...(removedLabels.length > 0
      ? [
          {
            key: "removed",
            label: t("forms:publishDialog.what.removed"),
            value: t("forms:publishDialog.what.list", { items: removedLabels }),
          },
        ]
      : []),
    ...(movedLabels.length > 0 ? [{
      key: "movedToBlock",
      label: t("forms:publishDialog.what.movedToBlock"),
      value: t("forms:publishDialog.what.list", { items: movedLabels }),
    }] : []),
    ...(check?.hasAccountWithoutFlow
      ? [
          {
            key: "why",
            label: t("forms:publishDialog.what.why"),
            value: t("forms:publishDialog.what.accountWithoutFlow"),
          },
        ]
      : []),
  ];

  const nothingToPublish = Boolean(
    check
      && !reactivating
      && !check.canPublish
      && formattedIssues.length === 0
      && (check.hasConnectedNumber || appOnly)
      && !check.hasAccountWithoutFlow
      && changes.length === 0,
  );

  const primaryDisabledReason =
    formattedIssues.length > 0
      ? t(reactivating ? "forms:publishDialog.reactivate.resolveIssuesReason" : "forms:publishDialog.resolveIssuesReason")
      : check && !check.hasConnectedNumber && !appOnly
        ? t("forms:publication.reasons.noConnectedNumber")
        : nothingToPublish
          ? t("forms:publishDialog.nothingToPublish")
          : undefined;

  const switchToAppOnly = async () => {
    const signal = lifetimeRef.current?.signal;
    if (!signal || signal.aborted || submitting || !canSwitchToApp) return;
    setSubmitting(true);
    setSubmitFailure(null);
    const draft = { ...draftFromFormDetail(form), appOnly: true };
    const request = toUpdateDraftRequest(draft, form.version, form.prefixLocked ? form.prefix : undefined, format);
    try {
      const updated = await updateFormDraft(form.id, request);
      if (signal.aborted) return;
      onReloadSaved(applyDraftUpdated(draft, form, request, updated).nextSaved);
      setOverrideIssues(null);
      keyByBodyRef.current = null;
      await checkQuery.refetch();
    } catch (error) {
      if (signal.aborted) return;
      if (isConcurrencyConflict(error)) {
        const fresh = await fetchForm(form.id, signal).catch(() => null);
        if (!signal.aborted) setRaceView({ kind: "draftChanged", fresh });
      } else {
        setSubmitFailure(error);
      }
    } finally {
      if (!signal.aborted) setSubmitting(false);
    }
  };

  const handlePublish = async () => {
    if (!check || submitting || primaryDisabledReason) return;
    const signal = lifetimeRef.current?.signal;
    if (!signal || signal.aborted) return;

    // `reactivate` repite lo que mostró el diálogo: si no coincide con la baja, el servidor responde 409 y no publica.
    const reactivate = check.reactivates;
    const sameBody = keyByBodyRef.current?.hash === check.contentHash && keyByBodyRef.current.reactivate === reactivate;
    if (!keyByBodyRef.current || !sameBody) {
      keyByBodyRef.current = { hash: check.contentHash, reactivate, key: globalThis.crypto.randomUUID() };
    }
    const idempotencyKey = keyByBodyRef.current.key;
    const attempt: UnansweredPublicationAttempt = {
      idempotencyKey,
      contentHash: check.contentHash,
      reactivate,
      versionNumber: check.nextVersionNumber,
    };

    setSubmitting(true);
    setSubmitFailure(null);
    setSituationChanged(false);

    try {
      const accepted = await retryWhileInProgress(
        () => createFormPublication(
          form.id,
          { contentHash: attempt.contentHash, reactivate: attempt.reactivate },
          attempt.idempotencyKey,
        ),
        signal,
      );
      if (signal.aborted) return;
      onAccepted({
        publicationId: accepted.publicationId,
        state: accepted.state,
        versionNumber: attempt.versionNumber,
      });
    } catch (caught) {
      if (signal.aborted) return;

      if (caught instanceof ApiError && caught.isNetworkError) {
        setSubmitting(false);
        await onNetworkCut(attempt);
        return;
      }

      // Un 4xx definitivo renueva la clave por si se vuelve a intentar; red y 5xx conservan la misma.
      if (caught instanceof ApiError && caught.status >= 400 && caught.status < 500 && caught.status !== 429) {
        keyByBodyRef.current = null;
      }

      // Otra persona lo dio de baja, o lo reactivó, después de abrir el editor (409 `General.ConcurrencyConflict`, revisión
      // de la E17): no se publicó nada. Se vuelven a leer el chequeo, que dice si publicar reactiva, y la ficha, para que la
      // banda del editor diga lo mismo, y el diálogo sigue abierto con el estado nuevo, sin repetir el pedido.
      if (isConcurrencyConflict(caught)) {
        setOverrideIssues(null);
        setSituationChanged(true);
        void queryClient.resetQueries({ queryKey: checkQueryKey, exact: true });
        setSubmitting(false);
        try {
          const fresh = await fetchForm(form.id, signal);
          if (!signal.aborted) onSyncPublication(fresh);
        } catch {
          // Si no se puede releer la ficha, el chequeo nuevo igual dice si publicar reactiva.
        }
        return;
      }

      if (caught instanceof ApiError && caught.code === "Forms.Publication.DraftChanged") {
        let fresh: FormDetailResponse | null = null;
        try {
          fresh = await fetchForm(form.id, signal);
        } catch {
          // Si no se puede releer, mostramos el aviso sin autor/fecha.
        }
        if (signal.aborted) return;
        setRaceView({ kind: "draftChanged", fresh });
        setSubmitting(false);
        return;
      }

      if (caught instanceof ApiError && caught.code === "Forms.Publication.InProgress") {
        const pubId = formPublicationInProgressId(caught);
        let requestedBy: string | null = null;
        let openVersion = attempt.versionNumber;
        try {
          const fresh = await fetchForm(form.id, signal);
          if (!signal.aborted) {
            onSyncPublication(fresh);
            if (fresh.publication) {
              requestedBy = fresh.publication.requestedBy ?? null;
              openVersion = fresh.publication.versionNumber;
            } else if (pubId) {
              const openPub = await fetchFormPublication(form.id, pubId, signal);
              requestedBy = openPub.requestedBy ?? null;
              openVersion = openPub.versionNumber;
            }
          }
        } catch {
          // Conservamos el número estimado si la lectura posterior falla.
        }
        if (signal.aborted) return;
        setRaceView({ kind: "inProgress", requestedBy, versionNumber: openVersion });
        setSubmitting(false);
        return;
      }

      const returnedIssues = formPublicationIssues(caught) ?? publicationFileIssue(caught);
      if (returnedIssues && returnedIssues.length > 0) {
        setOverrideIssues(returnedIssues);
        setSubmitting(false);
        return;
      }

      setSubmitFailure(caught);
      setSubmitting(false);
    }
  };

  if (raceView?.kind === "draftChanged") {
    const fresh = raceView.fresh;
    const message = fresh
      ? fresh.modifiedBy
        ? t("forms:publishDialog.draftChanged.byPerson", {
            name: fresh.modifiedBy,
            date: format.formatDateTime(fresh.modifiedAtUtc),
          })
        : t("forms:publishDialog.draftChanged.bySomeone", {
            date: format.formatDateTime(fresh.modifiedAtUtc),
          })
      : t("forms:publishDialog.draftChanged.generic");

    return (
      <>
        <DialogHeader>
          <DialogTitle>{dialogTitle}</DialogTitle>
        </DialogHeader>
        <DialogBody className="flex flex-col gap-3.5 text-[0.8125rem]">
          <Banner tone="warning" role="status">
            {message}
          </Banner>
        </DialogBody>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {t("common:actions.close")}
          </Button>
          <Button
            type="button"
            onClick={() => {
              if (fresh) onReloadSaved(fresh);
              onClose();
            }}
          >
            {t("forms:publishDialog.reviewChanges")}
          </Button>
        </DialogFooter>
      </>
    );
  }

  if (raceView?.kind === "inProgress") {
    const n = format.formatInteger(raceView.versionNumber);
    const message = raceView.requestedBy
      ? t("forms:publishDialog.inProgress.byPerson", { name: raceView.requestedBy, n })
      : t("forms:publishDialog.inProgress.generic", { n });

    return (
      <>
        <DialogHeader>
          <DialogTitle>{dialogTitle}</DialogTitle>
        </DialogHeader>
        <DialogBody className="flex flex-col gap-3.5 text-[0.8125rem]">
          <Banner tone="warning" role="status">
            {message}
          </Banner>
        </DialogBody>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {t("common:actions.close")}
          </Button>
        </DialogFooter>
      </>
    );
  }

  if (checkQuery.isError && !fileCheckIssue) {
    return (
      <>
        <DialogHeader>
          <DialogTitle>{dialogTitle}</DialogTitle>
        </DialogHeader>
        <DialogBody className="flex flex-col gap-3.5 text-[0.8125rem]">
          <Banner tone="danger" role="alert">
            {apiErrorMessage(checkQuery.error, t)}
          </Banner>
        </DialogBody>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {t("common:actions.cancel")}
          </Button>
          <Button
            type="button"
            onClick={() => {
              void checkQuery.refetch();
            }}
          >
            {t("common:actions.retry")}
          </Button>
        </DialogFooter>
      </>
    );
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{dialogTitle}</DialogTitle>
      </DialogHeader>
      <DialogBody className="flex flex-col gap-3.5 text-[0.8125rem]">
        {situationChanged ? (
          <Banner tone="warning" role="status">
            {t("forms:publishDialog.situationChanged")}
          </Banner>
        ) : null}

        {submitFailure !== null ? (
          <Banner tone="danger" role="alert">
            {apiErrorMessage(submitFailure, t)}
          </Banner>
        ) : null}

        {nothingToPublish ? (
          <Banner tone="info" role="status">
            {t("forms:publishDialog.nothingToPublish")}
          </Banner>
        ) : null}

        {formattedIssues.length > 0 ? (
          <PublishZone
            headingId={issuesHeadingId}
            title={t("forms:publishDialog.issues.zone")}
            help={t(reactivating ? "forms:publishDialog.reactivate.issuesHelp" : "forms:publishDialog.issues.zoneHelp")}
          >
            {formattedIssues.map((item, idx) => (
              <li
                key={idx}
                className="flex flex-wrap items-center gap-3 border-t border-[var(--borde)] px-3.5 py-2.5 first:border-t-0"
              >
                <CircleAlert aria-hidden="true" className="size-4 shrink-0 text-[var(--peligro)]" />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <strong className="font-semibold text-[var(--t1)] [overflow-wrap:anywhere]">{item.subject}</strong>
                  <span className="text-[var(--t2)] [overflow-wrap:anywhere]">{item.detail}</span>
                </span>
                {item.target.kind === "question" ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => onJumpToQuestion(item.target.kind === "question" ? item.target.fieldId : "")}
                  >
                    {item.actionLabel ?? t("forms:publishDialog.issues.goToQuestion")}
                  </Button>
                ) : item.target.kind === "title" ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => onJumpToTitle(item.target.kind === "title" ? item.target.titleId : "")}
                  >
                    {t("forms:publishDialog.issues.goToTitle")}
                  </Button>
                ) : null}
                {onJumpToAudience && form.audience === "Customers" && effectiveIssues[idx]?.code === "Forms.Publication.ChannelUnavailable" ? (
                  <Button type="button" size="sm" variant="outline" onClick={onJumpToAudience}>
                    {t("forms:publication.destination.goToAudience")}
                  </Button>
                ) : null}
                {canSwitchToApp && effectiveIssues[idx]?.whatsApp ? (
                  <Button type="button" size="sm" variant="outline" disabled={submitting}
                    onClick={() => { void switchToAppOnly(); }}>
                    {t("forms:publication.destination.switchToApp")}
                  </Button>
                ) : null}
              </li>
            ))}
          </PublishZone>
        ) : null}

        {formattedWarnings.length > 0 ? (
          <PublishZone
            headingId={warningsHeadingId}
            title={t("forms:publishDialog.warnings.zone")}
            help={t("forms:publishDialog.warnings.zoneHelp")}
          >
            {formattedWarnings.map((item, idx) => (
              <li
                key={idx}
                className="flex items-start gap-3 border-t border-[var(--borde)] px-3.5 py-2.5 first:border-t-0"
              >
                <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-[var(--alerta)]" />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <strong className="font-semibold text-[var(--t1)] [overflow-wrap:anywhere]">{item.subject}</strong>
                  <span className="text-[var(--t2)] [overflow-wrap:anywhere]">{item.detail}</span>
                </span>
              </li>
            ))}
          </PublishZone>
        ) : null}

        {phone ? (
          <section aria-labelledby={whatHeadingId} className="flex flex-col gap-2">
            <h3 id={whatHeadingId} className="text-[0.84375rem] font-semibold text-[var(--t2)]">
              {t("forms:publishDialog.whatZone")}
            </h3>
            <div className="overflow-hidden rounded-[0.75rem] border border-[var(--borde)] bg-[var(--superficie)]">
              {checkQuery.isPending ? <WhatZoneSkeleton /> : <DetailGrid flush phone items={whatItems} />}
            </div>
          </section>
        ) : (
          <section
            aria-labelledby={whatHeadingId}
            className="overflow-hidden rounded-[0.625rem] border border-[var(--borde)] bg-[var(--superficie)]"
          >
            <div className="flex min-h-9.5 items-center border-b border-[var(--borde-cab)] bg-[var(--cab)] px-3.5 py-1.5 text-[0.8125rem] font-semibold text-[var(--t1)]">
              <h3 id={whatHeadingId}>{t("forms:publishDialog.whatZone")}</h3>
            </div>
            {checkQuery.isPending ? <WhatZoneSkeleton /> : <DetailGrid flush items={whatItems} />}
          </section>
        )}
      </DialogBody>
      <DialogFooter>
        <Button type="button" variant="outline" disabled={submitting} onClick={onClose}>
          {t("common:actions.cancel")}
        </Button>
        {checkQuery.isPending ? (
          <Button type="button" pending pendingLabel={t("forms:publishDialog.checking")}>
            {confirmLabel}
          </Button>
        ) : (
          <Button
            type="button"
            pending={submitting}
            pendingLabel={appOnly ? undefined : t(reactivating ? "forms:publishDialog.reactivate.publishing" : "forms:publishDialog.publishing")}
            disabledReason={primaryDisabledReason}
            onClick={() => {
              void handlePublish();
            }}
          >
            {confirmLabel}
          </Button>
        )}
      </DialogFooter>
    </>
  );
}

/**
 * Diálogo «Publicar la versión N en WhatsApp» (`FRM-Publicar` y `M-FRM-Editor` s8, decisiones 103, 112, 121, 225, 285 y T25).
 * Sobre un dado de baja es «Reactivar «…»», con «Próxima respuesta» y «Reactivar con la versión N» (E17, FRM-Reactivar-Eliminar, 131).
 */
export function PublishDialog({
  open,
  onOpenChange,
  form,
  onJumpToQuestion,
  onJumpToTitle,
  onJumpToAudience,
  onAccepted,
  onNetworkCut,
  onReloadSaved,
  onSyncPublication,
}: PublishDialogProps) {
  const restoreFocus = useRestoreFocusOnClose(open);
  const jumpedRef = useRef(false);
  const [submitting, setSubmitting] = useState(false);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && submitting) return;
        if (!next) setSubmitting(false);
        onOpenChange(next);
      }}
    >
      <DialogContent
        aria-describedby={undefined}
        showCloseButton={!submitting}
        onCloseAutoFocus={(event) => {
          if (jumpedRef.current) {
            jumpedRef.current = false;
            event.preventDefault();
            return;
          }
          restoreFocus(event);
        }}
      >
        {open ? (
          <PublishDialogSession
            form={form}
            onSubmittingChange={setSubmitting}
            onClose={() => {
              setSubmitting(false);
              onOpenChange(false);
            }}
            onJumpToQuestion={(fieldId) => {
              jumpedRef.current = true;
              setSubmitting(false);
              onOpenChange(false);
              onJumpToQuestion(fieldId);
            }}
            onJumpToTitle={(titleId) => {
              jumpedRef.current = true;
              setSubmitting(false);
              onOpenChange(false);
              onJumpToTitle(titleId);
            }}
            onJumpToAudience={onJumpToAudience ? () => {
              jumpedRef.current = true;
              setSubmitting(false);
              onOpenChange(false);
              onJumpToAudience();
            } : undefined}
            onAccepted={(accepted) => {
              setSubmitting(false);
              onOpenChange(false);
              onAccepted(accepted);
            }}
            onNetworkCut={async (attempt) => {
              setSubmitting(false);
              onOpenChange(false);
              await onNetworkCut(attempt);
            }}
            onReloadSaved={onReloadSaved}
            onSyncPublication={onSyncPublication}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
