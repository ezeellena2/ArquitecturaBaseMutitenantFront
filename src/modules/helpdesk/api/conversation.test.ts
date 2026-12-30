/** K2 usa rutas de la organización. Los comprobantes no van en el historial ni en los parámetros de consulta. */
import { http, HttpResponse } from "msw";
import { expect, it } from "vitest";
import { server } from "@/test/mocks/server";
import { confirmResolution, deleteRequest, fetchMessages, markSeen, refreshRequest, sendReply } from "./conversation";

it("envía páginas, comprobante, respuesta, resolución, actualización y borrado según K2", async () => {
  const base = "/api/organization/helpdesk/requests/test";
  const received: unknown[] = [];
  server.use(http.all(base + "*", async ({ request }) => {
    const url = new URL(request.url);
    received.push([request.method, url.pathname.slice(base.length), Object.fromEntries(url.searchParams),
      request.headers.get("Idempotency-Key"), await request.text()]);
    return request.method === "GET" || request.method === "POST"
      ? HttpResponse.json({}, { status: request.method === "GET" ? 200 : 202 })
      : new HttpResponse(null, { status: 204 });
  }));
  const signal = new AbortController().signal;
  const seen = { seenRevision: 3, receipt: "visible" };
  const confirmation = { fixed: false, resolution: "episode", text: "Persiste" };
  await fetchMessages("test", "a+/=", 20, signal);
  await markSeen("test", seen, signal);
  await sendReply("test", "Más datos", "a", signal);
  await confirmResolution("test", confirmation, "b", signal);
  await refreshRequest("test", "c", signal);
  await deleteRequest("test", 42, signal);
  expect(received).toEqual([
    ["GET", "/messages", { after: "a+/=", pageSize: "20" }, null, ""],
    ["PUT", "/seen", {}, null, JSON.stringify(seen)],
    ["POST", "/replies", {}, "a", JSON.stringify({ text: "Más datos" })],
    ["POST", "/confirmation", {}, "b", JSON.stringify(confirmation)],
    ["POST", "/refresh", {}, "c", ""],
    ["DELETE", "", { version: "42" }, null, ""],
  ]);
});
