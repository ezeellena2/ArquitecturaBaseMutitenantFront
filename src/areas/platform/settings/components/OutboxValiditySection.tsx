import { Clock3 } from "lucide-react";
import { type Control, type FieldErrors, useController, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import { FormError } from "@/shared/ui/FormError";
import { FormField } from "@/shared/ui/FormField";
import { NumberField } from "@/shared/ui/fields/NumberField";
import { Section, SectionFields } from "@/shared/ui/Section";
import { defaultOutboxValidity, outboxValidityBounds, outboxValidityFields, type OutboxValidityField } from "../lib/outboxValidity";
import type { SettingsForm } from "../pages/PlatformSettingsPage";

type ValidityFieldProps = {
  name: OutboxValidityField;
  disabled: boolean;
  disabledReason?: string;
  error?: string;
};

type OutboxValiditySectionProps = {
  control: Control<SettingsForm>;
  canManage: boolean;
  serverSupportsOutbox: boolean;
  errors?: FieldErrors<SettingsForm>["outboxValidity"];
  onChange: (field: OutboxValidityField) => void;
};

/// «Vigencia máxima de la cola de salida» en Config-Plat-MCP y M-Config-Plat-MCP.
export function OutboxValiditySection({ control, canManage, serverSupportsOutbox, errors, onChange }: OutboxValiditySectionProps) {
  const { t } = useTranslation("platformSettings");
  // Una relectura no convierte los valores de arranque en la base editable del formulario.
  const hasSavedValues = useWatch({ control, name: "outboxValidity" }) !== null;
  const available = hasSavedValues && serverSupportsOutbox;
  const disabledReason = canManage && !available ? t("outboxValidity.unavailable") : undefined;
  return <Section headingIcon={<Clock3 className="size-4" />} title={t("outboxValidity.title")} help={t("outboxValidity.help")} phone="inset">
    {/* El tablero conserva la tarjeta a todo el ancho y agrupa los campos en dos columnas angostas a la izquierda. */}
    <SectionFields className="grid gap-3.5 [&_input]:w-30 lg:max-w-159 lg:grid-cols-2 lg:gap-x-4.5 lg:pointer-fine:[&_input]:w-36.5">
      {outboxValidityFields.map((name) => {
        const props = { name, disabled: !canManage || !available, disabledReason, error: errors?.[name]?.message };
        return hasSavedValues
          ? <ControlledValidityField key={name} {...props} control={control} onChange={() => onChange(name)} />
          : <ValidityField key={name} {...props} value={defaultOutboxValidity[name]} onChange={() => {}} />;
      })}
      {errors?.message ? <div className="lg:col-span-2"><FormError message={errors.message} /></div> : null}
    </SectionFields>
  </Section>;
}

function ControlledValidityField({ control, onChange, ...props }: ValidityFieldProps & { control: Control<SettingsForm>; onChange: () => void }) {
  const { field } = useController({ control, name: `outboxValidity.${props.name}` });
  return <ValidityField {...props} value={field.value} onChange={(value) => { onChange(); field.onChange(value); }} />;
}

function ValidityField({ name, value, disabled, disabledReason, error, onChange }: ValidityFieldProps & { value: number | null; onChange: (value: number | null) => void }) {
  const { t } = useTranslation("platformSettings");
  const format = useFormat();
  const { minimum, maximum } = outboxValidityBounds[name];
  const unit = name === "botAutoReplyMinutes" ? "units.minutes" : "units.hours";

  return <FormField label={t(`outboxValidity.fields.${name}`)} help={t(`outboxValidity.fieldHelp.${name}`, {
    min: format.formatInteger(minimum), max: format.formatInteger(maximum),
  })} error={error}>
    <NumberField name={`outboxValidity.${name}`} value={value} onChange={onChange} disabled={disabled}
      disabledReason={disabledReason} unit={t(unit, { count: value ?? 2 })} required={!disabled} />
  </FormField>;
}
