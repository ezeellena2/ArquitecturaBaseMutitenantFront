import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { AppBar } from "./app/AppBar";
import { useAppChrome } from "./app/AppChrome";
import { Button } from "./button";
import { Page } from "./Page";

/// «No encontramos esta página» (decisión 290, tableros Error-Org e3 y M-Error-Org e1): una ruta que no existe, un módulo
/// apagado o una ficha que el back no encuentra (404, también un id de otra organización o de otro acceso, sin revelar si
/// existe). En la banda lleva el título y, en el cuerpo, «Volver al inicio» hacia el inicio del acceso activo.
export function NotFoundPage({ homePath, back, standalone = false }: {
  homePath: string;
  /** Adónde vuelve ‹ cuando la 404 viene de una ficha o pantalla hija. */
  back?: { to: string; label: string };
  /** Sin sesión, dentro del marco público (`SiteLayout`), que ya pone `main`. */
  standalone?: boolean;
}) {
  const { t } = useTranslation(["errors", "common"]);
  const chrome = useAppChrome();
  const { hideActiveSection } = chrome;

  useEffect(() => {
    hideActiveSection?.(true);
    return () => hideActiveSection?.(false);
  }, [hideActiveSection]);

  const title = t("errors:errorPage.notFound.title");
  const homeLabel = t("errors:errorPage.home");
  const resolvedBack = back ?? chrome.childBack ?? undefined;

  // Sin sesión no hay banda ni columna que seguir: el título y el botón van juntos y centrados en todos los anchos.
  if (standalone || chrome.phone) {
    const phoneBack = standalone ? undefined
      : resolvedBack ?? chrome.parent ?? (chrome.homePath ? { to: chrome.homePath, label: t("common:actions.back") } : undefined);
    return <div className="flex min-h-full shrink-0 flex-col bg-[var(--superficie)] text-[var(--t1)]">
      {standalone ? null : <AppBar title={title} back={phoneBack} />}
      <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
        {standalone ? <h1 className="text-[1.25rem] leading-[1.15] font-bold tracking-[-0.02em]">{title}</h1> : null}
        <Button asChild className="h-11 px-5"><Link to={homePath}>{homeLabel}</Link></Button>
      </div>
    </div>;
  }

  return <Page title={title} backTo={resolvedBack}>
    <div className="flex justify-center py-5">
      <Button asChild><Link to={homePath}>{homeLabel}</Link></Button>
    </div>
  </Page>;
}
