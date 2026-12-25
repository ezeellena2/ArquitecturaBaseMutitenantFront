import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import { ApiError } from "@/shared/api/ApiError";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { useRetryAfterOf } from "@/shared/api/useRetryAfterCountdown";
import { useFormat } from "@/shared/format/useFormat";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { keepToastsAbove } from "@/shared/lib/toastClearance";
import { cn } from "@/shared/lib/utils";
import { now } from "@/shared/time/serverClock";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Button, ButtonRing } from "@/shared/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { CloseIcon } from "@/shared/ui/icons";
import { fetchFormPreview, formPreviewQueryKey } from "../api/forms";
import {
  computeOfficialPreviewFrame,
  META_FRAME_HEIGHT,
  META_FRAME_WIDTH,
  validatePreviewPayload,
} from "../lib/officialPreview";

const MAX_TIMEOUT_MS = 2_147_483_647;

function readViewport(): { readonly width: number; readonly height: number } {
  if (typeof window === "undefined") return { width: 1440, height: 900 };
  return { width: window.innerWidth || 1440, height: window.innerHeight || 900 };
}

export interface OfficialPreviewDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly formId: string;
  readonly versionId: string;
  readonly versionNumber: number;
  readonly returnFocusTo?: RefObject<HTMLElement | null>;
}

function OfficialPreviewSession({
  formId,
  versionId,
  versionNumber,
  onClose,
}: {
  readonly formId: string;
  readonly versionId: string;
  readonly versionNumber: number;
  readonly onClose: () => void;
}) {
  const { t } = useTranslation(["forms", "common", "errors"]);
  const format = useFormat();
  const { phone } = useAppChrome();
  const queryClient = useQueryClient();

  const queryKey = formPreviewQueryKey(formId, versionId);

  const [viewport, setViewport] = useState(readViewport);
  const [measuredBox, setMeasuredBox] = useState<{ readonly width: number; readonly height: number } | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onResize = () => setViewport(readViewport());
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    const el = bodyRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const measure = () => {
      if (el.clientWidth > 0 && el.clientHeight > 0) {
        setMeasuredBox({
          width: Math.max(0, el.clientWidth - 32),
          height: Math.max(0, el.clientHeight - 12),
        });
      }
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [phone]);

  // Cerrar el diálogo cancela el pedido en vuelo y descarta la URL efímera (`no-store`).
  useEffect(() => {
    const currentKey = formPreviewQueryKey(formId, versionId);
    return () => {
      void queryClient.cancelQueries({ queryKey: currentKey });
      queryClient.removeQueries({ queryKey: currentKey });
    };
  }, [queryClient, formId, versionId]);

  const previewQuery = useQuery({
    queryKey,
    queryFn: ({ signal }) => fetchFormPreview(formId, versionId, signal),
    staleTime: 0,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    meta: { silent: true, refreshesScreenOnForbidden: true },
  });

  const retryCountdown = useRetryAfterOf(previewQuery.error);
  const validated = validatePreviewPayload(previewQuery.data);
  const [expiredAtStamp, setExpiredAtStamp] = useState<number | null>(null);

  const dataUpdatedAt = previewQuery.dataUpdatedAt;
  const expiresAtMs = validated?.expiresAtMs ?? null;

  useEffect(() => {
    if (expiresAtMs === null || dataUpdatedAt === 0) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const checkExpiration = () => {
      clearTimeout(timer);
      const remaining = expiresAtMs - now();
      if (remaining <= 0) {
        setExpiredAtStamp(dataUpdatedAt);
        return;
      }
      // El reloj del servidor admite fracciones de milisegundo y el temporizador puede adelantarse.
      timer = setTimeout(checkExpiration, Math.min(Math.ceil(remaining), MAX_TIMEOUT_MS));
    };
    checkExpiration();
    window.addEventListener("focus", checkExpiration);
    document.addEventListener("visibilitychange", checkExpiration);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", checkExpiration);
      document.removeEventListener("visibilitychange", checkExpiration);
    };
  }, [expiresAtMs, dataUpdatedAt]);

  const loading = previewQuery.isFetching;
  const payloadInvalid = !loading && !previewQuery.isError && previewQuery.data !== undefined && validated === null;
  const hasError = !loading && (previewQuery.isError || payloadInvalid);
  const expired =
    !loading
    && !hasError
    && validated !== null
    && (expiredAtStamp === dataUpdatedAt || validated.expiresAtMs <= now());
  const readyUrl = !loading && !hasError && !expired && validated ? validated.url : null;

  const errorText = (() => {
    if (!hasError) return "";
    const err = previewQuery.error;
    if (err instanceof ApiError) {
      if (err.code === "Forms.Preview.NotAvailable") {
        return err.detail || t("forms:officialPreview.notAvailable");
      }
      if (err.status === 429) {
        return apiErrorMessage(err, t);
      }
    }
    return t("forms:officialPreview.loadError");
  })();

  const frameMetrics = computeOfficialPreviewFrame({
    viewportWidth: viewport.width,
    viewportHeight: viewport.height,
    phone,
    availableWidth: phone ? measuredBox?.width : undefined,
    availableHeight: phone ? measuredBox?.height : undefined,
  });

  const formattedVersion = format.formatInteger(versionNumber);
  const reloadReason = retryCountdown.label ?? undefined;
  const handleReload = () => {
    if (retryCountdown.isRunning) return;
    void previewQuery.refetch();
  };

  const frameBox = (
    <div
      data-slot="official-preview-frame"
      style={{ width: frameMetrics.width, height: frameMetrics.height }}
      className="relative shrink-0 overflow-hidden rounded-[0.375rem] border border-[var(--borde)] bg-[var(--superficie)]"
    >
      {readyUrl ? (
        <iframe
          title={t("forms:officialPreview.frameTitle", { n: formattedVersion })}
          src={readyUrl}
          width={META_FRAME_WIDTH}
          height={META_FRAME_HEIGHT}
          referrerPolicy="no-referrer"
          style={{
            width: META_FRAME_WIDTH,
            height: META_FRAME_HEIGHT,
            transform: `scale(${frameMetrics.scale})`,
            transformOrigin: "0 0",
          }}
          className="absolute top-0 left-0 border-0"
        />
      ) : loading ? (
        <div
          role="status"
          className={cn(
            "absolute inset-0 flex items-center justify-center gap-2 overflow-y-auto bg-[var(--s2)] p-6 text-center wrap-break-word text-[var(--t2)]",
            phone ? "text-[0.9375rem]" : "text-[0.84375rem]",
          )}
        >
          <ButtonRing />
          <span>{t("forms:officialPreview.loading")}</span>
        </div>
      ) : (
        <div
          role={hasError ? "alert" : "status"}
          className={cn(
            "absolute inset-0 flex items-center justify-center overflow-y-auto bg-[var(--s2)] p-6 text-center wrap-break-word text-[var(--t2)]",
            phone ? "text-[0.9375rem]" : "text-[0.84375rem]",
          )}
        >
          <span>{expired ? t("forms:officialPreview.expired") : errorText}</span>
        </div>
      )}
    </div>
  );

  if (phone) {
    return (
      <>
        <header className="flex min-h-15 shrink-0 items-center gap-1 border-b border-[var(--borde)] bg-[var(--superficie)] pt-[env(safe-area-inset-top)] pr-4 pl-1">
          <button
            type="button"
            aria-label={t("common:actions.close")}
            title={t("common:actions.close")}
            onClick={onClose}
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-[var(--t1)] focus-visible:outline-2 focus-visible:outline-[var(--foco)]"
          >
            <CloseIcon className="size-5.5" strokeWidth={2} />
          </button>
          <div className="flex min-w-0 flex-1 flex-col py-1">
            <DialogTitle className="wrap-break-word text-[1.125rem] leading-[1.25] font-bold text-[var(--t1)]">
              {t("forms:officialPreview.titlePhone")}
            </DialogTitle>
            <span className="text-[0.8125rem] text-[var(--t2)]">
              {t("forms:officialPreview.versionSubtitle", { n: formattedVersion })}
            </span>
          </div>
        </header>
        <div
          ref={bodyRef}
          className="flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-[var(--superficie)] px-4 py-1.5"
        >
          {frameBox}
        </div>
        <footer ref={keepToastsAbove} className="flex shrink-0 items-center gap-3 border-t border-[var(--borde)] bg-[var(--superficie)] px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          {expired || hasError ? (
            <Button
              type="button"
              disabledReason={reloadReason}
              className="h-12.5 w-full rounded-[0.75rem] text-[1rem]"
              onClick={handleReload}
            >
              {t("forms:officialPreview.reload")}
            </Button>
          ) : readyUrl ? (
            <Button variant="outline" asChild className="h-12.5 w-full rounded-[0.75rem] text-[1rem]">
              <a href={readyUrl} target="_blank" rel="noopener noreferrer">
                {t("forms:officialPreview.openInNewTab")}
              </a>
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              disabled
              className="h-12.5 w-full rounded-[0.75rem] text-[1rem]"
            >
              {t("forms:officialPreview.openInNewTab")}
            </Button>
          )}
        </footer>
      </>
    );
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{t("forms:officialPreview.title", { n: formattedVersion })}</DialogTitle>
      </DialogHeader>
      <div className="flex justify-center px-5 pt-4 pb-1">{frameBox}</div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {t("common:actions.close")}
        </Button>
        {readyUrl ? (
          <Button variant="outline" asChild>
            <a href={readyUrl} target="_blank" rel="noopener noreferrer">
              {t("forms:officialPreview.openInNewTab")}
            </a>
          </Button>
        ) : expired || hasError ? (
          <Button type="button" disabledReason={reloadReason} onClick={handleReload}>
            {t("forms:officialPreview.reload")}
          </Button>
        ) : null}
      </DialogFooter>
    </>
  );
}

/** Diálogo de la vista oficial de Meta (`FRM-Vista-Oficial` y `M-FRM-Vista-Oficial`, decisión 176). */
export function OfficialPreviewDialog({
  open,
  onOpenChange,
  formId,
  versionId,
  versionNumber,
  returnFocusTo,
}: OfficialPreviewDialogProps) {
  const { phone } = useAppChrome();
  const restoreFocus = useRestoreFocusOnClose(open, returnFocusTo);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        aria-describedby={undefined}
        showCloseButton={!phone}
        onCloseAutoFocus={restoreFocus}
        className={
          phone
            ? "max-md:inset-0 max-md:flex max-md:h-dvh max-md:max-h-none max-md:flex-col max-md:overflow-hidden max-md:rounded-none [&>[data-slot=dialog-handle]]:hidden"
            : "md:w-fit md:max-w-[calc(100vw-2rem)]"
        }
      >
        {open ? (
          <OfficialPreviewSession
            key={`${formId}:${versionId}`}
            formId={formId}
            versionId={versionId}
            versionNumber={versionNumber}
            onClose={() => onOpenChange(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
