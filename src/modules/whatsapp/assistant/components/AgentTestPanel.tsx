import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import type { MeResponse } from "@/shared/api/types";
import { useFormat } from "@/shared/format/useFormat";
import { useDateInTimeZone } from "@/shared/format/useDateInTimeZone";
import { activeOrganization } from "@/tenancy/access";
import { Button } from "@/shared/ui/button";
import { FormError } from "@/shared/ui/FormError";
import { FormField } from "@/shared/ui/FormField";
import { Section, SectionFields } from "@/shared/ui/Section";
import { Textarea } from "@/shared/ui/textarea";
import { inboxPermission } from "../../access";
import { testWhatsAppAgent, type TestWhatsAppAgentRequest, type WhatsAppAgent } from "../api/agent";
import { agentInboxes, type AgentInbox } from "../lib/agentDraft";
import { actionLabels } from "../lib/agentLabels";
import { AgentInboxPicker } from "./AgentInboxPicker";

const maxMessages = 5;

export function AgentTestPanel({ me, agent, dirty, recheckQuota }: {
  me: MeResponse; agent: WhatsAppAgent; dirty: boolean; recheckQuota: () => void;
}) {
  const { t } = useTranslation(["whatsapp", "errors"]);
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
  const quotaReason = quota?.monthlyExhausted ? t("whatsapp:assistant.test.monthly", { organization })
    : quota && quota.used >= quota.limit ? t("whatsapp:assistant.test.daily", { organization,
      queries: format.formatInteger(quota.limit), date: date ?? "", time: time ?? "" }) : undefined;
  const reason = dirty ? t("whatsapp:assistant.test.saveFirst") : !canAttend(inbox) ? t("whatsapp:assistant.test.noInboxPermission") : quotaReason;
  const mutation = useMutation({ mutationFn: (request: TestWhatsAppAgentRequest) => testWhatsAppAgent(request), onError: recheckQuota });
  const visible = !dirty ? mutation.data : undefined;
  const canReadRecords = permissions.includes("formrecords.read");

  return <Section title={t("whatsapp:assistant.test.title")} phone="inset">
    <SectionFields className="grid gap-3.5">
      <div className="max-w-xs"><AgentInboxPicker inbox={inbox} onChange={(next) => { setInbox(next); mutation.reset(); }}
        disabledReason={(value) => !canAttend(value) ? t("whatsapp:assistant.test.noInboxPermission") : undefined} /></div>
      <FormField label={t("whatsapp:assistant.test.messages")} help={t("whatsapp:assistant.test.help")}
        error={messages.length > maxMessages ? t("whatsapp:assistant.test.tooManyMessages") : undefined}>
        <Textarea rows={3} value={input} disabled={mutation.isPending} placeholder={t("whatsapp:assistant.test.placeholder")}
          onChange={(event) => { setInput(event.target.value); mutation.reset(); }} />
      </FormField>
      {mutation.error ? <FormError message={apiErrorMessage(mutation.error, t)} /> : null}
      <Button type="button" className="justify-self-start" pending={mutation.isPending} disabled={Boolean(reason) || messages.length < 1 || messages.length > maxMessages}
        disabledReason={reason} onClick={() => mutation.mutate({ inbox: inbox === "customers" ? "Customers" : "Internal", messages })}>
        {t("whatsapp:assistant.test.title")}
      </Button>
      {visible ? <>
        {visible.actions.map((result, index) => {
          const selectedCase = agent.cases.find((item) => item.id === result.caseId);
          const view = result.preview;
          return <article key={index} className="grid gap-2 rounded-xl border border-[var(--borde)] p-4">
            <h3 className="font-semibold">{t(actionLabels[view.kind], { ns: "whatsapp" })}</h3>
            {view.text ? <p className="whitespace-pre-wrap">{view.text}</p> : null}
            {view.buttons?.length ? <ul className="grid gap-1">{view.buttons.map((button) => <li key={button.id}>{button.text}</li>)}</ul> : null}
            {view.form ? <p>{view.form.name}</p> : null}
            <dl className="grid gap-1">
              {selectedCase ? <><dt className="font-semibold">{t("whatsapp:assistant.test.case")}</dt><dd>{selectedCase.name}</dd></> : null}
              {canReadRecords && result.why ? <><dt className="font-semibold">{t("whatsapp:assistant.test.why")}</dt><dd>{result.why}</dd></> : null}
              {canReadRecords && result.used?.length ? <><dt className="font-semibold">{t("whatsapp:assistant.test.used")}</dt>
                <dd><ul>{result.used.map((field) => <li key={`${field.formId}:${field.fieldId ?? field.label}`}>{field.label}</li>)}</ul></dd></> : null}
              {canReadRecords && view.form?.prefill?.length ? <><dt className="font-semibold">{t("whatsapp:assistant.test.prefill")}</dt>
                <dd><dl>{view.form.prefill.map((field) => <div key={field.fieldId}><dt>{field.label}</dt>
                  <dd>{typeof field.value === "number" ? format.formatQuantity(field.value)
                    : typeof field.value === "boolean" ? format.formatBoolean(field.value) : typeof field.value === "string" ? field.value : format.formatEmpty()}</dd></div>)}</dl></dd></> : null}
            </dl>
          </article>;
        })}
        <p role="status">{t("whatsapp:assistant.test.nothingSent")}</p>
      </> : null}
    </SectionFields>
  </Section>;
}
