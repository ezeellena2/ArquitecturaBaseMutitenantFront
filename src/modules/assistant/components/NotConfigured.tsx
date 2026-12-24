import { useTranslation } from "react-i18next";
import { Button } from "@/shared/ui/button";
import { Sparkles } from "lucide-react";

export function NotConfigured({ canConfigure, onConfigure }: { canConfigure: boolean; onConfigure?: () => void }) {
  const { t } = useTranslation("assistant");
  return <div className="flex flex-col items-center justify-center gap-3 px-4 py-8 text-center">
    <span className="flex size-13 items-center justify-center rounded-2xl bg-[var(--s2)] text-[var(--t3)]"><Sparkles className="size-6" aria-hidden="true" /></span>
    <h2 className="text-lg font-semibold">{t("notConfigured.title")}</h2>
    {canConfigure && onConfigure ? <Button onClick={onConfigure}>{t("notConfigured.configure")}</Button> : null}
  </div>;
}
