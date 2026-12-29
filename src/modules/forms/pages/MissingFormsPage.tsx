import { FileQuestion, Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
import { countOf } from "@/shared/format/countOf";
import { useFormat } from "@/shared/format/useFormat";
import type { ModuleContentProps } from "@/shared/modules/types";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { ConversationTopicsPage } from "@/shared/ui/ConversationTopicsPage";
import { missingFormTopics } from "../api/missingTopics";
import { canStartAuthoring } from "../assistant/startAuthoring";
import { useStartAuthoring } from "../assistant/useStartAuthoring";
import { dismissMissingFormAction, formsPath } from "../registration";

/** Permite revisar los temas detectados en consultas y elegir cuáles convertir en formularios. */
export function MissingFormsPage({ me }: ModuleContentProps) {
  const { t } = useTranslation(["formsTopics", "forms"]);
  const format = useFormat();
  const { phone } = useAppChrome();
  const { start } = useStartAuthoring(me, phone, "Form");
  return <ConversationTopicsPage key={me.activeTenantId} api={missingFormTopics} scope={me.activeTenantId ?? null} title={t("title")} icon={FileQuestion}
    tabs={[{ status: "unreviewed", label: t("unreviewed") }, { status: "open", label: t("reviewed") }]}
    help={t("help")} empty={t("empty")}
    requestsLabel={t("requests")} lastLabel={t("lastRequest")} openLabel={t("reviewedState")}
    nextAction={t("createForm")} nextPath={`${formsPath}/nuevo`}
    additionalActions={canStartAuthoring(me, "forms.manage") ? ({ topic }) => [{
      label: t("forms:authoring.start"), accessibleName: t("forms:authoring.start"), icon: Sparkles,
      onSelect: () => start(t("forms:authoring.topicPrompt", { topic })),
    }] : undefined}
    dismissAction={dismissMissingFormAction}
    summarizeRequests={(count) => t("summary", countOf(format, count))} />;
}
