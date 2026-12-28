// Respuestas reales de los módulos. Las claves de can y los datos reservados a Plataforma se controlan por acceso.
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import type { ApiSchemas } from "@/shared/api/types";

const source = path.resolve(import.meta.dirname, "../../../ArquitecturaBaseMutitenant/docs/contracts/examples/modules.json");
const recording = z.strictObject({ examples: z.array(z.strictObject({
  name: z.string(), method: z.enum(["GET", "PUT", "POST", "DELETE"]), path: z.string(), status: z.int(), body: z.unknown().optional(),
})) });
const { examples } = recording.parse(JSON.parse(readFileSync(source, "utf8")));
const text = z.string();
const count = z.int().nonnegative();
const version = z.uint32();
const saved = z.strictObject({ version });
const id = z.guid();
const utc = z.iso.datetime();
const day = z.iso.date().nullish();
const state = z.enum(["Pending", "Approved", "Rejected", "Canceled"]);
const sourceKind = z.enum(["Platform", "Courtesy", "Request"]);
const actor = z.strictObject({ id, name: text.nullish() });

const organization = z.strictObject({
  key: text, name: text, description: text, whenOff: text, offered: z.boolean(),
  state: z.enum(["Off", "Requested", "Rejected", "On"]), available: z.boolean(),
  endsOn: day, endedOn: day, endedBy: z.enum(["Date", "Platform"]).nullish(),
  sources: z.array(z.strictObject({ source: sourceKind, endsOn: day })),
  request: z.strictObject({
    id, state, requestedAtUtc: utc, decidedAtUtc: utc.nullish(), publicReason: text.nullish(), version,
  }).nullish(),
  can: z.array(z.enum(["request", "cancelRequest"])),
}) satisfies z.ZodType<ApiSchemas["OrganizationModuleResponse"]>;

const catalog = z.strictObject({
  key: text, name: text, description: text, offered: z.boolean(), organizationsOn: count, pendingRequests: count, version,
  lastChange: z.strictObject({ atUtc: utc, by: actor, reason: text }).nullish(),
}) satisfies z.ZodType<ApiSchemas["PlatformModuleResponse"]>;

const decision = { state, reason: text.nullish(), publicReason: text.nullish(), expiresOn: day };
const requests = z.strictObject({
  items: z.array(z.strictObject({
    id, tenantId: id, organizationName: text, organizationSlug: text,
    organizationStatus: z.enum(["PendingApproval", "Provisioning", "Active", "Suspended", "Closed"]),
    key: text, moduleName: text, offered: z.boolean(), ...decision, requestedBy: actor, requestedAtUtc: utc,
    decidedBy: actor.nullish(), decidedAtUtc: utc.nullish(), on: z.boolean(), endsOn: day,
    previous: z.strictObject({ ...decision, decidedAtUtc: utc }).nullish(), version, can: z.array(z.enum(["approve", "reject"])),
  })),
  page: z.int().positive(), pageSize: z.int().positive(), totalCount: count, totalPages: count,
  hasPrevious: z.boolean(), hasNext: z.boolean(),
}) satisfies z.ZodType<ApiSchemas["PagedResultOfPlatformModuleRequestResponse"]>;

const counts = z.strictObject({
  total: count, statuses: z.array(z.strictObject({ status: state, count })), modules: z.array(z.strictObject({ key: text, count })),
}) satisfies z.ZodType<ApiSchemas["ModuleRequestFilterCounts"]>;

const feature = z.strictObject({
  key: text, enabled: z.boolean(), source: z.enum(["Plan", "Manual", "Trial"]), expiresOn: day, version,
  name: text, on: z.boolean(), endsOn: day, approvedVersion: version.nullish(),
  rows: z.array(z.strictObject({ source: sourceKind, active: z.boolean(), since: day, endsOn: day })),
  can: z.array(z.enum(["enable", "changeDate", "disable"])),
}) satisfies z.ZodType<ApiSchemas["PlatformFeatureResponse"]>;

const problem = z.strictObject({ type: z.url(), title: text, status: z.int(), detail: text, traceId: text, code: text });
const stale = problem.extend({ code: z.literal("General.ConcurrencyConflict") });
const missingModule = problem.extend({ code: z.literal("Features.Module.NotFound") });
const missingRequest = problem.extend({ code: z.literal("Features.Request.NotFound") });
const org = "/api/organization/modules";
const platform = "/api/platform/modules";
const queue = `${platform}/requests`;
const tenant = "/api/platform/tenants/{id}/features";
const required = new Map<string, z.ZodType>([
  [`GET ${org} 200`, z.array(organization)],
  [`GET ${org} 404`, missingModule],
  [`POST ${org}/{key}/requests 201`, z.strictObject({ id }) satisfies z.ZodType<ApiSchemas["ModuleRequestedResponse"]>],
  [`POST ${org}/{key}/requests 404`, missingModule],
  [`POST ${org}/{key}/requests 409`, problem.extend({ code: z.literal("Features.Request.AlreadyPending") })],
  [`DELETE ${org}/requests/{id} 204`, z.undefined()],
  [`DELETE ${org}/requests/{id} 404`, missingRequest],
  [`DELETE ${org}/requests/{id} 409`, stale],
  [`GET ${platform} 200`, z.array(catalog)],
  [`GET ${platform} 403`, problem.extend({ code: z.literal("Http.Forbidden") })],
  [`PUT ${platform}/{key} 200`, saved],
  [`PUT ${platform}/{key} 404`, missingModule],
  [`PUT ${platform}/{key} 409`, stale],
  [`GET ${queue}/paged 200`, requests],
  [`GET ${queue}/paged 400`, problem.extend({ code: z.literal("Validation.Failed"), errors: z.record(text, z.array(text)) })],
  [`GET ${queue}/filter-counts 200`, counts],
  [`POST ${queue}/{id}/approve 200`, saved],
  [`POST ${queue}/{id}/approve 400`, problem.extend({
    code: z.literal("Features.Request.ExpiryShortens"), errors: z.strictObject({ expiresOn: z.array(text).nonempty() }),
  })],
  [`POST ${queue}/{id}/approve 404`, missingRequest],
  [`POST ${queue}/{id}/reject 200`, saved],
  [`POST ${queue}/{id}/reject 404`, missingRequest],
  [`POST ${queue}/{id}/reject 409`, stale],
  [`GET ${tenant} 200`, z.array(feature)],
  [`PUT ${tenant}/{featureKey} 200`, saved],
]);

describe("Contrato de Módulos y pedidos", () => {
  it("cubre las once operaciones de la entrega y sus errores grabados", () => {
    const keys = examples.map(row => `${row.method} ${row.path} ${row.status}`);
    expect(keys).toEqual(expect.arrayContaining([...required.keys()]));
  });

  it.each(examples)("$name · $method $path ($status)", ({ method, path, status, body }) => {
    const schema = required.get(`${method} ${path} ${status}`);
    expect(schema).toBeDefined();
    schema!.parse(body);
    if (status >= 400) expect(body).toMatchObject({ status });
  });

  it("el detalle de la organización rechaza el motivo interno y la identidad del operador", () => {
    const visible = organization.shape.request.unwrap().unwrap();
    expect(Object.keys(visible.shape).sort()).toEqual(["decidedAtUtc", "id", "publicReason", "requestedAtUtc", "state", "version"]);
  });
});
