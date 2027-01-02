import type { QueryKey } from "@tanstack/react-query";
import type { TFunction } from "i18next";
import type { ComponentType, ReactNode } from "react";
import type { ApiSchemas, MeResponse, NotificationItem, PendingItem, PlatformFeatureResponse, PlatformTenantDetailResponse } from "@/shared/api/types";
import type { AssistantActionAdapter } from "@/shared/assistant-actions";
import type { RowAction } from "@/shared/ui/RowActions";
import type { IconComponent } from "@/shared/ui/icons";
import type { Access } from "@/tenancy/access";

/** Los textos de un namespace en un idioma, y quien los trae al pedirlos (KAN-91). */
export type ModuleTexts = Readonly<Record<string, unknown>>;
export type ModuleTextsLoader = () => Promise<ModuleTexts>;
export type ModuleAccess = "allowed" | "forbidden" | "unavailable";
export type ModuleGuard = (me: MeResponse) => ModuleAccess;
export interface ModuleContentProps {
  me: MeResponse;
  welcome?: ReactNode;
  banner?: ReactNode;
  /** Devuelve al núcleo si el módulo dejó de estar disponible durante la sesión. */
  onUnavailable?: () => void;
  children?: ReactNode;
}

export interface ModuleAssistantProposalProps {
  readonly proposal: ApiSchemas["AssistantMessageProposalResponse"];
}
/**
 * Un contador del menú (los chats sin tomar): el módulo lo lee y le pasa la cantidad a quien lo dibuja. Sin nada que
 * contar (cero, cargando o sin permiso) no llama a `children`.
 */
export type ModuleBadge = ComponentType<{ children: (count: number) => ReactNode }>;

/** El panel propio de un módulo de uso diario, al lado del menú lateral («Criterio · Menús»: WhatsApp, Formularios). */
export interface ModuleNavigationPanel {
  labelKey: string;
  icon: IconComponent;
  /** El contador del ítem del menú que abre el panel. */
  Badge?: ModuleBadge;
}

export interface ModuleRouteNavigation {
  labelKey: string;
  icon: IconComponent;
  /**
   * - `phone`: sólo una sección de la barra del teléfono (el Asistente; en la compu vive en el Inicio).
   * - `menu`: una opción del menú lateral, después de las del núcleo, y una sección de la barra del teléfono, después
   *   de las del núcleo («Mensajes» del perfil personal; «WhatsApp», que en Plataforma va directo a Consultas).
   * - `panel`: una opción del panel propio del módulo (`panel`). En el teléfono, una sección de la barra si `phone`;
   *   si no, una fila del grupo del módulo en Más, junto con su Administración (Chats y Contactos van en la barra;
   *   Difusiones, en Más › WhatsApp).
   * - `footer`: al pie, encima de Administración, y en Más. `management`: dentro de Gestión.
   * - `administration`: una opción de Administración, en el grupo `section` si lo tiene.
   */
  placement: "phone" | "menu" | "panel" | "administration" | "footer" | "management";
  section?: { labelKey: string; icon: IconComponent };
  panel?: ModuleNavigationPanel;
  /** Grupo dentro del panel propio del módulo (275): una línea sin título separa dos grupos consecutivos visibles. */
  panelGroup?: string;
  /** El grupo con título de Administración, y el rótulo corto adentro («Soporte» en «Configuración»). */
  panelHeading?: string;
  panelLabelKey?: string;
  phone?: boolean;
  /** El rótulo de la barra del teléfono si el tablero la nombra distinto («Consultas» para «WhatsApp»). */
  phoneLabelKey?: string;
  /** El ícono de 24 de la barra del teléfono, si no es el del menú. */
  phoneIcon?: IconComponent;
  /** El contador de la opción (Chats y Consultas: los chats sin tomar). */
  Badge?: ModuleBadge;
}

export interface ModuleRoute {
  path: string;
  access: Access;
  guard: ModuleGuard;
  /** React.lazy se monta sólo después de resolver la guarda. Nunca route.lazy. */
  Page: ComponentType<ModuleContentProps>;
  navigation?: ModuleRouteNavigation;
}

/** Una acción que el módulo suma a la banda de una pantalla del núcleo («Cargar teléfonos» en Usuarios). */
export interface ModulePageAction {
  labelKey: string;
  to: string;
  guard: ModuleGuard;
}

/**
 * Lo que la ficha de un usuario le da a la pestaña de un módulo. La pestaña es dueña de lo suyo: sus campos, su guardado,
 * aparte del acceso, y sus errores; en la compu, sus botones van adentro de ella y, en el teléfono, fijos abajo.
 */
export interface ModuleUserDetailTabProps {
  memberId: string;
  /** La ficha es la de quien está mirando. */
  self: boolean;
  /** Cambió si tiene cambios sin guardar: con cambios, salir de la ficha pregunta antes. */
  onDirtyChange: (dirty: boolean) => void;
}

/**
 * Una pestaña de un módulo en la ficha de un usuario (`FRM-Usuario-Datos`): con alguna, la ficha lleva «Acceso» y las de
 * los módulos; sin ninguna, queda como siempre, sin la barra. Su contenido se monta al abrirla y sigue montado, escondido,
 * al volver a «Acceso», para no perder lo escrito.
 */
export interface ModuleUserDetailTab {
  value: string;
  labelKey: string;
  guard: ModuleGuard;
  /** React.lazy: se carga al abrir la pestaña. */
  Content: ComponentType<ModuleUserDetailTabProps>;
  /**
   * Si la pestaña tiene algo para esa persona: se lee al abrir la ficha y, hasta saber que sí, la pestaña no aparece. Si no se
   * pudo leer, aparece y su contenido dice el error con «Reintentar». Una que ya se abrió queda, aunque se vacíe. Sin esto, va siempre.
   */
  availability?: (memberId: string) => { queryKey: QueryKey; queryFn: (context: { signal: AbortSignal }) => Promise<unknown>; select: (data: unknown) => boolean };
  /**
   * Las acciones del asistente que se confirman en la pestaña (`<id>@<versión>`): con `?proposal=<id>` de una de ellas, la
   * ficha abre la pestaña una vez, y la pestaña carga la propuesta con `useAssistantProposal`.
   */
  assistantActions?: readonly string[];
}

/** La tarjeta de un área del módulo en el Inicio de la organización (`HomeResponse.moduleCards`, «WhatsApp · 2 números»). */
export interface ModuleHomeCard {
  /** La clave de `HomeModuleCard.key` que manda el back. */
  key: string;
  titleKey: string;
  /** Texto con `{{count}}` y plurales: «2 números». */
  detailKey: string;
  /** El rótulo corto de los atajos del teléfono (M-Inicio-Org). */
  shortKey: string;
  icon: IconComponent;
  to: string;
}

/** Cómo se lee un tipo de «Para resolver» que aporta el módulo (`PendingGroup.kind`, «Números sin medio de pago»). */
export interface ModulePendingKind {
  kind: string;
  /** La tarjeta del Inicio de la que es el pendiente: su rótulo y su ícono acompañan el grupo. */
  card: string;
  groupKey: string;
  stateKey: string;
  actionKey: string;
  /** El listado filtrado de «Ver todos». */
  to: string;
  /** La fila: lo que dice y adónde lleva su acción. */
  describe: (item: PendingItem) => { title: string; detail?: string; to: string };
}

/**
 * El tono de un aviso de la campana (tableros Campana-*, `.cmp-ic`): lo que espera a alguien, con el reloj, o lo que
 * falló en segundo plano, con el círculo y el «!».
 */
export type NotificationTone = "waiting" | "failed";

/**
 * Cómo se lee un aviso de la campana que aporta el módulo (`NotificationItem.kind`, «WhatsApp rechazó la versión 4 de
 * Visita a cliente»). La campana busca primero en los del núcleo y después en los de los módulos instalados; un `kind`
 * que nadie describe no se muestra.
 */
export interface ModuleNotificationKind {
  kind: string;
  /** Para avisos que sólo siguen visibles mientras el módulo y el permiso están vigentes. */
  guard?: ModuleGuard;
  /** El texto y tono del aviso. Su dirección viene del back, igual que la fecha que se muestra. */
  describe: (item: NotificationItem, t: TFunction, formatDate: (value: string) => string) => { text: string; tone: NotificationTone };
}
/** Una pestaña del detalle de la organización, con la lectura y los permisos propios del módulo. */
export interface ModulePlatformOrganizationTab {
  value: string;
  labelKey: string;
  guard: ModuleGuard;
  Content: ComponentType<ModulePlatformOrganizationTabProps>;
}

export interface ModulePlatformOrganizationTabProps {
  me: MeResponse;
  organization: PlatformTenantDetailResponse;
  feature?: PlatformFeatureResponse;
}

/** Estado compartido entre una sección dinámica del menú lateral y su panel contiguo. */
export interface ModuleSidebarExtensionProps {
  readonly me: MeResponse;
  readonly collapsed: boolean;
  readonly activePanelId: string | null;
  /** Abre ese panel, o lo cierra si ya es el abierto. `trigger` es el control que recupera el foco al cerrarlo. */
  readonly onTogglePanel: (panelId: string, trigger: HTMLElement) => void;
}

export interface ModuleDynamicPanelProps {
  readonly me: MeResponse;
  readonly panelId: string;
  /** Lo cierra y le devuelve el foco al control que lo abrió. */
  readonly onClose: () => void;
  /** Va a una pantalla que no lleva este panel: queda el de esa pantalla y el foco no se mueve. */
  readonly onLeave: () => void;
}

export interface ModuleMoreSectionProps {
  readonly me: MeResponse;
}

/** Sección dinámica que un módulo suma al menú lateral (entre los módulos y Administración), su panel contiguo y su bloque en «Más». */
export interface ModuleSidebarExtension {
  readonly access: Access;
  readonly guard: ModuleGuard;
  /** React.lazy: se carga recién dentro del marco privado. */
  readonly SidebarSection: ComponentType<ModuleSidebarExtensionProps>;
  /** React.lazy: panel que se abre al lado del menú lateral, mutuamente excluyente con los otros paneles. */
  readonly Panel: ComponentType<ModuleDynamicPanelProps>;
  /** React.lazy: bloque equivalente en «Más» del teléfono. */
  readonly MoreSection?: ComponentType<ModuleMoreSectionProps>;
}

/** Panel lateral contextual que un módulo suma a la barra privada sin acoplar el núcleo ni cargar su código antes de abrirlo. */
export interface ModuleSidePanelProps {
  readonly me: MeResponse;
  readonly onClose: () => void;
  readonly onUnavailable: () => void;
}

export interface ModuleSidePanel {
  readonly guard: ModuleGuard;
  readonly matchesRoute: (access: Access, pathname: string, search: string) => boolean;
  readonly icon: IconComponent;
  readonly labelKey: string;
  readonly buttonLabelKey: string;
  /** React.lazy: se monta recién al abrir el panel. */
  readonly Content: ComponentType<ModuleSidePanelProps>;
}

/** La dirección real no sale del navegador. El módulo la cambia por la pantalla registrada antes de mostrarla o enviarla. */
export interface ModuleOrigin { readonly pathname: string; readonly search: string }

/** Datos que el marco le entrega a la acción de un error sin incluir formularios ni mensajes internos. */
export interface ModuleErrorProps {
  readonly traceId: string | undefined;
  readonly returnFocus: HTMLElement | null;
  readonly onClose: () => void;
  /**
   * `retain`: una tarea sigue en otra ruta y hay una sola superficie de edición. `keep`: la página conserva su borrador al
   * navegar, sin impedir reportes. `origin`: la última pantalla antes de entrar al módulo, solo en memoria.
   */
  readonly draft?: {
    page: boolean; covered?: boolean; retain: (value: boolean) => void; keep?: (value: boolean) => void; origin?: ModuleOrigin;
  };
}

export interface ModuleRegistration {
  serverError?: { guard: ModuleGuard; labelKey: string; Content: ComponentType<ModuleErrorProps>; draftPath?: string };
  id: string;
  /** Textos propios, también enums aportados al namespace compartido: por idioma y namespace, un cargador con `import()`
   *  que i18n llama al pedir ese namespace. Nunca un import estático ni un glob con `eager`: `registration.ts` entra en la
   *  carga pública por la composición, y sus JSON no (KAN-91, lo frena `src/test/public-entry.test.ts`). */
  resources?: Readonly<Record<string, Readonly<Record<string, ModuleTextsLoader>>>>;
  /** Datos exclusivos del arnés, cargados sólo por sus consumidores de prueba. */
  fixtures?: () => Promise<{ scenario: (board: string, state: string) => unknown }>;
  /** Códigos propios para la paridad del catálogo completo, sin ampliar las uniones del núcleo. */
  permissions?: {
    readonly organization: readonly string[];
    readonly platform: readonly string[];
  };
  routes: readonly ModuleRoute[];
  home?: { guard: ModuleGuard; Content: ComponentType<ModuleContentProps> };
  /** Las zonas que se muestran en Mi cuenta debajo de «Cómo entrás», en Personal o en Empresa según su guarda. */
  account?: readonly { guard: ModuleGuard; Content: ComponentType<ModuleContentProps> }[];
  /** El nombre del módulo en la ficha de una organización (Plataforma › Módulos), aunque no aporte acciones propias. */
  nameKey?: string;
  /** Ícono para identificar el módulo en el catálogo aun con su función apagada. */
  catalogIcon?: IconComponent;
  organizationUi?: { nameKey: string; guard: ModuleGuard; Content: ComponentType<ModuleOrganizationUiProps> };
  /** Acciones en la banda de pantallas del núcleo, por pantalla. */
  pageActions?: Partial<Record<"users" | "notifications", readonly ModulePageAction[]>>;
  /** Las pestañas que el módulo suma a la ficha de un usuario («Datos», E16), después de «Acceso». */
  userDetailTabs?: readonly ModuleUserDetailTab[];
  /** Lo que el módulo suma al Inicio de la organización: sus tarjetas y sus tipos de «Para resolver». */
  businessHome?: { readonly cards?: readonly ModuleHomeCard[]; readonly pending?: readonly ModulePendingKind[] };
  /** Cómo se leen los avisos que el módulo suma a la campana, en los tres accesos (base de la 12). */
  notifications?: readonly ModuleNotificationKind[];
  /** Lo que el módulo suma a Plataforma › Configuración (Config-Plat-Base2): sus plazos y sus reglas. */
  platformSettings?: readonly ModulePlatformSettingsPart[];
  /** Una zona de Configuración de la organización, visible por su propio permiso. */
  organizationSettings?: { guard: ModuleGuard; Content: ComponentType<ModuleContentProps> };
  platformOrganizationTabs?: readonly ModulePlatformOrganizationTab[];
  /** Los adaptadores de las acciones del asistente que se confirman en sus pantallas (ADR 0068): los lee `app/assistantActionComposition.ts`. */
  assistantActions?: readonly AssistantActionAdapter[];
  /** Tarjeta de propuesta de autoría y guarda de los adjuntos que la pueden originar. */
  assistantProposal?: { readonly canAuthor: (me: MeResponse) => boolean; readonly Content: ComponentType<ModuleAssistantProposalProps> };
  /** Sección dinámica en el menú lateral con su propio panel contiguo (carpetas de Formularios, E26). */
  sidebarExtension?: ModuleSidebarExtension;
  /** Panel contextual en la barra superior y barra móvil, montado bajo demanda al abrirlo (Base común de IA). */
  sidePanel?: ModuleSidePanel;
}

/**
 * Lo que una parte de Plataforma › Configuración le da a la página para guardarse con «Guardar cambios». Cada parte
 * tiene su propio formulario y su propia versión; su guardado no lleva motivo.
 */
export interface PlatformSettingsPartHandle {
  readonly isDirty: boolean;
  /** Valida lo que muestra; los errores quedan en sus campos. */
  validate(): Promise<boolean>;
  /** Guarda lo suyo: `false` si el back marcó uno de sus campos (400). Un 409 u otra falla la tira: la muestra la página. */
  save(): Promise<boolean>;
  discard(): void;
  /** «Ver lo nuevo»: relee y vuelve a lo guardado. */
  reload(): Promise<void>;
}

export interface PlatformSettingsPartProps {
  /** La parte se anota (y se borra con `null`) cada vez que cambia si tiene cambios sin guardar. */
  register(handle: PlatformSettingsPartHandle | null): void;
  /** Cambió un valor: la página saca su falla y lo que estaba por confirmar. */
  onChange(): void;
}

/**
 * Una parte de Plataforma › Configuración que aporta un módulo: un campo más de «Privacidad y retención» (`privacy`) o
 * una sección propia antes de «Límites de uso» (`section`).
 */
export interface ModulePlatformSettingsPart {
  placement: "privacy" | "section";
  guard: ModuleGuard;
  Part: ComponentType<PlatformSettingsPartProps>;
}

export interface ModuleOrganizationUi {
  description?: ReactNode;
  actions?: readonly RowAction[];
  dialog?: ReactNode;
}

/** El módulo tipa su propia respuesta. El núcleo sólo conserva la base opaca entre pestañas. */
export interface ModuleOrganizationUiProps {
  me: MeResponse;
  organization: PlatformTenantDetailResponse;
  feature: PlatformFeatureResponse;
  /** Revalida los recursos del núcleo justo antes de enviar o aceptar una respuesta. */
  isCurrent: () => boolean;
  ownWrite: unknown;
  onWrite: (write: unknown) => void;
  onConflict: () => void;
  dialogOpen: boolean;
  onOpenDialog: () => void;
  onCloseDialog: () => void;
  children: (ui: ModuleOrganizationUi) => ReactNode;
}
