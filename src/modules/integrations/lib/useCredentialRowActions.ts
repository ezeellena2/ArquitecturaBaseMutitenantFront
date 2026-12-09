import { useTranslation } from "react-i18next";
import { RotateCw, Trash2 } from "lucide-react";
import type { RowAction } from "@/shared/ui/RowActions";
import type { IntegrationCredentialRow } from "../api/credentials";

export type CredentialAction = { kind: "rotate" | "revoke"; row: IntegrationCredentialRow; trigger?: HTMLElement | null };

export function useCredentialRowActions(select: (action: CredentialAction) => void, platform = false) {
  const { t } = useTranslation("integrations");
  return (row: IntegrationCredentialRow): RowAction[] => {
    const rotate = t(platform ? "rotate.onRequest" : "rotate.action");
    const revoke = t(platform ? "revoke.onRequest" : "revoke.action");
    const hidden = row.status === "revoked";
    return [
      { label: rotate, accessibleName: rotate, icon: RotateCw, hidden, onSelect: (trigger) => select({ kind: "rotate", row, trigger }) },
      { label: revoke, accessibleName: revoke, icon: Trash2, hidden, destructive: true, onSelect: (trigger) => select({ kind: "revoke", row, trigger }) },
    ];
  };
}

