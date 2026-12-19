# V1 a V6 · Revisión de listas y detalle

**18/12/2026 · Diseño.** La decisión 325 aprueba [Usuarios de Organización](Usuarios-Compacta/README.md) en Genérico, Nexobyte, Tower Travel y Del Sud. La clasificación de las demás parejas orienta su próxima revisión. Conservan sus versiones aprobadas hasta comparar el cambio. La implementación del nuevo aspecto está pendiente.

**Avance posterior al diagnóstico · Decisión 326.** [Siete parejas incorporadas](Accesos-Compactos/README.md) de V2A y V2B en las cuatro marcas. Con Usuarios suman nueve referencias de origen con presentación aprobada. De las 98 clasificadas para compactar o ajustar quedan 91 por decidir. La tabla conserva el diagnóstico inicial. Los 14 tableros nuevos son variantes y no se suman a las 491 parejas. Actividad y vencimientos sigue en propuesta. Para próximas revisiones se presenta solo Genérico en ambos tamaños. Se conserva la compatibilidad de marca y se revisan aparte las diferencias que afecten lectura, identidad o distribución.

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

**Prioridad**. Empezar por Roles, Cuentas, Operadores, Empresas, Miembros, Roles de empresa y Organizaciones. Son siete referencias próximas a Usuarios y permiten probar homónimos, filtros y alcance. Operadores conserva su filtro en Cuentas. Cruzar Miembros y Cuentas con A04 y A05 de V6. Hacer la comparación antes de tocar el resto de la biblioteca.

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

## Recorrido de adopción

1. **Identidad administrativa.** Usar las siete referencias de prioridad. Mostrar antes y propuesta con los mismos registros. Probar nombre repetido, cuenta suspendida y solo lectura. Conservar la diferencia entre permiso individual de operador y rol de empresa.
2. **Actividad y vencimientos.** Auditorías, solicitudes, turnos, contratos y tareas de fondo. Probar dato incierto, expiración y ausencia de acciones. Nunca esconder el riesgo que cambia una decisión.
3. **Comunicación y atención.** WhatsApp, Asistente, Avisos y Soporte. Contrastar listas de entidades con bandejas. Seguir un objeto no concede acceso. Mantener retorno al hilo y acción humana en cada aprobación.
4. **Formularios, público y conexiones.** Ajustar listas de formularios, catálogo, directorio e integraciones. Respetar selección y edición directa. Mantener comparables permisos, costos, métricas y resultados.
5. **Control transversal.** Volver a V6A-A21, que reúne trece situaciones de listas y orden. Probar filtros, vuelta, foco, homónimos y pérdida de permiso. Revisar la pareja original, ambas variantes nuevas y las cuatro marcas antes de sustituirla.

Para cada familia entregar qué campos salen de la fila, dónde se recuperan, menú por estado y permiso, tarea primaria, excepción y captura equivalente. Preservar las fuentes anteriores y sus situaciones de carga, vacío, error y revocación. El criterio de salida es poder reconocer, comparar cuando corresponda y actuar sin perder contexto.

## Cobertura y límites

- **Alcance completo de fuentes.** 27 tandas, 491 parejas, 982 fuentes y 12.008 opciones vinculadas a un paso. Son 6004 por tamaño. En Soporte 07 se mantiene la diferencia entre grabación y cámara o galería.
- **Vistas iniciales.** 3928 presentaciones a 1440 × 900 y 390 × 844, más 3928 controles a 768 y 320 px en Chromium. Se comprobó montaje, identificación de marca, ancho de documento y controles visibles. Los 7856 montajes tuvieron contenido, sin error de página ni desborde horizontal del documento. Cambiar el ancho de un marco fijo no demuestra redistribución del contenido.
- **Marcas.** Las diferencias de firma de controles en la portada, el directorio y los documentos de V5D corresponden al texto del logo y a la marca seleccionada. Se mantiene el nombre accesible de retorno. La identidad de una organización pública se respeta por separado.
- **Inspección de señales.** En MS las mediciones de ancho interno de seis cabeceras móviles incluyen la decoración. Verificar también el contenido real antes de reportar recorte. En V2C y V2F el detector de contraste de texto señaló interruptores sin texto interior. Evaluar el contraste del control y su indicador por separado. En V2A las filas de Paula y Ana junto al pie móvil recuperaron la zona vertical al centrarlas. Mantener el control de última fila y esquinas. Estas mediciones no certifican accesibilidad.
- **Usuarios aprobado.** Se probaron tres perfiles por cuatro marcas y cuatro anchos. Se abrió la consulta por nombre, se comprobaron los menús por situación y el paso de menú a consulta sin superposición. Las acciones de gestión permanecen ilustrativas. El ejemplo usa el logo del Estudio.

**Seguimiento del Estudio.** El cambio de la portada de V7B en la hoja común modificó las revisiones aunque las paletas que consume el Estudio seguían iguales. Al reconstruir el catálogo con la hoja de `4204720e` coincidieron las 982 revisiones anteriores. Se contrastaron las fuentes y las cuatro marcas con una muestra de salida por carpeta. Se renovaron únicamente las referencias de los manifiestos V1–V6. El estado local del navegador y las decisiones humanas son independientes. La biblioteca V1E y el nuevo ejemplo de Usuarios quedan fuera de las 491 parejas.

**Alcance de la revisión.** La matriz cubre las vistas iniciales y la existencia de recorridos para cada opción. Las capturas son de lienzos con datos ficticios. El control manual se concentró en las listas y en los casos dudosos. Las transiciones de cada estado, lector de pantalla, zoom, dispositivo físico, permisos reales, servicios y efectos necesitan sus pruebas específicas. No inferir conformidad integral a partir de un montaje ni sustituir la verificación de producto.
