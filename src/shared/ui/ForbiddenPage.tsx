import { useEffect, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router";
import { clearAccessError } from "@/shared/api/accessErrorStore";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { cn } from "@/shared/lib/utils";
import { AppChromeProvider, useAppChrome } from "./app/AppChrome";
import { Button } from "./button";
import { Page } from "./Page";

function ForbiddenNotice({ phone, embedded = false, homePath, onHomeClick }: {
  phone: boolean;
  embedded?: boolean;
  homePath?: string;
  onHomeClick?: () => void;
}) {
  const { t } = useTranslation("errors");
  if (phone) {
    return <div role="status" className={cn("flex flex-col items-center gap-3 text-center text-[1rem] font-semibold text-[var(--t1)]", embedded ? "pt-7 pb-3" : "px-6 py-12")}>
      {t("errorPage.forbidden.title")}
      {homePath ? <Button asChild variant="outline" className="h-11 px-5"><Link to={homePath} onClick={onHomeClick}>{t("errorPage.home")}</Link></Button> : null}
    </div>;
  }
  return <div role="status" className={cn("flex flex-col items-center justify-center gap-2.5 text-center text-[0.875rem] text-[var(--t2)]",
    embedded ? "px-4 py-8" : "min-h-44 rounded-[0.75rem] border border-[var(--borde)] bg-[var(--superficie)] p-4")}>
    <strong className="font-semibold text-[var(--t1)]">{t("errorPage.forbidden.title")}</strong>
    {homePath ? <Button asChild variant="outline" size="sm"><Link to={homePath} onClick={onHomeClick}>{t("errorPage.home")}</Link></Button> : null}
  </div>;
}

/// El vacío «No tenés permiso.» dentro de un panel o un diálogo que ya tiene su propio marco (Error-Org e6 y M-Error-Org e7).
export function ForbiddenState() {
  const chrome = useAppChrome();
  return <ForbiddenNotice phone={chrome.phone} embedded />;
}

/// «No tenés permiso.» dentro de la pantalla, en su propia URL, con el nombre y el «‹» de su ruta (decisión 290, tableros
/// Error-Org y M-Error-Org v191). En Inicio no repite «Volver al inicio»; en el teléfono sobre el Inicio de organización
/// conserva la cabecera de billetera y deja Inicio marcado en la barra inferior.
export function ForbiddenPage({ organizationName, homePath, back, screen, standalone = false }: {
  organizationName?: string;
  homePath: string;
  back?: { to: string; label: string };
  screen?: string;
  standalone?: boolean;
}) {
  const { t } = useTranslation(["errors", "common"]);
  const chrome = useAppChrome();
  const narrow = useMediaQuery("(max-width: 767px)");
  const phone = standalone ? narrow : chrome.phone;
  const pathname = useLocation().pathname.replace(/\/+$/, "") || "/";
  const normalizedHome = homePath.replace(/\/+$/, "") || "/";
  const onHome = !standalone && pathname === normalizedHome;
  const { hideActiveSection } = chrome;

  useEffect(() => {
    if (onHome) return;
    hideActiveSection?.(true);
    return () => hideActiveSection?.(false);
  }, [hideActiveSection, onHome]);

  const actionHome = onHome ? undefined : homePath;
  const notice = <ForbiddenNotice phone={phone} homePath={actionHome} onHomeClick={clearAccessError} />;
  const wrap = (content: ReactNode) => standalone
    ? <AppChromeProvider value={{ phone: narrow, parent: null, subtitle: null, hideBottomNav: () => {} }}>
      <main className={cn("flex min-h-dvh flex-col", phone ? "bg-[var(--superficie)]" : "bg-[var(--fondo)]")}>{content}</main>
    </AppChromeProvider>
    : content;

  if (phone && onHome && chrome.phoneHomeSheet) {
    return wrap(chrome.phoneHomeSheet(notice, organizationName));
  }

  const title = screen ?? chrome.title ?? t("common:home.title");
  const resolvedBack = back ?? chrome.childBack ?? undefined;
  return wrap(<Page title={title} backTo={resolvedBack} phoneBody="flush">{notice}</Page>);
}
