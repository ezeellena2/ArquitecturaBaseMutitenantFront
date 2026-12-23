import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Sun } from "lucide-react";
import { Link } from "react-router";
import { HomeMenuButton } from "@/shared/ui/app/HomeMenuButton";
import { Button } from "@/shared/ui/button";
import { QuickDetail } from "@/shared/ui/QuickDetail";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { useQuickDetail } from "@/shared/hooks/useQuickDetail";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useCurrentUser } from "@/auth/useCurrentUser";
import { useFormat } from "@/shared/format/useFormat";
import { nowUtc } from "@/shared/time/serverClock";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { DateText } from "@/shared/ui/format/DateText";
import { LoadErrorPage } from "@/shared/ui/LoadErrorPage";
import { Page } from "@/shared/ui/Page";
import { ModuleHome } from "@/shared/modules/ModuleRegistry";
import { useModuleBusinessHome } from "@/shared/modules/useModules";
import { fetchHome, homeQueryKey } from "../api/home";
import { AreaCards, CompanyCards } from "../components/HomeCards";
import { PhoneMemberHome, PhoneOrganizationHome } from "../components/PhoneHome";
import { describePendingGroups, type OpenPending } from "../components/pendingItems";
import { ToResolve } from "../components/ToResolve";
import { PendingTitle } from "../components/PendingIdentity";
import { activeOrganization } from "@/tenancy/access";
import { AssistantProposalDialog } from "@/shared/assistant-actions";

/**
 * Inicio de la organización (ADR 0040). La API decide qué ve cada persona: con permisos de la organización, las
 * tarjetas de sus áreas (Inicio-Org); si no, «Tus empresas» (Inicio-Miembro). Debajo, «Para resolver». Encima, el diálogo
 * de la propuesta del asistente que se confirma en un diálogo (ADR 0068 §9): lo que guarda vuelve a leer el Inicio, que
 * cuenta lo que cambió.
 */
export function BusinessHomePage() {
  const { t } = useTranslation(["home", "common"]);
  const format = useFormat();
  const { data: currentUser } = useCurrentUser();
  const { phone } = useAppChrome();
  const home = useQuery({ queryKey: homeQueryKey, queryFn: ({ signal }) => fetchHome(signal), meta: { blocksView: true, silent: true } });
  const client = useQueryClient();
  const proposalDialog = <AssistantProposalDialog onSaved={() => client.invalidateQueries({ queryKey: homeQueryKey })} />;
  const organizationName = activeOrganization(currentUser)?.name ?? "";
  const modules = useModuleBusinessHome();
  const groups = describePendingGroups(home.data, t, format.formatDate, modules);
  const organization = home.data?.organization;
  const rows = groups.flatMap((group) => group.rows);
  const { open, selection, close } = useQuickDetail(
    JSON.stringify(["home", currentUser?.id, activeOrganization(currentUser)?.id, currentUser?.effectivePermissions, currentUser?.features]), home.isFetching);
  // El retorno de foco cuenta todas las filas con detalle. En D44 «Tus empresas» precede a «Para resolver».
  const pendingOffset = organization ? 0 : home.data?.companies.length ?? 0;
  const showPending: OpenPending = (row, trigger) => open(row.key, trigger, pendingOffset + rows.indexOf(row));
  const selected = selection ? rows[selection.index - pendingOffset] : undefined;
  useEffect(() => {
    if (selection && selected?.key !== selection.id) close();
  }, [selection, selected?.key, close]);
  // CC08: el back manda las tarjetas de los módulos que la persona ve; el front pone su rótulo, su ícono y su destino.
  const moduleCards = (home.data?.moduleCards ?? []).flatMap((row) => {
    const card = modules.cards.find((entry) => entry.key === row.key);
    return card ? [{ card, total: row.total }] : [];
  });

  const memberPhone = phone && home.data && !organization
    ? <PhoneMemberHome onOpen={showPending} companies={home.data.companies} groups={groups} organizationName={organizationName}
      firstName={currentUser?.displayName?.trim().split(/\s+/)[0] ?? ""} /> : null;

  const title = t("common:home.title");
  const member = home.data && !organization ? <div className="flex flex-col gap-5">
    <h2 className="mb-[-0.375rem] mt-1 text-[0.9375rem] font-semibold text-[var(--t1)]">{t("home:yourCompanies")}</h2>
    <CompanyCards companies={home.data.companies} />
    {groups.length > 0 ? <ToResolve groups={groups} onOpen={showPending} /> : null}
  </div> : null;
  const cards = organization ? <AreaCards organization={organization} moduleCards={moduleCards} /> : null;
  const pending = <ToResolve groups={groups} onOpen={showPending} />;
  // D41: la portada pertenece al inicio de Organización. El módulo conserva su propio encabezado.
  const name = currentUser?.firstName?.trim();
  const greeting = name ? t("home:organizationGreeting", { name }) : t("home:organizationGreetingUnnamed");
  const menu = <HomeMenuButton />;
  const original = organization ? <Page title={phone ? title : greeting} phoneBody="flush" phoneSubtitle={organizationName}
    cover={{ leading: <Sun className="size-5" />, phoneAction: menu }} actions={phone ? undefined : menu}
    summary={<>
      {phone ? <strong className="mb-1 block text-[1.125rem] leading-tight tracking-tight">{greeting}</strong> : null}
      {organizationName ? <>{organizationName}{" · "}</> : null}<HomeDate />
    </>}>
    {phone ? <PhoneOrganizationHome organization={organization} moduleCards={moduleCards} groups={groups} onOpen={showPending} />
      : <div className="flex flex-col gap-5">{cards}{pending}</div>}
  </Page> : <Page title={title} summary={organizationName}>{member}</Page>;
  const moduleContent = organization ? <div className="flex flex-col gap-5">{pending}{cards}</div> : member;
  const loadError = home.isError && !home.data ? <LoadErrorPage screen={title} onRetry={() => { void home.refetch(); }} /> : null;
  const fallback = loadError ?? memberPhone ?? original;
  return <>{phone ? fallback : <ModuleHome access="business" fallback={fallback}>{loadError ?? moduleContent}</ModuleHome>}{proposalDialog}
    {home.data && selection && selected?.key === selection.id ? <QuickDetail selection={selection} onClose={close}
      title={t("home:toResolve.pending")} queryKey={homeQueryKey}
      load={async (signal) => {
        const fresh = await fetchHome(signal);
        if (Boolean(fresh.organization) !== Boolean(organization)) return;
        return describePendingGroups(fresh, t, format.formatDate, modules)
          .flatMap((group) => group.rows).find((row) => row.key === selection.id);
      }}
      matches={(row) => row.title === selected.title && row.to === selected.to}
      onMissing={home.refetch}
      footer={(row) => <Button variant="outline" asChild className="min-h-11 max-md:w-full"><Link to={row.to}>{row.action}</Link></Button>}>
      {(row) => <DetailGrid layout="summary" items={[
        { key: "pending", label: t("home:toResolve.pending"), value: <PendingTitle row={row} /> },
        { key: "area", label: t("home:toResolve.area"), value: row.areaLabel },
        { key: "state", label: t("home:toResolve.state"), value: row.state },
        { key: "since", label: t("home:toResolve.since"), value: <DateText value={row.since} /> },
        ...(row.company ? [{ key: "company", label: t("home:toResolve.company"), value: row.company }] : []),
        ...(row.detail ? [{ key: "detail", label: t("home:pendingDetail"), value: row.detail }] : []),
      ]} />}
    </QuickDetail> : null}
  </>;
}

/** Si el Inicio sigue abierto a medianoche, cambia solo la fecha, sin volver a pedir los datos. */
function HomeDate() {
  const [instant, setInstant] = useState(nowUtc);
  useEffect(() => {
    const timer = setInterval(() => setInstant(nowUtc()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return <DateText value={instant} className="whitespace-nowrap" />;
}
