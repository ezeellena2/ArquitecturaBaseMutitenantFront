import { useQueryClient } from "@tanstack/react-query";
import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { useLayoutEffect, useMemo } from "react";
import { MemoryRouter } from "react-router";
import { beforeEach, expect, it, vi } from "vitest";
import type { AssistantConversationSummaryResponse } from "@/modules/assistant/api/types";
import { configureI18n } from "@/shared/i18n";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { server } from "@/test/mocks/server";
import { renderWithProviders } from "@/test/utils/renderWithProviders";
import type { AssistantScope } from "../api/assistant";
import { AssistantLifetime } from "../runtime/assistantLifetime";
import { ConversationList } from "./ConversationList";

const scope: AssistantScope = { access: "business", userId: "person", tenantId: "organization" };
const row = (id: string, title: string): AssistantConversationSummaryResponse => ({ id, title, isSaved: false, version: 1,
  createdAtUtc: "2026-10-10T12:00:00Z", lastActivityAtUtc: "2026-10-10T12:00:00Z", available: true, hasDeletedAccount: false });
function OwnedList({ enabled, onSelect, onOwner }: { enabled: boolean; onSelect: (id: string) => void; onOwner?: (lifetime: AssistantLifetime) => void }) {
  const client = useQueryClient();
  const lifetime = useMemo(() => new AssistantLifetime(client, ["test-history-owner"]), [client]);
  useLayoutEffect(() => { lifetime.attach(); onOwner?.(lifetime); return () => lifetime.close(); }, [lifetime, onOwner]);
  return <ConversationList scope={scope} lifetime={lifetime} enabled={enabled} selectedId={null} retentionDays={30}
    onSelect={onSelect} onNew={() => {}} actions={() => []} onRetentionInfo={() => {}} />;
}
beforeEach(async () => { await configureI18n(referenceDataFixture().cultures); });

it("V7F: la actividad de cada grupo se lee junto al título, sin exponer metadatos de un hilo no disponible", async () => {
  server.use(http.get("/api/organization/assistant/conversations", ({ request }) => {
    const saved = new URL(request.url).searchParams.get("saved") === "true";
    return HttpResponse.json({ items: saved
      ? [{ ...row("saved", "Presupuesto"), isSaved: true, lastActivityAtUtc: "2026-11-12T15:15:00Z" }]
      : [{ ...row("closed", "Reservado"), available: false }], hasMore: false });
  }));
  const { container } = renderWithProviders(<MemoryRouter><OwnedList enabled onSelect={vi.fn()} /></MemoryRouter>);
  await screen.findByRole("button", { name: "Conversación no disponible" });
  const title = await screen.findByRole("button", { name: "Presupuesto" });
  await waitFor(() => expect(title.parentElement?.querySelector("time")).toHaveAttribute("datetime", "2026-11-12T15:15:00Z"));
  expect(container.querySelectorAll("time")).toHaveLength(1);
  expect(screen.queryByText("Reservado")).not.toBeInTheDocument();
});

it("el SDK conserva selección y carga la tanda siguiente con el cursor opaco del grupo", async () => {
  const requests: Array<{ saved: string | null; cursor: string | null }> = [];
  const cursor = "opaque /+?=";
  server.use(http.get("/api/organization/assistant/conversations", ({ request }) => {
    const params = new URL(request.url).searchParams; const sent = { saved: params.get("saved"), cursor: params.get("cursor") }; requests.push(sent);
    if (sent.saved === "true") return HttpResponse.json({ items: [], hasMore: false });
    return HttpResponse.json(sent.cursor ? { items: [row("older", "Consulta anterior")], hasMore: false }
      : { items: [row("newer", "Consulta reciente")], hasMore: true, nextCursor: cursor });
  }));
  const onSelect = vi.fn();
  renderWithProviders(<MemoryRouter><OwnedList enabled onSelect={onSelect} /></MemoryRouter>);
  await userEvent.click(await screen.findByRole("button", { name: "Consulta reciente" }));
  expect(onSelect).toHaveBeenCalledWith("newer");
  await userEvent.click(screen.getByRole("button", { name: "Cargar más" }));
  expect(await screen.findByRole("button", { name: "Consulta anterior" })).toBeVisible();
  expect(requests).toContainEqual({ saved: "false", cursor });
  expect(requests.filter((request) => request.saved === "true")).toEqual([{ saved: "true", cursor: null }]);
  expect(screen.queryByRole("button", { name: "Cargar más" })).not.toBeInTheDocument();
});
it("la (i) de «Recientes» es la del título, en su gris, y no la roja de un problema (Asistente-*-Base2)", async () => {
  server.use(http.get("/api/organization/assistant/conversations", ({ request }) => HttpResponse.json({
    items: new URL(request.url).searchParams.get("saved") === "true" ? [] : [row("newer", "Consulta reciente")], hasMore: false })));
  renderWithProviders(<MemoryRouter><OwnedList enabled onSelect={() => {}} /></MemoryRouter>);
  const info = await screen.findByRole("button", { name: "Se borran solas a los 30 días sin actividad. Las guardadas no vencen." });
  expect(info.className).not.toContain("--peligro");
  expect(info.className).toContain("text-inherit");
  // Sin guardadas, su título no queda solo arriba de «Recientes».
  expect(screen.queryByRole("heading", { name: "Guardadas" })).not.toBeInTheDocument();
});
it("deshabilitado no consulta el historial", async () => {
  let requests = 0;
  server.use(http.get("/api/organization/assistant/conversations", () => { requests++; return HttpResponse.json({ items: [], hasMore: false }); }));
  renderWithProviders(<MemoryRouter><OwnedList enabled={false} onSelect={() => {}} /></MemoryRouter>);
  const create = await screen.findByRole("button", { name: "Nueva conversación" });
  expect(create).toBeVisible();
  // «Criterio · Botones»: el único ícono es el «+» de crear, delante del texto.
  expect(create.querySelector("svg.lucide-plus")).not.toBeNull();
  expect(requests).toBe(0);
});
it("cerrar el dueño cancela la lectura y una respuesta tardía no publica metadatos", async () => {
  let release!: () => void; let requests = 0;
  const held = new Promise<void>((resolve) => { release = resolve; });
  server.use(http.get("/api/organization/assistant/conversations", async () => {
    requests++; await held; return HttpResponse.json({ items: [row("late", "Título privado tardío")], hasMore: false });
  }));
  let owner: AssistantLifetime | undefined;
  const onOwner = (lifetime: AssistantLifetime) => { owner = lifetime; };
  const app = renderWithProviders(<MemoryRouter><OwnedList enabled onSelect={() => {}} onOwner={onOwner} /></MemoryRouter>);
  await waitFor(() => expect(requests).toBe(2));
  await act(async () => { owner!.close(); release(); });
  await waitFor(() => expect(app.queryClient.isFetching()).toBe(0));
  expect(screen.queryByRole("button", { name: "Título privado tardío" })).not.toBeInTheDocument();
  expect(JSON.stringify(app.queryClient.getQueryCache().getAll().map((query) => query.state.data))).not.toContain("Título privado tardío");
});
it("renderiza conversaciones guardadas con hasDeletedAccount bajo Guardadas sin romper cursor ni acciones", async () => {
  const deletedSaved: AssistantConversationSummaryResponse = { ...row("saved-del", "Guardada con baja"), isSaved: true, hasDeletedAccount: true };
  server.use(http.get("/api/organization/assistant/conversations", ({ request }) => HttpResponse.json({
    items: new URL(request.url).searchParams.get("saved") === "true" ? [deletedSaved] : [], hasMore: false,
  })));
  const onSelect = vi.fn();
  renderWithProviders(<MemoryRouter><OwnedList enabled onSelect={onSelect} /></MemoryRouter>);
  await userEvent.click(await screen.findByRole("button", { name: "Guardada con baja" }));
  expect(onSelect).toHaveBeenCalledWith("saved-del");
});
