import { screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import i18n from "@/shared/i18n";
import { server } from "@/test/mocks/server";
import { formsDefinitionsQueryRoot } from "../api/forms";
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
  hasRecords: false,
  modifiedAtUtc: "2026-10-08T17:20:00Z",
  modifiedBy: "Lucía Fernández",
  version: 1,
};

beforeAll(async () => {
  await import("./FormPage");
  await import("./FormRecordsPage");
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

  it("con versión publicada y ambos permisos muestra Respuestas (con cantidad), Tablero y Diseño en ese orden y navega entre rutas (193)", async () => {
    const published: FormDetailResponse = {
      ...formDetail,
      activeVersion: { id: "v-4", number: 4, publishedAtUtc: "2026-10-08T17:20:00Z" },
    };
    server.use(
      http.get("/api/organization/forms/f-visita", () => HttpResponse.json(published)),
      http.get("/api/organization/forms/f-visita/records/columns", () =>
        HttpResponse.json({
          formName: "Visita a cliente",
          prefix: "VIS",
          activeVersionNumber: 4,
          columns: [],
          versions: [4],
          searchLabels: [],
        }),
      ),
      http.post("/api/organization/forms/f-visita/records/facets", () =>
        HttpResponse.json({ total: 1204, dimensions: [] }),
      ),
      http.post("/api/organization/forms/f-visita/records/search", () =>
        HttpResponse.json({ items: [], page: 1, pageSize: 10, totalCount: 1204, totalPages: 121, hasPrevious: false, hasNext: true }),
      ),
    );

    const { container, router, user } = mountForms(
      formsMember(["forms.read", "forms.manage", "formrecords.read"]),
      "/org/formularios/f-visita",
    );

    expect(await screen.findByRole("heading", { level: 1, name: "Visita a cliente" })).toBeVisible();
    await screen.findByRole("tablist", { name: "Vistas del formulario" });
    await screen.findByRole("tab", { name: "Respuestas 1.204" });
    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((tab) => tab.textContent?.trim())).toEqual(["Respuestas 1.204", "Tablero", "Diseño"]);
    expect(tabs[2]).toHaveAttribute("aria-selected", "true");
    expect(await axe(container)).toHaveNoViolations();

    await user.click(tabs[0]!);
    expect(router.state.location.pathname).toBe("/org/formularios/f-visita/respuestas");
    expect(await screen.findByRole("tab", { name: /Respuestas/, selected: true })).toBeVisible();
    expect(await axe(container)).toHaveNoViolations();

    await user.click(screen.getByRole("tab", { name: "Tablero" }));
    expect(router.state.location.pathname).toBe("/org/formularios/f-visita/tablero");
    expect(await screen.findByRole("tab", { name: "Tablero", selected: true })).toBeVisible();
    expect(await axe(container)).toHaveNoViolations();

    await user.click(screen.getByRole("tab", { name: "Diseño" }));
    expect(router.state.location.pathname).toBe("/org/formularios/f-visita");
  });

  it("respeta las combinaciones de permisos: dos pestañas sin forms.read (barra visible, 193) y sin barra si falta versión publicada o formrecords.read", async () => {
    const published: FormDetailResponse = {
      ...formDetail,
      activeVersion: { id: "v-4", number: 4, publishedAtUtc: "2026-10-08T17:20:00Z" },
    };
    server.use(
      http.get("/api/organization/forms/f-visita", () => HttpResponse.json(published)),
      http.get("/api/organization/forms/f-visita/records/columns", () =>
        HttpResponse.json({
          formName: "Visita a cliente",
          prefix: "VIS",
          activeVersionNumber: 4,
          columns: [],
          versions: [4],
          searchLabels: [],
        }),
      ),
      http.post("/api/organization/forms/f-visita/records/facets", () =>
        HttpResponse.json({ total: 24, dimensions: [] }),
      ),
      http.post("/api/organization/forms/f-visita/records/search", () =>
        HttpResponse.json({ items: [], page: 1, pageSize: 10, totalCount: 24, totalPages: 3, hasPrevious: false, hasNext: true }),
      ),
    );

    // 1) formrecords.read sin forms.read: ve «Respuestas» y «Tablero» (con 2 pestañas ya aparece la barra, 193).
    const recordsOnly = mountForms(formsMember(["formrecords.read"]), "/org/formularios/f-visita/respuestas");
    expect(await screen.findByRole("heading", { level: 1, name: "Visita a cliente" })).toBeVisible();
    await screen.findByRole("tab", { name: "Respuestas 24" });
    expect(screen.getAllByRole("tab").map((tab) => tab.textContent?.trim())).toEqual(["Respuestas 24", "Tablero"]);
    expect(await axe(recordsOnly.container)).toHaveNoViolations();
    recordsOnly.unmount();

    // 2) forms.read sin formrecords.read en publicado: solo «Diseño», sin barra; /respuestas da 403.
    const formsOnly = mountForms(formReader, "/org/formularios/f-visita");
    expect(await screen.findByRole("heading", { level: 1, name: "Visita a cliente" })).toBeVisible();
    expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
    formsOnly.unmount();

    const forbiddenRecords = mountForms(formReader, "/org/formularios/f-visita/respuestas");
    expect(await screen.findByText("No tenés permiso.")).toBeVisible();
    forbiddenRecords.unmount();

    // 3) borrador sin versión publicada con ambos permisos: solo «Diseño», sin barra.
    server.use(http.get("/api/organization/forms/f-borrador", () => HttpResponse.json({ ...formDetail, id: "f-borrador", activeVersion: null })));
    const draftBoth = mountForms(formsMember(["forms.read", "formrecords.read"]), "/org/formularios/f-borrador");
    expect(await screen.findByRole("heading", { level: 1, name: "Visita a cliente" })).toBeVisible();
    expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
    draftBoth.unmount();
  });

  it("en «Diseño» la cantidad de «Respuestas» es la que vuelve a leer, y la de la lista guardada solo la muestra mientras tanto", async () => {
    const published: FormDetailResponse = {
      ...formDetail,
      activeVersion: { id: "v-4", number: 4, publishedAtUtc: "2026-10-08T17:20:00Z" },
    };
    server.use(
      http.get("/api/organization/forms/f-visita", () => HttpResponse.json(published)),
      http.post("/api/organization/forms/f-visita/records/facets", () => HttpResponse.json({ total: 25, dimensions: [] })),
    );

    const { client } = mountForms(formsMember(["forms.read", "forms.manage", "formrecords.read"]), "/org/formularios/f-visita");
    // La lista que se vio antes guardó 24; desde entonces llegó otra respuesta.
    client.setQueryData([...formsDefinitionsQueryRoot, "list", {}], { items: [{ id: "f-visita", name: "Visita a cliente", recordCount: 24 }] });

    expect(await screen.findByRole("tab", { name: "Respuestas 25" })).toBeVisible();
  });
});
