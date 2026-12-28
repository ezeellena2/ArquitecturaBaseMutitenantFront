/** Empareja la ruta y la query actuales contra el catálogo completo de pantallas del Asistente, prefiriendo segmentos estáticos y query declarada. */
import { assistantScreens, type AssistantScreenContract } from "@/shared/api/generated/assistant-screens";
import type { Access } from "@/tenancy/access";
import { splitPathname, tryMatchRouteTemplate } from "./matchScreenRoute";

export interface AssistantContextRecord {
  readonly type: string;
  readonly id: string;
  readonly parentId?: string;
}

export interface MatchedAssistantScreen {
  readonly screen: AssistantScreenContract;
  readonly record?: AssistantContextRecord;
}

export function matchAssistantScreen(
  access: Access,
  pathname: string,
  search = "",
  screens: readonly AssistantScreenContract[] = assistantScreens,
): MatchedAssistantScreen | null {
  const actualSegments = splitPathname(pathname);
  const searchParams = new URLSearchParams(search);
  let best: { readonly score: number; readonly match: MatchedAssistantScreen } | null = null;

  for (const screen of screens) {
    if (screen.access !== access) continue;
    const matched = tryMatchRouteTemplate(screen.route, actualSegments, searchParams);
    if (!matched) continue;
    const record = screen.record && matched.id
      ? { type: screen.record.type, id: matched.id, ...(matched.parentId ? { parentId: matched.parentId } : {}) }
      : undefined;
    const candidate: { readonly score: number; readonly match: MatchedAssistantScreen } = {
      score: matched.score,
      match: { screen, ...(record ? { record } : {}) },
    };
    if (!best || candidate.score > best.score
      || (candidate.score === best.score && candidate.match.screen.key.localeCompare(best.match.screen.key) < 0)) {
      best = candidate;
    }
  }

  return best?.match ?? null;
}
