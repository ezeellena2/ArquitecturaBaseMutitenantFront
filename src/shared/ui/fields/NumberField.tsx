import { useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { NumberAmbiguousError } from "@/shared/format/parsers";
import { useFormat } from "@/shared/format/useFormat";
import { InformativeTooltip } from "../InformativeTooltip";
import { Input } from "../input";

interface NumberFieldProps {
  value: number | null;
  onChange: (value: number | null) => void;
  onValidityChange?: (isValid: boolean) => void;
  /** El texto que no se pudo leer, para que vuelva con su aviso si el campo se desmonta (otra pestaña de la pantalla). */
  unread?: string;
  onUnreadChange?: (text: string | undefined) => void;
  digits?: number;
  id?: string;
  name?: string;
  disabled?: boolean;
  required?: boolean;
  placeholder?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
  /** Sin rótulo propio, como una celda de una tabla editable (los límites de uso de Configuración). */
  "aria-label"?: string;
  /** La unidad a la derecha de un campo angosto («días», «meses»): los plazos de Configuración (272). */
  unit?: string;
  /** Apagado por algo que no es obvio: el motivo en un tooltip y en la descripción («No tenés permiso para cambiar la
   *  configuración.», WA-Config-Base2). */
  disabledReason?: string;
}

/** Cantidad cultural; digits fija la escala si el contrato lo requiere. */
export function NumberField({ value, onChange, onValidityChange, unread, onUnreadChange, digits, id, name, disabled, required, placeholder,
  "aria-invalid": externalInvalid, "aria-describedby": externalDescription, "aria-label": label, unit, disabledReason }: NumberFieldProps) {
  const format = useFormat();
  const { t } = useTranslation();
  const messageId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<string | null>(unread ?? null);
  // 207: el número que se lee de dos maneras tiene su propio aviso.
  const [problem, setProblem] = useState(() => unread === undefined ? null : read(unread).problem);
  const invalid = problem !== null;
  const [touched, setTouched] = useState(unread !== undefined);
  const displayed = !format.isLoading && value !== null
    ? digits === undefined ? format.formatQuantity(value) : format.formatDecimal(value, digits) : "";
  const inputValue = draft ?? displayed;

  function read(input: string): { value: number | null; problem: "invalidNumber" | "numberAmbiguous" | null } {
    try {
      return { value: format.parseDecimal(input), problem: null };
    } catch (error) {
      return { value: null, problem: error instanceof NumberAmbiguousError ? "numberAmbiguous" : "invalidNumber" };
    }
  }

  function change(input: string) {
    const next = read(input);
    setDraft(input);
    inputRef.current?.setCustomValidity(next.problem ? t(`fields.${next.problem}`) : "");
    setProblem(next.problem);
    onValidityChange?.(next.problem === null);
    onUnreadChange?.(next.problem ? input : undefined);
    onChange(next.value);
  }

  const showError = invalid && touched;
  // Un solo dueño por error (como MonthField): si el campo de afuera ya lo marca y lo dice, el aviso propio se calla.
  const showMessage = showError && !(externalInvalid && externalDescription);
  const off = disabled === true && disabledReason !== undefined;
  const reasonId = `${messageId}-reason`;
  const description = [externalDescription, showMessage ? messageId : undefined, off ? reasonId : undefined].filter(Boolean).join(" ") || undefined;
  const input = <Input ref={inputRef} id={id} name={name} type="text" inputMode="decimal" value={inputValue} className={unit ? "w-27.5 flex-none" : undefined}
    onBlur={() => { if (invalid) setTouched(true); else setDraft(null); }}
    onChange={(event) => change(event.target.value)} disabled={disabled || format.isLoading}
    required={required} placeholder={placeholder} aria-busy={format.isLoading}
    aria-invalid={externalInvalid || showError} aria-describedby={description} aria-label={label} />;
  const control = off ? <InformativeTooltip text={disabledReason}>
    <span data-slot="disabled-reason" className="inline-flex cursor-not-allowed">{input}</span>
  </InformativeTooltip> : input;
  return <>
    {/* Tableros Config-Plat-Base2 y WA-Config-Base2 (.b2-num): el campo de 110 y la unidad a 8, en gris. */}
    {unit ? <span className="flex items-center gap-2">{control}<span className="text-[0.875rem] text-[var(--t2)]">{unit}</span></span> : control}
    {off ? <span id={reasonId} hidden>{disabledReason}</span> : null}
    {showMessage && <p id={messageId} role="alert" className="text-[0.8125rem] text-[var(--peligro)]">{t(`fields.${problem}`)}</p>}
  </>;
}
