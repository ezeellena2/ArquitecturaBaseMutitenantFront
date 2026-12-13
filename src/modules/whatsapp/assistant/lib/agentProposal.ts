import type { AssistantProposalChanges, AssistantProposalFieldValue, AssistantProposalValues } from "@/shared/assistant-actions";
import type { WhatsAppAgent, WhatsAppAttention } from "../api/agent";
import { actionKinds, agentInboxes, blankKnowledge, blankProfile, initialIdleMinutes, toAgentDraft, type AgentCase, type AgentDraft, type AgentInbox, type AgentKnowledge, type AgentProfile, type EditableInboxLimits } from "./agentDraft";

/** Las dos filas tienen xmin en el mismo contador de 32 bits de PostgreSQL. */
export function laterVersion(first: number, second: number): number {
  return second === 0 || first !== 0 && ((first - second) | 0) >= 0 ? first : second;
}

const profileFields = ["name", "presentation", "tone", "scope", "boundaries", "unknownResponse", "handoffMessage"] as const;
const locations = ["Unknown", "Physical", "Area"] as const;
const audiences = ["Customers", "Internal", "Both"] as const;
const inputs = ["Any", "Text", "Audio", "Document"] as const;
const modes = ["Assistant", "Person"] as const;
const returnRules = ["Idle", "Resolved", "Never"] as const;

const asFields = (values: Record<string, unknown>): AssistantProposalValues["fields"] =>
  Object.fromEntries(Object.entries(values).map(([key, value]) => [key, { value }]));
const string = (value: unknown) => typeof value === "string" ? value : undefined;
const integer = (value: unknown) => typeof value === "number" && Number.isInteger(value) ? value : undefined;
const option = <T extends string>(options: readonly T[], value: unknown) => options.find((choice) => choice === value);

function limitKey(inbox: AgentInbox) {
  return inbox === "customers" ? "Customers" : "Internal";
}

function knowledgeFields(knowledge: AgentKnowledge | null): Record<string, unknown> {
  if (!knowledge) return {};
  return { businessName: knowledge.business.name, businessDescription: knowledge.business.description,
    locationKind: knowledge.location.kind, locationAddress: knowledge.location.address, locationReference: knowledge.location.reference,
    locationArea: knowledge.location.area, products: knowledge.products, policies: knowledge.policies };
}

function currentAgent(draft: AgentDraft): AssistantProposalValues {
  const fields = { ...draft.profile, ...knowledgeFields(draft.knowledge) };
  const lists = Object.fromEntries(agentInboxes.map((inbox) => [inbox + "AllowedActions",
    (draft.limits[inbox].allowedActions ?? actionKinds).map((id) => ({ id, label: id }))]));
  const cases = draft.cases.filter((item) => !item.isFallback).map((item) => ({ key: item.id, label: item.name,
    values: { name: item.name, when: item.when, audience: item.audience, input: item.input, action: item.action.kind,
      form: item.action.formId, text: item.action.text, active: item.active } }));
  const faq = (draft.knowledge?.faq ?? []).map(({ id, question, answer }) => ({ key: id, label: question, values: { question, answer } }));
  const limits = agentInboxes.map((inbox) => {
    const { maxReplyLength, repliesPerDay, formOffersPerDay, reofferDeclinedAfterDays, restrictedTopics, forbiddenPromises } = draft.limits[inbox];
    return { key: limitKey(inbox), values: { maxReplyLength, repliesPerDay, formOffersPerDay, reofferDeclinedAfterDays,
      reofferDeclined: reofferDeclinedAfterDays == null ? "Never" : "AfterDays", restrictedTopics, forbiddenPromises } };
  });
  return { fields: asFields(fields), lists, rows: { cases, faq, limits } };
}

function proposedProfile(fields: AssistantProposalValues["fields"], existing: AgentProfile | null): AgentProfile | null {
  if (!existing && !profileFields.some((key) => fields[key] !== undefined)) return null;
  const next = { ...(existing ?? blankProfile) };
  for (const key of profileFields) next[key] = string(fields[key]?.value) ?? next[key];
  return next;
}

function proposedKnowledge({ fields, rows }: AssistantProposalValues, existing: AgentKnowledge | null): AgentKnowledge | null {
  if (!existing && !["businessName", "businessDescription", "locationKind", "locationAddress", "locationReference", "locationArea", "products", "policies"]
    .some((key) => fields[key] !== undefined) && (rows.faq?.length ?? 0) === 0) return null;
  const before = existing ?? blankKnowledge;
  const text = (field: string) => string(fields[field]?.value);
  return { ...before,
    business: { name: text("businessName") ?? before.business.name, description: text("businessDescription") ?? before.business.description },
    location: { kind: option(locations, fields.locationKind?.value) ?? before.location.kind,
      address: text("locationAddress") ?? before.location.address, reference: text("locationReference") ?? before.location.reference,
      area: text("locationArea") ?? before.location.area },
    products: text("products") ?? before.products, policies: text("policies") ?? before.policies,
    faq: (rows.faq ?? []).map(({ key, values }) => ({ id: key, question: string(values.question) ?? "", answer: string(values.answer) ?? "" })),
  };
}

function proposedCases({ rows }: AssistantProposalValues, current: AssistantProposalValues, existing: readonly AgentCase[]): AgentCase[] {
  const before = new Map(existing.map((item) => [item.id, item]));
  const originals = new Map(current.rows.cases?.map((row) => [row.key, row]));
  const regular = (rows.cases ?? []).map((row, position): AgentCase => {
    const { key, values } = row;
    const previous = before.get(key);
    if (previous && originals.get(key) === row) return position === previous.position ? previous : { ...previous, position };
    const kind = option(actionKinds, values.action) ?? "Ignore";
    const sameKind = previous?.action.kind === kind;
    return {
      id: key, position, name: string(values.name) ?? "", when: string(values.when) ?? "",
      audience: option(audiences, values.audience) ?? "Both", input: option(inputs, values.input) ?? "Any",
      active: values.active !== false,
      action: { kind, ...(kind === "OfferForm" ? { formId: string(values.form) ?? previous?.action.formId } : {}),
        text: (sameKind || kind === "ExactReply" || kind === "AskButtons") ? string(values.text) : undefined,
        ...(kind === "AskButtons" ? { buttons: previous?.action.buttons } : {}) },
    };
  });
  return [...regular, ...existing.filter((item) => item.isFallback)];
}

function proposedLimits({ rows, lists }: AssistantProposalValues, inbox: AgentInbox, before: EditableInboxLimits): EditableInboxLimits {
  const fields = rows.limits?.find(({ key }) => key === limitKey(inbox))?.values;
  const ids = (lists[inbox + "AllowedActions"] ?? []).flatMap(({ id }) => {
    const matched = option(actionKinds, id);
    return matched ? [matched] : [];
  });
  const days = fields?.reofferDeclinedAfterDays;
  const reoffer = fields?.reofferDeclined;
  return { ...before,
    maxReplyLength: integer(fields?.maxReplyLength) ?? before.maxReplyLength,
    repliesPerDay: integer(fields?.repliesPerDay) ?? before.repliesPerDay,
    formOffersPerDay: integer(fields?.formOffersPerDay) ?? before.formOffersPerDay,
    reofferDeclinedAfterDays: reoffer === "Never" && days === before.reofferDeclinedAfterDays ? (before.reofferDeclinedAfterDays == null ? before.reofferDeclinedAfterDays : null)
      : integer(days) ?? before.reofferDeclinedAfterDays,
    restrictedTopics: string(fields?.restrictedTopics) ?? before.restrictedTopics,
    forbiddenPromises: string(fields?.forbiddenPromises) ?? before.forbiddenPromises,
    allowedActions: before.allowedActions == null && ids.length === actionKinds.length ? before.allowedActions : ids,
  };
}

export function prepareAgentProposal(read: WhatsAppAgent) {
  const draft = toAgentDraft(read);
  const current = currentAgent(draft);
  const toFormValues = (values: AssistantProposalValues): AgentDraft => ({
    profile: proposedProfile(values.fields, draft.profile), knowledge: proposedKnowledge(values, draft.knowledge),
    cases: proposedCases(values, current, draft.cases), limits: {
      customers: proposedLimits(values, "customers", draft.limits.customers), internal: proposedLimits(values, "internal", draft.limits.internal),
    },
  });
  return { current, toFormValues };
}

export function proposedFormNames(changes?: AssistantProposalChanges): ReadonlyMap<string, string> | undefined {
  const cases = changes?.rows.find(({ field }) => field === "cases");
  if (!cases) return undefined;
  const linked = cases.changed.filter(({ before, after }) => before.values.form !== after.values.form).map(({ after }) => after);
  return new Map([...cases.added, ...linked].flatMap(({ label, values }) =>
    label && values.action === "OfferForm" && typeof values.form === "string" ? [[values.form, label] as const] : []));
}

function attentionFieldSet(row: WhatsAppAttention[AgentInbox], inbox: AgentInbox) {
  return { [inbox + "Mode"]: row.mode, [inbox + "ReturnRule"]: row.returnRule, [inbox + "IdleMinutes"]: row.idleMinutes };
}

function proposedAttention(fields: Readonly<Record<string, AssistantProposalFieldValue>>, inbox: AgentInbox, row: WhatsAppAttention[AgentInbox]) {
  const mode = option(modes, fields[inbox + "Mode"]?.value) ?? row.mode;
  const returnRule = option(returnRules, fields[inbox + "ReturnRule"]?.value) ?? row.returnRule;
  const minutes = integer(fields[inbox + "IdleMinutes"]?.value);
  return { ...row, mode, returnRule, idleMinutes: returnRule === "Idle" ? minutes ?? row.idleMinutes ?? initialIdleMinutes : null };
}

export function prepareAttentionProposal(read: WhatsAppAttention) {
  const current: AssistantProposalValues = { fields: asFields({ ...attentionFieldSet(read.customers, "customers"), ...attentionFieldSet(read.internal, "internal") }), lists: {}, rows: {} };
  const toFormValues = ({ fields }: AssistantProposalValues): WhatsAppAttention => ({
    customers: proposedAttention(fields, "customers", read.customers), internal: proposedAttention(fields, "internal", read.internal),
  });
  return { current, toFormValues };
}
