/** Las dos bandejas ofrecen los mismos tipos y estados y admiten únicamente fechas válidas del enlace. */
import type { TFunction } from "i18next";
import { z } from "zod";
import { schemaEnums } from "@/shared/api/generated/validation";

const instant = z.iso.datetime();

export function requestFilterOptions(t: TFunction) {
  return {
    typeOptions: [{ value: "all", label: t("helpdeskRequests:allTypes") }, ...schemaEnums.HelpdeskRequestType.map(value => ({
      value, label: t(`helpdeskRequests:types.${value}`),
    }))],
    statusOptions: [{ value: "all", label: t("helpdeskRequests:allStates") }, ...schemaEnums.HelpdeskStatusFilter.flatMap(value =>
      value ? [{ value, label: t(`helpdeskRequests:statuses.${value}`) }] : [])],
  };
}

/** Solo los valores válidos de la dirección pasan a la consulta y a los formateadores de fecha. */
export function requestFilters(values: { type?: string; status?: string; from?: string; to?: string }) {
  return {
    type: schemaEnums.HelpdeskRequestType.find(value => value === values.type),
    status: schemaEnums.HelpdeskStatusFilter.find(value => value === values.status),
    createdFromUtc: instant.safeParse(values.from).data,
    createdToUtc: instant.safeParse(values.to).data,
  };
}
