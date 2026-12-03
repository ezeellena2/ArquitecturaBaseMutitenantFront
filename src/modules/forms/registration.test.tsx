import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import type { MeResponse, NotificationItem } from "@/shared/api/types";
import { changeCulture, configureI18n } from "@/shared/i18n";
import { currentUsers } from "@/test/mocks/currentUsers";
import { meHandlerFor, referenceDataFixture } from "@/test/mocks/handlers";
import { server } from "@/test/mocks/server";
import { asPhone } from "@/test/utils/phone";
import { renderRouteWithProviders } from "@/test/utils/renderWithProviders";

const rejectedPublication: NotificationItem = {
  id: "formPublicationFailed:pub-visita-4",
  kind: "formPublicationFailed",
  params: { formName: "Visita a cliente", versionNumber: "4" },
  occurredAtUtc: "2026-09-27T13:38:00Z",
  link: "/org/formularios/f-visita",
  read: false,
};

function ownerWithForms(): MeResponse {
  const base = currentUsers["business-admin"];
  const perms = [...base.effectivePermissions.organization, "forms.read", "forms.manage", "forms.publish"];
  return {
    ...base,
    features: [...base.features, "forms"],
    permissions: perms,
    effectivePermissions: { ...base.effectivePermissions, organization: perms },
  };
}

function setupNotificationsAndHome(items: NotificationItem[] = [rejectedPublication]) {
  const state = items.map((item) => ({ ...item }));
  const marked: string[] = [];
  server.use(
    meHandlerFor(ownerWithForms()),
    http.get("/api/business/home", () =>
      HttpResponse.json({
        organizationName: "Grupo Delta",
        roleName: "Dueño",
        companiesCount: 1,
        membersCount: 4,
        pendingInvitationsCount: 0,
        pendingItems: [],
        moduleCounts: {},
      }),
    ),
    http.get("/api/notifications", () =>
      HttpResponse.json({ items: state, unread: state.filter((entry) => !entry.read).length }),
    ),
    http.post("/api/notifications/:id/read", ({ request }) => {
      const path = new URL(request.url).pathname;
      marked.push(path);
      const found = state.find((entry) => `/api/notifications/${encodeURIComponent(entry.id)}/read` === path);
      if (found) found.read = true;
      return new HttpResponse(null, { status: 204 });
    }),
    http.get("/api/organization/forms/f-visita", () =>
      HttpResponse.json({
        id: "f-visita",
        name: "Visita a cliente",
        prefix: "VIS",
        prefixLocked: true,
        audience: "Employees",
        submitLabel: "Enviar",
        state: "Active",
        version: 3,
        activeVersionNumber: 3,
        activeVersionId: "v-3",
        questions: [],
        titles: [],
        latestPublication: null,
        canSendNow: true,
        cannotSendReason: null,
      }),
    ),
  );
  return { marked };
}

function mountAppAsOwnerWithForms(path: string, items: NotificationItem[] = [rejectedPublication]) {
  const rendered = renderRouteWithProviders(path, { as: "business-admin" });
  const { marked } = setupNotificationsAndHome(items);
  void rendered.queryClient.invalidateQueries();
  return { ...rendered, marked };
}

beforeEach(async () => {
  await configureI18n(referenceDataFixture().cultures);
  await changeCulture("es-AR");
});

afterEach(() => {
  vi.unstubAllGlobals();
});

// Campana-14 y M-Campana-14 (E14 · F9): `formPublicationFailed` registrado en `forms/registration.ts`, sin tocar `kinds.ts` del núcleo.
describe("Campana: formPublicationFailed en Forms (E14 · F9)", () => {
  it("muestra «WhatsApp rechazó la versión N de …» en es y en, marca leído y navega al formulario (Campana-14)", async () => {
    const user = userEvent.setup();
    const { container, router, marked } = mountAppAsOwnerWithForms("/org");

    const bell = await screen.findByRole("button", { name: "Avisos: 1" });
    await user.click(bell);
    const dialog = await screen.findByRole("dialog", { name: "Avisos" });
    const link = await within(dialog).findByRole("link", {
      name: /^WhatsApp rechazó la versión 4 de Visita a cliente, sin leer/,
    });
    expect(link).toHaveAttribute("href", "/org/formularios/f-visita");
    expect(await axe(container)).toHaveNoViolations();

    await changeCulture("en-US");
    expect(
      await within(dialog).findByRole("link", {
        name: /^WhatsApp rejected version 4 of Visita a cliente, unread/,
      }),
    ).toBeVisible();
    await changeCulture("es-AR");

    await user.click(
      await within(dialog).findByRole("link", {
        name: /^WhatsApp rechazó la versión 4 de Visita a cliente, sin leer/,
      }),
    );
    await waitFor(() => expect(router.state.location.pathname).toBe("/org/formularios/f-visita"));
    await waitFor(() =>
      expect(marked).toEqual(["/api/notifications/formPublicationFailed%3Apub-visita-4/read"]),
    );
  });

  it.each([390, 320] as const)("en teléfono (%s px) muestra el aviso en /avisos sin violaciones de accesibilidad (M-Campana-14)", async (width) => {
    asPhone();
    Object.defineProperty(window, "innerWidth", { configurable: true, writable: true, value: width });
    const { container } = mountAppAsOwnerWithForms("/avisos");

    const link = await screen.findByRole("link", {
      name: /^WhatsApp rechazó la versión 4 de Visita a cliente, sin leer/,
    });
    expect(link).toHaveAttribute("href", "/org/formularios/f-visita");
    expect(await axe(container)).toHaveNoViolations();
  });
});
