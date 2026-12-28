import { isValidElement } from "react";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import type { RouteObject } from "react-router";
import { expect, it } from "vitest";
import { AccessRoute } from "@/auth/AccessRoute";
import { ProtectedRoute } from "@/auth/ProtectedRoute";
import { routesForHost } from "@/app/routes";
import type { Access } from "@/tenancy/access";
import { mainSiteHost } from "@/tenancy/publicSite";
import { isStageClosed } from "./HarnessStage";

const inventory = resolve(import.meta.dirname, "../../../ArquitecturaBaseMutitenant/docs/contracts/frontend-routes.json");

interface FrontendRouteEntry {
  readonly path: string;
  readonly accesses: readonly Access[];
}

function collectRoutes(
  routes: readonly RouteObject[],
  parent = "",
  access: Access | null = null,
  protectedRoute = false,
): FrontendRouteEntry[] {
  return routes.flatMap((route) => {
    const path = route.path?.startsWith("/") ? route.path : route.path ? `${parent}/${route.path}` : parent;
    const element = isValidElement(route.element) ? route.element : null;
    const nextProtected = protectedRoute || element?.type === ProtectedRoute;
    const nextAccess: Access | null = element?.type === AccessRoute
      ? (element.props as { access: Access }).access
      : access;
    const own: FrontendRouteEntry[] = route.path && !path.includes("*")
      ? [{
        path,
        accesses: path === "/" ? ["consumer"]
          : nextAccess ? [nextAccess]
          : nextProtected
            ? (path === "/cuenta" || path === "/aceptar-terminos" ? ["business", "consumer", "platform"] : ["business", "consumer"])
          : [],
      }]
      : [];
    return [...own, ...collectRoutes(route.children ?? [], path, nextAccess, nextProtected)];
  });
}

it("el inventario del backend coincide con las rutas reales del router, sus accesos y sus módulos instalados", () => {
  const byPath = new Map<string, Set<Access>>();
  const add = (path: string, accesses: readonly Access[]) => {
    const set = byPath.get(path) ?? new Set<Access>();
    for (const access of accesses) set.add(access);
    byPath.set(path, set);
  };
  for (const entry of collectRoutes(routesForHost(mainSiteHost))) add(entry.path, entry.accesses);
  add("/silent-renew.html", []);
  // K1 publica los destinos de Módulos. Cada alta real en F4 y F5 obliga a retirar su reserva.
  for (const [path, access] of [
    ["/plataforma/modulos/pedidos", "platform"],
  ] as const) {
    expect(byPath.has(path), path).toBe(false);
    add(path, [access]);
  }
  // K1 publica estas rutas antes de registrar sus pantallas en E21 F2 y F3.
  if (!isStageClosed(21)) {
    add("/org/formularios/:id/pdf", ["business"]);
    add("/org/formularios/:id/reglas", ["business"]);
  }
  expect(byPath.get("/plataforma/modulos")).toEqual(new Set(["platform"]));
  expect(byPath.get("/org/modulos")).toEqual(new Set(["business"]));
  expect(byPath.has("/org/roles/:roleId")).toBe(true);
  expect(byPath.has("/plataforma/cuentas/:id")).toBe(true);
  expect(byPath.has("/org/formularios/:id/cargar")).toBe(true);
  expect([...byPath.get("/cuenta")!].sort()).toEqual(["business", "consumer", "platform"]);
  const expected: FrontendRouteEntry[] = [...byPath.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([path, accesses]) => ({ path, accesses: [...accesses].sort() }));
  // Regeneración explícita del contrato, igual que npm run contracts; la verificación normal sólo lee.
  if (process.env.UPDATE_FRONTEND_ROUTES === "1") writeFileSync(inventory, `${JSON.stringify(expected, null, 2)}\n`, "utf8");
  expect(JSON.parse(readFileSync(inventory, "utf8"))).toEqual(expected);
});
