# V6C · Vigencias e integraciones MCP

**Presentación de listas · Decisión 327.** [Actividad y vencimientos](../Actividad-Compacta/README.md) para V6C-C12. [Formularios e integraciones](../Formularios-Compactos/README.md) para V6C-C02, V6C-C08, V6C-C11. Usar la pareja compacta para identificación, acciones y consulta. Conservar aquí el resto de estados, permisos, edición y regreso.

**Aprobación visual del 18/12/2026.** Las 14 parejas de Genérico, Nexobyte, Tower Travel y Del Sud conservan los estados presentados. El Estudio ofrece 280 pasos en cada tamaño. Las fuentes originales siguen disponibles.

[Inventario V6](../inventario-v6.md#v6c) · [Escritorio](../../recorridos/v6c-escritorio.json) · [Celular](../../recorridos/v6c-telefono.json) · [V1E](../V1E-Sistema/guia.md)

Elegí Recorridos → V6C o abrí una pareja por su identificador. Usá el selector de marca del Estudio y el panel de estados para cambiar de ejemplo. C02–C07 muestran la gestión de credenciales de servicio. C08–C10 presentan el Asistente como cliente externo. C11–C14 separan asistencia, avisos y permisos. Los datos y acciones son ilustrativos.

| Pasos | Tarea | Escritorio y celular | Contexto | Control de aceptación |
| --- | --- | --- | --- | --- |
| 1–14 | Vigencias y conservación | [V6C-C01](V6C-C01.dc.html) · [M-V6C-C01](M-V6C-C01.dc.html) | Plataforma · Permisos individuales | Separá vigencia de mensajes, retención de comentarios y caducidad del acceso. Revisá motivo, identidad y conflicto. |
| 15–33 | Integraciones | [V6C-C02](V6C-C02.dc.html) · [M-V6C-C02](M-V6C-C02.dc.html) | Organización · Integraciones | Compará estados y acciones del cliente que entra. La baja es definitiva. Una credencial vencida admite rotación. |
| 34–50 | Nueva integración | [V6C-C03](V6C-C03.dc.html) · [M-V6C-C03](M-V6C-C03.dc.html) | Organización · Integraciones | Revisá para qué se usa, plazo, roles delegables y empresa. La credencial nunca recibe Dueño ni gestión de integraciones. |
| 51–59 | Entrega del secreto | [V6C-C04](V6C-C04.dc.html) · [M-V6C-C04](M-V6C-C04.dc.html) | Organización · Integraciones | Comprobá la entrega única y el destino /mcp. No copies ni ingreses una clave real en el ejemplo. |
| 60–71 | Rotar el secreto | [V6C-C05](V6C-C05.dc.html) · [M-V6C-C05](M-V6C-C05.dc.html) | Organización · Integraciones | Controlá el vencimiento elegido y el corte inmediato del secreto previo. Si hay conflicto, volvé a leer el estado. |
| 72–80 | Dar de baja | [V6C-C06](V6C-C06.dc.html) · [M-V6C-C06](M-V6C-C06.dc.html) | Organización · Integraciones | Verificá el nombre y las consecuencias antes de confirmar. El cierre conserva los comentarios según la retención. |
| 81–98 | Detalle y comentarios | [V6C-C07](V6C-C07.dc.html) · [M-V6C-C07](M-V6C-C07.dc.html) | Organización · Integraciones | Separá contenido de terceros, roles y cambios humanos. Compará edición concurrente con acceso retirado y baja. |
| 99–124 | Conexiones MCP | [V6C-C08](V6C-C08.dc.html) · [M-V6C-C08](M-V6C-C08.dc.html) | Organización · MCP externo | El Asistente consulta hacia afuera. Compará pausada, activa y revisión cambiada. Activar requiere aprobación vigente. |
| 125–147 | Destino y alcance | [V6C-C09](V6C-C09.dc.html) · [M-V6C-C09](M-V6C-C09.dc.html) | Organización · MCP externo | Separá el guardado local de la prueba. Contrastá organización, empresa y reemplazo del secreto sin recuperarlo. |
| 148–179 | Prueba y herramientas | [V6C-C10](V6C-C10.dc.html) · [M-V6C-C10](M-V6C-C10.dc.html) | Organización · MCP externo | Revisá el origen, el esquema y las lecturas antes de aprobar. Asignación, activación y uso son pasos distintos. |
| 180–220 | Asistencia a organizaciones | [V6C-C11](V6C-C11.dc.html) · [M-V6C-C11](M-V6C-C11.dc.html) | Plataforma · Permisos individuales | Separá lectura de gestión a pedido. Plataforma ve cantidades de comentarios y nunca su contenido. El alcance saliente es independiente. |
| 221–234 | Avisos de vencimiento | [V6C-C12](V6C-C12.dc.html) · [M-V6C-C12](M-V6C-C12.dc.html) | Organización · Avisos | Leer el aviso y resolver la rotación son acciones independientes. Revalidá el acceso al abrir el destino. |
| 235–249 | Permisos del rol | [V6C-C13](V6C-C13.dc.html) · [M-V6C-C13](M-V6C-C13.dc.html) | Organización · Roles | Separá gestión entrante, conexión de servicios externos y uso efectivo por empresa. No delegues la gestión a una credencial. |
| 250–280 | Cuenta de Plataforma | [V6C-C14](V6C-C14.dc.html) · [M-V6C-C14](M-V6C-C14.dc.html) | Plataforma · Permisos individuales | Comprobá permisos individuales y segundo factor. La identidad de operador no se hereda en una integración. |

## Alcance

El servidor de Integraciones existe. La gestión saliente sigue sujeta a ADR 0079 y las ampliaciones de asignación y activación pertenecen a P5. Los ejemplos no transmiten consultas, no modifican el portapapeles ni conceden acceso. Ver [las condiciones por tarea](../inventario-v6.md#v6c).
