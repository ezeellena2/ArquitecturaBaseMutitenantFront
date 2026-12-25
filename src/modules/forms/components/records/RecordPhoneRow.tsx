import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useFormat } from "@/shared/format/useFormat";
import { StatusDot } from "@/shared/ui/StatusDot";
import type { FormRecordScope } from "../../api/records";
import type { FormRecordColumnResponse, FormRecordRowResponse } from "../../api/types";
import { recordFullHref, recordLinkState } from "../../lib/recordFilters";
import { isQuestionAnswered } from "../../lib/recordForm";
import { columnHeaderLabel, formatRecordCell, formatRespondentName } from "../../lib/values";
import { recordStateTones } from "./columns";

/**
 * De quién es la respuesta si la cargó una persona de la organización: lo contestado en la primera pregunta visible de texto
 * corto o de elegir. El contrato no dice cuál es la del cliente, así que va siempre con el nombre de la pregunta.
 */
function namingQuestion(row: FormRecordRowResponse, questions: readonly FormRecordColumnResponse[]) {
  const column = questions.find(({ type, catalogField, retired }) => (type === "ShortText" || type === "Choice") && !catalogField && !retired);
  return column && isQuestionAnswered(row.values[column.fieldId]) ? column : undefined;
}

/** El primer cálculo que se ve, solo si esta respuesta lo tiene. */
function recordAmount(row: FormRecordRowResponse, questions: readonly FormRecordColumnResponse[]) {
  const column = questions.find(({ type, catalogField }) => type === "Calculation" && !catalogField);
  const value = column && row.values[column.fieldId];
  return value && (value.kind === "money" || "number" in value) ? column : undefined;
}

/** Un dato de la fila con el nombre de su columna. */
export function Datum({ label, children }: { readonly label: string; readonly children: ReactNode }) {
  return <span className="min-w-0 wrap-anywhere"><span className="text-[0.8125rem] text-[var(--t3)]">{label}</span>{" "}{children}</span>;
}

/**
 * Una respuesta en el teléfono (G069 y G074): arriba, el número y el estado; abajo, el cliente y el importe, si los tiene. En
 * «Mis respuestas», solo el número y el estado. Lo demás se ve al tocarla, en su pantalla completa. «Por resolver» queda en la
 * fila porque adentro solo figura en el renglón de la regla que falló.
 */
export function RecordPhoneRow({ row, formId, scope, currentSearch, questions }: {
  readonly row: FormRecordRowResponse;
  readonly formId: string;
  readonly scope?: FormRecordScope;
  readonly currentSearch: string;
  /** Las preguntas que se ven en la planilla, en su orden. */
  readonly questions: readonly FormRecordColumnResponse[];
}) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const state = row.state ?? "Received";
  const own = scope === "own";
  const customerLabel = t("forms:records.respondent.customerFallback");
  const customer = !own && row.respondent.kind === "Contact" ? formatRespondentName(row.respondent, t) : undefined;
  const answer = own || customer ? undefined : namingQuestion(row, questions);
  const amount = own ? undefined : recordAmount(row, questions);

  return <li className="relative flex min-h-14 flex-col justify-center gap-0.5 border-b border-[var(--borde)] px-4 py-3 last:border-none">
    <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
      <Link to={recordFullHref(formId, row.id, currentSearch)} state={recordLinkState(row.displayNumber)}
        className="min-w-0 text-[0.96875rem] font-semibold text-[var(--t1)] tabular-nums wrap-anywhere after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-[var(--foco)]">
        {row.displayNumber}
      </Link>
      <span className="ml-auto flex flex-wrap justify-end gap-x-3">
        {row.hasUnresolvedActions ? <StatusDot tone="warning" label={t("forms:approval.unresolved")} /> : null}
        <StatusDot tone={recordStateTones[state]} label={t(`forms:recordStates.${state}`)} />
      </span>
    </span>
    {customer || answer || amount ? <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-[0.875rem] text-[var(--t2)]">
      {customer ? customer === customerLabel ? <span>{customer}</span> : <Datum label={customerLabel}>{customer}</Datum>
        : answer ? <Datum label={columnHeaderLabel(answer)}>{formatRecordCell(row, answer, format, t)}</Datum> : null}
      {amount ? <span className="ml-auto text-right text-[var(--t1)]"><Datum label={columnHeaderLabel(amount)}>{formatRecordCell(row, amount, format, t)}</Datum></span> : null}
    </span> : null}
  </li>;
}
