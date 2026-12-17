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
