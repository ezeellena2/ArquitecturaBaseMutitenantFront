import type { TFunction } from "i18next";
import type { ReactNode } from "react";
import type { FormatState } from "@/shared/format/useFormat";
import type {
  FormRecordChoiceFieldResponse,
  FormRecordDetailResponse,
  FormRecordValueResponse,
  FormRecordVersionQuestionResponse,
} from "../api/types";
import { formatChannel, formatRespondentCell, formatRespondentName, isFileQuestion, sealedFieldValues } from "./values";

export type RecordZoneColumns = 1 | 2 | 3;

/** Un campo de la lectura: una pregunta de la versión con lo respondido, o un dato sellado de una opción de catálogo (263). */
export type RecordFormItem =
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
export interface RecordFormGroup {
  readonly items: readonly RecordFormItem[];
  readonly fullRow: boolean;
}

/** Una zona del formulario: «Datos» o un título de sección, con cuántas de sus preguntas se respondieron (88). */
export interface RecordFormZone {
  readonly id: string;
  readonly title: string;
  readonly answeredCount: number;
  readonly totalCount: number;
  readonly groups: readonly RecordFormGroup[];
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
function questionGroup(question: FormRecordVersionQuestionResponse, value: FormRecordValueResponse | null): RecordFormGroup {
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
  values: FormRecordDetailResponse["values"]): RecordFormZone {
  const groups = questions.map((question) => questionGroup(question, questionValue(values, question.fieldId)));
  const answeredCount = questions.filter((question) => isQuestionAnswered(questionValue(values, question.fieldId))).length;
  return { id, title, answeredCount, totalCount: questions.length, groups };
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
  const total = detail.questions.length;
  const titles = detail.titles
    .map((title, index) => ({ title, index, start: Math.max(0, Math.min(total, title.start)) }))
    .sort((left, right) => left.start - right.start || left.index - right.index);

  const zones: RecordFormZone[] = [];
  const firstStart = titles[0]?.start ?? total;
  const firstQuestions = detail.questions.slice(0, firstStart).filter((question) => !isFileQuestion(question.type));
  if (firstQuestions.length > 0) zones.push(zoneOf("datos", firstZoneTitle, firstQuestions, detail.values));
  titles.forEach(({ title, start }, index) => {
    const questions = detail.questions.slice(start, titles[index + 1]?.start ?? total).filter((question) => !isFileQuestion(question.type));
    if (questions.length > 0) zones.push(zoneOf(title.titleId, title.text, questions, detail.values));
  });
  const fileQuestions = detail.questions.filter((question) => isFileQuestion(question.type));
  if (fileQuestions.length > 0) zones.push(zoneOf("files", filesZoneTitle, fileQuestions, detail.values));
  return zones;
}

/**
 * Los renglones de una zona con `columns` columnas (87 y 263), sin reordenar las preguntas del autor: la que ocupa el
 * renglón entero va sola; una pregunta va en el mismo renglón que sus datos sellados y, si no entran juntos en lo que
 * queda, empieza otro; lo que no entra en un renglón baja al siguiente.
 */
export function packZoneRows(groups: readonly RecordFormGroup[], columns: RecordZoneColumns): RecordFormItem[][] {
  const rows: RecordFormItem[][] = [];
  let row: RecordFormItem[] = [];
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
  detail: Pick<FormRecordDetailResponse, "respondent" | "channel" | "submittedAtUtc">,
  t: TFunction,
  format: Pick<FormatState, "formatDateTime">,
): string {
  return t("forms:recordDetail.answeredBy", {
    person: formatRespondentName(detail.respondent, t),
    channel: formatChannel(detail.channel, t),
    at: format.formatDateTime(detail.submittedAtUtc),
  });
}

/** Un renglón de la actividad (267): qué pasó, cuándo, quién y por qué canal. */
export interface RecordActivityEvent {
  readonly key: "sent" | "answered";
  readonly what: string;
  readonly atUtc: string;
  readonly who: ReactNode;
  readonly channel: string;
}

/**
 * Los renglones del momento «Al recibirla» (267), los mismos en recuadros y en la tabla de ocho columnas: la mandó, si salió
 * de un envío, y la respondió, las dos por su canal. No llevan detalle ni acciones: esta etapa solo lee.
 */
export function recordActivityEvents(
  detail: Pick<FormRecordDetailResponse, "submittedAtUtc" | "channel" | "respondent" | "sentBy">,
  t: TFunction,
): RecordActivityEvent[] {
  const channel = formatChannel(detail.channel, t);
  return [
    ...(detail.sentBy ? [{
      key: "sent" as const,
      what: t("forms:recordDetail.activity.sent"),
      atUtc: detail.sentBy.atUtc,
      who: formatRespondentCell({ kind: "Member", name: detail.sentBy.name }, t),
      channel,
    }] : []),
    {
      key: "answered" as const,
      what: t("forms:recordDetail.activity.answered"),
      atUtc: detail.submittedAtUtc,
      who: formatRespondentCell(detail.respondent, t),
      channel,
    },
  ];
}
