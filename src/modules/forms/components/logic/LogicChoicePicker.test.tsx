import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";
import { AppProviders } from "@/app/providers";
import { moduleComposition } from "@/app/moduleComposition";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { createQueryClient } from "@/shared/api/queryClient";
import { pagedOptions } from "@/test/mocks/pagedOptions";
import { server } from "@/test/mocks/server";
import { choose, pickerName } from "@/test/picker";
import { createEmptyQuestion } from "../../lib/formDraft";
import { formsMember } from "../../test/support";
import { LogicChoicePicker } from "./LogicChoicePicker";

const root = "/api/organization/forms/catalogs";

function mountPicker(values: string[] = []) {
  const client = createQueryClient({ queries: { retry: false } });
  client.setQueryData(currentUserQueryKey, formsMember(["formcatalogs.read", "forms.manage"]));
  const onChange = vi.fn();
  const source = { ...createEmptyQuestion("Catalog"), catalogId: "catalog" };
  render(<AppProviders client={client} modules={moduleComposition}>
    <LogicChoicePicker source={source} values={values} multiple={false} label="Valor" onChange={onChange} />
  </AppProviders>);
  return { user: userEvent.setup(), onChange };
}

describe("valores de condiciones en catálogos dinámicos", () => {
  it("abre la búsqueda de miembros al desplegar y usa su identidad en lugar de un ítem manual", async () => {
    const lookedUp = vi.fn();
    const readManual = vi.fn();
    server.use(
      http.get(`${root}/catalog`, () => HttpResponse.json({ source: "Members" })),
      http.get(`${root}/catalog/items`, () => { readManual(); return HttpResponse.json(pagedOptions([])); }),
      http.get(`${root}/sample-members`, () => {
        lookedUp();
        return HttpResponse.json(pagedOptions([{ memberId: "member-1", name: "Ana", roles: [], companies: [] }]));
      }),
    );
    const { user, onChange } = mountPicker();
    expect(lookedUp).not.toHaveBeenCalled();
    await choose(user, "Valor", "Ana");
    expect(onChange).toHaveBeenCalledWith(["member-1"]);
    expect(readManual).not.toHaveBeenCalled();
  });

  it("muestra el motivo de Clientes y protege el ID seleccionado si no se puede leer el nombre", async () => {
    server.use(
      http.get(`${root}/catalog`, () => HttpResponse.json({ source: "Contacts" })),
      http.get(`${root}/sample-contacts`, () => HttpResponse.json({
        ...pagedOptions([]), restrictedReason: "Forms.Catalog.CustomersPermissionRequired",
      })),
    );
    const { user } = mountPicker(["contact-privado"]);
    const trigger = await screen.findByRole("button", { name: pickerName("Valor") });
    await user.click(trigger);
    expect(await screen.findByText(/permiso.*Clientes/i)).toBeVisible();
    expect(screen.queryByText("contact-privado")).not.toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(await screen.findByRole("button", { name: /Valor Opción seleccionada/ })).toBeVisible();
  });

  it("recupera por id la etiqueta guardada aunque esté fuera de la primera página", async () => {
    const id = "00000000-0000-4000-8000-000000000101";
    const requested = vi.fn();
    server.use(
      http.get(`${root}/catalog`, () => HttpResponse.json({ source: "Members" })),
      http.get(`${root}/sample-members`, ({ request }) => {
        const params = new URL(request.url).searchParams;
        requested(params.getAll("ids"));
        return HttpResponse.json(pagedOptions([{ memberId: id, name: "Rocío", roles: [], companies: [] }]));
      }),
    );
    mountPicker([id]);
    expect(await screen.findByRole("button", { name: /Valor Rocío/ })).toBeVisible();
    expect(requested).toHaveBeenCalledExactlyOnceWith([id]);
  });
});
