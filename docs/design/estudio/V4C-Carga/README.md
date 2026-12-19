# V4C · Carga, conversaciones y atención

**Presentación de listas · Decisión 327.** [Formularios e integraciones](../Formularios-Compactos/README.md) para V4C-Opciones, V4C-Archivos, V4C-Asistentes, V4C-Casos, V4C-Preguntas. Usar la pareja compacta para identificación, acciones y consulta. Conservar aquí el resto de estados, permisos, edición y regreso.

**Aprobación visual del 17/12/2026.** Genérico, Nexobyte, Tower Travel y Del Sud. La copia aprobada conserva los 48 lienzos y 257 situaciones específicas por dispositivo. La selección de Estados agrega seis casos comunes por pareja. En la aplicación siguen pendientes la implementación de la modernización y las verificaciones de permisos, datos, idioma inglés, dispositivos físicos y concurrencia.

[Inventario y originales](../inventario-v4.md#v4c) · [Escritorio](../../recorridos/v4c-escritorio.json) · [Celular](../../recorridos/v4c-telefono.json) · [Biblioteca](../V1E-Sistema/guia.md)

## Recorrido por tarea

En el Estudio abrí V4C-Carga o M-V4C-Carga. Elegí Recorridos → V4C. Los pasos representan casos independientes. En la tabla, cada ID tiene una contraparte con el prefijo M-. Las muestras se presentan en español.

| Pasos | Tarea y pareja | Permiso o alcance | Decisión de diseño |
| --- | --- | --- | --- |
| 1–12 | C01 · Cargar desde la aplicación · [V4C-Carga](V4C-Carga.dc.html) | formrecords.create y autoría para lo propio | Completá los datos, abrí el panel y probá otra versión. Solo se mantienen los valores compatibles. La ubicación se pide a voluntad. |
| 13–20 | C02 · Elegir opciones durante la carga · [V4C-Opciones](V4C-Opciones.dc.html) | formrecords.create y autoría para lo propio | Buscá por nombre en la zona elegida. Cambiá la zona y revisá qué pasa si el proveedor desaparece antes del envío. |
| 21–31 | C03 · Adjuntar fotos y documentos · [V4C-Archivos](V4C-Archivos.dc.html) | formrecords.create y autoría para lo propio | Compará el máximo de la versión y lo adjuntado por pregunta. Ante una interrupción retomá el mismo archivo. |
| 32–41 | C04 · Confirmar la entrega · [V4C-Entrega](V4C-Entrega.dc.html) | formrecords.create y autoría para lo propio | Contrastá el número asignado con una entrega sin confirmar. Consultá el resultado antes de repetir. Revisá el alcance propio. |
| 42–51 | C05 · Ofrecer formulario en Internos · [V4C-Internos](V4C-Internos.dc.html) | whatsapp.internal para el hilo. Revalidar el recurso de Formularios | Revisá el vínculo del miembro, su permiso de carga, la modalidad y la ventana. La oferta no otorga acceso. |
| 52–60 | C06 · Ofrecer formulario a un cliente · [V4C-Clientes](V4C-Clientes.dc.html) | whatsapp.customers para el hilo. Revalidar destinatario y recurso | Contrastá una cuenta vinculada y un contacto externo autorizado. Los requisitos del miembro interno no se trasladan al cliente. |
| 61–78 | C07 · Responder desde Mensajes o WhatsApp · [V4C-Participante](V4C-Participante.dc.html) | Identidad vinculada o participante autorizado. Sin permisos administrativos | Recorré la corrección de cuatro a seis bolsas. El resumen anterior vence. Una confirmación pendiente bloquea otro intento y el descarte. |
| 79–90 | C08 · Seguir una carga en el chat · [V4C-Seguimiento](V4C-Seguimiento.dc.html) | whatsapp.internal o whatsapp.customers según bandeja. Verificar participación y operación | Tomá el hilo antes de descartar. Exigí pausa y revisión actual. La lectura de respuestas se verifica aparte. |
| 91–98 | C09 · Limitar mensajes de una carga · [V4C-TopeCarga](V4C-TopeCarga.dc.html) | whatsapp.manage y disponibilidad de Asistente | Separá mensajes por carga, ofrecimientos por chat y consumo del mes. Elegí el equipo que recibe la derivación. |
| 99–106 | C10 · Consultar una respuesta personal · [V4C-Mensajes](V4C-Mensajes.dc.html) | Acceso personal y módulo. Conversación propia | Abrí el comprobante de retiro desde el acceso personal. Verificá el número antes de continuar por el canal. |
| 107–114 | C11 · Administrar la vinculación · [V4C-Cuenta](V4C-Cuenta.dc.html) | Titular de la cuenta, con vínculo de canal verificado | Distinguí el vínculo de cada organización de la vigencia de sus avisos. Revocar uno conserva el resto. |
| 115–124 | C12 · Revisar datos prellenados · [V4C-Prellenado](V4C-Prellenado.dc.html) | Identidad del participante y formulario vigente. Sin navegación interna | En celular revisá lo leído en el canal externo. En escritorio contrastá el estado desde Internos con lectura autorizada. Los cambios del participante son privados hasta la entrega. |
| 125–134 | C13 · Atender con el Asistente · [V4C-Atencion](V4C-Atencion.dc.html) | whatsapp.internal para el hilo. Revalidar el recurso de Formularios | Tomá la conversación durante un turno. La respuesta queda en borrador. Volver al asistente requiere gestionar y atender la bandeja. |
| 135–143 | C14 · Revisar una sugerencia antes de enviar · [V4C-Sugerencia](V4C-Sugerencia.dc.html) | whatsapp.internal para el hilo. Revalidar el recurso de Formularios | En el hilo de Internos seleccioná los campos a compartir y revisá el mensaje. Un destino cambiado detiene la salida. |
| 144–152 | C15 · Escuchar y transcribir · [V4C-Audio](V4C-Audio.dc.html) | whatsapp.internal para el hilo. Revalidar el recurso de Formularios | Revisá los controles de audio y revisá la transcripción en el hilo. No se envía ni se reutiliza como mensaje automáticamente. |
| 153–163 | C16 · Administrar asistentes · [V4C-Asistentes](V4C-Asistentes.dc.html) | whatsapp.manage y disponibilidad de Asistente | Revisá perfil y equipos antes de desactivar un secundario. Sus equipos vuelven al principal y se descarta el turno en curso. |
| 164–178 | C17 · Configurar casos de atención · [V4C-Casos](V4C-Casos.dc.html) | whatsapp.manage y disponibilidad de Asistente | Compará la prioridad y la salida por bandeja. Derivar no crea ni comparte un pedido de Soporte automáticamente. |
| 179–190 | C18 · Probar una conversación · [V4C-Ensayo](V4C-Ensayo.dc.html) | whatsapp.manage y disponibilidad de Asistente | Simulá coincidencia y excepción. Revisá origen y motivo. El ensayo no entrega mensajes, registra preguntas ni crea pedidos. |
| 191–202 | C19 · Gestionar límites y conocimiento · [V4C-Conocimiento](V4C-Conocimiento.dc.html) | whatsapp.manage y disponibilidad de Asistente | Revisá la fuente antes de confirmar. Separá los límites del agente de los máximos de Plataforma y la cuota general. |
| 203–213 | C20 · Elegir modo de atención · [V4C-Modo](V4C-Modo.dc.html) | whatsapp.manage y disponibilidad de Asistente | Elegí el modo inicial por bandeja. Probá la regla de retorno con un hilo fijado. Una toma humana invalida el turno pendiente. |
| 214–224 | C21 · Revisar preguntas sin respuesta · [V4C-Preguntas](V4C-Preguntas.dc.html) | whatsapp.manage y disponibilidad de Asistente | Filtrá temas agregados y volvé desde el detalle sin exponer el mensaje ni la persona. Revisar un tema no edita el conocimiento. |
| 225–235 | C22 · Reconocer quién responde · [V4C-Autor](V4C-Autor.dc.html) | whatsapp.customers para el hilo. Revalidar destinatario y recurso | Diferenciá menú, caso, asistente y persona. Al cambiar de equipo el siguiente turno usa el destino y conserva el historial. |
| 236–245 | C23 · Asignar asistente al equipo · [V4C-Equipo](V4C-Equipo.dc.html) | whatsapp.manage y disponibilidad de Asistente | Compará el secundario con el principal y revisá la vigencia al guardar. El aviso de espera no asigna el chat. |
| 246–257 | C24 · Recibir un documento en Internos · [V4C-Documento](V4C-Documento.dc.html) | whatsapp.internal para el hilo. Revalidar el recurso de Formularios | Verificá permisos al pasar de Internos a Documentos. Diferenciá archivo, propuesta y respuesta confirmada. No vuelvas a cargar un duplicado. |

## Alcance y cruces

- C01–C04 usan la versión publicada. Mantener valores compatibles ante cambios y recuperar una entrega incierta antes de repetir. Mis respuestas limita recuento, archivo y comprobante por autoría.
- C05–C09 separan Internos, Clientes y la identidad participante. Contrastar B18 y la decisión 317. Una corrección invalida el resumen. La consulta del estado no habilita lectura de los valores. El descarte requiere control, pausa y confirmación sin recibo incierto.
- C10–C12 separan cuenta, vigencia de avisos y participación en el chat. C12 en celular es el formulario externo. En escritorio se comprueba el contexto de envío con un acceso autorizado. No duplicar el portal dentro del canal.
- C13–C15 y C22–C24 mantienen la prioridad de la intervención humana. Verificar la bandeja al pasar de equipo y la lectura antes de abrir el origen. C14 y C15 se integran al hilo en teléfono. Tomar una conversación no autoriza a gestionar el asistente.
- C16–C21 mantienen el alcance por bandeja y equipo. C17–C19 se integran a la ficha móvil. Probar usa lo guardado y consume cupo en la aplicación. C20 conserva Manual y Automática, con sugerencias bajo control humano. C21 conserva temas agregados.
- Contrastar V3A-Internos y V3A-Clientes, V3D-Seguimiento, V3F-WhatsApp y V3F-Avisos. Al llegar desde un aviso revalidar la cuenta y el destino. Pasar al equipo de Soporte no genera por sí solo un pedido.
