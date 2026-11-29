import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toastActionError } from "@/shared/api/errorMessage";
import { saveResponseAs } from "@/shared/lib/saveFile";
import { fetchCatalogTemplate } from "../api/catalogs";
import type { FormCatalogValueType } from "../api/types";

/**
 * «Descargar la plantilla» (`KAN-172`): baja y guarda el `.xlsx` vacío del tipo del valor y, si el catálogo ya está guardado, con
 * las columnas de sus campos activos. La misma pieza para el ⋮ de «Opciones» y el diálogo de importar. Red, 5xx y 429 los avisa
 * el MutationCache; un rechazo de negocio (sin permiso, el módulo apagado), un aviso (errores).
 */
export function useCatalogTemplateDownload(valueType: FormCatalogValueType, catalogId: string | undefined) {
  const { t } = useTranslation(["forms", "common"]);
  return useMutation({
    mutationFn: async () => saveResponseAs(await fetchCatalogTemplate(valueType, catalogId), `${t("forms:catalog.templateFile")}.xlsx`),
    onError: (error) => toastActionError(error, t),
  });
}
