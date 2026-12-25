import { useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import googleMark from "@/assets/google-mark.svg";
import { accountMethodsQueryKey, fetchLoginMethods } from "@/shared/account/api/loginMethods";
import type { AccountLoginMethod } from "@/shared/api/types";
import { useQuickDetail } from "@/shared/hooks/useQuickDetail";
import { CompactIdentity, CompactPhoneRow } from "@/shared/ui/app/ListRow";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { QuickDetail } from "@/shared/ui/QuickDetail";
import { RowActions } from "@/shared/ui/RowActions";
import { EmailText } from "@/shared/ui/format/EmailText";
import { PhoneText } from "@/shared/ui/format/PhoneText";
import { useFormat } from "@/shared/format/useFormat";
import { DeleteIcon, MailIcon, ShieldCheckIcon, StarIcon, WhatsAppIcon } from "@/shared/ui/icons";
import { List, ListItem } from "@/shared/ui/List";
import { StatusDotMark } from "@/shared/ui/StatusDot";
import { AccountGoogleButton } from "./AccountGoogleButton";

export type MethodAction = "verify" | "remove" | "primary";
interface Props {
  methods: readonly AccountLoginMethod[];
  canLinkGoogle?: boolean;
  refreshing?: boolean;
  onAction: (action: MethodAction, method: AccountLoginMethod, trigger?: HTMLButtonElement | null) => void;
}

function MethodIcon({ method }: { method: AccountLoginMethod }) {
  return method.type === "Google" ? <img src={googleMark} className="size-4" alt="" aria-hidden="true" /> : method.type === "Phone" ? <WhatsAppIcon className="size-4" /> : <MailIcon className="size-4" />;
}

// El estado de la fila solo aclara lo que requiere atención. La verificación figura en el detalle.
function methodDetail(method: AccountLoginMethod, t: (key: string, options?: Record<string, unknown>) => string): ReactNode {
  if (!method.isVerified) return <span className="inline-flex items-center gap-1.5 rounded-md bg-[var(--alerta-t)] px-2 py-1 text-[var(--alerta-tx)]"><StatusDotMark tone="warning" className="hidden max-md:block" />{t("pending")}</span>;
  const parts = [
    method.type === "Google" ? method.value : null,
    method.isPrimary ? t("primary") : null,
    method.managedByTenantId ? t("managed", { organization: method.managedByOrganizationName }) : null,
  ].filter((part): part is string => Boolean(part));
  if (parts.length === 0) return undefined;
  return <span className={method.isPrimary ? "rounded-md bg-[var(--s2)] px-2 py-1 text-[var(--marca-tx)]" : undefined}>{parts.join(" · ")}</span>;
}

function MethodDetails({ method }: { method: AccountLoginMethod }) {
  const { t } = useTranslation("account");
  return <DetailGrid layout="summary" items={[
    { key: "type", label: t("type"), value: t(method.type === "Phone" ? "phone" : method.type === "Google" ? "google" : "email") },
    { key: "value", label: t("destination"), value: method.type === "Phone" ? <PhoneText value={method.value} /> : method.value },
    { key: "status", label: t("status"), value: t(method.isVerified ? "verified" : "pending") },
    ...(method.isPrimary || method.managedByTenantId ? [{ key: "flags", label: t("flags"), value: <div className="grid gap-1">
      {method.isPrimary ? <span>{t("primary")}</span> : null}
      {method.managedByTenantId ? <span>{t("managed", { organization: method.managedByOrganizationName })}</span> : null}
    </div> }] : []),
  ]} />;
}

function MethodMenu({ method, onAction }: { method: AccountLoginMethod; onAction: Props["onAction"] }) {
  const { t } = useTranslation("account");
  const format = useFormat();
  const value = method.type === "Phone" ? format.formatPhone(method.value ?? "") : method.value;
  // Criterio-Tablas-Base2 (261): ninguna fila lleva un botón con texto; «Verificar» va primero en su ⋮.
  return <RowActions label={t("actionsFor", { value })} title={method.type === "Google" ? t("google") : value ?? undefined} actions={[
    { label: t("verify"), accessibleName: t("verify"), icon: ShieldCheckIcon, hidden: method.isVerified, onSelect: (trigger) => onAction("verify", method, trigger) },
    { label: t("makePrimary"), accessibleName: t("makePrimary"), icon: StarIcon, hidden: !method.canMakePrimary, onSelect: (trigger) => onAction("primary", method, trigger) },
    { label: t(method.type === "Google" ? "unlink" : "remove"), accessibleName: t(method.type === "Google" ? "unlink" : "remove"), icon: DeleteIcon, destructive: true, hidden: !method.canRemove, onSelect: (trigger) => onAction("remove", method, trigger) },
  ]} />;
}

export function LoginMethodsTable({ methods, canLinkGoogle = false, refreshing = false, onAction }: Props) {
  const { t } = useTranslation("account");
  const client = useQueryClient();
  // El GET de detalle ya confirmó la baja. Se retira la fila antes de devolver el foco,
  // incluso si la consulta de la lista termina antes de que Query notifique a React.
  const [missingId, setMissingId] = useState<string | null>(null);
  const rows = missingId ? methods.filter(({ id }) => id !== missingId) : methods;
  // Las capacidades del canal ya filtraron estas filas. Si se retira una, se cierra su consulta.
  const { open, close, selection } = useQuickDetail("login-methods", refreshing);
  const selected = methods.find(({ id }) => id === selection?.id);
  useEffect(() => { if (selection && !selected) close(); }, [selection, selected, close]);
  return <><List label={t("methods")}>
    {rows.map((method, index) => <CompactPhoneRow key={method.id}
      identity={<CompactIdentity id={method.id} leading={<span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-[var(--s2)] text-[var(--marca-tx)]"><MethodIcon method={method} /></span>}
        title={method.type === "Google" ? t("google") : method.type === "Phone" ? <PhoneText value={method.value} /> : <EmailText value={method.value ?? ""} />}
        onOpen={(trigger) => open(method.id, trigger, index)} />}
      summary={methodDetail(method, t)}
      trailing={!method.isVerified || method.canMakePrimary || method.canRemove ? <MethodMenu method={method} onAction={onAction} /> : null}
    />)}
    {canLinkGoogle ? <ListItem icon={<img src={googleMark} className="size-4" alt="" aria-hidden="true" />} title={t("google")} detail={t("unlinked")}>
      <AccountGoogleButton compact />
    </ListItem> : null}
  </List>
  {selection && selected ? <QuickDetail selection={selection} onClose={close} title={t("methodTitle")}
    queryKey={accountMethodsQueryKey} fullRecord load={fetchLoginMethods}
    matches={(response) => response.methods.some(({ id, type }) => id === selected.id && type === selected.type)}
    onMissing={() => {
      setMissingId(selected.id);
      return client.invalidateQueries({ queryKey: accountMethodsQueryKey });
    }}>
    {(response) => <MethodDetails method={response.methods.find(({ id }) => id === selected.id)!} />}
  </QuickDetail> : null}
  </>;
}
