import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { apiErrorMessage, isNotFoundError } from "@/shared/api/errorMessage";
import { useFormat } from "@/shared/format/useFormat";
import { useBreadcrumbLeaf } from "@/shared/hooks/useBreadcrumbLeaf";
import { cn } from "@/shared/lib/utils";
import type { ModuleContentProps } from "@/shared/modules/types";
import { AppBarTools } from "@/shared/ui/app/AppBarTools";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Button } from "@/shared/ui/button";
import { EmptyState } from "@/shared/ui/EmptyState";
import { Page } from "@/shared/ui/Page";
import { fetchFormRecordColumns, formRecordColumnsQueryKey } from "../api/records";
import type { FormRecordColumnResponse } from "../api/types";
import { RecordActivitySection } from "../components/records/RecordActivity";
import { RecordCorrection } from "../components/records/RecordCorrection";
import { RecordForm, RecordLoadingBars } from "../components/records/RecordForm";
import { RecordDownloadMenu } from "../components/records/RecordFiles";
import { RecordNavButtons, RecordNavError } from "../components/records/RecordNavigation";
import { RecordOrigin } from "../components/records/RecordOrigin";
import { RecordRevisionNotice, RecordRevisionStatus } from "../components/records/RecordRevision";
import { RecordVoidMenu, RecordVoidProposal } from "../components/records/VoidDialog";
import { Workflow, WorkflowStatus } from "../components/records/Workflow";
import { clearFormRecordState, rememberRecordReturn, useFormRecordViewState } from "../hooks/useFormRecordViewState";
import { FormRecordScopeContext } from "../hooks/formRecordScope";
import { approvalPosition, useFormApprovalReading } from "../hooks/useFormApprovalReading";
import { useRecordReading } from "../hooks/useRecordReading";
import { useRecordWorkflow } from "../hooks/useRecordWorkflow";
import { cachedFormSummary, formCover } from "../lib/formTabs";
import {
  buildFormRecordFilters,
  approvalFullHref,
  approvalReturnHref,
  readRecordLinkState,
  recordFullHref,
  recordLinkState,
  recordScopeKey,
  recordsReturnHref,
  toApiRecordSort,
} from "../lib/recordFilters";
import { recordAnsweredLine, recordConversationHref } from "../lib/recordForm";
import { canDecideFormApprovals, canManageFormRules, canReadFormRecords } from "../registration";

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
 * - En la banda, el número con su versión, quién y cuándo, si es cliente y sus empresas y, a la derecha, «Abrir conversación»
 *   (solo con la conversación, en su bandeja), la posición y ↑ ↓; en el teléfono, ese renglón queda fijo debajo de la barra y
 *   el ⋮ va en ella. «Rechazar» y «Aprobar» van en el pie (V4D-Aprobacion).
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
  const writeScope = me.effectivePermissions.organization.includes("formrecords.correct") ? "all" : "own";
  const scopeKey = recordScopeKey(me, scope);
  const params = new URLSearchParams(location.search);
  const requested = params.get("vista");
  const taskId = scope === "all" && canDecideFormApprovals(me) && requested === "por-aprobar" ? params.get("respuesta") : null;
  const approvals = useFormApprovalReading(formId, taskId);
  const unresolvedOnly = scope === "all" && canManageFormRules(me) && requested === "por-resolver";
  const view = useFormRecordViewState(scopeKey, formId, unresolvedOnly);
  const linkState = readRecordLinkState(location.state);
  const [directEntry] = useState(!linkState.fromRecords);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [changedId, setChangedId] = useState<string | null>(null);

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
  const editing = editingId !== null && detail?.id === editingId;
  // Al pasar a otra respuesta, la corrección era de la anterior.
  if (editingId !== null && detail && !editing) setEditingId(null);
  const superseded = detail?.state === "Superseded" || Boolean(detail?.supersededBy);
  const retired = superseded || detail?.state === "Voided";
  const currentView = taskId ? "?vista=todas" : location.search;
  const queued = approvals.task?.recordId.toLowerCase() === recordId.toLowerCase() ? approvals.task : null;
  const { workflow, task, deciding, setDeciding, forbidden: workflowForbidden, deliveryHistory } = useRecordWorkflow(formId, recordId,
    scope === "all" && !editing && !reading.forbidden && detail?.state != null, taskId ? queued : undefined);
  const linkedState = () => directEntry ? {} : recordLinkState(detail?.displayNumber);
  const openCurrent = (id: string) => {
    setChangedId(null);
    void navigate(recordFullHref(formId, id, currentView), { replace: true, state: { ...linkedState(), correctionUpdatedId: id } });
  };
  /** Cerró el aviso de que otra persona la cambió mientras escribía: si la corrigió, pasa a la versión actual. */
  const showLatest = () => { if (detail?.supersededBy) openCurrent(detail.supersededBy); };
  const decisions = (!retired || deciding !== null) && task
    ? <Workflow key={task.taskId} formId={formId} task={task} canRead recordChanged={retired} onDeciding={setDeciding} onRecordChanged={showLatest} /> : undefined;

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
  useBreadcrumbLeaf(forbidden ? undefined : superseded ? t("forms:correction.previous") : formName);

  const goTo = useCallback((nextId: string) => {
    void navigate(recordFullHref(formId, nextId, location.search), { replace: true, state: directEntry ? undefined : recordLinkState() });
  }, [navigate, formId, location.search, directEntry]);
  const goToApproval = (nextId: string) => {
    const next = [approvals.previousItem, approvals.nextItem].find((item) => item?.taskId === nextId);
    if (next) void navigate(approvalFullHref(formId, next.recordId, next.taskId, location.search), {
      replace: true, state: recordLinkState(next.displayNumber),
    });
  };

  if (forbidden) return null;

  const back = { to: taskId ? approvalReturnHref(formId, location.search) : recordsReturnHref(formId, location.search), label: t("forms:recordDetail.backToRecords") };

  if (editing && detail) return <RecordCorrection key={detail.id} formId={formId} scope={writeScope} detail={detail} compact={phone}
    onCancel={() => setEditingId(null)}
    onChanged={({ recordId: currentId, replaced }) => {
      if (replaced) openCurrent(currentId);
      else {
        setEditingId(null);
        setChangedId(detail.id);
        if (taskId) {
          void navigate(recordFullHref(formId, detail.id, currentView), {
            replace: true,
            state: { ...linkedState(), correctionChangedId: detail.id },
          });
        } else {
          reading.retry();
        }
      }
    }}
    onSeeNew={(id) => {
      setChangedId(detail.id);
      if (id === detail.id) setEditingId(null);
      // La corrección sigue a la vista hasta que llega la otra: no se ve antes la reemplazada.
      else void navigate(recordFullHref(formId, id, currentView), { replace: true, state: recordLinkState(detail.displayNumber) });
    }}
    onSaved={(result) => {
      setEditingId(null);
      setChangedId(null);
      void navigate(recordFullHref(formId, result.recordId, currentView), { replace: true, state: recordLinkState(result.displayNumber) });
    }}
    shell={({ title, versionNumber, banner, actions, content }) => {
      const editedVersion = <span className={cn("text-xs font-medium", phone && "text-[var(--t2)]")}>
        {t("forms:recordDetail.version", { n: format.formatInteger(versionNumber) })}
      </span>;
      return <Page title={title} titleAside={phone ? undefined : editedVersion} phoneTitleAside={editedVersion} phoneSubtitle={false}
        backTo={back} cover={formCover} summary={recordAnsweredLine(detail, t, format)} banner={banner}
        phoneBody="gray" footerActions actions={actions}>{phone ? <div className="mx-3 mt-3">{content}</div> : content}</Page>;
    }} />;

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
    ? <span className={cn("shrink-0 font-medium whitespace-nowrap", phone ? "text-[0.84375rem] text-[var(--t2)]" : "text-[0.8125rem]")}>
      {t("forms:recordDetail.version", { n: format.formatInteger(detail.versionNumber) })}
    </span>
    : null;
  // La fila del teléfono no dice si es cliente ni sus empresas: van acá, con la tinta clara de la banda. Mientras carga, la
  // banda guarda su lugar para que ↑ ↓ no se muevan; si la lectura falló, no hay nada que decir.
  const answeredLine = detail ? <span className="flex flex-wrap items-center gap-x-3 gap-y-1 [&_span]:text-current">
    <span>{recordAnsweredLine(detail, t, format)}</span>
    {detail.respondent.kind === "Contact" ? <span>{t("forms:records.columns.respondentKind")}</span> : null}
    {detail.companies.length > 0 ? <span>
      {t(scope === "own" ? "forms:recordDetail.ownCompany" : "forms:recordDetail.companies", { names: detail.companies.map(({ name }) => name).join(", ") })}
    </span> : null}
    <RecordRevisionStatus detail={detail} />
  </span> : reading.loadError ? null : undefined;
  const chatHref = detail && !superseded && detail.channel !== "web" ? recordConversationHref(detail.conversationId, detail.conversationInbox) : null;
  const correctButton = detail?.canCorrect && !retired
    ? <Button type="button" variant="outline" onClick={() => setEditingId(detail.id)}>{t("forms:correction.open")}</Button> : null;
  const voidMenu = <RecordVoidMenu detail={detail} formId={formId} scope={writeScope} onVoided={() => void navigate(back.to, { replace: true })}
    onChanged={showLatest} />;
  // Una reemplazada ya no está en la planilla: no tiene posición, ↑ ↓ ni acciones.
  const positionText = superseded ? null : taskId ? approvalPosition(queued ? approvals.position : undefined, format, t) : navigation
    ? t("forms:recordDetail.position", { position: format.formatInteger(navigation.position), total: format.formatInteger(navigation.total) })
    : null;
  const conversation = chatHref
    ? <Button variant="outline" asChild><Link to={chatHref}>{t("forms:recordDetail.openConversation")}</Link></Button>
    : null;
  const documentFiles = detail?.questions.flatMap((question) => {
    const value = detail.values[question.fieldId];
    return question.type === "Document" && value && "files" in value ? value.files : [];
  }) ?? [];
  const download = detail && !superseded && documentFiles.length > 0
    ? <RecordDownloadMenu key={detail.id} files={documentFiles}
        location={{ scopeKey, formId, recordId: detail.id, submittedAtUtc: detail.submittedAtUtc }} />
    : null;
  // Sin las columnas no se puede ubicar la respuesta: el aviso de ↑ ↓ las vuelve a pedir. Un 403 o un 404 ya cambiaron la
  // pantalla más arriba.
  const columnsError = detail && columnsQuery.data === undefined ? columnsQuery.error : null;
  const navigationError = taskId ? approvals.error : reading.navigationError;
  const navError = columnsError ? <RecordNavError error={columnsError} onRetry={() => { void columnsQuery.refetch(); }} />
    : navigationError ? <RecordNavError error={navigationError} onRetry={taskId ? approvals.retry : reading.retryNavigation} /> : null;
  // Sobre la banda, el aviso rojo y el ⋮ gris no se leen: ahí van sobre fondo claro.
  const arrows = !superseded && <>
    {navError && !phone ? <span className="rounded-[0.5rem] bg-[var(--superficie)] px-2 py-1">{navError}</span> : navError}
    <RecordNavButtons previousId={taskId ? queued ? approvals.previousItem?.taskId ?? null : null : reading.previousId}
      nextId={taskId ? queued ? approvals.nextItem?.taskId ?? null : null : reading.nextId}
      onSelect={taskId ? goToApproval : goTo} touch={phone} />
  </>;

  let body: ReactNode;
  if (detail) {
    const changed = changedId === detail.id || location.state?.correctionChangedId === detail.id;
    const updated = location.state?.correctionUpdatedId === detail.id;
    const notice = <RecordRevisionNotice detail={detail} formId={formId} scope={scope} currentSearch={currentView} changed={changed} updated={updated} />;
    const proposedVoid = !taskId && writeScope === "all" && me.effectivePermissions.organization.includes("formrecords.read")
      ? <RecordVoidProposal formId={formId} detail={detail} onChanged={showLatest} /> : null;
    // Cada una con su clave: con la misma, al ir y volver con ↑ ↓ queda a la vista el origen de otra respuesta.
    const origin = <RecordOrigin key={`${detail.id}:origin`} detail={detail} />;
    const activity = <RecordActivitySection key={`${detail.id}:activity`} detail={detail} formId={formId} workflow={workflow} deliveryHistory={deliveryHistory} />;
    body = phone ? <>
      <div className="flex flex-col gap-2.5 px-3 pt-3">
        {notice}{!retired && <WorkflowStatus approval={workflow?.approval} />}<RecordForm detail={detail} formId={formId} scopeKey={scopeKey} />
        {origin}
      </div>
      <div className="px-3 pt-5">{activity}</div>
      {proposedVoid}
    </> : <>
      {notice}
      {!retired && <WorkflowStatus approval={workflow?.approval} />}
      <RecordForm detail={detail} formId={formId} scopeKey={scopeKey} />
      {origin}
      {activity}
      {proposedVoid}
    </>;
  } else if (reading.loadError) {
    body = <EmptyState framed={!phone} title={t("forms:recordDetail.loadError")} description={apiErrorMessage(reading.loadError, t)}
      action={<Button type="button" variant="outline" onClick={reading.retry}>{t("common:actions.retry")}</Button>} />;
  } else {
    body = <div className="rounded-[0.75rem] border border-[var(--borde)] bg-[var(--superficie)] p-4 max-md:mx-3 max-md:mt-3"><RecordLoadingBars /></div>;
  }

  if (phone) {
    return (
      <Page title={number ?? t("forms:recordDetail.screen")} phoneTitleAside={version} phoneSubtitle={false} backTo={back} phoneBody="gray"
        cover={formCover} summary={answeredLine} actions={decisions}>
        {/* M-FRM-Respuesta (.tr-sub y .tr-nav): el renglón de la posición, ↑ ↓ y la conversación, fijo debajo
            de la barra mientras se lee; quién y cuándo van en la banda. La posición cede lugar («1 de 1 por aprobar» en dos
            renglones); si tampoco alcanza, las acciones bajan juntas y a la derecha, en vez de desplazar la pantalla de costado. */}
        {superseded ? null : <div className="sticky top-[calc(3.75rem+env(safe-area-inset-top))] z-10 mt-3 border-y border-[var(--borde)] bg-[var(--superficie)]">
          <div className="flex min-h-14 flex-wrap items-center gap-2 px-4 py-2">
            {positionText || !navError ? <span className="min-w-0 flex-1 basis-19 text-[0.875rem] leading-tight text-[var(--t2)] tabular-nums">{positionText}</span> : null}
            <span className="flex flex-wrap items-center gap-2 empty:hidden [&>button]:size-11">{arrows}</span>
            <span className="ml-auto flex flex-wrap items-center justify-end gap-2 empty:hidden [&>*]:h-11">
              {correctButton}
              {conversation}
              {download}
            </span>
          </div>
        </div>}
        <AppBarTools>{voidMenu}</AppBarTools>
        {body}
      </Page>
    );
  }

  return (
    <Page
      title={number ?? t("forms:recordDetail.screen")}
      titleAside={version}
      cover={{ ...formCover, actions: <span className="flex flex-wrap items-center justify-end gap-2">
        {correctButton}
        {conversation}
        {download}
        {/* Juntos: a 768 bajan enteros, sin dejar el ⋮ solo en otro renglón. */}
        <span className="flex flex-wrap items-center justify-end gap-1">
          {positionText ? <span className="px-1 text-[0.8125rem] whitespace-nowrap tabular-nums">{positionText}</span> : null}
          {arrows}
          <span className="ml-1 inline-flex rounded-[0.5rem] bg-[var(--superficie)] empty:hidden">{voidMenu}</span>
        </span>
      </span> }}
      summary={answeredLine}
      backTo={back}
      footerActions
      actions={decisions}
    >
      {body}
    </Page>
  );
}
