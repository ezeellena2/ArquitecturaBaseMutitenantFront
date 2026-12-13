import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { openBlobUrl } from "@/shared/lib/saveFile";
import { Button } from "@/shared/ui/button";
import { FormError } from "@/shared/ui/FormError";
import { fetchAssistantAudioFile } from "../api/audio";
import type { AssistantMessageResponse } from "../api/types";

export function AssistantAudioMessage({ audio, focusOnPlay = false }: {
  audio: NonNullable<AssistantMessageResponse["audio"]>; focusOnPlay?: boolean;
}) {
  const { t } = useTranslation(["assistant", "errors"]);
  const transcript = useId();
  const player = useRef<HTMLAudioElement | null>(null);
  const attempt = useRef<AbortController | null>(null);
  const releaseUrl = useRef<(() => void) | null>(null);
  const [url, setUrl] = useState<string>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  useEffect(() => () => {
    attempt.current?.abort();
    releaseUrl.current?.();
  }, []);
  useEffect(() => { if (url && focusOnPlay) player.current?.focus(); }, [url, focusOnPlay]);

  async function load() {
    if (attempt.current) return;
    const control = new AbortController();
    attempt.current = control;
    setPending(true);
    setError(undefined);
    try {
      const file = await fetchAssistantAudioFile(audio.requestId, control.signal);
      const blob = await file.blob();
      control.signal.throwIfAborted();
      const local = openBlobUrl(blob);
      releaseUrl.current = local.release;
      setUrl(local.url);
    } catch (failure) {
      if (!control.signal.aborted) setError(apiErrorMessage(failure, t));
    } finally {
      attempt.current = null;
      if (!control.signal.aborted) setPending(false);
    }
  }

  return <div className="grid gap-1.5">
    <p id={transcript} className="whitespace-pre-wrap text-sm">{audio.transcript}</p>
    {url ? <audio ref={player} controls autoPlay src={url} tabIndex={focusOnPlay ? 0 : undefined}
        aria-label={t("assistant:audio.play")} aria-describedby={transcript} className="max-w-full" />
      : <Button type="button" variant="outline" size="sm" className="justify-self-start" pending={pending} autoFocus={focusOnPlay}
        onClick={() => void load()}>{t("assistant:audio.play")}</Button>}
    {error ? <FormError message={error} /> : null}
  </div>;
}
