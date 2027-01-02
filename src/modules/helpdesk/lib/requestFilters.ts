/** Las dos bandejas ofrecen los mismos tipos y estados y admiten únicamente fechas válidas del enlace. */
import type { TFunction } from "i18next";
import { z } from "zod";
import { schemaEnums } from "@/shared/api/generated/validation";
import type { MultipleFilter } from "@/shared/ui/FilterBar";

type Status = (typeof schemaEnums.HelpdeskRequestStatus)[number];
const openStates: readonly Status[] = ["Received", "InProgress"];

const instant = z.iso.datetime();

export function requestFilterOptions(t: TFunction) {
  return {
    typeOptions: [{ value: "all", label: t("helpdeskRequests:allTypes") }, ...schemaEnums.HelpdeskRequestType.map(value => ({
      value, label: t(`helpdeskRequests:types.${value}`),
    }))],
  };
}

/** Los estados de la dirección, en su orden. «Open» sigue valiendo por los enlaces guardados y reúne los dos abiertos. */
function selectedStates(value?: string): Status[] {
  const chosen = value?.split(",") ?? [];
  return schemaEnums.HelpdeskRequestStatus.filter(state => chosen.includes(state) || chosen.includes("Open") && openStates.includes(state));
}

export function requestStateFilter(t: TFunction, value: string | undefined, onChange: (value?: string) => void): MultipleFilter {
  const selected = selectedStates(value);
  return {
    key: "status", multiple: true, label: t("helpdeskRequests:state"), menuLabel: t("helpdeskRequests:state"),
    active: selected.length > 0, value: selected, placeholder: t("helpdeskRequests:allStates"),
    filterClearLabel: t("helpdeskRequests:clearStates"),
    options: schemaEnums.HelpdeskRequestStatus.map(state => ({ value: state, label: t(`helpdeskRequests:statuses.${state}`) })),
    onChange: next => onChange(selectedStates(next.join(",")).join(",") || undefined),
  };
}

/** Un solo estado, o los dos abiertos, viajan como antes: así responde igual un servidor que todavía no conoce la lista. */
function stateQuery(value?: string) {
  const states = selectedStates(value);
  if (states.length === 1) return { status: states[0] };
  if (states.length === openStates.length && openStates.every(state => states.includes(state))) return { status: "Open" as const };
  return { statuses: states.length ? states : undefined };
}

/** Solo los valores válidos de la dirección pasan a la consulta y a los formateadores de fecha. */
export function requestFilters(values: { type?: string; status?: string; from?: string; to?: string }) {
  return {
    type: schemaEnums.HelpdeskRequestType.find(value => value === values.type),
    ...stateQuery(values.status),
    createdFromUtc: instant.safeParse(values.from).data,
    createdToUtc: instant.safeParse(values.to).data,
  };
}
