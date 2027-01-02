/** V3F-Video. Una vista por selección y acceso. El marco decide cuándo puede ofrecerla y qué texto conservar. */
import { Film, Play, Trash2 } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useVideoScope } from "./useVideoScope";
import { ApiError } from "@/shared/api/ApiError";
import { formatCountdown } from "@/shared/format/countdown";
import { usePrivateFile } from "@/shared/hooks/usePrivateFile";
import { Button } from "@/shared/ui/button";
import { FileSizeText } from "@/shared/ui/format/FileSizeText";
import { PercentText } from "@/shared/ui/format/PercentText";
import { FormError } from "@/shared/ui/FormError";
import { IconButton } from "@/shared/ui/IconButton";
import { Section, SectionFields } from "@/shared/ui/Section";
import { createRequestVideoUpload, type VideoTransfer, type VideoUploadState } from "../lib/requestVideoUpload";
import { attachVideoPlayback } from "../lib/videoPlayback";

export type VideoReceipt = Pick<Extract<VideoUploadState, { phase: "complete" }>, "grantId" | "expiresAtUtc">;

interface RequestVideoProps {
  file: Blob;
  name: string;
  limits: { maxBytes: number; blockBytes: number; maxDurationSeconds: number; mediaTypes: readonly string[] };
  /** El anfitrión la aborta también al perder permiso sin cambiar de sesión. */
  access: AbortSignal;
  transfer: VideoTransfer;
  onRemove: () => void;
  onDiscard: () => void;
  /** La carga que ya terminó para este mismo archivo, si se volvió al borrador con el permiso vigente. */
  uploaded?: VideoReceipt;
  onReady: (receipt: VideoReceipt) => void;
}

export function RequestVideo(props: RequestVideoProps) {
  const { file, limits, access, onDiscard, onRemove } = props;
  const { t } = useTranslation("helpdeskNew");
  const scope = useVideoScope(access, onDiscard);
  const [revoked, revoke] = useState(false);
  const [selection] = useState({ file, access });
  if (!scope || revoked || selection.file !== file || selection.access !== access) return null;
  const allowed = Number.isSafeInteger(limits.maxDurationSeconds) && Number.isSafeInteger(limits.maxBytes)
    && file.type === "video/mp4" && limits.mediaTypes.includes(file.type) &&
    file.size > 0 && file.size <= limits.maxBytes && limits.maxDurationSeconds > 0 &&
    Number.isSafeInteger(limits.blockBytes) && limits.blockBytes > 0;
  return <Section title={t("video.title")} headingIcon={<Film aria-hidden="true" />}>
    <SectionFields className="flex min-w-0 flex-col gap-3">
      {allowed ? <Preview {...props} access={scope} onDiscard={() => { revoke(true); onDiscard(); }} /> : <>
        <FormError message={t("video.unsupported")} />
        <Button type="button" variant="outline" onClick={onRemove}>{t("video.remove")}</Button>
      </>}
    </SectionFields>
  </Section>;
}

const action = {
  idle: "upload", canceled: "resume", expired: "renew", interrupted: "resume", conflict: "review",
} as const;

function Preview({ file, name, access, limits, transfer, uploaded, onReady, onDiscard, onRemove }: RequestVideoProps) {
  const { t } = useTranslation("helpdeskNew");
  const { elementRef } = usePrivateFile<HTMLVideoElement>(file);
  const [duration, setDuration] = useState<number>();
  const [state, update] = useState<VideoUploadState>(() => uploaded
    ? { phase: "complete", progress: 1, ...uploaded } : { phase: "idle", progress: 0 });
  const upload = useRef<ReturnType<typeof createRequestVideoUpload> | null>(null);
  useLayoutEffect(() => () => { upload.current?.dispose(); upload.current = null; }, []);
  const valid = duration !== undefined && Number.isFinite(duration) && duration > 0 && duration <= limits.maxDurationSeconds;

  function run() {
    if (!valid || access.aborted) return;
    upload.current ??= createRequestVideoUpload(file, limits.blockBytes, access, transfer, next => {
      if (access.aborted) return;
      update(next);
      if (next.phase === "complete") onReady({ grantId: next.grantId, expiresAtUtc: next.expiresAtUtc });
      if (next.phase === "discarded") onDiscard();
    });
    void upload.current.run();
  }

  function inspect(seconds: number) {
    if (!Number.isFinite(seconds) || seconds <= 0 || seconds > limits.maxDurationSeconds) upload.current?.cancel();
    setDuration(seconds);
  }

  function remove() {
    upload.current?.dispose();
    onRemove();
  }

  if (state.phase === "discarded") return null;
  return <>
    <div className="flex min-w-0 items-center gap-2">
      <div className="min-w-0 grow">
        <p className="break-all font-medium">{name}</p>
        <div className="flex flex-wrap gap-2 text-sm text-[var(--t2)]">
          {valid && <span className="tabular-nums">{formatCountdown(duration).padStart(5, "0")}</span>}
          <FileSizeText value={file.size} />
        </div>
      </div>
      <IconButton label={t("video.remove")} onClick={remove}><Trash2 aria-hidden="true" /></IconButton>
    </div>
    <video ref={elementRef} aria-label={t("video.preview")} preload="metadata" controls playsInline
      className="max-h-64 w-full rounded-lg bg-[var(--s2)]"
      onLoadedMetadata={event => inspect(event.currentTarget.duration)}
      onError={() => inspect(0)} />
    {duration !== undefined && !valid && <FormError message={t("video.invalid")} />}
    {state.phase !== "idle" && <div className="flex flex-col gap-1">
      <progress value={state.progress} max={1} aria-label={t("video.progress")} className="h-1 w-full accent-[var(--marca)]" />
      <div className="flex flex-wrap items-center justify-between gap-1 text-sm">
        <span role="status">{t(`video.${state.phase}`)}</span>
        <PercentText value={state.progress} />
      </div>
    </div>}
    {state.phase === "uploading"
      ? <Button type="button" variant="outline" onClick={() => upload.current?.cancel()}>{t("video.cancel")}</Button>
      : state.phase !== "complete" && valid &&
        <Button type="button" variant="outline" onClick={run}>{t(`video.${action[state.phase]}`)}</Button>}
  </>;
}

interface ViewerProps {
  name: string;
  access: AbortSignal;
  path: string;
  authorize: (signal: AbortSignal) => Promise<void>;
}

/** La concesión es breve. Cada rango requiere además la sesión y los permisos vigentes. */
export function RequestVideoViewer({ name, access, path, authorize }: ViewerProps) {
  const { t } = useTranslation("helpdeskNew");
  const scope = useVideoScope(access);
  const [source] = useState({ access, path });
  const [phase, change] = useState<"closed" | "waiting" | "open" | "expired" | "denied" | "unsupported">("closed");
  const active = useRef<AbortController | null>(null);
  const player = useRef<HTMLVideoElement>(null);
  useLayoutEffect(() => () => { active.current?.abort(); }, []);
  const allowed = scope && source.access === access && source.path === path && phase !== "denied"
    && /^\/api\/(organization|platform)\/helpdesk\/requests\/[\w-]+\/captures\/[\w-]+$/.test(path);
  useLayoutEffect(() => {
    const element = player.current;
    if (!allowed || !scope || !element || phase !== "open") return;
    return attachVideoPlayback(element, path, scope, change);
  }, [allowed, path, phase, scope]);

  async function open() {
    if (!scope || scope.aborted || active.current) return;
    const controller = new AbortController();
    active.current = controller;
    const signal = AbortSignal.any([scope, controller.signal]);
    change("waiting");
    try {
      await authorize(signal);
      if (!signal.aborted) change("open");
    } catch (error) {
      if (!signal.aborted) change(error instanceof ApiError && [401, 403, 404].includes(error.status) ? "denied" : "expired");
    } finally {
      active.current = null;
    }
  }

  if (!allowed) return null;
  return <Section title={t("video.title")}>
    <SectionFields className="flex min-w-0 flex-col gap-2">
      <p className="break-all font-medium">{name}</p>
      {phase === "open" ? <video ref={player} aria-label={t("video.playback", { name })} controls playsInline
        preload="metadata" controlsList="nodownload" disablePictureInPicture disableRemotePlayback
        className="max-h-96 w-full rounded-lg" />
        : phase === "unsupported" || typeof MediaSource === "undefined"
        ? <FormError message={t("video.playbackUnsupported")} />
        : <>
          {phase === "expired" && <FormError message={t("video.unavailable")} />}
          <Button type="button" variant="outline" pending={phase === "waiting"} onClick={() => void open()}>
            <Play aria-hidden="true" />{t(phase === "expired" ? "video.retry" : "video.play")}
          </Button>
        </>}
    </SectionFields>
  </Section>;
}
