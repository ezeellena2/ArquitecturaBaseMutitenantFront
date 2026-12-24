import { screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it } from "vitest";
import { renderWithProviders } from "@/test/utils/renderWithProviders";
import type { FormRecordColumnResponse, FormRecordRowResponse } from "../../api/types";
import { RecordPhoneRow } from "./RecordPhoneRow";

const column = (fieldId: string, label: string, type: FormRecordColumnResponse["type"]): FormRecordColumnResponse =>
  ({ key: `field:${fieldId}`, fieldId, label, type, retired: false, sortable: true, decimals: 0 });
const choice = (label: string) => ({ kind: "choices" as const, choices: [{ id: label, label, fields: [] }] });
const questions = [column("sold", "¿Compró?", "YesNo"), column("customer", "Cliente", "Choice"), column("reason", "Motivo", "ShortText"), column("total", "Total", "Calculation"),
  column("tax", "Impuesto", "Calculation")];
const base: FormRecordRowResponse = {
  id: "r-1", displayNumber: "PED-000184", versionNumber: 4, submittedAtUtc: "2026-12-17T13:40:00Z", channel: "whatsapp",
  respondent: { kind: "Member", name: "Tomás Silva" }, companies: [{ id: "c-1", name: "Delta S.A." }], state: "PendingApproval",
  values: { sold: { kind: "bool", bool: true }, reason: { kind: "text", text: "Reposición" }, customer: choice("Corralón El Puente"), total: { kind: "number", number: "12" },
    tax: { kind: "number", number: "3" } },
};

/** Comprueba el renglón entero, ya con los formatos cargados: los números esperan a que lleguen. */
async function expectRow(row: Partial<FormRecordRowResponse>, text: string, scope?: "own") {
  const { unmount } = renderWithProviders(<MemoryRouter><ul>
    <RecordPhoneRow row={{ ...base, ...row }} formId="f-1" scope={scope} currentSearch="?sort=number" questions={questions} />
  </ul></MemoryRouter>);
  await waitFor(() => expect(screen.getByRole("listitem").textContent.replace(/\s+/gu, " ")).toBe(text));
  expect(screen.getByRole("link", { name: "PED-000184" })).toHaveAttribute("href", "/org/formularios/f-1/respuestas/r-1/completa?sort=number");
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
  unmount();
}

it("muestra número y estado, y abajo la primera pregunta que la nombra y el primer cálculo", async () => {
  await expectRow({}, "PED-000184Por aprobarCliente Corralón El PuenteTotal 12");
});

it("si la respondió un cliente dice su nombre, y sin nombre no repite «Cliente»", async () => {
  const values = { total: { kind: "number" as const, number: "0" } };
  await expectRow({ respondent: { kind: "Contact", name: "Marta Gil" }, values }, "PED-000184Por aprobarCliente Marta GilTotal 0");
  await expectRow({ respondent: { kind: "Contact", name: null }, values: {} }, "PED-000184Por aprobarCliente");
});

it("sin cliente ni importe no deja un guion, y conserva «Por resolver»", async () => {
  await expectRow({ values: { reason: { kind: "text", text: "Reposición" }, total: null }, state: null }, "PED-000184Recibida");
  await expectRow({ values: { total: { kind: "hidden" } }, hasUnresolvedActions: true }, "PED-000184Por resolverPor aprobar");
});

it("en Mis respuestas van solo el número y el estado", async () => {
  await expectRow({ state: "Approved" }, "PED-000184Aprobada", "own");
});
