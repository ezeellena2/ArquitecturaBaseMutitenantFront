import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { Button } from "@/shared/ui/button";
import { FormError } from "@/shared/ui/FormError";

/** Lo que se usa de la lectura del directorio: su estado y cómo volver a pedirla. */
interface DirectoryRead {
  readonly isPending: boolean;
  readonly isError: boolean;
  readonly isFetching: boolean;
  readonly error: unknown;
  readonly refetch: () => Promise<unknown>;
}

/**
 * Mientras llega el directorio, «Cargando…»; si falla, el texto común del error y «Reintentar», que pide la misma
 * consulta. Igual en la portada y en el directorio; con las empresas, lo de cada pantalla (`children`): su vacío, sus
 * tarjetas y su salida.
 */
export function DirectoryLoadState({ directory, children }: { directory: DirectoryRead; children: ReactNode }) {
  const { t } = useTranslation("site");
  if (directory.isPending) return <p role="status" className="py-12 text-center text-[var(--t2)]">{t("common:states.loading")}</p>;
  if (directory.isError) return <div className="flex flex-col items-center gap-3 px-6 py-12">
    <FormError message={apiErrorMessage(directory.error, t)} />
    <Button variant="outline" className="max-md:h-11" onClick={() => { void directory.refetch(); }} disabled={directory.isFetching}>{t("common:actions.retry")}</Button>
  </div>;
  return children;
}
