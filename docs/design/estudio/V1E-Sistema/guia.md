# V1E · Biblioteca del sistema de diseño

**Capítulos 03 y 04 · Decisión 325.** Al reconocer un registro, usá [Usuarios · Lista compacta](../Usuarios-Compacta/README.md). Nombre y hasta un dato en horizontal, estado habitual discreto, excepción escrita, ⋮ contextual y ficha de consulta. Para comparar, conservá las columnas necesarias. Contrastá [las 491 parejas](../revision-compacta.md) y [LC01–LC09](pruebas.md#listas-compactas) antes de sustituir otro listado.

La guía sirve para preparar, comparar y revisar pantallas. Tiene dos fuentes adaptables, doce capítulos y dos recorridos de 36 pasos. Cada capítulo enlaza dos ejemplos seleccionados entre las 13 parejas MS. Abrí **Probar** para navegar, **Estados** para elegir un capítulo y **Recorridos → V1E** para ir del criterio al estado concreto. El cambio de capítulo dentro de una maqueta es local. Para compartir un ejemplo identificá también el estado y la marca.

[Estudio](../../../../scripts/estudio-diseno/README.md) · [Reglas de pantalla](../../../rules/pantallas-y-ui.md) · [Teléfono](../../../rules/responsive.md) · [Tema](../../../architecture/tema.md) · [Pruebas y migración](pruebas.md) · [Inventario](../modernizacion.md)

## Qué decide cada fuente

1. La spec, las decisiones y la ficha funcional determinan acceso, permiso, campos, canales, estados y consecuencias. Si falta un dato, identificar lectura, dueño y resultado antes de convertirlo en un control.
2. El tablero vigente aprobado determina la composición de esa tarea. Para MS rigen V0, V1A, V1B, V1C y V1D en las cuatro marcas. V1E organiza las decisiones. La pantalla de la biblioteca, sus tarjetas de muestra y su menú pertenecen al Estudio.
3. Los [ocho Criterio](../../lienzo/README.md), las fichas del front y las piezas reales de `src/shared/ui` siguen siendo el punto de partida. La aplicación todavía tiene su escala y su comportamiento vigentes. Cuando haya una diferencia, identificar la decisión que la permite y limitarla a esa tarea.
4. Al proponer otra pantalla, buscar todas las apariciones del patrón. Comparar al menos dos tareas distintas antes de cambiar la pieza compartida, identificar consumidoras y resolver su migración. No ajustar otras pantallas con una sustitución global.
5. La aprobación de una vista de una organización no aprueba una operación de Plataforma. La marca elegida para una pestaña, el dominio público, la identidad del emisor y la apariencia de documentos son decisiones distintas.

## Consolidación V4F

Consultá los [14 recorridos V4F](pruebas.md#consolidación-v4f) al adaptar los capítulos 02, 11 y 12. Usá la ficha de la pareja, la situación y el acceso del caso. Los 102 pasos de acciones compactas por tamaño incluyen 77 tareas. En Registro de Plataforma, a 320 px, la tercera opción se sitúa 8 px por debajo de las dos primeras. En los controles compactos se distingue el tamaño visible de la zona que debe responder al toque. Probá esquinas y controles vecinos, incluidos diálogo y pie fijo. El capítulo de salida remite a las marcas y al control de la revisión de cada fuente.

## Consolidación V3G

Los [dos recorridos de 15 pasos](pruebas.md#consolidación-v3g) complementan los 36 de V1E por dispositivo. El índice de capítulos se mantiene. Para adaptar Formularios elegí una tarea del [inventario V4](../inventario-v4.md) y localizá el capítulo consignado en su fila.

- **02 · Acciones y ayuda.** El área que responde puede ser mayor que el fondo visible. En V2C, V2D y V2E los seis botones compactos conservan 36 px de alto y el área de 44 px está centrada en el control. Tener en cuenta el borde al medir. Asegurar al menos 44 px de ancho. Revisar centro, lados y esquinas, además del espacio entre dos acciones. Los 38 px de los pies de decisión de MS conservan su alcance.
- **06 · Consentimiento.** En MS-Suscribir comparar la confirmación con el retorno todavía pendiente. Una vez confirmado, volver a Módulos. Durante el alta las credenciales de pago pertenecen al checkout alojado.
- **07 · Seguimiento.** Al cambiar la tarjeta de un contrato vigente, identificar la suscripción, mantener la operación pendiente y proteger la acción de un segundo envío. Mantener separados confirmación, rechazo y resultado incierto. El ejemplo del Estudio usa datos ficticios.
- **12 · Control de salida.** Comparar los nombres y el resultado de los estados en la pareja. Si cambian por el dispositivo documentar el equivalente. Comprobar la misma autorización y el mismo destino con las cuatro marcas, además de foco, retorno y pantalla estrecha.

## Elegir la composición

| Capítulo | Qué se resuelve | Piezas de referencia en el front | Ejemplos del Estudio |
| --- | --- | --- | --- |
| 01 Marca y marco | Identificar el acceso antes de actuar y conservar el camino de vuelta | `Page`, `AdminPanel`, layouts y marca | MS-Modulos y MS-Catalogo |
| 02 Acciones y ayuda | Separar acción principal, salida, peligro y explicación del bloqueo | `RowActions`, `InfoTip`, `app/FixedActions` | MS-Confirmar y MS-Configuracion |
| 03 Listas y filtros | Comparar registros y volver a la selección | `FilterBar`, `DataTable`, `Pagination`, `app/ListRow` | MS-Suscripciones y MS-Catalogo |
| 04 Fichas y valores | Reconocer origen, vigencia y próxima modificación | `DetailGrid`, `List`, `StatusDot` | MS-Organizacion y MS-Ficha |
| 05 Edición y validación | Completar, corregir, conservar y confirmar | `Section`, `FormField`, `Picker`, `FormError`, `fields/` | MS-Precio y MS-Configuracion |
| 06 Consentimiento | Controlar importe, vigencia, reversibilidad y responsable | `ConfirmDialog`, `Sheet`, `ImportantNotice` | MS-Suscribir y MS-Confirmar |
| 07 Seguimiento | Identificar avance, titular, vencimiento y recuperación | `PageLoading`, `LoadErrorPage`, avisos | MS-Exportar y MS-Suscripciones |
| 08 Conexiones | Distinguir modo, credenciales, rotación y bloqueos | `Section`, `RowActions`, `ConfirmDialog` | MS-Configuracion y MS-Organizacion |
| 09 Comunicaciones | Comparar el mismo hecho en cada canal autorizado | Recursos del canal y vista previa del Estudio | MS-Mensajes y MS-Exportar |
| 10 Acceso y decisión | Separar propuesta, ejecución y texto comunicable | Permisos efectivos y confirmación del anfitrión | MS-Pedir y MS-Pedidos |
| 11 Estados y errores | Ofrecer la recuperación apropiada sin filtrar información | `FormError`, `LoadErrorPage`, avisos del entorno | MS-Pedidos y MS-Precio |
| 12 Control de salida | Revisar una misma tarea en las marcas actuales | Estados, pareja, comparación, recorridos y pruebas | MS-Modulos y MS-Mensajes |

Las piezas se buscan por nombre en `src/shared/ui` o en el layout vigente. El HTML de un lienzo usa elementos ilustrativos. No copiar sus estilos, iconos incrustados, montos, lógica ni nombres de clases al producto. Las piezas que falten se plantean en la etapa de implementación.

## 01 · Marca, color y escala

| Marca | Cómo reconocerla | Qué comparar |
| --- | --- | --- |
| Genérico | Portal y lateral grafito con acento petróleo | Legibilidad del símbolo y separación de la selección, el panel y el fondo |
| Nexobyte | Logotipo horizontal y acento verde | Espacio del logo y contraste del verde sobre el fondo tenue. Confirmación y éxito se distinguen con texto e icono |
| Tower Travel | Marca clara sobre azul oscuro | Evitar que el acento de marca indique error. Revisar la diferencia de foco, acción y selección |
| Del Sud | Lateral claro, cabecera azul y marca en negativo | La identidad mantiene contraste en ambos fondos. Revisar el segundo panel y los enlaces del correo |

- Leé `src/shared/lib/brand.ts`, `src/index.css`, `src/locales/es/common.json`, `src/layouts` y `public/brands`. El Estudio consume los temas del front. Cambiar marca conserva acceso, idioma, datos, filtros, estado, foco y borrador como criterio de producto. El visor puede volver a montar la escena.
- Usá `--marca` para la acción principal, `--marca-t` para el fondo seleccionado y el color de texto que contraste. Para el marco revisá `--lateral-*` y `--cabecera-*`. `--portada` y `--detalle` se reservan para la composición de marca. Fondo, borde, texto principal y secundario salen de sus tokens actuales. Revisá alto contraste y significado sin color.
- Los títulos, totales e importes no compiten. En una decisión económica presentá en orden el objeto, importe con unidad, fecha, consecuencia y acción. Importes con cifras alineadas al comparar, moneda regional y periodo explícito. Fechas civiles en la cultura del acceso y momentos con zona cuando afecte una decisión. Un valor desconocido nunca equivale a cero.
- Las muestras MS usan un título destacado en bloques de decisión y una jerarquía compacta en tablas y formularios. La densidad efectiva del escritorio la gobierna [Tema](../../../architecture/tema.md). Conservar la escala de texto del teléfono y los espacios entre secciones. Al crecer el texto, envolver y aumentar alto. No achicar la fuente para que entre un importe o un permiso.
- Una marca nueva requiere comprobar registro, nombres traducidos, logotipo, recursos, contraste, estados y ambos marcos. Repetir el mismo recorrido con el tema agregado antes de ampliar la matriz. No crear una copia de cada pantalla por marca.

## 02 · Acciones y ayudas

| Situación | Decisión |
| --- | --- |
| Acción de fila | Menú ⋮ con nombre accesible del registro. En celular abre una hoja con su título. Mantener una vía de salida y devolver foco |
| Decisión breve en MS | Cancelar junto a la acción principal, que va última. Escritorio de referencia de 48 px y teléfono de 38 px visibles dentro de 44 px táctiles. Separar las áreas y permitir dos líneas |
| Acción sensible | Identificar objeto, alcance y consecuencia. Separar la opción destructiva en el menú. La confirmación vuelve a nombrar la acción, el motivo y el contexto |
| Falta de permiso | Omitir la acción cuando no corresponde. Si el acceso vence al confirmar, salir de la escena privada, sin retener detalle o motivo ajeno |
| Requisito pendiente | El control no ejecuta. Proveer el motivo accesible con teclado y toque. En 08 y 12 la explicación tiene lugar propio para no ocultar la advertencia ni la fila siguiente |
| Ayuda o estado | Una sola explicación útil. Usar la ayuda común para el significado de un campo y el aviso de resultado para la operación. Un aviso de éxito no sustituye un dato actualizado |

La medida compacta corresponde al área visible de las decisiones móviles aprobadas. No convertirla en altura rígida del área interactiva ni en una redefinición de todos los controles. Mantener los tamaños de botones, filtros, tablas, iconos, ingreso y registro establecidos en la ficha mientras no se apruebe otra composición.

## 03 y 04 · Listas y lectura

- Listado que crece con búsqueda, filtros y paginado según el contrato. Conservar orden, página, selección y posición al regresar. Un filtro que cambia reinicia el cursor. El vacío inicial, la búsqueda sin resultados y un error requieren salidas distintas. Una lista local corta sin filtros sigue la regla de `List`.
- En escritorio, una columna por dato que necesita comparación. Separar precio vigente, futuro y fecha, identificar orden y acciones. Los indicadores solo resumen datos que devuelve el contrato. No extrapolar un total de la página actual ni sumar una consulta por fila.
- En celular conservar una columna primaria, prioridad de lectura, importe o fecha decisiva, estado textual y acciones. Los secundarios pueden ir al detalle si siguen siendo accesibles. Probar nombres largos e importes negativos, sin recortar la única referencia del registro.
- Mantener `DetailGrid` para pares homogéneos. Si importa una evolución, usar los dos valores con unidad y fecha o una secuencia temporal. Si importa la procedencia, separar máximo, plan, excepción, vencimiento y valor efectivo. Usar lista con iconos para beneficios distintos. Una ficha conserva grupos y pestañas de la pantalla vigente.
- Títulos, tarjetas de marca y estados con icono se justifican en MS por la decisión y la vigencia. Mantener `StatusDot`, el formato de tabla y los filtros comunes en las demás pantallas. No convertir cada fila en una tarjeta de métricas ni ocultar fechas por estética.

## 05 y 06 · Edición y confirmación

1. Agrupar por decisión. Etiqueta visible, unidad junto al valor, obligatoriedad comunicada, límites disponibles en contexto. Usar el campo compartido que admite entrada regional. Conservar selección y valores dependientes al volver.
2. Validar junto al campo y llevar el foco al primer problema. En datos nuevos preservar los demás campos. Si hay una versión más nueva, comparar los valores autorizados y pedir revisión. Nunca sobrescribir silenciosamente.
3. Mostrar quién confirma y qué alcance tiene la operación. En 02 la aceptación empieza vacía y solo habilita la salida con condiciones vigentes. En 08 se crea un precio nuevo con motivo. En 09 distinguir motivo interno y explicación pública.
4. Un solo intento visible. Durante la espera proteger el doble toque y el retroceso. Si se perdió la respuesta identificar el intento y consultar el resultado antes de repetir. Separar el regreso del proveedor de la confirmación efectiva.
5. En diálogos devolver foco al invocador o a un destino válido si la fila desapareció. Con teclado abierto mantener campo, error y acción accesibles por desplazamiento. Al salir con cambios aplicar la confirmación de la pantalla.

## 07 y 08 · Continuidad y conexiones

Un proceso distingue solicitud, progreso, disponibilidad, vencimiento, fallo y resultado incierto. Mostrar el siguiente responsable sin inventar porcentajes, plazos ni sondeo periódico. Un archivo solo se ofrece al titular autorizado mientras esté disponible. Una eliminación iniciada y una reactivación anterior al primer lote son situaciones diferentes.

En una conexión separar ambiente, estado y datos protegidos. Usar el sufijo que autoriza el contrato. No precargar una clave recuperada. Reemplazar y quitar exigen revisiones diferentes. La conexión de prueba y la habilitación de cobros reales tienen controles propios. Al retirar un módulo conservar la gestión autorizada de obligaciones existentes. Un conector ausente no puede ofrecer una acción operativa.

## 09 y 10 · Mensajes, accesos y delegación

| Contexto | Qué verificar |
| --- | --- |
| Plataforma | Operador exclusivo con permisos individuales. Mostrar el alcance antes de un cambio global. Consultar una organización conserva el contexto del operador |
| Organización y empresa | Organización activa, empresa si aplica y capacidad efectiva. No presentar el cambio de marca como cambio de acceso |
| Persona y sitio público | Cuenta personal y relación autorizada. Separar marca del panel, dominio de la organización e identidad pública. Sin controles privados en una página pública |
| Asistente y MCP | Mostrar el actor, alcance, confirmación y resultado que permite la matriz. Una vista previa no concede una operación ni revela datos omitidos. En MS el asistente solo propone el pedido permitido |
| Correo y WhatsApp | Comparar el mismo hecho y destinatario. La ficha técnica no integra el cuerpo. Revalidar permisos al seguir el enlace. El estilo de la conversación pertenece al canal |
| PDF y documentos | Mantener fuente, tema, formato y paginado propios. Revisar una salida independiente. No pintar documentos con el tema activo del panel por defecto |

No extrapolar los canales MS a campañas de Notificaciones. La elegibilidad de contactos, consentimiento, finalidad, aprobación y contexto de envío se consultan en la spec de cada área. Usar solo datos inventados y enlaces internos sin efectos en los lienzos.

## 11 y 12 · Pruebas y salida

Seguí la [matriz de pruebas y adopción](pruebas.md). El montaje de un lienzo acredita que hay contenido. Las pruebas del catálogo verifican referencias y estados. La comparación visual, la aprobación de producto y las pruebas de la aplicación se registran por separado.

## Cómo usar el cierre V7H

La [decisión 335](../V7A/README.md#cierre-visual-de-v7h) completa el control de los capítulos 03 y 04. Para cada tarea elegí el anfitrión, el acceso, el dato que distingue dos resultados parecidos y la operación esperada. Probá qué sucede al tocar la identidad y qué permanece visible antes de decidir.

| Intención | Patrón que se reutiliza | Límite de la adaptación |
| --- | --- | --- |
| Reconocer un registro | Lista compacta, identidad y estado. Compará H01, H03 y H08 | Escribí las excepciones. Un punto necesita alternativa accesible. La consulta reúne el resto sin duplicar un botón de ojo |
| Comparar valores | Tabla con orden y encabezados, alternativa por ancho útil. H02, H06, H07 y H09 | Conservá significado, unidad, zona, alcance y distinción entre cero y ausencia. Mantené visible el dato que decide la comparación |
| Consultar y operar | Diálogo centrado u hoja inferior. ⋮ por registro si hay acciones autorizadas | Separá consulta, edición y confirmación. El menú de la sección pertenece a la página. H05 permite inspeccionar sin resolver |
| Elegir, conversar o decidir | Conservá la interacción de la tarea. En G046 el nombre selecciona y el detalle está en ⋮ | Un hilo conserva su destino. En G069 la respuesta se reconoce por número, estado, cliente e importe. En G086 leer no resuelve. En un pago se ve qué se cobrará y cuándo |

Para adaptar otra familia, cruzá [el mapa de piezas](../V7A/componentes.md), [las variantes](../V7A/variantes.md) y [la comprobación por marca](../V7A/marcas.md) con los [casos de A21](pruebas.md#comparador-a21). Mantené separadas la referencia original, su composición aprobada y la comprobación de producto.
