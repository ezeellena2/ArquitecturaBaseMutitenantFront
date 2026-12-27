import { ChevronRight, House } from "lucide-react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { useCurrentUser } from "@/auth/useCurrentUser";
import { usePermissions } from "@/auth/usePermissions";
import { useNavigation } from "@/layouts/navigation/useNavigation";
import { visibleNavigation } from "@/layouts/navigation/visible";
import { notificationsPath } from "@/layouts/notifications/paths";
import { useNotifications } from "@/layouts/notifications/useNotifications";
import { BellIcon } from "@/layouts/notifications/icons";
import { List } from "@/shared/ui/List";
import { Page } from "@/shared/ui/Page";
import { ModuleHome } from "@/shared/modules/ModuleRegistry";
import { useAppChrome } from "@/shared/ui/app/AppChrome";

function UnreadCount() {
  const { unread } = useNotifications({ refetchOnMount: false });
  return unread > 0 ? <span className="text-sm font-semibold text-[var(--marca-tx)]">{unread}</span> : null;
}

// LC4. Los módulos aportan sus destinos mediante la misma guarda que usa el menú.
function PersonalShortcuts({ phone }: { phone: boolean }) {
  const { t } = useTranslation(["common", "home", "account", "notifications"]);
  const { data: me } = useCurrentUser();
  const navigation = visibleNavigation(useNavigation("consumer"), usePermissions());
  const name = me?.firstName?.trim();
  const links = [
    ...navigation.links.filter((link) => link.path === "/cuenta"),
    ...navigation.links.filter((link) => link.path !== "/" && link.path !== "/cuenta"),
    ...(phone ? navigation.bottomSections?.map(({ link }) => link).filter((link) => link.path !== "/" && !navigation.links.some((item) => item.path === link.path)) ?? [] : []),
    ...(phone ? [{ path: notificationsPath, icon: BellIcon, labelKey: "notifications:title" }] : []),
  ];
  return <Page title={t("home.title")} phoneBody="gray" cover={{ leading: <House className="size-5" /> }}
    summary={name ? t("home:greeting", { name }) : t("home:greetingUnnamed")}>
    <div className="overflow-hidden rounded-2xl border border-[var(--borde)] bg-[var(--superficie)] max-md:mx-3 max-md:mt-3">
      <List label={t("navigation.sections")} className="divide-y divide-[var(--borde)]">
        {links.map(({ path, icon: Icon, labelKey }) => <li key={path}>
          <Link to={path} className="flex min-h-14 items-center gap-3 px-4 py-2 text-sm hover:bg-[var(--s2)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--foco)]">
            <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-[var(--s2)] text-[var(--marca-tx)]"><Icon className="size-5" /></span>
            <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-2 gap-y-1 wrap-anywhere">
              <span className="font-semibold">{t(labelKey)}</span>
              {path === "/cuenta" ? <span className="text-xs text-[var(--t2)]">{t("account:homeAccount")}</span> : null}
              {path === notificationsPath ? <UnreadCount /> : null}
            </span>
            <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-[var(--t3)]" />
          </Link>
        </li>)}
      </List>
      {phone && navigation.moreTo ? <Link to={navigation.moreTo} className="flex min-h-11 items-center justify-end border-t border-[var(--borde)] px-4 text-sm font-semibold text-[var(--marca-tx)] hover:underline">{t("account:homeMore")}</Link> : null}
    </div>
  </Page>;
}

/** Inicio del acceso personal: atajos a Mi cuenta, módulos habilitados y vista principal en compu o celular. */
export function PersonalHomePage() {
  const { phone } = useAppChrome();
  const original = <PersonalShortcuts phone={phone} />;
  return phone ? original : <ModuleHome access="consumer" fallback={original} />;
}
