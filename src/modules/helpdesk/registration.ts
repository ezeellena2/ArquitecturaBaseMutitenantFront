import { Headset, SlidersHorizontal } from "lucide-react";
import { lazy } from "react";
import type { ModuleRegistration } from "@/shared/modules/types";
import { helpdeskAccess, platformHelpdeskAccess, platformSettingsAccess, requestAccess } from "./access";
import { noticePreferencesPath, helpdeskPath, newRequestPath, requestRoute, platformHelpdeskPath, platformRequestRoute, platformHelpdeskSettingsPath } from "./paths";

const Review = lazy(() => import("./components/RequestReview").then(module => ({ default: module.RequestReview })));
const Report = lazy(() => import("./components/RequestDraftHost").then(module => ({ default: module.RequestDraftHost })));
const Preferences = lazy(() => import("./pages/NoticePreferencesPage").then(module => ({ default: module.NoticePreferencesPage })));
const Requests = lazy(() => import("./pages/HelpdeskPage").then(module => ({ default: module.HelpdeskPage })));
const Create = lazy(() => import("./pages/NewRequestPage").then(module => ({ default: module.NewRequestPage })));
const Inbox = lazy(() => import("./pages/PlatformHelpdeskPage").then(module => ({ default: module.PlatformHelpdeskPage })));
const Settings = lazy(() => import("./pages/PlatformHelpdeskSettingsPage").then(module => ({ default: module.PlatformHelpdeskSettingsPage })));

/** Una sola declaración para las direcciones, los textos bajo demanda y las entradas de cada acceso. */
export const helpdeskRegistration: ModuleRegistration = {
  id: "helpdesk",
  nameKey: "helpdesk:title",
  catalogIcon: Headset,
  assistantActions: [{ action: "helpdesk.create@2", href: () => newRequestPath, Review,
    appliedHref: () => helpdeskPath, reviewHref: helpdeskPath },
  { action: "helpdesk.settings.edit@1", href: () => platformHelpdeskSettingsPath, appliedHref: () => platformHelpdeskSettingsPath }],
  serverError: { guard: requestAccess, labelKey: "helpdesk:report", Content: Report, draftPath: newRequestPath },
  resources: {
    es: {
      helpdeskNotices: () => import("./locales/es/noticePreferences.json").then(module => module.default),
      helpdesk: () => import("./locales/es/helpdesk.json").then(module => module.default),
      helpdeskRequests: () => import("./locales/es/requests.json").then(module => module.default),
      helpdeskNew: () => import("./locales/es/newRequest.json").then(module => module.default),
      platformHelpdesk: () => import("./locales/es/platformHelpdesk.json").then(module => module.default),
      notifications: () => import("./locales/es/notifications.json").then(module => module.default),
    },
    en: {
      helpdeskNotices: () => import("./locales/en/noticePreferences.json").then(module => module.default),
      helpdesk: () => import("./locales/en/helpdesk.json").then(module => module.default),
      helpdeskRequests: () => import("./locales/en/requests.json").then(module => module.default),
      helpdeskNew: () => import("./locales/en/newRequest.json").then(module => module.default),
      platformHelpdesk: () => import("./locales/en/platformHelpdesk.json").then(module => module.default),
      notifications: () => import("./locales/en/notifications.json").then(module => module.default),
    },
  },
  permissions: { organization: ["helpdesk.request", "helpdesk.readall", "helpdesk.delete"], platform: ["platform.helpdesk.read", "platform.helpdesk.manage"] },
  pageActions: { notifications: [{ labelKey: "helpdesk:preferences", to: noticePreferencesPath, guard: requestAccess }] },
  notifications: [{
    kind: "helpdeskUpdates",
    guard: requestAccess,
    describe: (_item, t) => ({ text: t("notifications:helpdeskUpdates"), tone: "waiting" }),
  }, {
    kind: "helpdeskDeliveryDelayed",
    guard: platformHelpdeskAccess,
    describe: (_item, t) => ({ text: t("notifications:helpdeskDeliveryDelayed"), tone: "waiting" }),
  }],
  routes: [
    { access: "business", path: noticePreferencesPath, guard: requestAccess, Page: Preferences },
    { access: "business", path: helpdeskPath, guard: helpdeskAccess, Page: Requests,
      navigation: { placement: "footer", labelKey: "helpdesk:title", icon: Headset } },
    { access: "business", path: newRequestPath, guard: requestAccess, Page: Create },
    { access: "business", path: requestRoute, guard: helpdeskAccess, Page: Requests },
    { access: "platform", path: platformHelpdeskPath, guard: platformHelpdeskAccess, Page: Inbox,
      navigation: { placement: "management", labelKey: "helpdesk:title", icon: Headset } },
    { access: "platform", path: platformRequestRoute, guard: platformHelpdeskAccess, Page: Inbox },
    { access: "platform", path: platformHelpdeskSettingsPath, guard: platformSettingsAccess, Page: Settings,
      navigation: { placement: "administration", labelKey: "helpdesk:settings", panelHeading: "navigation.groups.settings", panelLabelKey: "navigation.groups.support", icon: SlidersHorizontal } },
  ],
};
