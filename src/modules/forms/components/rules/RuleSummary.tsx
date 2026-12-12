import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import type { FormTemplateRule } from "../../api/templates";
import type { FormRule, FormRulesResponse } from "../../api/types";
import { ruleMessageParts } from "../../lib/rules";

export function RuleSummary({ rule, data, example }: {
  readonly rule: FormRule;
  readonly data: Pick<FormRulesResponse, "questions" | "selectedOptions">;
  readonly example?: FormTemplateRule;
}) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const map = new Map(data.questions.map((question) => [question.fieldId, question]));
  const label = (key: string) => key === "number" ? t("rules.number") : key === "reason" ? t("rules.reason") : map.get(key)?.label ?? t("rules.missingQuestion");
  return <div className="flex flex-col gap-3">
    <p className="font-semibold">{t(`rules.event.${rule.event}`)}</p>
    {rule.conditions.length > 0 && <ul className="m-0 flex list-none flex-col gap-1.5 pl-4">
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
    </ul>}
    {rule.actions.map((action, index) => {
      const target = example?.actions[index];
      const hint = target?.roleHint;
      const exampleRecipient = target && (target.kind === "NotifyRole" || target.kind === "RequestApproval" || target.emailRecipient?.kind === "Role")
        ? t("templateLibrary.exampleRole")
        : target?.kind === "NotifyMember" || target?.emailRecipient?.kind === "Member" ? t("templateLibrary.exampleMember")
          : target?.emailRecipient?.kind === "Address" ? t("templateLibrary.exampleAddress") : undefined;
      const detail = exampleRecipient ?? data.selectedOptions.roles.find((role) => role.id === action.roleId)?.name
        ?? data.selectedOptions.members.find((member) => member.userId === action.userId)?.name;
      return <div className="flex flex-col gap-1.5 rounded-md border border-[var(--borde)] px-3 py-2" key={index}>
        <div className="flex flex-wrap items-center gap-2">
          <strong>{action.kind ? t(`rules.actionKinds.${action.kind}`) : t("rules.issues.actionRequired")}</strong>
          {detail ? <span className="rounded bg-[var(--s2)] px-1.5">{detail}</span> : null}
          {hint ? <span className="rounded bg-[var(--s2)] px-1.5">{t("rules.suggestedRole", { role: hint })}</span> : null}
          {action.attachPdf ? <span className="rounded bg-[var(--s2)] px-1.5">{t("rules.attachmentTag")}</span> : null}
        </div>
        {action.text ? <div className="whitespace-pre-wrap break-words rounded bg-[var(--s2)] px-2 py-1.5">
          {ruleMessageParts(action.text).map((part, position) => "text" in part ? part.text
            : <strong key={position} className={example ? "mx-0.5 rounded bg-[var(--marca-t)] px-1 text-[var(--marca-tx)]" : undefined}>{label(part.key)}</strong>)}
        </div> : null}
      </div>;
    })}
  </div>;
}
