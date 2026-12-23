import { useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { type ReactNode, useEffect } from "react";
import { useTranslation } from "react-i18next";
import type { Selection } from "@/shared/hooks/useQuickDetail";
import { ApiError } from "@/shared/api/ApiError";
import { apiErrorMessage, isNotFoundError } from "@/shared/api/errorMessage";
import { focusIdentity } from "@/shared/hooks/useListReturn";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { Button } from "./button";
import { Dialog, DialogBody, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "./dialog";
import { FormError } from "./FormError";
import { toastError } from "./sonner";

interface QuickDetailProps<T> {
  selection: Selection;
  onClose: (reload?: Promise<unknown>) => void;
  title: string;
  queryKey: QueryKey;
  /** Una fuente secundaria gestiona su propio 403 y deja visibles las demás. */
  onForbidden?: () => Promise<unknown>;
  /** Solo si se leyó el mismo recurso completo que usa la ficha, nunca un elemento de una página. */
  fullRecord?: boolean;
  load: (signal: AbortSignal) => Promise<T | undefined>;
  matches: (item: T) => boolean;
  children: (item: T) => ReactNode;
  onMissing: () => Promise<unknown>;
  onRead?: (item: T, updatedAt: number) => void;
  footer?: (item: T) => ReactNode;
}

/** Una apertura exige su propia lectura. La respuesta de la lista nunca llena la ficha. */
export function QuickDetail<T>({ selection, onClose, title, queryKey, onForbidden, fullRecord, load, matches, children, onMissing, onRead, footer }: QuickDetailProps<T>) {
  const { t } = useTranslation("common");
  const { trigger, id, index, scope } = selection;
  const restore = useRestoreFocusOnClose(true, trigger);
  const client = useQueryClient();
  const detail = useQuery({
    queryKey: ["quickDetail", scope, id, ...queryKey],
    queryFn: async ({ signal }) => (await load(signal)) ?? null,
    gcTime: 0, refetchOnMount: "always", retry: false,
    meta: { silent: true, blocksView: !onForbidden, refreshesScreenOnForbidden: true },
  });
  const denied = detail.error instanceof ApiError && (detail.error.status === 401 || detail.error.status === 403);
  const fresh = detail.isFetchedAfterMount && !detail.isFetching && detail.isSuccess;
  const item = fresh && detail.data != null && matches(detail.data) ? detail.data : undefined;
  useEffect(() => {
    if (item === undefined) return;
    const updatedAt = detail.dataUpdatedAt;
    onRead?.(item, updatedAt);
    if (!fullRecord) return;
    const previous = client.getQueryState(queryKey);
    if (!previous || previous.dataUpdatedAt < updatedAt) client.setQueryData(queryKey, item, { updatedAt });
  }, [client, detail.dataUpdatedAt, fullRecord, item, onRead, queryKey]);
  const missing = isNotFoundError(detail.error) || (fresh && item === undefined);
  useEffect(() => {
    if (!missing && !denied) return;
    if (missing) toastError(t("states.recordUnavailable"));
    const forbidden = detail.error instanceof ApiError && detail.error.status === 403;
    onClose(missing ? onMissing() : forbidden ? onForbidden?.() : undefined);
  }, [missing, denied, detail.error, onClose, onMissing, onForbidden, t]);

  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent size="sm" aria-describedby={undefined} onCloseAutoFocus={(event) => {
      if (missing) event.preventDefault();
      else if (trigger?.isConnected && !trigger.matches(":disabled")) restore(event);
      else { event.preventDefault(); focusIdentity(id, index); }
    }}>
      <DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>
      <DialogBody>
        {item !== undefined ? children(item) : detail.error && !denied && !missing && !detail.isFetching
          ? <><FormError message={apiErrorMessage(detail.error, t)} />
            <Button type="button" variant="outline" onClick={() => { void detail.refetch(); }}>{t("actions.retry")}</Button></>
          : <p role="status">{t("states.loading")}</p>}
      </DialogBody>
      <DialogFooter>
        {item !== undefined ? footer?.(item) : null}
        <DialogClose asChild><Button type="button" className="min-h-11 max-md:w-full">{t("actions.close")}</Button></DialogClose>
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}
