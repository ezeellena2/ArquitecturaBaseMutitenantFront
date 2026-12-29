/** Combina el catálogo de pantallas, la miga, los filtros y el borrador para armar el contexto del panel abierto. */
import { useMemo, useSyncExternalStore } from "react";
import { useLocation } from "react-router";
import { assistantScreens, type AssistantScreenContract } from "@/shared/api/generated/assistant-screens";
import { useCurrentBreadcrumbLeaf } from "@/shared/hooks/useBreadcrumbLeaf";
import { useHasUnsavedPageWork } from "@/shared/lib/unsavedWork";
import { isUuid } from "@/shared/lib/uuid";
import type { Access } from "@/tenancy/access";
import {
  assistantActiveFilters,
  currentAssistantContextOverride,
  subscribeAssistantActiveFilters,
  subscribeAssistantContextOverrides,
  type AssistantScreenContextPayload,
} from "./assistantContextState";
import { matchAssistantScreen, type AssistantContextRecord } from "./matchScreen";
import { recordQueryKeys } from "./matchScreenRoute";

// La ficha de algo se declara con la clave de su listado y este final: `business.roles` y `business.roles.detail`.
const detailSuffix = ".detail";

export interface ResolvedAssistantContext {
  readonly screen: AssistantScreenContract;
  readonly screenName: string;
  readonly chipLabel: string;
  readonly leafName?: string;
  readonly asks: readonly string[];
  readonly record?: AssistantContextRecord;
  readonly filtered: boolean;
  readonly unsaved: boolean;
  readonly requestContext: AssistantScreenContextPayload;
}

export function useResolvedAssistantContext(
  access: Access | undefined,
  language: string,
  permissions?: readonly string[],
): ResolvedAssistantContext | null {
  const { pathname, search } = useLocation();
  const breadcrumbLeaf = useCurrentBreadcrumbLeaf();
  const activeFilters = useSyncExternalStore(subscribeAssistantActiveFilters, assistantActiveFilters, assistantActiveFilters);
  const unsaved = useHasUnsavedPageWork();
  const override = useSyncExternalStore(subscribeAssistantContextOverrides, currentAssistantContextOverride, currentAssistantContextOverride);
  const lang: "es" | "en" = language.toLowerCase().startsWith("en") ? "en" : "es";

  return useMemo(() => {
    if (!access) return null;
    const matched = matchAssistantScreen(access, pathname, search);
    const screen = override?.screen
      ? assistantScreens.find((item) => item.access === access && item.key === override.screen) ?? matched?.screen ?? null
      : matched?.screen ?? null;
    if (!screen) return null;

    const candidate = override?.record !== undefined
      ? (override.record ?? undefined)
      : matched?.record;
    // Quien puede abrir la pantalla podría no tener acceso a la ficha, incluso si la aportó el panel.
    const required = screen.record?.requiredPermission;
    const record = required && !permissions?.includes(required) ? undefined : candidate;
    const texts = screen.texts[lang] ?? screen.texts.es;
    const screenName = texts.name;
    const leaf = record && breadcrumbLeaf && breadcrumbLeaf.trim() && breadcrumbLeaf.trim() !== screenName
      ? breadcrumbLeaf.trim()
      : undefined;
    // «Estás en Roles · Vendedores»: la ficha se nombra por su listado, y su nombre propio queda para el enlace «Ver rol».
    const list = screen.key.endsWith(detailSuffix)
      ? assistantScreens.find((item) => item.access === access && item.key === screen.key.slice(0, -detailSuffix.length))
      : undefined;
    const placeName = list ? (list.texts[lang] ?? list.texts.es).name : screenName;
    const chipLabel = leaf ? `${placeName} · ${leaf}` : placeName;
    // La clave que dice en qué registro está la pantalla no filtra nada: es la carpeta que se está mirando. Sí filtra si no
    // trae un identificador, como «Sin carpeta».
    const recordKeys = matched ? recordQueryKeys(matched.screen.route) : [];
    const params = new URLSearchParams(search);
    const filtered = activeFilters.some((key) => !(recordKeys.includes(key) && isUuid(params.get(key))));

    const requestContext: AssistantScreenContextPayload = {
      screen: screen.key,
      ...(record ? { record } : {}),
      ...(filtered ? { filtered: true } : {}),
      ...(unsaved ? { unsaved: true } : {}),
    };

    return {
      screen,
      screenName,
      chipLabel,
      ...(leaf ? { leafName: leaf } : {}),
      asks: texts.asks,
      ...(record ? { record } : {}),
      filtered,
      unsaved,
      requestContext,
    };
  }, [access, pathname, search, override, lang, breadcrumbLeaf, activeFilters, unsaved, permissions]);
}
