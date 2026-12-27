/** Estado liviano sin dependencias del catálogo para que las pantallas y los filtros informen registro y filtros activos. */
import { useEffect } from "react";
import type { AssistantContextRecord } from "./matchScreen";

export interface AssistantContextOverride {
  readonly screen?: string;
  readonly record?: AssistantContextRecord | null;
}

export interface AssistantScreenContextPayload {
  readonly screen: string;
  readonly record?: AssistantContextRecord;
  readonly filtered?: true;
  readonly unsaved?: true;
}

let overrides: readonly { readonly value: AssistantContextOverride }[] = [];
const overrideListeners = new Set<() => void>();

function notifyOverrides(): void {
  for (const listener of overrideListeners) listener();
}

export function subscribeAssistantContextOverrides(listener: () => void): () => void {
  overrideListeners.add(listener);
  return () => { overrideListeners.delete(listener); };
}

export function currentAssistantContextOverride(): AssistantContextOverride | undefined {
  return overrides.at(-1)?.value;
}

const filterSources = new Set<readonly string[]>();
let activeFilters: readonly string[] = [];
const filterListeners = new Set<() => void>();

function notifyFilters(): void {
  activeFilters = [...filterSources].flat();
  for (const listener of filterListeners) listener();
}

export function subscribeAssistantActiveFilters(listener: () => void): () => void {
  filterListeners.add(listener);
  return () => { filterListeners.delete(listener); };
}

/** Las claves de la dirección que filtran lo que se ve. Se quedan en el navegador: al servidor va solo si hay un filtro. */
export function assistantActiveFilters(): readonly string[] {
  return activeFilters;
}

/** Permite a una pantalla declarar un registro activo cuando su identificador no vive en la dirección (p. ej., detalle en panel). */
export function useAssistantContext(override: AssistantContextOverride | null | undefined): void {
  const serialized = override ? JSON.stringify(override) : "";
  useEffect(() => {
    if (!serialized) return;
    const entry = { value: JSON.parse(serialized) as AssistantContextOverride };
    overrides = [...overrides, entry];
    notifyOverrides();
    return () => {
      overrides = overrides.filter((item) => item !== entry);
      notifyOverrides();
    };
  }, [serialized]);
}

/** Informa al contexto compartido qué filtros de un listado están puestos, por su clave en la dirección y nunca su valor. */
export function useReportActiveFilters(keys: readonly string[]): void {
  const serialized = keys.join("&");
  useEffect(() => {
    if (!serialized) return;
    const source = serialized.split("&");
    filterSources.add(source);
    notifyFilters();
    return () => {
      if (filterSources.delete(source)) notifyFilters();
    };
  }, [serialized]);
}
