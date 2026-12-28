/** Un ejemplo, su alcance y las condiciones de cada canal que el servidor declaró para ese acceso. */
import { Info, Monitor, Plug } from "lucide-react";
import { useTranslation } from "react-i18next";
import { foldText } from "@/shared/lib/text";
import { cn } from "@/shared/lib/utils";
import type { AssistantCapabilityChannel, AssistantCapabilityItem } from "../api/types";

function Match({ value, term }: { value: string; term: string }) {
  const index = term ? foldText(value).indexOf(term) : -1;
  if (index < 0) return value;
  return <>{value.slice(0, index)}<mark className="bg-[var(--marca-t)] text-[var(--marca-tx)]">{value.slice(index, index + term.length)}</mark>{value.slice(index + term.length)}</>;
}

const tag = "inline-flex min-h-6 max-w-full items-center gap-1 rounded-md px-2 py-1 text-xs font-medium";

function Channel({ channel, action }: { channel: AssistantCapabilityChannel; action: boolean }) {
  const { t } = useTranslation("assistant");
  const mcp = channel.channel === "mcp";
  if (!mcp && channel.channel !== "assistant") return null;
  const name = mcp ? t("capabilities.mcp") : t("capabilities.app");
  if (!channel.on) return <span className={cn(tag, "bg-[var(--s2)] text-[var(--t2)]")}>
    <Info className="size-3.5 shrink-0" aria-hidden="true" />
    {t("capabilities.off", { name, reason: channel.reason || t("capabilities.unavailable") })}
  </span>;
  const Icon = mcp ? Plug : Monitor;
  return <span className={cn(tag, "border border-[var(--borde)] text-[var(--t2)]")}>
    <Icon className="size-3.5 shrink-0" aria-hidden="true" />{mcp && action ? t("capabilities.direct") : name}
  </span>;
}

export function AssistantCapabilityRow({ item, term, expanded, onChoose }: {
  item: AssistantCapabilityItem;
  term: string;
  expanded: boolean;
  onChoose?: (example: string) => void;
}) {
  const { t } = useTranslation("assistant");
  const kind = item.kind === "action" ? (item.confirmIn === "screen" ? "screen" : "button")
    : item.kind === "explain" || item.kind === "report" ? item.kind : "read";
  const content = <>
    <span className="flex min-w-0 flex-1 flex-col gap-1">
      <span className="text-sm font-semibold text-[var(--t1)]"><Match value={item.example} term={term} /></span>
      <span className="text-[0.8125rem] text-[var(--t2)]">
        <Match value={item.description} term={term} />
        {expanded && item.permission ? <span>{t("capabilities.permission", { permission: item.permission })}</span> : null}
      </span>
    </span>
    <span className="flex min-w-0 flex-wrap gap-1.5 md:max-w-1/2 md:justify-end">
      <span className={cn(tag, "bg-[var(--marca-t)] text-[var(--marca-tx)]")}>{t(`capabilities.kind.${kind}`)}</span>
      {item.channels.map((channel) => <Channel key={channel.channel} channel={channel} action={item.kind === "action"} />)}
    </span>
  </>;
  const row = "flex w-full min-w-0 flex-col gap-2 px-4 py-3 text-left [overflow-wrap:anywhere] md:flex-row md:items-center md:justify-between";
  return onChoose && item.channels.some((channel) => channel.channel === "assistant" && channel.on)
    ? <button className={cn(row, "hover:bg-[var(--s2)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--foco)]")}
        type="button" onClick={() => onChoose(item.example)}>{content}</button>
    : <div className={row}>{content}</div>;
}
