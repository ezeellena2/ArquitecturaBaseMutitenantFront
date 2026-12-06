import { useEffect, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import type { AssistantScope } from "@/modules/assistant/api/assistant";
import { assistantReportQueryKey, fetchAssistantReport } from "@/modules/assistant/api/assistant";
import { exportAssistantReport } from "@/modules/assistant/api/export";
import type {
  AssistantMessageReportResponse, AssistantReportColumnResponse, AssistantReportExportFormat, AssistantReportResponse,
} from "@/modules/assistant/api/types";
import { ApiError } from "@/shared/api/ApiError";
import { apiErrorMessage, isPermissionLossError } from "@/shared/api/errorMessage";
import { useFormat, type FormatState } from "@/shared/format/useFormat";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { saveBlobAs } from "@/shared/lib/saveFile";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { toastError } from "@/shared/ui/sonner";
import { ActionCardFrame, CardStatus } from "./AssistantActionCard";

const buttonClass = "h-6 px-2.5 text-[0.8125rem]";
const reportUnavailableCode = "Assistant.Report.Unavailable";

const isNumeric = (column: AssistantReportColumnResponse) => column.type === "number" || column.type === "currency";

/// El texto de una celda: el día civil o el momento (`…Z`) en el formato de quien mira, el sí o no, el número con sus decimales;
/// lo demás, tal como llega. Una celda vacía es la raya de «sin dato».
function cellText(value: unknown, column: AssistantReportColumnResponse, format: FormatState): string {
  if (value === null || value === undefined || value === "") return format.formatEmpty();
  if (typeof value === "boolean") return format.formatBoolean(value);
  if (typeof value === "number") return Number.isInteger(value) ? format.formatInteger(value) : format.formatDecimal(value, 2);
  if (typeof value === "string") {
    if (column.type === "date") return value.endsWith("Z") ? format.formatDateTime(value) : format.formatDate(value);
    return value;
  }
  return String(value);
}

function unavailableText(report: AssistantReportResponse, t: TFunction<"assistant">, has: (key: string) => boolean): string | undefined {
  const reason = report.unavailable;
  if (!reason) return undefined;
  const specific = `reportCard.datasets.${report.dataset}.${reason}`;
  return has(specific) ? t(specific) : t(`reportCard.reasons.${reason}`);
}

function ReportTable({ report, label }: { report: AssistantReportResponse; label: string }) {
  const format = useFormat();
  return <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={label}>
    <table className="w-full border-collapse">
      <thead>
        <tr>{report.columns.map((column) => <th key={column.key} scope="col"
          className={cn("border-b border-[var(--borde)] px-3 py-1.5 text-left font-semibold whitespace-nowrap text-[var(--t2)]", isNumeric(column) && "text-right")}>{column.label}</th>)}</tr>
      </thead>
      <tbody>
        {report.rows.map((row, index) => <tr key={index} className="[&:last-child>td]:border-b-0">
          {report.columns.map((column, cell) => <td key={column.key}
            className={cn("border-b border-[var(--borde)] px-3 py-1.5 whitespace-nowrap text-[var(--t1)]", isNumeric(column) && "text-right tabular-nums")}>
            {cellText(row[cell], column, format)}
          </td>)}
        </tr>)}
      </tbody>
    </table>
  </div>;
}

/**
 * La tarjeta de un reporte del asistente en el hilo (Asistente-Org-Reporte, ADR 0074 pilar 2, D2): lee el reporte del servidor con
 * los permisos de ahora y muestra su nombre, las primeras filas, «N filas en total» y las dos descargas, que se arman en el momento
 * con `POST …/export`; o «ya no disponible» con su motivo, «cargando» o el error con «Reintentar».
 */
export function AssistantReportCard({ report: summary, scope }: { report: AssistantMessageReportResponse; scope: AssistantScope }) {
  const { t, i18n } = useTranslation("assistant");
  const format = useFormat();
  const phone = useMediaQuery("(max-width: 767px)", { ignorePrint: true });
  const client = useQueryClient();
  const queryKey = assistantReportQueryKey(scope, summary.id);
  // Las filas se calculan en la base en cada lectura: no se vuelven a pedir con cada foco de la ventana.
  const query = useQuery({
    queryKey,
    queryFn: ({ signal }) => fetchAssistantReport(scope, summary.id, signal),
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });

  const lifetime = useRef<AbortController | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    lifetime.current = controller;
    return () => controller.abort();
  }, []);
  const running = useRef(false);
  // La tarjeta dice sus propios errores (`handlesError`): el 409 del tope o de «ya no disponible» trae su texto.
  const exportMutation = useMutation({
    mutationFn: (format: AssistantReportExportFormat) => exportAssistantReport(scope, summary.id, format, lifetime.current?.signal),
    meta: { handlesError: true },
  });

  const download = (format: AssistantReportExportFormat) => {
    const signal = lifetime.current?.signal;
    if (running.current || !signal || signal.aborted) return;
    running.current = true;
    exportMutation.mutate(format, {
      onSuccess: ({ blob, fileName }) => {
        if (!signal.aborted) saveBlobAs(blob, fileName, { signal });
      },
      onError: (error) => {
        if (signal.aborted) return;
        // Sin el permiso o ya no disponible: se vuelve a leer el reporte y la tarjeta pasa a decir por qué.
        if (isPermissionLossError(error) || (error instanceof ApiError && error.code === reportUnavailableCode)) {
          void client.invalidateQueries({ queryKey });
        }
        toastError(apiErrorMessage(error, t));
      },
      onSettled: () => {
        running.current = false;
      },
    });
  };

  const name = t("reportCard.name");
  const report = query.data;
  if (!report) {
    if (query.isError) {
      return <ActionCardFrame name={name} phone={phone} footer={<span className="flex items-center gap-2">
        <span role="alert" className="min-w-0 flex-1 text-[var(--peligro-tx)]">{t("reportCard.failed")}</span>
        <Button type="button" variant="outline" size={phone ? "lg" : "sm"} className={phone ? undefined : buttonClass} pending={query.isFetching}
          onClick={() => void query.refetch()}>{t("retry")}</Button>
      </span>} />;
    }
    return <ActionCardFrame name={name} phone={phone}
      body={<div aria-hidden="true" className="flex flex-col gap-2 border-b border-[var(--borde)] p-3 [&>span]:block [&>span]:h-2.5 [&>span]:rounded-[3px] [&>span]:bg-[var(--s3)]">
        <span /><span className="w-[86%]" /><span className="w-[72%]" /><span className="w-[80%]" />
      </div>}
      footer={<span role="status">{t("reportCard.loading")}</span>} />;
  }

  const title = report.title ?? undefined;
  if (report.unavailable) {
    return <ActionCardFrame name={name} subject={title} phone={phone}
      footer={<CardStatus tone="neutral" label={t("reportCard.unavailable")} detail={unavailableText(report, t, (key) => i18n.exists(key, { ns: "assistant" }))} />} />;
  }

  const exporting = exportMutation.isPending;
  return <ActionCardFrame name={name} subject={title} phone={phone}
    body={report.columns.length > 0 ? <ReportTable report={report} label={t("reportCard.rows")} /> : undefined}
    footer={<span className={cn("flex gap-2", phone ? "flex-col items-start" : "items-center")}>
      <span className="min-w-0 flex-1">{t("reportCard.total", { count: report.totalRows, total: format.formatInteger(report.totalRows) })}</span>
      <span className="flex shrink-0 flex-wrap gap-1.5">
        <Button type="button" size={phone ? "lg" : "sm"} className={phone ? undefined : buttonClass} disabled={exporting}
          pending={exporting && exportMutation.variables === "xlsx"} onClick={() => download("xlsx")}>{t("reportCard.downloadXlsx")}</Button>
        <Button type="button" variant="outline" size={phone ? "lg" : "sm"} className={phone ? undefined : buttonClass} disabled={exporting}
          pending={exporting && exportMutation.variables === "csv"} onClick={() => download("csv")}>{t("reportCard.downloadCsv")}</Button>
      </span>
    </span>} />;
}
