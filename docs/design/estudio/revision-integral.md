# V1 a V6 · Contraste integral con el front

**Listas · Decisión 327 del 19/12/2026.** [Control de las 491 parejas](revision-compacta.md#cierre-de-las-cuatro-tandas). Las 98 referencias a compactar o ajustar tienen variante aprobada. Se mantiene el [menú con panel contextual](revision-compacta.md#navegación-de-escritorio). La adopción en el producto sigue pendiente.

**Accesos · Decisión 326.** [Siete listas compactas](Accesos-Compactos/README.md) aprobadas para las cuatro marcas. Complementan los estados originales de V2A y V2B sin ampliar el inventario.

**Revisión de densidad · 18/12/2026.** [Diagnóstico y criterio de las 491 parejas](revision-compacta.md). [Usuarios · Lista compacta](Usuarios-Compacta/README.md) actualiza el aspecto de dos referencias a un mismo listado. La biblioteca, los recorridos y este ejemplo quedan fuera del total de tareas.

[V7A](V7A/README.md) distribuye los hallazgos por componente, variante y prueba. [Alcance por tarea](V7A/tareas.md) y [permisos de revocación en Usuarios](V7A/piloto.md).

**18/12/2026 · Diseño aprobado. Implementación por decidir.** El cierre de [V6](revision-v6.md) completa las composiciones previstas. El primer cambio recomendable es acotado en dependencias y completo en recorrido. Resolver el marco de 320 px, la lectura móvil y las acciones de Usuarios desde el listado hasta la vuelta de la ficha. Validarlo en las cuatro marcas antes de extenderlo. La aprobación de un ejemplo de cobro, ejecución o acceso nunca concede esa facultad.

[Inventario general](modernizacion.md) · [Biblioteca](V1E-Sistema/guia.md) · [Pruebas por patrón](V1E-Sistema/pruebas.md) · [V4](inventario-v4.md) · [V5](revision-v5.md) · [V6](inventario-v6.md)

## Qué se comparó

Front de referencia `616d1b3a4c21621a43f85c350f348e4dd6e6ec94`. El contraste se hizo antes de incorporar los documentos del cierre. Se usaron tres niveles de evidencia.

1. **Catálogo completo.** Por cada identificador se buscaron su par móvil, control, contexto, opciones y referencias en Recorridos. Los 982 tableros aparecen listos y sus 12.008 opciones tienen paso dirigido. Se generaron las 3928 presentaciones iniciales con las cuatro marcas. En cada tablero el HTML cambia al elegir otra marca. Esto verifica la selección, no la legibilidad de todas las combinaciones. Se conservó la excepción de Soporte 07, Grabando frente a Cámara o galería.
2. **Cruce completo por tarea.** Se leyó el [árbol de rutas](../../../src/app/routes.tsx) de la entrada de prueba en el dominio principal con módulos registrados. Se asignó a cada tarea su superficie de contraste, componente compartido o condición de producto. El anfitrión sirve para iniciar la revisión de una operación. Hay acciones en diálogos, otras en pestañas y otras que viven en canales externos. La coincidencia de ruta deja por demostrar cada permiso, estado y efecto.
3. **Muestra ejecutada.** Chromium montó la [entrada visual del proyecto](../../../src/test/etapa8VisualApp.tsx) compilada con los componentes y proveedores del front, identidad ficticia, reloj de la galería y API simulada. Se comparó la primera vista de 23 tareas a 1440 × 900 y 390 × 844 en Genérico, Nexobyte, Tower Travel y Del Sud. Las 184 comparaciones usan 368 imágenes. Se midieron las mismas 23 a 768 y 320 en Genérico. El desborde hallado se volvió a comprobar en las demás marcas. La prueba no cubre todas las transiciones, lector de pantalla, teclado físico, dispositivos reales, sesión OIDC, subdominios reales, servicios ni efectos externos. En algunos ejemplos cambian los datos, la selección inicial o el pagador. Comparar disposición, contexto y acciones, sin derivar una tasa de fidelidad por píxeles.

## Inventario corregido

Cada pareja se cuenta una vez. Cada estado se identifica por tablero y opción del selector, independientemente de cuántos recorridos lo visiten. La [tabla de V4F](revision-transversal.md) ya sumaba los dos dispositivos. Sus 9518 opciones equivalen a 4759 por tamaño. Se corrigieron las sumas posteriores. La biblioteca V1E, los circuitos de revisión y los antecedentes conservados quedan fuera del acumulado.

| Diseño | Parejas | Estados por tamaño | Anfitrión actual | Parcial | Desarrollo diferenciado | Canal externo | Comparador |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| V1 · MS con Suscribirme | 13 | 224 | 0 | 0 | 13 | 0 | 0 |
| V2 · Base y administración | 160 | 879 | 152 | 8 | 0 | 0 | 0 |
| V3 · WhatsApp, avisos y soporte | 135 | 2030 | 52 | 3 | 80 | 0 | 0 |
| V4 · Formularios y cruces | 97 | 1626 | 76 | 19 | 0 | 2 | 0 |
| V5 · Identidad, cuenta y público | 37 | 464 | 36 | 1 | 0 | 0 | 0 |
| V6 · Segunda lectura e integraciones | 49 | 781 | 28 | 5 | 15 | 0 | 1 |
| **Total** | **491** | **6004** | **344** | **36** | **108** | **2** | **1** |

La clasificación es una propuesta para distribuir trabajo. **Anfitrión** identifica una superficie actual donde empezar. **Parcial** señala una dependencia adicional concreta que conviene aislar aun con pantalla relacionada. **Desarrollo** reserva un flujo diferenciado sin equipararlo al control actual más cercano. **Canal externo** exige validar el intercambio fuera del panel. A21 compara trece listas. Ninguna columna estima avance de programación. Las 491 parejas incluyen revisiones de la misma superficie y 490 unidades de tarea más el comparador.

### Cómo reconciliar rutas y parejas

El árbol observado produjo 105 entradas con ruta o índice, 102 cadenas distintas quitando barras finales de índices. Incluye raíz, contenedores, comodines y parámetros. La aparición en el árbol tampoco equivale a una opción visible para el usuario. Para reproducir la clasificación, partir del recurso, elegir el acceso, consultar el registro del módulo y recién entonces el guard y el componente.

| Caso que distorsiona el recuento | Tratamiento |
| --- | --- |
| Raíz, Inicio, `/org`, `/plataforma` e índices | Resolver dominio y perfil. Inicio puede montar el Asistente. El sitio de una organización tiene su propio árbol. Revisar también la página no disponible y el retorno de autenticación. |
| Roles y formularios nuevos | `/org/roles/nuevo` y `/org/formularios/nuevo` comparten edición con las fichas. Verificar creación sin versión previa y edición con conflicto. |
| Asistente de WhatsApp | Conservar la entrada anterior `/org/whatsapp/asistente` y comprobar cómo resuelve la lista o la ficha autorizada sin arrastrar un identificador ajeno. |
| Documentos | Cruzar V4D-Documentos con armar desde documento y cargar desde documento. Verificar documento retirado, sin permiso y ya procesado. Son entradas adicionales que la lista por sí sola no prueba. |
| Biblioteca de Plataforma | `/plataforma/formularios/:id`, el catálogo referenciado y el PDF montan la misma página de plantilla. Confirmar el regreso al mismo borrador, incluidos cambios sin guardar. |
| Menú, legales y errores | Comprobar Más personal y de Plataforma por separado. V5D-D04 abarca términos y privacidad. Los comodines anidados y las pantallas de transición quedan fuera de un conteo de páginas de negocio. |

## Hallazgos y salida exigible

**Alta** señala riesgo de dejar una acción inaccesible, alterar facultades o producir un efecto. **Media** señala una diferencia de composición o prueba que puede trasladarse a muchas vistas. La prioridad se propone para la planificación.

| ID | Prioridad y evidencia | Criterio de salida para la futura implementación |
| --- | --- | --- |
| I01 | Alta · En V2F-Consultas a 320, la página mide 347 px en las cuatro marcas. El último enlace de la barra queda fuera del borde. [BottomNav](../../../src/shared/ui/app/BottomNav.tsx) combina mínimos de contenido y un contenedor de icono de ancho fijo. El lienzo cabe en 320. | Probar las cinco entradas con Organizaciones, Cuentas, Recuperaciones, Consultas y Más. Mostrar nombre, insignia y foco sin solaparse. Llegar a Más sin desplazar el documento. Repetir con texto largo, otros permisos y zona segura. Evitar ocultar el desborde. |
| I02 | Alta · [Biblioteca](../../../src/modules/forms/pages/PlatformTemplatesPage.tsx) omite alta en teléfono. [Plantilla](../../../src/modules/forms/pages/PlatformTemplatePage.tsx) incluye teléfono en la condición de solo lectura. V4E aprobó gestión móvil. | Tratar E03–E09 como capacidad funcional. Revisar también la entrada de E02. Exigir permiso individual, identidad y motivo cuando corresponda. Probar cancelación, conflicto y revocación durante la confirmación. Ningún efecto al volver atrás. |
| I03 | Alta · V6A retoma roles, usuarios, empresa, auditoría, WhatsApp y Asistente. Los identificadores de muestra `:id` pueden corresponder a `:memberId`, `:companyId` o `:roleId`. | Mantener un único dueño de ruta por acceso. Enlazar al destino real, cargar desde su identificador y proveedor autorizado y conservar el retorno. Probar enlaces directos y datos revocados. |
| I04 | Media · [Usuarios](../../../src/areas/business/users/columns.tsx) produce una tarjeta con [ListCard](../../../src/shared/ui/app/ListRow.tsx), que delega en [DetailGrid](../../../src/shared/ui/DetailGrid.tsx). Esto explica la repetición de tablas de dos columnas en teléfono. | Mantener la grilla para pares comparables. En el resumen móvil priorizar identidad, estado y dato decisivo, con acción separada de la apertura. Conservar acceso al resto de los datos, sin repetir la tabla completa en cada fila. |
| I05 | Media · En Roles, Empresas y Usuarios la creación flotante del front aparece en la cabecera aprobada. Hay búsqueda visible en ejemplos que hoy usan iconos. [Listados](../../rules/paginado-y-listados.md) sigue describiendo el flotante como regla general. | Documentar la variante de la pieza común y su prueba al implementarla. Una sola acción primaria por permiso, búsqueda persistente, orden anunciado y filtro completo recuperable. No cambiar todas las pantallas de una vez. |
| I06 | Media · La cabecera blanca general de [Pantallas](../../rules/pantallas-y-ui.md) convive con resúmenes de marca. [Page](../../../src/shared/ui/Page.tsx) ya distingue barra, subtítulo, acciones y cuerpo de teléfono. | Conservar marco y ruta de regreso. Asignar al resumen el dato principal y la decisión. Evitar dos títulos, dos botones de alta o dos barras de guardado. Comprobar el primer resultado visible a 320 con textos largos. |
| I07 | Alta · En la muestra táctil aparecen candidatos en permisos, botones de ayuda de IA y formularios. El control de permisos de Usuarios presenta una caja de 22 × 22 en el ejemplo de rol. | Probar la activación efectiva, etiqueta asociada, foco y zona compartida con la fila. Mantener botones visualmente compactos y superficie de 44 × 44 sin activar el vecino. Ver método debajo. |
| I08 | Media · Las galerías de referencia consultaron cuatro operaciones adicionales sin respuesta simulada. Inicio esperaba la fecha sin la coma que hoy separa día y hora. | Alinear muestras de consultas sin tomar, configuración de WhatsApp, facetas de documentos y chats de cuenta. Usar el formato de la cultura en la espera de Inicio. Se completó la comparación en aislamiento con respuestas de prueba del repo. Los archivos de prueba siguen sin cambios. |
| I09 | Alta · V2G y V4D abren avisos. [Campana](../../../src/layouts/notifications/NotificationBell.tsx) y [Avisos](../../../src/layouts/notifications/NotificationsPage.tsx) son los puntos vigentes. V3B–E añaden reglas, mandatos, canales y operación. | Preservar lectura y destino. Habilitar cada capacidad con su etapa N. Leer no resuelve un trámite. Si se retira el acceso, omitir datos privados y retirar las acciones incluso tras abrir una pestaña antigua. |
| I10 | Alta · [Integraciones](../../../src/modules/integrations/registration.ts) declara lista, alta y detalle entrantes. La muestra parte de Configuración. La salida MCP de C08–C10 es otra relación. | Separar credencial que recibe la organización, autorización al destino y aprobación de herramientas. Anular prueba ante cambio de destino o identidad. Comprobar vencimiento, rotación, baja y uso simultáneo sin volver a mostrar un secreto. |
| I11 | Alta · [Asistente](../../../src/modules/assistant/registration.ts) discrimina uso, lectura y configuración. V6D amplía el catálogo de V2G. | D01 distingue pagador de voz y texto. D02 separa modelo, revisión, finalidad y precio. Acceso de consumo sin alta, prueba, credencial ni edición. Resultado incierto sin nuevo cargo. Mantener P2 separado del ajuste visual. |
| I12 | Alta · Alcance comercial, tareas programadas, Soporte y bases externas tienen dependencias ajenas al tema visual. | No derivar acciones de una tarjeta, módulo visible o dato de ejemplo. Describir cuándo la función está ausente, no disponible o prohibida antes de presentar la operación. Cruzar con la tabla de dependencias. |

### Lectura del control táctil

Se contaron enlaces, botones, entradas visibles y elementos con rol de botón íntegramente dentro de la primera vista de Genérico a 320 px cuyo centro apuntaba al elemento o a un descendiente. En el front se vieron 304 y en los lienzos 285. Para las cajas de menos de 44 px en algún eje con margen suficiente, se tomaron nueve puntos alrededor del centro, a 0 y ±21 px. En 49 controles del front y 13 de diseño algún punto devolvió otro nodo. Se distribuyen en 11 tareas de cada lado. En los lienzos predominan campos y buscadores.

Son **candidatos para prueba manual**, porque una etiqueta, un envoltorio o una superficie delegada pueden activar el mismo control. El conteo no mide equivalencia de acciones entre muestras, cumplimiento normativo ni calidad de todo el módulo. Confirmar el efecto con datos ficticios, validar cancelación y revisar los controles próximos al borde y fuera de la primera vista. El desplazamiento horizontal de I01 sí se reprodujo en las cuatro marcas.

## Qué reutilizar y dónde cambia el contrato

Los archivos TSX de `src/shared/ui` suman 118 en el corte, incluidos auxiliares. Para medir impacto se contaron archivos TS o TSX distintos que importan directamente cada fuente por ruta relativa o alias del proyecto, excluyendo pruebas y soporte identificado. El conteo incluye componentes que usan otros componentes. No sumar columnas ni inferir cuántas personas ven un control.

| Patrón V1E | Referencias del front y archivos consumidores | Qué preservar y qué probar |
| --- | --- | --- |
| 01 · Marca | [BrandProvider](../../../src/layouts/BrandProvider.tsx), [tema](../../architecture/tema.md) y [variables](../../../src/index.css) | Seguir la marca de pestaña y el parámetro de ingreso. Conservar selección e historial sin perder datos. Verificar títulos, imágenes de ingreso, foco, texto sobre fondo y estados críticos en las cuatro. La marca no fija el acceso ni la organización. |
| 02 · Acción y ayuda | button 236, IconButton 29, RowActions 49 | Ajustar densidad por contexto. En escritorio admitir acción junto al resumen. En móvil proteger la pulsación de la fila y el área segura. Conservar texto accesible para iconos y confirmación de riesgo. |
| 03 · Listados | [DataTable](../../../src/shared/ui/DataTable.tsx) 69, ListRow 42, FilterBar 26 | Usar la fila móvil ya prevista. Preservar paginado remoto, selección estable por identificador, orden, filtros aplicados y estado sin coincidencias. Cargar más sin duplicar resultados. |
| 04 · Lectura | DetailGrid 45, Section 54, Surface 52, StatusDot 25 | Grilla para pares homogéneos, secuencia para cambios de vigencia, lista para prestaciones y tarjeta resumida para objetos. El importe vigente, el próximo y la fecha no deben parecer un único valor. |
| 05–06 · Edición y decisión | Page 77, FormField 109, Picker 86, ConfirmDialog 34 | Reutilizar campos y convenciones de edición. Separar cambios locales y persistidos, validación, conflicto y resultado incierto. Mostrar alcance y consecuencia antes de aceptar. Proteger el último campo con teclado abierto. |
| 07–08 · Continuidad y conexión | SidePanel 6, Sheet 3, [registro de módulos](../../../src/shared/modules/types.ts) | Conservar selección y origen al cambiar de ancho. Retirar estado privado al cambiar de acceso. En alta y rotación mostrar una sola vez el secreto y evitar eco al volver o exportar. |
| 09–10 · Mensajes y delegación | [Chats](../../../src/modules/whatsapp/chats/routes.ts), [Asistente](../../../src/modules/assistant/components/AssistantWorkspace.tsx), campana y destinos propios | La bandeja y el hilo comparten página. En teléfono se alternan. Separar las consultas de Plataforma, clientes, internos y Mensajes personales. Confirmar el destino con permisos actuales. |
| 11–12 · Pruebas y salida | [Uso de componentes](../../../src/shared/ui/ui-usage.test.ts), [adaptación](../../rules/responsive.md), [recorridos](../../../scripts/estudio-diseno/README.md) | Mantener los detectores y pruebas de la pieza vigente al introducir una variante. Separar revisión de diseño, comportamiento en galería y operación real. |

### Dependencias por tanda

| Alcance | Superficie y límites de implementación |
| --- | --- |
| MS · 13 | Contratar, pedir, confirmar, exportar, administrar catálogo, precio, pedidos, suscripciones, organización, configuración y mensajes dependen del ciclo K. La ficha de organización de V2B puede mostrar habilitación sin demostrar contratación. En Suscribirme conservar calendario de cargos y precio nuevo. Checkout de Mercado Pago fuera de la maqueta. Retorno del navegador, pago acreditado y derecho efectivo son tres hechos separados. |
| V2A–C | Listados y editores de usuarios y roles, miembros, dominios, publicación y auditoría. Conservar pertenencia por empresa. Operador con permisos individuales. Vincular con V6A A01–A07, A16–A17 y V6C C11–C14. En auditoría revisar filtros, cambio, evento, navegación y datos ocultos. |
| V2D–E | Separar configuración, recuperación, legales e inicio. Contrastar A11 y A19. Las ocho tareas finales de V2E tienen como contexto Configuración. No se encontró editor equivalente de agenda en esa página. Confirmar contrato de ejecución manual, programada, en curso, aceptada o incierta. No repetir una operación al recargar. |
| V2F–G | Distinguir teléfono de Plataforma, plantillas y bot respecto de los de Organización. Cruce de A09 y A15 con consultas y Asistente de operador. Catálogo, consumo y política enlazan V6D. Las propuestas conservan el acceso iniciador. |
| V3A | Entre las 56 tareas, separar Reactivar (K) y las tres de entradas pendientes. Verificar las demás en su bandeja, número, plantilla o acción de Asistente. A08, A10, A12, A18 y A20 reutilizan contextos del canal. Probar la revisión al enviar, cambio de responsable, pérdida de ventana y resultado parcial. |
| V3B–E · 61 | [Notificaciones](notificaciones.md) distingue preferencias personales, avisos obligatorios, reglas, campañas, secuencias, canal y operación. Tratar la entrega por destino de forma independiente. El transporte RabbitMQ y la recuperación se verifican en N, fuera del visor. Conservar actor y finalidad y exigir confirmación al ampliar audiencia. |
| V3F · 18 | [Soporte](V3F-Soporte/README.md) necesita expediente, visibilidad, adhesiones, captura o adjuntos y conexión con avisos. Comprobar que un aviso de un pedido retirado no revele título, archivo ni contenido. Separar dato público, comentario interno y autorización de colaboración. |
| V4A–B | A02–A07 dependen de la navegación por carpetas E26. A16 y B18 requieren contraste T22R. B12 se inicia en un canal externo. Separar sugerencia, borrador, regla y publicación. Conservar historial de versiones y decisión sobre cargas activas. |
| V4C–D | C07–C09 y D15 cruzan T22R. C12 se revisa en WhatsApp externo. D01, D10 y D11 deben compartir filtros y alcance. D18 comprueba la vuelta desde Avisos. Distinguir participante, agente y aprobador. Proteger exportaciones, documentos y visor de fotos con permiso vigente. |
| V4E | Siete operaciones móviles E03–E09 con dependencia funcional. Confirmar categoría, plantilla, lectura, reglas y PDF en una misma revisión. Distinguir permisos de administración y configuración de IA. |
| V5A–D | Ingreso, invitación, elección de acceso, recuperación, perfil y público. Seguir [H01–H09](revision-v5.md). C02 mantiene pendiente separar la exportación prevista. Probar navegación atrás sin reusar códigos, conversación o empresa. D03 requiere dominio propio y publicación vigente. |
| V6A | Veinte tareas sobre superficies anteriores. A21 es comparación. Evitar implementar dos veces la administración, el Asistente o los chats. Documentar qué control se toma del anfitrión y qué ajuste motiva la segunda lectura. |
| V6B | Doce tareas de conexiones externas, sujetas a K0 de KAN-477. Conservar el constructor tipado de la decisión 322. Sin editor SQL libre. Separar conectividad, privilegios efectivos, esquema aprobado y autorización para usar resultados. |
| V6C | Siete tareas iniciales con configuración e integraciones entrantes, tres salientes sujetas a P5, asistencia y permisos parciales en C11, C13 y C14 y avisos en C12. No inferir autorización personal ni publicación de fuentes a partir de una prueba técnica. |
| V6D | D01 tiene 59 estados y D02 tiene 55. Preservar la configuración de Organización, el consumo permitido, el catálogo de Plataforma y voz independiente. Revisar derechos efectivos y P2 antes de probar destinos o precios. |

## Orden recomendado para el desarrollo futuro

| Paso | Qué entregar | Cuándo avanzar |
| --- | --- | --- |
| 0 · Preparación | Reconciliar los cuatro datos de galería de I08 y la fecha de Inicio. Elegir un caso de datos idénticos para cada lado. Acordar cómo convive la cabecera modernizada con la regla de listados, preservando la biblioteca y su prueba. | Con el mismo acceso, idioma, ancho y conjunto de datos se reproduce el estado a comparar. La galería no depende de una respuesta real. |
| 1 · Marco y piloto | Resolver I01 y validar la navegación en Plataforma. Aplicar V2A Usuarios y Usuario con V6A A02 y A03, conservando el resto del panel. | Del filtro al miembro, edición y vuelta, incluida invitación pendiente. Sin permiso, sin empresa, empresa retirada, rechazo, conflicto, carga lenta, red interrumpida y lista vacía. Verificar a 320, 390, 768 y 1440 en las cuatro marcas. |
| 2 · Reutilización | Roles, empresas, cuentas y operadores. Extender a inicio, configuración, auditoría y avisos vigentes. | Probar la misma pieza en dos accesos con acciones distintas. Confirmar que la selección y causa de permisos se sostienen con teclado, cambio de ancho y acceso denegado. |
| 3 · Cuenta y público | V5 con A16, A17 y superficies de ingreso propias. | Recorrer alta, recuperación, invitación y retorno sin pérdida de contexto ni exposición en dominio público. Verificar español e inglés con el formato real. |
| 4 · Áreas montadas | WhatsApp, Asistente e Integraciones entrantes. Formularios de lista a resultados y administración oficial. Mantener las ampliaciones funcionales en tareas separadas. | Probar ausencia del módulo, guardado concurrente, revocación con la ficha abierta, regreso a lista y caso sin permiso de editar. Conservar legibilidad de grillas densas y del editor. |
| 5 · Entregas por contrato | Incorporar K, N, Soporte, ampliaciones E26 y T22R, agenda, KAN-477, P5 y P2 según sus dependencias reales. Pueden planificarse por separado. | Cada acción tiene contrato, autorización, resultado de error, regla de reintento y prueba de efecto. Revalidar en servidor antes de enviar, exponer, cobrar o ejecutar. |

**Control de salida por recorrido.** Comparar el mismo dato y permiso con foco inicial y retorno, orden por teclado, textos largos, contraste, ampliación, teclado virtual, tamaño útil, lector de pantalla y última acción visible. En cambio de marca conservar formulario, paso y selección. En cambio de acceso limpiar datos privados y recalcular navegación. Probar recarga, dos pestañas y enlace directo. En listas extensas medir carga y navegación con datos paginados. En acciones de efecto externo comprobar unicidad y conciliación con la etapa correspondiente. Estas son condiciones para programar y verificar después.

**Estado de este corte.** V1–V6 quedan cerradas en diseño. I01–I12 se documentan para implementación y control, sin cambios en la aplicación, contrato, permisos ni pruebas permanentes de producto.
