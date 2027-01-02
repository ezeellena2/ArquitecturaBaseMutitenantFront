import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { expect, it } from "vitest";
import { axe } from "vitest-axe";
import { server } from "@/test/mocks/server";
import { firstModel, mountSettings, platformManager, platformSettings, secondModel, settingsHandlers } from "./settingsTestSupport";
import type { AssistantOperationsResponse } from "../api/operations";
import { assistantSettingsKey } from "../api/settings";
import type { PlatformAssistantSettingsResponse } from "../api/types";
const initial: AssistantOperationsResponse = { version: 4, authoringModelId: null, channelModelId: null, documentModelId: null,
  hasStoredPolicy: true, evaluatedAuthoringModelId: null, evaluatedChannelModelId: null, evaluatedDocumentModelId: null, speechModel: "test-transcribe", hasSpeechKey: false, isSpeechKeyUnreadable: false, maskedSpeechKeySuffix: null, turnTimeoutSeconds: 180, providerTimeoutSeconds: 30,
  uploadConcurrencyLimit: 4, uploadQueueLimit: 8, uploadQueuePerOrganization: 2, uploadBodyTimeoutSeconds: 120 };
const path = "/api/platform/assistant/operations";
it("guarda con revisión y motivo sin retener secretos en las cachés", async () => {
  settingsHandlers(); let received: unknown;
  server.use(http.get(path, () => HttpResponse.json(initial)), http.put(path, async ({ request }) => {
    received = await request.json(); return HttpResponse.json({ ...initial, version: 5 });
  }));
  const app = mountSettings(platformManager, "/plataforma/asistente/configuracion?tab=operations");
  const reason = await screen.findByRole("textbox", { name: "Motivo del cambio" });
  fireEvent.change(reason, { target: { value: "Actualizar funcionamiento" } });
  await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
  await waitFor(() => expect(received).toMatchObject({ version: 4, reason: "Actualizar funcionamiento", speechKeyAction: "keep", speechApiKey: null }));
  await waitFor(() => expect(reason).toHaveValue(""));
  expect(JSON.stringify(app.client.getMutationCache().getAll().map((x) => x.state.variables))).not.toContain("speechApiKey");
});
it("conserva el borrador ante un conflicto y ofrece revisar la versión nueva", async () => {
  settingsHandlers(); server.use(http.get(path, () => HttpResponse.json(initial)), http.put(path, () => HttpResponse.json({ code: "General.ConcurrencyConflict" }, { status: 409 })));
  const app = mountSettings(platformManager, "/plataforma/asistente/configuracion?tab=operations");
  const reason = await screen.findByRole("textbox", { name: "Motivo del cambio" });
  fireEvent.change(reason, { target: { value: "No perder este motivo" } });
  await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
  expect(await screen.findByText("Otra persona cambió esto mientras lo editabas.")).toBeVisible();
  expect(reason).toHaveValue("No perder este motivo");
  expect(screen.getByRole("button", { name: "Ver lo nuevo" })).toBeVisible();
});

it("no adelanta la versión de otra pestaña cuando sus datos parten de una lectura diferente", async () => {
  settingsHandlers(); let saved = false;
  server.use(http.get(path, () => HttpResponse.json(initial)),
    http.get("/api/platform/assistant/settings", () => HttpResponse.json({ ...platformSettings(), version: saved ? 6 : 3 })),
    http.put(path, () => { saved = true; return HttpResponse.json({ ...initial, version: 5 }); }));
  const app = mountSettings(platformManager, "/plataforma/asistente/configuracion?tab=operations");
  const key = assistantSettingsKey({ userId: platformManager.id, access: platformManager.access, tenantId: platformManager.activeTenantId ?? null });
  const read = () => app.client.getQueryData<PlatformAssistantSettingsResponse>(key);
  const reason = await screen.findByRole("textbox", { name: "Motivo del cambio" });
  await waitFor(() => expect(read()?.version).toBe(3));
  const versions: number[] = [];
  const unsubscribe = app.client.getQueryCache().subscribe((event) => {
    if (JSON.stringify(event.query.queryKey) === JSON.stringify(key)) {
      const data = event.query.state.data as PlatformAssistantSettingsResponse | undefined;
      if (data) versions.push(data.version);
    }
  });
  try {
    fireEvent.change(reason, { target: { value: "Cambiar solo funcionamiento" } });
    await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(read()?.version).toBe(6));
    expect(versions).not.toContain(5);
  } finally { unsubscribe(); }
});
it("hereda el modelo configurado y permite quitar una excepción sin exigir otro modelo", async () => {
  settingsHandlers(); let received: unknown;
  server.use(http.get(path, () => HttpResponse.json({ ...initial, authoringModelId: "11111111-1111-4111-8111-111111111111" })), http.put(path, async ({ request }) => {
    received = await request.json(); return HttpResponse.json({ ...initial, version: 5 });
  }));
  const app = mountSettings(platformManager, "/plataforma/asistente/configuracion?tab=operations");
  const reason = await screen.findByRole("textbox", { name: "Motivo del cambio" });
  expect(screen.getAllByText("El modelo configurado").length).toBeGreaterThanOrEqual(2);
  await app.user.click(screen.getByRole("button", { name: /Preparar formularios y catálogos/u }));
  await app.user.click(await screen.findByRole("option", { name: /^El modelo configurado/u }));
  fireEvent.change(reason, { target: { value: "Volver a heredar el modelo" } });
  await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
  await waitFor(() => expect(received).toMatchObject({ authoringModelId: null, channelModelId: null, documentModelId: null }));
});
it("un valor inválido en Ajustes avanzados los abre, lo marca y no guarda", async () => {
  settingsHandlers(); let calls = 0;
  server.use(http.get(path, () => HttpResponse.json(initial)), http.put(path, () => { calls++; return HttpResponse.json({ ...initial, version: 5 }); }));
  const app = mountSettings(platformManager, "/plataforma/asistente/configuracion?tab=operations");
  const show = await screen.findByRole("button", { name: "Mostrar" });
  expect(screen.queryByRole("textbox", { name: /Espera del proveedor/u })).not.toBeInTheDocument();
  await app.user.click(show);
  const wait = screen.getByRole("textbox", { name: /Espera del proveedor/u });
  fireEvent.change(wait, { target: { value: "200" } });
  await app.user.click(screen.getByRole("button", { name: "Ocultar" }));
  fireEvent.change(screen.getByRole("textbox", { name: "Motivo del cambio" }), { target: { value: "Esperar más" } });
  await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
  await waitFor(() => expect(wait).toHaveFocus());
  expect(wait).toBeVisible(); expect(wait).toHaveAttribute("aria-invalid", "true"); expect(calls).toBe(0);
  expect(await axe(app.container)).toHaveNoViolations();
}, 10_000);
it("antes del primer guardado explica la herencia, y una clave ilegible pide reemplazarla", async () => {
  settingsHandlers(); server.use(http.get(path, () => HttpResponse.json({ ...initial, hasStoredPolicy: false, hasSpeechKey: true, maskedSpeechKeySuffix: "7890", isSpeechKeyUnreadable: true })));
  const app = mountSettings(platformManager, "/plataforma/asistente/configuracion?tab=operations");
  expect(await screen.findByText(/Las tareas sin un modelo propio usan el configurado/u)).toBeVisible();
  expect(screen.getByRole("alert")).toHaveTextContent("No pudimos leer la clave guardada.");
  expect(await axe(app.container)).toHaveNoViolations();
  await app.user.click(screen.getByRole("button", { name: /Clave de OpenAI/u }));
  await app.user.click(await screen.findByRole("option", { name: "Reemplazar" }));
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});
const page = "/plataforma/asistente/configuracion?tab=operations";
const reasonField = () => screen.findByRole("textbox", { name: "Motivo del cambio" });
it("un texto que no es número en los ajustes plegados los abre, y descartar lo limpia", async () => {
  settingsHandlers(); server.use(http.get(path, () => HttpResponse.json(initial)));
  const app = mountSettings(platformManager, page);
  fireEvent.change(await reasonField(), { target: { value: "Esperar más" } });
  await app.user.click(screen.getByRole("button", { name: "Mostrar" }));
  fireEvent.change(screen.getByRole("textbox", { name: /Espera del proveedor/u }), { target: { value: "abc" } });
  await app.user.click(screen.getByRole("button", { name: "Ocultar" }));
  await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
  await waitFor(() => expect(screen.getByRole("textbox", { name: /Espera del proveedor/u })).toHaveFocus());
  expect(app.client.getMutationCache().getAll()).toHaveLength(0);
  await app.user.click(screen.getByRole("button", { name: "Descartar cambios" }));
  expect(screen.getByRole("textbox", { name: /Espera del proveedor/u })).toHaveValue("30");
});
it("el motivo vacío, la clave con espacios y los rechazos del servidor se marcan en su campo", async () => {
  settingsHandlers(); let calls = 0;
  server.use(http.get(path, () => HttpResponse.json(initial)), http.put(path, () => { calls++; return HttpResponse.json({ code: "Validation.Failed", errors: { speechModel: ["Elegí otro modelo de transcripción."] } }, { status: 400 }); }));
  const app = mountSettings(platformManager, page); const reason = await reasonField();
  // Sin una clave guardada no hay nada que conservar ni quitar.
  await app.user.click(screen.getByRole("button", { name: "Clave de OpenAI Sin cambios" })); expect(screen.queryByRole("option", { name: "Quitar" })).not.toBeInTheDocument();
  await app.user.click(await screen.findByRole("option", { name: "Agregar" }));
  await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
  expect(await screen.findByText("Escribí el motivo.")).toBeVisible();
  fireEvent.change(reason, { target: { value: "Cambiar la clave" } });
  const key = screen.getByLabelText(/^Nueva clave/u); fireEvent.change(key, { target: { value: "clave con espacios" } });
  await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
  expect(await screen.findByText("Pegá la clave completa, sin espacios.")).toBeVisible(); expect(calls).toBe(0);
  fireEvent.change(key, { target: { value: "clave-de-prueba" } });
  await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
  expect(await screen.findByText("Elegí otro modelo de transcripción.")).toBeVisible(); expect(calls).toBe(1);
  expect(screen.getByLabelText(/^Nueva clave/u)).toHaveValue(""); expect(screen.getByText("La clave no se guardó. Volvé a cargarla.")).toBeVisible();
});
it("mientras guarda no deja editar, y «Ver lo nuevo» retira el aviso del conflicto", async () => {
  settingsHandlers(); let release!: () => void; const held = new Promise<void>((resolve) => { release = resolve; });
  server.use(http.get(path, () => HttpResponse.json(initial)), http.put(path, async () => { await held; return HttpResponse.json({ code: "General.ConcurrencyConflict" }, { status: 409 }); }));
  const app = mountSettings(platformManager, page); const reason = await reasonField();
  fireEvent.change(reason, { target: { value: "Cambiar" } });
  await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
  await waitFor(() => expect(reason).toBeDisabled());
  release();
  await app.user.click(await screen.findByRole("button", { name: "Ver lo nuevo" }));
  await app.user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Salir sin guardar" }));
  await waitFor(() => expect(screen.queryByText("Otra persona cambió esto mientras lo editabas.")).not.toBeInTheDocument());
  expect(await reasonField()).toHaveValue("");
});
it("un modelo dado de baja en una tarea se marca y no se guarda", async () => {
  settingsHandlers(); server.use(http.get(path, () => HttpResponse.json({ ...initial, channelModelId: firstModel.id })),
    http.get("/api/platform/assistant/models", () => HttpResponse.json({ items: [{ ...firstModel, isActive: false }], page: 1, pageSize: 10, totalCount: 1 })));
  const app = mountSettings(platformManager, page);
  fireEvent.change(await reasonField(), { target: { value: "Cambiar" } });
  expect(await screen.findByText("Este modelo ya no está activo o no admite la tarea. Elegí otro.")).toBeVisible();
  await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
  await waitFor(() => expect(screen.getByRole("button", { name: /^Conversaciones de WhatsApp/u })).toHaveFocus());
  expect(app.client.getMutationCache().getAll()).toHaveLength(0);
});
it("un modelo sin evaluar para la tarea lo avisa y se puede guardar igual", async () => {
  settingsHandlers(); let received: unknown;
  server.use(http.get(path, () => HttpResponse.json({ ...initial, evaluatedChannelModelId: firstModel.id })), http.put(path, async ({ request }) => { received = await request.json(); return HttpResponse.json({ ...initial, version: 5 }); }));
  const app = mountSettings(platformManager, page); const reason = await reasonField();
  await app.user.click(screen.getByRole("button", { name: /^Conversaciones de WhatsApp/u }));
  expect(await screen.findByRole("option", { name: new RegExp(`^${secondModel.name}`, "u") })).toHaveTextContent("Sin evaluar");
  await app.user.click(screen.getByRole("option", { name: new RegExp(`^${firstModel.name}`, "u") }));
  const notice = "Sin evaluar: todavía no pasó nuestras pruebas para esta tarea. Podés usarlo igual.";
  expect(screen.queryByText(notice)).not.toBeInTheDocument();
  await app.user.click(screen.getByRole("button", { name: /^Conversaciones de WhatsApp/u }));
  await app.user.click(await screen.findByRole("option", { name: new RegExp(`^${secondModel.name}`, "u") }));
  expect(screen.getByText(notice)).toBeVisible();
  fireEvent.change(reason, { target: { value: "Probar otro modelo" } });
  await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
  await waitFor(() => expect(received).toMatchObject({ channelModelId: secondModel.id }));
});
it("un modelo guardado nunca muestra su identificador: carga, avisa si la lista falla y se puede reintentar", async () => {
  settingsHandlers(); let release!: () => void; const held = new Promise<void>((resolve) => { release = resolve; }); let fails = true;
  server.use(http.get(path, () => HttpResponse.json({ ...initial, channelModelId: firstModel.id })),
    http.get("/api/platform/assistant/models", async () => { await held;
      return fails ? HttpResponse.json({ code: "Server.Error" }, { status: 500 }) : HttpResponse.json({ items: [firstModel], page: 1, pageSize: 10, totalCount: 1 }); }));
  const app = mountSettings(platformManager, page); await reasonField();
  const picker = screen.getByRole("button", { name: /^Conversaciones de WhatsApp/u });
  const speech = screen.getByRole("button", { name: /^Modelo de transcripción/u });
  expect(picker).toHaveTextContent("Cargando…"); expect(speech).toHaveTextContent("Cargando…");
  release();
  await waitFor(() => expect(picker).toHaveTextContent("Nombre sin cargar"));
  expect(speech).toHaveTextContent("Nombre sin cargar");
  expect(app.container).not.toHaveTextContent(firstModel.id); expect(app.container).not.toHaveTextContent(initial.speechModel!);
  expect(screen.getByRole("alert")).toBeVisible();
  fails = false;
  await app.user.click(screen.getByRole("button", { name: "Reintentar" }));
  await waitFor(() => expect(picker).toHaveTextContent(firstModel.name));
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});
it("busca por separado los modelos guardados que no vienen en la primera página, también el de transcripción", async () => {
  settingsHandlers();
  const speech = { ...secondModel, id: "33333333-3333-4333-8333-333333333333", name: "Transcripción de prueba", provider: "OpenAI" as const, providerModelId: initial.speechModel!,
    technical: { ...secondModel.technical!, supportsText: false } };
  const searches: (string | null)[] = [];
  server.use(http.get(path, () => HttpResponse.json({ ...initial, channelModelId: firstModel.id })),
    http.get("/api/platform/assistant/models", ({ request }) => {
      const search = new URL(request.url).searchParams.get("search"); searches.push(search);
      const items = search === null ? [secondModel] : [firstModel, speech].filter((model) => model.id === search || model.providerModelId === search);
      return HttpResponse.json({ items, page: 1, pageSize: 10, totalCount: items.length });
    }));
  mountSettings(platformManager, page); await reasonField();
  await waitFor(() => expect(screen.getByRole("button", { name: /^Modelo de transcripción/u })).toHaveTextContent("Transcripción de prueba"));
  expect(screen.getByRole("button", { name: /^Conversaciones de WhatsApp/u })).toHaveTextContent(firstModel.name);
  expect(searches).toEqual([null, firstModel.id, initial.speechModel]);
});
it("Modelos permitidos tampoco muestra identificadores mientras carga la lista", async () => {
  settingsHandlers(); server.use(http.get("/api/platform/assistant/models", () => new Promise<never>(() => undefined)));
  const app = mountSettings(platformManager, "/plataforma/asistente/configuracion?tab=allowed");
  expect(await screen.findByRole("button", { name: /^Modelo por defecto/u })).toHaveTextContent("Cargando…");
  expect(app.container).not.toHaveTextContent(firstModel.id); expect(app.container).not.toHaveTextContent("No disponible");
});
