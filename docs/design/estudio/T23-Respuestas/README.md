# Traspaso 23 · propuestas visuales

**Alcance del 28/12/2026.** Los 24 tableros son propuestas pendientes de confirmación, 12 parejas de escritorio y teléfono para Genérico, Nexobyte, Tower Travel y Del Sud. Solo avanzan los errores KAN-875 a 878 en las pantallas vigentes. Usar Atención para contrastar 876 y 877 y Código para 878, sin incorporar cambios visuales.

El 29/12 se comprueban KAN-885, 879, 886 y 888 a 892. KAN-880 a 884 y 887 esperan elección individual. P3 conserva su propio turno. La presencia de una propuesta en el lienzo no habilita su implementación.

En el Estudio, abrir el ID y usar Estados. Cada enlace parte de Genérico. Cambiar la marca sin cambiar de estado.

| Pareja | Acceso y ticket | Base y capítulo V1E | Cambio propuesto |
|---|---|---|---|
| [Respuestas](http://127.0.0.1:4179/?marca=generico&tablero=T23-Respuestas) · [M](http://127.0.0.1:4179/?marca=generico&tablero=M-T23-Respuestas) | 881 · Organización con formrecords.read o lectura propia | LC4 y V4D Resultados · 03 | RecordFacetControl y Picker. Abrir Estado, tildar dos, volver y retirar una opción |
| [Documentos recibidos](http://127.0.0.1:4179/?marca=generico&tablero=T23-Documentos) · [M](http://127.0.0.1:4179/?marca=generico&tablero=M-T23-Documentos) | 881 · Organización con formrecords.read | LC4-V4D-Documentos · 03 | DocumentsPage y Picker. Formulario múltiple, chip por valor y reintento conservando la selección |
| [Formularios](http://127.0.0.1:4179/?marca=generico&tablero=T23-Formulario) · [M](http://127.0.0.1:4179/?marca=generico&tablero=M-T23-Formulario) | 882 · Organización con forms.manage | V4A Formularios y Carpetas · 05 | EmojiField. Edición de un formulario sin cambiar su publicación |
| [Catálogos](http://127.0.0.1:4179/?marca=generico&tablero=T23-Catalogo) · [M](http://127.0.0.1:4179/?marca=generico&tablero=M-T23-Catalogo) | 882 · Organización con formcatalogs.manage | LC4-V4A-Catalogos y Carpetas · 05 | EmojiField. Seleccionar, quitar, mostrar las dos elecciones ante conflicto |
| [Gastos de viaje](http://127.0.0.1:4179/?marca=generico&tablero=T23-Canal) · [M](http://127.0.0.1:4179/?marca=generico&tablero=M-T23-Canal) | 882 · Contacto elegible | T22R-Participante · 09 | Tarjeta de oferta simulada. Mantener nombre si no entra el emoji |
| [Chats](http://127.0.0.1:4179/?marca=generico&tablero=T23-Atencion) · [M](http://127.0.0.1:4179/?marca=generico&tablero=M-T23-Atencion) | 876, 877, 880 · Operador autorizado, bandeja de empresa | T22R-Carga y V3A · 09 | MessageThread. Archivo sin formulario, lista vigente y ventana cerrada sin envío. La señal de escritura pertenece al canal |
| [Chats](http://127.0.0.1:4179/?marca=generico&tablero=T23-Aclaracion) · [M](http://127.0.0.1:4179/?marca=generico&tablero=M-T23-Aclaracion) | Motor y P3 · Operador autorizado | V3A y T22R-Carga · 09 | MessageThread. Responder con información disponible, reconocer faltantes y ofrecer el menú. Pase solo a pedido o por configuración |
| [Chats](http://127.0.0.1:4179/?marca=generico&tablero=T23-Servicio) · [M](http://127.0.0.1:4179/?marca=generico&tablero=M-T23-Servicio) | 883 · Titular del acceso, ejemplo de organización | V3A y V1E · 11 | errorMessage. Mensaje seguro y salida distinta ante envío incierto |
| [Asistente](http://127.0.0.1:4179/?marca=generico&tablero=T23-Asistente) · [M](http://127.0.0.1:4179/?marca=generico&tablero=M-T23-Asistente) | 884 · Cuenta activa con acceso al Asistente | V6D y V1E · 06 | AssistantWorkspace. Hay texto o adjunto al elegir otro hilo |
| [Chats](http://127.0.0.1:4179/?marca=generico&tablero=T23-Borrador) · [M](http://127.0.0.1:4179/?marca=generico&tablero=M-T23-Borrador) | 884 · Operador de WhatsApp | V3A y V1E · 06 | ChatComposer. Una nota o un texto pendiente impide cambiar sin elegir |
| [Ingresá el código](http://127.0.0.1:4179/?marca=generico&tablero=T23-Codigo) · [M](http://127.0.0.1:4179/?marca=generico&tablero=M-T23-Codigo) | 878 · Acceso público por código | V5A · 05 | OtpInput. Un dígito se corrige sin desplazar los demás |
| [Roles](http://127.0.0.1:4179/?marca=generico&tablero=T23-Roles) · [M](http://127.0.0.1:4179/?marca=generico&tablero=M-T23-Roles) | 887 · Organización con lectura o gestión de roles | V2A y Usuarios-Compacta · 02 | RowActions. Ver o editar como vínculo, detalle como panel |

## Alcance y pruebas pendientes

- KAN-876 usa la lista actual «Ver opciones» con las opciones vigentes. Un adjunto sin formulario no origina un pase automático. En Atención, la ventana vencida es un estado interno. En Canal el contacto no recibe ningún mensaje por el vencimiento. «Escribiendo…» es transitorio y sigue en espera (KAN-880).
- Aclaración ilustra la entrega posterior a E1b. «Ver menú», los íconos, la salida por falla de IA y el tope son propuestas visuales por confirmar. No mostrar información de cuota al cliente. Mantener disponible «Hablar con una persona». Una elección de pase o una regla explícita de la organización puede activar la atención humana.
- En Código verificar el contraste del logo de Nexobyte en el ingreso real. Los enlaces de Roles ilustran la apariencia. Si se elige KAN-887, probar las rutas reales por rol y revalidar permisos al abrir.

Datos de ejemplo, en español. Navegación y densidad de Tinta compacta, marco de la decisión 328, controles de 144 y 262. Se mantienen los nombres y el permiso de las fichas reales. Origen de datos al implementar en las specs de [atención](../../../../../ArquitecturaBaseMutitenant/docs/plans/traspasos/23/spec.md), [filtros](../../../../../ArquitecturaBaseMutitenant/docs/plans/formularios/filtros-multiples/spec.md) y [emoji](../../../../../ArquitecturaBaseMutitenant/docs/plans/formularios/emoji/spec.md).

- En el selector, revisar tildes y la lista a pantalla completa. El estado «Aplicados» representa el retorno. La búsqueda, la actualización de filas, la limpieza y el guardado se ilustran con estados separados.
- El contacto ve una simulación del contenido de la oferta. La aplicación no controla la interfaz de Meta. No se contacta a un proveedor.
- Para borradores, comparar pendiente con descartado. Seguir escribiendo conserva el texto. La caducidad de los permisos manda sobre el diálogo.
- Los arreglos de foco, espacio táctil, recuento y consultas no agregan una pantalla. Se contrastan contra los controles existentes. Para 875 se mantiene la bandeja ya aprobada sin acción para quien no pueda decidir.
- La matriz funcional completa de V1E, el inglés, dispositivos reales, tecnología asistiva, permisos efectivos, navegación productiva, concurrencia y efectos de red quedan pendientes. Las maquetas no simulan persistencia ni ejecución de reglas de negocio.
