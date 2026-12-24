import { FileQuestion, Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { countOf } from "@/shared/format/countOf";
import { useFormat } from "@/shared/format/useFormat";
import type { ModuleContentProps } from "@/shared/modules/types";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { ConversationTopicsPage } from "@/shared/ui/ConversationTopicsPage";
import { missingFormTopics } from "../api/missingTopics";
import { canStartAuthoring, startAuthoring } from "../assistant/startAuthoring";
import { dismissMissingFormAction, formsPath } from "../registration";

export function MissingFormsPage({ me }: ModuleContentProps) {
  const { t } = useTranslation(["formsTopics", "forms"]);
  const navigate = useNavigate();
  const format = useFormat();
  const { phone } = useAppChrome();
  return <ConversationTopicsPage key={me.activeTenantId} api={missingFormTopics} scope={me.activeTenantId ?? null} title={t("title")} icon={FileQuestion}
    tabs={[{ status: "unreviewed", label: t("unreviewed") }, { status: "open", label: t("reviewed") }]}
    help={t("help")} empty={t("empty")}
    requestsLabel={t("requests")} lastLabel={t("lastRequest")} openLabel={t("reviewedState")}
    nextAction={t("createForm")} nextPath={`${formsPath}/nuevo`}
    additionalActions={canStartAuthoring(me, "forms.manage") ? ({ topic }) => [{
      label: t("forms:authoring.start"), accessibleName: t("forms:authoring.start"), icon: Sparkles,
      onSelect: () => {
        const { to, state } = startAuthoring(phone, t("forms:authoring.topicPrompt", { topic }), "Form");
        void navigate(to, { state });
      },
    }] : undefined}
    dismissAction={dismissMissingFormAction}
    summarizeRequests={(count) => t("summary", countOf(format, count))} />;
}
