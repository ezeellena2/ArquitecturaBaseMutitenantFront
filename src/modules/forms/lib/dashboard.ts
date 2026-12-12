import { civilWeekday } from "@/shared/format/civilDate";
import type {
  FormDashboardBreakdownRowResponse,
  FormDashboardChoiceCardResponse,
  FormDashboardNumberCardResponse,
  FormDashboardPeriod,
  FormDashboardResponse,
  FormDashboardSettingsResponse,
} from "../api/types";

/**
 * Lo que el tablero de respuestas (E15, 57, 263 y 264) arma sin pantalla: sus tarjetas en el orden automático, los ajustes
 * de cada persona (lo quitado y qué cuenta cada tarjeta), las marcas del eje (205) y el alto de las barras. Los números,
 * las sumas y los porcentajes ya llegan del back: acá nada se calcula (numeros-y-moneda).
 */

export const receivedCardKey = "received";
export const respondentsCardKey = "respondents";
export const numberCardKey = (fieldId: string) => `number:${fieldId}`;
export const choiceCardKey = (fieldId: string) => `choice:${fieldId}`;
const countBySumPrefix = "sum:";

/** Arriba van las tres primeras preguntas de número, cada una con su total, promedio, mínimo y máximo (263). */
export const maxKpiNumbers = 3;

/** El alto de la barra más alta, como fracción del gráfico: la cantidad deja lugar a su número arriba (FRM-Tablero). */
export const countBarTop = 0.75;
/** El de un total, que deja lugar a su cifra compacta («212,0 mil»). */
export const totalBarTop = 0.66;

export type DashboardSettings = FormDashboardSettingsResponse;
export const automaticSettings: DashboardSettings = { hiddenCards: [], countBy: {} };

export type DashboardCard =
  | { readonly kind: "received"; readonly key: string }
  | { readonly kind: "number"; readonly key: string; readonly number: FormDashboardNumberCardResponse }
  | { readonly kind: "choice"; readonly key: string; readonly choice: FormDashboardChoiceCardResponse }
  | { readonly kind: "states"; readonly key: string }
  | { readonly kind: "respondents"; readonly key: string };

/** Las tarjetas en el orden automático: cuántas llegaron, el total de cada número, cada pregunta de elegir y quién cargó. */
export function dashboardCards(data: FormDashboardResponse): DashboardCard[] {
  return [
    { kind: "received", key: receivedCardKey },
    ...(data.states?.length ? [{ kind: "states" as const, key: "states" }] : []),
    ...data.numbers.map((number) => ({ kind: "number" as const, key: numberCardKey(number.fieldId), number })),
    ...data.choices.map((choice) => ({ kind: "choice" as const, key: choiceCardKey(choice.fieldId), choice })),
    { kind: "respondents", key: respondentsCardKey },
  ];
}

/** Las de opciones y de personas cuentan cantidad o el total de un número; las de período, no. */
export function canCountBy(card: DashboardCard): boolean {
  return card.kind === "choice" || card.kind === "respondents";
}

/** La pregunta de número que suma una tarjeta, si sigue en la versión activa; si no, la tarjeta cuenta cantidad. */
export function countedNumber(
  settings: DashboardSettings,
  cardKey: string,
  numbers: readonly FormDashboardNumberCardResponse[],
): FormDashboardNumberCardResponse | null {
  const value = settings.countBy[cardKey];
  if (!value?.startsWith(countBySumPrefix)) return null;
  const fieldId = value.slice(countBySumPrefix.length);
  return numbers.find((number) => number.fieldId === fieldId) ?? null;
}

export function hideCard(settings: DashboardSettings, key: string): DashboardSettings {
  return settings.hiddenCards.includes(key) ? settings : { ...settings, hiddenCards: [...settings.hiddenCards, key] };
}

export function showCard(settings: DashboardSettings, key: string): DashboardSettings {
  return { ...settings, hiddenCards: settings.hiddenCards.filter((hidden) => hidden !== key) };
}

/** Contar cantidad no se guarda: es lo automático. El total de un número, como `sum:<fieldId>`. */
export function setCountBy(settings: DashboardSettings, key: string, fieldId: string | null): DashboardSettings {
  const { [key]: _previous, ...rest } = settings.countBy;
  return { ...settings, countBy: fieldId === null ? rest : { ...rest, [key]: `${countBySumPrefix}${fieldId}` } };
}

export function isAutomatic(settings: DashboardSettings): boolean {
  return settings.hiddenCards.length === 0 && Object.keys(settings.countBy).length === 0;
}

/**
 * Lo que se guarda, sin lo que ya no existe en la versión activa: una tarjeta que se fue o un total de una pregunta
 * retirada no tienen lugar en el tablero y gastarían las 100 claves que acepta el back.
 */
export function pruneSettings(settings: DashboardSettings, cards: readonly DashboardCard[]): DashboardSettings {
  const keys = new Set(cards.map((card) => card.key));
  const numbers = new Set(cards.flatMap((card) => (card.kind === "number" ? [card.number.fieldId] : [])));
  const countable = new Set(cards.filter(canCountBy).map((card) => card.key));
  return {
    hiddenCards: settings.hiddenCards.filter((key) => keys.has(key)),
    countBy: Object.fromEntries(Object.entries(settings.countBy).filter(([key, value]) =>
      countable.has(key) && value.startsWith(countBySumPrefix) && numbers.has(value.slice(countBySumPrefix.length)))),
  };
}

/** Una fila de un reparto, como la dibuja su tarjeta y su tabla: la cantidad o el total, y la parte que ya calculó el back. */
export interface BreakdownRow {
  readonly key: string;
  readonly label: string;
  readonly others: boolean;
  readonly count: number;
  /** El total de la pregunta que cuenta la tarjeta, como texto decimal canónico; `null` si cuenta cantidad o no llegó. */
  readonly sum: string | null;
  /** La fracción de la cantidad o del total, redondeada por el back; `null` sin base. */
  readonly share: number | null;
}

/** Las filas de un reparto, con «Otras» al final, nombradas por `labelOf` (sí o no, una persona sin nombre, «Otras»). */
export function breakdownRows(
  rows: readonly FormDashboardBreakdownRowResponse[],
  others: FormDashboardBreakdownRowResponse | null | undefined,
  counted: FormDashboardNumberCardResponse | null,
  labelOf: (row: FormDashboardBreakdownRowResponse, others: boolean) => string,
): BreakdownRow[] {
  const toRow = (row: FormDashboardBreakdownRowResponse, index: number, isOthers: boolean): BreakdownRow => ({
    key: isOthers ? "others" : `row-${index}`,
    label: labelOf(row, isOthers),
    others: isOthers,
    count: row.count,
    sum: counted ? row.sums[counted.fieldId] ?? null : null,
    share: counted ? row.sumShares[counted.fieldId] ?? null : row.share ?? null,
  });
  return [...rows.map((row, index) => toRow(row, index, false)), ...(others ? [toRow(others, rows.length, true)] : [])];
}

/**
 * El alto de cada barra, como fracción del gráfico: la más alta llega a `top` y las demás, en proporción. Un período
 * vacío (o un total negativo, que no tiene barra hacia arriba) no tiene alto.
 */
export function barHeights(values: readonly number[], top: number): number[] {
  const max = Math.max(0, ...values);
  return values.map((value) => (max > 0 && value > 0 ? (value / max) * top : 0));
}

/**
 * Las barras que llevan su cifra cuando no entran todas (el total de un número, FRM-Tablero): la más alta y, si queda a
 * `minGap` barras o más de ella, la que le sigue. Así dos cifras nunca se pisan.
 */
export function peakIndexes(values: readonly number[], minGap: number): number[] {
  const ranked = values
    .map((value, index) => ({ value, index }))
    .filter((entry) => entry.value > 0)
    .sort((left, right) => right.value - left.value || left.index - right.index);
  const first = ranked[0];
  if (!first) return [];
  const second = ranked.slice(1).find((entry) => Math.abs(entry.index - first.index) >= minGap);
  return second ? [first.index, second.index].sort((left, right) => left - right) : [first.index];
}

export interface AxisMark {
  readonly index: number;
  /** Cerca de un borde, la fecha arranca o termina en su barra para no salirse de la tarjeta. */
  readonly align: "start" | "center" | "end";
}

/** Hasta dónde, como parte del ancho, una marca va pegada al borde en lugar de centrada en su barra. */
const markEdge = 0.05;

/**
 * Las marcas del eje (205 y formatos del front, 2026-11-10): cada una lleva la fecha completa y van las que entran sin
 * pisarse (`maxMarks`). En la compu, por día, una por semana, en los lunes; por semana y por mes, cada período, salteando
 * de a parejo si no entran. En el teléfono, la primera, la última y las que entran entre ellas, repartidas.
 */
export function axisMarks(
  starts: readonly string[],
  period: FormDashboardPeriod,
  { phone, maxMarks }: { readonly phone: boolean; readonly maxMarks: number },
): AxisMark[] {
  const count = starts.length;
  if (count === 0) return [];
  const limit = Math.max(1, maxMarks);
  let indexes: number[];
  if (phone) {
    if (count <= limit) indexes = starts.map((_, index) => index);
    else if (limit === 1) indexes = [0];
    else {
      const step = (count - 1) / (limit - 1);
      indexes = [...new Set(Array.from({ length: limit }, (_, position) => Math.round(position * step)))];
    }
  } else {
    const candidates = period === "Day"
      ? starts.flatMap((start, index) => (civilWeekday(start) === 1 ? [index] : []))
      : starts.map((_, index) => index);
    const pool = candidates.length > 0 ? candidates : [0];
    const every = Math.ceil(pool.length / limit);
    indexes = pool.filter((_, position) => position % every === 0);
  }
  return indexes.map((index) => {
    const position = (index + 0.5) / count;
    const align = index === 0 || position < markEdge ? "start" : index === count - 1 || position > 1 - markEdge ? "end" : "center";
    return { index, align };
  });
}
