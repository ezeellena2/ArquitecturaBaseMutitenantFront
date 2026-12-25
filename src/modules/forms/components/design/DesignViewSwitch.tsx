import { Check } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import { AlertTriangleIcon } from "@/shared/ui/icons";
import type { FormDesignView } from "../../lib/formDesignViews";

/** Las partes de «Diseño» (lienzo V4B-Editor): botones que cambian lo que se ve, sobre el mismo borrador sin guardar. */
export function DesignViewSwitch({ value, views, withErrors, onChange }: {
  value: FormDesignView;
  views: readonly FormDesignView[];
  /** Las que tienen un campo para corregir: lo dicen aunque no estén a la vista. */
  withErrors: ReadonlySet<FormDesignView>;
  onChange: (view: FormDesignView) => void;
}) {
  const { t } = useTranslation("forms");
  return <div role="group" aria-label={t("formEditor.views.label")} className="flex flex-wrap gap-2">
    {views.map((view) => {
      const pressed = view === value;
      return <button key={view} type="button" aria-pressed={pressed} onClick={() => onChange(view)}
        className={cn("inline-flex min-h-9 items-center gap-1.5 rounded-[0.625rem] border px-3 text-[0.8125rem] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--foco)] max-md:min-h-11",
          pressed ? "border-[var(--marca)] bg-[var(--marca-t)] text-[var(--marca-tx)]" : "border-[var(--borde)] bg-[var(--superficie)] text-[var(--t1)] hover:bg-[var(--s2)]")}>
        {pressed ? <Check aria-hidden="true" className="size-3.5" /> : null}
        {t(`formEditor.views.${view}`)}
        {withErrors.has(view) ? <>
          <AlertTriangleIcon className="size-3.5 text-[var(--peligro)]" /><span className="sr-only">{t("formEditor.views.withErrors")}</span>
        </> : null}
      </button>;
    })}
  </div>;
}
