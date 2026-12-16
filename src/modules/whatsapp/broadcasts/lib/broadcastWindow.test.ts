import { describe, expect, it } from "vitest";
import { broadcastWindow } from "./broadcastWindow";

describe("Vigencia de una difusión", () => {
  const now = "2031-04-04T12:00:00Z";
  const start = "2031-04-04T23:00:00Z";

  it("toma el tope de Plataforma desde el inicio y acepta un límite menor o igual", () => {
    const maximum = "2031-04-05T02:00:00Z";
    expect(broadcastWindow(start, null, 3, now).end).toBe("2031-04-05T02:00:00.000Z");
    expect(broadcastWindow(start, maximum, 3, now).error).toBeNull();
    expect(broadcastWindow(start, "2031-04-05T01:00:00Z", 3, now).end).toBe("2031-04-05T01:00:00Z");
    expect(broadcastWindow(start, "2031-04-05T02:00:01Z", 3, now).error).toBe("end");
  });

  it("exige un inicio programado futuro y un cierre posterior incluso para envío inmediato", () => {
    expect(broadcastWindow(now, null, 1, now).error).toBe("start");
    expect(broadcastWindow(start, start, 1, now).error).toBe("end");
    expect(broadcastWindow(null, now, 1, now).error).toBe("end");
    expect(broadcastWindow(null, null, 1, now).end).toBe("2031-04-04T13:00:00.000Z");
  });
});
