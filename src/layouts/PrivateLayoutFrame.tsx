import { Suspense, useCallback, useEffect, useEffectEvent, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { Outlet, useLocation } from "react-router";
import { useTranslation } from "react-i18next";
import { useLiveNotices } from "@/auth/useLiveNotices";
import { ModuleErrorHost } from "./components/ModuleErrorHost";
import { useCurrentUser } from "@/auth/useCurrentUser";
import { accountIdentity } from "@/auth/accountIdentity";
import { usePermissions } from "@/auth/usePermissions";
import { useIsSigningOut } from "@/auth/signOutStatus";
import { SessionStatusPage } from "@/auth/SessionStatusPage";
import { useLocalStorage } from "@/shared/hooks/useLocalStorage";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { cn } from "@/shared/lib/utils";
import { useModuleSidePanel, useModuleSidebarExtensions, useModuleTexts } from "@/shared/modules/useModules";
import { AppBarBellProvider, AppBarPanelProvider } from "@/shared/ui/app/AppBar";
import { AppChromeProvider, type AppChrome } from "@/shared/ui/app/AppChrome";
import { BottomNav, BottomNavBadge } from "@/shared/ui/app/BottomNav";
import { PhoneHomeSheet } from "@/shared/ui/app/PhoneHomeSheet";
import { AppHomeIcon } from "@/shared/ui/icons";
import { Spinner } from "@/shared/ui/Spinner";
import { AdminPanel } from "./components/AdminPanel";
import { Breadcrumbs } from "./components/Breadcrumbs";
import { Sidebar } from "./components/Sidebar";
import { Topbar } from "./components/Topbar";
import { NotificationBell, PhoneNotificationBell } from "./notifications/NotificationBell";
import { notificationsPath, platformNotificationsPath } from "./notifications/paths";
import { findNavigationPanelEntry, isChildOfNavigationLink, navigationPanel, type NavigationPanelKey } from "./navigation/administration";
import type { NavigationConfig } from "./navigation/types";
import { visibleNavigation } from "./navigation/visible";
import { activeOrganization } from "@/tenancy/access";

interface PrivateLayoutFrameProps {
  navigation: NavigationConfig;
  scope?: "personal" | "business" | "platform";
  children?: ReactNode;
}

// Las teclas con las que el navegador mueve una página. Con Ctrl, Alt o Cmd son atajos de otra cosa.
const scrollKeys = new Set(["PageUp", "PageDown", "Home", "End", "ArrowUp", "ArrowDown", " "]);
// Lo que se queda con esas teclas aunque esté fuera del contenido: el panel de un módulo, que se desplaza solo, y un campo.
const keepsScrollKeys = '[data-slot="module-panel"], input, textarea, select, [contenteditable]:not([contenteditable="false"])';

/// «Criterio · Menús» (213): las teclas que mueven la pantalla mueven el contenido aunque el foco esté en el menú. Con
/// el alto de la pantalla (`h-svh`), el que se desplaza es `main`, así que Re Pág, Av Pág, Inicio, Fin, Espacio y las
/// flechas no movían nada con el foco en el menú, en la barra, en la barra de abajo del teléfono o en ninguna parte
/// (al abrir una pantalla, o cuando se fue el botón que lo tenía). La tecla le pasa el foco a `main` y el navegador, que
/// mira el foco recién después de avisarle a la página, mueve el contenido con esa misma tecla.
///
/// Lo que ya tiene la tecla se queda con ella: un control que la usó (`defaultPrevented`), un botón con Espacio, un campo
/// donde se escribe, el panel de un módulo y todo lo que está adentro del contenido o fuera del armazón, como un diálogo o
/// un menú abierto, donde un campo, un desplegable o una lista siguen siendo los que la reciben.
function useScrollKeysToContent(shell: RefObject<HTMLElement | null>, content: RefObject<HTMLElement | null>) {
  useEffect(() => {
    function handOver(event: KeyboardEvent) {
      const frame = shell.current;
      const main = content.current;
      const focused = document.activeElement;
      if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey || !scrollKeys.has(event.key)
        || frame === null || main === null || main.contains(focused) || focused?.closest(keepsScrollKeys)) return;
      const outsideContent = focused === null || focused === document.body || frame.contains(focused);
      if (outsideContent && !(event.key === " " && focused?.closest("button"))) main.focus({ preventScroll: true });
    }
    document.addEventListener("keydown", handOver);
    return () => document.removeEventListener("keydown", handOver);
  }, [shell, content]);
}

/// El panel que abre una sección de un módulo, como una carpeta, uno a la vez con los del menú. Va con la organización: al
/// pasar a otra, el marco puede seguir montado y el de la anterior no puede quedar. Al cerrarlo, el foco vuelve a quien lo abrió.
/// Al cambiar de pantalla sigue solo en una ficha de su módulo (`detailOf`), como el formulario que se abrió desde él: un
/// listado u otra sección muestran su propio panel.
function useDynamicPanel(tenantId: string | null, pathname: string, detailOf: string | undefined) {
  const [opened, setOpened] = useState<{ tenantId: string | null; extensionId: string; panelId: string } | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const panel = opened?.tenantId === tenantId ? opened : null;
  // Después de cerrarlo y no en el momento: si lo cierra un diálogo suyo, hasta que se va no suelta el foco.
  useEffect(() => {
    if (panel === null) opener.current?.focus();
  }, [panel]);
  // Lo cierra sin mover el foco: se abre otro panel o se va a otra pantalla.
  const drop = useCallback(() => {
    opener.current = null;
    setOpened(null);
  }, []);
  const arrive = useEffectEvent(() => {
    if (panel && panel.extensionId !== detailOf) drop();
  });
  useEffect(() => { arrive(); }, [pathname]);
  return {
    panel,
    drop,
    close: () => setOpened(null),
    toggle: (extensionId: string, panelId: string, trigger: HTMLElement) => {
      opener.current = trigger;
      setOpened(panel?.extensionId === extensionId && panel.panelId === panelId ? null : { tenantId, extensionId, panelId });
    },
  };
}

/** Marco privado común con menú lateral, barra superior, paneles de módulos, panel contextual y barra inferior móvil. */
export function PrivateLayoutFrame({ navigation, scope, children }: PrivateLayoutFrameProps) {
  // Antes que nada: todo lo privado se pinta acá adentro, y varias piezas traducen claves de los módulos.
  useModuleTexts();
  const { t } = useTranslation(["common", "notifications", "home"]);
  // Imprimir no cambia de rama (KAN-106): cada una dice con sus clases `print:` qué sale en papel.
  const isMobile = useMediaQuery("(max-width: 767px)", { ignorePrint: true });
  const isOverlayPanel = useMediaQuery("(max-width: 1279px)", { ignorePrint: true });
  const isCompactDesktop = useMediaQuery("(max-width: 1439px)", { ignorePrint: true });
  const isSigningOut = useIsSigningOut();
  useLiveNotices(!isSigningOut);
  const { data: user } = useCurrentUser();
  const permissions = usePermissions();
  const shownNavigation = useMemo(() => visibleNavigation(navigation, permissions), [navigation, permissions]);
  const [collapsed, setCollapsed] = useLocalStorage("sidebarCollapsed", false);
  // En una pantalla de un panel este arranca abierto, también al recargar; en las demás, cerrado. Lo que
  // la persona abre o cierra vale hasta que cambia de pantalla. Se mira la navegación completa y no la visible,
  // que espera a los permisos: si no, al recargar el panel quedaría cerrado.
  const { pathname, search } = useLocation();
  const cleanPath = pathname.replace(/\/+$/, "") || "/";
  const panelEntry = findNavigationPanelEntry(navigation, cleanPath);
  const currentAccess = scope === "personal" ? "consumer" : scope;
  const sidebarExtensions = useModuleSidebarExtensions(currentAccess);
  const sidePanel = useModuleSidePanel(currentAccess);
  const showSidePanel = useMemo(
    () => Boolean(sidePanel && currentAccess && sidePanel.matchesRoute(currentAccess, pathname, search)),
    [sidePanel, currentAccess, pathname, search],
  );
  const sidePanelScopeKey = `${currentAccess ?? ""}:${user?.activeTenantId ?? ""}:${user?.id ?? ""}`;
  const [sidePanelSession, setSidePanelSession] = useState<string | null>(null);
  const sidePanelOpen = showSidePanel && sidePanelSession === sidePanelScopeKey;
  const sidePanelRef = useRef<HTMLDivElement>(null);
  const sidePanelTriggerRef = useRef<HTMLButtonElement>(null);
  const closeSidePanel = useCallback(() => {
    setSidePanelSession(null);
    requestAnimationFrame(() => sidePanelTriggerRef.current?.focus());
  }, []);
  const toggleSidePanel = useCallback(() => {
    if (sidePanelOpen) closeSidePanel();
    else setSidePanelSession(sidePanelScopeKey);
  }, [sidePanelOpen, closeSidePanel, sidePanelScopeKey]);
  useEffect(() => {
    if (!sidePanelOpen) return;
    // En `window`, después de lo que la pantalla tenga abierto (que escucha en `document`): Esc cierra de a uno.
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      closeSidePanel();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [sidePanelOpen, closeSidePanel]);
  // En el teléfono el panel tapa la pantalla: irse a otra lo cierra. Donde no hay ícono (el Inicio), en cualquier ancho. Se
  // cierra al irse y no solo mientras tanto: si no, al volver se abriría solo.
  const sidePanelScreen = showSidePanel ? pathname : null;
  const [lastSidePanelScreen, setLastSidePanelScreen] = useState(sidePanelScreen);
  if (lastSidePanelScreen !== sidePanelScreen) {
    setLastSidePanelScreen(sidePanelScreen);
    if (isMobile || sidePanelScreen === null) setSidePanelSession(null);
  }
  // Un enlace del panel también lo cierra si lleva a la pantalla que está debajo: ahí la dirección no cambia. Se escucha en
  // `window`, después del enrutador; el enlace que no tomó (`defaultPrevented`) abre otra pestaña y deja esta como está.
  useEffect(() => {
    if (!isMobile || !sidePanelOpen) return;
    function onClick(event: MouseEvent) {
      const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (event.defaultPrevented && link && sidePanelRef.current?.contains(link)) closeSidePanel();
    }
    window.addEventListener("click", onClick);
    return () => window.removeEventListener("click", onClick);
  }, [isMobile, sidePanelOpen, closeSidePanel]);
  const sideBySidePanel = !isMobile && !isOverlayPanel && sidePanelOpen;
  const [toggledPanel, setToggledPanel] = useState<{ pathname: string; panel: NavigationPanelKey | null; trigger?: HTMLButtonElement } | null>(null);
  const detailOf = panelEntry && isChildOfNavigationLink(panelEntry.link, cleanPath) ? panelEntry.link.moduleId : undefined;
  const { panel: dynamicPanel, toggle: toggleDynamicPanel, close: closeDynamicPanel, drop: dropDynamicPanel }
    = useDynamicPanel(user?.activeTenantId ?? null, pathname, detailOf);
  const closeRef = useRef<HTMLButtonElement>(null);
  const activeDynamicExtension = dynamicPanel
    ? sidebarExtensions.find((ext) => ext.id === dynamicPanel.extensionId) ?? null
    : null;
  const selectedPanel = toggledPanel?.pathname === pathname ? toggledPanel.panel : panelEntry?.panel ?? null;
  const openPanel = activeDynamicExtension ? null : (selectedPanel && navigationPanel(shownNavigation, selectedPanel) ? selectedPanel : null);
  const togglePanel = (panel: NavigationPanelKey) => {
    dropDynamicPanel();
    setToggledPanel({ pathname, panel: openPanel === panel ? null : panel });
  };
  const openAdministration = useCallback((trigger: HTMLButtonElement) => {
    dropDynamicPanel();
    setToggledPanel({ pathname, panel: "administration", trigger });
  }, [dropDynamicPanel, pathname, setToggledPanel]);
  useEffect(() => {
    if (toggledPanel?.pathname === pathname && toggledPanel.trigger?.isConnected && openPanel === "administration") {
      closeRef.current?.focus();
    }
  }, [toggledPanel, pathname, openPanel]);
  const [bottomNavHidden, setBottomNavHidden] = useState(false);
  const hideBottomNav = useCallback((hidden: boolean) => setBottomNavHidden(hidden), []);
  const [activeSectionHidden, setActiveSectionHidden] = useState(false);
  const hideActiveSection = useCallback((hidden: boolean) => setActiveSectionHidden(hidden), []);
  const [homeMarked, setHomeMarked] = useState(false);
  const markHome = useCallback((marked: boolean) => setHomeMarked(marked), []);
  const account = user ? accountIdentity(user) : null;
  const organization = activeOrganization(user);
  const context = scope === "personal" ? { title: t("accessMenu.personal"), detail: t("accessMenu.personalDetail") }
    : scope === "business" && organization ? { title: organization.name, detail: t("layout.sidebar.organization") }
      : scope === "platform" ? { title: t("navigation.platform"), detail: t("layout.sidebar.platformDetail") } : null;

  // Personal suma sus módulos visibles a Inicio; los demás accesos conservan las secciones del manifiesto.
  // Hasta cuatro secciones y Más, donde también se abren los módulos que quedan afuera.
  // Las pantallas de Administración se abren desde Más y vuelven a él con ‹.
  // Una opción que aporta un módulo («WhatsApp» de Plataforma) nunca es el Inicio, aunque quede primera.
  const home = navigation.links.find((link) => !link.contributed);
  // Una pantalla que vuelve al Inicio con ‹ (la ficha de la empresa de quien la administra sola) también es del Inicio.
  const onHome = home?.path === cleanPath || homeMarked;
  const onMore = navigation.moreTo === cleanPath;
  const bottomSections = useMemo(() => shownNavigation.bottomSections?.slice(0, 4) ?? (scope === "personal"
    ? shownNavigation.links.filter((link) => link === home || link.feature).slice(0, 4)
      .map((link) => ({ link, icon: link === home ? AppHomeIcon : link.icon })) : undefined), [shownNavigation, scope, home]);
  const bottomSection = !onMore ? bottomSections?.find((section) => section.link === panelEntry?.link || section.link.path === cleanPath
    || ((scope === "personal" || (section.link.contributed && !panelEntry)) && cleanPath.startsWith(`${section.link.path}/`))) : undefined;
  const routePanel = panelEntry ? navigationPanel(navigation, panelEntry.panel) : null;
  const menuEntry = !panelEntry && !onMore
    ? navigation.links.find((entry) => entry !== home && (entry.path === cleanPath || (entry.contributed && cleanPath.startsWith(`${entry.path}/`))))
    : undefined;
  const phoneOnlyEntry = !panelEntry && !onMore && !menuEntry
    ? navigation.phoneOnlyLinks?.find((entry) => entry.path === cleanPath)
    : undefined;
  const routeTitle = panelEntry && !onMore ? t(panelEntry.link.labelKey)
    : onMore ? t("navigation.more")
    : cleanPath === notificationsPath || cleanPath === platformNotificationsPath ? t("notifications:title")
    : home?.path === cleanPath ? t(home.labelKey)
    : menuEntry ? t(isMobile && menuEntry.phoneLabelKey ? menuEntry.phoneLabelKey : menuEntry.labelKey)
    : phoneOnlyEntry ? t(phoneOnlyEntry.labelKey)
    : cleanPath === "/cuenta" ? t("accessMenu.myAccount")
    : null;
  const childBackTo = panelEntry && !onMore && isChildOfNavigationLink(panelEntry.link, cleanPath)
    ? panelEntry.link.path
    : menuEntry && cleanPath !== menuEntry.path ? menuEntry.path : null;
  const childBackLabel = panelEntry && !onMore && isChildOfNavigationLink(panelEntry.link, cleanPath)
    ? t("errors:errorPage.backTo", { name: t(panelEntry.link.labelKey) })
    : menuEntry && cleanPath !== menuEntry.path ? t("errors:errorPage.backTo", { name: t(menuEntry.labelKey) }) : null;
  const firstName = user?.displayName?.trim().split(/\s+/)[0] ?? "";
  const greeting = firstName ? t("home:greeting", { name: firstName }) : t("home:greetingUnnamed");
  const coverBell = useMemo(() => <PhoneNotificationBell tone="cover" />, []);
  const chrome = useMemo<AppChrome>(() => ({
    phone: isMobile,
    homeMenu: (scope !== "business" && scope !== "platform") || !onHome ? undefined
      : isMobile ? navigation.moreTo ? { to: navigation.moreTo } : undefined
      : shownNavigation.administration ? { open: openAdministration } : undefined,
    parent: isMobile && navigation.moreTo && !onHome && !onMore && !bottomSection ? { to: navigation.moreTo, label: t("layout.app.backToMore") } : null,
    // La bajada nombra el panel; la pantalla de un módulo dentro de Administración suma el módulo: «Administración · WhatsApp».
    subtitle: routePanel && !bottomSection && !onMore ? panelEntry?.section?.moreGroup
      ? `${t(routePanel.labelKey)} · ${t(panelEntry.section.labelKey)}` : t(routePanel.labelKey) : context?.title ?? null,
    title: routeTitle,
    childBack: childBackTo && childBackLabel ? { to: childBackTo, label: childBackLabel } : null,
    phoneHomeSheet: isMobile && scope === "business"
      ? (sheetContent, fallbackOrganizationName) => <PhoneHomeSheet
          greeting={greeting}
          organizationName={organization?.name ?? fallbackOrganizationName ?? ""}
          bell={coverBell}
        >{sheetContent}</PhoneHomeSheet>
      : undefined,
    hideBottomNav,
    hideActiveSection,
    homePath: home?.path ?? navigation.breadcrumbRoot?.path ?? null,
    markHome,
    coveredByModulePanel: sidePanelOpen && !sideBySidePanel,
    openModuleSidePanel: showSidePanel ? () => setSidePanelSession(sidePanelScopeKey) : undefined,
  }), [isMobile, sidePanelOpen, sideBySidePanel, showSidePanel, sidePanelScopeKey, setSidePanelSession, navigation.moreTo, navigation.breadcrumbRoot?.path, routePanel, onHome, onMore, bottomSection, panelEntry, context?.title, routeTitle, childBackTo, childBackLabel, scope, greeting, organization?.name, coverBell, hideBottomNav, hideActiveSection, home?.path, markHome, t, openAdministration, shownNavigation.administration]);
  // Tableros M-Campana*: en el teléfono, la campana va en la barra de cada pantalla de primer nivel y lleva a «Avisos».
  const phoneBell = useMemo(() => <PhoneNotificationBell to={scope === "platform" ? platformNotificationsPath : notificationsPath} />, [scope]);
  const desktopPanelTrigger = showSidePanel && sidePanel ? (
    <button
      ref={sidePanelTriggerRef}
      type="button"
      data-slot="panel-trigger"
      aria-expanded={sidePanelOpen}
      aria-label={t(sidePanel.buttonLabelKey)}
      onClick={toggleSidePanel}
      className={cn(
        "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-[0.875rem] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--foco)]",
        sidePanelOpen
          ? "border-[var(--marca)] bg-[var(--marca)] text-[var(--superficie)]"
          : "border-[var(--marca)] bg-[var(--marca-t)] text-[var(--marca-tx)] hover:brightness-95",
      )}
    >
      <sidePanel.icon className="size-4 shrink-0" aria-hidden="true" />
      <span>{t(sidePanel.labelKey)}</span>
    </button>
  ) : null;
  const phonePanelTrigger = showSidePanel && sidePanel ? (
    <button
      ref={sidePanelTriggerRef}
      type="button"
      aria-expanded={sidePanelOpen}
      aria-label={t(sidePanel.buttonLabelKey)}
      onClick={toggleSidePanel}
      className={cn(
        "relative inline-flex size-10 shrink-0 items-center justify-center rounded-[0.625rem] border transition-colors after:absolute after:-inset-0.75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--foco)]",
        sidePanelOpen
          ? "border-[var(--marca)] bg-[var(--marca)] text-[var(--superficie)]"
          : "border-[var(--marca)] bg-[var(--marca-t)] text-[var(--marca-tx)]",
      )}
    >
      <sidePanel.icon className="size-4.5 shrink-0" aria-hidden="true" />
    </button>
  ) : null;
  const shellRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLElement>(null);
  useScrollKeysToContent(shellRef, contentRef);

  if (isSigningOut) return <SessionStatusPage status="closing" />;

  // El contenido conserva su lugar en el árbol al cambiar de ancho o abrir el panel: nunca pierde lo escrito ni el desplazamiento.
  return <AppChromeProvider value={chrome}><AppBarBellProvider value={isMobile ? phoneBell : null}><AppBarPanelProvider value={isMobile ? phonePanelTrigger : null}>
    <div ref={shellRef} className={cn("flex h-svh print:h-auto", isMobile && "flex-col bg-[var(--superficie)]")}>
      {!isMobile && !(sideBySidePanel && isCompactDesktop) && <Sidebar
        navigation={shownNavigation}
        account={account}
        context={context}
        collapsed={collapsed}
        managementOpen={openPanel === "management"}
        onToggleManagement={() => togglePanel("management")}
        administrationOpen={openPanel === "administration"}
        onToggleAdministration={() => togglePanel("administration")}
        openModulePanel={openPanel?.startsWith("module:") ? openPanel : null}
        onToggleModulePanel={togglePanel}
        dynamicSections={sidebarExtensions.length > 0 ? (
          <Suspense fallback={null}>
            {sidebarExtensions.map((ext) => (
              <ext.SidebarSection
                key={ext.id}
                me={ext.me}
                collapsed={collapsed}
                activePanelId={dynamicPanel?.extensionId === ext.id ? dynamicPanel.panelId : null}
                onTogglePanel={(panelId, trigger) => {
                  setToggledPanel({ pathname, panel: null });
                  toggleDynamicPanel(ext.id, panelId, trigger);
                }}
              />
            ))}
          </Suspense>
        ) : undefined}
        onToggleCollapsed={() => setCollapsed((value) => !value)}
      />}
      {!isMobile && !sideBySidePanel && activeDynamicExtension && dynamicPanel ? (
        <Suspense fallback={null}>
          <activeDynamicExtension.Panel
            key={dynamicPanel.panelId}
            me={activeDynamicExtension.me}
            panelId={dynamicPanel.panelId}
            onClose={closeDynamicPanel}
            onLeave={() => {
              dropDynamicPanel();
              // La pantalla a la que va muestra su propio panel, también si ya se estaba en ella.
              setToggledPanel(null);
            }}
          />
        </Suspense>
      ) : null}
      {!isMobile && !sideBySidePanel && !activeDynamicExtension && <AdminPanel closeRef={closeRef} panel={openPanel ? navigationPanel(shownNavigation, openPanel) : null} open={openPanel !== null}
        currentLink={panelEntry?.panel === openPanel ? panelEntry.link : null}
        onClose={() => {
          setToggledPanel({ pathname, panel: null });
          if (toggledPanel?.pathname === pathname) toggledPanel.trigger?.focus();
        }} />}
      {/* `tabIndex={-1}`: toma el foco cuando le pasan las teclas que mueven la pantalla, sin sumarse al recorrido con Tab.
          Sin contorno: es la pantalla entera, y el foco visible lo muestran los controles de adentro. */}
      <div className={isMobile ? "contents" : "flex min-h-0 min-w-0 flex-1 flex-col"}>
        {!isMobile && <Topbar breadcrumbs={<Breadcrumbs navigation={navigation} permissions={permissions} />} panelTrigger={desktopPanelTrigger} bell={<NotificationBell />} />}
        <div className={isMobile ? "contents" : cn("relative flex min-h-0 min-w-0 flex-1", sideBySidePanel && "[--ancho-panel-modulo:25rem] lg:pointer-fine:[--ancho-panel-modulo:28.5714rem]")}>
          {/* Tapado entero por el panel, en el teléfono: ni Tab ni el lector de pantalla entran a lo que no se ve. */}
          <main ref={contentRef} tabIndex={-1} inert={isMobile && sidePanelOpen} className={cn(
            "relative min-h-0 flex-1 overflow-y-auto outline-none print:overflow-visible",
            isMobile ? "flex flex-col" : "scroll-pt-14 bg-[var(--fondo)]",
          )}>
            <ModuleErrorHost pathname={children === undefined ? pathname : undefined} search={search} covered={sidePanelOpen} disabled={!user || isSigningOut}>
              {children ?? <Outlet />}
            </ModuleErrorHost>
          </main>
          {sidePanelOpen && sidePanel ? (
            <div ref={sidePanelRef} data-slot="module-panel" className={cn(
              "flex min-h-0 flex-col bg-[var(--superficie)] print:hidden",
              // 400 en cualquier pantalla (tablero IA-CtxRol): desde 1024 con mouse, 1 rem son 14. Al lado, es lo que publica
              // `--ancho-panel-modulo`.
              isMobile ? "fixed inset-0 z-40 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]" : "w-[25rem] border-l border-[var(--borde)] lg:pointer-fine:w-[28.5714rem]",
              !isMobile && (isOverlayPanel ? "absolute inset-y-0 right-0 z-30 max-w-full" : "shrink-0"),
            )}>
              <Suspense fallback={<div className="flex flex-1 items-center justify-center p-6"><Spinner /></div>}>
                <sidePanel.Content key={sidePanelScopeKey} me={sidePanel.me} onClose={closeSidePanel} onUnavailable={closeSidePanel} />
              </Suspense>
            </div>
          ) : null}
        </div>
      </div>
      {isMobile && navigation.moreTo && !bottomNavHidden && !sidePanelOpen ? <BottomNav label={t("navigation.sections")} items={[
        ...(bottomSections?.map(({ link, icon: Icon }) => ({
          key: link.path, label: t(link.phoneLabelKey ?? link.labelKey), to: link.path, icon: <Icon className="size-6" />, active: (link === bottomSection?.link || (link === home && onHome)) && !activeSectionHidden,
          ...(link.Badge ? { badge: <link.Badge>{(count) => <BottomNavBadge count={count} />}</link.Badge> } : {}),
        })) ?? (home ? [{ key: "home", label: t(home.labelKey), to: home.path, icon: <AppHomeIcon className="size-6" />, active: onHome && !activeSectionHidden }] : [])),
        { key: "more", label: t("navigation.more"), to: navigation.moreTo, avatar: account?.avatarInitials, avatarMuted: account?.avatarMuted, active: !(bottomSections ? bottomSection || onHome : onHome) && !activeSectionHidden },
      ]} /> : null}
    </div>
  </AppBarPanelProvider></AppBarBellProvider></AppChromeProvider>;
}
