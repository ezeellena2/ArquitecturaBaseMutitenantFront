/** Compara una dirección y su query contra rutas declaradas del Asistente sin cargar sus textos traducidos. */
import { assistantScreenRoutes, type AssistantScreenRouteContract } from "@/shared/api/generated/assistant-screen-routes";
import type { Access } from "@/tenancy/access";

export interface ScreenRouteMatch {
  readonly score: number;
  readonly id?: string;
  readonly parentId?: string;
}

function splitPath(pathname: string): string[] {
  const clean = pathname.replace(/\/+$/, "") || "/";
  return clean === "/" ? [] : clean.slice(1).split("/");
}

function parsePlaceholder(token: string): string | null {
  if (token.startsWith("{") && token.endsWith("}") && token.length > 2) return token.slice(1, -1);
  if (token.startsWith(":") && token.length > 1) return token.slice(1);
  return null;
}

export function tryMatchRouteTemplate(
  routeTemplate: string,
  actualSegments: readonly string[],
  searchParams: URLSearchParams,
): ScreenRouteMatch | null {
  const [routePath, routeQuery] = routeTemplate.split("?", 2);
  const templateSegments = splitPath(routePath);
  if (templateSegments.length !== actualSegments.length) return null;

  let score = 0;
  let id: string | undefined;
  let parentId: string | undefined;

  for (let index = 0; index < templateSegments.length; index++) {
    const template = templateSegments[index]!;
    const actual = actualSegments[index]!;
    const placeholder = parsePlaceholder(template);
    if (placeholder) {
      let decoded: string;
      try {
        decoded = decodeURIComponent(actual).trim();
      } catch {
        return null;
      }
      if (!decoded) return null;
      if (placeholder === "id") id = decoded;
      else if (placeholder === "parentId") parentId = decoded;
      score += 1;
    } else if (template.toLowerCase() === actual.toLowerCase()) {
      score += 10;
    } else {
      return null;
    }
  }

  if (routeQuery) {
    const requiredQuery = new URLSearchParams(routeQuery);
    for (const [key, expected] of requiredQuery.entries()) {
      const value = searchParams.get(key)?.trim();
      if (!value) return null;
      const placeholder = parsePlaceholder(expected);
      if (placeholder) {
        if (placeholder === "id") id = value;
        else if (placeholder === "parentId") parentId = value;
      } else if (value.toLowerCase() !== expected.toLowerCase()) {
        return null;
      }
    }
    score += 1000;
  }

  return { score, ...(id ? { id } : {}), ...(parentId ? { parentId } : {}) };
}

/** Las claves de la dirección con las que una ruta dice en qué registro está, como la carpeta de un listado. */
export function recordQueryKeys(routeTemplate: string): readonly string[] {
  const [, routeQuery] = routeTemplate.split("?", 2);
  return routeQuery ? [...new URLSearchParams(routeQuery)].filter(([, value]) => parsePlaceholder(value)).map(([key]) => key) : [];
}

export function splitPathname(pathname: string): readonly string[] {
  return splitPath(pathname);
}

/** Decide si el acceso y la dirección actuales tienen una pantalla declarada para mostrar el ícono del panel contextual. */
export function hasAssistantScreen(
  access: Access,
  pathname: string,
  search = "",
  routes: readonly AssistantScreenRouteContract[] = assistantScreenRoutes,
): boolean {
  const actualSegments = splitPath(pathname);
  const searchParams = new URLSearchParams(search);
  return routes.some((entry) => entry.access === access && tryMatchRouteTemplate(entry.route, actualSegments, searchParams) !== null);
}
