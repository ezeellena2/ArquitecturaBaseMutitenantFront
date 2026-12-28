# Accesibilidad

**Lista compacta.** El [estado habitual](paginado-y-listados.md#lista-compacta) se anuncia con el nombre y queda escrito en la ficha. Explicá el punto en la leyenda o resumen. Usá texto para toda excepción. Nombre y ⋮ tienen focos independientes y etiqueta inequívoca. Probá Tab, activación por teclado, salida con Escape y retorno al invocador. Para acciones de menú respetá la navegación del componente. Una hoja modal contiene el foco y bloquea el fondo. Cerrá el menú al abrir la ficha. Si desaparece la fila, elegí el siguiente destino válido dentro del mismo acceso. No dependas de color, hover, arrastre ni un gesto oculto.

**Regla:** toda pantalla cumple WCAG 2.2 AA. En cada archivo de pruebas de una pantalla se ejecuta **axe** sobre la pantalla cargada y se exige que pase. Verificá también teclado, foco y contraste real en el navegador.

## Cómo se hace
- **En cada archivo de pantalla** (`pages/*Page.test.tsx`), al final del caso de carga y en estados que cambien la interacción:
  ```ts
  import { axe } from "vitest-axe";
  expect(await axe(container)).toHaveNoViolations();
  ```
  (`vitest-axe/extend-expect` ya está en `test/setup.ts`).
- **Piezas de `shared/ui` que ya lo resuelven:**
  - `FormField` (rótulo, `aria-describedby`, `aria-invalid`, `aria-required`), también con la pieza para elegir adentro (`Picker`, 262): su botón se nombra con la etiqueta y lo elegido, y lleva el error;
  - `IconButton` y `RowActions` (nombre obligatorio: `aria-label` con el dato de la fila, "Acciones de Tomás Acosta");
  - `Dialog` (foco atrapado y devuelto con `useRestoreFocusOnClose`; si lo abre una opción de un ⋮, que se va con el menú, `RowActions` y `Page` le pasan a la opción su botón y el diálogo lo recibe como `returnFocusTo`, también `ConfirmDialog`);
  - `DataTable` (encabezados, `aria-sort`, `aria-busy`);
  - `DateText` (`<time>`);
  - `EmptyValue` ("Sin dato");
  - `CountrySelect` ("País: Argentina, +54").
- **Teclado:** todo lo que se hace con el mouse se hace con Tab, Enter, Espacio, Escape y las flechas. Los tests abren los desplegables con el teclado. En las pestañas, las flechas mueven el foco y Enter o Espacio abren la enfocada: ninguna se abre con solo recibir el foco, así «Seguir editando» devuelve a la pantalla sin volver a pedir la salida (`tabs.tsx`). Si abrir una cambia de pantalla o pasa por una carga, el foco sigue en esa misma pestaña de la nueva; entrar por un enlace o volver atrás no lo mueve (`tabs.test.tsx`). Las teclas que mueven la pantalla (Re Pág, Av Pág, Inicio, Fin, Espacio y las flechas) mueven el contenido aunque el foco esté en el menú, en la barra o en la barra de abajo del teléfono (213): `PrivateLayoutFrame` le pasa el foco a `main`, que es el que se desplaza, y un campo, un botón con Espacio, el panel de un módulo, como el del Asistente, un menú abierto y los diálogos se quedan con la suya (`PrivateLayoutFrame.test.tsx` y `AssistantPanel.test.tsx`). En el teléfono ese panel tapa la pantalla: mientras está abierto, `main` va con `inert`. Un control apagado con motivo se alcanza con Tab, y el lector dice su nombre, «no disponible» y el motivo (211). La (i) de una ayuda también: es un botón, «Más información sobre …», descrito por su texto, que Enter o Espacio abren; un diálogo que se abre no le da el foco aunque sea lo primero (`InfoTip.test.tsx`).
- **Foco visible:** el anillo de foco usa el token `--foco` (que apunta a `--marca`) con el halo `--foco-halo` de 3 px ([tema.md](../architecture/tema.md)); `--ring` de shadcn es solo su alias en `index.css` (utilidades `ring-ring` y `outline-ring`). No se quita nunca. En Tailwind 4, `outline-none` apaga también el `focus-visible:outline-2` del mismo elemento, y el foco no se ve: lo frena `ui-usage.test.ts`.
- **Contraste:** los tokens de `index.css` están definidos con contraste AA (4,5:1 para texto y 3:1 para bordes de controles e íconos). Un color nuevo se agrega como token y se mide.
- **Movimiento:** las animaciones respetan `prefers-reduced-motion`.
- **Idioma:** `<html lang>` sigue a la cultura (lo hace `shared/i18n`).

## Prohibido
- `onClick` en un `div` o un `span` (Tab no los alcanza).
- Un botón de solo ícono sin nombre.
- Quitar el contorno sin reemplazarlo por una señal visible de foco. El arnés avisa en controles con estilos directos o clases literales. Si el reemplazo vive en otra regla de estilo, comprobalo con Tab y Mayús+Tab.
- Transmitir información solo con color: un estado lleva texto además del punto.
- Deshabilitar axe en un test.

## Copiá de
- `src/areas/business/users/pages/UsersPage.test.tsx` (E6): axe en la lista y en el diálogo para invitar.

## Lo verifica

- Para diseño compacto, [recorridos de Usuarios y matriz LC01–LC09](../design/estudio/V1E-Sistema/pruebas.md#listas-compactas). Compará ambos tamaños y las cuatro marcas. El montaje del ejemplo no acredita la adopción en la aplicación.
- `harness.test.ts` (E0) exige axe en las pruebas de pantalla de cualquier carpeta. Reconoce nombres con inicial mayúscula terminados en `Page` antes de `.test.tsx` o `.spec.tsx`. Incluye `FormSettingsPage.test.tsx` (E18) y excluye la prueba del hook `useEditPage`.
- El arnés del cambio detecta si se crea una prueba de pantalla sin axe o se quita su comprobación. Cada prueba de pantalla ejecuta axe en Vitest.

## Detalle
[frontend.md §4, "Accesibilidad y diseño adaptable"](../architecture/frontend.md)
