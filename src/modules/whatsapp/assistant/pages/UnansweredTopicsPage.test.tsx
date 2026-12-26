import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, expect, it } from "vitest";
import { axe } from "vitest-axe";
import type { ConversationTopic } from "@/shared/api/conversationTopics";
import type { NotificationItem } from "@/shared/api/types";
import { server } from "@/test/mocks/server";
import { asPhone, cardData } from "@/test/utils/phone";
import { choose as choosePicker } from "@/test/picker";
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

/// Abre la consulta desde el nombre, lee sus datos y la cierra; el foco vuelve al nombre.
async function consult(user: ReturnType<typeof mountWhatsApp>["user"]) {
  await user.click(await screen.findByRole("button", { name: "Envíos al interior" }));
  const dialog = await screen.findByRole("dialog", { name: "Detalle del tema" });
  await waitFor(() => expect(dialog.querySelector("dl")).not.toBeNull());
  const data = Object.fromEntries(cardData(dialog));
  await user.click(within(dialog).getByText("Cerrar", { selector: "button" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(screen.getByRole("button", { name: "Envíos al interior" })).toHaveFocus();
  return data;
}

it("muestra tema y cantidad, abre lo demás en la consulta y sigue ordenando por lo que ya no es columna", async () => {
  const calls: URLSearchParams[] = [];
  const totals = { topics: 1, questions: 4 }, zero = { topics: 0, questions: 0 };
  server.use(
    http.get(endpoint, ({ request }) => {
      calls.push(new URL(request.url).searchParams);
      return HttpResponse.json({ items: [beforeReview], page: 1, pageSize: 10, totalCount: 1, totalPages: 1, hasPrevious: false, hasNext: false });
    }),
    http.get(`${endpoint}/filter-counts`, () => HttpResponse.json({ pending: totals, unreviewed: totals, open: zero, dismissed: zero })),
  );
  const { container, user } = mountWhatsApp(me(), path);
  const row = await screen.findByRole("row", { name: /Envíos al interior/ });
  expect(within(row).getByText("4 preguntas")).toBeVisible();
  // En «Todos» conviven sin revisar y abiertos: el estado va en la fila, con su punto.
  expect(within(row).getByText("Sin revisar")).toBeInTheDocument();
  expect(screen.queryByText(beforeReview.description)).not.toBeInTheDocument();
  expect(calls[0].get("sort")).toBe("-lastAtUtc");
  expect(calls[0].get("status")).toBe("pending");
  expect(await axe(container)).toHaveNoViolations();
  expect(await consult(user)).toMatchObject({ Tema: "Envíos al interior", Descripción: beforeReview.description, Preguntas: "4", Personas: "3", Estado: "Sin revisar" });

  await user.click(screen.getByRole("button", { name: /^Ordenar por/ }));
  await choosePicker(user, "Columna", "Descripción");
  await waitFor(() => expect(calls.at(-1)?.get("sort")).toBe("description"));
  await user.keyboard("{Escape}");
  await user.click(screen.getByRole("tab", { name: "Sin revisar" }));
  await waitFor(() => expect(calls.at(-1)?.get("status")).toBe("unreviewed"));
});

const updatedDescription = "Descripción actualizada en otra sesión.";
const opened: ConversationTopic = { ...beforeReview, state: "Open", reviewedBy: "Operadora reservada", version: 8 };

/// Un solo tema con memoria: la primera revisión choca con otra sesión (409) y la segunda lo deja abierto.
function serveTopic(initial: ConversationTopic) {
  const reviewed: number[] = [];
  const dismissed: number[] = [];
  let topic = initial;
  server.use(
    http.get(endpoint, ({ request }) => {
      const params = new URL(request.url).searchParams;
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
      topic = { ...opened, description: updatedDescription };
      return HttpResponse.json({ version: 8 });
    }),
    http.post(`${endpoint}/${topic.id}/dismiss`, async ({ request }) => {
      dismissed.push((await request.json() as { version: number }).version);
      topic = { ...topic, state: "Dismissed", dismissedBy: "Mariana Álvarez", dismissedAtUtc: "2026-12-12T12:34:00Z", version: 9 };
      return HttpResponse.json({ version: 9 });
    }),
  );
  return { reviewed, dismissed };
}

function openTopics() {
  const app = mountWhatsApp(me(), path);
  const choose = async (label: string) => {
    (await screen.findByRole("button", { name: "Acciones de Envíos al interior" })).focus();
    await app.user.keyboard("{Enter}");
    await app.user.click(await screen.findByRole("menuitem", { name: label }));
  };
  return { ...app, choose, row: () => screen.getByRole("row", { name: /Envíos al interior/ }) };
}

it("revisa con la versión leída y, ante un 409, avisa y muestra lo nuevo", async () => {
  const { reviewed } = serveTopic(beforeReview);
  const { choose, row, user } = openTopics();
  await choose("Marcar como revisado");
  expect(await screen.findByText("Otra persona cambió este tema. Revisá los datos actuales.")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Ver lo nuevo" }));
  expect((await consult(user)).Descripción).toBe(updatedDescription);
  await choose("Marcar como revisado");
  expect(await within(row()).findByText("Abierto")).toBeInTheDocument();
  expect(reviewed).toEqual([4, 7]);
});

it("descarta con la versión leída y expone la autoría del descarte solo en los descartados", async () => {
  const { dismissed } = serveTopic(opened);
  const { choose, row, ...app } = openTopics();
  const before = await consult(app.user);
  expect(before.Estado).toBe("Abierto");
  expect(Object.values(before)).not.toContain("Operadora reservada");
  expect(before).not.toHaveProperty("Lo descartó");
  await choose("Descartar");
  const dialog = await screen.findByRole("dialog", { name: "¿Descartar «Envíos al interior»?" });
  await app.user.click(within(dialog).getByRole("button", { name: "Descartar" }));
  await waitFor(() => expect(screen.queryByRole("row", { name: /Envíos al interior/ })).not.toBeInTheDocument());
  expect(dismissed).toEqual([8]);
  expect(screen.queryByText("Mariana Álvarez")).not.toBeInTheDocument();

  await app.user.click(screen.getByRole("button", { name: "Pendientes" }));
  await app.user.click(await screen.findByRole("option", { name: "Descartados" }));
  expect(await consult(app.user)).toMatchObject({ Estado: "Descartado", "Lo descartó": "Mariana Álvarez", "Descartado el": "12/12/2026, 09:34" });
  // Lo descartado se mira en su pestaña, que está solo mientras el filtro lo elige, y solo se consulta.
  expect(screen.getByRole("tab", { name: "Descartados" })).toHaveAttribute("aria-selected", "true");
  expect(screen.getByRole("tab", { name: "Todos" })).toHaveAttribute("aria-selected", "false");
  within(row()).getByRole("button", { name: /^Acciones de/ }).focus();
  await app.user.keyboard("{Enter}");
  expect((await screen.findAllByRole("menuitem")).map((item) => item.textContent)).toEqual(["Ver detalle"]);
  await app.user.keyboard("{Escape}");
  expect(await axe(app.container)).toHaveNoViolations();
  await app.user.click(screen.getByRole("button", { name: "Limpiar filtros" }));
  expect(await screen.findByRole("tab", { name: "Todos" })).toHaveAttribute("aria-selected", "true");
  expect(screen.queryByRole("tab", { name: "Descartados" })).not.toBeInTheDocument();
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

it("si se corta la conexión al revisar un tema, avisa y permite reintentar", async () => {
  let attempts = 0;
  server.use(
    http.get(endpoint, () => HttpResponse.json({ items: [beforeReview], page: 1, pageSize: 10, totalCount: 1 })),
    http.get(`${endpoint}/filter-counts`, () => HttpResponse.json({ pending: { topics: 1, questions: 3 }, unreviewed: { topics: 1, questions: 3 }, open: { topics: 0, questions: 0 }, dismissed: { topics: 0, questions: 0 } })),
    http.post(`${endpoint}/${beforeReview.id}/review`, () => {
      attempts++;
      return attempts === 1 ? HttpResponse.error() : HttpResponse.json({ version: 2 });
    }),
  );
  const app = mountWhatsApp(me(), path);
  (await screen.findByRole("button", { name: /^Acciones de/ })).focus();
  await app.user.keyboard("{Enter}");
  await app.user.click(await screen.findByRole("menuitem", { name: "Marcar como revisado" }));
  expect(await screen.findByText("No pudimos conectarnos. Revisá tu conexión.")).toBeVisible();
  await app.user.click(await screen.findByRole("button", { name: "Reintentar" }));
  expect(await screen.findByText("Tema revisado.")).toBeVisible();
  expect(attempts).toBe(2);
});
