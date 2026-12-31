# El arnés del front

> Es el espejo de `../ArquitecturaBaseMutitenant/docs/architecture/arnes.md`: los mismos cuatro niveles, el mismo formato de ficha y la misma verificación. Objetivo: que nadie invente un componente, un formato, un hook o un texto que ya existe.

## 1. Niveles

| Nivel | Dónde |
|---|---|
| 0. Índice | `AGENTS.md` raíz (+ `CLAUDE.md` = `@AGENTS.md`) con la tabla "si vas a tocar X, leé Y" |
| 1. Fichas | `docs/rules/<tema>.md` (formato: Regla · Cómo se hace · Prohibido · Copiá de · Lo verifica · Detalle) |
| 2. Punteros | `AGENTS.md` + `CLAUDE.md` en cada carpeta del mapa (§2), de 1 a 3 líneas |
| 3. Verificación | tests de Vitest, `oxlint`, `tsc` estricto, `format-usage.test.ts`, `parity.test.ts`, `theme-tokens.test.ts`, `harness.test.ts`, `ui-usage.test.ts`, `text-props.test.ts`, `error-usage.test.ts` |

Para una pantalla, el **«Copiá de» es [su tablero aprobado](../design/lienzo/README.md#qué-dibujo-mirar)**; prevalece sobre cualquier descripción textual. Los archivos de código de la columna «Copiá de» muestran la convención de implementación cuando ya existen.

## Reglas del cambio

Antes del commit, `scripts/hooks/pre-commit` ejecuta `node scripts/reglas/cambio.mjs`. Los hooks se activan [en cada clon](../../../ArquitecturaBaseMutitenant/scripts/hooks/README.md#instalación) al preparar el entorno, instalar con npm o iniciar una sesión de IA con los hooks permitidos. Para comprobarlos ejecutá `node scripts/hooks/activar.mjs`. Antes de subir, ejecutá `node scripts/tocado.mjs` para las pruebas y reglas del cambio. No reproduce todos los hooks. Para comprobar el manual de cada commit como hace `commit-msg`, corré además `node ../ArquitecturaBaseMutitenant/scripts/docs-site/impacto.mjs front --ci <base> <punta>` antes de subir. La salida distingue errores que frenan y avisos con archivo, línea y ficha.

| Caso | Qué se inspecciona | Prueba |
|---|---|---|
| Commit parcial | Las líneas preparadas de TypeScript y TSX en `src/`, con el contexto del archivo del índice. Los tests tienen controles propios. El contrato generado queda fuera | `scripts/reglas/cambio.test.mjs` |
| Ficha de reglas | Un aviso por ficha nueva o con cambios en la regla, el procedimiento o las prohibiciones. Se revisan los tests y se crea o actualiza el arnés según la [ficha de tests](../rules/tests.md) | `scripts/reglas/cambio.test.mjs` |
| Traducción | Claves, variables y vocabulario de los valores modificados, incluso en subcarpetas del núcleo y de módulos. Se usa la pareja es/en del mismo corte | `scripts/reglas/cambio.test.mjs` |
| CI | Cambio acumulado del push o del PR, con resumen en GitHub Actions. Al crear una rama se usa el primer padre del último commit | `node scripts/reglas/cambio.mjs --desde <base>` o `--ultimo` |

Los [12 controles del front](../../../ArquitecturaBaseMutitenant/docs/guides/reglas-del-cambio.md#los-12-controles-del-front) comparten criterios con Vitest en `scripts/reglas/criterios.mjs`. Las lecturas de permisos planos y los snapshots de contenedores generan avisos porque requieren contexto. Los demás detectan errores concretos de traducciones, sesión, manejo de errores, límites, tipos, presentación, accesibilidad, columnas y duplicación. Solo se comparan la línea base y los umbrales si se toca el archivo que los define.

El control rápido no arma el sitio, levanta la app ni ejecuta la suite. Las pruebas generales conservan la comparación de todo el árbol, la paridad de idiomas y el control de accesibilidad. El comportamiento con teclado y el diseño a distintos anchos se verifican en el navegador. Ver la [guía de los dos repos](../../../ArquitecturaBaseMutitenant/docs/guides/reglas-del-cambio.md).

### Revisión manual del front

De [18 casos revisados](../../../ArquitecturaBaseMutitenant/docs/guides/reglas-del-cambio.md#los-18-casos-de-revisión-manual-del-front), dos ya tenían controles de tipado y snapshots. El arnés adelanta dos errores que ya detectaba Vitest y emite seis avisos sobre foco, escrituras sin manejo de error, componentes locales, alcance de Personal, selectores de prueba y traducciones. Las ocho decisiones restantes requieren revisar el diseño, el recorrido o las responsabilidades del servidor.

Los avisos permiten continuar. Mirá el archivo y la línea en la terminal y comprobá la condición que indica la ficha. Estas reglas usan el análisis de TypeScript del cambio y se prueban en `scripts/reglas/cambio.test.mjs`. No agregan corridas de Vitest.

### Pruebas de comportamiento

Después del control estático, el hook ejecuta `node scripts/reglas/comportamiento.mjs`. Usá `--listar` para anticipar los archivos de Vitest sin ejecutarlos. Cada ruta de producción del [catálogo](../../scripts/reglas/comportamiento.mjs) activa sus pruebas por coincidencia exacta. Un cambio exclusivo de documentación, tests o código generado queda fuera de esta selección.

Los [12 casos del front](../../../ArquitecturaBaseMutitenant/docs/guides/reglas-del-cambio.md#los-12-casos-de-comportamiento-del-front) se suman a edición, idempotencia y porcentajes. Cada caso nuevo elige un archivo de prueba. Si faltan archivos elegidos o una prueba falla, Git frena el commit.

El hook usa una sola corrida con hasta dos procesos. Si hay código sin preparar, corre sobre una copia temporal del índice. El coordinador de tickets agrega las pruebas de las fuentes modificadas dentro de la reserva a la prueba dirigida y evita repetirlas. En el PR corre [lo que toca el cambio](../rules/tests.md) y todo entero corre de noche.

## 2. Mapa de carpetas → punteros

El mapa de responsabilidades y punteros vive en [arbol.md](arbol.md#mapa-de-carpetas--punteros).

## 3. "Si vas a tocar X, leé Y"

La tabla vive solo en el [`AGENTS.md` raíz](../../AGENTS.md#antes-de-escribir-código-el-arnés) y no se copia acá. Una ficha nueva suma su fila ahí, en el mismo commit.

## 4. Verificación del arnés

`src/test/harness.test.ts` usa la lista explícita `ClosedStages`, que se actualiza al cerrar cada etapa sin asumir continuidad numérica. Un «Copiá de» marcado `(E#)` se exige solo cuando esa etapa está cerrada; un rango se exige cuando todas las etapas incluidas cerraron. El test falla si:
- una carpeta del mapa que ya existe no tiene `AGENTS.md` y `CLAUDE.md`;
- hay un enlace roto en un puntero o en una ficha;
- una ficha no tiene sus secciones;
- un "Lo verifica" nombra un test cuya etapa `(E#)` ya cerró y que no existe. Los tests de etapas futuras pueden no existir todavía;
- un test de pantalla (`*Page.test.tsx` o `*Page.spec.tsx` con inicial mayúscula) omite axe, incluso fuera de `pages/` ([accesibilidad](../rules/accesibilidad.md)).

El CI del front baja el back al lado, en `../ArquitecturaBaseMutitenant` (la rama del mismo nombre si el back la tiene, si no `main`), así que los enlaces al repo hermano también se verifican en CI (ADR 0016).

## 5. Cadencia de verificación

Cada cambio coherente se cierra con un test focal rojo/verde cuando hay lógica y con las comprobaciones de build y lint del alcance afectado en verde antes del commit. Una etapa los corre completos una vez, en la revisión de «Código listo»: `npm run build`, `npm run lint`, `npm test` y `npm run contracts:check`. El CI, con el back bajado al lado (ADR 0016), prueba en cada PR lo que toca el cambio y todo entero de noche ([tests](../rules/tests.md)). Su verificación suma el E2E real y la comparación visual con el tablero aprobado. Para una pantalla nueva, los tests cubren solo los estados y recorridos que realmente existen, además de los controles críticos aplicables de [tests](../rules/tests.md).

Mantenimiento: igual que en el back ([arnes.md §6](../../../ArquitecturaBaseMutitenant/docs/architecture/arnes.md#6-mantenimiento)). La documentación se verifica con `realinear-docs --detectar` en 0.
