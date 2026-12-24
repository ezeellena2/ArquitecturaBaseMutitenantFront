import { FileText } from "lucide-react";
import { useId, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { countOf } from "@/shared/format/countOf";
import { useFormat } from "@/shared/format/useFormat";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Button } from "@/shared/ui/button";
import { FormField } from "@/shared/ui/FormField";
import { InfoTip } from "@/shared/ui/InfoTip";
import { Label } from "@/shared/ui/label";
import { PasteGrid, type PasteGridColumn } from "@/shared/ui/PasteGrid";
import { Picker } from "@/shared/ui/Picker";
import { Textarea } from "@/shared/ui/textarea";
import type { FormCatalogValueType } from "../../api/types";
import type { CatalogImport, ImportSource } from "../../hooks/useCatalogImport";
import { gridColumnKey, isFieldColumn, type CatalogImportColumn, type ImportGridColumn } from "../../lib/catalogImport";
import { ImportBand, ImportZone } from "./ImportParts";

/**
 * Un renglón del origen (.imp-f): el rótulo con su (i) a la izquierda y el campo a la derecha, con su error debajo. La (i) lleva
 * `helpId`, que el campo suma a su descripción (pantallas-y-ui).
 */
function OriginRow({ labelId, htmlFor, label, help, helpId, error, errorId, children }: {
  labelId: string; htmlFor?: string; label: string; help: string; helpId: string; error?: string; errorId: string; children: ReactNode;
}) {
  return <div className="grid min-h-12 grid-cols-[6.875rem_minmax(0,1fr)] items-center gap-x-3 border-t border-[var(--borde)] px-5 py-1.5 max-md:grid-cols-1 max-md:gap-y-1.5 max-md:py-3">
    <span className="inline-flex items-center gap-1">
      <Label id={labelId} htmlFor={htmlFor} className="text-[0.8125rem] font-semibold text-[var(--t2)]">{label}</Label>
      <InfoTip id={helpId} text={help} title={label} />
    </span>
    <div className="min-w-0">{children}</div>
    {error ? <p id={errorId} role="alert" className="-mt-0.5 md:col-start-2 text-[0.78125rem] text-[var(--peligro)]">{error}</p> : null}
  </div>;
}

/**
 * «Origen» de importar opciones (FRM-Catalogo-Importar): «Desde» en la pieza (262), y debajo el archivo (XLSX o CSV, que
 * reemplaza) o la grilla para pegar desde Excel (que agrega), con una columna más por cada campo activo (E13). En el teléfono
 * se pega en un cuadro de texto (M-V4A-Importar), y la grilla muestra debajo cómo se leyó. Desde «Revisar», el origen no cambia.
 */
export function ImportOrigin({ imp, valueType, columnLabel }: {
  imp: CatalogImport;
  valueType: FormCatalogValueType;
  columnLabel: (column: CatalogImportColumn) => string;
}) {
  const { t } = useTranslation(["forms", "common"]);
  const format = useFormat();
  const id = useId();
  const { phone } = useAppChrome();
  const fileInput = useRef<HTMLInputElement>(null);
  const [pastedText, setPastedText] = useState("");
  const { sheet, originError, locked } = imp;
  const lockedReason = locked ? t("forms:catalog.import.originLocked") : undefined;
  const fromId = `${id}-from`, fileId = `${id}-file`, originErrorId = `${id}-origin-error`, pasteNoteId = `${id}-paste-note`;
  if (imp.authoring) return <>
    <ImportBand>{t("forms:catalog.import.origin")}</ImportBand>
    <OriginRow labelId={`${fromId}-label`} label={t("forms:catalog.import.from")} help={t("forms:authoring.importHelp")}
      helpId={`${fromId}-help`} error={originError} errorId={originErrorId}>
      <span>{t("forms:authoring.importSource")}</span>
    </OriginRow>
  </>;

  const template = <Button type="button" size="sm" variant="link" onClick={imp.downloadTemplate}>
    <FileText aria-hidden="true" className="size-3.5" />{t("forms:catalog.import.template")}
  </Button>;

  const fromRow = <OriginRow labelId={`${fromId}-label`} htmlFor={fromId} label={t("forms:catalog.import.from")} help={t("forms:catalog.import.fromHelp")}
    helpId={`${fromId}-help`} errorId={originErrorId}>
    <Picker id={fromId} className="md:max-w-85" value={imp.source} disabledReason={lockedReason} aria-describedby={`${fromId}-help`}
      onChange={(next) => imp.chooseSource(next as ImportSource)}
      options={[{ value: "file", label: t("forms:catalog.import.sources.file") }, { value: "paste", label: t("forms:catalog.import.sources.paste") }]} />
  </OriginRow>;

  const fileRow = <OriginRow labelId={`${fileId}-label`} htmlFor={fileId} label={t("forms:catalog.import.file")} help={t("forms:catalog.import.fileHelp")}
    helpId={`${fileId}-help`} error={originError} errorId={originErrorId}>
    <input ref={fileInput} id={fileId} type="file" accept=".xlsx,.csv" hidden aria-invalid={originError ? true : undefined} aria-describedby={originError ? originErrorId : undefined}
      onChange={(event) => { const chosen = event.target.files?.[0] ?? null; event.target.value = ""; if (chosen) imp.chooseFile(chosen); }} />
    <span className="flex items-center justify-between gap-3">
      {imp.file ? <b className="min-w-0 font-semibold break-words">{imp.file.name}</b> : <span className="text-[var(--t3)]">{t("forms:catalog.import.noFile")}</span>}
      <Button type="button" size="sm" variant="outline" disabledReason={lockedReason} aria-describedby={originError ? `${fileId}-help ${originErrorId}` : `${fileId}-help`}
        onClick={() => fileInput.current?.click()}>
        {t(imp.file ? "forms:catalog.import.change" : "forms:catalog.import.choose")}
      </Button>
    </span>
  </OriginRow>;

  // La de un campo, con su nombre; un número va a la derecha, como en la tabla de opciones.
  const gridColumn = (column: ImportGridColumn): PasteGridColumn => isFieldColumn(column)
    ? { key: gridColumnKey(column), label: column.name, numeric: column.type === "WholeNumber" || column.type === "DecimalNumber" }
    : { key: column, label: columnLabel(column), mono: column === "code", numeric: column === "value" && valueType !== "Text" && valueType !== "Date" };
  const sheetColumns: PasteGridColumn[] = sheet
    ? sheet.columns.map((column) => column.column
      ? { ...gridColumn(column.column), cell: column.source >= 0 ? column.source : undefined }
      : { key: `other-${column.position}`, label: column.header ?? t("forms:catalog.import.unnamedColumn", { n: format.formatInteger(column.position) }), cell: column.source, invalid: true })
    : imp.columns.map((column) => { const { key, label } = gridColumn(column); return { key, label }; });
  const foreign = sheetColumns.filter((column) => column.invalid);
  const typing = phone && !locked;
  const pasteZone = <ImportZone>
    {typing ? <FormField label={t("forms:catalog.import.pasted")} error={originError}>
      <Textarea value={pastedText} autoFocus autoComplete="off" className="max-h-40 overflow-y-auto"
        placeholder={imp.columns.map((column) => gridColumn(column).label).join(", ")}
        onChange={(event) => { setPastedText(event.target.value); imp.paste(event.target.value); }} />
    </FormField> : null}
    {typing && !sheet?.rows.length ? null : <PasteGrid label={t("forms:catalog.import.pasted")} columns={sheetColumns} rows={sheet?.rows ?? null} disabled={locked}
      invalid={Boolean(originError)} describedBy={originError ? originErrorId : sheet ? pasteNoteId : undefined} onPaste={(text) => { setPastedText(text); imp.paste(text); }} />}
    {originError && !typing || sheet ? <div className="flex items-center justify-between gap-3 text-[0.8125rem] text-[var(--t2)]">
      {originError && !typing ? <p id={originErrorId} role="alert" className="text-[0.78125rem] text-[var(--peligro)]">{originError}</p>
        : <div id={pasteNoteId} className="flex flex-col gap-0.5">
          {foreign.length ? foreign.map((column) => <p key={column.key} className="text-[0.78125rem] text-[var(--peligro)]">{t("forms:catalog.import.foreignColumn", { column: column.label })}</p>)
            : <p>{t("forms:catalog.import.pastedRows", countOf(format, sheet?.rows.length ?? 0))}</p>}
        </div>}
      {sheet ? <Button type="button" size="sm" variant="link" disabledReason={lockedReason} onClick={() => { setPastedText(""); imp.clearSheet(); }}>{t("forms:catalog.import.clear")}</Button> : null}
    </div> : null}
  </ImportZone>;

  return <>
    <ImportBand aside={template}>{t("forms:catalog.import.origin")}</ImportBand>
    {fromRow}
    {imp.source === "file" ? fileRow : pasteZone}
  </>;
}
