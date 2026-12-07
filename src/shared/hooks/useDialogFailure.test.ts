import { act, renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { ApiError } from "@/shared/api/ApiError";
import { useDialogFailure } from "./useDialogFailure";

const queryRoot = ["accounts"] as const;
const stateCodes = ["Users.User.InvalidTransition", "Legal.AccountDeletion.AlreadyPending"];
function setup(root: readonly string[] | null = queryRoot, options: { readonly notFound?: boolean } = {}) {
  const client = new QueryClient();
  const invalidate = vi.spyOn(client, "invalidateQueries");
  const onClose = vi.fn();
  const view = renderHook(() => useDialogFailure(onClose, root, stateCodes, options), {
    wrapper: ({ children }: { children: ReactNode }) => createElement(QueryClientProvider, { client }, children),
  });
  return { ...view, invalidate, onClose };
}

describe("useDialogFailure (E5)", () => {
  it.each(["General.ConcurrencyConflict", ...stateCodes])("%s invalida la raíz indicada al cerrar, también después de clear", (code) => {
    const { result, invalidate, onClose } = setup();
    const error = new ApiError(409, { code });
    act(() => result.current.fail(error));
    expect(result.current.failure).toBe(error);
    expect(invalidate).not.toHaveBeenCalled();
    act(() => result.current.clear());
    expect(result.current.failure).toBeUndefined();
    act(() => result.current.close());
    expect(invalidate).toHaveBeenCalledWith({ queryKey: queryRoot });
    expect(onClose).toHaveBeenCalledWith(true);
  });

  it.each([new ApiError(409, { code: "Other.Conflict" }), new ApiError(422, { code: stateCodes[0] }), ApiError.network(), new Error("bug")])("no relee por un error que no declara un cambio de estado (%s)", (error) => {
    const { result, invalidate, onClose } = setup();
    act(() => result.current.fail(error));
    expect(result.current.failure).toBe(error);
    act(() => result.current.close());
    expect(invalidate).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledWith(false);
  });

  // E17: dar de baja o borrar un formulario que otra persona borró responde 404, y la lista que lo mostraba quedó vieja.
  it("con notFound, un 404 es un conflicto: al cerrar relee la raíz; sin notFound, no", () => {
    const withNotFound = setup(queryRoot, { notFound: true });
    act(() => withNotFound.result.current.fail(new ApiError(404, { code: "Forms.Definition.NotFound" })));
    act(() => withNotFound.result.current.close());
    expect(withNotFound.invalidate).toHaveBeenCalledWith({ queryKey: queryRoot });
    expect(withNotFound.onClose).toHaveBeenCalledWith(true);

    const without = setup();
    act(() => without.result.current.fail(new ApiError(404, { code: "Forms.Definition.NotFound" })));
    act(() => without.result.current.close());
    expect(without.invalidate).not.toHaveBeenCalled();
    expect(without.onClose).toHaveBeenCalledWith(false);
  });

  it("closeSucceeded cierra sin marcar conflicto ni invalidar aunque antes haya fallado con 409", () => {
    const { result, invalidate, onClose } = setup();
    act(() => result.current.fail(new ApiError(409, { code: "General.ConcurrencyConflict" })));
    act(() => result.current.closeSucceeded());
    expect(invalidate).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledWith(false);
  });

  // KAN-129: quien relee por su cuenta (solo sin cambios sin guardar) recibe el conflicto y la raíz no se toca.
  it("sin raíz no invalida nada y avisa el conflicto a onClose", () => {
    const { result, invalidate, onClose } = setup(null);
    act(() => result.current.fail(new ApiError(409, { code: "General.ConcurrencyConflict" })));
    act(() => result.current.close());
    expect(invalidate).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledWith(true);
  });

  it("cerrar se lleva el error y el conflicto: el diálogo de una pantalla montada vuelve a abrir limpio", () => {
    const { result, invalidate, onClose } = setup();
    act(() => result.current.fail(new ApiError(409, { code: "General.ConcurrencyConflict" })));
    act(() => result.current.close());
    expect(onClose).toHaveBeenLastCalledWith(true);
    expect(result.current.failure).toBeUndefined();
    act(() => result.current.close());
    expect(onClose).toHaveBeenLastCalledWith(false);
    expect(invalidate).toHaveBeenCalledOnce();
  });
});
