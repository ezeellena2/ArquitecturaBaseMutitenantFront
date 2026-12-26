import type { UseQueryResult } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { isNotFoundError } from "@/shared/api/errorMessage";
import { LoadErrorPage } from "@/shared/ui/LoadErrorPage";
import { NotFoundPage } from "@/shared/ui/NotFoundPage";
import { homeOf } from "@/tenancy/access";
import { formsPath } from "../registration";
import { FormBandLoading } from "./FormBandLoading";

/**
 * «Reglas» y «Sugerencias» de un formulario cuando no hay nada que mostrar: no existe, no cargó o está cargando. Va solo sin datos:
 * si falla una relectura, lo que se estaba editando sigue a la vista.
 */
export function FormTabStatus({ id, title, query }: {
  readonly id: string;
  readonly title: string;
  readonly query: Pick<UseQueryResult, "error" | "isError" | "refetch">;
}) {
  const { t } = useTranslation("forms");
  const back = { to: formsPath, label: t("form.backToList") };
  if (!id || isNotFoundError(query.error)) return <NotFoundPage homePath={homeOf("business")} back={back} />;
  if (query.isError) return <LoadErrorPage screen={title} back={back} onRetry={() => { void query.refetch(); }} />;
  return <FormBandLoading id={id} title={title} />;
}
