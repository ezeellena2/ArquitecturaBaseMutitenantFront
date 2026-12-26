import { useTranslation } from "react-i18next";
import { Emoji } from "@/shared/ui/Emoji";
import { folderOptionLabel } from "../../api/folders";
import type { FormFolderBadge } from "../../api/types";

/**
 * Chips compactos de carpetas en listados (LC4, E26): hasta 3 etiquetas (`Padre / Subcarpeta` o `Carpeta`) y `+N` si tiene más.
 * Un nombre largo se ve entero y baja de renglón (174). En la fila compacta van debajo del nombre (`data-own-line`). El rótulo es
 * texto que solo oye el lector: los nombres describen la fila.
 */
export function FolderBadges({ folders, totalCount }: {
  readonly folders?: readonly FormFolderBadge[] | null;
  readonly totalCount?: number | null;
}) {
  const { t } = useTranslation("forms");
  const list = folders ?? [];
  if (list.length === 0) return null;
  const total = Math.max(list.length, totalCount ?? list.length);
  const extra = total - list.length;

  return (
    <span data-own-line className="inline-flex max-w-full flex-wrap items-center gap-1 [li_&]:basis-full">
      <span className="sr-only">{t("folders.badges.label")}</span>
      {list.map((folder) => (
        <span
          key={folder.id}
          className="inline-flex max-w-full items-center gap-1 rounded-md border border-[var(--borde)] bg-[var(--s2)] px-1.5 py-0.5 text-[0.75rem] leading-tight text-[var(--t2)]"
        >
          <Emoji emoji={folder.icon} className="size-3.5 shrink-0" />
          <span className="min-w-0 wrap-anywhere">{folderOptionLabel(folder)}</span>
        </span>
      ))}
      {extra > 0 ? (
        <span className="inline-flex items-center rounded-md bg-[var(--s3)] px-1.5 py-0.5 text-[0.75rem] font-medium text-[var(--t2)]">
          {t("folders.badges.more", { count: extra })}
        </span>
      ) : null}
    </span>
  );
}
