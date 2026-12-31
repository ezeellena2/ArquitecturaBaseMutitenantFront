import { useLayoutEffect } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { toastError, toastErrorWithCode, Toaster } from "@/shared/ui/sonner";
import { resetBetweenTests } from "./isolation";

describe("resetBetweenTests", () => {
  // sonner guarda los avisos fuera de React y, al montar otro Toaster, vuelve a mostrar los que siguen abiertos: sin
  // cerrarlos entre pruebas, el aviso de una prueba aparece en la siguiente.
  it("los avisos de una prueba no quedan para la siguiente", async () => {
    toastError("Quedó de la prueba anterior.");
    await resetBetweenTests();

    render(<Toaster />);
    toastError("Es de esta prueba.");

    // El Toaster muestra los avisos en orden: cuando aparece el de esta prueba, ya habría aparecido el anterior.
    expect(await screen.findByText("Es de esta prueba.")).toBeInTheDocument();
    expect(screen.queryByText("Quedó de la prueba anterior.")).not.toBeInTheDocument();
  });

  it.each(["Reportar", "Cerrar"])("termina la salida de Sonner antes de desmontar al pulsar %s", async action => {
    // Al finalizar cleanup el DOM siempre está vacío. Inspeccionamos el instante previo a quitar el Toaster.
    const beforeUnmount = vi.fn();
    function Screen() {
      useLayoutEffect(() => () => {
        beforeUnmount(document.querySelector("[data-sonner-toast]"));
      }, []);
      return <Toaster />;
    }
    render(<Screen />);
    toastErrorWithCode("No se pudo guardar.", { label: "Copiar código", onClick: vi.fn() },
      { label: "Reportar", onClick: vi.fn() });
    const report = await screen.findByRole("button", { name: "Reportar" });
    const notice = report.closest("[data-sonner-toast]")!;
    fireEvent.click(action === "Reportar" ? report : notice.querySelector("[data-close-button]")!);
    expect(notice).toHaveAttribute("data-removed", "true");

    // Comprobá el orden real de los afterEach del setup y de Testing Library.
    onTestFinished(() => { expect(beforeUnmount).toHaveBeenCalledExactlyOnceWith(null); });
  });
});
