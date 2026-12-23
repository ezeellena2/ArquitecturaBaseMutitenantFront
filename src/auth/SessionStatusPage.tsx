import { CircleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { AuthLayout } from "@/layouts/AuthLayout";
import { useBrand } from "@/layouts/brandContext";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { initials } from "@/shared/lib/initials";
import { FixedActions } from "@/shared/ui/app/FixedActions";
import { Button } from "@/shared/ui/button";

export type SessionStatusPageProps =
  | { status: "starting" | "closing"; targetName?: never; loginPath?: never; onRetry?: never }
  | { status: "switching"; targetName: string; loginPath?: never; onRetry?: never }
  | { status: "error"; targetName?: never; loginPath?: string; onRetry?: () => void };

export function SessionStatusPage(props: SessionStatusPageProps) {
  const { t } = useTranslation("auth");
  const brand = useBrand();
  const phone = useMediaQuery("(max-width: 767px)");
  const isError = props.status === "error";
  const title = props.status === "switching"
    ? t("session.switching.title", { targetName: props.targetName })
    : t(`session.${props.status}.title`);
  const detail = props.status === "starting" || isError
    ? t(`session.${props.status}.detail`)
    : null;

  const backToLogin = t("session.error.backToLogin");

  // E04 y E09. Solo el portal principal presenta una marca seleccionable.
  // La transición no monta el marco privado ni reutiliza contenido de la sesión anterior.
  if (brand) return <AuthLayout access="consumer">
    <div role="status" className="flex min-w-0 flex-col gap-4">
      <span aria-hidden="true" className={isError
        ? "flex size-13 items-center justify-center rounded-2xl bg-[var(--peligro-t)] text-[var(--peligro)]"
        : "flex size-13 items-center justify-center rounded-2xl bg-[var(--marca-t)] text-[var(--marca-tx)]"}>
        {isError ? <CircleAlert className="size-6" /> :
          <span className="size-6 rounded-full border-[0.1875rem] border-current border-r-transparent motion-safe:animate-spin" />}
      </span>
      <div>
        <h1 className="font-bold">{title}</h1>
        {detail && <p className="mt-2 text-[var(--t2)]">{detail}</p>}
      </div>
      {isError && (props.onRetry ? <Button type="button" size="lg" onClick={props.onRetry}>{backToLogin}</Button>
        : <Button asChild size="lg"><Link to={props.loginPath ?? "/login"}>{backToLogin}</Link></Button>)}
    </div>
  </AuthLayout>;

  // Tablero M-Sesion: en el teléfono la pantalla es blanca y sin la marca arriba. Al entrar o salir, la marca grande y
  // un giro chico; al cambiar de lado, las iniciales con el giro alrededor; si falla, «Volver a ingresar» fijo abajo.
  if (phone) return <main className="flex min-h-dvh flex-col bg-[var(--superficie)] text-[var(--t1)]">
    <div role="status" className="flex flex-1 flex-col items-center justify-center gap-3 px-8 text-center">
      {isError ? <span aria-hidden="true" className="flex size-16 items-center justify-center rounded-full bg-[var(--peligro-t)] text-[var(--peligro)]">
        <CircleAlert className="size-7" strokeWidth={1.75} />
      </span> : props.status === "switching" ? <span aria-hidden="true" className="relative inline-flex size-21 items-center justify-center">
        <span className="inline-flex size-16.5 items-center justify-center rounded-full bg-[var(--marca-t)] text-[1.375rem] font-bold text-[var(--marca-tx)]">{initials(props.targetName)}</span>
        <span className="absolute inset-0 animate-spin rounded-full border-[0.1875rem] border-[var(--borde)] border-t-[var(--marca)] [animation-duration:1.1s]" />
      </span> : <>
        <span aria-hidden="true" className="mt-4.5 size-6.5 animate-spin rounded-full border-[0.1875rem] border-[var(--borde)] border-t-[var(--marca)] [animation-duration:0.9s]" />
      </>}
      <h1 className="mt-1.5 text-[1.375rem] font-bold leading-tight tracking-[-0.015em]">{title}</h1>
      {detail ? <p className="text-[0.9375rem] leading-normal text-[var(--t2)]">{detail}</p> : null}
    </div>
    {/* M-Sesion (.cb.cb-pri): el botón principal, con su degradé y su sombra. */}
    {isError ? <FixedActions>
      {props.onRetry ? <Button type="button" onClick={props.onRetry}>{backToLogin}</Button>
        : <Button asChild><Link to={props.loginPath ?? "/login"}>{backToLogin}</Link></Button>}
    </FixedActions> : null}
  </main>;

  return (
    <main className="relative min-h-dvh bg-[var(--fondo)] text-[var(--t1)]">
      <div role="status" className="flex min-h-dvh flex-col items-center justify-center gap-5 px-6 text-center">
        <span className="absolute left-6 top-6 flex items-center gap-2.5 text-[1.0625rem] font-bold md:left-12 md:top-8">
          {t("brand")}
        </span>
        {isError ? (
          <span className="flex size-13 items-center justify-center rounded-full bg-[var(--peligro-t)] text-[var(--peligro)]" aria-hidden="true">
            <CircleAlert className="size-5" strokeWidth={1.75} />
          </span>
        ) : (
          <span className="size-10 animate-spin rounded-full border-[0.1875rem] border-[var(--marca-t)] border-t-[var(--marca)]" aria-hidden="true" />
        )}
        {/* Tablero Sesion: el título y el texto con la altura normal de su letra. */}
        <div>
          <h1 className="text-xl leading-[normal] font-bold tracking-[-0.02em]">{title}</h1>
          {detail ? <p className="mt-1.5 text-sm leading-[normal] text-[var(--t2)]">{detail}</p> : null}
        </div>
        {/* Tablero Sesion (.b.b-pri.lg de 280): el botón principal de 44, con el degradé y la sombra. */}
        {isError ? (
          props.onRetry ? <Button type="button" size="lg" className="w-70 max-w-full" onClick={props.onRetry}>{backToLogin}</Button> : <Button asChild size="lg" className="w-70 max-w-full">
            <Link to={props.loginPath ?? "/login"}>{backToLogin}</Link>
          </Button>
        ) : null}
      </div>
    </main>
  );
}
