import { BrandLogo } from "./components/BrandLogo";
import { BrandSelector } from "./components/BrandSelector";
import { useBrand } from "./brandContext";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { changeCulture, useEffectiveCulture } from "@/shared/i18n";
import { nativeLanguageName } from "@/shared/format/cultureName";
import { useReferenceData } from "@/shared/referenceData/useReferenceData";

type AuthLayoutProps = {
  access: "consumer" | "business";
  children: ReactNode;
  brandPanel?: "content" | "blank";
  brandPanelContent?: ReactNode;
  /** El párrafo del panel, si la pantalla dice otro (Registro-Empresa: «Quedás como Dueño…»). */
  panelIntro?: string;
};

export function AuthLayout({ access, children, brandPanel = "content", brandPanelContent, panelIntro }: AuthLayoutProps) {
  const brand = useBrand();
  const { t } = useTranslation("auth");
  const { data: referenceData } = useReferenceData();
  const effective = useEffectiveCulture();
  const cultures = referenceData?.cultures.filter((culture) => culture.isEnabled) ?? [];
  const panelKey = access === "consumer" ? "person" : "business";
  const pointIcons = access === "consumer"
    ? [
      <><circle cx="12" cy="8" r="3.75" /><path d="M5 20a7 7 0 0 1 14 0" /></>,
      <><path d="M4 21V5a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v16" /><path d="M15 9h4a1 1 0 0 1 1 1v11" /><path d="M3 21h18" /><path d="M8 8h3" /><path d="M8 12h3" /><path d="M8 16h3" /></>,
      <><rect x="5" y="10.5" width="14" height="10" rx="2" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" /></>,
    ]
    : [
      <><path d="M4 21V5a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v16" /><path d="M15 9h4a1 1 0 0 1 1 1v11" /><path d="M3 21h18" /><path d="M8 8h3" /><path d="M8 12h3" /><path d="M8 16h3" /></>,
      <><path d="M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20" /><circle cx="10" cy="8" r="3.5" /><path d="M20 20v-1.5a3.5 3.5 0 0 0-2.6-3.4" /><path d="M15.5 4.7a3.5 3.5 0 0 1 0 6.6" /></>,
      <><path d="M9 3.5h6v3H9z" /><path d="M15 5h3a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h3" /><path d="M9 12h6" /><path d="M9 16h4" /></>,
    ];

  return <div className="auth-layout grid min-h-screen grid-cols-1 bg-[var(--superficie)] text-[var(--t1)] md:grid-cols-2">
    <div className="auth-column flex min-h-screen flex-col px-4 pb-4 pt-4.5 md:px-10 md:pb-5.5 md:pt-6">
      <BrandSelector />
      <main className="flex min-h-0 flex-1 items-start justify-center pt-7 md:items-center md:pt-0">
        <div className="auth-content flex w-full max-w-95 flex-col gap-4">
          <Link to="/" className="inline-flex items-center gap-2.5 self-start text-[0.9375rem] font-bold tracking-[-0.01em] text-[var(--t1)] no-underline">
            {brand ? <BrandLogo /> : t("brand")}
          </Link>
          {children}
        </div>
      </main>
      <footer className="flex flex-col items-start gap-1.5 text-[0.8125rem] text-[var(--t3)] md:flex-row md:items-center md:justify-between md:gap-4">
        <span className="inline-flex flex-wrap items-center gap-1">
          {t("footer.language")}{":"}
          {cultures.map((culture, index) => <span key={culture.code} className="inline-flex items-center gap-1">
            {index > 0 ? <span aria-hidden="true">{"·"}</span> : null}
            <button type="button" onClick={() => void changeCulture(culture.code)} aria-pressed={effective === culture.code} className={`text-[0.8125rem] ${effective === culture.code ? "font-semibold text-[var(--t1)]" : "text-[var(--t2)] hover:underline"}`}>
              {nativeLanguageName(culture.code, culture.languageCode)}
            </button>
          </span>)}
        </span>
        <span className="inline-flex items-center gap-1">
          <Link to="/terminos" className="text-[var(--t2)] hover:underline">{t("footer.terms")}</Link>
          <span aria-hidden="true">{"·"}</span>
          <Link to="/privacidad" className="text-[var(--t2)] hover:underline">{t("footer.privacy")}</Link>
        </span>
      </footer>
    </div>
    <aside data-testid="auth-brand-panel" aria-hidden="true" className="auth-brand-panel relative hidden flex-col justify-center gap-5 overflow-hidden px-14 text-[var(--superficie)] md:flex">
      {brandPanelContent ?? (brand && brandPanel === "content" ? <div className="brand-cover">
        <img alt="" loading="lazy" src={`/brands/${brand}-cover.${brand === "tower-travel" || brand === "generico" ? "svg" : "png"}`} />
        <div>
          <span>{t(`common:branding.${brand}.tag`)}</span>
          <h2>{t(`common:branding.${brand}.title`)}</h2>
        </div>
      </div> : brandPanel === "content" ? <>
      {/* Tablero Registro-Empresa: el rótulo de arriba es texto plano, sin pastilla. */}
      <span className="self-start text-[0.8125rem] font-semibold">{t(`panel.${panelKey}.kicker`)}</span>
      <h2 className="max-w-130 text-[2rem] leading-[1.15] font-bold tracking-[-0.025em]">{t(`panel.${panelKey}.heading`)}</h2>
      <p className="max-w-125 text-[0.9375rem] leading-[1.6] text-[var(--superficie)]/85">{panelIntro ?? t("panel.intro")}</p>
      <ul className="mt-2 flex max-w-125 flex-col gap-4.5 text-sm font-normal text-[var(--superficie)]/90">
        {(["first", "second", "third"] as const).map((point, index) => {
          return <li key={point} className="flex items-center gap-3">
          <span aria-hidden="true" className="inline-flex size-8.5 shrink-0 items-center justify-center rounded-[0.5625rem] bg-[var(--superficie)]/15"><svg className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">{pointIcons[index]}</svg></span>
          <span>{t(`panel.${panelKey}.points.${point}`)}</span>
        </li>; })}
      </ul>
      </> : null)}
    </aside>
  </div>;
}
