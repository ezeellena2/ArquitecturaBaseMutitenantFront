import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import type { PageTabs } from "@/shared/ui/Page";
import { platformTemplateCategoriesPath, platformTemplateListPath } from "../../platformTemplateRegistration";

const paths = { templates: platformTemplateListPath, categories: platformTemplateCategoriesPath } as const;

/** Plantillas y Categorías conservan cada una su ruta. Al cambiar, el foco sigue en la pestaña elegida (`tabs.tsx`). */
export function useLibraryTabs(value: keyof typeof paths, content: ReactNode): PageTabs {
  const { t } = useTranslation("formsLibrary");
  const navigate = useNavigate();
  return {
    label: t("library"), value,
    onValueChange: (next) => { if (next === "templates" || next === "categories") void navigate(paths[next]); },
    items: (["templates", "categories"] as const).map((key) => ({ value: key, label: t(key), content: key === value ? content : null })),
  };
}
