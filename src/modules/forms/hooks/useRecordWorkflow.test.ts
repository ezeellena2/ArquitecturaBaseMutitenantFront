import { QueryClient } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { homeQueryKey, notificationsQueryKey } from "@/shared/api/queryKeys";
import { server } from "@/test/mocks/server";
import { readCurrentRecordId, refreshRecordWorkflow } from "./useRecordWorkflow";

describe("refreshRecordWorkflow", () => {
  it("al decidir, vuelve a leer Inicio, la campana y el menú de carpetas además de la lista", async () => {
    const client = new QueryClient();
    client.setQueryData(homeQueryKey, { pending: 3 });
    client.setQueryData(notificationsQueryKey, { unread: 3 });
    client.setQueryData(["forms", "definitions", "overview"], { items: [] });
    client.setQueryData(["forms", "folders", "menu"], { folders: [] });
    client.setQueryData(["unrelated"], { value: 1 });

    await refreshRecordWorkflow(client, "form-1");

    expect(client.getQueryState(homeQueryKey)?.isInvalidated).toBe(true);
    expect(client.getQueryState(notificationsQueryKey)?.isInvalidated).toBe(true);
    expect(client.getQueryState(["forms", "definitions", "overview"])?.isInvalidated).toBe(true);
    expect(client.getQueryState(["forms", "folders", "menu"])?.isInvalidated).toBe(true);
    expect(client.getQueryState(["unrelated"])?.isInvalidated).toBe(false);
  });
});

describe("readCurrentRecordId", () => {
  const path = "/api/organization/forms/form-1/records/record-1";
  const history = (...items: { id: string; superseded: boolean }[]) => () => HttpResponse.json({ items });
  it.each([
    ["ella misma si nadie la reemplazó", null, history(), "record-1"],
    ["la última corrección del historial", "record-2", history({ id: "record-3", superseded: false }, { id: "record-2", superseded: true }), "record-3"],
    ["la que la reemplazó si el historial no se puede leer", "record-2", () => new HttpResponse(null, { status: 503 }), "record-2"],
  ])("la vigente es %s", async (_, supersededBy, readHistory, expected) => {
    server.use(http.get(path, () => HttpResponse.json({ id: "record-1", supersededBy })), http.get(`${path}/history`, readHistory));
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    expect(await readCurrentRecordId(client, "form-1", "record-1", "all")).toBe(expected);
  });
});
