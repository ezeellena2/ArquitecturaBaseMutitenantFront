# V4E · Administración de Plataforma

**Presentación de listas · Decisión 327.** [Formularios e integraciones](../Formularios-Compactos/README.md) para V4E-Biblioteca, V4E-Categorias, V4E-Reglas. Usar la pareja compacta para identificación, acciones y consulta. Conservar aquí el resto de estados, permisos, edición y regreso.

**Aprobación visual del 18/12/2026.** Genérico, Nexobyte, Tower Travel y Del Sud. La copia aprobada conserva los 20 lienzos y 156 situaciones específicas por dispositivo. La selección de Estados agrega seis casos comunes por pareja. En la aplicación siguen pendientes la implementación de la modernización y las verificaciones de permisos, datos, idioma inglés, dispositivos físicos y concurrencia.

[Inventario y originales](../inventario-v4.md#v4e) · [Escritorio](../../recorridos/v4e-escritorio.json) · [Celular](../../recorridos/v4e-telefono.json) · [Biblioteca](../V1E-Sistema/guia.md)

## Recorrido por tarea

En el Estudio abrí V4E-Maximos o M-V4E-Maximos. Elegí Recorridos → V4E. Los pasos representan casos independientes. En la tabla, cada ID tiene una contraparte con el prefijo M-. Las muestras se presentan en español.

| Pasos | Tarea y pareja | Permiso o alcance | Decisión de diseño |
| --- | --- | --- | --- |
| 1–14 | E01 · Definir máximos de Formularios · [V4E-Maximos](V4E-Maximos.dc.html) | platform.settings.manage | Compará el máximo de Plataforma con el valor guardado por una organización de ejemplo. Bajá el máximo, revisá la versión ya publicada y comprobá qué ocurre al volver a subirlo. |
| 15–28 | E02 · Administrar biblioteca oficial · [V4E-Biblioteca](V4E-Biblioteca.dc.html) | platform.formtemplates.manage | Buscá por nombre, filtrá Ventas y compará una plantilla vigente con un borrador y una retirada. La cantidad de organizaciones no equivale al número de copias. |
| 29–48 | E03 · Crear y editar plantilla oficial · [V4E-Plantilla](V4E-Plantilla.dc.html) | platform.formtemplates.manage | Seguí la creación desde Biblioteca. En la edición existente revisá datos, preguntas, catálogos, vista de carga e historial. El borrador queda separado de la versión publicada. |
| 49–64 | E04 · Publicar plantilla · [V4E-Publicar](V4E-Publicar.dc.html) | platform.formtemplates.manage | Contrastá las versiones 2 y 3, el perfil de WhatsApp y las referencias antes de publicar. Verificá motivo e identidad. Las organizaciones conservan las copias que ya hicieron. |
| 65–77 | E05 · Retirar plantilla · [V4E-Retirar](V4E-Retirar.dc.html) | platform.formtemplates.manage | Revisá la plantilla y el uso antes de retirarla. Probá la decisión concurrente. No habrá nuevas copias mientras esté retirada y las existentes siguen disponibles. |
| 78–94 | E06 · Gestionar categorías · [V4E-Categorias](V4E-Categorias.dc.html) | platform.formtemplates.manage | Buscá una categoría y revisá los recuentos. Compará el bloqueo de Ventas con la eliminación de Calidad sin referencias. Reordená sin perder los cambios de otra sesión. |
| 95–109 | E07 · Preparar reglas de ejemplo · [V4E-Reglas](V4E-Reglas.dc.html) | platform.formtemplates.manage | Abrí los ejemplos de visita, aprobación, importe y rechazo. La copia conserva la referencia de la versión. Cada organización revisa roles, canal y destinatarios antes de guardar sus propias reglas. |
| 110–123 | E08 · Definir lectura de documentos · [V4E-Lectura](V4E-Lectura.dc.html) | platform.formtemplates.manage | Usá el comprobante ficticio. Contrastá una coincidencia, un campo vacío y una posible repetición. La plantilla no requiere archivos, claves ni catálogos privados de organizaciones. |
| 124–138 | E09 · Diseñar el PDF de la plantilla · [V4E-Pdf](V4E-Pdf.dc.html) | platform.formtemplates.manage | Pasá del editor a la hoja de ejemplo. Revisá las secciones, las firmas y la marca del documento en los cuatro paneles. Al copiar se inicia una revisión propia del PDF. |
| 139–156 | E10 · Revisar máximos de IA · [V4E-Asistente](V4E-Asistente.dc.html) | platform.assistant.configure para cambiar | Compará la configuración global, los modelos permitidos, las consultas simultáneas y los topes de WhatsApp. Distinguí el cupo por día, el presupuesto mensual y el tope de una carga conversacional previsto en 317. |

## Decisiones y contrastes

- **E01** · Comparar con la configuración de Organización. Si el máximo baja de 20 a 10 MB y la organización había guardado 15, el valor efectivo pasa a 10. Al restituir 20 vuelve a 15. Una versión publicada conserva el máximo sellado. Los números son ilustrativos.
- **E02–E06** · Biblioteca oficial. Gestión completa en teléfono y escritorio con permisos individuales de Plataforma. Para crear, guardar el borrador, publicar, retirar o cambiar categorías mostrar el alcance y pedir motivo e identidad. Cancelar la verificación conserva el trabajo de la misma sesión. Ante versión desactualizada volver a revisar. Si el resultado es incierto comprobar el estado antes de insistir.
- **E07–E09** · La edición en pantalla es local hasta guardar el paquete. A19 crea copias independientes. En B15 la organización revisa reglas y resuelve destinos. E08 prepara campos sin leer archivos privados. D12 gestiona un documento propio. El PDF y WhatsApp conservan su identidad independiente de la marca del panel.
- **E10** · Comparar con V2G, C09 y C19. Los límites de configuración, los datos de consumo y la operación del asistente requieren autorizaciones distintas. El límite de 317 figura como previsto.
- **Aplicación vigente** · La edición móvil completa y el motivo de alta y guardado del borrador requieren implementación. La simulación de identidad no autentica ni solicita credenciales. Probar aparte revocación durante la revisión, recuperación sin duplicar y dos operadores concurrentes.

[Revisión entre áreas](../revision-transversal.md) · [Inventario general](../modernizacion.md)
