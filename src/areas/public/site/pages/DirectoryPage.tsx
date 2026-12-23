import { useTranslation } from "react-i18next";
import { SiteLayout } from "@/layouts/SiteLayout";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { usePagedQuery } from "@/shared/hooks/usePagedQuery";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { GlobeIcon, SearchIcon } from "@/shared/ui/icons";
import { Pagination } from "@/shared/ui/Pagination";
import { directoryQueryKey, fetchDirectory, type DirectoryQuery } from "../api/directory";
import { initials } from "@/shared/lib/initials";
import { publicSiteHost, publicSiteUrl } from "@/tenancy/publicSite";
import { DirectoryLoadState } from "../components/DirectoryLoadState";

const filterKeys = [] as const;

export function DirectoryPage() {
  const { t } = useTranslation("site");
  const phone = useMediaQuery("(max-width: 767px)");
  const { pagination, query, result: directory, paginationProps } = usePagedQuery({
    filterKeys, toQuery: (page): DirectoryQuery => ({ ...page }),
    queryKey: directoryQueryKey, queryFn: fetchDirectory, meta: { silent: true },
  });
  const companies = directory.data?.items ?? [];
  const hasSearch = Boolean(query.search?.trim());

  return <SiteLayout variant="directory"><div className="mx-auto flex max-w-243 flex-col gap-3 px-3 py-3 md:gap-4 md:px-10 md:py-5">
    <h1 data-slot="page-cover" className="relative isolate flex min-h-18 items-center gap-3 px-4 py-3 text-xl font-bold tracking-[-0.02em] text-[var(--superficie)] md:min-h-25 md:gap-4 md:px-6 md:text-2xl">
      <span className="hidden size-11 shrink-0 items-center justify-center rounded-xl border border-current/25 bg-current/10 md:flex"><GlobeIcon className="size-5" /></span>
      {t("directory.title")}
    </h1>
    <div className="overflow-hidden rounded-2xl border border-[var(--borde)] bg-[var(--superficie)]">
      <div role="search" aria-label={t("directory.searchLabel")} className="border-b border-[var(--borde)] p-3 md:p-3.5">
        <div className="relative max-w-105">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[var(--t3)]" />
          <Input type="search" value={pagination.search ?? ""} onChange={(event) => pagination.setSearch(event.target.value)}
            aria-label={t("directory.search")} placeholder={t("directory.search")}
            className="h-9.5 pl-9.5 text-[0.875rem] max-md:h-11 max-md:pl-9.5 max-md:text-base" />
        </div>
      </div>
      <DirectoryLoadState directory={directory}>
        {companies.length === 0 ? <div className="flex flex-col items-center gap-3 px-6 py-12 text-center" aria-busy={directory.isFetching}>
          <strong className="text-[1rem] font-semibold text-[var(--t1)]">{t(hasSearch ? "directory.noResults" : "landing.companies.empty")}</strong>
          {hasSearch ? <Button variant="outline" className="max-md:h-11" onClick={() => pagination.setSearch("")}>{t("directory.clearSearch")}</Button> : null}
        </div> : <>
          <div aria-hidden="true" className="hidden justify-between bg-[var(--s2)] px-4 py-2 text-[0.8125rem] font-semibold text-[var(--t2)] md:flex">
            <span>{t("directory.business")}</span><span>{t("directory.publicSite")}</span>
          </div>
          <ul aria-busy={directory.isFetching} inert={directory.isPlaceholderData}>
            {companies.map((company) => <li key={company.slug} className="border-b border-[var(--borde)]">
              <a href={publicSiteUrl(company.slug)} aria-label={`${company.name} ${publicSiteHost(company.slug)}`} className="flex min-h-13 items-center justify-between gap-3 px-3 py-2 text-sm no-underline hover:bg-[var(--s2)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--foco)] md:px-4">
                <span className="flex min-w-0 items-center gap-2.5 font-semibold text-[var(--t1)] [overflow-wrap:anywhere]">
                  <span aria-hidden="true" className="hidden size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--marca-t)] text-xs text-[var(--marca-tx)] md:inline-flex">
                    {company.logoUrl ? <img src={company.logoUrl} alt="" className="size-full object-contain" /> : initials(company.name)}
                  </span>
                  {company.name}
                </span>
                <span className="max-w-1/2 text-right text-[0.8125rem] text-[var(--t2)] [overflow-wrap:anywhere]">{publicSiteHost(company.slug)}</span>
              </a>
            </li>)}
          </ul>
          {paginationProps ? <Pagination {...paginationProps} variant="web" mobile={phone} /> : null}
        </>}
      </DirectoryLoadState>
    </div>
  </div></SiteLayout>;
}
