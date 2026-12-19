# Diseño adaptable (computadora, tablet y teléfono)

**Decisión 325 · [Lista compacta](paginado-y-listados.md#lista-compacta).** En escritorio anclá ⋮ al control. Si falta espacio, abrilo hacia arriba. Centrá el detalle de consulta. En celular abrí menú y detalle como hojas desde abajo, de a una, con contexto, cierre y área segura. Conservá al menos 44 × 44 px de superficie táctil por control y 48 px por opción del menú móvil. En 320 y 390 px probá primera y última fila con barra inferior y texto largo. A 768 elegí por ancho útil entre paneles. En 1440 comprobá alineación y lectura sin mover el nombre. No reduzcas los blancos para ganar filas.

**Regla:** toda pantalla funciona a **390 px** (teléfono), **768 px** (tablet) y **1440 px** (computadora), y desde **320 px**, el teléfono más chico, sin cortar nada ni desplazarse de costado (traspaso 10). 320 es un ancho de prueba, sin tablero propio: se compara con el de 390. **Con sesión, el teléfono es una app** (tableros M-* y «Criterio · Marco y pantallas»), no la web achicada. Las piezas de `shared/ui` arman la app solas según lo que **declara** quien las usa: nadie dibuja una segunda versión a mano. **El acceso B2C y las páginas públicas se piensan primero para el teléfono.** Las reglas visuales del teléfono están en `frontend.md`, «UI y pantallas» › «Teléfono»; esta ficha dice cómo se declaran.

## Cómo se hace
- **V7B.** En `BottomNav` cada destino recibe la misma fracción del ancho disponible. El rótulo puede ocupar varias líneas y conserva el nombre accesible entero. En Usuarios la banda de marca va después del aviso de error y antes del cuerpo móvil. El botón de alta integrado conserva un blanco de 44 px. Comprobá los cinco destinos de Plataforma, Más y el último registro con teclado y área segura.
- **Modernización por tarea.** Para cada pareja conservá contexto, selección, filtro y retorno. Al pasar de columnas a una ficha, anteponé identidad, estado y dato decisivo. Una acción fija deja espacio para el último campo, el teclado y el área segura. Comprobá el foco y blancos de 44 × 44 px sin superposición incluso en las barras compactas de MS. Respetá la pieza de ingreso.
- Compará el mismo caso en Genérico, Nexobyte, Tower Travel y Del Sud a 1440 × 900 y 390 × 844. Cambiá el ancho real a 768 y 320 para comprobar el salto. El zoom del visor no prueba redistribución. Ver [casos V1E](../design/estudio/V1E-Sistema/pruebas.md).

Las pestañas copian la distribución móvil del tablero: `PageTabs.phoneColumns: 2` dispone dos por fila y permite filas adicionales (M-Cuenta-Plat). Conserva los grupos autorizados y el teclado de Radix; no se comprimen ni se ocultan grupos para que entren.
| Pieza | ≥ 1024 (computadora) | 768–1023 (tablet) | < 768 (teléfono) |
|---|---|---|---|
| Menú lateral y barra de arriba | menú fijo y colapsable; migas y tu menú | igual que la computadora | no hay: arriba va la barra de la app con el título (`AppBar`) y abajo, la barra con «Inicio» y «Más» (`BottomNav`); «Más» (`/mas`) reúne perfiles, Administración, Mi cuenta y Salir |
| `Page` | título, segunda línea y hasta 3 botones, sin ícono de la sección (173) | igual | título en la barra, con «‹» si es interna y el camino o el estado debajo (`phoneSubtitle`); el ⋮ en la barra, que abre una hoja desde abajo con el nombre de la ficha o de la lista de título, sin íconos y con las de peligro al final, en rojo y después de una franja («Criterio · Menús», v136); crear es un «+» flotante (`fab`); guardar va fijo abajo; el cuerpo, con margen, de borde a borde o gris (`phoneBody`); un chat, del alto de la pantalla, con el hilo que se desplaza adentro y la caja de escribir abajo (`phoneBody="chat"`, M-Asistente-*) |
| `FilterBar` | buscador y filtros en su tarjeta | igual | la lupa y el filtro son íconos de la barra; el filtro abre «Filtros» a pantalla completa, sin conteos (143 y 144) |
| `DataTable` | todas las columnas | todas las columnas | la fila de lista de la pantalla (`mobileRow`, con `ListRow`): de borde a borde, con el nombre y un segundo dato opcional al lado, el ⋮ solo si hay acciones adicionales; el paginado es «Cargar más» |
| `RowActions` | el ⋮ abre su menú | igual | el ⋮ abre una hoja desde abajo con el dato de la fila de título (`title`) y sin ✕; las de peligro, al final, en rojo y después de una franja |
| `Section` | caja con el título en el encabezado arena | igual | el título gris arriba y una tarjeta blanca (`card`), la tarjeta dentro de una página con margen (`inset`) o los campos sueltos (`untitled`) |
| `Dialog` | centrado, 560 px, o 420 (`size="sm"`: uno o dos campos y las confirmaciones); 640 solo la vista previa de la Página pública (`size="preview"`) | centrado | hoja desde abajo, con manija y botones de 48 a lo ancho; la confirmación, sin ✕ |
| Pantalla de edición | al editar, «Descartar cambios» y «Guardar cambios» en la banda; al crear, «Cancelar» y la acción | igual | los mismos botones, fijos abajo (`FixedActions`) |
| Avisos | lo que acabás de hacer, abajo a la derecha, blanco con el filo de su tipo (210); lo demás, en la campana (decisión del usuario del 2026-10-25) | igual | lo que acabás de hacer, en una franja oscura abajo, con el filo de su tipo; lo demás, en la campana de la barra. El motivo de lo apagado y la (i), en un tooltip sobre el control, como en la compu (211) |
| Pantallas públicas | dos mitades (formulario + panel de la marca) | igual | una columna, sin el panel; el sitio público, web con ☰ (la página de una organización, sin ☰) |
| Directorio público | tarjetas, buscador web y paginado con rango/página/flechas | igual | misma forma web: sin selector de tamaño, Cargar más ni BottomNav |
| Directorio público | tarjetas, buscador web y paginado con rango/página/flechas | igual | misma forma web: sin selector de tamaño, Cargar más ni BottomNav |
  ```tsx
  <DataTable columns={columns} rows={rows} rowKey={(row) => row.id} mobileRow={(user) => userPhoneRow(user, t, <RowActions … />)} />
  { id: "name", mobile: "primary" },          // el dato principal: siempre visible
  { id: "status", mobile: "status" },         // el estado, a la derecha
  { id: "email", priority: "low" },           // se oculta en la tablet
  ```
  Cada tabla tiene **una** columna `primary`. En la fila del teléfono, el ⋮ va solo si la fila tiene acciones; si no, se toca la fila.
- **Sitio público:** `SiteLayout` comparte header/footer. Landing-Movil y M-Directorio usan el Sheet del menú ☰ aprobado. M-Pagina-Publica no lleva ☰; con sesión, Tu cuenta abre la hoja del menú existente mediante `PublicAccessMenu`. Conserva marco web, sin barra privada ni otra versión de la tarjeta; `PublicPageCard` y su fondo se comparten con la vista previa.
- **Personal:** sin `bottomSections` explícitas, la barra toma Inicio + enlaces `feature` ya visibles, hasta cuatro y Más. Más reúne todos los módulos visibles en Secciones, manteniendo Mi cuenta y Salir. Empresa y Plataforma conservan sus manifiestos.
- **En la computadora, un dato por columna** (206): lo que lo aclara va en su propia columna, y nada va debajo de otro dato (263, que saca el texto secundario de la 206; [pantallas](pantallas-y-ui.md)). **En el teléfono**, la fila compacta prioriza el nombre y admite un segundo dato horizontal. Los metadatos se consultan al tocar el nombre. Dos datos sin relación nunca van juntos.
- **Tamaños:** en la computadora, botón normal de 36 px, chico de 32 y campo de 36; en el teléfono, campos y desplegables de 48 con letra de 16 (44 como mínimo, 213) y botones de 44 a 50. Ingreso y registro usan botones grandes de 44 y campos de 44 con radio 10 y letra de 15 en cualquier ancho (`FormField variant="auth"`). El tablero manda si este resumen difiere. Son medidas nominales: desde 1024 con puntero fino la raíz mide 87,5 % ([tema.md](../architecture/tema.md)); el teléfono y la tablet, en su tamaño.
- **Cortes:** los de Tailwind (`md` = 768 y `lg` = 1024), sin cortes propios. `useMediaQuery("(max-width: 767px)")` solo en el marco (`PrivateLayoutFrame`, que cuenta en `AppChrome` si es un teléfono) y en las pantallas fuera del marco; las demás piezas leen `useAppChrome()` o usan clases `max-md:`. **Una sola excepción:** `Page` usa `useMediaQuery("(max-width: 359px)")` para pasar la acción de la barra al ⋮ en un teléfono de 320 px (decisión 174). **Al imprimir** el marco no cambia de rama (`useMediaQuery(…, { ignorePrint: true })`, KAN-106: la hoja vertical mide unos 720 px y volver a montar la pantalla pierde lo que no se guardó); lo que sale en papel lo dicen las clases `print:` de cada rama: el contenido entero (`print:h-auto`, `print:overflow-visible`), sin menú, barra de arriba ni `BottomNav`, y de `AppBar`, solo el título y su bajada.
- **Secciones inferiores:** el manifiesto declara `bottomSections` con referencias a sus rutas e íconos móviles; el marco filtra por permiso y marca también los detalles de la sección. En Plataforma son Organizaciones, Cuentas, Recuperaciones y Más (`/plataforma/mas`); con un módulo que aporta Inicio, son Organizaciones (`/plataforma/organizaciones`), las secciones del módulo, Cuentas y Más, y Recuperaciones pasa a Más. Administración vuelve a Más y lleva su grupo debajo del título. Personal y Empresa: Inicio, las secciones de los módulos (hasta cuatro en total) y Más (`/mas`). Las opciones de menú y de panel de un módulo van al final de la barra (Chats y Contactos en Empresa, Consultas en Plataforma y Mensajes en Personal, E11); lo que no entra va al grupo del módulo en Más. Más de Plataforma no lleva Perfiles.
- **Tableros:** cada pantalla nueva se dibuja en el lienzo **a 1440 y a 390** antes de programarse. 320 no lleva tablero: se prueba con el de 390, que tiene que entrar sin cortar textos ni botones ([tests](tests.md)).

## Prohibido
- La web achicada en el teléfono: la marca arriba, la banda con ícono y resumen, cajas con cabecera arena o el ☰ (con sesión).
- Duplicar la lógica de una pantalla para el teléfono. Se admiten variantes de presentación, como una fila para teléfono, con los mismos datos y acciones.
- Anchos fijos en px en un contenedor de página o desplazar toda la página de costado. Las pestañas y la [tabla editable](paginado-y-listados.md) pueden desplazarse dentro de su propia caja.
- Esconder una acción en el teléfono sin que quede en el ⋮, en la barra o abajo.
- Un `DataTable` sin exactamente una columna `mobile: "primary"`, incluso si declara `mobileRow`. El componente verifica la cantidad al renderizar.

## Copiá de
- `src/areas/business/roles/pages/RolesPage.tsx` y `roles/columns.tsx` (`rolePhoneRow`) (E4) · `src/areas/business/roles/pages/RoleEditorPage.tsx` (E4: los datos sueltos y los botones fijos abajo de M-Rol) · `src/shared/ui/Page.tsx` · los tableros M-* del [lienzo vigente](../design/lienzo/README.md).

## Lo verifica
- Para diseño compacto, [recorridos de Usuarios y matriz LC01–LC09](../design/estudio/V1E-Sistema/pruebas.md#listas-compactas). Compará ambos tamaños y las cuatro marcas. El montaje del ejemplo no acredita la adopción en la aplicación.
- V7B se comprueba con `UsersPage.test.tsx`, `UserDetailPage.test.tsx`, `app.test.tsx`, `theme-tokens.test.ts` y [la prueba visual](../../scripts/estudio-diseno/prueba-usuarios.mjs). Revisá en dispositivo el teclado, el área segura y el lector.
- `scripts/estudio-diseno/sistema-visual.test.mjs` (V1E, después de E25) detecta un paso V1E en el dispositivo incorrecto. El ajuste con teclado, texto largo y área segura se comprueba en la pantalla.
- `columns-mobile.test.ts` (E1) recorre las definiciones exportadas de áreas y módulos. El arnés local revisa los arrays estáticos tocados en `columns.tsx` o en `DataTable`.

## Detalle
[frontend.md §4, «UI y pantallas» › «Teléfono»](../architecture/frontend.md#ui-y-pantallas)
