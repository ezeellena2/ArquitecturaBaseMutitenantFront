import { describe, expect, it } from "vitest";
import { createQueryClient } from "@/shared/api/queryClient";
import { formQueryKey, formsDefinitionsQueryRoot } from "../api/forms";
import type { FormDetailResponse } from "../api/types";
import { putFormInCache } from "./formDetailCache";

const form = (version: number, name: string): FormDetailResponse => ({
  id: "f-visita", name, prefix: "VIS", prefixLocked: false, audience: "Employees", submitLabel: "Enviar", questions: [],
  titles: [], activeVersion: null, publication: null, canManage: true, canPublish: true, hasConnectedNumber: true,
  modifiedAtUtc: "2026-10-08T17:20:00Z", modifiedBy: "Lucía Fernández", version,
});

describe("putFormInCache", () => {
  it("nunca baja la ficha de versión: una lectura que llega tarde no pisa la más nueva, y con la misma versión manda la que llega", () => {
    const client = createQueryClient({ queries: { retry: false } });
    const key = formQueryKey("f-visita");

    putFormInCache(client, form(3, "Visita"));
    expect(client.getQueryData<FormDetailResponse>(key)?.name).toBe("Visita");

    putFormInCache(client, form(5, "Visita comercial"));
    putFormInCache(client, form(4, "Visita vieja"));
    expect(client.getQueryData<FormDetailResponse>(key)).toMatchObject({ version: 5, name: "Visita comercial" });

    putFormInCache(client, form(5, "Visita con la publicación al día"));
    expect(client.getQueryData<FormDetailResponse>(key)?.name).toBe("Visita con la publicación al día");
  });

  it("vuelve a leer la lista de formularios", () => {
    const client = createQueryClient({ queries: { retry: false } });
    const listKey = [...formsDefinitionsQueryRoot, "list", { page: 1 }];
    client.setQueryData(listKey, { items: [] });

    putFormInCache(client, form(3, "Visita"));
    expect(client.getQueryState(listKey)?.isInvalidated).toBe(true);
  });
});
