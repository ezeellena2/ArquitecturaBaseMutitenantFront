import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { ApiError } from "@/shared/api/ApiError";
import { useFileUpload } from "./useFileUpload";

function wrapper() {
  const client = new QueryClient();
  return ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe("useFileUpload", () => {
  it("valida el tamaño y conserva la clave solo para el mismo archivo y el mismo texto", async () => {
    const send = vi.fn(async (_input: { file: File; text: string }, _key: string) => { throw ApiError.network(); });
    const { result } = renderHook(() => useFileUpload<{ file: File; text: string }, never>({
      send, files: (input) => [input.file], maximumBytes: () => 2, sameOperation: (a, b) => a.text === b.text,
    }), { wrapper: wrapper() });
    const file = new File(["x"], "foto.jpg");
    const anotherFile = new File(["y"], "foto.jpg");
    const tooLarge = new File(["xxx"], "foto.jpg");

    await act(() => result.current.start({ file: tooLarge, text: "uno" }));
    expect(result.current.exceededLimit).toBe(2);
    expect(send).not.toHaveBeenCalled();
    for (const input of [{ file, text: "uno" }, { file, text: "uno" }, { file, text: "dos" }, { file: anotherFile, text: "dos" }]) {
      await act(() => result.current.start(input));
    }
    expect(send).toHaveBeenCalledTimes(4);
    const keys = send.mock.calls.map(([, key]) => key);
    expect(keys[1]).toBe(keys[0]);
    expect(keys[2]).not.toBe(keys[1]);
    expect(keys[3]).not.toBe(keys[2]);
    expect(result.current.exceededLimit).toBeNull();
    await waitFor(() => expect(result.current.error).toMatchObject({ isNetworkError: true }));
  });

  it("muestra progreso, evita doble envío y cancela sin presentar un error", async () => {
    const entered = vi.fn();
    const { result } = renderHook(() => useFileUpload({
      files: (input: { file: File }) => [input.file],
      maximumBytes: () => 2,
      sameOperation: () => true,
      send: (_input, _key, { signal, onProgress }) => {
        entered();
        onProgress(0.5);
        return new Promise<string>((_resolve, reject) => {
          signal.addEventListener("abort", () => reject(signal.reason), { once: true });
        });
      },
    }), { wrapper: wrapper() });
    const input = { file: new File(["x"], "foto.jpg") };
    let pending: Promise<string | undefined> | undefined;
    act(() => { pending = result.current.start(input); });
    await waitFor(() => expect(result.current.progress).toBe(0.5));
    await act(() => result.current.start(input));
    expect(entered).toHaveBeenCalledTimes(1);
    await act(async () => { result.current.cancel(); await pending; });
    await waitFor(() => expect(result.current.isUploading).toBe(false));
    expect(result.current.error).toBeNull();
    expect(result.current.progress).toBeNull();
  });

  it("corta un multipart, conserva la clave al repetirlo y la renueva tras el éxito o un 400", async () => {
    type Input = { files: File[]; answers: string };
    const send = vi.fn<(input: Input, key: string, controls: { signal: AbortSignal }) => Promise<unknown>>()
      .mockImplementationOnce((_input, _key, { signal }) => new Promise((_resolve, reject) => {
        signal.addEventListener("abort", () => reject(signal.reason), { once: true });
      }))
      .mockResolvedValueOnce({ recordId: "record-1" })
      .mockRejectedValueOnce(new ApiError(400, {}))
      .mockResolvedValueOnce({ recordId: "record-2" });
    const { result } = renderHook(() => useFileUpload({
      files: (input: Input) => input.files,
      maximumBytes: () => 3,
      sameOperation: (previous, next) => previous.answers === next.answers,
      send,
    }), { wrapper: wrapper() });
    const files = [new File(["a"], "uno.jpg"), new File(["bb"], "dos.jpg")];
    const input = { files, answers: "[]" };
    await act(() => result.current.start({ ...input, files: [...files, files[0]] }));
    expect(result.current.exceededLimit).toBe(3);
    expect(send).not.toHaveBeenCalled();

    let pending: Promise<unknown> | undefined;
    act(() => { pending = result.current.start(input); });
    await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    await act(async () => { result.current.cancel(); await pending; });
    expect(result.current.error).toBeNull();
    await act(() => result.current.start({ files: [...files], answers: "[]" }));
    await act(() => result.current.start({ files: [], answers: "[]" }));
    expect(result.current.error).toMatchObject({ status: 400 });
    await act(() => result.current.start({ files: [], answers: "[]" }));
    const keys = send.mock.calls.map(([, key]) => key);
    expect(keys[1]).toBe(keys[0]);
    expect(keys[2]).not.toBe(keys[1]);
    expect(keys[3]).not.toBe(keys[2]);
  });
});
