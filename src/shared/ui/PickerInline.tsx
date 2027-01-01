import { useId } from "react";
import type { PickerOption } from "./pickerRows";

/** Variante de selección simple para comparar todas las opciones a la vista, sin abrir otra hoja (B14). */
export function PickerInline({ label, options, value, onChange }: {
  label: string; options: readonly Pick<PickerOption, "value" | "label">[];
  value: string | null; onChange: (value: string) => void;
}) {
  const name = useId();
  return <fieldset className="grid min-w-0 gap-1.5">
    <legend className="sr-only">{label}</legend>
    {options.map(option => <label key={option.value}
      className="flex min-h-9 cursor-pointer items-center gap-3 rounded-lg border border-[var(--borde2)] px-3 py-2 text-[0.8125rem] wrap-anywhere focus-within:ring-2 focus-within:ring-[var(--marca)] max-md:min-h-11">
      <input type="radio" className="shrink-0 accent-[var(--marca)]" name={name} value={option.value}
        checked={value === option.value} onChange={() => onChange(option.value)} />
      {option.label}
    </label>)}
  </fieldset>;
}
