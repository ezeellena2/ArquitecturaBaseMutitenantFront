import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import type { MeResponse } from "@/shared/api/types";
import { configureI18n, changeCulture } from "@/shared/i18n";
import { businessE6Admin } from "@/test/mocks/currentUsers";
import { domainPage } from "@/test/mocks/domainPage";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { server } from "@/test/mocks/server";
import { renderRouteWithProviders } from "@/test/utils/renderWithProviders";

const endpoint = "/api/organization/settings/domains";
const pending = {
  id: "pending", domain: "sur.example.test", status: "Pending", txtRecordName: "sur.example.test", txtRecordValue: "ab-test=1234",
  createdAtUtc: "2026-10-01T12:00:00Z", verifiedAtUtc: null, version: 7, managedEmailCount: 0,
};
const verified = { ...pending, status: "Verified", txtRecordName: null, txtRecordValue: null, managedEmailCount: 2 };
const render = () => renderRouteWithProviders("/org/configuracion", { as: "business-e6-admin" });

beforeAll(async () => { await import("./SettingsPage"); });
beforeEach(async () => {
  await configureI18n(referenceDataFixture().cultures);
  await changeCulture("es-AR");
  server.use(
    http.get("/api/organization/settings", () => HttpResponse.json({
      name: "Empresa A", defaultCulture: "es-AR", defaultTimeZoneId: "America/Argentina/Buenos_Aires", defaultCurrency: "ARS", version: 1,
    })),
    http.get(endpoint + "/paged", () => HttpResponse.json(domainPage([pending]))),
  );
});

async function open(user: ReturnType<typeof userEvent.setup>, action: string) {
  if (action === "Agregar dominio") await user.click(await screen.findByRole("button", { name: action }));
  else {
    (await screen.findByRole("button", { name: "Acciones de sur.example.test" })).focus();
    await user.keyboard("{ArrowDown}");
    await user.click(await screen.findByRole("menuitem", { name: action }));
  }
  return within(await screen.findByRole("dialog"));
}

describe("Configuración · dominios de correo", () => {
  it("explica cuándo se administran los correos y rechaza una dirección antes del alta", async () => {
    const user = userEvent.setup();
    let writes = 0;
    server.use(http.post(endpoint, () => { writes++; return HttpResponse.json(pending); }));
    render();
    const add = await open(user, "Agregar dominio");
    const domain = add.getByRole("textbox", { name: "Dominio" });
    await user.type(domain, "ana@sur.example.test");
    await user.click(add.getByRole("button", { name: "Siguiente" }));
    expect(writes).toBe(0);
    expect(domain).toHaveAccessibleDescription("Escribí solo el dominio, sin @.");
    expect(add.getByText(/registro TXT en el DNS/)).toBeVisible();
  });

  it("conserva el dominio duplicado, sin identificar a su dueño, y permite corregirlo", async () => {
    const user = userEvent.setup();
    server.use(http.post(endpoint, () => HttpResponse.json({ code: "Settings.TenantDomain.AlreadyExists", detail: "No disponible." }, { status: 409 })));
    render();
    const add = await open(user, "Agregar dominio");
    const field = add.getByRole("textbox", { name: "Dominio" });
    await user.type(field, "otra.example.test");
    await user.click(add.getByRole("button", { name: "Siguiente" }));
    expect(await add.findByRole("alert")).toHaveTextContent("Este dominio ya está registrado.");
    expect(field).toHaveValue("otra.example.test");
    await user.type(field, "s");
    await waitFor(() => expect(add.queryByRole("alert")).toBeNull());
  });

  it("no pierde el alta que espera respuesta ni inicia otra al presionar Enter o Escape", async () => {
    const user = userEvent.setup();
    const keys: (string | null)[] = [];
    let release!: () => void;
    const waiting = new Promise<void>((resolve) => { release = resolve; });
    server.use(http.post(endpoint, async ({ request }) => {
      keys.push(request.headers.get("Idempotency-Key"));
      await waiting;
      return HttpResponse.json(pending, { status: 201 });
    }));
    render();
    const add = await open(user, "Agregar dominio");
    const field = add.getByRole("textbox", { name: "Dominio" });
    await user.type(field, pending.domain);
    try {
      await user.click(add.getByRole("button", { name: "Siguiente" }));
      await waitFor(() => expect(keys).toHaveLength(1));
      expect(keys[0]).toBeTruthy();
      await user.keyboard("{Escape}{Enter}");
      expect(field).toHaveAttribute("readonly");
      expect(add.getByRole("button", { name: "Cancelar" })).toBeDisabled();
    } finally { release(); }
    expect(await screen.findByRole("dialog", { name: "Verificar sur.example.test" })).toBeVisible();
    expect(keys).toHaveLength(1);
  });

  it("si otra persona verificó el dominio no insiste con un TXT obsoleto", async () => {
    const user = userEvent.setup();
    let writes = 0;
    server.use(
      http.get(endpoint + "/paged", () => HttpResponse.json(domainPage([writes ? verified : pending]))),
      http.post(endpoint + "/pending/verify", () => {
        writes++;
        return HttpResponse.json({ code: "Settings.TenantDomain.AlreadyVerified", detail: "Ya se verificó." }, { status: 409 });
      }),
    );
    render();
    const verify = await open(user, "Verificar");
    await user.click(verify.getByRole("button", { name: "Comprobar" }));
    expect(await screen.findByText("Verificado")).toBeVisible();
    expect(screen.queryByText(pending.txtRecordValue)).toBeNull();
    expect(writes).toBe(1);
  });


  it("identifica el dominio y el efecto de verificar, y conserva el TXT ante un fallo de DNS", async () => {
    const user = userEvent.setup();
    server.use(http.post(endpoint + "/pending/verify", () => HttpResponse.json({ code: "Settings.TenantDomain.DnsUnavailable" }, { status: 503 })));
    render();
    const verify = await open(user, "Verificar");
    expect(verify.getByText("Pendiente")).toBeVisible();
    expect(verify.getByText(/Empresa A administrará los correos actuales y futuros/)).toBeVisible();
    await user.click(verify.getByRole("button", { name: "Comprobar" }));
    // El 503 se informa una sola vez en MutationCache, como en Plataforma.
    expect(await screen.findAllByText("Algo salió mal. Probá de nuevo en un rato.")).toHaveLength(1);
    expect(verify.queryByRole("alert")).toBeNull();
    expect(verify.getByText(pending.txtRecordValue)).toBeVisible();
    await user.click(verify.getByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Acciones de sur.example.test" })).toHaveFocus());
  });

  it("cancelar la quita de uno pendiente no escribe ni anuncia correos administrados", async () => {
    const user = userEvent.setup();
    let writes = 0;
    server.use(http.delete(endpoint + "/pending", () => { writes++; return new HttpResponse(null, { status: 204 }); }));
    render();
    const remove = await open(user, "Quitar");
    expect(remove.getByText(/Se cancela la verificación pendiente/)).toBeVisible();
    await user.click(remove.getByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(writes).toBe(0);
  });

  it("al quitar con versión desactualizada relee la lista y nunca repite el borrado", async () => {
    const user = userEvent.setup();
    const versions: string[] = [];
    server.use(
      http.get(endpoint + "/paged", () => HttpResponse.json(domainPage([versions.length ? pending : verified]))),
      http.delete(endpoint + "/pending", ({ request }) => {
        versions.push(new URL(request.url).search);
        return HttpResponse.json({ code: "General.ConcurrencyConflict" }, { status: 409 });
      }),
    );
    render();
    const remove = await open(user, "Quitar");
    expect(remove.getByText(/Los 2 correos que ya están administrados siguen igual/)).toBeVisible();
    await user.click(remove.getByRole("button", { name: "Quitar" }));
    expect(await screen.findByText("Pendiente")).toBeVisible();
    expect(versions).toEqual(["?version=7"]);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("no confunde una lectura fallida con una lista vacía y deja reintentar", async () => {
    const user = userEvent.setup();
    server.use(http.get(endpoint + "/paged", () => new HttpResponse(null, { status: 500 }), { once: true }));
    render();
    const section = within(await screen.findByRole("region", { name: "Dominio de correo" }));
    await user.click(await section.findByRole("button", { name: "Reintentar" }));
    expect(await section.findByText(pending.domain)).toBeVisible();
    expect(section.queryByRole("alert")).toBeNull();
  });

  it.each(["Agregar dominio", "Verificar", "Quitar"])("al retirar gestión cierra %s y no lo reabre si vuelve el permiso", async (action) => {
    const user = userEvent.setup();
    const { queryClient } = render();
    await open(user, action);
    const readOnly = { ...businessE6Admin, effectivePermissions: { ...businessE6Admin.effectivePermissions, organization: ["settings.read"] } } satisfies MeResponse;
    await act(async () => { queryClient.setQueryData(currentUserQueryKey, readOnly); });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.queryByText(pending.txtRecordValue)).toBeNull();
    await act(async () => { queryClient.setQueryData(currentUserQueryKey, businessE6Admin); });
    await screen.findByRole("button", { name: "Agregar dominio" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
