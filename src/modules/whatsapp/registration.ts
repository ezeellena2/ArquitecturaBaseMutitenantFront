import { MessagesSquare } from "lucide-react";
import { lazy } from "react";
import { WhatsAppIcon } from "@/shared/ui/icons";
import type { ModuleGuard, ModuleRegistration, ModuleTexts, ModuleTextsLoader } from "@/shared/modules/types";
import { personalGuard, platformWhatsAppPermissions, whatsappPermissions } from "./access";
import { whatsappAgentProposalActions, whatsappAssistantGuard, whatsappAssistantRoutes } from "./assistant/routes";
import { botRoutes } from "./bot/routes";
import { broadcastsRoutes } from "./broadcasts/routes";
import { chatsRoutes } from "./chats/routes";
import { accountConsentGuard, AccountConsentSection, consentRoutes, consentUserDetailTabs } from "./consent/routes";
import { contactsRoutes } from "./contacts/routes";
import { numbersRoutes } from "./numbers/routes";
import { personalRoutes } from "./personal/routes";
import { phonesRoutes, phonesUsersActions } from "./phones/routes";
import { settingsRoutes } from "./settings/routes";
import { teamsRoutes } from "./teams/routes";
import { templatesRoutes } from "./templates/routes";

const AccountChatsSection = lazy(() => import("./personal/components/AccountChatsSection").then((module) => ({ default: module.AccountChatsSection })));

/** Las pantallas de Números: la tarjeta del Inicio y los pendientes llevan ahí. */
export const numbersPath = "/org/whatsapp/numeros";
/** El listado de Difusiones filtrado por pausadas: el pendiente «Difusiones pausadas» lleva ahí (Inicio-Org). */
const pausedBroadcastsPath = "/org/whatsapp/difusiones?status=Paused";

const numberPending = (kind: "numberReconnectRequired" | "numberRestricted" | "numberPaymentMissing") => ({
  kind,
  card: "whatsapp",
  groupKey: `whatsapp:home.pending.${kind}.group`,
  stateKey: `whatsapp:home.pending.${kind}.state`,
  actionKey: `whatsapp:home.pending.${kind}.action`,
  to: numbersPath,
  describe: (item: { subject?: string | null; targetId?: string | null }) => ({
    title: item.subject ?? "",
    to: item.targetId ? `${numbersPath}?numero=${encodeURIComponent(item.targetId)}` : numbersPath,
  }),
});

/** La sección «WhatsApp» de Plataforma › Configuración (Config-Plat-Base2): la ruta del back pide `platform.settings.manage`. */
const platformSettingsGuard: ModuleGuard = (me) => me.access === "platform" && me.effectivePermissions.platform.includes("platform.settings.manage") ? "allowed" : "forbidden";
const PlatformSettingsPart = lazy(() => import("./settings/components/PlatformWhatsAppSettingsPart").then((module) => ({ default: module.PlatformWhatsAppSettingsPart })));

// Cada área aporta su parte del namespace `whatsapp` y sus enums: así nadie pisa el archivo de otra. Llegan al pedirlos
// (KAN-91): el glob sin `eager` deja cada JSON fuera de la carga pública.
const localeFiles = import.meta.glob<ModuleTexts>(["./locales/*/*.json", "./locales/*/enums/*.json"], { import: "default" });
const areas = ["numbers", "chats", "contacts", "broadcasts", "bot", "teams", "templates", "personal", "phones", "settings", "assistant", "topics", "consent"] as const;
const enumAreas = areas.filter((area) => area !== "settings" && area !== "assistant" && area !== "topics" && area !== "consent");

function readLocale(file: string): Promise<ModuleTexts> {
  const load = localeFiles[file];
  if (!load) throw new Error(`Falta el archivo de textos ${file}`);
  return load();
}

const texts = (language: string): ModuleTextsLoader => async () => {
  const [common, ...parts] = await Promise.all([readLocale(`./locales/${language}/whatsapp.json`),
    ...areas.map((area) => readLocale(`./locales/${language}/${area}.json`))]);
  return { ...common, ...Object.fromEntries(areas.map((area, index) => [area, parts[index]])) };
};
const enums = (language: string): ModuleTextsLoader => async () =>
  (await Promise.all(enumAreas.map((area) => readLocale(`./locales/${language}/enums/${area}.json`))))
    .reduce<ModuleTexts>((all, part) => ({ ...all, ...part }), {});

export const whatsappRegistration: ModuleRegistration = {
  id: "whatsapp",
  catalogIcon: MessagesSquare,
  nameKey: "whatsapp:title",
  resources: {
    es: { whatsapp: texts("es"), enums: enums("es"), notifications: () => readLocale("./locales/es/notifications.json") },
    en: { whatsapp: texts("en"), enums: enums("en"), notifications: () => readLocale("./locales/en/notifications.json") },
  },
  permissions: { organization: whatsappPermissions, platform: platformWhatsAppPermissions },
  assistantActions: whatsappAgentProposalActions,
  notifications: [{
    kind: "assistantUnanswered", guard: whatsappAssistantGuard,
    describe: ({ params }, t) => {
      const count = Number(params.count);
      return { tone: "waiting", text: Number.isSafeInteger(count) && count > 0
        ? t("notifications:whatsapp.unanswered", { count }) : t("notifications:whatsapp.unansweredGeneric") };
    },
  }],
  account: [{ guard: personalGuard, Content: AccountChatsSection }, { guard: accountConsentGuard, Content: AccountConsentSection }],
  // El orden es el del menú: el panel WhatsApp (Chats, Contactos y Difusiones) y Administración › WhatsApp (Números, Bot,
  // Equipos, Plantillas y Configuración); en Plataforma, Consultas y su Administración; en el perfil personal, Mensajes.
  routes: [...chatsRoutes, ...contactsRoutes, ...broadcastsRoutes, ...whatsappAssistantRoutes, ...numbersRoutes, ...botRoutes, ...teamsRoutes, ...templatesRoutes,
    ...settingsRoutes, ...personalRoutes, ...consentRoutes, ...phonesRoutes],
  userDetailTabs: consentUserDetailTabs,
  pageActions: { users: phonesUsersActions },
  platformSettings: [{ placement: "section", guard: platformSettingsGuard, Part: PlatformSettingsPart }],
  businessHome: {
    cards: [{ key: "whatsapp", titleKey: "whatsapp:home.card.title", shortKey: "whatsapp:home.card.short", detailKey: "whatsapp:home.card.numbers", icon: WhatsAppIcon, to: numbersPath }],
    pending: [
      numberPending("numberReconnectRequired"),
      numberPending("numberRestricted"),
      numberPending("numberPaymentMissing"),
      {
        kind: "broadcastPaused", card: "whatsapp", groupKey: "whatsapp:home.pending.broadcastPaused.group",
        stateKey: "whatsapp:home.pending.broadcastPaused.state", actionKey: "whatsapp:home.pending.broadcastPaused.action",
        to: pausedBroadcastsPath,
        describe: (item) => ({ title: item.subject ?? "", to: pausedBroadcastsPath }),
      },
    ],
  },
};
