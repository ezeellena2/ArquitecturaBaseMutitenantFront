import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useParams } from "react-router";
import { isNotFoundError } from "@/shared/api/errorMessage";
import { useBreadcrumbLeaf } from "@/shared/hooks/useBreadcrumbLeaf";
import { FormSkeleton } from "@/shared/ui/FormSkeleton";
import { LoadErrorPage } from "@/shared/ui/LoadErrorPage";
import { NotFoundPage } from "@/shared/ui/NotFoundPage";
import { Page } from "@/shared/ui/Page";
import { homeOf } from "@/tenancy/access";
import { fetchForm, formQueryKey, formsDefinitionsQueryRoot } from "../api/forms";
import type { FormSummaryResponse } from "../api/types";
import { createFormTabs, type FormTabKey } from "../lib/formTabs";
import { formsPath } from "../registration";

function listedFormName(queryClient: QueryClient, id: string): string | undefined {
  for (const [, page] of queryClient.getQueriesData<{ items?: readonly FormSummaryResponse[] }>({
    queryKey: [...formsDefinitionsQueryRoot, "list"],
  })) {
    const match = page?.items?.find((item) => item.id === id);
    if (match) return match.name;
  }
  return undefined;
}

/**
 * Ficha de un formulario (`/org/formularios/nuevo` y `/org/formularios/:id`, E14 F2):
 * en uno guardado arma las pestañas exclusivamente con `Page tabs` desde `lib/formTabs.ts` (con una sola pestaña, «Diseño»,
 * no aparece barra de pestañas según la decisión 193; F3 monta el editor adentro).
 */
export function FormPage() {
  const { id } = useParams();
  return id ? <SavedFormPage key={id} id={id} /> : <NewFormShell />;
}

function NewFormShell() {
  const { t } = useTranslation("forms");
  useBreadcrumbLeaf(t("forms:form.newTitle"));
  return (
    <Page title={t("forms:form.newTitle")} backTo={{ to: formsPath, label: t("forms:form.backToList") }}>
      <div data-slot="form-design" />
    </Page>
  );
}

function SavedFormPage({ id }: { id: string }) {
  const { t } = useTranslation(["forms", "common", "errors"]);
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<FormTabKey>("design");
  const back = { to: formsPath, label: t("forms:form.backToList") };

  const form = useQuery({
    queryKey: formQueryKey(id),
    queryFn: ({ signal }) => fetchForm(id, signal),
    meta: { silent: true, blocksView: true },
  });

  useBreadcrumbLeaf(form.data?.name);

  if (form.isPending) {
    return (
      <Page title={listedFormName(queryClient, id) ?? t("forms:form.screen")} backTo={back}>
        <FormSkeleton zones={2} />
      </Page>
    );
  }

  if (!form.data) {
    return isNotFoundError(form.error)
      ? <NotFoundPage homePath={homeOf("business")} screen={t("forms:form.screen")} back={back} />
      : <LoadErrorPage onRetry={() => { void form.refetch(); }} screen={t("forms:form.screen")} back={back} />;
  }

  return (
    <Page
      title={form.data.name}
      backTo={back}
      tabs={createFormTabs(t, tab, setTab, {
        design: <div data-slot="form-design" />,
      })}
    />
  );
}
