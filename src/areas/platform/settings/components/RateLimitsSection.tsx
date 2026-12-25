import { Gauge } from "lucide-react";
import { Fragment, useId } from "react";
import { useController, useWatch, type Control, type FieldErrors } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { NumberField } from "@/shared/ui/fields/NumberField";
import { Section, SectionFields } from "@/shared/ui/Section";
import { Picker } from "@/shared/ui/Picker";
import { rateLimitProfiles, type RateLimitProfile, type RateLimitUnit } from "../lib/rateLimits";
import type { SettingsForm } from "../pages/PlatformSettingsPage";

const units: readonly RateLimitUnit[] = ["s", "m", "h"];

/// «Límites de uso» (tableros Config-Plat y M-Config-Plat, Etapa 9): una sección más de Configuración, con el mismo
/// «Guardar cambios» y motivo. Los trece perfiles agrupados como el tablero, cada uno con pedidos y «cada» con su unidad;
/// en el teléfono, una fila «N cada M minutos» por perfil.
export function RateLimitsSection({ control, errors, onChange }: {
  control: Control<SettingsForm>; errors?: FieldErrors<SettingsForm>["rateLimits"]; onChange: (profile: RateLimitProfile) => void;
}) {
  const { t } = useTranslation("platformSettings");
  const { phone } = useAppChrome();
  // Tablero Config-Plat (.lim): la tabla en su recuadro, adentro del margen de la sección; en M-Config-Plat, las filas con
  // el margen de la tarjeta.
  return <Section headingIcon={<Gauge className="size-4" />} title={t("rateLimits.title")} phone="inset"><SectionFields>
    <div role="group" aria-label={t("rateLimits.title")} className={phone ? "@container flex flex-col gap-3" : "@container overflow-hidden rounded-[0.625rem] border border-[var(--borde)]"}>
      {phone ? null : <div aria-hidden="true" className="hidden @min-[38rem]:grid grid-cols-[minmax(0,1fr)_8.75rem_13.75rem] gap-4 border-b border-[var(--borde-cab)] bg-[var(--cab)] px-4 py-2.5 text-[0.75rem] font-semibold text-[var(--t2)]">
        <span>{t("rateLimits.columns.limit")}</span><span>{t("rateLimits.columns.requests")}</span><span>{t("rateLimits.columns.every")}</span>
      </div>}
      {rateLimitProfiles.map((profile, index) => <Fragment key={profile.key}>
        {"group" in profile ? <h3 className={phone ? "mt-1.5 text-[0.8125rem] font-semibold text-[var(--t2)]"
          : `px-4 pt-3 pb-1 text-[0.8125rem] font-semibold text-[var(--t2)] ${index === 0 ? "" : "mt-1.5 border-t border-[var(--borde)]"}`}>{t(`rateLimits.groups.${profile.group}`)}</h3> : null}
        <RateLimitRow control={control} profile={profile.key} errors={errors?.[profile.key]} onChange={() => onChange(profile.key)} />
      </Fragment>)}
    </div>
  </SectionFields></Section>;
}

function RateLimitRow({ control, profile, errors, onChange }: {
  control: Control<SettingsForm>; profile: RateLimitProfile; errors?: { permitLimit?: { message?: string }; amount?: { message?: string } };
  onChange: () => void;
}) {
  const { t } = useTranslation("platformSettings");
  const id = useId();
  const name = t(`rateLimits.profiles.${profile}`);
  const permits = useController({ control, name: `rateLimits.${profile}.permitLimit` });
  const amount = useController({ control, name: `rateLimits.${profile}.amount` });
  const unit = useController({ control, name: `rateLimits.${profile}.unit` });
  const count = useWatch({ control, name: `rateLimits.${profile}.amount` }) ?? 0;
  const permitError = errors?.permitLimit?.message; const windowError = errors?.amount?.message;
  const permitErrorId = `${id}-permit`; const windowErrorId = `${id}-window`;
  const permitsField = <NumberField name={permits.field.name} value={permits.field.value} aria-label={t("rateLimits.requestsOf", { name })}
    aria-invalid={Boolean(permitError)} aria-describedby={permitError ? permitErrorId : undefined} onChange={(value) => { onChange(); permits.field.onChange(value); }} />;
  const amountField = <NumberField name={amount.field.name} value={amount.field.value} aria-label={t("rateLimits.everyOf", { name })}
    aria-invalid={Boolean(windowError)} aria-describedby={windowError ? windowErrorId : undefined} onChange={(value) => { onChange(); amount.field.onChange(value); }} />;
  const unitField = <Picker className="px-2 max-md:px-2" label={t("rateLimits.unitOf", { name })} value={unit.field.value} aria-invalid={Boolean(windowError) || undefined}
    onChange={(value) => { if (value === unit.field.value) return; onChange(); unit.field.onChange(value); }}
    options={units.map((value) => ({ value, label: t(`rateLimits.units.${value}`, { count }) }))} />;
  const permitMessage = permitError ? <span id={permitErrorId} role="alert" className="text-[0.78125rem] text-[var(--peligro)] max-md:text-[0.8125rem]">{permitError}</span> : null;
  const windowMessage = windowError ? <span id={windowErrorId} role="alert" className="text-[0.78125rem] text-[var(--peligro)] max-md:text-[0.8125rem]">{windowError}</span> : null;

  // A 768 px, las dos barras laterales dejan menos ancho que en algunos teléfonos.
  // La misma pareja de campos pasa debajo del nombre si el contenedor no admite las tres columnas.
  return <div className="grid grid-cols-[auto_minmax(0,1fr)_7.5rem] items-center gap-2 md:px-3 md:py-2 @min-[20rem]:grid-cols-[minmax(0,1fr)_auto_4.5rem_7.5rem] @min-[38rem]:grid-cols-[minmax(0,1fr)_8.75rem_13.75rem] @min-[38rem]:items-start @min-[38rem]:gap-4 @min-[38rem]:px-4 [&_input]:px-2">
    <span className="col-span-full font-medium text-[var(--t1)] @min-[38rem]:col-auto @min-[38rem]:pt-2">{name}</span>
    <div className="col-span-full flex min-w-0 flex-col gap-1 @min-[20rem]:col-auto">{permitsField}{permitMessage}</div>
    <span className="text-[var(--t2)] @min-[38rem]:hidden">{t("rateLimits.every")}</span>
    <div className="contents @min-[38rem]:flex @min-[38rem]:flex-col @min-[38rem]:gap-1">
      <div className="contents @min-[38rem]:grid @min-[38rem]:grid-cols-[4.5rem_minmax(0,1fr)] @min-[38rem]:gap-2">{amountField}{unitField}</div>
      {windowError ? <div className="col-span-full">{windowMessage}</div> : null}
    </div>
  </div>;
}
