import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { server } from "@/test/mocks/server";
import { consumerWithoutOrganizations } from "@/test/mocks/currentUsers";
import { assistantRegistration } from "../registration";
import { businessManager, mountSettings, platformManager, settingsHandlers } from "../settings/settingsTestSupport";

const route = "/org/asistente/capacidades";
const api = "/api/organization/assistant/capabilities";
const who = (permissions: string[]) => ({ ...businessManager, effectivePermissions: { ...businessManager.effectivePermissions, organization: permissions } });
const user = who(["assistant.use"]);
const manager = who(["assistant.use", "assistant.configure"]);
const operator = { ...platformManager, effectivePermissions: { ...platformManager.effectivePermissions, platform: ["platform.assistant.read"] } };
const question = { kind: "read", key: "org_roles", version: 1, example: "¿Quiénes venden?", description: "Lista los roles", channels: [{ channel: "assistant", on: true }] };
const action = { ...question, kind: "action", key: "users.invite", example: "Invitá a Ana", permission: "Invitar usuarios",
  description: "Manda una invitación", confirmIn: "chat", channels: [{ channel: "assistant", on: false, reason: "Falta calificar el modelo" }, { channel: "mcp", on: true }] };
const area = { access: "business", area: "Roles y permisos", items: [question] };

beforeEach(() => settingsHandlers());

describe("F4 · Qué podés pedirme", () => {
  it("las cuatro rutas distinguen conversar de consultar el catálogo de Plataforma", () => {
    const guard = (path: string) => assistantRegistration.routes.find((entry) => entry.path === path)?.guard;
    expect(guard("/asistente/capacidades")?.({ ...consumerWithoutOrganizations, features: ["assistant"] })).toBe("allowed");
    expect(guard(route)?.(businessManager)).toBe("forbidden");
    expect(guard(route)?.(user)).toBe("allowed");
    expect(guard("/plataforma/asistente/capacidades")?.(operator)).toBe("forbidden");
    expect(guard("/plataforma/asistente/catalogo")?.(operator)).toBe("allowed");
    expect(guard("/plataforma/asistente/catalogo")?.(platformManager)).toBe("forbidden");
  });

  it("busca localmente sin acentos, muestra vacío y nunca amplía el alcance por la URL", async () => {
    const calls: string[] = [];
    server.use(http.get(api, ({ request }) => {
      calls.push(new URL(request.url).searchParams.get("all") ?? "false");
      return HttpResponse.json({ areas: [area] });
    }));
    const app = mountSettings(user, route + "?all=true");
    expect(await screen.findByText(question.description)).toBeVisible();
    expect(screen.queryByText("Toda la organización")).not.toBeInTheDocument();
    const search = screen.getByRole("searchbox");
    await app.user.type(search, "quienes");
    expect(screen.getByText(question.description)).toBeVisible();
    await app.user.type(search, "z");
    expect(screen.queryByText(question.description)).not.toBeInTheDocument();
    expect(screen.getByText("No hay coincidencias.")).toBeVisible();
    expect(calls).toEqual(["false"]);
  });

  it("solo quien configura ve lo apagado y su motivo, y lo pierde al revocarse el permiso", async () => {
    server.use(http.get(api, ({ request }) => HttpResponse.json({ areas: new URL(request.url).searchParams.get("all") === "true"
      ? [{ ...area, items: [action] }] : [area] })));
    const app = mountSettings(manager, route);
    await screen.findByText(question.description);
    expect(await axe(app.container)).toHaveNoViolations();
    await app.user.click(screen.getByRole("button", { name: "Toda la organización" }));
    expect(await screen.findByText(/Falta calificar el modelo/)).toBeVisible();
    expect(screen.getByText("Hace, con un botón")).toBeVisible();
    expect(screen.getByText(/Invitar usuarios/)).toBeVisible();
    expect(screen.queryByRole("button", { name: /Invitá a Ana/ })).not.toBeInTheDocument();
    app.client.setQueryData(currentUserQueryKey, user);
    await waitFor(() => expect(screen.queryByText("Toda la organización")).not.toBeInTheDocument());
    expect(screen.queryByText(/Falta calificar/)).not.toBeInTheDocument();
    expect(await screen.findByText(question.description)).toBeVisible();
  });

  it("Plataforma filtra el inventario sin cambiar de acceso ni consultar el chat", async () => {
    server.use(http.get("/api/platform/assistant/catalog", () => HttpResponse.json({ areas: [area,
      { ...area, access: "platform", area: "Cuentas", items: [{ ...question, description: "Ver cuentas" }] }] })));
    const app = mountSettings(operator, "/plataforma/asistente/catalogo");
    expect(await screen.findByText("Ver cuentas")).toBeVisible();
    expect(screen.queryByText(question.description)).not.toBeInTheDocument();
    await app.user.click(screen.getByRole("button", { name: /Acceso/ }));
    await app.user.click(await screen.findByRole("option", { name: "Organización" }));
    expect(screen.getByText(question.description)).toBeVisible();
    expect(screen.queryByRole("button", { name: /Quiénes venden/ })).not.toBeInTheDocument();
    expect(app.router.state.location.pathname).toBe("/plataforma/asistente/catalogo");
  });

  it("oculta el inventario si el servidor revoca el permiso durante la lectura", async () => {
    server.use(http.get(api, ({ request }) => new URL(request.url).searchParams.get("all") === "true"
      ? HttpResponse.json({ code: "Tenancy.Access.Wrong", detail: "private message" }, { status: 403 })
      : HttpResponse.json({ areas: [area] })));
    const app = mountSettings(manager, route);
    await screen.findByText(question.description);
    await app.user.click(screen.getByRole("button", { name: "Toda la organización" }));
    await waitFor(() => expect(screen.queryByText(question.description)).not.toBeInTheDocument());
    expect(screen.queryByText("private message")).not.toBeInTheDocument();
  });

  it("permite reintentar un error, sin confundirlo con la lista vacía", async () => {
    server.use(http.get(api, () => HttpResponse.json({}, { status: 503 })));
    const app = mountSettings(user, route);
    const retry = await screen.findByRole("button", { name: /Reintentar|Volver a intentar/ });
    server.use(http.get(api, () => HttpResponse.json({ areas: [] })));
    await app.user.click(retry);
    expect(await screen.findByText("No hay pedidos disponibles.")).toBeVisible();
  });
});
