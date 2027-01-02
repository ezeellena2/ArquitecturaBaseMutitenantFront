/** Qué puede hacer la cuenta técnica en el proyecto de Soporte. Informa después de la prueba y no frena el guardado. */
import { Check, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Banner } from "@/shared/ui/Banner";
import type { JiraPermissionsResult } from "../api/jiraConnection";

const names = ["browse", "create", "comment", "transition"] as const;

export function JiraPermissions({ result }: { result?: JiraPermissionsResult | null }) {
  const { t } = useTranslation("platformSettings");
  if (!result) return null;
  if (!result.conclusive) return <Banner tone="warning">{t("jira.permissions.unknown")}</Banner>;
  return <div className="grid min-w-0 gap-2">
    <p className="font-semibold">{t("jira.permissions.title")}</p>
    <ul className="grid min-w-0 gap-1 lg:grid-cols-2">
      {names.map(name => <li key={name} className="flex min-w-0 items-center gap-2">
        {result[name] ? <Check aria-hidden className="size-4 shrink-0" /> : <X aria-hidden className="size-4 shrink-0" />}
        <span className="wrap-anywhere">{t(`jira.permissions.${result[name] ? "allowed" : "missing"}`, { name: t(`jira.permissions.${name}`) })}</span>
      </li>)}
    </ul>
    {names.some(name => !result[name]) && <Banner tone="warning">{t("jira.permissions.incomplete")}</Banner>}
  </div>;
}
