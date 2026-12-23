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

/** El enlace abre el hilo. Las acciones son hermanas del enlace para no abrirlo ni marcarlo leído. */
export function ConversationItem({ to, actions, avatar, title, time, preview, lastForm, assignment, assignmentTone, badge, unread, unreadLabel, selected, phone }: {
  to: string;
  actions?: ReactNode;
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

  return <li className={cn("flex items-center border-b border-[var(--borde)] last:border-b-0", selected && "bg-[var(--marca-t)]")}>
    <Link to={to} aria-current={selected ? "page" : undefined}
      className={cn("flex min-h-16 min-w-0 flex-1 items-center gap-2 px-2.5 py-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--foco)]",
        selected ? "bg-[var(--marca-t)] shadow-[inset_3px_0_0_var(--marca)]" : "hover:bg-[var(--s2)]")}>
      {avatar}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-center gap-1">
          <span className={cn("min-w-0 text-[var(--t1)] wrap-anywhere", phone && "text-[0.875rem]", unread ? "font-semibold" : "font-medium")}>{title}</span>
          {unread ? <span role="img" aria-label={unreadLabel} className="size-2 shrink-0 rounded-full bg-[var(--marca)]" /> : null}
        </span>
        {resolvedPreview ? <span className="flex min-w-0 items-center gap-1 text-[0.8125rem]">
          {unconfirmedForm ? <StatusDot tone="warning" label={t("chats.thread.uncertain")} className="shrink-0 text-[inherit]" /> : null}
          <span data-slot="chat-preview" className={cn("truncate", unread ? "font-semibold text-[var(--t1)]" : "text-[var(--t3)]")}>{resolvedPreview}</span>
        </span> : null}
        {badge}
      </span>
      <span className="flex max-w-[40%] flex-col items-end gap-0.5 text-right text-[0.75rem] @min-[24rem]:max-w-[48%] @min-[24rem]:flex-row @min-[24rem]:items-center @min-[24rem]:gap-2">
        {assignment ? <span className={cn("wrap-anywhere", assignmentTone === "untaken" ? "text-[var(--alerta)]" : "text-[var(--t2)]")}>{assignment}</span> : null}
        {time ? <span className={cn("w-min", unread ? "font-semibold text-[var(--marca-tx)]" : "text-[var(--t3)]")}>{time}</span> : null}
      </span>
    </Link>
    {actions}
  </li>;
}
