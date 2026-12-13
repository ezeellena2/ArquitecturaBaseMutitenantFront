import { expect, it } from "vitest";
import { assistantAttachmentTypes, validateAssistantFiles } from "./assistantFiles";

it("acepta los formatos publicados y valida tamaño/cantidad recibidos antes del envío", () => {
  const limits = { maxAttachments: 2, maxAttachmentBytes: 4 };
  for (const mediaType of assistantAttachmentTypes) {
    const file = new File(["1234"], "fixture", { type: mediaType });
    expect(validateAssistantFiles([file], 1, limits)).toBeNull();
    expect(validateAssistantFiles([file], 2, limits)).toBe("tooMany");
    expect(validateAssistantFiles([new File(["12345"], "fixture", { type: mediaType })], 0, limits)).toBe("tooLarge");
  }
  expect(validateAssistantFiles([new File(["x"], "fixture", { type: "text/html" })], 0, limits)).toBe("invalidType");
});

it("distingue un Excel viejo, habilita autoría por permiso y admite un solo documento por mensaje", () => {
  const limits = { maxAttachments: 3, maxAttachmentBytes: 20 };
  const legacy = new File(["test"], "original.XLS", { type: "application/vnd.ms-excel" });
  const sheet = new File(["fixture"], "planilla.xlsx");
  const pdf = new File(["fixture"], "justificante.pdf", { type: "application/pdf" });
  expect(validateAssistantFiles([legacy], 0, limits, true)).toBe("legacySpreadsheet");
  expect(validateAssistantFiles([sheet], 0, limits)).toBe("invalidType");
  expect(validateAssistantFiles([sheet], 0, limits, true)).toBeNull();
  expect(validateAssistantFiles([sheet, pdf], 0, limits, true)).toBe("oneDocument");
  expect(validateAssistantFiles([pdf], 1, limits, true, true)).toBe("oneDocument");
});
