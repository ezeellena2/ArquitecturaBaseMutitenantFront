import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { apiErrorMessage, isNotFoundError } from "@/shared/api/errorMessage";
import { useFormat } from "@/shared/format/useFormat";
import { useBreadcrumbLeaf } from "@/shared/hooks/useBreadcrumbLeaf";
import { cn } from "@/shared/lib/utils";
import type { ModuleContentProps } from "@/shared/modules/types";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Button } from "@/shared/ui/button";
import { EmptyState } from "@/shared/ui/EmptyState";
import { Page } from "@/shared/ui/Page";
import { fetchFormRecordColumns, formRecordColumnsQueryKey } from "../api/records";
import type { FormRecordColumnResponse } from "../api/types";
import { RecordActivitySection } from "../components/records/RecordActivity";
import { RecordForm, RecordLoadingBars } from "../components/records/RecordForm";
import { RecordDownloadMenu } from "../components/records/RecordFiles";
import { RecordNavButtons, RecordNavError } from "../components/records/RecordNavigation";
import { Workflow, WorkflowStatus } from "../components/records/Workflow";
import { clearFormRecordState, rememberRecordReturn, useFormRecordViewState } from "../hooks/useFormRecordViewState";
import { FormRecordScopeContext } from "../hooks/formRecordScope";
import { approvalPosition, useFormApprovalReading } from "../hooks/useFormApprovalReading";
import { useRecordReading } from "../hooks/useRecordReading";
import { useRecordWorkflow } from "../hooks/useRecordWorkflow";
import { cachedFormSummary } from "../lib/formTabs";
import {
  buildFormRecordFilters,
  approvalFullHref,
  readRecordLinkState,
  recordFullHref,
  recordLinkState,
  recordScopeKey,
  recordsReturnHref,
  toApiRecordSort,
} from "../lib/recordFilters";
import { recordAnsweredLine, recordConversationHref } from "../lib/recordForm";
import { canDecideFormApprovals, canManageFormRules, canReadFormRecords, formApprovalQueuePath } from "../registration";

const emptyColumns: readonly FormRecordColumnResponse[] = [];

/** Otro formulario en la misma ruta arranca de cero, como la planilla. */
export function RecordFullPage({ me }: ModuleContentProps) {
  const { id = "" } = useParams();
  const scope = canReadFormRecords(me) ? "all" : "own";
  return <FormRecordScopeContext value={scope}><RecordFullView key={`${id}:${scope}`} me={me} formId={id} /></FormRecordScopeContext>;
}

/**
 * Una respuesta en su pantalla (163, 263 y 267; tableros FRM-Respuesta-Completa y M-FRM-Respuesta), la de un enlace
 * compartido y la del teléfono, que no tiene vista rápida:
 * - En la banda, el número con su versión, la línea gris de quién y cuándo y, a la derecha, «Abrir conversación» (solo con
 *   la conversación, en su bandeja), la posición y ↑ ↓; en el teléfono, ese renglón queda fijo debajo de la barra.
 * - Debajo, las zonas a todo el ancho y «Actividad», abierta: en la compu, la tabla de ocho columnas; en el teléfono, recuadros.
 * - Desde la planilla (la marca va en la navegación, no en la dirección) usa sus filtros y su orden; una entrada directa
 *   usa solo lo público de la dirección y deja la planilla sin filtros privados.
 * - «Volver a las respuestas» lleva a la planilla con su orden, en la página de la respuesta que se estaba leyendo, y
 *   enfoca su fila. ↑ ↓ reemplazan la dirección: «Volver» no pasa por cada respuesta leída.
 */
function RecordFullView({ me, formId }: { readonly me: ModuleContentProps["me"]; readonly formId: string }) {
  const { recordId = "" } = useParams();
  const { t } = useTranslation(["forms", "common"]);
  const format = useFormat();
  const { phone } = useAppChrome();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const scope = useContext(FormRecordScopeContext);
  const scopeKey = recordScopeKey(me, scope);
  const params = new URLSearchParams(location.search);
  const requested = params.get("vista");
  const taskId = scope === "all" && canDecideFormApprovals(me) && requested === "por-aprobar" ? params.get("respuesta") : null;
  const approvals = useFormApprovalReading(formId, taskId);
  const unresolvedOnly = scope === "all" && canManageFormRules(me) && requested === "por-resolver";
  const view = useFormRecordViewState(scopeKey, formId, unresolvedOnly);
  const linkState = readRecordLinkState(location.state);
  const [directEntry] = useState(!linkState.fromRecords);

  // Las columnas traducen el orden de la dirección (`field:<id>`) al del contrato y dan el nombre del formulario.
  const columnsQuery = useQuery({
    queryKey: formRecordColumnsQueryKey(formId, scope),
    queryFn: ({ signal }) => fetchFormRecordColumns(formId, signal, scope),
    enabled: Boolean(formId),
    meta: { silent: true, blocksView: true },
  });
  const columns = columnsQuery.data?.columns ?? emptyColumns;
  const apiSort = useMemo(() => toApiRecordSort(view.sort, columns), [view.sort, columns]);
  const publicFilters = useMemo(() => buildFormRecordFilters({
    debouncedSearch: "", companies: [], respondents: [], versions: view.versions, received: null, conditions: [], unresolvedOnly,
  }), [unresolvedOnly, view.versions]);

  const reading = useRecordReading({
    scopeKey,
    formId,
    recordId,
    apiSort,
    apiFilters: directEntry ? publicFilters : view.apiFilters,
    // Alcanzan las columnas ya leídas: una relectura de fondo que falla no apaga ↑ ↓.
    navigationReady: !taskId && columnsQuery.data !== undefined,
    screenErrors: [columnsQuery.error],
  });
  const { detail, navigation } = reading;
  const taskMatches = !approvals.detail.error && approvals.detail.data?.recordId.toLowerCase() === recordId.toLowerCase();
  const { workflow, task, forbidden: workflowForbidden } = useRecordWorkflow(formId, recordId,
    scope === "all" && !reading.forbidden && detail?.state != null, taskId ? (taskMatches ? approvals.detail.data ?? null : null) : undefined);
  const decisions = task ? <Workflow key={task.taskId} formId={formId} task={task} canRead /> : undefined;

  // Una entrada directa no hereda la búsqueda, las personas ni las condiciones que quedaron en memoria: al volver, la
  // planilla muestra lo mismo que recorren ↑ ↓.
  useEffect(() => {
    if (directEntry) clearFormRecordState(scopeKey, formId);
  }, [directEntry, scopeKey, formId]);

  const position = navigation?.position;
  useEffect(() => {
    if (detail && position !== undefined) rememberRecordReturn(scopeKey, formId, detail.id, position);
  }, [scopeKey, formId, detail, position]);

  const formName = columnsQuery.data?.formName ?? cachedFormSummary(queryClient, formId, scope).name;
  const forbidden = reading.forbidden || workflowForbidden;
  useBreadcrumbLeaf(forbidden ? undefined : formName);

  const goTo = useCallback((nextId: string) => {
    void navigate(recordFullHref(formId, nextId, location.search), { replace: true, state: directEntry ? undefined : recordLinkState() });
  }, [navigate, formId, location.search, directEntry]);
  const goToApproval = (nextId: string) => {
    const next = [approvals.previousItem, approvals.nextItem].find((item) => item?.taskId === nextId);
    if (next) void navigate(approvalFullHref(formId, next.recordId, next.taskId), {
      replace: true, state: recordLinkState(next.displayNumber),
    });
  };

  if (forbidden) return null;

  const back = { to: taskId ? formApprovalQueuePath(formId) : recordsReturnHref(formId, location.search), label: t("forms:recordDetail.backToRecords") };

  if (reading.notFound || isNotFoundError(columnsQuery.error)) {
    return (
      <Page title={phone ? t("forms:recordDetail.screen") : formName ?? t("forms:recordDetail.screen")} phoneSubtitle={formName}
        backTo={back}>
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-5 py-12 text-center">
          <strong className="text-[0.9375rem] font-semibold text-[var(--t1)]">{t("forms:recordDetail.notFound")}</strong>
          <Button variant="outline" asChild className={phone ? "h-11" : undefined}>
            <Link to={back.to}>{back.label}</Link>
          </Button>
        </div>
      </Page>
    );
  }

  const number = detail?.displayNumber ?? linkState.number;
  const version = detail
    ? <span className={cn("shrink-0 font-medium whitespace-nowrap text-[var(--t2)]", phone ? "text-[0.84375rem]" : "text-[0.8125rem]")}>
      {t("forms:recordDetail.version", { n: format.formatInteger(detail.versionNumber) })}
    </span>
    : null;
  const answeredLine = detail ? recordAnsweredLine(detail, t, format) : null;
  const chatHref = detail && detail.channel !== "web" ? recordConversationHref(detail.conversationId, detail.conversationInbox) : null;
  const positionText = taskId ? approvalPosition(taskMatches ? approvals.position : undefined, format, t) : navigation
    ? t("forms:recordDetail.position", { position: format.formatInteger(navigation.position), total: format.formatInteger(navigation.total) })
    : null;
  const conversation = chatHref
    ? <Button variant="outline" asChild className={phone ? "ml-auto h-10" : undefined}><Link to={chatHref}>{t("forms:recordDetail.openConversation")}</Link></Button>
    : null;
  const documentFiles = detail?.questions.flatMap((question) => {
    const value = detail.values[question.fieldId];
    return question.type === "Document" && value && "files" in value ? value.files : [];
  }) ?? [];
  const download = detail && documentFiles.length > 0
    ? <RecordDownloadMenu key={detail.id} files={documentFiles}
        location={{ scopeKey, formId, recordId: detail.id, submittedAtUtc: detail.submittedAtUtc }} />
    : null;
  // Sin las columnas no se puede ubicar la respuesta: el aviso de ↑ ↓ las vuelve a pedir. Un 403 o un 404 ya cambiaron la
  // pantalla más arriba.
  const columnsError = detail && columnsQuery.data === undefined ? columnsQuery.error : null;
  const queueError = approvals.error ?? approvals.detail.error;
  const navigationError = taskId ? isNotFoundError(queueError) ? null : queueError : reading.navigationError;
  const arrows = <>
    {columnsError ? <RecordNavError error={columnsError} onRetry={() => { void columnsQuery.refetch(); }} />
      : navigationError ? <RecordNavError error={navigationError} onRetry={taskId ? () => {
        approvals.retry();
        if (approvals.detail.error) void approvals.detail.refetch();
      } : reading.retryNavigation} /> : null}
    <RecordNavButtons previousId={taskId ? taskMatches ? approvals.previousItem?.taskId ?? null : null : reading.previousId}
      nextId={taskId ? taskMatches ? approvals.nextItem?.taskId ?? null : null : reading.nextId}
      onSelect={taskId ? goToApproval : goTo} touch={phone} />
  </>;

  let body: ReactNode;
  if (detail) {
    body = phone ? <>
      <div className="flex flex-col gap-2.5 px-4 pt-3">
        <WorkflowStatus approval={workflow?.approval} /><RecordForm detail={detail} formId={formId} scopeKey={scopeKey} />
      </div>
      <div className="px-4 pt-5 pb-6"><RecordActivitySection key={detail.id} detail={detail} formId={formId} workflow={workflow} /></div>
    </> : <>
      <WorkflowStatus approval={workflow?.approval} />
      <RecordForm detail={detail} formId={formId} scopeKey={scopeKey} />
      <RecordActivitySection key={detail.id} detail={detail} formId={formId} workflow={workflow} />
    </>;
  } else if (reading.loadError) {
    body = <EmptyState framed={!phone} title={t("forms:recordDetail.loadError")} description={apiErrorMessage(reading.loadError, t)}
      action={<Button type="button" variant="outline" onClick={reading.retry}>{t("common:actions.retry")}</Button>} />;
  } else {
    body = phone
      ? <RecordLoadingBars className="px-5 py-5" />
      : <div className="rounded-[0.75rem] border border-[var(--borde)] bg-[var(--superficie)] p-4"><RecordLoadingBars /></div>;
  }

  if (phone) {
    return (
      <Page title={number ?? t("forms:recordDetail.screen")} phoneTitleAside={version} phoneSubtitle={false} backTo={back} phoneBody="flush" actions={decisions}>
        {/* M-FRM-Respuesta (.tr-sub y .tr-nav): debajo de la barra, quién y cuándo, y el renglón de la posición, ↑ ↓ y la
            conversación, fijos mientras se lee. A 320 no entran en un renglón: «Abrir conversación» baja, entero y a la derecha,
            en vez de desplazar la pantalla de costado. */}
        <div className="sticky top-[calc(3.75rem+env(safe-area-inset-top))] z-10 border-b border-[var(--borde)] bg-[var(--superficie)]">
          {answeredLine ? <p className="pr-4 pb-2.5 pl-13 text-[0.84375rem] text-[var(--t2)]">{answeredLine}</p> : null}
          <div className="flex min-h-14 flex-wrap items-center gap-2 px-4 py-2">
            {positionText ? <span className="mr-1 text-[0.875rem] whitespace-nowrap text-[var(--t2)] tabular-nums">{positionText}</span> : null}
            {arrows}
            {conversation}
            {download}
          </div>
        </div>
        {body}
      </Page>
    );
  }

  return (
    <Page
      title={number ?? t("forms:recordDetail.screen")}
      titleAside={version}
      status={answeredLine}
      backTo={back}
      actions={<>
        {decisions}
        {conversation}
        {download}
        {positionText ? <span className="px-1 text-[0.8125rem] whitespace-nowrap text-[var(--t2)] tabular-nums">{positionText}</span> : null}
        <span className="flex items-center gap-1">{arrows}</span>
      </>}
    >
      {body}
    </Page>
  );
}
