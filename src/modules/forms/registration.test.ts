import { describe, expect, it } from "vitest";
import type { MeResponse } from "@/shared/api/types";
import { businessWithoutPermissions, consumerWithoutOrganizations, platformOperator } from "@/test/mocks/currentUsers";
import { formsRegistration } from "./registration";

const business = (...organization: string[]): MeResponse => ({ ...businessWithoutPermissions, features: ["forms"],
  effectivePermissions: { ...businessWithoutPermissions.effectivePermissions, organization } });
const route = (path: string) => formsRegistration.routes.find((entry) => entry.path === path)!;

describe("registro de Formularios", () => {
  it("reserva Documentos y Pasar al formulario a quien puede leer respuestas", () => {
    for (const path of ["/org/formularios/documentos", "/org/formularios/documentos/:documentId/cargar"]) {
      expect(route(path).guard(business("formrecords.read"))).toBe("allowed");
      expect(route(path).guard(business("formrecords.create"))).toBe("forbidden");
      expect(route(path).guard(consumerWithoutOrganizations)).toBe("forbidden");
    }
  });

  it("reserva Armar con IA desde Documentos a quien puede leer la bandeja y diseñar formularios con el módulo activo", () => {
    const build = route("/org/formularios/documentos/:id/armar");
    const designer = { ...business("forms.manage", "formrecords.read"), features: ["forms", "assistant"] };
    expect(build.guard(designer)).toBe("allowed");
    expect(build.guard(business("forms.manage", "formrecords.read"))).toBe("unavailable");
    expect(build.guard({ ...business("formrecords.read"), features: designer.features })).toBe("forbidden");
    expect(build.guard({ ...business("forms.manage"), features: designer.features })).toBe("forbidden");
  });

  it("reserva los dos avisos de Documentos a quien puede leer respuestas en la organización activa", () => {
    for (const kind of ["documentsToReview", "documentsSuggestion"]) {
      const notice = formsRegistration.notifications?.find((entry) => entry.kind === kind);
      expect(notice?.guard?.(business("formrecords.read"))).toBe("allowed");
      expect(notice?.guard?.({ ...business("formrecords.read"), features: [] })).toBe("unavailable");
      expect(notice?.guard?.(business("forms.read"))).toBe("forbidden");
      expect(notice?.guard?.(consumerWithoutOrganizations)).toBe("forbidden");
    }
  });

  it("limita Biblioteca a Diseñar formularios en una organización donde Formularios está activo", () => {
    for (const path of ["/org/formularios/biblioteca", "/org/formularios/biblioteca/:id"]) {
      expect(route(path).guard(business("forms.manage"))).toBe("allowed");
      expect(route(path).guard(business("forms.read", "formcatalogs.manage"))).toBe("forbidden");
      expect(route(path).guard({ ...business("forms.manage"), features: [] })).toBe("unavailable");
      expect(route(path).guard(consumerWithoutOrganizations)).toBe("forbidden");
    }
    const library = route("/org/formularios/biblioteca");
    expect(library.navigation).toMatchObject({ placement: "panel", panelGroup: "catalogs", labelKey: "forms:nav.templateLibrary" });
    expect(formsRegistration.routes.indexOf(library)).toBeGreaterThan(formsRegistration.routes.indexOf(route("/org/formularios/catalogos")));
  });

  it("habilita la cola para quien decide y conserva el permiso de lectura en la pantalla completa", () => {
    const me = business("formapprovals.decide");
    expect(route("/org/formularios").guard(me)).toBe("allowed");
    expect(route("/org/formularios/:id/respuestas").guard(me)).toBe("allowed");
    expect(route("/org/formularios/:id/respuestas/:recordId/completa").guard(me)).toBe("forbidden");
    expect(route("/org/formularios/:id/tablero").guard(me)).toBe("forbidden");
    const approvals = formsRegistration.notifications?.find((notice) => notice.kind === "formApprovals");
    const ruleFailure = formsRegistration.notifications?.find((notice) => notice.kind === "ruleNoticeFailed");
    expect(approvals?.guard?.(me)).toBe("allowed");
    expect(ruleFailure?.guard?.(me)).toBe("forbidden");
    expect(ruleFailure?.guard?.(business("formrules.manage"))).toBe("allowed");
  });

  it("ubica Formularios que faltan después de Biblioteca y exige el permiso de diseño con Asistente activo", () => {
    const topics = route("/org/formularios/faltan");
    const designer = { ...business("forms.manage"), features: ["forms", "assistant"] };
    expect(topics.guard(designer)).toBe("allowed");
    expect(topics.guard({ ...designer, features: ["forms"] })).toBe("unavailable");
    expect(topics.guard({ ...designer, features: ["assistant"] })).toBe("unavailable");
    expect(topics.guard({ ...business("forms.read"), features: designer.features })).toBe("forbidden");
    expect(topics.navigation).toMatchObject({ placement: "panel", panelGroup: "catalogs" });
    expect(formsRegistration.routes.indexOf(topics)).toBeGreaterThan(formsRegistration.routes.indexOf(route("/org/formularios/biblioteca")));
  });

  it("instala Formularios, Respuestas, Tablero, Reglas, Catálogos y Datos de las personas con sus permisos en Empresa", () => {
    expect(formsRegistration.routes.map((entry) => [entry.access, entry.path])).toEqual([
      ["business", "/org/formularios"],
      ["business", "/org/formularios/documentos"],
      ["business", "/org/formularios/documentos/:id/armar"],
      ["business", "/org/formularios/documentos/:documentId/cargar"],
      ["business", "/org/formularios/nuevo"],
      ["business", "/org/formularios/:id"],
      ["business", "/org/formularios/:id/respuestas"],
      ["business", "/org/formularios/:id/cargar"],
      ["business", "/org/formularios/:id/respuestas/:recordId/completa"],
      ["business", "/org/formularios/:id/tablero"],
      ["business", "/org/formularios/:id/reglas"],
      ["business", "/org/formularios/:id/sugerencias"],
      ["business", "/org/formularios/:id/pdf"],
      ["business", "/org/formularios/catalogos"],
      ["business", "/org/formularios/catalogos/nuevo"],
      ["business", "/org/formularios/catalogos/:id"],
      ["business", "/org/formularios/biblioteca"],
      ["business", "/org/formularios/biblioteca/:id"],
      ["business", "/org/formularios/faltan"],
      ["business", "/org/formularios/configuracion"],
      ["platform", "/plataforma/formularios/configuracion"],
      ["business", "/org/datos-de-las-personas"],
      ["platform", "/plataforma/formularios"],
      ["platform", "/plataforma/formularios/categorias"],
      ["platform", "/plataforma/formularios/:id"],
      ["platform", "/plataforma/formularios/:id/catalogos/:catalogRef"],
      ["platform", "/plataforma/formularios/:id/pdf"],
    ]);
    expect(formsRegistration.permissions).toEqual({
      organization: [
        "forms.read",
        "forms.manage",
        "forms.publish",
        "formrecords.create",
        "formrecords.read",
        "formrecords.export",
        "formrecords.correct",
        "formcatalogs.read",
        "formcatalogs.manage",
        "formpersondata.manage",
        "formrules.manage",
        "formapprovals.decide",
        "formsuggestions.manage",
      ],
      platform: ["platform.formtemplates.manage"],
    });
    expect(Object.keys(formsRegistration.resources?.es ?? {})).toEqual(["forms", "formsLibrary", "formsTopics", "enums", "notifications"]);
    expect(Object.keys(formsRegistration.resources?.en ?? {})).toEqual(["forms", "formsLibrary", "formsTopics", "enums", "notifications"]);
  });

  it("muestra Configuración en Administración con el permiso de su acceso", () => {
    const organization = route("/org/formularios/configuracion");
    expect(organization.navigation?.placement).toBe("administration");
    expect(organization.guard(business("forms.read"))).toBe("allowed");
    expect(organization.guard(business("formrecords.read"))).toBe("forbidden");
    expect(organization.guard({ ...business("forms.read"), features: [] })).toBe("unavailable");
    const platform = route("/plataforma/formularios/configuracion");
    expect(platform.navigation?.placement).toBe("administration");
    expect(platform.guard({ ...platformOperator, effectivePermissions: { organization: [], companies: {}, platform: ["platform.settings.read"] } })).toBe("forbidden");
    expect(platform.guard({ ...platformOperator, effectivePermissions: { organization: [], companies: {}, platform: ["platform.settings.manage"] } })).toBe("allowed");
    expect(platform.guard(business("forms.manage"))).toBe("forbidden");
  });

  it("los listados y fichas piden su permiso de lectura; los nuevos, diseñar/administrar; nunca roles", () => {
    const listRoute = route("/org/formularios");
    expect(listRoute.guard(business("forms.read"))).toBe("allowed");
    expect(listRoute.guard(business("formrecords.read"))).toBe("allowed");
    expect(listRoute.guard(business("formrecords.export"))).toBe("allowed");
    expect(listRoute.guard({ ...business("forms.read"), features: [] })).toBe("unavailable");
    expect(listRoute.guard({ ...business("formrecords.read"), features: [] })).toBe("unavailable");
    expect(listRoute.guard(business())).toBe("forbidden");
    expect(listRoute.guard(business("formcatalogs.read"))).toBe("forbidden");
    expect(listRoute.guard({ ...business(), permissions: ["forms.read"] })).toBe("forbidden");

    const designRoute = route("/org/formularios/:id");
    expect(designRoute.guard(business("forms.read"))).toBe("allowed");
    expect(designRoute.guard(business("formrecords.read"))).toBe("forbidden");
    expect(designRoute.guard({ ...business("forms.read"), features: [] })).toBe("unavailable");
    expect(designRoute.guard(business())).toBe("forbidden");
    expect(designRoute.guard(business("formcatalogs.read"))).toBe("forbidden");
    expect(designRoute.guard({ ...business(), permissions: ["forms.read"] })).toBe("forbidden");

    for (const path of [
      "/org/formularios/:id/respuestas",
      "/org/formularios/:id/respuestas/:recordId/completa",
      "/org/formularios/:id/tablero",
    ]) {
      expect(route(path).guard(business("formrecords.read"))).toBe("allowed");
      expect(route(path).guard(business("formrecords.export"))).toBe("allowed");
      expect(route(path).guard(business("forms.read"))).toBe("forbidden");
      expect(route(path).guard({ ...business("formrecords.read"), features: [] })).toBe("unavailable");
      expect(route(path).guard(business())).toBe("forbidden");
      expect(route(path).guard({ ...business(), permissions: ["formrecords.read"] })).toBe("forbidden");
    }

    const createFormRoute = route("/org/formularios/nuevo");
    expect(createFormRoute.guard(business("forms.read"))).toBe("forbidden");
    expect(createFormRoute.guard(business("forms.read", "forms.publish"))).toBe("forbidden");
    expect(createFormRoute.guard(business("forms.read", "forms.manage"))).toBe("allowed");
    expect(createFormRoute.guard({ ...business("forms.manage"), features: [] })).toBe("unavailable");

    const entryRoute = route("/org/formularios/:id/cargar");
    expect(entryRoute.guard(business("formrecords.create"))).toBe("allowed");
    expect(entryRoute.guard(business("formrecords.read"))).toBe("forbidden");
    expect(entryRoute.guard({ ...business("formrecords.create"), features: [] })).toBe("unavailable");
    const rulesRoute = route("/org/formularios/:id/reglas");
    expect(rulesRoute.guard(business("formrules.manage"))).toBe("allowed");
    expect(rulesRoute.guard(business("forms.manage", "formrecords.read"))).toBe("forbidden");
    expect(rulesRoute.guard({ ...business("formrules.manage"), features: [] })).toBe("unavailable");
    const suggestionsRoute = route("/org/formularios/:id/sugerencias");
    expect(suggestionsRoute.guard(business("formsuggestions.manage"))).toBe("allowed");
    expect(suggestionsRoute.guard(business("formrules.manage"))).toBe("forbidden");
    const pdfRoute = route("/org/formularios/:id/pdf");
    expect(pdfRoute.guard(business("formrules.manage"))).toBe("allowed");
    expect(pdfRoute.guard(business("formrecords.read"))).toBe("forbidden");

    for (const path of ["/org/formularios/catalogos", "/org/formularios/catalogos/:id"]) {
      expect(route(path).guard(business("formcatalogs.read"))).toBe("allowed");
      expect(route(path).guard({ ...business("formcatalogs.read"), features: [] })).toBe("unavailable");
      expect(route(path).guard(business())).toBe("forbidden");
      expect(route(path).guard({ ...business(), permissions: ["formcatalogs.read"] })).toBe("forbidden");
    }
    const create = route("/org/formularios/catalogos/nuevo");
    expect(create.guard(business("formcatalogs.read"))).toBe("forbidden");
    expect(create.guard(business("formcatalogs.read", "formcatalogs.manage"))).toBe("allowed");
    expect(create.guard({ ...business("formcatalogs.manage"), features: [] })).toBe("unavailable");
  });

  it("«Datos de las personas» va en Administración, con `formpersondata.manage` y la feature (E16)", () => {
    const personData = route("/org/datos-de-las-personas");
    expect(personData.navigation).toMatchObject({ placement: "administration", labelKey: "forms:nav.personData" });
    expect(personData.guard(business("formpersondata.manage"))).toBe("allowed");
    expect(personData.guard({ ...business("formpersondata.manage"), features: [] })).toBe("unavailable");
    expect(personData.guard(business("formcatalogs.manage", "users.manage"))).toBe("forbidden");
    expect(personData.guard({ ...business(), permissions: ["formpersondata.manage"] })).toBe("forbidden");
  });

  it("Personal no entra y Plataforma no entra a las rutas de Empresa", () => {
    for (const entry of formsRegistration.routes) {
      expect(entry.guard({ ...consumerWithoutOrganizations, features: ["forms"] })).toBe("forbidden");
      if (entry.access === "business") expect(entry.guard({ ...platformOperator, features: ["forms"] })).toBe("forbidden");
    }
  });
});
