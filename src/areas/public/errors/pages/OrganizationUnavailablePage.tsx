import { initials } from "@/shared/lib/initials";
import { useState } from "react";
import { useBrand } from "@/layouts/brandContext";
import { BrandLogo } from "@/layouts/components/BrandLogo";
import { AlertTriangleIcon, ClockIcon, LockIcon, LogOutIcon, RotateIcon, type IconComponent } from "@/shared/ui/icons";
import { Wrench } from "lucide-react";
import { useTranslation } from "react-i18next";
import { SessionStatusPage } from "@/auth/SessionStatusPage";
import { useIsSigningOut } from "@/auth/signOutStatus";
import { useSignOut } from "@/auth/useSignOut";
import { useCurrentUser } from "@/auth/useCurrentUser";
import { useSwitchAccess, type SwitchTarget } from "@/tenancy/useSwitchAccess";
import type { OrganizationReloadCode } from "@/shared/api/organizationAvailability";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { GroupTitle, SettingsGroup, SettingsItem } from "@/shared/ui/app/SettingsGroup";
import { Button } from "@/shared/ui/button";
import { isSelectable, loginPathOf, type UnavailableCode } from "@/tenancy/access";

const attention = "bg-[var(--alerta-t)] text-[var(--alerta)]";
const brandTone = "bg-[var(--marca-t)] text-[var(--marca-tx)]";

interface State {
  title: string;
  description: string;
  /** Lo que dice a quien no tiene otro perfil: no se lo promete. */
  withoutAlternative: string;
  icon: IconComponent;
  tone: string;
  /** Cómo se sale recargando: con el mantenimiento en curso es una prueba más; terminado, es lo que sigue. */
  reload?: { label: string; variant: "outline" | "default" };
}

// Tableros Perfil-Suspendido y M-Perfil-Suspendido: el triángulo, el reloj y el candado del set (shared/ui/icons).
const states: Record<UnavailableCode | OrganizationReloadCode, State> = {
  "Tenancy.Tenant.Suspended": {
    title: "errors:errorPage.unavailable.suspendedTitle",
    description: "errors:errorPage.unavailable.suspendedDescription",
    withoutAlternative: "errors:errorPage.unavailable.suspendedWithoutAlternative",
    icon: AlertTriangleIcon, tone: attention,
  },
  "Tenancy.Tenant.PendingApproval": {
    title: "errors:errorPage.unavailable.pendingTitle",
    description: "errors:errorPage.unavailable.pendingDescription",
    withoutAlternative: "errors:errorPage.unavailable.pendingDescription",
    icon: ClockIcon, tone: brandTone,
  },
  "Tenancy.Tenant.Closed": {
    title: "errors:errorPage.unavailable.closedTitle",
    description: "errors:errorPage.unavailable.closedDescription",
    withoutAlternative: "errors:errorPage.unavailable.closedWithoutAlternative",
    icon: LockIcon, tone: "bg-[var(--s3)] text-[var(--t2)]",
  },
  "Tenancy.Tenant.Maintenance": {
    title: "errors:errorPage.unavailable.maintenanceTitle",
    description: "errors:errorPage.unavailable.maintenanceDescription",
    withoutAlternative: "errors:errorPage.unavailable.maintenanceWithoutAlternative",
    icon: Wrench, tone: attention,
    reload: { label: "common:actions.retry", variant: "outline" },
  },
  "Tenancy.Tenant.ReloadRequired": {
    title: "errors:errorPage.unavailable.reloadTitle",
    description: "errors:errorPage.unavailable.reloadDescription",
    withoutAlternative: "errors:errorPage.unavailable.reloadDescription",
    icon: RotateIcon, tone: brandTone,
    reload: { label: "errors:reload", variant: "default" },
  },
};

/// Lo que ve quien está en una organización que no puede usar: suspendida, en revisión, dada de baja o en mantenimiento. Ofrece
/// sus otros perfiles y salir, así nadie queda encerrado por lo que le pasa a una sola.
export function OrganizationUnavailablePage({ code, organizationName, organizationId, onReload }: {
  organizationName: string;
  organizationId: string;
} & (
  | { code: UnavailableCode; onReload?: undefined }
  /** De una organización en mantenimiento se sale volviendo a cargar la página, o con otro perfil. */
  | { code: OrganizationReloadCode; onReload: () => void }
)) {
  const { t } = useTranslation(["errors", "common", "auth"]);
  const { data: account } = useCurrentUser();
  const switching = useSwitchAccess();
  const signOut = useSignOut();
  const isSigningOut = useIsSigningOut();
  const [targetName, setTargetName] = useState("");
  const brand = useBrand();
  const phone = useMediaQuery("(max-width: 767px)");

  if (isSigningOut) return <SessionStatusPage status="closing" />;
  if (switching.isSwitching) return <SessionStatusPage status="switching" targetName={targetName} />;
  if (switching.hasError) return <SessionStatusPage status="error" loginPath={loginPathOf("business")} onRetry={onReload} />;

  const { title, description, withoutAlternative, icon: Icon, tone, reload } = states[code];
  const organizations = account?.organizations.filter((item) => item.id !== organizationId && isSelectable(item)) ?? [];

  function changeProfile(target: SwitchTarget, name: string): void {
    setTargetName(name);
    void switching.switchAccess(target);
  }

  const otherProfile = t("errors:errorPage.unavailable.otherProfile");
  const personal = t("common:accessMenu.personal");
  const hasAlternatives = account?.hasPersonalSpace || organizations.length > 0;
  const badge = (name: string) => <span aria-hidden="true" className="inline-flex size-9.5 shrink-0 items-center justify-center rounded-[0.625rem] bg-[var(--marca-t)] text-[0.8125rem] font-bold text-[var(--marca-tx)]">{initials(name)}</span>;

  return <main className="relative min-h-dvh bg-[var(--fondo)] px-4 pt-13.5 pb-8 text-[var(--t1)] md:pt-8">
    {!phone ? <div className="absolute top-8 left-12 text-[1.0625rem] font-bold">
      {brand ? <BrandLogo /> : t("auth:brand")}
    </div> : null}
    <div className="mx-auto flex w-full max-w-112 flex-col gap-5.5 wrap-anywhere md:min-h-[calc(100dvh-4rem)] md:justify-center">
      <span aria-hidden="true" className={`inline-flex size-14 items-center justify-center self-center rounded-2xl ${tone}`}><Icon className="size-6" /></span>
      {/* El mantenimiento aparece mientras se trabaja: el lector de pantalla lo anuncia, como la pantalla de error. */}
      <div role={reload ? "alert" : undefined} className="text-center">
        <h1 className="text-[1.375rem] leading-[normal] font-bold tracking-[-0.02em] md:text-2xl">{t(title, { organizationName })}</h1>
        <p className="mt-1.5 text-[0.9375rem] leading-[normal] text-[var(--t2)]">{t(hasAlternatives ? description : withoutAlternative)}</p>
      </div>
      {reload ? <Button type="button" size="lg" variant={reload.variant} onClick={onReload} className="self-center max-md:self-stretch">{t(reload.label)}</Button> : null}
      <div className="flex flex-col gap-3">
        {hasAlternatives ? <>
          {phone ? <div className="-mx-4"><GroupTitle>{otherProfile}</GroupTitle></div>
            : <div className="pt-1.5 pb-0.5 text-sm leading-[normal] font-semibold text-[var(--t2)]">{otherProfile}</div>}
          <SettingsGroup label={otherProfile} className="mx-0 [&_button]:min-h-19">
            {account?.hasPersonalSpace ? <SettingsItem leading={badge(personal)} title={personal}
              detail={t("common:accessMenu.personalDetail")} onClick={() => changeProfile({ access: "consumer" }, personal)} /> : null}
            {organizations.map((organization) => <SettingsItem key={organization.id} leading={badge(organization.name)} title={organization.name}
              detail={organization.roleName ?? undefined} onClick={() => changeProfile({ access: "business", tenantId: organization.id }, organization.name)} />)}
          </SettingsGroup>
        </> : null}
        <button type="button" onClick={() => { void signOut(); }} className="mx-auto mt-auto inline-flex min-h-11 items-center gap-2 rounded-lg px-5 text-sm font-semibold hover:bg-[var(--s2)] focus-visible:outline-2 focus-visible:outline-[var(--foco)]">
          <LogOutIcon className="size-4.5" />{t("common:accessMenu.signOut")}
        </button>
      </div>
    </div>
  </main>;
}
