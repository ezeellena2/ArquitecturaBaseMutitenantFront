import { Check, CircleAlert, Clock, FileText, Info, Lock } from "lucide-react";
import { useId, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useFormat, type FormatState } from "@/shared/format/useFormat";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { DetailGrid, type DetailGridItem } from "@/shared/ui/DetailGrid";
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { PhotoViewer, type ViewerPhoto } from "@/shared/ui/PhotoViewer";
import type {
  WhatsAppChatMessageFormResponse,
  WhatsAppChatMessageResponse,
  WhatsAppFormValueResponse,
} from "../../api/types";
import { countOf } from "../../lib/values";
import { FormResponseFiles, type FormResponseFile } from "./FormResponseFiles";
import { UncertainFooter, type MessageReview, type ThreadPerspective } from "./MessageThread";

const collapsedAnswersLimit = 3;
const isoCivilDate = /^\d{4}-\d{2}-\d{2}$/;

function formatAnswerValue(
  item: WhatsAppFormValueResponse,
  format: FormatState,
  noAnswerLabel: string,
): { node: ReactNode; answered: boolean } {
  const raw = item.value;
  if (item.type === "Photo" || item.type === "Document"
    || raw === null || raw === undefined || raw === "" || (Array.isArray(raw) && raw.length === 0)) {
    return { node: <span className="text-[var(--t3)] italic">{noAnswerLabel}</span>, answered: false };
  }
  if (Array.isArray(raw)) {
    if (item.type === "Rows") {
      return {
        node: <ol className="list-decimal space-y-0.5 pl-4">
          {raw.map((line, index) => <li key={index}>{line || noAnswerLabel}</li>)}
        </ol>,
        answered: true,
      };
    }
    const joined = raw.filter((entry) => entry !== "").join(", ");
    if (!joined) {
      return { node: <span className="text-[var(--t3)] italic">{noAnswerLabel}</span>, answered: false };
    }
    return { node: joined, answered: true };
  }
  if (item.type === "Date" && isoCivilDate.test(raw)) {
    return { node: format.formatDate(raw), answered: true };
  }
  if (item.type === "YesNo" && (raw === "true" || raw === "false")) {
    return { node: format.formatBoolean(raw === "true"), answered: true };
  }
  return { node: raw, answered: true };
}

function buildValueGridItems(
  values: readonly WhatsAppFormValueResponse[],
  format: FormatState,
  labels: {
    noAnswer: string;
    codeField: (label: string) => string;
    detailField: (label: string) => string;
    catalogField: (label: string) => string;
  },
): DetailGridItem[] {
  const rows: DetailGridItem[] = [];
  for (const entry of values) {
    const { node, answered } = formatAnswerValue(entry, format, labels.noAnswer);
    rows.push({ key: entry.fieldId, label: entry.label, value: node });
    if (!answered) continue;
    // Decisión 263 y 285: Código, Detalle y Catálogo van cada uno en su propio renglón de lectura en DetailGrid.
    if (entry.code) {
      rows.push({
        key: `${entry.fieldId}-code`,
        label: labels.codeField(entry.label),
        value: entry.code,
      });
    }
    if (entry.detail) {
      rows.push({
        key: `${entry.fieldId}-detail`,
        label: labels.detailField(entry.label),
        value: entry.detail,
      });
    }
    if (entry.catalogName) {
      rows.push({
        key: `${entry.fieldId}-catalog`,
        label: labels.catalogField(entry.label),
        value: entry.catalogName,
      });
    }
  }
  return rows;
}

const outboundFormStates = new Set(["Waiting", "Answered", "Unanswered"]);
const downloadFailedCode = "Forms.Record.FileDownloadFailed";
const fileRejectedCode = "Forms.Record.FileRejected";

interface FilePreview {
  fieldId: string;
  recordId: string;
  photos: readonly ViewerPhoto[];
  id: string;
  title: string;
  trigger?: HTMLElement;
}

export function FormMessageCard({
  message,
  assistantName,
  form,
  perspective,
  phone,
  review,
  onResendForm,
  contactName,
}: {
  readonly message: WhatsAppChatMessageResponse;
  readonly assistantName?: string | null;
  readonly form: WhatsAppChatMessageFormResponse;
  readonly perspective: ThreadPerspective;
  readonly phone: boolean;
  readonly review?: MessageReview;
  readonly onResendForm?: () => void;
  readonly contactName?: string;
}) {
  const isSentForm = message.direction === "Outbound" || outboundFormStates.has(form.state);
  if (isSentForm) {
    return (
      <SentFormBubble
        message={message}
        assistantName={assistantName}
        form={form}
        perspective={perspective}
        phone={phone}
        review={review}
      />
    );
  }
  return (
    <FormResponseBubble
      message={message}
      form={form}
      perspective={perspective}
      phone={phone}
      onResendForm={onResendForm}
      contactName={contactName}
    />
  );
}

function SentFormBubble({
  message,
  assistantName,
  form,
  perspective,
  phone,
  review,
}: {
  readonly message: WhatsAppChatMessageResponse;
  readonly assistantName?: string | null;
  readonly form: WhatsAppChatMessageFormResponse;
  readonly perspective: ThreadPerspective;
  readonly phone: boolean;
  readonly review?: MessageReview;
}) {
  const { t } = useTranslation("whatsapp");
  const format = useFormat();
  const time = format.formatTime(message.createdAtUtc);
  const own = perspective.kind === "team" ? message.direction === "Outbound" : message.direction === "Inbound";
  const sender = perspective.kind === "person"
    ? own ? null : perspective.organizationName
    : own ? assistantName ?? message.author ?? t(message.sentFromPhone ? "chats.thread.sentFromPhone" : "chats.thread.automaticReply") : null;

  const formTitle = form.formName ?? t("chats.formCard.form");
  const failed = message.status === "Failed";
  const uncertain = message.status === "Uncertain" && perspective.kind === "team";
  const unanswered = form.state === "Unanswered" && perspective.kind === "team";
  const pending = message.status === "Pending" && perspective.kind === "team";
  const read = message.status === "Read" && perspective.kind === "team" && !unanswered;

  const prefill = perspective.kind === "team" ? form.documentPrefill : null;
  const prefilled = prefill?.originalAttached ? t("chats.formCard.withDocument")
    : prefill && prefill.fieldLabels.length === prefill.fieldCount ? format.formatList(prefill.fieldLabels)
    : prefill ? t("chats.formCard.prefilledFields", countOf(format, prefill.fieldCount)) : null;
  const gridItems: DetailGridItem[] = [
    ...(form.versionNumber != null
      ? [{ key: "version", label: t("chats.formCard.version"), value: format.formatInteger(form.versionNumber) }]
      : []),
    { key: "button", label: t("chats.formCard.buttonLabel"), value: t("chats.formCard.openButton") },
    ...(prefilled ? [{ key: "prefill", label: t("chats.formCard.prefill"), value: prefilled }] : []),
  ];

  const footerParts = [
    pending ? t("chats.thread.pending") : sender,
    time,
    unanswered ? t("chats.formCard.expiredUnanswered") : read ? t("chats.formCard.read") : null,
  ].filter(Boolean);

  return (
    <div
      className={cn(
        "flex flex-col gap-0.75",
        phone ? "max-w-[85%] gap-0.5" : "max-w-[66%]",
        own ? "items-end self-end" : "self-start",
      )}
    >
      <div
        className={cn(
          "flex flex-col gap-2 px-3 py-2 whitespace-pre-wrap [overflow-wrap:anywhere]",
          phone ? "rounded-[0.875rem] text-[0.9375rem] leading-[1.4]" : "rounded-[0.75rem] text-[0.84375rem] leading-[1.45]",
          own
            ? "rounded-tr-[0.25rem] bg-[var(--marca-t)] text-[var(--sugerencia-tx)]"
            : cn("rounded-tl-[0.25rem] bg-[var(--superficie)]", phone ? "" : "border border-[var(--borde)]"),
        )}
      >
        {message.text ? <span>{message.text}</span> : null}
        {perspective.kind === "person" ? (
          <div
            role="group"
            aria-label={t("chats.formCard.formAria", { name: formTitle })}
            className="flex items-start gap-2.5 rounded-[0.5rem] border border-[var(--borde)] bg-[var(--s2)] px-3 py-2 text-[var(--t1)]"
          >
            <FileText aria-hidden="true" className="mt-0.5 size-4.5 shrink-0 text-[var(--marca-tx)]" />
            <span className="flex min-w-0 flex-1 flex-col leading-[1.3]">
              <strong className="font-semibold [overflow-wrap:anywhere]">{formTitle}</strong>
              <small className="text-[0.75rem] text-[var(--t2)]">{t("chats.formCard.form")}</small>
            </span>
          </div>
        ) : (
          <div
            role="group"
            aria-label={t("chats.formCard.formAria", { name: formTitle })}
            className={cn(
              "overflow-hidden rounded-[0.1875rem] border border-[var(--borde2)] bg-[var(--superficie)] text-[var(--t1)]",
              phone ? "min-w-60 text-[0.875rem]" : "min-w-70 text-[0.8125rem]",
            )}
          >
            <div
              className={cn(
                "flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 border-b border-[var(--borde)] bg-[var(--s2)]",
                phone ? "px-3 py-2.5" : "px-2.5 py-1.5",
              )}
            >
              <strong className="font-semibold">{t("chats.formCard.form")}</strong>
              <span className="[overflow-wrap:anywhere]">{formTitle}</span>
            </div>
            <DetailGrid flush phone={phone} items={gridItems} />
            <div className="min-h-2 border-t border-[var(--borde)] bg-[var(--s2)]" />
          </div>
        )}
      </div>

      {uncertain ? (
        <UncertainFooter message={message} review={review} />
      ) : (
        <>
          <span
            className={cn(
              "inline-flex items-center gap-1 px-1 text-[0.71875rem]",
              failed ? "text-[var(--peligro)]" : unanswered ? "text-[var(--alerta-tx)]" : "text-[var(--t3)]",
            )}
          >
            {pending ? <Clock aria-hidden="true" className="size-3.5 shrink-0" /> : null}
            {failed ? t("chats.thread.failed") : footerParts.join(" · ")}
          </span>
          {failed && message.failureReason ? (
            <span className="px-1 text-[0.71875rem] text-[var(--peligro)]">{message.failureReason}</span>
          ) : null}
        </>
      )}
    </div>
  );
}

function FormResponseBubble({
  message,
  form,
  perspective,
  phone,
  onResendForm,
  contactName,
}: {
  readonly message: WhatsAppChatMessageResponse;
  readonly form: WhatsAppChatMessageFormResponse;
  readonly perspective: ThreadPerspective;
  readonly phone: boolean;
  readonly onResendForm?: () => void;
  readonly contactName?: string;
}) {
  const { t } = useTranslation("whatsapp");
  const format = useFormat();
  const [expanded, setExpanded] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [filePreview, setFilePreview] = useState<FilePreview>();
  const previewTriggerId = useId();
  const returnToSheet = useRef<string | null>(null);

  const own = perspective.kind === "person";
  const time = format.formatTime(message.createdAtUtc);
  const headerTitle = form.state === "Unrecognized" || !form.formName
    ? t("chats.formCard.form")
    : form.formName;
  const headerSubtitle = own
    ? t("chats.formCard.ownResponseSubtitle")
    : t("chats.formCard.responseSubtitle");
  const stackHeader = phone && !own;

  const filesByField = new Map<string, FormResponseFile[]>();
  const formId = form.formId;
  const recordId = form.recordId;
  if (!own && form.state === "Saved" && form.canReadValues && formId && recordId) {
    for (const file of form.files ?? []) {
      const group = filesByField.get(file.fieldId);
      if (group) group.push(file);
      else filesByField.set(file.fieldId, [file]);
    }
  }

  const allValues = form.values ?? [];
  const values = allValues.filter((value) => !filesByField.has(value.fieldId)
    && (!own || (value.type !== "Photo" && value.type !== "Document")));
  const totalAnswers = values.length + filesByField.size;
  const hasMore = values.length > collapsedAnswersLimit;
  const visibleValues = !phone && expanded ? values : values.slice(0, collapsedAnswersLimit);

  const labelFactory = {
    noAnswer: t("chats.formCard.noAnswer"),
    codeField: (label: string) => t("chats.formCard.codeField", { label }),
    detailField: (label: string) => t("chats.formCard.detailField", { label }),
    catalogField: (label: string) => t("chats.formCard.catalogField", { label }),
  };

  const fields = new Map(allValues.map((field) => [field.fieldId, field]));
  const fileItems = (inSheet: boolean): DetailGridItem[] => {
    if (!formId || !recordId) return [];
    return Array.from(filesByField, ([fieldId, files]) => {
      const field = fields.get(fieldId);
      const label = field?.label ?? t("chats.formCard.files");
      return {
        key: fieldId,
        label,
        value: <FormResponseFiles files={files} formId={formId} recordId={recordId} createdAtUtc={message.createdAtUtc}
          showPhotos={field?.type === "Photo"} triggerId={`${previewTriggerId}-${fieldId}-${inSheet ? "sheet" : "card"}`}
          onOpenPhoto={(photos, id, trigger) => {
            returnToSheet.current = inSheet ? trigger.id : null;
            setFilePreview({ fieldId, recordId, photos, id, title: label, trigger: inSheet ? undefined : trigger });
          }} />,
      };
    });
  };
  const visibleItems = [...buildValueGridItems(visibleValues, format, labelFactory), ...fileItems(false)];
  const preview = filePreview && filePreview.recordId === recordId
    && filesByField.get(filePreview.fieldId)?.some((file) => file.id === filePreview.id) ? filePreview : undefined;
  const showSheet = phone && sheetOpen && form.canReadValues && !preview;

  const isOptionWithdrawn = form.errorCode === "Forms.Record.OptionWithdrawn";
  const isInvalidRows = form.errorCode === "Forms.Record.RowsInvalid";
  const isLate = form.state === "Late" || form.errorCode === "WhatsApp.Flow.SessionExpired";
  const fileRejection = !own && form.errorCode === downloadFailedCode ? "downloadFailed"
    : !own && form.errorCode === fileRejectedCode ? "fileRejected" : null;
  const stackFileRejection = phone && fileRejection !== null;
  const fileField = form.canReadValues ? form.errorFieldLabel : null;
  const messageUnavailable = form.state === "Saved" && Boolean(form.errorCode);
  const afterNotice = own ? undefined : form.after?.kind === "Corrected"
    ? t("chats.formCard.correctedAfter", { number: form.after.displayNumber })
    : form.after?.kind === "Voided" ? t("chats.formCard.voidedAfter", { number: form.after.displayNumber }) : undefined;
  const isReceivingFiles = !own && form.state === "Receiving";
  const receivingLabel = form.retrying
    ? t("chats.formCard.retrying")
    : form.canReadValues && form.fileCount != null && form.fileCount > 0 && contactName
      ? t("chats.formCard.receivingCount", { name: contactName, ...countOf(format, form.fileCount) })
      : t("chats.formCard.receiving");

  const sheetSubtitle = [
    form.displayNumber,
    contactName,
    format.formatDateTime(message.createdAtUtc),
  ].filter(Boolean).join(" · ");

  return (
    <div
      className={cn(
        "flex flex-col gap-0.75",
        // La respuesta propia («Mis mensajes», T16) es más angosta que la que ve el equipo: .w-m/.ap-m:has(.r-gl).
        phone ? (own ? "w-[88%] max-w-[88%]" : "w-[90%] max-w-[90%]") : own ? "w-[72%] max-w-[72%]" : "w-[86%] max-w-[86%]",
        phone && "gap-0.5",
        own ? "items-end self-end" : "self-start",
      )}
    >
      <div
        className={cn(
          "w-full overflow-hidden border border-[var(--borde2)] bg-[var(--superficie)] text-[var(--t1)]",
          phone ? "rounded-[0.875rem] text-[0.875rem]" : "rounded-[0.75rem] text-[0.8125rem]",
          own ? "rounded-tr-[0.25rem]" : "rounded-tl-[0.25rem]",
        )}
      >
        <div
          className={cn(
            "items-center border-b border-[var(--borde)] bg-[var(--s2)]",
            stackHeader ? "grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 gap-y-1" : "flex gap-2",
            phone ? "px-3 py-2.5" : "px-3 py-2",
          )}
        >
          <FileText aria-hidden="true" className="size-4.5 shrink-0 text-[var(--marca-tx)]" />
          <strong className={cn("min-w-0 font-semibold [overflow-wrap:anywhere]", !own && !stackHeader && "flex-1")}>{headerTitle}</strong>
          {/* En una tarjeta angosta (768) baja de renglón y le deja lugar al nombre, que si no se partía: «materiale / s». */}
          <small className={cn("text-[0.75rem] text-[var(--t2)]", stackHeader ? "col-span-2 min-w-0 [overflow-wrap:anywhere]" : own ? "shrink-0" : "max-w-[45%] shrink-0 text-right")}>
            {headerSubtitle}
          </small>
        </div>

        {form.state === "Saved" ? (
          <>
            {form.canReadValues ? (
              <>
                {visibleItems.length > 0 ? <DetailGrid flush wholeLabels phone={phone} items={visibleItems} /> : null}
                {hasMore ? (
                  <div className="border-t border-[var(--borde)] px-3 py-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        if (phone) setSheetOpen(true);
                        else setExpanded((current) => !current);
                      }}
                    >
                      {!phone && expanded
                        ? t("chats.formCard.showLess")
                        : t("chats.formCard.viewAll", countOf(format, totalAnswers))}
                    </Button>
                  </div>
                ) : null}
              </>
            ) : (
              <div className="flex items-start gap-2 px-3 py-2.5 text-[var(--t2)]">
                <Lock aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-[var(--t3)]" />
                <span>{t("chats.formCard.noPermission")}</span>
              </div>
            )}

            {form.displayNumber ? (
              <div className="flex items-center gap-1.5 border-t border-[var(--borde)] bg-[var(--ok-t)] px-3 py-2 text-[var(--ok)]">
                <Check aria-hidden="true" className="size-3.5 shrink-0" />
                <span>
                  {t("chats.formCard.savedAs")}{" "}
                  <strong className="font-semibold">{form.displayNumber}</strong>
                </span>
              </div>
            ) : null}

            {afterNotice ? <div className="flex items-start gap-2 border-t border-[var(--borde)] px-3 py-2 text-[var(--t2)]">
              <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-[var(--t3)]" />
              <span>{afterNotice}</span>
            </div> : null}

            {messageUnavailable ? (
              <div className="flex items-start gap-2 border-t border-[var(--borde)] px-3 py-2 text-[var(--t2)]">
                <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-[var(--t3)]" />
                <span>{t("chats.formCard.messageUnavailable")}</span>
              </div>
            ) : null}
          </>
        ) : form.state === "Saving" || form.state === "Receiving" ? (
          <div role="status" className="flex items-start gap-2 px-3 py-2.5 text-[var(--t2)]">
            <Clock aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-[var(--t3)]" />
            <span>{isReceivingFiles ? receivingLabel : t("chats.formCard.saving")}</span>
          </div>
        ) : form.state === "Unrecognized" ? (
          <div className="flex items-start gap-2 px-3 py-2.5 text-[var(--t2)]">
            <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-[var(--t3)]" />
            <span>{t("chats.formCard.unrecognized")}</span>
          </div>
        ) : (
          <div className={cn("flex gap-2.5 px-3 py-2.5 text-[var(--peligro)]",
            stackFileRejection ? "flex-col items-stretch" : "flex-wrap items-center")}>
            <div className="flex min-w-0 flex-1 items-start gap-2">
              <CircleAlert aria-hidden="true" className="mt-0.5 size-4.5 shrink-0" />
              <span>
                {fileRejection
                  ? fileField
                    ? t(`chats.formCard.${fileRejection}WithField`, { field: fileField })
                    : t(`chats.formCard.${fileRejection}`)
                  : isOptionWithdrawn
                  ? form.errorFieldLabel
                    ? t("chats.formCard.optionWithdrawnWithField", { field: form.errorFieldLabel })
                    : t("chats.formCard.optionWithdrawn")
                  : isLate
                    ? t("chats.formCard.late")
                    : t(isInvalidRows ? "chats.formCard.rowsInvalid" : "chats.formCard.notSaved")}
              </span>
            </div>
            {(isOptionWithdrawn || fileRejection) && onResendForm ? (
              <Button type="button" variant="outline" size="sm" className={stackFileRejection ? "min-h-11" : undefined} onClick={onResendForm}>
                {t("chats.formCard.resend")}
              </Button>
            ) : null}
          </div>
        )}
      </div>

      <span className="px-1 text-[0.71875rem] text-[var(--t3)]">{time}</span>

      {showSheet ? (
        <Dialog open onOpenChange={(open) => { if (!open) setSheetOpen(false); }}>
          <DialogContent aria-describedby={undefined}
            onCloseAutoFocus={(event) => { if (returnToSheet.current) event.preventDefault(); }}
            onOpenAutoFocus={(event) => {
              const trigger = returnToSheet.current && document.getElementById(returnToSheet.current);
              returnToSheet.current = null;
              if (trigger) { event.preventDefault(); trigger.focus(); }
            }}>
            <DialogHeader>
              <DialogTitle>{headerTitle}</DialogTitle>
              {sheetSubtitle ? (
                <span className="text-[0.8125rem] text-[var(--t2)]">{sheetSubtitle}</span>
              ) : null}
            </DialogHeader>
            <DialogBody>
              <DetailGrid phone wholeLabels items={[...buildValueGridItems(values, format, labelFactory), ...fileItems(true)]} />
            </DialogBody>
          </DialogContent>
        </Dialog>
      ) : null}
      <PhotoViewer photos={preview?.photos ?? []} selectedId={preview?.id ?? null} returnFocusTo={preview?.trigger} title={preview?.title}
        onSelect={(id) => setFilePreview((current) => current && { ...current, id })} onClose={() => setFilePreview(undefined)} />
    </div>
  );
}
