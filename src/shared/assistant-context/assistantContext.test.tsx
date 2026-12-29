import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { useBreadcrumbLeaf } from "@/shared/hooks/useBreadcrumbLeaf";
import { useFilters } from "@/shared/hooks/useFilters";
import { useUnsavedWork } from "@/shared/hooks/useUnsavedWork";
import type { Access } from "@/tenancy/access";
import { useAssistantContext } from "./assistantContextState";
import { useResolvedAssistantContext } from "./assistantContextStore";
import { matchAssistantScreen } from "./matchScreen";

describe("matchAssistantScreen", () => {
  it("distingue las vistas de Trabajos y conserva la clave completa solo en la ficha", () => {
    const route = "/plataforma/trabajos";
    const id = "rate-limit.counter-cleanup";
    expect(matchAssistantScreen("platform", route)?.screen.key).toBe("platform.jobs");
    expect(matchAssistantScreen("platform", route + "/trabados")?.screen.key).toBe("platform.jobs.stuck");
    expect(matchAssistantScreen("platform", route + "/tecnico")?.screen.key).toBe("platform.jobs.technical");
    expect(matchAssistantScreen("platform", route, "?trabajo=" + id)).toMatchObject({
      screen: { key: "platform.jobs.detail" }, record: { type: "job", id },
    });
    for (const access of ["business", "consumer"] as const) {
      expect(matchAssistantScreen(access, route, "?trabajo=" + id)).toBeNull();
    }
  });

  it("prefiere segmentos estáticos sobre dinámicos", () => {
    expect(matchAssistantScreen("business", "/org/roles/nuevo")?.screen.key).toBe("business.roles.new");
    const detail = matchAssistantScreen("business", "/org/roles/01900000-0000-7000-8000-000000000001");
    expect(detail?.screen.key).toBe("business.roles.detail");
    expect(detail?.record).toEqual({ type: "role", id: "01900000-0000-7000-8000-000000000001" });
  });

  it("prefiere la pantalla con parámetro de query sobre la base", () => {
    const base = matchAssistantScreen("business", "/org/formularios");
    expect(base?.screen.key).toBe("business.forms");
    expect(base?.record).toBeUndefined();

    const folder = matchAssistantScreen("business", "/org/formularios", "?folder=01900000-0000-7000-8000-000000000009");
    expect(folder?.screen.key).toBe("business.forms.folders");
    expect(folder?.record).toEqual({ type: "folder", id: "01900000-0000-7000-8000-000000000009" });
  });

  it("extrae parentId e id en rutas anidadas", () => {
    const matched = matchAssistantScreen(
      "business",
      "/org/formularios/form-1/respuestas/rec-2/completa",
    );
    expect(matched?.screen.key).toBe("business.forms.records.detail");
    expect(matched?.record).toEqual({ type: "formRecord", id: "rec-2", parentId: "form-1" });
  });

  it("resuelve rutas compartidas según el acceso activo", () => {
    expect(matchAssistantScreen("consumer", "/cuenta")?.screen.key).toBe("personal.account");
    expect(matchAssistantScreen("business", "/cuenta")?.screen.key).toBe("business.account");
  });

  it("devuelve null en Inicio, asistente del teléfono, públicas o rutas desconocidas", () => {
    expect(matchAssistantScreen("consumer", "/")).toBeNull();
    expect(matchAssistantScreen("business", "/org")).toBeNull();
    expect(matchAssistantScreen("platform", "/plataforma")).toBeNull();
    expect(matchAssistantScreen("business", "/org/asistente")).toBeNull();
    expect(matchAssistantScreen("business", "/org/desconocida")).toBeNull();
    expect(matchAssistantScreen("consumer", "/org/roles/123")).toBeNull();
  });
});

const folderId = "01900000-0000-7000-8000-000000000009";
const formFilters = ["status", "folder"];

function Probe({ access, language = "es", permissions, leaf, override, dirty, assistantDirty, filterKeys, filterPrefix }: {
  access: Access;
  language?: string;
  permissions?: readonly string[];
  leaf?: string;
  override?: { screen?: string; record?: { type: string; id: string } | null };
  dirty?: boolean;
  assistantDirty?: boolean;
  filterKeys?: readonly string[];
  filterPrefix?: string;
}) {
  useBreadcrumbLeaf(leaf);
  useAssistantContext(override);
  useUnsavedWork(Boolean(dirty));
  useUnsavedWork(Boolean(assistantDirty), { assistantContext: false });
  useFilters(filterKeys ?? [], filterPrefix);
  const resolved = useResolvedAssistantContext(access, language, permissions);
  return <pre data-testid="resolved">{JSON.stringify(resolved)}</pre>;
}

describe("useResolvedAssistantContext", () => {
  it.each([
    ["cargar", "entry"], ["pdf", "pdf"], ["reglas", "rules"], ["sugerencias", "suggestions"],
  ])("adjunta la ficha de %s solo con forms.read", (path, key) => {
    const view = (permissions: string[]) => (
      <MemoryRouter initialEntries={[`/org/formularios/form-1/${path}`]}>
        <Probe access="business" leaf="Reparaciones" permissions={permissions} />
      </MemoryRouter>
    );
    const { rerender } = render(view(["forms.read"]));
    const context = () => JSON.parse(screen.getByTestId("resolved").textContent ?? "null");
    expect(context().requestContext).toEqual({ screen: `business.forms.${key}`, record: { type: "form", id: "form-1" } });
    rerender(view([]));
    expect(context().requestContext).toEqual({ screen: `business.forms.${key}` });
    expect(context().record).toBeUndefined();
    expect(context().leafName).toBeUndefined();
  });

  it("combina pantalla, hoja de migas, filtros activos y borrador de página sin incluir borrador del chat", () => {
    render(
      <MemoryRouter initialEntries={["/org/roles/role-42?status=Active"]}>
        <Probe access="business" leaf="Vendedores" dirty filterKeys={["status"]} />
      </MemoryRouter>,
    );
    const data = JSON.parse(screen.getByTestId("resolved").textContent ?? "null");
    expect(data.chipLabel).toBe("Roles · Vendedores");
    expect(data.leafName).toBe("Vendedores");
    expect(data.asks.length).toBeGreaterThan(0);
    expect(data.requestContext).toEqual({
      screen: "business.roles.detail",
      record: { type: "role", id: "role-42" },
      filtered: true,
      unsaved: true,
    });
  });

  // Tablero IA-CtxRol: la ficha se nombra por su listado. «Rol» queda para el enlace «Ver rol», que arma el servidor.
  it.each([
    ["business", "/org/roles/role-42", "es", "Vendedores", "Roles · Vendedores"],
    ["business", "/org/roles/role-42", "en", "Sales", "Roles · Sales"],
    ["business", "/org/empresas/company-1", "es", "Delta Norte", "Empresas · Delta Norte"],
    ["platform", "/plataforma/organizaciones/tenant-1", "en", "Delta Group", "Organizations · Delta Group"],
    ["business", "/org/usuarios/member-1", "es", undefined, "Usuarios"],
    ["business", "/org/usuarios", "es", undefined, "Usuarios"],
    ["business", "/org/roles/nuevo", "es", undefined, "Nuevo rol"],
  ] as const)("%s %s en %s con «%s» dice «%s»", (access, entry, language, leaf, expected) => {
    render(<MemoryRouter initialEntries={[entry]}><Probe access={access} language={language} leaf={leaf} /></MemoryRouter>);
    expect(JSON.parse(screen.getByTestId("resolved").textContent ?? "null").chipLabel).toBe(expected);
  });

  // La carpeta es a la vez un filtro del listado y el registro de la pantalla: parada en una, no hay nada filtrado.
  it.each([
    ["una carpeta sin otro filtro", `/org/formularios?folder=${folderId}`, "", undefined],
    ["una carpeta con un estado", `/org/formularios?folder=${folderId}&status=Published`, "", true],
    ["«Sin carpeta»", "/org/formularios?folder=none", "", true],
    ["Catálogos con una carpeta", `/org/formularios/catalogos?folder=${folderId}`, "", true],
    ["el listado con un estado", "/org/formularios?status=Published", "", true],
    ["el listado sin nada", "/org/formularios", "", undefined],
    ["otra lista de la misma pantalla, con su propio filtro", `/org/formularios?folder=${folderId}&historial-folder=${folderId}`, "historial-", true],
  ])("%s: filtered es lo que espera la IA", (_, entry, prefix, expected) => {
    render(
      <MemoryRouter initialEntries={[entry]}>
        <Probe access="business" filterKeys={formFilters} filterPrefix={prefix} />
      </MemoryRouter>,
    );
    const data = JSON.parse(screen.getByTestId("resolved").textContent ?? "null");
    expect(data.requestContext.filtered).toBe(expected);
  });

  it("no marca unsaved cuando el único borrador es del propio compositor del Asistente", () => {
    render(
      <MemoryRouter initialEntries={["/org/usuarios"]}>
        <Probe access="business" assistantDirty />
      </MemoryRouter>,
    );
    const data = JSON.parse(screen.getByTestId("resolved").textContent ?? "null");
    expect(data.unsaved).toBe(false);
    expect(data.requestContext).toEqual({ screen: "business.users" });
  });

  it("permite sobrescribir el registro con useAssistantContext y muestra textos en inglés", () => {
    render(
      <MemoryRouter initialEntries={["/org/usuarios"]}>
        <Probe access="business" language="en" override={{ record: { type: "user", id: "member-9" } }} />
      </MemoryRouter>,
    );
    const data = JSON.parse(screen.getByTestId("resolved").textContent ?? "null");
    expect(data.screenName).toBe("Users");
    expect(data.requestContext).toEqual({
      screen: "business.users",
      record: { type: "user", id: "member-9" },
    });
  });
});
