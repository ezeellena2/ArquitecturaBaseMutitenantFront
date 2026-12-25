import { useState } from "react";
import { fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "@/test/utils/renderWithProviders";
import { asPhone } from "@/test/utils/phone";
import type { FormEntryQuestion } from "../../api/types";
import type { EntryFiles } from "../../lib/recordForm";
import { RecordForm } from "../records/RecordForm";

const photo: FormEntryQuestion = {
  fieldId: "receipt", type: "Photo", label: "Foto del remito", required: true,
  minFiles: 1, maxFiles: 2, photoSource: "CameraOrGallery",
};

const jpeg = (name: string, body = "foto") => new File([body], name, { type: "image/jpeg" });

function Editor({ question = photo, progress }: { question?: FormEntryQuestion; progress?: number }) {
  const [files, setFiles] = useState<EntryFiles>({});
  return <RecordForm mode="entry" formId="order" entry={{ versionId: "v1", questions: [question], titles: [], maxFileBytes: 12 }}
    values={{}} onChange={() => {}} files={files} onFilesChange={setFiles}
    upload={progress === undefined ? undefined : { progress }} />;
}

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe("archivos en la carga web", () => {
  it("valida formato, peso y cantidad antes de aceptar archivos y conserva los ya adjuntados", async () => {
    const user = userEvent.setup();
    const { container } = renderWithProviders(<Editor />);
    const input = container.querySelector<HTMLInputElement>("input[type=file]:not([capture])")!;
    fireEvent.change(input, { target: { files: [new File(["a"], "sin-formato.txt", { type: "text/plain" })] } });
    expect(screen.getByRole("alert")).toHaveTextContent(/JPG o PNG/);

    fireEvent.change(input, { target: { files: [jpeg("grande.jpg", "0123456789ABC")] } });
    expect(await screen.findByRole("alert")).toHaveTextContent(/12\sB/);

    fireEvent.drop(screen.getByRole("group", { name: "Foto del remito" }), {
      dataTransfer: { files: [jpeg("remito.jpg")], types: ["Files"] },
    });
    expect(screen.getByRole("button", { name: "Quitar remito.jpg" })).toBeVisible();
    expect(screen.getByText("1 de 2")).toBeVisible();
    expect(within(screen.getByRole("listitem")).getByText(/^4\sB$/)).toBeVisible();

    fireEvent.change(input, { target: { files: [jpeg("segunda.jpg"), jpeg("tercera.jpg")] } });
    expect(screen.getByRole("alert")).toHaveTextContent(/2 fotos/);
    expect(screen.queryByRole("button", { name: "Quitar tercera.jpg" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Quitar remito.jpg" })).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Quitar remito.jpg" }));
    expect(screen.queryByRole("button", { name: "Quitar remito.jpg" })).not.toBeInTheDocument();
  });

  it("dice cuánto pesa cada documento recién elegido, al lado de su nombre", async () => {
    const { container } = renderWithProviders(<Editor question={{ ...photo, type: "Document", label: "Comprobantes", photoSource: undefined }} />);
    fireEvent.change(container.querySelector("input[type=file]")!, { target: { files: [
      new File(["12345"], "remito.pdf", { type: "application/pdf" }), new File(["123"], "factura.pdf", { type: "application/pdf" }),
    ] } });
    const [first, second] = screen.getAllByRole("listitem");
    expect(first).toHaveTextContent("remito.pdf");
    expect(await within(first!).findByText(/^5\sB$/)).toBeVisible();
    expect(second).toHaveTextContent("factura.pdf");
    expect(within(second!).getByText(/^3\sB$/)).toBeVisible();
  });

  it("usa primero la cámara en el teléfono, y Solo cámara elimina galería y arrastre", () => {
    asPhone();
    const { container, rerender } = renderWithProviders(<Editor />);
    const zone = screen.getByRole("region", { name: "Fotos y documentos" });
    const actions = within(zone).getAllByRole("button").map((button) => button.textContent);
    expect(actions.indexOf("Tomar foto")).toBeLessThan(actions.indexOf("Elegir de la galería"));
    expect(container.querySelector("input[capture]")).toHaveAttribute("capture", "environment");

    rerender(<Editor question={{ ...photo, photoSource: "CameraOnly" }} />);
    expect(within(zone).getByRole("button", { name: "Tomar foto" })).toBeVisible();
    expect(within(zone).queryByRole("button", { name: "Elegir de la galería" })).not.toBeInTheDocument();
    expect(container.querySelector("input[type=file]:not([capture])")).not.toBeInTheDocument();
    fireEvent.drop(zone, { dataTransfer: { files: [jpeg("galeria.jpg")], types: ["Files"] } });
    expect(within(zone).queryByRole("button", { name: "Quitar galeria.jpg" })).not.toBeInTheDocument();
  });

  it("reutiliza la vista previa, revoca al cerrar y al quitar, y muestra la barra de carga sin texto", async () => {
    let next = 0;
    vi.spyOn(URL, "createObjectURL").mockImplementation(() => `blob:local-${++next}`);
    const revoke = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    const user = userEvent.setup();
    const { container, unmount } = renderWithProviders(<Editor progress={0.64} />);
    fireEvent.change(container.querySelector("input[type=file]:not([capture])")!,
      { target: { files: [jpeg("remito.jpg")] } });
    const thumb = screen.getByRole("button", { name: /Ver remito.jpg/ });
    const thumbUrl = thumb.querySelector("img")?.getAttribute("src");
    expect(thumbUrl).toBeTruthy();
    await user.click(thumb);
    const dialog = await screen.findByRole("dialog", { name: "Fotos" });
    const previewUrl = within(dialog).getByRole("img", { name: "remito.jpg" }).getAttribute("src");
    expect(previewUrl).toBeTruthy();
    await user.keyboard("{Escape}");
    expect(revoke).toHaveBeenCalledWith(previewUrl);
    await user.click(screen.getByRole("button", { name: "Quitar remito.jpg" }));
    expect(revoke).toHaveBeenCalledWith(thumbUrl);
    const bar = screen.getByRole("progressbar", { name: "Enviando" });
    expect(bar).toHaveAttribute("value", "0.64");
    expect(bar).toBeEmptyDOMElement();
    unmount();
  });
});
