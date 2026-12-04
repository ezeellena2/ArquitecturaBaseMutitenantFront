import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams } from "react-router";
import { isNotFoundError } from "@/shared/api/errorMessage";
import { useFormat } from "@/shared/format/useFormat";
import { useBreadcrumbLeaf } from "@/shared/hooks/useBreadcrumbLeaf";
import type { ModuleContentProps } from "@/shared/modules/types";
import { FormSkeleton } from "@/shared/ui/FormSkeleton";
import { LoadErrorPage } from "@/shared/ui/LoadErrorPage";
import { NotFoundPage } from "@/shared/ui/NotFoundPage";
import { Page } from "@/shared/ui/Page";
import { homeOf } from "@/tenancy/access";
import {
  fetchFormRecordColumns,
  fetchFormRecordFacets,
  formRecordColumnsQueryKey,
  formRecordFacetsQueryKey,
} from "../api/records";
import { cachedFormSummary, createFormTabs, formTabPath, type FormTabKey } from "../lib/formTabs";
import { canReadFormRecords, canReadForms, formRecordsPath, formsPath } from "../registration";
import { NewFormEditor, SavedFormEditor } from "./FormEditorPage";

/**
 * Ficha de un formulario (`/org/formularios/nuevo` y `/org/formularios/:id`, E14 F2 y F3):
 * delega el alta a `NewFormEditor` y la ficha guardada a `SavedFormEditor`, que monta las pestañas de `lib/formTabs.ts`
 * (sin barra mientras haya una sola pestaña, y con barra desde dos pestañas según la decisión 193).
 */
export function FormPage() {
  const { id } = useParams();
  return id ? <SavedFormEditor key={id} id={id} /> : <NewFormEditor />;
}

function FormRecordsTabShell({ me, activeTab }: { me: ModuleContentProps["me"]; activeTab: "records" | "dashboard" }) {
  const { id = "" } = useParams();
  const { t } = useTranslation(["forms", "common", "errors"]);
  const format = useFormat();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const canReadFormsFlag = canReadForms(me);
  const canReadRecordsFlag = canReadFormRecords(me);
  const back = { to: formsPath, label: t("forms:form.backToList") };
  const cached = cachedFormSummary(queryClient, id);

  const columnsQuery = useQuery({
    queryKey: formRecordColumnsQueryKey(id),
    queryFn: ({ signal }) => fetchFormRecordColumns(id, signal),
    enabled: Boolean(id),
    meta: { silent: true, blocksView: true },
  });

  const facetsCount = useQuery({
    queryKey: formRecordFacetsQueryKey(id, { dimensions: [] }),
    queryFn: ({ signal }) => fetchFormRecordFacets(id, { dimensions: [] }, signal),
    enabled: Boolean(id) && cached.recordCount == null,
    meta: { silent: true },
  });

  useBreadcrumbLeaf(columnsQuery.data?.formName ?? cached.name);

  if (!id || (!columnsQuery.isPending && !columnsQuery.data && isNotFoundError(columnsQuery.error))) {
    return <NotFoundPage homePath={homeOf("business")} screen={t("forms:form.screen")} back={back} />;
  }

  if (!columnsQuery.isPending && !columnsQuery.data) {
    return (
      <LoadErrorPage
        onRetry={() => {
          void columnsQuery.refetch();
        }}
        screen={t("forms:form.screen")}
        back={back}
      />
    );
  }

  if (!columnsQuery.data) {
    return (
      <Page title={cached.name ?? t("forms:form.screen")} backTo={back}>
        <FormSkeleton zones={1} />
      </Page>
    );
  }

  const activeVersionNumber = columnsQuery.data.activeVersionNumber;
  if (activeVersionNumber == null) {
    return <NotFoundPage homePath={homeOf("business")} screen={t("forms:form.screen")} back={back} />;
  }

  const recordCount = cached.recordCount ?? facetsCount.data?.total ?? null;
  const handleTabChange = (next: FormTabKey) => {
    if (next === activeTab) return;
    void navigate(formTabPath(id, next));
  };

  return (
    <Page
      title={columnsQuery.data.formName}
      backTo={back}
      status={t("forms:records.bandStatus", { n: format.formatInteger(activeVersionNumber) })}
      tabs={createFormTabs(
        t,
        activeTab,
        handleTabChange,
        { records: null, dashboard: null, design: null },
        {
          canReadForms: canReadFormsFlag,
          canReadRecords: canReadRecordsFlag,
          hasPublishedVersion: true,
          recordCount,
        },
      )}
    />
  );
}

/** Ruta `/org/formularios/:id/respuestas` hasta que F3 conecte la planilla completa. */
export function FormRecordsPlaceholderPage({ me }: ModuleContentProps) {
  return <FormRecordsTabShell me={me} activeTab="records" />;
}

/** Ruta `/org/formularios/:id/tablero` hasta que F8 conecte el tablero completo. */
export function FormDashboardPlaceholderPage({ me }: ModuleContentProps) {
  return <FormRecordsTabShell me={me} activeTab="dashboard" />;
}

/** Ruta `/org/formularios/:id/respuestas/:recordId/completa` hasta que F6 conecte el detalle completo. */
export function FormRecordFullPlaceholderPage() {
  const { id = "" } = useParams();
  const { t } = useTranslation("forms");
  return (
    <Page
      title={t("forms:recordDetail.screen")}
      backTo={{ to: formRecordsPath(id), label: t("forms:recordDetail.backToRecords") }}
    />
  );
}
