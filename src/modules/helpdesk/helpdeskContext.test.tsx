import { renderHook } from "@testing-library/react";
import type { PropsWithChildren } from "react";
import { MemoryRouter } from "react-router";
import { expect, it } from "vitest";
import { useResolvedAssistantContext } from "@/shared/assistant-context/assistantContextStore";
import { useBreadcrumbLeaf } from "@/shared/hooks/useBreadcrumbLeaf";

it.each([
  ["business", "/org/soporte/", "helpdesk.request", "helpdeskRequest"],
  ["platform", "/plataforma/soporte/", "platform.helpdesk.read", "platformHelpdeskRequest"],
] as const)("solo adjunta el identificador autorizado del pedido de %s", (access, path, permission, type) => {
  const id = "01900000-0000-7000-8000-000000000031";
  const { result, rerender } = renderHook((permissions: string[]) => {
    useBreadcrumbLeaf("Título reservado");
    return useResolvedAssistantContext(access, "es", permissions);
  }, {
    initialProps: [permission] as string[],
    wrapper: ({ children }: PropsWithChildren) =>
      <MemoryRouter initialEntries={[path + id]}>{children}</MemoryRouter>,
  });
  const screen = access + ".helpdesk.detail";
  expect(result.current?.requestContext).toEqual({ screen, record: { type, id } });
  rerender(["helpdesk.readall"]);
  expect(result.current?.requestContext).toEqual({ screen });
  expect(result.current?.leafName).toBeUndefined();
});
