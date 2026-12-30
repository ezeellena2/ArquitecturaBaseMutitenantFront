import { Check } from "lucide-react";
import type { ActionViewProps, Proposal } from "./view";
import { useFormat } from "@/shared/format/useFormat";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { isObject } from "./fields";
import { displayBefore, displayCell } from "./displayCell";

/** El antes llega como texto autorizado. Si no hay etiqueta visible, nunca se compara contra una clave interna. */
export function ActionDetails({ proposal, messages, kind, destructive, controls }:
  Pick<ActionViewProps, "messages" | "kind" | "destructive" | "controls"> & { proposal: Proposal }) {
  const format = useFormat();
  const changes = kind === "create" ? [] : proposal.values.map((entry, index) => {
    const field = proposal.fields.find((item) => item.name === entry.field);
    if (!field || entry.doubt) return null;
    const name = entry.fieldName || field.fieldName;
    if (field.type === "items" || field.type === "choices") {
      const op = isObject(entry.value) && entry.value.op;
      if (op !== "add" && op !== "remove" && !(op === "change" && field.type === "items")) return null;
      return <DetailGrid key={index} layout="summary" aria-label={name} items={[
        { key: op, label: messages.operations[op], value: entry.label || name },
      ]} />;
    }
    if (entry.before == null) return null;
    const taxType = controls?.[field.name]?.taxType;
    const now = displayCell(format, field, entry.value, entry.label ?? undefined, taxType);
    if (!now?.text) return null;
    const before = displayBefore(format, field, entry.before, taxType);
    if (!before?.text || now.text === before.text) return null;
    return <div key={index}>
      <p className="text-[0.8125rem] text-[var(--t2)]">{name}</p>
      <DetailGrid layout="stacked" className="mt-1" items={[
        { key: "before", label: messages.before, value: before.node, compact: true },
        { key: "after", label: messages.after, value: now.node, compact: true },
      ]} />
    </div>;
  });
  return <>
    {changes.some(Boolean) && <div className="grid min-w-0 gap-2 rounded-xl bg-[var(--s2)] p-4">
      <h3 className="font-semibold">{messages.changes}</h3>{changes}
    </div>}
    {!!proposal.details?.length && <div className={destructive
      ? "rounded-xl bg-[var(--peligro-t)] p-4 text-[var(--peligro-tx)]"
      : "rounded-xl bg-[var(--s2)] p-4"}>
      {messages.detailsTitle && <h3 className="mb-2 font-semibold">{messages.detailsTitle}</h3>}
      <ul className="grid min-w-0 gap-2">
        {proposal.details.map((detail, index) => <li key={index} className="flex items-start gap-2">
          {!destructive && <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-[var(--marca-tx)]" />}{detail}
        </li>)}
      </ul>
    </div>}
  </>;
}
