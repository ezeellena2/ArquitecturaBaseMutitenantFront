import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { moduleComposition } from "@/app/moduleComposition";
import { AppProviders } from "@/app/providers";
import { createQueryClient } from "@/shared/api/queryClient";
import { FormField } from "@/shared/ui/FormField";
import { server } from "@/test/mocks/server";
import type { FormCatalogRow } from "../../api/types";
import { CatalogCombo } from "./CatalogCombo";

const rows: FormCatalogRow[] = [
  {
    id: "cat-manual",
    name: "Motivos de visita",
    source: "Manual",
    valueType: "Text",
    optionsCount: 3,
    isActive: true,
    usable: true,
  },
  {
    id: "cat-members",
    name: "Supervisores",
    source: "Members",
    valueType: "Text",
    optionsCount: null,
    isActive: true,
    usable: true,
  },
  {
    id: "cat-contacts",
    name: "Clientes mayoristas",
    source: "Contacts",
    valueType: "Text",
    optionsCount: 46,
    isActive: true,
    usable: true,
  },
  {
    id: "cat-unusable",
    name: "Responsables de obra",
    source: "Members",
    valueType: "Text",
    optionsCount: null,
    isActive: true,
    usable: false,
    unusableReason: "RoleMissing",
  },
  {
    id: "cat-inactive",
    name: "Zonas viejas",
    source: "Manual",
    valueType: "Text",
    optionsCount: 5,
    isActive: false,
    usable: false,
  },
];

describe("CatalogCombo (E14 · F4)", () => {
  it("pide status=All con los tres orígenes y muestra apagados con su motivo los dados de baja y los que no se pueden usar", async () => {
    const requestedUrls: URL[] = [];
    server.use(
      http.get("/api/organization/forms/catalogs", ({ request }) => {
        requestedUrls.push(new URL(request.url));
        return HttpResponse.json({
          items: rows,
          page: 1,
          pageSize: 10,
          totalCount: rows.length,
          totalPages: 1,
          hasPrevious: false,
          hasNext: false,
        });
      }),
    );

    const user = userEvent.setup();
    const client = createQueryClient({ queries: { retry: false } });
    const chosen: Array<{ id: string; name: string }> = [];

    render(
      <AppProviders client={client} modules={moduleComposition}>
        <FormField label="Catálogo">
          <CatalogCombo
            value={null}
            valueName={null}
            source={null}
            status="All"
            queryParams={{ sort: "name" }}
            onChange={(cat) => chosen.push({ id: cat.id, name: cat.name })}
          />
        </FormField>
      </AppProviders>,
    );

    const trigger = await screen.findByRole("button", { name: /^Catálogo/ });
    await user.click(trigger);

    expect(requestedUrls.length).toBeGreaterThan(0);
    expect(requestedUrls[0]!.searchParams.get("status")).toBe("All");
    expect(requestedUrls[0]!.searchParams.get("source")).toBeNull();
    expect(requestedUrls[0]!.searchParams.get("sort")).toBe("name");

    expect(await screen.findByRole("option", { name: /Motivos de visita/ })).not.toHaveAttribute("aria-disabled", "true");
    expect(screen.getByRole("option", { name: /Supervisores/ })).not.toHaveAttribute("aria-disabled", "true");
    expect(screen.getByRole("option", { name: /Clientes mayoristas/ })).not.toHaveAttribute("aria-disabled", "true");

    const unusableOpt = screen.getByRole("option", { name: /Responsables de obra/ });
    expect(unusableOpt).toHaveAttribute("aria-disabled", "true");
    expect(unusableOpt).toHaveAccessibleDescription(/Un rol de los filtros ya no existe\./);

    const inactiveOpt = screen.getByRole("option", { name: /Zonas viejas/ });
    expect(inactiveOpt).toHaveAttribute("aria-disabled", "true");
    expect(inactiveOpt).toHaveAccessibleDescription("De baja");

    await user.click(unusableOpt);
    expect(chosen).toEqual([]);

    await user.click(screen.getByRole("option", { name: /Supervisores/ }));
    expect(chosen).toEqual([{ id: "cat-members", name: "Supervisores" }]);
  });

  it("queda apagado con su motivo y no consulta el listado cuando falta permiso", async () => {
    let called = false;
    server.use(
      http.get("/api/organization/forms/catalogs", () => {
        called = true;
        return HttpResponse.json({ items: [], page: 1, pageSize: 10, totalCount: 0, totalPages: 1, hasPrevious: false, hasNext: false });
      }),
    );

    const user = userEvent.setup();
    const client = createQueryClient({ queries: { retry: false } });
    render(
      <AppProviders client={client} modules={moduleComposition}>
        <FormField label="Catálogo">
          <CatalogCombo
            value="cat-manual"
            valueName="Motivos de visita"
            source={null}
            status="All"
            disabled
            disabledReason="Necesitás el permiso «Ver catálogos»."
            onChange={() => {}}
          />
        </FormField>
      </AppProviders>,
    );

    const trigger = await screen.findByRole("button", { name: /Catálogo/ });
    expect(trigger).toHaveAttribute("aria-disabled", "true");
    await user.click(trigger);
    expect(called).toBe(false);
  });
});
