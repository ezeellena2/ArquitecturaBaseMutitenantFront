import { Plus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import { cn } from "@/shared/lib/utils";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Banner } from "@/shared/ui/Banner";
import { Button } from "@/shared/ui/button";
import { CatalogFieldsDialog, FieldInUseDialog } from "../components/catalog/CatalogFieldsDialog";
import type { CatalogEditor } from "./useCatalogEditor";

const issueParts = ["name", "key", "type", "length", "range", "catalog", "role"];

/**
 * La entrada a «Campos de …»: el botón con la cantidad, lo que el servidor rechazó de un campo y los diálogos. Va en la pestaña
 * «Campos» de un catálogo guardado y en «Opciones» de uno nuevo, que no tiene pestañas; lo rechazado que se corrige en las
 * opciones se dice en las dos.
 */
export function useCatalogFieldsEntry(editor: CatalogEditor, editable: boolean) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const { phone } = useAppChrome();
  // Con el campo que se ve al abrir: el que se tocó, o el que rechazó el servidor («Revisar»).
  const [dialog, setDialog] = useState<{ initialKey: string | null } | null>(null);
  const open = (initialKey: string | null = null) => setDialog({ initialKey });

  const count = editor.fields.fields.length;
  // También lo que frenó el respaldo de «Guardar cambios», que se dice en la franja aunque no quede en el campo (KAN-181).
  const rejected = editor.fieldIssue !== null || editor.fields.fields.some((field) => Object.values(field.errors ?? {}).some(Boolean));
  /** «+ Agregar campos · N» (FRM-Catalogo-13, .k-cont) cuenta los activos; con uno rechazado, el número va en rojo. */
  const button = (className?: string) => <Button type="button" size="sm" variant="outline" onClick={() => open()} className={className}
    aria-label={t("forms:catalog.fieldsButton.addLabel", { n: format.formatInteger(count) })}>
    {phone ? null : <Plus aria-hidden="true" className="size-4" />}
    {t("forms:catalog.fieldsButton.add")}
    {count ? <span aria-hidden="true" data-rejected={rejected || undefined}
      className={cn("rounded-full px-1.5 text-[0.71875rem] font-semibold tabular-nums", rejected ? "bg-[var(--peligro-t)] text-[var(--peligro)]" : "bg-[var(--s3)] text-[var(--t2)]")}>
      {format.formatInteger(count)}</span> : null}
  </Button>;

  // Lo que el servidor rechazó de un campo: «Zona» · Tipo: 1.097 opciones tienen un valor que no es un número entero. «Revisar»
  // abre «Campos de …» en ese campo (FRM-Catalogo-13). Desde la E16, también el papel que usa un filtro (FRM-Catalogo-16).
  const { fieldIssue } = editor;
  const issueField = fieldIssue ? editor.fields.fields.find((field) => field.localKey === fieldIssue.localKey) : undefined;
  const issueName = issueField?.name ?? fieldIssue?.fieldName;
  const issuePart = fieldIssue?.part && issueParts.includes(fieldIssue.part) ? t(`forms:catalog.fieldsDialog.labels.${fieldIssue.part}`)
    : fieldIssue?.part === "required" ? t("forms:catalog.fieldsDialog.labels.rules") : null;
  const issue = fieldIssue && issueName
    ? <Banner tone="danger" className="mx-4 mt-3" action={issueField ? <Button type="button" size="sm" variant="outline" onClick={() => open(fieldIssue.localKey)}>{t("forms:catalog.fieldIssue.review")}</Button> : undefined}>
      {issuePart ? t("forms:catalog.fieldIssue.withPart", { field: issueName, part: issuePart, message: fieldIssue.message })
        : t("forms:catalog.fieldIssue.plain", { field: issueName, message: fieldIssue.message })}
    </Banner> : null;

  const fieldsDialog = dialog ? <CatalogFieldsDialog catalogId={editor.saved?.id ?? null} catalogName={editor.name} value={editor.fields} removedKeys={editor.removedFieldKeys}
    savedSync={editor.savedFieldsSync} presentation={editor.presentation} readOnly={!editable} initialKey={dialog.initialKey} onDone={editor.setFields} onClose={() => setDialog(null)} /> : null;
  const inUseDialog = editor.fieldInUse ? <FieldInUseDialog name={editor.fieldInUse.name} usedIn={editor.fieldInUse.forms} onClose={editor.clearFieldInUse} /> : null;

  return { open, button, issue, fieldsDialog, inUseDialog };
}
