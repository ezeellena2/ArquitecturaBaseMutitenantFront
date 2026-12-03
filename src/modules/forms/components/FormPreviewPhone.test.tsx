import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { moduleComposition } from "@/app/moduleComposition";
import { AppProviders } from "@/app/providers";
import { createQueryClient } from "@/shared/api/queryClient";
import { FormPreviewPhone } from "./FormPreviewPhone";
import type { FormDraftState } from "../lib/formDraft";

function mountPreview(draft: FormDraftState) {
  const client = createQueryClient({ queries: { retry: false } });
  return render(
    <AppProviders client={client} modules={moduleComposition}>
      <FormPreviewPhone draft={draft} />
    </AppProviders>,
  );
}

describe("FormPreviewPhone (E14 · F3)", () => {
  it("dibuja el encabezado, los subtítulos de sección, los tipos propios, «(opcional)» y el texto del botón final", async () => {
    const draft: FormDraftState = {
      name: "Visita a cliente",
      prefix: "VIS",
      audience: "Employees",
      submitLabel: "Mandar visita",
      items: [
        {
          itemKind: "question",
          question: {
            localKey: "q1",
            fieldId: "f1",
            kind: "ShortText",
            catalogMultiple: false,
            label: "Cliente",
            help: "Nombre comercial",
            required: true,
            maxLength: "",
            decimals: "0",
            minSelections: "1",
            maxSelections: "3",
            options: [],
            catalogId: null,
            catalogName: null,
            presentation: null,
          },
        },
        {
          itemKind: "title",
          title: { localKey: "t1", titleId: "st1", text: "Resultado de la visita" },
        },
        {
          itemKind: "question",
          question: {
            localKey: "q2",
            fieldId: "f2",
            kind: "YesNo",
            catalogMultiple: false,
            label: "¿Se concretó la venta?",
            help: "",
            required: false,
            maxLength: "",
            decimals: "0",
            minSelections: "1",
            maxSelections: "3",
            options: [],
            catalogId: null,
            catalogName: null,
            presentation: null,
          },
        },
        {
          itemKind: "question",
          question: {
            localKey: "q3",
            fieldId: "f3",
            kind: "MultiChoice",
            catalogMultiple: false,
            label: "Fallas",
            help: "",
            required: true,
            maxLength: "",
            decimals: "0",
            minSelections: "1",
            maxSelections: "3",
            options: [
              { localKey: "o1", choiceId: "c1", label: "Frío" },
              { localKey: "o2", choiceId: "c2", label: "Ruido" },
            ],
            catalogId: null,
            catalogName: null,
            presentation: null,
          },
        },
      ],
    };

    mountPreview(draft);

    const group = await screen.findByRole("group", { name: "Así lo ve quien lo recibe" });
    expect(await within(group).findByText("Elegí hasta 3")).toBeVisible();
    expect(within(group).getByText("Visita a cliente")).toBeVisible();
    expect(within(group).getByText("Cliente")).toBeVisible();
    expect(within(group).getByText("Nombre comercial")).toBeVisible();
    expect(within(group).getByText("Resultado de la visita")).toBeVisible();
    expect(within(group).getByText("¿Se concretó la venta? (opcional)")).toBeVisible();
    expect(within(group).getByText("Frío")).toBeVisible();
    expect(within(group).getByText("Ruido")).toBeVisible();
    expect(within(group).getByText("Mandar visita")).toBeVisible();
  });
});
