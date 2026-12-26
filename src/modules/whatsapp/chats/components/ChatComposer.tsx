import { Check, Clock, FileText, Paperclip, Send, StickyNote } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { validationConstraints } from "@/shared/api/generated/validation";
import { useUnsavedWork } from "@/shared/hooks/useUnsavedWork";
import { keepToastsAbove } from "@/shared/lib/toastClearance";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { IconButton } from "@/shared/ui/IconButton";
import { InfoButton } from "@/shared/ui/InfoButton";
import { Textarea } from "@/shared/ui/textarea";
import type { WhatsAppConversationResponse } from "../../api/types";
import type { ComposerState } from "../lib/conversation";
import { chatAttachmentAccept } from "../lib/chatAttachments";

export type ComposerNotice = "window" | "readOnly" | "reconnectRequired" | "payment" | "paymentTemplate";

const maxLength = validationConstraints.SendWhatsAppMessageHttpRequest.text.maxLength;
const textSchema = z.string().trim().min(1).max(maxLength);

/// La barra de abajo del chat (WA-Chats .w-escr y M-WA-Conversacion .ap-escr). Según el estado: el campo con «Enviar»;
/// «Lo atiende …» si es de otra persona; «Pasaron 24 horas» con su ⓘ y «Elegir plantilla»; «Sin medio de pago» o
/// «Número desconectado» con su ⓘ. El botón de la nota interna (salvo con el número desconectado) cambia el campo a una
/// nota para el equipo, que nunca le llega al contacto.
export interface SendFormComposerAction {
  readonly onOpen: (trigger: HTMLButtonElement | null) => void;
  readonly disabledReason?: string;
}

export function ChatComposer({ state, phone, sendPending, notePending, sendFormAction, attachmentDisabledReason, assistantDraft, onAttach, onSend, onNote, onChooseTemplate, onExplain }: {
  state: ComposerState;
  phone: boolean;
  sendPending: boolean;
  notePending: boolean;
  sendFormAction?: SendFormComposerAction;
  attachmentDisabledReason?: string;
  assistantDraft?: WhatsAppConversationResponse["assistantDraft"];
  onAttach: (file: File, trigger: HTMLButtonElement | null) => void;
  onSend: (text: string, done: () => void) => void;
  onNote: (text: string, done: () => void) => void;
  onChooseTemplate: () => void;
  onExplain: (notice: ComposerNotice) => void;
}) {
  const { t } = useTranslation("whatsapp");
  const [noteMode, setNoteMode] = useState(false);
  // Borradores controlados y separados para mensaje y nota: si otra persona toma el chat o se cierra la ventana
  // transitoriamente, desmontar el textarea (o escribir una nota interna) no borra ni mezcla el borrador del mensaje (KAN-93).
  const [messageDraft, setMessageDraft] = useState("");
  const [adoptedDraft, setAdoptedDraft] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState("");
  useUnsavedWork(Boolean(messageDraft.trim() || noteDraft.trim()));
  const noteDraftRef = useRef("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const clipTrigger = useRef<HTMLButtonElement>(null);
  const attachLabel = t("chats.attachments.choose");
  const attachButton = <>
    <IconButton ref={clipTrigger} label={attachLabel} variant={phone ? "icon" : "outline"}
      className={phone ? "size-11 shrink-0 rounded-full" : "size-10 shrink-0 rounded-[0.625rem]"}
      disabledReason={attachmentDisabledReason} onClick={() => fileInput.current?.click()}>
      <Paperclip aria-hidden="true" />
    </IconButton>
    {!attachmentDisabledReason ? <input ref={fileInput} hidden type="file" accept={chatAttachmentAccept} aria-label={attachLabel}
      onChange={(event) => {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = "";
        if (file) onAttach(file, clipTrigger.current);
      }} /> : null}
  </>;
  const sendFormButton = !phone && sendFormAction ? (
    <Button
      type="button"
      variant="outline"
      disabledReason={sendFormAction.disabledReason}
      onClick={(event) => sendFormAction.onOpen(event.currentTarget)}
    >
      <FileText aria-hidden="true" className="size-4" />
      {t("chats.sendForm.button")}
    </Button>
  ) : null;
  // En la compu, los botones que no entran al lado del campo bajan a la derecha antes de dejarlo sin lugar para escribir: a 768
  // con el menú abierto la caja mide 358. En el teléfono, «Enviar formulario» va en el ⋮ y todo entra en un renglón.
  const bar = (children: ReactNode) => <div ref={keepToastsAbove} data-slot="chat-composer" className={cn("flex shrink-0 items-center gap-2 border-t border-[var(--borde)] bg-[var(--superficie)]",
    phone ? "sticky bottom-0 z-10 px-2.5 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))]" : "flex-wrap justify-end px-4 py-3")}>{children}</div>;
  const fill = phone ? "flex-1" : "flex-[1_1_9rem]";

  if (state.kind === "readOnly") return bar(<><span className={cn("flex items-center gap-2 text-[0.8125rem] text-[var(--t2)] max-md:text-[0.875rem]", fill)}>
    <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-[var(--punto-apagado)]" />{t("chats.composer.readOnly")}
    <InfoButton tone="inherit" label={t("chats.composer.whatItMeans")} onClick={() => onExplain("readOnly")} />
  </span>{attachButton}{sendFormButton}</>);

  const noteButton = <button type="button" aria-pressed={noteMode} aria-label={t("chats.composer.note")} title={t("chats.composer.note")} onClick={() => setNoteMode((value) => !value)}
    className={cn("inline-flex shrink-0 items-center justify-center focus-visible:outline-2 focus-visible:outline-[var(--foco)]",
      phone ? "size-11 rounded-full" : "size-10 rounded-[0.625rem] border",
      noteMode ? "border-[color-mix(in_oklch,var(--punto-alerta)_60%,transparent)] bg-[var(--alerta-t)] text-[var(--alerta-tx)]" : "border-[var(--borde2)] bg-[var(--superficie)] text-[var(--t2)]")}>
    <StickyNote aria-hidden="true" className={phone ? "size-5.5" : "size-4.5"} />
  </button>;

  if (!noteMode && state.kind !== "open") {
    if (state.kind === "takenByOther") return bar(<>{noteButton}<span className={cn("text-[0.8125rem] text-[var(--t2)] max-md:text-[0.875rem]", fill)}>{t("chats.composer.takenBy", { name: state.name })}</span>{attachButton}{sendFormButton}</>);
    if (state.kind === "reconnectRequired" || state.kind === "paymentRequired") {
      const textKey = state.kind === "reconnectRequired" ? "chats.composer.reconnectRequired" : "chats.composer.paymentMissing";
      const notice: ComposerNotice = state.kind === "reconnectRequired" ? "reconnectRequired" : state.reason === "template" ? "paymentTemplate" : "payment";
      return bar(<>{noteButton}<span className={cn("flex items-center gap-2 text-[0.8125rem] text-[var(--peligro-tx)] max-md:text-[0.875rem]", fill)}>
        <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-[var(--peligro)]" />{t(textKey)}
        <InfoButton label={t("chats.composer.whatItMeans")} onClick={() => onExplain(notice)} />
      </span>{attachButton}{sendFormButton}</>);
    }
    return bar(<>{noteButton}{attachButton}<span className={cn("flex min-w-0 items-center text-[var(--alerta-tx)]", fill,
      phone ? "flex-wrap gap-x-1 gap-y-0.5 text-[0.875rem] font-medium" : "gap-2 text-[0.8125rem]")}>
      <Clock aria-hidden="true" className="size-4 shrink-0" /><span>{t("chats.composer.windowClosed")}</span>
      <InfoButton tone="warning" label={t("chats.composer.whatItMeans")} onClick={() => onExplain("window")} />
    </span>
    <div className="flex gap-2">
      {sendFormButton}
      <Button type="button" onClick={onChooseTemplate} className={phone ? "h-11 rounded-full px-3 text-[0.90625rem]" : undefined}>{t("chats.composer.chooseTemplate")}</Button>
    </div></>);
  }

  const draft = noteMode ? noteDraft : messageDraft;
  const setDraft = (value: string) => {
    if (noteMode) {
      noteDraftRef.current = value;
      setNoteDraft(value);
    } else setMessageDraft(value);
  };
  const pending = noteMode ? notePending : sendPending;
  function submit() {
    const isNote = noteMode;
    const sent = draft;
    const parsed = textSchema.safeParse(sent);
    if (!parsed.success) {
      textareaRef.current?.focus();
      return;
    }
    // Se limpia solo si el campo sigue con lo que se mandó: lo que se escribió mientras salía no se pierde.
    const done = () => {
      if (isNote) {
        if (noteDraftRef.current === sent) {
          noteDraftRef.current = "";
          setNoteDraft("");
          setNoteMode(false);
        }
      } else {
        setMessageDraft((current) => (current === sent ? "" : current));
      }
    };
    if (isNote) onNote(parsed.data, done); else onSend(parsed.data, done);
  }
  const label = noteMode ? t("chats.composer.saveNote") : t("chats.composer.send");
  const pendingLabel = noteMode ? t("chats.composer.savingNote") : t("chats.composer.sending");
  const placeholder = noteMode ? t(phone ? "chats.composer.notePlaceholderPhone" : "chats.composer.notePlaceholder")
    : t(phone ? "chats.composer.messagePlaceholderPhone" : "chats.composer.messagePlaceholder");

  // El campo no baja de lo que ocupa su ayuda. Mientras sale el mensaje cede lo que crece «Enviando…», así nada cambia de renglón.
  const room = phone ? "flex-1" : noteMode ? "flex-[1_1_15rem]" : pending ? "flex-[1_1_7rem]" : "flex-[1_1_10rem]";

  const suggested = !noteMode && state.kind === "open" && assistantDraft?.sourceMessageId !== adoptedDraft
    ? assistantDraft : null;
  const draftCard = suggested ? <div className="mx-3 my-2 flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-md border border-[var(--borde)] bg-[var(--superficie)] px-3 py-2.5">
    <div className="grid min-w-0 flex-1 gap-1 text-sm">
      <strong>{t("chats.assistantAction.draft")}</strong>
      <p className="whitespace-pre-wrap [overflow-wrap:anywhere] text-[var(--t2)]">{suggested.text}</p>
    </div>
    <Button type="button" size="sm" disabledReason={messageDraft ? t("chats.assistantAction.draftInUse") : undefined}
      onClick={() => {
        setMessageDraft(suggested.text);
        setAdoptedDraft(suggested.sourceMessageId);
        textareaRef.current?.focus();
      }}>{t("chats.assistantAction.useDraft")}</Button>
  </div> : null;
  return <form onSubmit={(event) => { event.preventDefault(); submit(); }} className="contents">{draftCard}{bar(<>
    {noteButton}
    {!noteMode ? attachButton : null}
    <Textarea ref={textareaRef} name={noteMode ? "note" : "message"} value={draft} onChange={(event) => setDraft(event.target.value)}
      rows={1} maxLength={maxLength} aria-label={noteMode ? t("chats.composer.note") : t("chats.composer.message")} placeholder={placeholder}
      onKeyDown={(event) => {
        // Como en WhatsApp: Enter manda y Mayúsculas + Enter baja de renglón.
        if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); submit(); }
      }}
      className={cn("max-h-32 min-h-10 py-2.5 leading-[1.3]", room,
        phone ? "max-md:min-h-11 max-md:rounded-[1.375rem] max-md:px-4 max-md:py-2.75 max-md:text-[0.9375rem]" : "h-10",
        noteMode ? "border-[color-mix(in_oklch,var(--punto-alerta)_60%,transparent)] bg-[var(--alerta-t)]" : null)} />
    {phone
      ? <Button type="submit" size="icon" aria-label={label} title={label} pending={pending} pendingLabel={<span className="sr-only">{pendingLabel}</span>}
        className={cn("size-11 rounded-full", noteMode ? "bg-[var(--punto-alerta)] bg-none" : null)}>
        {noteMode ? <Check aria-hidden="true" className="size-5" /> : <Send aria-hidden="true" className="size-5" />}
      </Button>
      // Juntos: si no entran bajan los dos, y no queda «Enviar» solo en el renglón de abajo.
      : <div className="flex gap-2">
        {!noteMode ? sendFormButton : null}
        <Button type="submit" pending={pending} pendingLabel={pendingLabel}>{label}</Button>
      </div>}
  </>)}</form>;
}
