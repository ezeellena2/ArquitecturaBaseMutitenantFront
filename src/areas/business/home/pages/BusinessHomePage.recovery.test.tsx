import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import type { HomeResponse } from "@/shared/api/types";
import { changeCulture, configureI18n } from "@/shared/i18n";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { server } from "@/test/mocks/server";
import { asPhone } from "@/test/utils/phone";
import { renderRouteWithProviders } from "@/test/utils/renderWithProviders";

const companies = ["A", "B"].map((id) => ({
  companyId: id, name: `Empresa ${id}`, roles: ["Administrador"], memberCount: 2,
}));
const home: HomeResponse = {
  organization: null, companies, pending: [],
  pendingGroups: companies.map(({ companyId, name }) => ({
    area: "users", kind: "invitationExpired", companyId, companyName: name, totalCount: 1,
    items: [{ area: "users", kind: "invitationExpired", subject: `persona${companyId}@ejemplo.com`,
      urgent: false, sinceUtc: "2026-09-25T15:00:00Z", dueAtUtc: null, targetId: `member-${companyId}` }],
  })),
};

beforeEach(async () => {
  await configureI18n(referenceDataFixture().cultures);
  await changeCulture("es-AR");
});
afterEach(() => { vi.unstubAllGlobals(); });

it.each([true, false])("D44 al resolver la primera invitación en otra sesión el foco sigue en Para resolver, teléfono %s", async (mobile) => {
  if (mobile) asPhone();
  const user = userEvent.setup();
  server.use(http.get("/api/home", () => HttpResponse.json(home)));
  renderRouteWithProviders("/org", { as: "visual-error-org" });
  const first = await screen.findByRole("button", { name: /personaA/i });
  first.focus();
  server.use(http.get("/api/home", () => HttpResponse.json({ ...home, pendingGroups: home.pendingGroups?.slice(1) })));
  await user.keyboard("{Enter}");
  await waitFor(() => expect(first).not.toBeInTheDocument());
  await waitFor(() => expect(screen.getByRole("button", { name: /personaB/i })).toHaveFocus());
});

it.each([true, false])("Inicio permite reintentar un 503 inicial sin salir de la pantalla, teléfono %s", async (mobile) => {
  if (mobile) asPhone();
  const user = userEvent.setup();
  server.use(http.get("/api/home", () => new HttpResponse(null, { status: 503 })));
  const { container } = renderRouteWithProviders("/org", { as: "visual-error-org" });
  const retry = await screen.findByRole("button", { name: "Reintentar" });
  server.use(http.get("/api/home", () => HttpResponse.json(home)));
  await user.click(retry);
  expect(await screen.findByRole("button", { name: /personaA/i })).toBeVisible();
  expect(retry).not.toBeInTheDocument();
  expect(await axe(container)).toHaveNoViolations();
});
