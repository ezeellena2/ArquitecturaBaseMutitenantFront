import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { server } from "@/test/mocks/server";
import { emulatedScreen } from "@/test/utils/printMedia";
import { rereadAll } from "@/test/utils/rereadAll";
import type { FormPdfDesign, FormPdfDesignUpdateRequest, FormRulesResponse } from "../api/types";
import { formPdfDesignQueryKey, formRulesQueryKey } from "../api/workflow";
import { formsMember, mountForms } from "../test/support";

vi.mock("@/shared/lib/pdfRendering", () => ({
  loadPdf: () => ({ promise: Promise.reject(new Error("PDF inválido")), destroy: () => Promise.resolve() }),
}));

const root = "/api/organization/forms/f-visita";
const block = "10000000-0000-4000-8000-000000000001";
const design: FormPdfDesign = { name: "Comprobante", style: "Classic", includeOrganizationHeader: true,
  sections: [{ title: "La visita", fieldIds: [] }], includePhotos: false, includeApprover: true, signatures: [] };

// La pantalla se carga al entrar: acá, antes, para que la primera prueba entre en su tiempo.
beforeAll(() => import("./PdfDesignPage"));
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

function open(save: () => Response = () => HttpResponse.json({ revision: 4 })) {
  const previews: FormPdfDesign[] = [];
  const writes: FormPdfDesignUpdateRequest[] = [];
  server.use(
    http.get(`${root}/pdf-design`, () => HttpResponse.json({ design, revision: 3, organization: { name: "Grupo Delta" } })),
    http.get(`${root}/rules`, () => HttpResponse.json({ name: "Visita a cliente", revision: 1, hasPublishedVersion: true, rules: [], questions: [],
      selectedOptions: { roles: [], members: [], templates: [], questionOptions: [] } } satisfies FormRulesResponse)),
    http.post(`${root}/pdf-design/preview`, async ({ request }) => {
      previews.push((await request.json() as { design: FormPdfDesign }).design);
      return new HttpResponse("%PDF-1.4", { headers: { "Content-Type": "application/pdf" } });
    }),
    http.put(`${root}/pdf-design`, async ({ request }) => {
      writes.push(await request.json() as FormPdfDesignUpdateRequest);
      return save();
    }),
  );
  return { ...mountForms(formsMember(["formrules.manage"], ["forms"]), "/org/formularios/f-visita/pdf"), previews, writes };
}

describe("en el teléfono", () => {
  it("alterna Editar y Vista previa sin perder lo escrito, y guarda desde cualquiera de las dos", async () => {
    emulatedScreen(390);
    const { container, user, previews, writes } = open();
    const name = await screen.findByRole("textbox", { name: /Nombre del PDF/ });
    expect(screen.queryByRole("region", { name: "Vista previa" })).not.toBeInTheDocument();
    await user.click(name);
    await user.paste(" de visita");

    await user.click(screen.getByRole("button", { name: "Vista previa" }));
    const preview = screen.getByRole("region", { name: "Vista previa" });
    expect(await within(preview).findByRole("button", { name: "Bajar PDF" })).toBeVisible();
    expect(name).not.toBeVisible();
    expect(await axe(container)).toHaveNoViolations();

    const edit = screen.getByRole("button", { name: "Editar" });
    expect(edit).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("textbox", { name: /Nombre del PDF/ })).toBe(name);
    expect(name).toBeVisible();
    expect(name).toHaveValue("Comprobante de visita");

    // Sin cambios nuevos vuelve al mismo ejemplo, sin pedirlo otra vez.
    await user.click(screen.getByRole("button", { name: "Vista previa" }));
    await user.click(screen.getByRole("button", { name: "Guardar diseño" }));
    await waitFor(() => expect(writes).toEqual([{ revision: 3, design: { ...design, name: "Comprobante de visita" } }]));
    expect(previews).toHaveLength(1);
  });

  it("con el nombre vacío no pasa a la vista previa: muestra el error y lleva el foco al campo", async () => {
    emulatedScreen(390);
    const { user, previews } = open();
    const name = await screen.findByRole("textbox", { name: /Nombre del PDF/ });
    await user.clear(name);
    await user.click(screen.getByRole("button", { name: "Vista previa" }));
    expect(screen.getByText("Escribí el nombre del PDF.")).toBeVisible();
    expect(name).toHaveFocus();
    expect(previews).toEqual([]);
  });

  it("si guardar falla estando en la vista previa vuelve a mostrar el campo con su error y el foco", async () => {
    const viewport = emulatedScreen(390);
    const { user, writes } = open();
    await screen.findByRole("textbox", { name: /Nombre del PDF/ });
    await user.click(screen.getByRole("button", { name: "Vista previa" }));
    expect(await screen.findByRole("button", { name: "Bajar PDF" })).toBeVisible();
    // Al girar el equipo entran los dos a la vista: se puede vaciar el nombre con la vista previa abierta.
    viewport.resize(1024);
    await user.clear(screen.getByRole("textbox", { name: /Nombre del PDF/ }));
    viewport.resize(390);
    expect(screen.queryByRole("textbox", { name: /Nombre del PDF/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Guardar diseño" }));
    expect(screen.getByText("Escribí el nombre del PDF.")).toBeVisible();
    expect(screen.getByRole("textbox", { name: /Nombre del PDF/ })).toHaveFocus();
    expect(writes).toEqual([]);
  });

  it("si el servidor rechaza el diseño vuelve a Editar con el aviso y lo escrito", async () => {
    emulatedScreen(390);
    const { user } = open(() => HttpResponse.json({ status: 400, code: "Forms.PdfDesign.Invalid", detail: "Revisá esta parte del diseño.",
      errors: { design: ["Revisá esta parte del diseño."] } }, { status: 400, headers: { "Content-Type": "application/problem+json" } }));
    const name = await screen.findByRole("textbox", { name: /Nombre del PDF/ });
    await user.click(name);
    await user.paste(" 2");
    await user.click(screen.getByRole("button", { name: "Vista previa" }));
    await user.click(screen.getByRole("button", { name: "Guardar diseño" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Revisá esta parte del diseño.");
    expect(name).toBeVisible();
    expect(name).toHaveValue("Comprobante 2");
  });

  it("descarta los cambios desde el ⋮ y explica por qué no se puede sin cambios", async () => {
    emulatedScreen(390);
    const { user } = open();
    const name = await screen.findByRole("textbox", { name: /Nombre del PDF/ });
    await user.click(screen.getByRole("button", { name: "Acciones de Visita a cliente" }));
    expect(await screen.findByRole("menuitem", { name: "Descartar" })).toHaveAccessibleDescription("No hay cambios para descartar.");
    // El primer Escape cierra el motivo; el segundo, el menú.
    await user.keyboard("{Escape}{Escape}");
    await waitFor(() => expect(screen.queryByRole("menuitem")).not.toBeInTheDocument());
    await waitFor(() => expect(document.body).not.toHaveStyle({ pointerEvents: "none" }));
    await user.click(name);
    await user.paste(" 2");
    await user.click(screen.getByRole("button", { name: "Acciones de Visita a cliente" }));
    await user.click(await screen.findByRole("menuitem", { name: "Descartar" }));
    await waitFor(() => expect(name).toHaveValue("Comprobante"));
  });
});

// errores.md: la pantalla de error es para cuando no hay nada que mostrar. Al volver a la pestaña se relee, y se llevaba lo editado.
it("si falla una relectura, el diseño que se estaba editando sigue a la vista con lo escrito", async () => {
  const { client, user } = open();
  await user.type(await screen.findByRole("textbox", { name: /Nombre del PDF/ }), " de visita");
  const failed = () => new HttpResponse(null, { status: 503 });
  server.use(http.get(`${root}/pdf-design`, failed), http.get(`${root}/rules`, failed));
  await rereadAll(client);
  for (const key of [formPdfDesignQueryKey("f-visita"), formRulesQueryKey("f-visita")]) expect(client.getQueryState(key)?.status).toBe("error");
  expect(screen.getByRole("textbox", { name: /Nombre del PDF/ })).toHaveValue("Comprobante de visita");
});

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
