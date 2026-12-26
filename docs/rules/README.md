# Fichas de reglas (front)

Mismo formato que las del back: **Regla · Cómo se hace · Prohibido · Copiá de · Lo verifica · Detalle**. Un "Copiá de" marcado `(E#)` nombra un archivo que nace en esa etapa del plan.

Para crear o modificar una regla, seguí la [ficha de tests](tests.md) y la [guía de mantenimiento del arnés](../../../ArquitecturaBaseMutitenant/docs/guides/reglas-del-cambio.md#cuando-cambia-una-regla).

El [arnés del cambio](../architecture/arnes.md#reglas-del-cambio) avisa antes del commit y en CI. La [guía con ejemplos](../../../ArquitecturaBaseMutitenant/docs/guides/reglas-del-cambio.md) distingue qué controla de cada ficha y qué se comprueba al ejecutar la app.

| Ficha | Tema |
|---|---|
| [estructura-y-features](estructura-y-features.md) | áreas, features, qué va en cada carpeta y el resumen que lleva cada archivo |
| [duplicacion](duplicacion.md) | la lógica una vez: piezas de `shared/`, `duplicate-code.test.ts` y su línea base, que solo baja |
| [datos-y-api](datos-y-api.md) | httpClient, TanStack Query, tipos generados |
| [errores](errores.md) | `ApiError`, decidir por `code`, errores de formulario |
| [formatos](formatos.md) | fechas, números, moneda, %, vacíos |
| [telefonos](telefonos.md) | `PhoneField` (país con bandera, búsqueda, formato al escribir) y `PhoneText` |
| [paginado-y-listados](paginado-y-listados.md) | `usePagedQuery`, `DataTable`, filtros, cursor |
| [formularios](formularios.md) | diálogo o pantalla, fields, validación y que nadie pierda lo que escribió |
| [textos-y-traducciones](textos-y-traducciones.md) | i18n, namespaces, voseo, enums |
| [accesos-y-permisos](accesos-y-permisos.md) | accesos B2C, B2B y plataforma, rutas por host, `AccessRoute`, `usePermissions`, módulos |
| [personal](personal.md) | receta de módulos B2C, navegación declarativa y límites de interacción con empresas |
| [pantallas-y-ui](pantallas-y-ui.md) | `Page`, reglas de pantallas, tokens, shadcn |
| [tests](tests.md) | Vitest, MSW, qué probar por pantalla |
| [accesibilidad](accesibilidad.md) | WCAG AA, axe en cada archivo de pruebas de pantalla, teclado y foco |
| [responsive](responsive.md) | computadora, tablet y teléfono; qué columnas quedan en el teléfono (`mobile`) |
