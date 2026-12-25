import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import type { UpdateAssistantModelRequest } from "@/modules/assistant/api/types";
import { server } from "@/test/mocks/server";
import { asPhone } from "@/test/utils/phone";
import { pickerName } from "@/test/picker";
import { firstModel, mountSettings, platformManager, settingsHandlers } from "./settingsTestSupport";

beforeAll(async () => {
  await import("./PlatformAssistantSettingsPage");
  // Precarga el motor antes del primer recorrido; la auditoría del diálogo
  // completo conserva sus mismas aserciones en escritorio y teléfono.
  await axe("<main></main>");
});
beforeEach(() => settingsHandlers());
afterEach(() => vi.unstubAllGlobals());
const catalogPath = "/plataforma/asistente/configuracion?tab=catalog";
async function openEditor() {
  const app = mountSettings(platformManager, catalogPath);
  await app.user.click(await screen.findByRole("button", { name: `Editar ${firstModel.name}` }));
  return { app, dialog: await screen.findByRole("dialog", { name: `Editar ${firstModel.name}` }) };
}
async function showPart(app: ReturnType<typeof mountSettings>, dialog: HTMLElement, name: "Modelo" | "Capacidades" | "Límites") {
  await app.user.click(within(dialog).getByRole("button", { name }));
}
const longContext = (dialog: HTMLElement) => within(dialog).getByRole("checkbox", { name: "Contexto largo" });
const tierOf = (dialog: HTMLElement) => within(dialog).getByRole("group", { name: "Contexto largo" });
const save = (dialog: HTMLElement) => within(dialog).getByRole("button", { name: "Guardar cambios" });
/// Las escrituras del modelo, que responden bien.
function modelWrites() {
  const bodies: UpdateAssistantModelRequest[] = [];
  server.use(http.put(`/api/platform/assistant/models/${firstModel.id}`, async ({ request }) => { bodies.push(await request.json() as UpdateAssistantModelRequest); return HttpResponse.json({ version: 4 }); }));
  return bodies;
}
function write(group: HTMLElement, name: string, value: string) {
  const field = within(group).getByRole("textbox", { name });
  fireEvent.change(field, { target: { value } }); fireEvent.blur(field);
}
const completeTier = { inputTokensThreshold: 100000, inputPricePerMillion: { amount: 0.5, currency: "USD" }, outputPricePerMillion: { amount: 1, currency: "USD" },
  cacheReadPricePerMillion: { amount: 0.1, currency: "USD" }, cacheWrite5MinutesPricePerMillion: { amount: 0.6, currency: "USD" }, cacheWrite1HourPricePerMillion: { amount: 0.8, currency: "USD" } };
function readWithTier() {
  server.use(http.get("/api/platform/assistant/models", () => HttpResponse.json({ items: [{ ...firstModel, technical: { ...firstModel.technical, longContext: completeTier } }], page: 1, pageSize: 100, totalCount: 1 })));
}
describe("metadatos editables del catálogo", () => {
  it.each([false, true])("precarga lo publicado en sus tres partes, conserva la versión y no inventa la revisión (390px %s)", async (phone) => {
    if (phone) asPhone();
    const bodies = modelWrites();
    const { app, dialog } = await openEditor();
    expect(within(dialog).queryByRole("textbox", { name: "Contexto (tokens)" })).not.toBeInTheDocument();
    write(dialog, "Nombre", "Modelo editado");
    await showPart(app, dialog, "Capacidades");
    for (const name of ["Texto", "Herramientas", "Imágenes en los adjuntos", "PDF en los adjuntos", "Pensamiento adaptativo", "Bajo", "Medio", "Alto"])
      expect(within(dialog).getByRole("checkbox", { name })).toBeChecked();
    expect(within(dialog).queryByRole("status")).not.toBeInTheDocument();
    await showPart(app, dialog, "Límites");
    expect(within(dialog).getByRole("textbox", { name: "Contexto (tokens)" })).toHaveValue("200.000");
    expect(within(dialog).getByRole("textbox", { name: "Salida máxima (tokens)" })).toHaveValue("4.096");
    const cache = within(dialog).getByRole("group", { name: "Caché · por millón de tokens" });
    expect(within(cache).getByRole("textbox", { name: "Lectura de caché" })).toHaveValue("0,01");
    expect(within(cache).getByRole("textbox", { name: "Escritura de 5 minutos" })).toHaveValue("0,15");
    expect(within(cache).getByRole("textbox", { name: "Escritura de 1 hora" })).toHaveValue("0,25");
    expect(await axe(dialog)).toHaveNoViolations();
    await app.user.click(save(dialog));
    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]).toMatchObject({ name: "Modelo editado", version: firstModel.version });
    expect(bodies[0]!.technical).toEqual(firstModel.technical);
    expect(bodies[0]).not.toHaveProperty("technicalRevision");
  }, 15_000);
  it("el estado se elige en su selector y se guarda desde cualquier parte", async () => {
    const bodies = modelWrites(); const { app, dialog } = await openEditor();
    const state = within(dialog).getByRole("button", { name: pickerName("Estado") }); expect(state).toHaveTextContent("Activo");
    act(() => state.focus()); await app.user.keyboard("{Enter}");
    await app.user.click(await screen.findByRole("option", { name: "De baja" }));
    await showPart(app, dialog, "Capacidades"); await app.user.click(save(dialog));
    await waitFor(() => expect(bodies[0]).toMatchObject({ isActive: false }));
  });
  it("avisa lo que el modelo no puede hacer sin herramientas o sin PDF, sin frenar el guardado", async () => {
    const bodies = modelWrites(); const { app, dialog } = await openEditor();
    await showPart(app, dialog, "Capacidades");
    await app.user.click(within(dialog).getByRole("checkbox", { name: "Herramientas" }));
    expect(within(dialog).getByText("Sin herramientas, el modelo no se ofrece para el chat.")).toBeVisible();
    expect(within(dialog).queryByText("Este modelo no puede procesar archivos PDF.")).not.toBeInTheDocument();
    await app.user.click(within(dialog).getByRole("checkbox", { name: "PDF en los adjuntos" }));
    expect(within(dialog).getByText("Este modelo no puede procesar archivos PDF.")).toBeVisible();
    await app.user.click(within(dialog).getByRole("checkbox", { name: "Herramientas" }));
    expect(within(dialog).queryByText("Sin herramientas, el modelo no se ofrece para el chat.")).not.toBeInTheDocument();
    await app.user.click(save(dialog));
    await waitFor(() => expect(bodies[0]!.technical).toMatchObject({ supportsTools: true, supportsPdf: false }));
  });
  it("sin datos técnicos, guardar lleva a la primera parte con error y enfoca el campo, sin escribir", async () => {
    const bodies = modelWrites();
    server.use(http.get("/api/platform/assistant/models", () => HttpResponse.json({ items: [{ ...firstModel, technical: null, technicalRevision: null }], page: 1, pageSize: 100, totalCount: 1 })));
    const { app, dialog } = await openEditor();
    write(dialog, "Nombre", "Herencia explícita");
    await app.user.click(save(dialog));
    expect(await within(dialog).findByText("Elegí al menos un esfuerzo.")).toBeVisible();
    await waitFor(() => expect(within(dialog).getByRole("checkbox", { name: "Bajo" })).toHaveFocus());
    await app.user.click(within(dialog).getByRole("checkbox", { name: "Bajo" }));
    await app.user.click(save(dialog));
    await waitFor(() => expect(within(dialog).getByRole("textbox", { name: "Contexto (tokens)" })).toHaveFocus());
    expect(within(dialog).getByRole("textbox", { name: "Contexto (tokens)" })).toHaveValue("");
    expect(bodies).toHaveLength(0);
  });
  it("un error en «Modelo» trae de vuelta desde «Límites», y uno en «Límites» lleva desde «Modelo»", async () => {
    const bodies = modelWrites(); const { app, dialog } = await openEditor();
    write(dialog, "ID", " ");
    await showPart(app, dialog, "Límites"); await app.user.click(save(dialog));
    await waitFor(() => expect(within(dialog).getByRole("textbox", { name: "ID" })).toHaveFocus());
    expect(within(dialog).getByRole("textbox", { name: "ID" })).toHaveAccessibleDescription("Escribí el ID del modelo.");
    write(dialog, "ID", "test-a");
    await showPart(app, dialog, "Límites"); write(dialog, "Salida máxima (tokens)", "2147483647");
    await showPart(app, dialog, "Modelo"); await app.user.click(save(dialog));
    await waitFor(() => expect(within(dialog).getByRole("textbox", { name: "Salida máxima (tokens)" })).toHaveFocus());
    expect(within(dialog).getByText("No puede superar el contexto.")).toBeVisible();
    expect(bodies).toHaveLength(0);
  });
  it("prender «Contexto largo» pide el tramo completo; apagarlo guarda sin él y sin perder lo escrito", async () => {
    const bodies = modelWrites(); const { app, dialog } = await openEditor();
    await showPart(app, dialog, "Límites");
    expect(longContext(dialog)).not.toBeChecked();
    expect(within(dialog).queryByRole("textbox", { name: "Desde (tokens)" })).not.toBeInTheDocument();
    await app.user.click(longContext(dialog));
    write(tierOf(dialog), "Entrada por millón", "0,2"); write(tierOf(dialog), "Lectura de caché", "0,1234567");
    await app.user.click(save(dialog));
    await waitFor(() => expect(within(dialog).getByRole("textbox", { name: "Desde (tokens)" })).toHaveFocus());
    expect(within(tierOf(dialog)).getAllByText("Ingresá una tarifa mayor que cero en USD.")).toHaveLength(4);
    expect(bodies).toHaveLength(0);
    // Apagado, lo escrito a medias no es un cambio: el modelo quedó como estaba.
    await app.user.click(longContext(dialog));
    expect(within(dialog).queryByRole("textbox", { name: "Desde (tokens)" })).not.toBeInTheDocument();
    expect(save(dialog)).toBeDisabled();
    await app.user.click(longContext(dialog));
    expect(within(tierOf(dialog)).getByRole("textbox", { name: "Entrada por millón" })).toHaveValue("0,20");
    expect(within(tierOf(dialog)).getByRole("textbox", { name: "Lectura de caché" })).toHaveValue("0,1234567");
    await app.user.click(longContext(dialog));
    write(dialog, "Salida máxima (tokens)", "2048"); await app.user.click(save(dialog));
    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]!.technical).toMatchObject({ maxOutputTokens: 2048, longContext: null });
  }, 10_000);
  it("un modelo con contexto largo llega con la casilla prendida, y apagarla lo quita", async () => {
    readWithTier(); const bodies = modelWrites(); const { app, dialog } = await openEditor();
    await showPart(app, dialog, "Límites");
    expect(longContext(dialog)).toBeChecked();
    expect(within(tierOf(dialog)).getByRole("textbox", { name: "Desde (tokens)" })).toHaveValue("100.000");
    expect(within(tierOf(dialog)).getByRole("textbox", { name: "Lectura de caché" })).toHaveValue("0,10");
    expect(save(dialog)).toBeDisabled();
    await app.user.click(longContext(dialog)); await app.user.click(save(dialog));
    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]!.technical.longContext).toBeNull(); expect(bodies[0]!.version).toBe(firstModel.version);
  });
  it("un error anidado del servidor lleva a su parte, queda en su campo y lo enfoca", async () => {
    server.use(http.put(`/api/platform/assistant/models/${firstModel.id}`, () => HttpResponse.json({ code: "General.ValidationError", detail: "Revisá los datos.",
      errors: { "technical.cacheReadPricePerMillion": ["Tarifa rechazada por el servicio."] } }, { status: 400 })));
    const { app, dialog } = await openEditor();
    write(dialog, "Nombre", "Cambio validado");
    await app.user.click(save(dialog));
    expect(await within(dialog).findByText("Tarifa rechazada por el servicio.")).toBeVisible();
    const field = within(within(dialog).getByRole("group", { name: "Caché · por millón de tokens" })).getByRole("textbox", { name: "Lectura de caché" });
    expect(field).toHaveAccessibleDescription("Tarifa rechazada por el servicio."); await waitFor(() => expect(field).toHaveFocus());
    expect(within(dialog).queryByText("Revisá los datos.")).not.toBeInTheDocument();
    expect(await axe(dialog)).toHaveNoViolations();
  });
  it("el error profundo del contrato va a su tarifa y un campo desconocido conserva FormError", async () => {
    readWithTier();
    server.use(http.put(`/api/platform/assistant/models/${firstModel.id}`, () => HttpResponse.json({ code: "General.ValidationError", detail: "Error general del catálogo.",
      errors: { "technical.longContext.cacheReadPricePerMillion.amount": ["Tarifa larga rechazada."], "technical.futureField": ["Dato sin campo."] } }, { status: 400 })));
    const { app, dialog } = await openEditor(); write(dialog, "Nombre", "Cambio profundo");
    await app.user.click(save(dialog));
    expect(await within(dialog).findByText("Error general del catálogo.")).toBeVisible();
    expect(within(tierOf(dialog)).getByRole("textbox", { name: "Lectura de caché" })).toHaveAccessibleDescription("Tarifa larga rechazada.");
  });
  it("si otra persona lo cambió, el aviso queda en el diálogo con lo escrito", async () => {
    server.use(http.put(`/api/platform/assistant/models/${firstModel.id}`, () => HttpResponse.json({ code: "General.ConcurrencyConflict", status: 409, traceId: "prueba" }, { status: 409 })));
    const { app, dialog } = await openEditor();
    await showPart(app, dialog, "Límites"); write(dialog, "Salida máxima (tokens)", "2048");
    await app.user.click(save(dialog));
    expect(await within(dialog).findByRole("alert")).toBeVisible();
    expect(within(dialog).getByRole("textbox", { name: "Salida máxima (tokens)" })).toHaveValue("2.048");
  });
});
