// Motivo visible en el detalle y en la acción de aprobar cuando no está disponible.
import { useTranslation } from "react-i18next";
import type { PlatformModuleRequestResponse as RequestRow } from "@/shared/api/types";

export function useApprovalBlock() {
  const { t } = useTranslation("modules");
  return (row: RequestRow) => row.organizationStatus === "Closed" ? t("inbox.closed")
    : row.organizationStatus === "Suspended" ? t("inbox.suspended") : !row.offered ? t("inbox.withdrawn") : t("inbox.changed");
}
