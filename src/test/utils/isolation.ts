import { cleanup, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { dismissLegalHold } from "@/auth/legalHold";
import { clearAccessError } from "@/shared/api/accessErrorStore";

/// Lo que una prueba deja en módulos compartidos y la siguiente no tiene que ver:
/// - el bloqueo de la vista (403 de una consulta principal, términos nuevos) vive en un store del módulo: primero se
///   desmonta lo de la prueba; si no, al limpiar la pantalla bloqueada vuelve a montarse, repite la consulta y publica
///   de nuevo;
/// - los avisos: sonner los guarda fuera de React y, al montar el Toaster de la prueba siguiente, vuelve a mostrar los
///   que siguen abiertos (los rojos no se van solos y los demás duran más que una prueba).
export async function resetBetweenTests(): Promise<void> {
  // Sonner termina de retirar cada aviso con un temporizador que sobrevive al desmontaje.
  // Esperamos solo los que ya están saliendo, con el Toaster y la ventana todavía disponibles.
  const exiting = '[data-sonner-toast][data-removed="true"]';
  try {
    if (document.querySelector(exiting)) {
      await waitFor(() => {
        if (document.querySelector(exiting)) throw new Error("Sonner todavía está retirando un aviso.");
      });
    }
  } finally {
    dismissLegalHold();
    cleanup();
    clearAccessError();
    toast.dismiss();
  }
}
