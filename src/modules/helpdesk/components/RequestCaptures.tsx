import { Paperclip, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import { usePrivateFile } from "@/shared/hooks/usePrivateFile";
import { Button } from "@/shared/ui/button";
import { FileThumbnail } from "@/shared/ui/FileThumbnail";
import { FileSizeText } from "@/shared/ui/format/FileSizeText";
import { FormError } from "@/shared/ui/FormError";
import { IconButton } from "@/shared/ui/IconButton";
import { PhotoViewer } from "@/shared/ui/PhotoViewer";
import { Section, SectionFields } from "@/shared/ui/Section";
import type { HelpdeskLimitsResponse } from "../api/types";
import { captureIssue, fileKey } from "../lib/captures";

interface CaptureProps {
  files: readonly File[];
  onChange: (files: File[]) => void;
  limits: HelpdeskLimitsResponse;
  disabled: boolean;
  error?: string;
  panel: boolean;
}

/** Las capturas quedan en memoria con el pedido. Se revisan de nuevo si cambian los topes. */
export function RequestCaptures({ files, onChange, limits, disabled, error, panel }: CaptureProps) {
  const { t } = useTranslation(["helpdeskNew", "common"]);
  const format = useFormat();
  const input = useRef<HTMLInputElement>(null);
  const [selected, setSelected] = useState<{ id: string; opener: HTMLElement }>();
  const [rejected, setRejected] = useState<ReturnType<typeof captureIssue>>();
  const issue = captureIssue(files, limits) ?? rejected;
  const unavailable = !limits.storageAvailable || !limits.maxCaptures;
  const values = { maximum: format.formatInteger(limits.maxCaptures), size: format.formatInteger(limits.maxCaptureMegabytes) };
  const photos = files.map(file => ({ id: fileKey(file), name: file.name, size: file.size, content: file, takenAtUtc: null }));

  function pick(incoming: File[]) {
    const next = [...files, ...incoming];
    const problem = captureIssue(next, limits);
    setRejected(problem);
    if (!problem) onChange(next);
  }

  if (unavailable && !files.length) return <FormError tone="info" message={t("helpdeskNew:unavailable")} />;
  return <Section title={t("helpdeskNew:captures")}
    action={unavailable ? undefined : {
      label: t(panel ? "helpdeskNew:addCaptures" : "helpdeskNew:attach"), icon: Paperclip, disabled,
      onClick: () => input.current?.click(),
    }}>
    <SectionFields className="flex min-w-0 flex-col gap-2">
      <input ref={input} type="file" accept={limits.captureTypes.join(",")} multiple hidden disabled={unavailable || disabled}
        onChange={event => {
          const added = Array.from(event.currentTarget.files ?? []);
          event.currentTarget.value = "";
          if (added.length) pick(added);
        }} />
      <p className="text-sm text-[var(--t2)]">{t("helpdeskNew:privacyWarning")}</p>
      {!unavailable && <p className="text-sm text-[var(--t2)]">{t("helpdeskNew:limits", values)}</p>}
      <FormError message={error ?? (issue ? t(`helpdeskNew:files.${issue}`, values) : undefined)} />
      {photos.length > 0 && <ul className="flex flex-col gap-2">
        {photos.map(photo => <li key={photo.id} className="flex items-center gap-2">
          <Button variant="link" type="button" disabled={disabled} aria-label={t("common:files.show", { name: photo.name })}
            aria-expanded={panel ? selected?.id === photo.id : undefined}
            className="h-auto min-w-0 shrink justify-start whitespace-normal"
            onClick={event => setSelected(selected?.id === photo.id ? undefined : { id: photo.id, opener: event.currentTarget })}>
            <FileThumbnail source={photo.content} alt="" className="size-10 shrink-0" />
            <span className="min-w-0 break-all">{photo.name}</span>
          </Button>
          <FileSizeText value={photo.size} className="ml-auto shrink-0 text-xs text-[var(--t2)]" />
          <IconButton disabled={disabled} label={t("helpdeskNew:remove", { name: photo.name })} onClick={() => {
            setRejected(undefined);
            if (selected?.id === photo.id) setSelected(undefined);
            onChange(files.filter(file => file !== photo.content));
            input.current?.closest("section")?.querySelector("button")?.focus();
          }}><Trash2 aria-hidden="true" /></IconButton>
        </li>)}
      </ul>}
      {panel && photos.map(photo => selected?.id === photo.id && <CapturePreview key={photo.id} file={photo.content} />)}
      {!panel && selected && <PhotoViewer photos={photos} selectedId={selected.id} returnFocusTo={selected.opener}
        onSelect={id => setSelected({ ...selected, id })} onClose={() => setSelected(undefined)} />}
    </SectionFields>
  </Section>;
}

function CapturePreview({ file }: { file: File }) {
  const { elementRef } = usePrivateFile(file);
  return <img ref={elementRef} alt={file.name} className="h-auto w-full rounded-lg object-contain" />;
}
