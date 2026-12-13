import { ArrowDown, ArrowUp, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { validationConstraints } from "@/shared/api/generated/validation";
import { useResourceOptions } from "@/shared/hooks/useResourceOptions";
import { ListCard } from "@/shared/ui/app/ListRow";
import { Button } from "@/shared/ui/button";
import { DataTable, type Column } from "@/shared/ui/DataTable";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { BooleanText } from "@/shared/ui/format/BooleanText";
import { RowActions } from "@/shared/ui/RowActions";
import { Section, SectionFields } from "@/shared/ui/Section";
import { whatsAppAgentFormOptions, type WhatsAppAgentFormOption } from "../api/agent";
import { createAgentCase, type AgentCase } from "../lib/agentDraft";
import { actionLabels, audienceLabels, inputLabels } from "../lib/agentLabels";
import { AgentCaseDialog } from "./AgentCaseDialog";

const maxRegularCases = validationConstraints.SaveWhatsAppAgentHttpRequest.cases.maxItems - 1;

export function AgentCaseFields({ value, hasProfile, supportsDocuments, tenantId, proposedForms, onChange }: {
  value: AgentCase[]; hasProfile: boolean; supportsDocuments: boolean; tenantId: string | null;
  proposedForms?: ReadonlyMap<string, string>; onChange: (cases: AgentCase[]) => void;
}) {
  const { t } = useTranslation("whatsapp");
  const [edit, setEdit] = useState<{ item: AgentCase; trigger: HTMLElement | null }>();
  const cases = value.filter((item) => !item.isFallback);
  const fallback = value.find((item) => item.isFallback);
  const forms = useResourceOptions(whatsAppAgentFormOptions(tenantId));
  const move = (item: AgentCase, delta: number) => {
    const at = cases.findIndex((row) => row.id === item.id);
    const next = [...cases];
    const [row] = next.splice(at, 1);
    next.splice(at + delta, 0, row);
    onChange(fallback ? [...next, fallback] : next);
  };
  const actions = (item: AgentCase) => {
    const at = cases.findIndex((row) => row.id === item.id);
    return <RowActions label={t("assistant.cases.rowActions", { name: item.name })} title={item.name} actions={[
      { label: t("assistant.cases.edit"), accessibleName: t("assistant.cases.edit"), icon: Pencil, onSelect: (trigger) => setEdit({ item, trigger }) },
      { label: t("assistant.cases.up"), accessibleName: t("assistant.cases.up"), icon: ArrowUp, onSelect: () => move(item, -1), hidden: at <= 0 },
      { label: t("assistant.cases.down"), accessibleName: t("assistant.cases.down"), icon: ArrowDown, onSelect: () => move(item, 1), hidden: at < 0 || at >= cases.length - 1 },
      { label: t("assistant.cases.remove"), accessibleName: t("assistant.cases.remove"), icon: Trash2, destructive: true,
        onSelect: () => onChange(value.filter((row) => row.id !== item.id)), hidden: item.isFallback === true },
    ]} />;
  };
  const columns: Column<AgentCase>[] = [
    { id: "when", header: t("assistant.cases.when"), type: "text", value: (item) => item.when, mobile: "primary" },
    { id: "audience", header: t("assistant.cases.audience"), type: "text", value: (item) => t(audienceLabels[item.audience]) },
    { id: "input", header: t("assistant.cases.input"), type: "text", value: (item) => t(inputLabels[item.input]) },
    { id: "action", header: t("assistant.cases.action"), type: "text", value: (item) => t(actionLabels[item.action.kind]) },
    { id: "active", header: t("assistant.cases.active"), type: "boolean", value: (item) => item.active },
    { id: "actions", header: t("assistant.cases.actions"), type: "actions", cell: actions },
  ];
  const formColumns: Column<WhatsAppAgentFormOption>[] = [
    { id: "name", header: t("assistant.cases.form"), type: "text", value: (item) => item.name, mobile: "primary" },
    { id: "audience", header: t("assistant.cases.audience"), type: "text",
      value: (item) => t(audienceLabels[item.audience === "Employees" ? "Internal" : item.audience === "Both" ? "Both" : "Customers"]) },
    { id: "action", header: t("assistant.cases.action"), type: "text", value: () => t(actionLabels.OfferForm) },
  ];
  return <>
    {supportsDocuments ? <Section title={t("assistant.cases.authoring.title")} help={t("assistant.cases.authoring.help")} phone="inset">
      <DetailGrid flush items={[
        { key: "when", label: t("assistant.cases.when"), value: t("assistant.cases.authoring.when") },
        { key: "audience", label: t("assistant.cases.audience"), value: t("assistant.cases.authoring.audience") },
        { key: "input", label: t("assistant.cases.input"), value: t("assistant.cases.authoring.input") },
        { key: "action", label: t("assistant.cases.action"), value: t("assistant.cases.authoring.action") },
        { key: "active", label: t("assistant.cases.active"), value: <BooleanText value /> },
      ]} />
    </Section> : null}
    <Section title={t("assistant.cases.title")} phone="inset" action={{ label: t("assistant.cases.add"), disabled: cases.length >= maxRegularCases,
      onClick: () => setEdit({ item: createAgentCase(), trigger: document.activeElement instanceof HTMLElement ? document.activeElement : null }) }}>
      <SectionFields><DataTable columns={columns} rows={cases} rowKey={(item) => item.id} emptyTitle={t("assistant.cases.empty")}
        mobileRow={(item) => <ListCard title={item.name} trailing={actions(item)} fields={[
          { label: t("assistant.cases.when"), value: item.when },
          { label: t("assistant.cases.audience"), value: t(audienceLabels[item.audience]) },
          { label: t("assistant.cases.input"), value: t(inputLabels[item.input]) },
          { label: t("assistant.cases.action"), value: t(actionLabels[item.action.kind]) },
          { label: t("assistant.cases.active"), value: <BooleanText value={item.active} /> },
        ]} />} /></SectionFields>
    </Section>
    <Section title={t("assistant.cases.forms")} phone="inset"><SectionFields>
      <DataTable columns={formColumns} rows={forms.items} rowKey={(item) => item.id} isLoading={forms.isPending} failure={forms.error}
        onRetry={forms.remote.onRetry} emptyTitle={t("assistant.cases.noForms")} />
      {forms.remote.hasMore ? <Button type="button" variant="link" onClick={forms.remote.onLoadMore}>{t("assistant.cases.moreForms")}</Button> : null}
    </SectionFields></Section>
    <Section title={t("assistant.cases.fallback")} phone="inset"><SectionFields>
      <p>{t(actionLabels[hasProfile ? fallback?.action.kind ?? "AnswerFromKnowledge" : "Ignore"])}</p>
      {hasProfile ? <Button type="button" variant="link" onClick={(event) => setEdit({ trigger: event.currentTarget, item: fallback ?? {
        ...createAgentCase(), name: t("assistant.cases.fallback"), when: t("assistant.cases.fallback"), isFallback: true, action: { kind: "AnswerFromKnowledge" },
      } })}>{t("assistant.cases.edit")}</Button> : null}
    </SectionFields></Section>
    {edit ? <AgentCaseDialog initial={edit.item} supportsDocuments={supportsDocuments} tenantId={tenantId}
      proposedForms={proposedForms} trigger={edit.trigger} onClose={() => setEdit(undefined)}
      onSave={(item) => {
        const exists = value.some((row) => row.id === item.id);
        onChange(exists ? value.map((row) => row.id === item.id ? item : row) : [...value, item]);
        setEdit(undefined);
      }} /> : null}
  </>;
}
