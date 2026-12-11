import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { validationConstraints } from "@/shared/api/generated/validation";
import { locationCoordinates, locationMapHref } from "@/shared/format/location";
import { useFormat } from "@/shared/format/useFormat";
import { useMountedRef } from "@/shared/hooks/useMountedRef";
import { Button } from "@/shared/ui/button";
import { FormField } from "@/shared/ui/FormField";
import { FormatLoading } from "@/shared/ui/format/EmptyValue";
import { IconButton } from "@/shared/ui/IconButton";
import { InfoTip } from "@/shared/ui/InfoTip";
import { CloseIcon, MapPinIcon } from "@/shared/ui/icons";
import { ReadOnlyField } from "@/shared/ui/ReadOnlyField";
import type { FormEntryLocation, FormEntryQuestion } from "../../api/types";

interface EntryLocationProps {
  readonly question: FormEntryQuestion;
  readonly value?: FormEntryLocation;
  readonly error?: string;
  readonly disabled?: boolean;
  readonly onChange: (value?: FormEntryLocation) => void;
}

export function EntryLocation({ question, value, error, disabled, onChange }: EntryLocationProps) {
  const { t } = useTranslation("forms");
  const [pending, setPending] = useState(false);
  const [issue, setIssue] = useState<"permission" | "unavailable">();
  const mounted = useMountedRef();
  const requestRef = useRef(0);
  const restoreFocus = useRef(false);
  const requestButton = useRef<HTMLButtonElement>(null);
  const geolocation = navigator.geolocation;
  const acceptLocation = useRef(onChange);

  useLayoutEffect(() => { acceptLocation.current = onChange; }, [onChange]);

  useLayoutEffect(() => {
    if (!restoreFocus.current) return;
    requestButton.current?.focus();
    restoreFocus.current = false;
  }, [value]);

  function requestLocation() {
    if (!geolocation || pending || disabled) return;
    const request = ++requestRef.current;
    setPending(true);
    setIssue(undefined);
    const stillCurrent = () => mounted.current && request === requestRef.current;
    geolocation.getCurrentPosition(({ coords }) => {
      if (!stillCurrent()) return;
      setPending(false);
      const point = { latitude: coords.latitude, longitude: coords.longitude };
      if (!locationCoordinates(point)) {
        setIssue("unavailable");
        return;
      }
      const { minimum, maximum } = validationConstraints.FormEntryLocation.accuracyMeters;
      const accuracyMeters = coords.accuracy >= minimum && coords.accuracy <= maximum ? coords.accuracy : undefined;
      if (!value && (document.activeElement === requestButton.current || document.activeElement === document.body)) restoreFocus.current = true;
      acceptLocation.current({ ...point, accuracyMeters });
    }, (failure) => {
      if (!stillCurrent()) return;
      setPending(false);
      setIssue(failure.code === failure.PERMISSION_DENIED ? "permission" : "unavailable");
    }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20_000 });
  }

  function removeLocation() {
    requestRef.current++;
    setPending(false);
    setIssue(undefined);
    restoreFocus.current = true;
    onChange(undefined);
  }

  const request = <Button ref={requestButton} type="button" variant={value ? "link" : "outline"} disabled={disabled}
    disabledReason={!geolocation ? t("forms:location.unsupported") : undefined} pending={pending}
    pendingLabel={t("forms:location.finding")} onClick={requestLocation} className={value ? "max-md:min-h-11" : "max-md:min-h-11 max-md:w-full"}>
    {!value && <MapPinIcon className="size-4" />}
    {t(value ? "forms:location.retry" : "forms:location.request")}
  </Button>;

  return <FormField label={question.label} required={question.required} help={question.help ?? undefined}
    error={issue ? t(`forms:location.${issue}`) : error}>
    <LocationControl>
      {value && <div className="flex w-full min-w-0 items-center gap-2 rounded-lg border border-[var(--borde)] px-2.5 py-1.5">
        <MapPinIcon aria-hidden="true" className="size-4 shrink-0 text-[var(--marca-tx)]" />
        <div className="min-w-0 flex-1"><LocationPoint point={value} label={question.label} warnApproximate /></div>
        <IconButton label={t("forms:location.remove")} disabled={disabled} className="text-[var(--peligro)]" onClick={removeLocation}>
          <CloseIcon className="size-4" />
        </IconButton>
      </div>}
      {value ? <div className="flex flex-wrap items-center gap-x-4 gap-y-2"><LocationLink point={value} />{request}</div> : request}
    </LocationControl>
  </FormField>;
}

function LocationControl({ id, children, "aria-invalid": invalid, "aria-describedby": describedBy }: {
  id?: string;
  children: ReactNode;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}) {
  return <div id={id} role="group" aria-labelledby={id ? `${id}-label` : undefined} aria-describedby={describedBy}
    aria-invalid={invalid} tabIndex={invalid ? -1 : undefined} className="flex flex-col items-start gap-2">{children}</div>;
}

export function ReadLocation({ point, label }: { point?: FormEntryLocation; label: string }) {
  return <ReadOnlyField label={label}>
    {point && <span className="flex min-w-0 items-start gap-2">
      <MapPinIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-[var(--marca-tx)]" />
      <span className="min-w-0 flex-1"><LocationPoint point={point} label={label} /><LocationLink point={point} /></span>
    </span>}
  </ReadOnlyField>;
}

function LocationPoint({ point, label, warnApproximate }: { point: FormEntryLocation; label: string; warnApproximate?: boolean }) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const approximate = warnApproximate && (point.accuracyMeters ?? 0) > 100;
  return <span className="flex flex-col gap-0.5">
    <span className="break-words tabular-nums">{locationCoordinates(point)}</span>
    {point.accuracyMeters !== undefined && <span className={approximate
      ? "flex items-center gap-1 text-xs font-medium tabular-nums text-[var(--alerta-tx)]"
      : "flex items-center gap-1 text-xs tabular-nums text-[var(--t3)]"}>
      {format.isLoading ? <FormatLoading /> : t("forms:location.accuracy", { meters: format.formatInteger(Math.round(point.accuracyMeters)) })}
      {approximate && <InfoTip title={label} text={t("forms:location.approximate")} />}
    </span>}
  </span>;
}

function LocationLink({ point }: { point: FormEntryLocation }) {
  const { t } = useTranslation("forms");
  const href = locationMapHref(point);
  return href && <a href={href} target="_blank" rel="noopener noreferrer"
    className="inline-flex items-center font-semibold text-[var(--marca-tx)] hover:underline max-md:min-h-11">{t("forms:location.map")}</a>;
}
