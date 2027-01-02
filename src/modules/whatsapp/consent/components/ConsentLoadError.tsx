/** No se pudo leer el permiso: el error común y «Reintentar», adentro de la caja. */
import { useTranslation } from "react-i18next";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { Banner } from "@/shared/ui/Banner";
import { Button } from "@/shared/ui/button";

export function ConsentLoadError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const { t } = useTranslation(["common", "errors"]);
  return <Banner tone="danger" action={<Button type="button" variant="link" onClick={onRetry}>{t("common:actions.retry")}</Button>}>{apiErrorMessage(error, t)}</Banner>;
}
