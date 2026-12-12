import { useTranslation } from "react-i18next";
import { countOf } from "@/shared/format/countOf";
import { useFormat } from "@/shared/format/useFormat";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import type { FormLibraryItem } from "../../api/templates";

export function TemplateUsage({ usedIn }: { readonly usedIn: FormLibraryItem["usedIn"] }) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  if (!usedIn?.count) return <EmptyValue />;
  return usedIn.count === 1 ? t("templateLibrary.used", { name: usedIn.name })
    : t("templateLibrary.usedMore", { name: usedIn.name, ...countOf(format, usedIn.count - 1) });
}
