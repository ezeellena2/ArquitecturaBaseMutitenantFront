import { ArrowDown, ArrowUp, FileSearch, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { validationConstraints } from "@/shared/api/generated/validation";
import { useFormat } from "@/shared/format/useFormat";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { useResourceOptions } from "@/shared/hooks/useResourceOptions";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { CompactIdentity, CompactPhoneRow, ListCard } from "@/shared/ui/app/ListRow";
import { Avatar } from "@/shared/ui/Avatar";
import { Button } from "@/shared/ui/button";
import { DataTable, type Column } from "@/shared/ui/DataTable";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { BooleanText } from "@/shared/ui/format/BooleanText";
import { RowActions } from "@/shared/ui/RowActions";
import { Section, SectionFields } from "@/shared/ui/Section";
import { StatusDot } from "@/shared/ui/StatusDot";
import { whatsAppAgentFormOptions, type WhatsAppAgentFormOption } from "../api/agent";
import { createAgentCase, type AgentCase } from "../lib/agentDraft";
import { actionLabels, actionShortLabels, audienceLabels } from "../lib/agentLabels";
import { AgentCaseDetail } from "./AgentCaseDetail";
import { AgentCaseDialog } from "./AgentCaseDialog";

const maxRegularCases = validationConstraints.SaveWhatsAppAgentHttpRequest.cases.maxItems - 1;

export function AgentCaseFields({ value, hasProfile, supportsDocuments, tenantId, proposedForms, onChange }: {
  value: AgentCase[]; hasProfile: boolean; supportsDocuments: boolean; tenantId: string | null;
  proposedForms?: ReadonlyMap<string, string>; onChange: (cases: AgentCase[]) => void;
}) {
  const { t } = useTranslation(["whatsapp", "common"]);
  const format = useFormat();
  const { phone } = useAppChrome();
  const narrow = useMediaQuery("(max-width: 1279px)", { ignorePrint: true });
  const [detail, setDetail] = useState<{ item: AgentCase; trigger: HTMLElement | null }>();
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
      { label: t("common:actions.viewDetail"), accessibleName: t("common:actions.viewDetail"), icon: FileSearch, onSelect: (trigger) => setDetail({ item, trigger }) },
      { label: t("assistant.cases.edit"), accessibleName: t("assistant.cases.edit"), icon: Pencil, onSelect: (trigger) => setEdit({ item, trigger }) },
      { label: t("assistant.cases.up"), accessibleName: t("assistant.cases.up"), icon: ArrowUp, onSelect: () => move(item, -1), hidden: at <= 0 },
      { label: t("assistant.cases.down"), accessibleName: t("assistant.cases.down"), icon: ArrowDown, onSelect: () => move(item, 1), hidden: at < 0 || at >= cases.length - 1 },
      { label: t("assistant.cases.remove"), accessibleName: t("assistant.cases.remove"), icon: Trash2, destructive: true,
        onSelect: () => onChange(value.filter((row) => row.id !== item.id)), hidden: item.isFallback === true },
    ]} />;
  };
  // El número es el orden en que se prueban; solo se escribe lo que no es habitual, un caso inactivo.
  const identity = (item: AgentCase) => <CompactIdentity id={item.id} title={item.name} onOpen={(trigger) => setDetail({ item, trigger })}
    leading={<Avatar initials={format.formatInteger(cases.indexOf(item) + 1)} className="bg-[var(--marca-t)] text-[var(--marca-tx)]" />}
    status={item.active ? null : <StatusDot tone="neutral" label={t("assistant.cases.inactive")} />} />;
  const answer = (item: AgentCase) => t(actionShortLabels[item.action.kind]);
  // El caso guarda solo el id y las opciones se buscan por nombre: el de una página sin leer, o uno que ya no se ofrece, no se puede leer.
  const formName = (formId: string) => forms.knownItems.find((form) => form.id === formId)?.name
    ?? proposedForms?.get(formId) ?? t(forms.isPending ? "common:states.loading" : "assistant.cases.unreadForm");
  const columns: Column<AgentCase>[] = [
    { id: "name", header: t("assistant.cases.case"), type: "custom", mobile: "primary", cell: identity },
    { id: "action", header: t("assistant.cases.answer"), type: "custom", cell: answer },
    { id: "actions", header: t("assistant.cases.actions"), type: "actions", cell: actions },
  ];
  const formAudience = (item: WhatsAppAgentFormOption) =>
    t(audienceLabels[item.audience === "Employees" ? "Internal" : item.audience === "Both" ? "Both" : "Customers"]);
  const formColumns: Column<WhatsAppAgentFormOption>[] = [
    { id: "name", header: t("assistant.cases.form"), type: "text", value: (item) => item.name, mobile: "primary" },
    { id: "audience", header: t("assistant.cases.audience"), type: "text", value: formAudience },
    { id: "action", header: t("assistant.cases.action"), type: "text", value: () => t(actionLabels.OfferForm) },
  ];
  const formList = <>
    <DataTable columns={formColumns} rows={forms.items} rowKey={(item) => item.id} isLoading={forms.isPending} failure={forms.error}
      onRetry={forms.remote.onRetry} emptyTitle={t("assistant.cases.noForms")}
      mobileRow={(item) => <ListCard title={item.name} className="last:border-b-0" fields={[
        { label: t("assistant.cases.audience"), value: formAudience(item) },
        { label: t("assistant.cases.action"), value: t(actionLabels.OfferForm) },
      ]} />} />
    {forms.remote.hasMore ? <Button type="button" variant="link" className="max-md:mx-4 max-md:min-h-11" onClick={forms.remote.onLoadMore}>{t("assistant.cases.moreForms")}</Button> : null}
  </>;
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
      <DataTable preferList={narrow} columns={columns} rows={cases} rowKey={(item) => item.id} emptyTitle={t("assistant.cases.empty")}
        mobileRow={(item) => <CompactPhoneRow identity={identity(item)} summary={answer(item)} trailing={actions(item)} />} />
    </Section>
    <Section title={t("assistant.cases.forms")} phone="inset">
      {/* En el teléfono cada formulario es una tarjeta, de borde a borde de la sección. */}
      {phone ? formList : <SectionFields>{formList}</SectionFields>}
    </Section>
    <Section title={t("assistant.cases.fallback")} phone="inset"><SectionFields>
      <p>{t(actionLabels[hasProfile ? fallback?.action.kind ?? "AnswerFromKnowledge" : "Ignore"])}</p>
      {hasProfile ? <Button type="button" variant="link" onClick={(event) => setEdit({ trigger: event.currentTarget, item: fallback ?? {
        ...createAgentCase(), name: t("assistant.cases.fallback"), when: t("assistant.cases.fallback"), isFallback: true, action: { kind: "AnswerFromKnowledge" },
      } })}>{t("assistant.cases.edit")}</Button> : null}
    </SectionFields></Section>
    {detail ? <AgentCaseDetail item={detail.item} position={cases.indexOf(detail.item) + 1} total={cases.length} formName={formName}
      trigger={detail.trigger} onClose={() => setDetail(undefined)} /> : null}
    {edit ? <AgentCaseDialog initial={edit.item} supportsDocuments={supportsDocuments} tenantId={tenantId}
      proposedForms={proposedForms} trigger={edit.trigger} onClose={() => setEdit(undefined)}
      onSave={(item) => {
        const exists = value.some((row) => row.id === item.id);
        onChange(exists ? value.map((row) => row.id === item.id ? item : row) : [...value, item]);
        setEdit(undefined);
      }} /> : null}
  </>;
}
