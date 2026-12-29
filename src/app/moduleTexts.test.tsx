import { render, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { act, type ComponentType, type ReactNode } from "react";
import { MemoryRouter } from "react-router";
import { afterAll, describe, expect, it } from "vitest";
import { currentUserQueryKey, fetchCurrentUser } from "@/auth/useCurrentUser";
import { BusinessLayout } from "@/layouts/BusinessLayout";
import { PlatformLayout } from "@/layouts/PlatformLayout";
import { createQueryClient } from "@/shared/api/queryClient";
import type { MeResponse } from "@/shared/api/types";
import { changeCulture, effectiveCulture } from "@/shared/i18n";
import { fixtureAuth } from "@/test/mocks/authContext";
import { businessE6Admin, platformOperator } from "@/test/mocks/currentUsers";
import { meHandlerFor } from "@/test/mocks/handlers";
import { server } from "@/test/mocks/server";
import { namespacePreload } from "@/test/utils/namespacePreload";
import { AppProviders } from "./providers";

// Una pestaña nueva: sin la precarga de setup.ts, los textos llegan solo por el arranque real de i18n (KAN-91).
namespacePreload.enabled = false;
afterAll(() => { namespacePreload.enabled = true; });

const owner: MeResponse = { ...businessE6Admin, features: ["whatsapp", "forms"], effectivePermissions: { ...businessE6Admin.effectivePermissions,
  organization: [...businessE6Admin.effectivePermissions.organization, "whatsapp.customers", "formcatalogs.read"] } };
const operator: MeResponse = { ...platformOperator, effectivePermissions: { ...platformOperator.effectivePermissions,
  platform: [...platformOperator.effectivePermissions.platform, "platform.whatsapp.attend"] } };

function mount(me: MeResponse, fixture: Parameters<typeof fixtureAuth>[0], path: string, Layout: ComponentType<{ children?: ReactNode }>) {
  server.use(meHandlerFor(me),
    http.get("/api/organization/whatsapp/untaken", () => HttpResponse.json({ customers: 0, internal: 0 })),
    http.get("/api/platform/whatsapp/untaken", () => HttpResponse.json({ untaken: 0 })),
    http.get("/api/platform/whatsapp/conversations", () => HttpResponse.json({ items: [], counts: { untaken: 0 } })));
  const client = createQueryClient({ queries: { retry: false }, mutations: { retry: false } });
  client.setQueryData(currentUserQueryKey, me);
  render(<AppProviders client={client} authContext={fixtureAuth(fixture)}>
    <MemoryRouter initialEntries={[path]}><Layout><h1>{"Vista de prueba"}</h1></Layout></MemoryRouter>
  </AppProviders>);
  return client;
}

describe("los nombres de los módulos en el núcleo, recién abierta la app", () => {
  it("el menú de la organización dice «WhatsApp» y «Gestión de formularios», no sus claves", async () => {
    mount(owner, "business-e6-admin", "/org", BusinessLayout);
    await waitFor(() => expect(effectiveCulture()).toBe("es-AR"));
    const menu = await screen.findByRole("navigation", { name: "General" });
    expect(within(menu).getByRole("button", { name: "WhatsApp" })).toBeVisible();
    expect(within(menu).getByRole("button", { name: "Gestión de formularios" })).toBeVisible();
    expect(within(menu).queryByText("title")).not.toBeInTheDocument();
  });

  it("al pasar a inglés, el menú de la organización sigue con los nombres de los módulos", async () => {
    const client = mount(owner, "business-e6-admin", "/org", BusinessLayout);
    // Como al guardar Mi cuenta, primero se relee el perfil y después se aplica su idioma.
    async function applyCulture(culture: string) {
      server.use(meHandlerFor({ ...owner, culture }));
      await act(async () => {
        const fresh = await client.fetchQuery({ queryKey: currentUserQueryKey, queryFn: fetchCurrentUser, staleTime: 0 });
        await changeCulture(fresh.culture);
      });
    }
    await waitFor(() => expect(effectiveCulture()).toBe("es-AR"));
    expect(await screen.findByRole("button", { name: "Gestión de formularios" })).toBeVisible();
    await applyCulture("en-US");
    expect(await screen.findByRole("button", { name: "Form management" })).toBeVisible();
    expect(screen.getByRole("button", { name: "WhatsApp" })).toBeVisible();
    expect(effectiveCulture()).toBe("en-US");
    await applyCulture("es-AR");
    expect(await screen.findByRole("button", { name: "Gestión de formularios" })).toBeVisible();
    localStorage.clear();
  });

  it("el menú de Plataforma dice «WhatsApp», no su clave", async () => {
    mount(operator, "platform-operator", "/plataforma/organizaciones", PlatformLayout);
    await waitFor(() => expect(effectiveCulture()).toBe("es-AR"));
    const menu = await screen.findByRole("navigation", { name: "General" });
    expect(within(menu).getByRole("link", { name: "WhatsApp" })).toBeVisible();
    expect(within(menu).queryByText("title")).not.toBeInTheDocument();
  });
});
