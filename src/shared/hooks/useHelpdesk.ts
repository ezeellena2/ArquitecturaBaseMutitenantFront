import { useQueryClient } from "@tanstack/react-query";
import { serverErrorAction } from "@/shared/api/serverErrorAction";

/** Abre un pedido desde cualquier área sin importar el módulo opcional. Sin acceso no abre ni envía nada. */
export function useHelpdesk() {
  const client = useQueryClient();
  return { openRequest: () => serverErrorAction(client, undefined)?.onClick() };
}
