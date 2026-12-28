import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse } from "msw";
import { expect, vi } from "vitest";

/** Límite de una consulta con espera indicada por la API. */
export const rateLimited = () => HttpResponse.json(
  { code: "Security.RateLimit.Exceeded", retryAfter: 42 },
  { status: 429, headers: { "Retry-After": "42" } },
);

/** Avanza solo el reloj de la cuenta y deja el reintento manual a cargo de cada pantalla. */
export async function waitForManualRetry(start: () => void | Promise<void>) {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "performance"] });
  try {
    await start();
    const waiting = await screen.findByRole("button", { name: "Reintentá en 0:42" });
    expect(waiting).toBeDisabled();
    await userEvent.click(waiting);
    act(() => { vi.advanceTimersByTime(41_000); });
    expect(screen.getByRole("button", { name: "Reintentá en 0:01" })).toBeDisabled();
    act(() => { vi.advanceTimersByTime(1000); });
    const retry = screen.getByRole("button", { name: "Reintentar" });
    expect(retry).toBeEnabled();
    return retry;
  } finally {
    vi.useRealTimers();
  }
}
