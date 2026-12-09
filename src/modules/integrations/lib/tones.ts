import { defineStatusTones } from "@/shared/format/statusTones";

export const integrationStatusTones = defineStatusTones("IntegrationCredentialStatus", { active: "success", expired: "warning", revoked: "neutral" });
