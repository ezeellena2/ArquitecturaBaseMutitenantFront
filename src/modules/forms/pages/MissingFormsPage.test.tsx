import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import type { ConversationTopic } from "@/shared/api/conversationTopics";
import { server } from "@/test/mocks/server";
import { cardData } from "@/test/utils/phone";
import { formsMember, mountForms } from "../test/support";

const path = "/org/formularios/faltan";
const endpoint = "/api/organization/forms/missing";
const me = () => formsMember(["forms.manage"], ["forms", "assistant"]);
const claims: ConversationTopic = {
  id: "10000000-0000-4000-8000-000000000011", topic: "Reclamos de clientes", description: "Registro y seguimiento de reclamos.",
  questions: 5, people: 3, lastAtUtc: "2026-12-11T13:00:00Z", state: "Unreviewed", version: 4,
};
const visits: ConversationTopic = { ...claims, id: "10000000-0000-4000-8000-000000000012", topic: "Visitas técnicas", questions: 1, state: "Open" };
const totals = (topics: number) => ({ topics, questions: topics * 5 });

describe("Formularios que faltan", () => {
  let topics: ConversationTopic[];
  let asked: (string | null)[];
  beforeAll(async () => { await import("./MissingFormsPage"); });
  beforeEach(() => {
    topics = [claims, visits];
    asked = [];
    server.use(
      http.get(endpoint, ({ request }) => {
        const status = new URL(request.url).searchParams.get("status");
        asked.push(status);
        const items = topics.filter(({ state }) => state.toLowerCase() === status);
        return HttpResponse.json({ items, page: 1, pageSize: 10, totalCount: items.length, totalPages: 1, hasPrevious: false, hasNext: false });
      }),
      http.get(`${endpoint}/filter-counts`, () => {
        const count = (state: string) => totals(topics.filter((topic) => topic.state === state).length);
        return HttpResponse.json({ pending: totals(topics.filter(({ state }) => state !== "Dismissed").length),
          unreviewed: count("Unreviewed"), open: count("Open"), dismissed: count("Dismissed") });
      }),
    );
  });

  it("Armar con la IA lleva el tema al Inicio una sola vez sin dejar el texto en el historial", async () => {
    const member = me();
    const { user, router } = mountForms({
      ...member,
      effectivePermissions: { ...member.effectivePermissions, organization: [...member.effectivePermissions.organization, "assistant.use"] },
    }, path);
    (await screen.findByRole("button", { name: "Acciones de Reclamos de clientes" })).focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("menuitem", { name: "Armar con la IA" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/org"));
    expect(JSON.stringify(router.state.location)).not.toContain(claims.topic);
  });

  it("abre en «Sin revisar», separa lo revisado en su pestaña y deja lo descartado en el filtro", async () => {
    const { container, router, user } = mountForms(me(), path);
    const row = await screen.findByRole("row", { name: /Reclamos de clientes/ });
    expect(within(row).getByText("5 pedidos")).toBeVisible();
    expect(screen.getByRole("columnheader", { name: "Pedidos" })).toBeVisible();
    expect(asked).toEqual(["unreviewed"]);
    expect(await axe(container)).toHaveNoViolations();

    await user.click(screen.getByRole("tab", { name: "Revisados" }));
    expect(await screen.findByRole("button", { name: "Visitas técnicas" })).toBeVisible();
    expect(asked.at(-1)).toBe("open");

    await user.click(screen.getByRole("button", { name: "Revisados" }));
    expect(screen.queryByRole("option", { name: "Pendientes" })).not.toBeInTheDocument();
    await user.click(await screen.findByRole("option", { name: "Descartados" }));
    expect(await screen.findByText("No hay temas")).toBeVisible();
    expect(asked.at(-1)).toBe("dismissed");
    // Lo descartado abre su propia pestaña, con el foco, y se va al volver a otra.
    const dismissed = screen.getByRole("tab", { name: "Descartados" });
    expect(dismissed).toHaveAttribute("aria-selected", "true");
    await waitFor(() => expect(dismissed).toHaveFocus());

    await user.click(screen.getByRole("tab", { name: "Sin revisar" }));
    expect(screen.queryByRole("tab", { name: "Descartados" })).not.toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "Reclamos de clientes" })).toBeVisible();
    expect(router.state.location.search).toBe("");
  });

  it("llama igual a lo revisado en la pestaña, el filtro y la consulta", async () => {
    const { user } = mountForms(me(), `${path}?status=open`);
    await user.click(await screen.findByRole("button", { name: "Visitas técnicas" }));
    const dialog = await screen.findByRole("dialog", { name: "Detalle del tema" });
    await waitFor(() => expect(Object.fromEntries(cardData(dialog))).toMatchObject({ Estado: "Revisado" }));
    await user.click(within(dialog).getByText("Cerrar", { selector: "button" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getByRole("tab", { name: "Revisados" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("button", { name: "Revisados" })).toBeVisible();
  });

  it("consulta el tema con una lectura nueva y, si ya no está, cierra y relee la lista", async () => {
    const { user } = mountForms(me(), path);
    const name = await screen.findByRole("button", { name: "Reclamos de clientes" });
    topics = [{ ...claims, people: 4, version: 5 }, visits];
    await user.click(name);
    const dialog = await screen.findByRole("dialog", { name: "Detalle del tema" });
    await waitFor(() => expect(Object.fromEntries(cardData(dialog))).toMatchObject({ Descripción: claims.description, Pedidos: "5", Personas: "4" }));
    await user.click(within(dialog).getByText("Cerrar", { selector: "button" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    topics = [];
    await user.click(screen.getByRole("button", { name: "Reclamos de clientes" }));
    expect(await screen.findByText("Nadie pidió formularios que no existen.")).toBeVisible();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it.each([["review", "Marcar como revisado"], ["dismiss", "Descartar"]])("al sacar un tema de la lista (%s) deja el foco en el que quedó en su lugar", async (action, label) => {
    const next = { ...claims, id: "10000000-0000-4000-8000-000000000013", topic: "Presupuestos" };
    topics = [claims, next];
    server.use(http.post(`${endpoint}/${claims.id}/${action}`, () => {
      topics = [next];
      return HttpResponse.json({ version: 5 });
    }));
    const { user } = mountForms(me(), path);
    (await screen.findByRole("button", { name: "Acciones de Reclamos de clientes" })).focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("menuitem", { name: label }));
    if (action === "dismiss") await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: label }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Reclamos de clientes" })).not.toBeInTheDocument());
    await waitFor(() => expect(screen.getByRole("button", { name: "Presupuestos" })).toHaveFocus());
  });

  it("ofrece armar el formulario desde el ⋮ del tema", async () => {
    const { router, user } = mountForms(me(), path);
    (await screen.findByRole("button", { name: "Acciones de Reclamos de clientes" })).focus();
    await user.keyboard("{Enter}");
    expect((await screen.findAllByRole("menuitem")).map((item) => item.textContent)).toEqual(
      expect.arrayContaining(["Ver detalle", "Marcar como revisado", "Crear formulario", "Descartar"]));
    await user.click(screen.getByRole("menuitem", { name: "Crear formulario" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/org/formularios/nuevo"));
  });
});
