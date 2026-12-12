import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { cn } from "@/shared/lib/utils";
import { StatusDot } from "@/shared/ui/StatusDot";
import type { WhatsAppConversationLastFormResponse } from "../../api/types";

function formatLastFormPreview(
  lastForm: WhatsAppConversationLastFormResponse,
  t: ReturnType<typeof useTranslation<"whatsapp">>["t"],
): string {
  switch (lastForm.state) {
    case "Sent":
    case "Unconfirmed":
      return lastForm.formName
        ? t("chats.lastForm.sent", { name: lastForm.formName })
        : t("chats.lastForm.sentUnnamed");
    case "SendFailed":
      return t("chats.lastForm.sendFailed");
    case "Saving":
      return t("chats.lastForm.saving");
    case "Saved":
      return lastForm.formName
        ? t("chats.lastForm.saved", { name: lastForm.formName })
        : t("chats.lastForm.savedUnnamed");
    case "NotSaved":
      return t("chats.lastForm.notSaved");
    case "Unrecognized":
      return t("chats.lastForm.unrecognized");
  }
}

/// Una conversación de la bandeja (WA-Chats y M-WA-Chats, .w-conv): el círculo, el nombre con la hora, el último mensaje
/// con el punto de «Sin leer» y, debajo, el equipo y quién lo atiende. La abierta va sobre verde claro; una sin leer,
/// en negrita con la hora en verde. Toda la fila lleva a la conversación. Sirve también para «Mensajes» de la persona.
export function ConversationItem({ to, avatar, title, time, preview, lastForm, assignment, assignmentTone, badge, unread, unreadLabel, selected, phone }: {
  to: string;
  avatar: ReactNode;
  title: ReactNode;
  time: ReactNode;
  preview?: ReactNode;
  /** El último formulario cuando `lastMessagePreview` es `null` (E14, 240 y 285: «Sin confirmar» se conserva aunque se revise). */
  lastForm?: WhatsAppConversationLastFormResponse | null;
  assignment?: ReactNode;
  /** «Sin tomar» va en ámbar (.l3.sin). */
  assignmentTone?: "untaken";
  badge?: ReactNode;
  unread?: boolean;
  unreadLabel?: string;
  selected?: boolean;
  phone: boolean;
}) {
  const { t } = useTranslation("whatsapp");
  const resolvedPreview = preview ?? (lastForm ? formatLastFormPreview(lastForm, t) : null);
  const unconfirmedForm = preview == null && lastForm?.state === "Unconfirmed";

  return <li className="border-b border-[var(--borde)]">
    <Link to={to} aria-current={selected ? "page" : undefined}
      className={cn("flex items-start gap-3 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--foco)]",
        phone ? "px-4 py-3" : "px-3.5 py-3 hover:bg-[var(--s2)]", selected ? "bg-[var(--marca-t)] shadow-[inset_3px_0_0_var(--marca)] hover:bg-[var(--marca-t)]" : null)}>
      {avatar}
      <span className={cn("flex min-w-0 flex-1 flex-col gap-0.5", phone ? "leading-[normal]" : null)}>
        <span className="flex justify-between gap-2">
          <span className={cn("min-w-0 [overflow-wrap:anywhere]", phone ? "text-[0.96875rem]" : null, unread ? "font-semibold text-[var(--t1)]" : "font-medium text-[var(--t1)]")}>{title}</span>
          <span className={cn("shrink-0 text-[0.75rem]", unread ? "font-semibold text-[var(--marca-tx)]" : "text-[var(--t3)]")}>{time}</span>
        </span>
        {resolvedPreview ? <span className={cn("flex justify-between gap-2", phone ? "text-[0.875rem]" : "text-[0.78125rem]")}>
          <span className="flex min-w-0 items-center gap-1.5">
            {unconfirmedForm ? <StatusDot tone="warning" label={t("chats.thread.uncertain")} className="shrink-0 text-[inherit]" /> : null}
            {/* La vista previa del último mensaje va en un renglón y se corta con «…», como en WhatsApp: es la única excepción
                al texto entero (188); el mensaje completo se ve al abrir el chat. */}
            <span data-slot="chat-preview" className={cn("truncate", unread ? "font-semibold text-[var(--t1)]" : "text-[var(--t3)]")}>{resolvedPreview}</span>
          </span>
          {unread ? <span role="img" aria-label={unreadLabel} className="mt-1.25 size-2 shrink-0 rounded-full bg-[var(--marca)]" /> : null}
        </span> : null}
        {assignment ? <span className={cn("[overflow-wrap:anywhere]", phone ? "text-[0.78125rem]" : "text-[0.75rem]", assignmentTone === "untaken" ? "text-[var(--alerta)]" : "text-[var(--t3)]")}>{assignment}</span> : null}
        {badge}
      </span>
    </Link>
  </li>;
}
