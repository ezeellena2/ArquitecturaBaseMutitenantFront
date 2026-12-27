import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { http, HttpResponse } from "msw";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { AppProviders } from "@/app/providers";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { PrivateLayoutFrame } from "@/layouts/PrivateLayoutFrame";
import { businessNavigation } from "@/layouts/navigation/business";
import type { AssistantStateResponse, SendAssistantMessageRequest } from "@/modules/assistant/api/types";
import { createQueryClient } from "@/shared/api/queryClient";
import type { MeResponse } from "@/shared/api/types";
import { useBreadcrumbLeaf } from "@/shared/hooks/useBreadcrumbLeaf";
import { Page } from "@/shared/ui/Page";
import { mainSiteHost } from "@/tenancy/publicSite";
import { PublicSiteHostContext } from "@/tenancy/usePublicSite";
import { fixtureAuth } from "@/test/mocks/authContext";
import { businessE6Admin } from "@/test/mocks/currentUsers";
import { meHandlerFor } from "@/test/mocks/handlers";
import { server } from "@/test/mocks/server";
import { asPhone } from "@/test/utils/phone";
import { assistantRegistration } from "../registration";

const baseState: AssistantStateResponse = {
  configured: true,
  canConfigure: false,
  models: [],
  quickQueries: [],
  dailyLimit: 50,
  remainingMessages: 40,
  dailyResetAtUtc: "2026-12-27T00:00:00Z",
  dailyResetTimeZoneId: "America/Argentina/Buenos_Aires",
  noticeVersion: "v1",
  noticeAccepted: true,
  retentionDays: 30,
  maxAttachmentBytes: 10485760,
  maxAttachments: 5,
  monthlyBudgetProgress: null,
  monthlyLimitReached: false,
  monthlyResetAtUtc: null,
  context: true,
};

const businessWithAssistant: MeResponse = {
  ...businessE6Admin,
  features: ["assistant"],
  effectivePermissions: {
    ...businessE6Admin.effectivePermissions,
    organization: [...businessE6Admin.effectivePermissions.organization, "assistant.use", "roles.read", "users.read"],
  },
};

function RoleDetailStub() {
  useBreadcrumbLeaf("Vendedores");
  return (
    <Page title="Vendedores">
      <label>
        {"Descripción del rol"}
        <input type="text" defaultValue="" aria-label="Descripción del rol" />
      </label>
    </Page>
  );
}

function mountPanel(path: string, me: MeResponse = businessWithAssistant) {
  server.use(meHandlerFor(me));
  const client = createQueryClient({ queries: { retry: false }, mutations: { retry: false } });
  client.setQueryData(currentUserQueryKey, me);
  const auth = fixtureAuth("business-e6-admin");
  const router = createMemoryRouter(
    [
      {
        element: <PrivateLayoutFrame navigation={businessNavigation} scope="business" />,
        children: [
          { path: "/org", element: <Page title="Inicio"><p>{"Inicio"}</p></Page> },
          { path: "/org/roles/:id", element: <RoleDetailStub /> },
          { path: "/org/usuarios", element: <Page title="Usuarios"><p>{"Listado"}</p></Page> },
        ],
      },
    ],
    { initialEntries: [path] },
  );
  const view = render(
    <PublicSiteHostContext.Provider value={mainSiteHost}>
      <AppProviders client={client} authContext={auth} modules={[assistantRegistration]}>
        <RouterProvider router={router} />
      </AppProviders>
    </PublicSiteHostContext.Provider>,
  );
  return { ...view, client, router, user: userEvent.setup() };
}

async function openPanel(app: ReturnType<typeof mountPanel>) {
  await app.user.click(screen.getByRole("button", { name: "Preguntarle al Asistente" }));
  return screen.findByRole("region", { name: "Asistente" });
}

let stateCalls = 0;
let sentBodies: SendAssistantMessageRequest[] = [];

beforeEach(() => {
  stateCalls = 0;
  sentBodies = [];
  Element.prototype.scrollTo = vi.fn();
  server.use(
    http.get("/api/organization/assistant", () => {
      stateCalls++;
      return HttpResponse.json(baseState);
    }),
    http.get("/api/organization/assistant/conversations", () => HttpResponse.json({ items: [], hasMore: false })),
    http.post("/api/organization/assistant/conversations", () =>
      HttpResponse.json(
        {
          id: "conv-1",
          title: null,
          isSaved: false,
          version: 1,
          createdAtUtc: "2026-12-26T12:00:00Z",
          lastActivityAtUtc: "2026-12-26T12:00:00Z",
          available: true,
          hasDeletedAccount: false,
        },
        { status: 201 },
      ),
    ),
    http.get("/api/organization/assistant/conversations/conv-1", () =>
      HttpResponse.json({
        conversation: {
          id: "conv-1",
          title: "Roles",
          isSaved: false,
          version: 1,
          createdAtUtc: "2026-12-26T12:00:00Z",
          lastActivityAtUtc: "2026-12-26T12:00:00Z",
          available: true,
          hasDeletedAccount: false,
        },
        messages: { items: [], hasMore: false },
        activeTurnId: null,
      }),
    ),
    http.post("/api/organization/assistant/conversations/conv-1/messages", async ({ request }) => {
      sentBodies.push((await request.json()) as SendAssistantMessageRequest);
      const sse = [
        `event: start\ndata: ${JSON.stringify({ turnId: "t1", userMessageId: "u1", assistantMessageId: "a1", conversationVersion: 2 })}\n\n`,
        `event: done\ndata: ${JSON.stringify({
          turnId: "t1",
          conversationVersion: 2,
          message: {
            id: "a1",
            role: "assistant",
            text: "Lo tienen 3 personas.",
            status: "Complete",
            createdAtUtc: "2026-12-26T12:00:01Z",
            version: 1,
            attachments: [],
            links: [],
            sources: [{ screen: "business.roles.detail", label: "Ver rol", path: "/org/roles/role-1" }],
          },
          usage: {
            inputTokens: 10,
            outputTokens: 5,
            cacheWriteTokens: 0,
            cacheReadTokens: 0,
            cost: { amount: 0.01, currency: "USD" },
          },
        })}\n\n`,
      ].join("");
      return new HttpResponse(sse, { headers: { "content-type": "text/event-stream" } });
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("AssistantPanel · ícono en cada pantalla (E1a · F3)", () => {
  beforeAll(async () => {
    await import("./AssistantPanel");
  });

  it("no muestra el ícono en Inicio ni cuando el módulo está apagado, y no pide State antes de abrirlo", () => {
    const home = mountPanel("/org");
    expect(screen.queryByRole("button", { name: "Preguntarle al Asistente" })).not.toBeInTheDocument();
    expect(stateCalls).toBe(0);
    home.unmount();

    const off = mountPanel("/org/roles/role-1", { ...businessWithAssistant, features: [] });
    expect(screen.queryByRole("button", { name: "Preguntarle al Asistente" })).not.toBeInTheDocument();
    expect(stateCalls).toBe(0);
    off.unmount();

    mountPanel("/org/roles/role-1");
    expect(screen.getByRole("button", { name: "Preguntarle al Asistente" })).toHaveAttribute("aria-expanded", "false");
    expect(stateCalls).toBe(0);
  });

  it("abre el panel con chip y sugerencias, conserva lo escrito atrás, envía context y Esc devuelve el foco", async () => {
    const app = mountPanel("/org/roles/role-1");
    const input = screen.getByLabelText("Descripción del rol");
    await app.user.type(input, "Borrador sin guardar");

    const trigger = screen.getByRole("button", { name: "Preguntarle al Asistente" });
    await app.user.click(trigger);

    const panel = await screen.findByRole("region", { name: "Asistente" });
    expect(await within(panel).findByText("Estás en")).toBeVisible();
    expect(within(panel).getByText("Rol · Vendedores")).toBeVisible();
    expect(within(panel).getByText("¿Qué querés saber de Vendedores?")).toBeVisible();
    expect(input).toHaveValue("Borrador sin guardar");
    expect(await axe(app.container)).toHaveNoViolations();

    // Quitar y volver a usar la referencia a la pantalla.
    await app.user.click(within(panel).getByRole("button", { name: "Quitar la referencia a esta pantalla" }));
    expect(within(panel).getByText("Sin pantalla de referencia")).toBeVisible();
    await app.user.click(within(panel).getByRole("button", { name: "Usar esta" }));
    expect(within(panel).getByText("Rol · Vendedores")).toBeVisible();

    // Tocar una pregunta sugerida envía el contexto de pantalla con el registro.
    const suggestion = within(panel).getByRole("button", { name: "¿Quiénes tienen este rol?" });
    await app.user.click(suggestion);
    await waitFor(() => expect(sentBodies).toHaveLength(1));
    expect(sentBodies[0]?.context).toEqual({
      screen: "business.roles.detail",
      record: { type: "role", id: "role-1" },
    });

    // Escape cierra el panel, conserva el borrador atrás y devuelve el foco al ícono.
    await app.user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("region", { name: "Asistente" })).not.toBeInTheDocument());
    expect(input).toHaveValue("Borrador sin guardar");
    await waitFor(() => expect(trigger).toHaveFocus());
  }, 15_000);

  it("con state.context=false oculta el chip de pantalla y envía la consulta sin context", async () => {
    server.use(http.get("/api/organization/assistant", () => HttpResponse.json({ ...baseState, context: false })));
    const app = mountPanel("/org/roles/role-1");
    await app.user.click(screen.getByRole("button", { name: "Preguntarle al Asistente" }));

    const panel = await screen.findByRole("region", { name: "Asistente" });
    const box = await within(panel).findByRole("textbox", { name: "Tu consulta" });
    expect(within(panel).queryByText("Estás en")).not.toBeInTheDocument();
    await app.user.type(box, "Hola{Enter}");
    await waitFor(() => expect(sentBodies).toHaveLength(1));
    expect(sentBodies[0]?.context).toBeUndefined();
  });

  // Tecla por tecla: al pegar el texto no se veía que el marco se llevaba el foco con el primer espacio.
  it.each([["la compu", false], ["el celular", true]] as const)("en %s, una frase escrita en la caja queda entera", async (_, phone) => {
    if (phone) asPhone();
    const app = mountPanel("/org/roles/role-1");
    const box = await within(await openPanel(app)).findByRole("textbox", { name: "Tu consulta" });
    await app.user.click(box);
    await app.user.keyboard("hola que tal");
    expect(box).toHaveValue("hola que tal");
    expect(box).toHaveFocus();
  });

  it.each(["{Home}", "{End}", "{ArrowUp}", "{ArrowDown}"])("en la caja, %s mueve el cursor y no se lleva el foco", async (key) => {
    const app = mountPanel("/org/roles/role-1");
    const box = await within(await openPanel(app)).findByRole("textbox", { name: "Tu consulta" });
    await app.user.click(box);
    await app.user.keyboard(`hola${key}`);
    expect(box).toHaveFocus();
  });

  it("en el teléfono muestra el ícono en la barra incluso con ‹, abre a pantalla completa y oculta la barra inferior", async () => {
    asPhone();
    const app = mountPanel("/org/roles/role-1");
    const trigger = screen.getByRole("button", { name: "Preguntarle al Asistente" });
    expect(trigger).toBeVisible();
    expect(screen.getByRole("navigation", { name: "Secciones" })).toBeVisible();

    await app.user.click(trigger);
    const panel = await screen.findByRole("region", { name: "Asistente" });
    expect(within(panel).getByRole("button", { name: "Volver a la pantalla" })).toBeVisible();
    expect(screen.queryByRole("navigation", { name: "Secciones" })).not.toBeInTheDocument();

    await app.user.click(within(panel).getByRole("button", { name: "Volver a la pantalla" }));
    await waitFor(() => expect(screen.queryByRole("region", { name: "Asistente" })).not.toBeInTheDocument());
    expect(screen.getByRole("navigation", { name: "Secciones" })).toBeVisible();
  });

  it("al cambiar de organización el panel se cierra sin dejar nada a la vista", async () => {
    const app = mountPanel("/org/roles/role-1");
    await app.user.click(screen.getByRole("button", { name: "Preguntarle al Asistente" }));
    await screen.findByRole("region", { name: "Asistente" });

    act(() => {
      app.client.setQueryData(currentUserQueryKey, {
        ...businessWithAssistant,
        activeTenantId: "other-tenant-id",
      });
    });
    await waitFor(() => expect(screen.queryByRole("region", { name: "Asistente" })).not.toBeInTheDocument());
  });
});
