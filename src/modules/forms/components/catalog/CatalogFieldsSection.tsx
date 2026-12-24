import { Columns3 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { DataTable, type Column } from "@/shared/ui/DataTable";
import { PencilIcon } from "@/shared/ui/icons";
import { Section } from "@/shared/ui/Section";
import type { CatalogEditor } from "../../hooks/useCatalogEditor";
import { useCatalogFieldsEntry } from "../../hooks/useCatalogFieldsEntry";
import { useFieldName } from "../../hooks/useCatalogFieldsDialog";
import type { CatalogFieldDraft } from "../../lib/catalogFields";
import { ErrorMark, NewBadge, PhoneFieldsList } from "./CatalogFieldsList";

/**
 * La pestaña «Campos» de un catálogo a mano (V4A-Manual): los campos del borrador, con su tipo y su papel. El nombre abre
 * «Campos de …» en ese campo; quien solo lee, lo ve sin editar.
 */
export function CatalogFieldsSection({ editor, editable }: { editor: CatalogEditor; editable: boolean }) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const { phone } = useAppChrome();
  const fieldName = useFieldName();
  const entry = useCatalogFieldsEntry(editor, editable);
  const { fields } = editor.fields;
  const title = t("forms:catalog.fieldsDialog.list");

  const columns: Column<CatalogFieldDraft>[] = [
    { id: "name", header: t("forms:catalog.fieldsDialog.labels.name"), type: "custom", mobile: "primary", cell: (field) => <span className="inline-flex flex-wrap items-center gap-1.5">
      <button type="button" onClick={() => entry.open(field.localKey)}
        className="text-left font-medium wrap-anywhere text-[var(--marca-tx)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--foco)]">{fieldName(field)}</button>
      <NewBadge field={field} /><ErrorMark field={field} />
    </span> },
    { id: "type", header: t("forms:catalog.fieldsDialog.labels.type"), type: "text", value: (field) => format.formatEnum("FormCatalogFieldType", field.type) },
    { id: "role", header: t("forms:catalog.fieldsDialog.labels.role"), type: "text", value: (field) => format.formatEnum("FormCatalogFieldRole", field.role) },
  ];

  return <Section title={title} headingIcon={<Columns3 className="size-4" />} action={editable
    ? { label: t(fields.length ? "forms:catalog.fieldsButton.edit" : "forms:catalog.fieldsButton.add"), icon: fields.length ? PencilIcon : undefined, onClick: () => entry.open() } : undefined}>
    {entry.issue ? <div className="pb-3">{entry.issue}</div> : null}
    {!fields.length ? <p className="px-4 py-6 text-center text-[0.8125rem] text-[var(--t2)] max-md:text-[0.875rem]">{t("forms:catalog.noFields")}</p>
      : phone ? <PhoneFieldsList list={fields} label={title} onSelect={entry.open} />
        : <DataTable columns={columns} rows={fields} rowKey={(field) => field.localKey} emptyTitle={t("forms:catalog.noFields")} />}
    {entry.fieldsDialog}
    {entry.inUseDialog}
  </Section>;
}
