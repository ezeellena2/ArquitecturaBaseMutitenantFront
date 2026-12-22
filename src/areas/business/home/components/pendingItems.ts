import type { TFunction } from "i18next";
import { BuildingIcon, ClipboardIcon, GlobeIcon, KeyIcon, SlidersHorizontalIcon, UsersIcon, type IconComponent } from "@/shared/ui/icons";
import type { HomeResponse, PendingGroup, PendingItem } from "@/shared/api/types";
import { validationConstraints } from "@/shared/api/generated/validation";
import type { StatusTone } from "@/shared/ui/StatusDot";
import type { ModuleHomeCard, ModulePendingKind } from "@/shared/modules/types";

export type HomeArea = "users" | "roles" | "companies" | "publicPage" | "settings" | "audit";

// Íconos y destinos del tablero Inicio-Org (llave para Roles y globo para la Página, como el tablero).
export const areaIcons: Record<HomeArea, IconComponent> = {
  users: UsersIcon, roles: KeyIcon, companies: BuildingIcon, publicPage: GlobeIcon, settings: SlidersHorizontalIcon, audit: ClipboardIcon,
};

export const areaPaths: Record<HomeArea, string> = {
  users: "/org/usuarios", roles: "/org/roles", companies: "/org/empresas", publicPage: "/org/pagina",
  settings: "/org/configuracion", audit: "/org/auditoria",
};

export interface PendingRow {
  key: string;
  /** El área del núcleo o la tarjeta del módulo (`whatsapp`): la usan los globitos de los atajos del teléfono. */
  area: string;
  icon: IconComponent;
  areaLabel: string;
  title: string;
  detail?: string;
  state: string;
  phoneState: string;
  tone: StatusTone;
  action: string;
  to: string;
  since: string | null;
  /** La empresa del pendiente, como la manda el back (B4): la de quien administra una empresa sin roles de la organización. */
  company: string | null;
}

export interface PendingRowGroup {
  key: string;
  title: string;
  area: string;
  areaLabel: string;
  totalCount: number;
  rows: readonly PendingRow[];
  to: string;
}

export type OpenPending = (row: PendingRow, trigger: HTMLButtonElement) => void;

// El índice desempata filas de la vista previa. Nunca usar el asunto como clave de caché.
function pendingKey(item: PendingItem, index: number) {
  return `${item.kind}:${item.companyId ?? ""}:${item.targetId ?? ""}:${index}`;
}

const pendingDomains = `${areaPaths.settings}?domainStatus=Pending`;

/** Lo que suman los módulos: sus tipos de pendiente y las tarjetas a las que pertenecen (su rótulo y su ícono). */
export interface ModuleHomeParts {
  readonly cards: readonly ModuleHomeCard[];
  readonly pending: readonly ModulePendingKind[];
}

/** Compatibilidad con respuestas anteriores: el grupo conserva su total antes de recortar la vista previa. */
export function describePendingGroups(home: HomeResponse | undefined, t: TFunction,
  formatDate: (value: string) => string, modules: ModuleHomeParts = { cards: [], pending: [] }): PendingRowGroup[] {
  let source = home?.pendingGroups;
  if (source == null) {
    const legacy = new Map<string, PendingGroup>();
    for (const item of home?.pending ?? []) {
      const key = `${item.kind}:${item.companyId ?? ""}`;
      const group = legacy.get(key) ?? { area: item.area, kind: item.kind, companyId: item.companyId, companyName: item.companyName, totalCount: 0, items: [] };
      group.totalCount++;
      if (group.items.length < validationConstraints.PendingGroup.items.maxItems) group.items.push(item);
      legacy.set(key, group);
    }
    source = [...legacy.values()];
  }
  return source.flatMap((group): PendingRowGroup[] => {
    const contributed = modules.pending.find((kind) => kind.kind === group.kind);
    if (contributed) {
      const card = modules.cards.find((entry) => entry.key === contributed.card);
      if (!card) return [];
      const state = t(contributed.stateKey);
      const rows = group.items.map((item, index): PendingRow => ({ ...contributed.describe(item),
        key: pendingKey({ ...item, companyId: group.companyId ?? item.companyId }, index), area: card.key, icon: card.icon,
        areaLabel: t(card.titleKey), state, phoneState: state, tone: item.urgent ? "danger" : "warning", action: t(contributed.actionKey),
        since: item.sinceUtc ?? null, company: item.companyName ?? null }));
      return rows.length ? [{ key: `${group.kind}:${group.companyId ?? ""}`, title: t(contributed.groupKey), area: card.key,
        areaLabel: group.companyName ?? t(card.titleKey), totalCount: group.totalCount, rows, to: contributed.to }] : [];
    }
    const rows = group.items.map((item, index) => describePending({ ...item, companyId: group.companyId ?? item.companyId,
      companyName: group.companyName ?? item.companyName }, index, t, formatDate)).filter((row): row is PendingRow => row !== null);
    const first = rows[0];
    if (!first || !["invitationExpired", "deletionRequested", "domainUnverified", "publicPageDraft", "publicPageBlocked"].includes(group.kind)) return [];
    const to = group.kind === "invitationExpired" ? group.companyId
      ? `/org/empresas/${encodeURIComponent(group.companyId)}?state=Expired` : "/org/usuarios?state=Expired"
      : group.kind === "deletionRequested" ? "/org/usuarios?state=PendingDeletion"
        : group.kind === "domainUnverified" ? pendingDomains : first.to;
    return [{ key: `${group.kind}:${group.companyId ?? ""}`, title: t(`home:pending.${group.kind}.group`),
      area: first.area, areaLabel: group.companyName ?? first.areaLabel, totalCount: group.totalCount, rows, to }];
  });
}

export const pendingTotal = (groups: readonly PendingRowGroup[]) => groups.reduce((sum, group) => sum + group.totalCount, 0);

/** Arma el texto de una fila de «Para resolver» (ADR 0040). Un tipo que el front no conoce no se muestra. */
export function describePending(item: PendingItem, index: number, t: TFunction,
  formatDate: (value: string) => string): PendingRow | null {
  const base = (area: HomeArea, kind: string, fields: { title: string; detail?: string; to: string }): PendingRow => {
    const state = t(`home:pending.${kind}.state`);
    return {
      key: pendingKey(item, index), area, icon: areaIcons[area], areaLabel: t(`home:cards.${area}.title`), state,
      phoneState: kind === "invitationExpired" ? t("home:pending.invitationExpired.phoneState") : state,
      tone: item.urgent ? "danger" : "warning", action: t(`home:pending.${kind}.action`), since: item.sinceUtc ?? null,
      company: item.companyName ?? null,
      ...fields,
    };
  };
  switch (item.kind) {
    case "invitationExpired":
      // Decisión 87: la invitación vencida de una empresa se resuelve desde la ficha de esa empresa (tableros
      // Inicio-Miembro y M-Inicio-Miembro); la de la organización, desde Usuarios.
      return base("users", item.kind, { title: item.subject ?? "", detail: t("home:pending.invitationExpired.detail"),
        to: item.companyId ? `/org/empresas/${encodeURIComponent(item.companyId)}` : "/org/usuarios?state=Expired" });
    case "deletionRequested":
      return base("users", item.kind, { title: item.subject ?? "",
        detail: item.dueAtUtc ? t("home:pending.deletionRequested.detail", { date: formatDate(item.dueAtUtc) }) : undefined,
        to: `/org/usuarios/${item.targetId ?? ""}` });
    case "domainUnverified":
      return base("settings", item.kind, { title: item.subject || t("home:pending.domainUnverified.title"), to: pendingDomains });
    case "publicPageDraft":
    case "publicPageBlocked":
      return base("publicPage", item.kind, { title: t(`home:pending.${item.kind}.title`), to: areaPaths.publicPage });
    default:
      return null;
  }
}
