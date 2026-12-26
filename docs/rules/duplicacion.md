# Código duplicado

**Regla:** la lógica se escribe una vez. Antes de copiar un bloque o de armar una utilidad local, se busca la pieza que ya existe en `src/shared/`; si la necesitan dos features, dos áreas, dos módulos o los dos lados (organización y Plataforma), sube a `shared/`. Un bloque de `src/` de 100 tokens seguidos igual a otro rompe `duplicate-code.test.ts`, el mismo detector que el back ([duplicacion del back](../../../ArquitecturaBaseMutitenant/docs/rules/duplicacion.md)).

## Cómo se hace
- **Antes de escribir,** buscá en `src/shared/`. Las piezas que más se repiten a mano:
  - cargar y mostrar un dato: `shared/ui/fields/` y `shared/ui/format/`, con `useFormat` ([formatos](formatos.md));
  - leer una fecha o un número escritos: `shared/format/parsers.ts`;
  - listados: `usePagedQuery`, `useCursorList`, `DataTable`, `LoadMore` y, por cursor con tabla, `CursorTable` ([paginado-y-listados](paginado-y-listados.md));
  - ediciones y altas: `useEditForm`, `useEditPage`, `useIdempotentMutation` y `useResourceAction` ([datos-y-api](datos-y-api.md), [formularios](formularios.md));
  - el botón final de un diálogo: `useSingleSend`, para que dos toques seguidos no manden dos pedidos;
  - elegir de una lista: `Picker`; confirmar con un motivo en Plataforma: `ReasonDialog`;
  - un archivo que el servidor arma en el momento (el Excel de las respuestas, el de un reporte): `useBlobDownload`, con el doble clic y el desmontaje resueltos;
  - utilidades: `shared/lib/` (portapapeles, descargas, `orderLike`, `sameList`).
- **Si no existe y hace falta en dos lugares,** se crea una vez en `shared/` (un componente, un hook o una función) y los dos lugares la llaman; cada uno conserva sus textos, su ruta y su permiso. Una feature nunca importa de otra para no copiar ([estructura-y-features](estructura-y-features.md)).
- **Qué mira el detector:**
  - los `.ts` y `.tsx` de `src/`, sin los `*.test.ts(x)`, sin el contrato generado (`src/shared/api/generated/`) y sin el soporte de los tests: lo que está en una carpeta `test/` o importa de una (galerías, fixtures, `testSupport`), que repite su preparación como los tests;
  - token por token, con el compilador de TypeScript: los tokens del árbol de `createSourceFile`, porque el scanner suelto no sabe cuándo está en un texto de JSX o en el medio de un template y lee un `'` o un `//` de ahí como un string o un comentario;
  - sin contar espacios, comentarios, JSDoc, imports ni reexports (`export … from`); los espacios de un texto de JSX y las comillas de un string tampoco cuentan;
  - copias exactas de **100 tokens seguidos** (de cinco a diez líneas de TSX), entre dos archivos o dentro de uno.
- **Por qué 100** (medido el 2026-11-29): las 7 copias que salen son reales (el diálogo de cambio de estado de una organización, copiado entero; los campos de fecha y hora; el selector de roles de un miembro…). Con 75 salen 24 pares, con envoltorios de presentación que se repiten a propósito, como `CultureText` y `TimeZoneText`; con 50 salen 86, con el pie de cada diálogo («Criterio · Diálogos») y las props de cada tabla. Con 100 no llega ningún JSX repetido por diseño, así que el JSX cuenta entero.
- **Cuando falla:** el mensaje nombra los dos tramos (`archivo:desde-hasta`). Se saca lo común a una pieza y los dos lugares la llaman.
- **La línea base:** `src/test/duplicate-code-baseline.txt` listaba las 7 copias que había cuando nació el detector, una línea por par de archivos (`archivo | archivo | tokens`). Se sacaron todas el mismo día (2026-11-29): **hoy está vacía y el techo es 0**, así que toda copia nueva falla. La base **solo baja**:
  - si arreglás una copia, el test te dice en qué número dejar su línea, o que la borres, en el mismo commit;
  - si una copia de la lista crece, falla;
  - si movés o renombrás un archivo de la lista, se cambia su ruta en la misma línea: no es una copia nueva;
  - «la línea base solo baja» frena que la suma pase del techo (`baselineCeiling`), que baja a la suma nueva en el mismo commit que saca una copia.

## Prohibido
- Copiar un bloque de otro archivo o de otro componente en lugar de sacar la pieza común.
- Sumar una línea a `duplicate-code-baseline.txt`, subir su techo o subir `minimumTokens`.
- Esconder una copia cambiando nombres u orden sin sacar lo común: el detector no lo ve, pero la revisión sí.
- Importar de otra feature, de otra área o de otro módulo para no copiar: lo común sube a `shared/`.

## Copiá de
- `src/shared/platform/ReasonDialog.tsx` (E5): la confirmación con motivo que comparte toda Plataforma · `src/shared/hooks/useDialogFailure.ts` (E5): una extracción de T20d

## Lo verifica
- `duplicate-code.test.ts` (E13): fuera de la línea base, ningún bloque de 100 tokens de `src/` se repite; cada línea de la base coincide con lo que mide, y la suma no pasa el techo. El detector también se prueba solo: encuentra una copia aunque cambien los espacios y los comentarios, y también dentro del mismo archivo; lee el JSX y los templates como el compilador, y no marca imports, reexports, JSDoc ni repeticiones cortas.
- `structure.test.ts` (E0): ninguna feature importa otra ni un área otra.

## Detalle
[frontend.md §2, "Estructura"](../architecture/frontend.md#2-estructura) · [ADR 0072 del back](../../../ArquitecturaBaseMutitenant/docs/decisions/README.md)
