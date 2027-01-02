import { screen, waitFor, within } from "@testing-library/react";
import { delay, http, HttpResponse } from "msw";
import { beforeAll, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import type { MeResponse } from "@/shared/api/types";
import { server } from "@/test/mocks/server";
import { pickerName } from "@/test/picker";
import { asPhone } from "@/test/utils/phone";
import type { FormMemberPersonDataResponse, UpdateMemberPersonDataRequest } from "../api/types";
import { formsMember, mountForms } from "../test/support";

const path = "/org/usuarios/member-1";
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
/** Quien solo ve a las personas: sin `users.manage`, la ficha va sin pestañas. */
const reader: MeResponse = { ...manager, effectivePermissions: { ...manager.effectivePermissions,
  organization: manager.effectivePermissions.organization.filter((permission) => permission !== "users.manage") } };

// Tablero FRM-Usuario-Datos: «Zona», de un catálogo, y «Sucursal», de texto.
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
    // Nadie permitió el Asistente por WhatsApp: esa pestaña no aparece.
    http.get("/api/organization/whatsapp/members/member-1/assistant", () => HttpResponse.json({ phones: [] })),
    http.get(`${base}/members/member-1`, () => { writes.reads += 1; return HttpResponse.json(read); }),
    http.get(`${base}/pd-zone/options`, () => HttpResponse.json(page(zones))),
    http.put(`${base}/members/member-1`, async ({ request }) => { writes.data.push(await request.json() as UpdateMemberPersonDataRequest); return save(); }),
  );
  return writes;
}

async function openData(me: MeResponse = manager) {
  const app = mountForms(me, path);
  await app.user.click(await screen.findByRole("tab", { name: "Datos" }));
  const panel = await screen.findByRole("tabpanel", { name: "Datos" });
  await within(panel).findByRole("textbox", { name: "Sucursal" });
  return { ...app, panel };
}

// La ruta carga la ficha y la pestaña con lazy: se importan antes, para que la primera prueba no pague esa carga.
beforeAll(async () => { await import("@/areas/business/users/pages/UserDetailPage"); await import("./MemberDataTab"); });

describe("pestaña «Datos» de la ficha del usuario (FRM-Usuario-Datos)", () => {
  it("con «Administrar usuarios», «Acceso» y «Datos»; sin él, la ficha va como siempre, sin pestañas", async () => {
    serve();
    const app = mountForms(reader, path);
    expect(await screen.findByRole("heading", { level: 1, name: "Tomás Acosta" })).toBeVisible();
    expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
    app.unmount();

    const { panel, container } = await openData();
    expect(screen.getByRole("tablist", { name: "Vistas del usuario" })).toHaveTextContent("AccesoDatos");
    expect(within(panel).getByRole("region", { name: "Datos" })).toBeVisible();
    expect(within(panel).getByRole("button", { name: pickerName("Zona") })).toHaveTextContent("Centro");
    expect(within(panel).getByRole("textbox", { name: "Sucursal" })).toHaveValue("Casa central");
    // Los botones del acceso no van en «Datos»: la pestaña lleva los suyos, apagados sin cambios.
    expect(screen.getAllByRole("button", { name: "Guardar cambios" })).toHaveLength(1);
    expect(within(panel).getByRole("button", { name: "Guardar cambios" })).toBeDisabled();
    expect(within(panel).getByRole("button", { name: "Descartar cambios" })).toBeDisabled();
    expect(await axe(container)).toHaveNoViolations();
  }, 15_000);

  it("guarda aparte del acceso, solo lo que cambió, y conserva lo escrito al pasar por «Acceso»", async () => {
    const writes = serve();
    const { panel, user } = await openData();
    const branchField = within(panel).getByRole("textbox", { name: "Sucursal" });
    await user.clear(branchField);
    await user.type(branchField, "Planta Norte");
    await user.click(screen.getByRole("tab", { name: "Acceso" }));
    expect(await screen.findByRole("region", { name: "Acceso a la organización" })).toBeVisible();
    await user.click(screen.getByRole("tab", { name: "Datos" }));
    expect(within(panel).getByRole("textbox", { name: "Sucursal" })).toHaveValue("Planta Norte");

    await user.click(within(panel).getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(writes.data).toEqual([{ values: { [branch.id]: "Planta Norte" }, version: 3 }]));
    expect(writes.access).toBe(0);
    expect(await screen.findByText("Guardamos los datos de la persona.")).toBeVisible();
    await waitFor(() => expect(within(panel).getByRole("button", { name: "Guardar cambios" })).toBeDisabled());
  }, 15_000);

  it("la primera vez manda la versión nula, y después la que respondió el guardado", async () => {
    const writes = serve(reading({}, null));
    const { panel, user } = await openData();
    const branchField = within(panel).getByRole("textbox", { name: "Sucursal" });
    await user.type(branchField, "Casa central");
    server.use(http.get(`${base}/members/member-1`, () => HttpResponse.json(reading({ [branch.id]: { value: "Casa central", label: "Casa central", inactive: false } }, 4))));
    await user.click(within(panel).getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(within(panel).getByRole("button", { name: "Guardar cambios" })).toBeDisabled());
    await user.clear(branchField);
    await user.click(within(panel).getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(writes.data).toEqual([{ values: { [branch.id]: "Casa central" }, version: null }, { values: { [branch.id]: null }, version: 4 }]));
  }, 15_000);

  it("salir con cambios sin guardar en «Datos» pregunta antes", async () => {
    serve();
    const { panel, user } = await openData();
    await user.type(within(panel).getByRole("textbox", { name: "Sucursal" }), " 2");
    await user.click(screen.getByRole("link", { name: "Volver a Usuarios" }));
    const dialog = await screen.findByRole("dialog", { name: "¿Salir sin guardar?" });
    await user.click(within(dialog).getByRole("button", { name: "Seguir editando" }));
    expect(within(panel).getByRole("textbox", { name: "Sucursal" })).toHaveValue("Casa central 2");
  }, 15_000);

  it("una falla al guardar queda en la pestaña, con lo escrito", async () => {
    const writes = serve(saved, () => HttpResponse.json({ status: 500, title: "Error" }, { status: 500 }));
    const { panel, user } = await openData();
    await user.type(within(panel).getByRole("textbox", { name: "Sucursal" }), " 2");
    await user.click(within(panel).getByRole("button", { name: "Guardar cambios" }));
    expect(await screen.findByText("No pudimos guardar los datos. Lo escrito se conserva.")).toBeVisible();
    expect(writes.data).toHaveLength(1);
    expect(screen.getByRole("tab", { name: "Datos" })).toHaveAttribute("aria-selected", "true");
    expect(within(panel).getByRole("textbox", { name: "Sucursal" })).toHaveValue("Casa central 2");
    expect(within(panel).getByRole("button", { name: "Guardar cambios" })).toBeEnabled();

    // Un valor que el servidor rechaza se marca en su campo; el 409, en el cartel de la pestaña, con «Ver lo nuevo».
    server.use(http.put(`${base}/members/member-1`, () => HttpResponse.json({ status: 400, code: "Validation.Failed", title: "Validación",
      errors: { [`values.${branch.id}`]: ["Este valor no es válido."] } }, { status: 400 })));
    await user.click(within(panel).getByRole("button", { name: "Guardar cambios" }));
    expect(await within(panel).findByText("Este valor no es válido.")).toBeVisible();
    expect(within(panel).getByRole("textbox", { name: "Sucursal" })).toHaveAttribute("aria-invalid", "true");

    server.use(http.put(`${base}/members/member-1`, () => HttpResponse.json({ status: 409, code: "General.ConcurrencyConflict", title: "Conflicto" }, { status: 409 })));
    await user.type(within(panel).getByRole("textbox", { name: "Sucursal" }), "3");
    await user.click(within(panel).getByRole("button", { name: "Guardar cambios" }));
    const conflict = await within(panel).findByRole("alert");
    expect(conflict).toHaveTextContent("Otra persona cambió esto mientras lo editabas.");
    expect(screen.queryByRole("region", { name: "Acceso a la organización" })).not.toBeInTheDocument();
  }, 20_000);

  it("una opción dada de baja se conserva y dice «De baja», primera en la lista después de «Sin valor»", async () => {
    serve(reading({ [zone.id]: { value: "z-cuyo", label: "Cuyo", inactive: true } }));
    const { panel, user } = await openData();
    const picker = within(panel).getByRole("button", { name: pickerName("Zona") });
    expect(picker).toHaveTextContent("Cuyo");
    expect(picker).not.toHaveTextContent("De baja");
    await user.click(picker);
    const list = await screen.findByRole("listbox");
    await within(list).findByRole("option", { name: /Centro/ });
    const options = within(list).getAllByRole("option");
    expect(options[1]).toHaveTextContent("CuyoDe baja");
    expect(options[1]).toHaveAttribute("aria-selected", "true");
    expect(options.map((option) => option.textContent)).toEqual(["Sin valor", "CuyoDe baja", ...zones.map((item) => item.text)]);
  }, 15_000);

  it("un dato de un catálogo se vacía con «Sin valor», como uno de texto, y se guarda nulo", async () => {
    const writes = serve();
    const { panel, user } = await openData();
    const picker = within(panel).getByRole("button", { name: pickerName("Zona") });
    expect(picker).toHaveTextContent("Centro");
    await user.click(picker);
    await user.click(await within(await screen.findByRole("listbox")).findByRole("option", { name: "Sin valor" }));
    expect(within(panel).getByRole("button", { name: pickerName("Zona") })).toHaveTextContent("Elegí una opción");

    await user.click(within(panel).getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(writes.data).toEqual([{ values: { [zone.id]: null }, version: 3 }]));
  }, 15_000);

  it("en el teléfono, los botones van fijos abajo: «Descartar» y «Guardar cambios», con «Guardando…» mientras guarda", async () => {
    const restore = asPhone();
    try {
      serve(saved, async () => { await delay(200); return HttpResponse.json({ version: 4 }); });
      const { panel, user } = await openData();
      const bar = panel.querySelector("[data-slot=fixed-actions]")!;
      expect(within(bar as HTMLElement).getAllByRole("button").map((button) => button.textContent)).toEqual(["Descartar", "Guardar cambios"]);
      await user.type(within(panel).getByRole("textbox", { name: "Sucursal" }), " 2");
      await user.click(within(bar as HTMLElement).getByRole("button", { name: "Guardar cambios" }));
      expect(await within(bar as HTMLElement).findByText("Guardando…")).toBeVisible();
    } finally { restore(); }
  }, 15_000);
});
