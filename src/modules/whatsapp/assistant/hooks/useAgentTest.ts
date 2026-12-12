import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { MeResponse } from "@/shared/api/types";
import { useDateInTimeZone } from "@/shared/format/useDateInTimeZone";
import { useFormat } from "@/shared/format/useFormat";
import { activeOrganization } from "@/tenancy/access";
import { inboxPermission } from "../../access";
import { testWhatsAppAgent, type TestWhatsAppAgentRequest, type WhatsAppAgent } from "../api/agent";
import { agentInboxes, type AgentInbox } from "../lib/agentDraft";

export const maxTestMessages = 5;

export function useAgentTest({ me, agent, dirty, recheckQuota }: {
  me: MeResponse; agent: WhatsAppAgent; dirty: boolean; recheckQuota: () => void;
}) {
  const { t } = useTranslation("whatsapp");
  const format = useFormat();
  const organization = activeOrganization(me)?.name;
  const permissions = me.effectivePermissions.organization;
  const canAttend = (inbox: AgentInbox) => permissions.includes(inboxPermission[inbox]);
  const [inbox, setInbox] = useState<AgentInbox>(() => agentInboxes.find(canAttend) ?? "customers");
  const [input, setInput] = useState("");
  const messages = input.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const quota = agent.conversationQuota;
  const reset = quota?.resetsAtUtc;
  const zone = quota?.timeZoneId ?? "UTC";
  const date = useDateInTimeZone(reset, zone);
  const time = useDateInTimeZone(reset, zone, "time");
  const quotaReason = quota?.monthlyExhausted ? t("assistant.test.monthly", { organization })
    : quota && quota.used >= quota.limit ? t("assistant.test.daily", { organization,
      queries: format.formatInteger(quota.limit), date: date ?? "", time: time ?? "" }) : undefined;
  const reason = dirty ? t("assistant.test.saveFirst") : !canAttend(inbox) ? t("assistant.test.noInboxPermission") : quotaReason;
  const configuration = `${agent.id}:${agent.version}:${agent.knowledgeVersion}`;
  const mutation = useMutation({ mutationFn: ({ request }: { request: TestWhatsAppAgentRequest; configuration: string }) => testWhatsAppAgent(agent.id, request),
    meta: { handlesError: true }, onSettled: recheckQuota });
  const visible = !dirty && mutation.variables?.configuration === configuration ? mutation.data : undefined;
  return {
    inbox, input, messages, reason, visible, error: mutation.error, pending: mutation.isPending, canAttend,
    selectInbox: (value: AgentInbox) => { setInbox(value); mutation.reset(); },
    changeInput: (value: string) => { setInput(value); mutation.reset(); },
    run: () => mutation.mutate({ configuration, request: { inbox: inbox === "customers" ? "Customers" : "Internal", messages } }),
    canReadRecords: permissions.includes("formrecords.read"),
  };
}
