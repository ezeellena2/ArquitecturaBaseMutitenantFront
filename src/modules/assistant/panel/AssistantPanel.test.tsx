import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode, useState } from "react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { http, HttpResponse } from "msw";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { AppProviders } from "@/app/providers";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { PrivateLayoutFrame } from "@/layouts/PrivateLayoutFrame";
import { businessNavigation } from "@/layouts/navigation/business";
import { platformNavigationWithHome } from "@/layouts/navigation/platform";
import type { AssistantMessageResponse, AssistantStateResponse, SendAssistantMessageRequest } from "@/modules/assistant/api/types";
import { clearAccessError, getAccessError } from "@/shared/api/accessErrorStore";
import { createQueryClient } from "@/shared/api/queryClient";
import type { MeResponse } from "@/shared/api/types";
import { useAssistantContext, useReportActiveFilters } from "@/shared/assistant-context";
import { useBreadcrumbLeaf } from "@/shared/hooks/useBreadcrumbLeaf";
import { useUnsavedWork } from "@/shared/hooks/useUnsavedWork";
import { Page } from "@/shared/ui/Page";
import { SidePanel } from "@/shared/ui/SidePanel";
import { mainSiteHost } from "@/tenancy/publicSite";
import { PublicSiteHostContext } from "@/tenancy/usePublicSite";
import { fixtureAuth } from "@/test/mocks/authContext";
import { businessE6Admin, platformOperator } from "@/test/mocks/currentUsers";
import { meHandlerFor } from "@/test/mocks/handlers";
import { server } from "@/test/mocks/server";
import { asPhone, atWidth } from "@/test/utils/phone";
import { rereadAll } from "@/test/utils/rereadAll";
import { assistantRegistration } from "../registration";
import { mountSettings } from "../settings/settingsTestSupport";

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

function FormEntryStub() {
  useBreadcrumbLeaf("Reparaciones");
  useAssistantContext({ record: { type: "form", id: "form-1" } });
  useReportActiveFilters(["status"]);
  useUnsavedWork(true);
  return <Page title="Cargar respuesta"><p>{"Reparaciones"}</p></Page>;
}

/** Una pantalla que abre lo suyo al costado, como las respuestas de un formulario. */
function AnswersStub() {
  const [open, setOpen] = useState(false);
  return (
    <Page title="Respuestas">
      <button type="button" onClick={() => setOpen(true)}>{"Abrir respuesta"}</button>
      <SidePanel open={open} onClose={() => setOpen(false)} label="Respuesta VIS-000126"><p>{"Contenido"}</p></SidePanel>
    </Page>
  );
}

function mountPanel(path: string, me: MeResponse = businessWithAssistant, client = createQueryClient({ queries: { retry: false }, mutations: { retry: false } })) {
  server.use(meHandlerFor(me));
  client.setQueryData(currentUserQueryKey, me);
  const platform = me.access === "platform";
  if (platform) serveAssistant("/api/platform/assistant");
  const auth = fixtureAuth(platform ? "platform-operator" : "business-e6-admin");
  const router = createMemoryRouter(
    [
      {
        element: <PrivateLayoutFrame navigation={platform ? platformNavigationWithHome : businessNavigation} scope={platform ? "platform" : "business"} />,
        children: [
          { path: "/org", element: <Page title="Inicio"><p>{"Inicio"}</p></Page> },
          { path: "/org/roles/:id", element: <RoleDetailStub /> },
          { path: "/org/usuarios", element: <Page title="Usuarios"><p>{"Listado"}</p></Page> },
          { path: "/plataforma/trabajos", element: <Page title="Trabajos"><p>{"Listado"}</p></Page> },
          { path: "/org/formularios/:id/respuestas", element: <AnswersStub /> },
          { path: "/org/formularios/:id/cargar", element: <FormEntryStub /> },
        ],
      },
    ],
    { initialEntries: [path] },
  );
  // Como `main.tsx`: en desarrollo cada efecto corre dos veces, y lo que el panel recuerda tiene que sobrevivir a eso.
  const view = render(
    <StrictMode>
      <PublicSiteHostContext.Provider value={mainSiteHost}>
        <AppProviders client={client} authContext={auth} modules={[assistantRegistration]}>
          <RouterProvider router={router} />
        </AppProviders>
      </PublicSiteHostContext.Provider>
    </StrictMode>,
  );
  return { ...view, client, router, user: userEvent.setup() };
}

async function openPanel(app: ReturnType<typeof mountPanel>) {
  await app.user.click(screen.getByRole("button", { name: "Preguntarle al Asistente" }));
  return screen.findByRole("region", { name: "Asistente" });
}

const openBox = async (app: ReturnType<typeof mountPanel>) => within(await openPanel(app)).findByRole("textbox", { name: "Tu consulta" });
/** Pregunta y espera la respuesta, con su «Ver rol». */
async function ask(app: ReturnType<typeof mountPanel>, text = "Hola") {
  const box = await openBox(app);
  await app.user.click(box);
  await app.user.keyboard(`${text}{Enter}`);
  await screen.findByRole("link", { name: "Ver rol" });
  await waitFor(() => expect(box).toBeEnabled());
  return box;
}
async function closePanel(app: ReturnType<typeof mountPanel>) {
  await app.user.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByRole("region", { name: "Asistente" })).not.toBeInTheDocument());
}
async function choose(app: ReturnType<typeof mountPanel>, option: string) {
  screen.getByRole("button", { name: "Opciones de la conversación" }).focus();
  await app.user.keyboard("{Enter}");
  await app.user.click(await screen.findByRole("menuitem", { name: option }));
}

const conversation = {
  id: "conv-1",
  title: "Roles",
  isSaved: false,
  version: 1,
  createdAtUtc: "2026-12-26T12:00:00Z",
  lastActivityAtUtc: "2026-12-26T12:00:00Z",
  available: true,
  hasDeletedAccount: false,
};

const answer: AssistantMessageResponse = {
  id: "a1",
  role: "assistant",
  text: "Lo tienen 3 personas.",
  status: "Complete",
  createdAtUtc: "2026-12-26T12:00:01Z",
  version: 1,
  attachments: [],
  links: [],
  sources: [{ screen: "business.roles.detail", label: "Ver rol", path: "/org/roles/role-1" }],
};

let stateCalls = 0;
let created = 0;
let sentBodies: SendAssistantMessageRequest[] = [];
/** Lo que el servidor guardó de la conversación: se vuelve a leer cada vez que se abre. */
let stored: AssistantMessageResponse[] = [];

beforeEach(() => {
  stateCalls = 0;
  created = 0;
  sentBodies = [];
  stored = [];
  Element.prototype.scrollTo = vi.fn();
  serveAssistant("/api/organization/assistant");
});

function serveAssistant(root: string) {
  server.use(
    http.get(root, () => {
      stateCalls++;
      return HttpResponse.json(baseState);
    }),
    http.get(root + "/conversations", () => HttpResponse.json({ items: [], hasMore: false })),
    http.post(root + "/conversations", () => {
      created++;
      return HttpResponse.json({ ...conversation, title: null }, { status: 201 });
    }),
    http.get(root + "/conversations/conv-1", () =>
      HttpResponse.json({ conversation, messages: { items: stored, hasMore: false }, activeTurnId: null })),
    http.post(root + "/conversations/conv-1/messages", async ({ request }) => {
      const body = (await request.json()) as SendAssistantMessageRequest;
      sentBodies.push(body);
      stored = [{ ...answer, id: "u1", role: "user", text: body.text ?? "", createdAtUtc: "2026-12-26T12:00:00Z", sources: [] }, answer];
      const sse = [
        `event: start\ndata: ${JSON.stringify({ turnId: "t1", userMessageId: "u1", assistantMessageId: "a1", conversationVersion: 2 })}\n\n`,
        `event: done\ndata: ${JSON.stringify({
          turnId: "t1",
          conversationVersion: 2,
          message: answer,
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
}

afterEach(() => {
  vi.unstubAllGlobals();
  clearAccessError();
});

describe("AssistantPanel · ícono en cada pantalla (E1a · F3)", () => {
  it("F4 al elegir un ejemplo queda editable en el panel, sin crear conversación ni enviar nada", async () => {
    const text = "¿Qué roles hay?";
    server.use(http.get("/api/organization/assistant/capabilities", () => HttpResponse.json({ areas: [{
      access: "business", area: "Roles", items: [{ key: "org_roles", version: 1, kind: "read", example: text, description: "Lista roles",
        channels: [{ channel: "assistant", on: true }] }],
    }] })));
    const app = mountSettings(businessWithAssistant, "/org/asistente/capacidades");
    await app.user.click(await screen.findByRole("button", { name: /Qué roles hay/ }));
    const input = await screen.findByRole("textbox", { name: "Tu consulta" });
    await waitFor(() => expect(input).toHaveValue(text));
    await app.user.type(input, " Más");
    expect(input).toHaveValue(text + " Más");
    await app.user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("textbox", { name: "Tu consulta" })).not.toBeInTheDocument());
    await app.user.click(screen.getByRole("button", { name: /Qué roles hay/ }));
    const reopened = await screen.findByRole("textbox", { name: "Tu consulta" });
    await waitFor(() => expect(reopened).toHaveValue(text + " Más\n" + text));
    expect(app.router.state.location.pathname).toBe("/org/asistente/capacidades");
    expect(app.router.state.location.search).toBe("");
    expect(created).toBe(0);
    expect(sentBodies).toEqual([]);
  });

  it("F4 lleva del panel al catálogo sin mandar un mensaje", async () => {
    const app = mountPanel("/org/usuarios");
    const panel = await openPanel(app);
    expect(await within(panel).findByRole("link", { name: "Qué podés pedirme" })).toHaveAttribute("href", "/org/asistente/capacidades");
    expect(sentBodies).toEqual([]);
  });

  beforeAll(async () => {
    await import("./AssistantPanel");
  });

  it("retira la referencia, las preguntas y el registro al revocar Ver trabajos mientras sigue abierto el panel", async () => {
    const me: MeResponse = {
      ...platformOperator,
      effectivePermissions: { ...platformOperator.effectivePermissions, platform: ["platform.assistant.use", "platform.jobs.read"] },
      moduleCapabilities: [{ key: "assistant", available: true, canConfigure: false, canReadUsage: false }],
    };
    const app = mountPanel("/plataforma/trabajos?trabajo=rate-limit.counter-cleanup", me);
    const panel = within(await openPanel(app));
    const box = await panel.findByRole("textbox", { name: "Tu consulta" });
    expect(panel.getByRole("button", { name: "¿Qué borra?" })).toBeVisible();
    expect(panel.getByText("Horarios")).toBeVisible();
    const revoked = { ...me, effectivePermissions: { ...me.effectivePermissions, platform: ["platform.assistant.use"] } };
    server.use(meHandlerFor(revoked));
    await act(async () => { app.client.setQueryData(currentUserQueryKey, revoked); });
    await waitFor(() => expect(panel.queryByText("Horarios")).toBeNull());
    expect(panel.queryByRole("button", { name: "¿Qué borra?" })).toBeNull();
    expect(panel.getByText("Contesto con tus permisos.")).toBeVisible();
    await app.user.type(box, "Hola{Enter}");
    await waitFor(() => expect(sentBodies).toHaveLength(1));
    expect(sentBodies[0]?.context).toBeUndefined();
  });

  it.each(["el último permiso alternativo", "el módulo"])("retira el contexto de Respuestas al perder %s con el panel abierto", async (loss) => {
    const me: MeResponse = {
      ...businessWithAssistant, features: ["assistant", "forms"],
      effectivePermissions: { ...businessWithAssistant.effectivePermissions, organization: ["assistant.use", "formapprovals.decide"] },
    };
    const app = mountPanel("/org/formularios/form-1/respuestas", me);
    const panel = within(await openPanel(app));
    const ask = { name: "¿Cómo apruebo o corrijo una respuesta?" };
    expect(await panel.findByRole("button", ask)).toBeVisible();
    expect(panel.getByText("Respuestas del formulario")).toBeVisible();
    const box = panel.getByRole("textbox", { name: "Tu consulta" });
    const revoked = loss === "el módulo"
      ? { ...me, features: ["assistant"] }
      : { ...me, effectivePermissions: { ...me.effectivePermissions, organization: ["assistant.use"] } };
    server.use(meHandlerFor(revoked));
    await act(async () => { app.client.setQueryData(currentUserQueryKey, revoked); });
    await waitFor(() => expect(panel.queryByRole("button", ask)).toBeNull());
    expect(panel.queryByText("Respuestas del formulario")).toBeNull();
    expect(panel.getByText("Contesto con tus permisos.")).toBeVisible();
    await app.user.type(box, "Hola{Enter}");
    await waitFor(() => expect(sentBodies).toHaveLength(1));
    expect(sentBodies[0]?.context).toBeUndefined();
  });

  it("al perder forms.read conserva la pantalla de carga y sus avisos, sin nombre ni identificador del formulario", async () => {
    const me: MeResponse = {
      ...businessWithAssistant, features: ["assistant", "forms"],
      effectivePermissions: { ...businessWithAssistant.effectivePermissions, organization: ["assistant.use", "formrecords.create", "forms.read"] },
    };
    const app = mountPanel("/org/formularios/form-1/cargar", me);
    const panel = within(await openPanel(app));
    expect(await panel.findByText("Cargar respuesta · Reparaciones")).toBeVisible();
    const revoked = { ...me, effectivePermissions: { ...me.effectivePermissions, organization: ["assistant.use", "formrecords.create"] } };
    server.use(meHandlerFor(revoked));
    await act(async () => { app.client.setQueryData(currentUserQueryKey, revoked); });
    await waitFor(() => expect(panel.queryAllByText(/Reparaciones/)).toHaveLength(0));
    expect(panel.getByText("Cargar respuesta")).toBeVisible();
    await app.user.click(panel.getByRole("button", { name: "¿Puedo corregir una respuesta después de enviarla?" }));
    await waitFor(() => expect(sentBodies).toHaveLength(1));
    expect(sentBodies[0]?.context).toEqual({ screen: "business.forms.entry", filtered: true, unsaved: true });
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

  it.each(["Cerrar", "Escape"])("permite salir del aviso con %s sin aceptar ni perder el borrador", async (exit) => {
    server.use(http.get("/api/organization/assistant", () => HttpResponse.json({ ...baseState, noticeAccepted: false })));
    const app = mountPanel("/org/roles/role-1");
    const input = screen.getByLabelText("Descripción del rol");
    await app.user.type(input, "Borrador");
    const trigger = screen.getByRole("button", { name: "Preguntarle al Asistente" });
    await app.user.click(trigger);
    const notice = await screen.findByRole("dialog", { name: "Antes de tu primera consulta" });
    if (exit === "Escape") await app.user.keyboard("{Escape}");
    else await app.user.click(within(notice).getByRole("button", { name: "Cerrar" }));
    await waitFor(() => expect(trigger).toHaveFocus());
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Asistente" })).not.toBeInTheDocument();
    expect(input).toHaveValue("Borrador");
    await app.user.click(trigger);
    expect(await screen.findByRole("dialog", { name: "Antes de tu primera consulta" })).toBeVisible();
  });

  it("abre el panel con chip y sugerencias, conserva lo escrito atrás, envía context y Esc devuelve el foco", async () => {
    const app = mountPanel("/org/roles/role-1");
    const input = screen.getByLabelText("Descripción del rol");
    await app.user.type(input, "Borrador sin guardar");

    const trigger = screen.getByRole("button", { name: "Preguntarle al Asistente" });
    // Por acá lo encuentra la regla de la barra azul (`theme-tokens.test.ts` mide sus colores).
    expect(trigger).toHaveAttribute("data-slot", "panel-trigger");
    await app.user.click(trigger);

    const panel = await screen.findByRole("region", { name: "Asistente" });
    expect(await within(panel).findByText("Estás en")).toBeVisible();
    // Atenuado quedaba por debajo de 4,5:1 sobre el tinte de la marca.
    expect(within(panel).getByText("Estás en").className).not.toMatch(/opacity-/);
    expect(within(panel).getByText("Roles · Vendedores")).toBeVisible();
    expect(within(panel).getByText("¿Qué querés saber de Vendedores?")).toBeVisible();
    expect(within(panel).getByText("Contesto con tus permisos, sobre lo que estás viendo.")).toBeVisible();
    // La caja del panel es angosta: el texto largo del Inicio ocupaba dos renglones.
    expect(within(panel).getByRole("textbox", { name: "Tu consulta" })).toHaveAttribute("placeholder", "Preguntá algo");
    expect(input).toHaveValue("Borrador sin guardar");
    expect(await axe(app.container)).toHaveNoViolations();

    // Quitar y volver a usar la referencia a la pantalla.
    await app.user.click(within(panel).getByRole("button", { name: "Quitar la referencia a esta pantalla" }));
    expect(within(panel).getByText("Sin pantalla de referencia")).toBeVisible();
    // Sin la referencia no promete contestar sobre la pantalla.
    expect(within(panel).getByText("Contesto con tus permisos.")).toBeVisible();
    await app.user.click(within(panel).getByRole("button", { name: "Usar esta" }));
    expect(within(panel).getByText("Roles · Vendedores")).toBeVisible();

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
    expect(within(panel).getByText("Contesto con tus permisos.")).toBeVisible();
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

  it("en el teléfono, lo que tapa queda fuera del teclado y del lector hasta cerrarlo, y el foco vuelve al ícono", async () => {
    asPhone();
    const app = mountPanel("/org/roles/role-1");
    const main = screen.getByRole("main");
    expect(main).not.toHaveAttribute("inert");

    const panel = await openPanel(app);
    expect(main).toHaveAttribute("inert");
    expect(main).not.toContainElement(panel);
    expect(panel.closest("[inert]")).toBeNull();
    expect(await axe(app.container)).toHaveNoViolations();

    await app.user.keyboard("{Escape}");
    await waitFor(() => expect(main).not.toHaveAttribute("inert"));
    await waitFor(() => expect(screen.getByRole("button", { name: "Preguntarle al Asistente" })).toHaveFocus());
  });

  // El dibujo queda del tamaño del tablero y se agranda lo que se toca, hasta 44. Se mide desde adentro del borde: a uno de 40
  // con borde de 1 le van 3 por lado.
  it("en el teléfono, sus botones chicos se tocan en 44", async () => {
    asPhone();
    const app = mountPanel("/org/roles/role-1");
    const zone = (button: HTMLElement) => button.className.split(" ").filter((name) => name.includes("after:")).map((name) => name.replace("max-md:", ""));
    const trigger = screen.getByRole("button", { name: "Preguntarle al Asistente" });
    expect(trigger).toHaveClass("size-10", "relative");
    expect(zone(trigger)).toEqual(["after:absolute", "after:-inset-0.75"]);

    const panel = await openPanel(app);
    const back = within(panel).getByRole("button", { name: "Volver a la pantalla" });
    expect(back).toHaveClass("size-10", "relative");
    expect(zone(back)).toEqual(["after:absolute", "after:-inset-0.75"]);
    expect(within(panel).getByRole("button", { name: "Opciones de la conversación" })).toHaveClass("max-md:size-11");
    const detach = await within(panel).findByRole("button", { name: "Quitar la referencia a esta pantalla" });
    expect(detach).toHaveClass("size-7.5", "relative");
    expect(zone(detach)).toEqual(["after:absolute", "after:-inset-1.75"]);
    const suggestion = within(panel).getByRole("button", { name: "¿Quiénes tienen este rol?" });
    expect(suggestion).toHaveClass("min-h-10.5", "relative");
    expect(zone(suggestion)).toEqual(["after:absolute", "after:inset-x-0", "after:-inset-y-0.5"]);
    await app.user.click(detach);
    const reattach = within(panel).getByRole("button", { name: "Usar esta" });
    expect(reattach).toHaveClass("min-h-7.5", "relative");
    expect(zone(reattach)).toEqual(["after:absolute", "after:inset-x-0", "after:-inset-y-1.75"]);

    await app.user.click(within(panel).getByRole("textbox", { name: "Tu consulta" }));
    await app.user.keyboard("Hola{Enter}");
    const link = await within(panel).findByRole("link", { name: "Ver rol" });
    expect(link).toHaveClass("max-md:min-h-10", "relative");
    expect(zone(link)).toEqual(["after:absolute", "after:inset-x-0", "after:-inset-y-0.75"]);
  });

  it("en la compu, la pantalla de al lado sigue en uso con el panel abierto", async () => {
    const app = mountPanel("/org/roles/role-1");
    await openPanel(app);
    expect(screen.getByRole("main")).not.toHaveAttribute("inert");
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

// Escriben tecla por tecla y abren el panel dos o tres veces: con la máquina cargada pasan de los 5 segundos.
const longTrip = 15_000;

describe("AssistantPanel · cerrarlo no pierde la charla (E1a · corrección 9)", () => {
  beforeAll(async () => {
    await import("./AssistantPanel");
  });

  it.each([
    ["otra pantalla", "/org/usuarios"],
    ["la misma ficha, donde la dirección no cambia", "/org/roles/role-1"],
  ])("en el teléfono, «Ver rol» desde %s cierra el panel y deja ver el rol", async (_, path) => {
    asPhone();
    const app = mountPanel(path);
    await ask(app);

    await app.user.click(screen.getByRole("link", { name: "Ver rol" }));

    await waitFor(() => expect(screen.queryByRole("region", { name: "Asistente" })).not.toBeInTheDocument());
    expect(app.router.state.location.pathname).toBe("/org/roles/role-1");
    expect(await screen.findByRole("heading", { name: "Vendedores" })).toBeVisible();
    await waitFor(() => expect(screen.getByRole("button", { name: "Preguntarle al Asistente" })).toHaveFocus());
  });

  it("en el teléfono, ir a otra pantalla por otro camino también lo cierra, y no se vuelve a abrir solo", async () => {
    asPhone();
    const app = mountPanel("/org/usuarios");
    await openPanel(app);
    await act(() => app.router.navigate("/org/roles/role-1"));
    await waitFor(() => expect(screen.queryByRole("region", { name: "Asistente" })).not.toBeInTheDocument());
    await act(() => app.router.navigate("/org/usuarios"));
    expect(screen.queryByRole("region", { name: "Asistente" })).not.toBeInTheDocument();
  });

  it("en el teléfono deja libres la hora y la barra de gestos, y en la compu no suma ese margen", async () => {
    const margins = ["pt-[env(safe-area-inset-top)]", "pb-[env(safe-area-inset-bottom)]"];
    const restore = asPhone();
    const phone = mountPanel("/org/usuarios");
    expect((await openPanel(phone)).parentElement).toHaveClass("fixed", "inset-0", ...margins);
    phone.unmount();
    restore();
    const desktop = (await openPanel(mountPanel("/org/usuarios"))).parentElement;
    for (const margin of margins) expect(desktop).not.toHaveClass(margin);
  });

  it("en la compu, «Ver rol» lleva al rol y el panel sigue al costado con la charla", async () => {
    const app = mountPanel("/org/usuarios");
    await ask(app);
    await app.user.click(screen.getByRole("link", { name: "Ver rol" }));
    expect(await screen.findByRole("heading", { name: "Vendedores" })).toBeVisible();
    expect(screen.getByRole("region", { name: "Asistente" })).toBeVisible();
    expect(screen.getByText("Lo tienen 3 personas.")).toBeVisible();
  });

  it.each([["la compu", false], ["el celular", true]] as const)("en %s, al cerrar y volver a abrir siguen la charla y lo escrito", async (_, phone) => {
    if (phone) asPhone();
    const app = mountPanel("/org/roles/role-1");
    await app.user.click(await ask(app));
    await app.user.keyboard("y cuántos son de Norte");
    await closePanel(app);

    const box = await openBox(app);

    expect(await screen.findByText("Lo tienen 3 personas.")).toBeVisible();
    expect(box).toHaveValue("y cuántos son de Norte");
    await waitFor(() => expect(box).toBeEnabled());
    await app.user.click(box);
    await app.user.keyboard("{Enter}");
    await waitFor(() => expect(sentBodies.map((body) => body.text)).toEqual(["Hola", "y cuántos son de Norte"]));
    expect(created).toBe(1);
  }, longTrip);

  it("lo escrito vuelve aunque todavía no haya una conversación", async () => {
    const app = mountPanel("/org/roles/role-1");
    await app.user.click(await openBox(app));
    await app.user.keyboard("a medio escribir");
    await closePanel(app);
    expect(await openBox(app)).toHaveValue("a medio escribir");
    expect(created).toBe(0);
  });

  it("lo que se mandó no vuelve a la caja, y una sugerencia no se lleva lo escrito", async () => {
    const app = mountPanel("/org/roles/role-1");
    await app.user.click(await openBox(app));
    await app.user.keyboard("borrador");
    await app.user.click(screen.getByRole("button", { name: "¿Quiénes tienen este rol?" }));
    const link = await screen.findByRole("link", { name: "Ver rol" });
    expect(link).toBeVisible();
    await closePanel(app);

    const box = await openBox(app);
    expect(box).toHaveValue("borrador");
    await waitFor(() => expect(box).toBeEnabled());
    await app.user.click(box);
    await app.user.keyboard("{Enter}");
    await waitFor(() => expect(sentBodies.at(-1)?.text).toBe("borrador"));
    await waitFor(() => expect(box).toBeEnabled());
    await closePanel(app);
    expect(await openBox(app)).toHaveValue("");
  }, longTrip);

  it("«Nueva conversación» empieza de cero, también después de cerrar y abrir", async () => {
    const app = mountPanel("/org/roles/role-1");
    await app.user.click(await ask(app));
    await app.user.keyboard("a medias");
    await choose(app, "Nueva conversación");
    expect(await screen.findByText("¿Qué querés saber de Vendedores?")).toBeVisible();
    expect(screen.getByRole("textbox", { name: "Tu consulta" })).toHaveValue("");
    expect(screen.getByRole("button", { name: "Opciones de la conversación" })).toHaveFocus();
    await closePanel(app);

    expect(await openBox(app)).toHaveValue("");
    expect(screen.getByText("¿Qué querés saber de Vendedores?")).toBeVisible();
    expect(screen.queryByText("Lo tienen 3 personas.")).not.toBeInTheDocument();
  });

  it("el ⋮ ofrece lo mismo que el Inicio para la conversación abierta, y sin una, solo empezar", async () => {
    const app = mountPanel("/org/roles/role-1");
    await openBox(app);
    const options = screen.getByRole("button", { name: "Opciones de la conversación" });
    options.focus();
    await app.user.keyboard("{Enter}");
    expect((await screen.findAllByRole("menuitem")).map((item) => item.textContent)).toEqual(["Nueva conversación"]);
    await app.user.keyboard("{Escape}");
    // Esc cierra el menú y no el panel.
    expect(screen.getByRole("region", { name: "Asistente" })).toBeVisible();

    await app.user.click(screen.getByRole("textbox", { name: "Tu consulta" }));
    await app.user.keyboard("Hola{Enter}");
    await screen.findByRole("link", { name: "Ver rol" });
    options.focus();
    await app.user.keyboard("{Enter}");
    expect((await screen.findAllByRole("menuitem")).map((item) => item.textContent))
      .toEqual(["Nueva conversación", "Guardar", "Renombrar", "Exportar en Markdown", "Exportar en PDF", "Borrar"]);
  });

  it("en el teléfono, el ⋮ abre su hoja con el nombre de la conversación, y borrarla la olvida", async () => {
    asPhone();
    const deleted: string[] = [];
    server.use(http.delete("/api/organization/assistant/conversations/conv-1", ({ request }) => {
      deleted.push(new URL(request.url).search);
      return new HttpResponse(null, { status: 204 });
    }));
    const app = mountPanel("/org/roles/role-1");
    await app.user.click(await ask(app));
    await app.user.keyboard("a medias");
    await app.user.click(screen.getByRole("button", { name: "Opciones de la conversación" }));
    const sheet = await screen.findByRole("dialog", { name: "Roles" });
    await app.user.click(within(sheet).getByRole("menuitem", { name: "Borrar: Roles" }));
    const dialog = await screen.findByRole("dialog", { name: "¿Borrar la conversación?" });
    await app.user.click(within(dialog).getByRole("button", { name: "Borrar" }));
    expect(await screen.findByText("Borraste la conversación.")).toBeVisible();
    expect(deleted).toEqual(["?version=1"]);

    // Se pide otra vez solo si el panel todavía la recuerda.
    server.use(http.get("/api/organization/assistant/conversations/conv-1", () => HttpResponse.json({ code: "Assistant.Conversation.NotFound", detail: "No encontramos esa conversación." }, { status: 404 })));
    await app.user.click(screen.getByRole("button", { name: "Volver a la pantalla" }));
    expect(await openBox(app)).toHaveValue("");
    expect(await screen.findByText("¿Qué querés saber de Vendedores?")).toBeVisible();
    expect(screen.queryByText("No encontramos esa conversación.")).not.toBeInTheDocument();
  }, longTrip);

  it("si la conversación ya no está, avisa una vez y empieza de cero", async () => {
    const app = mountPanel("/org/roles/role-1");
    await app.user.click(await ask(app));
    await app.user.keyboard("a medias");
    await closePanel(app);
    let reads = 0;
    server.use(http.get("/api/organization/assistant/conversations/conv-1", () => {
      reads++;
      return HttpResponse.json({ code: "Assistant.Conversation.NotFound", detail: "No encontramos esa conversación." }, { status: 404 });
    }));

    await openPanel(app);
    expect(await screen.findByText("No encontramos esa conversación.")).toBeVisible();
    expect(await screen.findByText("¿Qué querés saber de Vendedores?")).toBeVisible();
    expect(screen.getByRole("textbox", { name: "Tu consulta" })).toHaveValue("");
    const once = reads;
    await closePanel(app);
    expect(await openBox(app)).toHaveValue("");
    expect(reads).toBe(once);
  });

  it("si no puede releer la conversación, lo dice con «Reintentar» y no muestra una charla vacía", async () => {
    const app = mountPanel("/org/roles/role-1");
    await ask(app);
    await closePanel(app);
    server.use(http.get("/api/organization/assistant/conversations/conv-1", () => HttpResponse.json({ code: "Server.Unexpected", traceId: "t" }, { status: 503 }), { once: true }));

    await openPanel(app);
    await app.user.click(await screen.findByRole("button", { name: "Reintentar" }));
    expect(await screen.findByText("Lo tienen 3 personas.")).toBeVisible();
  });

  it("en otra organización no aparece nada", async () => {
    const app = mountPanel("/org/roles/role-1");
    await app.user.click(await ask(app));
    await app.user.keyboard("solo de esta");
    act(() => { app.client.setQueryData(currentUserQueryKey, { ...businessWithAssistant, activeTenantId: "other-tenant-id" }); });
    await waitFor(() => expect(screen.queryByRole("region", { name: "Asistente" })).not.toBeInTheDocument());

    expect(await openBox(app)).toHaveValue("");
    expect(screen.getByText("¿Qué querés saber de Vendedores?")).toBeVisible();
    expect(screen.queryByText("Lo tienen 3 personas.")).not.toBeInTheDocument();
  });

  it("cambiar de perfil o salir lo olvida", async () => {
    const app = mountPanel("/org/roles/role-1");
    await app.user.click(await ask(app));
    await app.user.keyboard("antes de salir");
    app.unmount();
    // Lo que corren los dos (`useSwitchAccess` y `useSignOut`).
    app.client.clear();

    const again = mountPanel("/org/roles/role-1", businessWithAssistant, app.client);
    expect(await openBox(again)).toHaveValue("");
    expect(screen.getByText("¿Qué querés saber de Vendedores?")).toBeVisible();
    expect(screen.queryByText("Lo tienen 3 personas.")).not.toBeInTheDocument();
  });

  it("al volver del Inicio no se abre solo, y al abrirlo sigue la charla", async () => {
    const app = mountPanel("/org/roles/role-1");
    await ask(app);
    await act(() => app.router.navigate("/org"));
    expect(await screen.findByRole("heading", { name: "Inicio" })).toBeVisible();
    expect(screen.queryByRole("region", { name: "Asistente" })).not.toBeInTheDocument();
    await act(() => app.router.navigate("/org/usuarios"));
    expect(await screen.findByRole("heading", { name: "Usuarios" })).toBeVisible();
    expect(screen.queryByRole("region", { name: "Asistente" })).not.toBeInTheDocument();

    await openPanel(app);
    expect(await screen.findByText("Lo tienen 3 personas.")).toBeVisible();
  });
});

describe("AssistantPanel · con una respuesta abierta al costado (E1a · corrección 12)", () => {
  beforeAll(async () => {
    await import("./AssistantPanel");
  });

  const answer = () => screen.queryByRole("dialog", { name: "Respuesta VIS-000126" });
  const assistant = () => screen.queryByRole("region", { name: "Asistente" });
  // 400 en cualquier pantalla (tablero IA-CtxRol): desde 1024 con mouse, 1 rem son 14.
  const width400 = ["w-[25rem]", "lg:pointer-fine:w-[28.5714rem]"];
  const room = ["[--ancho-panel-modulo:25rem]", "lg:pointer-fine:[--ancho-panel-modulo:28.5714rem]"];
  async function openBoth(width: number, first: "asistente" | "respuesta") {
    atWidth(width);
    const app = mountPanel("/org/formularios/form-1/respuestas");
    const openAnswer = () => app.user.click(screen.getByRole("button", { name: "Abrir respuesta" }));
    if (first === "respuesta") await openAnswer();
    await openPanel(app);
    if (first === "asistente") await openAnswer();
    return app;
  }

  it.each([
    [1440, "asistente"], [1440, "respuesta"], [1280, "asistente"], [1280, "respuesta"],
  ] as const)("a %i, abriendo primero %s, van uno al lado del otro y Esc cierra primero la respuesta", async (width, first) => {
    const app = await openBoth(width, first);
    // El marco publica el ancho del Asistente alrededor de los dos y la respuesta se corre eso.
    expect(screen.getByRole("main").parentElement).toHaveClass(...room);
    expect(assistant()?.parentElement).toHaveClass(...width400);
    expect(answer()).toHaveClass("right-[var(--ancho-panel-modulo,0px)]");

    await app.user.keyboard("{Escape}");
    expect(answer()).not.toBeInTheDocument();
    expect(assistant()).toBeVisible();
    await app.user.keyboard("{Escape}");
    await waitFor(() => expect(assistant()).not.toBeInTheDocument());
    expect(screen.getByRole("main").parentElement).not.toHaveClass(room[0]!);
  });

  it.each([
    [1279, "asistente"], [1024, "asistente"], [1024, "respuesta"], [768, "asistente"],
  ] as const)("a %i, abriendo primero %s, el Asistente va encima y Esc lo cierra a él primero", async (width, first) => {
    const app = await openBoth(width, first);
    expect(screen.getByRole("main").parentElement).not.toHaveClass(room[0]!);
    expect(assistant()?.parentElement).toHaveClass(...width400);

    await app.user.keyboard("{Escape}");
    await waitFor(() => expect(assistant()).not.toBeInTheDocument());
    expect(answer()).toBeVisible();
    await app.user.keyboard("{Escape}");
    expect(answer()).not.toBeInTheDocument();
  });
});

describe("AssistantPanel · le apagan el módulo con el panel abierto (E1a)", () => {
  beforeAll(async () => {
    await import("./AssistantPanel");
  });

  /** Lo que contesta el servidor desde que el módulo no está: ninguna de sus rutas existe, y `/api/me` ya no lo trae. */
  function turnOff(code: string) {
    const gone = () => HttpResponse.json({ code, detail: "No encontramos lo que buscás." }, { status: 404 });
    server.use(http.all("/api/organization/assistant", gone), http.all("/api/organization/assistant/*", gone),
      meHandlerFor({ ...businessWithAssistant, features: [] }));
  }
  async function expectGone() {
    await waitFor(() => expect(screen.queryByRole("region", { name: "Asistente" })).not.toBeInTheDocument());
    await waitFor(() => expect(screen.queryByRole("button", { name: "Preguntarle al Asistente" })).not.toBeInTheDocument());
    expect(screen.queryByText("No encontramos lo que buscás.")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Vendedores" })).toBeVisible();
  }

  it.each(["Http.NotFound", "Features.Module.NotFound"])("al mandar la primera consulta (%s) se cierra y se va el ícono", async (code) => {
    const app = mountPanel("/org/roles/role-1");
    await app.user.click(await openBox(app));
    await app.user.keyboard("Hola");
    turnOff(code);
    await app.user.keyboard("{Enter}");
    await expectGone();
  });

  it("al seguir una conversación también", async () => {
    const app = mountPanel("/org/roles/role-1");
    await app.user.click(await ask(app));
    turnOff("Features.Module.NotFound");
    await app.user.keyboard("y ahora{Enter}");
    await expectGone();
  });

  // Se quedó sin permiso para el Asistente y no para la pantalla: se cierra él, y lo que estaba mirando sigue ahí.
  it("si le sacan el permiso del Asistente, se cierra sin llevarse la pantalla de al lado", async () => {
    const app = mountPanel("/org/roles/role-1");
    await ask(app);
    const forbidden = () => HttpResponse.json({ code: "Http.Forbidden", detail: "No tenés permiso." }, { status: 403 });
    server.use(http.all("/api/organization/assistant", forbidden), http.all("/api/organization/assistant/*", forbidden),
      meHandlerFor({ ...businessWithAssistant, effectivePermissions: businessE6Admin.effectivePermissions }));
    await rereadAll(app.client);
    await expectGone();
    expect(getAccessError()).toBeNull();
  });

  it("al guardar la conversación también", async () => {
    const app = mountPanel("/org/roles/role-1");
    await ask(app);
    turnOff("Http.NotFound");
    await choose(app, "Guardar: Roles");
    await expectGone();
  });
});
