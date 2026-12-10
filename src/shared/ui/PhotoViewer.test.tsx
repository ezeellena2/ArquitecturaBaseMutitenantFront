import { focusManager } from "@tanstack/react-query";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { ApiError } from "@/shared/api/ApiError";
import { changeCulture, configureI18n } from "@/shared/i18n";
import { renderWithProviders } from "@/test/utils/renderWithProviders";
import { FileDownloadLink } from "./FileDownloadLink";
import { FileThumbnail } from "./FileThumbnail";
import { PhotoViewer, type ViewerPhoto } from "./PhotoViewer";

const photo = (id: string): ViewerPhoto => ({
  id, name: `foto-${id}.jpg`, size: 1024,
  takenAtUtc: "2026-12-08T12:30:00Z",
  content: { queryKey: ["private", id, "content"], load: async () => new Response(id) },
});

beforeAll(async () => {
  await configureI18n([
    { code: "es-AR", languageCode: "es", fallbackCulture: null, isEnabled: true, isDefault: true },
    { code: "en-US", languageCode: "en", fallbackCulture: "es-AR", isEnabled: true, isDefault: false },
  ]);
  await changeCulture("es-AR");
});

beforeEach(() => {
  let next = 1;
  vi.spyOn(URL, "createObjectURL").mockImplementation(() => `blob:private-${next++}`);
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
});
afterEach(() => { focusManager.setFocused(undefined); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

function Album({ photos }: { photos: ViewerPhoto[] }) {
  const [selectedId, select] = useState<string | null>(null);
  return <>
    <button onClick={() => select(photos[0].id)}>{"Abrir fotos"}</button>
    <PhotoViewer photos={photos} selectedId={selectedId} onSelect={select} onClose={() => select(null)} />
  </>;
}

describe("Archivos privados", () => {
  it("carga la miniatura cuando entra en vista y revoca al salir", async () => {
    let enterView: IntersectionObserverCallback | undefined;
    vi.stubGlobal("IntersectionObserver", class {
      constructor(callback: IntersectionObserverCallback) { enterView = callback; }
      observe() {}
      disconnect() {}
    });
    const load = vi.fn(async () => new Response("thumb"));
    const { unmount } = renderWithProviders(<FileThumbnail source={{ queryKey: ["thumb", "1"], load }} alt="" />);
    expect(load).not.toHaveBeenCalled();
    act(() => enterView?.([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver));
    await waitFor(() => expect(document.querySelector("img")).toHaveAttribute("src", "blob:private-1"));
    unmount();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:private-1");
  });

  it("navega con flechas, muestra los datos y devuelve el foco al cerrar con Escape", async () => {
    const user = userEvent.setup();
    renderWithProviders(<Album photos={[photo("1"), photo("2")]} />);
    const opener = screen.getByRole("button", { name: "Abrir fotos" });
    await user.click(opener);
    const dialog = await screen.findByRole("dialog", { name: "Fotos" });
    expect(await screen.findByRole("img", { name: "foto-1.jpg" })).toHaveAttribute("src", "blob:private-1");
    expect(within(dialog).getByText("Tamaño")).toBeInTheDocument();
    expect(within(dialog).getByText("Fecha")).toBeInTheDocument();
    expect(await axe(document.body)).toHaveNoViolations();

    await user.keyboard("{ArrowRight}");
    expect(await screen.findByRole("img", { name: "foto-2.jpg" })).toHaveAttribute("src", "blob:private-2");
    expect(within(dialog).getByText("2 de 2")).toBeInTheDocument();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:private-1");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(opener).toHaveFocus());
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:private-2");
  });

  it.each([
    [403, "Auth.Forbidden"],
    [404, "WhatsApp.Chat.FileNotFound"],
    [404, "Forms.Record.FileNotFound"],
  ])("revalida al volver a la pestaña y cierra el visor ante %i %s", async (status, code) => {
    const initial = photo("1");
    const load = vi.fn(initial.content.load).mockResolvedValueOnce(new Response("image"))
      .mockRejectedValueOnce(new ApiError(status, { code }));
    const { queryClient } = renderWithProviders(<Album photos={[{ ...initial, content: { ...initial.content, load } }]} />);
    queryClient.setQueryDefaults(initial.content.queryKey, { staleTime: 30_000 });
    const opener = screen.getByRole("button", { name: "Abrir fotos" });
    await userEvent.click(opener);
    await screen.findByRole("img", { name: "foto-1.jpg" });
    await act(async () => { focusManager.setFocused(false); focusManager.setFocused(true); });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(load).toHaveBeenCalledTimes(2);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:private-1");
    await waitFor(() => expect(opener).toHaveFocus());
  });

  it("descarga al pulsar con el nombre que trae Content-Disposition", async () => {
    const anchors: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      anchors.push(this.download);
    });
    const load = vi.fn(async () => new Response("contenido", {
      headers: { "Content-Disposition": "attachment; filename*=UTF-8''fachada%20lateral.jpg" },
    }));
    renderWithProviders(<FileDownloadLink source={{ queryKey: ["download", "1"], load }} fileName="foto.jpg" />);
    expect(load).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Descargar foto.jpg" }));
    await waitFor(() => expect(anchors).toEqual(["fachada lateral.jpg"]));
  });
});
