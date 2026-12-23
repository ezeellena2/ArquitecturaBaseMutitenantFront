import { useTranslation } from "react-i18next";

export function AuthSeparator() {
  const { t } = useTranslation("auth");
  return <div className="flex items-center gap-3.5 text-[0.8125rem] text-[var(--t3)]">
    <span className="h-px flex-1 bg-[var(--borde)]" />{t("login.or")}<span className="h-px flex-1 bg-[var(--borde)]" />
  </div>;
}
