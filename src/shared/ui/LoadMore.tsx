import { useTranslation } from "react-i18next";
import { Button } from "./button";

interface LoadMoreProps {
  hasMore: boolean;
  isLoading?: boolean;
  label?: string;
  onLoadMore: () => void;
}

// Pie de las listas por cursor, y el paginado de las listas del teléfono: no hay conteo ni página numérica.
export function LoadMore({ hasMore, isLoading = false, label, onLoadMore }: LoadMoreProps) {
  const { t } = useTranslation();
  if (!hasMore) return null;

  return (
    // Tablero Auditoria-Org: en la compu, el botón normal, de 36 y letra de 14, al pie de la caja. Tablero
    // M-Auditoria-Org (.ap-mas): en el teléfono, un botón de 44 centrado, sin línea arriba.
    <div className="flex min-h-12 items-center justify-center px-4 py-2 max-md:pt-3.5 max-md:pb-5 md:border-t md:border-[var(--borde)]">
      <Button type="button" variant="outline" disabled={isLoading} onClick={onLoadMore}
        className="max-md:h-11 max-md:rounded-[0.75rem] max-md:px-5.5 max-md:text-[0.9375rem]">
        {isLoading ? t("states.loading") : label ?? t("pagination.loadMore")}
      </Button>
    </div>
  );
}
