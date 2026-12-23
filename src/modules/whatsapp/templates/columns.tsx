import type { TFunction } from "i18next";
import type { ReactNode } from "react";
import { FileText, ShieldCheck } from "lucide-react";
import { Avatar } from "@/shared/ui/Avatar";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { StatusBadge } from "@/shared/ui/format/StatusBadge";
import { templateStatusTones } from "./tones";
import { CompactIdentity, CompactPhoneRow } from "@/shared/ui/app/ListRow";
import type { Column } from "@/shared/ui/DataTable";
import { DateText } from "@/shared/ui/format/DateText";
import { EnumText } from "@/shared/ui/format/EnumText";
import type { WhatsAppTemplateResponse } from "../api/types";
import { OtherCategories, TemplateLanguages } from "./components/TemplateLanguages";
import { TemplateStatus } from "./components/TemplateStatus";

/// El nombre visible: el `title` de una del sistema («Código de ingreso») o el nombre de las demás.
export const templateTitle = (template: WhatsAppTemplateResponse) => template.title ?? template.name;

type OpenTemplate = (template: WhatsAppTemplateResponse, trigger: HTMLElement) => void;
type WhyRejected = (template: WhatsAppTemplateResponse) => void;

function identity(template: WhatsAppTemplateResponse, open: OpenTemplate) {
  const Icon = template.isSystem ? ShieldCheck : FileText;
  return <CompactIdentity id={template.id} title={templateTitle(template)} onOpen={(trigger) => open(template, trigger)}
    leading={<Avatar initials="" className="bg-[var(--marca-t)] text-[var(--marca-tx)]" icon={<Icon aria-hidden="true" className="size-4" />} />} />;
}

// H11. Las plantillas protegidas también distinguen la categoría principal en el inventario de Plataforma.
export function createTemplateColumns(t: TFunction, open: OpenTemplate, rejected: WhyRejected, system: boolean): Column<WhatsAppTemplateResponse>[] {
  const columns: Column<WhatsAppTemplateResponse>[] = [
    { id: "name", sortable: true, sortAs: "text", header: t("whatsapp:templates.columns.name"), type: "custom", mobile: "primary", cell: (template) => identity(template, open) },
    { id: "status", sortable: true, sortAs: "status", header: t("whatsapp:templates.columns.status"), type: "custom",
      cell: (template) => <TemplateStatus template={template} t={t} onWhyRejected={rejected} /> },
    { id: "languages", header: t("whatsapp:templates.columns.languages"), type: "custom", cell: (template) => <TemplateLanguages languages={template.languages} /> },
  ];
  if (system) columns.push({ id: "category", sortable: true, header: t("whatsapp:templates.columns.category"), type: "enum",
    enum: "WhatsAppTemplateCategory", value: (template) => template.category });
  return columns;
}

export function templatePhoneRow(template: WhatsAppTemplateResponse, t: TFunction, rejected: WhyRejected, trailing: ReactNode, open: OpenTemplate) {
  return <CompactPhoneRow identity={identity(template, open)} summary={<>
    <TemplateStatus template={template} t={t} onWhyRejected={rejected} />
    <span className="block"><TemplateLanguages languages={template.languages} /></span>
    {template.isSystem ? <EnumText enum="WhatsAppTemplateCategory" value={template.category} /> : null}
  </>} trailing={trailing} />;
}

export function renderTemplateDetail({ template, t }: { template: WhatsAppTemplateResponse; t: TFunction }) {
  return <>
    <DetailGrid layout="summary" items={[
      { key: "name", label: t("whatsapp:templates.columns.name"), value: templateTitle(template) },
      { key: "status", label: t("whatsapp:templates.columns.status"), value: <StatusBadge tones={templateStatusTones} value={template.status} /> },
      { key: "language", label: t("whatsapp:templates.columns.languages"), value: <TemplateLanguages languages={template.languages} /> },
      { key: "type", label: t("whatsapp:templates.columns.category"), value: <div className="flex flex-col">
        <EnumText enum="WhatsAppTemplateCategory" value={template.category} /><OtherCategories template={template} />
      </div> },
      { key: "updated", label: t("whatsapp:templates.columns.updated"), value: <DateText value={template.updatedAtUtc} kind="date" /> },
      ...(template.headerFormat === "Document" ? [{ key: "header", label: t("whatsapp:templates.form.header"), value: t("whatsapp:templates.form.headers.Document") }] : []),
      { key: "body", label: t("whatsapp:templates.form.body"), value: template.body, valueClassName: "text-left whitespace-pre-wrap" },
    ]} />
    {template.isSystem ? <p>{t("whatsapp:templates.protected")}</p> : null}
    {!template.isSystem && template.status === "Pending" ? <p>{t("whatsapp:templates.review")}</p> : null}
    {template.status === "Rejected" ? <p className="wrap-anywhere">{template.rejectionReason ?? t("whatsapp:templates.rejected.noReason")}</p> : null}
  </>;
}
