import { useTranslation } from "react-i18next";
import { validationConstraints } from "@/shared/api/generated/validation";
import { createRequestUuid } from "@/shared/api/requestUuid";
import { Button } from "@/shared/ui/button";
import { CheckboxField } from "@/shared/ui/CheckboxField";
import { DateField } from "@/shared/ui/fields/DateField";
import { FormField } from "@/shared/ui/FormField";
import { Input } from "@/shared/ui/input";
import { Picker } from "@/shared/ui/Picker";
import { Section, SectionFields } from "@/shared/ui/Section";
import { Textarea } from "@/shared/ui/textarea";
import { TimeField } from "@/shared/ui/fields/TimeField";
import { blankKnowledge, unknownHours, type AgentHoursDay, type AgentKnowledge, type AgentSlot } from "../lib/agentDraft";
import { hourStateLabels } from "../lib/agentLabels";

const days = [
  "assistant.knowledge.monday", "assistant.knowledge.tuesday", "assistant.knowledge.wednesday", "assistant.knowledge.thursday",
  "assistant.knowledge.friday", "assistant.knowledge.saturday", "assistant.knowledge.sunday",
] as const;
const states = ["Unknown", "Open", "Closed", "AllDay"] as const;
const locations = [
  { value: "Unknown", label: "assistant.knowledge.noLocation" },
  { value: "Physical", label: "assistant.knowledge.physical" },
  { value: "Area", label: "assistant.knowledge.area" },
] as const;
const emptyClass = "text-[0.8125rem] text-[var(--t2)]";
const emptySlot: AgentSlot = { from: "", to: "", nextDay: false };
const maxSlots = validationConstraints.ConversationKnowledgeDay.slots.maxItems;
const maxSpecialDates = validationConstraints.ConversationKnowledgeHours.specialDates.maxItems;
const maxFaq = validationConstraints.ConversationAgentKnowledge.faq.maxItems;

export function AgentKnowledgeFields({ knowledge, onChange }: {
  knowledge: AgentKnowledge | null; onChange: (value: AgentKnowledge) => void;
}) {
  const { t } = useTranslation("whatsapp");
  const value = knowledge ?? blankKnowledge;
  const change = (patch: Partial<AgentKnowledge>) => onChange({ ...value, ...patch });
  const business = (patch: Partial<AgentKnowledge["business"]>) => change({ business: { ...value.business, ...patch } });
  const location = (patch: Partial<AgentKnowledge["location"]>) => change({ location: { ...value.location, ...patch } });
  const hours = (patch: Partial<AgentKnowledge["hours"]>) => change({ hours: { ...value.hours, ...patch } });
  const specials = value.hours.specialDates;
  const updateSpecial = (index: number, patch: Partial<AgentKnowledge["hours"]["specialDates"][number]>) =>
    hours({ specialDates: specials.map((day, at) => at === index ? { ...day, ...patch } : day) });
  const updateDay = (index: number, next: AgentHoursDay) => hours({ days: value.hours.days.map((day, at) => at === index ? next : day) });

  return <>
    <Section title={t("assistant.knowledge.business")} phone="inset"><SectionFields className="grid gap-4">
      <FormField label={t("assistant.knowledge.businessName")}>
        <Input value={value.business.name} onChange={(event) => business({ name: event.target.value })} />
      </FormField>
      <FormField label={t("assistant.knowledge.businessDescription")}>
        <Textarea value={value.business.description} onChange={(event) => business({ description: event.target.value })} />
      </FormField>
    </SectionFields></Section>
    <Section title={t("assistant.knowledge.location")} phone="inset"><SectionFields className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <FormField label={t("assistant.knowledge.locationKind")}>
        <Picker value={value.location.kind} options={locations.map(({ value: kind, label }) => ({ value: kind, label: t(label) }))}
          onChange={(kind) => { if (kind === "Unknown" || kind === "Physical" || kind === "Area") location({ kind }); }} />
      </FormField>
      {value.location.kind === "Physical" ? <>
        <FormField label={t("assistant.knowledge.address")}>
          <Input value={value.location.address ?? ""} onChange={(event) => location({ address: event.target.value })} />
        </FormField>
        <FormField label={t("assistant.knowledge.reference")}>
          <Input value={value.location.reference ?? ""} onChange={(event) => location({ reference: event.target.value })} />
        </FormField>
      </> : null}
      {value.location.kind !== "Unknown" ? <FormField label={t("assistant.knowledge.area")}>
        <Input value={value.location.area ?? ""} onChange={(event) => location({ area: event.target.value })} />
      </FormField> : null}
    </SectionFields></Section>
    <Section title={t("assistant.knowledge.hours")} phone="inset"><SectionFields className="grid gap-4">
      {days.map((label, index) => {
        const day = value.hours.days[index] ?? unknownHours;
        return <fieldset key={label} className="grid gap-2 border-b border-[var(--borde)] pb-4">
          <legend className="text-sm font-semibold">{t(label)}</legend>
          <HoursDay value={day} onChange={(next) => updateDay(index, next)} />
          {index < 5 ? <Button type="button" variant="link" className="justify-self-start" onClick={() =>
            hours({ days: value.hours.days.map((current, at) => at < 5 ? { ...day, slots: [...day.slots] } : current) })}>
            {t("assistant.knowledge.applyWeekdays")}
          </Button> : null}
        </fieldset>;
      })}
    </SectionFields></Section>
    <Section title={t("assistant.knowledge.specialDates")} phone="inset" action={{ label: t("assistant.knowledge.addDate"), disabled: specials.length >= maxSpecialDates,
      onClick: () => hours({ specialDates: [...specials, { ...unknownHours, date: "" }] }) }}>
      <SectionFields className="grid gap-4">
        {specials.length === 0 ? <p className={emptyClass}>{t("assistant.knowledge.noSpecialDates")}</p> : null}
        {specials.map((day, index) => <fieldset key={index} className="grid gap-2 border-b border-[var(--borde)] pb-4">
          <FormField label={t("assistant.knowledge.date")} required>
            <DateField value={day.date || null} onChange={(date) => updateSpecial(index, { date: date ?? "" })} />
          </FormField>
          <HoursDay value={day} onChange={(patch) => updateSpecial(index, patch)} />
          <Button type="button" variant="link" className="justify-self-start"
            onClick={() => hours({ specialDates: specials.filter((_, at) => index !== at) })}>{t("assistant.knowledge.removeDate")}</Button>
        </fieldset>)}
      </SectionFields>
    </Section>
    <Section title={t("assistant.knowledge.products")} phone="inset"><SectionFields>
      <FormField label={t("assistant.knowledge.products")}>
        <Textarea value={value.products ?? ""} onChange={(event) => change({ products: event.target.value || null })} />
      </FormField>
    </SectionFields></Section>
    <Section title={t("assistant.knowledge.policies")} phone="inset"><SectionFields>
      <FormField label={t("assistant.knowledge.policies")}>
        <Textarea value={value.policies ?? ""} onChange={(event) => change({ policies: event.target.value || null })} />
      </FormField>
    </SectionFields></Section>
    <Section title={t("assistant.knowledge.faq")} phone="inset" action={{ label: t("assistant.knowledge.addFaq"), disabled: value.faq.length >= maxFaq,
      onClick: () => change({ faq: [...value.faq, { id: createRequestUuid(), question: "", answer: "" }] }) }}>
      <SectionFields className="grid gap-4">
        {value.faq.length === 0 ? <p className={emptyClass}>{t("assistant.knowledge.noFaq")}</p> : null}
        {value.faq.map((item) => {
          const update = (patch: Partial<typeof item>) => change({ faq: value.faq.map((row) => row.id === item.id ? { ...row, ...patch } : row) });
          return <fieldset key={item.id} className="grid gap-3 border-b border-[var(--borde)] pb-4">
            <FormField label={t("assistant.knowledge.question")} required><Input value={item.question} onChange={(event) => update({ question: event.target.value })} /></FormField>
            <FormField label={t("assistant.knowledge.answer")} required><Textarea value={item.answer} onChange={(event) => update({ answer: event.target.value })} /></FormField>
            <Button type="button" variant="link" className="justify-self-start"
              onClick={() => change({ faq: value.faq.filter((row) => row.id !== item.id) })}>{t("assistant.knowledge.removeFaq")}</Button>
          </fieldset>;
        })}
      </SectionFields>
    </Section>
  </>;
}

function HoursDay({ value, onChange }: { value: AgentHoursDay; onChange: (value: AgentHoursDay) => void }) {
  const { t } = useTranslation("whatsapp");
  const changeSlot = (index: number, patch: Partial<AgentSlot>) =>
    onChange({ ...value, slots: value.slots.map((slot, at) => at === index ? { ...slot, ...patch } : slot) });
  return <>
    <FormField label={t("assistant.knowledge.hoursState")}>
      <Picker value={value.state} options={states.map((state) => ({ value: state, label: t(hourStateLabels[state]) }))}
        onChange={(state) => {
          const selected = states.find((item) => item === state);
          if (selected) onChange({ state: selected, slots: selected === "Open" ? value.slots : [] });
        }} />
    </FormField>
    {value.state === "Open" ? <>
      {value.slots.map((slot, index) => <div key={index} className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <FormField label={t("assistant.knowledge.from")} required>
          <TimeField value={slot.from || null} onChange={(from) => changeSlot(index, { from: from ?? "" })} />
        </FormField>
        <FormField label={t("assistant.knowledge.until")} required>
          <TimeField value={slot.to || null} onChange={(to) => changeSlot(index, { to: to ?? "" })} />
        </FormField>
        <CheckboxField checked={slot.nextDay} label={t("assistant.knowledge.nextDay")} onCheckedChange={(nextDay) => changeSlot(index, { nextDay })} />
        <Button type="button" variant="link" className="justify-self-start" onClick={() =>
          onChange({ ...value, slots: value.slots.filter((_, at) => at !== index) })}>{t("assistant.knowledge.removeSlot")}</Button>
      </div>)}
      <Button type="button" variant="link" className="justify-self-start" disabled={value.slots.length >= maxSlots}
        onClick={() => onChange({ ...value, slots: [...value.slots, emptySlot] })}>{t("assistant.knowledge.addSlot")}</Button>
    </> : null}
  </>;
}
