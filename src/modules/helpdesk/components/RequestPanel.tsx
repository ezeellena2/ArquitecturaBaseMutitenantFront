import { useQuery } from "@tanstack/react-query";
import { Eye } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useCurrentUser } from "@/auth/useCurrentUser";
import { sessionSignal } from "@/auth/sessionScope";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { useFormat } from "@/shared/format/useFormat";
import { usePanelArrowKeys } from "@/shared/hooks/usePanelArrowKeys";
import { usePrivateFile, type PrivateFileSource } from "@/shared/hooks/usePrivateFile";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Banner } from "@/shared/ui/Banner";
import { Button } from "@/shared/ui/button";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { DateText } from "@/shared/ui/format/DateText";
import { FormError } from "@/shared/ui/FormError";
import { FormSkeleton } from "@/shared/ui/FormSkeleton";
import { Page } from "@/shared/ui/Page";
import { PanelNavButtons } from "@/shared/ui/PanelNavButtons";
import { SidePanel } from "@/shared/ui/SidePanel";
import { Spinner } from "@/shared/ui/Spinner";
import { requestAccess, deleteOthersAccess, helpdeskAccess, platformHelpdeskAccess, readAllAccess } from "../access";
import { fetchHelpdeskCapture, fetchHelpdeskRequest, helpdeskQueryRoot, platformHelpdeskQueryRoot } from "../api/helpdesk";
import type { HelpdeskCaptureResponse, HelpdeskRequestDetailResponse, PlatformHelpdeskRequestDetailResponse } from "../api/types";
import { RequestStatus, RequestType } from "./RequestLabels";
import { RequestNotices } from "./RequestNotices";
import { RequestVideoViewer } from "./RequestVideo";
import { authorizeVideo, capturePath } from "../api/video";
import { RequestConversation } from "./RequestConversation";
import type { ConversationDetail } from "../api/conversation";

function hasDelivery(detail: HelpdeskRequestDetailResponse): detail is PlatformHelpdeskRequestDetailResponse {
  return "organizationName" in detail && "deliveryState" in detail;
}

/** El pedido anterior y el siguiente de la lista que quedó detrás, con sus filtros y su orden. */
export interface PanelNeighbors {
  previous: (() => void) | null;
  next: (() => void) | null;
  position: string;
}

export interface PanelNavigation {
  onClose: () => void;
  backTo: { to: string; state?: unknown; label: string };
  /** Falta si el pedido no está en la lista, como uno ajeno abierto desde su enlace. */
  neighbors?: PanelNeighbors;
}

interface RequestPanelProps extends PanelNavigation {
  id: string;
  platform?: boolean;
  children?: (detail: PlatformHelpdeskRequestDetailResponse) => ReactNode;
}

export function DetailPanel({ label, backTo, onClose, neighbors, children }: PanelNavigation & { label: string; children: ReactNode }) {
  const { t } = useTranslation("helpdeskRequests");
  const { phone } = useAppChrome();
  usePanelArrowKeys(!phone && !!neighbors, neighbors?.previous, neighbors?.next);
  const arrows = neighbors && <PanelNavButtons touch={phone}
    previous={{ label: t("navigation.previous"), tooltip: t(phone ? "navigation.previous" : "navigation.previousTooltip"), onSelect: neighbors.previous }}
    next={{ label: t("navigation.next"), tooltip: t(phone ? "navigation.next" : "navigation.nextTooltip"), onSelect: neighbors.next }} />;
  if (!phone) return <SidePanel open label={label} title={label} onClose={onClose} headerActions={arrows}
    closeTooltip={t("navigation.close")} footer={neighbors?.position}>{children}</SidePanel>;
  return <Page title={label} backTo={backTo}>
    {neighbors && <div className="flex items-center gap-2 px-4 pt-3">
      <span className="mr-auto text-sm text-[var(--t2)] tabular-nums">{neighbors.position}</span>{arrows}
    </div>}
    {children}
  </Page>;
}

/** Consultar el pedido no cambia su estado. En Plataforma cada apertura de un pedido o captura es auditable. */
export function RequestPanel({ id, onClose, backTo, neighbors, platform = false, children }: RequestPanelProps) {
  const { t } = useTranslation(["helpdeskRequests", "common"]);
  const { data: me } = useCurrentUser();
  const access = platform ? "platform" : "organization";
  const allowed = me && (platform ? platformHelpdeskAccess : helpdeskAccess)(me) === "allowed";
  const scope = [me?.id, me?.activeTenantId, me && readAllAccess(me), me && deleteOthersAccess(me)];
  const key = [...(platform ? platformHelpdeskQueryRoot : helpdeskQueryRoot), "detail", ...scope, id];
  const query = useQuery({
    queryKey: key, queryFn: ({ signal }) => fetchHelpdeskRequest(access, id, signal),
    enabled: !!allowed, gcTime: 0, staleTime: 0, retry: false,
    refetchOnWindowFocus: !platform, refetchOnReconnect: !platform,
    meta: { silent: true, refreshesScreenOnForbidden: true, deferLiveRefresh: platform },
  });
  if (!allowed) return null;
  // Un enlace puede apuntar a un pedido compartido que nunca figuró en «Míos». La fila no autoriza su detalle.
  const detail: ConversationDetail | undefined = query.isSuccess && query.isFetchedAfterMount && query.data.request.id === id ? query.data : undefined;
  const label = t("detail");
  const attachments = detail?.can.viewCaptures ? detail.captures : [];
  const photos = attachments.filter(item => !item.isVideo);
  const video = attachments.find(item => item.isVideo);
  const body = detail ? <div className="grid min-w-0 gap-4 max-md:p-4">
    <RequestFacts detail={detail} platform={platform} />
    {!platform && detail.version != null && me && requestAccess(me) === "allowed" &&
      <RequestNotices key={JSON.stringify([...key, "notices"])} id={id} status={detail.request.status} number={detail.request.number} />}
    {photos.length > 0 && <RequestCaptures key={JSON.stringify([...key, "captures"])}
      captures={photos} source={fileId => ({
        queryKey: [...key, "capture", fileId], load: signal => fetchHelpdeskCapture(access, id, fileId, signal),
      })} />}
    {video && <RequestVideoViewer key={JSON.stringify([...key, video.fileId])} access={sessionSignal()}
      name={detail.request.title} path={capturePath(access, id, video.fileId)}
      authorize={signal => authorizeVideo(access, id, video.fileId, signal)} />}
    {!platform && detail.version != null && <RequestConversation key={JSON.stringify([...key, "messages"])}
      detail={detail} scope={JSON.stringify(key)} onClose={onClose} />}
    {platform && <p className="text-sm text-[var(--t2)]">{t("audit")}</p>}
    {platform && hasDelivery(detail) && children?.(detail)}
  </div> : query.isPending || query.isFetching ? <FormSkeleton /> : <FormError message={<>
    <span>{apiErrorMessage(query.error, t)}</span>
    <Button type="button" variant="outline" onClick={() => void query.refetch()}>{t("common:actions.retry")}</Button>
  </>} />;
  return <DetailPanel label={label} backTo={backTo} onClose={onClose} neighbors={neighbors}>{body}</DetailPanel>;
}

function RequestFacts({ detail, platform }: { detail: HelpdeskRequestDetailResponse; platform: boolean }) {
  const { t } = useTranslation(["helpdeskRequests", "helpdesk"]);
  const { request } = detail;
  return <>
    <h2 className="text-base font-semibold wrap-anywhere">{request.title}</h2>
    {!platform && !request.number && request.status === "Received" && <Banner>{t("helpdesk:created")}</Banner>}
    <DetailGrid items={[
      ...(request.number ? [{ key: "number", label: t("number"), value: request.number }] : []),
      { key: "state", label: t("state"), value: <RequestStatus status={request.status} /> },
      { key: "changed", label: t("changed"), value: <DateText kind="dateTime" value={request.statusChangedAtUtc} /> },
      { key: "date", label: t("date"), value: <DateText kind="dateTime" value={request.createdAtUtc} /> },
      { key: "type", label: t("type"), value: <RequestType type={request.type} /> },
      ...(request.requestedBy ? [{ key: "by", label: t("requestedBy"), value: request.requestedBy }] : []),
      { key: "visibility", label: t("visibility"), value: t(request.isPrivate ? "private" : "shared") },
      { key: "origin", label: t("origin"), value: t(`origins.${detail.origin}`) },
      ...(detail.screen ? [{ key: "screen", label: t("screen"), value: detail.screen }] : []),
    ]} />
    <div>
      <h3 className="mb-1 font-semibold">{t("description")}</h3>
      <p className="wrap-anywhere whitespace-pre-wrap">{detail.description}</p>
    </div>
  </>;
}

function RequestCaptures({ captures, source }: {
  captures: readonly HelpdeskCaptureResponse[];
  source: (fileId: string) => PrivateFileSource;
}) {
  const { t } = useTranslation("helpdeskRequests");
  const format = useFormat();
  const [file, select] = useState<string | null>(null);
  const ordered = [...captures].sort((a, b) => a.position - b.position);
  const selected = ordered.findIndex(capture => capture.fileId === file);
  return <section>
    <h3 className="mb-2 font-semibold">{t("captures")}</h3>
    <div className="flex flex-wrap gap-2">
      {ordered.map(({ fileId }, index) => <Button type="button" variant="outline" key={fileId}
        aria-pressed={file === fileId} onClick={() => select(file === fileId ? null : fileId)}>
        <Eye aria-hidden="true" />{t("viewCapture", { n: format.formatInteger(index + 1) })}
      </Button>)}
    </div>
    {selected >= 0 && file && <Capture key={file} source={source(file)} name={t("capture", { n: format.formatInteger(selected + 1) })} />}
  </section>;
}

function Capture({ source, name }: { source: PrivateFileSource; name: string }) {
  const { t } = useTranslation();
  const { elementRef, available, error, retry } = usePrivateFile(source);
  if (error) return <FormError message={<>
    <span>{apiErrorMessage(error, t)}</span>
    <Button type="button" variant="outline" onClick={() => void retry()}>{t("actions.retry")}</Button>
  </>} />;
  return available ? <img alt={name} ref={elementRef} className="mt-3 h-auto w-full rounded-lg object-contain" /> : <Spinner />;
}
