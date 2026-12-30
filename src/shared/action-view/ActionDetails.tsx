import { Check } from "lucide-react";
import type { Proposal, ViewMessages } from "./view";
import { useFormat } from "@/shared/format/useFormat";
import { displayCell } from "./displayCell";

/** El antes llega como texto autorizado. Si no hay etiqueta visible, nunca se compara contra una clave interna. */
export function ActionDetails({ proposal, messages, destructive }: { proposal: Proposal; messages: ViewMessages; destructive?: boolean }) {
  const format = useFormat();
  const changes = proposal.values.map((entry, index) => {
    const field = proposal.fields.find((item) => item.name === entry.field);
    if (!field || entry.before == null || entry.doubt) return null;
    const now = field.type === "items" || field.type === "choices" ? entry.label
      : displayCell(format, field, entry.value, entry.label ?? undefined);
    if (now == null || now === entry.before) return null;
    return <div key={index}>
      <p className="text-[0.8125rem] text-[var(--t2)]">{entry.fieldName || field.fieldName}</p>
      <dl className="mt-1 grid grid-cols-2 gap-2">
        <div><dt className="font-semibold">{messages.before}</dt><dd>{entry.before}</dd></div>
        <div className="border-l border-[var(--borde)] pl-2"><dt className="font-semibold">{messages.after}</dt><dd>{now}</dd></div>
      </dl>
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
          {!destructive && <Check aria-hidden="true" size={16} className="mt-0.5 shrink-0 text-[var(--marca-tx)]" />}{detail}
        </li>)}
      </ul>
    </div>}
  </>;
}
