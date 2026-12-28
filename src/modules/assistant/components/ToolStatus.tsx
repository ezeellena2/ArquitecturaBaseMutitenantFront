import { useTranslation } from "react-i18next";
import type { AssistantTurnState } from "../runtime/assistantTurnState";
import { CheckIcon } from "@/shared/ui/icons";
import { Spinner } from "@/shared/ui/Spinner";

const safeToolKey = /^[a-z0-9_]+$/i;

/// Muestra el progreso de las herramientas del turno usando el texto en el idioma de la persona que envía el servidor
/// (`label`), con respaldo en las traducciones existentes cuando una copia anterior todavía no lo incluye.
export function ToolStatus({ turn, pending }: { turn: AssistantTurnState | null; pending: boolean }) {
  const { t, i18n } = useTranslation("assistant");
  const initialStatus = turn?.phase === "consulting" && turn.documentExample ? "status.readingDocument"
    : turn?.phase === "writing" ? "status.writing" : "status.consulting";
  const tools = turn?.tools ?? [];
  const rows: { key: string; state: "running" | "complete" | "failed"; label: string }[] = [];
  for (let index = 0; index < tools.length; index++) {
    const tool = tools[index];
    const next = tools[index + 1];
    if (tool.labelKey === "Tool.org_companies" && next?.labelKey === "Tool.org_users" && tool.state === "complete" && next.state === "complete") {
      rows.push({ key: tool.toolKey, state: "complete", label: t("tools.companiesAndUsers") });
      index++;
      continue;
    }
    const validState = tool.state === "running" || tool.state === "complete" || tool.state === "failed";
    const state = tool.state === "complete" || tool.state === "failed" ? tool.state : "running";
    const serverLabel = tool.label?.trim();
    const rawKey = tool.labelKey.startsWith("Tool.") ? tool.labelKey.slice(5) : "";
    const translationKey = safeToolKey.test(rawKey) ? `tools.labels.${rawKey}.${state}` : null;
    const translated = validState && translationKey && i18n.exists(translationKey, { ns: "assistant" })
      ? t(translationKey)
      : null;
    const label = state === "running" && serverLabel
      ? serverLabel
      : translated ?? t(`tools.${state}`);
    rows.push({ key: tool.toolKey, state, label });
  }
  const spinner = <Spinner decorative className="inline-flex shrink-0 [&>span]:size-3 [&>span]:border-[var(--borde2)] [&>span]:border-t-[var(--marca)]" />;
  return <div className="flex flex-col gap-1 text-[0.8125rem] text-[var(--t2)] empty:hidden">
    {rows.map((row) => <p key={row.key} role="status" className="inline-flex items-center gap-2">
      {row.state === "complete" ? <CheckIcon className="size-3.5 text-[var(--ok)]" /> : row.state === "running" ? spinner : null}
      {row.label}
    </p>)}
    {pending && rows.length === 0 ? <p role="status" className="inline-flex items-center gap-2">{spinner}{turn?.queue?.waiting
      ? t("status.queued", { count: turn.queue.ahead }) : t(initialStatus)}</p> : null}
  </div>;
}
