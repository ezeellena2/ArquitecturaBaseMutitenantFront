import { expect, it } from "vitest";
import { http, HttpResponse } from "msw";
import { server } from "@/test/mocks/server";
import { updateAssistantOperations, type UpdateAssistantOperations } from "./operations";

it("preserva revisión, motivo y la acción de quitar sin reenviar una clave", async () => {
  const request: UpdateAssistantOperations = { version: 17, reason: "Cambiar política de prueba", authoringModelId: null, channelModelId: null, documentModelId: null,
    speechModel: "test-transcriber", speechKeyAction: "clear", speechApiKey: null, turnTimeoutSeconds: 180, providerTimeoutSeconds: 30,
    uploadConcurrencyLimit: 4, uploadQueueLimit: 8, uploadQueuePerOrganization: 2, uploadBodyTimeoutSeconds: 120 };
  server.use(http.put("/api/platform/assistant/operations", async ({ request: sent }) => {
    expect(sent.headers.get("Idempotency-Key")).toBe("same-operation");
    expect(await sent.json()).toEqual(request);
    return HttpResponse.json({ ...request, version: 18, hasSpeechKey: false, maskedSpeechKeySuffix: null });
  }));
  const response = await updateAssistantOperations(request, "same-operation", new AbortController().signal);
  expect(response.version).toBe(18);
  expect(response.hasSpeechKey).toBe(false);
});
