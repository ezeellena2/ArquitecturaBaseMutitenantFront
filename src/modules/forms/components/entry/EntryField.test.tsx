import { useState } from "react";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { server } from "@/test/mocks/server";
import { renderWithProviders } from "@/test/utils/renderWithProviders";
import type { FormEntryQuestion } from "../../api/types";
import type { EntryValues } from "../../lib/recordForm";
import { RecordForm } from "../records/RecordForm";

const path = "/api/organization/forms/order/entry/questions/:fieldId/options";
const zone: FormEntryQuestion = {
  fieldId: "zone", label: "Zona", type: "Choice", required: true,
  choices: [{ choiceId: "norte", label: "Norte" }, { choiceId: "sur", label: "Sur" }],
};
const supplier: FormEntryQuestion = {
  fieldId: "supplier", label: "Proveedor", type: "Choice", required: true, catalogId: "suppliers", dependsOnFieldId: "zone",
};

function Editor({ questions, onValues }: {
  questions: FormEntryQuestion[];
  onValues?: (value: EntryValues) => void;
}) {
  const [values, setValues] = useState<EntryValues>({});
  return <RecordForm mode="entry" formId="order" entry={{ versionId: "v1", questions, titles: [] }}
    values={values} onChange={(next) => { setValues(next); onValues?.(next); }} />;
}

describe("controles de carga de E20", () => {
  it("carga y normaliza una pregunta Correo en una columna", async () => {
    const user = userEvent.setup();
    const changes: EntryValues[] = [];
    renderWithProviders(<Editor questions={[{ fieldId: "email", type: "Email", label: "Correo de contacto", required: true }]}
      onValues={(next) => changes.push(next)} />);
    const field = screen.getByRole("textbox", { name: "Correo de contacto" });
    expect(field).toHaveAttribute("type", "email");
    await user.type(field, "Ventas@EJEMPLO.COM");
    expect(changes.at(-1)?.email).toBe("ventas@ejemplo.com");
  });

  it("consulta por página y busca en el servidor al abrir, con el origen elegido, y limpia al cambiarlo", async () => {
    const requests: URLSearchParams[] = [];
    server.use(http.get(path, ({ request }) => {
      const params = new URL(request.url).searchParams;
      requests.push(params);
      const page = Number(params.get("page"));
      const text = params.get("search") ? "Proveedor buscado" : `Proveedor ${page}`;
      return HttpResponse.json({ items: [{ id: `option-${page}`, text }], page, pageSize: 50,
        totalCount: 51, totalPages: 2, hasPrevious: page > 1, hasNext: page === 1 });
    }));
    const user = userEvent.setup();
    renderWithProviders(<Editor questions={[zone, supplier]} />);

    const blocked = screen.getByRole("button", { name: /Proveedor/ });
    expect(blocked).toHaveAttribute("aria-disabled", "true");
    expect(blocked).toHaveTextContent("Elegí primero «Zona»");
    await user.click(screen.getByRole("button", { name: /^Zona/ }));
    await user.click(screen.getByRole("option", { name: "Norte" }));
    expect(requests).toHaveLength(0);
    await user.click(screen.getByRole("button", { name: /Proveedor/ }));
    await screen.findByRole("option", { name: "Proveedor 1" });
    expect(Object.fromEntries(requests[0])).toMatchObject({ page: "1", pageSize: "50", dependsOn: "norte" });
    await user.click(screen.getByRole("button", { name: "Mostrar 50 más" }));
    await screen.findByRole("option", { name: "Proveedor 2" });
    expect(Object.fromEntries(requests[1])).toMatchObject({ page: "2", pageSize: "50", dependsOn: "norte" });
    await user.type(screen.getByRole("combobox", { name: "Buscar en Proveedor" }), "bus");
    await user.click(await screen.findByRole("option", { name: "Proveedor buscado" }));
    expect(requests.at(-1)?.get("search")).toBe("bus");
    await user.click(screen.getByRole("button", { name: /^Zona/ }));
    await user.click(screen.getByRole("option", { name: "Norte" }));
    expect(screen.getByRole("button", { name: /Proveedor buscado/ })).toBeVisible();
    await user.click(screen.getByRole("button", { name: /^Zona/ }));
    await user.click(screen.getByRole("option", { name: "Sur" }));
    expect(screen.getByText("Cambió «Zona»: volvé a elegir.")).toBeVisible();
    expect(screen.queryByRole("button", { name: /Proveedor buscado/ })).not.toBeInTheDocument();
  });

  it("arranca con la opción única elegida y deja la que no tiene el dato con una razón accesible", async () => {
    const { container } = renderWithProviders(<Editor questions={[
      { ...supplier, dependsOnFieldId: undefined, options: { total: 1, single: { id: "one", text: "Metalúrgica Sur" } } },
      { ...supplier, fieldId: "warehouse", label: "Depósito", dependsOnFieldId: undefined, options: { total: 0, missingData: "Sucursal" } },
    ]} />);
    expect(screen.getByRole("button", { name: /Proveedor.*Metalúrgica Sur/ })).toBeVisible();
    expect(screen.getByRole("button", { name: /Depósito/ })).toHaveAccessibleDescription("Te falta el dato «Sucursal».");
    expect(await axe(container)).toHaveNoViolations();
  });

  it("marca 1.500 como ambiguo y conserva 1,5 como decimal canónico", async () => {
    const user = userEvent.setup();
    const changes: EntryValues[] = [];
    renderWithProviders(<Editor questions={[{ fieldId: "amount", type: "Number", label: "Importe", required: true }]}
      onValues={(next) => changes.push(next)} />);
    const field = screen.getByRole("textbox", { name: "Importe" });
    await waitFor(() => expect(field).toBeEnabled());
    await user.type(field, "1.500");
    await user.tab();
    expect(screen.getByRole("alert")).toHaveTextContent(/sin separador de miles/i);
    expect(changes.at(-1)?.amount).toMatchObject({ canonical: null, problem: "numberAmbiguous" });
    await user.clear(field);
    await user.type(field, "1,5");
    expect(changes.at(-1)?.amount).toMatchObject({ canonical: "1.5" });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
