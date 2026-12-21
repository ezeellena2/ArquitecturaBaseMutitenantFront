import { LockKeyhole, ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { RoleResponse } from "@/shared/api/types";
import { Avatar } from "./Avatar";
import { CompactIdentity } from "./app/ListRow";
import { DetailGrid } from "./DetailGrid";
import { EmptyValue } from "./format/EmptyValue";
import { NumberText } from "./format/NumberText";

export function RoleIdentity({ role, scope, onOpen }: {
  role: RoleResponse; scope?: string; onOpen: (trigger: HTMLElement) => void;
}) {
  const { t } = useTranslation("roles");
  const Icon = role.isSystemRole ? LockKeyhole : ShieldCheck;
  return <CompactIdentity id={role.id} title={role.name} onOpen={onOpen}
    leading={<Avatar initials="" className="rounded-full bg-[var(--marca-t)] text-[var(--marca-tx)]" icon={<Icon aria-hidden="true" className="size-4" />} />}
    status={<span className="sr-only">{[scope, t(role.isSystemRole ? "roles:system" : "roles:custom")].filter(Boolean).join(" · ")}</span>} />;
}

export function RoleSummary({ role, scope, permissionCount }: { role: RoleResponse; scope: string; permissionCount: number }) {
  const { t } = useTranslation("roles");
  return <>
    <p className="pb-3 font-semibold wrap-anywhere">{role.name}</p>
    <DetailGrid layout="summary" items={[
      { key: "scope", label: t("roles:columns.scope"), value: scope },
      { key: "type", label: t("roles:columns.type"), value: t(role.isSystemRole ? "roles:system" : "roles:custom") },
      { key: "users", label: t("roles:columns.users"), value: <NumberText value={role.userCount} /> },
      { key: "permissions", label: t("roles:columns.permissions"), value: <NumberText value={permissionCount} /> },
      { key: "description", label: t("roles:columns.description"), value: role.description || <EmptyValue /> },
    ]} />
  </>;
}
