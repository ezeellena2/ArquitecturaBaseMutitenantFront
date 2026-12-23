import { Sun } from "lucide-react";
import { useCurrentUser } from "@/auth/useCurrentUser";
import { HomeMenuButton } from "@/shared/ui/app/HomeMenuButton";
import { useTranslation } from "react-i18next";
import { ModuleHome } from "@/shared/modules/ModuleRegistry";
import { Page } from "@/shared/ui/Page";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { PlatformToResolve } from "../components/PlatformToResolve";

/** El operador tiene sólo contexto Plataforma; los datos los aportan servicios reales. */
export function PlatformHomePage() {
  const { t } = useTranslation(["common", "home"]);
  const { phone } = useAppChrome();
  const { data: me } = useCurrentUser();
  const name = me?.firstName?.trim();
  const greeting = name ? t("home:organizationGreeting", { name }) : t("home:organizationGreetingUnnamed");
  const original = <Page title={t("home.title")}
    summary={greeting} phoneSubtitle={t("navigation.platform")}
    cover={{ leading: <Sun className="size-5" />, phoneAction: <HomeMenuButton /> }}
    actions={phone ? undefined : <HomeMenuButton />}>
    <PlatformToResolve />
  </Page>;
  return phone ? original : <ModuleHome access="platform" fallback={original}><PlatformToResolve /></ModuleHome>;
}
