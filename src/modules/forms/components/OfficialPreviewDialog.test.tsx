import { act, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as serverClock from "@/shared/time/serverClock";
import { axe } from "vitest-axe";
import { server } from "@/test/mocks/server";
import { asPhone } from "@/test/utils/phone";
import type { FormDetailResponse, FormPreviewLinkResponse } from "../api/types";
import { computeOfficialPreviewFrame, safeOfficialPreviewUrl } from "../lib/officialPreview";
import { formsMember, mountForms } from "../test/support";

const formPublisher = formsMember(["forms.read", "forms.manage", "forms.publish"]);
const formReader = formsMember(["forms.read"]);

function withViewport(width: number, height: number, phone = width < 768): () => void {
  const prevWidth = window.innerWidth;
  const prevHeight = window.innerHeight;
  Object.defineProperty(window, "innerWidth", { configurable: true, writable: true, value: width });
  Object.defineProperty(window, "innerHeight", { configurable: true, writable: true, value: height });
  const restorePhone = phone
    ? (() => {
        vi.stubGlobal("matchMedia", (query: string) => ({
          matches: query === "(max-width: 767px)" || (width < 360 && query === "(max-width: 359px)"),
          media: query,
          onchange: null,
          addEventListener: () => {},
          removeEventListener: () => {},
          addListener: () => {},
          removeListener: () => {},
          dispatchEvent: () => false,
        }));
        return () => vi.unstubAllGlobals();
      })()
    : () => {};
  window.dispatchEvent(new Event("resize"));
  return () => {
    Object.defineProperty(window, "innerWidth", { configurable: true, writable: true, value: prevWidth });
    Object.defineProperty(window, "innerHeight", { configurable: true, writable: true, value: prevHeight });
    restorePhone();
    window.dispatchEvent(new Event("resize"));
  };
}

function makeForm(extra: Partial<FormDetailResponse> = {}): FormDetailResponse {
  return {
    id: "f-visita",
    name: "Visita a cliente",
    prefix: "VIS",
    prefixLocked: true,
    audience: "Employees",
    submitLabel: "Enviar",
    questions: [
      {
        fieldId: "q-cliente",
        type: "ShortText",
        label: "Cliente",
        help: null,
        required: true,
        maxLength: null,
        decimals: null,
        minSelections: null,
        maxSelections: null,
        catalogId: null,
        presentation: null,
        options: [],
      },
    ],
    titles: [],
    activeVersion: { id: "v4", number: 4, publishedAtUtc: "2026-09-27T13:30:00Z" },
    publication: { id: "pub-4", state: "Published", versionNumber: 4 },
    canManage: true,
    canPublish: true,
    hasConnectedNumber: true,
    hasRecords: false,
    modifiedAtUtc: "2026-09-27T13:38:00Z",
    modifiedBy: "Lucía Fernández",
    version: 4,
    ...extra,
  };
}

const previewUrl = "https://business.facebook.com/wa/manage/flows/99887766/preview/?token=abc&interactive=true&flow_action=navigate";

beforeAll(async () => {
  await import("../pages/FormPage");
  await import("../pages/FormEditorPage");
});

beforeEach(() => {
  server.use(http.get("/api/organization/whatsapp/untaken", () => HttpResponse.json({ customers: 0, internal: null })));
});

describe("OfficialPreviewDialog + «Ver vista oficial» (E14 · F6)", () => {
  it("sin versión publicada no muestra «Ver vista oficial» en escritorio ni en el ⋮ del teléfono", async () => {
    server.use(
      http.get("/api/organization/forms/f-visita", () =>
        HttpResponse.json(makeForm({ activeVersion: null, publication: null, prefixLocked: false })),
      ),
    );

    const desktop = mountForms(formPublisher, "/org/formularios/f-visita");
    await screen.findByRole("heading", { level: 1, name: "Visita a cliente" });
    expect(screen.queryByRole("button", { name: "Ver vista oficial" })).not.toBeInTheDocument();
    desktop.unmount();

    const restorePhone = asPhone();
    try {
      const mobile = mountForms(formPublisher, "/org/formularios/f-visita");
      await screen.findByRole("heading", { level: 1, name: "Visita a cliente" });
      expect(screen.queryByRole("button", { name: "Acciones de Visita a cliente" })).not.toBeInTheDocument();
      mobile.unmount();
    } finally {
      restorePhone();
    }
  });

  it("muestra «Ver vista oficial» con versión publicada (también en solo lectura), escala el marco 480 × 840 sin cortes a 1440, 390 y 320, valida https: y pasa axe", async () => {
    expect(safeOfficialPreviewUrl(previewUrl)).toBe(previewUrl);
    expect(safeOfficialPreviewUrl("javascript:alert(1)")).toBeNull();
    expect(safeOfficialPreviewUrl("data:text/html,<script>alert(1)</script>")).toBeNull();
    expect(safeOfficialPreviewUrl("http://business.facebook.com/wa/flows")).toBeNull();
    expect(safeOfficialPreviewUrl("https://admin:secret@business.facebook.com/wa/flows")).toBeNull();
    expect(safeOfficialPreviewUrl("")).toBeNull();

    // Cálculo geométrico a 1440×900, 390×844, 320×844 y pantalla baja 320×568.
    const at1440 = computeOfficialPreviewFrame({ viewportWidth: 1440, viewportHeight: 900, phone: false });
    expect(at1440).toEqual({ width: 360, height: 630, scale: 0.75 });

    const at390 = computeOfficialPreviewFrame({ viewportWidth: 390, viewportHeight: 844, phone: true });
    expect(at390.width).toBe(358);
    expect(at390.height).toBe(627);
    expect(at390.scale).toBeCloseTo(358 / 480, 4);

    const at320 = computeOfficialPreviewFrame({ viewportWidth: 320, viewportHeight: 844, phone: true });
    expect(at320).toEqual({ width: 288, height: 504, scale: 0.6 });

    const atShort320 = computeOfficialPreviewFrame({ viewportWidth: 320, viewportHeight: 568, phone: true });
    expect(atShort320.width).toBeLessThanOrEqual(288);
    expect(atShort320.height).toBeLessThanOrEqual(400);

    let releasePreview!: () => void;
    const gate = new Promise<void>((resolve) => {
      releasePreview = resolve;
    });

    server.use(
      http.get("/api/organization/forms/f-visita", () =>
        HttpResponse.json(makeForm({ canManage: false, canPublish: false })),
      ),
      http.get("/api/organization/forms/f-visita/versions/v4/preview", async () => {
        await gate;
        return HttpResponse.json<FormPreviewLinkResponse>({
          url: previewUrl,
          expiresAtUtc: "2099-12-31T23:59:59Z",
        });
      }),
    );

    // 1) Escritorio a 1440 × 900 en solo lectura (`s24` + `FRM-Vista-Oficial` s0/s1).
    const restore1440 = withViewport(1440, 900, false);
    try {
      const { user, container, unmount } = mountForms(formReader, "/org/formularios/f-visita");
      await screen.findByRole("heading", { level: 1, name: "Visita a cliente" });
      await user.click(screen.getByRole("button", { name: "Ver vista oficial" }));

      const dlg = await screen.findByRole("dialog", { name: "Vista oficial · versión 4" });
      expect(within(dlg).getByText("Cargando la vista de WhatsApp…")).toBeVisible();
      expect(within(dlg).queryByRole("link", { name: "Abrir en otra pestaña" })).not.toBeInTheDocument();
      expect(within(dlg).getAllByRole("button", { name: "Cerrar" }).length).toBeGreaterThanOrEqual(1);

      const frame1440 = dlg.querySelector<HTMLElement>("[data-slot='official-preview-frame']");
      expect(frame1440?.style.width).toBe("360px");
      expect(frame1440?.style.height).toBe("630px");

      releasePreview();
      const iframe = await within(dlg).findByTitle("Vista oficial de WhatsApp · versión 4");
      expect(iframe).toHaveAttribute("src", previewUrl);
      expect(iframe).toHaveAttribute("width", "480");
      expect(iframe).toHaveAttribute("height", "840");
      expect(iframe).toHaveAttribute("referrerpolicy", "no-referrer");
      expect((iframe as HTMLElement).style.transform).toBe("scale(0.75)");

      const newTab = within(dlg).getByRole("link", { name: "Abrir en otra pestaña" });
      expect(newTab).toHaveAttribute("href", previewUrl);
      expect(newTab).toHaveAttribute("target", "_blank");
      expect(newTab).toHaveAttribute("rel", "noopener noreferrer");

      expect(await axe(container)).toHaveNoViolations();
      unmount();
    } finally {
      restore1440();
    }

    // 2) Teléfono a 390 × 844 (`M-FRM-Editor` s3 -> `M-FRM-Vista-Oficial` s1) y devolución de foco al ⋮.
    const restore390 = withViewport(390, 844, true);
    try {
      const mobile390 = mountForms(formPublisher, "/org/formularios/f-visita");
      await screen.findByRole("heading", { level: 1, name: "Visita a cliente" });

      const moreBtn = screen.getByRole("button", { name: "Acciones de Visita a cliente" });
      await mobile390.user.click(moreBtn);
      const actionMenu = await screen.findByRole("menu", { name: "Acciones de Visita a cliente" });
      await mobile390.user.click(within(actionMenu).getByRole("menuitem", { name: "Ver vista oficial" }));

      const dlg390 = await screen.findByRole("dialog", { name: "Vista oficial" });
      expect(within(dlg390).getByText("Versión 4")).toBeVisible();
      await within(dlg390).findByTitle("Vista oficial de WhatsApp · versión 4");
      const frame390 = dlg390.querySelector<HTMLElement>("[data-slot='official-preview-frame']");
      expect(frame390?.style.width).toBe("358px");
      expect(frame390?.style.height).toBe("627px");
      expect(await axe(mobile390.container)).toHaveNoViolations();

      await mobile390.user.click(within(dlg390).getByRole("button", { name: "Cerrar" }));
      await waitFor(() => expect(screen.queryByRole("dialog", { name: "Vista oficial" })).not.toBeInTheDocument());
      expect(document.activeElement).toBe(moreBtn);
      mobile390.unmount();
    } finally {
      restore390();
    }

    // 3) Teléfono chico a 320 × 844 sin cortes y pasando axe.
    const restore320 = withViewport(320, 844, true);
    try {
      const mobile320 = mountForms(formPublisher, "/org/formularios/f-visita");
      await screen.findByRole("heading", { level: 1, name: "Visita a cliente" });
      await mobile320.user.click(screen.getByRole("button", { name: "Acciones de Visita a cliente" }));
      const menu320 = await screen.findByRole("menu", { name: "Acciones de Visita a cliente" });
      await mobile320.user.click(within(menu320).getByRole("menuitem", { name: "Ver vista oficial" }));

      const dlg320 = await screen.findByRole("dialog", { name: "Vista oficial" });
      await within(dlg320).findByTitle("Vista oficial de WhatsApp · versión 4");
      const frame320 = dlg320.querySelector<HTMLElement>("[data-slot='official-preview-frame']");
      expect(frame320?.style.width).toBe("288px");
      expect(frame320?.style.height).toBe("504px");
      expect(await axe(mobile320.container)).toHaveNoViolations();
      mobile320.unmount();
    } finally {
      restore320();
    }
  });

  it("cancela el pedido en vuelo al cerrar el diálogo (AbortSignal)", async () => {
    let capturedSignal: AbortSignal | undefined;

    server.use(
      http.get("/api/organization/forms/f-visita", () => HttpResponse.json(makeForm())),
      http.get("/api/organization/forms/f-visita/versions/v4/preview", async ({ request }) => {
        capturedSignal = request.signal;
        await new Promise<void>((_, reject) => {
          request.signal.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")), { once: true });
        });
        return HttpResponse.json<FormPreviewLinkResponse>({
          url: previewUrl,
          expiresAtUtc: "2099-12-31T23:59:59Z",
        });
      }),
    );

    const { user } = mountForms(formPublisher, "/org/formularios/f-visita");
    await screen.findByRole("heading", { level: 1, name: "Visita a cliente" });
    await user.click(screen.getByRole("button", { name: "Ver vista oficial" }));

    const dlg = await screen.findByRole("dialog", { name: "Vista oficial · versión 4" });
    expect(within(dlg).getByText("Cargando la vista de WhatsApp…")).toBeVisible();
    await waitFor(() => expect(capturedSignal).toBeDefined());
    expect(capturedSignal?.aborted).toBe(false);

    // Cerrar con el botón del pie cancela inmediatamente el pedido en vuelo.
    const footerClose = within(dlg)
      .getAllByRole("button", { name: "Cerrar" })
      .find((btn) => btn.dataset.slot !== "dialog-close")!;
    await user.click(footerClose);

    await waitFor(() => expect(capturedSignal?.aborted).toBe(true));
  });

  it("marca la vista como vencida al cumplirse expiresAtUtc, desmonta el iframe y permite «Cargarla de nuevo»", async () => {
    let calls = 0;
    const expiresAt = Math.ceil(serverClock.now()) + 60_000;

    server.use(
      http.get("/api/organization/forms/f-visita", () => HttpResponse.json(makeForm())),
      http.get("/api/organization/forms/f-visita/versions/v4/preview", () => {
        calls += 1;
        if (calls === 1) {
          return HttpResponse.json<FormPreviewLinkResponse>({
            url: previewUrl,
            expiresAtUtc: new Date(expiresAt).toISOString(),
          });
        }
        return HttpResponse.json<FormPreviewLinkResponse>({
          url: `${previewUrl}&round=2`,
          expiresAtUtc: "2099-12-31T23:59:59Z",
        });
      }),
    );

    const { user, container } = mountForms(formPublisher, "/org/formularios/f-visita");
    await screen.findByRole("heading", { level: 1, name: "Visita a cliente" });
    const clock = vi.spyOn(serverClock, "now").mockReturnValue(expiresAt - 60_000);
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"], shouldAdvanceTime: true });
    let dlg: HTMLElement;
    try {
      await user.click(screen.getByRole("button", { name: "Ver vista oficial" }));
      dlg = await screen.findByRole("dialog", { name: "Vista oficial · versión 4" });
      const frame = await within(dlg).findByTitle("Vista oficial de WhatsApp · versión 4");
      expect(frame).toBeInTheDocument();

      // El temporizador despierta medio milisegundo antes según el reloj del servidor.
      clock.mockReturnValue(expiresAt - 0.5);
      await act(async () => { await vi.advanceTimersByTimeAsync(60_000); });
      expect(frame).toBeInTheDocument();
      clock.mockReturnValue(expiresAt);
      await act(async () => { await vi.advanceTimersByTimeAsync(1); });
    } finally {
      vi.useRealTimers();
      clock.mockRestore();
    }

    expect(await within(dlg).findByText("La vista oficial venció.")).toBeVisible();
    expect(within(dlg).queryByTitle("Vista oficial de WhatsApp · versión 4")).not.toBeInTheDocument();
    expect(within(dlg).queryByRole("link", { name: "Abrir en otra pestaña" })).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    await user.click(within(dlg).getByRole("button", { name: "Cargarla de nuevo" }));
    const reloadedIframe = await within(dlg).findByTitle("Vista oficial de WhatsApp · versión 4");
    expect(reloadedIframe).toHaveAttribute("src", `${previewUrl}&round=2`);
    expect(calls).toBe(2);
  });

  it("maneja PreviewUnavailable (503), NotAvailable (404), TooManyCalls (429 con Retry-After), fallo de red y URLs hostiles", async () => {
    let scenario: "503" | "404" | "429" | "network" | "hostile" | "ok" = "503";

    server.use(
      http.get("/api/organization/forms/f-visita", () => HttpResponse.json(makeForm())),
      http.get("/api/organization/forms/f-visita/versions/v4/preview", () => {
        if (scenario === "503") {
          return HttpResponse.json(
            {
              status: 503,
              code: "WhatsApp.Flow.PreviewUnavailable",
              title: "No disponible",
              detail: "WhatsApp no respondió. Probá de nuevo.",
            },
            { status: 503 },
          );
        }
        if (scenario === "404") {
          return HttpResponse.json(
            {
              status: 404,
              code: "Forms.Preview.NotAvailable",
              title: "No disponible",
              detail: "Esta versión no tiene vista oficial.",
            },
            { status: 404 },
          );
        }
        if (scenario === "429") {
          return HttpResponse.json(
            {
              status: 429,
              code: "Forms.Meta.TooManyCalls",
              title: "Muchas consultas",
              detail: "Consultamos a WhatsApp muchas veces seguidas. Probá en un momento.",
            },
            { status: 429, headers: { "Retry-After": "15" } },
          );
        }
        if (scenario === "network") {
          return HttpResponse.error();
        }
        if (scenario === "hostile") {
          return HttpResponse.json<FormPreviewLinkResponse>({
            url: "javascript:alert(document.cookie)",
            expiresAtUtc: "2099-12-31T23:59:59Z",
          });
        }
        return HttpResponse.json<FormPreviewLinkResponse>({
          url: previewUrl,
          expiresAtUtc: "2099-12-31T23:59:59Z",
        });
      }),
    );

    const { user, container } = mountForms(formPublisher, "/org/formularios/f-visita");
    await screen.findByRole("heading", { level: 1, name: "Visita a cliente" });
    await user.click(screen.getByRole("button", { name: "Ver vista oficial" }));

    const dlg = await screen.findByRole("dialog", { name: "Vista oficial · versión 4" });
    expect(await within(dlg).findByText("No pudimos cargar la vista de WhatsApp.")).toBeVisible();
    expect(await axe(container)).toHaveNoViolations();

    scenario = "404";
    await user.click(within(dlg).getByRole("button", { name: "Cargarla de nuevo" }));
    expect(await within(dlg).findByText("Esta versión no tiene vista oficial.")).toBeVisible();

    scenario = "network";
    await user.click(within(dlg).getByRole("button", { name: "Cargarla de nuevo" }));
    expect(await within(dlg).findByText("No pudimos cargar la vista de WhatsApp.")).toBeVisible();

    scenario = "hostile";
    await user.click(within(dlg).getByRole("button", { name: "Cargarla de nuevo" }));
    expect(await within(dlg).findByText("No pudimos cargar la vista de WhatsApp.")).toBeVisible();
    expect(within(dlg).queryByTitle("Vista oficial de WhatsApp · versión 4")).not.toBeInTheDocument();
    expect(within(dlg).queryByRole("link", { name: "Abrir en otra pestaña" })).not.toBeInTheDocument();

    scenario = "429";
    await user.click(within(dlg).getByRole("button", { name: "Cargarla de nuevo" }));
    expect(await within(dlg).findByText("Consultamos a WhatsApp muchas veces seguidas. Probá en un momento.")).toBeVisible();
    const rateLimitedReload = within(dlg).getByRole("button", { name: "Cargarla de nuevo" });
    expect(rateLimitedReload).toHaveAttribute("aria-disabled", "true");
  });
});
