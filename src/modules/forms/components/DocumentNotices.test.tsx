import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { expect, it, vi } from "vitest";
import { server } from "@/test/mocks/server";
import { formsMember, mountForms } from "../test/support";

const path = "/org/formularios/documentos";
const api = "/api/organization/forms/documents";
const notice = { occurredAtUtc: "2026-12-12T13:30:00Z", link: path, read: false };
const documentId = "00000000-0000-4000-8000-000000000054";

it("los dos avisos de documentos muestran el número y abren la misma bandeja", async () => {
  const mark = vi.fn();
  const openDocument = vi.fn();
  server.use(
    http.get("/api/notifications", () => HttpResponse.json({
      items: [
        { ...notice, id: "review", kind: "documentsToReview", params: { count: "2" } },
        { ...notice, id: "suggestion", kind: "documentsSuggestion", params: { count: "3" }, link: path + "?documento=" + documentId },
      ],
      unread: 2,
    })),
    http.post("/api/notifications/:id/read", ({ params }) => {
      mark(params.id);
      return new HttpResponse(null, { status: 204 });
    }),
    http.post(api + "/search", () => HttpResponse.json({ items: [], totalCount: 0, totalPages: 0, page: 1, pageSize: 10 })),
    http.post(api + "/facets", () => HttpResponse.json({ total: 0, states: [], forms: [], companies: [] })),
    http.get(api + "/" + documentId, () => {
      openDocument();
      return HttpResponse.json({ code: "Forms.Document.NotFound" }, { status: 404 });
    }),
  );
  const { user, router } = mountForms(formsMember(["formrecords.read"]), "/org");
  await user.click(await screen.findByRole("button", { name: "Avisos: 2" }));
  const list = await screen.findByRole("dialog", { name: "Avisos" });
  const toReview = within(list).getByRole("link", { name: /^2 documentos por revisar/ });
  const suggestion = within(list).getByRole("link", { name: /^Llegaron 3 documentos parecidos/ });
  expect(toReview).toHaveAttribute("href", path);
  expect(suggestion).toHaveAttribute("href", path + "?documento=" + documentId);
  await user.click(suggestion);
  await waitFor(() => expect(router.state.location.pathname).toBe(path));
  expect(router.state.location.search).toBe("?documento=" + documentId);
  await waitFor(() => expect(openDocument).toHaveBeenCalledTimes(1));
  await waitFor(() => expect(mark).toHaveBeenCalledExactlyOnceWith("suggestion"));
});
