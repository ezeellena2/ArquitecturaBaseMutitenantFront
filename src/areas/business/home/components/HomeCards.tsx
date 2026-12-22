import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import type { HomeCompanyCard, HomeOrganizationSummary } from "@/shared/api/types";
import { publicPageStateTones } from "@/shared/format/statusTones";
import { useFormat } from "@/shared/format/useFormat";
import { countOf } from "@/shared/format/countOf";
import { initials } from "@/shared/lib/initials";
import { StatusBadge } from "@/shared/ui/format/StatusBadge";
import { DomainText } from "@/shared/ui/format/EmailText";
import { companyDetail } from "./companyDetail";
import { areaIcons, areaPaths, type HomeArea } from "./pendingItems";
import type { ModuleHomeCard } from "@/shared/modules/types";

/** La tarjeta de un módulo que mandó el back (`moduleCards`, CC08) con su total. */
export interface ModuleCardRow { card: ModuleHomeCard; total: number }

function Card({ to, icon, title, detail }: { to: string; icon: ReactNode; title: string; detail: ReactNode }) {
  return <Link to={to}
    className="flex min-w-0 items-center gap-3 rounded-[0.875rem] border border-[var(--borde)] bg-[var(--superficie)] p-4 text-[var(--t1)] hover:border-[var(--borde2)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--foco)]">
    <span aria-hidden="true" className="inline-flex size-9 shrink-0 items-center justify-center rounded-[0.625rem] bg-[var(--marca-t)] text-[0.78125rem] font-bold text-[var(--marca-tx)]">{icon}</span>
    <span className="flex min-w-0 flex-1 flex-col gap-0.75">
      <span className="text-[0.875rem] font-semibold">{title}</span>
      <span className="text-[0.78125rem] text-[var(--t3)] [overflow-wrap:anywhere]">{detail}</span>
    </span>
    <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-[var(--t3)]" />
  </Link>;
}

/** D41. Rótulo y valor se ajustan a la tarjeta, incluso con el panel de Administración abierto. */
function AreaCard({ to, icon, title, detail }: { to: string; icon: ReactNode; title: string; detail: ReactNode }) {
  return <Link to={to} className="flex min-w-0 flex-col items-start gap-1.5 rounded-[0.875rem] border border-[var(--borde)] bg-[var(--superficie)] px-3 py-4 text-[var(--t1)] hover:border-[var(--borde2)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--foco)]">
    <span aria-hidden="true" className="inline-flex size-9 items-center justify-center rounded-xl bg-[var(--marca-t)] text-[var(--marca-tx)]">{icon}</span>
    <span className="max-w-full text-sm font-medium text-[var(--t2)] wrap-anywhere">{title}</span>
    <span className="max-w-full text-[0.9375rem] font-semibold wrap-anywhere">{detail}</span>
  </Link>;
}

// Las tarjetas que entren enteras en el ancho que de verdad queda, de 15 rem como mínimo: cuatro por fila con el asistente
// cerrado y dos o tres con él abierto al costado, sin partir palabras (174). Antes eran cuatro desde `lg` sin mirar el lugar
// que le saca el asistente, y cada tarjeta quedaba en unos 130 px.
const grid = "grid gap-3.5 grid-cols-[repeat(auto-fill,minmax(min(100%,15rem),1fr))]";

/** Tablero Inicio-Org: una tarjeta por área que la API devolvió, cada una con su dato real. */
export function AreaCards({ organization, moduleCards = [] }: { organization: HomeOrganizationSummary; moduleCards?: readonly ModuleCardRow[] }) {
  const { t } = useTranslation("home");
  const format = useFormat();
  const details: [HomeArea, ReactNode][] = [];
  if (organization.users) details.push(["users", t("cards.users.count", countOf(format, organization.users.total))]);
  if (organization.roles) details.push(["roles", t("cards.roles.count", countOf(format, organization.roles.total))]);
  if (organization.companies) details.push(["companies", t("cards.companies.count", countOf(format, organization.companies.total))]);
  if (organization.publicPage) {
    details.push(["publicPage", <StatusBadge key="page" tones={publicPageStateTones} value={organization.publicPage.state} />]);
  }
  if (organization.settings) details.push(["settings", organization.settings.domain
    ? <DomainText key="domain" value={organization.settings.domain} /> : t("cards.settings.noDomain")]);
  if (organization.audit) {
    const last = organization.audit.lastChangeAtUtc;
    // Tablero Inicio-Org (base de la 12): la tarjeta de Auditoría dice cuándo fue el último cambio, con fecha y hora completas.
    details.push(["audit", last ? format.formatDateTime(last) : t("cards.audit.noChanges")]);
  }
  return <nav aria-label={t("areas")} className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,8.5rem),1fr))] gap-2.5 [&:has(>a:only-child)]:max-w-55">
    {details.map(([area, detail]) => {
      const Icon = areaIcons[area];
      return <AreaCard key={area} to={areaPaths[area]} icon={<Icon className="size-4.5" />} title={t(`cards.${area}.title`)} detail={detail} />;
    })}
    {/* Inicio-Org: después de las del núcleo, las de los módulos («WhatsApp · 2 números»). */}
    {moduleCards.map(({ card, total }) => <AreaCard key={card.key} to={card.to} icon={<card.icon className="size-4.5" />} title={t(card.titleKey)}
      detail={t(card.detailKey, { count: total })} />)}
  </nav>;
}

/** Tablero Inicio-Miembro: las empresas donde la persona tiene roles. */
export function CompanyCards({ companies }: { companies: readonly HomeCompanyCard[] }) {
  const { t } = useTranslation("home");
  const format = useFormat();
  return <div className={grid}>
    {companies.map((company) => <Card key={company.companyId} to={`/org/empresas/${company.companyId}`} icon={initials(company.name)}
      title={company.name} detail={companyDetail(company, t, format)} />)}
  </div>;
}
