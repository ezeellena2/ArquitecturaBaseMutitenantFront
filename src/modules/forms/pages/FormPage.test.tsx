import { screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import i18n from "@/shared/i18n";
import { server } from "@/test/mocks/server";
import type { FormDetailResponse } from "../api/types";
import { createFormTabItems } from "../lib/formTabs";
import { formsMember, mountForms } from "../test/support";

const formDesigner = formsMember(["forms.read", "forms.manage", "forms.publish"]);
const formReader = formsMember(["forms.read"]);

const formDetail: FormDetailResponse = {
  id: "f-visita",
  name: "Visita a cliente",
  prefix: "VIS",
  prefixLocked: false,
  audience: "Employees",
  submitLabel: "Enviar",
  questions: [],
  titles: [],
  activeVersion: null,
  publication: null,
  canManage: true,
  canPublish: true,
  hasConnectedNumber: true,
  modifiedAtUtc: "2026-10-08T17:20:00Z",
  modifiedBy: "Lucía Fernández",
  version: 1,
};

beforeAll(async () => {
  await import("./FormPage");
});

beforeEach(() => {
  server.use(http.get("/api/organization/whatsapp/untaken", () => HttpResponse.json({ customers: 0, internal: null })));
});

describe("FormPage y createFormTabItems (E14 · F2)", () => {
  it("arma la pestaña «Diseño» desde formTabs y en /org/formularios/:id no dibuja barra de pestañas mientras haya una sola (193)", async () => {
    const items = createFormTabItems(i18n.t, { design: "editor" });
    expect(items.map((item) => item.value)).toEqual(["design"]);

    server.use(http.get("/api/organization/forms/f-visita", () => HttpResponse.json(formDetail)));
    const { container } = mountForms(formDesigner, "/org/formularios/f-visita");

    expect(await screen.findByRole("heading", { level: 1, name: "Visita a cliente" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Volver a Formularios" })).toHaveAttribute("href", "/org/formularios");
    expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
    expect(container.querySelector('[data-slot="page-group"]')).not.toBeNull();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("muestra 404 cuando el formulario no existe o es de otra organización, y pantalla de error con reintento ante un 500", async () => {
    server.use(
      http.get("/api/organization/forms/f-ajeno", () =>
        HttpResponse.json({ status: 404, code: "Forms.Definition.NotFound", title: "No encontrado", detail: "No encontramos este formulario." }, { status: 404 }),
      ),
    );
    const missing = mountForms(formDesigner, "/org/formularios/f-ajeno");
    expect(await screen.findByRole("heading", { level: 1, name: "No encontramos esta página" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Volver a Formularios" })).toHaveAttribute("href", "/org/formularios");
    missing.unmount();

    server.use(http.get("/api/organization/forms/f-visita", () => HttpResponse.json({ status: 500, title: "Error" }, { status: 500 })));
    const failed = mountForms(formDesigner, "/org/formularios/f-visita");
    expect(await screen.findByRole("button", { name: "Reintentar" })).toBeVisible();
    failed.unmount();
  });

  it("en /org/formularios/nuevo abre con «Diseñar formularios» y muestra 403 dentro del marco con solo «Ver formularios»", async () => {
    const allowed = mountForms(formDesigner, "/org/formularios/nuevo");
    expect(await screen.findByRole("heading", { level: 1, name: "Nuevo formulario" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Volver a Formularios" })).toHaveAttribute("href", "/org/formularios");
    expect(await axe(allowed.container)).toHaveNoViolations();
    allowed.unmount();

    const forbidden = mountForms(formReader, "/org/formularios/nuevo");
    expect(await screen.findByText("No tenés permiso.")).toBeVisible();
    expect(await axe(forbidden.container)).toHaveNoViolations();
  });
});
