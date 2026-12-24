import { useQueryClient } from "@tanstack/react-query";
import { PanelsTopLeft } from "lucide-react";
import { useTranslation } from "react-i18next";
import { FormSkeleton } from "@/shared/ui/FormSkeleton";
import { Page } from "@/shared/ui/Page";
import { cachedFormSummary } from "../lib/formTabs";
import { formsPath } from "../registration";

/** «Reglas» y «Sugerencias» mientras cargan: ya con la banda del formulario y, si se leyó antes, su nombre. */
export function FormBandLoading({ id, title }: { readonly id: string; readonly title: string }) {
  const { t } = useTranslation("forms");
  const client = useQueryClient();
  return <Page title={cachedFormSummary(client, id).name ?? title} backTo={{ to: formsPath, label: t("form.backToList") }} phoneBody="gray"
    cover={{ leading: <PanelsTopLeft className="size-5" /> }}><FormSkeleton zones={1} /></Page>;
}
