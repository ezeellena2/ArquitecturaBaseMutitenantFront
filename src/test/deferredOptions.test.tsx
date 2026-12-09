import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, expect, it } from "vitest";
import { changeCulture, configureI18n } from "@/shared/i18n";
import { pagedOptions } from "./mocks/pagedOptions";
import { referenceDataFixture } from "./mocks/handlers";
import { server } from "./mocks/server";
import { renderRouteWithProviders } from "./utils/renderWithProviders";

beforeAll(async () => {
  await Promise.all([import("@/areas/business/audit/pages/AuditPage"), import("@/areas/business/users/pages/UsersPage")]);
});
beforeEach(async () => {
  await configureI18n(referenceDataFixture().cultures);
  await changeCulture("es-AR");
});

it("lee opciones de auditoría al abrir su filtro y no al entrar en la página", async () => {
  const requests: URL[] = [];
  server.use(
    http.get("/api/organization/audit", () => HttpResponse.json({ items: [], hasMore: false })),
    http.get("/api/organization/audit/actors/paged", ({ request }) => {
      requests.push(new URL(request.url));
      return HttpResponse.json(pagedOptions([{ actorId: "actor-1", actorKind: "User", actorText: "Persona", displayName: "Lucía Vega" }]));
    }),
  );
  const user = userEvent.setup();
  renderRouteWithProviders("/org/auditoria", { as: "business-e6-admin" });
  await screen.findByText("No hay movimientos para mostrar");
  expect(requests).toHaveLength(0);
  screen.getByRole("button", { name: "Quién: todos" }).focus();
  await user.keyboard("{Enter}");
  expect(await screen.findByRole("option", { name: "Lucía Vega" })).toBeVisible();
  await waitFor(() => expect(requests).toHaveLength(1));
  expect(requests[0].searchParams.get("pageSize")).toBe("10");
});

it("no carga los selectores de una invitación que todavía no se abrió", async () => {
  const options: string[] = [];
  server.use(
    http.get("/api/users/paged", () => HttpResponse.json(pagedOptions([]))),
    http.get("/api/users/filter-counts", () => HttpResponse.json({
      all: 0, active: 0, invited: 0, inactive: 0, expired: 0, pendingDeletion: 0, companyAll: 0, withoutCompany: 0, companies: {},
    })),
    http.get("/api/companies/paged", () => { options.push("companies"); return HttpResponse.json(pagedOptions([])); }),
    http.get("/api/roles/paged", () => { options.push("roles"); return HttpResponse.json(pagedOptions([])); }),
  );
  const user = userEvent.setup();
  renderRouteWithProviders("/org/usuarios", { as: "business-e6-admin" });
  const invite = await screen.findByRole("button", { name: "Invitar usuario" });
  expect(options).toEqual([]);
  await user.click(invite);
  expect(await screen.findByRole("dialog", { name: "Invitar usuario" })).toBeVisible();
  await waitFor(() => expect([...options].sort()).toEqual(["companies", "roles"]));
});
