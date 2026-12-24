import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { expect, it } from "vitest";
import { AppChromeProvider } from "@/shared/ui/app/AppChrome";
import { AssistantProposalReturn, assistantProposalQueryKey } from "@/shared/assistant-actions";

function Where() {
  const location = useLocation();
  return <output>{JSON.stringify([location.pathname, location.search, location.state])}</output>;
}

function mount({ phone = false, entry = "/org/roles?proposal=p-1", conversationId = "c-1" as string | null } = {}) {
  const client = new QueryClient();
  client.setQueryData(assistantProposalQueryKey("p-1"), { id: "p-1", conversationId: conversationId ?? undefined });
  return render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[entry]}>
    <AppChromeProvider value={{ phone, parent: null, subtitle: null, hideBottomNav: () => {} }}>
      <Routes>
        <Route path="/org/roles" element={<AssistantProposalReturn />} />
        <Route path="*" element={<Where />} />
      </Routes>
    </AppChromeProvider>
  </MemoryRouter></QueryClientProvider>);
}

it.each([[false, "/org"], [true, "/org/asistente"]])("lleva al Asistente con la conversación de la propuesta fuera de la dirección; teléfono %s", async (phone, path) => {
  mount({ phone });
  await userEvent.click(screen.getByRole("link", { name: "Volver al Asistente" }));
  expect(JSON.parse(screen.getByRole("status").textContent ?? "")).toEqual([path, "", { assistantConversationId: "c-1" }]);
});

it.each([
  ["la propuesta no la trae", { conversationId: null }],
  ["la propuesta ya no está en la dirección", { entry: "/org/roles" }],
])("si %s, lleva al Asistente sin pedir ninguna", async (_, options) => {
  mount(options);
  await userEvent.click(screen.getByRole("link", { name: "Volver al Asistente" }));
  expect(JSON.parse(screen.getByRole("status").textContent ?? "")).toEqual(["/org", "", null]);
});
