import { useDeferredValue, useEffect, useRef, useState } from "react";
import { RadioGroup } from "radix-ui";
import { useTranslation } from "react-i18next";
import { foldText } from "@/shared/lib/text";
import { cn } from "@/shared/lib/utils";
import { Button } from "./button";
import { DialogBody, DialogFooter, DialogHeader, DialogTitle } from "./dialog";
import { Emoji } from "./Emoji";
import { emojiGroups, loadEmojis, type EmojiEntry, type EmojiGroup, type EmojiGroupKey } from "./emojis/emojis";
import { SearchIcon } from "./icons";
import { Input } from "./input";
import { Skeleton } from "./skeleton";

/// Qué tan bien responde un emoji a la búsqueda, sin tildes ni mayúsculas: primero por nombre exacto/prefijo,
/// luego palabra del nombre, y al final palabras clave. `-1` no coincide.
function rank([, name, words]: EmojiEntry, needle: string): number {
  const label = foldText(name);
  if (`${label} `.startsWith(`${needle} `)) return 0;
  if (label.startsWith(needle)) return 1;
  if (` ${label}`.includes(` ${needle}`)) return 2;
  return ` ${foldText(words)}`.includes(` ${needle}`) ? 3 : -1;
}

type Loaded = { readonly language: string; readonly attempt: number; readonly groups: readonly EmojiGroup[] | null };

/// Las columnas que entran sin partir las palabras de los nombres: tres en la compu, y tres o cuatro en el teléfono.
const iconGrid = "grid grid-cols-[repeat(auto-fill,minmax(5.25rem,1fr))] gap-1 p-0.5 md:grid-cols-[repeat(auto-fill,minmax(6rem,1fr))]";

/// «Elegir ícono» (IC1-C con los emojis de IW1-B, 2026-12-22): es una vista del diálogo que tiene el campo, nunca otro
/// diálogo encima. Excepción escrita al uso exclusivo de `Picker`: acá se eligen dibujos completos con sus nombres.
export function EmojiPickerView({ value, onChoose, onCancel }: {
  value: string;
  onChoose: (value: string) => void;
  onCancel: () => void;
}) {
  const { t, i18n } = useTranslation();
  const language = i18n.language.startsWith("en") ? "en" : "es";
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState<EmojiGroupKey | null>(null);
  const [marked, setMarked] = useState(value);
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let current = true;
    const finish = (groups: readonly EmojiGroup[] | null) => {
      if (current) setLoaded({ language, attempt, groups });
    };
    void loadEmojis(language).then(finish, () => finish(null));
    return () => { current = false; };
  }, [language, attempt]);

  const ready = loaded?.language === language && loaded.attempt === attempt ? loaded : null;
  const groups = ready?.groups ?? null;
  const typed = search.trim();
  const needle = foldText(useDeferredValue(typed));
  const group = picked ?? groups?.find((entry) => entry.emojis.some(([emoji]) => emoji === value))?.key ?? "objects";
  const shown = !groups ? [] : needle
    ? groups.flatMap((entry) => entry.emojis)
      .map((entry) => ({ entry, order: rank(entry, needle) }))
      .filter((found) => found.order >= 0)
      .sort((a, b) => a.order - b.order)
      .map((found) => found.entry)
    : groups.find((entry) => entry.key === group)?.emojis ?? [];

  useEffect(() => {
    if (groups) list.current?.querySelector("[data-state=checked]")?.scrollIntoView?.({ block: "nearest" });
  }, [groups]);

  return (
    <>
      <DialogHeader>
        <DialogTitle>{t("emojiPicker.title")}</DialogTitle>
      </DialogHeader>
      <DialogBody className="flex flex-col gap-3">
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute inset-y-0 left-2.5 my-auto size-4 text-[var(--t3)]" />
          <Input
            type="search"
            autoFocus
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="pl-9 max-md:pl-10"
            aria-label={t("emojiPicker.search")}
            placeholder={t("emojiPicker.search")}
          />
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-3 sm:flex-row">
          <div
            role="group"
            aria-label={t("emojiPicker.groups")}
            className="-mx-1 flex shrink-0 gap-1 overflow-x-auto px-1 pb-1 sm:mx-0 sm:w-44 sm:flex-col sm:overflow-visible sm:p-0"
          >
            {emojiGroups.map((key) => {
              const pressed = !typed && key === group;
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={pressed}
                  onClick={() => { setSearch(""); setPicked(key); }}
                  className={cn(
                    "shrink-0 rounded-[var(--radius-control)] px-2.5 py-1.5 max-md:min-h-11 text-left text-sm whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--foco)]",
                    pressed
                      ? "bg-[var(--marca)] font-semibold text-[var(--superficie)]"
                      : "text-[var(--t1)] hover:bg-[var(--s2)]",
                  )}
                >
                  {t(`emojiGroups.${key}`)}
                </button>
              );
            })}
          </div>
          <div ref={list} className="min-h-0 max-h-80 flex-1 overflow-y-auto sm:h-84">
            {!ready ? (
              <div role="status" aria-label={t("emojiPicker.loading")} className={iconGrid}>
                {Array.from({ length: 24 }, (_, index) => <Skeleton key={index} className="h-16" />)}
              </div>
            ) : !groups ? (
              <div className="flex flex-col items-start gap-2 p-2">
                <p role="status" className="text-sm text-[var(--t2)]">{t("emojiPicker.loadFailed")}</p>
                <Button type="button" variant="outline" size="sm" className="max-md:h-11" onClick={() => setAttempt((previous) => previous + 1)}>
                  {t("actions.retry")}
                </Button>
              </div>
            ) : shown.length > 0 ? (
              <RadioGroup.Root
                aria-label={t("emojiPicker.icons")}
                value={marked}
                loop
                onValueChange={setMarked}
                className={iconGrid}
              >
                {shown.map(([emoji, name]) => (
                  <RadioGroup.Item
                    key={emoji}
                    value={emoji}
                    onDoubleClick={() => onChoose(emoji)}
                    className="flex min-h-16 flex-col items-center justify-center gap-1 rounded-[var(--radius-control)] px-1 py-1.5 text-xs text-[var(--t1)] transition-colors hover:bg-[var(--s2)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--foco)] data-[state=checked]:bg-[var(--marca)] data-[state=checked]:font-semibold data-[state=checked]:text-[var(--superficie)]"
                  >
                    <Emoji emoji={emoji} className="size-7" />
                    <span className="text-center leading-tight wrap-anywhere first-letter:uppercase">{name}</span>
                  </RadioGroup.Item>
                ))}
              </RadioGroup.Root>
            ) : (
              <p role="status" className="px-2 py-10 text-center text-sm text-[var(--t2)]">
                {t("emojiPicker.noMatches", { search: typed })}
              </p>
            )}
          </div>
        </div>
      </DialogBody>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          {t("actions.cancel")}
        </Button>
        <Button type="button" onClick={() => onChoose(marked)}>
          {t("emojiPicker.choose")}
        </Button>
      </DialogFooter>
    </>
  );
}
