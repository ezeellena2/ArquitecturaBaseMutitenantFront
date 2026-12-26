import { useEffect, useSyncExternalStore } from "react";

export interface BreadcrumbTrailItem {
  readonly label: string;
  readonly to?: string;
}

/// Lo que una pantalla les dice a las migas, que viven en la barra superior, afuera de ella. Un store module-level con
/// useSyncExternalStore, como el de `signOutStatus`, en vez de un contexto: no suma un provider, y la pantalla que la
/// escribe se sincroniza con algo externo, que es para lo que está un efecto. Vale lo último que se puso y cada uno saca
/// solo lo suyo: al cerrarse un panel siguen las migas de la pantalla que quedó atrás.
function crumbStore<T>() {
  let entries: readonly { readonly value: T }[] = [];
  const listeners = new Set<() => void>();

  function update(next: readonly { readonly value: T }[]): void {
    entries = next;
    for (const listener of listeners) {
      listener();
    }
  }

  return {
    put(value: T): () => void {
      const entry = { value };
      update([...entries, entry]);

      return () => update(entries.filter((item) => item !== entry));
    },
    subscribe(listener: () => void): () => void {
      listeners.add(listener);

      return () => listeners.delete(listener);
    },
    current: (): T | undefined => entries.at(-1)?.value,
  };
}

const leaves = crumbStore<string>();
const trails = crumbStore<readonly BreadcrumbTrailItem[]>();

/// El último nivel de las migas en una ruta hija, como el nombre de un rol en `/roles/abc`. Lo sabe solo la pantalla, que es
/// la que pide el rol: pone su hoja y la borra al desmontarse. Si quedara, la próxima pantalla hija mostraría la de la
/// anterior hasta poner la suya. Sin `label`, las migas terminan en el enlace de la sección.
export function useBreadcrumbLeaf(label?: string): void {
  useEffect(() => label ? leaves.put(label) : undefined, [label]);
}

/// Reemplaza el tramo intermedio de las migas cuando la pantalla se abrió desde un contexto distinto (por ejemplo, una carpeta).
export function useBreadcrumbTrail(items?: readonly BreadcrumbTrailItem[]): void {
  const serialized = items?.length ? JSON.stringify(items) : "";
  useEffect(() => serialized ? trails.put(JSON.parse(serialized) as BreadcrumbTrailItem[]) : undefined, [serialized]);
}

/// La hoja que puso la pantalla, para las migas.
export function useCurrentBreadcrumbLeaf(): string | undefined {
  return useSyncExternalStore(leaves.subscribe, leaves.current);
}

/// El tramo intermedio contextual que puso la pantalla, para las migas.
export function useCurrentBreadcrumbTrail(): readonly BreadcrumbTrailItem[] | undefined {
  return useSyncExternalStore(trails.subscribe, trails.current);
}
