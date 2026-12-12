import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ApiError } from "@/shared/api/ApiError";
import { changedEntryQuestions, useEntryServerErrors } from "./useEntryServerErrors";

const rejected = new ApiError(400, {
  status: 400,
  code: "Request.Invalid",
  errors: {
    "questions.photo": ["El archivo no es una imagen."],
    "questions.block.0.supplier": ["La opción ya no está."],
    title: ["No es de una pregunta."],
  },
});

describe("los errores del servidor por pregunta en una carga", () => {
  it("se van solo al cambiar su pregunta o su bloque, y avisan cuando no queda ninguno", () => {
    const { result } = renderHook(() => useEntryServerErrors(rejected));
    expect(Object.keys(result.current.errors)).toEqual(["questions.photo", "questions.block.0.supplier"]);

    let empty = true;
    act(() => { empty = result.current.clear(changedEntryQuestions({ notes: "a" }, { notes: "ab" })); });
    expect(empty).toBe(false);
    expect(Object.keys(result.current.errors)).toEqual(["questions.photo", "questions.block.0.supplier"]);

    act(() => { empty = result.current.clear(changedEntryQuestions({ block: [] }, { block: [{}] })); });
    expect(empty).toBe(false);
    expect(Object.keys(result.current.errors)).toEqual(["questions.photo"]);

    act(() => { empty = result.current.clear(["photo"]); });
    expect(empty).toBe(true);
    expect(result.current.hasErrors).toBe(false);
  });

  it("una respuesta nueva del servidor vuelve a mostrar todos sus errores", () => {
    const { result, rerender } = renderHook(({ error }) => useEntryServerErrors(error), { initialProps: { error: rejected } });
    act(() => { result.current.clear(["photo"]); });
    expect(Object.keys(result.current.errors)).toEqual(["questions.block.0.supplier"]);

    rerender({ error: new ApiError(400, rejected.problem) });
    expect(Object.keys(result.current.errors)).toEqual(["questions.photo", "questions.block.0.supplier"]);
  });
});
