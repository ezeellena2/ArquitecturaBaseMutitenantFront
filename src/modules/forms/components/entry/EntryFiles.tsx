import { useState, useRef, type ChangeEvent, type DragEvent, type ReactNode } from "react";
import { FileText, Plus, UploadCloud } from "lucide-react";
import { useTranslation } from "react-i18next";
import { validationConstraints } from "@/shared/api/generated/validation";
import { countOf } from "@/shared/format/countOf";
import { useFormat } from "@/shared/format/useFormat";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { Button } from "@/shared/ui/button";
import { FileThumbnail } from "@/shared/ui/FileThumbnail";
import { FormField } from "@/shared/ui/FormField";
import { FileSizeText } from "@/shared/ui/format/FileSizeText";
import { IconButton } from "@/shared/ui/IconButton";
import { CloseIcon } from "@/shared/ui/icons";
import { PhotoViewer } from "@/shared/ui/PhotoViewer";
import type { FormEntryQuestion } from "../../api/types";
import { maxAttachedBytes } from "../../hooks/useFormEntryUpload";

const photoTypes = ["image/jpeg", "image/png"];
const documentTypes = [
  "application/pdf", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", ...photoTypes,
];

const maxResponseFiles = validationConstraints.FormRecordValueResponseFormRecordFilesValueResponse.files.maxItems;
type FileIssue = "format" | "size" | "count" | "totalCount" | "totalSize";

interface EntryFilesProps {
  readonly question: FormEntryQuestion;
  readonly files: readonly File[];
  readonly retained?: readonly { id: string; name: string; size: number }[];
  readonly otherFiles: readonly { size: number }[];
  readonly maxFileBytes: number;
  readonly error?: string;
  readonly disabled?: boolean;
  readonly readOnly?: boolean;
  readonly onChange: (files: readonly File[]) => void;
  readonly onRemoveRetained?: (id: string) => void;
}

function sumBytes(files: readonly { size: number }[]): number {
  return files.reduce((total, file) => total + file.size, 0);
}

function checkSelection(props: EntryFilesProps, incoming: readonly File[], types: readonly string[]): FileIssue | undefined {
  if (incoming.some((file) => !types.includes(file.type))) return "format";
  if (incoming.some((file) => file.size === 0 || file.size > props.maxFileBytes)) return "size";
  const current = [...props.files, ...(props.retained ?? [])];
  if (current.length + incoming.length > (props.question.maxFiles ?? 1)) return "count";
  if (props.otherFiles.length + current.length + incoming.length > maxResponseFiles) return "totalCount";
  if (sumBytes(props.otherFiles) + sumBytes(current) + sumBytes(incoming) > maxAttachedBytes) return "totalSize";
}

/** Selecciona archivos en memoria. La página y el panel los envían con el mismo useFormEntryUpload. */
export function EntryFiles(props: EntryFilesProps) {
  const { question, files, retained = [], disabled, readOnly, onChange, onRemoveRetained, maxFileBytes } = props;
  const { t } = useTranslation(["forms", "common"]);
  const format = useFormat();
  const isPhone = useMediaQuery("(max-width: 767px)");
  const cameraInput = useRef<HTMLInputElement>(null);
  const browseInput = useRef<HTMLInputElement>(null);
  const [selected, setSelected] = useState<{ file: File; opener: HTMLElement } | null>(null);
  const [localIssue, setLocalIssue] = useState<FileIssue>();
  const [dragging, setDragging] = useState(false);
  const items = files.map((file, index) => ({ id: String(index), file }));
  const photo = question.type === "Photo";
  const types = photo ? photoTypes : documentTypes;
  const cameraOnly = photo && question.photoSource === "CameraOnly";
  const maximum = question.maxFiles ?? 1;
  const fileCount = retained.length + files.length;
  const full = fileCount >= maximum;
  const canAdd = !disabled && !full;
  const browse = !cameraOnly;
  const capture = photo && (isPhone || cameraOnly);
  const formats = t(photo ? "forms:recordEntry.files.photoFormats" : "forms:recordEntry.files.documentFormats");
  const count = t(photo ? "forms:records.files.photos" : "forms:recordDetail.attachedFiles", countOf(format, maximum));
  const limit = format.formatFileSize(maxFileBytes);
  const countText = t("forms:recordEntry.files.count", { current: format.formatInteger(fileCount), maximum: format.formatInteger(maximum) });
  const sizeHelp = t("forms:recordEntry.files.help", { count, formats, limit });
  const fullReason = full && !format.isLoading ? t("forms:recordEntry.files.errors.count", { count }) : undefined;
  const help = [question.help, format.isLoading ? undefined : sizeHelp].filter(Boolean).join(" ");
  const issue = localIssue && (localIssue === "format" || !format.isLoading) ? t(`forms:recordEntry.files.errors.${localIssue}`, {
    count, formats, limit,
    totalCount: format.formatInteger(maxResponseFiles),
    totalSize: format.formatFileSize(maxAttachedBytes),
  }) : undefined;

  function add(incoming: readonly File[]) {
    if (disabled || incoming.length === 0) return;
    const error = checkSelection(props, incoming, types);
    setLocalIssue(error);
    if (!error) onChange([...files, ...incoming]);
  }

  function pick(event: ChangeEvent<HTMLInputElement>) {
    const incoming = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    add(incoming);
  }

  function drop(event: DragEvent<HTMLDivElement>) {
    if (!event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    setDragging(false);
    if (browse) add(Array.from(event.dataTransfer.files));
  }

  return <FormField label={question.label} required={!readOnly && question.required} help={readOnly ? undefined : help} error={props.error ?? issue}>
    <FileSelection onDrop={drop} canDrop={browse && canAdd} dragging={dragging} onDragging={setDragging}>
      {!readOnly && capture && <input ref={cameraInput} type="file" accept={types.join(",")} capture="environment" hidden disabled={!canAdd} onChange={pick} />}
      {!readOnly && browse && <input ref={browseInput} type="file" accept={types.join(",")} multiple={maximum > 1} hidden disabled={!canAdd} onChange={pick} />}
      {fileCount > 0 && <ul className="flex flex-wrap items-start gap-2">
        {retained.map((file) => <li key={file.id} className="flex max-w-full items-center gap-1 rounded-lg border border-[var(--borde)] px-1.5 py-1">
          <FileText aria-hidden="true" className="size-5 shrink-0 text-[var(--t2)]" />
          <span className="min-w-0 break-all px-1">
            {file.name}<span className="block text-xs text-[var(--t2)]">{t("forms:correction.retainedFile", { size: format.formatFileSize(file.size) })}</span>
          </span>
          {!readOnly && onRemoveRetained && <IconButton label={t("forms:recordEntry.files.remove", { name: file.name })} disabled={disabled}
            onClick={() => { setLocalIssue(undefined); onRemoveRetained(file.id); }}><CloseIcon aria-hidden="true" /></IconButton>}
        </li>)}
        {items.map(({ id, file }, index) => <li key={id} className="flex max-w-full items-center gap-1 rounded-lg border border-[var(--borde)] px-1.5">
          {photo ? <Button type="button" variant="link" aria-label={t("common:files.show", { name: file.name })}
            className="h-auto min-w-0 flex-wrap justify-start py-1.5"
            onClick={(event) => setSelected({ file, opener: event.currentTarget })}>
            <FileThumbnail source={file} alt="" className="size-10" />
            <span className="max-w-48 break-all whitespace-normal">{file.name}</span>
          </Button> : <div className="flex min-w-0 items-center gap-2 px-1.5 py-2">
            <FileText aria-hidden="true" className="size-5 shrink-0 text-[var(--t2)]" />
            <span className="break-all">{file.name}</span>
          </div>}
          {/* Fuera del botón de la foto: su nombre accesible no lo diría. */}
          <FileSizeText value={file.size} className="shrink-0 px-1 text-xs whitespace-nowrap text-[var(--t2)]" />
          {!readOnly && <IconButton label={t("forms:recordEntry.files.remove", { name: file.name })} disabled={disabled}
            onClick={() => { setLocalIssue(undefined); onChange(files.filter((_, position) => position !== index)); }}>
            <CloseIcon aria-hidden="true" />
          </IconButton>}
        </li>)}
      </ul>}
      {!readOnly && fileCount > 0 && !format.isLoading && <p aria-live="polite" className="text-sm text-[var(--t2)]">{countText}</p>}
      {!readOnly && (capture || isPhone ? <div className="flex flex-wrap gap-2">
        {capture && <Button type="button" disabled={!canAdd} disabledReason={fullReason} onClick={() => cameraInput.current?.click()}>
          {t("forms:recordEntry.files.camera")}
        </Button>}
        {browse && <Button type="button" variant={capture ? "outline" : "default"} disabled={!canAdd} disabledReason={fullReason}
          onClick={() => browseInput.current?.click()}>
          {t(photo ? "forms:recordEntry.files.gallery" : "forms:recordEntry.files.select")}
        </Button>}
      </div> : fileCount === 0 ? <div className="flex min-h-14 flex-wrap items-center justify-center gap-2 rounded-lg border border-dashed border-[var(--borde)] p-2 text-sm text-[var(--t2)]">
        <UploadCloud className="size-4" aria-hidden="true" />
        {t(photo ? "forms:recordEntry.files.dropPhotos" : "forms:recordEntry.files.dropDocuments")}
        <Button type="button" variant="outline" size="sm" disabled={!canAdd} onClick={() => browseInput.current?.click()}>
          {t(photo ? "forms:recordEntry.files.selectPhotos" : "forms:recordEntry.files.select")}
        </Button>
      </div> : <Button type="button" variant="outline" disabled={!canAdd} disabledReason={fullReason} onClick={() => browseInput.current?.click()}
        className="self-start border-dashed">
        <Plus aria-hidden="true" />
        {t("forms:recordEntry.files.add")}
      </Button>)}
      {photo && <PhotoViewer photos={items.map(({ id, file }) => ({
        id, name: file.name, size: file.size, takenAtUtc: null, content: file, thumbnail: file,
      }))} selectedId={items.find(({ file }) => file === selected?.file)?.id ?? null}
        onSelect={(id) => {
          const next = items.find((item) => item.id === id);
          if (next) setSelected((current) => current && { ...current, file: next.file });
        }}
        onClose={() => setSelected(null)} returnFocusTo={selected?.opener} />}
    </FileSelection>
  </FormField>;
}

function FileSelection({ id, onDrop, canDrop, dragging, onDragging, children, "aria-invalid": invalid, "aria-describedby": describedBy }: {
  id?: string;
  onDrop: (event: DragEvent<HTMLDivElement>) => void;
  canDrop: boolean;
  dragging: boolean;
  onDragging: (value: boolean) => void;
  children: ReactNode;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}) {
  return <div id={id} role="group" aria-labelledby={id ? `${id}-label` : undefined}
    aria-invalid={invalid} aria-describedby={describedBy} tabIndex={invalid ? -1 : undefined}
    onDragOver={(event) => {
      if (!event.dataTransfer.types.includes("Files")) return;
      event.preventDefault();
      onDragging(canDrop);
    }} onDragLeave={() => onDragging(false)} onDrop={onDrop}
    className={`flex flex-col gap-2 ${dragging ? "rounded-lg bg-[var(--marca-t)]" : ""}`}>
    {children}
  </div>;
}
