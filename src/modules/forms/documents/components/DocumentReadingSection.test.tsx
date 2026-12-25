import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, expect, it, vi } from "vitest";
import { server } from "@/test/mocks/server";
import { renderWithProviders } from "@/test/utils/renderWithProviders";
import type { FormReadingStats } from "../types";
import { DocumentReadingSection } from "./DocumentReadingSection";

afterEach(() => { vi.unstubAllGlobals(); });

it("en una pantalla angosta, sin encabezado, la lectura por dato se ordena con «Ordenar por»", async () => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: query === "(max-width: 1023px)", media: query, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false }));
  server.use(http.get("/api/organization/forms/remito/reading/stats", () => HttpResponse.json({ confirmedRun: 3, precision: [
    { fieldId: "importe", label: "Importe", read: 10, confirmed: 5, corrected: 5 },
    { fieldId: "proveedor", label: "Proveedor", read: 4, confirmed: 4, corrected: 0 },
  ] } satisfies FormReadingStats)));
  const user = userEvent.setup();
  renderWithProviders(<DocumentReadingSection questions={[]} form={{ id: "remito", scope: "all", canReadExamples: false }}
    reading={{ recognition: "Un remito", writtenByAi: false, fields: [], duplicateFieldIds: [] }} />, { as: "business-e6-admin" });
  await screen.findByText("Importe");
  const names = () => screen.getAllByText(/^(Importe|Proveedor)$/).map((name) => name.textContent);
  expect(names()).toEqual(["Proveedor", "Importe"]);
  await user.click(screen.getByRole("button", { name: /^Ordenar por: Precisión/ }));
  await user.click(within(await screen.findByRole("dialog", { name: "Ordenar por" })).getByRole("button", { name: /^Columna/ }));
  await user.click(await screen.findByRole("option", { name: "Corregidas" }));
  await waitFor(() => expect(names()).toEqual(["Importe", "Proveedor"]));
});
