import { describe, expect, it } from "vitest";
import type { AssistantLinkResponse, AssistantRouteKey } from "@/modules/assistant/api/types";
import { moduleLinkPath, resolveAssistantLink } from "./assistantLinks";

const context = { scope: { access: "platform" as const, userId: "u", tenantId: null }, hasPermission: () => true };
const link = (routeKey: AssistantRouteKey): AssistantLinkResponse => ({ routeKey, parameters: {}, query: {}, labelKey: "untrusted.label" });
describe("enlaces del asistente", () => {
  it("rechaza rutas desconocidas, otro acceso, falta de permiso e identificadores inválidos", () => {
    expect(resolveAssistantLink(link("constructor" as AssistantRouteKey), context)).toBeNull();
    expect(resolveAssistantLink(link("business.users"), context)).toBeNull();
    expect(resolveAssistantLink(link("platform.accounts"), { ...context, hasPermission: () => false })).toBeNull();
    expect(resolveAssistantLink({ ...link("platform.accounts"), parameters: { userId: "../settings" } }, context)).toBeNull();
  });
  it("recuperaciones siempre enlaza al listado y traduce estados del contrato", () => {
    expect(resolveAssistantLink({ ...link("platform.recoveries"), parameters: { recoveryId: "anything" }, query: { status: "Pending" } }, context)?.to).toBe("/plataforma/recuperaciones?status=Pending");
    expect(resolveAssistantLink({ ...link("platform.organizations"), query: { status: "Pending" } }, context)?.to).toBe("/plataforma/organizaciones?status=PendingApproval");
    expect(resolveAssistantLink({ ...link("business.users"), query: { status: "Pending" } }, { ...context, scope: { ...context.scope, access: "business" } })?.to).toBe("/org/usuarios?state=Invited");
  });
  it("la pantalla de un módulo se nombra para comprobar que esté registrada y permitida; la del núcleo, no", () => {
    expect(moduleLinkPath("business.forms")).toBe("/org/formularios");
    expect(moduleLinkPath("business.forms.catalogs")).toBe("/org/formularios/catalogos");
    expect(moduleLinkPath("business.forms.persondata")).toBe("/org/datos-de-las-personas");
    expect(moduleLinkPath("platform.assistant.usage")).toBe("/plataforma/asistente/uso");
    expect(moduleLinkPath("business.users")).toBeNull();
    expect(moduleLinkPath("constructor" as AssistantRouteKey)).toBeNull();
  });
  it("la lista de formularios pide «Ver formularios» y lleva su propio texto, aparte de los de sus pantallas hijas", () => {
    const business = { ...context, scope: { ...context.scope, access: "business" as const } };
    expect(resolveAssistantLink(link("business.forms"), business)).toEqual({ to: "/org/formularios", labelKey: "links.business.forms.list" });
    expect(resolveAssistantLink(link("business.forms"), { ...business, hasPermission: (permission) => permission !== "forms.read" })).toBeNull();
  });
  it("la configuración de Formularios pide permiso de lectura y se comprueba como ruta del módulo", () => {
    const business = { ...context, scope: { ...context.scope, access: "business" as const } };
    const settings = link("business.forms.settings");
    expect(moduleLinkPath(settings.routeKey)).toBe("/org/formularios/configuracion");
    expect(resolveAssistantLink(settings, { ...business, hasPermission: (permission) => permission === "forms.read" }))
      .toEqual({ to: "/org/formularios/configuracion", labelKey: "links.business.forms.settings" });
    expect(resolveAssistantLink(settings, { ...business, hasPermission: () => false })).toBeNull();
  });
  it("no usa labelKey del servidor y codifica la búsqueda", () => {
    const result = resolveAssistantLink({ ...link("platform.accounts"), query: { search: "a&x=1" } }, context);
    expect(result).toEqual({ to: "/plataforma/cuentas?search=a%26x%3D1", labelKey: "links.platform.accounts" });
  });
  it("abre Atención en su pestaña y comprueba la ruta y el permiso de WhatsApp", () => {
    const business = { ...context, scope: { ...context.scope, access: "business" as const } };
    const attention = link("business.whatsapp.attention");
    expect(moduleLinkPath(attention.routeKey)).toBe("/org/whatsapp/asistentes");
    expect(resolveAssistantLink(attention, { ...business, hasPermission: (permission) => permission === "whatsapp.manage" }))
      .toEqual({ to: "/org/whatsapp/asistentes?tab=atencion", labelKey: "links.business.whatsapp.attention" });
    expect(resolveAssistantLink(attention, { ...business, hasPermission: () => false })).toBeNull();
  });
  it("una organización personal exige membresía y flujo real inyectado; no inventa página", () => {
    const id = "12345678-1234-1234-1234-123456789abc";
    const personal = { ...context, scope: { ...context.scope, access: "consumer" as const }, organizationIds: [id], onOpenOrganization: () => {} };
    expect(resolveAssistantLink(link("personal.organizations"), personal)).toBeNull();
    expect(resolveAssistantLink({ ...link("personal.organizations"), parameters: { tenantId: id } }, personal)).toEqual({ organizationId: id, labelKey: "links.personal.organizations" });
    expect(resolveAssistantLink({ ...link("personal.organizations"), parameters: { tenantId: id } }, { ...personal, organizationIds: [] })).toBeNull();
  });
});
