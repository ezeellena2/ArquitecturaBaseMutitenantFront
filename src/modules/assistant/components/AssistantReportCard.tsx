import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { FileSpreadsheet, Lock } from "lucide-react";
import type { AssistantScope } from "@/modules/assistant/api/assistant";
import { assistantReportQueryKey, fetchAssistantReport } from "@/modules/assistant/api/assistant";
import { exportAssistantReport } from "@/modules/assistant/api/export";
import type {
  AssistantMessageReportResponse, AssistantReportColumnResponse, AssistantReportExportFormat, AssistantReportResponse,
} from "@/modules/assistant/api/types";
import { ApiError } from "@/shared/api/ApiError";
import { isPermissionLossError } from "@/shared/api/errorMessage";
import { useFormat, type FormatState } from "@/shared/format/useFormat";
import { useBlobDownload } from "@/shared/hooks/useBlobDownload";
import { useInView } from "@/shared/hooks/useInView";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { List } from "@/shared/ui/List";
import { Spinner } from "@/shared/ui/Spinner";
import { toastError } from "@/shared/ui/sonner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/ui/table";
import { assistantReportErrorMessage } from "../errors";
import { ActionCardFrame, CardFooter } from "./AssistantActionCard";

const reportUnavailableCode = "Assistant.Report.Unavailable";

const isNumeric = (column: AssistantReportColumnResponse) => column.type === "number" || column.type === "currency";

type HasText = (key: string) => boolean;

/// El texto de una celda: el día civil o el momento (`…Z`) en el formato de quien mira, el sí o no, el número con sus decimales,
/// el valor de un enum con su texto (`reportCard.values.<dataset>.<columna>.<valor>`); lo demás, tal como llega. Una celda
/// vacía es la raya de «sin dato».
function cellText(value: unknown, column: AssistantReportColumnResponse, dataset: string, format: FormatState, t: TFunction<"assistant">, has: HasText): string {
  if (value === null || value === undefined || value === "") return format.formatEmpty();
  if (typeof value === "boolean") return format.formatBoolean(value);
  if (typeof value === "number") return Number.isInteger(value) ? format.formatInteger(value) : format.formatDecimal(value, 2);
  if (typeof value === "string") {
    if (column.type === "date") return value.endsWith("Z") ? format.formatDateTime(value) : format.formatDate(value);
    if (column.type === "number") return format.formatDecimalText(value);
    // Un valor que esta versión no conoce (un dataset o un valor nuevo del back) se ve como llega, nunca su clave.
    if (column.type === "enum") {
      const key = `reportCard.values.${dataset}.${column.key}.${value}`;
      return has(key) ? t(key) : value;
    }
    return value;
  }
  return String(value);
}

/// El motivo de «ya no disponible»: el del dataset, el común o, si es un motivo que esta versión no conoce (dos versiones
/// conviven en un despliegue), ninguno: queda «Este reporte ya no está disponible», sin la clave cruda.
function unavailableText(report: AssistantReportResponse, t: TFunction<"assistant">, has: HasText): string | undefined {
  const reason = report.unavailable;
  if (!reason) return undefined;
  const specific = `reportCard.datasets.${report.dataset}.${reason}`;
  if (has(specific)) return t(specific);
  const common = `reportCard.reasons.${reason}`;
  return has(common) ? t(common) : undefined;
}

interface ReportRowsProps { report: AssistantReportResponse; label: string; has: HasText }

// Una tabla de columnas que llegan con el reporte, sin una principal: por eso no es un `DataTable`. Recibe el foco para
// desplazarla con el teclado si tiene más columnas de las que entran.
function ReportTable({ report, label, has }: ReportRowsProps) {
  const { t } = useTranslation("assistant");
  const format = useFormat();
  return <Table tabIndex={0} aria-label={label} className="border-collapse">
    <TableHeader>
      <TableRow className="hover:bg-transparent">{report.columns.map((column) => <TableHead key={column.key} scope="col"
        className={cn("h-auto min-h-0 border-b border-[var(--borde)] bg-[var(--s2)] px-4 py-2.5 text-[0.8125rem] whitespace-nowrap", isNumeric(column) && "text-right")}>{column.label}</TableHead>)}</TableRow>
    </TableHeader>
    <TableBody>
      {report.rows.map((row, index) => <TableRow key={index} className="border-b-0 even:bg-transparent hover:bg-transparent [&:last-child>td]:border-b-0">
        {report.columns.map((column, cell) => <TableCell key={column.key}
          className={cn("border-b border-[var(--borde)] px-4 py-3 text-[var(--t1)]", cell === 0 && "font-medium", isNumeric(column) && "text-right tabular-nums")}>
          {cellText(row[cell], column, report.dataset, format, t, has)}
        </TableCell>)}
      </TableRow>)}
    </TableBody>
  </Table>;
}

// En el teléfono (M-V2G-Reporte), cada fila se lee entera sin desplazar de costado: la primera columna encabeza y las demás
// van debajo, de a dos, con su nombre.
function ReportRows({ report, label, has }: ReportRowsProps) {
  const { t } = useTranslation("assistant");
  const format = useFormat();
  const [first, ...others] = report.columns;
  return <List label={label} className="divide-y divide-[var(--borde)]">
    {report.rows.map((row, index) => <li key={index} className="flex flex-col gap-2 px-4 py-3">
      <strong className="font-semibold [overflow-wrap:anywhere]"><span className="sr-only">{first.label}{": "}</span>{cellText(row[0], first, report.dataset, format, t, has)}</strong>
      <DetailGrid layout="stacked" items={others.map((column, cell) => ({
        key: column.key, compact: true, label: column.label, value: cellText(row[cell + 1], column, report.dataset, format, t, has),
      }))} />
    </li>)}
  </List>;
}

/**
 * La tarjeta de un reporte del asistente en el hilo (F044 y F124, ADR 0074 pilar 2, D2): lee el reporte del servidor con
 * los permisos de ahora y muestra su nombre, las primeras filas, «3 de 28 filas» y las dos descargas, que se arman en el momento
 * con `POST …/export`; o «ya no disponible» con su motivo, «cargando» o el error con «Reintentar».
 */
export function AssistantReportCard({ report: summary, scope }: { report: AssistantMessageReportResponse; scope: AssistantScope }) {
  const { t, i18n } = useTranslation("assistant");
  const format = useFormat();
  const phone = useMediaQuery("(max-width: 767px)", { ignorePrint: true });
  const client = useQueryClient();
  const queryKey = assistantReportQueryKey(scope, summary.id);
  const has: HasText = (key) => i18n.exists(key, { ns: "assistant" });
  // Cada lectura corre la agregación en la base: la tarjeta la pide recién cuando se ve, no todas las de la conversación
  // al abrirla, y no la vuelve a pedir con cada foco de la ventana.
  const [frame, seen] = useInView<HTMLDivElement>();
  const query = useQuery({
    queryKey,
    queryFn: ({ signal }) => fetchAssistantReport(scope, summary.id, signal),
    enabled: seen,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
    // El error de la lectura lo dice la tarjeta, con «Reintentar»: sin el aviso emergente genérico, que lo diría dos veces.
    meta: { silent: true },
  });

  // La tarjeta dice sus propios errores: el 409 del tope o de «ya no disponible» y el 503 del tiempo agotado traen su texto.
  const exportFile = useBlobDownload((format: AssistantReportExportFormat, signal) => exportAssistantReport(scope, summary.id, format, signal));
  const download = (format: AssistantReportExportFormat) => exportFile.start(format, {
    onError: (error) => {
      // Sin el permiso o ya no disponible: se vuelve a leer el reporte y la tarjeta pasa a decir por qué.
      if (isPermissionLossError(error) || (error instanceof ApiError && error.code === reportUnavailableCode)) {
        void client.invalidateQueries({ queryKey });
      }
      toastError(assistantReportErrorMessage(error, t));
    },
  });

  const name = t("reportCard.name");
  const report = query.data;
  // El nombre viaja con el mensaje: la tarjeta lo dice también mientras carga o si falla la lectura.
  const subject = summary.title ?? undefined;
  const buttonSize = phone ? "lg" : "sm";
  if (!report) {
    if (query.isError) {
      return <ActionCardFrame name={name} subject={subject} icon={FileSpreadsheet} footer={<CardFooter
        action={<Button type="button" variant="outline" size={buttonSize} pending={query.isFetching} onClick={() => void query.refetch()}>{t("retry")}</Button>}>
        <span role="alert" className="inline-flex min-w-0 items-center gap-1.5 text-[var(--peligro-tx)]">
          <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-[var(--peligro-tx)]" />{t("reportCard.failed")}
        </span>
      </CardFooter>} />;
    }
    return <ActionCardFrame name={name} subject={subject} icon={FileSpreadsheet}
      body={<div ref={frame} aria-hidden="true" className="flex flex-col gap-2.5 p-4 [&>span]:block [&>span]:h-2.5 [&>span]:rounded-[0.1875rem] [&>span]:bg-[var(--s3)]">
        <span /><span className="w-[86%]" /><span className="w-[72%]" /><span className="w-[80%]" />
      </div>}
      footer={<span role="status" className="inline-flex items-center gap-1.5">
        <Spinner decorative className="inline-flex shrink-0 [&>span]:size-3 [&>span]:border-[var(--borde2)]" />{t("reportCard.loading")}
      </span>} />;
  }

  const title = report.title ?? undefined;
  if (report.unavailable) {
    const reason = unavailableText(report, t, has);
    return <ActionCardFrame name={name} subject={title} icon={FileSpreadsheet} body={<div className="flex flex-col items-center gap-1.5 px-4 py-6 text-center">
      <span className="mb-1.5 inline-flex size-11 items-center justify-center rounded-xl bg-[var(--marca-t)] text-[var(--marca-tx)]"><Lock aria-hidden="true" className="size-5" /></span>
      <strong className="text-[0.9375rem] font-semibold text-balance">{t("reportCard.unavailable")}</strong>
      {reason ? <span className="text-balance text-[var(--t2)]">{reason}</span> : null}
    </div>} />;
  }

  const exporting = exportFile.isPending;
  const total = format.formatInteger(report.totalRows);
  const Rows = phone ? ReportRows : ReportTable;
  return <ActionCardFrame name={name} subject={title} icon={FileSpreadsheet}
    body={report.columns.length > 0 && (report.rows.length > 0 || !phone) ? <Rows report={report} label={t("reportCard.rows")} has={has} /> : undefined}
    footer={<div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
      <span className="min-w-0">{report.rows.length < report.totalRows
        ? t("reportCard.partial", { count: report.totalRows, shown: format.formatInteger(report.rows.length), total })
        : t("reportCard.total", { count: report.totalRows, total })}</span>
      {report.canExport !== false && <span className="flex shrink-0 gap-2">
        {(["xlsx", "csv"] as const).map((file) => <Button key={file} type="button" variant="outline" size={buttonSize} disabled={exporting}
          aria-label={t(file === "xlsx" ? "reportCard.downloadXlsx" : "reportCard.downloadCsv")}
          pending={exporting && exportFile.variables === file} onClick={() => download(file)}>{t(`reportCard.${file}`)}</Button>)}
      </span>}
    </div>} />;
}
