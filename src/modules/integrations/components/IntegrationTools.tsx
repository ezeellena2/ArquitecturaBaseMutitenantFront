import { ChevronDown } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import { useResourceOptions } from "@/shared/hooks/useResourceOptions";
import { Banner } from "@/shared/ui/Banner";
import { FormField } from "@/shared/ui/FormField";
import { Input } from "@/shared/ui/input";
import { Picker } from "@/shared/ui/Picker";
import { Section } from "@/shared/ui/Section";
import { integrationOptions, type IntegrationCredentialRow } from "../api/credentials";
import type { IntegrationTool } from "../api/types";

const option = (row: IntegrationCredentialRow) => ({ value: row.id, label: row.name, description: row.prefix });
const all = "all";

/** Compara las herramientas instaladas con las que permite una credencial y advierte si conviene separar accesos. */
export function IntegrationTools({ tools, credential, onChange }: {
  tools: readonly IntegrationTool[];
  credential?: IntegrationCredentialRow;
  onChange: (id?: string) => void;
}) {
  const { t } = useTranslation("integrations");
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<string>();
  const format = useFormat();
  const options = useResourceOptions(integrationOptions, open);
  const selected = tools.filter((tool) => tool.visible);
  const readsCustomers = credential && selected.some((tool) => tool.readsThirdPartyText);
  const changesData = selected.some((tool) => tool.saves && tool.name !== "submit_feedback_v1");
  const sendsFeedback = selected.some((tool) => tool.saves && tool.name === "submit_feedback_v1");
  const count = format.formatInteger(tools.length);
  const visible = format.formatInteger(selected.length);
  const term = search.trim().toLowerCase();
  const filtered = tools.filter((tool) => [tool.name, tool.title, tool.description, tool.permission, tool.example]
    .some((value) => value?.toLowerCase().includes(term)));
  return <>
    {readsCustomers && (changesData || sendsFeedback) && (
      <Banner tone="warning">{t(changesData ? "connect.mixed" : "connect.feedbackOnly")}</Banner>
    )}
    <Section title={t("connect.tools")} meta={credential ? t("connect.visible", { visible, total: count }) : count}>
      <div className="grid gap-3 p-4 md:grid-cols-2">
        <FormField label={t("connect.search")}>
          <Input type="search" value={search} onChange={(event) => setSearch(event.target.value)} />
        </FormField>
        <FormField label={t("columns.credential")}>
          <Picker value={credential?.id ?? all} onOpenChange={setOpen} remote={options.remote}
            options={options.items.map(option)} selectedOptions={credential ? [option(credential)] : []}
            first={{ value: all, label: t("connect.all") }} onChange={(id) => onChange(id === all ? undefined : id)} />
        </FormField>
      </div>
      {filtered.length === 0 ? <p role="status" className="px-4 pb-4">{t("connect.noMatches")}</p> : null}
      {filtered.map((tool) => <ToolRow key={tool.name} tool={tool} open={expanded === tool.name}
        toggle={() => setExpanded(expanded === tool.name ? undefined : tool.name)} />)}
    </Section>
  </>;
}

function ToolRow({ tool, open, toggle }: { tool: IntegrationTool; open: boolean; toggle: () => void }) {
  const { t } = useTranslation("integrations");
  const id = useId();
  return <div className="border-t border-[var(--borde)] [overflow-wrap:anywhere]">
    <button type="button" className="flex w-full items-center gap-2 p-4 text-left hover:bg-[var(--s2)]"
      aria-expanded={open} aria-controls={id} onClick={toggle}>
      <span className="min-w-0 flex-1">
        <strong>{tool.title}</strong>
        <span className="block text-[var(--t2)]">{tool.name}{tool.permission && t("connect.permission", { permission: tool.permission })}</span>
      </span>
      <span className="flex max-w-[38%] flex-wrap justify-end gap-1 text-xs">
        <span className="rounded-full bg-[var(--s2)] px-2 py-1 font-semibold">{t(tool.saves ? "connect.write" : "connect.read")}</span>
        {tool.visible === false && <span className="rounded-full border border-[var(--borde)] px-2 py-1">{t("connect.hidden")}</span>}
      </span>
      <ChevronDown className={open ? "size-4 rotate-180" : "size-4"} />
    </button>
    <div id={id} hidden={!open} className="space-y-2 px-4 pb-4">
      <p>{tool.description}</p><p className="text-[var(--t2)]">{t("connect.example")}</p><p>{tool.example}</p>
    </div>
  </div>;
}
