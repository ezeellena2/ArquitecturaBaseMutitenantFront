import { Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { countOf } from "@/shared/format/countOf";
import { useFormat } from "@/shared/format/useFormat";
import type { ModuleContentProps } from "@/shared/modules/types";
import { ConversationTopicsPage } from "@/shared/ui/ConversationTopicsPage";
import { homeOf } from "@/tenancy/access";
import { missingFormTopics } from "../api/missingTopics";
import { canStartAuthoring, startAuthoring } from "../assistant/startAuthoring";
import { dismissMissingFormAction, formsPath } from "../registration";

export function MissingFormsPage({ me }: ModuleContentProps) {
  const { t } = useTranslation(["formsTopics", "forms"]);
  const navigate = useNavigate();
  const format = useFormat();
  return <ConversationTopicsPage key={me.activeTenantId} api={missingFormTopics} scope={me.activeTenantId ?? null} title={t("title")}
    help={t("help")} empty={t("empty")}
    requestsLabel={t("requests")} lastLabel={t("lastRequest")}
    nextAction={t("createForm")} nextPath={`${formsPath}/nuevo`}
    additionalActions={canStartAuthoring(me, "forms.manage") ? ({ topic }) => [{
      label: t("forms:authoring.start"), accessibleName: t("forms:authoring.start"), icon: Sparkles,
      onSelect: () => { void navigate(homeOf("business"), startAuthoring(t("forms:authoring.topicPrompt", { topic }), "Form")); },
    }] : undefined}
    dismissAction={dismissMissingFormAction}
    summarizeRequests={(count) => t("summary", countOf(format, count))} />;
}
