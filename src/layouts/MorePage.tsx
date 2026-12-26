import { Suspense } from "react";
import { BrandSelector } from "./components/BrandSelector";
import { initials } from "@/shared/lib/initials";
import { Check } from "lucide-react";
import { LogOutIcon } from "@/shared/ui/icons";
import { useTranslation } from "react-i18next";
import { EmailText } from "@/shared/ui/format/EmailText";
import { Navigate, useLocation } from "react-router";
import { useCurrentUser } from "@/auth/useCurrentUser";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { cn } from "@/shared/lib/utils";
import { AppBar } from "@/shared/ui/app/AppBar";
import { Button } from "@/shared/ui/button";
import { Avatar } from "@/shared/ui/Avatar";
import { GroupTitle, SettingsGroup, SettingsItem } from "@/shared/ui/app/SettingsGroup";
import { useModuleSidebarExtensions } from "@/shared/modules/useModules";
import { useProfiles } from "@/tenancy/useProfiles";
import { platformNavigation } from "./navigation/platform";
import { useNavigation } from "./navigation/useNavigation";
import { usePermissions } from "@/auth/usePermissions";
import { visibleNavigation } from "./navigation/visible";
import type { NavigationLink } from "./navigation/types";
import { activeOrganization, homeOf } from "@/tenancy/access";

/// Tableros M-Mas-Personal, M-WA-Menu y M-Mas-Plat: la pestaña «Más» del teléfono. Arriba quién sos; después tus perfiles, para
/// cambiar de uno a otro (Plataforma no tiene perfiles); Administración con lo que tus permisos dejan ver; al final Mi cuenta y
/// Salir. En la compu no existe: el menú lateral y el de la cuenta hacen lo mismo, así que vuelve al Inicio.
export function MorePage() {
  const { t } = useTranslation();
  const phone = useMediaQuery("(max-width: 767px)", { ignorePrint: true });
  const { data: user } = useCurrentUser();
  const { nameLabel, detail, avatarInitials, avatarMuted, access, profiles, signOut, status } = useProfiles();
  const composedNavigation = useNavigation(access ?? "consumer");
  const sidebarExtensions = useModuleSidebarExtensions(access ?? undefined);
  const permissions = usePermissions();
  const navigation = visibleNavigation(composedNavigation, permissions);
  const { pathname } = useLocation();
  if (!phone) return <Navigate to={homeOf(access ?? "consumer")} replace />;
  if (status) return <div className="fixed inset-0 z-[100]">{status}</div>;
  if (access === "platform" && pathname === "/mas" && platformNavigation.moreTo) return <Navigate to={platformNavigation.moreTo} replace />;

  const personal = access === "consumer";
  const panel = navigation.administration;
  const administration = panel ? [...(panel.sections ?? []).filter((section) => !section.moreGroup).flatMap((section) => section.links), ...panel.links] : [];
  // El grupo de un módulo junta lo de su panel que no entra en la barra y su Administración (M-WA-Menu: WhatsApp con
  // Difusiones, Números, Bot, Equipos y Plantillas), en el orden de los módulos.
  const inBar = new Set(navigation.bottomSections?.map((section) => section.link.path) ?? []);
  const moduleGroups: { labelKey: string; links: NavigationLink[] }[] = [];
  const addGroup = (labelKey: string, links: readonly NavigationLink[]) => {
    const group = moduleGroups.find((entry) => entry.labelKey === labelKey);
    if (group) group.links.push(...links); else if (links.length) moduleGroups.push({ labelKey, links: [...links] });
  };
  for (const modulePanel of navigation.panels ?? []) addGroup(modulePanel.labelKey, modulePanel.links.filter((link) => !inBar.has(link.path)));
  for (const section of panel?.sections?.filter((entry) => entry.moreGroup) ?? []) addGroup(section.labelKey, section.links);
  const management = navigation.management?.links.filter((link) => !navigation.bottomSections?.some((section) => section.link.path === link.path)) ?? [];
  const personalModules = (navigation.moreLinks ?? []).filter((link) => !management.some((entry) => entry.path === link.path));
  const subtitle = access === "platform" ? t("navigation.platform")
    : access === "business" ? activeOrganization(user)?.name : t("accessMenu.personal");

  // Como en Page: la caja no se encoge al alto del marco, así la barra de arriba queda fija hasta el final de «Más».
  return <div className="flex min-h-full shrink-0 flex-col bg-[var(--s2)]">
    <AppBar title={t("navigation.more")} subtitle={subtitle} />
    {!personal && <BrandSelector />}
    <div data-slot={personal ? "page-cover" : undefined} className={cn("flex items-center gap-3.5",
      personal ? "relative isolate mx-3 mt-3 min-h-16 px-3 py-2 text-[var(--superficie)]" : "px-5 pt-2 pb-1")}>
      <Avatar size="profile" initials={avatarInitials} muted={avatarMuted} />
      <span className="flex min-w-0 flex-1 flex-col leading-[normal]">
        <span className={personal ? "text-sm font-semibold wrap-anywhere" : "wrap-break-word text-[1.125rem] font-semibold text-[var(--t1)]"}>{nameLabel}</span>
        {!personal && detail ? <span className="wrap-anywhere text-[0.84375rem] text-[var(--t3)]"><EmailText value={detail} /></span> : null}
      </span>
      {personal && <Button variant="outline" className="min-h-11 text-[var(--marca-tx)]" onClick={() => { void signOut(); }}>{t("accessMenu.signOut")}</Button>}
    </div>

    {access !== "platform" ? <>
      <GroupTitle>{t("accessMenu.profiles")}</GroupTitle>
      <SettingsGroup label={t("accessMenu.profiles")}>
        {profiles.map((profile) => <SettingsItem key={profile.key} title={profile.name}
          detail={personal ? undefined : profile.detail ?? undefined} onClick={personal && (profile.unavailable || profile.checked) ? undefined : profile.select}
          tone={!personal && profile.unavailable ? "muted" : undefined}
          leading={<span aria-hidden="true" className={cn("inline-flex size-9 shrink-0 items-center justify-center rounded-[0.625rem] text-[0.8125rem] font-bold",
            profile.checked ? "bg-[var(--marca-t)] text-[var(--marca-tx)]" : "bg-[var(--s3)] text-[var(--t2)]")}>{initials(profile.name)}</span>}
          trailing={personal ? <span className={cn("max-w-[45%] text-right text-[0.8125rem] wrap-anywhere", profile.unavailable ? "text-[var(--peligro)]" : "text-[var(--t2)]")}>
            {profile.checked ? t("accessMenu.current") : profile.detail}
          </span> : profile.checked ? <Check strokeWidth={2.25} aria-label={t("accessMenu.current")} className="size-4.5 shrink-0 text-[var(--marca)]" /> : <span />} />)}
      </SettingsGroup>
    </> : null}

    {management.length > 0 && navigation.management ? <>
      <GroupTitle>{t(navigation.management.labelKey)}</GroupTitle>
      <SettingsGroup label={t(navigation.management.labelKey)}>
        {management.map((entry) => <SettingsItem key={entry.path} title={t(entry.phoneLabelKey ?? entry.labelKey)} to={entry.path} />)}
      </SettingsGroup>
    </> : null}

    {personalModules.length > 0 ? <>
      <GroupTitle>{t("navigation.sections")}</GroupTitle>
      <SettingsGroup label={t("navigation.sections")}>
        {personalModules.map((entry) => <SettingsItem key={entry.path} title={t(entry.phoneLabelKey ?? entry.labelKey)} to={entry.path} />)}
      </SettingsGroup>
    </> : null}

    {administration.length > 0 ? <>
      <GroupTitle>{t("navigation.administration")}</GroupTitle>
      <SettingsGroup label={t("navigation.administration")}>
        {administration.map((entry) => <SettingsItem key={entry.labelKey} title={t(entry.phoneLabelKey ?? entry.labelKey)} to={entry.path} />)}
      </SettingsGroup>
    </> : null}

    {moduleGroups.map((section) => <div key={section.labelKey}>
      <GroupTitle>{t(section.labelKey)}</GroupTitle>
      <SettingsGroup label={t(section.labelKey)}>
        {section.links.map((entry) => <SettingsItem key={entry.path} title={t(entry.phoneLabelKey ?? entry.labelKey)} to={entry.path} />)}
      </SettingsGroup>
    </div>)}

    {sidebarExtensions.some((ext) => ext.MoreSection) ? (
      <Suspense fallback={null}>
        {sidebarExtensions.map((ext) => ext.MoreSection ? <ext.MoreSection key={ext.id} me={ext.me} /> : null)}
      </Suspense>
    ) : null}

    <SettingsGroup label={t("accessMenu.myAccount")} className="mt-4">
      <SettingsItem title={t("accessMenu.myAccount")} to="/cuenta" />
      {!personal && <SettingsItem title={t("accessMenu.signOut")} tone="danger" onClick={() => { void signOut(); }} trailing={<span />}
        leading={<LogOutIcon className="size-4.5 shrink-0 text-[var(--peligro)]" />} />}
    </SettingsGroup>
    {personal && <div className="my-4 flex justify-center"><BrandSelector compact /></div>}
  </div>;
}
