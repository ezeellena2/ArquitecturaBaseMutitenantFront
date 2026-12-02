import { createInstance } from "i18next";
import { beforeAll, describe, expect, it } from "vitest";
import es from "@/modules/whatsapp/locales/es/broadcasts.json";
import en from "@/modules/whatsapp/locales/en/broadcasts.json";
import { pauseReasonText } from "./broadcastText";

const translation = createInstance();
beforeAll(async () => {
  await translation.init({ lng: "es", resources: { es: { whatsapp: { broadcasts: es } }, en: { whatsapp: { broadcasts: en } } }, initAsync: false });
});
// Sin datos de la pausa no hay número ni fecha que formatear.
const format: Parameters<typeof pauseReasonText>[1] = { isLoading: false, formatPhone: (value) => value, formatDate: (value) => String(value) };

describe("pauseReasonText", () => {
  it("sin el motivo de la pausa dice que la frenó Meta, en los dos idiomas", () => {
    expect(pauseReasonText(null, format, translation.getFixedT("es"))).toBe("Meta detuvo el envío temporalmente");
    expect(pauseReasonText(null, format, translation.getFixedT("en"))).toBe("Meta temporarily paused sending");
  });
});
