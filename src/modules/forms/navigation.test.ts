import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import { createElement } from "react";
import { MemoryRouter } from "react-router";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { moduleComposition } from "@/app/moduleComposition";
import { permissionsOf } from "@/auth/usePermissions";
import { AdminPanel } from "@/layouts/components/AdminPanel";
import { businessNavigation } from "@/layouts/navigation/business";
import { personalNavigation } from "@/layouts/navigation/personal";
import { platformNavigationWithHome } from "@/layouts/navigation/platform";
import { composeNavigation } from "@/layouts/navigation/useNavigation";
import { visibleNavigation } from "@/layouts/navigation/visible";
import { configureI18n } from "@/shared/i18n";
import type { MeResponse } from "@/shared/api/types";
import { businessE6Admin, consumerWithoutOrganizations, platformOperator } from "@/test/mocks/currentUsers";
import { referenceDataFixture } from "@/test/mocks/handlers";

// La Dueña con WhatsApp prendido y sus cuatro permisos, sin importar nada del otro módulo.
const whatsappOwner: MeResponse = {
  ...businessE6Admin,
  features: ["whatsapp"],
  effectivePermissions: {
    ...businessE6Admin.effectivePermissions,
    organization: [...businessE6Admin.effectivePermissions.organization, "whatsapp.customers", "whatsapp.internal", "whatsapp.broadcasts", "whatsapp.manage"],
  },
};

const withForms = (me: MeResponse, ...permissions: string[]): MeResponse => ({
  ...me,
  features: [...me.features, "forms"],
  effectivePermissions: { ...me.effectivePermissions, organization: [...me.effectivePermissions.organization, ...permissions] },
});
const compose = (base: Parameters<typeof composeNavigation>[0], me: MeResponse) => {
  const permissions = permissionsOf(me);
  return visibleNavigation(composeNavigation(base, me.access, me, permissions, moduleComposition), permissions);
};
const panels = (nav: ReturnType<typeof compose>) => nav.panels?.map((panel) => [panel.labelKey, panel.links.map((link) => link.path)]);

beforeAll(async () => {
  await configureI18n(referenceDataFixture().cultures);
});

describe("navegación de Formularios con el registro real", () => {
  it("«Gestión de formularios» va después de WhatsApp, en dos grupos («Formularios» arriba, línea divisoria sin título y «Catálogos» abajo, sin «Respuestas», 275)", async () => {
    const nav = compose(businessNavigation, withForms(whatsappOwner, "forms.read", "formrecords.read", "formrecords.export", "formcatalogs.read"));
    expect(panels(nav)).toEqual([
      ["whatsapp:title", ["/org/whatsapp/chats", "/org/whatsapp/contactos", "/org/whatsapp/difusiones"]],
      ["forms:nav.management", ["/org/formularios", "/org/formularios/documentos", "/org/formularios/catalogos"]],
    ]);
    // En el teléfono, Formularios y Catálogos van en el grupo «Gestión de formularios» de Más, no en la barra inferior.
    expect(nav.bottomSections?.map((section) => section.link.path)).not.toContain("/org/formularios");
    expect(nav.bottomSections?.map((section) => section.link.path)).not.toContain("/org/formularios/catalogos");
    expect(nav.administration?.sections?.find((section) => section.labelKey === "forms:nav.management")).toBeUndefined();

    const formsPanel = nav.panels?.find((entry) => entry.labelKey === "forms:nav.management") ?? null;
    const { container, unmount } = render(
      createElement(QueryClientProvider, { client: new QueryClient() }, createElement(MemoryRouter, { initialEntries: ["/org/formularios"] },
        createElement(AdminPanel, { panel: formsPanel, open: true, onClose: vi.fn() }))),
    );
    const panelNav = screen.getByRole("navigation");
    const formsLink = within(panelNav).getByRole("link", { name: /Formularios|forms:nav\.forms/ });
    const documentsLink = within(panelNav).getByRole("link", { name: /Documentos recibidos|forms:documents\.title/ });
    const catalogsLink = within(panelNav).getByRole("link", { name: /Catálogos|forms:nav\.catalogs/ });
    const separator = within(panelNav).getByRole("separator");
    expect(formsLink).toHaveAttribute("aria-current", "page");
    expect(catalogsLink).not.toHaveAttribute("aria-current");
    expect(documentsLink.compareDocumentPosition(separator) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(separator.compareDocumentPosition(catalogsLink) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(await axe(container)).toHaveNoViolations();
    unmount();
  });

  it("con permiso de un solo grupo muestra esa opción sin línea divisoria suelta; sin permisos ni módulo no hay panel", () => {
    const onlyForms = compose(businessNavigation, withForms(whatsappOwner, "forms.read"));
    expect(panels(onlyForms)).toEqual([
      ["whatsapp:title", ["/org/whatsapp/chats", "/org/whatsapp/contactos", "/org/whatsapp/difusiones"]],
      ["forms:nav.management", ["/org/formularios"]],
    ]);
    const onlyRecords = compose(businessNavigation, withForms(whatsappOwner, "formrecords.read"));
    expect(panels(onlyRecords)).toEqual([
      ["whatsapp:title", ["/org/whatsapp/chats", "/org/whatsapp/contactos", "/org/whatsapp/difusiones"]],
      ["forms:nav.management", ["/org/formularios", "/org/formularios/documentos"]],
    ]);
    const onlyExport = compose(businessNavigation, withForms(whatsappOwner, "formrecords.export"));
    expect(panels(onlyExport)).toEqual([
      ["whatsapp:title", ["/org/whatsapp/chats", "/org/whatsapp/contactos", "/org/whatsapp/difusiones"]],
      ["forms:nav.management", ["/org/formularios", "/org/formularios/documentos"]],
    ]);
    const singlePanel = onlyForms.panels?.find((entry) => entry.labelKey === "forms:nav.management") ?? null;
    const { unmount } = render(
      createElement(MemoryRouter, { initialEntries: ["/org/formularios"] },
        createElement(AdminPanel, { panel: singlePanel, open: true, onClose: vi.fn() })),
    );
    expect(screen.queryByRole("separator")).not.toBeInTheDocument();
    unmount();

    const onlyCatalogs = compose(businessNavigation, withForms(whatsappOwner, "formcatalogs.read"));
    expect(panels(onlyCatalogs)).toEqual([
      ["whatsapp:title", ["/org/whatsapp/chats", "/org/whatsapp/contactos", "/org/whatsapp/difusiones"]],
      ["forms:nav.management", ["/org/formularios/catalogos"]],
    ]);

    expect(panels(compose(businessNavigation, { ...withForms(whatsappOwner, "forms.read", "formcatalogs.read"), features: ["whatsapp"] })))
      .toEqual([["whatsapp:title", ["/org/whatsapp/chats", "/org/whatsapp/contactos", "/org/whatsapp/difusiones"]]]);
    expect(panels(compose(businessNavigation, withForms(whatsappOwner)))?.map(([key]) => key)).toEqual(["whatsapp:title"]);
  });

  it("Personal y Plataforma no reciben el panel", () => {
    expect(compose(personalNavigation, withForms(consumerWithoutOrganizations, "forms.read", "formcatalogs.read")).panels).toBeUndefined();
    expect(compose(platformNavigationWithHome, withForms(platformOperator, "forms.read", "formcatalogs.read")).panels).toBeUndefined();
  });
});
