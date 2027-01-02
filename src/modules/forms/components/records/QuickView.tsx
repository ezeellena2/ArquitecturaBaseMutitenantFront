import { useCallback, useContext, useEffect, useState } from "react";
import { Pencil } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { useFormat } from "@/shared/format/useFormat";
import { usePanelArrowKeys } from "@/shared/hooks/usePanelArrowKeys";
import { Button } from "@/shared/ui/button";
import { EmptyState } from "@/shared/ui/EmptyState";
import { IconButton } from "@/shared/ui/IconButton";
import { ConversationIcon, MaximizeIcon } from "@/shared/ui/icons";
import { SidePanel } from "@/shared/ui/SidePanel";
import { TooltipProvider } from "@/shared/ui/tooltip";
import type { FormApprovalDetail, FormRecordFiltersRequest, SearchFormRecordsRequest } from "../../api/types";
import { FormRecordScopeContext, FormRecordWriteScopeContext } from "../../hooks/formRecordScope";
import { useRecordReading } from "../../hooks/useRecordReading";
import { useRecordWorkflow } from "../../hooks/useRecordWorkflow";
import { approvalFullHref, quickViewHref, recordFullHref, recordLinkState } from "../../lib/recordFilters";
import { recordAnsweredLine, recordConversationHref } from "../../lib/recordForm";
import { RecordActivity } from "./RecordActivity";
import { RecordCorrection } from "./RecordCorrection";
import { RecordForm, RecordLoadingBars } from "./RecordForm";
import { RecordIconLink, RecordNavButtons, RecordNavError } from "./RecordNavigation";
import { RecordOrigin } from "./RecordOrigin";
import { RecordRevisionNotice, RecordRevisionStatus } from "./RecordRevision";
import { RecordVoidMenu } from "./VoidDialog";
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
    /** La tarea que se está corrigiendo o decidiendo, o `null`: la cola no la retira mientras tanto. */
    onHold: (task: FormApprovalDetail | null) => void;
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
  const writeScope = useContext(FormRecordWriteScopeContext);
  const navigate = useNavigate();
  const location = useLocation();
  const [tab, setTab] = useState<"response" | "activity">("response");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [changedId, setChangedId] = useState<string | null>(null);
  const [voiding, setVoiding] = useState(false);
  const reading = useRecordReading({ scopeKey, formId, recordId, apiSort, apiFilters, navigationReady: !approval });
  const { detail, navigation, notFound, loadError } = reading;
  const editing = editingId !== null && detail?.id === editingId;
  // Al pasar a otra respuesta, la corrección era de la anterior.
  if (editingId !== null && detail && !editing) setEditingId(null);
  const { workflow, task, deciding, setDeciding, forbidden, deliveryHistory } = useRecordWorkflow(formId, recordId ?? "",
    !editing && !reading.forbidden && scope === "all" && detail?.state != null, approval?.task);
  const onHold = approval?.onHold;
  const held = editing || voiding ? approval?.task ?? null : deciding;
  useEffect(() => {
    onHold?.(held);
    return () => onHold?.(null);
  }, [held, onHold]);
  const open = recordId !== null && !reading.forbidden && !forbidden;
  const close = useCallback(() => {
    setTab("response");
    setEditingId(null);
    onClose();
  }, [onClose]);

  const previousId = approval ? approval.previousId : reading.previousId;
  const nextId = approval ? approval.nextId : reading.nextId;
  const navigationError = approval ? approval.error : reading.navigationError;
  usePanelArrowKeys(open && !editing, previousId ? () => onSelectRecord(previousId) : null, nextId ? () => onSelectRecord(nextId) : null);

  if (!open) return null;

  const number = detail?.displayNumber ?? knownNumber;
  const chatHref = detail && detail.channel !== "web" ? recordConversationHref(detail.conversationId, detail.conversationInbox) : null;
  const currentView = approval ? "?vista=todas" : currentSearch;
  const changed = changedId !== null && changedId === recordId || location.state?.correctionChangedId === recordId;
  const updated = location.state?.correctionUpdatedId === recordId;
  const retired = detail?.state === "Superseded" || detail?.state === "Voided" || Boolean(detail?.supersededBy);
  const canCorrect = detail?.canCorrect && !retired;
  // La respuesta como quedó: fuera de la cola, que ya no la tiene, o en la corrección que la reemplazó. Al pasar a otra, la
  // corrección sigue a la vista hasta que llega: no se ve antes la reemplazada.
  const showChanged = (id: string) => {
    setChangedId(recordId);
    if (approval || id !== recordId) void navigate(quickViewHref(formId, id, currentView), { replace: true, state: { correctionChangedId: recordId } });
    else setEditingId(null);
  };
  const openCurrent = (id: string) => {
    setChangedId(null);
    void navigate(quickViewHref(formId, id, currentView), { replace: true, state: { correctionUpdatedId: id } });
  };
  /** Cerró el aviso de que otra persona la cambió mientras escribía: ve la versión actual. La cola ya no tiene la anterior. */
  const showLatest = () => {
    if (detail?.supersededBy) openCurrent(detail.supersededBy);
    else if (approval) void navigate(quickViewHref(formId, recordId, currentView), { replace: true });
  };
  if (editing && detail) return <RecordCorrection key={detail.id} formId={formId} scope={writeScope} detail={detail} compact
    onCancel={() => setEditingId(null)}
    onChanged={({ recordId: currentId, replaced }) => {
      if (replaced) openCurrent(currentId);
      else {
        showChanged(recordId);
        if (!approval) reading.retry();
      }
    }}
    onSeeNew={showChanged}
    onSaved={(result) => {
      setEditingId(null);
      setChangedId(null);
      setTab("response");
      void navigate(quickViewHref(formId, result.recordId, currentView), { replace: true });
    }}
    shell={({ title, versionNumber, banner, content, actions, onCancel }) => <SidePanel open onClose={onCancel} label={title}
      title={<span className="font-semibold">{title}{" "}<span className="text-xs font-medium text-[var(--t2)]">
        {t("forms:recordDetail.version", { n: format.formatInteger(versionNumber) })}</span></span>}
      headerActions={actions} subheader={recordAnsweredLine(detail, t, format)} showCloseButton={false}>
      <div className="flex flex-col gap-3">{banner}{content}</div>
    </SidePanel>} />;

  // En su propio renglón: al lado de los botones aplastaba el número.
  const navError = navigationError && !notFound
    ? <RecordNavError error={navigationError} onRetry={approval?.retry ?? reading.retryNavigation} /> : null;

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
          {canCorrect ? <IconButton label={t("forms:correction.open")} onClick={() => { setEditingId(detail.id); setTab("response"); }}>
            <Pencil className="size-4" aria-hidden="true" />
          </IconButton> : null}
          <RecordIconLink to={approval ? approvalFullHref(formId, recordId, approval.taskId, currentSearch) : recordFullHref(formId, recordId, currentSearch)} state={recordLinkState(number)}
            label={t("forms:recordDetail.openFull")} icon={MaximizeIcon} />
          {chatHref ? <RecordIconLink to={chatHref} label={t("forms:recordDetail.openConversation")} icon={ConversationIcon} /> : null}
          <RecordNavButtons previousId={previousId} nextId={nextId} onSelect={onSelectRecord} keyboardHint />
          <RecordVoidMenu detail={detail} formId={formId} scope={writeScope} onVoided={close} onChanged={showLatest} onHold={setVoiding} />
        </TooltipProvider>
      )}
      closeTooltip={t("forms:recordDetail.closeTooltip")}
      subheader={detail ? <div className="space-y-2">
        {navError}
        <p>{recordAnsweredLine(detail, t, format)}</p>
        <RecordRevisionStatus detail={detail} />
        {!retired && <WorkflowStatus approval={workflow?.approval} />}
        {(!retired || deciding !== null) && task ? <Workflow key={task.taskId} formId={formId} task={task} canRead recordChanged={retired}
          onDeciding={setDeciding} onDecided={approval ? close : undefined} onRecordChanged={showLatest} /> : null}
        <RecordRevisionNotice detail={detail} formId={formId} scope={scope} currentSearch={currentView} changed={changed} updated={updated} />
      </div> : navError}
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
          { value: "response", label: t("forms:recordDetail.tabs.response"), content: <div className="grid gap-3">
            <RecordForm detail={detail} formId={formId} scopeKey={scopeKey} compact />
            <RecordOrigin key={detail.id} detail={detail} />
          </div> },
          { value: "activity", label: t("forms:recordDetail.tabs.activity"), content: <RecordActivity key={detail.id} detail={detail} formId={formId} workflow={workflow} deliveryHistory={deliveryHistory} /> },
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
