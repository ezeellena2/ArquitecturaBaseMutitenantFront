/** V3F-Sistema 15. Solo la lectura total vigente permite ver los cuatro datos de la organización. */
import { act, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import type { MeResponse } from "@/shared/api/types";
import { changeCulture, configureI18n } from "@/shared/i18n";
import { businessUser } from "@/test/mocks/currentUsers";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { renderWithProviders } from "@/test/utils/renderWithProviders";
import { SystemFailureSummary } from "./SystemFailureSummary";

const permissions = ["helpdesk.readall"];
const reader: MeResponse = { ...businessUser, features: ["helpdesk"], permissions,
  effectivePermissions: { ...businessUser.effectivePermissions, organization: permissions } };
const summary = {
  accountId: reader.id, organizationId: "empresa-a", reference: "F-8K2",
  occurredAtUtc: "2026-12-16T14:02:00Z", status: "Received",
  title: "Título interno", diagnosis: "Excepción interna", eventId: 934801, fingerprint: "huella-interna",
} as const;
const open = () => renderWithProviders(<SystemFailureSummary view="all" summary={summary} />,
  { as: "business-admin", me: reader });

beforeEach(async () => {
  await configureI18n(referenceDataFixture().cultures);
  await changeCulture("es-AR");
});

it("el reporte automático solo muestra referencia, hora local, estado y resumen neutro", async () => {
  const { container } = open();
  expect(await screen.findByText("Reporte automático · Empresa A")).toBeVisible();
  expect(await screen.findByText("16/12/2026, 11:02")).toHaveAttribute("datetime", summary.occurredAtUtc);
  expect(Array.from(container.querySelectorAll("dd"), node => node.textContent)).toEqual([
    summary.reference, "16/12/2026, 11:02", "Recibido", "No se pudo procesar la solicitud",
  ]);
  expect(container.innerHTML).not.toMatch(/Título interno|Excepción interna|934801|huella-interna/);
  expect(screen.queryByRole("button")).toBeNull();
  expect(screen.queryByRole("link")).toBeNull();
});

it("al volver a Míos retira el resumen aunque se conserve lectura total", async () => {
  const { rerender } = open();
  await screen.findByText(summary.reference);
  rerender(<SystemFailureSummary view="own" summary={summary} />);
  expect(screen.queryByText(summary.reference)).toBeNull();
});

it.each([
  ["queda solo el permiso de solicitar", { effectivePermissions: { ...reader.effectivePermissions, organization: ["helpdesk.request"] } }],
  ["se apaga Soporte", { features: [] }],
  ["cambia la cuenta", { id: "otra" }],
  ["cambia la organización", { activeTenantId: "otra", organizations: [{ ...reader.organizations[0], id: "otra" }] }],
  ["cambia el acceso a Plataforma", { access: "platform" }],
] as const)("cierra el resumen abierto cuando %s", async (_, change) => {
  const { container, queryClient } = open();
  await screen.findByText(summary.reference);
  act(() => { queryClient.setQueryData(currentUserQueryKey, { ...reader, ...change }); });
  await waitFor(() => expect(screen.queryByText(summary.reference)).toBeNull());
  expect(container.querySelector("dl")).toBeNull();
  expect(container).not.toHaveTextContent("Reporte automático");
});

it("en inglés conserva el texto neutro y traduce el estado", async () => {
  await changeCulture("en-US");
  renderWithProviders(<SystemFailureSummary view="all" summary={{ ...summary, status: "Resolved" }} />,
    { as: "business-admin", me: { ...reader, culture: "en-US" } });
  expect(await screen.findByText("The request couldn’t be processed")).toBeVisible();
  expect(screen.getByText("Resolved")).toBeVisible();
  expect(screen.getByText("Automatic report · Empresa A")).toBeVisible();
});
