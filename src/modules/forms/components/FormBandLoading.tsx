import type { ComponentProps } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { FormSkeleton } from "@/shared/ui/FormSkeleton";
import { Page } from "@/shared/ui/Page";
import { cachedFormSummary, formCover } from "../lib/formTabs";
import { formsPath } from "../registration";

/** «Diseño», «Reglas» y «Sugerencias» mientras cargan: ya con la banda del formulario y, si se leyó antes, su nombre. */
export function FormBandLoading({ id, title, back }: {
  readonly id: string;
  readonly title: string;
  /** El ‹ de la pantalla que carga, si vuelve a la lista con sus filtros. */
  readonly back?: ComponentProps<typeof Page>["backTo"];
}) {
  const { t } = useTranslation("forms");
  const client = useQueryClient();
  return <Page title={cachedFormSummary(client, id).name ?? title} backTo={back ?? { to: formsPath, label: t("form.backToList") }} phoneBody="gray"
    cover={formCover}><FormSkeleton zones={1} /></Page>;
}
