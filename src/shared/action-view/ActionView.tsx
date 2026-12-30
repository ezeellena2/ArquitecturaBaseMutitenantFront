import { useId, type ReactNode } from "react";
import { Check, CircleAlert, Info, Link2, LockKeyhole } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { ActionField } from "./ActionField";
import { ActionDetails } from "./ActionDetails";
import { effectiveSelection } from "./fields";
import type { ActionViewProps, Proposal } from "./view";

function Frame({ title, icon, subtitle, review, busy, children, footer }: {
  title: string; icon: ReactNode; subtitle?: string; review?: string; busy?: boolean; children: ReactNode; footer?: ReactNode;
}) {
  const id = useId();
  return <div className="@container min-w-0 text-sm text-[var(--t1)] [color-scheme:light] [overflow-wrap:anywhere]">
    <section aria-labelledby={id} aria-busy={busy}
      className="rounded-2xl border border-[var(--borde)] bg-[var(--superficie)]">
      <header className="flex flex-wrap items-center gap-3 border-b border-[var(--borde)] p-4 @min-[33.1875rem]:px-[1.375rem]">
        <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--marca-t)] font-semibold text-[var(--marca-tx)]">{icon}</span>
        <div className="min-w-0 flex-1">
          <h2 id={id} className="text-base leading-tight font-semibold tracking-tight @min-[33.1875rem]:text-lg">{title}</h2>
          {subtitle && <p className="text-[0.8125rem] text-[var(--t2)]">{subtitle}</p>}
        </div>
        {review && <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--alerta-t)] px-2 py-1 text-xs font-semibold text-[var(--alerta-tx)]">
          <CircleAlert className="size-4" aria-hidden="true" />{review}
        </span>}
      </header>
      <div className="grid min-w-0 gap-4 p-4 @min-[33.1875rem]:px-[1.375rem] @min-[33.1875rem]:py-5">{children}</div>
      {footer && <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--borde)] p-4 @min-[33.1875rem]:px-[1.375rem]">
        {footer}
      </footer>}
    </section>
  </div>;
}

function Fields({ proposal, model, messages, controls, onEdit }: ActionViewProps & { proposal: Proposal }) {
  const issues = model.state === "review" ? model.issues : [];
  function resolved(name: string) {
    const field = proposal.fields.find((item) => item.name === name);
    const values = proposal.values.filter((entry) => entry.field === name);
    if (!field || issues.some((issue) => issue.field === name) || values.some((entry) => entry.doubt)) return false;
    if (field.type === "record" || field.type === "choice" || field.type === "choices")
      return !!effectiveSelection(field, values, controls?.[name])?.ids.size;
    return values.some((entry) => entry.value != null && entry.value !== "");
  }
  return <div className="grid min-w-0 grid-cols-1 gap-4 @min-[33.1875rem]:grid-cols-2">
    {proposal.fields.map((field) => {
      const parent = field.dependsOn;
      const paired = parent || proposal.fields.some((other) => other.dependsOn === field.name);
      const missingParent = !!parent && !resolved(parent);
      const disabled = model.state === "sending" || missingParent;
      const control = controls?.[field.name];
      // K1 trae mensajes de revisión ya localizados por el adaptador, no excepciones HTTP.
      const fieldIssues = issues.filter((issue) => issue.field === field.name);
      const values = proposal.values.filter((entry) => entry.field === field.name);
      return <div key={field.name} className={paired ? "min-w-0" : "col-span-full min-w-0"}>
        <ActionField {...control} field={field} values={values} messages={messages}
          noneLabel={missingParent && field.type === "choices" ? undefined : control?.noneLabel}
          error={fieldIssues.map((issue) => issue.message).join(" ") || undefined} disabled={disabled} onChange={(value) => {
            if (disabled) return;
            const clear = proposal.fields.filter((other) => other.dependsOn === field.name).map((other) => other.name);
            onEdit({ field: field.name, value, clear });
          }} />
      </div>;
    })}
  </div>;
}

/** Tarjeta controlada por el canal. Incluso en Preparada solo permite revisar y abrir la aplicación hasta completar K0b. */
export function ActionView(props: ActionViewProps) {
  const { model, messages: m, onIntent } = props;
  const open = <Button type="button" variant="outline" onClick={() => onIntent("open")}>{m.open}</Button>;
  if (model.viewVersion !== 1 || model.state === "blocked") {
    const reason = model.viewVersion === 1 && model.state === "blocked" ? model.reason : "unsupported";
    const deniedBeforeSend = reason === "clientDenied" || reason === "secondPrompt";
    const allowOpen = deniedBeforeSend || reason === "unsupported";
    return <Frame title={m.unavailable} icon={<LockKeyhole />} footer={allowOpen && open}>
      <div role="status"><p>{m.reasons[reason]}</p>{deniedBeforeSend && <p>{m.noChanges}</p>}</div>
    </Frame>;
  }
  if (model.state === "done") return <Frame title={m.done} icon={<Check />}><p role="status">{model.summary}</p></Frame>;
  if (model.state === "unconfirmed") return <Frame title={m.unconfirmed} icon={<Info />}>
    <p role="status">{m.check}</p>{model.currentSummary && <p>{model.currentSummary}</p>}
  </Frame>;
  const { proposal } = model;
  const { target } = proposal;
  const detailTitle = m.targetTitle && m.targetDetailTitle;
  const busy = model.state === "sending";
  const issues = model.state === "review" ? model.issues : [];
  const waiting = issues.some((issue) => issue.retryAfterSeconds != null && issue.retryAfterSeconds > 0);
  const global = issues.filter((issue) => !proposal.fields.some((field) => field.name === issue.field));
  const connection = proposal.connectionName;
  const initials = connection?.trim().split(/\s+/).slice(0, 2).map((word) => word[0]).join("");
  const footer = <>
    {connection && <span className="flex min-w-0 items-center gap-2 text-xs text-[var(--t2)]">
      <Link2 className="size-3.5" aria-hidden="true" />{connection}
    </span>}
    <div className="ml-auto flex w-full min-w-0 flex-col gap-2 @min-[33.1875rem]:w-auto @min-[33.1875rem]:flex-row @min-[33.1875rem]:flex-wrap @min-[33.1875rem]:justify-end">
      {!busy && open}
      <Button type="button" variant="outline" disabled={busy} onClick={() => onIntent("cancel")}>{m.cancel}</Button>
      <Button type="button" variant={props.destructive ? "destructive" : "default"} disabled pending={busy} pendingLabel={m.pending}>{proposal.button}</Button>
    </div>
  </>;
  return <Frame title={proposal.title} icon={initials || <Info />} subtitle={connection}
    review={model.state === "review" ? m.review : undefined} busy={busy} footer={footer}>
    {global.length > 0 && <div className="grid justify-items-start gap-2 rounded-xl bg-[var(--alerta-t)] p-3 text-[var(--alerta-tx)]">
      {global.map((issue, index) => <p key={index} role="alert">{issue.message}</p>)}
      {!waiting && <Button type="button" variant="outline" onClick={() => onIntent("review")}>{m.refresh}</Button>}
    </div>}
    {issues.map((issue, index) => issue.retryAfterSeconds != null && issue.retryAfterSeconds > 0
      ? <p key={index} role="status">{m.remaining(issue.retryAfterSeconds)}</p> : null)}
    {target && <div className="grid min-w-0 gap-2.5">
      {m.targetTitle ? <DetailGrid layout="stacked"
        className="[&>div]:grid [&>div]:gap-y-px @min-[33.1875rem]:[&>div]:grid-cols-[36%_1fr] [&>div]:gap-x-2.5 [&_dd]:font-medium [&_dd]:whitespace-pre-line"
        items={[
          { key: "target", label: m.targetTitle, value: target.label },
          ...(target.detail && detailTitle ? [{ key: "detail", label: detailTitle, value: target.detail }] : []),
        ]} /> : <strong>{target.label}</strong>}
      {target.detail && !detailTitle && <p className="whitespace-pre-line">{target.detail}</p>}
    </div>}
    {proposal.fields.length > 0 && <Fields key={proposal.id + "@" + proposal.version} {...props} proposal={proposal} />}
    <ActionDetails proposal={proposal} messages={m} kind={props.kind} destructive={props.destructive} controls={props.controls} />
    {proposal.effect && <p className="flex gap-2 text-[0.8125rem] text-[var(--t2)]"><Info aria-hidden="true" className="size-4 shrink-0" />{proposal.effect}</p>}
  </Frame>;
}
