import { act } from "@testing-library/react";
import type { QueryClient } from "@tanstack/react-query";

/**
 * Vuelve a pedir todo, como al volver a la pestaña, y espera a que la pantalla se entere. TanStack le avisa en el turno siguiente
 * del reloj: sin esperarlo, la prueba mira la pantalla de antes y pasa aunque la relectura fallida se lleve lo escrito.
 */
export const rereadAll = (client: QueryClient): Promise<void> => act(async () => {
  await client.invalidateQueries();
  await new Promise((resolve) => setTimeout(resolve, 0));
});
