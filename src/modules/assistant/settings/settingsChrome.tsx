import { ArrowUpRight } from "lucide-react";
import { useEffect, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import type { MeResponse } from "@/shared/api/types";
import { useQueryUpdate } from "@/shared/hooks/useQueryUpdate";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Button } from "@/shared/ui/button";
import { assistantAccess } from "../registration";
import { formSections, platformSections, type PlatformSection } from "./settingsSections";

/** La misma barra de secciones en el formulario, el catálogo y Funcionamiento. */
export function usePlatformSettingsTabs(value: PlatformSection, contents: Partial<Record<PlatformSection, ReactNode>>, keepForm = false) {
  const { t } = useTranslation("assistant"); const updateQuery = useQueryUpdate();
  // Seis secciones no entran en un teléfono: la abierta, también desde un enlace, queda a la vista en la barra.
  useEffect(() => {
    document.querySelector<HTMLElement>("[data-slot=page-tabs] [role=tab][aria-selected=true]")?.scrollIntoView?.({ block: "nearest", inline: "center" });
  }, [value]);
  return { label: t("settings.pageTitle"), value, onValueChange: (next: string) => updateQuery({ tab: next === "general" ? undefined : next }),
    items: platformSections.map((section) => ({ value: section, label: t(`settings.sections.${section}`), content: contents[section] ?? null,
      // Lo escrito en una sección sigue ahí al pasar a otra del mismo formulario.
      keepMounted: keepForm && (formSections as readonly string[]).includes(section) })) };
}

/** «Ver uso» en la banda, para quien puede verlo. */
export function useUsageLink(me: MeResponse) {
  const { t } = useTranslation("assistant"); const { phone } = useAppChrome(); const navigate = useNavigate();
  const path = me.access === "platform" ? "/plataforma/asistente/uso" : "/org/asistente/uso";
  if (assistantAccess(me, "usage") !== "allowed") return {};
  return phone ? { phoneAction: <Button asChild variant="outline" className="min-h-11 shrink-0 bg-[var(--superficie)] px-3 text-[var(--marca-tx)]"><Link to={path}>{t("settings.viewUsage")}<ArrowUpRight aria-hidden="true" className="size-4" /></Link></Button> }
    : { barAction: { label: t("settings.viewUsage"), onClick: () => { void navigate(path); } } };
}
