# Pruebas y adopción de V1E

[Guía de patrones](guia.md) · [Reglas de accesibilidad](../../../rules/accesibilidad.md) · [Arnés del front](../../../architecture/arnes.md) · [Estudio](../../../../scripts/estudio-diseno/README.md)

## Preparar la comparación

1. Identificá el acceso, organización o empresa si corresponde, permiso, operación, fecha, canal, cantidad de filas y estado. Usá datos ficticios. En una comparación de presentación conservar esos datos. Si cambian por una corrección funcional, declarar la diferencia.
2. Ubicá el par de referencia, el tablero que manda hoy y la propuesta editable. Conservá los IDs de la pareja vigente al promover. La opción Original quita la adaptación de marca de la fuente seleccionada. Para recuperar una revisión reemplazada usá el antecedente histórico o su commit.
3. En el Estudio elegí **V1E · Sistema de diseño**. En Estados se selecciona uno de los 12 capítulos. En Probar, el menú, Anterior y Siguiente cambian el capítulo. Ver en contexto abre la pareja MS, en su estado inicial. Para ver los casos dirigidos usá Recorridos.
4. En Recorridos elegí V1E para escritorio o celular. El ciclo es capítulo, referencia A, referencia B. Comprobá actor, acción y resultado. Los pasos MS son independientes y permiten comparar resultados incompatibles en un mismo recorrido. El material de formación no es una ruta comercial.
5. Repetí en Genérico, Nexobyte, Tower Travel y Del Sud. Para cada tarea hay ocho vistas de decisión. A 320 y 768 cambiar el ancho del contenedor que redistribuye el contenido. Escalar el tablero al 60 % solo comprueba la lectura del mapa.

## Casos dirigidos del Estudio

| Capítulo | Pasos de V1E | Pasos MS | Comprobación que puede impedir la promoción |
| --- | --- | --- | --- |
| 01 | 01–03 | 01 y 20 | No distinguir Grupo Delta de Plataforma, o conservar el acceso incorrecto al volver |
| 02 | 04–06 | 12 y 36 | Acción de decisión demasiado alta en móvil, blanco menor a 44 px, ayuda que tapa otro campo |
| 03 | 07–09 | 29 y 20 | Perder filtros, comprimir filas hasta ocultar el módulo o confundir precio vigente con futuro |
| 04 | 10–12 | 35 y 22 | Mostrar una excepción vencida como vigente o perder autor, motivo y fecha |
| 05 | 13–15 | 24 y 36 | Ocultar la advertencia de precio, perder el borrador o aceptar un plazo inválido |
| 06 | 16–18 | 08 y 14 | Mantener la aceptación de una cotización anterior o confundir fin de prueba con fin de pago |
| 07 | 19–21 | 17 y 30 | Descargar un archivo ajeno o quitar la cortesía por un contracargo |
| 08 | 22–24 | 37 y 33 | Mostrar un secreto, permitir retirar una conexión con pendientes o mezclar máximos y excepciones |
| 09 | 25–27 | 54 y 16 | Incluir datos técnicos en el cuerpo, enviar a otro destinatario o enlazar una descarga directa |
| 10 | 28–30 | 09 y 27 | Permitir una decisión autónoma del asistente o revelar un comentario privado |
| 11 | 31–33 | 28 y 25 | Repetir la resolución o aplicar un aumento sin preaviso |
| 12 | 34–36 | 02 y 56 | Perder la gestión tras retirar una oferta o mostrar el archivo sin verificar al solicitante |

## Matriz transversal

| Prueba | Preparación y acción | Resultado esperado |
| --- | --- | --- |
| Carga y vacíos | Abrir sin datos, con consulta sin coincidencias y con error de lectura | Mostrar una sola explicación y la salida adecuada. Limpiar búsqueda conserva el contexto |
| Volumen | Comparar una fila, última página y una colección grande. Cambiar rápidamente dos filtros | La última consulta gana. Sin sumas parciales presentadas como totales ni acciones sobre una fila reciclada |
| Lectura y revocación | Probar lectura, edición, pérdida de permiso con diálogo abierto y enlace directo | La operación prohibida no continúa. El recurso privado deja de mostrarse. Aplicar 403 o 404 según contrato |
| Otra organización | Salir con detalle, cambiar acceso y volver por historial | Sin texto privado, selección, caché ni borrador mezclado entre accesos |
| Concurrencia | Editar dos veces y resolver primero en otra sesión | Un conflicto 409 no sobrescribe ni duplica. Revisar el borrador autorizado y la versión actual |
| Red y cuota | Desconectar antes y después de confirmar. Simular 429 | Respetar la espera indicada. Si el resultado es incierto, recuperar la operación antes de volver a enviar |
| Dependencia ausente | Retirar un módulo, desconectar un proveedor o cambiar su ambiente | Ocultar lo ajeno y mantener la consulta de compromisos cuando corresponda. No depender de una ruta inexistente |
| Datos | Nombre de 80 caracteres, sin dato, cero, negativo, porcentaje, monto alto y fecha de cambio de día | Sin elipsis sobre el único identificador, moneda ambigua, pérdida de signo ni doble conversión horaria |
| Idioma | Revisar español rioplatense e inglés con cadenas largas | Textos completos, etiquetas accesibles y orden de lectura coherente. Recursos traducibles, sin fechas fijas de negocio |
| Teclado | Tab, Shift+Tab, Enter, Espacio, Escape y reapertura | Foco visible y lógico, control de salida, retorno a invocador válido, sin activar el fondo. Probar fuera de los atajos del editor |
| Teléfono | Giro, teclado virtual, zona segura, pie fijo y zoom de texto | Mantener el campo activo y su error alcanzables. El último registro puede desplazarse por encima del pie |
| Accesibilidad | Probar lector de pantalla, 200 % de texto, contraste y reducción de movimiento | Nombre, rol, estado y cambios anunciados. Texto habitual 4,5 a 1 y límites relevantes 3 a 1. Color acompañado de significado |
| Canal | Alternar correo y WhatsApp, copiar enlace de prueba sin salir del contexto de maqueta | La persona correcta ve el mismo hecho. No hay credenciales, nota interna, envío ni navegación a un proveedor |
| Marcas | Repetir estado inicial, activo, error, deshabilitado y foco en cada tema | La composición conserva jerarquía y contraste. El cambio visual no cambia quién puede operar |

## Alcance de las pruebas

Desde la raíz del front, con sus dependencias instaladas, se pueden ejecutar estos controles del Estudio.

```sh
node --test scripts/estudio-diseno/sistema-visual.test.mjs scripts/estudio-diseno/catalogo.test.mjs
node scripts/estudio-diseno/inventario.mjs V1E-Sistema M-V1E-Sistema MS-Configuracion M-MS-Configuracion MS-Mensajes M-MS-Mensajes
```

- El test de V1E comprueba pareja, dimensiones, orden de capítulos, referencias a las 13 parejas MS, estados válidos, recorrido de mensajes y enlaces en las cuatro marcas. Incluye ejemplos inválidos de dispositivo y de estado. El control se limita a V1E y MS. El inventario comprueba montaje de los IDs indicados.
- La inspección visual de cada estado comprueba recortes y solapamientos, jerarquía, orden de teclado, blancos de toque y fidelidad. Registrar las diferencias que cambien una decisión junto al tablero. Ninguna prueba asigna aprobación humana.
- En implementación, reutilizar las pruebas de tokens, columnas, uso de UI y accesibilidad. Completar los tests dirigidos del componente y sus consumidores. Contrastar galerías y E2E con la misma tarea. Persistencia, permisos del servidor, idioma real, lector de pantalla, preaviso, conectividad, facturación y recepción real de mensajes siguen en sus etapas. No ejecutar proveedores para validar un lienzo.

## Migración por familias

| Tanda | Primera comparación recomendada | Riesgo que debe quedar resuelto |
| --- | --- | --- |
| V2 · Organización y Plataforma | Usuarios y ficha editable de cada acceso | Separación de permisos, cambio de empresa y retorno a la lista |
| V3 · Bandejas y conversaciones | Bandeja, conversación y propuesta del Asistente | Mantener las 61 parejas aprobadas de Notificaciones y el aislamiento de cada canal hasta aprobar los cambios |
| V4 · Formularios | Planilla densa, catálogo y archivo | Lectura de datos largos, aprobación y salida de documentos independientes |
| V5 · Público y cuenta | Invitación, acceso, perfil y subdominio | Identidad pública, navegación anónima y regreso tras vencer la sesión |
| V6 · Proveedores e integraciones | Conexión, alcance y revocación | No exponer secretos, mezclar ambientes o conceder acceso por conectar un MCP |

**Por tarea**, registrar acceso, ruta o anfitrión, par actual, propuesta, capítulo V1E, piezas compartidas, variantes, decisión y pendiente de producto. Clasificar conservar, ajustar, rediseñar o referencia con motivo. Si la etapa funcional se adelanta, verificar la composición vigente o revisar la pareja antes de programar. No bloquear otras familias por una propuesta no aprobada.

**Antes de sustituir una pieza**, enumerar consumidores, casos de regresión y qué queda accesible sin cada módulo. Probar primero una pareja y un consumidor diferente. Conservar la versión anterior y el contrato para revertir esa tarea sin perder la selección ni el borrador. Eliminar una variante únicamente después de comprobar todos los consumidores y la convivencia de versiones.

**Entrega recomendada**. Compartir enlaces a las dos vistas y las cuatro marcas, diferencia funcional si existe, comparativa con el antecedente, casos críticos, limitaciones y decisión requerida. Una vez aprobada, actualizar fuentes, manifiesto, ambos recorridos, inventario, spec, ficha y plan afectados. El manual operativo cambia cuando la función está disponible.

## Consolidación V3G

Abrí Recorridos → V3G en [escritorio](../../recorridos/v3g-escritorio.json) y [celular](../../recorridos/v3g-telefono.json). Los capítulos 06, 07, 02 y 12 encuadran las situaciones de las otras familias. Los recorridos originales de V1E y MS conservan su numeración.

| Pasos | Tablero o capítulo | Acción y resultado de Diseño |
| --- | --- | --- |
| 01–03 | V1E 06 y MS-Suscribir | Comparar Pago sin confirmar con Suscripto. El alta efectiva informa la confirmación y permite volver a Módulos. El retorno incierto no solicita una nueva alta. |
| 04–07 | V1E 07 y MS-Suscribir | Comparar Cambiar tarjeta, Cambiando la tarjeta y cobro rechazado. En espera se identifica el contrato y aparece el indicador de progreso. La activación repetida no produce otro cambio. |
| 08 | V1E 02 | Ver el ejemplo de 38 px en el pie MS y desplegar la ayuda. Separar el tamaño visual del área de toque. |
| 09 | M-V2C-Configuracion | Agregar dominio abre el asistente de dominio de correo de Organización. Conservar el acceso al cancelar. |
| 10 | M-V2D-WhatsApp | Elegir abre el selector de países de Plataforma. Probar selección y regreso. |
| 11–12 | M-V2E-Denegado y M-V2E-NoEncontrada | Volver al inicio lleva al inicio autorizado sin revelar datos del objeto. |
| 13–14 | M-V2E-Aceptada y M-V2E-Incierta | Consultar estado recupera la tarea de Plataforma. La consulta no ejecuta otra vez la operación. |
| 15 | V1E 12 | Revisar equivalencia de acciones y estados, retorno, permiso, marca y dispositivo. |

En celular, con ancho real de 320 y 390, sobre cada control de 09 a 14 verificar nueve puntos en un cuadrado de 44 px centrado en el botón. Usar coordenadas interiores próximas a cada borde, además del centro. Comprobar que cada punto pertenece al botón o a uno de sus hijos, que no invade otra acción y que el destino al activar coincide. El tamaño declarado del pseudoelemento por sí solo no demuestra la respuesta. Revisar el mismo destino con teclado a 768 y 1440 y en Genérico, Nexobyte, Tower Travel y Del Sud.

En MS comprobar las 20 opciones de cada selector en el mismo orden y con el mismo valor inicial. En V1E recorrer los doce capítulos, probar los extremos y cerrar el menú móvil con Escape. En la aplicación repetir con proveedor de prueba, cambios de acceso, lector de pantalla, zoom y teclado virtual. Estos ejemplos no efectúan pagos.

## Consolidación V4F

**18/12/2026 · V4F aprobada en el Estudio.** Abarca Genérico, Nexobyte, Tower Travel y Del Sud. Se conserva la aprobación de las 405 tareas de V0–V4E. El seguimiento por revisión se extiende a ambas vistas de las 405 parejas. Las pruebas de una maqueta no confirman la accesibilidad ni el funcionamiento del producto.

En Recorridos elegí V4F y el dispositivo. Las siete guías de cada tamaño agregan 848 pasos por dispositivo. Los 102 de acciones compactas reutilizan tareas y estados. Los otros 746 cubren las opciones que se abrían solo desde Estados.

| Recorrido | Escritorio | Celular | Qué revisar |
| --- | --- | --- | --- |
| Acciones compactas | [102 pasos](../../recorridos/v4f-tacto-escritorio.json) | [102 pasos](../../recorridos/v4f-tacto-telefono.json) | 77 tareas. Comparar dispositivo, objetivo y control vecino. Incluye dos ejemplos en inglés de Soporte. |
| Módulos y suscripciones | [164 pasos](../../recorridos/v4f-ms-escritorio.json) | [164 pasos](../../recorridos/v4f-ms-telefono.json) | Oferta, pedido, devolución, precio, pago pendiente, ambiente y credenciales protegidas. |
| Exploración y catálogos | [138 pasos](../../recorridos/v4f-v4a-escritorio.json) | [138 pasos](../../recorridos/v4f-v4a-telefono.json) | Carpeta, fuente, permisos y recuperación del destino de copia. |
| Edición y publicación | [126 pasos](../../recorridos/v4f-v4b-escritorio.json) | [126 pasos](../../recorridos/v4f-v4b-telefono.json) | Editor, versión y tratamiento de la baja con y sin permiso de acceso. |
| Carga y conversación | [144 pasos](../../recorridos/v4f-v4c-escritorio.json) | [144 pasos](../../recorridos/v4f-v4c-telefono.json) | Identidad, canal y recuperación de la entrega. Distinguir los dos casos sin permiso de Audio. |
| Resultados y archivos | [114 pasos](../../recorridos/v4f-v4d-escritorio.json) | [114 pasos](../../recorridos/v4f-v4d-telefono.json) | Autor, filtro, revisión, acceso al archivo y destino del aviso. |
| Administración de Plataforma | [60 pasos](../../recorridos/v4f-v4e-escritorio.json) | [60 pasos](../../recorridos/v4f-v4e-telefono.json) | Operador, sesión vencida y revisión antes de cualquier cambio global. |

### Repetir la comprobación táctil

1. Elegí una tarea de la [lista transversal](../revision-transversal.md#control-transversal-de-presentación). Abrí la misma situación de escritorio y teléfono. En el teléfono usá 390 y 320 px de ancho real. La escala del mapa no sustituye el ancho del marco.
2. En Probar, ubicá la acción **dentro de su sección**. Abrir pedido y Volver existen también como iconos en otras partes de la página. Confirmá nombre, clase de control y destino. Desplazá la fila hasta descubrirla por completo.
3. Revisá el centro, los cuatro lados y las cuatro esquinas interiores de un cuadrado de 44 × 44 px. La combinación de desplazamientos horizontal y vertical de −21,5, 0 y 21,5 px debe alcanzar el control o un descendiente suyo. Probar el centro del vecino y el límite entre dos opciones. El borde de un botón cuenta dentro de su medida visible. Si el texto se parte, conservar también la superficie visible completa.
4. En M-V2D-Registro, a 320 px, alterná Abierta, Cerrada y Con aprobación. El segundo grupo de opciones se distribuye en dos filas con 8 px de separación. La decisión sobre el ingreso de personas no cambia al elegir el alta de organizaciones. Revisá el orden a 390 y el teclado en V2D-Registro a 768 y 1440. Cancelá sin guardar.
5. En M-V4B-Calculo comprobá cada operador de 44 px de ancho, incluidas las esquinas. En M-V3F-Grabacion probá Cámara y Galería dentro del diálogo. En M-V3A-Chat distinguí Respuesta de Nota interna. En M-V3F-Preferencias contrastá Cancelar y Guardar cambios con el pie fijo.
6. Antes de implementar, repetir con pantalla táctil física, zoom de texto, teclado virtual, lector, encabezados largos y controles deshabilitados. Comprobar la acción real, retorno de foco, ausencia de efectos dobles, errores, idiomas y permisos en la aplicación.

### Control de fuente y estado de revisión

El panel usa la referencia, el contexto, el control esperado, el límite y la revisión de cada tamaño. Los manifiestos aportan esos datos para 810 lienzos. Una revisión que coincide deja la fuente disponible para presentar. El estado local de aprobación pertenece a la combinación de tablero, revisión, marca, valores y cambios que vio la persona. Al actualizar los estilos compartidos se renueva la revisión de sus consumidores. No copiar decisiones locales, borrar comentarios ni presentar como aprobada una revisión nueva por coincidencia de nombre. Original conserva el comportamiento histórico del visor.

Para revisar una entrega abrir el control de Seguimiento desde la familia correspondiente, filtrar por marca y comprobar una tarea de ambos tamaños. Si el catálogo está abierto desde antes de actualizarlo, volver a iniciar el servidor propio. Las notas y los estados de otro navegador no se sincronizan por este procedimiento.

## Marco de navegación

Decisión 328. El marco en Genérico quedó aprobado el 19/12/2026. Aplicá [Tema](../../../architecture/tema.md#menú-lateral-y-panel-de-administración). La columna de casos identifica las situaciones del recorrido de 37 pares. El arnés documental controla las referencias y la cobertura. El comportamiento se comprueba en cada vista y más tarde en el producto.

| Control | Casos | Prueba en ambos tamaños | Resultado |
| --- | --- | --- | --- |
| MN01 | 01 a 08 | Abrir Mensajes, hilo, cuenta, avisos y perfiles. Retirar módulos | Personal con destinos directos. Regreso a bandeja. Perfil suspendido inaccesible |
| MN02 | 09 a 12 | Filtrar Usuarios. Contraer lateral, cerrar panel y reabrir. En teléfono volver a Más | Conserva consulta y opción. Las dos acciones son independientes |
| MN03 | 13 a 16 | Abrir menú y consulta con teclado. Volver, elegir Roles y Empresas | Foco en origen. Grupo de la ruta abierto. Empresa y rol en su ámbito |
| MN04 | 17 a 21 | Cambiar de Chats a ajustes de WhatsApp y a Catálogos. Explorar otro panel | La conversación es contenido. Sin selección falsa al explorar. Más recupera posición |
| MN05 | 22 a 25 | Comparar Auditoría, cambio de perfil, lectura sola y módulos ausentes | Se retiran datos ajenos, operaciones y grupos sin autorización |
| MN06 | 26 a 30 | Abrir Gestión, Cuentas, Recuperaciones y Consultas. Revisar Inicio móvil | Gestión y Administración separadas. Cinco destinos a 320 px. Inicio no activa Más |
| MN07 | 31 a 34 | Abrir Administración, Número, Uso y cuenta del operador | Ámbito de Plataforma. Ausencia del selector de perfiles de la persona |
| MN08 | 35 a 37 | Retirar módulos, limitar a Cuentas y abrir avisos en contexto habilitado | Cuatro destinos sin módulos y dos en lectura restringida. Un aviso no concede permisos |

En 1440 y 768 px observar foco, migas y contenido con el grupo de la ruta hija abierto. En 390 y 320 px comprobar blanco táctil, texto completo y retorno. Revalidar con cambio de permiso, recarga, edición en curso y datos largos en la aplicación. Fuentes de control en `src/layouts/navigation/modulePanels.test.tsx`, el [piloto](../V7A/piloto.md) y las parejas del Estudio.

## Listas compactas

Decisión 325. Ejecutar con el [par aprobado](../Usuarios-Compacta/README.md) y con cada familia que se proponga reemplazar. Recorridos «Usuarios · Lista compacta» en escritorio y celular. Alternar Genérico, Nexobyte, Tower Travel y Del Sud. Elegir el mismo registro y estado al comparar. La columna «Alcance» distingue la prueba posible hoy de la obligación al implementar.

| Caso | Preparación y acción | Resultado que exige revisión si falta | Alcance |
| --- | --- | --- | --- |
| LC01 | Paso 1, Tomás. Comparar 1440, 768, 390 y 320 | Un acceso con nombre e iniciales, punto de activo, sin ojo. Empresa en escritorio. Ningún rol, correo o empresa apilado en móvil | Lienzo |
| LC02 | Abrir por nombre y por menú en el paso 2 | Mismo objeto, cierre y estado escrito. Detalle centrado o desde abajo. Una sola superficie a la vez | Lienzo |
| LC03 | Pasos 2 y 3, activo e inactivo | Seis opciones, Reactivar sustituye a Dar de baja, quita separada al final. Última fila sin recorte | Lienzo |
| LC04 | Pasos 4 y 5, invitación vigente, vencida y borrado | Entrega separada de vigencia. Reenvío y revocación solo para invitaciones válidas para esa acción. Borrado solo detalle y eventual quita | Lienzo y permisos reales en producto |
| LC05 | Pasos 6 y 7, solo invitar y solo consulta | El primero conserva gestión de invitaciones sin edición de miembros. Consulta sin ⋮ ni alta. El nombre abre los datos permitidos | Simulación y matriz de permisos en producto |
| LC06 | Repetir nombres, texto largo, zoom, teclado y lector | Diferenciador autorizado. Orden de foco, estado anunciado, blancos de 44 y opciones de 48 en móvil. Cierre sin perder foco ni ubicación | Revisión accesible en producto |
| LC07 | Cambiar filtros y página, abrir, cerrar, retirar fila y volver | Misma consulta y posición o foco vecino. Sin datos residuales si cambia el acceso. Salida de error y recarga | Producto |
| LC08 | Quitar permiso, cambiar versión, retirar invitación y cambiar organización durante la consulta | Sin exposición, ejecución o confirmación residual. Verificar último dueño, propia cuenta y alcance por empresa | Producto |
| LC09 | Comparar lista, tabla analítica, chat, aprobación y pago | Se conservan las columnas necesarias, destino del hilo, alcance, moneda, plazo, riesgo y consecuencia de decidir. Nada se ejecuta desde una lectura | Cada revisión y su recorrido funcional |

Para reproducir el control de fuentes desde el front usá `node scripts/estudio-diseno/inventario.mjs Usuarios-Compacta M-Usuarios-Compacta` y `node --test scripts/estudio-diseno/sistema-visual.test.mjs scripts/estudio-diseno/catalogo.test.mjs`. El montaje y la integridad del recorrido son controles estructurales. La inspección del resultado se hace por caso.

## Comparador A21

Usar [H01 a H13](../V7A/README.md#cierre-visual-de-v7h) en ambos dispositivos. H es una referencia visual en Genérico. La aceptación de producto se ejecuta en cada anfitrión que se adapte. Cruzar [MN01 a MN08](#marco-de-navegación) y [LC01 a LC09](#listas-compactas) con los casos que correspondan.

| Casos | Preparación y acción | Resultado esperado |
| --- | --- | --- |
| H01–H02 | Roles homónimos con distinto alcance. Ordenar por usuarios y por permisos, cancelar el segundo cambio y reabrir | El ámbito identifica la fila. Orden vigente visible y anunciado. Cancelar mantiene el último orden aplicado. Teclado y toque llegan a la misma ficha |
| H03–H04 | Empresa de baja, organización suspendida y otra en revisión. Cambiar de acceso con la consulta visible | Estado legible. Se descarta la respuesta anterior. La ficha de Plataforma conserva su ámbito y la consulta no ingresa a la organización |
| H05–H07 | Abrir recuperación y dos auditorías con una fecha similar. Revisar detalle, cerrar y volver al último registro | Métodos protegidos, fecha y sujeto inequívocos. Sin resolución implícita ni motivos de Plataforma visibles en Organización |
| H08–H09 | Baja de promociones, teléfono enmascarado, envíos sin dato y con cero | Se distinguen los cuatro casos. Sin habilitar contacto, reenvío o promoción desde la consulta |
| H10–H11 y H13 | Dos bandejas, plantillas de igual nombre en idiomas distintos y números con distinta atención | Preservar plazo, idioma y destino. Consultar equipo, versión o consumo en la identidad correcta. Al retirar el módulo se cierra el detalle y desaparece el acceso |
| H12 | Documento vigente y otro programado, con fechas diferentes | Versión y entrada en vigor diferenciadas. La consulta no publica ni modifica la programación |

En cada lista probar búsqueda sin coincidencias, limpiar, abrir el último resultado con Enter y cerrar con Escape. Probar también acción por toque, foco al origen, pérdida del permiso, dato largo, zoom y teclado móvil. Conservar el filtro al cerrar. En una lista sin operación adicional omitir ⋮. No sumar H02 al total de listas ni exigir una acción de escritura al comparador.

En producto probar los cuatro [temas y anchos](../V7A/marcas.md), textos en español e inglés, orden de lectura, interacción sin ratón y áreas táctiles. Una captura comprueba presentación. Para acreditar autorización, concurrencia o ausencia de efectos se requiere la operación contra el anfitrión real y su prueba dirigida.
