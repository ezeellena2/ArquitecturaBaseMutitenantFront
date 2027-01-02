/** Contrasta los dos accesos con los ejemplos publicados por K2 y comprueba las partes privadas del envío. */
import { File as FetchFile } from "node:buffer";
import { readFileSync } from "node:fs";
import path from "node:path";
import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { schemaEnums } from "@/shared/api/generated/validation";
import { server } from "@/test/mocks/server";
import {
  createHelpdeskRequest, fetchHelpdeskCapture, fetchHelpdeskLimits, fetchHelpdeskRequest, fetchHelpdeskRequests,
  fetchHelpdeskSettings, fetchPlatformHelpdeskRequests, helpdeskUserOptions, platformHelpdeskOrganizations,
  requestDescriptionLimit, requestTitleLimit,
  sameHelpdeskOperation, updateHelpdeskSettings,
} from "./helpdesk";
import { failureSummary, fetchSystemFailure } from "./incidents";
import { applyIntervention, fetchIntervention } from "./jiraIntervention";
import { fetchPlatformIncident, fetchPlatformIncidents } from "./platformIncidents";
import { fetchNoticePreferences, saveNoticePreferences, saveRequestMute, type NoticePreferences } from "./noticePreferences";
import type {
  CreateHelpdeskRequest, HelpdeskCreatedResponse, HelpdeskLimitsResponse, HelpdeskRequestDetailResponse,
  HelpdeskRequestListItemResponse, HelpdeskRequestPageResponse, HelpdeskSettingsResponse, PlatformHelpdeskPageResponse,
  PlatformHelpdeskRequestDetailResponse, UpdateHelpdeskSettingsHttpRequest,
} from "./types";

const organization = "/api/organization/helpdesk";
const platform = "/api/platform/helpdesk";
const settingsPath = `${platform}/settings`;
type Content = Record<string, {
  schema: { properties: Record<string, { maxLength?: number }> };
  examples: Record<string, { value: Record<string, unknown> }>;
}>;
interface Operation {
  requestBody?: { content: Content };
  responses: Record<string, { content: Content }>;
}
const contractPath = process.env.CONTRACT_OPENAPI_PATH
  ?? path.resolve(import.meta.dirname, "../../../../../ArquitecturaBaseMutitenant/docs/contracts/openapi.json");
const contract: { paths: Record<string, Record<string, Operation>> } = JSON.parse(readFileSync(contractPath, "utf8"));

function example(route: string, method = "get") {
  return contract.paths[route][method].responses[method === "post" ? "202" : "200"].content["application/json"].examples.s1.value;
}

const integer = z.number().int().nonnegative();
const limits = { requestsPerHour: integer, maxCaptures: integer, maxCaptureMegabytes: integer };
const retention = { closedRetentionDays: integer, inactiveRetentionDays: integer, version: integer };
const currency = z.string().regex(/^[A-Z]{3}$/);
const budget = z.strictObject({ amount: z.number().nonnegative(), currency });
const settingsFields = z.strictObject({
  ...limits, ...retention, confirmationDays: integer, dailyIncidentLimit: integer,
  videoMaxBytes: integer, videoMaxDurationSeconds: integer, videoGrantsPerHour: integer,
});
const settings = settingsFields.extend({
  videoTools: z.enum(["Ready", "NotConfigured", "Missing"]),
  classificationCurrency: currency, dailyClassificationBudget: budget.nullable(), monthlyClassificationBudget: budget.nullable(),
}) satisfies z.ZodType<HelpdeskSettingsResponse>;
const settingsUpdate = settingsFields.extend({
  reason: z.string().min(1), dailyClassificationBudget: budget.optional(), monthlyClassificationBudget: budget.optional(),
}) satisfies z.ZodType<UpdateHelpdeskSettingsHttpRequest>;
const created = z.strictObject({
  id: z.guid(), title: z.string(), status: z.enum(schemaEnums.HelpdeskRequestStatus),
}) satisfies z.ZodType<HelpdeskCreatedResponse>;
const common = created.extend({
  number: z.string().nullish(), type: z.enum(schemaEnums.HelpdeskRequestType), isPrivate: z.boolean(),
});
const row = common.extend({
  unseen: z.boolean(), systemFailure: failureSummary.nullish(),
  statusChangedAtUtc: z.iso.datetime(), createdAtUtc: z.iso.datetime(), requestedBy: z.string().nullish(),
}) satisfies z.ZodType<HelpdeskRequestListItemResponse>;
const pageFields = z.strictObject({
  items: z.array(row), nextCursor: z.string().nullish(), hasMore: z.boolean(), totalCount: integer, totalCapped: z.boolean(),
});
const page = pageFields.extend({ unseen: integer }) satisfies z.ZodType<HelpdeskRequestPageResponse>;
const detailFields = z.strictObject({
  request: row, description: z.string(), origin: z.enum(schemaEnums.HelpdeskRequestOrigin), screen: z.string().nullish(),
  captures: z.array(z.strictObject({ fileId: z.guid(), position: integer, isVideo: z.boolean() })),
  can: z.strictObject({
    viewCaptures: z.boolean(), join: z.boolean(), reply: z.boolean(), confirm: z.boolean(), delete: z.boolean(), refresh: z.boolean(),
  }),
});
const detail = detailFields.extend({
  version: z.uint32(), resolution: z.guid().nullish(), confirmUntilUtc: z.iso.datetime().nullish(),
}) satisfies z.ZodType<HelpdeskRequestDetailResponse>;
const platformDetail = detailFields.extend({
  organizationName: z.string(), deliveryState: z.enum(schemaEnums.HelpdeskDeliveryState), jiraLink: z.string().nullish(),
}) satisfies z.ZodType<PlatformHelpdeskRequestDetailResponse>;
const inbox = z.strictObject({
  openCount: integer, openCapped: z.boolean(), pendingDeliveryCount: integer, pendingDeliveryCapped: z.boolean(),
  requests: pageFields.extend({ items: z.array(common.extend({
    organizationId: z.guid(), organizationName: z.string(), receivedAtUtc: z.iso.datetime(),
    deliveryState: z.enum(schemaEnums.HelpdeskDeliveryState), jiraLink: z.string().nullish(),
  })) }),
}) satisfies z.ZodType<PlatformHelpdeskPageResponse>;

const multipart = contract.paths[`${organization}/requests`].post.requestBody!.content["multipart/form-data"];
const input = z.strictObject({
  type: z.enum(schemaEnums.HelpdeskRequestType), title: z.string(), description: z.string(),
  visibility: z.enum(["Private", "Shared"]), screen: z.string(),
}).parse(multipart.examples.sinCapturas.value) satisfies CreateHelpdeskRequest;

describe("B14 contrato de intervención de Plataforma", () => {
  const id = "00000000-0000-4000-8000-000000000279";
  const route = platform + "/requests/{id}/intervention";
  const url = route.replace("{id}", id);
  const signal = new AbortController().signal;

  function link(count: number) {
    const candidates = Array.from({ length: count }, (_, index) => ({
      key: `SOP-${index + 1}`, createdAtUtc: "2026-12-20T00:00:00Z",
    }));
    return { action: "Link", version: 8, candidates };
  }

  it("acepta las 100 coincidencias distintas del límite sin recortarlas", async () => {
    const response = link(100);
    server.use(http.get(url, () => HttpResponse.json(response)));
    await expect(fetchIntervention(id, signal)).resolves.toEqual(response);
  });

  it("rechaza una oferta de 101 coincidencias", async () => {
    server.use(http.get(url, () => HttpResponse.json(link(101))));
    await expect(fetchIntervention(id, signal)).rejects.toBeInstanceOf(z.ZodError);
  });

  it.each([
    ["una sola opción", link(1)],
    ["claves repetidas", { ...link(2), candidates: [...link(1).candidates, ...link(1).candidates] }],
    ["opciones al reanudar", { ...link(2), action: "Resume" }],
    ["una acción desconocida", { ...link(0), action: "Other" }],
  ] as const)("rechaza %s", async (_, response) => {
    server.use(http.get(url, () => HttpResponse.json(response)));
    await expect(fetchIntervention(id, signal)).rejects.toBeInstanceOf(z.ZodError);
  });

  it("lee la oferta publicada y envía cada ejemplo de intervención una vez, sin el segundo factor", async () => {
    const offered = example(route);
    const { elegir, reanudar } = contract.paths[route].put.requestBody!.content["application/json"].examples;
    const request = z.strictObject({
      action: z.enum(["Link", "Resume"]), version: z.uint32(), key: z.string().nullable(), reason: z.string().min(1),
    });
    const received: unknown[] = [];
    server.use(
      http.get(url, () => HttpResponse.json(offered)),
      http.put(url, async ({ request }) => {
        received.push(await request.json());
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const result = await fetchIntervention(id, signal);
    expect(result).toEqual(offered);
    const choice = request.parse(elegir.value);
    expect(choice).toMatchObject({ action: "Link", version: result.version });
    expect(result.candidates.map(item => item.key)).toContain(choice.key);
    const resume = request.parse(reanudar.value);
    expect(resume).toMatchObject({ action: "Resume", key: null });
    await applyIntervention(id, choice, signal);
    await applyIntervention(id, resume, signal);
    expect(received).toEqual([elegir.value, reanudar.value]);
  });
});

describe("Soporte S1 · contrato web", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("consulta topes y separa Míos de De todos sin filtrar por autor en la primera ruta", async () => {
    const seen: unknown[] = [];
    const filters = { search: "A & B", type: "Problem", status: "Open", after: "opaco+/=", limit: 10,
      createdFromUtc: "2026-12-20T00:00:00Z", createdToUtc: "2026-12-28T00:00:00Z" } as const;
    const query = { ...filters, requestedByUserId: "11000000-0000-4000-8000-000000000008" };
    const limitsPath = `${organization}/limits`;
    const schema = z.strictObject({
      ...limits, captureTypes: z.array(z.string()), storageAvailable: z.boolean(),
      video: z.strictObject({
        maxBytes: integer, maxDurationSeconds: integer, blockBytes: integer, mediaTypes: z.array(z.string()),
      }).nullish(),
    }) satisfies z.ZodType<HelpdeskLimitsResponse>;
    server.use(http.get(limitsPath, () => HttpResponse.json(example(limitsPath))),
      ...["own-requests", "requests"].map((suffix) => http.get(`${organization}/${suffix}`, ({ request }) => {
        seen.push(Object.fromEntries(new URL(request.url).searchParams));
        return HttpResponse.json(example(`${organization}/${suffix}`));
      })));
    expect(schema.parse(await fetchHelpdeskLimits())).toEqual(example(limitsPath));
    expect(page.parse(await fetchHelpdeskRequests("own", query))).toEqual(example(`${organization}/own-requests`));
    expect(page.parse(await fetchHelpdeskRequests("all", query))).toEqual(example(`${organization}/requests`));
    const expected = { ...filters, limit: "10" };
    expect(seen).toEqual([expected, { ...expected, requestedByUserId: query.requestedByUserId }]);
  });

  it("separa las opciones de autor por sesión y filtra por cuenta en lugar de membresía", async () => {
    const source = helpdeskUserOptions("a");
    expect(source.queryKeyRoot).not.toEqual(helpdeskUserOptions("b").queryKeyRoot);
    let params: unknown;
    server.use(http.get("/api/users/paged", ({ request }) => {
      params = Object.fromEntries(new URL(request.url).searchParams);
      return HttpResponse.json({ items: [{ userId: "cuenta", memberId: "miembro" }], page: 2, pageSize: 10, totalCount: 11 });
    }));
    const users = await source.queryFn({ page: 2, pageSize: 10, search: "Ana" });
    expect(params).toEqual({ page: "2", pageSize: "10", search: "Ana", sort: "displayName" });
    expect(source.id(users.items[0])).toBe("cuenta");
  });

  it("conserva los filtros de la bandeja y los totales independientes de la página", async () => {
    const source = platformHelpdeskOrganizations("operador");
    expect(source.queryKeyRoot).not.toEqual(platformHelpdeskOrganizations("otro").queryKeyRoot);
    server.use(http.get("/api/platform/tenants/paged", () => HttpResponse.json({
      items: [{ id: "11000000-0000-4000-8000-000000000003" }], page: 1, pageSize: 10, totalCount: 1,
    })));
    const options = await source.queryFn({ page: 1, pageSize: 10 });
    const route = `${platform}/requests`;
    const filters = { organizationId: source.id(options.items[0]), status: "Open", deliveryState: "Pending",
      sort: "-receivedAt", after: "otra+tanda/=", limit: 10, search: "SOP-1" } as const;
    let received: unknown;
    server.use(http.get(route, ({ request }) => {
      received = Object.fromEntries(new URL(request.url).searchParams);
      return HttpResponse.json(example(route));
    }));
    expect(inbox.parse(await fetchPlatformHelpdeskRequests(filters))).toEqual(example(route));
    expect(received).toEqual({ ...filters, limit: "10" });
  });

  it.each(["organization", "platform"] as const)("pide por separado la ficha y la captura de %s", async (access) => {
    const route = `/api/${access}/helpdesk/requests/{id}`;
    const response = access === "platform" ? platformDetail : detail;
    const expected = response.parse(example(route));
    if (access === "platform") expect(expected.can.join).toBe(false);
    const id = expected.request.id;
    const fileId = expected.captures[0].fileId;
    const binary = contract.paths[`${route}/captures/{fileId}`].get.responses;
    const calls: string[] = [];
    const url = route.replace("{id}", id);
    server.use(
      http.get(url, () => HttpResponse.json(expected)),
      http.get(`${url}/captures/${fileId}`, ({ request }) => {
        calls.push(request.headers.get("accept") ?? "");
        return new HttpResponse("imagen", { headers: { "Content-Type": "image/png" } });
      }),
    );
    expect(response.parse(await fetchHelpdeskRequest(access, id))).toEqual(expected);
    expect(calls).toHaveLength(0);
    const blob = await (await fetchHelpdeskCapture(access, id, fileId)).blob();
    expect(blob.type).toBe("image/png");
    expect(calls).toHaveLength(1);
    const imageTypes = calls[0].split(/,\s*/u).sort();
    expect(imageTypes).toEqual(["image/jpeg", "image/png"]);
    expect(Object.keys(binary["206"].content)).toEqual(["video/mp4"]);
    expect(Object.keys(binary["200"].content).sort()).toEqual([...imageTypes, "video/mp4"]);
  });

  it("mantiene los largos del formulario en línea con la parte multipart del contrato", () => {
    expect(requestTitleLimit).toBe(multipart.schema.properties.title.maxLength);
    expect(requestDescriptionLimit).toBe(multipart.schema.properties.description.maxLength);
  });

  it("envía solo los campos previstos, cada captura como files[] y la clave del intento", async () => {
    const native = await new Request("http://localhost/", {
      method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "a=b",
    }).formData();
    vi.stubGlobal("FormData", native.constructor);
    vi.stubGlobal("File", FetchFile);
    const route = `${organization}/requests`;
    const key = "11000000-0000-4000-8000-000000000009";
    const fields = { ...input, screenPath: "/org/formularios", lastTraceId: "abc123", videoGrantId: key };
    expect(sameHelpdeskOperation(fields, { ...fields, videoGrantId: undefined })).toBe(false);
    const names = ["uno.jpg", "dos.png"];
    const received: unknown[] = [];
    server.use(http.post(route, async ({ request }) => {
      const body = await request.formData();
      received.push(request.headers.get("idempotency-key"), [...body].map(([field, value]) =>
        [field, typeof value === "string" ? value : value.name]));
      return HttpResponse.json(example(route, "post"), { status: 202 });
    }));
    const variables = { ...fields, files: names.map((name) => new File([name], name)), extra: "privado" };
    expect(created.parse(await createHelpdeskRequest(variables, key))).toEqual(example(route, "post"));
    expect(received).toEqual([key, [...Object.entries(fields), ...names.map((name) => ["files[]", name])]]);
  });

  it("renueva la operación al corregir el pedido, la privacidad o el contexto enviado", () => {
    expect(sameHelpdeskOperation(input, { ...input })).toBe(true);
    for (const change of [
      { type: "Improvement" }, { title: "Otro" }, { description: "Diferente" }, { visibility: "Shared" },
      { screen: "Roles" }, { screenPath: "/org/roles" }, { lastTraceId: "abc123" },
    ] as const) expect(sameHelpdeskOperation(input, { ...input, ...change })).toBe(false);
  });

  it("guarda la configuración con motivo y versión, y recibe la nueva versión", async () => {
    const body = settingsUpdate.parse(contract.paths[settingsPath].put.requestBody!.content["application/json"].examples.s1.value);
    let received: unknown;
    server.use(
      http.get(settingsPath, () => HttpResponse.json(example(settingsPath))),
      http.put(settingsPath, async ({ request }) => {
        received = await request.json();
        return HttpResponse.json(example(settingsPath, "put"));
      }),
    );
    const current = settings.parse(await fetchHelpdeskSettings());
    expect(current.version).toBe(body.version);
    expect(current).toMatchObject({ dailyClassificationBudget: null, monthlyClassificationBudget: null });
    const zero = { amount: 0, currency: current.classificationCurrency };
    expect(body).toMatchObject({ dailyClassificationBudget: zero, monthlyClassificationBudget: zero });
    const saved = settings.parse(await updateHelpdeskSettings(body));
    expect(saved).toEqual(example(settingsPath, "put"));
    expect(saved).toMatchObject({
      classificationCurrency: current.classificationCurrency, dailyClassificationBudget: zero, monthlyClassificationBudget: zero,
    });
    expect(saved.version).not.toBe(current.version);
    expect(received).toStrictEqual(body);
  });

  it("S5 · omite los presupuestos sin cambios y la moneda de lectura al guardar otros límites", async () => {
    const { dailyClassificationBudget: _daily, monthlyClassificationBudget: _monthly, ...body } =
      settingsUpdate.parse(contract.paths[settingsPath].put.requestBody!.content["application/json"].examples.s1.value);
    let received: unknown;
    server.use(http.put(settingsPath, async ({ request }) => {
      received = await request.json();
      return HttpResponse.json(example(settingsPath, "put"));
    }));
    await updateHelpdeskSettings(body);
    expect(received).toStrictEqual(body);
  });

  it("S6 · distingue el reporte de la organización, la lista y el diagnóstico de Plataforma", async () => {
    const listed = example(platform + "/incidents");
    const diagnostic = example(platform + "/incidents/{id}");
    const report = example(organization + "/incidents/{id}");
    const id = z.object({ incident: z.object({ id: z.guid() }) }).parse(diagnostic).incident.id;
    const signal = new AbortController().signal;
    server.use(
      http.get(organization + "/incidents/" + id, () => HttpResponse.json(report)),
      http.get(platform + "/incidents", () => HttpResponse.json(listed)),
      http.get(platform + "/incidents/" + id, () => HttpResponse.json(diagnostic)),
    );
    const summary = await fetchSystemFailure(id, signal);
    const page = await fetchPlatformIncidents({}, signal);
    const detail = await fetchPlatformIncident(id, signal);
    expect(summary).toEqual(report);
    expect(page).toEqual(listed);
    expect(detail).toEqual(diagnostic);
    expect(page.items).toContainEqual(detail.incident);
    expect(detail.incident).toMatchObject(summary);
  });

  it("S2b contrasta los tres motivos y el fin del silencio con los ejemplos de B19", async () => {
    const preferencesPath = organization + "/notice-preferences";
    const mutePath = organization + "/requests/{id}/mute";
    const id = "00000000-0000-4000-8000-000000000279";
    const choices = z.strictObject({
      reply: z.boolean(), resolution: z.boolean(), reopening: z.boolean(), version: z.uint32(),
    });
    const response = choices.extend({
      phoneVerified: z.boolean(), whatsappAvailable: z.boolean(), windowOpen: z.boolean(), templateAvailable: z.boolean(),
      muteVersion: z.uint32().nullish(), mutedUntilUtc: z.iso.datetime().nullish(),
    }) satisfies z.ZodType<NoticePreferences>;
    const mute = z.strictObject({ untilUtc: z.iso.datetime().nullable(), version: z.uint32() });
    const updateBody = choices.parse(contract.paths[preferencesPath].put.requestBody!.content["application/json"].examples.s2.value);
    const muteBody = mute.parse(contract.paths[mutePath].put.requestBody!.content["application/json"].examples.s2.value);
    const received: unknown[] = [];
    server.use(
      http.get(preferencesPath, () => HttpResponse.json(example(preferencesPath))),
      http.put(preferencesPath, async ({ request }) => {
        received.push(await request.json());
        return HttpResponse.json(example(preferencesPath, "put"));
      }),
      http.put(organization + "/requests/" + id + "/mute", async ({ request }) => {
        received.push(await request.json());
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const signal = new AbortController().signal;
    const current = response.parse(await fetchNoticePreferences(signal));
    expect(current.version).toBe(updateBody.version);
    expect(current.muteVersion ?? null).toBeNull();
    const saved = response.parse(await saveNoticePreferences(updateBody));
    expect(saved.version).not.toBe(current.version);
    const { reply, resolution, reopening } = updateBody;
    expect(saved).toMatchObject({ reply, resolution, reopening });
    expect(contract.paths[mutePath].put.responses["204"]).toBeDefined();
    expect(muteBody.untilUtc).toBeNull();
    await saveRequestMute(id, muteBody, signal);
    expect(received).toEqual([updateBody, muteBody]);
  });
});
