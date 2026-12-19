# V1 a V6 · Revisión de listas y detalle

## Cierre de las cuatro tandas

**19/12/2026 · Decisiones 325 a 327.** La clasificación de abajo registra el diagnóstico del 18/12. Las 61 referencias para compactar y las 37 para ajustar tienen presentación aprobada. Los cambios cubren la lista y su consulta. Los tableros previos conservan los derechos de acceso, la edición, las confirmaciones, la recuperación y los errores. Las 52 comparaciones mantienen los datos simultáneos, se conservan 338 tareas y V6A-A21 sigue como referencia transversal.

| Referencia | Parejas de origen | Pasos por tamaño | Aprobación visual |
| --- | ---: | ---: | --- |
| [Usuarios](Usuarios-Compacta/README.md) · V2A-Usuarios y V6A-A02 | 2 | 7 | Cuatro marcas |
| [01 · Accesos y empresas](Accesos-Compactos/README.md) | 7 | 28 | Cuatro marcas |
| [02 · Actividad y vencimientos](Actividad-Compacta/README.md) | 27 | 95 | Genérico |
| [03 · Comunicación y atención](Comunicacion-Compacta/README.md) | 35 | 130 | Genérico |
| [04 · Formularios e integraciones](Formularios-Compactos/README.md) | 29 | 112 | Genérico |

Las tres últimas tandas aportan 91 parejas, 182 tableros y 337 pasos por tamaño. Los sufijos reproducen el id de origen. Anteponer LC2-, LC3- o LC4- y luego M- para celular. En las cuatro tandas hay 98 variantes y Usuarios agrega una compartida por dos antecedentes. No volver a contarlas en el inventario de 491. Consultar la matriz de cada tanda para ubicar el ejemplo, los límites y los originales.

## Navegación de escritorio

**Decisión 328 · 19/12/2026.** Marco aprobado para los tres accesos en Genérico, escritorio y celular. En [Usuarios](V7A/piloto.md) la referencia de cierre muestra Administración y Gestión de usuarios alrededor de la lista compacta. Contrastá los [casos de navegación](V1E-Sistema/pruebas.md#marco-de-navegación) sin volver a contar los estados como tareas.


La presentación simplificada de las listas deja fuera parte del marco para concentrar la comparación en el contenido. Se mantiene la [regla del menú y el panel](../../architecture/tema.md#menú-lateral-y-panel-de-administración). En una ruta de panel se ve el lateral principal y un solo submenú contextual. Recargar vuelve a abrir el grupo correspondiente. Contraer el lateral conserva el panel. El botón del borde cierra solo el panel. El contenido se redistribuye y conserva su selección.

- **Organización.** Administración agrupa Usuarios y Roles en Gestión de usuarios. Gestión de formularios muestra Formularios, Documentos recibidos, Catálogos, Biblioteca y Formularios que faltan según las facultades del acceso. Datos de las personas depende de Administración.
- **Plataforma.** Gestión reúne Organizaciones, Cuentas y Recuperaciones. Administración conserva Auditoría, Legales y Configuración. Respetar los aportes de módulos y la visibilidad efectiva.
- **Excepciones.** Inicio puede quedar sin segundo panel. Personal y la página pública conservan su navegación propia. La columna de conversaciones y una ficha de detalle son contenido. En teléfono se mantienen las entradas inferiores y Más para los grupos correspondientes.
- **Contraste.** Seguir `src/layouts/PrivateLayoutFrame.tsx`, `components/Sidebar.tsx` y `components/AdminPanel.tsx` dentro de layouts, `src/layouts/navigation/` y el registro del módulo. Probar panel abierto, cerrado y lateral contraído con filtro aplicado, volver de la ficha y verificar permisos. Los ejemplos abreviados no reemplazan el marco compartido.

## Qué conviene cambiar

En un listado de identificación, mostrar qué registro es y el dato que permite elegirlo. Nombre e iniciales abren la consulta. El menú reúne las operaciones autorizadas, incluyendo el acceso alternativo al detalle. Para solo consulta alcanza el nombre. El punto de activo se anuncia y se explica. Avisar con palabras cuando una situación cambia lo que se puede hacer. Mantener filtros, orden, página y regreso.

- **Compactar** cuando la repetición de metadatos dificulta encontrar una fila. Definir el segundo dato por tarea. El alcance de un rol o la empresa que diferencia a dos personas pueden importar más que una fecha.
- **Ajustar** solo la parte repetitiva de una composición. En una bandeja, conservar la entrada al hilo y su contexto. En Inicio, mantener prioridades y totales. En una suscripción, dejar visible el compromiso económico.
- **Comparar** cuando es necesario ver simultáneamente varias cantidades, permisos, límites, diferencias o condiciones. El detalle amplía una decisión sin ocultar su fundamento.
- **Conservar** la tarea principal de lectura, edición o confirmación. Si hay ayuda accesoria, asociarla al dato correspondiente. Es una conclusión sobre densidad, sin certificar otros aspectos.
- **Aprobado** identifica dos antecedentes del mismo listado. **Referencia** identifica una ayuda de revisión. Evitar duplicar trabajo al cruzar V6 con las familias anteriores.

## Inventario y trazabilidad

Cada enlace abre el detalle por pantalla con las fuentes de escritorio y móvil, el número de estados, el criterio, qué mostrar, qué llevar al detalle y el control específico. Cruzar el ID con [tareas, dependencia y pruebas de V7A](V7A/tareas.md), el acceso del manifiesto y [el contraste con el front](revision-integral.md). Las cantidades son parejas de diseño. No equivalen a rutas ni a desarrollos independientes.

| Versión | Parejas | Aprobado | Compactar | Ajustar | Comparar | Conservar | Referencia | Estados por tamaño |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [V1](V7A/revision-v1.md) | 13 | 0 | 4 | 1 | 0 | 8 | 0 | 224 |
| [V2](V7A/revision-v2.md) | 160 | 1 | 19 | 13 | 14 | 113 | 0 | 879 |
| [V3](V7A/revision-v3.md) | 135 | 0 | 18 | 9 | 12 | 96 | 0 | 2030 |
| [V4](V7A/revision-v4.md) | 97 | 0 | 11 | 8 | 13 | 65 | 0 | 1626 |
| [V5](V7A/revision-v5.md) | 37 | 0 | 1 | 3 | 0 | 33 | 0 | 464 |
| [V6](V7A/revision-v6.md) | 49 | 1 | 8 | 3 | 13 | 23 | 1 | 781 |
| **Total** | 491 | 2 | 61 | 37 | 52 | 338 | 1 | 6004 |

**Cruces.** En Cuentas y Miembros sigue vigente la tanda 01. LC4-V6A-A04 y LC4-V6A-A05 precisan la invitación con entrega sin confirmar. Operadores sigue siendo un filtro de Cuentas. Separar permisos individuales y roles de empresa.

## Hallazgos y criterios de aceptación

| Familia | Lo que se ve al revisar | Qué preservar y cómo comprobarlo |
| --- | --- | --- |
| Usuarios y cuentas | La versión anterior acumula estado, asignaciones, entrega y fecha. La referencia aprobada presenta diez personas en 390 × 844 sin segundo bloque de datos. | Abrir Tomás por nombre y por ⋮. En Sofía comprobar entrega y vencimiento. Comparar la última fila y volver. Ver [LC01–LC09](V1E-Sistema/pruebas.md#listas-compactas). |
| Roles y empresas | Hay roles llamados Solo lectura repetidos en distintas empresas. Una fila con el nombre solo los vuelve indistinguibles. Empresas muestra CUIT, zona y cantidad de miembros al mismo tiempo. | Conservar empresa o alcance junto al rol. Para una empresa elegir el identificador que distingue homónimos. Abrir la matriz de permisos sin eliminar la comparación. |
| Auditoría, recuperaciones y legales | La fila conserva actor, fecha, objeto o contactos anteriores y nuevos. Los campos más sensibles también son los más costosos de repetir. | Priorizar evento y momento o solicitud y estado. Comparar los contactos autorizados antes de decidir. No trasladar identidad interna de Plataforma a Organización. |
| Suscripciones, pedidos y precios | Módulo, empresa, precio, fechas y acciones compiten en la misma fila. El aviso de precio es el mensaje final entregado en otro canal. | Conservar el contrato identificable, el cambio económico decisivo y el período. Mantener el mensaje y el checkout completos. Volver del proveedor no confirma el cobro. |
| Conversaciones y Asistente | En consultas y clientes importan interlocutor, última intervención y turno pendiente. La lista de historiales necesita menos metadatos. | Tocar la conversación abre el hilo. Mantener señales de atención y canal. Separar notas privadas, propuesta y autorización. Evitar un modal obligatorio antes de responder. |
| Avisos y Soporte | La bandeja reúne asunto, fecha, origen, lectura, marcador y menú. Una comparación de aprobación muestra diferencias de destinatarios y costo. | Priorizar asunto, excepción y plazo. Llevar origen y fecha completa a lectura cuando sea seguro. Separar abrir, marcar leído, resolver y dar acuse. Mantener audiencia anterior y nueva antes de confirmar. |
| Formularios y catálogos | Las listas mezclan carpeta, canales, origen y recuentos. Asignar, mover y seleccionar son tareas distintas. La planilla y el pedido por aprobar dependen de valores simultáneos. | Conservar selección, filtros, versión y posiciones. Mantener productos, cantidades y total antes de aprobar. Respetar en celular la identidad y motivo exigidos en la biblioteca oficial. |
| Identidad y acceso público | Ingreso, segundo factor y destinos de invitación son pasos de decisión. Directorio sí permite reducir metadatos por organización. | Preservar método, perfil, error y siguiente paso. La consulta pública solo muestra datos publicados, sin acciones de administración. |
| Conexiones, MCP y modelos | Hay que distinguir conexión, uso, autoridad efectiva, vencimiento y consumo. La revisión de herramienta y el costo por modelo exigen comparar. | En listas conservar nombre, ambiente o estado decisivo. No llevar secretos al detalle. Mantener pagador de voz y texto, finalidad y diferencia entre gestión y uso. Probar revocación sin exponer resultados privados. |

## Recorrido de contraste antes de implementar

1. **Identidad administrativa.** Usar las siete referencias de prioridad. Mostrar antes y propuesta con los mismos registros. Probar nombre repetido, cuenta suspendida y solo lectura. Conservar la diferencia entre permiso individual de operador y rol de empresa.
2. **Actividad y vencimientos.** Auditorías, solicitudes, turnos, contratos y tareas de fondo. Probar dato incierto, expiración y ausencia de acciones. Nunca esconder el riesgo que cambia una decisión.
3. **Comunicación y atención.** WhatsApp, Asistente, Avisos y Soporte. Contrastar listas de entidades con bandejas. Seguir un objeto no concede acceso. Mantener retorno al hilo y acción humana en cada aprobación.
4. **Formularios, público y conexiones.** Ajustar listas de formularios, catálogo, directorio e integraciones. Respetar selección y edición directa. Mantener comparables permisos, costos, métricas y resultados.
5. **Control transversal.** Volver a V6A-A21, que reúne trece situaciones de listas y orden. Probar filtros, vuelta, foco, homónimos y pérdida de permiso. Revisar la pareja original, ambas variantes nuevas y las cuatro marcas antes de sustituirla.

Para cada familia entregar qué campos salen de la fila, dónde se recuperan, menú por estado y permiso, tarea primaria, excepción y captura equivalente. Preservar las fuentes anteriores y sus situaciones de carga, vacío, error y revocación. El criterio de salida es poder reconocer, comparar cuando corresponda y actuar sin perder contexto.

## Cobertura y límites

### Control final del 19/12

| Superficie | Cobertura | Alcance del resultado |
| --- | --- | --- |
| V1 a V6 | 491 parejas en cuatro marcas, 3928 vistas iniciales en 1440 y 390 | Carga, contenido, marca, controles y ancho de documento. Se mantuvieron los textos y las firmas de controles respecto del diagnóstico. Las 12.008 situaciones tienen paso de recorrido. |
| Usuarios y tandas 01 a 04 | 99 parejas compactas para 100 referencias de origen | Conservar identificadores, rutas, acciones y variantes anteriores. Sin sumar nuevas tareas. |
| Tandas 02 a 04 | 728 vistas iniciales entre las cuatro marcas, 182 adaptaciones Genérico a 768 y 320 y 156 variantes adicionales en Genérico | Las acciones de fila coinciden entre marcas en el mismo estado. El cambio de ancho y la apertura de las fichas se prueban por separado. |
| V6A-A21 | 13 situaciones por dos tamaños y cuatro marcas | 104 montajes para comparar orden y lectura, sin ruta ni permiso adicional. |

La comprobación de las tres tandas en Genérico ejercitó 1348 aperturas de registro y 558 aperturas de menú, contando ambos dispositivos y las variantes de presentación. Incluye las campanas con su destino, consulta de la ejecución incierta, elección por zona, filtro del directorio, credenciales y destinos MCP. En Catálogos se verificó el regreso del foco al nombre con Escape desde Probar. Las operaciones de escritura se mantienen ilustrativas.

**Fidelidad de Genérico.** Se contrastaron las 182 vistas iniciales de las tandas 02 a 04 con el contenido aprobado. En escritorio se excluyó la franja de marca del lateral. En Clientes y Aprobaciones de operadores, las capturas previas de ambos tamaños diferían del visor interactivo. Se verificó la coincidencia con el visor en los cuatro casos. Usar la versión interactiva para estos ejemplos.

**Antes de implementar.** Repetir la consulta bajo el marco real, con el segundo panel abierto donde corresponda. Al alternar el lateral o cerrar el panel, la ruta y los filtros deben conservarse. En la aplicación quedan por verificar la invalidación de permisos mientras la ficha está abierta, el orden con paginado remoto y homónimos, las confirmaciones, el teclado completo, el lector de pantalla y los dispositivos físicos. Seguir [LC01 a LC09](V1E-Sistema/pruebas.md#listas-compactas) con los estados de los originales.

### Antecedentes

- **Alcance completo de fuentes.** 27 tandas, 491 parejas, 982 fuentes y 12.008 opciones vinculadas a un paso. Son 6004 por tamaño. En Soporte 07 se mantiene la diferencia entre grabación y cámara o galería.
- **Diagnóstico del 18/12.** 3928 presentaciones a 1440 × 900 y 390 × 844, más 3928 controles a 768 y 320 px en Chromium. Se comprobó montaje, identificación de marca, ancho de documento y controles visibles. Los 7856 montajes tuvieron contenido, sin error de página ni desborde horizontal del documento. Cambiar el ancho de un marco fijo no demuestra redistribución del contenido.
- **Marcas.** Las diferencias de firma de controles en la portada, el directorio y los documentos de V5D corresponden al texto del logo y a la marca seleccionada. Se mantiene el nombre accesible de retorno. La identidad de una organización pública se respeta por separado.
- **Inspección de señales.** En MS las mediciones de ancho interno de seis cabeceras móviles incluyen la decoración. Verificar también el contenido real antes de reportar recorte. En V2C y V2F el detector de contraste de texto señaló interruptores sin texto interior. Evaluar el contraste del control y su indicador por separado. En V2A las filas de Paula y Ana junto al pie móvil recuperaron la zona vertical al centrarlas. Mantener el control de última fila y esquinas. Estas mediciones no certifican accesibilidad.
- **Usuarios aprobado.** Se probaron tres perfiles por cuatro marcas y cuatro anchos. Se abrió la consulta por nombre, se comprobaron los menús por situación y el paso de menú a consulta sin superposición. Las acciones de gestión permanecen ilustrativas. El ejemplo usa el logo del Estudio.

**Seguimiento previo del 18/12.** El cambio de la portada de V7B en la hoja común modificó las revisiones aunque las paletas que consume el Estudio seguían iguales. Al reconstruir el catálogo con la hoja de `4204720e` coincidieron las 982 revisiones anteriores. Se contrastaron las fuentes y las cuatro marcas con una muestra de salida por carpeta. Se renovaron únicamente las referencias de los manifiestos V1–V6. El estado local del navegador y las decisiones humanas son independientes. La biblioteca V1E y el nuevo ejemplo de Usuarios quedan fuera de las 491 parejas.

**Alcance de la revisión.** La matriz cubre las vistas iniciales y la existencia de recorridos para cada opción. Las capturas son de lienzos con datos ficticios. El control manual se concentró en las listas y en los casos dudosos. Las transiciones de cada estado, lector de pantalla, zoom, dispositivo físico, permisos reales, servicios y efectos necesitan sus pruebas específicas. No inferir conformidad integral a partir de un montaje ni sustituir la verificación de producto.
