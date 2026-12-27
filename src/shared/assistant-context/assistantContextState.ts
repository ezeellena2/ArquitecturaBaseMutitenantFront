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

const activeFilterSources = new Set<object>();
const filterListeners = new Set<() => void>();

function notifyFilters(): void {
  for (const listener of filterListeners) listener();
}

export function subscribeAssistantActiveFilters(listener: () => void): () => void {
  filterListeners.add(listener);
  return () => { filterListeners.delete(listener); };
}

export function hasAssistantActiveFilters(): boolean {
  return activeFilterSources.size > 0;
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

/** Informa al contexto compartido si un listado tiene al menos un filtro puesto, sin exponer jamás qué filtro ni qué valor. */
export function useReportActiveFilters(active: boolean): void {
  useEffect(() => {
    if (!active) return;
    const token = {};
    activeFilterSources.add(token);
    notifyFilters();
    return () => {
      if (activeFilterSources.delete(token)) notifyFilters();
    };
  }, [active]);
}
