import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { server } from "@/test/mocks/server";
import type { FormQuestionResponse } from "../api/types";
import { componentCountMinimumItems, useComponentCount } from "./useComponentCount";

const question = (index: number): FormQuestionResponse => ({ fieldId: `f-${index}`, type: "ShortText", label: `P${index}`, required: false, options: [] });
const questions = Array.from({ length: componentCountMinimumItems }, (_, index) => question(index));
const form = { id: "frm", version: 3, canPublish: true, questions, titles: [], whatsAppConnected: true };

function setup() {
  const counts: number[] = [];
  let next = 46;
  server.use(http.post("/api/organization/forms/frm/publication-checks", () => {
    counts.push(next);
    return HttpResponse.json({ componentCount: next++ });
  }));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  return { counts, wrapper };
}

describe("useComponentCount", () => {
  it("cuenta sin abrir «Publicar» y vuelve a contar con cada guardado del borrador", async () => {
    const { counts, wrapper } = setup();
    const { result, rerender } = renderHook(({ version }) => useComponentCount({ ...form, version }, false),
      { wrapper, initialProps: { version: 3 } });

    await waitFor(() => expect(result.current).toBe(46));
    rerender({ version: 3 });
    rerender({ version: 4 });
    await waitFor(() => expect(result.current).toBe(47));
    expect(counts).toEqual([46, 47]);
  });

  it("no pregunta si va solo por la app, sin WhatsApp, sin permiso de publicar o con pocas preguntas", async () => {
    const { counts, wrapper } = setup();
    renderHook(() => useComponentCount(form, true), { wrapper });
    renderHook(() => useComponentCount({ ...form, whatsAppConnected: false }, false), { wrapper });
    renderHook(() => useComponentCount({ ...form, canPublish: false }, false), { wrapper });
    renderHook(() => useComponentCount({ ...form, questions: questions.slice(1) }, false), { wrapper });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(counts).toEqual([]);
  });
});
