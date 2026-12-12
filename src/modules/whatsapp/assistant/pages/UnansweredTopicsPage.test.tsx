import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, expect, it } from "vitest";
import { axe } from "vitest-axe";
import type { ConversationTopic } from "@/shared/api/conversationTopics";
import type { NotificationItem } from "@/shared/api/types";
import { server } from "@/test/mocks/server";
import { asPhone } from "@/test/utils/phone";
import { whatsappRegistration } from "../../registration";
import { mountWhatsApp, whatsappMember } from "../../test/support";

const path = "/org/whatsapp/preguntas";
const endpoint = "/api/organization/whatsapp/unanswered-topics";
const me = () => ({ ...whatsappMember("whatsapp.manage", "whatsapp.customers"), features: ["whatsapp", "assistant"] });
const beforeReview: ConversationTopic = {
  id: "10000000-0000-4000-8000-000000000001", topic: "Envíos al interior", description: "Consultas sobre envíos fuera de la ciudad.",
  questions: 4, people: 3, lastAtUtc: "2026-12-11T13:00:00Z", state: "Unreviewed", version: 4,
};
const redirectNotification: NotificationItem = {
  id: "assistantUnanswered:3:1", kind: "assistantUnanswered", params: { count: "3" },
  occurredAtUtc: "2026-12-12T13:00:00Z", link: path, read: false,
};

beforeEach(() => {
  server.use(http.get("/api/organization/whatsapp/untaken", () => HttpResponse.json({ customers: 0, internal: null })));
});

it("ordena las columnas y expone la autoría del descarte solo en los descartados, con versiones y recarga ante 409", async () => {
  const calls: URLSearchParams[] = [];
  const reviewed: number[] = [];
  const dismissed: number[] = [];
  const updatedDescription = "Descripción actualizada en otra sesión.";
  let topic = beforeReview;
  server.use(
    http.get(endpoint, ({ request }) => {
      const params = new URL(request.url).searchParams;
      calls.push(params);
      const show = params.get("status") === "dismissed" ? topic.state === "Dismissed" : topic.state !== "Dismissed";
      return HttpResponse.json({ items: show ? [topic] : [], page: 1, pageSize: 10, totalCount: Number(show),
        totalPages: Number(show), hasPrevious: false, hasNext: false });
    }),
    http.get(`${endpoint}/filter-counts`, () => {
      const zero = { topics: 0, questions: 0 };
      const totals = { topics: 1, questions: 4 };
      return HttpResponse.json({ pending: topic.state === "Dismissed" ? zero : totals,
        unreviewed: topic.state === "Unreviewed" ? totals : zero, open: topic.state === "Open" ? totals : zero,
        dismissed: topic.state === "Dismissed" ? totals : zero });
    }),
    http.post(`${endpoint}/${topic.id}/review`, async ({ request }) => {
      reviewed.push((await request.json() as { version: number }).version);
      if (reviewed.length === 1) {
        topic = { ...topic, description: updatedDescription, version: 7 };
        return HttpResponse.json({ code: "General.ConcurrencyConflict" }, { status: 409 });
      }
      topic = { ...topic, state: "Open", reviewedBy: "Operadora reservada", version: 8 };
      return HttpResponse.json({ version: 8 });
    }),
    http.post(`${endpoint}/${topic.id}/dismiss`, async ({ request }) => {
      dismissed.push((await request.json() as { version: number }).version);
      topic = { ...topic, state: "Dismissed", dismissedBy: "Mariana Álvarez", dismissedAtUtc: "2026-12-12T12:34:00Z", version: 9 };
      return HttpResponse.json({ version: 9 });
    }),
  );
  const app = mountWhatsApp(me(), path);
  const row = () => screen.getByRole("row", { name: /Envíos al interior/ });
  expect(await screen.findByText(beforeReview.description)).toBeVisible();
  expect(calls[0].get("sort")).toBe("-lastAtUtc");
  expect(calls[0].get("status")).toBe("pending");
  await app.user.click(within(screen.getByRole("columnheader", { name: "Descripción" })).getByRole("button"));
  await waitFor(() => expect(calls.at(-1)?.get("sort")).toBe("description"));

  const choose = async (label: string) => {
    within(row()).getByRole("button", { name: "Acciones de Envíos al interior" }).focus();
    await app.user.keyboard("{Enter}");
    await app.user.click(await screen.findByRole("menuitem", { name: label }));
  };
  await choose("Marcar como revisado");
  expect(await screen.findByText("Otra persona cambió este tema. Revisá los datos actuales.")).toBeVisible();
  await app.user.click(screen.getByRole("button", { name: "Ver lo nuevo" }));
  expect(await screen.findByText(updatedDescription)).toBeVisible();
  await choose("Marcar como revisado");
  expect(await within(row()).findByText("Abierto")).toBeVisible();
  expect(reviewed).toEqual([4, 7]);
  expect(screen.queryByText("Operadora reservada")).not.toBeInTheDocument();
  await choose("Descartar");
  const dialog = await screen.findByRole("dialog", { name: "¿Descartar «Envíos al interior»?" });
  await app.user.click(within(dialog).getByRole("button", { name: "Descartar" }));
  await waitFor(() => expect(screen.queryByText(updatedDescription)).not.toBeInTheDocument());
  expect(dismissed).toEqual([8]);
  expect(screen.queryByText("Mariana Álvarez")).not.toBeInTheDocument();

  await app.user.click(screen.getByRole("button", { name: "Pendientes" }));
  await app.user.click(await screen.findByRole("option", { name: "Descartados" }));
  expect(await within(await screen.findByRole("row", { name: /Envíos al interior/ })).findByText("Descartado")).toBeVisible();
  expect(await within(row()).findByText("Mariana Álvarez")).toBeVisible();
  expect(screen.getByRole("columnheader", { name: "Descartado el" })).toBeVisible();
  expect(await axe(app.container)).toHaveNoViolations();
});

it("la campana muestra el aviso agregado y enlaza a las preguntas de la organización", async () => {
  server.use(http.get("/api/notifications", () => HttpResponse.json({ items: [redirectNotification], unread: 1 })));
  const restore = asPhone();
  try {
    const { container } = mountWhatsApp(me(), "/avisos");
    expect(await screen.findByRole("link", { name: /^3 preguntas sin respuesta del asistente/ })).toHaveAttribute("href", path);
    expect(await axe(container)).toHaveNoViolations();
  } finally { restore(); }
});

it.each([200, 409])("confirma una propuesta por id y versión aunque el tema no esté en la lista, con respuesta %s", async (status) => {
  const proposal = { id: "propuesta-tema", conversationId: "chat-1", kind: "action", action: "unansweredtopics.dismiss",
    version: 1, state: "new", values: [], target: { id: beforeReview.id, label: beforeReview.topic, version: 4 }, baseVersion: 4 };
  const proposalUrl = `/api/organization/assistant/proposals/${proposal.id}`;
  const writes: unknown[] = [];
  const applied: unknown[] = [];
  const zero = { topics: 0, questions: 0 };
  server.use(
    http.get(endpoint, () => HttpResponse.json({ items: [], page: 1, pageSize: 10, totalCount: 0 })),
    http.get(`${endpoint}/filter-counts`, () => HttpResponse.json({ pending: zero, unreviewed: zero, open: zero, dismissed: zero })),
    http.get(proposalUrl, () => HttpResponse.json(proposal)),
    http.post(`${proposalUrl}/applied`, async ({ request }) => {
      applied.push(await request.json());
      return HttpResponse.json({ ...proposal, state: "applied" });
    }),
    http.post(`${endpoint}/:id/dismiss`, async ({ request, params }) => {
      writes.push([params.id, await request.json()]);
      return status === 200 ? HttpResponse.json({ version: 5 }) : HttpResponse.json({ code: "General.ConcurrencyConflict" }, { status });
    }),
  );
  const adapter = whatsappRegistration.assistantActions?.find(({ action }) => action === "unansweredtopics.dismiss@1");
  expect(adapter?.href(proposal)).toBe(path);
  const app = mountWhatsApp(me(), `${path}?status=dismissed&proposal=${proposal.id}`);
  const dialog = await screen.findByRole("dialog", { name: "¿Descartar «Envíos al interior»?" });
  expect(within(dialog).getByText("Propuesta del asistente")).toBeVisible();
  expect(writes).toEqual([]);
  await app.user.click(within(dialog).getByRole("button", { name: "Descartar" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(writes).toEqual([[beforeReview.id, { version: 4 }]]);
  if (status === 200) await waitFor(() => expect(applied).toEqual([{}]));
  else {
    expect(await screen.findByText("Otra persona cambió este tema. Revisá los datos actuales.")).toBeVisible();
    expect(applied).toEqual([]);
  }
  expect(await axe(app.container)).toHaveNoViolations();
});
