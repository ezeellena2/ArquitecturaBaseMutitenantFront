/** Conserva la versión original del menú al editar y separa el ingreso protegido de las opciones que se pueden guardar. */
import type { TFunction } from "i18next";
import type { FormatState } from "@/shared/format/useFormat";
import { validationConstraints } from "@/shared/api/generated/validation";
import type {
  PlatformWhatsAppBotResponse,
  UpdatePlatformWhatsAppBotRequest,
  UpdateWhatsAppBotRequest,
  WhatsAppBotMenuOption,
  WhatsAppBotMenuOptionInput,
  WhatsAppBotResponse,
  WhatsAppBotSchedule,
  WhatsAppBotScheduleDay,
  WhatsAppBotScheduleInput,
  WhatsAppTeamResponse,
} from "../../api/types";

export type WeekDay = WhatsAppBotScheduleDay["day"];

/** Los días en el orden del tablero (WA-Respuestas, «Fuera de horario»): de lunes a domingo. */
export const weekDays: readonly WeekDay[] = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/** El tope del menú: lo que entra en una lista de WhatsApp (400 `WhatsApp.Bot.TooManyOptions`). */
export const maxMenuOptions = validationConstraints.UpdateWhatsAppBotHttpRequest.menu.maxItems;

/** Lo que tienen en común el bot de un número y el de Plataforma; «Además» es solo de la organización. */
export interface BotData {
  welcome: string;
  outOfHours: string;
  schedule: WhatsAppBotSchedule;
  menu: readonly WhatsAppBotMenuOption[];
  version: number;
  supportAvailable?: boolean;
  askPromotions?: boolean;
  offerAccountLink?: boolean;
  employeesTeamId?: string | null;
}

export type BotPatch = Partial<Pick<BotData, "welcome" | "outOfHours" | "schedule" | "menu" | "askPromotions" | "offerAccountLink" | "employeesTeamId">>;

/** Guardado del bot: recibe siempre la instantánea base con la que se abrió o tocó la acción, nunca el caché vivo. */
export type BotSave<TBot extends BotData = BotData> = (base: TBot, patch: BotPatch) => Promise<unknown>;

/** Identifica una opción del menú de forma estable: por su `id` si lo tiene, y si no por su posición en la instantánea. */
export interface MenuOptionTarget {
  id: string | null;
  index: number;
}

export function optionTarget(option: WhatsAppBotMenuOption, index: number): MenuOptionTarget {
  return { id: option.id ?? null, index };
}

function matchesOption(item: WhatsAppBotMenuOption, position: number, target: MenuOptionTarget): boolean {
  return target.id !== null ? item.id === target.id : position === target.index;
}

export function findMenuOption(menu: readonly WhatsAppBotMenuOption[], target: MenuOptionTarget): WhatsAppBotMenuOption | null {
  return menu.find((item, position) => matchesOption(item, position, target)) ?? null;
}

export function replaceMenuOption(menu: readonly WhatsAppBotMenuOption[], target: MenuOptionTarget, next: WhatsAppBotMenuOption): WhatsAppBotMenuOption[] {
  return menu.map((item, position) => matchesOption(item, position, target) ? next : item);
}

export function removeMenuOption(menu: readonly WhatsAppBotMenuOption[], target: MenuOptionTarget): WhatsAppBotMenuOption[] {
  return menu.filter((item, position) => !matchesOption(item, position, target));
}

function scheduleInput(schedule: WhatsAppBotSchedule): WhatsAppBotScheduleInput {
  return { timeZoneId: schedule.timeZoneId, days: schedule.days.map((day) => ({ day: day.day, from: day.from, to: day.to })) };
}

/// El menú que se guarda: cada opción con su id, y el equipo o el texto según lo que hace. La opción del sistema de
/// Plataforma («Entrar a mi cuenta») no se edita: la conserva el back y no viaja.
function menuInput(menu: readonly WhatsAppBotMenuOption[]): WhatsAppBotMenuOptionInput[] {
  return menu.filter((option) => !option.isSystem).map((option) => ({
    id: option.id ?? null, label: option.label, action: option.action,
    teamId: option.action === "Team" ? option.teamId ?? null : null,
    reply: option.action === "Reply" ? option.reply ?? null : null,
  }));
}

/** El PUT del bot de un número: todo lo guardado con el cambio encima, y la versión que se leyó. */
export function numberBotRequest(bot: WhatsAppBotResponse, patch: BotPatch): UpdateWhatsAppBotRequest {
  const next = { ...bot, ...patch };
  return { welcome: next.welcome, outOfHours: next.outOfHours, schedule: scheduleInput(next.schedule), menu: menuInput(next.menu),
    askPromotions: next.askPromotions, offerAccountLink: next.offerAccountLink, employeesTeamId: next.employeesTeamId ?? null, version: bot.version };
}

/** El PUT del bot de Plataforma, sin «Además». */
export function platformBotRequest(bot: PlatformWhatsAppBotResponse, patch: BotPatch): UpdatePlatformWhatsAppBotRequest {
  const next = { ...bot, ...patch };
  return { welcome: next.welcome, outOfHours: next.outOfHours, schedule: scheduleInput(next.schedule), menu: menuInput(next.menu), version: bot.version };
}

/** El equipo de una opción, por su id; si ya no está, el nombre genérico de la acción. */
export function teamName(teams: readonly WhatsAppTeamResponse[], teamId: string | null | undefined): string | null {
  return teams.find((team) => team.id === teamId)?.name ?? null;
}

/** Solo el menú de Plataforma puede abrir el recorrido de Soporte. */
export function opensSupport(action: string | undefined): boolean {
  return action === "Support";
}

/// Lo que hace una opción, en la segunda línea (WA-Respuestas): «Pasa a Ventas», «Contesta: «…»» o, la del sistema de
/// Plataforma, que manda el enlace para entrar.
export function optionDetail(option: WhatsAppBotMenuOption, teams: readonly WhatsAppTeamResponse[], t: TFunction): string {
  if (option.isSystem) return t("whatsapp:bot.option.system");
  if (opensSupport(option.action)) return t("enums:WhatsAppBotAction.Support");
  if (option.action === "Reply") return t("whatsapp:bot.option.replies", { reply: option.reply ?? "" });
  const name = teamName(teams, option.teamId);
  return name ? t("whatsapp:bot.option.toTeam", { team: name }) : t("enums:WhatsAppBotAction.Team");
}

/// «Lunes a viernes, de 09:00 a 18:00» (WA-Respuestas, «Fuera de horario»): los días seguidos con el mismo horario van
/// juntos; cada tramo con su horario. Las horas salen de `shared/format`.
export function scheduleSummary(schedule: WhatsAppBotSchedule, t: TFunction, format: FormatState): string {
  const days = weekDays.flatMap((day) => {
    const found = schedule.days.find((item) => item.day === day);
    return found ? [{ day, index: weekDays.indexOf(day), from: found.from, to: found.to }] : [];
  });
  if (days.length === 0) return t("whatsapp:bot.schedule.alwaysClosed");
  const groups: (typeof days)[] = [];
  for (const day of days) {
    const last = groups.at(-1);
    const previous = last?.at(-1);
    if (last && previous && previous.index === day.index - 1 && previous.from === day.from && previous.to === day.to) last.push(day);
    else groups.push([day]);
  }
  return groups.map((group, position) => {
    const name = (day: WeekDay, first: boolean) => first ? format.formatEnum("DayOfWeek", day) : t(`whatsapp:bot.schedule.dayInText.${day}`);
    const hours = { from: format.formatTime(group[0].from), to: format.formatTime(group[0].to) };
    const first = name(group[0].day, position === 0);
    if (group.length === 1) return t("whatsapp:bot.schedule.day", { day: first, ...hours });
    const last = name(group[group.length - 1].day, false);
    return t(group.length === 2 ? "whatsapp:bot.schedule.pair" : "whatsapp:bot.schedule.range", { first, last, ...hours });
  }).join("; ");
}
