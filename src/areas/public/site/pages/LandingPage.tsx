import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Building2, Check, Search, UserRound } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { cn } from "@/shared/lib/utils";
import { Avatar } from "@/shared/ui/Avatar";
import { Input } from "@/shared/ui/input";
import { EmailText } from "@/shared/ui/format/EmailText";
import { loginPathOf } from "@/tenancy/access";
import { directoryQueryKey, fetchDirectory, type DirectoryQuery } from "../api/directory";
import { CompanyCard } from "../components/CompanyCard";
import { DirectoryLoadState } from "../components/DirectoryLoadState";

const wrap = "mx-auto max-w-316 px-4 md:px-10";
const action = "inline-flex min-h-11 w-full items-center justify-center rounded-[0.625rem] px-5 text-[0.9375rem] font-semibold md:min-h-12 md:w-auto";
const onBrand = "relative inline-flex min-h-10 items-center justify-center rounded-[0.625rem] bg-[var(--superficie)] px-6 text-[0.9375rem] font-semibold text-[var(--marca-tx)] after:absolute after:-inset-y-0.5 after:inset-x-0 after:content-['']";
const secondary = "inline-flex min-h-11 items-center text-sm font-semibold text-[var(--marca-tx)] hover:underline";
const previewQuery: DirectoryQuery = { page: 1, pageSize: 10 };

function PublishedCompanies() {
  const { t } = useTranslation("site");
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const directory = useQuery({
    queryKey: directoryQueryKey(previewQuery), queryFn: () => fetchDirectory(previewQuery), meta: { silent: true },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = search.trim();
    const params = new URLSearchParams();
    if (text) params.set("search", text);
    void navigate(`/empresas${text ? `?${params.toString()}` : ""}`);
  }

  const companies = directory.data?.items.slice(0, 3) ?? [];
  return <section id="empresas" className="py-12 md:py-20" aria-labelledby="landing-companies-title"><div className={wrap}>
    <h2 id="landing-companies-title" className="text-center text-[1.75rem] leading-[1.15] font-bold tracking-[-0.025em] md:text-[2.25rem]">{t("landing.companies.title")}</h2>
    <form role="search" aria-label={t("landing.companies.search")} onSubmit={submit} className="mt-5 flex justify-center md:mt-7">
      <div className="relative w-full md:w-105">
        <Search aria-hidden="true" strokeWidth={1.75} className="size-4 pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[var(--t3)]" />
        <Input type="search" value={search} onChange={(event) => setSearch(event.target.value)}
          aria-label={t("landing.companies.search")} placeholder={t("landing.companies.search")}
          className="h-11 rounded-[0.625rem] pl-10 pr-3.5 text-[0.9375rem] max-md:h-11 max-md:rounded-[0.625rem] max-md:pl-10 max-md:text-[0.9375rem]" />
      </div>
      <button type="submit" tabIndex={-1} className="sr-only">{t("common:actions.search")}</button>
    </form>
    <DirectoryLoadState directory={directory}>
      {companies.length === 0 ? <div className="flex flex-col items-center gap-3 px-6 py-12 text-center"><strong className="text-[1rem] font-semibold text-[var(--t1)]">{t("landing.companies.empty")}</strong></div>
        : <>
          <div className="mt-4 grid gap-3 md:mt-9 md:grid-cols-3 md:gap-5">{companies.map((company) => <CompanyCard key={company.slug} company={company} />)}</div>
          <div className="mt-5 flex justify-center md:mt-7"><Link to="/empresas" className="relative inline-flex items-center gap-2 text-[0.9375rem] font-semibold text-[var(--marca-tx)] no-underline after:absolute after:-inset-y-2.5 after:inset-x-0 after:content-[''] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--foco)]">{t("landing.companies.viewAll")}<ArrowRight className="size-4" aria-hidden="true" /></Link></div>
        </>}
    </DirectoryLoadState>
  </div></section>;
}

// V5D D01. La ilustración toma los colores del portal y nunca representa una sesión real.
const skyline = [[0, 140, 44], [47, 210, 45], [94, 120, 32], [130, 175, 51], [310, 152, 42], [360, 185, 47], [412, 240, 49], [470, 142, 40], [515, 180, 40]];

function ProfilePreview() {
  const { t } = useTranslation("site");
  return <div aria-hidden="true" className="relative isolate flex w-full items-center justify-center overflow-hidden rounded-3xl bg-[var(--marca-t)] px-4 py-6 md:min-h-97.5 md:rounded-[2rem]">
    <svg viewBox="0 0 540 360" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 -z-10 size-full text-[var(--marca)]" fill="currentColor">
      <circle cx="417" cy="82" r="51" fill="var(--punto-alerta)" opacity=".7" />
      <path fill="var(--superficie)" opacity=".85" d="M32 80h106q-2-14-27-12C93 33 63 58 60 69Q37 69 32 80M315 48h61q-8-10-17-7Q342 22 330 41Q318 40 315 48" />
      <path fill="none" stroke="currentColor" strokeWidth="2" d="M48 118q6-3 10 3q4-7 12-7M78 104q6-3 10 3q3-6 11-6M471 78q6-3 10 3q4-7 12-7" />
      <path opacity=".16" d="M0 175Q62 140 151 198T540 121V360H0Z" />
      {skyline.map(([x, h, w], index) => <g key={x} transform={`translate(${x} ${360 - h})`}>
        <path opacity={0.18 + 0.1 * (index % 4)} d={`M0 0L${w} -10v${h + 10}H0z`} />
        <path opacity=".19" d={`M0 0l10 -2v${h + 2}H0Z`} />
        <path opacity=".55" fill="var(--superficie)" d={Array.from({ length: 7 }, (_, y) => `M14 ${14 + y * 20}h6v10h-6zM26 ${14 + y * 20}h6v10h-6z`).join("")} />
      </g>)}
      <path opacity=".5" d="M0 272Q90 243 182 293T540 236V360H0Z" />
      <path opacity=".8" d="M0 278Q102 330 233 321T540 302V360H0Z" />
      <path fill="var(--superficie)" opacity=".3" d="M0 342q135-31 301 0t239-11v29H0Z" />
    </svg>
    <div className="w-full max-w-87 rounded-[1.25rem] bg-[var(--superficie)] p-3 shadow-[var(--sombra-menu)] [overflow-wrap:anywhere] md:p-4">
      <div className="flex items-center gap-3 border-b border-[var(--borde)] px-1.5 pb-3">
        <Avatar size="large" initials={t("landing.preview.initial")} className="rounded-full" />
        <div className="min-w-0"><p className="text-sm font-semibold">{t("landing.preview.name")}</p><p className="text-xs text-[var(--t2)]"><EmailText value={t("landing.preview.email")} /></p></div>
      </div>
      <p className="px-2 py-2.5 text-xs font-medium text-[var(--t2)]">{t("landing.preview.profiles")}</p>
      {(["personal", "group", "other"] as const).map((profile) => {
        const personal = profile === "personal";
        const Icon = personal ? UserRound : Building2;
        return <div key={profile} className={cn("flex items-center gap-3 rounded-xl p-2.5", personal && "bg-[var(--marca-t)] text-[var(--marca-tx)]")}>
          <span className={cn("inline-flex size-8 shrink-0 items-center justify-center rounded-[0.625rem]", personal ? "bg-[var(--superficie)]" : "bg-[var(--s2)]")}><Icon className="size-4" /></span>
          <div className="min-w-0 flex-1"><p className="text-sm font-semibold">{t(`landing.preview.${profile}`)}</p><p className="text-xs text-[var(--t2)]">{t(`landing.preview.${profile}Detail`)}</p></div>
          {personal ? <Check className="size-4 shrink-0" /> : null}
        </div>;
      })}
    </div>
  </div>;
}

export function LandingPage() {
  const { t } = useTranslation("site");
  return <>
    <section className="py-7 md:py-16"><div className={`${wrap} grid items-center gap-7 md:grid-cols-2 lg:gap-14`}>
      <div>
        <h1 className="text-[2.25rem] leading-[1.08] font-bold tracking-[-0.045em] [overflow-wrap:anywhere] lg:text-[3rem] xl:text-[3.875rem]">
          {t("landing.hero.line1")}{" "}<br /><span className="text-[var(--marca-tx)]">{t("landing.hero.line2")}</span>
        </h1>
        <p className="mt-4 max-w-125 text-base leading-relaxed text-[var(--t2)] md:mt-6 md:text-[1.1875rem]">{t("landing.hero.detail")}</p>
        <div className="mt-5 flex flex-wrap gap-2 md:mt-8 md:gap-3">
          <Link to="/registro" className={`${action} gap-2 bg-[var(--marca)] text-[var(--superficie)] hover:bg-[var(--marca-h)]`}>{t("landing.createAccount")}<ArrowRight aria-hidden="true" className="size-4" /></Link>
          <Link to="/registro/empresa" className={`${action} border border-[var(--t3)] text-[var(--t1)] hover:bg-[var(--s2)]`}>{t("landing.registerBusiness")}</Link>
        </div>
      </div>
      <ProfilePreview />
    </div></section>
    <section id="personas" className="bg-[var(--fondo)] py-8 md:py-14"><div className={wrap}>
      <h2 className="text-2xl font-bold tracking-[-0.025em] md:text-[2rem]">{t("landing.sides.title")}</h2>
      <div className="mt-5 grid gap-4 md:grid-cols-2">
        {(["people", "business"] as const).map((side) => {
          const business = side === "business";
          const Icon = business ? Building2 : UserRound;
          return <div key={side} id={business ? "organizaciones" : undefined} className="flex gap-4 rounded-[1.125rem] border border-[var(--borde)] bg-[var(--superficie)] p-4 md:p-6">
            <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-[var(--marca-t)] text-[var(--marca-tx)]"><Icon aria-hidden="true" className="size-5" /></span>
            <div>
              <h3 className="text-xl font-bold tracking-[-0.015em]">{t(`landing.sides.${side}.title`)}</h3>
              <p className="mt-1.5 text-[var(--t2)]">{t(`landing.sides.${side}.detail`)}</p>
              <div className="mt-3 flex flex-wrap gap-x-5">
                <Link to={business ? "/registro/empresa" : "/registro"} className={secondary}>{t(business ? "landing.registerBusiness" : "landing.createAccount")}</Link>
                <Link to={business ? loginPathOf("business") : "/login"} className={secondary}>{t(business ? "navigation.businessLogin" : "landing.login")}</Link>
              </div>
            </div>
          </div>;
        })}
      </div>
    </div></section>
    <PublishedCompanies />
    <section id="empezar" className="py-12 md:py-20"><div className={wrap}><h2 className="text-center text-[1.75rem] leading-[1.15] font-bold tracking-[-0.025em] md:text-[2.25rem]">{t("landing.steps.title")}</h2><div className="mt-7 grid gap-4 md:mt-12 md:grid-cols-3 md:gap-6">{([1, 2, 3] as const).map((number) => <div key={number} className="flex flex-col gap-2.5"><span className="flex size-9 items-center justify-center rounded-full bg-[var(--marca)] font-bold text-[var(--superficie)]">{number}</span><h3 className="mt-1.5 text-[1.1875rem] font-bold">{t(`landing.steps.${number}.title`)}</h3><p className="text-[var(--t2)]">{t(`landing.steps.${number}.detail`)}</p></div>)}</div></div></section>
    <section className="mx-4 mb-10 rounded-[1.5rem] bg-[var(--marca)] px-5 py-9 text-center text-[var(--superficie)] md:mx-10 md:mb-20 md:p-16"><h2 className="text-[1.75rem] font-bold tracking-[-0.025em] md:text-[2.375rem]">{t("landing.final.title")}</h2><p className="mb-7 mt-3 text-[1.125rem] text-[var(--superficie)]/85">{t("landing.final.detail")}</p><div className="flex flex-wrap justify-center gap-3"><Link to="/registro/empresa" className={onBrand}>{t("landing.registerBusiness")}</Link><Link to="/registro" className={onBrand}>{t("landing.createAccount")}</Link></div></section>
  </>;
}

