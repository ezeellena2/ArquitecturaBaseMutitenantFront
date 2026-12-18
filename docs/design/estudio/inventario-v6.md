# V6 · Inventario definitivo por tarea y acceso

**18/12/2026 · Alcance de diseño.** V5 cerrada con H01–H09 incorporados. V6 cerrada. A–D aprobadas e incorporadas. El acumulado llega a 491 parejas visuales, incluida A21. [Revisión integral V1–V6](revision-integral.md). [Dictamen y 30 circuitos transversales](revision-v6.md). Ninguna de estas clasificaciones autoriza implementar, conectar proveedores, acreditar un permiso ni habilitar una herramienta.

[Inventario de partida](modernizacion.md) · [Cierre de V5](revision-v5.md) · [Sistema visual](V1E-Sistema/guia.md) · [Cambios de T22R](T22R-Modalidad/README.md)

## Cómo contar

El corte de partida asigna 95 archivos a V6. Se conserva cada identificador una sola vez. Hay 44 parejas por nombre, dos parejas de chat por tarea, dos vistas de escritorio sin teléfono y una lámina móvil transversal. En total se revisan 48 tareas y una comparación. Son referencias para adaptar o contrastar con vistas anteriores. No se suman automáticamente al acumulado aprobado. Cada variante de estado es una opción del selector de una fuente. Los estados de una misma tarea se unifican por intención en la propuesta.

| Tanda | Archivos | Escritorio | Celular | Estados de origen | Tareas | Criterio |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| [V6A](#v6a) | 39 | 20 | 19 | 201 | 20 | Segunda parte de la base y contraste A21 |
| [V6B](#v6b) | 24 | 12 | 12 | 265 | 12 | Conexiones externas y lectura condicionada por K0 |
| [V6C](#v6c) | 28 | 14 | 14 | 198 | 14 | MCP propio, cliente externo y vigencias |
| [V6D](#v6d) | 4 | 2 | 2 | 68 | 2 | Proveedores y oferta de modelos |
| **Total** | 95 | 48 | 47 | 732 | **48** | **Una comparación adicional** |

El conteo de origen distingue opciones de los selectores de trabajo. Las 665 de `estado` se completan con 14 de `modo` en Roles, 4 de `campana`, 28 de `cuenta` y 21 de `bx` y `mcp` en Organización. Se excluyen los controles auxiliares de idioma, pestaña, página, dominio y dueños. Se suman opciones, sin multiplicar combinaciones ni equiparar el total a pasos del recorrido.

## V6A

**[Aprobada e incorporada al Estudio el 18/12/2026](V6A-Base/README.md).** [Escritorio](../recorridos/v6a-escritorio.json) · [Celular](../recorridos/v6a-telefono.json).

El Estudio presenta 20 parejas de tarea y una pareja de comparación. Hay 147 situaciones en cada tamaño, incluidas las 13 de A21. El contador incluye situaciones de control nuevas. Las referencias de pantalla de esta tabla corresponden al diseño anterior. Se conservan las fichas y los contratos vigentes.

| ID | Objetivo y acceso | Origen de escritorio | Origen móvil | Referencia aprobada y capítulo V1E | Situaciones | Control |
| --- | --- | --- | --- | --- | ---: | --- |
| A01 | Permisos del rol · Organización · roles | [Rol-Base2](../lienzo/Rol-Base2.dc.html) | [M-Rol-Base2](../lienzo/M-Rol-Base2.dc.html) | [V2A-Rol](V2A-Accesos/V2A-Rol.dc.html) · 10 · [RoleEditorPage](../../../src/areas/business/roles/pages/RoleEditorPage.tsx) | 1–12 | Elegí alcance antes de permisos. Compará una inclusión doble con un permiso que no podés otorgar. |
| A02 | Usuarios · Organización · invitaciones | [Usuarios-Base2](../lienzo/Usuarios-Base2.dc.html) | [M-Usuarios-Base2](../lienzo/M-Usuarios-Base2.dc.html) | [V2A-Usuarios](V2A-Accesos/V2A-Usuarios.dc.html) · 03 · [UsersPage](../../../src/areas/business/users/pages/UsersPage.tsx) | 13–18 | Revisá si salió la invitación antes de reenviar. El estado de entrega no acredita la incorporación. |
| A03 | Ficha del usuario · Organización · usuarios | [Usuario-Base2](../lienzo/Usuario-Base2.dc.html) | [M-Usuario-Base2](../lienzo/M-Usuario-Base2.dc.html) | [V2A-Usuario](V2A-Accesos/V2A-Usuario.dc.html) · 04 · [UserDetailPage](../../../src/areas/business/users/pages/UserDetailPage.tsx) | 19–26 | Separá pendiente, enviada, incierta y fallida. Revisá el canal antes de volver a invitar. |
| A04 | Miembros de empresa · Empresa · administración de miembros | [Empresa-Base2](../lienzo/Empresa-Base2.dc.html) | [M-Empresa-Base2](../lienzo/M-Empresa-Base2.dc.html) | [V2B-Miembros](V2B-Empresas/V2B-Miembros.dc.html) · 10 · [CompanyMembersTab](../../../src/areas/business/companies/tabs/CompanyMembersTab.tsx) | 27–32 | Los roles de Delta S.A. no confieren permisos en otra empresa. |
| A05 | Cuentas y operadores · Plataforma · invitaciones | [Cuentas-Base2](../lienzo/Cuentas-Base2.dc.html) | [M-Cuentas-Base2](../lienzo/M-Cuentas-Base2.dc.html) | [V2A-Cuentas](V2A-Accesos/V2A-Cuentas.dc.html) · 10 · [AccountsPage](../../../src/areas/platform/accounts/pages/AccountsPage.tsx) | 33–39 | Invitá a un operador exclusivo con permisos individuales. Conservá el límite de quien invita. |
| A06 | Permisos del operador · Plataforma · administración de cuentas | [Cuenta-Plat-Base2](../lienzo/Cuenta-Plat-Base2.dc.html) | [M-Cuenta-Plat-Base2](../lienzo/M-Cuenta-Plat-Base2.dc.html) | [V2A-Permisos](V2A-Accesos/V2A-Permisos.dc.html) · 10 · [AccountPermissionsTab](../../../src/areas/platform/accounts/tabs/AccountPermissionsTab.tsx) | 40–49 | Contrastá lo incluido con lo no otorgable y la entrega de la invitación. No asignes roles. |
| A07 | Auditoría de seguridad · Plataforma · consulta autorizada | [Auditoria-Plat-Base2](../lienzo/Auditoria-Plat-Base2.dc.html) | [M-Auditoria-Plat-Base2](../lienzo/M-Auditoria-Plat-Base2.dc.html) | [V2C-Seguridad](V2C-Configuracion/V2C-Seguridad.dc.html) · 03 · [SecurityAuditPage](../../../src/areas/platform/audit/pages/SecurityAuditPage.tsx) | 50–52 | El plazo de los ingresos exceptúa el último de cada cuenta. No muestres IP en los ingresos. |
| A08 | Chats de clientes · Organización · atención de WhatsApp | [WA-Chats-Base2](../lienzo/WA-Chats-Base2.dc.html) | [M-WA-Conversacion-Base2](../lienzo/M-WA-Conversacion-Base2.dc.html) | [V3A-Chat](V3A-WhatsApp/V3A-Chat.dc.html) · 09 · [ChatsWorkspace](../../../src/modules/whatsapp/chats/components/ChatsWorkspace.tsx) | 53–63 | Revisá la entrega incierta antes de registrar la revisión. No dupliques el envío. |
| A09 | Consultas de Plataforma · Plataforma · atención de consultas | [Plat-WA-Chats-Base2](../lienzo/Plat-WA-Chats-Base2.dc.html) | [M-Plat-WA-Conversacion-Base2](../lienzo/M-Plat-WA-Conversacion-Base2.dc.html) | [V2F-Entrega](V2F-WhatsApp/V2F-Entrega.dc.html) · 09 · [ChatsWorkspace](../../../src/modules/whatsapp/chats/components/ChatsWorkspace.tsx) | 64–74 | Conservá el número de Plataforma y el contexto de la consulta. No abras chats privados de la organización. |
| A10 | Resultados de difusión · Organización · difusión autorizada | [WA-Difusion-Resultados-Base2](../lienzo/WA-Difusion-Resultados-Base2.dc.html) | [M-WA-Difusion-Resultados-Base2](../lienzo/M-WA-Difusion-Resultados-Base2.dc.html) | [V3A-Resultados](V3A-WhatsApp/V3A-Resultados.dc.html) · 07 · [BroadcastPage](../../../src/modules/whatsapp/broadcasts/pages/BroadcastPage.tsx) | 75–77 | Contrastá 124 destinatarios con las seis filas de ejemplo. Un envío incierto no se convierte en entregado. |
| A11 | Configuración de Plataforma · Plataforma · configuración | [Config-Plat-Base2](../lienzo/Config-Plat-Base2.dc.html) | [M-Config-Plat-Base2](../lienzo/M-Config-Plat-Base2.dc.html) | [V2D-Retencion](V2D-Plataforma/V2D-Retencion.dc.html) · 05 · [PlatformSettingsPage](../../../src/areas/platform/settings/pages/PlatformSettingsPage.tsx) | 78–89 | Compará nombre, retención, país y costo. Revisá cambios ajenos antes de guardar. |
| A12 | Configuración de WhatsApp · Organización · configuración | [WA-Config-Base2](../lienzo/WA-Config-Base2.dc.html) | [M-WA-Config-Base2](../lienzo/M-WA-Config-Base2.dc.html) | [V3A-Conservacion](V3A-WhatsApp/V3A-Conservacion.dc.html) · 05 · [WhatsAppSettingsPage](../../../src/modules/whatsapp/settings/pages/WhatsAppSettingsPage.tsx) | 90–99 | Comprobá rango y máximo de Plataforma. No cambies el plazo de un formulario ya enviado. |
| A13 | Asistente de la organización · Organización · conversación propia | [Asistente-Org-Base2](../lienzo/Asistente-Org-Base2.dc.html) | [M-Asistente-Org-Base2](../lienzo/M-Asistente-Org-Base2.dc.html) | [V2G-Inicio](V2G-Asistente/V2G-Inicio.dc.html) · 09 · [ConversationList](../../../src/modules/assistant/components/ConversationList.tsx) | 100–102 | El cupo corresponde a esta organización. Cambiar de acceso no transfiere el contexto. |
| A14 | Asistente personal · Persona · conversación propia | [Asistente-Personal-Base2](../lienzo/Asistente-Personal-Base2.dc.html) | [M-Asistente-Personal-Base2](../lienzo/M-Asistente-Personal-Base2.dc.html) | [V5C-C07](V5C-Personal/V5C-C07.dc.html) · 09 · [AssistantPhonePage](../../../src/modules/assistant/pages/AssistantPhonePage.tsx) | 103–105 | Diferenciá la renovación del cupo diario del tope mensual del servicio. |
| A15 | Asistente de Plataforma · Plataforma · operador autorizado | [Asistente-Plat-Base2](../lienzo/Asistente-Plat-Base2.dc.html) | [M-Asistente-Plat-Base2](../lienzo/M-Asistente-Plat-Base2.dc.html) | [V2G-Operador](V2G-Asistente/V2G-Operador.dc.html) · 09 · [ConversationList](../../../src/modules/assistant/components/ConversationList.tsx) | 106–107 | Separá el uso del operador de la organización consultada. La conversación preservada queda en lectura y exportación. |
| A16 | Idioma y zona personal · Persona · titular | [Cuenta-Base2](../lienzo/Cuenta-Base2.dc.html) | [M-Cuenta-Base2](../lienzo/M-Cuenta-Base2.dc.html) | [V5C-C02](V5C-Personal/V5C-C02.dc.html) · 05 · [AccountProfileForm](../../../src/areas/personal/account/components/AccountProfileForm.tsx) | 108–112 | Revisá la región, buscá la zona y comprobá que el cambio se aplique solo a tu perfil. |
| A17 | Idioma y zona de la organización · Organización · configuración | [Configuracion-Base2](../lienzo/Configuracion-Base2.dc.html) | [M-Configuracion-Base2](../lienzo/M-Configuracion-Base2.dc.html) | [V2C-Configuracion](V2C-Configuracion/V2C-Configuracion.dc.html) · 05 · [SettingsPage](../../../src/areas/business/settings/pages/SettingsPage.tsx) | 113–117 | Diferenciá los valores de la organización de las preferencias de la cuenta. |
| A18 | Fuera de horario · Organización · bot de WhatsApp | [WA-Respuestas-Base2](../lienzo/WA-Respuestas-Base2.dc.html) | [M-WA-Respuestas-Base2](../lienzo/M-WA-Respuestas-Base2.dc.html) | [V3A-Horarios](V3A-WhatsApp/V3A-Horarios.dc.html) · 05 · [OutOfHoursDialog](../../../src/modules/whatsapp/bot/components/OutOfHoursDialog.tsx) | 118–122 | Revisá la zona, modificá un día y distinguí un día cerrado de un intervalo de atención. |
| A19 | Documentos legales · Plataforma · documentos | [Legales-Base2](../lienzo/Legales-Base2.dc.html) | Adaptación | [V2D-Legales](V2D-Plataforma/V2D-Legales.dc.html) · 04 · [LegalDocumentsPage](../../../src/areas/platform/legal/pages/LegalDocumentsPage.tsx) | 123–124 | Contrastá versión vigente, fecha y programación. La lectura del documento no implica aceptación. |
| A20 | Difusiones · Organización · gestión de difusión | [WA-Difusiones-Base2](../lienzo/WA-Difusiones-Base2.dc.html) | Adaptación | [V3A-Difusiones](V3A-WhatsApp/V3A-Difusiones.dc.html) · 07 · [BroadcastsPage](../../../src/modules/whatsapp/broadcasts/pages/BroadcastsPage.tsx) | 125–134 | Revisá el motivo de pausa y el saldo. Solo reanudá tras resolverlo. Cancelar preserva lo ya enviado. |
| A21 | Listas del núcleo · Según la lista · solo consulta | Adaptación | [M-Filas-Base2](../lienzo/M-Filas-Base2.dc.html) | [V2A-Roles](V2A-Accesos/V2A-Roles.dc.html) · 03 · [DataTable](../../../src/shared/ui/DataTable.tsx) | 135–147 | Compará el mismo objeto por columnas y tarjeta. Cada ejemplo conserva su acceso propio. |

- **A01–A07.** Leer y otorgar se evalúan por separado. Un rol de sistema es de consulta. Usuarios, miembros de empresa y operadores tienen acciones distintas. El permiso de asignar roles por sí solo no autoriza una modificación. Reenviar una invitación cuya entrega es incierta requiere una decisión humana. El último ingreso de cada cuenta se conserva. A04 incluye tanto agregar como cambiar los roles de un miembro.
- **A08–A12.** Chats y conversación son una misma tarea en cada acceso. La entrega incierta no se repite automáticamente. Registrar una revisión no acredita entrega. A10 conserva seis filas y diferencia los 39 entregados del envío incierto y los 84 pendientes. A11 recupera la vista previa que solo traía el teléfono. A12 contrasta el rango de ejemplo con el máximo efectivo. Los valores son ilustrativos, se leen del servicio en producto.
- **A13–A18.** Tres accesos y tres conversaciones separadas. Un archivo de conversación que incluye datos de una cuenta eliminada queda para lectura y exportación autorizadas. Distinguir región personal, zona de la organización y horario del bot. A18 conserva el editor de un día y el día sin atención.
- **A19 y A20.** Las adaptaciones móviles parten de Legales y Difusiones vigentes. Contrastar fecha, versión, causa de pausa y acción posible. El saldo del envío no incluye contactos ya procesados. La muestra no inicia sesiones ni escribe en el proveedor.

### A21 · Comparación con las listas aprobadas

M-Filas-Base2 se cuenta una vez. Ordenar por es un segundo estado de Roles. La contraparte de escritorio de cada situación proviene del listado correspondiente. El selector cambia el contexto completo, nunca el acceso de una sesión. Un control existente conserva su autorización en la aplicación.

| Situación | Anfitrión | Celular | Acceso |
| --- | --- | --- | --- |
| Roles | [V2A-Roles](V2A-Accesos/V2A-Roles.dc.html) | [M-V2A-Roles](V2A-Accesos/M-V2A-Roles.dc.html) | Organización |
| Ordenar por | [V2A-Roles](V2A-Accesos/V2A-Roles.dc.html) | [M-V2A-Roles](V2A-Accesos/M-V2A-Roles.dc.html) | Organización |
| Empresas | [V2B-Empresas](V2B-Empresas/V2B-Empresas.dc.html) | [M-V2B-Empresas](V2B-Empresas/M-V2B-Empresas.dc.html) | Organización |
| Organizaciones | [V2B-Organizaciones](V2B-Empresas/V2B-Organizaciones.dc.html) | [M-V2B-Organizaciones](V2B-Empresas/M-V2B-Organizaciones.dc.html) | Plataforma |
| Recuperaciones | [V2D-Recuperaciones](V2D-Plataforma/V2D-Recuperaciones.dc.html) | [M-V2D-Recuperaciones](V2D-Plataforma/M-V2D-Recuperaciones.dc.html) | Plataforma |
| Auditoría de la organización | [V2C-Auditoria](V2C-Configuracion/V2C-Auditoria.dc.html) | [M-V2C-Auditoria](V2C-Configuracion/M-V2C-Auditoria.dc.html) | Organización |
| Auditoría de Plataforma | [V2C-Seguridad](V2C-Configuracion/V2C-Seguridad.dc.html) | [M-V2C-Seguridad](V2C-Configuracion/M-V2C-Seguridad.dc.html) | Plataforma |
| Contactos | [V3A-Contactos](V3A-WhatsApp/V3A-Contactos.dc.html) | [M-V3A-Contactos](V3A-WhatsApp/M-V3A-Contactos.dc.html) | Organización |
| Difusiones | [V3A-Difusiones](V3A-WhatsApp/V3A-Difusiones.dc.html) | [M-V3A-Difusiones](V3A-WhatsApp/M-V3A-Difusiones.dc.html) | Organización |
| Equipos | [V3A-Equipos](V3A-WhatsApp/V3A-Equipos.dc.html) | [M-V3A-Equipos](V3A-WhatsApp/M-V3A-Equipos.dc.html) | Organización |
| Plantillas | [V3A-Plantillas](V3A-WhatsApp/V3A-Plantillas.dc.html) | [M-V3A-Plantillas](V3A-WhatsApp/M-V3A-Plantillas.dc.html) | Organización |
| Documentos legales | [V2D-Legales](V2D-Plataforma/V2D-Legales.dc.html) | [M-V2D-Legales](V2D-Plataforma/M-V2D-Legales.dc.html) | Plataforma |
| Números de WhatsApp | [V3A-Numeros](V3A-WhatsApp/V3A-Numeros.dc.html) | [M-V3A-Numeros](V3A-WhatsApp/M-V3A-Numeros.dc.html) | Organización |

## V6B

| ID | Tarea | Escritorio | Celular | Control de salida |
| --- | --- | --- | --- | --- |
| B01 | Configuración · Bases externas | [BX-Configuracion](../lienzo/BX-Configuracion.dc.html) | [M-BX-Configuracion](../lienzo/M-BX-Configuracion.dc.html) | Listar solo el alcance habilitado. Distinguir módulo ausente de lista vacía. |
| B02 | Nueva conexión y edición · los dos modos | [BX-Conexion](../lienzo/BX-Conexion.dc.html) | [M-BX-Conexion](../lienzo/M-BX-Conexion.dc.html) | Alta y edición según modo. No recuperar una contraseña guardada. |
| B03 | Probar conexión · cada resultado | [BX-Probar](../lienzo/BX-Probar.dc.html) | [M-BX-Probar](../lienzo/M-BX-Probar.dc.html) | Separar conectividad, identidad y permisos. No ejecutar una lectura de negocio. |
| B04 | Ficha de una organización · Bases externas | [Organizacion-BX](../lienzo/Organizacion-BX.dc.html) | [M-Organizacion-BX](../lienzo/M-Organizacion-BX.dc.html) | Separar consulta y asistencia autorizada por la organización. |
| B05 | Una consulta de una organización | [Plat-BX-Consulta](../lienzo/Plat-BX-Consulta.dc.html) | [M-Plat-BX-Consulta](../lienzo/M-Plat-BX-Consulta.dc.html) | Comprobar el alcance al volver a abrir. No mostrar valores privados por defecto. |
| B06 | Configuración de la plataforma · las cuentas de Cloudflare | [Config-Plat-BX](../lienzo/Config-Plat-BX.dc.html) | [M-Config-Plat-BX](../lienzo/M-Config-Plat-BX.dc.html) | Cuenta de Cloudflare, estado y retiro sin mostrar credenciales. |
| B07 | Editar un rol | [Rol-BX](../lienzo/Rol-BX.dc.html) | [M-Rol-BX](../lienzo/M-Rol-BX.dc.html) | Distinguir lectura, administración y uso. No ampliar el alcance por una inclusión. |
| B08 | Cuenta en la plataforma · Bases externas | [Cuenta-Plat-BX](../lienzo/Cuenta-Plat-BX.dc.html) | [M-Cuenta-Plat-BX](../lienzo/M-Cuenta-Plat-BX.dc.html) | Limitar la cuenta del operador al permiso efectivo y conservar auditoría. |
| B09 | Alcance de conexiones | [T22R-Bases](T22R-Modalidad/T22R-Bases.dc.html) | [M-T22R-Bases](T22R-Modalidad/M-T22R-Bases.dc.html) | Decisión 322. Diferenciar organización y empresa, túnel y alcance de la conexión. |
| B10 | Empresa y verificación | [T22R-Conexion](T22R-Modalidad/T22R-Conexion.dc.html) | [M-T22R-Conexion](T22R-Modalidad/M-T22R-Conexion.dc.html) | Decisión 322. Verificar destino y certificado antes de probar y ante cambios. |
| B11 | Constructor de lecturas | [T22R-Consulta](T22R-Modalidad/T22R-Consulta.dc.html) | [M-T22R-Consulta](T22R-Modalidad/M-T22R-Consulta.dc.html) | Decisión 322. Constructor de lecturas sujeto a K0. Sin SQL libre ni ejecución anticipada. |
| B12 | Asistencia de Plataforma | [T22R-Asistencia](T22R-Modalidad/T22R-Asistencia.dc.html) | [M-T22R-Asistencia](T22R-Modalidad/M-T22R-Asistencia.dc.html) | Decisión 322. Asistencia acotada, revocable y con vencimiento. |

**[V6B aprobada e incorporada el 18/12/2026](V6B-Bases/README.md).** 12 tareas y 240 situaciones por dispositivo. [Escritorio](../recorridos/v6b-escritorio.json) · [Celular](../recorridos/v6b-telefono.json). Se conservan las 24 fuentes de referencia. Los dos tamaños muestran las mismas decisiones en Genérico, Nexobyte, Tower Travel y Del Sud. Cada escena es autónoma y usa datos ficticios. Los estados de espera y rechazo se eligen en el selector. Las escenas de confirmación representan el resultado esperado una vez satisfechas las condiciones. No solicitan claves ni realizan operaciones.

### Guía de revisión por resultado

| Tarea | Pasos | Qué contrastar | Qué debe impedir la pantalla |
| --- | --- | --- | --- |
| B01 · Configuración | 1–17 | Buscar, revisar estados, pausar Ventas, retomar instalación y consultar el motivo de bloqueo. | Confundir borrar un borrador con dar de baja un vínculo. Levantar una suspensión de Plataforma desde Organización. |
| B02 · Conexión | 18–40 | Cruzar propio y administrado con toda la organización y Norte. Probar falta de capacidad, alta fallida, salida antes de instalar, renovación y reemplazo. | Recuperar una contraseña o reutilizar la instrucción anterior. Deducir el alcance del titular del túnel. |
| B03 · Diagnóstico | 41–51 | Comparar las dos verificaciones satisfactorias con red caída, Access abierto, llave vencida, ejecución o escritura, identidad distinta, visibilidad parcial y respuesta tardía. | Equiparar red disponible con solo lectura. Entregar filas durante una prueba. |
| B04 · Organización | 52–85 | Alternar conexiones, consultas, historial, módulos y responsables. Revisar pedido, motivo, identidad y resultado al habilitar, agregar, suspender, reactivar o retirar. | Confundir la ficha con un mandato. Reactivar una lectura sin verificar. |
| B05 · Lectura asistida | 86–98 | Abrir la revisión 7 de Norte, inspeccionar destino y tipo de parámetro, registrar la intervención o retirar con confirmación. | Editar texto SQL, inspeccionar valores o aprobar una revisión cambiada por herencia. |
| B06 · Cloudflare | 99–112 | Revisar consumo de muestra 12, 45 y 50 sobre 50. Alta sin cuenta, rechazo, rotación y retiro con o sin vínculos. | Mostrar llaves, quitar una cuenta ocupada o afectar conexiones previas al agotar el cupo. |
| B07 · Rol | 113–122 | Comparar Sistemas, Solo lectura, Recursos humanos, Dueño, alta, delegación limitada, conflicto y exceso de pedidos. | Usar la gestión para leer, ampliar el ámbito o delegar algo que la persona no tiene. |
| B08 · Operador | 123–149 | Separar cuenta personal, invitación y operador. Contrastar permisos individuales, baja, autenticador, recuperación, error, cancelación y registro. | Usar roles de organización para operar Plataforma o aplicar un cambio con identidad pendiente. |
| B09 · Alcance | 150–165 | Comparar todas, Norte y Sur. Revisar vacío, búsqueda, nombre largo, empresa retirada y módulo ausente. | Convertir una restricción retirada en acceso general. Descubrir al vecino por la lista o el detalle. |
| B10 · Identidad | 166–199 | Contrastar el certificado público por otro canal, aprobar, probar y guardar. Repetir para cada modo y alcance. Cambiar destino, certificado o revisión. | Enviar credenciales antes de verificar, seguir una redirección no autorizada o reutilizar un resultado anterior. |
| B11 · Constructor | 200–223 | Elegir objeto permitido, columnas, vigencia obligatoria, tope de ejemplo, revisión y destino. Alterar esquema, campo, filtro o autorización antes de entregar. | Ofrecer ejecución libre. Consumir una revisión sin sello vigente, con tipo incorrecto o desde un destino sin permiso. |
| B12 · Asistencia | 224–240 | Revisar alcance, motivo, responsable, vencimiento, confirmación, consulta de metadatos, registro y cierre. Retirar permiso, mandato o empresa. | Seguir mostrando datos tras el retiro, exponer secretos o heredar lectura de negocio. |

### Recorridos cruzados

1. **Alta propia.** B01 → B02 → B10. Seleccioná Norte, revisá los datos y contrastá la huella. En B03 alterná los resultados de la sonda. Volvé a B10 para distinguir identidad aprobada, prueba superada y revisión guardada. Solo con las condiciones vigentes pasá a B11.
2. **Alta administrada.** B06 → B04 → B02 → B10. Cambiá explícitamente de actor en el visor. Contrastá falta de cupo con servicio apagado, instalación pendiente y comando perdido. El ejemplo no entrega comandos. Compará el mismo alcance en ambos túneles.
3. **Aislamiento.** B07 → B09 → B10 → B11. La lista visible es un ejemplo del acceso efectivo. Al retirar Norte bloqueá el vínculo y su copia, descartá lo pendiente y conservá el servicio de Sur. Una búsqueda vacía se distingue de un recurso inaccesible sin revelar su existencia.
4. **Intervención.** B08 → B04 → B12 → B05. Compará el acceso sin pedido con el caso 284. La cuenta de operador es exclusiva de Plataforma. El motivo, la identidad reciente y la autorización acotada preceden a toda intervención. Retirar la asistencia termina el acceso. El registro se conserva.
5. **Consumo.** B11 → B05 → B12. Configurar, revisar, publicar y consumir exigen autorizaciones distintas. Catálogos, Formularios, Inicio, Asistente, MCP y Notificaciones N10 vuelven a evaluar usuario o mandato, módulo, organización, empresa, finalidad y revisión al usar y entregar. Invalidar también caché y copias del ámbito anterior. Ninguna pantalla habilita por sí misma una integración.

La decisión 322 prevalece sobre los antecedentes BX. El constructor sustituye la edición manual del texto de consulta. Las referencias T22R permiten comparar el modelo autorizado. Los cupos, horarios y límites son ejemplos. El estudio técnico K0 de KAN-477 sigue pendiente antes de la decisión técnica definitiva y K1. Los recorridos no demuestran aislamiento real, protección del túnel, permisos SQL, cierre de organización ni recuperación entre réplicas.

## V6C

| ID | Tarea | Escritorio | Celular | Control de salida |
| --- | --- | --- | --- | --- |
| C01 | Configuración de la plataforma · la vigencia de la cola de salida y el plazo de los comentarios de las integraciones | [Config-Plat-MCP](../lienzo/Config-Plat-MCP.dc.html) | [M-Config-Plat-MCP](../lienzo/M-Config-Plat-MCP.dc.html) | Distinguir plazos de cola, credenciales y mandatos. |
| C02 | Configuración · Integraciones | [MCP-Integraciones-Org](../lienzo/MCP-Integraciones-Org.dc.html) | [M-MCP-Integraciones-Org](../lienzo/M-MCP-Integraciones-Org.dc.html) | Inventario autorizado con estado, vencimiento y acciones según permiso. |
| C03 | Nueva integración | [MCP-Integracion-Alta](../lienzo/MCP-Integracion-Alta.dc.html) | [M-MCP-Integracion-Alta](../lienzo/M-MCP-Integracion-Alta.dc.html) | Mostrar titular, finalidad, alcance mínimo y vencimiento antes de confirmar. |
| C04 | El secreto de una integración, una sola vez | [MCP-Integracion-Secreto](../lienzo/MCP-Integracion-Secreto.dc.html) | [M-MCP-Integracion-Secreto](../lienzo/M-MCP-Integracion-Secreto.dc.html) | Entrega única sin incluir secretos en la muestra ni en capturas. |
| C05 | Rotar el secreto de una integración | [MCP-Integracion-Rotar](../lienzo/MCP-Integracion-Rotar.dc.html) | [M-MCP-Integracion-Rotar](../lienzo/M-MCP-Integracion-Rotar.dc.html) | Aclarar qué credencial deja de funcionar antes de rotar. |
| C06 | Dar de baja una integración | [MCP-Integracion-Baja](../lienzo/MCP-Integracion-Baja.dc.html) | [M-MCP-Integracion-Baja](../lienzo/M-MCP-Integracion-Baja.dc.html) | Revocar y comprobar el estado al volver. |
| C07 | Ficha de una integración · los comentarios del agente | [MCP-Integracion-Comentarios](../lienzo/MCP-Integracion-Comentarios.dc.html) | [M-MCP-Integracion-Comentarios](../lienzo/M-MCP-Integracion-Comentarios.dc.html) | Comentarios del agente separados de instrucciones y autorizaciones. |
| C08 | Configuración · Conexiones MCP | [MCP-Cliente](../lienzo/MCP-Cliente.dc.html) | [M-MCP-Cliente](../lienzo/M-MCP-Cliente.dc.html) | Cliente externo separado de las integraciones entrantes. |
| C09 | Nueva conexión MCP y edición | [MCP-Cliente-Alta](../lienzo/MCP-Cliente-Alta.dc.html) | [M-MCP-Cliente-Alta](../lienzo/M-MCP-Cliente-Alta.dc.html) | Destino validado y credencial reemplazable sin revelar la guardada. |
| C10 | Probar y aprobar herramientas | [MCP-Cliente-Probar](../lienzo/MCP-Cliente-Probar.dc.html) | [M-MCP-Cliente-Probar](../lienzo/M-MCP-Cliente-Probar.dc.html) | Descubrir no equivale a aprobar. Revisar herramientas y cambios de alcance. |
| C11 | Ficha de una organización · Vigencias e integraciones MCP | [Organizacion-MCP](../lienzo/Organizacion-MCP.dc.html) | [M-Organizacion-MCP](../lienzo/M-Organizacion-MCP.dc.html) | Mostrar permisos efectivos, vigencia y retiro en asistencia. |
| C12 | Avisos · la campana · Vigencias e integraciones MCP | [Campana-MCP](../lienzo/Campana-MCP.dc.html) | [M-Campana-MCP](../lienzo/M-Campana-MCP.dc.html) | Leer el aviso no confiere acceso ni resuelve el pedido. |
| C13 | Editar un rol | [Rol-MCP](../lienzo/Rol-MCP.dc.html) | [M-Rol-MCP](../lienzo/M-Rol-MCP.dc.html) | Revalidar lo delegable y el acceso efectivo por organización. |
| C14 | Cuenta en la plataforma · Vigencias e integraciones MCP | [Cuenta-Plat-MCP](../lienzo/Cuenta-Plat-MCP.dc.html) | [M-Cuenta-Plat-MCP](../lienzo/M-Cuenta-Plat-MCP.dc.html) | Permisos individuales del operador, separados de los roles de la organización. |

**[V6C aprobada e incorporada el 18/12/2026](V6C-MCP/README.md).** 14 tareas, 28 lienzos y 280 situaciones por dispositivo en Genérico, Nexobyte, Tower Travel y Del Sud. Se conservan los originales de canvas-mcp.json. [Escritorio](../recorridos/v6c-escritorio.json) · [Celular](../recorridos/v6c-telefono.json). La cobertura de estados abarca 1440 × 900, 390 × 844, 768 × 1024 y 320 × 640. Las capturas de referencia representan la variante histórica más cercana. Los ejemplos ocultan incluso los secretos ficticios.

### Qué representa cada dirección

- **Sistema externo → Grupo Delta.** El servidor técnico de la organización ya existe. El cliente usa una credencial con roles propios. La dirección acaba en /mcp. La sesión del portal, los permisos personales del emisor y el historial del navegador quedan fuera. El servidor puede ofrecer lecturas, informes y acciones autorizadas. Esta tanda trabaja sobre la administración del acceso.
- **Asistente de Inicio → servidor externo.** Diseño previsto para KAN-476 bajo ADR 0079. Una tanda de lecturas por HTTPS público, alcance general o empresa autorizada, sin herramientas internas sensibles en el mismo turno. Guardar, comprobar el catálogo, aprobar, asignar y activar son decisiones separadas. Los pasos de asignación, selección de origen y activación anticipan la propuesta P5.
- **Plataforma → asistencia a pedido.** El operador tiene su propia cuenta. Distinguir permiso individual, finalidad, alcance efectivo, motivo y registro. Los ejemplos de vigencia y mandato representan controles propuestos. No sustituyen la autorización del servicio.

### Matriz de revisión y reutilización

Las piezas identifican el lugar que hay que contrastar al implementar. En C08–C10 el patrón visual de Integraciones sirve como antecedente. Las pantallas de salida no están implementadas por este trabajo.

| Tarea · pasos | Acceso y datos | Antecedente aprobado · capítulo V1E · pieza de referencia | Resultado visual y rechazo |
| --- | --- | --- | --- |
| C01 · 1–14 | Plataforma · configuración y retención | V6A A11 · 05 · PlatformSettingsPage | Revisá la cola de salida, los comentarios y el rango. Compará conflicto con solo lectura. Cambiar la cola no extiende credenciales o mandatos. |
| C02 · 15–33 | Organización · integrations.manage · lista paginada | V2A Usuarios · 03 · IntegrationList | Filtrá por estado. Una vencida se puede rotar. Una baja solo conserva consulta. Distinguir módulo ausente, cero registros y cero resultados. |
| C03 · 34–50 | Organización · alta, roles delegables y empresa | V6A A01 · 05 · IntegrationCredentialFields | Indicá nombre y finalidad. Elegí 30, 90, 180 o 365 días. Excluir Dueño, roles fuera de alcance y empresa retirada. Repetir el alta no recupera el secreto. |
| C04 · 51–59 | Organización · respuesta de emisión | V1E Conexiones · 08 · IntegrationSecretDialog | Entrega única, dirección y encabezado protegido. Compará cierre, pérdida de respuesta y copia fallida. El ejemplo no cambia el portapapeles. |
| C05 · 60–71 | Organización · vigencia y revisión | V1E Consentimiento · 06 · IntegrationList | Antes de rotar mostrar sistema, plazo y corte inmediato del secreto previo. Ante resultado incierto consultar el estado antes de repetir. |
| C06 · 72–80 | Organización · baja y retención | V1E Consentimiento · 06 · IntegrationList | Baja definitiva de activa o vencida. No reactivar. Los comentarios siguen su plazo y las invitaciones ya emitidas conservan su vigencia. |
| C07 · 81–98 | Organización · ficha y comentarios paginados | V2A Usuarios · 04 · IntegrationFeedback | Separar edición de datos del texto no confiable de terceros. Un comentario no concede permisos ni dispara acciones. Tratar conflicto y acceso retirado. |
| C08 · 99–124 | Organización · mcp.manage previsto · destinos | V6B B01 · 03 · IntegrationList | Revisar activos, pendientes y pausados. Bloquear ante esquema cambiado, retiro de empresa o revocación. La baja local no espera al proveedor. |
| C09 · 125–147 | Organización · servidor y alcance | V6B B02 · 08 · IntegrationCredentialFields | Borrador sin llamada. Exigir HTTPS público. Reemplazar o retirar autenticación sin recuperar la anterior. Ampliar alcance invalida la aprobación. |
| C10 · 148–179 | Organización · catálogo, revisión y uso | V6B B10 y B11 · 08 · selección de IntegrationCredentialFields | Descubrir, excluir escrituras, revisar entradas, sellar, asignar y activar. Cambiar el esquema bloquea el uso. Ante origen ambiguo preguntar antes de transmitir. |
| C11 · 180–220 | Plataforma · ficha y métricas | V6B B04 · 10 · PlatformIntegrationTab | Separar consulta y gestión a pedido. Mostrar cantidades por tipo y herramienta. Excluir texto de comentarios y edición de roles de la credencial. Registrar motivo. |
| C12 · 221–234 | Organización · aviso de vencimiento | V5C C09 · 09 · NotificationBell | Marcar leído sin rotar. Revalidar al abrir. Comparar aviso de una credencial ya rotada, revocada, vencida o inaccesible. |
| C13 · 235–249 | Organización · rol y ámbito | V6A A01 · 10 · RoleEditorPage | Separar administración entrante y saliente. Una credencial nunca ejerce integrations.manage. Proteger un rol en uso incluso por una vencida. |
| C14 · 250–280 | Plataforma · cuenta y permisos individuales | V6B B08 · 10 · AccountPage | Contrastar persona, operador, invitación, consulta y gestión. Verificar identidad, recuperación, cancelación y errores. No usar roles de empresa para operar Plataforma. |

### Pruebas cruzadas para decidir

1. **Alta y rotación.** C13 → C02 → C03 → C04 → C05 → C06. Mirá primero un acceso delegado de Norte. Cambiá el plazo y revisá la fecha. Cerrá la entrega y comprobá que no se ofrece recuperar la clave. Contrastá una credencial vencida y otra de baja.
2. **Vencimiento y comentarios.** C01 → C12 → C07 → C05. Leer el aviso deja la credencial intacta. El detalle exige el permiso actual. El texto del agente no es una aprobación. El cambio de plazo de retención no cambia la fecha de expiración.
3. **Salida a terceros.** C08 → C09 → C10. Compará Norte y toda la organización. Guardá el borrador de muestra, revisá el catálogo permitido, descartá escrituras y asigná a Inicio. Repetí con esquema cambiado, destino rechazado y empresa retirada. No reenviar a otro origen ante un fallo.
4. **Intervención.** C14 → C11. Contrastar platform.integrations.read con platform.integrations.manage. Compará métricas con los comentarios de C07, pedido vencido con vigente y módulos apagados por separado. Un permiso de acceso entrante no habilita la conexión saliente.
5. **Cruce con Bases externas.** V6B B11–B12 → C10–C11. Una lectura SQL revisada no se publica automáticamente por MCP. Una herramienta externa tampoco se republica en el servidor entrante. Las propuestas de autorización personal, puente local, otros canales y publicación de orígenes pertenecen a P5/P6 y requieren sus propias decisiones.

### Límites de la muestra

Los ejemplos son navegables y reiniciables. El selector permite comparar respuestas de error sin generarlas. Los nombres, datos, plazos de ejemplo y horarios son ilustrativos. No hay autenticación, consultas, cambios de permisos, envíos, persistencia ni conexión de red a proveedores. En producto quedan por demostrar revocación durante el uso, aislamiento entre empresas, no duplicación entre réplicas, controles de salida, auditoría, idempotencia, protección de secretos, traducciones y accesibilidad con lector y dispositivo físico.

## V6D

| ID | Tarea | Escritorio | Celular | Control de salida |
| --- | --- | --- | --- | --- |
| D01 | Clave y modelo | [T22R-Proveedor](T22R-Modalidad/T22R-Proveedor.dc.html) | [M-T22R-Proveedor](T22R-Modalidad/M-T22R-Proveedor.dc.html) | Decisión 318. Diferenciar clave de Plataforma y propia, costo y modelo permitido. Sin claves reales. |
| D02 | Oferta de modelos | [T22R-Modelos](T22R-Modalidad/T22R-Modelos.dc.html) | [M-T22R-Modelos](T22R-Modalidad/M-T22R-Modelos.dc.html) | Decisión 318. Capacidades, oferta disponible, modelo retirado y alternativas. Comparar con el catálogo de V2G. |

**[V6D aprobada e incorporada](V6D-IA/README.md) · 18/12/2026.** Dos tareas de escritorio y celular, con 114 situaciones por tamaño en Genérico, Nexobyte, Tower Travel y Del Sud. La decisión 318 y las referencias T22R orientan la propuesta. El diseño anticipa partes de P2. Los pilotos, nombres comerciales, capacidades, regiones, plazos de ejemplo y valores en USD no constituyen una oferta real ni un resultado de pruebas de proveedores.

### D01 · Proveedor y consumo · 59 situaciones

| Pasos | Persona y tarea | Comprobación |
| --- | --- | --- |
| 1–11 | Organización, cuenta propia, oferta administrada y acceso personal | Identificá quién paga y qué proveedor recibe el texto. Contrastar el cambio de proveedor con pérdida de clave, cambio de región o resultado incierto. Personal solo usa Plataforma. |
| 12–21 | Disponibilidad por función | Diferenciar espera, error, pérdida de acceso, conflicto y módulo ausente. La falta de documentos o WhatsApp no bloquea un chat compatible. Sin voz, conservar texto. |
| 22–31 | Cambio y privacidad | Elegir proveedor, simular clave protegida, probar y revisar antes de guardar. Exigir política de clave propia y Dueño activo con correo verificado. Comparar modo estricto y conversacional con consentimiento y campos habilitados por destino. |
| 32–40 | Uso de diciembre | Revisar canal, motivo, moneda, fuente y actualización. Solo consumo excluye edición, credenciales y actualización externa. Un saldo desconocido no equivale a cero. Al alcanzar el tope o quedar un intento incierto, mantener el trabajo manual. |
| 41–50 | Retiro, esfuerzo y recuperación | No sustituir automáticamente destinos, credenciales o modelos. Descartar una respuesta si se retiró el acceso. Conciliar el intento anterior por referencia antes de reservar otro. |
| 51–59 | Controles de salida | Comparar piloto, agregado de operadores, restricciones de contexto, transcripción y fuente. En prepago no mostrar saldo común como individual. |

Ejemplo de diciembre en Grupo Delta. US$ 28 en Inicio, US$ 8 en WhatsApp y US$ 2 en documentos suman US$ 38 liquidados. Con US$ 4 reservados se ocupan US$ 42 de US$ 100. Un intento pendiente dentro de la reserva no se vuelve a sumar. Cuando se liquida, su costo sustituye la estimación. El crédito del proveedor se consulta por separado. El ejemplo de Personal o de operadores no cambia el titular del gasto de Grupo Delta.

### D02 · Catálogo de modelos · 55 situaciones

| Pasos | Decisión de Plataforma | Comprobación |
| --- | --- | --- |
| 60–72 | Catálogo, edición, prueba y oferta por finalidad | Buscar por nombre o proveedor. Comparar modelos disponibles y en evaluación. Distinguir la prueba técnica de la publicación. |
| 73–83 | Alta, capacidades, esfuerzo, precios, límites y retiro | Validar identificador, finalidad y tarifa positiva. Revisar valores por millón de tokens, caché y tramos de contexto. Comparar retiro sin usos con modelo todavía requerido. |
| 84–90 | Prueba y calificación por uso | Probar pregunta, repregunta, herramientas y errores. WhatsApp, documentos, autoría y carga conversacional se evalúan de forma independiente del chat. |
| 91–100 | Oferta, predeterminado y privacidad | Verificar elegibilidad, dependencias y alternativas. El destino intermediado se restringe a rutas permitidas. La voz se evalúa aparte. |
| 101–114 | Confirmación y vigencia | Confirmar identidad y motivo. Resolver intento incierto por la misma referencia. Retirar sin recalcular consumos históricos. Revisar permisos, cambio de región y tarifa anterior. |

### Referencias y límites

- **Organización.** V2G 13–20 y T22R-Proveedor. Contrastar OrganizationAssistantSettingsPage, AssistantSettingsEditor y ModelSelect. Configuración vigente bajo assistant.configure. La separación propuesta de Solo consumo requiere concretar la autorización en P2.
- **Plataforma.** V2G 25–36 y T22R-Modelos. Contrastar PlatformAssistantSettingsPage, ModelCatalog, ModelEditorDialog y ModelTechnicalFields. Distinguir platform.assistant.configure de platform.assistant.read. La consulta restringida del catálogo es un ejemplo visual, sin asignación nueva de permisos.
- **Proveedor.** Mantener Anthropic y voz de OpenAI a cargo de Plataforma. El orden previsto de ampliación empieza por chat OpenAI y luego Gemini. OpenRouter y otros adaptadores requieren destinos y combinaciones validados. No elegir rutas arbitrarias.
- **Producto pendiente.** Verificar con autorización las credenciales, región y proveedor efectivos. Probar privacidad antes de formar mensajes, títulos y resúmenes, impedir sustituciones automáticas, reservar una vez por intento entre réplicas y conciliar fallos cobrados sin repetir llamadas. La maqueta no transfiere datos ni ejerce estos permisos.

## Revisión transversal de salida

[Resultados, cruces y pruebas pendientes](revision-v6.md).

Para cada tanda comprobar Genérico, Nexobyte, Tower Travel y Del Sud, escritorio y teléfono. Repetir a 768 y 320, con foco, texto largo, cierre y regreso al origen. Contrastar el módulo ausente, la revocación entre lista y detalle, la edición simultánea y el rechazo sin efectos repetidos. En B–D añadir cambio de empresa, credencial vencida y destino modificado. El Asistente y MCP conservan los permisos efectivos de quien actúa. No enviar claves, llamadas, datos de clientes ni pruebas reales desde los lienzos. Mantener separadas la decisión visual, la implementación y su prueba de producto.
