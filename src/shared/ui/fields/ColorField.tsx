/** El selector y el código editan el mismo color. El texto incompleto nunca pasa a la paleta ni se envía. */
import { Undo2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { readColorCode } from "@/shared/format/colorCode";
import { ParsedTextField, type ParsedTextFieldProps, type TextReading } from "./ParsedTextField";

const colorReading: TextReading = {
  display: (_, value) => value,
  parse: (_, input) => {
    const color = readColorCode(input);
    if (!color) throw new RangeError();
    return color;
  },
  invalidKey: "brand:invalid",
  invariant: true,
};

interface ColorFieldProps extends ParsedTextFieldProps {
  label: string;
  fallback: string;
  automatic: boolean;
  readOnly: boolean;
}

export function ColorField({ label, fallback, value, automatic, readOnly, onChange, onValidityChange, disabled, id, ...props }: ColorFieldProps) {
  const { t } = useTranslation("brand");
  const [revision, setRevision] = useState(0);
  const [valid, setValid] = useState(true);
  const validity = (next: boolean) => {
    setValid(next);
    onValidityChange?.(next);
  };
  function replace(next: string | null) {
    setRevision((previous) => previous + 1);
    validity(true);
    onChange(next);
  }
  return <div className="relative">
    <input type="color" id={id} disabled={disabled || readOnly} aria-label={label} aria-describedby={props["aria-describedby"]}
      value={(value ?? fallback).toLowerCase()} onChange={(event) => replace(event.target.value.toUpperCase())}
      className="absolute top-px left-px z-1 h-8.5 w-8.5 cursor-pointer rounded-[0.5rem] border-r border-[var(--borde)] p-0 focus-visible:outline-2 focus-visible:outline-[var(--foco)] max-md:size-11.5 max-md:rounded-[0.75rem] [&::-webkit-color-swatch]:border-0 [&::-webkit-color-swatch-wrapper]:p-0" />
    <ParsedTextField key={revision} {...props} reading={colorReading} inputMode="text" aria-label={t("code", { label })}
      disabled={disabled || readOnly} value={value ?? (automatic ? null : fallback)}
      placeholder={automatic ? t("automatic") : undefined}
      className="pr-7 pl-10 tabular-nums max-md:pr-11 max-md:pl-13"
      onValidityChange={validity} onChange={(next) => { if (next) onChange(next); }} />
    {!readOnly && (value || !valid) ? <button type="button" disabled={disabled}
      className="absolute top-0 right-0 grid h-9 w-7 place-items-center rounded-[0.5rem] text-[var(--t2)] focus-visible:outline-2 focus-visible:outline-[var(--foco)] max-md:h-12 max-md:w-11"
      aria-label={t(automatic ? "reset" : "defaultColor", { label })} onClick={() => replace(null)}>
      <Undo2 aria-hidden="true" className="size-3.5" />
    </button> : null}
  </div>;
}
