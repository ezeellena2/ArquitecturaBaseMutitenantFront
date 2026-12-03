import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { server } from "@/test/mocks/server";
import { asPhone, cardData } from "@/test/utils/phone";
import { mountWhatsApp, whatsappMember, whatsappOwner } from "../../test/support";
import { carla, frameHandlers, martina, paged, unnamed, useNativeForms } from "../test/fixtures";
import { pickerName } from "@/test/picker";

beforeAll(async () => { await import("./ContactsPage"); await import("./ContactPage"); });
beforeEach(() => frameHandlers());
afterEach(() => vi.unstubAllGlobals());

const list = (items = [martina, unnamed, carla]) => ({ contacts: paged(items, 486), total: 486, accepting: 312 });

describe("Contactos", () => {
  it("muestra el resumen y lleva la búsqueda, la etiqueta y el consentimiento a la URL y a la consulta", async () => {
    const requests: URL[] = [];
    server.use(http.get("/api/organization/whatsapp/contacts", ({ request }) => { requests.push(new URL(request.url)); return HttpResponse.json(list()); }));
    const { container, router, user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/contactos");

    expect(await screen.findByRole("heading", { level: 1, name: "Contactos" })).toBeVisible();
    expect(await screen.findByText("486 contactos")).toBeVisible();
    expect(screen.getByText("312 aceptan promociones")).toBeVisible();
    expect(screen.getByRole("link", { name: "Martina López" })).toHaveAttribute("href", "/org/whatsapp/contactos/contact-martina");
    // Sin nombre, el número es el título. Tablero WA-Contactos (base de la 12): el número va en su columna y el
    // consentimiento, en una palabra con su punto, sin la línea de dónde salió.
    expect(screen.getByRole("link", { name: "0351 15-555-0192" })).toBeVisible();
    expect(screen.getByRole("columnheader", { name: "Número" })).toBeVisible();
    expect(screen.getByText("Se dio de baja")).toBeVisible();
    expect(screen.queryByText(/Por el bot/)).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    await user.click(screen.getByRole("button", { name: "Promociones: todas" }));
    await user.click(await screen.findByRole("option", { name: "Acepta" }));
    await waitFor(() => expect(router.state.location.search).toContain("consent=Accepted"));
    await waitFor(() => expect(requests.at(-1)?.searchParams.get("consent")).toBe("Accepted"));

    await user.click(screen.getByRole("button", { name: "Etiqueta: todas" }));
    await user.click(await screen.findByRole("option", { name: "Mayorista" }));
    await waitFor(() => expect(router.state.location.search).toContain("tag=Mayorista"));
    await waitFor(() => expect(requests.at(-1)?.searchParams.get("tag")).toBe("Mayorista"));
    expect(requests.at(-1)?.searchParams.get("consent")).toBe("Accepted");
    // 264: el orden de siempre de la lista viaja, y el encabezado lo invierte y vuelve a la página 1.
    expect(requests.at(-1)?.searchParams.get("sort")).toBe("name");
    await user.click(screen.getByRole("button", { name: "Última conversación" }));
    await waitFor(() => expect(requests.at(-1)?.searchParams.get("sort")).toBe("-lastConversationAtUtc"));
    expect(router.state.location.search).toContain("sort=-lastConversationAtUtc");
    expect(screen.getByRole("button", { name: "Ordenar por: Última conversación, más reciente primero" })).toBeInTheDocument();
  });

  it("sin «Atender clientes» no se ve, y con el módulo apagado no existe", async () => {
    const contacts = vi.fn(() => HttpResponse.json(list()));
    server.use(http.get("/api/organization/whatsapp/contacts", contacts));
    const view = mountWhatsApp(whatsappMember("whatsapp.broadcasts"), "/org/whatsapp/contactos");
    expect(await screen.findByText("No tenés permiso.")).toBeVisible();
    expect(screen.getByRole("heading", { level: 1, name: "Contactos" })).toBeVisible();
    view.unmount();

    mountWhatsApp({ ...whatsappOwner, features: [] }, "/org/whatsapp/contactos");
    expect(await screen.findByRole("heading", { name: "No encontramos esta página" })).toBeVisible();
    expect(contacts).not.toHaveBeenCalled();
  });

  it("a 390 px es la lista de la app con «Importar» en la barra", async () => {
    asPhone();
    server.use(http.get("/api/organization/whatsapp/contacts", () => HttpResponse.json(list())));
    const { container, user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/contactos");
    const row = await screen.findByRole("link", { name: /Martina López/ });
    expect(row).toHaveAttribute("href", "/org/whatsapp/contactos/contact-martina");
    // M-Filas-Base2 (M-WA-Contactos, 263): una tarjeta con el número, las promociones, las etiquetas y la última conversación.
    expect(cardData(row.closest("li")!).map(([label]) => label)).toEqual(["Número", "Promociones", "Etiquetas", "Última conversación"]);
    expect(row.closest("li")!.textContent).not.toContain("·");
    expect(screen.getByRole("button", { name: "Filtros" })).toBeVisible();
    expect(await axe(container)).toHaveNoViolations();
    await user.click(screen.getByRole("button", { name: "Importar" }));
    expect(await screen.findByRole("dialog", { name: "Importar contactos" })).toBeVisible();
  });
});

describe("Importar contactos", () => {
  const file = () => new File(["Nombre,Teléfono"], "clientes-mayoristas.xlsx", { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });

  it("muestra la vista previa con las filas que no entran y reintenta la importación con la misma clave", async () => {
    await useNativeForms();
    const keys: (string | null)[] = [];
    const sentTags: (string | null)[] = [];
    let attempts = 0;
    server.use(
      http.get("/api/organization/whatsapp/contacts", () => HttpResponse.json(list())),
      http.post("/api/organization/whatsapp/contacts/import/preview", () => HttpResponse.json({ rows: 48, new: 41, updated: 7, acceptingPromotions: 0,
        rejected: paged([{ row: 12, reason: "«11 5555» no es un teléfono" }, { row: 27, reason: "Falta el teléfono" }, { row: 33, reason: "El teléfono está repetido en el archivo" }]) })),
      http.post("/api/organization/whatsapp/contacts/import", async ({ request }) => {
        keys.push(request.headers.get("Idempotency-Key"));
        sentTags.push((await request.formData()).get("tag") as string | null);
        attempts++;
        return attempts === 1 ? HttpResponse.error() : HttpResponse.json({ imported: 48, updated: 7, rejected: paged([]) });
      }),
    );
    const { user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/contactos");
    await user.click(await screen.findByRole("button", { name: "Importar contactos" }));
    const dialog = await screen.findByRole("dialog", { name: "Importar contactos" });
    await user.upload(within(dialog).getByLabelText(/Archivo/), file());

    expect(await within(dialog).findByText("48 contactos: 41 nuevos y 7 que ya estaban")).toBeVisible();
    expect(within(dialog).getByText("3 filas")).toBeVisible();
    expect(within(dialog).getByText("Fila 27")).toBeVisible();
    expect(within(dialog).getByText("Falta el teléfono")).toBeVisible();
    expect(await axe(dialog)).toHaveNoViolations();

    await user.click(within(dialog).getByRole("button", { name: pickerName("Etiqueta para todos") }));
    await user.click(await screen.findByRole("option", { name: "Mayorista" }));
    await user.click(within(dialog).getByRole("button", { name: "Importar 48 contactos" }));
    // Sin conexión: el aviso común ofrece «Reintentar», que repite el envío con la misma clave (el aviso queda fuera del
    // diálogo, que bloquea el puntero en el resto de la página).
    fireEvent.click(await screen.findByRole("button", { name: "Reintentar" }));
    expect(await screen.findByText("Importamos 48 contactos.")).toBeVisible();
    expect(keys).toHaveLength(2);
    expect(keys[0]).toBeTruthy();
    expect(keys[1]).toBe(keys[0]);
    expect(sentTags).toEqual(["Mayorista", "Mayorista"]);
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Importar contactos" })).not.toBeInTheDocument());
  });

  // D10 (decisión del usuario): «Etiqueta para todos» también puede crear una etiqueta; si existe igual sin distinguir
  // mayúsculas, se elige la que existe.
  it("al importar crea la etiqueta para todos; con «Mayorista» existente, «mayorista» no ofrece crear", async () => {
    await useNativeForms();
    const sentTags: (string | null)[] = [];
    server.use(
      http.get("/api/organization/whatsapp/contacts", () => HttpResponse.json(list())),
      http.post("/api/organization/whatsapp/contacts/import/preview", () => HttpResponse.json({ rows: 2, new: 2, updated: 0, acceptingPromotions: 0, rejected: paged([]) })),
      http.post("/api/organization/whatsapp/contacts/import", async ({ request }) => {
        sentTags.push((await request.formData()).get("tag") as string | null);
        return HttpResponse.json({ imported: 2, updated: 0, rejected: paged([]) });
      }),
    );
    const { user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/contactos");
    await user.click(await screen.findByRole("button", { name: "Importar contactos" }));
    const dialog = await screen.findByRole("dialog", { name: "Importar contactos" });
    await user.upload(within(dialog).getByLabelText(/Archivo/), file());
    const tag = within(dialog).getByRole("button", { name: pickerName("Etiqueta para todos") });
    await user.click(tag);
    const search = await screen.findByRole("combobox", { name: "Buscar en Etiqueta para todos" });
    await user.type(search, "mayorista");
    expect(await screen.findByRole("option", { name: "Mayorista" })).toBeVisible();
    expect(screen.queryByRole("option", { name: /^Crear/ })).not.toBeInTheDocument();
    await user.clear(search);
    await user.type(search, "VIP Oro");
    await user.click(await screen.findByRole("option", { name: "Crear «VIP Oro»" }));
    expect(tag).toHaveTextContent("VIP Oro");
    await user.click(await within(dialog).findByRole("button", { name: "Importar 2 contactos" }));
    await waitFor(() => expect(sentTags).toEqual(["VIP Oro"]));
  });

  it("un archivo que no sirve queda en su campo", async () => {
    await useNativeForms();
    server.use(
      http.get("/api/organization/whatsapp/contacts", () => HttpResponse.json(list())),
      http.post("/api/organization/whatsapp/contacts/import/preview", () => HttpResponse.json(
        { status: 400, code: "WhatsApp.Import.InvalidFile", detail: "El archivo tiene que ser un .xlsx o un .csv como el ejemplo." }, { status: 400 })),
    );
    const { user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/contactos");
    await user.click(await screen.findByRole("button", { name: "Importar contactos" }));
    const dialog = await screen.findByRole("dialog", { name: "Importar contactos" });
    const input = within(dialog).getByLabelText(/Archivo/);
    await user.upload(input, new File(["x"], "fotos.xlsx"));
    expect(await within(dialog).findByText("El archivo tiene que ser un .xlsx o un .csv como el ejemplo.")).toBeVisible();
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(within(dialog).getByRole("button", { name: "Importar contactos" })).toBeEnabled();
  });

  it("con acceptingPromotions > 0 muestra casilla desmarcada, se reinicia al cambiar de archivo y manda consentConfirmed", async () => {
    await useNativeForms();
    const calls: { key: string | null; consent: FormDataEntryValue | null }[] = [];
    let previewCall = 0;
    server.use(
      http.get("/api/organization/whatsapp/contacts", () => HttpResponse.json(list())),
      http.post("/api/organization/whatsapp/contacts/import/preview", () => {
        previewCall += 1;
        return HttpResponse.json({
          rows: 48, new: 41, updated: 7, acceptingPromotions: previewCall === 2 ? 0 : 31, rejected: paged([]),
        });
      }),
      http.post("/api/organization/whatsapp/contacts/import", async ({ request }) => {
        const form = await request.formData();
        calls.push({ key: request.headers.get("Idempotency-Key"), consent: form.get("consentConfirmed") });
        return calls.length === 1
          ? HttpResponse.json({ code: "General.ConcurrencyConflict" }, { status: 409 })
          : HttpResponse.json({ imported: 48, updated: 7, rejected: paged([]) });
      }),
    );
    const { user } = mountWhatsApp(whatsappOwner, "/org/whatsapp/contactos");
    await user.click(await screen.findByRole("button", { name: "Importar contactos" }));
    const dialog = await screen.findByRole("dialog", { name: "Importar contactos" });
    await user.upload(within(dialog).getByLabelText(/Archivo/), file());

    const checkbox = await within(dialog).findByRole("checkbox", { name: "Las 31 personas con «Sí» aceptaron recibir promociones de Empresa A" });
    expect(checkbox).not.toBeChecked();
    expect(await axe(dialog)).toHaveNoViolations();

    await user.click(checkbox);
    expect(checkbox).toBeChecked();

    // Cambiar de archivo oculta si acceptingPromotions === 0 y vuelve desmarcada si el nuevo vuelve a tener.
    await user.upload(within(dialog).getByLabelText(/Archivo/), new File(["Nombre,Teléfono"], "sin-si.xlsx"));
    await waitFor(() => expect(within(dialog).queryByRole("checkbox")).not.toBeInTheDocument());

    await user.upload(within(dialog).getByLabelText(/Archivo/), new File(["Nombre,Teléfono"], "con-si.xlsx"));
    const resetCheckbox = await within(dialog).findByRole("checkbox", { name: "Las 31 personas con «Sí» aceptaron recibir promociones de Empresa A" });
    expect(resetCheckbox).not.toBeChecked();

    // Cambiar consentConfirmed genera otra clave de idempotencia (`sameImport`).
    await user.click(within(dialog).getByRole("button", { name: "Importar 48 contactos" }));
    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0]?.consent).toBe("false");

    await user.click(resetCheckbox);
    await user.click(within(dialog).getByRole("button", { name: "Importar 48 contactos" }));
    expect(await screen.findByText("Importamos 48 contactos.")).toBeVisible();
    expect(calls).toHaveLength(2);
    expect(calls[1]?.consent).toBe("true");
    expect(calls[1]?.key).not.toBe(calls[0]?.key);
  });
});
