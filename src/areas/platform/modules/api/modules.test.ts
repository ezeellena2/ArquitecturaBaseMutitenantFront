// Verifica la oferta, los filtros de la bandeja y la separación entre el motivo interno y el público.
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { server } from "@/test/mocks/server";
import {
  approveModuleRequest, fetchModuleRequestCounts, fetchModuleRequests, fetchPlatformModules,
  moduleRequestCountsQueryKey, moduleRequestsQueryKey, rejectModuleRequest, updateModuleOffer,
} from "./modules";

const path = "/api/platform/modules";
describe("Módulos de Plataforma", () => {
  it("lee el catálogo y cambia la oferta con la versión vista y un motivo", async () => {
    const change = { offered: false, version: 0, reason: "Revisar" };
    let saved: unknown;
    server.use(
      http.get(path, () => HttpResponse.json([])),
      http.put(`${path}/mod%2F1`, async ({ request }) => {
        saved = await request.json();
        return HttpResponse.json({ version: 43 });
      }),
    );

    expect(await fetchPlatformModules()).toEqual([]);
    expect(await updateModuleOffer("mod/1", change)).toEqual({ version: 43 });
    expect(saved).toEqual(change);
  });

  it("mantiene estado, clave y búsqueda en los conteos y solo pagina y ordena las filas", async () => {
    const filters = { key: "mod/1", status: "Pending", search: "Rosario & Sur" } as const;
    const query = { ...filters, page: 3, pageSize: 20, sort: "-requestedAtUtc" } as const;
    const urls: URL[] = [];
    server.use(
      http.get(`${path}/requests/paged`, ({ request }) => {
        urls.push(new URL(request.url));
        return HttpResponse.json({ items: [], page: 3, pageSize: 20, totalCount: 0 });
      }),
      http.get(`${path}/requests/filter-counts`, ({ request }) => {
        urls.push(new URL(request.url));
        return HttpResponse.json({ total: 0, statuses: [], modules: [] });
      }),
    );

    await fetchModuleRequests(query);
    await fetchModuleRequestCounts(filters);
    expect(urls.map(url => Object.fromEntries(url.searchParams))).toEqual([{ ...query, page: "3", pageSize: "20" }, filters]);
    expect(moduleRequestsQueryKey(filters)).not.toEqual(moduleRequestCountsQueryKey(filters));
    expect(moduleRequestsQueryKey({})).not.toEqual(moduleRequestsQueryKey(filters));
  });

  it("aprueba con motivo y fecha civil, rechaza únicamente con el motivo público", async () => {
    const approval = { version: 19, reason: "Motivo interno", expiresOn: "2027-01-31" };
    const rejection = { version: 18, publicReason: "Completá los datos." };
    const calls: unknown[] = [];
    server.use(http.post(`${path}/requests/p%2F1/:action`, async ({ request, params }) => {
      calls.push([params.action, await request.json(), request.headers.get("Idempotency-Key")]);
      return HttpResponse.json({ version: 21 });
    }));

    expect(await approveModuleRequest("p/1", approval, "ok")).toEqual({ version: 21 });
    expect(await rejectModuleRequest("p/1", { ...approval, ...rejection }, "no")).toEqual({ version: 21 });
    expect(calls).toEqual([["approve", approval, "ok"], ["reject", rejection, "no"]]);
  });
});
