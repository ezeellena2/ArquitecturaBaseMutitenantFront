import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { server } from "@/test/mocks/server";
import type { FormPdfDesign, FormPdfDesignUpdateRequest, FormRulesResponse } from "../api/types";
import { formsMember, mountForms } from "../test/support";

vi.mock("@/shared/lib/pdfRendering", () => ({
  loadPdf: () => ({ promise: Promise.reject(new Error("PDF inválido")), destroy: () => Promise.resolve() }),
}));

const root = "/api/organization/forms/f-visita";
const block = "10000000-0000-4000-8000-000000000001";
const design: FormPdfDesign = { name: "Comprobante", style: "Classic", includeOrganizationHeader: true,
  sections: [{ title: "La visita", fieldIds: [] }], includePhotos: false, includeApprover: true, signatures: [] };

afterEach(() => vi.restoreAllMocks());

it("arma el PDF de ejemplo sin guardar y elige un bloque entero en la pieza", async () => {
  const previews: FormPdfDesign[] = [];
  const writes: FormPdfDesignUpdateRequest[] = [];
  const objectUrl = vi.spyOn(URL, "createObjectURL");
  server.use(
    http.get(`${root}/pdf-design`, () => HttpResponse.json({ design, revision: 3, organization: { name: "Grupo Delta" } })),
    http.get(`${root}/rules`, () => HttpResponse.json({ name: "Visita a cliente", revision: 1, hasPublishedVersion: true, rules: [],
      questions: [{ fieldId: block, type: "Rows", label: "Productos" }, { fieldId: "quantity", type: "Number", label: "Cantidad", rowsOf: block }],
      selectedOptions: { roles: [], members: [], templates: [], questionOptions: [] },
    } satisfies FormRulesResponse)),
    http.post(`${root}/pdf-design/preview`, async ({ request }) => {
      previews.push((await request.json() as { design: FormPdfDesign }).design);
      return new HttpResponse("%PDF-1.4", { headers: { "Content-Type": "application/pdf" } });
    }),
    http.put(`${root}/pdf-design`, async ({ request }) => {
      writes.push(await request.json() as FormPdfDesignUpdateRequest);
      return HttpResponse.json({ revision: 4 });
    }),
  );
  const { container, user } = mountForms(formsMember(["formrules.manage"], ["forms"]), "/org/formularios/f-visita/pdf");
  await user.click(await screen.findByRole("button", { name: /Estilo/u }));
  await user.click(screen.getByRole("option", { name: "Moderno" }));
  await user.click(screen.getByRole("button", { name: /Preguntas/u }));
  expect(screen.queryByRole("option", { name: "Cantidad" })).not.toBeInTheDocument();
  await user.click(screen.getByRole("option", { name: "Productos" }));
  await user.keyboard("{Escape}");
  await user.click(screen.getByRole("button", { name: "Vista previa" }));
  const preview = await screen.findByRole("region", { name: "Vista previa" });
  const viewer = await within(preview).findByRole("region", { name: "Vista previa del PDF" });
  expect(await within(viewer).findByText("Si el PDF no se abre acá, podés bajarlo.")).toBeVisible();
  expect(within(preview).getByRole("button", { name: "Bajar PDF" })).toBeEnabled();
  expect(objectUrl).not.toHaveBeenCalled();
  expect(previews).toEqual([{ ...design, style: "Modern", sections: [{ title: "La visita", fieldIds: [block] }] }]);
  expect(writes).toEqual([]);
  expect(await axe(container)).toHaveNoViolations();
  await user.click(screen.getByRole("button", { name: "Guardar diseño" }));
  await waitFor(() => expect(writes).toEqual([{ revision: 3, design: previews[0] }]));
});
