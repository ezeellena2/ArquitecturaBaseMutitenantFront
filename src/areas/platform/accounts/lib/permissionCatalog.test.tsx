import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { moduleComposition } from "@/app/moduleComposition";
import { platformPermissions } from "@/auth/usePermissions";
import { changeCulture, configureI18n } from "@/shared/i18n";
import { ModuleRegistryProvider } from "@/shared/modules/ModuleRegistry";
import es from "@/locales/es/platformAccounts.json";
import en from "@/locales/en/platformAccounts.json";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { renderWithProviders } from "@/test/utils/renderWithProviders";
import { AccountPermissionsTab } from "../tabs/AccountPermissionsTab";
import i18n from "i18next";
import { platformPermissionsFixture } from "@/test/mocks/platformPermissions";
import { platformPermissionCatalog, platformPermissionGroups } from "./permissionCatalog";

beforeEach(async () => {
  await configureI18n(referenceDataFixture().cultures);
  await changeCulture("es-AR");
  await i18n.loadNamespaces("integrations");
  await i18n.loadNamespaces("forms");
  await i18n.loadNamespaces("helpdesk");
});

// R03 (ADR 0048): los permisos de un operador son los del núcleo y los de los módulos instalados, con los textos del módulo.
describe("catálogo de permisos de un operador", () => {
  it("con los módulos instalados son veintitrés, en el orden de Cuenta-Plat", () => {
    const codes = platformPermissionCatalog(moduleComposition).map((permission) => permission.code);
    expect(codes).toHaveLength(23);
    expect(codes).toEqual(platformPermissionsFixture().map(({ code }) => code));
    expect(codes.slice(0, 11)).toEqual(platformPermissions.filter((code) => !code.startsWith("platform.settings.")));
    expect(codes.slice(-2)).toEqual(["platform.settings.read", "platform.settings.manage"]);
    expect(codes).toEqual(expect.arrayContaining(["platform.whatsapp.manage", "platform.whatsapp.attend", "platform.assistant.use", "platform.assistant.configure", "platform.assistant.read"]));
    expect(codes).toContain("platform.jobs.read");
    expect(codes).toContain("platform.formtemplates.manage");
  });

  it("sin un módulo, sus permisos no aparecen y el núcleo no tiene textos suyos", async () => {
    const withoutModules = moduleComposition.filter((module) => module.id !== "whatsapp" && module.id !== "forms" && module.id !== "helpdesk");
    const registered = platformPermissionCatalog(withoutModules).map((permission) => permission.code);
    expect(registered.some((code) => code.startsWith("platform.whatsapp.") || code === "platform.formtemplates.manage")).toBe(false);
    expect(registered).not.toContain("platform.helpdesk.read");
    expect(registered).not.toContain("platform.helpdesk.manage");
    expect(platformPermissionCatalog([]).map((permission) => permission.code)).toEqual([...platformPermissions]);
    for (const catalog of [es.permissions, en.permissions]) expect(Object.keys(catalog).sort()).toEqual([...platformPermissions].sort());

    renderWithProviders(<ModuleRegistryProvider value={withoutModules}>
      <AccountPermissionsTab permissions={["platform.whatsapp.attend", "platform.formtemplates.manage", "platform.helpdesk.read"]} />
    </ModuleRegistryProvider>);
    // Sin el módulo, la ficha no nombra sus permisos ni su área, aunque el operador los tenga guardados.
    expect(await screen.findByRole("table", { name: "Permisos" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Abrir o cerrar WhatsApp" })).not.toBeInTheDocument();
    expect(screen.queryByText("Atender consultas")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Abrir o cerrar Formularios" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Abrir o cerrar Soporte de Plataforma" })).not.toBeInTheDocument();
    expect(screen.queryByText("Ver la bandeja de Soporte")).not.toBeInTheDocument();
  });

  // 260 (Cuentas-Base2 y Cuenta-Plat-Base2): las áreas, en el orden del catálogo, con los nombres del front y, del back, solo
  // lo que incluye cada permiso y si quien pide lo puede dar.
  it("arma las áreas de un operador con lo incluido y lo que se puede dar", () => {
    const server = platformPermissionsFixture(["platform.settings.manage", "platform.helpdesk.read", "platform.helpdesk.manage"]);
    const groups = platformPermissionGroups(platformPermissionCatalog(moduleComposition), server, i18n.t);
    expect(groups.map((group) => group.name)).toEqual(["Organizaciones", "Cuentas", "Recuperaciones", "Documentos legales", "Operadores", "Auditoría", "Trabajos", "Módulos", "WhatsApp", "Formularios", "Asistente", "Integraciones", "Soporte de Plataforma", "Configuración"]);
    expect(groups.find((group) => group.area === "platform.helpdesk")?.permissions).toEqual([{
      code: "platform.helpdesk.read", name: "Ver la bandeja de Soporte", includes: [], grantable: false,
      description: "Ver los pedidos de las organizaciones y sus capturas, incluidos los pedidos privados.",
    }, {
      code: "platform.helpdesk.manage", name: "Gestionar entregas a Jira", includes: ["platform.helpdesk.read"], grantable: false,
      description: "Vincular un pedido a una coincidencia de Jira o reanudar un envío frenado. Incluye ver la bandeja de Soporte.",
    }]);
    expect(groups.find((group) => group.area === "platform.formtemplates")?.permissions).toMatchObject([
      { code: "platform.formtemplates.manage", name: "Administrar la biblioteca de formularios", includes: [] },
    ]);
    const accounts = groups.find((group) => group.area === "platform.accounts")!;
    expect(accounts.permissions.map((permission) => [permission.name, permission.includes])).toEqual([["Ver cuentas", []], ["Administrar cuentas", ["platform.accounts.read"]]]);
    expect(groups.find((group) => group.area === "platform.modules")?.permissions).toMatchObject([
      { code: "platform.modules.read", name: "Ver módulos", includes: [] },
      { code: "platform.modules.manage", name: "Administrar módulos", includes: ["platform.modules.read"] },
    ]);
    const integrations = groups.find((group) => group.area === "platform.integrations");
    expect(integrations?.permissions.map(({ code, includes }) => ({ code, includes }))).toEqual([
      { code: "platform.integrations.read", includes: [] }, { code: "platform.integrations.manage", includes: ["platform.integrations.read"] },
    ]);
    expect(groups.at(-1)?.permissions).toMatchObject([
      { code: "platform.settings.read", grantable: true },
      { code: "platform.settings.manage", includes: ["platform.settings.read"], grantable: false },
    ]);
    // Sin la respuesta del back, nada incluye nada y el back decide al guardar.
    expect(platformPermissionGroups(platformPermissionCatalog(moduleComposition), undefined, i18n.t)[1].permissions[1]).toMatchObject({ includes: [], grantable: true });
  });
});
