import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Button } from "@/shared/ui/button";
import { Picker } from "@/shared/ui/Picker";
import { useFormat } from "@/shared/format/useFormat";

// V2D y A11. Una sola edición continua, con acceso directo a las secciones que existen para este operador.
export function SettingsNavigation({ modules, integrations }: { modules: { key: string; nameKey?: string }[]; integrations: boolean }) {
  const { t } = useTranslation("platformSettings");
  const { phone } = useAppChrome();
  const format = useFormat();
  const nav = useRef<HTMLElement>(null);
  const atEnd = useRef<HTMLElement | null>(null);
  const [current, setCurrent] = useState("registration");
  const options = [
    { value: "registration", label: t("navigation.registration") },
    { value: "contact", label: t("contactTitle") },
    { value: "mail", label: t("navigation.mail") },
    { value: "privacy", label: t("navigation.privacy") },
    { value: "outbox", label: t("navigation.outbox") },
    ...(integrations ? [{ value: "integrations", label: t("jira.section") }] : []),
    ...modules.map(({ key, nameKey }) => ({ value: key, label: nameKey ? t(nameKey) : t("navigation.module") })),
    { value: "limits", label: t("navigation.limits") },
  ];
  const index = Math.max(0, options.findIndex((item) => item.value === current));

  useLayoutEffect(() => {
    const bar = nav.current;
    const form = bar?.closest("form");
    if (!bar || !form) return;
    const main = bar.closest("main");
    if (!main) return;
    const update = () => {
      const sections = form.querySelectorAll<HTMLElement>("[data-settings-section]");
      if (main.scrollTop > 0 && main.scrollHeight - main.scrollTop - main.clientHeight <= 1) {
        // En una pantalla alta, varios destinos caben al final sin poder llegar al borde superior.
        const target = atEnd.current?.isConnected ? atEnd.current : sections[sections.length - 1];
        setCurrent(target?.dataset.settingsSection ?? "registration");
        return;
      }
      atEnd.current = null;
      const edge = bar.getBoundingClientRect().bottom + 18;
      const section = Array.from(sections)
        .findLast((item) => item.getBoundingClientRect().top <= edge);
      setCurrent(section?.dataset.settingsSection ?? "registration");
    };
    main.addEventListener("scroll", update);
    return () => main.removeEventListener("scroll", update);
  }, []);

  function visit(key: string) {
    const section = document.getElementById("settings-" + key);
    if (!section) return;
    atEnd.current = section;
    setCurrent(key);
    const bar = nav.current;
    const main = bar?.closest("main");
    if (bar && main) {
      const top = main.getBoundingClientRect().top + (parseFloat(getComputedStyle(bar).top) || 0) + bar.offsetHeight;
      main.scrollBy?.({ top: section.getBoundingClientRect().top - top - 10 });
    }
    if (phone) return;
    const target = section.querySelector<HTMLElement>("input:enabled, button[aria-haspopup]:enabled");
    (target ?? section).focus({ preventScroll: true });
  }

  return <nav aria-label={t("navigation.title")} ref={nav}
    className="sticky top-0 z-10 flex flex-wrap items-center gap-1 border-b border-[var(--borde)] bg-[var(--superficie)] py-1 md:gap-1.5 max-md:top-[calc(3.75rem+env(safe-area-inset-top))]">
    {phone ? <>
      <Button variant="icon" size="icon" type="button" aria-label={t("navigation.previous")} className="size-11 shrink-0"
        onClick={() => visit(options[(index + options.length - 1) % options.length].value)}><ChevronLeft /></Button>
      <div className="min-w-0 flex-1 text-center">
        <span className="text-xs text-[var(--t2)]">{t("navigation.position", { position: format.formatInteger(index + 1), total: format.formatInteger(options.length) })}</span>
        <Picker label={t("navigation.title")} options={options} value={options[index].value} onChange={visit} />
      </div>
      <Button variant="icon" size="icon" type="button" aria-label={t("navigation.next")} className="size-11 shrink-0"
        onClick={() => visit(options[(index + 1) % options.length].value)}><ChevronRight /></Button>
    </> : options.map(({ value, label }, i) =>
      <Button key={value} type="button" variant={null} aria-current={index === i ? "location" : undefined}
        className="h-9 rounded-[0.5rem] border border-transparent px-3 text-[0.875rem] font-medium text-[var(--t2)] hover:bg-[var(--s3)] hover:text-[var(--t1)] aria-[current=location]:border-[var(--marca)] aria-[current=location]:bg-[var(--marca-t)] aria-[current=location]:font-semibold aria-[current=location]:text-[var(--marca-tx)]"
        onClick={() => visit(value)}>{label}</Button>)}
  </nav>;
}
