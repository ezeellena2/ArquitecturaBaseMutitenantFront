import { ArrowRight } from "lucide-react";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import type { HomeCompanyCard, HomeOrganizationSummary } from "@/shared/api/types";
import { validationConstraints } from "@/shared/api/generated/validation";
import { NumberText } from "@/shared/ui/format/NumberText";
import { PhoneHomeSheet } from "@/shared/ui/app/PhoneHomeSheet";
import { PhoneNotificationBell } from "@/layouts/notifications/NotificationBell";
import { CompanyCards } from "./HomeCards";
import { areaIcons, areaPaths, pendingTotal, type HomeArea, type PendingRowGroup } from "./pendingItems";
import type { ModuleCardRow } from "./HomeCards";
import type { OpenPending } from "./pendingItems";
import { PendingIdentity } from "./PendingIdentity";
import { CompactPhoneRow } from "@/shared/ui/app/ListRow";
import { DateText } from "@/shared/ui/format/DateText";

const areas: readonly HomeArea[] = ["users", "roles", "companies", "publicPage", "settings", "audit"];

const titleRow = "flex items-baseline gap-2 px-5 pb-1 pt-4";
const titleClass = "text-[1.125rem] leading-[normal] font-bold tracking-[-0.01em] text-[var(--t1)]";

export function PhoneOrganizationHome({ organization, moduleCards, groups, onOpen }: {
  onOpen: OpenPending;
  organization: HomeOrganizationSummary;
  /** Los atajos de los módulos (M-Inicio-Org: «WhatsApp»), después de los del núcleo. */
  moduleCards: readonly ModuleCardRow[];
  groups: readonly PendingRowGroup[];
}) {
  return <>
    <div className="@container">
      <Shortcuts organization={organization} moduleCards={moduleCards} groups={groups} />
    </div>
    <div className="h-2 shrink-0 bg-[var(--s2)]" />
    <ToResolveRows groups={groups} onOpen={onOpen} />
  </>;
}

export function PhoneMemberHome({ onOpen, companies, groups, firstName, organizationName }: {
  onOpen: OpenPending;
  companies: readonly HomeCompanyCard[];
  groups: readonly PendingRowGroup[];
  firstName: string;
  organizationName: string;
}) {
  const { t } = useTranslation("home");

  return <PhoneHomeSheet
    greeting={firstName ? t("greeting", { name: firstName }) : t("greetingUnnamed")}
    organizationName={organizationName}
    bell={<PhoneNotificationBell tone="cover" />}
  >
    <YourCompanies companies={companies} />
    {/* M-Inicio-Miembro («Administra su empresa»): la franja gris, 8 debajo de las empresas, y su «Para resolver». */}
    {groups.length > 0 ? <>
      <div className="mt-2 h-2 shrink-0 bg-[var(--s2)]" />
      <ToResolveRows groups={groups} onOpen={onOpen} />
    </> : null}
  </PhoneHomeSheet>;
}

function Shortcuts({ organization, moduleCards, groups }: { organization: HomeOrganizationSummary; moduleCards: readonly ModuleCardRow[]; groups: readonly PendingRowGroup[] }) {
  const { t } = useTranslation("home");
  const pendingByArea = new Map<string, number>();
  for (const group of groups) pendingByArea.set(group.area, (pendingByArea.get(group.area) ?? 0) + group.totalCount);
  const shortcuts = [
    ...areas.filter((area) => organization[area] != null).map((area) => ({ key: area, Icon: areaIcons[area], to: areaPaths[area], label: t(`cards.${area}.short`) })),
    ...moduleCards.map(({ card }) => ({ key: card.key, Icon: card.icon, to: card.to, label: t(card.shortKey) })),
  ];

  return <nav aria-label={t("areas")} className="grid grid-cols-3 @sm:grid-cols-4 gap-1.5 px-2 pb-4 pt-5">
    {shortcuts.map(({ key: area, Icon, to, label }) => {
      const count = pendingByArea.get(area) ?? 0;
      return <Link key={area} to={to} aria-label={count > 0 ? t("shortcutPending", { area: label, count }) : label}
        className="flex min-w-0 flex-col items-center gap-1 py-1 text-center text-xs leading-[normal] font-medium text-[var(--t1)] wrap-anywhere focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--foco)]">
        <span className="relative inline-flex size-11.5 items-center justify-center rounded-full border border-[var(--borde)] bg-[var(--superficie)] text-[var(--marca-tx)]">
          <Icon aria-hidden="true" className="size-5" />
          {count > 0 ? <span aria-hidden="true" className="absolute -right-0.5 -top-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-[0.625rem] bg-[var(--peligro)] px-1.5 text-[0.71875rem] font-bold text-[var(--superficie)] shadow-[0_0_0_2px_var(--superficie)]"><NumberText value={count} /></span> : null}
        </span>
        {label}
      </Link>;
    })}
  </nav>;
}

/** M-Inicio-Miembro: «Tus empresas», una fila por empresa con sus iniciales, rol y ›. */
function YourCompanies({ companies }: { companies: readonly HomeCompanyCard[] }) {
  const { t } = useTranslation("home");
  const titleId = useId();

  return <section aria-labelledby={titleId}>
    <div className={titleRow}><h2 id={titleId} className={titleClass}>{t("yourCompanies")}</h2></div>
    <CompanyCards companies={companies} />
  </section>;
}

/** M-Inicio-Org y M-Inicio-Miembro: «Para resolver», con la cantidad, en filas con consulta y acción separadas. */
function ToResolveRows({ groups, onOpen }: { groups: readonly PendingRowGroup[]; onOpen: OpenPending }) {
  const { t } = useTranslation("home");
  const titleId = useId();

  return <section aria-labelledby={titleId}>
    <div className={titleRow}>
      <h2 id={titleId} className={titleClass}>{t("toResolve.title")}</h2>
      <span className="text-[0.875rem] font-semibold text-[var(--t3)]"><NumberText value={pendingTotal(groups)} /></span>
    </div>
    {groups.length === 0
      ? <p className="px-5 py-4 text-[0.9375rem] font-semibold text-[var(--t1)]">{t("toResolve.empty")}</p>
      : groups.map((group) => <div key={group.key}>
        <div className="flex items-baseline gap-1.5 px-5 pb-0.5 pt-3.5 text-[0.8125rem] text-[var(--t3)]">
          <strong className="font-semibold text-[var(--t2)]">{group.title}</strong><span>{`· ${group.areaLabel}`}</span>
          <span className="ml-auto font-semibold"><NumberText value={group.totalCount} /></span>
        </div>
        <ul>{group.rows.map((row) => {
          return <CompactPhoneRow key={row.key} identity={<PendingIdentity row={row} onOpen={onOpen} phone />}
            summary={row.since ? <DateText value={row.since} /> : null}
            trailing={<Link to={row.to} className="inline-flex min-h-11 items-center px-2 text-sm font-semibold text-[var(--marca-tx)] focus-visible:outline-2 focus-visible:outline-[var(--foco)]">{row.action}</Link>} />;
        })}
        </ul>
        {group.totalCount > validationConstraints.PendingGroup.items.maxItems ? <Link to={group.to} className="ml-18 mb-1.5 mt-0.5 inline-flex items-center gap-1.5 py-2 text-[0.9375rem] font-semibold text-[var(--marca-tx)]">{t("toResolve.viewAll")}<ArrowRight aria-hidden="true" className="size-3.5" /></Link> : null}
      </div>)}
  </section>;
}
