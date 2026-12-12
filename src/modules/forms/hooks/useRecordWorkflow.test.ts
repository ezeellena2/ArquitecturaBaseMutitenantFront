import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import { homeQueryKey, notificationsQueryKey } from "@/shared/api/queryKeys";
import { refreshRecordWorkflow } from "./useRecordWorkflow";

describe("refreshRecordWorkflow", () => {
  it("al decidir, vuelve a leer Inicio y la campana además de la lista", async () => {
    const client = new QueryClient();
    client.setQueryData(homeQueryKey, { pending: 3 });
    client.setQueryData(notificationsQueryKey, { unread: 3 });
    client.setQueryData(["forms", "definitions", "overview"], { items: [] });
    client.setQueryData(["unrelated"], { value: 1 });

    await refreshRecordWorkflow(client, "form-1");

    expect(client.getQueryState(homeQueryKey)?.isInvalidated).toBe(true);
    expect(client.getQueryState(notificationsQueryKey)?.isInvalidated).toBe(true);
    expect(client.getQueryState(["forms", "definitions", "overview"])?.isInvalidated).toBe(true);
    expect(client.getQueryState(["unrelated"])?.isInvalidated).toBe(false);
  });
});
