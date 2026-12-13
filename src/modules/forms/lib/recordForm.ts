import type { TFunction } from "i18next";
import type { ReactNode } from "react";
import type { FormatState } from "@/shared/format/useFormat";
import type {
  FormEntry,
  FormEntryLocation,
  FormEntryOption,
  FormEntryQuestion,
  FormRecordChoiceFieldResponse,
  FormRecordColumnResponse,
  FormRecordDetailResponse,
  FormRecordValueResponse,
  FormRecordRowsValue,
  FormRecordVersionQuestionResponse,
} from "../api/types";
import { formatChannel, formatRespondentCell, formatRespondentName, isFileQuestion, sealedFieldValues } from "./values";

export type RecordZoneColumns = 1 | 2 | 3;

export interface EntryDecimal {
  readonly kind: "decimal";
  readonly text: string;
  readonly canonical: string | null;
  readonly problem?: "numberAmbiguous" | "invalidNumber";
}

export type EntryValue = string | boolean | FormEntryOption | readonly FormEntryOption[] | FormEntryLocation | EntryDecimal | null;
export type EntryValues = Readonly<Record<string, EntryValue | undefined>>;
export type EntryFiles<T = File> = Readonly<Record<string, readonly T[]>>;

export function withRetainedEntryFiles<T extends { size: number }>(files: EntryFiles, retained: EntryFiles<T> = {}): EntryFiles<File | T> {
  return { ...files, ...Object.fromEntries(Object.entries(retained).map(([fieldId, items]) => [fieldId, [...items, ...(files[fieldId] ?? [])]])) };
}
export type EntryQuestionErrors = Readonly<Record<string, string>>;

export function selectedEntryOptions(value: EntryValue | undefined): readonly FormEntryOption[] {
  if (Array.isArray(value)) return value;
  return value && typeof value === "object" && "id" in value ? [value] : [];
}

interface ZoneItem {
  readonly key: string;
  readonly fullRow: boolean;
}

export interface EntryFormItem extends ZoneItem {
  readonly question: FormEntryQuestion;
}

/** Un campo de la lectura: una pregunta de la versión con lo respondido, o un dato sellado de una opción de catálogo (263). */
export type RecordFormItem =
  | {
      readonly kind: "rows";
      readonly key: string;
      readonly label: string;
      readonly questions: readonly FormRecordVersionQuestionResponse[];
      readonly value: FormRecordRowsValue | null;
      readonly fullRow: true;
    }
  | {
      readonly kind: "question";
      readonly key: string;
      readonly label: string;
      readonly question: FormRecordVersionQuestionResponse;
      readonly value: FormRecordValueResponse | null;
      readonly fullRow: boolean;
    }
  | {
      readonly kind: "catalogField";
      readonly key: string;
      readonly label: string;
      readonly fields: readonly FormRecordChoiceFieldResponse[];
      readonly fullRow: false;
    };

/** Una pregunta con sus datos sellados: van en el mismo renglón o empiezan otro (263). */
export interface RecordFormGroup<Item extends ZoneItem = RecordFormItem> {
  readonly items: readonly Item[];
  readonly fullRow: boolean;
}

/** Una zona del formulario: «Datos» o un título de sección, con cuántas de sus preguntas se respondieron (88). */
export interface RecordFormZone<Item extends ZoneItem = RecordFormItem> {
  readonly id: string;
  readonly title: string;
  readonly answeredCount: number;
  readonly totalCount: number;
  readonly groups: readonly RecordFormGroup<Item>[];
}

export function recordRowColumns(questions: readonly FormRecordVersionQuestionResponse[]) {
  return questions.flatMap((question) => {
    const base = {
      question, key: question.fieldId, label: question.label, type: question.type,
      decimals: question.calculation?.decimals ?? question.decimals,
      catalogField: undefined as FormRecordColumnResponse["catalogField"],
    };
    return [base, ...(question.catalogFields ?? []).map((catalogField) => ({
      ...base, catalogField, key: `${question.fieldId}:${catalogField.key}`, label: `${question.label} · ${catalogField.name}`,
    }))];
  });
}

/** Columnas de una zona según su propio ancho (87): tres desde 46 rem, dos desde 30 y una por debajo. */
export function columnsForZoneWidth(widthPx: number, rootFontSizePx = 16): RecordZoneColumns {
  const widthRem = widthPx / (rootFontSizePx > 0 ? rootFontSizePx : 16);
  if (widthRem >= 46) return 3;
  if (widthRem >= 30) return 2;
  return 1;
}

/** Ocupan el renglón entero el texto largo y el corto de más de 80 o sin largo máximo (tabla de la parte, 269). */
export function isQuestionFullRow(question: Pick<FormRecordVersionQuestionResponse, "type" | "maxLength">): boolean {
  if (question.type === "LongText" || isFileQuestion(question.type)) return true;
  return question.type === "ShortText" && (question.maxLength == null || question.maxLength > 80);
}

/** Respondida es la que guardó algo: el cero y el «No» cuentan; `null`, un texto vacío o ninguna opción, no. */
export function isQuestionAnswered(value: FormRecordValueResponse | null | undefined): boolean {
  if (value == null) return false;
  if (value.kind === "hidden") return false;
  if (value.kind === "rows") return value.count > 0;
  if ("text" in value) return value.text !== "";
  if ("choices" in value) return value.choices.length > 0;
  if ("files" in value) return value.files.length > 0;
  return true;
}

function questionValue(values: FormRecordDetailResponse["values"], fieldId: string): FormRecordValueResponse | null {
  return Object.hasOwn(values, fieldId) ? (values[fieldId] ?? null) : null;
}

/**
 * Una pregunta y, si es de un catálogo, cada dato que sellaron sus opciones elegidas, «Pregunta · Dato» (263). Lo que no
 * aporta no va: un dato que ninguna opción elegida selló (una respuesta de antes del campo) ni el nombre del catálogo.
 */
function questionGroup(question: FormRecordVersionQuestionResponse, value: FormRecordValueResponse | null,
  definition: readonly FormRecordVersionQuestionResponse[]): RecordFormGroup {
  if (question.type === "Rows") return { fullRow: true, items: [{
    kind: "rows", key: question.fieldId, label: question.label, fullRow: true,
    value: value?.kind === "rows" ? value : null,
    questions: definition.filter((child) => child.rowsOf === question.fieldId),
  }] };
  const fullRow = isQuestionFullRow(question);
  const items: RecordFormItem[] = [{ kind: "question", key: question.fieldId, label: question.label, question, value, fullRow }];
  for (const field of question.catalogFields ?? []) {
    const fields = sealedFieldValues(value, field.key);
    if (fields.length > 0) {
      items.push({ kind: "catalogField", key: `${question.fieldId}:${field.key}`, label: `${question.label} · ${field.name}`, fields, fullRow: false });
    }
  }
  return { items, fullRow };
}

function zoneOf(id: string, title: string, questions: readonly FormRecordVersionQuestionResponse[],
  detail: Pick<FormRecordDetailResponse, "questions" | "values">): RecordFormZone | null {
  const shown = questions.flatMap((question) => {
    const value = questionValue(detail.values, question.fieldId);
    return value?.kind === "hidden" ? [] : [{ question, value }];
  });
  if (!shown.length) return null;
  const groups = shown.map(({ question, value }) => questionGroup(question, value, detail.questions));
  const answeredCount = shown.filter(({ value }) => isQuestionAnswered(value)).length;
  return { id, title, answeredCount, totalCount: shown.length, groups };
}

/**
 * Las zonas de la versión con que se cargó la respuesta (88 y 266): «Datos», con lo que va antes del primer título si hay
 * algo, y una por cada título de sección, con las preguntas en el orden del autor. Un título sin preguntas no aporta y no va.
 */
export function buildRecordZones(
  detail: Pick<FormRecordDetailResponse, "questions" | "titles" | "values">,
  firstZoneTitle: string,
  filesZoneTitle: string,
): RecordFormZone[] {
  return partitionRecordZones(detail.questions, detail.titles, firstZoneTitle, filesZoneTitle)
    .flatMap(({ id, title, questions }) => zoneOf(id, title, questions, detail) ?? []);
}

function partitionRecordZones<Question extends Pick<FormRecordVersionQuestionResponse, "rowsOf" | "type">>(
  definition: readonly Question[],
  sectionTitles: FormEntry["titles"],
  firstZoneTitle: string,
  filesZoneTitle: string,
) {
  const main = definition.filter((question) => !question.rowsOf);
  const total = main.length;
  const titles = sectionTitles
    .map((title, index) => ({ title, index, start: Math.max(0, Math.min(total, title.start)) }))
    .sort((left, right) => left.start - right.start || left.index - right.index);

  const dataIn = (start: number, end: number) => main.slice(start, end).filter((question) => !isFileQuestion(question.type));
  const firstStart = titles[0]?.start ?? total;
  return [
    { id: "datos", title: firstZoneTitle, questions: dataIn(0, firstStart) },
    ...titles.map(({ title, start }, index) => ({
      id: title.titleId, title: title.text, questions: dataIn(start, titles[index + 1]?.start ?? total),
    })),
    { id: "files", title: filesZoneTitle, questions: main.filter((question) => isFileQuestion(question.type)) },
  ].filter((zone) => zone.questions.length > 0);
}

export function isEntryAnswered(value: EntryValue | undefined): boolean {
  if (typeof value === "string") return value.trim() !== "";
  if (Array.isArray(value)) return value.length > 0;
  if (value && typeof value === "object" && "kind" in value) return value.canonical !== null;
  return value !== undefined && value !== null;
}

export function buildEntryRecordZones(
  entry: Pick<FormEntry, "questions" | "titles">,
  visible: ReadonlySet<string>,
  answered: ReadonlySet<string>,
  firstZoneTitle: string,
  filesZoneTitle: string,
): RecordFormZone<EntryFormItem>[] {
  return partitionRecordZones(entry.questions, entry.titles, firstZoneTitle, filesZoneTitle)
    .flatMap(({ id, title, questions }) => {
      const shown = questions.filter(({ fieldId }) => visible.has(fieldId));
      if (shown.length === 0) return [];
      return [{
        id, title, totalCount: shown.length,
        answeredCount: shown.filter(({ fieldId }) => answered.has(fieldId)).length,
        groups: shown.map((question) => {
          const fullRow = question.type === "Rows" || isQuestionFullRow(question);
          return { fullRow, items: [{ key: question.fieldId, fullRow, question }] };
        }),
      }];
    });
}

/**
 * Los renglones de una zona con `columns` columnas (87 y 263), sin reordenar las preguntas del autor: la que ocupa el
 * renglón entero va sola; una pregunta va en el mismo renglón que sus datos sellados y, si no entran juntos en lo que
 * queda, empieza otro; lo que no entra en un renglón baja al siguiente.
 */
export function packZoneRows<Item extends ZoneItem>(groups: readonly RecordFormGroup<Item>[], columns: RecordZoneColumns): Item[][] {
  const rows: Item[][] = [];
  let row: Item[] = [];
  const close = () => {
    if (row.length > 0) rows.push(row);
    row = [];
  };

  for (const group of groups) {
    if (group.fullRow) {
      close();
      rows.push([...group.items]);
      continue;
    }
    if (row.length > 0 && row.length + group.items.length > columns) close();
    for (const item of group.items) {
      row.push(item);
      if (row.length === columns) close();
    }
  }
  close();
  return rows;
}

/** La conversación de WhatsApp de la respuesta, en su bandeja (`?inbox=`, precisión 10); sin conversación, nada. */
export function recordConversationHref(
  conversationId: string | null | undefined,
  inbox: FormRecordDetailResponse["conversationInbox"],
): string | null {
  if (!conversationId) return null;
  const path = `/org/whatsapp/chats/${encodeURIComponent(conversationId)}`;
  return inbox ? `${path}?inbox=${inbox}` : path;
}

/**
 * La línea gris de quién y cuándo, debajo del número (263): «La respondió Tomás Acosta por WhatsApp el 13/10/2026, 15:30»,
 * una sola frase con el momento en el formato del front.
 */
export function recordAnsweredLine(
  detail: Pick<FormRecordDetailResponse, "respondent" | "channel" | "submittedAtUtc" | "enteredBy" | "sourceDocument">,
  t: TFunction,
  format: Pick<FormatState, "formatDateTime">,
): string {
  if (detail.channel === "web") {
    return t("forms:recordDetail.enteredBy", {
      person: formatRespondentName({ kind: detail.respondent.kind, name: detail.enteredBy?.name ?? detail.respondent.name }, t),
      at: format.formatDateTime(detail.enteredBy?.atUtc ?? detail.submittedAtUtc),
    });
  }
  return t(detail.sourceDocument?.autoLoadedAtUtc ? "forms:recordDetail.sentByRespondent" : "forms:recordDetail.answeredBy", {
    person: formatRespondentName(detail.respondent, t),
    channel: formatChannel(detail.channel, t),
    at: format.formatDateTime(detail.submittedAtUtc),
  });
}

/** Un renglón de la actividad (267): qué pasó, cuándo, quién y por qué canal. */
export interface RecordActivityEvent {
  readonly key: "sent" | "answered" | "locationRequested" | "locationReceived" | "locationSkipped" | "passedFromDocument" | "automaticallyLoaded";
  readonly what: string;
  readonly atUtc: string;
  readonly who: ReactNode;
  readonly channel: string;
  readonly detail?: string;
}

export type RecordActivityDetail = Pick<FormRecordDetailResponse,
  "submittedAtUtc" | "channel" | "respondent" | "sentBy" | "enteredBy" |
  "locationRequested" | "locationReceived" | "locationSkipped"> & Partial<Pick<FormRecordDetailResponse,
    "id" | "displayNumber" | "formName" | "state" | "rejection" | "correctedBy" | "previousRevisionId" | "previousApproval" |
    "previousHasPdf" | "correctionReason" | "voided" | "hasPdf" | "sourceDocument">>;

/**
 * Los renglones del momento «Al recibirla» (267), los mismos en recuadros y en la tabla de ocho columnas: la mandó, si salió
 * de un envío, los pasos de ubicación si existieron, y la respondió, por su canal.
 */
export function recordActivityEvents(
  detail: RecordActivityDetail,
  t: TFunction,
): RecordActivityEvent[] {
  const channel = formatChannel(detail.channel, t);
  const respondent = formatRespondentCell(detail.respondent, t);
  const location = ["locationRequested", "locationReceived", "locationSkipped"] as const;
  return [
    ...(detail.channel !== "web" && detail.sentBy ? [{
      key: "sent" as const,
      what: t("forms:recordDetail.activity.sent"),
      atUtc: detail.sentBy.atUtc,
      who: detail.sentBy.byAssistant ? detail.sentBy.assistantName ?? t("forms:recordDetail.origin.assistant")
        : formatRespondentCell({ kind: "Member", name: detail.sentBy.name }, t),
      channel,
    }] : []),
    ...location.flatMap((key): RecordActivityEvent[] => {
      const atUtc = detail[key];
      if (!atUtc) return [];
      const requested = key === "locationRequested";
      return [{ key, what: t(`forms:recordDetail.activity.${key}`), atUtc, channel,
        who: requested ? null : respondent,
        detail: requested && detail.formName ? t("forms:recordDetail.activity.locationMessage", { name: detail.formName }) : undefined }];
    }),
    ...(detail.sourceDocument?.autoLoadedAtUtc ? [{
      key: "automaticallyLoaded" as const,
      what: t("forms:recordDetail.activity.automaticallyLoaded"),
      atUtc: detail.sourceDocument.autoLoadedAtUtc,
      who: null,
      channel,
      detail: detail.sourceDocument.fileName,
    }] : detail.sourceDocument?.reviewedBy ? [{
      key: "passedFromDocument" as const,
      what: t("forms:recordDetail.activity.passedFromDocument"),
      atUtc: detail.enteredBy?.atUtc ?? detail.submittedAtUtc,
      who: detail.sourceDocument.reviewedBy,
      channel,
      detail: detail.sourceDocument.fileName,
    }] : [{
      key: "answered" as const,
      what: t(detail.channel === "web" ? "forms:recordDetail.activity.entered" : "forms:recordDetail.activity.answered"),
      atUtc: detail.channel === "web" ? detail.enteredBy?.atUtc ?? detail.submittedAtUtc : detail.submittedAtUtc,
      who: detail.channel === "web" && detail.enteredBy
        ? formatRespondentCell({ kind: detail.respondent.kind, name: detail.enteredBy.name ?? null }, t)
        : respondent,
      channel,
    }]),
  ];
}
