import { describe, expect, it } from "vitest";
import { moduleComposition } from "@/app/moduleComposition";
import { permissionsOf } from "@/auth/usePermissions";
import { businessNavigation } from "@/layouts/navigation/business";
import { platformNavigation } from "@/layouts/navigation/platform";
import { composeNavigation } from "@/layouts/navigation/useNavigation";
import { visibleNavigation } from "@/layouts/navigation/visible";
import type { MeResponse } from "@/shared/api/types";
import i18n from "@/shared/i18n";
import { businessE6Admin, platformOperator } from "@/test/mocks/currentUsers";

const business = (...organization: string[]): MeResponse => ({
  ...businessE6Admin, features: ["helpdesk"],
  effectivePermissions: { organization, platform: [], companies: {} },
});
function navigation(me: MeResponse) {
  const permissions = permissionsOf(me);
  return visibleNavigation(composeNavigation(me.access === "platform" ? platformNavigation : businessNavigation,
    me.access, me, permissions, moduleComposition), permissions);
}
const guard = (path: string, me: MeResponse) => moduleComposition.flatMap(module => module.routes)
  .find(route => route.path === path)?.guard(me);

describe("Soporte · navegación según acceso", () => {
  it("declara el permiso de borrado de K2 sin conceder la campana de participante", () => {
    const helpdesk = moduleComposition.find(module => module.id === "helpdesk");
    expect(helpdesk?.permissions?.organization).toContain("helpdesk.delete");
    const notice = helpdesk?.notifications?.find(item => item.kind === "helpdeskUpdates");
    expect(notice?.guard?.(business("helpdesk.delete", "helpdesk.readall"))).toBe("forbidden");
  });

  it("restringe novedades a quien puede pedir ayuda y omite toda información privada en ambos idiomas", () => {
    const row = { id: "helpdeskUpdates:1:2:3", kind: "helpdeskUpdates", params: { title: "Título reservado" },
      occurredAtUtc: "2026-12-29T13:00:00Z", link: "/org/soporte/1", read: false };
    const notice = moduleComposition.flatMap(module => module.notifications ?? []).find(item => item.kind === row.kind);
    expect(notice?.guard?.(business("helpdesk.request"))).toBe("allowed");
    expect(notice?.guard?.(business("helpdesk.readall"))).toBe("forbidden");
    expect(notice?.guard?.({ ...business("helpdesk.request"), features: [] })).toBe("unavailable");
    expect(notice?.guard?.(platformOperator)).toBe("forbidden");
    expect(notice?.describe(row, i18n.getFixedT("es"), String).text).toBe("Hay novedades en un pedido de soporte.");
    expect(notice?.describe(row, i18n.getFixedT("en"), String).text).toBe("There are updates on a support request.");
  });

  it("avisa la demora sin contenido privado solo a quien puede consultar la bandeja", () => {
    const row = { id: "helpdeskDeliveryDelayed:1", kind: "helpdeskDeliveryDelayed", params: { title: "Texto reservado" },
      occurredAtUtc: "2026-12-29T13:00:00Z", link: "/plataforma/soporte/1", read: false };
    const notice = moduleComposition.flatMap(module => module.notifications ?? []).find(item => item.kind === row.kind);
    const me = { ...platformOperator, moduleCapabilities: [{ key: "helpdesk", available: true, canConfigure: false, canReadUsage: false }],
      effectivePermissions: { organization: [], companies: {}, platform: ["platform.helpdesk.read"] } };
    expect(notice?.guard?.(me)).toBe("allowed");
    expect(notice?.guard?.(business("helpdesk.readall"))).toBe("forbidden");
    expect(notice?.guard?.({ ...me, moduleCapabilities: [] })).toBe("unavailable");
    me.effectivePermissions.platform = ["platform.settings.manage"];
    expect(notice?.guard?.(me)).toBe("forbidden");
    expect(notice?.describe(row, i18n.getFixedT("es"), String)).toEqual({
      text: "Un pedido de Soporte lleva más de una hora sin llegar a Jira.", tone: "waiting",
    });
    expect(notice?.describe(row, i18n.getFixedT("en"), String).text)
      .toBe("A support request has been waiting for delivery to Jira for over an hour.");
  });

  it.each(["helpdesk.request", "helpdesk.readall"])("con %s hay una entrada al pie y en Más, sin ocupar la barra", permission => {
    const me = business(permission);
    const nav = navigation(me);
    expect(nav.links.filter(item => item.footer).map(item => item.path)).toEqual(["/org/soporte"]);
    expect(nav.moreLinks?.map(item => item.path)).toContain("/org/soporte");
    expect((nav.bottomSections ?? []).map(item => item.link.path)).not.toContain("/org/soporte");
    expect(guard("/org/soporte/nuevo", me)).toBe(permission === "helpdesk.request" ? "allowed" : "forbidden");
    expect(guard("/org/soporte/:id", me)).toBe("allowed");
  });

  it("oculta listado y alta sin permiso, al apagarlo y al retirar el módulo", () => {
    for (const me of [business(), { ...business("helpdesk.request"), features: [] }]) {
      const nav = navigation(me);
      expect(nav.links.some(item => item.footer)).toBe(false);
      expect(nav.moreLinks?.some(item => item.path === "/org/soporte")).toBe(false);
      expect(guard("/org/soporte/nuevo", me)).not.toBe("allowed");
    }
    const me = business("helpdesk.request");
    expect(composeNavigation(businessNavigation, "business", me, permissionsOf(me), []).links.some(item => item.footer)).toBe(false);
  });

  it("separa Gestión y Administración y no ofrece rutas si falta la instalación", () => {
    const me = { ...platformOperator, moduleCapabilities: [{ key: "helpdesk", available: true, canConfigure: true, canReadUsage: false }],
      effectivePermissions: { organization: [], companies: {}, platform: ["platform.helpdesk.read"] } };
    expect(navigation(me).management?.links.map(link => link.path)).toContain("/plataforma/soporte");
    expect(navigation(me).administration?.links.some(link => link.labelKey === "helpdesk:settings")).not.toBe(true);
    expect(guard("/plataforma/soporte", { ...me, moduleCapabilities: [] })).toBe("unavailable");
    me.effectivePermissions.platform = ["platform.settings.manage"];
    expect(navigation(me).management?.links.some(link => link.path === "/plataforma/soporte")).not.toBe(true);
    expect(navigation(me).administration?.links.map(link => link.path)).toContain("/plataforma/configuracion/soporte");
    const readOnly = { ...me, moduleCapabilities: me.moduleCapabilities.map(item => ({ ...item, canConfigure: false })) };
    expect(guard("/plataforma/configuracion/soporte", readOnly)).not.toBe("allowed");
  });
});
