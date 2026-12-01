/// `setup.ts` deja en memoria todos los namespaces antes de cada test (KAN-91), como la app ya cargada. Un test del arranque
/// real de los textos la apaga arriba de su archivo (`namespacePreload.enabled = false`), para ver lo mismo que una pestaña
/// nueva, y la vuelve a prender en su `afterAll`.
export const namespacePreload = { enabled: true };
