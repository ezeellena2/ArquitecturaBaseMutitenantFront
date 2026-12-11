import { screen, waitFor } from "@testing-library/react";
import { beforeAll, describe, expect, it } from "vitest";
import i18n, { configureI18n } from "@/shared/i18n";
import { useFormat } from "@/shared/format/useFormat";
import { renderWithProviders } from "@/test/utils/renderWithProviders";
import type { FormRecordColumnResponse, FormRecordRowResponse } from "../api/types";
import {
  columnHeaderLabel,
  formatCompaniesCell,
  formatChannel,
  formatCustomerCell,
  formatRecordCell,
  formatRespondentCell,
} from "./values";

beforeAll(async () => {
  await configureI18n([
    { code: "es-AR", languageCode: "es", fallbackCulture: null, isEnabled: true, isDefault: true },
    { code: "en-US", languageCode: "en", fallbackCulture: "es-AR", isEnabled: true, isDefault: false },
  ]);
  await import("../registration");
});

const fieldAbsent = "00000000-0000-4000-8000-000000000001";
const fieldEmpty = "00000000-0000-4000-8000-000000000002";
const fieldZero = "00000000-0000-4000-8000-000000000003";
const fieldFalse = "00000000-0000-4000-8000-000000000004";
const fieldMulti = "00000000-0000-4000-8000-000000000005";

const baseRow: FormRecordRowResponse = {
  id: "00000000-0000-4000-8000-000000000900",
  displayNumber: "VIS-000001",
  versionNumber: 2,
  submittedAtUtc: "2026-10-15T19:20:00Z",
  channel: "whatsapp",
  respondent: { kind: "Member", id: "00000000-0000-4000-8000-000000000800", name: "Paula Méndez" },
  companies: [{ id: "00000000-0000-4000-8000-000000000700", name: "Delta S.A." }],
  values: {
    [fieldEmpty]: null,
    [fieldZero]: { kind: "number", number: "0" },
    [fieldFalse]: { kind: "bool", bool: false },
    [fieldMulti]: {
      kind: "choices",
      choices: [
        {
          id: "00000000-0000-4000-8000-000000000601",
          label: "Puerta",
          code: "P1",
          detail: null,
          value: null,
          catalogName: "Fallas",
          fields: [
            { key: "cuit", name: "CUIT", type: "Text", value: "30-70988123-4", text: null },
            { key: "plazo", name: "Plazo", type: "WholeNumber", value: "30", text: null },
          ],
        },
        {
          id: "00000000-0000-4000-8000-000000000602",
          label: "Frío",
          code: "F2",
          detail: null,
          value: null,
          catalogName: "Fallas",
          fields: [
            { key: "cuit", name: "CUIT", type: "Text", value: "33-71011223-9", text: null },
          ],
        },
      ],
    },
  },
};

function CellHarness({ column, row = baseRow }: { column: FormRecordColumnResponse; row?: FormRecordRowResponse }) {
  const format = useFormat();
  return <div data-testid="cell">{formatRecordCell(row, column, format, i18n.t)}</div>;
}

describe("values (E15 · F3)", () => {
  it("enlaza el punto de la planilla al mapa solo mediante un enlace explícito", async () => {
    const row: FormRecordRowResponse = { ...baseRow, values: {
      [fieldZero]: { kind: "location", latitude: -34.603722, longitude: -58.381592 },
    } };
    renderWithProviders(<CellHarness row={row} column={{
      key: `field:${fieldZero}`, fieldId: fieldZero, label: "Ubicación", type: "Location", retired: false, sortable: false,
    }} />);
    const link = await screen.findByRole("link", { name: "-34.603722, -58.381592" });
    expect(link).toHaveAttribute("href", "https://www.google.com/maps/search/?api=1&query=-34.603722%2C%20-58.381592");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("distingue lo oculto de lo vacío y resume los ítems sin mostrar su contenido", async () => {
    const row: FormRecordRowResponse = { ...baseRow, values: {
      [fieldEmpty]: { kind: "hidden" },
      [fieldMulti]: { kind: "rows", count: 2, rows: [
        { position: 0, values: { [fieldZero]: { kind: "text", text: "Ignorado en planilla" } } },
        { position: 1, values: { [fieldZero]: null } },
      ] },
    } };
    const { rerender } = renderWithProviders(<CellHarness row={row} column={{
      key: "hidden", fieldId: fieldEmpty, label: "Observaciones", retired: false, sortable: true, type: "LongText",
    }} />);
    expect(await screen.findByText("No se mostró")).toBeVisible();
    rerender(<CellHarness row={row} column={{
      key: "rows", fieldId: fieldMulti, label: "Productos", retired: false, sortable: false, type: "Rows",
    }} />);
    expect(await screen.findByText("2 ítems")).toBeVisible();
    expect(screen.queryByText("Ignorado en planilla")).not.toBeInTheDocument();
  });

  it("distingue pregunta ausente («—»), vacía («Sin respuesta»), 0 y false", async () => {
    const absentCol: FormRecordColumnResponse = {
      key: `field:${fieldAbsent}`, fieldId: fieldAbsent, label: "Retirada", type: "ShortText", retired: true, sortable: true, decimals: null, catalogField: null,
    };
    const emptyCol: FormRecordColumnResponse = {
      key: `field:${fieldEmpty}`, fieldId: fieldEmpty, label: "Observaciones", type: "LongText", retired: false, sortable: true, decimals: null, catalogField: null,
    };
    const zeroCol: FormRecordColumnResponse = {
      key: `field:${fieldZero}`, fieldId: fieldZero, label: "Monto", type: "Number", retired: false, sortable: true, decimals: 2, catalogField: null,
    };
    const falseCol: FormRecordColumnResponse = {
      key: `field:${fieldFalse}`, fieldId: fieldFalse, label: "¿Concretó?", type: "YesNo", retired: false, sortable: true, decimals: null, catalogField: null,
    };

    const first = renderWithProviders(<CellHarness column={absentCol} />);
    expect(await screen.findByRole("img", { name: "Sin dato" })).toHaveTextContent("—");
    first.unmount();

    const second = renderWithProviders(<CellHarness column={emptyCol} />);
    expect(await screen.findByText("Sin respuesta")).toBeVisible();
    second.unmount();

    const third = renderWithProviders(<CellHarness column={zeroCol} />);
    expect(await screen.findByText("0,00")).toBeVisible();
    third.unmount();

    const fourth = renderWithProviders(<CellHarness column={falseCol} />);
    expect(await screen.findByText("No")).toBeVisible();
    fourth.unmount();
  });

  it("muestra «elegir varias» en su orden con coma y las subcolumnas «pregunta · campo» selladas", async () => {
    const multiCol: FormRecordColumnResponse = {
      key: `field:${fieldMulti}`, fieldId: fieldMulti, label: "Fallas", type: "MultiChoice", retired: false, sortable: false, decimals: null, catalogField: null,
    };
    const subCuitCol: FormRecordColumnResponse = {
      key: `field:${fieldMulti}:cuit`, fieldId: fieldMulti, label: "Proveedor", type: "MultiChoice", retired: false, sortable: false, decimals: null,
      catalogField: { id: "00000000-0000-4000-8000-000000000501", key: "cuit", name: "CUIT" },
    };
    const subMissingCol: FormRecordColumnResponse = {
      key: `field:${fieldMulti}:rubro`, fieldId: fieldMulti, label: "Proveedor · Rubro", type: "MultiChoice", retired: false, sortable: false, decimals: null,
      catalogField: { id: "00000000-0000-4000-8000-000000000502", key: "rubro", name: "Rubro" },
    };

    expect(columnHeaderLabel(subCuitCol)).toBe("Proveedor · CUIT");
    expect(columnHeaderLabel(subMissingCol)).toBe("Proveedor · Rubro");

    const one = renderWithProviders(<CellHarness column={multiCol} />);
    expect(await screen.findByText("Puerta, Frío")).toBeVisible();
    one.unmount();

    const two = renderWithProviders(<CellHarness column={subCuitCol} />);
    expect(await screen.findByText("30-70988123-4, 33-71011223-9")).toBeVisible();
    two.unmount();

    const three = renderWithProviders(<CellHarness column={subMissingCol} />);
    expect(await screen.findByRole("img", { name: "Sin dato" })).toHaveTextContent("—");
    three.unmount();

    // La subcolumna dice lo mismo que su pregunta: «Sin respuesta» si quedó vacía y «—» si no existía en esa versión.
    const unansweredSub = renderWithProviders(<CellHarness column={{ ...subCuitCol, key: `field:${fieldEmpty}:cuit`, fieldId: fieldEmpty }} />);
    expect(await screen.findByText("Sin respuesta")).toBeVisible();
    unansweredSub.unmount();

    const absentSub = renderWithProviders(<CellHarness column={{ ...subCuitCol, key: `field:${fieldAbsent}:cuit`, fieldId: fieldAbsent }} />);
    expect(await screen.findByRole("img", { name: "Sin dato" })).toHaveTextContent("—");
    absentSub.unmount();
  });

  it("formatea Cargó, Es cliente y Empresas según las reglas 206 y 263", async () => {
    function FixedHarness() {
      return (
        <div>
          <span data-testid="member-anon">{formatRespondentCell({ kind: "Member", id: null, name: null }, i18n.t)}</span>
          <span data-testid="contact-anon">{formatRespondentCell({ kind: "Contact", id: null, name: null }, i18n.t)}</span>
          <span data-testid="customer-yes">{formatCustomerCell("Contact")}</span>
          <span data-testid="customer-no">{formatCustomerCell("Member")}</span>
          <span data-testid="companies-empty">{formatCompaniesCell([])}</span>
        </div>
      );
    }

    renderWithProviders(<FixedHarness />);
    expect(await screen.findByText("Persona sin información")).toBeVisible();
    expect(screen.getByText("Cliente")).toBeVisible();
    await waitFor(() => expect(screen.getByTestId("customer-yes")).toHaveTextContent("Sí"));
    expect(screen.getByTestId("customer-no")).toHaveTextContent("—");
    expect(screen.getByTestId("companies-empty")).toHaveTextContent("—");
  });

  it("nombra el canal como lo guarda el back («whatsapp», contrato de la E14) y deja tal cual uno que no conoce", () => {
    // La verificación de la E15 mostró «por whatsapp» y «whatsapp» en «Canal»: se comparaba con «WhatsApp».
    expect(formatChannel("whatsapp", i18n.t)).toBe("WhatsApp");
    expect(formatChannel("email", i18n.t)).toBe("email");
  });
});
