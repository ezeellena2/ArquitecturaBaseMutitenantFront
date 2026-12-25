import { BrandSelector } from "./components/BrandSelector";
import { BrandLogo } from "./components/BrandLogo";
import { useBrand } from "./brandContext";
import { useRef, useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router";
import { useTranslation } from "react-i18next";
import { MenuIcon } from "@/shared/ui/icons";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/shared/ui/Sheet";
import { cn } from "@/shared/lib/utils";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { loginPathOf } from "@/tenancy/access";
import { mainSiteUrl } from "@/tenancy/publicSite";
import { PublicAccessMenu } from "@/tenancy/PublicAccessMenu";

export type SiteVariant = "landing" | "directory" | "storefront" | "legal";

interface SiteLayoutProps {
  children: ReactNode;
  variant?: SiteVariant;
  /** Solo el nombre público ya cargado: el marco no consulta ni deduce una organización de la sesión. */
  publicSiteName?: string | null;
}

function SectionLinks({ directory, onNavigate, mobile = false }: { directory: boolean; onNavigate?: () => void; mobile?: boolean }) {
  const { t } = useTranslation("site");
  const sections = [
    { key: "navigation.people", href: directory ? "/#personas" : "#personas", current: false },
    { key: "navigation.getStarted", href: directory ? "/#empezar" : "#empezar", current: false },
    { key: "navigation.businesses", href: directory ? "/empresas" : "#empresas", current: directory },
  ];
  return sections.map((section) => <a key={section.key} href={section.href} aria-current={section.current ? "page" : undefined} onClick={onNavigate}
    className={cn(mobile
      ? "flex min-h-13 items-center border-t border-[var(--borde)] px-5 text-[1rem] font-medium text-[var(--t1)] no-underline"
      : "text-[var(--t2)] no-underline hover:text-[var(--t1)]",
    section.current ? "font-semibold text-[var(--marca-tx)]" : "", mobile && section.current ? "bg-[var(--marca-t)]" : "")}>
    {t(section.key)}
  </a>);
}

/** Landing-Movil y M-Directorio: desplegable web bajo el encabezado, sin velo ni barra inferior. */
function MobileSiteMenu({ directory }: { directory: boolean }) {
  const { t } = useTranslation("site");
  const [open, setOpen] = useState(false);
  const [top, setTop] = useState(61);
  const trigger = useRef<HTMLButtonElement>(null);

  function changeOpen(value: boolean) {
    if (value) {
      const header = trigger.current?.closest("header");
      setTop((header?.getBoundingClientRect().bottom || 61) + globalThis.scrollY);
    }
    setOpen(value);
  }

  return <Sheet open={open} onOpenChange={changeOpen} modal={false}>
    <SheetTrigger asChild>
      <button ref={trigger} type="button" aria-label={t("navigation.openMenu")}
        className="-mr-2 inline-flex size-10 items-center justify-center rounded-[0.625rem] border-0 bg-transparent text-[var(--t1)] hover:bg-[var(--s3)] data-[state=open]:bg-[var(--s3)] focus-visible:outline-2 focus-visible:outline-[var(--foco)]">
        <MenuIcon strokeWidth={2} className="size-5.5" />
      </button>
    </SheetTrigger>
    {/* Sheet no modal comparte Escape y el regreso de foco. El override copia .m-menu, que nace a 60 + su raya. */}
    <SheetContent showCloseButton={false} aria-describedby={undefined} style={{ top }}
      onInteractOutside={() => setOpen(false)}
      className="absolute bottom-auto left-0 max-h-[calc(100dvh-3.8125rem)] max-w-none rounded-none border-b border-[var(--borde)] shadow-[var(--sombra-menu)] data-[state=open]:animate-none data-[state=closed]:animate-none [&_[data-slot=dialog-handle]]:hidden">
      <SheetTitle className="sr-only">{t("navigation.label")}</SheetTitle>
      <nav aria-label={t("navigation.label")} className="flex flex-col">
        <SectionLinks directory={directory} mobile onNavigate={() => setOpen(false)} />
        <Link to={loginPathOf("business")} onClick={() => setOpen(false)}
          className="flex min-h-13 items-center border-t border-[var(--borde)] px-5 text-[1rem] font-semibold text-[var(--marca-tx)] no-underline">
          {t("navigation.businessLogin")}
        </Link>
      </nav>
    </SheetContent>
  </Sheet>;
}

export function SiteLayout({ children, variant = "landing", publicSiteName = null }: SiteLayoutProps) {
  const { t } = useTranslation(["site", "storefront"]);
  const phone = useMediaQuery("(max-width: 767px)");
  const narrow = useMediaQuery("(max-width: 1099px)");
  const brand = useBrand();
  const legal = variant === "legal";
  const storefront = variant === "storefront";
  const directory = variant === "directory";
  const location = useLocation();
  const legalState = legal ? location.state : { legalFrom: directory ? `/empresas${location.search}` : "/" };
  const portal = directory || variant === "landing";
  const menu = portal && (phone || narrow);
  const stackSelector = portal && phone && brand !== null;
  const loginClass = "inline-flex h-8 items-center rounded-[0.5rem] border border-transparent bg-[var(--marca)] hover:bg-[var(--marca-h)] px-3 text-[var(--superficie)] hover:brightness-105 md:h-9 md:bg-none md:bg-transparent md:px-3.5 md:text-[var(--t2)] md:shadow-none md:hover:bg-[var(--s2)] md:hover:brightness-100";

  return <div className={cn("min-h-screen bg-[var(--superficie)] text-[var(--t1)]", variant !== "landing" ? "flex flex-col" : "", storefront || directory ? "min-h-dvh" : "")}>
    {storefront ? <header className="h-13.25 shrink-0 border-b border-[var(--borde)] md:h-16.25">
      <div className="mx-auto flex h-full max-w-320 items-center justify-between gap-4 px-4 md:px-10">
        <a href={mainSiteUrl()} className="inline-flex shrink-0 items-center gap-2 text-[0.875rem] font-semibold text-[var(--t2)] no-underline hover:text-[var(--t1)]">
          {t("brand")}
        </a>
        <PublicAccessMenu />
      </div>
    </header> : <header className={cn("shrink-0 border-b border-[var(--borde)]", (portal || legal) && "portal-header", !stackSelector && "h-15.25 md:h-18.25")}>
      <div className="mx-auto flex h-15 max-w-320 items-center px-4 md:h-18 md:gap-6 md:px-10 xl:gap-8">
        <Link to="/" className="inline-flex shrink-0 items-center gap-2.5 text-base font-bold tracking-[-0.01em] text-[var(--t1)] no-underline md:text-lg">
          {brand ? <BrandLogo /> : t("brand")}
        </Link>
        {portal && !menu ? <nav aria-label={t("navigation.label")} className="flex items-center gap-7 text-[0.9375rem] font-medium">
          <SectionLinks directory={directory} />
        </nav> : null}
        {/* Portada/directorio conservan estas puertas aunque haya sesión (decisión 8); legales conserva su marco. */}
        <div className="ml-auto flex items-center gap-2.5 text-[0.8125rem] font-semibold md:text-[0.875rem]">
          {portal && !phone ? <BrandSelector compact /> : null}
          {!menu ? <Link to={loginPathOf("business")} aria-label={t("navigation.businessLogin")} className="inline-flex h-8 items-center rounded-[0.5rem] border border-transparent px-3 text-[var(--t2)] hover:bg-[var(--s2)] md:h-9 md:px-3.5">
            <span className="hidden md:inline">{t("navigation.businessLogin")}</span><span className="md:hidden">{t("navigation.businesses")}</span>
          </Link> : null}
          <Link to="/login" className={cn(loginClass, !legal && phone ? "h-9" : "")}>{t("navigation.login")}</Link>
          {menu ? <MobileSiteMenu directory={directory} /> : null}
        </div>
      </div>
      {stackSelector ? <div className="flex justify-center px-4 pb-3"><BrandSelector /></div> : null}
    </header>}
    <main className={cn(variant !== "landing" ? "flex-1" : "", storefront ? "flex min-h-0 flex-col" : "", directory ? "bg-[var(--fondo)]" : "")}>{children}</main>
    <footer className={cn("border-t border-[var(--borde)] text-[var(--t3)]",
      legal ? "py-4 text-[0.8125rem] max-md:leading-[1.6] md:py-6 md:text-sm"
        : storefront || directory ? "shrink-0 py-4 text-[0.8125rem] md:py-5.5 md:text-sm" : "py-7 text-sm")}>
      <div className={cn("mx-auto flex max-w-320 flex-col px-4 md:flex-row md:justify-between md:px-10", variant === "landing" ? "gap-2" : "gap-1.5")}>
        <span>{storefront && publicSiteName ? t("storefront:footer.organization", { name: publicSiteName }) : t("footer.copyright")}</span>
        <span className="flex items-center gap-4 md:gap-5">
          {storefront ? <>
            <a referrerPolicy="origin" href={mainSiteUrl("/terminos")} className="text-[var(--t2)] hover:underline">{t("footer.terms")}</a>
            <a referrerPolicy="origin" href={mainSiteUrl("/privacidad")} className="text-[var(--t2)] hover:underline">{t("footer.privacy")}</a>
          </> : <>
            <Link state={legalState} to="/terminos" className="text-[var(--t2)] hover:underline">{t("footer.terms")}</Link>
            <Link state={legalState} to="/privacidad" className="text-[var(--t2)] hover:underline">{t("footer.privacy")}</Link>
          </>}
          {variant === "landing" ? <a href="#ayuda" className="text-[var(--t2)] hover:underline">{t("footer.help")}</a> : null}
        </span>
      </div>
    </footer>
  </div>;
}
