import { describe, expect, it } from "vitest";
import { publicationPollDelayMs } from "./formPublication";

describe("publicationPollDelayMs", () => {
  it("consulta al segundo y después cada vez más espaciado, hasta 30 s, como las otras pantallas", () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7, 50].map(publicationPollDelayMs)).toEqual([
      1_000, 1_000, 2_000, 4_000, 8_000, 16_000, 30_000, 30_000, 30_000,
    ]);
    // Una publicación pendiente toda una hora no llega a 150 consultas, contra las 3.600 de una por segundo.
    let elapsed = 0;
    let polls = 0;
    while (elapsed < 3_600_000) elapsed += publicationPollDelayMs(++polls);
    expect(polls).toBeLessThan(150);
  });
});
