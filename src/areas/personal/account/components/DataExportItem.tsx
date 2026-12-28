import { useEffect, useRef, useState } from "react";
import { onlineManager, useMutation, useQueryClient } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { useTranslation } from "react-i18next";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { ApiError } from "@/shared/api/ApiError";
import { apiErrorMessage, isRateLimitError } from "@/shared/api/errorMessage";
import type { MeResponse } from "@/shared/api/types";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import { useRetryAfterOf } from "@/shared/api/useRetryAfterCountdown";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { useSingleSend } from "@/shared/hooks/useSingleSend";
import { saveBlobAs } from "@/shared/lib/saveFile";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { TextWithEmails } from "@/shared/ui/format/EmailText";
import { FormError } from "@/shared/ui/FormError";
import { ImportantNotice } from "@/shared/ui/ImportantNotice";
import { InfoButton } from "@/shared/ui/InfoButton";
import { ListItem } from "@/shared/ui/List";
import { fetchDataExport, requestDataExport } from "../api/dataExport";

interface DataExportProps {
  accountId: string;
  email: string | null;
  loading: boolean;
  initialDownloadId: string | null;
  onAddEmail: () => void;
  onRefresh: () => void;
}

/// V5C-C02, Privacidad. El correo verificado lo elige el servidor, que conoce los métodos disponibles de la cuenta.
export function DataExportItem({ accountId, email, loading, initialDownloadId, onAddEmail, onRefresh }: DataExportProps) {
  const { t } = useTranslation("account");
  // Mi cuenta se monta por titular. Al cambiar de cuenta se descartan también el enlace y su reintento.
  const [downloadId, setDownloadId] = useState(initialDownloadId);
  // Una relectura de métodos no debe cambiar el destino visto, reiniciar el envío ni reemplazar el recibo.
  const [selection, setSelection] = useState<{ email: string | null } | null>(null);
  const action = useRef<HTMLButtonElement>(null);
  const blocked = !loading && !email;
  function openRequest() {
    setSelection({ email });
  }
  function close() {
    setSelection(null);
  }
  function closeReason(value: boolean) {
    if (value) return;
    close();
    // El aviso retiene el foco hasta desmontarse. El botón apagado admite teclado para explicar el motivo.
    requestAnimationFrame(() => action.current?.focus());
  }
  return <>
    <ListItem icon={<Download aria-hidden="true" />} title={<span className="inline-flex items-center gap-1.5">{t("exportTitle")}
      {blocked ? <InfoButton label={t("exportInfo")} onClick={openRequest} /> : null}
    </span>}>
      <Button type="button" ref={action} variant="outline" size="sm" disabled={loading} aria-disabled={blocked || undefined}
        className={blocked ? "opacity-50" : undefined} onClick={openRequest}>{t("exportAction")}</Button>
    </ListItem>
    {/* Esperá el reemplazo de URL. Si cambiara la cuenta durante el GET, la siguiente nunca hereda el enlace. */}
    {downloadId !== null && initialDownloadId === null ? <DownloadDialog key={downloadId} id={downloadId} accountId={accountId} onClose={() => setDownloadId(null)}
      onRequest={loading ? undefined : () => { setDownloadId(null); openRequest(); }} /> :
      selection && !selection.email ? <ImportantNotice open onOpenChange={closeReason}
        title={t("exportBlocked")} reason={t("exportReason")}
        steps={[<Button key="add" type="button" variant="link" className="px-0" onClick={() => { close(); onAddEmail(); }}>{t("addEmail")}</Button>, t("exportVerify")]} /> :
      selection?.email ? <RequestDialog email={selection.email} onClose={close} onChanged={onRefresh}
        onMissing={() => { setSelection({ email: null }); onRefresh(); }} /> : null}
  </>;
}

function RequestDialog({ email, onClose, onMissing, onChanged }: {
  email: string; onClose: () => void; onMissing: () => void; onChanged: () => void;
}) {
  const { t } = useTranslation(["account", "common"]);
  const restoreFocus = useRestoreFocusOnClose();
  const submitOnce = useSingleSend();
  const request = useIdempotentMutation(requestDataExport, { gcTime: 0, meta: { handlesError: true } });
  const [failure, setFailure] = useState<unknown>(null);
  const [changed, setChanged] = useState(false);
  const wait = useRetryAfterOf(failure);
  function confirm() {
    void submitOnce(async () => {
      setFailure(null);
      try {
        if (!onlineManager.isOnline()) throw ApiError.network();
        await request.mutateAsync({ confirmedEmail: email });
      } catch (error) {
        if (error instanceof ApiError && error.code === "Identity.DataExport.EmailRequired") onMissing();
        else if (error instanceof ApiError && error.code === "Identity.DataExport.EmailChanged") {
          setChanged(true);
          onChanged();
        } else setFailure(error);
      }
    });
  }
  return <Dialog open onOpenChange={(value) => { if (!value && !request.isPending) onClose(); }}>
    <DialogContent size="sm" showCloseButton={!request.isPending} onCloseAutoFocus={restoreFocus}>
      <DialogHeader><DialogTitle>{t("exportTitle")}</DialogTitle></DialogHeader>
      <DialogBody>
        <DialogDescription className="flex flex-col gap-2 [overflow-wrap:anywhere]">
          {request.isSuccess ? <span role="status">{t("exportReceived")}</span> : null}
          {changed ? <span role="alert">{t("exportEmailChanged")}</span> :
            <TextWithEmails value={t(request.isSuccess ? "exportDestination" : "exportConfirm", { email })} />}
        </DialogDescription>
        <FormError message={failure ? wait.label ?? apiErrorMessage(failure, t) : null} />
      </DialogBody>
      <DialogFooter>
        {request.isSuccess || changed ? <Button type="button" onClick={onClose}>{t("exportBack")}</Button> : <>
          <Button type="button" variant="outline" disabled={request.isPending} onClick={onClose}>{t("cancel")}</Button>
          <Button type="button" onClick={confirm} pending={request.isPending} pendingLabel={t("exportPending")} disabled={wait.isRunning}>
            {t(failure ? "common:actions.retry" : "exportRequest")}
          </Button>
        </>}
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}

interface DownloadDialogProps {
  id: string;
  accountId: string;
  onClose: () => void;
  onRequest?: () => void;
}

/// El archivo nunca queda en la caché de consultas o mutaciones. Si se cierra la cuenta o cambia la sesión,
/// se corta también la lectura del cuerpo y se libera la URL temporal del navegador.
function DownloadDialog({ id, accountId, onClose, onRequest }: DownloadDialogProps) {
  const { t } = useTranslation(["account", "common"]);
  const client = useQueryClient();
  const lifetime = useRef<AbortController | null>(null);
  const { mutate, isSuccess, error } = useMutation({
    gcTime: 0,
    meta: { handlesError: true },
    mutationFn: async (signal: AbortSignal) => {
      signal.throwIfAborted();
      const blob = await fetchDataExport(id, signal);
      const current = client.getQueryData<MeResponse>(currentUserQueryKey);
      if (current?.id !== accountId || !["consumer", "business"].includes(current.access)) throw new DOMException("", "AbortError");
      saveBlobAs(blob, "mis-datos.json", { signal });
    },
  });
  useEffect(() => {
    const controller = new AbortController();
    lifetime.current = controller;
    mutate(controller.signal);
    return () => controller.abort();
  }, [mutate]);
  const wait = useRetryAfterOf(error);
  const expired = error instanceof ApiError && error.code === "Identity.DataExport.Expired";
  const notFound = error instanceof ApiError && error.status === 404 && !expired;
  const retry = error && !expired && !notFound;
  const message = isRateLimitError(error) ? wait.label ?? apiErrorMessage(error, t)
    : t(expired ? "exportExpired" : notFound ? "exportNotFound" : "exportFailed");

  return <Dialog open onOpenChange={(value) => { if (!value) onClose(); }}>
    <DialogContent size="sm" aria-describedby={undefined}>
      <DialogHeader><DialogTitle>{t("exportTitle")}</DialogTitle></DialogHeader>
      <DialogBody>
        {error ? <FormError message={message} /> :
          <DialogDescription role="status">{t(isSuccess ? "exportDownloaded" : "exportDownloading")}</DialogDescription>}
      </DialogBody>
      <DialogFooter>
        {/* El segundo clic sobre Reintentar no debe activar Volver cuando el archivo llega enseguida. */}
        {retry ? <Button key="retry" type="button" disabled={wait.isRunning} onClick={() => { if (lifetime.current) mutate(lifetime.current.signal); }}>{t("common:actions.retry")}</Button> :
          expired && onRequest ? <Button type="button" onClick={onRequest}>{t("exportAgain")}</Button> :
          <Button type="button" variant="outline" onClick={onClose}>{t("exportBack")}</Button>}
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}
