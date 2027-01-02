import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useFormat } from "@/shared/format/useFormat";
import { Button } from "@/shared/ui/button";
import type { Column } from "@/shared/ui/DataTable";
import { PagedTable } from "@/shared/ui/PagedTable";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { Section, SectionFields } from "@/shared/ui/Section";
import type { FormRecordDetailResponse } from "../../api/types";
import { SourceDocumentLink } from "../../documents/components/SourceDocumentLink";
import { recordFullHref } from "../../lib/recordFilters";
import { formatRecordValue } from "../../lib/values";

type ChainItem = NonNullable<FormRecordDetailResponse["chain"]>[number];

export function RecordOrigin({ detail }: { readonly detail: FormRecordDetailResponse }) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const proposedId = useId();
  const [expanded, setExpanded] = useState(false);
  const proposed = detail.origin?.proposed ?? [];
  const chain = detail.chain ?? [];
  const assistant = detail.sentBy?.byAssistant === true;
  const sourceDocument = detail.sourceDocument;
  if (!assistant && !sourceDocument && proposed.length === 0 && chain.length === 0) return null;

  const questions = new Map(detail.questions.map((question) => [question.fieldId, question]));
  const rows = proposed.flatMap(({ fieldId, value, corrected }) => {
    const question = questions.get(fieldId);
    if (!question) return [];
    return [{
      key: fieldId,
      label: question.label,
      value: <div className="grid min-w-0 gap-1">
        {formatRecordValue(value ?? null, { type: question.type, decimals: question.decimals, catalogField: null }, format, t)}
        {corrected ? <span className="text-xs text-[var(--alerta-tx)]">{t("recordDetail.origin.corrected")}</span> : null}
      </div>,
    }];
  });
  const columns: Column<ChainItem>[] = [
    {
      id: "number", header: t("recordDetail.origin.number"), type: "custom", mobile: "primary",
      cell: (item) => <Link className="font-medium text-[var(--marca-tx)] underline" to={recordFullHref(item.definitionId, item.recordId, "")}>
        {item.displayNumber}
      </Link>,
    },
    { id: "form", header: t("recordDetail.origin.form"), type: "text", value: (item) => item.formName },
    { id: "relation", header: t("recordDetail.origin.relation"), type: "text", value: (item) => t(`recordDetail.origin.relations.${item.relation}`) },
  ];
  return <Section title={t("recordDetail.origin.title")} phone="inset">
    {sourceDocument ? <DetailGrid flush items={[
      { key: "document", label: t("recordDetail.origin.document"), value: <SourceDocumentLink {...sourceDocument} /> },
      ...(sourceDocument.reviewedBy ? [{ key: "reviewer", label: t("recordDetail.origin.reviewedBy"), value: sourceDocument.reviewedBy }] : []),
    ]} /> : null}
    {assistant ? <DetailGrid flush items={[{ key: "assistant", label: t("recordDetail.origin.preparedBy"), value: detail.sentBy?.assistantName ?? t("recordDetail.origin.assistant") }]} /> : null}
    {rows.length > 0 ? <SectionFields className="grid gap-2">
      <Button type="button" variant="link" className="w-fit px-0" aria-controls={proposedId} aria-expanded={expanded}
        onClick={() => setExpanded((value) => !value)}>{t(expanded ? "recordDetail.origin.hideProposed" : "recordDetail.origin.showProposed")}</Button>
      <div id={proposedId} hidden={!expanded}><DetailGrid items={rows} /></div>
    </SectionFields> : null}
    {chain.length > 0 ? <SectionFields className="grid gap-2">
      <h3 className="text-sm font-semibold">{t("recordDetail.origin.chain")}</h3>
      <PagedTable columns={columns} rows={chain} rowKey={(item) => item.recordId} />
    </SectionFields> : null}
  </Section>;
}
