import { useTranslation } from "react-i18next";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { useFormat } from "@/shared/format/useFormat";
import { Button } from "@/shared/ui/button";
import { DetailGrid, type DetailGridItem } from "@/shared/ui/DetailGrid";
import { FormError } from "@/shared/ui/FormError";
import { FormField } from "@/shared/ui/FormField";
import { Section, SectionFields } from "@/shared/ui/Section";
import { Textarea } from "@/shared/ui/textarea";
import type { WhatsAppAgent } from "../api/agent";
import { maxTestMessages, type useAgentTest } from "../hooks/useAgentTest";
import { actionLabels } from "../lib/agentLabels";
import { AgentInboxPicker } from "./AgentInboxPicker";

type AgentTest = ReturnType<typeof useAgentTest>;

export function AgentTestSubmit({ test }: { test: AgentTest }) {
  const { t } = useTranslation("whatsapp");
  return <Button type="button" className="justify-self-start" pending={test.pending} disabled={Boolean(test.reason) || test.messages.length < 1 || test.messages.length > maxTestMessages}
    disabledReason={test.reason} onClick={test.run}>{t("whatsapp:assistant.test.title")}</Button>;
}

export function AgentTestPanel({ agent, test, phone }: { agent: WhatsAppAgent; test: AgentTest; phone: boolean }) {
  const { t } = useTranslation(["whatsapp", "errors"]);
  const format = useFormat();
  const { inbox, input, messages, visible, canReadRecords } = test;

  return <Section title={t("whatsapp:assistant.test.title")} phone="untitled">
    <SectionFields className="grid gap-3.5">
      <div className="max-w-xs"><AgentInboxPicker inbox={inbox} disabled={test.pending} onChange={test.selectInbox}
        disabledReason={(value) => !test.canAttend(value) ? t("whatsapp:assistant.test.noInboxPermission") : undefined} /></div>
      <FormField label={t("whatsapp:assistant.test.messages")} help={t("whatsapp:assistant.test.help")}
        error={messages.length > maxTestMessages ? t("whatsapp:assistant.test.tooManyMessages") : undefined}>
        <Textarea rows={3} value={input} disabled={test.pending} placeholder={t("whatsapp:assistant.test.placeholder")}
          onChange={(event) => test.changeInput(event.target.value)} />
      </FormField>
      {test.error ? <FormError message={apiErrorMessage(test.error, t)} /> : null}
      {phone ? null : <AgentTestSubmit test={test} />}
      {visible ? <>
        {visible.actions.map((result, index) => {
          const selectedCase = agent.cases.find((item) => item.id === result.caseId);
          const view = result.preview;
          const details: DetailGridItem[] = [];
          if (selectedCase) details.push({ key: "case", label: t("whatsapp:assistant.test.case"), value: selectedCase.name });
          if (canReadRecords && result.why) details.push({ key: "why", label: t("whatsapp:assistant.test.why"), value: result.why });
          if (canReadRecords && result.used?.length) details.push({ key: "used", label: t("whatsapp:assistant.test.used"),
            value: <ul>{result.used.map((field) => <li key={`${field.formId}:${field.fieldId ?? field.label}`}>{field.label}</li>)}</ul> });
          if (canReadRecords && view.form?.prefill?.length) details.push({ key: "prefill", label: t("whatsapp:assistant.test.prefill"),
            value: <DetailGrid items={view.form.prefill.map((field) => ({ key: field.fieldId, label: field.label,
              value: typeof field.value === "number" ? format.formatQuantity(field.value)
                : typeof field.value === "boolean" ? format.formatBoolean(field.value) : typeof field.value === "string" ? field.value : format.formatEmpty() }))} /> });
          return <article key={index} className="grid gap-2 rounded-xl border border-[var(--borde)] p-4">
            <h3 className="font-semibold">{t(actionLabels[view.kind], { ns: "whatsapp" })}</h3>
            {view.text ? <p className="whitespace-pre-wrap">{view.text}</p> : null}
            {view.buttons?.length ? <ul className="grid gap-1">{view.buttons.map((button) => <li key={button.id}>{button.text}</li>)}</ul> : null}
            {view.form ? <p>{view.form.name}</p> : null}
            <DetailGrid phone={phone} items={details} />
          </article>;
        })}
        <p role="status">{t("whatsapp:assistant.test.nothingSent")}</p>
      </> : null}
    </SectionFields>
  </Section>;
}
