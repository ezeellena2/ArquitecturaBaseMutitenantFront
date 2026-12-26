import { Fragment, useEffect, useId, useRef, useState, type ComponentType, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { keepToastsAbove } from "@/shared/lib/toastClearance";
import { cn } from "@/shared/lib/utils";
import { AppBar, AppIconButton } from "./app/AppBar";
import { useAppChrome } from "./app/AppChrome";
import { InformativeTooltip } from "./InformativeTooltip";
import { AppBarLeadingToolsProvider, AppBarToolsProvider } from "./app/AppBarTools";
import { Fab } from "./app/Fab";
import { InfoTip } from "./InfoTip";
import { FixedActions } from "./app/FixedActions";
import { Button, ButtonRing } from "./button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./dropdown-menu";
import { ChevronLeftIcon, MoreVerticalIcon } from "./icons";
import { ActionMenuItem, PhoneActionsSheet } from "./RowActions";
import { TabCount, Tabs, TabsContent, TabsList, TabsTrigger } from "./tabs";

export interface PageOverflowAction {
  label: string;
  /** «Criterio · Menús» (v136): en la compu, cada opción con su ícono de 16 a la izquierda, gris tenue; el de una de
   * peligro, en rojo. La hoja del teléfono no lleva íconos. */
  icon?: ComponentType<{ className?: string }>;
  /** Recibe el ⋮ de la banda: un diálogo que se abre desde acá le devuelve el foco al cerrar (la opción se va con el menú). */
  onSelect: (trigger: HTMLButtonElement | null) => void;
  destructive?: boolean;
  hidden?: boolean;
  /** Por qué no se puede usar ahora: la opción va apagada, con el motivo en un tooltip, como en RowActions (116 y 211). */
  disabledReason?: string;
}

/** Una opción del ⋮ como la pide la hoja del teléfono. */
function sheetAction(action: PageOverflowAction) {
  return { label: action.label, accessibleName: action.label, run: action.onSelect, disabledReason: action.disabledReason };
}

/** Un grupo de datos de una ficha: su pestaña y su contenido. */
export interface PageTab {
  value: string;
  label: string;
  /** La cantidad, en gris al lado del nombre. */
  count?: ReactNode;
  content: ReactNode;
  /** Las clases del contenido del grupo. */
  className?: string;
  /** Un grupo que quien mira no puede ver (por permiso). */
  hidden?: boolean;
  /** Conserva el grupo visible con el motivo por el que no se puede abrir. */
  disabledReason?: string;
  /** Su contenido sigue montado, escondido, mientras otra pestaña está abierta: conserva lo que se está editando en él. */
  keepMounted?: boolean;
}

/** Los grupos de datos de una ficha y el que está abierto. */
export interface PageTabs {
  /** El nombre de la barra de pestañas para el lector de pantalla. */
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  items: readonly PageTab[];
  /** Grilla móvil de dos columnas cuando el tablero dispone los grupos en filas. */
  phoneColumns?: 2;
}

interface PageProps {
  title: string;
  /** Junto al título, sin sumarse a su nombre: «Propuesta del asistente» (tableros *-Propuesta, .acc-tit). En el teléfono
   * va debajo del título, en lugar de `phoneSubtitle` (.sub.acc-prop). */
  titleAside?: ReactNode;
  /** La ayuda que sirve (116): una (i) junto al título, con su tooltip, que también se abre con un toque (211). */
  help?: string;
  /** La segunda línea. `null` es que no hay nada que decir, por ejemplo si falló la lectura: en el teléfono, una banda que
   * quedaría vacía no se dibuja. Mientras carga va `undefined` y la banda guarda su lugar. */
  summary?: ReactNode;
  backTo?: { to: string; label: string; state?: unknown };
  /** `actions` va en un pie fijo. Estable entre pestañas aunque una extensión gestione sus propios botones. */
  footerActions?: boolean;
  /** V7B. La banda mantiene título, navegación y controles. En móvil el título ya está en AppBar.
   * `actions` son las acciones propias de la banda («Vista oficial», «Publicar») en la compu y en el teléfono, mientras las
   * de la pantalla van en el pie con `footerActions`. `phoneAction` las reemplaza en el teléfono. */
  cover?: { leading: ReactNode; actions?: ReactNode; phoneAction?: ReactNode };
  status?: ReactNode;
  actions?: ReactNode;
  /** En el teléfono, un aviso pegado a la acción fija de abajo (M-Rol, el límite de uso). En la compu lo pone la pantalla. */
  actionsNotice?: ReactNode;
  /** Ir a algo que vive afuera («Ver página»): en la compu, la primera de las acciones; en el teléfono, texto en la barra. */
  barAction?: { label: string; href?: string; onClick?: () => void };
  /** El ⋮ de la banda. «Criterio · Menús» (v136): en la compu abre debajo del ⋮, con el ícono de cada opción; en el
   * teléfono, la hoja de RowActions desde abajo, con el nombre de la ficha o de la lista de título y sin íconos. */
  moreActions?: { label: string; items: readonly PageOverflowAction[]; /** Una opción que va directo a la red espera su
   * respuesta: el ⋮ cambia su dibujo por el aro, lo anuncia con `aria-busy` y no se abre (115). */ pending?: boolean };
  /** Un cartel de algo que sigue pasando (tablero «Criterio · Avisos»): debajo de la banda, arriba del contenido. */
  banner?: ReactNode;
  /** Los grupos de datos de una ficha («Criterio · Marco», Pestañas). Con dos o más, una pestaña por grupo: en la compu
   * abren el contenido, debajo de la banda (tablero Empresa); en el teléfono, en su banda blanca. Con uno solo, su
   * contenido va sin la barra de pestañas. El contenido de la ficha sale de los grupos y no de `children`. */
  tabs?: PageTabs;
  children?: ReactNode;
  bodyClassName?: string;
  /** En el teléfono, lo que dice debajo del título si no es el camino ni la organización (el correo de una persona). */
  phoneSubtitle?: ReactNode;
  /** En el teléfono, lo que va al lado del título en la barra y no debajo («VIS-000126 Versión 4», M-FRM-Respuesta). */
  phoneTitleAside?: ReactNode;
  /** En el teléfono, crear algo nuevo es un «+» flotante en lugar de la acción principal de la banda. */
  fab?: { label: string; onClick?: () => void; to?: string };
  /** En el teléfono: `padded` con margen de 20, `flush` para listas de borde a borde, `gray` para grupos de ajustes y
   * `chat` para un chat de borde a borde, del alto de la pantalla: lo que lleva se desplaza adentro (el hilo). */
  phoneBody?: "padded" | "flush" | "gray" | "chat";
}

const phoneBodyClasses = {
  // M-Configuracion y M-Rol (.ap-cuerpo): 4 arriba, 20 a los costados y 14 entre bloques.
  padded: "flex flex-1 flex-col gap-3.5 px-5 pt-1 pb-6 text-[0.9375rem]",
  flush: "flex flex-1 flex-col text-[0.9375rem]",
  gray: "flex flex-1 flex-col pb-6 text-[0.9375rem]",
  // M-Asistente-* (.ap-cuerpo): el alto que deja la barra, sin que lo estire lo que lleva; el hilo se desplaza adentro
  // (.as-tcuerpo) y la caja de escribir queda abajo (.as-tpie).
  chat: "flex min-h-0 flex-1 flex-col overflow-hidden text-[0.9375rem]",
} as const;

// Tableros M-* (.ap-txt): una acción en texto verde a la derecha de la barra.
const barTextClass = "inline-flex h-10 shrink-0 items-center px-2.5 text-[0.96875rem] font-semibold text-[var(--marca-tx)] hover:underline focus-visible:outline-2 focus-visible:outline-[var(--foco)]";

/// «Criterio · Marco» (.bnd .res y .banda-pag .res, > * + *::before): el «·» que separa los datos de la segunda línea de la
/// banda (el estado, «Cambios sin guardar» y el resumen), en el gris tenue y a 6 de cada lado. Dentro de un mismo dato
/// («CUIT 30-71234567-1 · Buenos Aires») va « · », como texto.
export function SublineSeparator(): ReactNode {
  const { phone } = useAppChrome();
  // En el teléfono (tableros M-*, la línea de abajo del título en la barra), « · » como texto, en el gris de esa línea.
  if (phone) return <span aria-hidden="true">{" · "}</span>;
  // Sobre la portada, ese gris no se ve: ahí va el blanco del texto, atenuado.
  return <span aria-hidden="true" data-slot="subline-separator" className="mx-1.5 shrink-0 text-[var(--t3)] in-data-[slot=page-cover]:text-current/60">{"·"}</span>;
}

// Los trazos quedan detrás del contenido y se atenúan hacia el texto de la izquierda.
const coverClass = "relative isolate flex min-h-22 items-center justify-between gap-3 px-4 py-3 text-[var(--superficie)] md:min-h-26 md:px-5";

/// Banda de ancho completo y cuerpo con su propio margen, sin el ícono de la sección (173). Las acciones adicionales se
/// pasan ya traducidas y van en el menú ⋮; la principal queda a la derecha.
export function Page({
  title,
  cover,
  footerActions,
  titleAside,
  help,
  summary,
  backTo,
  status,
  actions,
  actionsNotice,
  barAction,
  moreActions,
  banner,
  tabs,
  children,
  bodyClassName = "flex flex-col gap-3.5 p-4 text-[0.8125rem] lg:px-6 lg:py-4",
  phoneSubtitle,
  phoneTitleAside,
  fab,
  phoneBody = "padded",
}: PageProps): ReactNode {
  const chrome = useAppChrome();
  const helpId = useId();
  const info = help ? <InfoTip id={helpId} text={help} title={title} /> : null;
  const [tools, setTools] = useState<HTMLDivElement | null>(null);
  const [leadingTools, setLeadingTools] = useState<HTMLDivElement | null>(null);
  // Tablero M-Empresa («Administra solo la empresa»): una pantalla cuyo ‹ vuelve al Inicio es del Inicio, y la barra de
  // abajo lo marca a él y no a «Más».
  const { markHome } = chrome;
  const fromHome = chrome.phone && backTo !== undefined && backTo.to === chrome.homePath;
  useEffect(() => {
    if (!fromHome) return;
    markHome?.(true);
    return () => markHome?.(false);
  }, [fromHome, markHome]);
  const moreTrigger = useRef<HTMLButtonElement>(null);
  const [moreSheetOpen, setMoreSheetOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const morePending = moreActions?.pending === true;
  const moreSheetId = useId();
  const visibleMoreActions = moreActions?.items.filter((action) => !action.hidden) ?? [];
  const regularActions = visibleMoreActions.filter((action) => !action.destructive);
  // M-Filas-Base2 a 320: en un teléfono angosto la acción de texto de la barra («Importar») pasa al ⋮, para que el título
  // entre entero (174); el título baja la letra lo justo (AppBar).
  const { t } = useTranslation();
  const narrowPhone = useMediaQuery("(max-width: 359px)");
  const barInSheet = chrome.phone && narrowPhone && barAction !== undefined && barAction.href === undefined;
  const phoneRegular = [...(barInSheet && barAction ? [{ label: barAction.label, accessibleName: barAction.label, run: () => barAction.onClick?.() }] : []), ...regularActions.map(sheetAction)];
  const phoneMore = visibleMoreActions.length > 0 || barInSheet;
  const phoneMoreLabel = moreActions?.label ?? t("page.moreActions");
  const destructiveActions = visibleMoreActions.filter((action) => action.destructive);
  const moreMenuItems = <>
    {regularActions.map((action, index) => (
      <ActionMenuItem key={action.label} id={`${moreSheetId}-r${index}`} label={action.label} icon={action.icon}
        disabledReason={action.disabledReason} onSelect={() => action.onSelect(moreTrigger.current)} />
    ))}
    {regularActions.length > 0 && destructiveActions.length > 0 ? <DropdownMenuSeparator /> : null}
    {destructiveActions.map((action, index) => (
      <ActionMenuItem key={action.label} id={`${moreSheetId}-d${index}`} label={action.label} icon={action.icon}
        destructive disabledReason={action.disabledReason} onSelect={() => action.onSelect(moreTrigger.current)} />
    ))}
  </>;

  // «Criterio · Marco», Pestañas (decisión del usuario del 2026-10-05): una pestaña por grupo de datos cuando hay dos o
  // más; con uno solo (el Administrador de empresa ve solo «Miembros»), su contenido va sin la barra.
  const groups = tabs?.items.filter((group) => !group.hidden) ?? [];
  const tabbed = tabs && groups.length > 1 ? tabs : undefined;
  const openGroup = groups.some((group) => group.value === tabs?.value) ? tabs?.value : groups[0]?.value;
  const tabsId = useId();
  // Con dos columnas, a 320 cada pestaña mide unos 160 px: una larga («Historial de seguridad») baja de renglón, centrada.
  const tabList = tabbed ? <TabsList aria-label={tabbed.label} className={tabbed.phoneColumns === 2 ? "max-md:h-auto max-md:grid-flow-row max-md:auto-cols-auto max-md:grid-cols-2 max-md:[&>*]:px-2 max-md:[&>*]:text-center max-md:[&>*]:leading-tight max-md:[&>*]:whitespace-normal" : undefined}>
    {groups.map((group) => {
      const reasonId = `${tabsId}-${group.value}`;
      const trigger = <TabsTrigger value={group.value} aria-disabled={group.disabledReason ? true : undefined}
        aria-describedby={group.disabledReason ? reasonId : undefined} className={group.disabledReason ? "opacity-50" : undefined}>
        {group.label}{group.count === undefined ? null : <TabCount>{group.count}</TabCount>}
      </TabsTrigger>;
      return group.disabledReason ? <Fragment key={group.value}>
        <InformativeTooltip text={group.disabledReason}>{trigger}</InformativeTooltip><span id={reasonId} hidden>{group.disabledReason}</span>
      </Fragment> : <Fragment key={group.value}>{trigger}</Fragment>;
    })}
  </TabsList> : null;
  const content = tabbed
    ? groups.map((group) => <TabsContent key={group.value} value={group.value} className={group.className}
      {...(group.keepMounted ? { forceMount: true, hidden: group.value !== openGroup } : {})}>{group.content}</TabsContent>)
    : groups.length === 1 ? <div data-slot="page-group" className={groups[0].className}>{groups[0].content}</div> : children;
  const withTabs = (page: ReactNode) => tabbed
    ? <Tabs value={openGroup} onValueChange={(value) => { if (!groups.find((group) => group.value === value)?.disabledReason) tabbed.onValueChange(value); }}
      className="contents!">{page}</Tabs>
    : page;

  // Tableros M-* («Criterio · Marco»): en el teléfono la pantalla es de una app. Arriba, ‹ (si es una ficha o se
  // llega desde «Más») con el título y el camino; el ⋮ en la barra; crear es un «+» flotante y guardar va fijo abajo.
  if (chrome.phone) {
    const back = backTo ?? chrome.parent ?? undefined;
    const bandActions = cover?.phoneAction ? undefined : cover?.actions;
    const band = summary === null && !bandActions && !cover?.phoneAction ? undefined : cover;
    // La caja mide al menos el alto del marco y crece con lo que lleva: es hija flex del `main` que se desplaza y, si se
    // encogiera a su alto, la barra (`sticky`, que no sale de su caja) se iría con el scroll en una pantalla larga. Un
    // chat mide justo el alto del marco: el `main` no se desplaza, la barra queda arriba y la caja de escribir, abajo.
    return withTabs(<div className={cn("flex flex-col", phoneBody === "chat" ? "min-h-0 flex-1" : "min-h-full shrink-0",
      phoneBody === "gray" ? "bg-[var(--s2)]" : "bg-[var(--superficie)]")}>
      <AppBar title={title} titleHelp={info} titleAside={phoneTitleAside} back={back} subtitle={titleAside ?? phoneSubtitle ?? status ?? chrome.subtitle ?? undefined}
        leading={<div ref={setLeadingTools} className="flex items-center empty:hidden" />}
        actions={<>
          <div ref={setTools} className="flex items-center" />
          {barAction && !barInSheet ? barAction.href
            ? <a href={barAction.href} target="_blank" rel="noreferrer" className={barTextClass}>{barAction.label}</a>
            : <button type="button" onClick={barAction.onClick} className={barTextClass}>{barAction.label}</button> : null}
          {phoneMore ? <>
            {/* «Criterio · Menús» (v136; M-Cuenta-Plat, M-Usuario, M-Usuarios, M-WA-Contacto, M-WA-Conversacion…): el ⋮ de
                la barra de una ficha o de una lista abre la hoja de abajo, con su nombre de título; lo de peligro, al final. */}
            <AppIconButton ref={moreTrigger} label={phoneMoreLabel} aria-haspopup="dialog" aria-expanded={moreSheetOpen} aria-busy={morePending || undefined}
              onClick={() => { if (!morePending) setMoreSheetOpen(true); }}>{morePending ? <ButtonRing /> : <MoreVerticalIcon className="size-5" />}</AppIconButton>
            <PhoneActionsSheet open={moreSheetOpen} onOpenChange={setMoreSheetOpen} label={phoneMoreLabel} title={title} reasonId={moreSheetId}
              regular={phoneRegular} destructive={destructiveActions.map(sheetAction)}
              onSelect={(action) => { setMoreSheetOpen(false); action.run(moreTrigger.current); }} />
          </> : null}
        </>} />
      {tabList ? <div data-slot="page-tabs" className="border-b border-[var(--borde)] bg-[var(--superficie)]">{tabList}</div> : null}
      {/* M-Avisos (.ap-cuerpo): debajo de un cartel, el cuerpo con margen arranca a 14 y no a 4. Lo decide el cartel que se
          ve: el de useEditPage es siempre un fragmento, vacío si no hay nada que avisar. */}
      <div data-slot="page-banner" className="contents">{banner}</div>
      {band ? <div data-slot="page-cover" className={cn(coverClass, "mx-3 mt-3", bandActions && "flex-wrap")}>
        <div className={cn("min-w-0 text-[0.8125rem] wrap-anywhere", bandActions && "flex-[1_1_8rem]")}>{summary}</div>
        {bandActions ? <div className="flex max-w-full flex-wrap items-center gap-2">{bandActions}</div> : band.phoneAction}
      </div> : null}
      <AppBarLeadingToolsProvider value={leadingTools}><AppBarToolsProvider value={tools}><div className={cn(phoneBodyClasses[phoneBody], phoneBody === "padded" ? "[[data-slot=page-banner]:not(:empty)+&]:pt-3.5" : null,
        // Debajo de la banda, el contenido no arranca pegado a ella. El buscador compacto ya trae ese margen.
        band && (phoneBody === "padded" || phoneBody === "flush") && "pt-3 has-[>*>[role=search]:first-child]:pt-0",
        // El «+» flotante no tapa la última fila: se puede desplazar hasta dejarla arriba de él.
        fab && "pb-24")}>{content}</div></AppBarToolsProvider></AppBarLeadingToolsProvider>
      {fab ? <Fab label={fab.label} onClick={fab.onClick} to={fab.to} /> : actions ? <FixedActions notice={actionsNotice}>{actions}</FixedActions> : null}
    </div>);
  }

  const desktop = <>
      {/* «Criterio · Marco», La banda de la página (.bnd): el título crece con el contenido. */}
      <header data-slot={cover ? "page-cover" : undefined}
        className={cover ? cn(coverClass, "mx-4 mt-4 flex-wrap lg:mx-6 lg:mt-5 [&_h1]:text-2xl [&_h1]:text-[var(--superficie)] [&_[data-slot=page-subline]]:mt-1 [&_[data-slot=page-subline]]:text-[var(--superficie)]") : "flex min-h-[4.71rem] flex-wrap items-center justify-between gap-4 border-b border-[var(--borde)] bg-[var(--superficie)] px-4 py-3 lg:px-6"}>
        {/* La base de 12rem hace bajar los botones antes de que le quiten el lugar al título. Con la portada y el «‹», que
            ocupan 6, son 16: el ⋮ solo todavía entra al lado. */}
        <div className={cn("flex min-w-0 items-center gap-3", cover && backTo ? "flex-[1_1_16rem]" : "flex-[1_1_12rem]")}>
          {backTo ? (
            <Link
              to={backTo.to} state={backTo.state}
              aria-label={backTo.label}
              title={backTo.label}
              className={cn(cover && "bg-[var(--superficie)]", "inline-flex size-7 shrink-0 items-center justify-center rounded-[0.4375rem] border border-[var(--borde)] text-[var(--t2)] hover:bg-[var(--s2)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--foco)]")}
            >
              <ChevronLeftIcon strokeWidth={2} className="size-4" />
            </Link>
          ) : null}
          {cover ? <span aria-hidden="true" className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl border border-current/25 bg-current/10 font-semibold">{cover.leading}</span> : null}
          <div className="min-w-0">
            {info ? <span className="flex min-w-0 items-center gap-1.5">
              <h1 aria-describedby={helpId} className="min-w-0 wrap-break-word titulo-pagina text-[1.125rem] font-bold leading-tight tracking-[-0.03em] text-[var(--t1)]">{title}</h1>
              {info}
            </span> : titleAside
              // Tableros *-Propuesta (.acc-tit): el título y, a 12, lo que va al lado; si no entra, abajo.
              ? <span className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
                <h1 className="min-w-0 wrap-break-word titulo-pagina text-[1.125rem] font-bold leading-tight tracking-[-0.03em] text-[var(--t1)]">{title}</h1>
                {titleAside}
              </span>
              : <h1 className="wrap-break-word titulo-pagina text-[1.125rem] font-bold leading-tight tracking-[-0.03em] text-[var(--t1)]">{title}</h1>}
            {summary === null || summary === undefined ? (
              status ? <p data-slot="page-subline" className="mt-0.5 wrap-break-word text-[0.8125rem] text-[var(--t2)]">{status}</p> : null
            ) : (
              // Tableros Usuario y Rol: el estado va primero; después, el resumen.
              <p data-slot="page-subline" className="mt-0.5 flex min-w-0 items-center text-[0.8125rem] text-[var(--t2)]">
                {status ? <><span className="shrink-0">{status}</span><SublineSeparator /></> : null}
                <span className="min-w-0 wrap-break-word">{summary}</span>
              </p>
            )}
          </div>
        </div>
        {visibleMoreActions.length > 0 || (actions && !footerActions) || barAction || cover?.actions ? (
          // Los botones bajan de renglón cuando no entran a lo ancho: con el menú abierto, una ventana de 768 deja 392.
          <div className={cn("flex max-w-full flex-wrap items-center gap-2", !cover && "shrink-0")}>
            {visibleMoreActions.length > 0 && moreActions ? (
              <DropdownMenu open={moreMenuOpen && !morePending} onOpenChange={(open) => setMoreMenuOpen(open && !morePending)}>
                <DropdownMenuTrigger asChild>
                  <button
                    ref={moreTrigger}
                    type="button"
                    aria-label={moreActions.label}
                    title={moreActions.label}
                    aria-busy={morePending || undefined}
                    className="inline-flex size-8.5 items-center justify-center rounded-[0.5rem] border border-[var(--borde)] bg-[var(--superficie)] text-[var(--t2)] hover:bg-[var(--s2)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--foco)]"
                  >
                    {morePending ? <ButtonRing /> : <MoreVerticalIcon className="size-4" />}
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">{moreMenuItems}</DropdownMenuContent>
              </DropdownMenu>
            ) : null}
            {barAction ? barAction.href
              ? <Button type="button" variant="outline" asChild><a href={barAction.href} target="_blank" rel="noreferrer">{barAction.label}</a></Button>
              : <Button type="button" variant="outline" onClick={barAction.onClick}>{barAction.label}</Button> : null}
            {cover?.actions}
            {actions && !footerActions ? actions : null}
          </div>
        ) : null}
      </header>
      {/* Tableros Empresa, Organizacion y Cuenta-Plat: las pestañas abren el contenido, dentro de su margen, con la línea
          a lo ancho del contenido y 16 hasta lo de abajo. */}
      <div className={bodyClassName}>{banner}{tabList ? <div className="flex min-w-0 flex-col">
        <div data-slot="page-tabs" className="border-b border-[var(--borde)] px-1 [&>[role=tablist]]:-mb-px">{tabList}</div>
        <div className="pt-4">{content}</div>
      </div> : content}</div>
      {actions && footerActions ? <footer ref={keepToastsAbove} data-slot="page-actions" className="sticky bottom-0 z-10 mt-auto flex flex-wrap justify-end gap-2 border-t border-[var(--borde)] bg-[var(--superficie)] px-4 py-3 lg:px-6 print:hidden">
        {actions}
      </footer> : null}
    </>;
  return withTabs(footerActions ? <div className="flex min-h-full flex-col">{desktop}</div> : desktop);
}
