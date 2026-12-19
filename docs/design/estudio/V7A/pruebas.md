# V7A · Especificación de pruebas automáticas

[Índice](README.md) · [Variantes](variantes.md) · [Matriz por tarea](tareas.md) · [Piloto](piloto.md)

**Diseño de pruebas para las próximas entregas.** T01–T72 son contratos de prueba. Cada caso describe dato, interacción y resultado exigible. Se debe revisar el contenido de la suite de referencia antes de ampliar. Una suite existente puede cubrir parte del caso. No contar un caso nuevo como aprobado por encontrar su archivo. U01–U29 especifican los ejemplos del piloto y reutilizan estas comprobaciones.

## Cómo convertir cada fila en una prueba

| Nivel | Herramienta existente | Preparación | Qué debe fallar |
| --- | --- | --- | --- |
| C · Pieza | Vitest y utilidades de interacción del front, junto al componente | Propiedades tipadas mínimas, idioma del caso, teclas y puntero. Control anterior y variante con los mismos datos | Nombre, valor, foco, roles, cambio de estado o cantidad de callbacks incorrectos |
| R · Ruta | Vitest con proveedores reales, renderRouteWithProviders, MSW estricto y reloj controlado | Usuario de prueba con permisos mínimos, módulo y empresa explícitos. Respuestas con identificadores distintos. Retener y liberar las llamadas en el orden de la fila | Acción indebida, datos de otro acceso, llamada no simulada, método o destino incorrecto, escritura de más, falta de invalidación o resultado obsoleto |
| G · Navegador | Playwright sobre el montaje de galería o recorrido de la etapa | Esperar fuente, título y dato correctos. Medir al tamaño real. Desactivar animación solo para captura estable. Comparar el mismo caso del lienzo | Documento más ancho, texto o foco cortado, acción equivocada, dos árboles activos, pérdida de retorno o diferencias no justificadas en control, texto y estado |

Por cada caso R con escritura, capturar en la prueba método, destino, número de llamadas y versión o identidad del intento sin registrar secretos. Antes de aceptar, cancelar o con autoridad retirada, esperar cero efectos. Conservar la prueba del servidor donde sea quien garantiza el rechazo. Las pruebas R de capacidades aún no implementadas se asignan a su contrato. El piloto verifica que esas acciones permanezcan ausentes.

Para cada página verificar axe en carga y transiciones relevantes, orden por Tab, Shift+Tab, Escape y retorno. Usar [pruebas](../../../rules/tests.md), [accesibilidad](../../../rules/accesibilidad.md) y [diseño adaptable](../../../rules/responsive.md). Aislar cada caso, desmontar proveedores y evitar esperas arbitrarias. En Vitest cada caso respeta los cinco segundos del proyecto. La galería aporta evidencia visual independiente de la prueba de lógica.

## Ejecución por niveles

- **Cambio de pieza.** Probar primero el comportamiento ausente o la regresión. Conservar el modo previo y agregar el caso que falla. Ejecutar la prueba dirigida, el chequeo de tipos y el lint de las rutas tocadas al programar. Si se modifica una norma, actualizar su detector y su prueba en la misma entrega.
- **Integración de pantalla.** Por cada fila de tareas, revisar la familia principal, sus dependencias y los escenarios de la pareja. Si una fila T pertenece a otro dominio, usar el patrón equivalente y dejar la operación específica en la etapa dueña. No implementar la función del ejemplo para probar una pieza.
- **Control de marcas.** Ejecutar las dieciséis celdas de [la matriz](marcas.md) para el recorrido crítico de cada superficie modificada, y extender a cada estado de alto riesgo. Verificar es y en según el plan en esa matriz. Añadir medidas de frontera al cambiar estructura. Usar los mismos datos en el antes y el después.
- **Cierre.** En la revisión de código listo ejecutar suites y detectores del alcance de una sola vez. En la verificación, recorrer el corte con datos ficticios y las operaciones autorizadas en el entorno previsto. No repetir lo aprobado sin una modificación pertinente. Una prueba con un servicio, una clave o un cobro real queda fuera de la galería.

## Casos y ubicación

La referencia por familia indica un archivo existente donde buscar el patrón. G vive en el recorrido o la galería, aunque se cite también el test unitario de origen. Los casos de página se alojan junto a la pantalla del área. El mapa enumera las demás pruebas próximas.

### P01 · Marca y navegación

Referencia [src/layouts/BrandProvider.test.tsx](../../../../src/layouts/BrandProvider.test.tsx).

| Caso | Nivel | Dado | Cuando | Entonces |
| --- | --- | --- | --- | --- |
| T01 | G | Cinco destinos de Plataforma, Consultas activa y contador de dos cifras | Abrir Más a 320 | Documento y enlaces dentro de 320, activo visible y cinco zonas sin solaparse |
| T02 | G | Ingreso con texto escrito y marca inicial | Cambiar la marca y volver con historial | Mismo formulario y texto, raíz y foco coherentes, ninguna petición de negocio extra |
| T03 | R | Dos perfiles y peticiones de la primera organización demoradas | Cambiar de acceso y completar la respuesta vieja | Menú recalculado y cero datos anteriores en memoria de consulta o pantalla |
| T04 | G | Anchos a ambos lados de los dos cortes | Cambiar de tamaño con panel abierto | Un marco operativo, foco visible en el control equivalente y sin navegación duplicada |

### P02 · Cabecera y contexto

Referencia [src/shared/ui/Page.test.tsx](../../../../src/shared/ui/Page.test.tsx).

| Caso | Nivel | Dado | Cuando | Entonces |
| --- | --- | --- | --- | --- |
| T05 | R | Resumen global y lista filtrada vacía | Filtrar por una empresa | Distinguir global y vacío, sin prometer totales filtrados con el conteo global |
| T06 | C | Ficha con un grupo visible y extensiones retiradas | Montar y volver con dos grupos | Sin barra de pestañas vacía, luego dos grupos alcanzables y un título principal |
| T07 | G | Título largo y acción permitida en Del Sud | Reducir ancho y ampliar texto | Título legible, acción sin truncar y retorno visible en cabecera azul |
| T08 | R | Inicio con pendientes heterogéneos | Retirar permiso y refrescar | Desaparecen enlace y cantidad privada sin dejar hueco accionable |

### P03 · Acción y ayuda

Referencia [src/shared/ui/app/FixedActions.test.tsx](../../../../src/shared/ui/app/FixedActions.test.tsx).

| Caso | Nivel | Dado | Cuando | Entonces |
| --- | --- | --- | --- | --- |
| T09 | G | Fila con menú y enlace principal | Pulsar menú, ayuda y fila por separado | Solo se activa el objetivo elegido, sin navegar desde menú ni ayuda |
| T10 | G | Acción compacta junto a otra | Probar centro, esquinas y lados del área útil | 44 × 44 útiles o superficie delegada equivalente comprobada, cero cruces |
| T11 | R | Dos vistas de alta, previa y piloto | Abrir con y sin permiso de invitar | Una sola alta autorizada por vista, flotante anterior conservado fuera del piloto |
| T12 | G | Pie fijo y último campo con error | Abrir teclado y desplazar hasta el final | Campo y botón alcanzables sin solapar barra inferior ni perder texto |

### P04 · Tabla y paginado

Referencia [src/shared/ui/DataTable.test.tsx](../../../../src/shared/ui/DataTable.test.tsx).

| Caso | Nivel | Dado | Cuando | Entonces |
| --- | --- | --- | --- | --- |
| T13 | R | Página dos con orden descendente | Ordenar y filtrar, resolver respuestas invertidas | Se muestra únicamente la consulta actual, orden anunciado y página válida |
| T14 | R | Lista con cursor y última página incompleta | Pulsar dos veces Cargar más | Una solicitud efectiva por cursor, sin repetir filas ni ofrecer página inexistente |
| T15 | G | Planilla ancha en tablet | Ir por teclado a la última columna | Desplazamiento interno donde se admite, foco visible y documento sin desborde |
| T16 | R | Selección de varias filas y permiso de exportar | Cambiar el filtro antes de confirmar | Alcance identificable y validado, sin exportar otras filas por selección vieja |

### P05 · Tarjeta y lista

Referencia [src/shared/ui/app/lists.test.tsx](../../../../src/shared/ui/app/lists.test.tsx).

| Caso | Nivel | Dado | Cuando | Entonces |
| --- | --- | --- | --- | --- |
| T17 | C | Miembro activo con varias empresas y rol largo | Montar la tarjeta de entidad | Nombre, estado y datos principales identificables, detalle completo accesible |
| T18 | C | Invitación por teléfono sin correo | Montar lista y ficha | Contacto correcto y estados independientes de entrega y vigencia |
| T19 | G | Lista móvil con posición y foco en la tercera fila | Abrir la ficha y volver | Misma consulta, posición y foco o siguiente elemento válido si fue eliminado |
| T20 | C | Vista anterior con pares de lectura | Adoptar tarjeta solo en Usuarios | El modo anterior conserva DetailGrid y sus rótulos en el resto del sistema |

### P06 · Búsqueda y filtros

Referencia [src/shared/ui/FilterBar.test.tsx](../../../../src/shared/ui/FilterBar.test.tsx).

| Caso | Nivel | Dado | Cuando | Entonces |
| --- | --- | --- | --- | --- |
| T21 | R | Búsqueda con filtro aplicado | Escribir otro filtro y cancelar | Se mantiene la consulta inicial, sin petición de los cambios descartados |
| T22 | R | Solo users.read, sin companies.read | Abrir filtros por teclado | Sin selector de empresa ni consulta de opciones restringidas |
| T23 | R | Dos búsquedas rápidas y respuestas desordenadas | Completar primero la segunda | La primera no sustituye resultados ni error de la actual |
| T24 | G | Filtro completo en móvil y orden elegido | Aplicar, reabrir, limpiar todo | Foco vuelve al disparador y se mantiene la semántica del orden declarado |

### P07 · Lectura y estado

Referencia [src/shared/ui/DetailGrid.test.tsx](../../../../src/shared/ui/DetailGrid.test.tsx).

| Caso | Nivel | Dado | Cuando | Entonces |
| --- | --- | --- | --- | --- |
| T25 | C | Pares con cero, falso, nulo y texto largo | Montar en los dos idiomas | Cuatro salidas distinguibles, vacío con la pieza de formato vigente |
| T26 | C | Suscripción con precio efectivo y cambio programado | Comparar ambos valores | Unidad, moneda y fecha correctas, sin recalcular el importe |
| T27 | G | Comparación anterior y nueva con textos extensos | Pasar a teléfono | Cada valor mantiene dato y versión sin intercambio de columnas |
| T28 | R | Módulo con tope de plan y excepción temporal | Vencer la excepción y refrescar | Valor y procedencia devueltos por servidor, sin conservar privilegio vencido |

### P08 · Edición y validación

Referencia [src/shared/ui/FormField.test.tsx](../../../../src/shared/ui/FormField.test.tsx).

| Caso | Nivel | Dado | Cuando | Entonces |
| --- | --- | --- | --- | --- |
| T29 | C | Campo obligatorio y campo inválido independientes | Enviar sin completar | Error localizado asociado y foco en el primero, sin envío |
| T30 | R | Editor en borrador | Cambiar de pestaña y volver | Valores preservados y cero publicaciones o confirmaciones implícitas |
| T31 | G | Campos repetibles con error en la última fila | Eliminar una fila intermedia | Error y foco permanecen asociados al identificador correcto |
| T32 | C | Texto libre con marcas y saltos | Abrir lectura y edición | Contenido como texto, sin HTML ejecutado ni pérdida del valor permitido |

### P09 · Selección y opciones

Referencia [src/shared/ui/Picker.test.tsx](../../../../src/shared/ui/Picker.test.tsx).

| Caso | Nivel | Dado | Cuando | Entonces |
| --- | --- | --- | --- | --- |
| T33 | R | Opción vigente fuera de la primera página | Abrir ficha, buscar y volver | Se resuelve por identidad, sin descarga completa ni cambio involuntario |
| T34 | R | Selector dependiente de empresa A | Cambiar a B antes de la respuesta de A | Sin opciones privadas de A, valor inválido apartado y envío impedido |
| T35 | C | Selección múltiple con una opción bloqueada | Seleccionar todas y luego quitar | Sin conceder ni borrar la asignación bloqueada |
| T36 | G | Selector en panel con teclado | Navegar, seleccionar, cancelar y reabrir | Nombre y estado accesibles, un foco y retorno al campo |

### P10 · Confirmación y capas

Referencia [src/shared/ui/ConfirmDialog.test.tsx](../../../../src/shared/ui/ConfirmDialog.test.tsx).

| Caso | Nivel | Dado | Cuando | Entonces |
| --- | --- | --- | --- | --- |
| T37 | C | Confirmación destructiva sobre fila | Abrir y cerrar con Escape | Sin escritura, foco al disparador, consecuencia y objeto nombrados |
| T38 | G | Diálogo requiere verificar identidad | Pasar al paso siguiente y volver | Un solo diálogo modal activo y foco dentro de la capa |
| T39 | R | Confirmación emitida para revisión antigua | Cambiar el recurso antes del envío | La aceptación previa no vale y no se ejecuta el cambio nuevo |
| T40 | R | Biblioteca desde teléfono con permiso retirado | Intentar publicar después de abrir el motivo | Sin publicación. Mantener la limitación actual hasta habilitar la etapa funcional |

### P11 · Guardado y conflicto

Referencia [src/shared/hooks/useEditForm.test.tsx](../../../../src/shared/hooks/useEditForm.test.tsx).

| Caso | Nivel | Dado | Cuando | Entonces |
| --- | --- | --- | --- | --- |
| T41 | R | Dos editores con la misma versión | Guardar A y luego B con versión anterior | B conserva su borrador, identifica conflicto y no sobreescribe A |
| T42 | R | Invitación en curso | Doble clic y respuesta de red perdida | Una sola intención, misma clave al repetirla conforme al contrato y estado incierto explícito |
| T43 | R | Formulario modificado con navegación pendiente | Cancelar el abandono y luego descartar | Primero mantiene datos, luego vuelve al origen sin guardar |
| T44 | R | Guardar desde pestaña de módulo | Cambiar a Acceso durante la espera | Una sola mutación en el dueño correcto y ningún éxito en la pestaña equivocada |

### P12 · Carga y recuperación

Referencia [src/shared/ui/EmptyState.test.tsx](../../../../src/shared/ui/EmptyState.test.tsx).

| Caso | Nivel | Dado | Cuando | Entonces |
| --- | --- | --- | --- | --- |
| T45 | R | Consulta lenta, sin datos y sin coincidencias | Recorrer los tres estados | Carga distinguible, alta solo autorizada y opción de limpiar cuando corresponde |
| T46 | R | Respuesta de cuota con espera informada | Avanzar reloj de prueba hasta habilitación | Sin sondeo ni reintento de escritura, espera comunicada y salida disponible |
| T47 | R | Ficha abierta y permiso revocado | Responder 403 o 404 al recargar | Sin datos residuales ni mensajes que confirmen la existencia de un recurso ajeno |
| T48 | R | Pantalla sin módulo instalado | Abrir desde enlace anterior | Destino seguro del proyecto, sin importar ni cargar el módulo ausente |

### P13 · Alcance y delegación

Referencia [src/shared/ui/PermissionPicker.test.tsx](../../../../src/shared/ui/PermissionPicker.test.tsx).

| Caso | Nivel | Dado | Cuando | Entonces |
| --- | --- | --- | --- | --- |
| T49 | R | Usuarios con invitar y administrar independientes | Probar las cuatro combinaciones en lista y ficha | Revocar y reenviar siguen invite, edición y estado siguen manage |
| T50 | R | Roles asignados más amplios que los delegables | Intentar modificar el conjunto | Explicación y rechazo según código, sin aceptar permisos por una inclusión indirecta |
| T51 | R | Operador de Plataforma | Abrir la ficha y buscar administración por rol | Solo asignaciones individuales, sin identidad de Persona u Organización mezclada |
| T52 | R | Propuesta de Asistente abierta | Cambiar de organización antes de aceptar | Sin guardado contra el destino anterior, misma validación que en la acción humana |

### P14 · Avisos y conversación

Referencia [src/layouts/notifications/NotificationBell.test.tsx](../../../../src/layouts/notifications/NotificationBell.test.tsx).

| Caso | Nivel | Dado | Cuando | Entonces |
| --- | --- | --- | --- | --- |
| T53 | R | Aviso leído con trámite pendiente | Abrir y volver a la campana | Lectura y resolución independientes, destino reautorizado |
| T54 | R | Hilo interno y conversación externa | Cambiar de hilo con borrador sin enviar | Ninguna nota interna en el canal externo, borrador aislado por hilo y acceso |
| T55 | G | Consulta de Plataforma seleccionada | Pasar de escritorio a móvil y regresar | Un hilo activo, posición de bandeja conservada y foco recuperable |
| T56 | R | Avisos de dos destinos con una entrega incierta | Mostrar actualización tardía | Resultado por destino, sin reenvío ni cobro automático del que ya fue aceptado |

### P15 · Archivos y evidencia

Referencia [src/shared/ui/PhotoViewer.test.tsx](../../../../src/shared/ui/PhotoViewer.test.tsx).

| Caso | Nivel | Dado | Cuando | Entonces |
| --- | --- | --- | --- | --- |
| T57 | R | Archivo seleccionado y otro inválido | Cancelar la carga del primero | Error del segundo sigue asociado y borrador restante intacto |
| T58 | R | Adjunto retirado tras abrir ficha | Solicitar descarga tras revocación | Sin acceso al recurso ni enlace expuesto en error |
| T59 | G | Visor de fotos abierto desde resultado | Cerrar y volver al hilo | Se restaura foco y posición sin intercambiar fecha del mensaje y de la respuesta |
| T60 | R | Exportación con filtro por empresa | Retirar empresa durante preparación | Descarga bloqueada al revalidar, sin ampliar el alcance al conjunto completo |

### P16 · Identidad y público

Referencia [src/layouts/AuthLayout.test.tsx](../../../../src/layouts/AuthLayout.test.tsx).

| Caso | Nivel | Dado | Cuando | Entonces |
| --- | --- | --- | --- | --- |
| T61 | R | Ingreso principal de Persona y Empresa | Alternar acceso y completar retorno permitido | Se respeta el perfil y no se ofrece crear empresa a Persona |
| T62 | R | Código vencido y retorno al paso anterior | Reintentar con reloj fijo | No reutiliza el código ni revela la existencia de la cuenta |
| T63 | R | Host publicado y otro retirado | Abrir ambas portadas desde sesión privada | Cada página usa solo identidad pública permitida y el host retirado resulta indisponible |
| T64 | G | Registro con marca e idioma cambiados | Navegar a legales y volver | Consentimiento explícito, método de contacto y regreso coherentes sin alta automática |

### P17 · Métricas y formato

Referencia [src/shared/ui/format/MoneyText.test.tsx](../../../../src/shared/ui/format/MoneyText.test.tsx).

| Caso | Nivel | Dado | Cuando | Entonces |
| --- | --- | --- | --- | --- |
| T65 | C | Monedas con distinta precisión e importe cero | Renderizar en es y en | Formato de referencia, moneda explícita y cero distinto de ausencia |
| T66 | C | Instante UTC y fecha civil cerca de medianoche | Cambiar zona del ejemplo | El instante cambia de presentación, la fecha civil conserva el día |
| T67 | C | Consumo liquidado, reservado, incierto y saldo desconocido | Abrir Solo consumo | Presentar cifras del servidor con su período sin inventar total ni ofrecer configuración |
| T68 | C | Porcentaje fraccionario y cuota ilimitada | Alternar cultura y tamaño | Representación correcta sin doble multiplicación ni convertir ilimitado en cero |

### P18 · Conexión y vigencia

Referencia [src/modules/integrations/OrganizationIntegrations.test.tsx](../../../../src/modules/integrations/OrganizationIntegrations.test.tsx).

| Caso | Nivel | Dado | Cuando | Entonces |
| --- | --- | --- | --- | --- |
| T69 | R | Credencial de un cliente entrante | Generar ejemplo ficticio y volver al detalle | Secreto solo en la primera presentación permitida, ausente en listado, historial y errores |
| T70 | R | Destino MCP con prueba favorable | Cambiar servidor, identidad o alcance | Se invalida la prueba previa y no se publican ni ejecutan herramientas |
| T71 | R | Modelo probado para chat | Intentar seleccionarlo para otra finalidad | Solo usos habilitados por la revisión vigente. Voz conserva proveedor y pagador separados |
| T72 | R | Prueba de conexión sin resultado confirmado | Reabrir por la misma referencia | Estado incierto conservado, sin llamada externa nueva por montar o pulsar Volver |


## Controles que protegen las reglas

| Norma | Prueba o verificación de referencia | Prueba negativa que debe detectar el cambio futuro |
| --- | --- | --- |
| Tokens y marca | [Colores y contraste](../../../../src/theme-tokens.test.ts) y BrandProvider | Color literal de área, marca que se mantiene al abandonar su ámbito o foco invisible en Del Sud |
| Piezas comunes | [Uso de UI](../../../../src/shared/ui/ui-usage.test.ts), [picker](../../../../src/shared/ui/picker-usage.test.ts) y [app](../../../../src/shared/ui/app/app.test.tsx) | Tabla o diálogo local, selector ajeno al patrón o sustitución involuntaria de las tarjetas previas |
| Formatos y traducciones | [Uso de formatos](../../../../src/shared/format/format-usage.test.ts), [i18n](../../../../src/shared/i18n/i18n.test.tsx) | Fecha o moneda armada en la vista, idioma incompleto o monto calculado en el navegador |
| Lectura móvil | [Columnas](../../../../src/shared/ui/columns-mobile.test.ts) y [fila de Usuario](../../../../src/areas/business/users/columns.test.tsx) | Empresa omitida, acción solapada o entrega interpretada como alta de la persona |
| Menú y acceso | [Visibilidad](../../../../src/layouts/navigation/visible.test.ts) más las dos páginas del piloto | Quitar permiso mantiene una acción, cambio de marca revela una sección o acceso directo elude la guarda |
| Catálogo visual | [Sistema visual](../../../../scripts/estudio-diseno/sistema-visual.test.mjs) y [catálogo](../../../../scripts/estudio-diseno/catalogo.test.mjs) | Añadir en la entrega correspondiente la detección de una pareja ausente, un estado inválido y un caso asignado al dispositivo equivocado. Los tests vigentes cubren su alcance declarado |

## Dónde termina la automatización

Confirmar manualmente lector de pantalla en la navegación, foco después de superposiciones, teclado y área segura en un teléfono físico, ampliación y legibilidad del texto sobre cada cabecera. El gesto táctil se comprueba por el efecto en un entorno simulado, no solo por tamaño de caja. Registrar fuera del repositorio las diferencias reproducibles con tarea, estado, acceso, marca, tamaño, causa, resultado y responsable. No guardar identificadores reales, claves, capturas privadas ni datos de terceros.
