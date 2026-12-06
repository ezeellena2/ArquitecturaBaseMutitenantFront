import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { AssistantProposalResponse } from "@/shared/api/types";
import { server } from "@/test/mocks/server";
import { pickerName } from "@/test/picker";
import type { FormMemberPersonDataResponse, UpdateMemberPersonDataRequest } from "../api/types";
import { formsMember, mountForms } from "../test/support";

// F7: «Cargar los datos de una persona» (formpersondata.values.edit@1, B13) se confirma en la pestaña «Datos» de su ficha. Hasta
// que B13 publique la acción en assistant-actions.json, el contrato de la prueba la suma como lo armado como dato.
vi.mock("@/shared/api/generated/assistant-actions", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/shared/api/generated/assistant-actions")>();
  return {
    ...original,
    assistantActions: [...original.assistantActions, {
      id: "formpersondata.values.edit", version: 1, kind: "edit", requirement: { kind: "organization", permission: "users.manage" }, module: "forms",
      saveRoute: "PUT api/organization/forms/person-data/members/{memberId}", confirmation: "page", screen: "userDetail", effect: "none",
      target: { readRoute: "GET api/organization/forms/person-data/members/{memberId}" }, fieldsFromTarget: true, fields: [],
    }],
  };
});

const path = "/org/usuarios/member-1?proposal=p-1";
const base = "/api/organization/forms/person-data";
const ownerRole = { id: "role-owner", name: "Dueño", isSystemRole: true, scope: "Organization" as const, companyId: null };
const member = {
  memberId: "member-1", userId: "user-1", displayName: "Tomás Acosta", email: "tomas@example.com", state: "Active" as const,
  hasManagedEmail: false, roles: [ownerRole], companies: [], invitationId: null, invitationIssuedAtUtc: null, invitationExpiresAtUtc: null,
  version: 2, createdAtUtc: "2026-09-27T12:00:00Z", deletionScheduledForUtc: null,
};
const page = <T,>(items: readonly T[]) => ({ items, page: 1, pageSize: 10, totalCount: items.length, totalPages: 1, hasPrevious: false, hasNext: false });

/** Quien carga los datos: Formularios prendido y «Administrar usuarios», sin permisos del módulo (no hacen falta). */
const manager = formsMember([]);
const zone = { id: "pd-zone", name: "Zona", type: "Catalog" as const };
const branch = { id: "pd-branch", name: "Sucursal", type: "Text" as const };
const zones = ["Centro", "Litoral", "Norte", "Oeste", "Patagonia", "Sur"].map((text) => ({ id: `z-${text.toLowerCase()}`, text }));
const reading = (values: FormMemberPersonDataResponse["values"], version: number | null = 3): FormMemberPersonDataResponse =>
  ({ definitions: [zone, branch], values, version });
const saved = reading({ [zone.id]: { value: "z-centro", label: "Centro", inactive: false }, [branch.id]: { value: "Casa central", label: "Casa central", inactive: false } });

/** La ficha, la pestaña y sus opciones. Junta lo que llega al guardar los datos y al guardar el acceso. */
function serve(read: FormMemberPersonDataResponse = saved, save: () => Response | Promise<Response> = () => HttpResponse.json({ version: 4 })) {
  const writes = { data: [] as UpdateMemberPersonDataRequest[], access: 0, reads: 0 };
  server.use(
    http.get("/api/users/member-1", () => HttpResponse.json(member)),
    http.put("/api/users/member-1", () => { writes.access += 1; return HttpResponse.json({ version: 3 }); }),
    http.get("/api/roles/paged", () => HttpResponse.json(page([]))),
    http.get("/api/companies/paged", () => HttpResponse.json(page([]))),
    http.get(`${base}/members/member-1`, () => { writes.reads += 1; return HttpResponse.json(read); }),
    http.get(`${base}/pd-zone/options`, () => HttpResponse.json(page(zones))),
    http.put(`${base}/members/member-1`, async ({ request }) => { writes.data.push(await request.json() as UpdateMemberPersonDataRequest); return save(); }),
  );
  return writes;
}

const proposalUrl = "/api/organization/assistant/proposals/p-1";
const proposal: AssistantProposalResponse = {
  id: "p-1", conversationId: "c-1", kind: "action", action: "formpersondata.values.edit", version: 1, state: "new",
  target: { id: "member-1", label: "Tomás Acosta", version: 3 }, baseVersion: 3,
  values: [
    { field: "pd-zone", value: "z-patagonia", label: "Patagonia", doubt: "Assistant.Action.Doubt.Similar" },
    { field: "pd-branch", value: "Planta Norte" },
  ],
};

beforeAll(async () => { await import("@/areas/business/users/pages/UserDetailPage"); await import("./MemberDataTab"); });

describe("pestaña «Datos» con una propuesta del asistente", () => {
  it("la ficha abre «Datos», todo lo propuesto se ve sin guardar, y se manda lo que se ve; después, la propuesta queda aplicada", async () => {
    const writes = serve();
    const applied: unknown[] = [];
    server.use(
      http.get(proposalUrl, () => HttpResponse.json(proposal)),
      http.post(`${proposalUrl}/applied`, async ({ request }) => { applied.push(await request.json()); return HttpResponse.json({ ...proposal, state: "applied" }); }),
    );
    const { user } = mountForms(manager, path);
    const panel = await screen.findByRole("tabpanel", { name: "Datos" });
    await waitFor(() => expect(within(panel).getByRole("textbox", { name: "Sucursal" })).toHaveValue("Planta Norte"));
    expect(within(panel).getByRole("button", { name: pickerName("Zona") })).toHaveTextContent("Patagonia");
    expect(within(panel).getByText("Hay más de una opción parecida.")).toBeVisible();
    expect(screen.getByText("Propuesta del asistente")).toBeVisible();
    expect(writes.data).toEqual([]);

    // Lo que la persona cambia es lo que se manda.
    const branchBox = within(panel).getByRole("textbox", { name: "Sucursal" });
    await user.clear(branchBox);
    await user.type(branchBox, "Planta Sur");
    await user.click(within(panel).getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(writes.data).toEqual([{ values: { "pd-zone": "z-patagonia", "pd-branch": "Planta Sur" }, version: 3 }]));
    await waitFor(() => expect(applied).toEqual([{ version: 4 }]));
  });
});
