import { ChevronRight } from "lucide-react";
import { useCallback, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import type { HomeCompanyCard, HomeOrganizationSummary, HomeResponse } from "@/shared/api/types";
import { publicPageStateTones } from "@/shared/format/statusTones";
import { useFormat } from "@/shared/format/useFormat";
import { countOf } from "@/shared/format/countOf";
import { useQueryClient } from "@tanstack/react-query";
import { useCurrentUser } from "@/auth/useCurrentUser";
import { useQuickDetail } from "@/shared/hooks/useQuickDetail";
import { CompactIdentity, CompactPhoneRow } from "@/shared/ui/app/ListRow";
import { Button } from "@/shared/ui/button";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { QuickDetail } from "@/shared/ui/QuickDetail";
import { activeOrganization } from "@/tenancy/access";
import { fetchHome, homeQueryKey } from "../api/home";
import { initials } from "@/shared/lib/initials";
import { repeatedNames } from "@/shared/lib/repeatedNames";
import { StatusBadge } from "@/shared/ui/format/StatusBadge";
import { DomainText } from "@/shared/ui/format/EmailText";
import { companyDetail } from "./companyDetail";
import { areaIcons, areaPaths, type HomeArea } from "./pendingItems";
import type { ModuleHomeCard } from "@/shared/modules/types";

/** La tarjeta de un módulo que mandó el back (`moduleCards`, CC08) con su total. */
export interface ModuleCardRow { card: ModuleHomeCard; total: number }

/** D41. Rótulo y valor se ajustan a la tarjeta, incluso con el panel de Administración abierto. */
function AreaCard({ to, icon, title, detail }: { to: string; icon: ReactNode; title: string; detail: ReactNode }) {
  return <Link to={to} className="flex min-w-0 flex-col items-start gap-1.5 rounded-[0.875rem] border border-[var(--borde)] bg-[var(--superficie)] px-3 py-4 text-[var(--t1)] hover:border-[var(--borde2)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--foco)]">
    <span aria-hidden="true" className="inline-flex size-9 items-center justify-center rounded-xl bg-[var(--marca-t)] text-[var(--marca-tx)]">{icon}</span>
    <span className="max-w-full text-sm font-medium text-[var(--t2)] wrap-anywhere">{title}</span>
    <span className="max-w-full text-[0.9375rem] font-semibold wrap-anywhere">{detail}</span>
  </Link>;
}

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

/** D44. Releer el acceso antes de mostrar el equipo, incluso si la tarjeta ya estaba visible. */
export function CompanyCards({ companies }: { companies: readonly HomeCompanyCard[] }) {
  const { t } = useTranslation("home");
  const format = useFormat();
  const client = useQueryClient();
  const { data: me } = useCurrentUser();
  const { open, selection, close } = useQuickDetail(
    JSON.stringify(["companies", me?.id, me?.activeTenantId, me?.effectivePermissions]), false);
  const selected = companies.find((company) => company.companyId === selection?.id);
  const repeated = repeatedNames(companies, (company) => company.name);
  const label = (company: HomeCompanyCard) => repeated(company) && company.roles.length
    ? company.name + " · " + company.roles.join(", ") : company.name;
  const updateHome = useCallback(({ home }: { home: HomeResponse; company: HomeCompanyCard }, updatedAt: number) => {
    const previous = client.getQueryState(homeQueryKey);
    if (previous && previous.dataUpdatedAt <= updatedAt) client.setQueryData(homeQueryKey, home, { updatedAt });
  }, [client]);
  const organization = activeOrganization(me)?.name;
  const destination = (company: HomeCompanyCard) => "/org/empresas/" + encodeURIComponent(company.companyId);
  return <>
    <ul className="overflow-hidden bg-[var(--superficie)] md:rounded-xl md:border md:border-[var(--borde)]">
      {companies.map((company, index) => <CompactPhoneRow key={company.companyId}
        identity={<CompactIdentity id={company.companyId} title={company.name} label={label(company)}
          leading={<span aria-hidden="true" className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-[var(--marca-t)] text-sm font-bold text-[var(--marca-tx)]">{initials(company.name)}</span>}
          onOpen={(trigger) => open(company.companyId, trigger, index)} />}
        summary={company.roles.join(", ")}
        trailing={<Link to={destination(company)} aria-label={t("openCompany", { name: label(company) })}
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-md text-[var(--marca-tx)] focus-visible:outline-2 focus-visible:outline-[var(--foco)]">
          <ChevronRight aria-hidden="true" className="size-5" /></Link>} />)}
    </ul>
    {selection && selected && <QuickDetail selection={selection} onClose={close} title={t("companyAccess")}
      queryKey={homeQueryKey}
      load={async (signal) => {
        const home = await fetchHome(signal);
        const company = !home.organization && home.companies.find((item) => item.companyId === selection.id);
        return company ? { company, home } : undefined;
      }}
      matches={({ company }) => company.companyId === selected.companyId}
      onRead={updateHome}
      onMissing={() => client.invalidateQueries({ queryKey: homeQueryKey })}
      footer={({ company }) => <Button variant="outline" asChild className="min-h-11 max-md:flex-1">
        <Link to={destination(company)}>{t("goToCompany")}<span className="sr-only">{company.name}</span></Link></Button>}>
      {({ company }) => <DetailGrid layout="summary" items={[
        { key: "company", label: t("toResolve.company"), value: company.name },
        { key: "access", label: t("cards.roles.title"), value: companyDetail(company, t, format) },
        ...(organization ? [{ key: "organization", label: t("companyOrganization"), value: organization }] : []),
      ]} />}
    </QuickDetail>}
  </>;
}
