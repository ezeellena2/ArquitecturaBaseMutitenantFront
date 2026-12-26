import * as React from "react"
import { cn } from "cn"
import { Dialog as DialogPrimitive } from "radix-ui"
import { useLegalHold } from "@/auth/legalHold"
import { useSessionHold } from "@/auth/sessionHold"
import { useRecentAuthentication } from "@/shared/api/recentAuthentication"
// El rótulo de cierre sale de la traducción, también para los lectores de pantalla.
import { useTranslation } from "react-i18next"

import { keepToastsAbove, trackDialog } from "@/shared/lib/toastClearance"
import { Button } from "@/shared/ui/button"
import { CloseIcon } from "@/shared/ui/icons"

// Mientras se pide «Confirmá que sos vos» (E9), volver a ingresar o aceptar términos nuevos, el diálogo de la acción queda
// oculto detrás, montado, con todo lo cargado y su pedido en curso; al terminar vuelve tal cual. Nunca hay un diálogo encima de otro.
const ConcealedContext = React.createContext(false)

/// El de la confirmación lleva `recentAuthentication`: es el único que se ve mientras se confirma. El de términos lleva
/// `legalAcceptance` y va antes que la confirmación; el de la sesión que se cerró lleva `sessionEnded` y va antes que cualquiera.
function Dialog({
  recentAuthentication = false,
  legalAcceptance = false,
  sessionEnded = false,
  open,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Root> & { recentAuthentication?: boolean; legalAcceptance?: boolean; sessionEnded?: boolean }) {
  const confirming = useRecentAuthentication() !== null
  const legalBlocked = useLegalHold() !== null
  const signedOut = useSessionHold() !== null
  const concealed = signedOut ? !sessionEnded : legalBlocked ? !legalAcceptance : confirming && !recentAuthentication
  // El que se abre con otro a la vista espera su turno: montado encima, aunque no se vea, le saca el foco y los toques.
  const [seen, setSeen] = React.useState(false)
  if (seen ? !open : open && !concealed) setSeen(!seen)
  return <ConcealedContext.Provider value={concealed}>
    <DialogPrimitive.Root data-slot="dialog" open={open && concealed && !seen ? false : open} {...props} />
  </ConcealedContext.Provider>
}

function DialogTrigger({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Trigger>) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />
}

function DialogPortal({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Portal>) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />
}

function DialogClose({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Close>) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />
}

function DialogOverlay({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Overlay>) {
  return (
    <DialogPrimitive.Overlay
      data-slot="dialog-overlay"
      className={cn(
        "fixed inset-0 z-50 bg-[var(--velo)] data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0",
        className
      )}
      {...props}
    />
  )
}

// Si la hoja del teléfono lleva ✕: el encabezado le guarda lugar y se centra con él.
const PhoneCloseContext = React.createContext(false)

function DialogContent({
  ref,
  className,
  children,
  showCloseButton = true,
  size = "default",
  onInteractOutside,
  onOpenAutoFocus,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> & {
  /** `"desktop"`: la ✕ solo en la compu, para un diálogo que en el teléfono es la hoja de una confirmación (Cuenta-Baja).
   *  `"phone"`: la ✕ solo en la hoja del teléfono, para un diálogo que en la compu va sin ella (M-Cuenta-Plat). */
  showCloseButton?: boolean | "desktop" | "phone"
  /** «Criterio · Diálogos», Los dos anchos: el chico de 420 (uno o dos campos, y confirmaciones) o el normal de 560.
   *  La única excepción es `preview`, de 640: la vista previa de la Página pública, con la tarjeta de la página pública
   *  tal cual sobre su fondo (tablero Pagina-Org, «Borrador: vista previa», v107). */
  size?: "sm" | "default" | "preview"
}) {
  const { t } = useTranslation()
  const concealed = React.useContext(ConcealedContext)
  const attach = React.useCallback((element: HTMLDivElement | null) => {
    const forget = trackDialog(element)
    const detach = typeof ref === "function" ? ref(element) : undefined
    if (typeof ref === "object" && ref) ref.current = element
    return () => {
      forget?.()
      if (typeof detach === "function") detach()
      else if (typeof ref === "function") ref(null)
      else if (ref) ref.current = null
    }
  }, [ref])
  // Radix pone el foco en lo primero que se alcanza con Tab; si es una (i) (211), su tooltip taparía el contenido. El foco
  // va a lo que sigue, y la (i) queda un Tab atrás.
  const skipInfoTip = (event: Event) => {
    onOpenAutoFocus?.(event)
    if (event.defaultPrevented || !(event.currentTarget instanceof HTMLElement)) return
    const tabbable = [...event.currentTarget.querySelectorAll<HTMLElement>("button, [href], input:not([type=hidden]), select, textarea, [tabindex]")]
      .filter((element) => element.tabIndex >= 0 && !element.matches(":disabled") && !element.closest("[hidden], [inert]"))
    if (tabbable[0]?.dataset.slot !== "info-tip") return
    event.preventDefault()
    tabbable.find((element) => element.dataset.slot !== "info-tip")?.focus()
  }

  return (
    <DialogPortal data-slot="dialog-portal">
      <DialogOverlay hidden={concealed || undefined} className={concealed ? "hidden" : undefined} />
      <DialogPrimitive.Content
        ref={attach}
        data-slot="dialog-content"
        data-concealed={concealed || undefined}
        hidden={concealed || undefined}
        className={cn(
          "fixed bottom-0 left-0 z-50 grid max-h-[calc(100dvh-1rem)] w-full grid-cols-1 gap-0 overflow-y-auto rounded-t-[1.25rem] border-0 bg-[var(--superficie)] p-0 text-[0.9375rem] outline-none md:text-[0.8125rem] data-[state=closed]:animate-out data-[state=closed]:slide-out-to-bottom data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom md:bottom-auto md:left-1/2 md:top-1/2 md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-[0.75rem] md:data-[state=closed]:fade-out-0 md:data-[state=open]:fade-in-0",
          // Al avanzar con Tab, dejá el foco por encima del pie fijo. En el teléfono pueden apilarse dos botones
          // (48 + 10 + 48, más 8 arriba y 16 abajo). El margen de desplazamiento no modifica el alto de la hoja.
          "has-[[data-slot=dialog-footer]]:scroll-pb-[calc(8.5rem+env(safe-area-inset-bottom))] md:has-[[data-slot=dialog-footer]]:scroll-pb-16",
          size === "sm" ? "md:max-w-105" : size === "preview" ? "md:max-w-160" : "md:max-w-140",
          // Lienzo v106 («Criterio · Decisiones»): en el teléfono toda hoja sube desde abajo con el alto de lo que lleva;
          // ninguna ocupa la pantalla completa.
          className,
          concealed && "hidden"
        )}
        {...props}
        onOpenAutoFocus={skipInfoTip}
        // Criterio-Dialogos: se cierra con ✕, Cancelar o Escape; un clic afuera no lo cierra. Un aviso va por encima del
        // diálogo: cerrarlo o tocar «Copiar código» no es tocar afuera.
        onInteractOutside={(event) => {
          const { target } = event.detail.originalEvent
          if (!(target instanceof Element && target.closest("[data-sonner-toaster]"))) onInteractOutside?.(event)
          event.preventDefault()
        }}
      >
        {/* Tablero M-Usuarios-Invitar (.ap-hoja): en el teléfono la hoja sube desde abajo con su manija. */}
        <span data-slot="dialog-handle" aria-hidden="true" className="mx-auto mt-2 mb-1 h-1.25 w-9 rounded-full bg-[var(--borde2)] md:hidden" />
        <PhoneCloseContext.Provider value={showCloseButton === true || showCloseButton === "phone"}>{children}</PhoneCloseContext.Provider>
        {/* Hojas del teléfono (.ap-hoja .hc .ap-ib): el ✕ de 44, con su cruz de 22, va centrado con el título: debajo de
            la manija (17) y de los 4 de arriba del encabezado, a 6 del borde. En la compu («Criterio · Diálogos», .ib), de
            32 y gris, a 8 del borde. Es la ✕ de los tableros, con trazo 2. */}
        {showCloseButton ? (
          <DialogPrimitive.Close
            data-slot="dialog-close"
            className={cn(
              "absolute top-5.25 right-1.5 flex size-11 items-center justify-center rounded-full text-[var(--t1)] md:top-2 md:right-2 md:size-8 md:rounded-[0.5rem] md:text-[var(--t2)] transition-colors hover:bg-[var(--s2)] focus-visible:outline-2 focus-visible:outline-[var(--foco)] disabled:pointer-events-none [&_svg]:pointer-events-none [&_svg]:shrink-0",
              showCloseButton === "desktop" && "max-md:hidden md:flex",
              showCloseButton === "phone" && "md:hidden"
            )}
          >
            <CloseIcon strokeWidth={2} className="size-5.5 md:size-4" />
            <span className="sr-only">{t("actions.close")}</span>
          </DialogPrimitive.Close>
        ) : null}
      </DialogPrimitive.Content>
    </DialogPortal>
  )
}

// En el teléfono (.ap-hoja .hc), con el ✕ el encabezado mide 52, con 4 arriba y abajo, y el título queda centrado con
// él; sin ✕ (la hoja de una confirmación, M-Configuracion-Quitar), mide lo del título, con 20 a la derecha.
function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  const phoneClose = React.useContext(PhoneCloseContext)
  return (
    <div
      data-slot="dialog-header"
      className={cn(
        "flex flex-col justify-center gap-1 px-5 py-1 text-left max-md:bg-transparent md:min-h-12 md:border-b md:border-[var(--borde-cab)] md:bg-[var(--cab)] md:py-2 md:pr-5",
        phoneClose ? "min-h-13 pr-14" : "pr-5",
        className
      )}
      {...props}
    />
  )
}

// Tablero «Criterio · Dialogos»: el cuerpo lleva 20 de margen y 14 entre campos. Lo que el título necesita aclarar
// (a quién le mandamos el código, qué se pierde) va acá adentro, nunca como bajada del encabezado.
function DialogBody({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-body"
      // El z-index de los campos (p. ej. CheckboxField) se limita al cuerpo al desplazarse debajo del pie fijo.
      className={cn("isolate flex flex-col gap-3.5 px-5 pt-2 pb-4 md:p-5", className)}
      {...props}
    />
  )
}

function DialogFooter({
  className,
  showCloseButton = false,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  showCloseButton?: boolean
}) {
  const { t } = useTranslation()

  // En el teléfono los botones van uno al lado del otro mientras entran enteros; si no (a 320, «Cancelar» y «Reactivar con
  // la versión 3»), cada uno va a lo ancho, en su orden, así la hoja nunca se desplaza de costado y el foco sigue lo que se ve.
  return (
    <div
      ref={keepToastsAbove}
      data-slot="dialog-footer"
      className={cn(
        "sticky bottom-0 flex flex-row gap-2.5 bg-[var(--superficie)] px-5 pt-2 pb-[calc(1rem+env(safe-area-inset-bottom))] max-md:flex-wrap max-md:border-0 max-md:[&_button]:h-12 max-md:[&_button]:flex-1 max-md:[&_button]:rounded-[0.75rem] max-md:[&_button]:text-[0.9375rem] md:justify-end md:border-t md:border-[var(--borde)] md:py-3 md:[&_button]:w-auto",
        className
      )}
      {...props}
    >
      {children}
      {showCloseButton ? (
        <DialogPrimitive.Close asChild>
          <Button variant="outline">{t("actions.close")}</Button>
        </DialogPrimitive.Close>
      ) : null}
    </div>
  )
}

// «Criterio · Diálogos» (.cab h3): 15 en semibold, con -0,01em y el renglón de 1,5; en las hojas del teléfono (.ap-hoja
// .hc h2), 18 en negrita con renglón de 1,3.
function DialogTitle({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn("font-semibold tracking-[-0.01em] text-[var(--t1)] max-md:text-[1.125rem] max-md:leading-[1.3] max-md:font-bold md:text-[0.9375rem] md:leading-normal", className)}
      {...props}
    />
  )
}

// Tableros Cuenta-Baja, Cuenta-Verificar y Avisos (.p-dlg .tx) y «Criterio · Diálogos» (.texto): lo que aclara el
// título va en el cuerpo, de 13,5 con interlineado 1,55; en el teléfono, el de las hojas (.ap-txt-l), de 14,5.
function DialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn("text-[0.84375rem] leading-[1.55] text-[var(--t2)] max-md:text-[0.90625rem] max-md:leading-normal", className)}
      {...props}
    />
  )
}

export {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
}
