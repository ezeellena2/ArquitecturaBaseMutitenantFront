# Revisión transversal de la modernización

[Inventario](modernizacion.md) · [Biblioteca V1E](V1E-Sistema/guia.md) · [Pruebas por patrón](V1E-Sistema/pruebas.md) · [Notificaciones](notificaciones.md) · [Soporte](V3F-Soporte/README.md)

**Actualización del 18/12/2026.** [V5A](V5A-Ingreso/README.md) suma 19 parejas aprobadas y 172 estados por tamaño. [V5B](V5B-Accesos/README.md) suma cinco parejas aprobadas y 60 estados por tamaño. [V5C](V5C-Personal/README.md) suma nueve parejas aprobadas y 168 estados por tamaño. [V5D](V5D-Publico/README.md) suma cuatro parejas aprobadas y 64 estados por tamaño. Total acumulado de 442 parejas, 884 lienzos y 5223 estados por dispositivo. El control de V4F y las tablas de esta revisión conservan su corte original de 405 parejas. [V5E](revision-v5.md) revisa las 37 parejas de V5 sin aumentar el acumulado. Las nueve correcciones se aprobaron el 18/12/2026. V5 cerrada en diseño.

**[V6A aprobada](V6A-Base/README.md) · 18/12/2026.** Suma 20 parejas de tarea y una de comparación, 147 estados por dispositivo. Acumulado de diseño de 463 parejas, 926 vistas y 5370 estados por tamaño.

**[V6B aprobada](V6B-Bases/README.md) · 18/12/2026.** Incorpora 12 parejas y 240 situaciones por tamaño. Acumulado de 475 parejas, 950 lienzos y 5610 estados por tamaño.

**[V6C aprobada](V6C-MCP/README.md) · 18/12/2026.** Incorpora 14 parejas y 280 situaciones por tamaño. Acumulado de 489 parejas, 978 lienzos y 5890 estados por tamaño. [V6D aprobada](V6D-IA/README.md) suma dos parejas y 114 situaciones por tamaño. V6 cerrada con 491 parejas acumuladas, 982 vistas y 6004 situaciones por tamaño. [Revisión integral V1–V6](revision-integral.md). La [revisión de V6](revision-v6.md) reúne 30 circuitos y 209 pasos. Los circuitos de V5E y los pasos de revisión no se vuelven a sumar.

**Cierre visual del 18/12/2026.** 405 tareas aprobadas en escritorio y teléfono, desde V0 hasta V4E. Genérico, Nexobyte, Tower Travel y Del Sud conservan la tarea y el acceso. [V4E](V4E-Plataforma/README.md) incluye la gestión móvil completa de la biblioteca oficial. [V4](inventario-v4.md) agrupa 272 antecedentes en 97 parejas. No sumar los antecedentes al universo de producto.

| Uso | Qué abrir |
| --- | --- |
| Elegir un patrón | [V1E](V1E-Sistema/guia.md) y [pruebas por capítulo](V1E-Sistema/pruebas.md) |
| Auditar un cambio de acceso | En Recorridos, Modernización · Cruces V0 a V3, circuitos 01–12, y Modernización · Cruces con V4, circuitos 13–24 |
| Contrastar la misma decisión | Alternar escritorio y teléfono en el mismo número de paso. Repetir en las cuatro marcas. En Probar cambiar un solo dato. Reiniciar antes de pasar al siguiente caso |
| Distinguir decisión y programación | Las aprobaciones corresponden a las composiciones en español. En la aplicación verificar permiso de servidor, validación, revocación y resultado real. Ninguna muestra envía mensajes, realiza cobros ni llama a proveedores |

## Qué está aprobado

Las 405 tareas se distribuyen en 13 de Módulos, 160 de V2, 135 de V3 y 97 de V4. V1E es una biblioteca. Los 18 pares de Soporte reemplazan en composición a SO. No se hereda una aprobación de otra tarea, idioma o marca.

| Familia | Cantidad de parejas | Referencia para comparar | Qué distinguir |
| --- | ---: | --- | --- |
| V0–V1D | 13 | [Contratación y administración](../recorridos/ms-suscripciones-escritorio.json) | Operador, organización, estado comercial y primer cobro. El cambio de tarjeta tiene alcance propio. |
| V2A–B | 24 | [Accesos](V2A-Accesos/README.md) y [Empresas](V2B-Empresas/README.md) | Organización, empresa y permisos individuales de Plataforma. |
| V2C–D | 40 | [Configuración](V2C-Configuracion/README.md) y [Plataforma](V2D-Plataforma/README.md) | Información pública, auditoría reservada, reautenticación y publicación. |
| V2E–G | 96 | [Inicio](V2E-Inicio/README.md), [WhatsApp](V2F-WhatsApp/README.md) y [Asistente](V2G-Asistente/README.md) | Pendientes autorizados en teléfono, sustitución del número, vista previa por idioma y consumo por acceso. |
| V3A | 56 | [Organización y Persona](V3A-WhatsApp/README.md) | Participante, operador, envío diferido, ventana de servicio y conversaciones personales. |
| V3B–E | 61 | [Índice y siete circuitos](notificaciones.md) | Conservar pausa de 06, ejecución única de 41, canal de 44, alternativa de 54, acuse de 57 y conciliación de 61. |
| V3F | 18 | [S1 a S7](V3F-Soporte/README.md) | Conversación, aviso, preferencia, seguimiento, autorización y resolución. |
| V4A–E | 97 | [Mapa de Formularios](inventario-v4.md) y [Plataforma](V4E-Plataforma/README.md) | Separar configuración, copia, edición, publicación, respuesta, aprobación y entrega. |

## Recorrido entre áreas

En **Recorridos**, elegí **Modernización · Cruces V0 a V3** para [escritorio](../recorridos/modernizacion-escritorio.json) o [celular](../recorridos/modernizacion-telefono.json). Cada número corresponde al mismo estado en ambos tamaños. Repetí en la marca que estés evaluando. Los pasos son ejemplos independientes. El cambio de actor permite contrastar permisos, sin simular una sesión con facultades de varias cuentas. No deducir rutas entre pantallas por el orden del recorrido.

| Circuito | Pasos | Fuentes de escritorio, con M- en celular | Resultado que hay que exigir al implementar |
| --- | --- | --- | --- |
| 01 · Acceso y empresa | 1–5 | `V2E-Acceso` → `V2A-Usuario` → `V2B-CambiarRoles` → `V3D-Empresa` → `V2G-Propuesta` | Confirmá el acceso actual, el permiso efectivo y el alcance de una empresa. Al perderlo debe cerrarse la propuesta abierta y descartarse el resultado tardío. |
| 02 · Operador y administración | 6–11 | `V2A-Operadores` → `V2A-Permisos` → `V2E-Plataforma` → `V2B-Organizaciones` → `V2C-Auditoria` → `V2C-Seguridad` | Separá la cuenta de Plataforma, el permiso individual y la operación en una organización. La auditoría visible depende del acceso. |
| 03 · Contratación y retorno | 12–17 | `V2E-Modulos` → `MS-Pedir` → `MS-Suscribir` → `MS-Suscribir` → `MS-Suscripciones` → `MS-Mensajes` | Seguí el pedido de alta desde la sugerencia hasta la vuelta del proveedor. Una vuelta sin confirmar conserva el estado pendiente. Confirmar no se delega. |
| 04 · Recuperación y tareas | 18–22 | `V2E-Recuperaciones` → `V2D-Revision` → `V2D-Aprobar` → `V2E-Ejecutar` → `V2E-Incierta` | Compará decisiones privilegiadas con una tarea operativa. La espera, el rechazo y la falta de respuesta permiten acciones distintas. Volver a consultar evita repetir un efecto. |
| 05 · WhatsApp por emisor | 23–28 | `V2F-Reemplazar` → `V2F-Variables` → `V2F-Detalle` → `V3A-Ventana` → `V3A-PlantillaChat` → `V3F-WhatsApp` | Seguí la identidad del número y la finalidad. Compará la plantilla de Plataforma con la de Organización. La atención de Soporte conserva su propio emisor. |
| 06 · Campana y regreso | 29–33 | `V2G-Campana` → `V3B-Bandeja` → `V3B-Abrir` → `V3F-Avisos` → `V2G-CampanaPlataforma` | Abrí desde la campana correcta. Un enlace vencido no revela el recurso. Al volver a la bandeja se conserva la novedad que no se llegó a mostrar. |
| 07 · Aprobación y audiencia | 34–39 | `V3C-Politicas` → `V3C-Aprobaciones` → `V3C-Responsables` → `V3C-Publicos` → `V3C-Baja` → `V3D-WhatsApp` | Separá los mínimos de Plataforma, la revisión independiente y los destinatarios efectivos. Confirmá la exclusión después de una baja. |
| 08 · Asistente y MCP | 40–44 | `V2G-Consentimiento` → `V3A-Reporte` → `V3D-Asistente` → `V3D-Mandato` → `V3E-Conexion` | Contrastá el acceso a la fuente, el alcance permitido y la revocación. Una consulta no concede autoridad para ejecutar, aprobar o ampliar audiencia. |
| 09 · Agenda y seguimiento | 45–50 | `V3B-Reglas` → `V3B-Agenda` → `V3D-Calendario` → `V3D-Seguimiento` → `V3F-Detalle` → `V3F-Preferencias` | Compará la pausa de una regla con la elección de un canal de un objeto. El silencio conserva las otras elecciones y el historial. |
| 10 · Entrega y conciliación | 51–56 | `V3B-Entregas` → `V3E-SMS` → `V3F-Avisos` → `V3E-Recuperacion` → `V3E-Detalle` → `V3F-Avisos` | Seguí un resultado incierto, la falta de una cola y el comprobante tardío. No atribuir el acuse al usuario ni duplicar el intento. |
| 11 · Archivos y privacidad | 57–61 | `MS-Exportar` → `V2G-Adjuntos` → `V3F-Nuevo` → `V3F-Video` → `V3F-Adhesion` | Comprobá el acceso al archivo al iniciar y al descargar. Conservar un enlace o ser seguidor no restituye la autorización perdida. |
| 12 · Resolución y reingreso | 62–66 | `V3F-Resolucion` → `V3F-Resolucion` → `V3F-Avisos` → `V3F-Pedidos` → `V3B-Preferencias` | Separá al autor del seguidor. Un nuevo episodio reevalúa canales. Volver con otra membresía no recupera avisos ni preferencias anteriores. |

## Cruces de V4 con el resto del producto

[Escritorio](../recorridos/cruces-v4-escritorio.json) · [Celular](../recorridos/cruces-v4-telefono.json). El segundo recorrido reinicia la numeración de pasos en 1. Sus 138 ejemplos por dispositivo abarcan las 97 tareas de V4 y 26 tareas relacionadas. Los códigos A01–E10 remiten al [inventario](inventario-v4.md). Un ID repetido indica otro estado. Cada caso identifica actor, contexto y resultado. No simula una sesión compartida entre cuentas.

| Circuito | Pasos | Comparación en ambos tamaños | Condición para dar por bueno el flujo real |
| --- | --- | --- | --- |
| 13 · Accesos y carpetas | 1–11 | V2E-Acceso → V2A-Usuario → V2B-CambiarRoles → A01 → A02 → A03 → A04 → A05 → A06 → A07 → A06 | Al pasar de gestión a solo carga, abrir el destino permitido y vaciar la selección inaccesible. Mover una carpeta no concede acceso a su contenido. |
| 14 · Datos y catálogos | 12–24 | A08 → A09 → A10 → A11 → A12 → A13 → A14 → A15 → A16 → A20 → A21 → A22 → V2G-Propuesta | Comparar referencia restringida con texto libre y distinguir valor ausente de opción retirada. Reemplazar exige revisar la importación. Una propuesta no autoriza a borrar un catálogo reservado. |
| 15 · Biblioteca y copia | 25–38 | E02 → E06 → E03 → E04 → E04 → E04 → E04 → A17 → A18 → A19 → A19 → E05 → E05 → B03 | Verificar permiso por operación, identidad y motivo en la biblioteca. Bloquear copia sin permisos necesarios. Retirar impide nuevas copias y conserva las realizadas. Ninguna plantilla abre respuestas privadas. |
| 16 · Máximos, publicación y vigencia | 39–50 | MS-Modulos → V2D-LimitesModulos → E01 → E01 → A23 → B01 → B02 → B17 → B18 → B19 → B20 → B21 | Contrastar habilitación comercial, ajuste global, valor local y versión publicada. Volver a habilitar no publica el borrador. La modalidad elegida no habilita por sí sola un canal. |
| 17 · Editor y carga | 51–61 | B04 → B05 → B06 → B07 → B08 → C01 → C02 → C03 → C04 → C04 → D06 | Al cambiar una condición preservar solo datos compatibles y recalcular totales con el criterio del formulario. La falta de cámara tiene salida. Conciliar una entrega incierta antes de repetirla. Comparar con la vista del autor. |
| 18 · Reglas y comunicación | 62–74 | E07 → A18 → B13 → B14 → B15 → B16 → B09 → V3D-Empresa → V3B-Preferencias → D17 → D18 → V3B-Abrir → V3D-Seguimiento | Unir condiciones sobre el mismo ítem, resolver roles y destinatarios en la organización y separar oferta, regla, entrega y preferencia. Revalidar permiso al abrir. Seguir un objeto no amplía el acceso. |
| 19 · Propuestas y conversación | 75–86 | V2G-Propuesta → B11 → B12 → V3A-Internos → C05 → V3A-Clientes → C06 → V3A-Formulario → C07 → C07 → C08 → C08 | Separar la propuesta de edición del envío. Corregir invalida el resumen anterior. Distinguir la confirmación del participante del control humano de la conversación. El operador sin lectura no recibe los valores. |
| 20 · Cuenta, canal y avisos | 87–95 | V3A-Mensaje → C10 → C11 → C12 → V3C-Consentimientos → V2F-Detalle → D19 → V3D-WhatsApp → V3F-WhatsApp | Verificar organización y cuenta vinculada, finalidad del canal, emisor e idioma. Un vínculo revocado impide continuar con los datos anteriores. C12 compara el formulario externo y el contexto interno de envío. |
| 21 · Atención y consumo | 96–111 | E10 → V2G-Limites → V2G-Consumo → C09 → C16 → C17 → C18 → C19 → C20 → C21 → C22 → C23 → C13 → C14 → C15 → V3F-Avisos | Separar configuración, consumo y atención por equipo. Al tomar el control humano no debe salir una respuesta automática tardía. Ensayar no cambia el perfil activo. Derivar no crea un pedido por duplicado. |
| 22 · Lectura y archivos | 112–120 | E08 → B10 → C24 → D13 → D14 → D15 → D16 → D04 → V3F-Video | Una lectura parcial o repetida requiere revisión. Contrastar fecha de la respuesta y del mensaje. Conocer el número no permite ver el contenido. Volver a autorizar cada archivo y ofrecer salida ante vencimiento. |
| 23 · Revisión y trazabilidad | 121–129 | D03 → D05 → D07 → D07 → D08 → D09 → D06 → V2C-Seguridad → V3E-Detalle | Separar autor, revisor y operador. Conservar historial y motivo de cada cambio sin exponer notas de Plataforma. Comparar una ejecución con la decisión humana. Verificar la versión antes de confirmar. |
| 24 · Resultados y documentos | 130–138 | D01 → D02 → D10 → D11 → V3E-Resultados → MS-Exportar → E09 → D12 → C04 | Conservar filtros, alcance y granularidad entre planilla, tablero y archivo. La descarga requiere autorización vigente. El comprobante usa su propia revisión y marca, sin heredar la del panel. |

## Cobertura del inventario

El catálogo completo reúne 1894 tableros, 224 recorridos y 12 391 pasos. Se contaron solo los 810 tableros vigentes de producto indicados abajo. Los otros 1084 incluyen originales, controles, propuestas independientes y familias pendientes. Los 97 archivos terminados en `Page.tsx` incluyen contenedores y componentes. No hay correspondencia uno a uno con las tareas.

**Cómo leer la tabla.** Un estado se cuenta una vez por ID y opción de Estado, sin multiplicar por idioma, marca ni cantidad de recorridos. Hay 10 678 referencias a estos tableros. Una misma situación puede reaparecer. Los 14 [recorridos V4F](V1E-Sistema/pruebas.md#consolidación-v4f) incluyen ahora las opciones que faltaban. La referencia acredita que el paso existe y su estado es válido. Para comprobar la operación hace falta ejecutar el flujo.

| Familia | Parejas | Estados en los dos dispositivos | Con paso dirigido | Solo selector |
| --- | ---: | ---: | ---: | ---: |
| MS | 13 | 448 | 448 | 0 |
| V2A | 8 | 84 | 84 | 0 |
| V2B | 16 | 164 | 164 | 0 |
| V2C | 16 | 184 | 184 | 0 |
| V2D | 24 | 256 | 256 | 0 |
| V2E | 24 | 256 | 256 | 0 |
| V2F | 32 | 356 | 356 | 0 |
| V2G | 40 | 458 | 458 | 0 |
| V3A | 56 | 666 | 666 | 0 |
| V3B | 14 | 640 | 640 | 0 |
| V3C | 21 | 950 | 950 | 0 |
| V3D | 12 | 564 | 564 | 0 |
| V3E | 14 | 682 | 682 | 0 |
| V3F | 18 | 558 | 558 | 0 |
| V4A | 23 | 636 | 636 | 0 |
| V4B | 21 | 688 | 688 | 0 |
| V4C | 24 | 802 | 802 | 0 |
| V4D | 19 | 694 | 694 | 0 |
| V4E | 10 | 432 | 432 | 0 |
| **Total** | **405** | **9518** | **9518** | 0 |

Se agregaron 328 pasos de MS y 1164 de V4 entre los dos dispositivos, además de los casos táctiles. V3F-Grabacion usa Grabando en escritorio y Cámara o galería en teléfono según [Soporte 07](V3F-Soporte/README.md). En las otras 404 parejas coincide el selector de estados.

## Control transversal de presentación

**Método y límites.** Se montó el estado inicial de cada pareja en Chromium, con el renderizador del Estudio y las cuatro marcas. Se usaron 1440 × 900 y 390 × 844 para las láminas y se modificó el ancho del marco a 768 y 320 para la segunda pasada. Son 6480 combinaciones. Se contrastaron el ancho de página, el montaje y la secuencia de controles nativos visibles con su texto, disponibilidad y nombre explícito. El lector del DOM no reconoce como botones todos los elementos simulados de MS. El contraste sobre degradados y fondos compuestos requiere inspección aparte.

- **Presentación.** Las 6480 vistas iniciales montaron sin errores de script ni desbordamiento horizontal de página. A igual ancho coincidió la secuencia medida de controles entre marcas. Un recorte interno, un orden de tabulación incorrecto o una acción por fuera del primer encuadre requieren su propia prueba. Las cabeceras decorativas de MS se tratan abajo.
- **Estados corregidos en el Estudio.** V4B-Baja y V4C-Audio tenían dos entradas llamadas «Sin permiso». La búsqueda por nombre siempre tomaba la primera. Se conserva esa opción para la acción concreta y «Sin permiso para entrar» abre el caso general. Se actualizó la revisión de las fuentes dependientes de los dos archivos compartidos. El historial local queda asociado a la versión en la que se registró.
- **Escala documental corregida.** La [ficha responsive](../../rules/responsive.md) vuelve a coincidir con el [tema](../../architecture/tema.md) y la prueba de tokens. La raíz de escritorio con puntero fino desde 64 rem usa 87,5 %. Los 44 px del teléfono se miden sin transportar esa reducción.
- **Permisos de Plataforma.** En [V4E](V4E-Plataforma/README.md) está aprobada la edición en celular. La aplicación todavía mantiene restricciones de escritorio y faltan los motivos en el alta de plantilla y el guardado de borrador. Conservar la confirmación de identidad y diferenciar error de autorización, cancelación, conflicto y resultado incierto. Los cambios en el contrato y en las pruebas del front corresponden a la implementación.
- **Seguimiento.** Se completaron 290 parejas y se mantuvieron las 115 ya documentadas. Las 405 cuentan con contexto, control, referencia, límite y revisión de los dos dispositivos. El panel conserva por separado las decisiones locales de la persona.

### Área táctil en celular · V4F

**Aprobada el 18/12/2026** en ambas vistas y los cuatro diseños. La decisión incluye controles, separación a 320 px, recorridos y seguimiento. Se mantiene el alcance de 405 parejas.

La revisión inicial detectó 73 tareas con controles compactos que perdían parte del área de toque. Se agregaron A16, Uso reservado, A19, Sin permiso de catálogo, y los estados sin permiso de B19 y C15. El ajuste abarca 77 tareas de diez familias. Las filas parcialmente visibles de V2A se comprobaron después de desplazar y quedan fuera del ajuste.

En el Estudio se centró el área de toque de 44 px teniendo en cuenta el borde. En Registro de Plataforma, hasta 365 px de ancho del contenedor, la separación entre filas pasa de 3 a 8 px. A 390 px se conserva una sola fila para las tres opciones. La biblioteca incluye [método, casos y recorridos](V1E-Sistema/pruebas.md#consolidación-v4f).

Se verificó el destino geométrico de nueve puntos por control en las cuatro marcas a 320 y 390 px. Las 1408 observaciones, con repeticiones por estado, ancho y marca, suman 12 672 puntos. En Registro se comprobó además el cambio de selección con puntero y teclado. Los 1492 pasos nuevos de estados se montaron repartidos entre marcas. La prueba de la biblioteca cubrió sus doce capítulos en cuatro marcas y cuatro anchos. Quedan para producto las pruebas físicas, de accesibilidad e integración.

La tabla identifica las 73 tareas del estado inicial. A las 12 de V4A se suman dos en estados alternativos, a las seis de V4B una y a las nueve de V4C otra.

| Grupo | Tareas móviles | Superficies a controlar en la maqueta |
| --- | ---: | --- |
| V2C | 4 | Pagina (Vista previa) · Publicada (Ver página) · Auditoria (Filtros) · Seguridad (Ingresos, Filtros) |
| V2D | 2 | Registro (Abierta, Con aprobación) · Recuperaciones (Filtros) |
| V2E | 11 | Inicio (Ver menú) · Asistente (Ver menú) · Plataforma (Ver menú) · Organizaciones (Ver menú) · Recuperaciones (Ver menú) · Horario (Ver tareas) · Manual (Ver tareas) · Desactivada (Ver tareas) · Aceptada (Ver tareas) · Historial (Ver tareas) · Incierta (Ver tareas) |
| V3A | 5 | Clientes (Clientes, Internos) · Internos (Clientes, Internos) · Chat (Respuesta, Nota interna) · Respuesta (Respuesta, Nota interna) · Nota (Respuesta, Nota interna) |
| V3F | 15 | Pedidos (Nuevo pedido, Míos, De todos) · Nuevo (Problema, Mejora) · Inicio (Revisar pedido) · Detalle (Avisos del pedido) · Avisos (Abrir pedido, Preferencias) · Preferencias (Cancelar, Guardar cambios) · Grabacion (Cámara, Galería) · Video (Problema, Mejora) · Limites (Descartar cambios, Guardar cambios) · Similares (Adjuntar, Adjuntar video) · Clasificacion (Adjuntar, Adjuntar video) · Falla (Cerrar, Reportar el problema) · Resolucion (Avisos del pedido) · WhatsApp (Grupo Delta, Bosque) · Agente (Probar, Guardar cambios) |
| V4A | 12 | Formularios (Carpeta) · Crear (Página siguiente) · Asignar (Nueva carpeta) · Mover (Editar, Nueva subcarpeta, Borrar) · Entrada (Filtros) · Catalogos (Armar con IA, Nuevo catálogo, Carpeta) · Manual (Carpetas, Ver opciones) · Origen (Agregar condición) · Campos (Agregar campo) · Importar (Ver errores) · Biblioteca (Categoría) · Datos (Agregar dato) |
| V4B | 6 | Editor (Vista oficial, Publicar) · Condiciones (Probar condición) · Calculo (+, −, ×, ÷, (, )) · Bloque (Probar carga) · Ubicacion (Usar mi ubicación) · Reglas (Armar desde texto) |
| V4C | 9 | Carga (Ver panel) · Opciones (Cambiar zona) · Archivos (Cámara, Galería, Elegir archivo) · Participante (Corregir cantidad, Pausar) · Cuenta (Revisar número) · Asistentes (Nuevo asistente, Perfil, Casos, Probar, Límites) · Casos (Agregar caso, Perfil, Casos, Probar, Límites) · Ensayo (Sin información, Pase a Soporte) · Conocimiento (Perfil, Casos, Probar, Límites) |
| V4D | 6 | Resultados (Exportar a Excel, Tablero, Filtros, Columnas) · Filtros (Quitar filtros) · Detalle (Vista completa) · Propias (WhatsApp) · Tablero (Mis ajustes, Filtrar) · Fotos (Ampliar) |
| V4E | 3 | Biblioteca (Categorías, Nueva plantilla) · Categorias (Nueva categoría, Cambiar orden, Editar Calidad) · Reglas (Agregar regla) |

### Qué debe comprobarse en producto

La matriz anterior es una revisión de diseño. Antes de implementar cada familia contrastar las trece preguntas del [lienzo](../lienzo/README.md) y ejecutar la [matriz de V1E](V1E-Sistema/pruebas.md) con sus datos. Al verificar, probar la aplicación en ambos idiomas, el foco al entrar y salir, lector, ampliación de texto, controles no nativos, zonas seguras y dispositivo físico. Incluir revocación entre consulta y confirmación, dos sesiones, reintento y retorno de proveedor con la misma operación. Los pasos del Estudio no prueban esas integraciones.

### Traslado a la aplicación

Seguir la navegación del acceso, las rutas de cada módulo y los diálogos de cada anfitrión. El Estudio usa muestras independientes. Los componentes de aplicación requieren pruebas sobre estado persistido.

| Área del front | Contraste de diseño | Qué llevar a la prueba funcional |
| --- | --- | --- |
| `areas/business` | V2A–C y E, V3A y B | La empresa activa limita la vista. Al volver se conservan filtros y selección solo si sigue autorizado el objeto. |
| `areas/platform` | V2A–G, MS y V3C–F | Los permisos del operador se verifican por acción. Al consultar otra organización se limpia la información anterior. |
| `layouts`, `auth`, `shared` | V1E, V2E–G y V3B | Foco, menú, navegación, error, cambio de acceso y avisos. Una página de error no revela la existencia de otro objeto. |
| `modules/assistant`, `modules/whatsapp` | V2F–G, V3A, D y F | Distinguir acción preparada, autorizada, iniciada, recibida y confirmada. Conservar la prioridad humana. |
| `modules/forms` | V4, con V3A y V3F | Separar publicación, carga, aprobación, biblioteca, archivo y reporte de problema. |
| `areas/personal`, `areas/public`, `areas/storefront` | V5, más Mensajes personales V3A | Separar marca de acceso, sitio público y cuenta. Revalidar la vuelta de una invitación o aviso. |
| Planes sin equivalencia de página | MS, el Centro de avisos, Soporte, conexiones e IA | La presencia de un tablero, módulo vecino o campana no demuestra la implementación. Verificar cada contrato y permiso antes de habilitar acciones. |

## Decisiones anteriores que se conservan

1. **Soporte 05, vínculo del episodio.** En M-V3F-Avisos se extendió el área de toque dentro del margen existente sin cambiar la composición. A 320 y 390 el centro y ambos extremos verticales del blanco de 44 px reciben el mismo evento. Comparar también con teclado en la aplicación.
2. **V2C, V2D y V2E · corregido en V3G.** Agregar dominio, Elegir, los dos regresos al inicio y las dos consultas de estado conservan 36 px visibles. El área efectiva incluye 44 px de alto desde el centro. Al implementar, repetir [la prueba de los seis casos](V1E-Sistema/pruebas.md#consolidación-v3g) con teclado virtual y desplazamiento. Verificar también los extremos de las listas de V2A y V2B.
3. **Suscribirme y reemplazo de tarjeta · corregido en V3G.** MS-Suscribir y M-MS-Suscribir ofrecen las mismas 20 situaciones. El paso 03 de V3G presenta la confirmación de O06. El 06 mantiene el contrato vigente y el cambio de O07 en espera. El regreso del proveedor no concede el alta. La prueba de F4 incluye ambos resultados y doble toque.
4. **Cabeceras de MS.** En Catálogo, Ficha, Pedidos, Suscripciones, Organización y Configuración el SVG de fondo supera su contenedor y queda recortado dentro de la cabecera. La página conserva el ancho del dispositivo. Mantener el recorte decorativo. No usar esta excepción para texto, foco o acciones.
5. **Accesibilidad de V1E.** En la vista angosta el menú lateral queda oculto. El selector móvil conserva los títulos al abrirse. Revisar el nombre accesible con el menú abierto. No computar los botones ocultos como opciones sin nombre ni usar este control de biblioteca como menú de producción.
6. **Seguimiento del Estudio.** El panel de seguimiento conserva el historial local de cada fuente y marca. Las notas de V3F identifican la aprobación y la procedencia. El cuadro Control de diseño permite comparar los límites de SO. Una revisión local, un paso visitado o una captura no aprueban una propuesta externa.

## Qué queda por diseñar

| Tanda | Tableros | Pares literales | Sin par por nombre | Revisión necesaria |
| --- | ---: | ---: | ---: | --- |
| V5 | 44 | 20 | 4 | [Inventario definitivo](inventario-v5.md). Landing y Landing-Movil son pareja funcional. Más y Campana personales se comparan con el menú y la campana de escritorio. V5A–D aprobadas. V5E aprobada y V5 cerrada. |
| V6 | 95 | 44 | 7 | [Inventario definitivo](inventario-v6.md). Dos parejas funcionales de chat, adaptaciones móviles de Legales y Difusiones y comparación de trece ejemplos de listas. V6A–D aprobadas. Mantener sujeto a K0 el alcance SQL. |

Para esta cuenta se busca el prefijo M- en la misma tanda. Un ID sin par literal puede ser una variante, una integración o un paso dentro de otra tarea. Las 92 parejas de [IA](IA-Empresas/README.md) siguen en evaluación aparte. No reemplazan V2G ni anticipan aprobación de V6.

Volver al [criterio de salida](V1E-Sistema/pruebas.md) antes de implementar. En 320 y 768 verificar redistribución con teclado, zoom y lector en el componente real. En 390 y 1440 conservar la decisión, la consecuencia y el regreso al origen en cada acceso. Las fuentes del Estudio no realizan pagos, no graban ni contactan proveedores.
