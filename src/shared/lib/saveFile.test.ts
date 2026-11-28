import { afterEach, describe, expect, it, vi } from "vitest";
import { contentDispositionFileName, saveBlobAs, saveResponseAs } from "./saveFile";

const originalCreate = URL.createObjectURL;
const originalRevoke = URL.revokeObjectURL;

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  URL.createObjectURL = originalCreate;
  URL.revokeObjectURL = originalRevoke;
});

/** La URL del Blob es siempre la misma; cada clic deja el nombre que se descargó y comprueba que el enlace está en la página. */
function stubDownloads() {
  const downloads: string[] = [];
  URL.createObjectURL = vi.fn(() => "blob:archivo");
  URL.revokeObjectURL = vi.fn();
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
    expect(this.isConnected).toBe(true);
    downloads.push(this.download);
  });
  return { downloads, click };
}

describe("saveBlobAs", () => {
  it("descarga con el nombre limpio y, sin señal, libera la URL a los 60 s sin dejar el enlace en la página", async () => {
    vi.useFakeTimers();
    const { downloads } = stubDownloads();
    saveBlobAs(new Blob(["x"]), "carpeta/\\archivo\u0001.txt");
    expect(downloads).toEqual(["carpeta__archivo_.txt"]);
    expect(document.querySelector('a[href="blob:archivo"]')).toBeNull();
    await vi.advanceTimersByTimeAsync(59_999);
    expect(URL.revokeObjectURL).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(URL.revokeObjectURL).toHaveBeenCalledExactlyOnceWith("blob:archivo");
  });

  it("con la señal ya abortada no crea la URL ni descarga", () => {
    const { click } = stubDownloads();
    const controller = new AbortController();
    controller.abort();
    expect(() => saveBlobAs(new Blob(["x"]), "a.pdf", { signal: controller.signal })).toThrow(expect.objectContaining({ name: "AbortError" }));
    expect(URL.createObjectURL).not.toHaveBeenCalled();
    expect(click).not.toHaveBeenCalled();
  });

  it("abortar después de la descarga libera la URL enseguida, una sola vez y sin dejar el plazo", () => {
    vi.useFakeTimers();
    stubDownloads();
    const controller = new AbortController();
    saveBlobAs(new Blob(["x"]), "a.pdf", { signal: controller.signal });
    expect(URL.revokeObjectURL).not.toHaveBeenCalled();
    controller.abort();
    controller.abort();
    expect(URL.revokeObjectURL).toHaveBeenCalledExactlyOnceWith("blob:archivo");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("si el clic falla, saca el enlace y libera la URL enseguida, sin dejar el plazo", () => {
    vi.useFakeTimers();
    stubDownloads().click.mockImplementation(() => { throw new Error("click failed"); });
    expect(() => saveBlobAs(new Blob(["x"]), "a.pdf")).toThrow("click failed");
    expect(URL.revokeObjectURL).toHaveBeenCalledExactlyOnceWith("blob:archivo");
    expect(document.querySelector('a[href="blob:archivo"]')).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("contentDispositionFileName", () => {
  it("prioriza filename*=UTF-8'' sobre filename= cuando hay «%» o acentos", () => {
    expect(contentDispositionFileName(
      'attachment; filename="Descuentos 10%.xlsx"; filename*=UTF-8\'\'Descuentos%2010%25.xlsx',
      "respaldo.xlsx",
    )).toBe("Descuentos 10%.xlsx");
    expect(contentDispositionFileName(
      "attachment; filename=Categor_as.xlsx; filename*=UTF-8''Categor%C3%ADas.xlsx",
      "respaldo.xlsx",
    )).toBe("Categorías.xlsx");
  });

  it("acepta filename= plano con «%» literal sin lanzar URIError", () => {
    expect(contentDispositionFileName('attachment; filename="Descuentos 10%.xlsx"', "respaldo.xlsx")).toBe("Descuentos 10%.xlsx");
    expect(contentDispositionFileName("attachment; filename=proveedores-plantilla.xlsx", "respaldo.xlsx")).toBe("proveedores-plantilla.xlsx");
  });

  it("limpia barras o caracteres de control y cae al respaldo si falta el nombre", () => {
    expect(contentDispositionFileName("attachment; filename*=UTF-8''%E0%A4%A; filename=\"carpeta/archivo.xlsx\"", "respaldo.xlsx")).toBe("carpeta_archivo.xlsx");
    expect(contentDispositionFileName(null, "respaldo.xlsx")).toBe("respaldo.xlsx");
    expect(contentDispositionFileName("attachment", "respaldo.xlsx")).toBe("respaldo.xlsx");
  });
});

describe("saveResponseAs", () => {
  it("descarga la respuesta usando el nombre decodificado de Content-Disposition", async () => {
    const { downloads } = stubDownloads();
    const response = new Response(new Blob(["xlsx"]), {
      headers: { "Content-Disposition": "attachment; filename=Categor_as.xlsx; filename*=UTF-8''Categor%C3%ADas.xlsx" },
    });
    await saveResponseAs(response, "respaldo.xlsx");
    expect(downloads).toEqual(["Categorías.xlsx"]);
  });

  it("si la señal se aborta mientras se lee el Blob, no crea la URL", async () => {
    stubDownloads();
    const controller = new AbortController();
    let release!: (blob: Blob) => void;
    const response = new Response("xlsx");
    vi.spyOn(response, "blob").mockReturnValue(new Promise((resolve) => { release = resolve; }));
    const download = saveResponseAs(response, "respaldo.xlsx", { signal: controller.signal });
    controller.abort();
    release(new Blob(["xlsx"]));
    await expect(download).rejects.toMatchObject({ name: "AbortError" });
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });
});
