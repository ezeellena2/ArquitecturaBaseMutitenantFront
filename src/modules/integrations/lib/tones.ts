import { defineStatusTones, type StatusTones } from "@/shared/format/statusTones";
import { daysUntil } from "@/shared/time/serverClock";
import type { IntegrationCredentialRow, IntegrationCredentialStatus } from "../api/credentials";

const contractTones = defineStatusTones("IntegrationCredentialStatus", { active: "success", expired: "warning", revoked: "neutral" });

/** El estado del contrato o «Vence pronto», que sale de la fecha de una credencial activa. */
export type IntegrationDisplayStatus = IntegrationCredentialStatus | "expiring";

export const integrationStatusTones: StatusTones<IntegrationDisplayStatus> = {
  enum: contractTones.enum, tones: { ...contractTones.tones, expiring: "warning" },
};

/** El mismo plazo con el que la campana avisa. */
const expiringDays = 7;

export function integrationStatus(row: Pick<IntegrationCredentialRow, "status" | "expiresAtUtc">): IntegrationDisplayStatus {
  return row.status === "active" && daysUntil(row.expiresAtUtc) <= expiringDays ? "expiring" : row.status;
}
