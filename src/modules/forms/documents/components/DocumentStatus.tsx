import { useTranslation } from "react-i18next";
import { StatusDot, type StatusTone } from "@/shared/ui/StatusDot";
import type { FormDocumentRow, FormDocumentState } from "../types";

const statusTones: Record<FormDocumentState, StatusTone> = {
  Received: "pending", Proposed: "pending", Unclassified: "warning", Confirmed: "success", AutoLoaded: "success", Discarded: "neutral",
};

export function DocumentStatus({ document }: { document: FormDocumentRow }) {
  const { t } = useTranslation("forms");
  const label = document.discardReason === "Expired" ? t("documents.expiredState") : t(`documents.states.${document.state}`);
  return <StatusDot tone={statusTones[document.state]} label={label} />;
}
