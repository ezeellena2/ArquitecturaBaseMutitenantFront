/** El listado de Plataforma viaja sin diagnóstico y el detalle admite solo los campos autorizados. */
import { http, HttpResponse } from "msw";
import { expect, it } from "vitest";
import { server } from "@/test/mocks/server";
import { fetchPlatformIncident, fetchPlatformIncidents } from "./platformIncidents";

const path = "/api/platform/helpdesk/incidents";
const row = {
  id: "00000000-0000-4000-8000-000000000279", reference: "F-8K2",
  organizationId: null, organizationName: null, occurredAtUtc: "2026-12-16T14:02:00Z",
  status: "Received", occurrences: 2,
};
const diagnosis = { category: "Application", eventId: 7, exceptionType: null };
const signal = new AbortController().signal;

it("S6 · la lista conserva el cursor y descarta el diagnóstico aunque venga junto a la fila", async () => {
  const page = { items: [row], nextCursor: "siguiente", hasMore: true };
  let url: URL | undefined;
  server.use(http.get(path, ({ request }) => {
    url = new URL(request.url);
    return HttpResponse.json({ ...page, items: [{ ...row, diagnosis, trace: "privado" }] });
  }));
  expect(await fetchPlatformIncidents({ after: "a+b", limit: 5 }, signal)).toEqual(page);
  expect(url?.searchParams.get("after")).toBe("a+b");
  expect(url?.searchParams.get("limit")).toBe("5");
});

it("S6 · limita el diagnóstico a la categoría, el evento y el tipo del incidente elegido", async () => {
  const incident = { ...row, organizationId: "00000000-0000-4000-8000-000000000119", organizationName: "Sur" };
  server.use(http.get(path + "/" + row.id, () => HttpResponse.json({
    incident, diagnosis: { ...diagnosis, message: "privado", stackTrace: "privado" },
  })));
  expect(await fetchPlatformIncident(row.id, signal)).toEqual({ incident, diagnosis });
});

it("S6 · rechaza la respuesta que corresponde a otro incidente", async () => {
  const other = "00000000-0000-4000-8000-000000000111";
  server.use(http.get(path + "/" + other, () => HttpResponse.json({ incident: row, diagnosis })));
  await expect(fetchPlatformIncident(other, signal)).rejects.toThrow();
});
