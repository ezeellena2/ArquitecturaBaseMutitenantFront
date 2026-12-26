import { useTranslation } from "react-i18next";
import { Button } from "./button";
import { Emoji } from "./Emoji";

/// El emoji de una carpeta (IW1-B / E26): muestra el actual y «Cambiar ícono». El selector (`EmojiPickerView`) reemplaza la
/// vista del diálogo donde está el campo, así nunca hay dos diálogos; al volver, `autoFocus` deja el foco en el botón.
export function EmojiField({ id, value, onOpenPicker, disabled = false, autoFocus = false, "aria-describedby": describedBy }: {
  id?: string;
  value: string;
  onOpenPicker: () => void;
  disabled?: boolean;
  autoFocus?: boolean;
  "aria-describedby"?: string;
}) {
  const { t } = useTranslation();

  return (
    <div className="flex items-center gap-3">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-[var(--radius-control)] border border-[var(--borde)] bg-[var(--s2)]">
        <Emoji emoji={value} className="size-7" />
      </span>
      <Button
        id={id}
        type="button"
        variant="outline"
        disabled={disabled}
        autoFocus={autoFocus}
        aria-label={t("emojiPicker.changeNamed", { emoji: value })}
        aria-describedby={describedBy}
        className="max-md:h-11"
        onClick={onOpenPicker}
      >
        {t("emojiPicker.change")}
      </Button>
    </div>
  );
}
