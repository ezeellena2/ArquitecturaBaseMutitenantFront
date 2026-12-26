import { act, screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { toast } from "sonner";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { organizationProblemResponse } from "@/test/mocks/organizationAvailability";
import { server } from "@/test/mocks/server";
import type { FormEntry, FormMemberPersonDataResponse } from "./api/types";
import { clearAllFormRecordStates } from "./hooks/useFormRecordViewState";
import { formsMember, mountForms } from "./test/support";

// K1: con algo sin guardar, la pantalla se queda durante el mantenimiento. Lo dice un solo aviso, el de la app, aunque la pantalla
// muestre sus propios errores.
const maintenance = () => organizationProblemResponse("Tenancy.Tenant.Maintenance");
const unsavedNotice = "Empresa A está en mantenimiento y todavía no se puede guardar. Copiá lo que escribiste antes de recargar.";
const notices = () => toast.getToasts().map((item) => "title" in item ? item.title : undefined);

const formId = "10000000-0000-4000-8000-000000000005";
const path = `/org/formularios/${formId}`;
const api = `/api/organization/forms/${formId}`;
const entry: FormEntry = { versionId: "10000000-0000-4000-8000-000000000007", name: "Pedido de materiales", versionNumber: 4, submitLabel: "Enviar",
  maxFileBytes: 5_000_000, titles: [], questions: [{ fieldId: "10000000-0000-4000-8000-000000000006", label: "Observaciones", type: "ShortText", required: true }] };
const loader = formsMember(["formrecords.create"], ["forms"]);

beforeAll(() => Promise.all([import("./pages/LoadResponsePage"), import("./pages/FormRecordsPage"), import("./tabs/MemberDataTab"),
  import("@/areas/business/users/pages/UserDetailPage")]));
afterEach(clearAllFormRecordStates);

describe("la organización entra en mantenimiento", () => {
  it("al cargar una respuesta, un solo mensaje en toda la pantalla, y lo cargado queda", async () => {
    server.use(http.get(`${api}/entry`, () => HttpResponse.json(entry)), http.post(`${api}/records`, maintenance));
    const { user } = mountForms(loader, `${path}/cargar`);
    const notes = await screen.findByRole("textbox", { name: /^Observaciones/u });
    await user.type(notes, "Retira el cliente");
    await user.click(screen.getByRole("button", { name: "Enviar" }));
    expect(await screen.findByText(unsavedNotice)).toBeInTheDocument();
    expect(notices()).toEqual([unsavedNotice]);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(notes).toHaveValue("Retira el cliente");
  });

  it("con la planilla de atrás, que tampoco se puede releer, no se suma el aviso de la planilla", async () => {
    const own = `${api}/own-records`;
    server.use(http.get(`${api}/entry`, () => HttpResponse.json(entry)),
      http.get(`${own}/columns`, () => HttpResponse.json({ formName: entry.name, prefix: "PED", activeVersionNumber: 4, canLoad: true, columns: [], versions: [4], searchLabels: [] })),
      http.post(`${own}/facets`, () => HttpResponse.json({ total: 0, dimensions: [] })),
      http.post(`${own}/search`, () => HttpResponse.json({ items: [], page: 1, pageSize: 20, totalCount: 0, totalPages: 0, hasNext: false, hasPrevious: false })));
    const { user, client } = mountForms(loader, `${path}/respuestas`);
    await user.click(await screen.findByRole("button", { name: "Agregar respuesta" }));
    const panel = await screen.findByRole("dialog", { name: "Nueva respuesta" });
    await user.type(await within(panel).findByRole("textbox", { name: /^Observaciones/u }), "Retira el cliente");
    server.use(http.all(`${own}/*`, maintenance));
    await act(() => client.invalidateQueries());
    expect(await screen.findByText(unsavedNotice)).toBeInTheDocument();
    expect(notices()).toEqual([unsavedNotice]);
  });
});

describe("los datos de una persona", () => {
  const person = "/api/organization/forms/person-data/members/member-1";
  const read: FormMemberPersonDataResponse = { definitions: [{ id: "pd-branch", name: "Sucursal", type: "Text" }], values: {}, version: 3 };
  const page = { items: [], page: 1, pageSize: 10, totalCount: 0, totalPages: 1, hasPrevious: false, hasNext: false };

  async function save(respond: () => Response) {
    server.use(http.get("/api/users/member-1", () => HttpResponse.json({ memberId: "member-1", userId: "user-1", displayName: "Tomás Acosta", email: "tomas@example.com",
      state: "Active", hasManagedEmail: false, roles: [], companies: [], invitationId: null, invitationIssuedAtUtc: null, invitationExpiresAtUtc: null, version: 2,
      createdAtUtc: "2026-09-27T12:00:00Z", deletionScheduledForUtc: null })),
    http.get("/api/roles/paged", () => HttpResponse.json(page)), http.get("/api/companies/paged", () => HttpResponse.json(page)),
    http.get(person, () => HttpResponse.json(read)), http.put(person, respond));
    const { user } = mountForms(formsMember([]), "/org/usuarios/member-1");
    await user.click(await screen.findByRole("tab", { name: "Datos" }));
    const panel = await screen.findByRole("tabpanel", { name: "Datos" });
    const branch = await within(panel).findByRole("textbox", { name: "Sucursal" });
    await user.type(branch, "Casa central");
    await user.click(within(panel).getByRole("button", { name: "Guardar cambios" }));
    return branch;
  }

  it("en mantenimiento no dicen además el suyo", async () => {
    const branch = await save(maintenance);
    expect(await screen.findByText(unsavedNotice)).toBeInTheDocument();
    expect(notices()).toEqual([unsavedNotice]);
    expect(branch).toHaveValue("Casa central");
  });

  // La base pudo guardar y no llegar a responder: «No pudimos guardar los datos» podía ser falso.
  it("si la base no responde, dicen lo que manda el back y no que no se guardó", async () => {
    await save(() => organizationProblemResponse("Tenancy.Tenant.DataUnavailable"));
    expect(await screen.findByText("No pudimos acceder a los datos de la organización. Probá de nuevo en unos minutos. Si era un cambio, fijate antes si quedó guardado.")).toBeInTheDocument();
    expect(notices()).toHaveLength(1);
  });
});
