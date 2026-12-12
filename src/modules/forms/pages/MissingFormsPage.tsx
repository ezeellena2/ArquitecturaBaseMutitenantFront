import { useTranslation } from "react-i18next";
import { countOf } from "@/shared/format/countOf";
import { useFormat } from "@/shared/format/useFormat";
import type { ModuleContentProps } from "@/shared/modules/types";
import { ConversationTopicsPage } from "@/shared/ui/ConversationTopicsPage";
import { missingFormTopics } from "../api/missingTopics";
import { dismissMissingFormAction, formsPath } from "../registration";

export function MissingFormsPage({ me }: ModuleContentProps) {
  const { t } = useTranslation("formsTopics");
  const format = useFormat();
  return <ConversationTopicsPage key={me.activeTenantId} api={missingFormTopics} scope={me.activeTenantId ?? null} title={t("title")}
    help={t("help")} empty={t("empty")}
    requestsLabel={t("requests")} lastLabel={t("lastRequest")}
    nextAction={t("createForm")} nextPath={`${formsPath}/nuevo`}
    dismissAction={dismissMissingFormAction}
    summarizeRequests={(count) => t("summary", countOf(format, count))} />;
}
