# V4B · Edición, reglas y publicación

**Presentación de listas · Decisión 327.** [Formularios e integraciones](../Formularios-Compactos/README.md) para V4B-Reglas. Usar la pareja compacta para identificación, acciones y consulta. Conservar aquí el resto de estados, permisos, edición y regreso.

**Aprobación visual del 17/12/2026.** Genérico, Nexobyte, Tower Travel y Del Sud. La copia aprobada conserva los 42 lienzos y 218 situaciones específicas por dispositivo. La selección de Estados agrega seis casos comunes por pareja. En la aplicación siguen pendientes la implementación de la modernización y las verificaciones de permisos, datos, idioma inglés, dispositivos físicos y concurrencia.

[Inventario y originales](../inventario-v4.md#v4b) · [Escritorio](../../recorridos/v4b-escritorio.json) · [Celular](../../recorridos/v4b-telefono.json) · [Biblioteca](../V1E-Sistema/guia.md)

## Recorrido por tarea

En el Estudio abrí V4B-Editor o M-V4B-Editor. Elegí Recorridos → V4B. Los pasos representan casos independientes. En la tabla, cada ID tiene una contraparte con el prefijo M-. Las muestras se presentan en español.

| Pasos | Tarea y pareja | Permiso o alcance | Decisión de diseño |
| --- | --- | --- | --- |
| 1–14 | B01 · Diseñar el borrador y sus preguntas · [V4B-Editor](V4B-Editor.dc.html) | forms.manage | El borrador 5 convive con la versión 4. Abrí una pregunta y revisá el regreso a la lista. El prefijo está reservado. Publicar exige un permiso distinto. |
| 15–21 | B02 · Consultar la vista oficial · [V4B-Oficial](V4B-Oficial.dc.html) | forms.read | La vista de WhatsApp pertenece a la versión publicada. Probá el error, reintentá y volvé sin perder la edición local. No se publica ni se envía nada. |
| 22–29 | B03 · Copiar formulario · [V4B-Copiar](V4B-Copiar.dc.html) | forms.manage | Desde la fila o ficha, revisá la propuesta de nombre y prefijo libre. Se copia el diseño a un borrador de la misma organización, sin publicar ni trasladar respuestas. |
| 30–36 | B04 · Condicionar la visibilidad · [V4B-Condiciones](V4B-Condiciones.dc.html) | forms.manage | Cada condición toma una pregunta anterior. Todas deben cumplirse. Si se oculta la pregunta, se descarta su dato y deja de ser obligatoria. |
| 37–45 | B05 · Configurar cálculos · [V4B-Calculo](V4B-Calculo.dc.html) | forms.manage | Probá los decimales y los empates al par. La carga continúa con el cálculo sin respuesta si falta un valor, hay desborde o se divide por cero. |
| 46–54 | B06 · Editar bloques de líneas · [V4B-Bloque](V4B-Bloque.dc.html) | forms.manage | Un único bloque sin anidar. Recorré los ítems en orden y probá el máximo. Foto, Documento y selección múltiple se mantienen fuera del bloque. |
| 55–62 | B07 · Vincular listas dependientes · [V4B-Listas](V4B-Listas.dc.html) | forms.manage | Cambiá Zona y verificá que solo se limpie Proveedor. El motivo queda intacto. Si falta el dato requerido, la muestra no expone el catálogo completo. |
| 63–71 | B08 · Pedir ubicación · [V4B-Ubicacion](V4B-Ubicacion.dc.html) | forms.manage | La app pide permiso al tocar. En WhatsApp se solicita antes del Flow. La precisión acompaña al punto y no demuestra presencia. Esta maqueta no consulta la ubicación real. |
| 72–82 | B09 · Definir oferta del Asistente · [V4B-Oferta](V4B-Oferta.dc.html) | forms.manage para la oferta y formsuggestions.manage para las sugerencias posteriores | El texto de oferta se edita con el diseño. Las sugerencias posteriores tienen permiso, guardado e historial propios. Una recomendación no ejecuta otra carga. |
| 83–93 | B10 · Configurar lectura de documentos · [V4B-Lectura](V4B-Lectura.dc.html) | forms.manage y Asistente. Ejemplos sobre respuestas requieren además formrecords.read | Separá archivo de muestra, extracción y aplicación. Un campo dudoso exige revisión. El acceso al diseño no habilita ejemplos de respuestas. |
| 94–104 | B11 · Armar un borrador con IA · [V4B-Propuesta](V4B-Propuesta.dc.html) | forms.manage y Asistente. El canal no da permiso de diseño | Partí de un pedido en Inicio, inspeccioná preguntas y catálogos y confirmá la propuesta vigente. El resultado queda como borrador. |
| 105–113 | B12 · Solicitar diseño desde WhatsApp · [V4B-WhatsApp](V4B-WhatsApp.dc.html) | forms.manage y Asistente. El canal no da permiso de diseño | En celular seguí el diálogo externo. En escritorio revisá el mismo pedido en el contexto autorizado del editor o del Asistente. La identidad del canal no otorga permisos. |
| 114–125 | B13 · Administrar reglas · [V4B-Reglas](V4B-Reglas.dc.html) | formrules.manage | Guardar reglas afecta las nuevas respuestas sin republicar. Compará aprobación, aviso interno, WhatsApp y correo. Cada respuesta conserva la revisión que le correspondía. |
| 126–133 | B14 · Usar un bloque en reglas · [V4B-Item](V4B-Item.dc.html) | formrules.manage | Los criterios deben coincidir en el mismo ítem. Separá el alcance de la condición del contenido que se permite incluir en el aviso. |
| 134–141 | B15 · Adaptar reglas de una plantilla · [V4B-Plantilla](V4B-Plantilla.dc.html) | formrules.manage | Los ejemplos de Plataforma quedan como sugerencias hasta que una persona revisa roles, canal y autorización local. Verificá también la plantilla fuera de ventana. |
| 142–152 | B16 · Proponer reglas desde texto · [V4B-Texto](V4B-Texto.dc.html) | formrules.manage y Asistente | Una propuesta conserva versión y destino. Incorporarla al editor no la activa. Un cambio de audiencia o revisión exige volver a revisar antes de guardar. |
| 153–175 | B17 · Publicar y seguir el resultado · [V4B-Publicar](V4B-Publicar.dc.html) | forms.publish | Contrastá versión activa y propuesta. La activación requiere todas las cuentas. Ante una respuesta incierta se consulta el intento original sin repetir la publicación. |
| 176–184 | B18 · Elegir modalidad por versión · [V4B-Modalidad](V4B-Modalidad.dc.html) | forms.publish | La decisión 317 fija la modalidad por versión. Solo conversación evita restricciones exclusivas del Flow. Ambos requiere validar ambos perfiles y conservar una captura por intento. |
| 185–195 | B19 · Dar de baja un formulario · [V4B-Baja](V4B-Baja.dc.html) | forms.publish para baja o reactivación. forms.manage para eliminar | Antes de aceptar, revisá respuestas, aprobaciones, sugerencias y envíos pendientes. Se interrumpen nuevas cargas, los envíos abiertos se pueden responder hasta vencer. |
| 196–204 | B20 · Consultar diseño dado de baja · [V4B-Historico](V4B-Historico.dc.html) | forms.read | Se mantiene la última versión y la numeración. La ficha de consulta separa el diseño histórico de la reactivación y respeta el acceso a archivos y respuestas. |
| 205–218 | B21 · Reactivar o eliminar · [V4B-Reactivar](V4B-Reactivar.dc.html) | forms.publish para baja o reactivación. forms.manage para eliminar | Reactivar publica una versión nueva. La baja se levanta al activar. La eliminación lógica se ejemplifica con otro formulario sin respuestas ni envíos abiertos. El prefijo queda reservado. |

## Límites y cruces

- B01–B08 diferencian diseño editable y vista vigente. B03 conserva destino y permiso en celular. Los cambios de preguntas obligan a verificar dependencias, cálculos y listas antes de publicar.
- B09 separa la oferta del formulario y la gestión de sugerencias posteriores. B10–B12 preparan una propuesta revisable. En B12 el teléfono muestra el pedido externo y el escritorio muestra el borrador del editor autorizado. La conversación no publica.
- B13–B16 mantienen la revisión y activación de las reglas independiente de la versión del formulario. Revisar cada referencia importada.
- B17–B18 distinguen la publicación y la disponibilidad en cada modalidad de 317. Antes de ofrecer o cargar desde V4C verificar versión y destinatario.
- B19–B21 integran baja y reactivación en la ficha móvil. Mantener el historial y comprobar impedimentos antes de eliminar. Contrastar el acceso con V4A.
