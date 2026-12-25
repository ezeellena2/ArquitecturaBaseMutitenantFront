/// Una marca de esta pestaña que sigue después de cargar otra página, como la vuelta del ingreso. Se lee al dibujar y se olvida
/// después, en un efecto: React puede descartar ese dibujo mientras llegan los textos. Solo dice sí o no: nunca lleva un token
/// ni un dato de la persona. Sin almacenamiento disponible, la marca no se pone.
export function tabFlag(name: string) {
  const key = `arquitecturabasemt.${name}`;
  return {
    remember(): void {
      try { globalThis.sessionStorage.setItem(key, "1"); } catch { /* Sin almacenamiento disponible. */ }
    },
    isSet(): boolean {
      try { return globalThis.sessionStorage.getItem(key) === "1"; } catch { return false; }
    },
    forget(): void {
      try { globalThis.sessionStorage.removeItem(key); } catch { /* Sin marca para quitar. */ }
    },
  };
}
