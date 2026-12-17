# Atención conversacional · Guía de revisión

**Propuesta.** [Abrir los recorridos](README.md) en el Estudio. Las parejas de [V3A](../V3A-WhatsApp/README.md) y [V2G](../V2G-Asistente/README.md) siguen aprobadas. Estos ejemplos se revisan aparte. No conectan cuentas ni proveedores. Todo texto ingresado se pierde al reiniciar.

## Tres recorridos

1. **Cliente.** En Conversar, elegí un mensaje de ejemplo. Podés escribir también. La respuesta al texto libre es fija. Las opciones prueban caminos del diseño y no son un menú obligatorio para el cliente. Probá pedir ayuda directamente y desde una verificación fallida. Compará con el resultado verificado y repreguntá. El pase muestra cómo cambia la persona responsable dentro del hilo. La vista representa el diálogo, sin reproducir la aplicación de WhatsApp.
2. **Equipo.** Filtrá por Ventas, limpiá el filtro y abrí Gestiones. Revisá el motivo, tomá el chat y elegí trabajar con o sin ayuda de IA. Adoptá el borrador, editalo y simulá el envío. Pasá el chat a un equipo o a una persona. Reiniciá en Atención manual y probá la devolución. En Estados compará dos tomas simultáneas, otra entrada, permiso retirado y ventana cerrada.
3. **Configuración.** Editá el perfil y elegí qué gestión ensayar. Al cambiarla tenés que confirmar una lectura compatible. Elegí el destino de contingencia. Probá saludo, dato privado y derivación. Ver en Inicio abre sesiones de ejemplo aisladas. Alterná Persona, Empresa e Internos. Revisá en Estados vínculo, privacidad y alcance ambiguo. El ejemplo del portal personal requiere habilitación y un vínculo autorizado con esa organización.

Cada recorrido inicia una sesión ficticia. El cliente nunca ve el resumen de atención. El operador nunca pasa a ser el cliente. La vista de configuración usa ejemplos sintéticos, sin entrar en la cuenta de nadie. Las tres vistas no comparten estado. Se simulan verificación, cola y entregas. En el producto, el turno, la confirmación de identidad y la transferencia requieren confirmación del servidor.

## Correspondencia con el producto

Los sufijos llevan `IA-` o `M-IA-`. Cada referencia incluye su pareja móvil. Los capítulos corresponden a [V1E](../V1E-Sistema/guia.md). El acceso a Clientes requiere `whatsapp.customers`, el de Internos `whatsapp.internal` y la configuración de WhatsApp `whatsapp.manage`. La habilitación de Inicio se controla por separado.

| Vista | Acceso y fuente | Pareja y capítulo | Pieza del front | Qué se verifica |
|---|---|---|---|---|
| AtSaludo | Cliente · diálogo público | V3A-Mensaje · 09 | MessageThread | Texto libre, horario confirmado y audio sin transcripción |
| AtIdentidad | Cliente · portal | V2G-Consentimiento · 06 | DetailGrid | Confirmar, vencer o pedir ayuda sin revelar datos |
| AtConsulta | Persona · lectura propia | V2G-Respuesta · 04 | AssistantWorkspace | Fuente, segunda pregunta y revocación |
| AtMotivo | Cliente · motivos habilitados | V3A-Opcion · 08 | Picker | Corregir el motivo y confirmar la derivación |
| AtEspera | Cliente · estado del pase | V3A-Mensaje · 07 | MessageThread | Espera, horario y presentación de otro asesor |
| AtCola | Clientes · bandeja | V3A-Clientes · 03 | ChatsWorkspace | Filtrar, recuperar vacío, volver y respetar permisos |
| AtResumen | Clientes · historial autorizado | V3A-Chat · 04 | ConversationView | Distinguir resumen, estado de verificación y toma concurrente |
| AtAtender | Clientes · chat tomado | V3A-Chat · 09 | ChatComposer | Solo envía la persona. Conservar atención con y sin ayuda |
| AtAyuda | Responsable · sugerencia privada | V3A-Respuesta · 05 | ChatComposer | Revisar fuente, editar y descartar tras otra entrada |
| AtPasar | Clientes · destinos vigentes | V3A-Pasar · 10 | TransferMenu | Persona asignada o equipo sin tomar. Recuperar destino inválido |
| AtVolver | Clientes y administración · modo | V3A-Retomar · 06 | ConversationAttention | Confirmar, conservar equipo y bloquear devolución indebida |
| AtPerfil | Administración · configuración | V3A-Asistente · 05 | AgentProfileFields | Personalidad y canales separados |
| AtProceso | Administración · concesiones | V3A-Asistente · 08 | AgentCaseFields | Pasos, lectura permitida y equipo alternativo |
| AtEnsayo | Administración · datos ficticios | V2G-Consulta · 11 | AgentTestPanel | Probar sin consumir ni publicar. Comparar fallas |
| AtWeb | Simulación de cada acceso · ejemplos | V2G-Inicio · 10 | AssistantWorkspace | Identidad, visibilidad, repregunta, aclaración y confirmación |

En el Estudio se revisan redistribución, lectura, foco y acciones de ejemplo. En producto quedan pendientes dispositivos y lector de pantalla, traducción, costos, latencia, políticas efectivas, carreras entre réplicas y entrega real. Seguir la [matriz de pruebas](../V1E-Sistema/pruebas.md).
