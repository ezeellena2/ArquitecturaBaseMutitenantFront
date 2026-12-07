import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { createQueryClient } from "@/shared/api/queryClient";
import { server } from "@/test/mocks/server";
import { formQueryKey, formsDefinitionsQueryRoot } from "../api/forms";
import type { FormDetailResponse, FormPublicationResponse } from "../api/types";
import { fetchFormRead, putFormInCache, putFormReadInCache, putSavedFormInCache } from "./formDetailCache";

const form = (version: number, name: string, publication: FormPublicationResponse | null = null): FormDetailResponse => ({
  id: "f-visita", name, prefix: "VIS", prefixLocked: false, audience: "Employees", submitLabel: "Enviar", questions: [],
  titles: [], activeVersion: null, publication, canManage: true, canPublish: true, hasConnectedNumber: true, hasRecords: false,
  modifiedAtUtc: "2026-10-08T17:20:00Z", modifiedBy: "Lucía Fernández", version,
});
const published: FormPublicationResponse = { id: "pub-1", state: "Published", versionNumber: 2 };
const key = formQueryKey("f-visita");
const cached = (client: ReturnType<typeof createQueryClient>) => client.getQueryData<FormDetailResponse>(key);

// Las versiones van al revés a propósito: son opacas (xmin), y ninguna regla puede depender de que crezcan.
describe("formDetailCache", () => {
  it("un guardado propio reemplaza la ficha que partió de su base o de una base anterior, y no la de otra persona", () => {
    const client = createQueryClient({ queries: { retry: false } });

    client.setQueryData(key, form(900, "Visita"));
    putSavedFormInCache(client, form(7, "Visita comercial"), new Set([900]));
    expect(cached(client)).toMatchObject({ version: 7, name: "Visita comercial" });

    // Una relectura lenta dejó una base que ya reemplazó otro guardado propio: también queda atrás.
    client.setQueryData(key, form(900, "Visita"));
    putSavedFormInCache(client, form(5, "Visita técnica"), new Set([900, 7]));
    expect(cached(client)).toMatchObject({ version: 5, name: "Visita técnica" });

    // Otra persona guardó después y la ficha ya está en la caché: queda, y el próximo guardado da 409.
    client.setQueryData(key, form(3, "Visita de Laura"));
    putSavedFormInCache(client, form(2, "Visita de Tomás"), new Set([900, 7, 5]));
    expect(cached(client)).toMatchObject({ version: 3, name: "Visita de Laura" });
  });

  it("una relectura con la misma versión trae la ficha entera; con otra, solo lo que no depende del borrador", () => {
    const client = createQueryClient({ queries: { retry: false } });
    client.setQueryData(key, form(7, "Visita comercial"));

    // La baja (E17) tampoco depende del borrador: darlo de baja no cambia su versión.
    const deactivated = { byName: "Ana Gómez", atUtc: "2026-12-07T12:40:00Z" };
    putFormReadInCache(client, {
      ...form(900, "Visita", published),
      prefixLocked: true,
      activeVersion: { id: "v2", number: 2, publishedAtUtc: "2026-10-08T17:30:00Z" },
      deactivated,
      retirement: { state: "Pending" },
    });
    expect(cached(client)).toMatchObject({
      version: 7, name: "Visita comercial", prefixLocked: true, publication: published, activeVersion: { number: 2 },
      deactivated, retirement: { state: "Pending" },
    });

    putFormReadInCache(client, form(7, "Visita comercial al día", published));
    expect(cached(client)).toMatchObject({ version: 7, name: "Visita comercial al día", prefixLocked: false });
  });

  it("la relectura como consulta sigue la misma regla, y la que eligió la persona reemplaza la ficha", async () => {
    const client = createQueryClient({ queries: { retry: false } });
    server.use(http.get("/api/organization/forms/f-visita", () => HttpResponse.json(form(900, "Visita", published))));

    client.setQueryData(key, form(7, "Visita comercial"));
    await client.fetchQuery({ queryKey: key, queryFn: ({ signal }) => fetchFormRead(client, "f-visita", signal), staleTime: 0 });
    expect(cached(client)).toMatchObject({ version: 7, name: "Visita comercial", publication: published });

    putFormInCache(client, form(900, "Visita"));
    expect(cached(client)).toMatchObject({ version: 900, name: "Visita" });
  });

  it("vuelve a leer la lista de formularios", () => {
    const client = createQueryClient({ queries: { retry: false } });
    const listKey = [...formsDefinitionsQueryRoot, "list", { page: 1 }];
    client.setQueryData(listKey, { items: [] });

    putFormReadInCache(client, form(3, "Visita"));
    expect(client.getQueryState(listKey)?.isInvalidated).toBe(true);
  });
});
