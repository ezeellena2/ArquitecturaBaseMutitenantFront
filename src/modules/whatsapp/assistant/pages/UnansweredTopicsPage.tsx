import { MessageCircleQuestion } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useQueryClient } from "@tanstack/react-query";
import { notificationsQueryKey } from "@/shared/api/queryKeys";
import { countOf } from "@/shared/format/countOf";
import { useFormat } from "@/shared/format/useFormat";
import type { ModuleContentProps } from "@/shared/modules/types";
import { ConversationTopicsPage } from "@/shared/ui/ConversationTopicsPage";
import { unansweredTopics } from "../api/unansweredTopics";
import { dismissUnansweredTopicAction } from "../routes";
import { assistantsPath } from "../paths";

export function UnansweredTopicsPage({ me }: ModuleContentProps) {
  const { t } = useTranslation("whatsapp");
  const format = useFormat();
  const client = useQueryClient();
  return <ConversationTopicsPage key={me.activeTenantId} api={unansweredTopics} scope={me.activeTenantId ?? null} title={t("topics.title")} icon={MessageCircleQuestion}
    tabs={[{ status: "pending", label: t("topics.all") }, { status: "unreviewed", label: t("topics.unreviewed") }]}
    help={t("topics.help")} empty={t("topics.empty")}
    requestsLabel={t("topics.questions")} lastLabel={t("topics.lastQuestion")}
    nextAction={t("topics.completeKnowledge")} nextPath={`${assistantsPath}?tab=conocimiento`}
    dismissAction={dismissUnansweredTopicAction}
    summarizeRequests={(count) => t("topics.summary", countOf(format, count))}
    afterChange={() => client.invalidateQueries({ queryKey: notificationsQueryKey })} />;
}
