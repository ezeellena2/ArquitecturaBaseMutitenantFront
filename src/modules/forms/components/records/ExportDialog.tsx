import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ApiError } from "@/shared/api/ApiError";
import { isPermissionLossError } from "@/shared/api/errorMessage";
import { useRetryAfterCountdown } from "@/shared/api/useRetryAfterCountdown";
import { useFormat } from "@/shared/format/useFormat";
import { useBlobDownload } from "@/shared/hooks/useBlobDownload";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Button } from "@/shared/ui/button";
import { CheckboxField } from "@/shared/ui/CheckboxField";
import { DetailGrid, type DetailGridItem } from "@/shared/ui/DetailGrid";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { FilterChip } from "@/shared/ui/FilterChip";
import { FormField } from "@/shared/ui/FormField";
import { InfoTip } from "@/shared/ui/InfoTip";
import { Picker } from "@/shared/ui/Picker";
import { Skeleton } from "@/shared/ui/skeleton";
import { toastError, toastSuccess } from "@/shared/ui/sonner";
import { exportFormRecords, formRecordsByFormQueryRoot } from "../../api/records";
import type { ExportFormRecordsRequest } from "../../api/types";
import { recordExportErrorMessage } from "../../errors";

/** `FormLimits.MaxExportRecords` del back: con más, «Exportar a Excel» se apaga con su motivo sin esperar el 409 (211). */
const maxExportRecords = 10_000;
const recordExportTooMany = "Forms.RecordExport.TooMany";

type ExportColumns = "All" | "Visible";
type ExportRows = NonNullable<ExportFormRecordsRequest["rowsPer"]>;

export interface ExportDialogProps {
  readonly formId: string;
  readonly formName: string;
  /** Cuántas respuestas trae el Excel: el total de la planilla con sus filtros, ya resuelto; `undefined` si no se sabe. */
  readonly total: number | undefined;
  /** La planilla vuelve a contar: sin el total, «Respuestas» espera en lugar de decir «—». */
  readonly counting: boolean;
  /** Los filtros aplicados como los dicen los chips de la planilla, sin la ✕ (226). */
  readonly filterLabels: readonly string[];
  /** Los filtros y el orden de la planilla: lo privado viaja solo en el cuerpo. */
  readonly request: Pick<ExportFormRecordsRequest, "filters" | "sort" | "sortFieldId" | "sortCatalogFieldId">;
  /** Las claves de las columnas que se ven en «Columnas» (precisión 1), para «Solo las visibles». */
  readonly visibleKeys: readonly string[];
  readonly hasHiddenColumns: boolean;
  readonly fileColumnKeys?: readonly string[];
  readonly rowsBlock?: { readonly key: string; readonly label: string };
  /** A quién vuelve el foco si lo que abrió el diálogo se fue: el ⋮ de la banda en el teléfono. */
  readonly returnFocusTo?: HTMLElement | null;
  readonly onClose: () => void;
}

/**
 * «Exportar respuestas a Excel» (FRM-Respuestas-Exportar y el estado «Exportar» de M-FRM-Respuestas; 226 y 262): qué se
 * exporta («Respuestas» y «Filtros»), «Columnas» en la pieza, solo en la compu, y el «Archivo». «Exportando…» deja el
 * diálogo abierto, sin ✕ ni «Cancelar», hasta la respuesta; bajado el archivo se cierra y lo dice abajo. Lo que falla va en
 * un aviso abajo, con el diálogo abierto; una espera (429) se cuenta en el botón.
 */
export function ExportDialog({
  formId,
  formName,
  total,
  counting,
  filterLabels,
  request,
  visibleKeys,
  hasHiddenColumns,
  fileColumnKeys = [],
  rowsBlock,
  returnFocusTo,
  onClose,
}: ExportDialogProps) {
  const { t } = useTranslation(["forms", "common", "errors"]);
  const format = useFormat();
  const { phone } = useAppChrome();
  const queryClient = useQueryClient();
  const restoreFocus = useRestoreFocusOnClose(true, returnFocusTo ?? null);
  const limit = useRetryAfterCountdown();
  const [selection, setSelection] = useState<ExportColumns>("All");
  const [rowsPer, setRowsPer] = useState<ExportRows>("item");
  const [includeVoided, setIncludeVoided] = useState(false);
  const canIncludeVoided = !request.filters?.state?.length;

  const fileName = `${formName}-${format.getCurrentDate()}.xlsx`;
  // En el teléfono no hay «Columnas»: exporta todas las preguntas.
  const columns: ExportColumns = phone ? "All" : selection;
  const includedBlock = rowsBlock && (columns === "All" || visibleKeys.includes(rowsBlock.key)) ? rowsBlock : undefined;

  // El diálogo dice todos sus errores: el de `TimedOut` es un 503 con su texto, no «Algo salió mal».
  const download = useBlobDownload((body: ExportFormRecordsRequest, signal) => exportFormRecords(formId, body, fileName, signal));
  const exporting = download.isPending;

  const startExport = () => {
    const body: ExportFormRecordsRequest = {
      ...request,
      columns,
      ...(columns === "Visible" ? { visibleKeys: [...visibleKeys] } : {}),
      ...(includedBlock ? { rowsPer } : {}),
      ...(canIncludeVoided && includeVoided ? { includeVoided: true } : {}),
    };
    download.start(body, {
      onSaved: (savedName) => {
        toastSuccess(t("forms:records.export.downloaded", { file: savedName }));
        onClose();
      },
      onError: (error) => {
        // 290: sin el permiso, se vuelven a leer los permisos y la planilla, y el botón deja de estar.
        if (isPermissionLossError(error)) {
          onClose();
          void queryClient.invalidateQueries();
          return;
        }
        limit.startFromError(error);
        // Llegaron respuestas y se pasó del tope: la planilla vuelve a contar y el botón se apaga con su motivo.
        if (error instanceof ApiError && error.code === recordExportTooMany) {
          void queryClient.invalidateQueries({ queryKey: formRecordsByFormQueryRoot(formId) });
        }
        toastError(recordExportErrorMessage(error, t));
      },
    });
  };

  const disabledReason = total !== undefined && total > maxExportRecords
    ? t("forms:records.export.tooManyReason", { max: format.formatInteger(maxExportRecords) })
    : total === 0
      ? t("forms:records.empty.filtered")
      : undefined;

  const countValue = total !== undefined
    ? format.formatInteger(total)
    : counting
      ? <Skeleton aria-hidden="true" className="inline-block h-3.5 w-10 align-middle" />
      : format.formatEmpty();

  const filtersValue = filterLabels.length > 0
    ? <span className="flex flex-wrap gap-1.5">
        {filterLabels.map((label, index) => <FilterChip key={`${index}:${label}`}>{label}</FilterChip>)}
      </span>
    : <span className="text-[var(--t3)]">{t("forms:records.export.noFilters")}</span>;

  const whatItems: DetailGridItem[] = [
    { key: "records", label: t("forms:records.export.records"), value: countValue, valueClassName: "tabular-nums" },
    { key: "filters", label: t("forms:records.export.filters"), value: filtersValue },
  ];
  const fileLabel = t("forms:records.export.file");
  const showsFileColumns = fileColumnKeys.some((key) => columns === "All" || visibleKeys.includes(key));
  const fileItem: DetailGridItem = {
    key: "file",
    label: showsFileColumns ? <span className="inline-flex items-center gap-1">{fileLabel}
      <InfoTip title={fileLabel} text={t("forms:records.export.fileColumnsHelp")} />
    </span> : fileLabel,
    value: fileName,
  };
  const rowsField = includedBlock ? (
    <FormField label={t("forms:records.export.rows")} help={t("forms:records.export.rowsHelp")}>
      <Picker value={rowsPer} disabled={exporting}
        options={[
          { value: "item", label: t("forms:records.export.onePerItem", { block: includedBlock.label }) },
          { value: "record", label: t("forms:records.export.onePerRecord") },
        ]}
        onChange={(next) => setRowsPer(next === "record" ? "record" : "item")} />
    </FormField>
  ) : null;

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !exporting) onClose();
      }}
    >
      <DialogContent aria-describedby={undefined} showCloseButton={!exporting} onCloseAutoFocus={restoreFocus}
        className={includedBlock ? "lg:pointer-fine:max-w-[43.3333rem]" : undefined}>
        <DialogHeader>
          <DialogTitle>{t("forms:records.export.title")}</DialogTitle>
        </DialogHeader>
        <DialogBody>
          {phone && !rowsField ? (
            <DetailGrid phone items={[...whatItems, fileItem]} />
          ) : (
            <>
              <DetailGrid phone={phone} items={whatItems} />
              {rowsField}
              {phone ? null : <FormField label={t("forms:records.export.columns")} help={t("forms:records.export.columnsHelp")}>
                <Picker
                  value={selection}
                  onChange={(next) => setSelection(next === "Visible" ? "Visible" : "All")}
                  disabled={exporting}
                  options={[
                    { value: "All", label: t("forms:records.export.allColumns") },
                    {
                      value: "Visible",
                      label: t("forms:records.export.visibleColumns"),
                      // Sin columnas ocultas, las dos dan el mismo archivo.
                      disabledReason: hasHiddenColumns ? null : t("forms:records.export.allVisibleReason"),
                    },
                  ]}
                />
              </FormField>}
              <DetailGrid phone={phone} items={[fileItem]} />
            </>
          )}
        </DialogBody>
        {canIncludeVoided ? <DialogBody className="pt-0">
          <CheckboxField label={t("forms:correction.includeVoided")} checked={includeVoided}
            disabled={exporting} onCheckedChange={setIncludeVoided} />
        </DialogBody> : null}
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabledReason={exporting ? t("forms:records.export.waitReason") : undefined}
            onClick={onClose}
          >
            {t("common:actions.cancel")}
          </Button>
          <Button
            type="button"
            pending={exporting}
            pendingLabel={t("forms:records.export.exporting")}
            disabled={limit.isRunning || (total === undefined && counting)}
            disabledReason={exporting ? undefined : disabledReason}
            onClick={startExport}
          >
            {limit.label ?? t("forms:records.export.button")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
