import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { useFormat } from "@/shared/format/useFormat";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ConversationIcon, MaximizeIcon } from "@/shared/ui/icons";
import { loadingBlock } from "@/shared/ui/PageLoading";
import { SidePanel } from "@/shared/ui/SidePanel";
import { TooltipProvider } from "@/shared/ui/tooltip";
import type { FormRecordFiltersRequest, SearchFormRecordsRequest } from "../../api/types";
import { useRecordArrowKeys, useRecordReading } from "../../hooks/useRecordReading";
import { recordFullHref } from "../../lib/recordFilters";
import { recordAnsweredLine, recordConversationHref } from "../../lib/recordForm";
import { RecordActivity } from "./RecordActivity";
import { RecordForm } from "./RecordForm";
import { RecordIconLink, RecordNavButtons } from "./RecordNavigation";

/** Mientras carga (tablero FRM-Respuesta, .esq): renglones de carga en lugar de la línea gris, las pestañas y las zonas. */
const loadingBars = ["w-[60%]", "w-[85%]", "w-[72%]", "w-[90%]", "w-[66%]"] as const;

export interface QuickViewProps {
  readonly scopeKey: string;
  readonly formId: string;
  /** La respuesta abierta (`?respuesta=`); sin ella, el panel está cerrado. */
  readonly recordId: string | null;
  /** El número de la fila, si está en la página, para que la banda lo diga mientras carga. */
  readonly knownNumber?: string;
  readonly currentSearch: string;
  readonly apiSort: Pick<SearchFormRecordsRequest, "sort" | "sortFieldId" | "sortCatalogFieldId">;
  readonly apiFilters: FormRecordFiltersRequest | undefined;
  readonly onSelectRecord: (recordId: string) => void;
  readonly onClose: () => void;
}

/**
 * La vista rápida al costado de la planilla (tablero FRM-Respuesta): en el renglón del título, el número con su versión,
 * «Abrir en pantalla completa» y «Abrir conversación» (solo con la conversación, en su bandeja) como íconos con su
 * tooltip, ↑ ↓ (también con el teclado) y la ✕ (también Esc); debajo, la línea gris de quién y cuándo y las pestañas
 * «Respuesta», con la respuesta leída como el formulario, y «Actividad», en recuadros; al pie, «2 de 4».
 */
export function QuickView({ scopeKey, formId, recordId, knownNumber, currentSearch, apiSort, apiFilters, onSelectRecord, onClose }: QuickViewProps) {
  const { t } = useTranslation(["forms", "common"]);
  const format = useFormat();
  const [tab, setTab] = useState<"response" | "activity">("response");
  const reading = useRecordReading({ scopeKey, formId, recordId, apiSort, apiFilters });
  const { detail, navigation, notFound, loadError } = reading;
  const open = recordId !== null && !reading.forbidden;
  const close = useCallback(() => {
    setTab("response");
    onClose();
  }, [onClose]);

  useRecordArrowKeys(open, reading.previousId, reading.nextId, onSelectRecord);

  if (!open) return null;

  const number = detail?.displayNumber ?? knownNumber;
  const chatHref = detail ? recordConversationHref(detail.conversationId, detail.conversationInbox) : null;

  return (
    <SidePanel
      open
      onClose={close}
      label={detail ? t("forms:recordDetail.dialogLabel", { number: detail.displayNumber }) : t("forms:recordDetail.screen")}
      title={notFound || !number ? null : (
        <span className="inline-flex flex-wrap items-baseline gap-x-2.5">
          <strong className="text-[1.0625rem] font-bold tabular-nums">{number}</strong>
          {detail ? <span className="text-[0.8125rem] font-medium text-[var(--t2)]">
            {t("forms:recordDetail.version", { n: format.formatInteger(detail.versionNumber) })}
          </span> : null}
        </span>
      )}
      headerActions={notFound ? null : (
        <TooltipProvider>
          <RecordIconLink to={recordFullHref(formId, recordId, currentSearch)} label={t("forms:recordDetail.openFull")} icon={MaximizeIcon} />
          {chatHref ? <RecordIconLink to={chatHref} label={t("forms:recordDetail.openConversation")} icon={ConversationIcon} /> : null}
          <RecordNavButtons previousId={reading.previousId} nextId={reading.nextId} onSelect={onSelectRecord} keyboardHint />
        </TooltipProvider>
      )}
      closeTooltip={t("forms:recordDetail.closeTooltip")}
      subheader={detail ? recordAnsweredLine(detail, t, format) : null}
      footer={detail && navigation
        ? t("forms:recordDetail.position", { position: format.formatInteger(navigation.position), total: format.formatInteger(navigation.total) })
        : null}
      returnFocusTo={() => document.querySelector<HTMLElement>(`[data-record-link="${CSS.escape(recordId)}"]`)}
      tabs={detail ? {
        label: t("forms:recordDetail.tabsLabel"),
        value: tab,
        onValueChange: (next) => setTab(next === "activity" ? "activity" : "response"),
        items: [
          { value: "response", label: t("forms:recordDetail.tabs.response"), content: <RecordForm detail={detail} /> },
          { value: "activity", label: t("forms:recordDetail.tabs.activity"), content: <RecordActivity detail={detail} /> },
        ],
      } : undefined}
    >
      {notFound ? (
        <div className="flex min-h-full flex-col items-center justify-center gap-3 text-center">
          <strong className="text-[0.9375rem] font-semibold">{t("forms:recordDetail.notFound")}</strong>
          <Button type="button" variant="outline" onClick={close}>{t("forms:recordDetail.backToGrid")}</Button>
        </div>
      ) : loadError ? (
        <EmptyState framed={false} title={t("forms:recordDetail.loadError")} description={apiErrorMessage(loadError, t)}
          action={<Button type="button" variant="outline" onClick={reading.retry}>{t("common:actions.retry")}</Button>} />
      ) : (
        <div role="status" aria-label={t("common:states.loading")} className="flex flex-col gap-3.5 py-1">
          {loadingBars.map((width) => <span key={width} className={cn(loadingBlock, "h-3", width)} />)}
        </div>
      )}
    </SidePanel>
  );
}
