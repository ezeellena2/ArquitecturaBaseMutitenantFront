import { Sparkles } from "lucide-react";
import { describe, expect, it } from "vitest";
import { permissionsOf } from "@/auth/usePermissions";
import { businessNavigation } from "@/layouts/navigation/business";
import { personalNavigation } from "@/layouts/navigation/personal";
import { platformNavigationWithHome } from "@/layouts/navigation/platform";
import { composeNavigation } from "@/layouts/navigation/useNavigation";
import { visibleNavigation } from "@/layouts/navigation/visible";
import type { MeResponse } from "@/shared/api/types";
import type { ModuleRegistration } from "@/shared/modules/types";
import { whatsappRegistration } from "./registration";
import { whatsappMember, whatsappOperator, whatsappOwner, whatsappPerson } from "./test/support";

const StubPage = () => null;
const allow = () => "allowed" as const;

// Módulo sintético con entradas en barra del teléfono y Administración: prueba el orden relativo de WhatsApp
// sin acoplar este test al módulo opcional del Asistente (al quitar Assistant, WhatsApp sigue compilando).
const companionModule: ModuleRegistration = {
  id: "companion",
  routes: [
    {
      access: "business",
      path: "/org/companion/configuracion",
      guard: allow,
      Page: StubPage,
      navigation: { labelKey: "companion:settings.title", icon: Sparkles, placement: "administration", section: { labelKey: "companion:title", icon: Sparkles } },
    },
    { access: "consumer", path: "/companion", guard: allow, Page: StubPage, navigation: { labelKey: "companion:title", icon: Sparkles, placement: "phone" } },
    { access: "business", path: "/org/companion", guard: allow, Page: StubPage, navigation: { labelKey: "companion:title", icon: Sparkles, placement: "phone" } },
    { access: "platform", path: "/plataforma/companion", guard: allow, Page: StubPage, navigation: { labelKey: "companion:title", icon: Sparkles, placement: "phone" } },
  ],
};

const modulesWithCompanion = [whatsappRegistration, companionModule];
const paths = (links: readonly { path: string }[] | undefined) => links?.map((link) => link.path);
const compose = (
  base: Parameters<typeof composeNavigation>[0],
  me: MeResponse,
  modules: readonly ModuleRegistration[] = modulesWithCompanion,
) => {
  const permissions = permissionsOf(me);
  return visibleNavigation(composeNavigation(base, me.access, me, permissions, modules), permissions);
};

describe("navegación de WhatsApp con su registro real", () => {
  it("la Dueña ve el panel WhatsApp, Administración › WhatsApp y la barra de M-WA-Menu", () => {
    const nav = compose(businessNavigation, whatsappOwner);
    expect(nav.panels?.map((panel) => [panel.labelKey, paths(panel.links)])).toEqual([["whatsapp:title", ["/org/whatsapp/chats", "/org/whatsapp/contactos", "/org/whatsapp/difusiones"]]]);
    expect(paths(nav.administration?.sections?.find((section) => section.labelKey === "whatsapp:title")?.links))
      .toEqual(["/org/whatsapp/numeros", "/org/whatsapp/bot", "/org/whatsapp/equipos", "/org/whatsapp/plantillas", "/org/whatsapp/configuracion"]);
    // M-WA-Menu: Inicio, módulo previo en teléfono, Chats, Contactos y Más; Difusiones va en Más › WhatsApp, antes de su Administración.
    expect(nav.bottomSections?.map((section) => section.link.path)).toEqual(["/org", "/org/companion", "/org/whatsapp/chats", "/org/whatsapp/contactos"]);
    expect(nav.administration?.sections?.filter((section) => section.moreGroup).map((section) => section.labelKey)).toEqual(["whatsapp:title", "companion:title"]);
  });

  it("cada opción pide su permiso: quien solo atiende internos ve Chats y nada de Administración", () => {
    const nav = compose(businessNavigation, whatsappMember("whatsapp.internal"));
    expect(nav.panels?.map((panel) => paths(panel.links))).toEqual([["/org/whatsapp/chats"]]);
    expect(nav.administration?.sections?.find((section) => section.labelKey === "whatsapp:title")).toBeUndefined();
    expect(compose(businessNavigation, { ...whatsappOwner, features: [] }).panels).toBeUndefined();
  });

  it("Plataforma: «WhatsApp» directo a Consultas y «Consultas» al final de la barra (Plat-WA-Chats, M-Mas-Plat)", () => {
    const nav = compose(platformNavigationWithHome, whatsappOperator());
    expect(paths(nav.links)).toEqual(["/plataforma", "/plataforma/whatsapp"]);
    expect(nav.bottomSections?.map((section) => section.link.path)).toEqual(["/plataforma/organizaciones", "/plataforma/companion", "/plataforma/cuentas", "/plataforma/whatsapp"]);
    expect(nav.bottomSections?.at(-1)?.link.phoneLabelKey).toBe("whatsapp:nav.consultations");
    expect(paths(nav.administration?.sections?.find((section) => section.labelKey === "whatsapp:title")?.links))
      .toEqual(["/plataforma/whatsapp/numero", "/plataforma/whatsapp/bot", "/plataforma/whatsapp/equipos", "/plataforma/whatsapp/plantillas"]);
    expect(paths(compose(platformNavigationWithHome, whatsappOperator("platform.whatsapp.manage")).links)).toEqual(["/plataforma"]);
  });

  it("el perfil personal suma «Mensajes» entre Inicio y Mi cuenta, y en la barra después del módulo previo (WA-Mensajes)", () => {
    const nav = compose(personalNavigation, whatsappPerson);
    expect(paths(nav.links)).toEqual(["/", "/mensajes", "/cuenta"]);
    expect(nav.bottomSections?.map((section) => section.link.path)).toEqual(["/", "/companion", "/mensajes"]);
  });

  it("compone su navegación también cuando WhatsApp es el único módulo instalado", () => {
    const orgNav = compose(businessNavigation, whatsappOwner, [whatsappRegistration]);
    expect(orgNav.bottomSections?.map((section) => section.link.path)).toEqual(["/org", "/org/whatsapp/chats", "/org/whatsapp/contactos"]);

    const platformNav = compose(platformNavigationWithHome, whatsappOperator(), [whatsappRegistration]);
    expect(platformNav.bottomSections?.map((section) => section.link.path)).toEqual(["/plataforma/organizaciones", "/plataforma/cuentas", "/plataforma/whatsapp"]);

    const personalNav = compose(personalNavigation, whatsappPerson, [whatsappRegistration]);
    expect(personalNav.bottomSections?.map((section) => section.link.path)).toEqual(["/", "/mensajes"]);
  });
});
