# V7A · Del diseño aprobado a la aplicación

**Decisión 325 · 18/12/2026.** Para lista, menú y consulta breve de Usuarios prevalece [Usuarios · Lista compacta](../Usuarios-Compacta/README.md), en las cuatro marcas. V2A-Usuarios y V6A-A02 conservan situaciones complementarias. V2A-Usuario y V6A-A03 conservan la edición. [Aplicación por familia](../revision-compacta.md).

**18 de diciembre de 2026 · Preparación documental.** Se conserva la aprobación visual V1–V6. Este mapa toma el front `76e30ad0` y la referencia funcional del back `6d97c78df`. Describe el camino de adopción. Los cambios de UI, reglas ejecutables y pruebas nuevas quedan para las entregas de desarrollo.

**Primera entrega recomendada.** Resolver el recorte de navegación en Plataforma y las muestras incompletas. Después recorrer Usuarios de Organización desde el filtro hasta el regreso de la ficha. Combinar V2A y V6A en las rutas actuales. Antes de mover acciones, contrastar los permisos de revocación. Reutilizar una tarjeta de entidad optativa y mantener la grilla para datos comparables.

## Cómo usar el mapa

| Necesidad | Abrir | Qué decide |
| --- | --- | --- |
| Localizar una pantalla | [491 parejas por tarea](tareas.md) | Etapa, alcance actual, familia principal, capítulo de V1E, casos a revisar y cantidad de estados |
| Estimar impacto de una pieza | [118 archivos compartidos](componentes.md) | Importaciones directas, consumidores de ejemplo y referencias de prueba |
| Diseñar una variante | [18 familias y reglas de adopción](variantes.md) | Responsabilidad, entrada, adaptación, límite y convivencia con la presentación previa |
| Validar las marcas | [16 celdas principales](marcas.md) | Genérico, Nexobyte, Tower Travel y Del Sud a 1440, 768, 390 y 320 px |
| Asignar automatización | [72 contratos de prueba](pruebas.md) | Dato, interacción, resultado y nivel de prueba. La etapa funcional conserva sus pendientes |
| Preparar el piloto | [29 estados y el cruce U30](piloto.md) | Usuarios e invitaciones, ficha, permisos, casos negativos y retorno |
| Revisar la evidencia | [Revisión integral](../revision-integral.md) y [biblioteca de patrones](../V1E-Sistema/guia.md) | Hallazgos I01–I12 y referencias aprobadas |

## Decisión de arquitectura

Se prioriza composición sobre las piezas existentes, con una variante adoptada explícitamente por su consumidor. El contrato de negocio queda en su área. El diseño conserva las cuatro marcas mediante el proveedor y las variables del tema. Un módulo nuevo registra sus propias pantallas, guardas y acciones y consume las piezas sin exigir dependencias desde el núcleo.

| Alternativa | Caso de control | Costo y consecuencia |
| --- | --- | --- |
| Extender la tarjeta compartida y mantener su modo anterior | Usuarios e invitaciones con ficha de pares y acción independiente | Recomendada. Verificar ambos modos y adoptar por consumidor. Permite revertir el diseño de una lista sin afectar las demás |
| Modificar todas las grillas a la vez | DetailGrid tiene 45 consumidores directos y forma parte de tarjetas, propuestas y diálogos | Mezcla usos diferentes. Riesgo de perder rótulos y diferencias entre versiones. Descartada |
| Duplicar listas, rutas o variantes por marca | Una misma cuenta con la misma consulta en cuatro marcas | Multiplica pruebas y crea divergencias de permisos, navegación y guardado. Descartada |

## Distribución de las 491 parejas

La asignación es única por pareja y sirve para coordinar cambios. Una familia puede tener controles secundarios y operaciones retenidas. Las 36 parejas parciales migran solo la parte vigente. Las dos muestras externas se validan en su canal y A21 sigue como control. No se transforma la matriz en una lista de 491 desarrollos.

| Entrega propuesta | Parejas | Recorrido y límite |
| --- | ---: | --- |
| V7B | 4 | V2A Usuarios y Usuario, V6A A02 y A03. El marco de I01 se controla también con V2F-Consultas sin adelantar su rediseño |
| V7C | 25 | Roles, empresas, organización, cuentas y operadores. La pestaña de Integraciones se coordina con V7F |
| V7D | 72 | Configuración, auditoría, inicio y avisos existentes. Mantener la agenda condicionada a su contrato |
| V7E | 38 | Identidad, cuenta, elección de acceso y área pública, incluida la preferencia personal A16 |
| V7F | 146 | WhatsApp, Asistente, Integraciones entrantes y áreas de IA vigentes. Separar las ampliaciones de P2 y P5 |
| V7G | 97 | Formularios, resultados, administración y los casos externos. Retener E26, T22R y acciones móviles pendientes por operación |
| V7H | 1 | A21 con trece ejemplos de listas y control transversal de todo lo adoptado |
| K, N, Soporte, KAN-477 y P5 | 108 | 14 de K contando Reactivar, 61 de N, 18 de Soporte, 12 de bases externas y 3 de salida MCP |

**Cierre visual V7B · 19/12/2026.** Se aprobaron [53 situaciones por dispositivo en Genérico](piloto.md#cierre-visual-aprobado). La [composición de V7C](#cierre-visual-de-v7c) se aprueba por separado. La adopción de producto conserva las condiciones de salida del piloto.

## Qué queda por demostrar

La lectura del inventario confirma 73 pruebas homónimas entre los 118 archivos. El resto exige buscar cobertura de grupo o de ruta antes de decidir un test nuevo. Se señalaron 24 piezas para estudiar en el piloto. El alcance de edición real se decide por necesidad comprobada en la tarea. Que una prueba actual pase no acredita la variante futura.

Se mantienen los 6004 estados por dispositivo de la revisión anterior. La referencia visual se abre en el [Estudio](../../../../scripts/estudio-diseno/README.md) buscando el identificador de la pareja y su equivalente con prefijo M-. Esta documentación no genera otra tanda de lienzos ni reemplaza las fuentes originales.

## Cierre visual de V7C

**Decisión 330 · 19/12/2026.** Aprobadas en Genérico las 25 parejas de Organización y Plataforma, en escritorio y celular. Para reconstruir cada vista usá el marco de la decisión 328 con las fuentes indicadas. El prefijo `M-` abre la pareja móvil. Nexobyte, Tower Travel y Del Sud conservan las referencias de origen y quedan pendientes de contraste en la composición. La implementación y las pruebas de producto siguen pendientes.

Los códigos C01–C25 localizan la tarea principal. Las 188 situaciones por dispositivo incluyen 137 estados de origen y 51 variantes de las listas compactas. En esas 12 tareas, la primera vista original es antecedente. La lista compacta prevalece para consulta y operaciones. Las variantes P identifican facultades parciales o solo consulta, M abre el menú y D el detalle por nombre. Historial y Dueños permiten consultar sin menú de fila. La pertenencia a la organización, los roles por empresa y las facultades individuales del operador son independientes.

| Caso | Acceso | Origen y lista | Situaciones | Revisión al adoptar |
| --- | --- | --- | ---: | --- |
| C01 · Roles y permisos | Organización | [V2A-Roles](../V2A-Accesos/V2A-Roles.dc.html) · [M](../V2A-Accesos/M-V2A-Roles.dc.html) · [LC1-Roles](../Accesos-Compactos/LC1-Roles.dc.html) · [M](../Accesos-Compactos/M-LC1-Roles.dc.html) | 11 | Compará los roles «Solo lectura» por empresa. El alcance permite distinguir los homónimos antes de abrir el detalle. |
| C02 · Editar rol | Organización | [V2A-Rol](../V2A-Accesos/V2A-Rol.dc.html) · [M](../V2A-Accesos/M-V2A-Rol.dc.html) | 3 | La edición conserva el ámbito y los permisos incluidos. Al salir con un borrador, elegí entre seguir editando y descartar. |
| C03 · Cuentas | Plataforma | [V2A-Cuentas](../V2A-Accesos/V2A-Cuentas.dc.html) · [M](../V2A-Accesos/M-V2A-Cuentas.dc.html) · [LC1-Cuentas](../Accesos-Compactos/LC1-Cuentas.dc.html) · [M](../Accesos-Compactos/M-LC1-Cuentas.dc.html) | 10 | Distinguí cuentas personales y operadores. La suspensión, el cierre de sesiones y la baja de la cuenta son decisiones diferentes. |
| C04 · Operadores | Plataforma | [V2A-Operadores](../V2A-Accesos/V2A-Operadores.dc.html) · [M](../V2A-Accesos/M-V2A-Operadores.dc.html) · [LC1-Operadores](../Accesos-Compactos/LC1-Operadores.dc.html) · [M](../Accesos-Compactos/M-LC1-Operadores.dc.html) | 7 | Operadores es una vista filtrada de Cuentas. Revisá el operador actual y las invitaciones pendientes. |
| C05 · Ficha del operador | Plataforma | [V2A-Operador](../V2A-Accesos/V2A-Operador.dc.html) · [M](../V2A-Accesos/M-V2A-Operador.dc.html) | 5 | La ficha muestra permisos individuales y actividad permitida. Revisá la propia cuenta y el último acceso administrativo protegido. |
| C06 · Cambiar permisos | Plataforma | [V2A-Permisos](../V2A-Accesos/V2A-Permisos.dc.html) · [M](../V2A-Accesos/M-V2A-Permisos.dc.html) | 6 | Compará los permisos disponibles, incluidos y restringidos. El motivo acompaña al cambio que requiere confirmación. |
| C07 · Empresas | Organización | [V2B-Empresas](../V2B-Empresas/V2B-Empresas.dc.html) · [M](../V2B-Empresas/M-V2B-Empresas.dc.html) · [LC1-Empresas](../Accesos-Compactos/LC1-Empresas.dc.html) · [M](../Accesos-Compactos/M-LC1-Empresas.dc.html) | 8 | Abrí el detalle de Delta S.A. y distinguí editar la empresa de gestionar sus miembros y roles. |
| C08 · Crear empresa | Organización | [V2B-CrearEmpresa](../V2B-Empresas/V2B-CrearEmpresa.dc.html) · [M](../V2B-Empresas/M-V2B-CrearEmpresa.dc.html) | 3 | La empresa queda en la organización activa. Revisá nombre obligatorio, identificación fiscal repetida y zona heredada. |
| C09 · Editar empresa | Organización | [V2B-EditarEmpresa](../V2B-Empresas/V2B-EditarEmpresa.dc.html) · [M](../V2B-Empresas/M-V2B-EditarEmpresa.dc.html) | 3 | Mantener el nombre de la empresa durante la edición. Revisá el caso sin identificación fiscal y el conflicto de versión. |
| C10 · Miembros | Organización | [V2B-Miembros](../V2B-Empresas/V2B-Miembros.dc.html) · [M](../V2B-Empresas/M-V2B-Miembros.dc.html) · [LC1-Miembros](../Accesos-Compactos/LC1-Miembros.dc.html) · [M](../Accesos-Compactos/M-LC1-Miembros.dc.html) | 17 | La cabecera identifica la empresa. Contrastá el último administrador, el acceso restringido y las invitaciones de esa empresa. |
| C11 · Agregar miembro | Organización | [V2B-AgregarMiembro](../V2B-Empresas/V2B-AgregarMiembro.dc.html) · [M](../V2B-Empresas/M-V2B-AgregarMiembro.dc.html) | 4 | Diferenciá agregar a alguien de la organización de invitar a otra persona. Revisá duplicado, baja y ausencia de candidatos. |
| C12 · Cambiar roles | Organización | [V2B-CambiarRoles](../V2B-Empresas/V2B-CambiarRoles.dc.html) · [M](../V2B-Empresas/M-V2B-CambiarRoles.dc.html) | 5 | El cambio se limita al vínculo de la empresa seleccionada. Verificá el último administrador y la quita local. |
| C13 · Roles de la empresa | Organización | [V2B-Roles](../V2B-Empresas/V2B-Roles.dc.html) · [M](../V2B-Empresas/M-V2B-Roles.dc.html) · [LC1-RolesEmpresa](../Accesos-Compactos/LC1-RolesEmpresa.dc.html) · [M](../Accesos-Compactos/M-LC1-RolesEmpresa.dc.html) | 8 | La lista solo muestra roles propios de la empresa. Al volver se conserva la pestaña dentro de la misma empresa. |
| C14 · Editar rol de empresa | Organización | [V2B-Rol](../V2B-Empresas/V2B-Rol.dc.html) · [M](../V2B-Empresas/M-V2B-Rol.dc.html) | 1 | El rol conserva el ámbito de la empresa mientras se comparan los permisos. |
| C15 · Organizaciones | Plataforma | [V2B-Organizaciones](../V2B-Empresas/V2B-Organizaciones.dc.html) · [M](../V2B-Empresas/M-V2B-Organizaciones.dc.html) · [LC1-Organizaciones](../Accesos-Compactos/LC1-Organizaciones.dc.html) · [M](../Accesos-Compactos/M-LC1-Organizaciones.dc.html) | 8 | Gestión de Plataforma muestra el estado del alta. La ficha de una organización conserva la identidad del operador. |
| C16 · Crear organización | Plataforma | [V2B-CrearOrganizacion](../V2B-Empresas/V2B-CrearOrganizacion.dc.html) · [M](../V2B-Empresas/M-V2B-CrearOrganizacion.dc.html) | 1 | Antes de crear revisá el nombre y la persona responsable. La muestra es ficticia y no se envía una invitación. |
| C17 · Historial | Plataforma | [V2B-Historial](../V2B-Empresas/V2B-Historial.dc.html) · [M](../V2B-Empresas/M-V2B-Historial.dc.html) · [LC2-V2B-Historial](../Actividad-Compacta/LC2-V2B-Historial.dc.html) · [M](../Actividad-Compacta/M-LC2-V2B-Historial.dc.html) | 17 | Los eventos muestran fecha y cambio. Consultá los motivos por nombre y revisá las decisiones de alta, suspensión y cierre en sus estados. |
| C18 · Dueños | Plataforma | [V2B-Duenos](../V2B-Empresas/V2B-Duenos.dc.html) · [M](../V2B-Empresas/M-V2B-Duenos.dc.html) · [LC2-V2B-Duenos](../Actividad-Compacta/LC2-V2B-Duenos.dc.html) · [M](../Actividad-Compacta/M-LC2-V2B-Duenos.dc.html) | 6 | La consulta distingue titularidad y una invitación aún sin aceptar. La fila de ejemplo se abre por nombre. |
| C19 · Módulos | Plataforma | [V2B-Modulos](../V2B-Empresas/V2B-Modulos.dc.html) · [M](../V2B-Empresas/M-V2B-Modulos.dc.html) · [LC2-V2B-Modulos](../Actividad-Compacta/LC2-V2B-Modulos.dc.html) · [M](../Actividad-Compacta/M-LC2-V2B-Modulos.dc.html) | 11 | Compará origen, vigencia y estado de cada módulo. La habilitación administrativa conserva su alcance. |
| C20 · Dominio verificado | Plataforma | [V2B-Dominio](../V2B-Empresas/V2B-Dominio.dc.html) · [M](../V2B-Empresas/M-V2B-Dominio.dc.html) | 6 | El dominio pendiente se distingue del verificado. La muestra de DNS es ilustrativa y no realiza consultas. |
| C21 · Página pública | Plataforma | [V2B-Pagina](../V2B-Empresas/V2B-Pagina.dc.html) · [M](../V2B-Empresas/M-V2B-Pagina.dc.html) | 5 | Revisá publicación, bloqueo y borrador. Permitir una nueva publicación conserva la decisión de la organización. |
| C22 · Permisos del rol | Organización | [V6A-A01](../V6A-Base/V6A-A01.dc.html) · [M](../V6A-Base/M-V6A-A01.dc.html) | 12 | Compará el alcance de cada permiso y las inclusiones. Elegí una situación de conflicto o de permiso no otorgable. |
| C23 · Miembros de empresa | Organización | [V6A-A04](../V6A-Base/V6A-A04.dc.html) · [M](../V6A-Base/M-V6A-A04.dc.html) · [LC4-V6A-A04](../Formularios-Compactos/LC4-V6A-A04.dc.html) · [M](../Formularios-Compactos/M-LC4-V6A-A04.dc.html) | 10 | Distinguí entrega y aceptación dentro de la empresa. La ficha de miembro sigue autorizada por su propio ámbito. |
| C24 · Cuentas y operadores | Plataforma | [V6A-A05](../V6A-Base/V6A-A05.dc.html) · [M](../V6A-Base/M-V6A-A05.dc.html) · [LC4-V6A-A05](../Formularios-Compactos/LC4-V6A-A05.dc.html) · [M](../Formularios-Compactos/M-LC4-V6A-A05.dc.html) | 11 | Las invitaciones de operador tienen alcance de Plataforma. Contrastá permisos incluidos y permisos que no se pueden otorgar. |
| C25 · Permisos del operador | Plataforma | [V6A-A06](../V6A-Base/V6A-A06.dc.html) · [M](../V6A-Base/M-V6A-A06.dc.html) | 10 | La ficha reúne asignaciones individuales y entrega de la invitación. Revisá reenvío, incertidumbre y rechazo del proveedor. |

Integraciones dentro de la organización se coordina con V7F. V7D continúa con 72 parejas y la agenda queda sujeta a contrato.
