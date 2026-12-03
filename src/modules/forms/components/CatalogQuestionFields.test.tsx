import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { useState } from "react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { moduleComposition } from "@/app/moduleComposition";
import { AppProviders } from "@/app/providers";
import { createQueryClient } from "@/shared/api/queryClient";
import { choose, pickerName } from "@/test/picker";
import { server } from "@/test/mocks/server";
import type { FormCatalogResponse } from "../api/types";
import type { FormFieldError } from "../errors";
import { createEmptyQuestion, type FormQuestionDraft, type QuestionLocalErrors } from "../lib/formDraft";
import { withoutFields } from "../test/support";
import { CatalogQuestionFields } from "./CatalogQuestionFields";

function makeCatalog(extra: Partial<FormCatalogResponse> = {}): FormCatalogResponse {
  return {
    id: "cat-prov",
    name: "Proveedores",
    description: null,
    source: "Manual",
    valueType: "Text",
    isActive: true,
    usable: true,
    canManage: true,
    itemCounts: { total: 1097, active: 1097 },
    modifiedAtUtc: "2026-11-20T13:00:00Z",
    version: 2,
    ...withoutFields(),
    fields: [{ id: "f-cuit", key: "cuit", name: "CUIT", type: "Text", required: false, unique: false, isActive: true, valuesCount: 1097, inUse: false }],
    presentation: { title: ["text"], description: ["field:f-cuit"] },
    ...extra,
  };
}

function mountFields({
  initial,
  canReadCatalogs = true,
  localErrors,
  serverErrors = [],
}: {
  initial?: Partial<FormQuestionDraft>;
  canReadCatalogs?: boolean;
  localErrors?: QuestionLocalErrors;
  serverErrors?: readonly FormFieldError[];
} = {}) {
  const start: FormQuestionDraft = {
    ...createEmptyQuestion("Catalog"),
    catalogId: "cat-prov",
    catalogName: "Proveedores",
    ...initial,
  };
  function Harness() {
    const [question, setQuestion] = useState<FormQuestionDraft>(start);
    return (
      <MemoryRouter>
        <CatalogQuestionFields
          question={question}
          editable
          canReadCatalogs={canReadCatalogs}
          localErrors={localErrors}
          serverErrors={serverErrors}
          onChange={setQuestion}
        />
      </MemoryRouter>
    );
  }
  const client = createQueryClient({ queries: { retry: false } });
  return {
    user: userEvent.setup(),
    ...render(
      <AppProviders client={client} modules={moduleComposition}>
        <Harness />
      </AppProviders>,
    ),
  };
}

describe("CatalogQuestionFields (E14 · F4)", () => {
  it("arranca con «En WhatsApp» plegada mostrando su resumen, avisa si el catálogo supera 20 opciones con varias y permite personalizar la presentación (145)", async () => {
    server.use(
      http.get("/api/organization/forms/catalogs/filter-counts", () => HttpResponse.json({ all: 3, active: 3 })),
      http.get("/api/organization/forms/catalogs/cat-prov", () => HttpResponse.json(makeCatalog())),
      http.get("/api/organization/forms/catalogs/cat-prov/items", () =>
        HttpResponse.json({
          items: [
            {
              id: "i-1",
              position: 1,
              text: "Abrasivos del Sur",
              code: "ABR",
              detail: "Zona sur",
              value: null,
              isActive: true,
              textRepeated: false,
              fields: { "f-cuit": "30-71234567-1" },
            },
          ],
          page: 1,
          pageSize: 1,
          totalCount: 1097,
          totalPages: 1097,
          hasPrevious: false,
          hasNext: true,
        }),
      ),
    );

    const { user } = mountFields();

    expect(await screen.findByText(/Como en el catálogo · Texto · CUIT/)).toBeVisible();
    const toggleBtn = screen.getByRole("button", { name: "Expandir «En WhatsApp»" });
    expect(toggleBtn).toHaveAttribute("aria-expanded", "false");

    await user.click(screen.getByRole("checkbox", { name: "Permitir elegir varias" }));
    expect(await screen.findByText("Tiene 1.097 opciones. Con varias, WhatsApp muestra hasta 20.")).toBeVisible();

    await user.click(toggleBtn);
    await choose(user, "Qué viaja a WhatsApp", /Propio de esta pregunta/);
    expect(await screen.findByText("Por ejemplo")).toBeVisible();
    expect(screen.getByText("Abrasivos del Sur")).toBeVisible();
  });

  it("abre sola la zona «En WhatsApp» cuando hay un error o aviso de presentación (145)", async () => {
    server.use(
      http.get("/api/organization/forms/catalogs/filter-counts", () => HttpResponse.json({ all: 1, active: 1 })),
      http.get("/api/organization/forms/catalogs/cat-prov", () =>
        HttpResponse.json(
          makeCatalog({
            presentationIssues: {
              count: 2,
              examples: [{ itemId: "i-2", text: "Opción muy larga que no entra", issue: "TitleTooLong" }],
            },
          }),
        ),
      ),
      http.get("/api/organization/forms/catalogs/cat-prov/items", () =>
        HttpResponse.json({ items: [], page: 1, pageSize: 1, totalCount: 0, totalPages: 1, hasPrevious: false, hasNext: false }),
      ),
    );

    mountFields();

    expect(await screen.findByText("2 opciones superan los 30 caracteres del título.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Contraer «En WhatsApp»" })).toHaveAttribute("aria-expanded", "true");
  });

  it("muestra el aviso vacío con enlace «Ir a Catálogos» cuando no hay catálogos, y apaga el selector sin formcatalogs.read", async () => {
    server.use(http.get("/api/organization/forms/catalogs/filter-counts", () => HttpResponse.json({ all: 0, active: 0 })));

    const emptyView = mountFields({ initial: { catalogId: null, catalogName: null } });
    expect(await screen.findByText("Todavía no hay catálogos disponibles.")).toBeVisible();
    expect(screen.getByRole("link", { name: "Ir a Catálogos" })).toHaveAttribute("href", "/org/formularios/catalogos");
    emptyView.unmount();

    mountFields({ canReadCatalogs: false });
    const combo = await screen.findByRole("button", { name: pickerName("Catálogo") });
    expect(combo).toHaveAttribute("aria-disabled", "true");
  });
});
