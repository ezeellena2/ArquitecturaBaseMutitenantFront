# Tema visual · Tinta compacta (2026-12-13)

**Listas compactas.** [Usuarios de Organización](../design/estudio/Usuarios-Compacta/README.md) fija identidad, menú y detalle en las cuatro marcas. Usá los tokens de la marca para selección, foco y controles. El punto de activo y el riesgo conservan su significado semántico en todas las paletas. Comprobá contraste de texto, íconos y foco sobre selección y sobre la hoja. Las medidas están en [responsive](../rules/responsive.md).

Mandan los ocho tableros «Criterio» y, para cada pantalla, [su tablero aprobado](../design/lienzo/README.md#qué-dibujo-mirar), sobre cualquier descripción textual. Estos tokens van en `src/index.css` como variables CSS, y los componentes los usan siempre por nombre, nunca con el valor. Reemplaza los colores, la marca y el menú lateral de `../ArquitecturaBaseFront/docs/design/visual-baseline.md`. La densidad compacta, la banda de título, los listados y las migas siguen como dice la sección "UI y pantallas" de [`frontend.md`](frontend.md).

## Comparar las cuatro marcas en el Estudio

Con la [biblioteca V1E](../design/estudio/V1E-Sistema/guia.md) contrastá el mismo acceso y estado en `generico`, `nexobyte`, `tower-travel` y `del-sud`. Compará las reglas de `src/index.css` con el adaptador del Estudio. En Del Sud verificá especialmente cabecera azul, lateral claro, logo y selección. Original conserva la fuente histórica. La variante de marca deja intactos permisos, secuencia, mensajes, importes y estados.

Usá `--marca-boton` con `--marca-boton-tx` para el botón principal, `--marca` para lo marcado, `--marca-tx` para un enlace, y los tokens de foco y estado para su función. Reservá `--portada` y `--detalle` para los usos definidos en ingreso. Al revisar una propuesta respetá por separado la identidad del sitio público, los documentos emitidos y las plantillas de comunicación. Una captura de marca del Estudio nunca redefine esos recursos.

## Colores

La composición **Tinta** usa la paleta **Petróleo**. El lateral grafito identifica el espacio de trabajo. La barra superior y el segundo panel son blancos. Las opciones tienen líneas finas, incluso cuando el menú se contrae. Esta elección reemplaza la paleta Pradera y las medidas de la decisión 180. Se mantienen los textos completos (174), el activo con barra (173) y los tres chevrones (292).

El color de la interfaz se define en `src/index.css`, para los tres accesos. Cambiá el grupo de marca y el de lateral juntos y comprobá los contrastes en `theme-tokens.test.ts`. En Empresa, cada organización puede elegir colores y letra desde Administración › Marca. El logo de cada organización viene de su página pública. El selector de **Diseño del PDF** guarda el color del documento, con verde por defecto (valor nulo). Sus muestras y la vista de plantilla tienen tokens propios. La impresión mantiene la paleta anterior.

### Marcas de ingreso

**Genérico** es el estilo predeterminado. Usa Tinta con Petróleo, el nombre Portal y una ilustración de paisaje sin marcas comerciales. El primer círculo permite volver a este estilo. Para las capturas del manual usá una pestaña limpia o elegí **Genérico** antes de empezar. Al ingresar desaparece el selector de muestras.

Los enlaces personales usan `/login?marca=generico` y los de empresa `/login/empresa?marca=generico`. Para abrir otro estilo, reemplazá el valor de `marca` por su identificador del catálogo. Los enlaces sin parámetro conservan la elección de la pestaña.

`BrandProvider` solo se monta en el dominio principal. Lee el catálogo cerrado de `src/shared/lib/brand.ts` en ambas rutas de ingreso y conserva el identificador en `sessionStorage` con la clave `arquitecturabasemt.brand` para el regreso de la autorización. Si el navegador bloquea el almacenamiento, conserva la selección en memoria hasta recargar. Cada pestaña mantiene su elección. La marca no modifica el acceso, la organización, el retorno, los documentos ni la página pública del subdominio.

`src/index.css` agrupa las variantes de pantalla bajo `data-brand`. El selector usa muestras bicolor. Las portadas usan `--portada` para el contraste, `--detalle` para el acento y `--titulo-ingreso` para el encabezado. Los logotipos y las portadas se sirven desde `public/brands/`. La ilustración genérica y la de viajes son propias. Los demás recursos pertenecen a las referencias visuales aprobadas.

### Marca de la organización

Con sesión, `data-brand` vale `generico`. En las rutas de Empresa, incluso Mi cuenta, Más y Avisos, `BrandProvider` usa `organizationBrand` de `/api/me` únicamente si la cuenta, el acceso y la organización activa coinciden con la sesión. El cambio de acceso desmonta la hoja anterior. Personal, Plataforma, portada, directorio y documentos legales conservan el tema base. No se persiste la marca de la organización en el navegador.

Usá `derivePalette` de `src/shared/brand/palette.ts` también para la vista previa. Ajusta cada tono en pasos de 1 % y devuelve las diferencias y sus avisos. La [regla de contraste](../../../ArquitecturaBaseMutitenant/docs/plans/marca/spec-parte-colores.md) exige 4,5:1 para leer y 3:1 para distinguir controles. `applyBrand` limita la hoja a pantalla con `@media screen`. Activa `data-cabecera` para una barra propia y `data-enlaces` cuando el color de enlace se parece al texto. Con los seis colores en automático y la letra Inter no agrega ninguna hoja.

### Paleta base

| Token | Valor | Uso |
|---|---|---|
| `--lateral` | `#232a32` | fondo del menú principal, también contraído |
| `--lateral-titulo` | `#fff` | organización y cuenta |
| `--lateral-texto` | `#dee0e2` | opción sin seleccionar |
| `--lateral-tenue` | `#c6c8ca` | correo y tipo de acceso |
| `--lateral-borde` | `#434b55` | bordes de la cabecera y de la cuenta |
| `--lateral-hover` | `#343b42` | opción al pasar el mouse |
| `--lateral-activo` | `#1c4948` | fondo del panel abierto o de la ruta actual |
| `--lateral-separador` | `#55626c` | línea entre opciones con los extremos difuminados |
| `--lateral-seleccion` | `#e6fffa` | texto del módulo abierto |
| `--lateral-acento` | `#a3c9c5` | marca, indicador activo, foco y contador en grafito |
| `--pdf-verde` | `oklch(0.48 0.115 140)` | muestra del documento |
| `--pdf-azul` | `#255b9c` | muestra del documento |
| `--pdf-petroleo` | `#016869` | muestra del documento |
| `--pdf-bordo` | `#8f2e3d` | muestra del documento |
| `--pdf-gris` | `#61666e` | muestra del documento |
| `--marca` | `#00695e` | enlaces fuertes, la barra del activo del menú y el avatar |
| `--marca-h` | `#00584f` | hover sobre superficies pintadas con `--marca` |
| `--marca-boton` / `--marca-boton-h` / `--marca-boton-tx` / `--marca-boton-borde` | `var(--marca)` / `var(--marca-h)` / `var(--superficie)` / `rgba(0, 0, 0, 0)` | botón principal (sólido), su hover, su texto y su borde cuando el color es claro |
| `--marca-t` | `#e5f0ef` | fondo tenue: sugerencia del teléfono y lo elegido (la banda ya no lleva ícono, 173); el cartel de información lo deja con la 210 |
| `--sugerencia-tx` | `oklch(0.3 0.06 140)` | texto de la tarjeta de sugerencia del teléfono (M-Inicio-Personal) |
| `--marca-tx` | `#00695e` | texto sobre `--marca-t` y el ítem activo del menú |
| `--portada-fin` | `var(--marca)` | punta final del degradé de la banda de portada (`page-cover`) |
| `--cab-acento` | `var(--marca-tx)` | todo texto de marca sobre un encabezado `--cab`, también la columna que ordena. Ahí adentro `--marca-tx` ya vale esto: lo da una regla de `index.css` |
| `--cabecera-titulo` | `var(--superficie)` | texto principal sobre una barra superior de color (`[data-cabecera]`) |
| `--cabecera-fondo` | Solo con barra de color | fondo de la barra superior y cabecera del menú |
| `--cabecera-texto` / `--cabecera-tenue` | Solo con barra de color | texto y ayudas |
| `--cabecera-hover` / `--cabecera-borde` / `--cabecera-acento` | Solo con barra de color | interacción, separación y foco |
| `--fondo` | `#f6f8fc` | fondo de la pantalla |
| `--cab` | `#edf2f9` | encabezados gris frío de tablas, cajas (también las que llevan ícono, 349) y diálogos |
| `--s2` / `--s3` | `#f6f8fb` / `#e7edf6` | superficies tenues (buscador, el paso del mouse por una opción de un segmentado) |
| `--borde` / `--borde2` | `#dfe5ed` / `#818ea0` | bordes normal y fuerte |
| `--borde-cab` | `#dbe3ef` | línea de abajo del encabezado gris frío de un diálogo o de una caja («Criterio · Diálogos», «Criterio · Formularios») |
| `--borde-bandera` | `oklch(0.24 0.014 78 / 0.12)` | borde suave de una bandera (selector de país) |
| `--t1` / `--t2` / `--t3` | `#17253a` / `#46556c` / `#606d81` | texto principal, secundario y tenue |
| `--velo` | `oklch(0.2 0.014 78 / 0.42)` | velo detrás de diálogos y hojas móviles, igual al lienzo |
| `--visor-foto` | `oklch(0.24 0.02 150)` | fondo detrás de la foto en el visor de escritorio (WA-Chats-Visor) |
| `--visor-fondo` | `oklch(0.18 0.015 150)` | fondo del visor de fotos a pantalla completa en el teléfono (M-WA-Chats-Visor) |
| `--lado` | `#edf2f9` | realce claro de la portada pública |
| `--lado-borde` | `#d4dde9` | bordes del marco |
| `--lado-hover` | `#e5f0ef` | hover en el marco |
| `--lado-t2` | `#46556c` | texto de las opciones del menú lateral y del panel que no están activas |
| `--lado-guia` | `#c9d3e1` | línea a la izquierda de las opciones de un grupo abierto del panel («Gestión de usuarios») |
| `--superficie` | `#fff` | el blanco de las superficies: cajas, tablas, diálogos, menús, campos y botones secundarios (era `--lado-activo`, la pastilla del activo, que salió con la base de la 12, 173) |
| `--panel` | `#fff` | segundo panel, blanco |
| `--fila-alterna` | `#f9fbfe` | filas alternadas de las tablas |
| `--fila-hover` | `#edf5f4` | fila al pasar el mouse |
| `--ok` / `--ok-t` | `oklch(0.44 0.12 155)` / `oklch(0.95 0.05 155)` | estado correcto: texto y fondo tenue |
| `--alerta` / `--alerta-t` | `oklch(0.5 0.12 70)` / `oklch(0.96 0.06 85)` | alerta: texto y fondo tenue |
| `--alerta-tx` | `oklch(0.4 0.1 70)` | texto de la banda ámbar del teléfono («Otra persona cambió esto») |
| `--peligro` / `--peligro-t` | `oklch(0.568 0.2 25)` / `oklch(0.97 0.02 25)` | peligro (errores, acciones destructivas): texto y fondo tenue |
| `--peligro-banda` | `oklch(0.96 0.03 25)` | fondo de los avisos de error del asistente (la falla de un turno y el adjunto que no se pudo subir); la banda del teléfono pasó a blanca con el filo rojo (210) |
| `--peligro-tx` / `--peligro-borde` | `oklch(0.45 0.17 25)` / `oklch(0.57 0.2 25 / 0.4)` | texto rojo de los avisos sobre fondo tenue (la franja de error, el cartel de problema, la banda «Sin conexión» del teléfono y el motivo del aviso importante) y borde del botón de peligro |
| `--punto-ok` / `--punto-alerta` / `--punto-apagado` / `--punto-pendiente` | `oklch(0.6 0.13 155)` / `oklch(0.72 0.15 70)` / `oklch(0.75 0.01 78)` / `oklch(0.62 0.12 240)` | punto de estado: activo, atención, apagado y pendiente |
| `--casilla-incluida` | `--marca` al 45 % sobre `--superficie` | casilla marcada y apagada, en el color de la marca, claro: lo incluido o lo que quien edita no puede dar (Rol-Base2, 260 y 269) |
| `--franja` / `--franja-ok` / `--franja-mal` / `--franja-accion` | `oklch(0.27 0.012 60)` / `oklch(0.78 0.14 155)` / `oklch(0.75 0.15 25)` / `oklch(0.84 0.12 130)` | franja oscura de los avisos pasajeros del teléfono: fondo, filo e ícono de lo que salió bien, filo e ícono de lo que falló y acción («Copiar código»); la atención va en `--punto-alerta` y la información en `--punto-apagado`, el gris de `.f-snack .neu` (210) |
| `--aviso-ok` | `oklch(0.55 0.13 155)` | filo e ícono de lo que salió bien en los avisos de la compu (210) |
| `--telefono-fondo` | `oklch(0.93 0.012 150)` | fondo del teléfono de una vista previa de WhatsApp, alrededor de la hoja blanca («Así lo ve quien lo recibe», como el teléfono del lienzo) |
| `--foco` | `var(--marca)` | anillo de foco |
| `--foco-halo` | `rgba(0, 105, 94, 0.22)` | halo de 3 px alrededor del foco |

Los nombres de esta tabla son los **únicos** que usan los componentes. Los `--color-*` de ArquitecturaBaseFront no se heredan. Las variables de shadcn (`--primary`, `--ring`, `--destructive`, `--border`, `--input`, `--background`…) existen en `index.css` solo como **alias** de estos tokens: `--primary: var(--marca)`, `--ring: var(--foco)`, `--destructive: var(--peligro)`, `--border: var(--borde)`, `--input: var(--t3)`, `--background: var(--fondo)`. El borde de control alcanza al menos 3:1 sobre `--fondo` y `--peligro` sobre `--peligro-t` alcanza al menos 4,5:1.

El estado es un **punto de 8 px y la palabra, sin fondo** («Criterio · Tablas y listas»). Los tonos de `statusTones` pintan el punto (`StatusDot`, `StatusBadge`, `StatusMark`); la palabra va en el color del texto:

| Tono | Punto |
|---|---|
| `success` | `--punto-ok` (activo, verificado, publicada) |
| `warning` | `--punto-alerta` (vencida, por borrar, sin verificar) |
| `danger` | `--peligro` (despublicada por la plataforma) |
| `neutral` | `--punto-apagado` (de baja, borrador) |
| `pending` | `--punto-pendiente` (invitación pendiente, difusión programada) |

## Forma
- **Escritorio con mouse desde 1024 px.** La raíz mide 87,5 % (14 px con la base estándar). La tabla de clases de `index.css` conserva la letra nominal con un mínimo de 12,25 px. Para una clase de letra nueva usá el tamaño nominal dividido por 14 en rem, con cuatro decimales. La misma tabla limita las esquinas de los controles a 5 px. El test de tema verifica la cobertura. El teléfono mantiene su escala y sus blancos táctiles de 44 px.
- **Medidas efectivas a 1366 × 768.** Menú y panel de 222 y 230 px, letra de 14, fila de 38 en el lateral y 36 en el panel como mínimo. En el lateral quedan unos 9 px arriba y abajo de cada opción, y en el panel, 3,5 (349). La línea de 1 px se desvanece en los extremos. La selección lleva una marca corta de 3 × 20 y el foco de teclado queda separado 2 px del fondo activo. La barra superior mide al menos 52. El título mide 22 y la tabla usa letra de 13, cabecera de 36 y fila de 34. Los filtros y los campos comunes miden 34. El contenido largo puede aumentar esos altos. Las demás medidas de los tableros previos se leen como nominales.
- **Sin sombras, salvo en menús, desplegables y tooltips** (173): la profundidad la dan el borde de 1 px y el escalón de luz entre el fondo y la superficie. Queda `--sombra-menu`, en los menús, los desplegables y los tooltips; salieron las de las tarjetas, los botones, los diálogos, el aviso de abajo, la flecha del menú lateral, las hojas, la franja y el «+» del teléfono, la tarjeta de la página pública y la del directorio. Un anillo de foco o un borde dibujado con `box-shadow` (`0 0 0 1px`, `inset`) no es una sombra y queda. `theme-tokens.test.ts` frena otra.
- Tarjetas (filtros y tablas) con radio de 16 px (7 en la compu), borde `--borde` y sin sombra.
- **Cajas de un formulario** («Criterio · Formularios», `.caja2`; `Section`): borde `--borde`, radio de 12 px y sin sombra; el encabezado gris frío de 40 lleva la línea `--borde-cab` y el botón chico a 4 del borde.
- Botones normales de 36 px y 14 px de texto; los compactos, de 32 px y 13 px. Ambos usan radio de 8 px, que es **el radio de un control**. El principal es sólido en `--marca-boton`, con el texto en `--marca-boton-tx`, sin degradé ni sombra, y `--marca-boton-h` al pasar el mouse (173); el botón que confirma algo que destruye es sólido en `--peligro` (161).
- **Filtros, etiquetas y contadores** (173): los filtros y las etiquetas, con el radio de un control, nunca en pastilla; un contador (el de una pestaña, el de una opción del menú) va como texto, sin fondo. El número de la campana es un cuadrado chico con el mismo radio.
- **Tablas:** si queda poco espacio entre los 768 y los 1280 px de pantalla, las columnas se reparten por contenido y, si hace falta, se desplaza solo la tabla. El encabezado sobre `--cab`, filas alternadas (`--fila-alterna` desde la primera) y encabezados que bajan de línea en lugar de pisarse. **Entre columnas va una línea fina** del tono de la que separa las filas, en el encabezado y en el cuerpo. Es una sombra interior de la celda y no un borde, así una columna fija se la lleva al desplazar. La última fila conserva su línea, salvo que la tabla toque el borde de su caja (137).
- **Letra:** la de toda la app sale de `--font-sans`, Inter por defecto. Las otras seis que puede elegir una organización están en `src/shared/brand/`, ajustadas al ancho y al alto de Inter, y su licencia se publica en `licencias-letras.txt`.
- **Marca:** el nombre del producto, en 700, sin cuadrado ni degradé (173). El menú lateral usa `--lateral-acento` y las pantallas públicas usan `--t1`. Reemplaza el cuadrado con degradé de `--marca` a `--marca-2` y su sombra.
- **Banda de la página:** el título y su segunda línea, sin ícono de la sección; una pantalla interna lleva «‹» antes del título (173).
- **Avatar:** un cuadrado chico con la inicial, relleno de `--marca` y la letra blanca en 600, con radio de 6: 32 en la barra de arriba y en el pie del menú (173). En el lateral grafito los tonos se invierten. Sin círculo ni degradé. En la cabecera de tu menú y en las filas del teléfono conserva su medida, también cuadrado (radio de 8 hasta 44 y de 12 más grande); el de una invitación sin cuenta, gris.
- Los rótulos de grupo del menú van sin mayúsculas ("Administración", no "ADMINISTRACIÓN").
- **Teléfono:** el «+» flotante, la hoja que sube desde abajo y la franja oscura de los avisos van sin sombra (173). La hoja se separa con el velo; el «+» y la franja, por su color. Los grupos son blancos sobre `--s2`, con radio de 14 px y un borde de 1 px en `--borde`.
- **Página pública** (tableros Pagina-Publica y M-Pagina-Publica, `shared/ui/PublicPageCard`): la tarjeta blanca de 560 como máximo, con radio de 20 (18 en el teléfono) y borde `--borde`, sin sombra (173), sobre `--fondo` con el brillo `--fondo-brillo` arriba a la derecha, como el tablero.
- **Tarjetas del directorio** (Landing, Landing-Movil, Directorio y M-Directorio, lienzo v112, `.lp-emp a:hover`): al pasar sobre una empresa, solo el borde `--borde2`, sin sombra (173). Su logo o iniciales mide 44 y su radio es 12; la tarjeta tiene radio de 16.
- **Diálogos y menús de la compu** («Criterio · Diálogos», `.cd`; los menús y listas que se abren, `.menu` y `.o-lst`): el diálogo, con borde y sin sombra, sobre el velo; el menú, el desplegable o la lista que se abre y el tooltip conservan `--sombra-menu` (`0 12px 32px oklch(0.24 0.014 78 / 0.14)`).
- **Dos vistas de lo mismo** («Criterio · Menús», `.o-seg`; `SegmentedControl`): las opciones en partes iguales, de 30 (44 × 44 en el teléfono); **la elegida va rellena en `--marca`, con la letra blanca, y las otras, blancas, con su texto entero** (142). Reemplaza la vía `--s3` con la elegida en blanco y su sombra, que no se distinguía: la vía es blanca, con un borde de 1 px en `--borde2`. El foco es un anillo de 2 px por fuera, separado 2 px. El de un formulario (`RadioGroupField variant="segmented"`, `.seg`) mide 36 como un campo; en ingreso, registro y recuperación se cambia el campo con «Usar WhatsApp» o «Usar correo» junto al rótulo. «Agregar método» usa `Picker`.
- **Lo elegido, en todo el sistema** (142): nunca solo un tinte, con 3:1 contra lo no elegido y el texto a 4,5:1. La tarjeta elegida suma un borde de 2 px en `--marca` y el fondo `--marca-t`; en un desplegable de un filtro, la elegida lleva la tilde a la izquierda, y la fila abierta de una tabla y la conversación abierta del chat, `--marca-t` y una barra de 3 px en `--marca` al inicio.
- **El ítem activo del menú** tiene una barra de 3 px a la izquierda, texto en 600 y fondo diferenciado. En grafito se usa petróleo claro y en el panel blanco, petróleo oscuro. El foco de teclado rodea toda la opción.
- **Avisos pasajeros en la compu** (tablero Avisos): abajo a la derecha, una tarjeta blanca de 340 con borde `--borde2` y radio de 10 (5 en la compu), sin sombra (173); el tipo va en el filo y en el ícono (210, abajo).
- **Avisos según el tipo** (210, desde la segunda parte de la base): **el fondo nunca dice el tipo.** Todo aviso, la franja de error de un formulario y el cartel o la banda que bloquean una pantalla son blancos, con la tinta de siempre, un filo de 3 px a la izquierda y el ícono en el color de su tipo: `--aviso-ok` con tilde (bien), `--t2` con (i) (información, para no confundirse con la marca), `--alerta` con triángulo (atención) y `--peligro` con octógono (`ErrorIcon`, error). La ✕ va adentro, a la derecha. La franja oscura del teléfono sigue igual para todos, con el mismo filo e ícono. Las clases salen de `shared/ui/noticeTones.ts` (`FormError`, `Banner`, `PhoneBand` y «Sin conexión»); el aviso de abajo lo pinta `index.css` con los mismos colores. `--marca-t`, `--alerta-t`, `--peligro-t` y `--peligro-banda` dejan de usarse en avisos.

## Menú lateral y panel de Administración

**Marco aprobado · Decisión 328 del 19/12/2026.** Genérico en escritorio y celular. La comparación final de cada tarea usa el ancho real que deja su marco. Los ejemplos que aíslan el contenido conservan su valor para la densidad. Usá los tokens de cada marca y los [controles MN01 a MN08](../design/estudio/V1E-Sistema/pruebas.md#marco-de-navegación).

| Acceso | Composición en escritorio | Teléfono con los módulos del ejemplo |
| --- | --- | --- |
| Personal | Inicio, Mensajes y Mi cuenta directos. La bandeja pertenece a Mensajes | Inicio, Asistente, Mensajes, Más |
| Organización | Inicio y paneles de WhatsApp, Gestión de formularios y Administración. Usuarios y Roles dependen de Gestión de usuarios dentro de Administración | Inicio, Asistente, Chats, Contactos, Más |
| Plataforma | Gestión agrupa Organizaciones, Cuentas y Recuperaciones. WhatsApp abre Consultas. Administración agrupa Seguimiento (Auditoría y Trabajos), Configuración (General, Documentos legales, Formularios y Soporte) y Módulos. Inicio depende del aporte correspondiente | Organizaciones, Asistente, Cuentas, Consultas, Más |

Las combinaciones dependen de la navegación autorizada. El operador de Plataforma conserva su cuenta exclusiva. Al cambiar de perfil se descarta el contexto privado anterior. Separá el uso cotidiano de WhatsApp y Asistente de sus ajustes administrativos. En Organización, Datos de las personas depende de Administración. El sitio público conserva su propio marco.

Al entrar o recargar una ruta de panel abrí el panel y el grupo de la coincidencia más específica. Una ficha hija conserva la opción madre. Explorar otro panel mantiene el contenido y las migas de la ruta actual hasta elegir destino. Contraer el lateral y cerrar el submenú son acciones independientes. Al redistribuir conservá búsqueda, filtros, orden, página, posición, selección, edición y foco según la tarea. Inicio y las entradas directas dejan libre el espacio del panel.

- **Arriba:** Inicio y los módulos de uso diario del producto. **Abajo de todo**, después de una línea en `--lado-borde`: "Administración". Un módulo de uso diario (como WhatsApp, en la E11) abre su propio panel al lado del menú, como Administración, y se abre uno a la vez («Criterio · Menús», R10).
- **Opciones.** La misma fila en el lateral y el panel, sin recortar nombres. La línea de separación ocupa el espacio entre filas, sin sumar alto. Un grupo abierto usa una guía vertical y deja espacio antes del siguiente.
- **Barra superior.** Migas a la izquierda, con la actual destacada. A la derecha van la campana y el menú de cuenta.
- **Contraer y expandir (292).** Los tres chevrones están a la derecha de Inicio y, con el menú contraído, debajo del ícono. Funcionan con el segundo panel abierto. La flecha redonda de su borde cierra únicamente ese panel.
- **Administración** abre al entrar a una de sus rutas. El grupo de la ruta actual empieza desplegado. Mientras la persona siga ahí se respeta lo que cambió a mano. Otro grupo lleva a su primera opción. Se puede cerrar Administración tocándola de nuevo.
- **En el teléfono** no hay menú lateral ni segundo panel: la Administración es un grupo de «Más», abajo («Criterio · Marco y pantallas»).

## Lo verifica
- `palette.test.ts` compara veinte casos y veintidós pares con el contrato compartido, sobre 2.000 paletas. `BrandProvider.test.tsx` cubre los cambios de sesión, la caché de la organización anterior y el dominio público.
- `scripts/estudio-diseno/matriz-cierre.mjs` prueba a 1440, 768, 390 y 320 px con ocho marcas en Empresa. La galería entrega los colores y la letra mediante la respuesta simulada de la cuenta y conserva los demás accesos sin marca propia.
- `theme-tokens.test.ts`: los tokens de esta tabla existen en `index.css`, ningún componente usa un color literal fuera de `index.css`, y ninguna ficha ni componente usa `--color-*` fuera de los alias de shadcn en `index.css`.
