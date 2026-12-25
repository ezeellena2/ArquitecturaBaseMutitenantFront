import { useEffect, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router";
import type { PageTabs } from "@/shared/ui/Page";
import { platformTemplateCategoriesPath, platformTemplateListPath } from "../../platformTemplateRegistration";

const paths = { templates: platformTemplateListPath, categories: platformTemplateCategoriesPath } as const;

/** Plantillas y Categorías conservan cada una su ruta. Al cambiar, el foco sigue en la pestaña elegida. */
export function useLibraryTabs(value: keyof typeof paths, content: ReactNode): PageTabs {
  const { t } = useTranslation("formsLibrary");
  const navigate = useNavigate();
  const { state } = useLocation();
  const fromTab = state?.libraryTab === value;
  useEffect(() => {
    if (fromTab) document.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus();
  }, [fromTab]);
  return {
    label: t("library"), value,
    onValueChange: (next) => { if (next === "templates" || next === "categories") void navigate(paths[next], { state: { libraryTab: next } }); },
    items: (["templates", "categories"] as const).map((key) => ({ value: key, label: t(key), content: key === value ? content : null })),
  };
}
