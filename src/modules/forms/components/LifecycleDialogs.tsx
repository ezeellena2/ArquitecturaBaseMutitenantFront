import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { TFunction } from "i18next";
import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ApiError } from "@/shared/api/ApiError";
import { apiErrorMessage, isNotFoundError, isPermissionLossError, isStateConflict } from "@/shared/api/errorMessage";
import { invalidateOfferedForms } from "@/shared/api/resourceOptions";
import { AssistantProposalMark, useAssistantProposal, useAssistantProposalConfirmation } from "@/shared/assistant-actions";
import { useFormat, type FormatState } from "@/shared/format/useFormat";
import { useDialogFailure } from "@/shared/hooks/useDialogFailure";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { Button } from "@/shared/ui/button";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { DetailGrid, type DetailGridItem } from "@/shared/ui/DetailGrid";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { FormError } from "@/shared/ui/FormError";
import { Skeleton } from "@/shared/ui/skeleton";
import { toastSuccess } from "@/shared/ui/sonner";
import {
  deactivateForm,
  deleteForm,
  fetchForm,
  formLifecycleQuery,
  formQueryKey,
  formsDefinitionsQueryRoot,
} from "../api/forms";
import type { FormLifecycleResponse, FormSummaryResponse } from "../api/types";
import { removeDisabledReason } from "../lib/formLifecycle";

/** El formulario sobre el que se abre un diálogo del ciclo de vida: una fila de la lista o la ficha del editor. */
export type LifecycleFormTarget = Pick<FormSummaryResponse, "id" | "name" | "prefix"> & {
  readonly activeVersionNumber?: number | null;
};

/** Los 409 de estado que dicen que el formulario ya no está como cuando se abrió el diálogo (43): cerrar relee la lista. */
const deactivateConflictCodes = ["Forms.Definition.AlreadyDeactivated", "Forms.Definition.NotPublished", "Forms.Publication.InProgress"] as const;
const removeConflictCodes = ["Forms.Definition.HasRecords", "Forms.Definition.HasOpenSends", "Forms.Publication.InProgress"] as const;

/** Sin respuesta o con un 5xx no se sabe si salió (43): antes de decir que falló, se vuelve a leer. */
function isUnknownOutcome(error: unknown): boolean {
  return error instanceof ApiError && (error.isNetworkError || error.status >= 500);
}

/** La relectura después de un corte dice que no salió (43): el diálogo lo dice con su texto, no con el del error. */
const notApplied = { notApplied: true } as const;

/**
 * Dar de baja y borrar (E17): la acción, sin el aviso de abajo. El error queda en el diálogo (161) con `useDialogFailure`:
 * un 409 de estado o un 404 deja la acción apagada y, al cerrar, relee la lista y la ficha, también la del editor que
 * sigue abierto, para que el próximo intento parta de lo nuevo. Si no se sabe si salió, relee el formulario sin tocar la
 * caché (lo leído no pisa nada, 43) y decide con eso. Un segundo clic mientras trabaja no manda otra vez.
 */
function useLifecycleAction({ formId, run, landed, conflictCodes, removes, changedAtOpen = false, onDone, onClose }: {
  readonly formId: string;
  readonly run: () => Promise<unknown>;
  /** Si lo pedido ya está hecho, según una lectura nueva del formulario. */
  readonly landed: () => Promise<boolean>;
  readonly conflictCodes: readonly string[];
  /** Borrar: después de borrar, la ficha deja de existir y no se relee (respondería 404 en el editor que se va). */
  readonly removes: boolean;
  /** Lo leído al abrir ya no coincide con lo que mostraba la pantalla: al cerrar, se relee. */
  readonly changedAtOpen?: boolean;
  readonly onDone: () => void;
  readonly onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [checking, setChecking] = useState(false);
  const running = useRef(false);
  const mutation = useMutation({ mutationFn: run, meta: { handlesError: true } });

  /** «Enviar formulario» de un chat deja de ofrecer el dado de baja o el borrado (E17, lección 3), y se relee lo suyo. */
  const reread = (removed: boolean) => {
    void invalidateOfferedForms(queryClient);
    if (!removed) {
      void queryClient.invalidateQueries({ queryKey: formsDefinitionsQueryRoot });
      return;
    }
    const detail = formQueryKey(formId);
    queryClient.removeQueries({ queryKey: detail, type: "inactive" });
    void queryClient.invalidateQueries({
      queryKey: formsDefinitionsQueryRoot,
      predicate: (query) => !detail.every((part, index) => query.queryKey[index] === part),
    });
  };

  const failures = useDialogFailure(
    (conflicted) => {
      if (conflicted || changedAtOpen) reread(false);
      onClose();
    },
    null,
    conflictCodes,
    { notFound: true },
  );

  const submit = async () => {
    if (running.current) return;
    running.current = true;
    failures.clear();
    try {
      await mutation.mutateAsync();
    } catch (error) {
      if (!isUnknownOutcome(error)) {
        // Sin el permiso o sin la organización, como cualquier guardado: se vuelven a leer los permisos y la pantalla (290).
        if (isPermissionLossError(error)) void queryClient.invalidateQueries();
        failures.fail(error);
        running.current = false;
        return;
      }
      setChecking(true);
      let applied = false;
      try {
        applied = await landed();
      } catch {
        // La relectura tampoco respondió: queda el error de la acción, y reintentar manda lo mismo.
        failures.fail(error);
        return;
      } finally {
        setChecking(false);
        running.current = false;
      }
      if (!applied) {
        failures.fail(notApplied);
        return;
      }
    }
    running.current = false;
    reread(removes);
    onDone();
  };

  const pending = mutation.isPending || checking;
  const failure = failures.failure;
  return {
    /** El error de la acción, que el diálogo dice con `apiErrorMessage`. */
    error: failure === notApplied ? undefined : failure,
    /** La relectura dice que no salió. */
    notApplied: failure === notApplied,
    /** El formulario ya no está como cuando se abrió el diálogo (un 409 de estado o un 404): la acción queda apagada. */
    conflict: isNotFoundError(failure) || isStateConflict(failure, conflictCodes),
    pending,
    submit,
    close: () => {
      if (!pending) failures.close();
    },
  };
}

/** Lo que muestran los diálogos, leído al abrirlos y nunca de la caché (contrato de `GET /{id}/lifecycle`). */
function useLifecycleRead(formId: string) {
  return useQuery(formLifecycleQuery(formId));
}

interface LifecycleLine {
  readonly key: string;
  readonly label: string;
  readonly value: string;
}

/**
 * «Deja de pasar» y «Se conserva» (213), cada una una lista de líneas a la que las etapas siguientes suman las suyas, y lo
 * que pasa en WhatsApp, con y sin envíos abiertos (FRM-Dar-De-Baja). Sin `formrecords.read` no hay línea de respuestas.
 */
function deactivationSummary(lifecycle: FormLifecycleResponse, t: TFunction, format: FormatState) {
  const stops: LifecycleLine[] = [];
  if (!lifecycle.appOnly) stops.push(
    { key: "chat", label: t("forms:lifecycle.deactivate.chat"), value: t("forms:lifecycle.deactivate.chatStops") },
  );
  if (lifecycle.loadsInApp || lifecycle.appOnly) stops.push(
    { key: "app", label: t("forms:records.channels.App"), value: t("forms:lifecycle.deactivate.appStops") },
  );
  const kept: LifecycleLine[] = [];
  if (lifecycle.recordCount != null) {
    const n = format.formatInteger(lifecycle.recordCount);
    const extras = lifecycle.hasWorkflow
      ? lifecycle.hasFiles ? "recordsWithFilesAndWorkflow" : "recordsWithWorkflow"
      : lifecycle.hasFiles ? "recordsWithFiles" : null;
    kept.push({ key: "records", label: t("forms:lifecycle.deactivate.records"), value: extras ? t(`forms:lifecycle.deactivate.${extras}`, { n }) : n });
    const pending = lifecycle.pendingApprovals;
    if (pending != null && pending > 0) kept.push({
      key: "pendingApprovals", label: t("forms:lifecycle.deactivate.pendingApprovals"),
      value: t("forms:lifecycle.deactivate.pendingApprovalsValue", { count: pending, n: format.formatInteger(pending) }),
    });
  }
  if (lifecycle.openSends > 0) {
    kept.push({
      key: "openSends",
      label: t("forms:lifecycle.deactivate.openSends"),
      value: t("forms:lifecycle.deactivate.openSendsValue", { count: lifecycle.openSends, n: format.formatInteger(lifecycle.openSends) }),
    });
  }
  const whatsApp = lifecycle.appOnly ? undefined : lifecycle.openSends === 0
    ? t("forms:lifecycle.deactivate.whatsAppNow")
    : lifecycle.lastExpiresAtUtc
      ? t("forms:lifecycle.deactivate.whatsAppLater", { at: format.formatDateTime(lifecycle.lastExpiresAtUtc) })
      : t("forms:lifecycle.deactivate.whatsAppLaterUndated");
  return { stops, kept, whatsApp };
}

/** Un grupo del diálogo de la baja: su rótulo y sus líneas, con la pieza de etiqueta y valor (291). */
function LifecycleGroup({ title, lines }: { readonly title: string; readonly lines: readonly LifecycleLine[] }) {
  const headingId = useId();
  if (lines.length === 0) return null;
  const items: DetailGridItem[] = lines.map((line) => ({ key: line.key, label: line.label, value: line.value }));
  return (
    <section aria-labelledby={headingId} className="flex min-w-0 flex-col gap-1.5">
      <h3 id={headingId} className="text-[0.78125rem] font-semibold text-[var(--t2)]">{title}</h3>
      <DetailGrid items={items} />
    </section>
  );
}

/** Mientras se lee lo que decide la baja: la caja con sus tres renglones, sin que el diálogo salte al llegar (160). */
function LifecycleSkeleton() {
  return (
    <div data-slot="lifecycle-skeleton" className="flex flex-col gap-2.5 rounded-[0.625rem] border border-[var(--borde)] px-3.5 py-3">
      <Skeleton className="h-3.5 w-[85%]" />
      <Skeleton className="h-3.5 w-[60%]" />
      <Skeleton className="h-3.5 w-[75%]" />
    </div>
  );
}

/**
 * «Dar de baja «…»» (FRM-Dar-De-Baja, 213): lee `lifecycle` al abrir y dice, en «Deja de pasar» y «Se conserva», qué cambia,
 * con los envíos abiertos entre lo que se conserva, y debajo lo que pasa en WhatsApp. Se monta solo abierto; el foco arranca
 * en «Cancelar» (161) y el error queda en el diálogo.
 */
export function DeactivateFormDialog({ form, onClose, onDeactivated, proposed = false, returnFocusTo }: {
  readonly form: Pick<LifecycleFormTarget, "id" | "name">;
  readonly onClose: () => void;
  /** Después de dar de baja, antes de cerrar: la propuesta del asistente pasa a aplicada. */
  readonly onDeactivated?: () => void;
  /** Abierto desde una propuesta del asistente: «Propuesta del asistente» junto al título (regla 9 de la 0068). */
  readonly proposed?: boolean;
  readonly returnFocusTo?: HTMLElement | null;
}) {
  const { t } = useTranslation(["forms", "common", "errors"]);
  const format = useFormat();
  const restoreFocus = useRestoreFocusOnClose(true, returnFocusTo);
  const cancel = useRef<HTMLButtonElement>(null);
  const lifecycle = useLifecycleRead(form.id);
  const action = useLifecycleAction({
    formId: form.id,
    run: () => deactivateForm(form.id),
    landed: async () => (await fetchForm(form.id)).deactivated != null,
    conflictCodes: deactivateConflictCodes,
    removes: false,
    // Si otra persona lo borró mientras la lista estaba abierta, al cerrar se relee.
    changedAtOpen: isNotFoundError(lifecycle.error),
    onDone: () => {
      onDeactivated?.();
      toastSuccess(t("forms:lifecycle.deactivate.done", { name: form.name }));
      onClose();
    },
    onClose,
  });

  const failureMessage = action.notApplied
    ? t("forms:lifecycle.deactivate.failed")
    : action.error === undefined
      ? null
      : apiErrorMessage(action.error, t);
  const summary = lifecycle.data ? deactivationSummary(lifecycle.data, t, format) : null;

  return (
    <Dialog open onOpenChange={(next) => { if (!next) action.close(); }}>
      <DialogContent
        aria-describedby={undefined}
        showCloseButton={!action.pending}
        onOpenAutoFocus={(event) => { event.preventDefault(); cancel.current?.focus(); }}
        onCloseAutoFocus={restoreFocus}
      >
        <DialogHeader>
          {proposed ? (
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <DialogTitle>{t("forms:lifecycle.deactivate.title", { name: form.name })}</DialogTitle>
              <AssistantProposalMark />
            </div>
          ) : (
            <DialogTitle>{t("forms:lifecycle.deactivate.title", { name: form.name })}</DialogTitle>
          )}
        </DialogHeader>
        <DialogBody className="text-[0.8125rem]">
          <FormError message={failureMessage} />
          {lifecycle.isError ? (
            <FormError message={apiErrorMessage(lifecycle.error, t)} />
          ) : summary ? (
            <>
              <LifecycleGroup title={t("forms:lifecycle.deactivate.stops")} lines={summary.stops} />
              <LifecycleGroup title={t("forms:lifecycle.deactivate.kept")} lines={summary.kept} />
              {summary.whatsApp ? <FormError tone="warning" role="status" message={summary.whatsApp} /> : null}
            </>
          ) : (
            <LifecycleSkeleton />
          )}
        </DialogBody>
        <DialogFooter>
          <Button ref={cancel} type="button" variant="outline" disabled={action.pending} onClick={action.close}>
            {t("common:actions.cancel")}
          </Button>
          {lifecycle.isError ? (
            <Button type="button" onClick={() => { void lifecycle.refetch(); }}>{t("common:actions.retry")}</Button>
          ) : (
            <Button
              type="button"
              pending={action.pending}
              pendingLabel={t("forms:lifecycle.deactivate.pending")}
              disabled={!summary || action.conflict}
              onClick={() => { void action.submit(); }}
            >
              {t("forms:lifecycle.deactivate.confirm")}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/**
 * «¿Borrar «…»?» (FRM-Reactivar-Eliminar, 213): una frase, la línea de WhatsApp si llegó a publicarse y la franja si cambió
 * la situación desde la lista (respuestas, envíos abiertos o una publicación abierta, leídos al abrir) o al borrar (un 409
 * o un 404), con «Borrar» apagado. Borra con la versión de la ficha: la del editor (`version`) o, desde la lista, la que
 * lee al abrir. Se monta solo abierto.
 */
export function RemoveFormDialog({ form, version, onClose, onRemoved, proposed = false, explainBlock = false, returnFocusTo }: {
  readonly form: LifecycleFormTarget;
  readonly version?: number;
  readonly onClose: () => void;
  /** Después de borrar; por defecto, `onClose`. El editor vuelve a la lista. */
  readonly onRemoved?: () => void;
  /** Abierto desde una propuesta del asistente: «Propuesta del asistente» junto al título (regla 9 de la 0068). */
  readonly proposed?: boolean;
  /**
   * Quien lo abre no sabe los envíos abiertos (el editor, cuya ficha no los trae, y la propuesta del asistente): si lo leído
   * al abrir no deja borrar, la franja dice el motivo, el mismo con que la lista apaga «Borrar», y no que cambió la situación.
   */
  readonly explainBlock?: boolean;
  readonly returnFocusTo?: HTMLElement | null;
}) {
  const { t } = useTranslation(["forms", "common", "errors"]);
  const format = useFormat();
  const lifecycle = useLifecycleRead(form.id);
  const detail = useQuery({
    queryKey: formQueryKey(form.id),
    queryFn: ({ signal }) => fetchForm(form.id, signal),
    enabled: version === undefined,
    staleTime: 0,
    meta: { silent: true },
  });
  const currentVersion = version ?? detail.data?.version;
  const read = lifecycle.data;
  const readError = lifecycle.isError ? lifecycle.error : detail.isError ? detail.error : null;
  const blockedReason = read
    ? removeDisabledReason({
        activeVersionNumber: form.activeVersionNumber,
        hasRecords: (detail.data?.hasRecords ?? false) || (read.recordCount ?? 0) > 0,
        openSends: read.openSends,
        publication: detail.data?.publication ?? null,
      }, t, format.formatInteger)
    : undefined;
  const changedAtOpen = isNotFoundError(readError) || blockedReason !== undefined;
  const action = useLifecycleAction({
    formId: form.id,
    run: () => deleteForm(form.id, currentVersion ?? 0),
    landed: async () => {
      try {
        await fetchForm(form.id);
        return false;
      } catch (error) {
        if (isNotFoundError(error)) return true;
        throw error;
      }
    },
    conflictCodes: removeConflictCodes,
    removes: true,
    changedAtOpen,
    onDone: () => {
      toastSuccess(t("forms:lifecycle.remove.done", { name: form.name }));
      (onRemoved ?? onClose)();
    },
    onClose,
  });

  const bannerMessage = action.conflict
    ? t("forms:lifecycle.remove.changed")
    : explainBlock && blockedReason !== undefined
      ? blockedReason
      : changedAtOpen
        ? t("forms:lifecycle.remove.changed")
        : action.notApplied
          ? t("forms:lifecycle.remove.failed")
          : action.error !== undefined
            ? apiErrorMessage(action.error, t)
            : readError
              ? apiErrorMessage(readError, t)
              : null;
  const published = form.activeVersionNumber != null || read?.retirement != null;

  return (
    <ConfirmDialog
      open
      onOpenChange={(next) => { if (!next) action.close(); }}
      title={t("forms:lifecycle.remove.title", { name: form.name })}
      titleAside={proposed ? <AssistantProposalMark /> : undefined}
      description={t("forms:lifecycle.remove.description", { prefix: form.prefix })}
      banner={bannerMessage ? <FormError message={bannerMessage} /> : undefined}
      notice={published ? <FormError tone="warning" role="status" message={t("forms:lifecycle.remove.whatsApp")} /> : undefined}
      confirmLabel={t("forms:lifecycle.remove.confirm")}
      confirmDisabled={!read || currentVersion === undefined || changedAtOpen || action.conflict}
      destructive
      pending={action.pending}
      pendingLabel={t("forms:lifecycle.remove.pending")}
      onConfirm={() => { void action.submit(); }}
      returnFocusTo={returnFocusTo}
    />
  );
}

/** Dar de baja y borrar no tienen campos: lo que se confirma es cuál, el formulario que nombra la propuesta (B13). */
const toLifecycleProposal = (): true => true;

/**
 * «Dar de baja «…»» desde una propuesta del asistente (`forms.deactivate@1`, ADR 0068 §9): el diálogo de siempre, sobre el
 * Inicio o el asistente del teléfono (`AssistantProposalDialog`), con «Propuesta del asistente» junto al título y sobre el
 * formulario que nombra la propuesta, con el nombre que trae. Da de baja ese mismo formulario y, después del 200 (o si la
 * relectura dice que salió), marca la propuesta aplicada, sin versión, y vuelve a leer lo de abajo (`onSaved`). Se monta con
 * la propuesta ya leída: lo que mostró al abrir no cambia con otra lectura. Sin destino no hay qué dar de baja: se cierra.
 */
export function DeactivateFormProposalDialog({ onClose, onSaved }: {
  readonly onClose: () => void;
  readonly onSaved?: () => Promise<unknown>;
}) {
  const proposal = useAssistantProposal("forms.deactivate@1", toLifecycleProposal);
  const [opened] = useState(() => (proposal.status === "ready" ? proposal : undefined));
  const target = opened?.proposal.target;
  useEffect(() => {
    if (!target) onClose();
  }, [target, onClose]);
  if (!opened || !target) return null;
  return (
    <DeactivateFormDialog
      form={{ id: target.id, name: target.label }}
      proposed
      onDeactivated={() => {
        void opened.markApplied();
        void onSaved?.();
      }}
      onClose={onClose}
    />
  );
}

/**
 * «¿Borrar «…»?» desde una propuesta del asistente (`forms.remove@1`, ADR 0068 §9, como Confirmar-Propuesta): con
 * `?proposal=<id>`, la lista abre la confirmación de siempre sobre el formulario que nombra la propuesta, con «Propuesta del
 * asistente» junto al título. Lo lee de nuevo para decir su prefijo, si llegó a publicarse y, si no se puede borrar, por qué
 * (la propuesta no sabe los envíos abiertos); el nombre y la versión con que borra son los de la propuesta. Después del 204 la marca aplicada, sin versión. Cerrarla saca
 * `?proposal` y no vuelve a abrir; la lista sigue como siempre.
 */
export function RemoveFormProposalDialog({ canManage }: { readonly canManage: boolean }) {
  const proposal = useAssistantProposal("forms.remove@1", toLifecycleProposal);
  const confirmation = useAssistantProposalConfirmation(proposal.status === "ready" ? proposal : undefined);
  const open = confirmation.open;
  const target = open?.proposal.target;
  const detail = useQuery({
    queryKey: formQueryKey(target?.id ?? ""),
    queryFn: ({ signal }) => fetchForm(target!.id, signal),
    enabled: canManage && Boolean(target),
    staleTime: 0,
  });
  if (!open || !target || !canManage || detail.data?.id !== target.id) return null;
  const close = () => confirmation.close(open.proposalId);
  return (
    <RemoveFormDialog
      form={{ id: target.id, name: target.label, prefix: detail.data.prefix, activeVersionNumber: detail.data.activeVersion?.number ?? null }}
      version={target.version}
      proposed
      explainBlock
      onRemoved={() => {
        void open.markApplied();
        close();
      }}
      onClose={close}
    />
  );
}
