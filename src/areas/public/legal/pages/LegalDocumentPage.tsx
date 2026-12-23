import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, FileText, ShieldCheck } from "lucide-react";
import { Link, useLocation } from "react-router";
import { cn } from "@/shared/lib/utils";
import { mainSiteUrl, publicSiteUrl, siteOfHost } from "@/tenancy/publicSite";
import { Trans, useTranslation } from "react-i18next";
import { useEffectiveCulture } from "@/shared/i18n";
import { DateText } from "@/shared/ui/format/DateText";
import { NumberText } from "@/shared/ui/format/NumberText";
import { getLegalDocument, legalDocumentQueryKey, type LegalKind } from "../api/legal";

// Únicamente destinos de lectura conocidos. El sitio se vuelve a consultar en su propio host.
function legalReturn(source: unknown) {
  const home = { href: "/", label: "home" } as const;
  if (typeof source === "string") {
    if (source === "/registro" || source === "/registro/empresa") return { href: source, label: "registration" } as const;
    if (source === "/empresas" || source.startsWith("/empresas?")) {
      const params = new URLSearchParams(source.slice("/empresas".length));
      const allowed = new URLSearchParams();
      for (const name of ["search", "page", "pageSize"]) {
        const value = params.get(name);
        if (value) allowed.set(name, value);
      }
      return { href: allowed.size ? `/empresas?${allowed}` : "/empresas", label: "directory" } as const;
    }
    return home;
  }
  if (!URL.canParse(document.referrer)) return home;
  const referrer = new URL(document.referrer);
  if (referrer.username || referrer.password) return home;
  const site = siteOfHost(referrer.host);
  if (site.kind === "storefront" && publicSiteUrl(site.slug) === `${referrer.origin}/`) {
    return { href: publicSiteUrl(site.slug), label: "site" } as const;
  }
  if (referrer.origin === new URL(mainSiteUrl()).origin && referrer.pathname === "/aceptar-terminos") {
    return { href: "/aceptar-terminos", label: "acceptance" } as const;
  }
  return home;
}

const documents = [
  { kind: "terms", path: "/terminos", Icon: FileText },
  { kind: "privacy", path: "/privacidad", Icon: ShieldCheck },
] as const;

export function LegalDocumentPage({ kind }: { kind: LegalKind }) {
  const { t } = useTranslation(["legal", "site"]);
  const { state } = useLocation();
  const culture = useEffectiveCulture();
  const { data, isError, error } = useQuery({
    queryKey: legalDocumentQueryKey(kind, culture ?? ""),
    queryFn: () => getLegalDocument(kind),
    enabled: culture !== null,
    meta: { silent: true },
  });
  if (isError) throw error;
  if (!data) return null;

  const title = t(`documents.${kind}`);
  const back = legalReturn(state?.legalFrom);
  const backContent = <><ArrowLeft className="size-4 shrink-0" aria-hidden="true" />{t(`site:reading.${back.label}`)}</>;
  const backClass = "inline-flex min-h-11 items-center gap-2 text-sm font-medium text-[var(--t2)] hover:underline";
  return <div className="mx-auto grid max-w-280 gap-6 px-4 py-4 md:grid-cols-[15.5rem_minmax(0,1fr)] md:gap-10 md:px-10 md:py-10 lg:gap-18">
    <nav aria-label={t("site:reading.documents")} className="flex flex-col items-start gap-2">
      {back.label === "site" ? <a href={back.href} className={backClass}>{backContent}</a>
        : <Link to={back.href} className={backClass}>{backContent}</Link>}
      <div className="grid w-full grid-cols-2 gap-1.5 border-t border-[var(--borde)] pt-3 md:mt-2 md:grid-cols-1 md:pt-4">
        {documents.map(({ kind: item, path, Icon }) => <Link key={item} to={path} state={state}
          aria-current={kind === item ? "page" : undefined}
          className={cn("inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-2 py-2 text-center text-sm font-medium md:justify-start md:px-3 md:text-left",
            kind === item ? "bg-[var(--marca-t)] text-[var(--marca-tx)]" : "text-[var(--t1)] hover:bg-[var(--s2)]")}>
          <Icon aria-hidden="true" className="hidden size-4.5 shrink-0 md:block" />
          {t(`documents.${item}`)}
        </Link>)}
      </div>
    </nav>
    <div className="min-w-0 [overflow-wrap:anywhere]">
      <h1 className="text-[1.625rem] leading-[1.2] font-bold tracking-[-0.02em] md:text-[2.375rem]">{title}</h1>
      <p className="mt-3 text-[0.8125rem] text-[var(--t2)] md:text-sm md:leading-[1.6]"><Trans i18nKey="meta" ns="legal" components={{ version: <NumberText value={data.version} />, date: <DateText value={data.effectiveAtUtc} /> }} /></p>
      <article aria-label={title} className="mt-5 min-h-62.5 whitespace-pre-wrap border-t border-[var(--borde)] pt-5 leading-relaxed text-[var(--t1)] md:mt-6 md:pt-7">{data.text}</article>
    </div>
  </div>;
}
