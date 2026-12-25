import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeAll, expect, it } from "vitest";
import { axe } from "vitest-axe";
import type { UpdatePlatformAssistantSettingsRequest } from "../api/types";
import { server } from "@/test/mocks/server";
import { mountSettings, platformManager, platformSettings, settingsHandlers } from "./settingsTestSupport";

const page = "/plataforma/asistente/configuracion";
const settingsPath = "/api/platform/assistant/settings";
const initial = () => ({
  ...platformSettings(), maxReplyLength: 600, maxRepliesPerDay: 30, maxFormOffersPerDay: 50,
});
const fields = {
  length: "Largo máximo de la respuesta",
  replies: "Respuestas por conversación y día",
  offers: "Formularios que ofrece por conversación y día",
};

beforeAll(async () => { await import("./PlatformAssistantSettingsPage"); });

it("muestra los tres máximos y guarda juntos los valores dentro de sus rangos", async () => {
  settingsHandlers(undefined, initial());
  const updates: UpdatePlatformAssistantSettingsRequest[] = [];
  server.use(http.put(settingsPath, async ({ request }) => {
    updates.push(await request.json() as UpdatePlatformAssistantSettingsRequest);
    return HttpResponse.json({ version: 21 });
  }));
  const app = mountSettings(platformManager, `${page}?tab=retention`);
  const section = await screen.findByRole("region", { name: "Máximos del asistente de WhatsApp" });
  const length = within(section).getByRole("textbox", { name: fields.length });
  const replies = within(section).getByRole("textbox", { name: fields.replies });
  const offers = within(section).getByRole("textbox", { name: fields.offers });
  await waitFor(() => expect(offers).toHaveValue("50"));
  expect(length).toHaveValue("600");
  expect(replies).toHaveValue("30");

  for (const outside of ["0", "51"]) {
    fireEvent.change(offers, { target: { value: outside } });
    await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    expect(await within(section).findByText("Ingresá un número entero de 1 a 50.")).toBeVisible();
    expect(updates).toHaveLength(0);
  }

  fireEvent.change(length, { target: { value: "750" } });
  fireEvent.change(replies, { target: { value: "25" } });
  fireEvent.change(offers, { target: { value: "1" } });
  await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
  await waitFor(() => expect(updates).toHaveLength(1));
  expect(updates[0]).toMatchObject({ maxReplyLength: 750, maxRepliesPerDay: 25, maxFormOffersPerDay: 1, version: 20 });
  expect(await axe(app.container)).toHaveNoViolations();
});

it("conserva los valores editados tras el 409 y adopta los tres máximos al elegir Ver lo nuevo", async () => {
  settingsHandlers(undefined, initial());
  const updates: UpdatePlatformAssistantSettingsRequest[] = [];
  let stored = initial();
  server.use(http.get(settingsPath, () => HttpResponse.json(stored)), http.put(settingsPath, async ({ request }) => {
    updates.push(await request.json() as UpdatePlatformAssistantSettingsRequest);
    if (updates.length === 1) {
      stored = { ...stored, maxReplyLength: 700, maxRepliesPerDay: 40, maxFormOffersPerDay: 35, version: 31 };
      return HttpResponse.json({ code: "General.ConcurrencyConflict" }, { status: 409 });
    }
    return HttpResponse.json({ version: 32 });
  }));
  const app = mountSettings(platformManager, `${page}?tab=retention`);
  const offers = await screen.findByRole("textbox", { name: fields.offers });
  await waitFor(() => expect(offers).toHaveValue("50"));
  fireEvent.change(offers, { target: { value: "45" } });
  await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
  expect(await screen.findByText("Otra persona cambió esto mientras lo editabas.")).toBeVisible();
  expect(offers).toHaveValue("45");
  await app.user.click(screen.getByRole("button", { name: "Ver lo nuevo" }));
  const dialog = await screen.findByRole("dialog");
  await app.user.click(within(dialog).getByRole("button", { name: "Salir sin guardar" }));
  const freshOffers = await screen.findByRole("textbox", { name: fields.offers });
  await waitFor(() => expect(freshOffers).toHaveValue("35"));
  expect(screen.getByRole("textbox", { name: fields.length })).toHaveValue("700");
  expect(screen.getByRole("textbox", { name: fields.replies })).toHaveValue("40");
  fireEvent.change(freshOffers, { target: { value: "50" } });
  await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
  await waitFor(() => expect(updates).toHaveLength(2));
  expect(updates[1]).toMatchObject({ maxReplyLength: 700, maxRepliesPerDay: 40, maxFormOffersPerDay: 50, version: 31 });
});

it("muestra las consultas a la vez y las guarda dentro de sus rangos (KAN-708)", async () => {
  settingsHandlers(undefined, { ...initial(), maxConcurrentTurnsPerOrganization: 10, maxConcurrentPlatformKeyTurns: 50 });
  const updates: UpdatePlatformAssistantSettingsRequest[] = [];
  server.use(http.put(settingsPath, async ({ request }) => {
    updates.push(await request.json() as UpdatePlatformAssistantSettingsRequest);
    return HttpResponse.json({ version: 21 });
  }));
  const app = mountSettings(platformManager, `${page}?tab=limits`);
  const section = await screen.findByRole("region", { name: "Consultas a la vez" });
  const perOrganization = within(section).getByRole("textbox", { name: "Por organización" });
  const platformKey = within(section).getByRole("textbox", { name: "Con la clave de Plataforma, entre todas" });
  await waitFor(() => expect(perOrganization).toHaveValue("10"));
  expect(platformKey).toHaveValue("50");

  fireEvent.change(perOrganization, { target: { value: "0" } });
  await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
  expect(await within(section).findByText(/^Ingresá un número entero de 1 a \d/u)).toBeVisible();
  expect(updates).toHaveLength(0);

  fireEvent.change(perOrganization, { target: { value: "3" } });
  fireEvent.change(platformKey, { target: { value: "5" } });
  await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
  await waitFor(() => expect(updates).toHaveLength(1));
  expect(updates[0]).toMatchObject({ maxConcurrentTurnsPerOrganization: 3, maxConcurrentPlatformKeyTurns: 5 });
});

it("sin los topes en la respuesta (un back anterior) no muestra la sección ni los manda", async () => {
  settingsHandlers(undefined, initial());
  mountSettings(platformManager, `${page}?tab=limits`);
  await screen.findByRole("region", { name: "Presupuestos" });
  expect(screen.queryByRole("region", { name: "Consultas a la vez" })).not.toBeInTheDocument();
});

it.each([["limits", "Consultas por persona por día", "999999999999", "2.147.483.647"], ["retention", "Días sin actividad para borrar una conversación", "31", "30"]])(
  "al pasarse del máximo en %s, el error lo dice", async (tab, label, typed, maximum) => {
    settingsHandlers();
    const app = mountSettings(platformManager, `${page}?tab=${tab}`);
    const field = await screen.findByRole("textbox", { name: label });
    await waitFor(() => expect(field).not.toHaveValue(""));
    fireEvent.change(field, { target: { value: typed } });
    await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    expect(await screen.findByText(`Ingresá un número entero de 1 a ${maximum}.`)).toBeVisible();
  }, 15_000);
