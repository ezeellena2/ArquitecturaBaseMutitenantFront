import { useTranslation } from "react-i18next";
import { AssistantProposalChangesSection, type AssistantProposalChangeItem, type AssistantProposalChanges, type AssistantProposalRow } from "@/shared/assistant-actions";
import { useFormat } from "@/shared/format/useFormat";
import { actionLabels } from "../lib/agentLabels";
import { actionKinds } from "../lib/agentDraft";

const knowledgeLabels: Readonly<Record<string, string>> = {
  businessName: "businessName", businessDescription: "businessDescription", locationKind: "locationKind",
  locationAddress: "address", locationReference: "reference", locationArea: "area", products: "products", policies: "policies", faq: "faq",
};
const inboxLabels: Readonly<Record<string, string>> = {
  Mode: "attention.who", ReturnRule: "attention.when", IdleMinutes: "attention.minutes", MaxReplyLength: "limits.replyLength",
  RepliesPerDay: "limits.replies", FormOffersPerDay: "limits.offers", ReofferDeclinedAfterDays: "limits.days",
  ReofferDeclined: "limits.reoffer", RestrictedTopics: "limits.restrictedTopics", ForbiddenPromises: "limits.forbiddenPromises", AllowedActions: "limits.actions",
};

export function AgentProposalSummary({ changes, doubtOf }: {
  changes: AssistantProposalChanges; doubtOf: (field: string, key?: string) => string | undefined;
}) {
  const { t } = useTranslation("whatsapp");
  const format = useFormat();
  const labelOf = (field: string) => {
    if (field in knowledgeLabels) return t(`assistant.knowledge.${knowledgeLabels[field]}`);
    if (field === "cases") return t("assistant.cases.title");
    if (field === "limits") return t("assistant.limits.title");
    const prefix = ["customers", "internal"].find((key) => field.startsWith(key));
    const setting = prefix && inboxLabels[field.slice(prefix.length)];
    return prefix && setting ? `${t(`assistant.${prefix}`)} · ${t(`assistant.${setting}`)}` : t(`assistant.profile.${field}`);
  };
  const item = (field: string, key: string, label: string): AssistantProposalChangeItem => ({ key, label, review: Boolean(doubtOf(field, key)) });
  const rowLabel = ({ key, label, values }: AssistantProposalRow) => label ?? (typeof values.name === "string" ? values.name
    : typeof values.question === "string" ? values.question : key);
  const rowItem = (field: string, row: AssistantProposalRow) => item(field, row.key, field === "limits"
    ? t(row.key === "Customers" ? "assistant.customers" : "assistant.internal") : rowLabel(row));
  const actionLabel = (key: string, label: string) => {
    const action = actionKinds.find((kind) => kind === key);
    return action ? t(actionLabels[action]) : label;
  };
  return <AssistantProposalChangesSection rows={[
    ...changes.fields.map(({ field, after }) => {
      const value = after.label ?? (typeof after.value === "number" ? format.formatInteger(after.value) : typeof after.value === "string" ? after.value : "");
      const label = value ? `${labelOf(field)} · ${value}` : labelOf(field);
      return { key: field, where: labelOf(field), added: [], removed: [], changed: [{ key: field, label, review: Boolean(doubtOf(field)) }] };
    }),
    ...changes.lists.map(({ field, added, removed }) => ({ key: field, where: labelOf(field),
      added: added.map(({ id, label }) => item(field, id, actionLabel(id, label))),
      removed: removed.map(({ id, label }) => item(field, id, actionLabel(id, label))),
    })),
    ...changes.rows.map(({ field, added, removed, changed }) => ({ key: field, where: labelOf(field),
      added: added.map((row) => rowItem(field, row)), removed: removed.map((row) => rowItem(field, row)),
      changed: changed.map(({ after }) => rowItem(field, after)),
    })),
  ]} />;
}
