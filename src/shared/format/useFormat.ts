import { createContext, createElement, Fragment, useContext, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useEffectiveCulture } from "@/shared/i18n";
import type { ReferenceData } from "@/shared/referenceData/referenceData";
import { useReferenceData } from "@/shared/referenceData/useReferenceData";
import { useCurrentUser } from "@/auth/useCurrentUser";
import type { MeResponse } from "@/shared/api/types";
import { getDefaultCultureProfile } from "./cultureProfiles";
import { createFormatters } from "./formatters";
import { parseDate, parseDateTime, parseDecimal, parseDecimalText, parseMoney, parseMonth, parsePercent, parseTime } from "./parsers";
import { getPhoneParser, isPhoneParserLoaded, subscribePhoneParser } from "./phoneParser";
import type { MoneyValue } from "./formatters";

export type { DateRangeValue, MoneyValue } from "./formatters";

type Formatters = ReturnType<typeof createFormatters>;
type BoundParsers = {
  parseMonth: (input: string) => string | null;
  parseDecimal: (input: string) => number | null;
  /** El número como texto canónico con punto, con todos sus dígitos (C6 de la E12). */
  parseDecimalText: (input: string) => string | null;
  parseMoney: (input: string, currency?: string, precision?: "currency" | "technical-tariff") => MoneyValue | null;
  parsePercent: (input: string) => number | null;
  parseDate: (input: string) => string | null;
  parseDateTime: (input: string) => string | null;
  parseTime: (input: string) => string | null;
};

export type FormatState = Formatters & BoundParsers & (
  | { isLoading: true; culture: null; timeZone: null; currency: null; referenceData: null }
  | { isLoading: false; culture: string; timeZone: string; currency: string | null; referenceData: ReferenceData }
);

const emptyText = (): string => "";
const unavailableFormatters: Formatters = {
  formatMonth: emptyText,
  formatWeek: emptyText,
  getMonthOptions: () => [],
  getAdjacentMonthYear: () => null,
  getCurrentMonth: emptyText,
  getCurrentDate: emptyText,
  formatDate: emptyText,
  formatDateTime: emptyText,
  formatTime: emptyText,
  formatDateRange: emptyText,
  formatInteger: emptyText,
  formatDecimalText: emptyText,
  formatDecimal: emptyText,
  formatQuantity: emptyText,
  formatPercent: emptyText,
  formatMoney: emptyText,
  formatMoneyDecimalText: emptyText,
  formatTariff: emptyText,
  formatTariffAmount: emptyText,
  formatCompact: emptyText,
  formatFileSize: emptyText,
  formatDuration: emptyText,
  formatPhone: emptyText,
  formatTimeZone: emptyText,
  formatTimeZoneOffset: emptyText,
  formatCulture: emptyText,
  formatTaxId: emptyText,
  formatEmail: emptyText,
  formatEnum: emptyText,
  formatBoolean: emptyText,
  formatEmpty: emptyText,
  formatText: emptyText,
  formatList: emptyText,
};

const loadingState: FormatState = {
  isLoading: true,
  culture: null,
  timeZone: null,
  currency: null,
  referenceData: null,
  ...unavailableFormatters,
  parseMonth,
  parseDecimal: () => null,
  parseDecimalText: () => null,
  parseMoney: () => null,
  parsePercent: () => null,
  parseDate: () => null,
  parseDateTime: () => null,
  parseTime: () => null,
};

const FormatContext = createContext<FormatState | undefined>(undefined);

function effectivePreferences(data: ReferenceData, user: MeResponse | undefined, culture: string) {
  const defaultCulture = getDefaultCultureProfile(data);

  // Sin sesión rigen el catálogo y la cultura local; /api/me devuelve las preferencias efectivas.
  const country = data.countries.find(
    (item) => item.code === defaultCulture.countryCode && item.isEnabled,
  );
  const timeZone = user?.timeZoneId ?? country?.defaultTimeZoneId;
  const currency = user ? (user.currencyCode ?? null) : (country?.defaultCurrencyCode ?? null);
  if (!timeZone
    || !data.timeZones.some((item) => item.id === timeZone && (user || item.isEnabled))
    || (currency !== null && !data.currencies.some((item) => item.code === currency && (user || item.isEnabled)))) {
    throw new Error("El catálogo no tiene zona y moneda habilitadas para la cultura predeterminada.");
  }
  return { culture, timeZone, currency };
}

/**
 * La cultura es la efectiva (useEffectiveCulture), la misma de los textos; la zona y la moneda efectivas de /api/me
 * ganan sobre las del catálogo.
 */
export function FormatProvider({ children }: { children: ReactNode }) {
  const { data } = useReferenceData();
  const { data: user } = useCurrentUser();
  const culture = useEffectiveCulture();
  const preferences = useMemo(() => data && culture ? effectivePreferences(data, user, culture) : null,
    [data, user, culture]);
  const { t, ready } = useTranslation(["common", "format", "enums"], {
    lng: preferences?.culture,
    useSuspense: false,
  });
  const phoneReady = useSyncExternalStore(subscribePhoneParser, isPhoneParserLoaded, isPhoneParserLoaded);

  const value = useMemo<FormatState>(() => {
    if (!data || !preferences || !ready) return loadingState;
    const { culture, timeZone, currency } = preferences;
    const profile = data.cultures.find((item) => item.code === culture);
    if (!profile) throw new Error("Falta la cultura efectiva en el catálogo.");
    return {
      isLoading: false,
      culture,
      timeZone,
      currency,
      referenceData: data,
      ...createFormatters({
        referenceData: data,
        culture,
        timeZone,
        parsePhone: phoneReady ? getPhoneParser() ?? undefined : undefined,
        translate: (key, options) => t(key, options),
      }),
      parseDecimal: (input) => parseDecimal(input, profile),
      parseDecimalText: (input) => parseDecimalText(input, profile),
      parseMonth,
      parseMoney: (input, selectedCurrency = currency ?? "", precision) => parseMoney(input, selectedCurrency, profile, data, precision),
      parsePercent: (input) => parsePercent(input, profile),
      parseDate: (input) => parseDate(input, profile),
      parseDateTime: (input) => parseDateTime(input, profile, timeZone),
      parseTime: (input) => parseTime(input, profile),
    };
  }, [data, preferences, ready, phoneReady, t]);

  const loading = value.isLoading
    ? createElement("div", {
      role: "status",
      "aria-busy": true,
      "aria-label": ready ? t("states.loading") : undefined,
      "data-format-loading": true,
    })
    : null;
  return createElement(
    Fragment,
    null,
    loading,
    createElement(FormatContext.Provider, { value }, children),
  );
}

export function useFormat(): FormatState {
  const context = useContext(FormatContext);
  if (!context) throw new Error("useFormat requiere FormatProvider.");
  return context;
}

/** Minutos al Este de UTC; solo sirve para ordenar zonas, no se almacena. */
export function timeZoneOffsetMinutes(id: string, now: Date = new Date()): number {
  const offset = new Intl.DateTimeFormat("en", {
    timeZone: id,
    timeZoneName: "longOffset",
    hour: "2-digit",
  }).formatToParts(now).find((part) => part.type === "timeZoneName")?.value;
  if (offset === "GMT") return 0;
  const match = /^GMT([+-])(\d{2}):(\d{2})$/.exec(offset ?? "");
  if (!match) throw new Error(`No se pudo calcular el desfase de ${id}.`);
  const minutes = Number(match[2]) * 60 + Number(match[3]);
  return match[1] === "-" ? -minutes : minutes;
}
