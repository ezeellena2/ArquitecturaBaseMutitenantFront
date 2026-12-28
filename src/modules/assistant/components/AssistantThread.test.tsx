import { AssistantRuntimeProvider, useExternalStoreRuntime, type ThreadMessageLike } from "@assistant-ui/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createInstance } from "i18next";
import { I18nextProvider } from "react-i18next";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import es from "@/modules/assistant/locales/es/assistant.json";
import type { AssistantMessageChoiceResponse, AssistantMessageResponse } from "@/modules/assistant/api/types";
import { createQueryClient } from "@/shared/api/queryClient";
import { AssistantThread } from "./AssistantThread";

beforeEach(() => { Element.prototype.scrollTo = vi.fn(); });

function ThreadHarness({ messages, onSelectChoice }: {
  messages: readonly AssistantMessageResponse[];
  onSelectChoice?: (choice: AssistantMessageChoiceResponse) => void;
}) {
  const client = createQueryClient({ queries: { retry: false } });
  const runtime = useExternalStoreRuntime<AssistantMessageResponse>({
    messages,
    convertMessage: (message): ThreadMessageLike => ({
      id: message.id,
      role: message.role,
      content: message.text,
      createdAt: new Date(message.createdAtUtc),
      status: message.role === "assistant" ? { type: "complete", reason: "stop" } : undefined,
    }),
    onNew: async () => undefined,
  });
  return (
    <QueryClientProvider client={client}>
      <AssistantRuntimeProvider runtime={runtime}>
        <AssistantThread
          turn={null}
          turnPending={false}
          messages={messages}
          links={{ scope: { access: "business", tenantId: "t1", userId: "u1" }, hasPermission: () => true }}
          pending={false}
          canConfigure={false}
          onDownload={vi.fn()}
          onSelectChoice={onSelectChoice}
        />
      </AssistantRuntimeProvider>
    </QueryClientProvider>
  );
}

describe("AssistantThread · fuentes Ver… y opciones", () => {
  it("muestra hasta tres enlaces Ver… con ruta válida, omite los que no tienen ruta y permite elegir una opción", async () => {
    const i18n = createInstance();
    await i18n.init({ lng: "es", resources: { es: { assistant: es } } });
    const onSelectChoice = vi.fn();
    const message: AssistantMessageResponse = {
      id: "m1",
      role: "assistant",
      text: "¿De cuál empresa?",
      status: "Complete",
      createdAtUtc: "2026-12-26T12:00:00Z",
      version: 1,
      attachments: [],
      links: [],
      sources: [
        { screen: "business.companies", label: "Ver empresas", path: "/org/empresas" },
        { screen: "business.users", label: "Sin permiso", path: null },
        { screen: "business.roles", label: "Ver roles", path: "/org/roles" },
        { screen: "business.audit", label: "Ver auditoría", path: "/org/auditoria" },
        { screen: "business.settings", label: "Ver configuración", path: "/org/configuracion" },
      ],
      choices: [
        { id: "norte", label: "Delta Norte S.A." },
        { id: "sur", label: "Delta Sur S.R.L." },
      ],
    };

    render(
      <MemoryRouter>
        <I18nextProvider i18n={i18n}>
          <ThreadHarness messages={[message]} onSelectChoice={onSelectChoice} />
        </I18nextProvider>
      </MemoryRouter>,
    );

    const links = screen.getAllByRole("link");
    expect(links.map((node) => [node.textContent, node.getAttribute("href")])).toEqual([
      ["Ver empresas", "/org/empresas"],
      ["Ver roles", "/org/roles"],
      ["Ver auditoría", "/org/auditoria"],
    ]);
    expect(screen.queryByText("Sin permiso")).not.toBeInTheDocument();
    expect(screen.queryByText("Ver configuración")).not.toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Delta Norte S.A." }));
    expect(onSelectChoice).toHaveBeenCalledWith({ id: "norte", label: "Delta Norte S.A." });
  });
});
