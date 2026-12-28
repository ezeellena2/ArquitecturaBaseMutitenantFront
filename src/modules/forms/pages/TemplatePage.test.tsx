import { screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { server } from "@/test/mocks/server";
import { asPhone } from "@/test/utils/phone";
import type { FormLibraryDetail } from "../api/templates";
import { formsMember, mountForms } from "../test/support";

const path = "/org/formularios/biblioteca/visita";
const api = "/api/organization/forms/templates/visita";
const designer = formsMember(["forms.manage", "formcatalogs.manage"], ["forms"]);
const detail: FormLibraryDetail = {
  id: "visita", name: "Visita a cliente", description: "Registrá el resultado de la visita.", audience: "Employees",
  category: { id: "ventas", name: "Ventas" }, usedIn: null, suggestedPrefix: "VIS", submitLabel: "Enviar", versionNumber: 4,
  hasPdfDesign: false, titles: [],
  questions: [
    { type: "ShortText", fieldId: "dato", label: "Observaciones", required: true },
    { type: "Choice", fieldId: "motivo", label: "Motivo", required: false, catalogRef: "motivos" },
  ],
  catalogs: [{ catalogRef: "motivos", name: "Motivos de visita", source: "Manual", valueType: "Text", fields: [], items: [] }],
  rules: [{ event: "Received", conditions: [], actions: [{ kind: "NotifyRole", roleHint: "Supervisor", text: "Se recibió {dato}." }] }],
};
const serve = (template = detail) => server.use(http.get(api, () => HttpResponse.json(template)));

describe("Plantilla de la biblioteca (V4A-Plantilla)", () => {
  it.each([false, true])("reparte ficha, preguntas, reglas y vista de carga en pestañas (teléfono %s)", async (phone) => {
    const restore = phone ? asPhone() : undefined;
    try {
      serve();
      const { container, router, user } = mountForms(designer, path);
      expect(await screen.findByRole("heading", { level: 1, name: "Visita a cliente" })).toBeVisible();
      expect(within(container.querySelector<HTMLElement>("[data-slot=page-cover]")!).getByText("Versión 4")).toBeVisible();
      expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual(["Ficha", "Preguntas", "Reglas", "Vista de carga"]);
      expect(screen.getByText("Registrá el resultado de la visita.")).toBeVisible();
      expect(screen.getByText("VIS")).toBeVisible();
      expect(screen.getByText("Motivos de visita")).toBeVisible();
      expect(screen.queryByText("Observaciones")).not.toBeInTheDocument();
      expect(await axe(container)).toHaveNoViolations();

      await user.click(screen.getByRole("tab", { name: "Preguntas" }));
      expect(screen.getByText("Observaciones")).toBeVisible();
      expect(screen.getByText("Elegir de un catálogo")).toBeVisible();
      expect(router.state.location.search).toBe("?tab=questions");

      await user.click(screen.getByRole("tab", { name: "Reglas" }));
      expect(screen.getByText("Sugerido: Supervisor")).toBeVisible();
      expect(screen.getByText("Observaciones", { selector: "strong" })).toBeVisible();

      // La vista de carga también va en el teléfono.
      await user.click(screen.getByRole("tab", { name: "Vista de carga" }));
      expect(within(container.querySelector<HTMLElement>("[data-slot=form-preview-phone]")!).getByText("Observaciones")).toBeVisible();
    } finally { restore?.(); }
  });

  it("en una pantalla mediana, sin encabezado, los catálogos se ordenan con «Ordenar por»", async () => {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query === "(max-width: 1279px)", media: query, onchange: null,
      addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false }));
    try {
      serve({ ...detail, catalogs: [...detail.catalogs, { ...detail.catalogs[0], catalogRef: "clientes", name: "Clientes" }] });
      const { container, user } = mountForms(designer, path);
      const names = () => screen.getAllByText(/^(Clientes|Motivos de visita)$/).map((name) => name.textContent);
      await screen.findByText("Clientes");
      expect(names()).toEqual(["Clientes", "Motivos de visita"]);
      await user.click(screen.getByRole("button", { name: "Ordenar por: Catálogo, de la A a la Z" }));
      await user.click(within(await screen.findByRole("dialog", { name: "Ordenar por" })).getByRole("button", { name: /^Orden\b/ }));
      await user.click(await screen.findByRole("option", { name: "De la Z a la A" }));
      expect(names()).toEqual(["Motivos de visita", "Clientes"]);
      expect(await axe(container)).toHaveNoViolations();
    } finally { vi.unstubAllGlobals(); }
  });

  it("ordena los catálogos manuales por cantidad de opciones", async () => {
    const base = detail.catalogs[0];
    const options = (length: number) => Array.from({ length }, (_, index) => ({ code: String(index + 1), text: `Opción ${index + 1}` }));
    serve({ ...detail, catalogs: [
      { ...base, catalogRef: "zonas", name: "Zonas", items: options(2) },
      { ...base, catalogRef: "clientes", name: "Clientes", items: options(1) },
      { ...base, items: options(10) },
    ] });
    const { user } = mountForms(designer, path);
    const sort = await screen.findByRole("button", { name: /Opciones/ });
    const names = () => screen.getAllByText(/^(Clientes|Motivos de visita|Zonas)$/).map((node) => node.textContent);
    await user.click(sort);
    expect(names()).toEqual(["Motivos de visita", "Zonas", "Clientes"]);
    await user.click(sort);
    expect(names()).toEqual(["Clientes", "Zonas", "Motivos de visita"]);
  });

  it("abre en la pestaña de la dirección y en la ficha si no existe", async () => {
    serve();
    const rules = mountForms(designer, `${path}?tab=rules`);
    expect(await screen.findByRole("tab", { name: "Reglas" })).toHaveAttribute("aria-selected", "true");
    expect(await axe(rules.container)).toHaveNoViolations();
    rules.unmount();
    mountForms(designer, `${path}?tab=otra`);
    expect(await screen.findByRole("tab", { name: "Ficha" })).toHaveAttribute("aria-selected", "true");
  });

  it("ofrece usarla desde cualquier pestaña y, sin administrar catálogos, dice por qué no se puede", async () => {
    serve();
    const allowed = mountForms(designer, `${path}?tab=preview`);
    expect(await screen.findByRole("button", { name: "Usar esta plantilla" })).not.toHaveAttribute("aria-disabled", "true");
    expect(await axe(allowed.container)).toHaveNoViolations();
    allowed.unmount();
    mountForms(formsMember(["forms.manage"], ["forms"]), path);
    const use = await screen.findByRole("button", { name: "Usar esta plantilla" });
    expect(use).toHaveAttribute("aria-disabled", "true");
    expect(use).toHaveAccessibleDescription("Para usar esta plantilla necesitás administrar catálogos.");
  });

  it("si se retiró lo dice y ofrece volver; si no se pudo leer, permite reintentar", async () => {
    server.use(http.get(api, () => HttpResponse.json({ code: "Forms.Template.NotFound" }, { status: 404 })));
    const { container, unmount } = mountForms(designer, path);
    expect(await screen.findByText("Esta plantilla ya no está en la biblioteca.")).toBeVisible();
    expect(screen.getAllByRole("link", { name: "Volver a la biblioteca" })[0]).toHaveAttribute("href", "/org/formularios/biblioteca");
    expect(await axe(container)).toHaveNoViolations();
    unmount();

    server.use(http.get(api, () => HttpResponse.json({}, { status: 500 })));
    const { user } = mountForms(designer, path);
    const retry = await screen.findByRole("button", { name: "Reintentar" });
    serve();
    await user.click(retry);
    expect(await screen.findByRole("heading", { level: 1, name: "Visita a cliente" })).toBeVisible();
  });
});
