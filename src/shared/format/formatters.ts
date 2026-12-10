import { getPhoneParser, loadPhoneParser, type PhoneParser } from "./phoneParser";
import type { CultureReference, ReferenceData } from "@/shared/referenceData/referenceData";
import { addCivilDays } from "./civilDate";
import { getCultureProfile } from "./cultureProfiles";
import { shiftDecimal } from "./decimalScale";
import { parseMonth } from "./parsers";
import { now as serverNow } from "@/shared/time/serverClock";

type Translate = (key: string, options?: { count?: number }) => string;

export type FormatContext = {
  referenceData: ReferenceData;
  culture: string;
  timeZone: string;
  now?: string | Date;
  translate: Translate;
  parsePhone?: PhoneParser;
};

export type MoneyValue = { amount: number; currency: string };
export type TaxIdValue = { type: string; number: string };
export type DateRangeValue = { start: string; end: string };

type CivilParts = { year: number; month: number; day: number; hour: number; minute: number; second: number };

function parseCivil(value: string, timeZone: string, culture: string): CivilParts {
  const date = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (date) {
    const [year, month, day] = date.slice(1).map(Number);
    // setUTCFullYear y no Date.UTC, que lleva los años 0 a 99 al siglo XX.
    const parsed = new Date(0);
    parsed.setUTCFullYear(year, month - 1, day);
    if (parsed.getUTCFullYear() !== year || parsed.getUTCMonth() + 1 !== month || parsed.getUTCDate() !== day) {
      throw new Error("La fecha civil no es válida.");
    }
    return { year, month, day, hour: 0, minute: 0, second: 0 };
  }

  const time = /^(\d{2}):(\d{2}):(\d{2})$/.exec(value);
  if (time) {
    const hour = Number(time[1]);
    const minute = Number(time[2]);
    const second = Number(time[3]);
    if (hour > 23 || minute > 59 || second > 59) throw new Error("La hora civil no es válida.");
    return { year: 2000, month: 1, day: 1, hour, minute, second };
  }

  if (!value.endsWith("Z")) throw new Error("Un instante debe terminar en Z.");
  const instant = new Date(value);
  if (Number.isNaN(instant.getTime())) throw new Error("El instante no es válido.");
  const parts = new Intl.DateTimeFormat(culture, {
    timeZone,
    calendar: "gregory",
    numberingSystem: "latn",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(instant);
  const number = (part: Intl.DateTimeFormatPartTypes) => {
    const found = parts.find((item) => item.type === part)?.value;
    if (found === undefined) throw new Error(`Falta ${part} en el instante local.`);
    return Number(found);
  };
  return {
    year: number("year"), month: number("month"), day: number("day"),
    hour: number("hour"), minute: number("minute"), second: number("second"),
  };
}

/** Una fecha se escribe solo con números (205): un patrón con el mes en letras es un error del catálogo. */
function applyDatePattern(pattern: string, parts: CivilParts, profile: CultureReference): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  const hour12 = parts.hour % 12 || 12;
  const tokens: Record<string, () => string> = {
    yyyy: () => String(parts.year).padStart(4, "0"),
    MM: () => pad(parts.month),
    M: () => String(parts.month),
    dd: () => pad(parts.day),
    d: () => String(parts.day),
    HH: () => pad(parts.hour),
    H: () => String(parts.hour),
    hh: () => pad(hour12),
    h: () => String(hour12),
    mm: () => pad(parts.minute),
    m: () => String(parts.minute),
    tt: () => parts.hour < 12 ? profile.amDesignator : profile.pmDesignator,
  };
  return pattern.replace(/'([^']*)'|yyyy|MMMM|MMM|MM|M|dd|d|HH|H|hh|h|mm|m|tt/g, (token, quoted: string | undefined) => {
    if (quoted !== undefined) return quoted;
    if (token === "MMMM" || token === "MMM") throw new Error("Una fecha se escribe solo con números.");
    return tokens[token]();
  });
}

function formatNumber(value: number, minimumDigits: number, maximumDigits: number,
  decimalSeparator: string, groupSeparator: string, culture: string): string {
  if (!Number.isFinite(value) || minimumDigits < 0 || maximumDigits > 20 || minimumDigits > maximumDigits) {
    throw new Error("El número o la precisión no es válida.");
  }
  // Intl solo redondea; los separadores y el patrón visibles salen de Cultures.
  const parts = new Intl.NumberFormat(culture, {
    useGrouping: false,
    numberingSystem: "latn",
    minimumFractionDigits: minimumDigits,
    maximumFractionDigits: maximumDigits,
  }).formatToParts(Math.abs(value));
  const integer = parts.find((part) => part.type === "integer")?.value ?? "0";
  const fraction = parts.find((part) => part.type === "fraction")?.value;
  const grouped = integer.replace(/\B(?=(\d{3})+(?!\d))/g, groupSeparator);
  const roundedIsZero = !/[1-9]/.test(integer + (fraction ?? ""));
  return (value < 0 && !roundedIsZero ? "-" : "") + grouped + (fraction === undefined ? "" : decimalSeparator + fraction);
}

function roundedForDisplay(value: number, maximumFractionDigits: number): number {
  return Number(new Intl.NumberFormat("en", {
    useGrouping: false,
    numberingSystem: "latn",
    maximumFractionDigits,
  }).format(value));
}

function findRow<T>(rows: readonly T[], key: string, select: (row: T) => string): T {
  const row = rows.find((item) => select(item) === key);
  if (!row) throw new Error(`El código ${key} no está en los datos de referencia.`);
  return row;
}

/** Formateadores puros sobre el catálogo efectivo; useFormat les entrega preferencias y recursos. */
export function createFormatters({ referenceData, culture, timeZone, now, translate, parsePhone }: FormatContext) {
  const profile = getCultureProfile(referenceData, culture);
  const fixedClock = now === undefined ? null : new Date(now);
  if (fixedClock && Number.isNaN(fixedClock.getTime())) throw new Error("El instante actual no es válido.");
  const clock = () => fixedClock ?? new Date(serverNow());
  // Las tarifas técnicas guardan hasta seis decimales (ADR 0051, numeric(18,6)).
  const tariffDigits = 6;
  const number = (value: number, minimum: number, maximum: number) =>
    formatNumber(value, minimum, maximum, profile.decimalSeparator, profile.groupSeparator, culture);
  const date = (value: string, pattern: string) =>
    applyDatePattern(pattern, parseCivil(value, timeZone, culture), profile);

  function formatDate(value: string): string { return date(value, profile.datePattern); }
  function formatDateTime(value: string): string { return date(value, profile.dateTimePattern); }
  function formatTime(value: string): string { return date(value, profile.timePattern); }

  function monthDate(value: string): Date {
    if (parseMonth(value) === null) throw new Error("El período mensual no puede estar vacío.");
    const parsed = new Date(0);
    parsed.setUTCFullYear(Number(value.slice(0, 4)), Number(value.slice(5)) - 1, 1);
    return parsed;
  }

  /** Mes civil, sin conversión por zona: su rango, «01/10/2026 – 31/10/2026»; nunca en letras (205). */
  function formatMonth(value: string): string {
    const first = monthDate(value);
    const last = new Date(0);
    last.setUTCFullYear(first.getUTCFullYear(), first.getUTCMonth() + 1, 0);
    const day = (date: Date) => `${value}-${String(date.getUTCDate()).padStart(2, "0")}`;
    return formatDateRange({ start: day(first), end: day(last) });
  }

  /** La semana civil que empieza el lunes `start`, como su rango, «21/09/2026 – 27/09/2026» (205, el tablero de la E15). */
  function formatWeek(start: string): string {
    return formatDateRange({ start, end: addCivilDays(start, 6) });
  }

  /** Al elegir, los meses van con su número, «01» a «12», nunca con su nombre (205). */
  function getMonthOptions(value: string): { value: string; label: string }[] {
    monthDate(value);
    return Array.from({ length: 12 }, (_, index) => {
      const label = String(index + 1).padStart(2, "0");
      return { value: `${value.slice(0, 4)}-${label}`, label };
    });
  }

  function getAdjacentMonthYear(value: string, direction: -1 | 1): string | null {
    const year = monthDate(value).getUTCFullYear() + direction;
    return year < 1 || year > 9999 ? null : `${String(year).padStart(4, "0")}${value.slice(4)}`;
  }

  /** Contexto de presentación de la persona; no define períodos de facturación ni cuotas. */
  function getCurrentMonth(): string {
    const value = getCurrentDate().slice(0, 7);
    if (parseMonth(value) === null) throw new Error("El mes actual no es válido.");
    return value;
  }

  /** La fecha civil de hoy (`yyyy-MM-dd`) del reloj central en la zona efectiva: la del nombre de un archivo (E15). */
  function getCurrentDate(): string {
    const parts = parseCivil(clock().toISOString(), timeZone, culture);
    const pad = (value: number) => String(value).padStart(2, "0");
    return `${String(parts.year).padStart(4, "0")}-${pad(parts.month)}-${pad(parts.day)}`;
  }

  function formatDateRange(value: DateRangeValue): string {
    return `${formatDate(value.start)} – ${formatDate(value.end)}`;
  }

  function formatInteger(value: number): string { return number(value, 0, 0); }
  const decimalTextPattern = /^([+-]?)(\d+)(?:\.(\d+))?$/;

  /**
   * Un decimal canónico del contrato («-2500.5», hasta 18 dígitos) con los separadores de la cultura, sin pasar por `Number`,
   * que perdería dígitos (C6 de la E12): la fracción queda como llega. `grouped: false`, sin miles, para escribirlo en un campo
   * y volver a leerlo igual. Lo que no es canónico se ve tal cual.
   */
  function formatDecimalText(value: string, grouped = true): string {
    const match = decimalTextPattern.exec(value);
    if (!match) return value;
    const [, sign, integer, fraction] = match;
    const digits = grouped ? integer.replace(/\B(?=(\d{3})+(?!\d))/g, profile.groupSeparator) : integer;
    return `${sign === "-" ? "-" : ""}${digits}${fraction === undefined ? "" : profile.decimalSeparator + fraction}`;
  }
  function formatDecimal(value: number, digits: number): string { return number(value, digits, digits); }
  function formatQuantity(value: number): string { return number(value, 0, 3); }
  function formatPercent(value: number): string {
    return profile.percentPattern.replace("{number}", number(shiftDecimal(value, 2), 0, 2));
  }

  function formatMoney(value: MoneyValue): string { return money(value, false); }

  /** Un importe decimal que llega como texto con su escala sellada, como los totales de Formularios. */
  function formatMoneyDecimalText(value: string, currency: string, decimals: number): string {
    const match = decimalTextPattern.exec(value);
    if (!match) return value;
    const [, sign, integer, givenFraction = ""] = match;
    const fraction = givenFraction.padEnd(decimals, "0");
    const amount = formatDecimalText(fraction ? `${integer}.${fraction}` : integer);
    const { displaySymbol } = findRow(referenceData.currencies, currency, (item) => item.code);
    const negative = sign === "-" && /[1-9]/.test(`${integer}${fraction}`);
    return displayMoneyAmount(amount, displaySymbol, negative);
  }

  /** Una tarifa técnica (ADR 0051, hasta seis decimales): el símbolo de la moneda y los decimales que hagan falta, de sus
   *  unidades menores a seis, sin redondear: «US$ 0,01», «US$ 0,125», «US$ 0,000375». */
  function formatTariff(value: MoneyValue): string { return money(value, true); }
  /** El importe de una tarifa técnica, sin la moneda, como lo muestra su campo: «0,10», «0,125». */
  function formatTariffAmount(value: MoneyValue): string {
    const currency = findRow(referenceData.currencies, value.currency, (item) => item.code);
    if (currency.minorUnits === null) throw new Error(`La moneda ${value.currency} no declara unidades menores.`);
    return number(value.amount, Math.min(currency.minorUnits, tariffDigits), tariffDigits);
  }

  function money(value: MoneyValue, tariff: boolean): string {
    const currency = findRow(referenceData.currencies, value.currency, (item) => item.code);
    if (currency.minorUnits === null) throw new Error(`La moneda ${value.currency} no declara unidades menores.`);
    const minimum = tariff ? Math.min(currency.minorUnits, tariffDigits) : currency.minorUnits;
    const maximum = tariff ? tariffDigits : currency.minorUnits;
    const amount = number(Math.abs(value.amount), minimum, maximum);
    return displayMoneyAmount(amount, currency.displaySymbol, value.amount < 0 && roundedForDisplay(Math.abs(value.amount), maximum) !== 0);
  }

  function displayMoneyAmount(amount: string, symbol: string, negative: boolean): string {
    const pattern = /\p{L}$/u.test(symbol) && profile.currencyPattern.includes("{symbol}{number}")
      ? profile.currencyPattern.replace("{symbol}{number}", "{symbol} {number}")
      : profile.currencyPattern;
    const positive = pattern.replace("{symbol}", symbol).replace("{number}", amount);
    return negative ? `-${positive}` : positive;
  }

  function formatCompact(value: number): string {
    const magnitude = Math.abs(value);
    let divisor = magnitude >= 1_000_000_000 ? 1_000_000_000
      : magnitude >= 1_000_000 ? 1_000_000
        : magnitude >= 1_000 ? 1_000 : 1;
    if (divisor < 1_000_000_000 && roundedForDisplay(magnitude / divisor, divisor === 1 ? 0 : 1) >= 1_000) {
      divisor *= 1_000;
    }
    const suffix = divisor === 1_000_000_000 ? "billion"
      : divisor === 1_000_000 ? "million"
        : divisor === 1_000 ? "thousand" : null;
    return number(value / divisor, 0, divisor === 1 ? 0 : 1)
      + (suffix === null ? "" : translate(`format:compact.${suffix}`));
  }

  function formatFileSize(bytes: number): string {
    const magnitude = Math.abs(bytes);
    let divisor = magnitude >= 1_000_000_000_000 ? 1_000_000_000_000
      : magnitude >= 1_000_000_000 ? 1_000_000_000
        : magnitude >= 1_000_000 ? 1_000_000
          : magnitude >= 1_000 ? 1_000 : 1;
    if (divisor < 1_000_000_000_000 && roundedForDisplay(magnitude / divisor, divisor === 1 ? 0 : 1) >= 1_000) {
      divisor *= 1_000;
    }
    const unit = divisor === 1_000_000_000_000 ? "TB"
      : divisor === 1_000_000_000 ? "GB"
        : divisor === 1_000_000 ? "MB"
          : divisor === 1_000 ? "KB" : "B";
    return number(bytes / divisor, 0, divisor === 1 ? 0 : 1) + translate(`format:fileSize.${unit}`);
  }

  function formatDuration(totalSeconds: number): string {
    if (!Number.isInteger(totalSeconds) || totalSeconds < 0) throw new Error("La duración no es válida.");
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor(totalSeconds % 3600 / 60);
    const seconds = totalSeconds % 60;
    const parts: string[] = [];
    if (hours > 0) parts.push(translate("format:duration.hours", { count: hours }));
    if (minutes > 0) parts.push(translate("format:duration.minutes", { count: minutes }));
    if (seconds > 0 || parts.length === 0) parts.push(translate("format:duration.seconds", { count: seconds }));
    return parts.join(" ");
  }

  function formatPhone(value: string): string {
    const parser = parsePhone ?? getPhoneParser();
    if (!parser) {
      void loadPhoneParser().catch(() => undefined);
      return "";
    }
    const phone = parser(value);
    if (!phone) throw new Error("El teléfono E.164 no es válido.");
    return phone.country === profile.countryCode ? phone.formatNational() : phone.formatInternational();
  }

  /** El desfase de una zona hoy, como lo dice la pieza para elegir (262): «GMT−3», «GMT+5:30», «GMT+0». */
  function formatTimeZoneOffset(id: string): string {
    const offset = new Intl.DateTimeFormat("en", {
      timeZone: id, timeZoneName: "longOffset", hour: "2-digit",
    }).formatToParts(clock()).find((part) => part.type === "timeZoneName")?.value;
    if (!offset) throw new Error(`No se pudo calcular el desfase de ${id}.`);
    const match = /^GMT([+-])(\d{2}):(\d{2})$/.exec(offset);
    const visible = offset === "GMT" ? "+0" : match
      ? `${match[1] === "-" ? "−" : "+"}${Number(match[2])}${match[3] === "00" ? "" : `:${match[3]}`}`
      : null;
    if (visible === null) throw new Error(`Desfase horario desconocido: ${offset}.`);
    return `GMT${visible}`;
  }

  function formatTimeZone(id: string): string {
    const zone = findRow(referenceData.timeZones, id, (item) => item.id);
    return `${zone.city} (${formatTimeZoneOffset(id)})`;
  }

  function formatCulture(code: string): string {
    return findRow(referenceData.cultures, code, (item) => item.code).name;
  }

  function formatTaxId(value: TaxIdValue): string {
    const type = findRow(referenceData.taxIdTypes, value.type, (item) => item.code);
    if (!/^\d+$/.test(value.number)) throw new Error("El número fiscal debe contener solo dígitos.");
    let position = 0;
    const displayed = Array.from(type.mask, (character) => {
      if (character !== "9") return character;
      return value.number[position++] ?? "";
    }).join("");
    if (position !== value.number.length || displayed.includes("undefined")) {
      throw new Error("El número fiscal no coincide con su máscara.");
    }
    return displayed;
  }

  function formatEmail(value: string): string {
    const normalized = value.trim().normalize("NFC").toLowerCase();
    const at = normalized.indexOf("@");
    if (at < 1 || at !== normalized.lastIndexOf("@")) throw new Error("El correo no es válido.");

    const local = normalized.slice(0, at);
    const domain = normalized.slice(at + 1);
    if (local.startsWith(".") || local.endsWith(".") || local.includes("..")
      || /[,;<>()[\]"\\:\s\p{Cc}\p{Cf}\p{Cs}]/u.test(local)
      || new TextEncoder().encode(local).length > 64) {
      throw new Error("El correo no es válido.");
    }

    let asciiDomain: string;
    try {
      asciiDomain = new URL(`http://${domain}`).hostname;
    } catch {
      throw new Error("El correo no es válido.");
    }
    if (!asciiDomain.includes(".") || asciiDomain.split(".").some((label) =>
      label.length > 63 || !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(label))
      || new TextEncoder().encode(`${local}@${asciiDomain}`).length > 254) {
      throw new Error("El correo no es válido.");
    }
    return `${local}@${domain}`;
  }
  function formatEnum(enumName: string, value: string): string {
    return translate(`enums:${enumName}.${value}`);
  }
  function formatBoolean(value: boolean): string {
    return translate(`format:boolean.${value ? "true" : "false"}`);
  }
  function formatEmpty(): string { return translate("format:empty"); }
  function formatText(value: string): string { return value; }

  return {
    formatMonth, formatWeek, getMonthOptions, getAdjacentMonthYear, getCurrentMonth, getCurrentDate,
    formatDate, formatDateTime, formatTime, formatDateRange,
    formatInteger, formatDecimalText, formatDecimal, formatQuantity, formatPercent, formatMoney, formatMoneyDecimalText, formatTariff, formatTariffAmount, formatCompact,
    formatFileSize, formatDuration, formatPhone, formatTimeZone, formatTimeZoneOffset, formatCulture, formatTaxId,
    formatEmail, formatEnum, formatBoolean, formatEmpty, formatText,
  };
}
