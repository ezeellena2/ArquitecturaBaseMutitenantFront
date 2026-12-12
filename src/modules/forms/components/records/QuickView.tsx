import { useCallback, useContext, useState } from "react";
import { useTranslation } from "react-i18next";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { useFormat } from "@/shared/format/useFormat";
import { Button } from "@/shared/ui/button";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ConversationIcon, MaximizeIcon } from "@/shared/ui/icons";
import { SidePanel } from "@/shared/ui/SidePanel";
import { TooltipProvider } from "@/shared/ui/tooltip";
import type { FormApprovalDetail, FormRecordFiltersRequest, SearchFormRecordsRequest } from "../../api/types";
import { FormRecordScopeContext } from "../../hooks/formRecordScope";
import { useRecordArrowKeys, useRecordReading } from "../../hooks/useRecordReading";
import { useRecordWorkflow } from "../../hooks/useRecordWorkflow";
import { approvalFullHref, recordFullHref, recordLinkState } from "../../lib/recordFilters";
import { recordAnsweredLine, recordConversationHref } from "../../lib/recordForm";
import { RecordActivity } from "./RecordActivity";
import { RecordForm, RecordLoadingBars } from "./RecordForm";
import { RecordIconLink, RecordNavButtons, RecordNavError } from "./RecordNavigation";
import { Workflow, WorkflowStatus } from "./Workflow";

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
  readonly approval?: {
    taskId: string;
    task: FormApprovalDetail;
    previousId: string | null;
    nextId: string | null;
    positionText: string | undefined;
    error: unknown;
    retry: () => void;
  };
}

/**
 * La vista rápida al costado de la planilla (tablero FRM-Respuesta): en el renglón del título, el número con su versión,
 * «Abrir en pantalla completa» y «Abrir conversación» (solo con la conversación, en su bandeja) como íconos con su
 * tooltip, ↑ ↓ (también con el teclado) y la ✕ (también Esc); debajo, la línea gris de quién y cuándo y las pestañas
 * «Respuesta», con la respuesta leída como el formulario, y «Actividad», en recuadros; al pie, «2 de 4».
 */
export function QuickView({ scopeKey, formId, recordId, knownNumber, currentSearch, apiSort, apiFilters, onSelectRecord, onClose, approval }: QuickViewProps) {
  const { t } = useTranslation(["forms", "common"]);
  const format = useFormat();
  const scope = useContext(FormRecordScopeContext);
  const [tab, setTab] = useState<"response" | "activity">("response");
  const reading = useRecordReading({ scopeKey, formId, recordId, apiSort, apiFilters, navigationReady: !approval });
  const { detail, navigation, notFound, loadError } = reading;
  const { workflow, task, forbidden } = useRecordWorkflow(formId, recordId ?? "", !reading.forbidden && scope === "all" && detail?.state != null, approval?.task);
  const open = recordId !== null && !reading.forbidden && !forbidden;
  const close = useCallback(() => {
    setTab("response");
    onClose();
  }, [onClose]);

  const previousId = approval ? approval.previousId : reading.previousId;
  const nextId = approval ? approval.nextId : reading.nextId;
  const navigationError = approval ? approval.error : reading.navigationError;
  useRecordArrowKeys(open, previousId, nextId, onSelectRecord);

  if (!open) return null;

  const number = detail?.displayNumber ?? knownNumber;
  const chatHref = detail && detail.channel !== "web" ? recordConversationHref(detail.conversationId, detail.conversationInbox) : null;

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
          <RecordIconLink to={approval ? approvalFullHref(formId, recordId, approval.taskId) : recordFullHref(formId, recordId, currentSearch)} state={recordLinkState(number)}
            label={t("forms:recordDetail.openFull")} icon={MaximizeIcon} />
          {chatHref ? <RecordIconLink to={chatHref} label={t("forms:recordDetail.openConversation")} icon={ConversationIcon} /> : null}
          {navigationError ? <RecordNavError error={navigationError} onRetry={approval?.retry ?? reading.retryNavigation} /> : null}
          <RecordNavButtons previousId={previousId} nextId={nextId} onSelect={onSelectRecord} keyboardHint />
        </TooltipProvider>
      )}
      closeTooltip={t("forms:recordDetail.closeTooltip")}
      subheader={detail ? <div className="space-y-2">
        {recordAnsweredLine(detail, t, format)}
        <WorkflowStatus approval={workflow?.approval} />
        {task ? <Workflow key={task.taskId} formId={formId} task={task} canRead onDecided={approval ? close : undefined} /> : null}
      </div> : null}
      footer={approval ? approval.positionText : detail && navigation
        ? t("forms:recordDetail.position", { position: format.formatInteger(navigation.position), total: format.formatInteger(navigation.total) })
        : null}
      returnFocusTo={() => document.querySelector<HTMLElement>(approval
        ? `[data-approval-link="${CSS.escape(approval.taskId)}"] button` : `[data-record-link="${CSS.escape(recordId)}"]`)}
      tabs={detail ? {
        label: t("forms:recordDetail.tabsLabel"),
        value: tab,
        onValueChange: (next) => setTab(next === "activity" ? "activity" : "response"),
        items: [
          { value: "response", label: t("forms:recordDetail.tabs.response"), content: <RecordForm detail={detail} formId={formId} scopeKey={scopeKey} compact /> },
          { value: "activity", label: t("forms:recordDetail.tabs.activity"), content: <RecordActivity key={detail.id} detail={detail} formId={formId} workflow={workflow} /> },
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
      ) : <RecordLoadingBars className="py-1" />}
    </SidePanel>
  );
}
