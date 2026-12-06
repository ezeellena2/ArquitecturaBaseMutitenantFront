import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, delay, http } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import es from "@/modules/assistant/locales/es/assistant.json";
import en from "@/modules/assistant/locales/en/assistant.json";
import type { AssistantScope } from "@/modules/assistant/api/assistant";
import type { AssistantReportResponse } from "@/modules/assistant/api/types";
import { resetHttpClient } from "@/shared/api/httpClient";
import { saveBlobAs } from "@/shared/lib/saveFile";
import { toastError } from "@/shared/ui/sonner";
import { server } from "@/test/mocks/server";
import { renderWithProviders } from "@/test/utils/renderWithProviders";
import { AssistantReportCard } from "./AssistantReportCard";

// La planilla se guarda en el disco: acá solo se mira con qué nombre y qué contenido.
vi.mock("@/shared/lib/saveFile", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/shared/lib/saveFile")>(),
  saveBlobAs: vi.fn(),
}));
vi.mock("@/shared/ui/sonner", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/shared/ui/sonner")>(),
  toastError: vi.fn(),
}));

const scope: AssistantScope = { access: "business", userId: "u-1", tenantId: "t-1" };
const path = "/api/organization/assistant/reports/r-1";
const title = "Chats de WhatsApp por equipo y estado, últimos 30 días";

const ready = (overrides: Partial<AssistantReportResponse> = {}): AssistantReportResponse => ({
  id: "r-1", dataset: "whatsapp_chats", version: 1, title,
  columns: [
    { key: "inbox", type: "enum", label: "Bandeja" },
    { key: "awaiting_reply", type: "bool", label: "Esperando respuesta" },
    { key: "started_at", type: "date", label: "Inicio" },
    { key: "count", type: "number", label: "Cantidad" },
  ],
  rows: [["Clientes", true, "2026-11-20", 1280], ["Internos", false, null, 7]],
  totalRows: 1280,
  ...overrides,
});

function mount(respond: () => Response | Promise<Response>) {
  server.use(http.get(path, respond));
  return renderWithProviders(<main><AssistantReportCard report={{ id: "r-1", dataset: "whatsapp_chats", version: 1 }} scope={scope} /></main>, { as: "business-admin" });
}

const card = () => screen.findByRole("group", { name: `Reporte: ${title}` });

afterEach(() => {
  resetHttpClient();
  vi.mocked(saveBlobAs).mockClear();
  vi.mocked(toastError).mockClear();
});

describe("AssistantReportCard", () => {
  it("mientras lee el reporte dice «Cargando el reporte…» sin botones", async () => {
    mount(async () => { await delay("infinite"); return HttpResponse.json(ready()); });
    const found = await screen.findByRole("group", { name: "Reporte" });
    expect(within(found).getByText("Cargando el reporte…")).toBeInTheDocument();
    expect(within(found).queryByRole("button")).toBeNull();
  });

  it("muestra el nombre, la tabla con las filas formateadas, el total y las dos descargas", async () => {
    mount(() => HttpResponse.json(ready()));
    const found = await card();
    const table = within(found).getByRole("region", { name: "Primeras filas del reporte" });
    expect(within(table).getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual(["Bandeja", "Esperando respuesta", "Inicio", "Cantidad"]);
    const rows = within(table).getAllByRole("row");
    expect(rows).toHaveLength(3);
    const first = within(rows[1]).getAllByRole("cell").map((cell) => cell.textContent);
    expect(first[0]).toBe("Clientes");
    expect(first[1]).toBe("Sí");
    expect(first[2]).toMatch(/2026/u);
    expect(first[3]).toMatch(/^1\.?280$/u);
    expect(within(rows[2]).getAllByRole("cell")[2].textContent).not.toBe("");
    expect(within(found).getByText(/^1\.?280 filas en total$/u)).toBeInTheDocument();
    expect(within(found).getByRole("button", { name: "Descargar Excel" })).toBeEnabled();
    expect(within(found).getByRole("button", { name: "Descargar CSV" })).toBeEnabled();
  });

  it.each([
    ["permission", "Ya no tenés el permiso para ver los chats de WhatsApp."],
    ["module", "El módulo WhatsApp está apagado en la organización."],
    ["subject", "Incluye a una persona que se dio de baja."],
  ] as const)("ya no disponible por %s: dice por qué, sin tabla ni descargas", async (reason, text) => {
    mount(() => HttpResponse.json(ready({ columns: [], rows: [], totalRows: 0, unavailable: reason })));
    const found = await card();
    expect(within(found).getByText("Este reporte ya no está disponible")).toBeInTheDocument();
    expect(within(found).getByText(text)).toBeInTheDocument();
    expect(within(found).queryByRole("button")).toBeNull();
    expect(within(found).queryByRole("table")).toBeNull();
  });

  it("sin el dataset tampoco hay título: queda «Reporte» con el motivo común", async () => {
    mount(() => HttpResponse.json(ready({ title: null, columns: [], rows: [], totalRows: 0, unavailable: "dataset" })));
    const found = await screen.findByRole("group", { name: "Reporte" });
    await within(found).findByText("Estos datos ya no se pueden consultar.");
  });

  it("si la lectura falla lo dice ahí, y «Reintentar» la vuelve a pedir", async () => {
    let calls = 0;
    mount(() => (++calls === 1 ? HttpResponse.json({ code: "General.Unexpected" }, { status: 500 }) : HttpResponse.json(ready())));
    const found = await screen.findByRole("group", { name: "Reporte" });
    expect(await within(found).findByRole("alert")).toHaveTextContent("No se pudo cargar el reporte.");
    await userEvent.click(within(found).getByRole("button", { name: "Reintentar" }));
    expect(await card()).toBeInTheDocument();
    expect(calls).toBe(2);
  });

  it("descarga con POST …/export y el formato elegido, con el nombre del servidor; el doble clic pide una sola vez", async () => {
    const formats: unknown[] = [];
    server.use(http.post(`${path}/export`, async ({ request }) => {
      formats.push(await request.json());
      await delay(30);
      return new HttpResponse("a;b\n", { headers: { "content-type": "text/csv", "content-disposition": "attachment; filename=\"whatsapp_chats-2026-12-06.csv\"" } });
    }));
    mount(() => HttpResponse.json(ready()));
    const found = await card();
    const csv = within(found).getByRole("button", { name: "Descargar CSV" });
    await userEvent.dblClick(csv);
    await waitFor(() => expect(saveBlobAs).toHaveBeenCalledOnce());
    expect(formats).toEqual([{ format: "csv" }]);
    expect(vi.mocked(saveBlobAs).mock.calls[0][1]).toBe("whatsapp_chats-2026-12-06.csv");
    await waitFor(() => expect(within(found).getByRole("button", { name: "Descargar Excel" })).toBeEnabled());
  });

  it("si la descarga pasa el tope avisa con el texto del servidor y no guarda nada", async () => {
    server.use(http.post(`${path}/export`, () => HttpResponse.json(
      { code: "Assistant.Report.TooManyRows", detail: "El reporte pasa las 10.000 filas. Filtrá más.", status: 409 }, { status: 409, headers: { "content-type": "application/problem+json" } })));
    mount(() => HttpResponse.json(ready()));
    const found = await card();
    await userEvent.click(within(found).getByRole("button", { name: "Descargar Excel" }));
    await waitFor(() => expect(toastError).toHaveBeenCalledWith("El reporte pasa las 10.000 filas. Filtrá más."));
    expect(saveBlobAs).not.toHaveBeenCalled();
  });

  it("si al descargar ya no está disponible, vuelve a leer el reporte y la tarjeta dice por qué", async () => {
    let unavailable = false;
    server.use(http.post(`${path}/export`, () => {
      unavailable = true;
      return HttpResponse.json({ code: "Assistant.Report.Unavailable", detail: "Este reporte ya no está disponible.", status: 409 },
        { status: 409, headers: { "content-type": "application/problem+json" } });
    }));
    mount(() => HttpResponse.json(unavailable ? ready({ columns: [], rows: [], totalRows: 0, unavailable: "permission" }) : ready()));
    const found = await card();
    await userEvent.click(within(found).getByRole("button", { name: "Descargar Excel" }));
    expect(await within(await card()).findByText("Ya no tenés el permiso para ver los chats de WhatsApp.")).toBeInTheDocument();
    expect(toastError).toHaveBeenCalled();
  });
});

describe("textos de la tarjeta de reporte", () => {
  type Texts = Record<string, unknown>;
  const keys = (node: unknown, prefix = ""): string[] => typeof node === "object" && node !== null
    ? Object.entries(node as Texts).flatMap(([key, value]) => keys(value, prefix ? `${prefix}.${key}` : key))
    : [prefix];
  it("es y en tienen las mismas claves, sin textos vacíos", () => {
    expect(keys(en.reportCard).sort()).toEqual(keys(es.reportCard).sort());
    for (const texts of [es.reportCard, en.reportCard]) {
      for (const key of keys(texts)) {
        const value = key.split(".").reduce<unknown>((node, part) => (node as Texts)[part], texts);
        expect(typeof value === "string" && value.trim() !== "", key).toBe(true);
      }
    }
  });
});
