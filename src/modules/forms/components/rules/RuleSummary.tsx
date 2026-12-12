import { ArrowDown, Ban, Check, File, ListFilter, Mail, MessageSquare, Send, Shield, User, Users, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import type { FormTemplateRule } from "../../api/templates";
import type { FormRule, FormRuleAction, FormRulesResponse } from "../../api/types";
import { ruleMessageParts } from "../../lib/rules";

/** Decisión 138 (tablero FRM-Editor-Reglas): el cuándo, el «Si» y cada acción, cada paso con su ícono. */
const eventIcons: Record<FormRule["event"], LucideIcon> = { Received: ArrowDown, Approved: Check, Rejected: Ban };
const actionIcons: Record<NonNullable<FormRuleAction["kind"]>, LucideIcon> = {
  RequestApproval: Shield, BuildPdf: File, NotifySubmitter: MessageSquare, NotifyRole: Users, NotifyMember: User,
  SendEmail: Mail, SendCustomerPdf: Send,
};

/** Un paso de la regla: el ícono en su círculo y, entre pasos, la línea que los une. */
function RuleStep({ icon: Icon, children }: { readonly icon: LucideIcon; readonly children: ReactNode }) {
  return <li className="relative grid grid-cols-[1.75rem_minmax(0,1fr)] gap-2.5 pb-3 last:pb-0 before:absolute before:top-7.5 before:bottom-0.5 before:left-[0.84375rem] before:w-px before:bg-[var(--borde2)] last:before:hidden">
    <span className="inline-flex size-7 items-center justify-center rounded-full border border-[var(--borde2)] bg-[var(--superficie)] text-[var(--t2)]">
      <Icon aria-hidden="true" className="size-4" strokeWidth={1.75} />
    </span>
    <div className="flex min-w-0 flex-col gap-1.5 pt-0.75">{children}</div>
  </li>;
}

export function RuleSummary({ rule, data, example }: {
  readonly rule: FormRule;
  readonly data: Pick<FormRulesResponse, "questions" | "selectedOptions">;
  readonly example?: FormTemplateRule;
}) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const map = new Map(data.questions.map((question) => [question.fieldId, question]));
  const label = (key: string) => key === "number" ? t("rules.number") : key === "reason" ? t("rules.reason") : map.get(key)?.label ?? t("rules.missingQuestion");
  return <ol className="m-0 flex min-w-0 list-none flex-col p-0 text-sm leading-[1.45]">
    <RuleStep icon={eventIcons[rule.event]}><p className="font-semibold">{t(`rules.event.${rule.event}`)}</p></RuleStep>
    {rule.conditions.length > 0 && <RuleStep icon={ListFilter}><ul className="m-0 flex list-none flex-col gap-0.5 p-0">
      {rule.conditions.map(({ fieldId, operator, values }, index) => {
        const question = map.get(fieldId);
        const block = question?.rowsOf ? map.get(question.rowsOf) : undefined;
        const value = values.map((id) => {
          const selected = data.selectedOptions.questionOptions.find((option) => option.fieldId === fieldId && option.id === id);
          if (selected && !selected.available) return t("rules.unavailableOption", { name: selected.label });
          const choice = question?.choices?.find(({ choiceId }) => choiceId === id)?.label ?? selected?.label;
          if (choice) return choice;
          if (question?.type === "Choice" || question?.type === "MultiChoice") return t("formEditor.logic.missingOption");
          if (question?.type === "YesNo") return format.formatBoolean(id === "true");
          if (question?.type === "Date") return format.formatDate(id);
          if (question?.type === "Number" || question?.type === "Calculation") return format.formatDecimalText(id);
          return id;
        }).join(", ");
        return <li key={index}>{block ? <>{t("rules.anyItem", { block: block.label })}{" "}</> : <>{t("rules.if")}{" "}</>}
          <strong>{label(fieldId)}</strong>{" "}{t(`rules.operators.${operator}`)} {value ? <strong>{value}</strong> : null}</li>;
      })}
    </ul></RuleStep>}
    {rule.actions.map((action, index) => {
      const target = example?.actions[index];
      const hint = target?.roleHint;
      const exampleRecipient = target && (target.kind === "NotifyRole" || target.kind === "RequestApproval" || target.emailRecipient?.kind === "Role")
        ? t("templateLibrary.exampleRole")
        : target?.kind === "NotifyMember" || target?.emailRecipient?.kind === "Member" ? t("templateLibrary.exampleMember")
          : target?.emailRecipient?.kind === "Address" ? t("templateLibrary.exampleAddress") : undefined;
      const detail = exampleRecipient ?? data.selectedOptions.roles.find((role) => role.id === action.roleId)?.name
        ?? data.selectedOptions.members.find((member) => member.userId === action.userId)?.name;
      return <RuleStep icon={action.kind ? actionIcons[action.kind] : MessageSquare} key={index}>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <strong>{action.kind ? t(`rules.actionKinds.${action.kind}`) : t("rules.issues.actionRequired")}</strong>
          {detail ? <span className="rounded bg-[var(--s2)] px-1.5">{detail}</span> : null}
          {hint ? <span className="rounded bg-[var(--s2)] px-1.5">{t("rules.suggestedRole", { role: hint })}</span> : null}
          {action.attachPdf ? <span className="rounded bg-[var(--s2)] px-1.5">{t("rules.attachmentTag")}</span> : null}
        </div>
        {action.text ? <div className="whitespace-pre-wrap break-words rounded-md border border-[var(--borde)] bg-[var(--s2)] px-2.5 py-1.5">
          {ruleMessageParts(action.text).map((part, position) => "text" in part ? part.text
            : <strong key={position} className={example ? "mx-0.5 rounded bg-[var(--marca-t)] px-1 text-[var(--marca-tx)]" : undefined}>{label(part.key)}</strong>)}
        </div> : null}
      </RuleStep>;
    })}
  </ol>;
}
