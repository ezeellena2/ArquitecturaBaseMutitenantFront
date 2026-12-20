# V7A · Del diseño aprobado a la aplicación

**Decisión 325 · 18/12/2026.** Para lista, menú y consulta breve de Usuarios prevalece [Usuarios · Lista compacta](../Usuarios-Compacta/README.md), en las cuatro marcas. V2A-Usuarios y V6A-A02 conservan situaciones complementarias. V2A-Usuario y V6A-A03 conservan la edición. [Aplicación por familia](../revision-compacta.md).

**18 de diciembre de 2026 · Preparación documental.** Se conserva la aprobación visual V1–V6. Este mapa toma el front `76e30ad0` y la referencia funcional del back `6d97c78df`. Describe el camino de adopción. Los cambios de UI, reglas ejecutables y pruebas nuevas quedan para las entregas de desarrollo.

**[Cierre visual B–H](#cierre-visual-de-v7h) · decisión 335.** La próxima tarea de producto es [adaptar el piloto existente](piloto.md#adopción-pendiente).

**Prioridad original de V7A.** Resolver el recorte de navegación en Plataforma y las muestras incompletas. Después recorrer Usuarios de Organización desde el filtro hasta el regreso de la ficha. Combinar V2A y V6A en las rutas actuales. Antes de mover acciones, contrastar los permisos de revocación. Reutilizar una tarjeta de entidad optativa y mantener la grilla para datos comparables.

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

Integraciones dentro de la organización se coordina con V7F. La [decisión de V7D](#cierre-visual-de-v7d) conserva la agenda sujeta a contrato.

## Cierre visual de V7D

**Decisión 331 · 19/12/2026.** Aprobadas en Genérico para escritorio y celular las 72 parejas de configuración, auditoría, inicio, tareas y avisos. El marco de la decisión 328 se compone con el contenido de cada pareja. Usá el prefijo `M-` en el Estudio para repetir en teléfono. Nexobyte, Tower Travel y Del Sud conservan las fuentes y requieren cotejo al adoptar esta composición.

Los códigos D01–D72 siguen el [orden del inventario](tareas.md). Los 393 estados de origen más 17 listas compactas, 12 variantes, 12 menús y 17 consultas suman 451 situaciones por dispositivo. En las filas con dos fuentes, la segunda prevalece para la lista compacta. La primera conserva edición, confirmaciones y estados alternativos. Los códigos P identifican variantes, M el menú y D el detalle. Las auditorías y las campanas abren la consulta directamente.

| Caso | Acceso inicial | Fuente y presentación compacta | Casos por tamaño |
| --- | --- | --- | ---: |
| D01 · Configuración | Organización | [V2C-Configuracion](../V2C-Configuracion/V2C-Configuracion.dc.html) · [M](../V2C-Configuracion/M-V2C-Configuracion.dc.html) | 10 |
| D02 · Agregar dominio | Organización | [V2C-AgregarDominio](../V2C-Configuracion/V2C-AgregarDominio.dc.html) · [M](../V2C-Configuracion/M-V2C-AgregarDominio.dc.html) | 4 |
| D03 · Verificar dominio | Organización | [V2C-VerificarDominio](../V2C-Configuracion/V2C-VerificarDominio.dc.html) · [M](../V2C-Configuracion/M-V2C-VerificarDominio.dc.html) | 6 |
| D04 · Quitar dominio | Organización | [V2C-QuitarDominio](../V2C-Configuracion/V2C-QuitarDominio.dc.html) · [M](../V2C-Configuracion/M-V2C-QuitarDominio.dc.html) | 6 |
| D05 · Página en borrador | Organización | [V2C-Pagina](../V2C-Configuracion/V2C-Pagina.dc.html) · [M](../V2C-Configuracion/M-V2C-Pagina.dc.html) | 14 |
| D06 · Vista previa | Organización | [V2C-VistaPrevia](../V2C-Configuracion/V2C-VistaPrevia.dc.html) · [M](../V2C-Configuracion/M-V2C-VistaPrevia.dc.html) | 3 |
| D07 · Página publicada | Organización | [V2C-Publicada](../V2C-Configuracion/V2C-Publicada.dc.html) · [M](../V2C-Configuracion/M-V2C-Publicada.dc.html) | 6 |
| D08 · Despublicar página | Organización | [V2C-Despublicar](../V2C-Configuracion/V2C-Despublicar.dc.html) · [M](../V2C-Configuracion/M-V2C-Despublicar.dc.html) | 4 |
| D09 · Auditoría de Organización | Organización | [V2C-Auditoria](../V2C-Configuracion/V2C-Auditoria.dc.html) · [M](../V2C-Configuracion/M-V2C-Auditoria.dc.html) · [LC2-V2C-Auditoria](../Actividad-Compacta/LC2-V2C-Auditoria.dc.html) · [M](../Actividad-Compacta/M-LC2-V2C-Auditoria.dc.html) | 9 |
| D10 · Filtrar movimientos | Organización | [V2C-Filtros](../V2C-Configuracion/V2C-Filtros.dc.html) · [M](../V2C-Configuracion/M-V2C-Filtros.dc.html) | 4 |
| D11 · Detalle de un cambio | Organización | [V2C-Cambio](../V2C-Configuracion/V2C-Cambio.dc.html) · [M](../V2C-Configuracion/M-V2C-Cambio.dc.html) | 6 |
| D12 · Acción de Plataforma | Organización | [V2C-Accion](../V2C-Configuracion/V2C-Accion.dc.html) · [M](../V2C-Configuracion/M-V2C-Accion.dc.html) | 2 |
| D13 · Auditoría de Plataforma | Plataforma | [V2C-Seguridad](../V2C-Configuracion/V2C-Seguridad.dc.html) · [M](../V2C-Configuracion/M-V2C-Seguridad.dc.html) · [LC2-V2C-Seguridad](../Actividad-Compacta/LC2-V2C-Seguridad.dc.html) · [M](../Actividad-Compacta/M-LC2-V2C-Seguridad.dc.html) | 10 |
| D14 · Filtrar eventos | Plataforma | [V2C-FiltrosSeguridad](../V2C-Configuracion/V2C-FiltrosSeguridad.dc.html) · [M](../V2C-Configuracion/M-V2C-FiltrosSeguridad.dc.html) | 4 |
| D15 · Detalle de seguridad | Plataforma | [V2C-Evento](../V2C-Configuracion/V2C-Evento.dc.html) · [M](../V2C-Configuracion/M-V2C-Evento.dc.html) | 4 |
| D16 · Detalle de ingreso | Plataforma | [V2C-Ingreso](../V2C-Configuracion/V2C-Ingreso.dc.html) · [M](../V2C-Configuracion/M-V2C-Ingreso.dc.html) | 4 |
| D17 · Registro y altas | Plataforma | [V2D-Registro](../V2D-Plataforma/V2D-Registro.dc.html) · [M](../V2D-Plataforma/M-V2D-Registro.dc.html) | 10 |
| D18 · Contacto | Plataforma | [V2D-Contacto](../V2D-Plataforma/V2D-Contacto.dc.html) · [M](../V2D-Plataforma/M-V2D-Contacto.dc.html) | 5 |
| D19 · Nombre y correos | Plataforma | [V2D-Correos](../V2D-Plataforma/V2D-Correos.dc.html) · [M](../V2D-Plataforma/M-V2D-Correos.dc.html) | 6 |
| D20 · Vista del correo | Plataforma | [V2D-Correo](../V2D-Plataforma/V2D-Correo.dc.html) · [M](../V2D-Plataforma/M-V2D-Correo.dc.html) | 3 |
| D21 · Privacidad y retención | Plataforma | [V2D-Retencion](../V2D-Plataforma/V2D-Retencion.dc.html) · [M](../V2D-Plataforma/M-V2D-Retencion.dc.html) | 6 |
| D22 · Cola de salida | Plataforma | [V2D-Cola](../V2D-Plataforma/V2D-Cola.dc.html) · [M](../V2D-Plataforma/M-V2D-Cola.dc.html) | 7 |
| D23 · WhatsApp de Plataforma | Plataforma | [V2D-WhatsApp](../V2D-Plataforma/V2D-WhatsApp.dc.html) · [M](../V2D-Plataforma/M-V2D-WhatsApp.dc.html) | 6 |
| D24 · Países y costo | Plataforma | [V2D-Paises](../V2D-Plataforma/V2D-Paises.dc.html) · [M](../V2D-Plataforma/M-V2D-Paises.dc.html) | 4 |
| D25 · Límites del servicio | Plataforma | [V2D-Limites](../V2D-Plataforma/V2D-Limites.dc.html) · [M](../V2D-Plataforma/M-V2D-Limites.dc.html) | 5 |
| D26 · Límites de módulos | Plataforma | [V2D-LimitesModulos](../V2D-Plataforma/V2D-LimitesModulos.dc.html) · [M](../V2D-Plataforma/M-V2D-LimitesModulos.dc.html) | 4 |
| D27 · Guardar configuración | Plataforma | [V2D-Guardar](../V2D-Plataforma/V2D-Guardar.dc.html) · [M](../V2D-Plataforma/M-V2D-Guardar.dc.html) | 7 |
| D28 · Confirmar identidad | Plataforma | [V2D-Identidad](../V2D-Plataforma/V2D-Identidad.dc.html) · [M](../V2D-Plataforma/M-V2D-Identidad.dc.html) | 5 |
| D29 · Recuperaciones | Plataforma | [V2D-Recuperaciones](../V2D-Plataforma/V2D-Recuperaciones.dc.html) · [M](../V2D-Plataforma/M-V2D-Recuperaciones.dc.html) · [LC2-V2D-Recuperaciones](../Actividad-Compacta/LC2-V2D-Recuperaciones.dc.html) · [M](../Actividad-Compacta/M-LC2-V2D-Recuperaciones.dc.html) | 10 |
| D30 · Filtrar pedidos | Plataforma | [V2D-Filtros](../V2D-Plataforma/V2D-Filtros.dc.html) · [M](../V2D-Plataforma/M-V2D-Filtros.dc.html) | 5 |
| D31 · Revisar solicitud | Plataforma | [V2D-Revision](../V2D-Plataforma/V2D-Revision.dc.html) · [M](../V2D-Plataforma/M-V2D-Revision.dc.html) | 9 |
| D32 · Pedido sin cuenta | Plataforma | [V2D-SinCuenta](../V2D-Plataforma/V2D-SinCuenta.dc.html) · [M](../V2D-Plataforma/M-V2D-SinCuenta.dc.html) | 3 |
| D33 · Confirmar aprobación | Plataforma | [V2D-Aprobar](../V2D-Plataforma/V2D-Aprobar.dc.html) · [M](../V2D-Plataforma/M-V2D-Aprobar.dc.html) | 4 |
| D34 · Confirmar rechazo | Plataforma | [V2D-Rechazar](../V2D-Plataforma/V2D-Rechazar.dc.html) · [M](../V2D-Plataforma/M-V2D-Rechazar.dc.html) | 3 |
| D35 · Pedido aprobado | Plataforma | [V2D-Aprobada](../V2D-Plataforma/V2D-Aprobada.dc.html) · [M](../V2D-Plataforma/M-V2D-Aprobada.dc.html) | 2 |
| D36 · Pedido rechazado | Plataforma | [V2D-Rechazada](../V2D-Plataforma/V2D-Rechazada.dc.html) · [M](../V2D-Plataforma/M-V2D-Rechazada.dc.html) | 2 |
| D37 · Documentos legales | Plataforma | [V2D-Legales](../V2D-Plataforma/V2D-Legales.dc.html) · [M](../V2D-Plataforma/M-V2D-Legales.dc.html) · [LC2-V2D-Legales](../Actividad-Compacta/LC2-V2D-Legales.dc.html) · [M](../Actividad-Compacta/M-LC2-V2D-Legales.dc.html) | 10 |
| D38 · Nueva versión | Plataforma | [V2D-Version](../V2D-Plataforma/V2D-Version.dc.html) · [M](../V2D-Plataforma/M-V2D-Version.dc.html) | 9 |
| D39 · Confirmar publicación | Plataforma | [V2D-Confirmar](../V2D-Plataforma/V2D-Confirmar.dc.html) · [M](../V2D-Plataforma/M-V2D-Confirmar.dc.html) | 5 |
| D40 · Identidad para publicar | Plataforma | [V2D-Publicar](../V2D-Plataforma/V2D-Publicar.dc.html) · [M](../V2D-Plataforma/M-V2D-Publicar.dc.html) | 6 |
| D41 · Inicio de Organización | Organización | [V2E-Inicio](../V2E-Inicio/V2E-Inicio.dc.html) · [M](../V2E-Inicio/M-V2E-Inicio.dc.html) · [LC2-V2E-Inicio](../Actividad-Compacta/LC2-V2E-Inicio.dc.html) · [M](../Actividad-Compacta/M-LC2-V2E-Inicio.dc.html) | 10 |
| D42 · Para resolver | Organización | [V2E-Pendientes](../V2E-Inicio/V2E-Pendientes.dc.html) · [M](../V2E-Inicio/M-V2E-Pendientes.dc.html) · [LC2-V2E-Pendientes](../Actividad-Compacta/LC2-V2E-Pendientes.dc.html) · [M](../Actividad-Compacta/M-LC2-V2E-Pendientes.dc.html) | 10 |
| D43 · Pendientes de módulos | Organización | [V2E-Modulos](../V2E-Inicio/V2E-Modulos.dc.html) · [M](../V2E-Inicio/M-V2E-Modulos.dc.html) · [LC2-V2E-Modulos](../Actividad-Compacta/LC2-V2E-Modulos.dc.html) · [M](../Actividad-Compacta/M-LC2-V2E-Modulos.dc.html) | 9 |
| D44 · Tus empresas | Organización | [V2E-Empresas](../V2E-Inicio/V2E-Empresas.dc.html) · [M](../V2E-Inicio/M-V2E-Empresas.dc.html) · [LC2-V2E-Empresas](../Actividad-Compacta/LC2-V2E-Empresas.dc.html) · [M](../Actividad-Compacta/M-LC2-V2E-Empresas.dc.html) | 9 |
| D45 · Administrar una empresa | Organización | [V2E-Empresa](../V2E-Inicio/V2E-Empresa.dc.html) · [M](../V2E-Inicio/M-V2E-Empresa.dc.html) | 5 |
| D46 · Administración y Más | Organización | [V2E-Menu](../V2E-Inicio/V2E-Menu.dc.html) · [M](../V2E-Inicio/M-V2E-Menu.dc.html) | 5 |
| D47 · Cambiar de acceso | Organización | [V2E-Acceso](../V2E-Inicio/V2E-Acceso.dc.html) · [M](../V2E-Inicio/M-V2E-Acceso.dc.html) | 5 |
| D48 · Inicio con Asistente | Organización | [V2E-Asistente](../V2E-Inicio/V2E-Asistente.dc.html) · [M](../V2E-Inicio/M-V2E-Asistente.dc.html) | 4 |
| D49 · Inicio de Plataforma | Plataforma | [V2E-Plataforma](../V2E-Inicio/V2E-Plataforma.dc.html) · [M](../V2E-Inicio/M-V2E-Plataforma.dc.html) · [LC2-V2E-Plataforma](../Actividad-Compacta/LC2-V2E-Plataforma.dc.html) · [M](../Actividad-Compacta/M-LC2-V2E-Plataforma.dc.html) | 9 |
| D50 · Organizaciones pendientes | Plataforma | [V2E-Organizaciones](../V2E-Inicio/V2E-Organizaciones.dc.html) · [M](../V2E-Inicio/M-V2E-Organizaciones.dc.html) · [LC2-V2E-Organizaciones](../Actividad-Compacta/LC2-V2E-Organizaciones.dc.html) · [M](../Actividad-Compacta/M-LC2-V2E-Organizaciones.dc.html) | 9 |
| D51 · Recuperaciones pendientes | Plataforma | [V2E-Recuperaciones](../V2E-Inicio/V2E-Recuperaciones.dc.html) · [M](../V2E-Inicio/M-V2E-Recuperaciones.dc.html) · [LC2-V2E-Recuperaciones](../Actividad-Compacta/LC2-V2E-Recuperaciones.dc.html) · [M](../Actividad-Compacta/M-LC2-V2E-Recuperaciones.dc.html) | 8 |
| D52 · Administración de Plataforma | Plataforma | [V2E-Administracion](../V2E-Inicio/V2E-Administracion.dc.html) · [M](../V2E-Inicio/M-V2E-Administracion.dc.html) | 5 |
| D53 · Acceso restringido | Organización | [V2E-Denegado](../V2E-Inicio/V2E-Denegado.dc.html) · [M](../V2E-Inicio/M-V2E-Denegado.dc.html) | 5 |
| D54 · Página no encontrada | Organización | [V2E-NoEncontrada](../V2E-Inicio/V2E-NoEncontrada.dc.html) · [M](../V2E-Inicio/M-V2E-NoEncontrada.dc.html) | 4 |
| D55 · Cambio simultáneo | Organización | [V2E-Conflicto](../V2E-Inicio/V2E-Conflicto.dc.html) · [M](../V2E-Inicio/M-V2E-Conflicto.dc.html) | 5 |
| D56 · Interrupciones y avisos | Organización | [V2E-Conexion](../V2E-Inicio/V2E-Conexion.dc.html) · [M](../V2E-Inicio/M-V2E-Conexion.dc.html) | 6 |
| D57 · Tareas configurables | Plataforma | [V2E-Tareas](../V2E-Inicio/V2E-Tareas.dc.html) · [M](../V2E-Inicio/M-V2E-Tareas.dc.html) · [LC2-V2E-Tareas](../Actividad-Compacta/LC2-V2E-Tareas.dc.html) · [M](../Actividad-Compacta/M-LC2-V2E-Tareas.dc.html) | 13 |
| D58 · Programación automática | Plataforma | [V2E-Horario](../V2E-Inicio/V2E-Horario.dc.html) · [M](../V2E-Inicio/M-V2E-Horario.dc.html) | 10 |
| D59 · Ejecución manual | Plataforma | [V2E-Manual](../V2E-Inicio/V2E-Manual.dc.html) · [M](../V2E-Inicio/M-V2E-Manual.dc.html) | 5 |
| D60 · Tarea desactivada | Plataforma | [V2E-Desactivada](../V2E-Inicio/V2E-Desactivada.dc.html) · [M](../V2E-Inicio/M-V2E-Desactivada.dc.html) | 4 |
| D61 · Confirmar ejecución | Plataforma | [V2E-Ejecutar](../V2E-Inicio/V2E-Ejecutar.dc.html) · [M](../V2E-Inicio/M-V2E-Ejecutar.dc.html) | 5 |
| D62 · Solicitud aceptada | Plataforma | [V2E-Aceptada](../V2E-Inicio/V2E-Aceptada.dc.html) · [M](../V2E-Inicio/M-V2E-Aceptada.dc.html) | 5 |
| D63 · Historial de ejecuciones | Plataforma | [V2E-Historial](../V2E-Inicio/V2E-Historial.dc.html) · [M](../V2E-Inicio/M-V2E-Historial.dc.html) · [LC2-V2E-Historial](../Actividad-Compacta/LC2-V2E-Historial.dc.html) · [M](../Actividad-Compacta/M-LC2-V2E-Historial.dc.html) | 9 |
| D64 · Resultado incierto | Plataforma | [V2E-Incierta](../V2E-Inicio/V2E-Incierta.dc.html) · [M](../V2E-Inicio/M-V2E-Incierta.dc.html) | 5 |
| D65 · Campana de Organización | Organización | [V2G-Campana](../V2G-Asistente/V2G-Campana.dc.html) · [M](../V2G-Asistente/M-V2G-Campana.dc.html) · [LC3-V2G-Campana](../Comunicacion-Compacta/LC3-V2G-Campana.dc.html) · [M](../Comunicacion-Compacta/M-LC3-V2G-Campana.dc.html) | 8 |
| D66 · Abrir un aviso | Organización | [V2G-Abrir](../V2G-Asistente/V2G-Abrir.dc.html) · [M](../V2G-Asistente/M-V2G-Abrir.dc.html) | 6 |
| D67 · Campana de Plataforma | Plataforma | [V2G-CampanaPlataforma](../V2G-Asistente/V2G-CampanaPlataforma.dc.html) · [M](../V2G-Asistente/M-V2G-CampanaPlataforma.dc.html) · [LC3-V2G-CampanaPlataforma](../Comunicacion-Compacta/LC3-V2G-CampanaPlataforma.dc.html) · [M](../Comunicacion-Compacta/M-LC3-V2G-CampanaPlataforma.dc.html) | 8 |
| D68 · Versión nueva y recuperación | Plataforma | [V2G-Version](../V2G-Asistente/V2G-Version.dc.html) · [M](../V2G-Asistente/M-V2G-Version.dc.html) | 5 |
| D69 · Auditoría de seguridad | Plataforma | [V6A-A07](../V6A-Base/V6A-A07.dc.html) · [M](../V6A-Base/M-V6A-A07.dc.html) · [LC2-V6A-A07](../Actividad-Compacta/LC2-V6A-A07.dc.html) · [M](../Actividad-Compacta/M-LC2-V6A-A07.dc.html) | 5 |
| D70 · Configuración de Plataforma | Plataforma | [V6A-A11](../V6A-Base/V6A-A11.dc.html) · [M](../V6A-Base/M-V6A-A11.dc.html) | 12 |
| D71 · Idioma y zona de la organización | Organización | [V6A-A17](../V6A-Base/V6A-A17.dc.html) · [M](../V6A-Base/M-V6A-A17.dc.html) | 5 |
| D72 · Documentos legales | Plataforma | [V6A-A19](../V6A-Base/V6A-A19.dc.html) · [M](../V6A-Base/M-V6A-A19.dc.html) · [LC2-V6A-A19](../Actividad-Compacta/LC2-V6A-A19.dc.html) · [M](../Actividad-Compacta/M-LC2-V6A-A19.dc.html) | 6 |

**Puntos de control al adoptar**

- D12 y D15 muestran el mismo hecho desde accesos distintos. El operador, su motivo y la IP internos quedan fuera de Organización. En D16 y D69 conservar la reserva de los ingresos.
- D29–D36 distinguen revisión, decisión e identidad. Sin cuenta asociada se impide aprobar. D37–D40 y D72 separan publicación, vigencia y aceptación.
- D41 conserva un único saludo. D46 y D52 evitan duplicar el regreso en Más. En D49–D51 altas y recuperaciones dependen de permisos y fallos independientes.
- D57–D64 son diseño previsto. La agenda queda condicionada a su contrato. Aceptar la solicitud no confirma que haya terminado. En D63, P1, M y D muestran la ejecución sin confirmar. Consultar el estado antes de repetir. Conservar el nombre completo a 768 px.
- D65–D68 cubren la campana existente. No habilitan N0–N12. D70 y D71 distinguen configuración del servicio de las preferencias de Organización.

La [decisión de V7E](#cierre-visual-de-v7e) cubre 38 parejas. La implementación y las verificaciones funcionales siguen pendientes.

## Cierre visual de V7E

**Decisión 332 · 19/12/2026.** Aprobadas 38 parejas de identidad, cuenta y portal público en Genérico para escritorio y celular. El prefijo `M-` identifica la fuente móvil. Se conservan los lienzos de Nexobyte, Tower Travel y Del Sud y queda pendiente contrastar su composición en el producto.

Los códigos E01–E38 siguen el [inventario](tareas.md). Los 469 estados de origen, cuatro listas compactas, cuatro consultas, un menú y una variante de acciones suman 479 situaciones por dispositivo. En E25, E32, E33 y E35 la segunda fuente define la vista principal. La primera conserva los estados complementarios. En E32, M y D corresponden a la misma organización y P1 oculta las operaciones de fila.

| Caso | Contexto | Fuentes | Casos por tamaño |
| --- | --- | --- | ---: |
| E01 · Ingreso personal | Ingreso | [V5A-A01](../V5A-Ingreso/V5A-A01.dc.html) · [M](../V5A-Ingreso/M-V5A-A01.dc.html) | 14 |
| E02 · Ingreso de empresa | Ingreso | [V5A-A02](../V5A-Ingreso/V5A-A02.dc.html) · [M](../V5A-Ingreso/M-V5A-A02.dc.html) | 10 |
| E03 · Confirmar el ingreso | Ingreso | [V5A-A03](../V5A-Ingreso/V5A-A03.dc.html) · [M](../V5A-Ingreso/M-V5A-A03.dc.html) | 13 |
| E04 · Volver de Google | Ingreso | [V5A-A04](../V5A-Ingreso/V5A-A04.dc.html) · [M](../V5A-Ingreso/M-V5A-A04.dc.html) | 5 |
| E05 · Acceso restringido | Ingreso | [V5A-A05](../V5A-Ingreso/V5A-A05.dc.html) · [M](../V5A-Ingreso/M-V5A-A05.dc.html) | 10 |
| E06 · Segundo factor | Ingreso | [V5A-A06](../V5A-Ingreso/V5A-A06.dc.html) · [M](../V5A-Ingreso/M-V5A-A06.dc.html) | 8 |
| E07 · Vincular autenticador | Ingreso | [V5A-A07](../V5A-Ingreso/V5A-A07.dc.html) · [M](../V5A-Ingreso/M-V5A-A07.dc.html) | 5 |
| E08 · Guardar códigos | Ingreso | [V5A-A08](../V5A-Ingreso/V5A-A08.dc.html) · [M](../V5A-Ingreso/M-V5A-A08.dc.html) | 6 |
| E09 · Transiciones de sesión | Ingreso | [V5A-A09](../V5A-Ingreso/V5A-A09.dc.html) · [M](../V5A-Ingreso/M-V5A-A09.dc.html) | 6 |
| E10 · Crear cuenta personal | Ingreso | [V5A-A10](../V5A-Ingreso/V5A-A10.dc.html) · [M](../V5A-Ingreso/M-V5A-A10.dc.html) | 12 |
| E11 · Verificar la cuenta | Ingreso | [V5A-A11](../V5A-Ingreso/V5A-A11.dc.html) · [M](../V5A-Ingreso/M-V5A-A11.dc.html) | 11 |
| E12 · Registrar empresa | Ingreso | [V5A-A12](../V5A-Ingreso/V5A-A12.dc.html) · [M](../V5A-Ingreso/M-V5A-A12.dc.html) | 10 |
| E13 · Verificar el contacto | Ingreso | [V5A-A13](../V5A-Ingreso/V5A-A13.dc.html) · [M](../V5A-Ingreso/M-V5A-A13.dc.html) | 11 |
| E14 · Organización y empresa | Ingreso | [V5A-A14](../V5A-Ingreso/V5A-A14.dc.html) · [M](../V5A-Ingreso/M-V5A-A14.dc.html) | 11 |
| E15 · Resultado del alta | Ingreso | [V5A-A15](../V5A-Ingreso/V5A-A15.dc.html) · [M](../V5A-Ingreso/M-V5A-A15.dc.html) | 6 |
| E16 · Contacto anterior | Ingreso | [V5A-A16](../V5A-Ingreso/V5A-A16.dc.html) · [M](../V5A-Ingreso/M-V5A-A16.dc.html) | 9 |
| E17 · Contacto nuevo | Ingreso | [V5A-A17](../V5A-Ingreso/V5A-A17.dc.html) · [M](../V5A-Ingreso/M-V5A-A17.dc.html) | 11 |
| E18 · Verificar el nuevo contacto | Ingreso | [V5A-A18](../V5A-Ingreso/V5A-A18.dc.html) · [M](../V5A-Ingreso/M-V5A-A18.dc.html) | 12 |
| E19 · Pedido recibido | Ingreso | [V5A-A19](../V5A-Ingreso/V5A-A19.dc.html) · [M](../V5A-Ingreso/M-V5A-A19.dc.html) | 2 |
| E20 · Invitación a una organización | Accesos | [V5B-B01](../V5B-Accesos/V5B-B01.dc.html) · [M](../V5B-Accesos/M-V5B-B01.dc.html) | 20 |
| E21 · Actualización de términos | Accesos | [V5B-B02](../V5B-Accesos/V5B-B02.dc.html) · [M](../V5B-Accesos/M-V5B-B02.dc.html) | 10 |
| E22 · Enlace de empresa | Accesos | [V5B-B03](../V5B-Accesos/V5B-B03.dc.html) · [M](../V5B-Accesos/M-V5B-B03.dc.html) | 14 |
| E23 · Enlace personal | Accesos | [V5B-B04](../V5B-Accesos/V5B-B04.dc.html) · [M](../V5B-Accesos/M-V5B-B04.dc.html) | 6 |
| E24 · Organización no disponible | Accesos | [V5B-B05](../V5B-Accesos/V5B-B05.dc.html) · [M](../V5B-Accesos/M-V5B-B05.dc.html) | 10 |
| E25 · Inicio personal | Personal | [V5C-C01](../V5C-Personal/V5C-C01.dc.html) · [M](../V5C-Personal/M-V5C-C01.dc.html) · [LC4-V5C-C01](../Formularios-Compactos/LC4-V5C-C01.dc.html) · [M](../Formularios-Compactos/M-LC4-V5C-C01.dc.html) | 11 |
| E26 · Mi cuenta | Personal | [V5C-C02](../V5C-Personal/V5C-C02.dc.html) · [M](../V5C-Personal/M-V5C-C02.dc.html) | 38 |
| E27 · Agregar un método | Personal | [V5C-C03](../V5C-Personal/V5C-C03.dc.html) · [M](../V5C-Personal/M-V5C-C03.dc.html) | 14 |
| E28 · Verificar un método | Personal | [V5C-C04](../V5C-Personal/V5C-C04.dc.html) · [M](../V5C-Personal/M-V5C-C04.dc.html) | 18 |
| E29 · Administrar métodos | Personal | [V5C-C05](../V5C-Personal/V5C-C05.dc.html) · [M](../V5C-Personal/M-V5C-C05.dc.html) | 21 |
| E30 · Borrar mi cuenta | Personal | [V5C-C06](../V5C-Personal/V5C-C06.dc.html) · [M](../V5C-Personal/M-V5C-C06.dc.html) | 11 |
| E31 · Asistente personal | Personal | [V5C-C07](../V5C-Personal/V5C-C07.dc.html) · [M](../V5C-Personal/M-V5C-C07.dc.html) | 36 |
| E32 · Más y perfiles | Personal | [V5C-C08](../V5C-Personal/V5C-C08.dc.html) · [M](../V5C-Personal/M-V5C-C08.dc.html) · [LC4-V5C-C08](../Formularios-Compactos/LC4-V5C-C08.dc.html) · [M](../Formularios-Compactos/M-LC4-V5C-C08.dc.html) | 14 |
| E33 · Avisos personales | Personal | [V5C-C09](../V5C-Personal/V5C-C09.dc.html) · [M](../V5C-Personal/M-V5C-C09.dc.html) · [LC3-V5C-C09](../Comunicacion-Compacta/LC3-V5C-C09.dc.html) · [M](../Comunicacion-Compacta/M-LC3-V5C-C09.dc.html) | 13 |
| E34 · Portada | Público | [V5D-D01](../V5D-Publico/V5D-D01.dc.html) · [M](../V5D-Publico/M-V5D-D01.dc.html) | 12 |
| E35 · Directorio de empresas | Público | [V5D-D02](../V5D-Publico/V5D-D02.dc.html) · [M](../V5D-Publico/M-V5D-D02.dc.html) · [LC4-V5D-D02](../Formularios-Compactos/LC4-V5D-D02.dc.html) · [M](../Formularios-Compactos/M-LC4-V5D-D02.dc.html) | 20 |
| E36 · Página de la organización | Público | [V5D-D03](../V5D-Publico/V5D-D03.dc.html) · [M](../V5D-Publico/M-V5D-D03.dc.html) | 20 |
| E37 · Documentos públicos | Público | [V5D-D04](../V5D-Publico/V5D-D04.dc.html) · [M](../V5D-Publico/M-V5D-D04.dc.html) | 14 |
| E38 · Idioma y zona personal | Personal | [V6A-A16](../V6A-Base/V6A-A16.dc.html) · [M](../V6A-Base/M-V6A-A16.dc.html) | 5 |

**Al adoptar en el producto**

- E01–E21. Usar el paisaje de Genérico para el ingreso en escritorio. Reservar el ancho móvil al formulario. Mantener independientes el canal, el acceso, el segundo factor cuando corresponda y la aceptación de términos. Recuperar una cuenta pide verificar el contacto nuevo y esperar la decisión de Plataforma.
- E22–E24 y E32. Comprobar perfil de origen, destino habilitado y regreso. Una organización suspendida no ofrece el cambio. La navegación sigue el acceso activo.
- E25–E31 y E33. Distinguir método propio, administrado y chat vinculado. Leer el aviso de respaldo no resuelve el pendiente. La exportación de E26.25 a E26.36 corresponde a V5C 34–45 y conserva el rótulo de diseño previsto, sin ruta vigente.
- E34–E37. La portada mantiene ambas acciones visibles en el primer encuadre móvil. El directorio conserva la búsqueda. Mostrar solo datos publicados en el subdominio y conservar el origen al consultar Privacidad. La lectura no registra aceptación.
- E38. La preferencia de idioma y zona del titular es independiente de la configuración de Organización.

La [decisión de V7F](#cierre-visual-de-v7f) cubre 146 parejas.

## Cierre visual de V7F

**Decisión 333 · 19/12/2026.** Se aprueban en Genérico 146 parejas de WhatsApp, Asistente e integraciones. Componer el marco de la decisión 328 con los lienzos enlazados. M abre la fuente de celular. En las 19 tareas con dos fuentes, la compacta define la vista principal y la otra aporta los estados funcionales. Las otras tres marcas mantienen sus referencias y quedan para contraste en producto.

**Recorrido F001–F146.** Cada tamaño reúne 1.083 situaciones originales, 19 listas compactas, 18 variantes con menos acciones, 18 menús y 19 detalles. Abrir el nombre y el menú del mismo registro. F032 solo permite consultar. El regreso conserva búsqueda, pestaña y posición de la lista. Mantener separados los accesos al cambiar de perfil.

| Caso | Acceso | Fuentes | Situaciones por tamaño |
| --- | --- | --- | ---: |
| F001 · Integraciones | Plataforma | [V2B-Integraciones](../V2B-Empresas/V2B-Integraciones.dc.html) · [M](../V2B-Empresas/M-V2B-Integraciones.dc.html) · [LC4-V2B-Integraciones](../Formularios-Compactos/LC4-V2B-Integraciones.dc.html) · [M](../Formularios-Compactos/M-LC4-V2B-Integraciones.dc.html) | 11 |
| F002 · Consultas | Plataforma | [V2F-Consultas](../V2F-WhatsApp/V2F-Consultas.dc.html) · [M](../V2F-WhatsApp/M-V2F-Consultas.dc.html) · [LC3-V2F-Consultas](../Comunicacion-Compacta/LC3-V2F-Consultas.dc.html) · [M](../Comunicacion-Compacta/M-LC3-V2F-Consultas.dc.html) | 11 |
| F003 · Filtros de consultas | Plataforma | [V2F-Filtros](../V2F-WhatsApp/V2F-Filtros.dc.html) · [M](../V2F-WhatsApp/M-V2F-Filtros.dc.html) | 5 |
| F004 · Tomar una consulta | Plataforma | [V2F-Tomar](../V2F-WhatsApp/V2F-Tomar.dc.html) · [M](../V2F-WhatsApp/M-V2F-Tomar.dc.html) | 5 |
| F005 · Responder y dejar notas | Plataforma | [V2F-Responder](../V2F-WhatsApp/V2F-Responder.dc.html) · [M](../V2F-WhatsApp/M-V2F-Responder.dc.html) | 8 |
| F006 · Acciones del chat | Plataforma | [V2F-Acciones](../V2F-WhatsApp/V2F-Acciones.dc.html) · [M](../V2F-WhatsApp/M-V2F-Acciones.dc.html) | 5 |
| F007 · Pasar una consulta | Plataforma | [V2F-Pasar](../V2F-WhatsApp/V2F-Pasar.dc.html) · [M](../V2F-WhatsApp/M-V2F-Pasar.dc.html) | 6 |
| F008 · Ventana cerrada | Plataforma | [V2F-Ventana](../V2F-WhatsApp/V2F-Ventana.dc.html) · [M](../V2F-WhatsApp/M-V2F-Ventana.dc.html) | 8 |
| F009 · Envío sin confirmar | Plataforma | [V2F-Entrega](../V2F-WhatsApp/V2F-Entrega.dc.html) · [M](../V2F-WhatsApp/M-V2F-Entrega.dc.html) | 11 |
| F010 · Número de Plataforma | Plataforma | [V2F-Numero](../V2F-WhatsApp/V2F-Numero.dc.html) · [M](../V2F-WhatsApp/M-V2F-Numero.dc.html) | 6 |
| F011 · Atención de consultas | Plataforma | [V2F-Atencion](../V2F-WhatsApp/V2F-Atencion.dc.html) · [M](../V2F-WhatsApp/M-V2F-Atencion.dc.html) | 5 |
| F012 · Medio de pago y consumo | Plataforma | [V2F-Pago](../V2F-WhatsApp/V2F-Pago.dc.html) · [M](../V2F-WhatsApp/M-V2F-Pago.dc.html) | 5 |
| F013 · Reconectar el número | Plataforma | [V2F-Reconectar](../V2F-WhatsApp/V2F-Reconectar.dc.html) · [M](../V2F-WhatsApp/M-V2F-Reconectar.dc.html) | 6 |
| F014 · Primer número | Plataforma | [V2F-PrimerNumero](../V2F-WhatsApp/V2F-PrimerNumero.dc.html) · [M](../V2F-WhatsApp/M-V2F-PrimerNumero.dc.html) | 3 |
| F015 · Conectar con Meta | Plataforma | [V2F-Meta](../V2F-WhatsApp/V2F-Meta.dc.html) · [M](../V2F-WhatsApp/M-V2F-Meta.dc.html) | 5 |
| F016 · Reemplazar el número | Plataforma | [V2F-Reemplazar](../V2F-WhatsApp/V2F-Reemplazar.dc.html) · [M](../V2F-WhatsApp/M-V2F-Reemplazar.dc.html) | 3 |
| F017 · Resultado de conexión | Plataforma | [V2F-Conexion](../V2F-WhatsApp/V2F-Conexion.dc.html) · [M](../V2F-WhatsApp/M-V2F-Conexion.dc.html) | 5 |
| F018 · Bot de Plataforma | Plataforma | [V2F-Bot](../V2F-WhatsApp/V2F-Bot.dc.html) · [M](../V2F-WhatsApp/M-V2F-Bot.dc.html) | 6 |
| F019 · Bienvenida y horarios | Plataforma | [V2F-Horarios](../V2F-WhatsApp/V2F-Horarios.dc.html) · [M](../V2F-WhatsApp/M-V2F-Horarios.dc.html) | 6 |
| F020 · Opciones del menú | Plataforma | [V2F-Opcion](../V2F-WhatsApp/V2F-Opcion.dc.html) · [M](../V2F-WhatsApp/M-V2F-Opcion.dc.html) | 8 |
| F021 · Recorrido del bot | Plataforma | [V2F-Recorrido](../V2F-WhatsApp/V2F-Recorrido.dc.html) · [M](../V2F-WhatsApp/M-V2F-Recorrido.dc.html) | 7 |
| F022 · Equipos | Plataforma | [V2F-Equipos](../V2F-WhatsApp/V2F-Equipos.dc.html) · [M](../V2F-WhatsApp/M-V2F-Equipos.dc.html) · [LC3-V2F-Equipos](../Comunicacion-Compacta/LC3-V2F-Equipos.dc.html) · [M](../Comunicacion-Compacta/M-LC3-V2F-Equipos.dc.html) | 10 |
| F023 · Crear equipo | Plataforma | [V2F-CrearEquipo](../V2F-WhatsApp/V2F-CrearEquipo.dc.html) · [M](../V2F-WhatsApp/M-V2F-CrearEquipo.dc.html) | 5 |
| F024 · Editar equipo | Plataforma | [V2F-EditarEquipo](../V2F-WhatsApp/V2F-EditarEquipo.dc.html) · [M](../V2F-WhatsApp/M-V2F-EditarEquipo.dc.html) | 6 |
| F025 · Borrar equipo | Plataforma | [V2F-BorrarEquipo](../V2F-WhatsApp/V2F-BorrarEquipo.dc.html) · [M](../V2F-WhatsApp/M-V2F-BorrarEquipo.dc.html) | 4 |
| F026 · Plantillas para consultas | Plataforma | [V2F-Plantillas](../V2F-WhatsApp/V2F-Plantillas.dc.html) · [M](../V2F-WhatsApp/M-V2F-Plantillas.dc.html) · [LC3-V2F-Plantillas](../Comunicacion-Compacta/LC3-V2F-Plantillas.dc.html) · [M](../Comunicacion-Compacta/M-LC3-V2F-Plantillas.dc.html) | 11 |
| F027 · Nueva plantilla | Plataforma | [V2F-CrearPlantilla](../V2F-WhatsApp/V2F-CrearPlantilla.dc.html) · [M](../V2F-WhatsApp/M-V2F-CrearPlantilla.dc.html) | 5 |
| F028 · Variables y vista previa | Plataforma | [V2F-Variables](../V2F-WhatsApp/V2F-Variables.dc.html) · [M](../V2F-WhatsApp/M-V2F-Variables.dc.html) | 4 |
| F029 · Revisión de Meta | Plataforma | [V2F-EnRevision](../V2F-WhatsApp/V2F-EnRevision.dc.html) · [M](../V2F-WhatsApp/M-V2F-EnRevision.dc.html) | 6 |
| F030 · Plantilla rechazada | Plataforma | [V2F-Rechazo](../V2F-WhatsApp/V2F-Rechazo.dc.html) · [M](../V2F-WhatsApp/M-V2F-Rechazo.dc.html) | 3 |
| F031 · Eliminar plantilla | Plataforma | [V2F-BorrarPlantilla](../V2F-WhatsApp/V2F-BorrarPlantilla.dc.html) · [M](../V2F-WhatsApp/M-V2F-BorrarPlantilla.dc.html) | 4 |
| F032 · Plantillas del sistema | Plataforma | [V2F-Sistema](../V2F-WhatsApp/V2F-Sistema.dc.html) · [M](../V2F-WhatsApp/M-V2F-Sistema.dc.html) · [LC3-V2F-Sistema](../Comunicacion-Compacta/LC3-V2F-Sistema.dc.html) · [M](../Comunicacion-Compacta/M-LC3-V2F-Sistema.dc.html) | 6 |
| F033 · Detalle del sistema | Plataforma | [V2F-Detalle](../V2F-WhatsApp/V2F-Detalle.dc.html) · [M](../V2F-WhatsApp/M-V2F-Detalle.dc.html) | 4 |
| F034 · Inicio con Asistente | Organización | [V2G-Inicio](../V2G-Asistente/V2G-Inicio.dc.html) · [M](../V2G-Asistente/M-V2G-Inicio.dc.html) | 7 |
| F035 · Primera consulta | Organización | [V2G-Consentimiento](../V2G-Asistente/V2G-Consentimiento.dc.html) · [M](../V2G-Asistente/M-V2G-Consentimiento.dc.html) | 4 |
| F036 · Consultas rápidas | Organización | [V2G-Rapidas](../V2G-Asistente/V2G-Rapidas.dc.html) · [M](../V2G-Asistente/M-V2G-Rapidas.dc.html) | 6 |
| F037 · Conversación y respuesta | Organización | [V2G-Respuesta](../V2G-Asistente/V2G-Respuesta.dc.html) · [M](../V2G-Asistente/M-V2G-Respuesta.dc.html) | 9 |
| F038 · Historial de conversaciones | Organización | [V2G-Historial](../V2G-Asistente/V2G-Historial.dc.html) · [M](../V2G-Asistente/M-V2G-Historial.dc.html) · [LC3-V2G-Historial](../Comunicacion-Compacta/LC3-V2G-Historial.dc.html) · [M](../Comunicacion-Compacta/M-LC3-V2G-Historial.dc.html) | 11 |
| F039 · Acciones y nombre | Organización | [V2G-Nombre](../V2G-Asistente/V2G-Nombre.dc.html) · [M](../V2G-Asistente/M-V2G-Nombre.dc.html) | 4 |
| F040 · Guardar y exportar | Organización | [V2G-Exportar](../V2G-Asistente/V2G-Exportar.dc.html) · [M](../V2G-Asistente/M-V2G-Exportar.dc.html) | 5 |
| F041 · Borrar conversación | Organización | [V2G-Borrar](../V2G-Asistente/V2G-Borrar.dc.html) · [M](../V2G-Asistente/M-V2G-Borrar.dc.html) | 4 |
| F042 · Adjuntar archivos | Organización | [V2G-Adjuntos](../V2G-Asistente/V2G-Adjuntos.dc.html) · [M](../V2G-Asistente/M-V2G-Adjuntos.dc.html) | 10 |
| F043 · Audio y transcripción | Organización | [V2G-Audio](../V2G-Asistente/V2G-Audio.dc.html) · [M](../V2G-Asistente/M-V2G-Audio.dc.html) | 6 |
| F044 · Reporte de Organización | Organización | [V2G-Reporte](../V2G-Asistente/V2G-Reporte.dc.html) · [M](../V2G-Asistente/M-V2G-Reporte.dc.html) | 8 |
| F045 · Propuesta para revisar | Organización | [V2G-Propuesta](../V2G-Asistente/V2G-Propuesta.dc.html) · [M](../V2G-Asistente/M-V2G-Propuesta.dc.html) | 5 |
| F046 · Configuración de Organización | Organización | [V2G-Configuracion](../V2G-Asistente/V2G-Configuracion.dc.html) · [M](../V2G-Asistente/M-V2G-Configuracion.dc.html) | 5 |
| F047 · Elección de clave | Organización | [V2G-Clave](../V2G-Asistente/V2G-Clave.dc.html) · [M](../V2G-Asistente/M-V2G-Clave.dc.html) | 4 |
| F048 · Clave propia y proveedor | Organización | [V2G-Propia](../V2G-Asistente/V2G-Propia.dc.html) · [M](../V2G-Asistente/M-V2G-Propia.dc.html) | 8 |
| F049 · Modelo y esfuerzo | Organización | [V2G-Modelo](../V2G-Asistente/V2G-Modelo.dc.html) · [M](../V2G-Asistente/M-V2G-Modelo.dc.html) | 6 |
| F050 · Uso por día | Organización | [V2G-Dia](../V2G-Asistente/V2G-Dia.dc.html) · [M](../V2G-Asistente/M-V2G-Dia.dc.html) | 5 |
| F051 · Uso por persona | Organización | [V2G-Persona](../V2G-Asistente/V2G-Persona.dc.html) · [M](../V2G-Asistente/M-V2G-Persona.dc.html) | 4 |
| F052 · Tope mensual | Organización | [V2G-Presupuesto](../V2G-Asistente/V2G-Presupuesto.dc.html) · [M](../V2G-Asistente/M-V2G-Presupuesto.dc.html) | 4 |
| F053 · Cupo diario y espera | Organización | [V2G-Cupo](../V2G-Asistente/V2G-Cupo.dc.html) · [M](../V2G-Asistente/M-V2G-Cupo.dc.html) | 6 |
| F054 · Inicio del operador | Plataforma | [V2G-Operador](../V2G-Asistente/V2G-Operador.dc.html) · [M](../V2G-Asistente/M-V2G-Operador.dc.html) | 6 |
| F055 · Lecturas de Plataforma | Plataforma | [V2G-Lecturas](../V2G-Asistente/V2G-Lecturas.dc.html) · [M](../V2G-Asistente/M-V2G-Lecturas.dc.html) | 6 |
| F056 · Historial del operador | Plataforma | [V2G-HistorialOperador](../V2G-Asistente/V2G-HistorialOperador.dc.html) · [M](../V2G-Asistente/M-V2G-HistorialOperador.dc.html) · [LC3-V2G-HistorialOperador](../Comunicacion-Compacta/LC3-V2G-HistorialOperador.dc.html) · [M](../Comunicacion-Compacta/M-LC3-V2G-HistorialOperador.dc.html) | 10 |
| F057 · Límites del operador | Plataforma | [V2G-CupoOperador](../V2G-Asistente/V2G-CupoOperador.dc.html) · [M](../V2G-Asistente/M-V2G-CupoOperador.dc.html) | 7 |
| F058 · Configuración global | Plataforma | [V2G-Global](../V2G-Asistente/V2G-Global.dc.html) · [M](../V2G-Asistente/M-V2G-Global.dc.html) | 10 |
| F059 · Modelos permitidos | Plataforma | [V2G-Permitidos](../V2G-Asistente/V2G-Permitidos.dc.html) · [M](../V2G-Asistente/M-V2G-Permitidos.dc.html) | 5 |
| F060 · Presupuestos y concurrencia | Plataforma | [V2G-Limites](../V2G-Asistente/V2G-Limites.dc.html) · [M](../V2G-Asistente/M-V2G-Limites.dc.html) | 5 |
| F061 · WhatsApp y retención | Plataforma | [V2G-Retencion](../V2G-Asistente/V2G-Retencion.dc.html) · [M](../V2G-Asistente/M-V2G-Retencion.dc.html) | 4 |
| F062 · Catálogo de modelos | Plataforma | [V2G-Catalogo](../V2G-Asistente/V2G-Catalogo.dc.html) · [M](../V2G-Asistente/M-V2G-Catalogo.dc.html) | 5 |
| F063 · Agregar o editar modelo | Plataforma | [V2G-Editor](../V2G-Asistente/V2G-Editor.dc.html) · [M](../V2G-Asistente/M-V2G-Editor.dc.html) | 5 |
| F064 · Capacidades y esfuerzos | Plataforma | [V2G-Capacidades](../V2G-Asistente/V2G-Capacidades.dc.html) · [M](../V2G-Asistente/M-V2G-Capacidades.dc.html) | 4 |
| F065 · Tokens, caché y contexto largo | Plataforma | [V2G-Tokens](../V2G-Asistente/V2G-Tokens.dc.html) · [M](../V2G-Asistente/M-V2G-Tokens.dc.html) | 7 |
| F066 · Consumo de Plataforma | Plataforma | [V2G-Consumo](../V2G-Asistente/V2G-Consumo.dc.html) · [M](../V2G-Asistente/M-V2G-Consumo.dc.html) | 4 |
| F067 · Lectura de costos por clave | Plataforma | [V2G-Costos](../V2G-Asistente/V2G-Costos.dc.html) · [M](../V2G-Asistente/M-V2G-Costos.dc.html) | 4 |
| F068 · Uso sin configuración | Plataforma | [V2G-Consulta](../V2G-Asistente/V2G-Consulta.dc.html) · [M](../V2G-Asistente/M-V2G-Consulta.dc.html) | 4 |
| F069 · Política de clave propia | Plataforma | [V2G-Politica](../V2G-Asistente/V2G-Politica.dc.html) · [M](../V2G-Asistente/M-V2G-Politica.dc.html) | 7 |
| F070 · Clientes y bandejas | Organización | [V3A-Clientes](../V3A-WhatsApp/V3A-Clientes.dc.html) · [M](../V3A-WhatsApp/M-V3A-Clientes.dc.html) · [LC3-V3A-Clientes](../Comunicacion-Compacta/LC3-V3A-Clientes.dc.html) · [M](../Comunicacion-Compacta/M-LC3-V3A-Clientes.dc.html) | 11 |
| F071 · Internos | Organización | [V3A-Internos](../V3A-WhatsApp/V3A-Internos.dc.html) · [M](../V3A-WhatsApp/M-V3A-Internos.dc.html) · [LC3-V3A-Internos](../Comunicacion-Compacta/LC3-V3A-Internos.dc.html) · [M](../Comunicacion-Compacta/M-LC3-V3A-Internos.dc.html) | 9 |
| F072 · Filtros y sin tomar | Organización | [V3A-Filtros](../V3A-WhatsApp/V3A-Filtros.dc.html) · [M](../V3A-WhatsApp/M-V3A-Filtros.dc.html) | 5 |
| F073 · Conversación de cliente | Organización | [V3A-Chat](../V3A-WhatsApp/V3A-Chat.dc.html) · [M](../V3A-WhatsApp/M-V3A-Chat.dc.html) | 7 |
| F074 · Responder y adjuntar | Organización | [V3A-Respuesta](../V3A-WhatsApp/V3A-Respuesta.dc.html) · [M](../V3A-WhatsApp/M-V3A-Respuesta.dc.html) | 9 |
| F075 · Nota interna | Organización | [V3A-Nota](../V3A-WhatsApp/V3A-Nota.dc.html) · [M](../V3A-WhatsApp/M-V3A-Nota.dc.html) | 3 |
| F076 · Pasar la conversación | Organización | [V3A-Pasar](../V3A-WhatsApp/V3A-Pasar.dc.html) · [M](../V3A-WhatsApp/M-V3A-Pasar.dc.html) | 7 |
| F077 · Atención con Asistente | Organización | [V3A-Asistente](../V3A-WhatsApp/V3A-Asistente.dc.html) · [M](../V3A-WhatsApp/M-V3A-Asistente.dc.html) | 5 |
| F078 · Ventana de 24 horas | Organización | [V3A-Ventana](../V3A-WhatsApp/V3A-Ventana.dc.html) · [M](../V3A-WhatsApp/M-V3A-Ventana.dc.html) | 3 |
| F079 · Plantilla para el chat | Organización | [V3A-PlantillaChat](../V3A-WhatsApp/V3A-PlantillaChat.dc.html) · [M](../V3A-WhatsApp/M-V3A-PlantillaChat.dc.html) | 5 |
| F080 · Enviar un formulario | Organización | [V3A-Formulario](../V3A-WhatsApp/V3A-Formulario.dc.html) · [M](../V3A-WhatsApp/M-V3A-Formulario.dc.html) | 4 |
| F081 · Retomar o enviar Flow | Organización | [V3A-Retomar](../V3A-WhatsApp/V3A-Retomar.dc.html) · [M](../V3A-WhatsApp/M-V3A-Retomar.dc.html) | 21 |
| F082 · Contactos | Organización | [V3A-Contactos](../V3A-WhatsApp/V3A-Contactos.dc.html) · [M](../V3A-WhatsApp/M-V3A-Contactos.dc.html) · [LC3-V3A-Contactos](../Comunicacion-Compacta/LC3-V3A-Contactos.dc.html) · [M](../Comunicacion-Compacta/M-LC3-V3A-Contactos.dc.html) | 10 |
| F083 · Ficha del contacto | Organización | [V3A-Contacto](../V3A-WhatsApp/V3A-Contacto.dc.html) · [M](../V3A-WhatsApp/M-V3A-Contacto.dc.html) | 4 |
| F084 · Editar contacto | Organización | [V3A-EditarContacto](../V3A-WhatsApp/V3A-EditarContacto.dc.html) · [M](../V3A-WhatsApp/M-V3A-EditarContacto.dc.html) | 6 |
| F085 · Importar contactos | Organización | [V3A-Importar](../V3A-WhatsApp/V3A-Importar.dc.html) · [M](../V3A-WhatsApp/M-V3A-Importar.dc.html) | 6 |
| F086 · Difusiones | Organización | [V3A-Difusiones](../V3A-WhatsApp/V3A-Difusiones.dc.html) · [M](../V3A-WhatsApp/M-V3A-Difusiones.dc.html) · [LC3-V3A-Difusiones](../Comunicacion-Compacta/LC3-V3A-Difusiones.dc.html) · [M](../Comunicacion-Compacta/M-LC3-V3A-Difusiones.dc.html) | 11 |
| F087 · Nueva difusión | Organización | [V3A-NuevaDifusion](../V3A-WhatsApp/V3A-NuevaDifusion.dc.html) · [M](../V3A-WhatsApp/M-V3A-NuevaDifusion.dc.html) | 6 |
| F088 · Programar y confirmar | Organización | [V3A-Programar](../V3A-WhatsApp/V3A-Programar.dc.html) · [M](../V3A-WhatsApp/M-V3A-Programar.dc.html) | 6 |
| F089 · Resultados y recuperación | Organización | [V3A-Resultados](../V3A-WhatsApp/V3A-Resultados.dc.html) · [M](../V3A-WhatsApp/M-V3A-Resultados.dc.html) | 7 |
| F090 · Números de la organización | Organización | [V3A-Numeros](../V3A-WhatsApp/V3A-Numeros.dc.html) · [M](../V3A-WhatsApp/M-V3A-Numeros.dc.html) · [LC3-V3A-Numeros](../Comunicacion-Compacta/LC3-V3A-Numeros.dc.html) · [M](../Comunicacion-Compacta/M-LC3-V3A-Numeros.dc.html) | 9 |
| F091 · Primer número | Organización | [V3A-PrimerNumero](../V3A-WhatsApp/V3A-PrimerNumero.dc.html) · [M](../V3A-WhatsApp/M-V3A-PrimerNumero.dc.html) | 2 |
| F092 · Conectar un número | Organización | [V3A-Conectar](../V3A-WhatsApp/V3A-Conectar.dc.html) · [M](../V3A-WhatsApp/M-V3A-Conectar.dc.html) | 12 |
| F093 · Autorización en Meta | Organización | [V3A-Meta](../V3A-WhatsApp/V3A-Meta.dc.html) · [M](../V3A-WhatsApp/M-V3A-Meta.dc.html) | 8 |
| F094 · Coexistencia | Organización | [V3A-Coexistencia](../V3A-WhatsApp/V3A-Coexistencia.dc.html) · [M](../V3A-WhatsApp/M-V3A-Coexistencia.dc.html) | 8 |
| F095 · Asignación y desconexión | Organización | [V3A-Asignacion](../V3A-WhatsApp/V3A-Asignacion.dc.html) · [M](../V3A-WhatsApp/M-V3A-Asignacion.dc.html) | 5 |
| F096 · Medio de pago y calidad | Organización | [V3A-Pago](../V3A-WhatsApp/V3A-Pago.dc.html) · [M](../V3A-WhatsApp/M-V3A-Pago.dc.html) | 6 |
| F097 · Reconectar | Organización | [V3A-Reconectar](../V3A-WhatsApp/V3A-Reconectar.dc.html) · [M](../V3A-WhatsApp/M-V3A-Reconectar.dc.html) | 4 |
| F098 · Bot por número | Organización | [V3A-Bot](../V3A-WhatsApp/V3A-Bot.dc.html) · [M](../V3A-WhatsApp/M-V3A-Bot.dc.html) | 7 |
| F099 · Horario y mensajes | Organización | [V3A-Horarios](../V3A-WhatsApp/V3A-Horarios.dc.html) · [M](../V3A-WhatsApp/M-V3A-Horarios.dc.html) | 4 |
| F100 · Opción del menú | Organización | [V3A-Opcion](../V3A-WhatsApp/V3A-Opcion.dc.html) · [M](../V3A-WhatsApp/M-V3A-Opcion.dc.html) | 5 |
| F101 · Recorrido del bot | Organización | [V3A-Recorrido](../V3A-WhatsApp/V3A-Recorrido.dc.html) · [M](../V3A-WhatsApp/M-V3A-Recorrido.dc.html) | 4 |
| F102 · Equipos | Organización | [V3A-Equipos](../V3A-WhatsApp/V3A-Equipos.dc.html) · [M](../V3A-WhatsApp/M-V3A-Equipos.dc.html) · [LC3-V3A-Equipos](../Comunicacion-Compacta/LC3-V3A-Equipos.dc.html) · [M](../Comunicacion-Compacta/M-LC3-V3A-Equipos.dc.html) | 9 |
| F103 · Crear o editar equipo | Organización | [V3A-Equipo](../V3A-WhatsApp/V3A-Equipo.dc.html) · [M](../V3A-WhatsApp/M-V3A-Equipo.dc.html) | 6 |
| F104 · Eliminar equipo | Organización | [V3A-EliminarEquipo](../V3A-WhatsApp/V3A-EliminarEquipo.dc.html) · [M](../V3A-WhatsApp/M-V3A-EliminarEquipo.dc.html) | 3 |
| F105 · Conservación y sesiones | Organización | [V3A-Conservacion](../V3A-WhatsApp/V3A-Conservacion.dc.html) · [M](../V3A-WhatsApp/M-V3A-Conservacion.dc.html) | 5 |
| F106 · Plantillas de organización | Organización | [V3A-Plantillas](../V3A-WhatsApp/V3A-Plantillas.dc.html) · [M](../V3A-WhatsApp/M-V3A-Plantillas.dc.html) · [LC3-V3A-Plantillas](../Comunicacion-Compacta/LC3-V3A-Plantillas.dc.html) · [M](../Comunicacion-Compacta/M-LC3-V3A-Plantillas.dc.html) | 9 |
| F107 · Crear plantilla | Organización | [V3A-CrearPlantilla](../V3A-WhatsApp/V3A-CrearPlantilla.dc.html) · [M](../V3A-WhatsApp/M-V3A-CrearPlantilla.dc.html) | 6 |
| F108 · Vista previa y baja | Organización | [V3A-VistaPrevia](../V3A-WhatsApp/V3A-VistaPrevia.dc.html) · [M](../V3A-WhatsApp/M-V3A-VistaPrevia.dc.html) | 3 |
| F109 · Revisión de la plantilla | Organización | [V3A-Revision](../V3A-WhatsApp/V3A-Revision.dc.html) · [M](../V3A-WhatsApp/M-V3A-Revision.dc.html) | 4 |
| F110 · Invitar por teléfono | Organización | [V3A-Telefonos](../V3A-WhatsApp/V3A-Telefonos.dc.html) · [M](../V3A-WhatsApp/M-V3A-Telefonos.dc.html) | 5 |
| F111 · Revisión de invitaciones | Organización | [V3A-Invitaciones](../V3A-WhatsApp/V3A-Invitaciones.dc.html) · [M](../V3A-WhatsApp/M-V3A-Invitaciones.dc.html) | 6 |
| F112 · Mensajes personales | Personal | [V3A-Mensajes](../V3A-WhatsApp/V3A-Mensajes.dc.html) · [M](../V3A-WhatsApp/M-V3A-Mensajes.dc.html) · [LC3-V3A-Mensajes](../Comunicacion-Compacta/LC3-V3A-Mensajes.dc.html) · [M](../Comunicacion-Compacta/M-LC3-V3A-Mensajes.dc.html) | 8 |
| F113 · Conversación personal | Personal | [V3A-Mensaje](../V3A-WhatsApp/V3A-Mensaje.dc.html) · [M](../V3A-WhatsApp/M-V3A-Mensaje.dc.html) | 4 |
| F114 · Entradas pendientes | Organización | [V3A-Pendientes](../V3A-WhatsApp/V3A-Pendientes.dc.html) · [M](../V3A-WhatsApp/M-V3A-Pendientes.dc.html) | 21 |
| F115 · Responder un pendiente | Organización | [V3A-ResponderPendiente](../V3A-WhatsApp/V3A-ResponderPendiente.dc.html) · [M](../V3A-WhatsApp/M-V3A-ResponderPendiente.dc.html) | 3 |
| F116 · Descartar un pendiente | Organización | [V3A-Descartar](../V3A-WhatsApp/V3A-Descartar.dc.html) · [M](../V3A-WhatsApp/M-V3A-Descartar.dc.html) | 3 |
| F117 · Propuesta del Asistente | Organización | [V3A-Propuesta](../V3A-WhatsApp/V3A-Propuesta.dc.html) · [M](../V3A-WhatsApp/M-V3A-Propuesta.dc.html) | 9 |
| F118 · Invitación propuesta | Organización | [V3A-Invitar](../V3A-WhatsApp/V3A-Invitar.dc.html) · [M](../V3A-WhatsApp/M-V3A-Invitar.dc.html) | 6 |
| F119 · Cambio de roles | Organización | [V3A-Miembro](../V3A-WhatsApp/V3A-Miembro.dc.html) · [M](../V3A-WhatsApp/M-V3A-Miembro.dc.html) | 3 |
| F120 · Quitar de la organización | Organización | [V3A-Quitar](../V3A-WhatsApp/V3A-Quitar.dc.html) · [M](../V3A-WhatsApp/M-V3A-Quitar.dc.html) | 2 |
| F121 · Nuevo rol propuesto | Organización | [V3A-CrearRol](../V3A-WhatsApp/V3A-CrearRol.dc.html) · [M](../V3A-WhatsApp/M-V3A-CrearRol.dc.html) | 4 |
| F122 · Cambio de permisos | Organización | [V3A-Rol](../V3A-WhatsApp/V3A-Rol.dc.html) · [M](../V3A-WhatsApp/M-V3A-Rol.dc.html) | 3 |
| F123 · Dar de baja un rol | Organización | [V3A-BajaRol](../V3A-WhatsApp/V3A-BajaRol.dc.html) · [M](../V3A-WhatsApp/M-V3A-BajaRol.dc.html) | 3 |
| F124 · Reporte del Asistente | Organización | [V3A-Reporte](../V3A-WhatsApp/V3A-Reporte.dc.html) · [M](../V3A-WhatsApp/M-V3A-Reporte.dc.html) | 9 |
| F125 · Chats de clientes | Organización | [V6A-A08](../V6A-Base/V6A-A08.dc.html) · [M](../V6A-Base/M-V6A-A08.dc.html) | 11 |
| F126 · Consultas de Plataforma | Plataforma | [V6A-A09](../V6A-Base/V6A-A09.dc.html) · [M](../V6A-Base/M-V6A-A09.dc.html) | 11 |
| F127 · Resultados de difusión | Organización | [V6A-A10](../V6A-Base/V6A-A10.dc.html) · [M](../V6A-Base/M-V6A-A10.dc.html) | 3 |
| F128 · Configuración de WhatsApp | Organización | [V6A-A12](../V6A-Base/V6A-A12.dc.html) · [M](../V6A-Base/M-V6A-A12.dc.html) | 10 |
| F129 · Asistente de la organización | Organización | [V6A-A13](../V6A-Base/V6A-A13.dc.html) · [M](../V6A-Base/M-V6A-A13.dc.html) | 3 |
| F130 · Asistente personal | Personal | [V6A-A14](../V6A-Base/V6A-A14.dc.html) · [M](../V6A-Base/M-V6A-A14.dc.html) | 3 |
| F131 · Asistente de Plataforma | Plataforma | [V6A-A15](../V6A-Base/V6A-A15.dc.html) · [M](../V6A-Base/M-V6A-A15.dc.html) | 2 |
| F132 · Fuera de horario | Organización | [V6A-A18](../V6A-Base/V6A-A18.dc.html) · [M](../V6A-Base/M-V6A-A18.dc.html) | 5 |
| F133 · Difusiones | Organización | [V6A-A20](../V6A-Base/V6A-A20.dc.html) · [M](../V6A-Base/M-V6A-A20.dc.html) · [LC3-V6A-A20](../Comunicacion-Compacta/LC3-V6A-A20.dc.html) · [M](../Comunicacion-Compacta/M-LC3-V6A-A20.dc.html) | 14 |
| F134 · Vigencias y conservación | Plataforma | [V6C-C01](../V6C-MCP/V6C-C01.dc.html) · [M](../V6C-MCP/M-V6C-C01.dc.html) | 14 |
| F135 · Integraciones | Organización | [V6C-C02](../V6C-MCP/V6C-C02.dc.html) · [M](../V6C-MCP/M-V6C-C02.dc.html) · [LC4-V6C-C02](../Formularios-Compactos/LC4-V6C-C02.dc.html) · [M](../Formularios-Compactos/M-LC4-V6C-C02.dc.html) | 23 |
| F136 · Nueva integración | Organización | [V6C-C03](../V6C-MCP/V6C-C03.dc.html) · [M](../V6C-MCP/M-V6C-C03.dc.html) | 17 |
| F137 · Entrega del secreto | Organización | [V6C-C04](../V6C-MCP/V6C-C04.dc.html) · [M](../V6C-MCP/M-V6C-C04.dc.html) | 9 |
| F138 · Rotar el secreto | Organización | [V6C-C05](../V6C-MCP/V6C-C05.dc.html) · [M](../V6C-MCP/M-V6C-C05.dc.html) | 12 |
| F139 · Dar de baja | Organización | [V6C-C06](../V6C-MCP/V6C-C06.dc.html) · [M](../V6C-MCP/M-V6C-C06.dc.html) | 9 |
| F140 · Detalle y comentarios | Organización | [V6C-C07](../V6C-MCP/V6C-C07.dc.html) · [M](../V6C-MCP/M-V6C-C07.dc.html) | 18 |
| F141 · Asistencia a organizaciones | Plataforma | [V6C-C11](../V6C-MCP/V6C-C11.dc.html) · [M](../V6C-MCP/M-V6C-C11.dc.html) · [LC4-V6C-C11](../Formularios-Compactos/LC4-V6C-C11.dc.html) · [M](../Formularios-Compactos/M-LC4-V6C-C11.dc.html) | 45 |
| F142 · Avisos de vencimiento | Organización | [V6C-C12](../V6C-MCP/V6C-C12.dc.html) · [M](../V6C-MCP/M-V6C-C12.dc.html) · [LC2-V6C-C12](../Actividad-Compacta/LC2-V6C-C12.dc.html) · [M](../Actividad-Compacta/M-LC2-V6C-C12.dc.html) | 18 |
| F143 · Permisos del rol | Organización | [V6C-C13](../V6C-MCP/V6C-C13.dc.html) · [M](../V6C-MCP/M-V6C-C13.dc.html) | 15 |
| F144 · Cuenta de Plataforma | Plataforma | [V6C-C14](../V6C-MCP/V6C-C14.dc.html) · [M](../V6C-MCP/M-V6C-C14.dc.html) | 31 |
| F145 · Proveedor y consumo | Organización | [V6D-D01](../V6D-IA/V6D-D01.dc.html) · [M](../V6D-IA/M-V6D-D01.dc.html) | 59 |
| F146 · Catálogo de modelos | Plataforma | [V6D-D02](../V6D-IA/V6D-D02.dc.html) · [M](../V6D-IA/M-V6D-D02.dc.html) | 55 |

**Comprobaciones al adoptar en el producto**

- F001–F033. Las credenciales de la organización se administran a pedido. Separar atención de administración del canal. En Consultas, conservar la selección al tomar, derivar y regresar.
- F034–F069. El cupo diario se consulta en la conversación. La política de clave propia pertenece a la ficha de la organización. Respetar ausencia del módulo, pagador, límites y permisos vigentes.
- F070–F089. Distinguir Clientes de Internos. Confirmar destinatario, ventana y consentimiento antes de retomar o enviar un Flow, según la decisión 321.
- F090–F124. Separar las conversaciones personales de las entradas pendientes de Organización. F114–F116 conservan la resolución humana prevista por la decisión 323. La reactivación pertenece a Módulos y suscripciones.
- F125–F146. F141 requiere asistencia vigente y preserva los comentarios privados. En F143–F144 distinguir rol de Organización y permisos individuales de Plataforma. P5 y MCP saliente conservan su alcance pendiente. F145–F146 no adelantan cambios de proveedor ni de modelos de P2.

La [decisión de V7G](#cierre-visual-de-v7g) cubre las 97 parejas de Formularios.

## Cierre visual de V7G

**Decisión 334 · 19/12/2026.** Se aprueban las 97 parejas de Formularios en Genérico, escritorio y celular. Componer el marco 328 con cada pareja enlazada. M identifica el teléfono. Si hay dos fuentes, la segunda rige en la lista compacta y la primera mantiene los estados complementarios. Quedan pendientes la implementación, la verificación en producto y el contraste de la composición en las otras tres marcas.

**Recorrido G001–G097.** Por tamaño hay 1.626 situaciones de V4A–E y V4F, 19 listas compactas, 18 variantes sin acciones, 18 menús y 19 consultas. En G069 se agregan menú y detalle de una misma respuesta. Son 1.702 situaciones por dispositivo. G086 abre el aviso directamente.

| Caso | Acceso | Fuentes | Situaciones por tamaño |
| --- | --- | --- | ---: |
| G001 · A01 · Formularios | Organización | [V4A-Formularios](../V4A-Formularios/V4A-Formularios.dc.html) · [M](../V4A-Formularios/M-V4A-Formularios.dc.html) · [LC4-V4A-Formularios](../Formularios-Compactos/LC4-V4A-Formularios.dc.html) · [M](../Formularios-Compactos/M-LC4-V4A-Formularios.dc.html) | 20 |
| G002 · A02 · Menú de carpetas | Organización | [V4A-Menu](../V4A-Formularios/V4A-Menu.dc.html) · [M](../V4A-Formularios/M-V4A-Menu.dc.html) | 11 |
| G003 · A03 · Nueva carpeta | Organización | [V4A-Crear](../V4A-Formularios/V4A-Crear.dc.html) · [M](../V4A-Formularios/M-V4A-Crear.dc.html) | 13 |
| G004 · A04 · Carpetas | Organización | [V4A-Asignar](../V4A-Formularios/V4A-Asignar.dc.html) · [M](../V4A-Formularios/M-V4A-Asignar.dc.html) | 13 |
| G005 · A05 · Administrar carpetas | Organización | [V4A-Mover](../V4A-Formularios/V4A-Mover.dc.html) · [M](../V4A-Formularios/M-V4A-Mover.dc.html) | 15 |
| G006 · A06 · Abrir desde Ventas | Organización | [V4A-Entrada](../V4A-Formularios/V4A-Entrada.dc.html) · [M](../V4A-Formularios/M-V4A-Entrada.dc.html) | 12 |
| G007 · A07 · Carpetas de la organización | Organización | [V4A-Recuperar](../V4A-Formularios/V4A-Recuperar.dc.html) · [M](../V4A-Formularios/M-V4A-Recuperar.dc.html) · [LC4-V4A-Recuperar](../Formularios-Compactos/LC4-V4A-Recuperar.dc.html) · [M](../Formularios-Compactos/M-LC4-V4A-Recuperar.dc.html) | 21 |
| G008 · A08 · Catálogos | Organización | [V4A-Catalogos](../V4A-Formularios/V4A-Catalogos.dc.html) · [M](../V4A-Formularios/M-V4A-Catalogos.dc.html) · [LC4-V4A-Catalogos](../Formularios-Compactos/LC4-V4A-Catalogos.dc.html) · [M](../Formularios-Compactos/M-LC4-V4A-Catalogos.dc.html) | 19 |
| G009 · A09 · Proveedores | Organización | [V4A-Manual](../V4A-Formularios/V4A-Manual.dc.html) · [M](../V4A-Formularios/M-V4A-Manual.dc.html) | 14 |
| G010 · A10 · Origen de opciones | Organización | [V4A-Origen](../V4A-Formularios/V4A-Origen.dc.html) · [M](../V4A-Formularios/M-V4A-Origen.dc.html) | 13 |
| G011 · A11 · Campos de Proveedores | Organización | [V4A-Campos](../V4A-Formularios/V4A-Campos.dc.html) · [M](../V4A-Formularios/M-V4A-Campos.dc.html) | 13 |
| G012 · A12 · Opciones de Proveedores | Organización | [V4A-Opciones](../V4A-Formularios/V4A-Opciones.dc.html) · [M](../V4A-Formularios/M-V4A-Opciones.dc.html) | 14 |
| G013 · A13 · Importar opciones | Organización | [V4A-Importar](../V4A-Formularios/V4A-Importar.dc.html) · [M](../V4A-Formularios/M-V4A-Importar.dc.html) | 18 |
| G014 · A14 · Ordenar opciones | Organización | [V4A-Ordenar](../V4A-Formularios/V4A-Ordenar.dc.html) · [M](../V4A-Formularios/M-V4A-Ordenar.dc.html) | 11 |
| G015 · A15 · Sugerencias de catálogo | Organización | [V4A-Asistente](../V4A-Formularios/V4A-Asistente.dc.html) · [M](../V4A-Formularios/M-V4A-Asistente.dc.html) | 15 |
| G016 · A16 · Eliminar catálogo | Organización | [V4A-Eliminar](../V4A-Formularios/V4A-Eliminar.dc.html) · [M](../V4A-Formularios/M-V4A-Eliminar.dc.html) | 15 |
| G017 · A17 · Biblioteca de formularios | Organización | [V4A-Biblioteca](../V4A-Formularios/V4A-Biblioteca.dc.html) · [M](../V4A-Formularios/M-V4A-Biblioteca.dc.html) · [LC4-V4A-Biblioteca](../Formularios-Compactos/LC4-V4A-Biblioteca.dc.html) · [M](../Formularios-Compactos/M-LC4-V4A-Biblioteca.dc.html) | 16 |
| G018 · A18 · Visita a cliente | Organización | [V4A-Plantilla](../V4A-Formularios/V4A-Plantilla.dc.html) · [M](../V4A-Formularios/M-V4A-Plantilla.dc.html) | 12 |
| G019 · A19 · Crear borrador | Organización | [V4A-Borrador](../V4A-Formularios/V4A-Borrador.dc.html) · [M](../V4A-Formularios/M-V4A-Borrador.dc.html) | 16 |
| G020 · A20 · Formularios que faltan | Organización | [V4A-Faltan](../V4A-Formularios/V4A-Faltan.dc.html) · [M](../V4A-Formularios/M-V4A-Faltan.dc.html) · [LC4-V4A-Faltan](../Formularios-Compactos/LC4-V4A-Faltan.dc.html) · [M](../Formularios-Compactos/M-LC4-V4A-Faltan.dc.html) | 17 |
| G021 · A21 · Datos de las personas | Organización | [V4A-Datos](../V4A-Formularios/V4A-Datos.dc.html) · [M](../V4A-Formularios/M-V4A-Datos.dc.html) · [LC4-V4A-Datos](../Formularios-Compactos/LC4-V4A-Datos.dc.html) · [M](../Formularios-Compactos/M-LC4-V4A-Datos.dc.html) | 17 |
| G022 · A22 · Tomás Acosta | Organización | [V4A-Usuario](../V4A-Formularios/V4A-Usuario.dc.html) · [M](../V4A-Formularios/M-V4A-Usuario.dc.html) | 13 |
| G023 · A23 · Configuración de Formularios | Organización | [V4A-Configuracion](../V4A-Formularios/V4A-Configuracion.dc.html) · [M](../V4A-Formularios/M-V4A-Configuracion.dc.html) | 14 |
| G024 · B01 · Visita a cliente | Organización | [V4B-Editor](../V4B-Editor/V4B-Editor.dc.html) · [M](../V4B-Editor/M-V4B-Editor.dc.html) | 20 |
| G025 · B02 · Vista oficial | Organización | [V4B-Oficial](../V4B-Editor/V4B-Oficial.dc.html) · [M](../V4B-Editor/M-V4B-Oficial.dc.html) | 13 |
| G026 · B03 · Copiar formulario | Organización | [V4B-Copiar](../V4B-Editor/V4B-Copiar.dc.html) · [M](../V4B-Editor/M-V4B-Copiar.dc.html) | 14 |
| G027 · B04 · Mostrar si | Organización | [V4B-Condiciones](../V4B-Editor/V4B-Condiciones.dc.html) · [M](../V4B-Editor/M-V4B-Condiciones.dc.html) | 13 |
| G028 · B05 · Cálculo del total | Organización | [V4B-Calculo](../V4B-Editor/V4B-Calculo.dc.html) · [M](../V4B-Editor/M-V4B-Calculo.dc.html) | 15 |
| G029 · B06 · Bloque de productos | Organización | [V4B-Bloque](../V4B-Editor/V4B-Bloque.dc.html) · [M](../V4B-Editor/M-V4B-Bloque.dc.html) | 15 |
| G030 · B07 · Listas dependientes | Organización | [V4B-Listas](../V4B-Editor/V4B-Listas.dc.html) · [M](../V4B-Editor/M-V4B-Listas.dc.html) | 14 |
| G031 · B08 · Ubicación de la visita | Organización | [V4B-Ubicacion](../V4B-Editor/V4B-Ubicacion.dc.html) · [M](../V4B-Editor/M-V4B-Ubicacion.dc.html) | 15 |
| G032 · B09 · Oferta y sugerencias | Organización | [V4B-Oferta](../V4B-Editor/V4B-Oferta.dc.html) · [M](../V4B-Editor/M-V4B-Oferta.dc.html) | 17 |
| G033 · B10 · Lectura de documentos | Organización | [V4B-Lectura](../V4B-Editor/V4B-Lectura.dc.html) · [M](../V4B-Editor/M-V4B-Lectura.dc.html) | 17 |
| G034 · B11 · Armar con IA | Organización | [V4B-Propuesta](../V4B-Editor/V4B-Propuesta.dc.html) · [M](../V4B-Editor/M-V4B-Propuesta.dc.html) | 17 |
| G035 · B12 · Solicitud desde WhatsApp | Organización / WhatsApp externo | [V4B-WhatsApp](../V4B-Editor/V4B-WhatsApp.dc.html) · [M](../V4B-Editor/M-V4B-WhatsApp.dc.html) | 15 |
| G036 · B13 · Reglas de Visita a cliente | Organización | [V4B-Reglas](../V4B-Editor/V4B-Reglas.dc.html) · [M](../V4B-Editor/M-V4B-Reglas.dc.html) · [LC4-V4B-Reglas](../Formularios-Compactos/LC4-V4B-Reglas.dc.html) · [M](../Formularios-Compactos/M-LC4-V4B-Reglas.dc.html) | 22 |
| G037 · B14 · Condiciones del bloque | Organización | [V4B-Item](../V4B-Editor/V4B-Item.dc.html) · [M](../V4B-Editor/M-V4B-Item.dc.html) | 14 |
| G038 · B15 · Reglas de la plantilla | Organización | [V4B-Plantilla](../V4B-Editor/V4B-Plantilla.dc.html) · [M](../V4B-Editor/M-V4B-Plantilla.dc.html) | 14 |
| G039 · B16 · Reglas desde texto | Organización | [V4B-Texto](../V4B-Editor/V4B-Texto.dc.html) · [M](../V4B-Editor/M-V4B-Texto.dc.html) | 17 |
| G040 · B17 · Publicar versión 5 | Organización | [V4B-Publicar](../V4B-Editor/V4B-Publicar.dc.html) · [M](../V4B-Editor/M-V4B-Publicar.dc.html) | 29 |
| G041 · B18 · Modalidad de la versión | Organización | [V4B-Modalidad](../V4B-Editor/V4B-Modalidad.dc.html) · [M](../V4B-Editor/M-V4B-Modalidad.dc.html) | 15 |
| G042 · B19 · Dar de baja | Organización | [V4B-Baja](../V4B-Editor/V4B-Baja.dc.html) · [M](../V4B-Editor/M-V4B-Baja.dc.html) | 17 |
| G043 · B20 · Relevamiento de obra | Organización | [V4B-Historico](../V4B-Editor/V4B-Historico.dc.html) · [M](../V4B-Editor/M-V4B-Historico.dc.html) | 15 |
| G044 · B21 · Reactivar o eliminar | Organización | [V4B-Reactivar](../V4B-Editor/V4B-Reactivar.dc.html) · [M](../V4B-Editor/M-V4B-Reactivar.dc.html) | 20 |
| G045 · C01 · Pedido de materiales | Organización | [V4C-Carga](../V4C-Carga/V4C-Carga.dc.html) · [M](../V4C-Carga/M-V4C-Carga.dc.html) | 18 |
| G046 · C02 · Elegir proveedor | Organización | [V4C-Opciones](../V4C-Carga/V4C-Opciones.dc.html) · [M](../V4C-Carga/M-V4C-Opciones.dc.html) · [LC4-V4C-Opciones](../Formularios-Compactos/LC4-V4C-Opciones.dc.html) · [M](../Formularios-Compactos/M-LC4-V4C-Opciones.dc.html) | 18 |
| G047 · C03 · Fotos y documentos | Organización | [V4C-Archivos](../V4C-Carga/V4C-Archivos.dc.html) · [M](../V4C-Carga/M-V4C-Archivos.dc.html) · [LC4-V4C-Archivos](../Formularios-Compactos/LC4-V4C-Archivos.dc.html) · [M](../Formularios-Compactos/M-LC4-V4C-Archivos.dc.html) | 21 |
| G048 · C04 · Entrega del pedido | Organización | [V4C-Entrega](../V4C-Carga/V4C-Entrega.dc.html) · [M](../V4C-Carga/M-V4C-Entrega.dc.html) | 16 |
| G049 · C05 · Enviar formulario | Organización | [V4C-Internos](../V4C-Carga/V4C-Internos.dc.html) · [M](../V4C-Carga/M-V4C-Internos.dc.html) | 16 |
| G050 · C06 · Confirmar entrega | Organización | [V4C-Clientes](../V4C-Carga/V4C-Clientes.dc.html) · [M](../V4C-Carga/M-V4C-Clientes.dc.html) | 15 |
| G051 · C07 · Pedido de materiales | Participante autorizado | [V4C-Participante](../V4C-Carga/V4C-Participante.dc.html) · [M](../V4C-Carga/M-V4C-Participante.dc.html) | 24 |
| G052 · C08 · Carga en conversación | Organización | [V4C-Seguimiento](../V4C-Carga/V4C-Seguimiento.dc.html) · [M](../V4C-Carga/M-V4C-Seguimiento.dc.html) | 18 |
| G053 · C09 · Mensajes por carga | Organización | [V4C-TopeCarga](../V4C-Carga/V4C-TopeCarga.dc.html) · [M](../V4C-Carga/M-V4C-TopeCarga.dc.html) | 14 |
| G054 · C10 · La Clementina | Personal | [V4C-Mensajes](../V4C-Carga/V4C-Mensajes.dc.html) · [M](../V4C-Carga/M-V4C-Mensajes.dc.html) | 14 |
| G055 · C11 · Chat de WhatsApp | Personal | [V4C-Cuenta](../V4C-Carga/V4C-Cuenta.dc.html) · [M](../V4C-Carga/M-V4C-Cuenta.dc.html) | 14 |
| G056 · C12 · Cobro a cliente | Organización / WhatsApp externo | [V4C-Prellenado](../V4C-Carga/V4C-Prellenado.dc.html) · [M](../V4C-Carga/M-V4C-Prellenado.dc.html) | 16 |
| G057 · C13 · Atención en Internos | Organización | [V4C-Atencion](../V4C-Carga/V4C-Atencion.dc.html) · [M](../V4C-Carga/M-V4C-Atencion.dc.html) | 16 |
| G058 · C14 · Visita a cliente | Organización | [V4C-Sugerencia](../V4C-Carga/V4C-Sugerencia.dc.html) · [M](../V4C-Carga/M-V4C-Sugerencia.dc.html) | 15 |
| G059 · C15 · Nota de voz | Organización | [V4C-Audio](../V4C-Carga/V4C-Audio.dc.html) · [M](../V4C-Carga/M-V4C-Audio.dc.html) | 15 |
| G060 · C16 · Asistentes | Organización | [V4C-Asistentes](../V4C-Carga/V4C-Asistentes.dc.html) · [M](../V4C-Carga/M-V4C-Asistentes.dc.html) · [LC4-V4C-Asistentes](../Formularios-Compactos/LC4-V4C-Asistentes.dc.html) · [M](../Formularios-Compactos/M-LC4-V4C-Asistentes.dc.html) | 21 |
| G061 · C17 · Casos de atención | Organización | [V4C-Casos](../V4C-Carga/V4C-Casos.dc.html) · [M](../V4C-Carga/M-V4C-Casos.dc.html) · [LC4-V4C-Casos](../Formularios-Compactos/LC4-V4C-Casos.dc.html) · [M](../Formularios-Compactos/M-LC4-V4C-Casos.dc.html) | 25 |
| G062 · C18 · Probar conversación | Organización | [V4C-Ensayo](../V4C-Carga/V4C-Ensayo.dc.html) · [M](../V4C-Carga/M-V4C-Ensayo.dc.html) | 18 |
| G063 · C19 · Límites y conocimiento | Organización | [V4C-Conocimiento](../V4C-Carga/V4C-Conocimiento.dc.html) · [M](../V4C-Carga/M-V4C-Conocimiento.dc.html) | 18 |
| G064 · C20 · Modo de atención | Organización | [V4C-Modo](../V4C-Carga/V4C-Modo.dc.html) · [M](../V4C-Carga/M-V4C-Modo.dc.html) | 17 |
| G065 · C21 · Preguntas sin respuesta | Organización | [V4C-Preguntas](../V4C-Carga/V4C-Preguntas.dc.html) · [M](../V4C-Carga/M-V4C-Preguntas.dc.html) · [LC4-V4C-Preguntas](../Formularios-Compactos/LC4-V4C-Preguntas.dc.html) · [M](../Formularios-Compactos/M-LC4-V4C-Preguntas.dc.html) | 21 |
| G066 · C22 · Atención en Clientes | Organización | [V4C-Autor](../V4C-Carga/V4C-Autor.dc.html) · [M](../V4C-Carga/M-V4C-Autor.dc.html) | 17 |
| G067 · C23 · Equipo de Ventas | Organización | [V4C-Equipo](../V4C-Carga/V4C-Equipo.dc.html) · [M](../V4C-Carga/M-V4C-Equipo.dc.html) | 16 |
| G068 · C24 · Documento recibido | Organización | [V4C-Documento](../V4C-Carga/V4C-Documento.dc.html) · [M](../V4C-Carga/M-V4C-Documento.dc.html) | 18 |
| G069 · D01 · Pedido de materiales | Organización | [V4D-Resultados](../V4D-Resultados/V4D-Resultados.dc.html) · [M](../V4D-Resultados/M-V4D-Resultados.dc.html) | 20 |
| G070 · D02 · Filtrar respuestas | Organización | [V4D-Filtros](../V4D-Resultados/V4D-Filtros.dc.html) · [M](../V4D-Resultados/M-V4D-Filtros.dc.html) | 18 |
| G071 · D03 · Respuesta del pedido | Organización | [V4D-Detalle](../V4D-Resultados/V4D-Detalle.dc.html) · [M](../V4D-Resultados/M-V4D-Detalle.dc.html) | 19 |
| G072 · D04 · Respuesta completa | Organización | [V4D-Completa](../V4D-Resultados/V4D-Completa.dc.html) · [M](../V4D-Resultados/M-V4D-Completa.dc.html) | 16 |
| G073 · D05 · Cómo empezó el pedido | Organización | [V4D-Cadena](../V4D-Resultados/V4D-Cadena.dc.html) · [M](../V4D-Resultados/M-V4D-Cadena.dc.html) | 16 |
| G074 · D06 · Mis respuestas | Organización | [V4D-Propias](../V4D-Resultados/V4D-Propias.dc.html) · [M](../V4D-Resultados/M-V4D-Propias.dc.html) · [LC4-V4D-Propias](../Formularios-Compactos/LC4-V4D-Propias.dc.html) · [M](../Formularios-Compactos/M-LC4-V4D-Propias.dc.html) | 21 |
| G075 · D07 · Por aprobar | Organización | [V4D-Aprobacion](../V4D-Resultados/V4D-Aprobacion.dc.html) · [M](../V4D-Resultados/M-V4D-Aprobacion.dc.html) | 19 |
| G076 · D08 · Corregir respuesta | Organización | [V4D-Corregir](../V4D-Resultados/V4D-Corregir.dc.html) · [M](../V4D-Resultados/M-V4D-Corregir.dc.html) | 18 |
| G077 · D09 · Anular respuesta | Organización | [V4D-Anular](../V4D-Resultados/V4D-Anular.dc.html) · [M](../V4D-Resultados/M-V4D-Anular.dc.html) | 16 |
| G078 · D10 · Exportar a Excel | Organización | [V4D-Exportar](../V4D-Resultados/V4D-Exportar.dc.html) · [M](../V4D-Resultados/M-V4D-Exportar.dc.html) | 21 |
| G079 · D11 · Resultados del pedido | Organización | [V4D-Tablero](../V4D-Resultados/V4D-Tablero.dc.html) · [M](../V4D-Resultados/M-V4D-Tablero.dc.html) | 18 |
| G080 · D12 · Diseño del comprobante | Organización | [V4D-Comprobante](../V4D-Resultados/V4D-Comprobante.dc.html) · [M](../V4D-Resultados/M-V4D-Comprobante.dc.html) | 20 |
| G081 · D13 · Documentos recibidos | Organización | [V4D-Documentos](../V4D-Resultados/V4D-Documentos.dc.html) · [M](../V4D-Resultados/M-V4D-Documentos.dc.html) · [LC4-V4D-Documentos](../Formularios-Compactos/LC4-V4D-Documentos.dc.html) · [M](../Formularios-Compactos/M-LC4-V4D-Documentos.dc.html) | 25 |
| G082 · D14 · Respuesta en el chat | Organización | [V4D-Hilo](../V4D-Resultados/V4D-Hilo.dc.html) · [M](../V4D-Resultados/M-V4D-Hilo.dc.html) | 17 |
| G083 · D15 · Fotos del remito | Organización | [V4D-Fotos](../V4D-Resultados/V4D-Fotos.dc.html) · [M](../V4D-Resultados/M-V4D-Fotos.dc.html) | 19 |
| G084 · D16 · Archivos de Internos | Organización | [V4D-Adjuntos](../V4D-Resultados/V4D-Adjuntos.dc.html) · [M](../V4D-Resultados/M-V4D-Adjuntos.dc.html) · [LC4-V4D-Adjuntos](../Formularios-Compactos/LC4-V4D-Adjuntos.dc.html) · [M](../Formularios-Compactos/M-LC4-V4D-Adjuntos.dc.html) | 21 |
| G085 · D17 · Novedades del pedido | Organización | [V4D-Avisos](../V4D-Resultados/V4D-Avisos.dc.html) · [M](../V4D-Resultados/M-V4D-Avisos.dc.html) | 17 |
| G086 · D18 · Notificaciones | Organización | [V4D-Campana](../V4D-Resultados/V4D-Campana.dc.html) · [M](../V4D-Resultados/M-V4D-Campana.dc.html) · [LC3-V4D-Campana](../Comunicacion-Compacta/LC3-V4D-Campana.dc.html) · [M](../Comunicacion-Compacta/M-LC3-V4D-Campana.dc.html) | 22 |
| G087 · D19 · Plantilla de comprobante | Organización | [V4D-Plantilla](../V4D-Resultados/V4D-Plantilla.dc.html) · [M](../V4D-Resultados/M-V4D-Plantilla.dc.html) | 20 |
| G088 · E01 · Máximos de Formularios | Plataforma | [V4E-Maximos](../V4E-Plataforma/V4E-Maximos.dc.html) · [M](../V4E-Plataforma/M-V4E-Maximos.dc.html) | 20 |
| G089 · E02 · Biblioteca de formularios | Plataforma | [V4E-Biblioteca](../V4E-Plataforma/V4E-Biblioteca.dc.html) · [M](../V4E-Plataforma/M-V4E-Biblioteca.dc.html) · [LC4-V4E-Biblioteca](../Formularios-Compactos/LC4-V4E-Biblioteca.dc.html) · [M](../Formularios-Compactos/M-LC4-V4E-Biblioteca.dc.html) | 24 |
| G090 · E03 · Visita a cliente | Plataforma | [V4E-Plantilla](../V4E-Plataforma/V4E-Plantilla.dc.html) · [M](../V4E-Plataforma/M-V4E-Plantilla.dc.html) | 26 |
| G091 · E04 · Publicar plantilla | Plataforma | [V4E-Publicar](../V4E-Plataforma/V4E-Publicar.dc.html) · [M](../V4E-Plataforma/M-V4E-Publicar.dc.html) | 22 |
| G092 · E05 · Retirar plantilla | Plataforma | [V4E-Retirar](../V4E-Plataforma/V4E-Retirar.dc.html) · [M](../V4E-Plataforma/M-V4E-Retirar.dc.html) | 19 |
| G093 · E06 · Categorías | Plataforma | [V4E-Categorias](../V4E-Plataforma/V4E-Categorias.dc.html) · [M](../V4E-Plataforma/M-V4E-Categorias.dc.html) · [LC4-V4E-Categorias](../Formularios-Compactos/LC4-V4E-Categorias.dc.html) · [M](../Formularios-Compactos/M-LC4-V4E-Categorias.dc.html) | 27 |
| G094 · E07 · Reglas sugeridas | Plataforma | [V4E-Reglas](../V4E-Plataforma/V4E-Reglas.dc.html) · [M](../V4E-Plataforma/M-V4E-Reglas.dc.html) · [LC4-V4E-Reglas](../Formularios-Compactos/LC4-V4E-Reglas.dc.html) · [M](../Formularios-Compactos/M-LC4-V4E-Reglas.dc.html) | 25 |
| G095 · E08 · Lectura de documentos | Plataforma | [V4E-Lectura](../V4E-Plataforma/V4E-Lectura.dc.html) · [M](../V4E-Plataforma/M-V4E-Lectura.dc.html) | 20 |
| G096 · E09 · PDF de la plantilla | Plataforma | [V4E-Pdf](../V4E-Plataforma/V4E-Pdf.dc.html) · [M](../V4E-Plataforma/M-V4E-Pdf.dc.html) | 21 |
| G097 · E10 · Máximos del Asistente | Plataforma | [V4E-Asistente](../V4E-Plataforma/V4E-Asistente.dc.html) · [M](../V4E-Plataforma/M-V4E-Asistente.dc.html) | 24 |

**Al adoptar en el producto**

- G001–G023. Mantener el acceso de carga y el destino según permiso. G002–G007 dependen de E26. Conservar el submenú de la carpeta activa en escritorio y el grupo abierto en celular. G016 requiere contrastar dependencias de catálogo con T22R.
- G024–G044. Separar borrador, versión en uso y publicación. G035 compara la solicitud por WhatsApp y la revisión interna. La modalidad de G041 depende de T22R.
- G045–G068. En G046 tocar el nombre selecciona proveedor. Consultar desde ⋮ conserva la selección. Al cambiar de zona se vuelve a validar. G051–G053 requieren T22R. Distinguir la confirmación del participante de la intervención del operador. G056 contrapone la vista interna y el canal externo.
- G069–G087. En el teléfono, número y estado en la primera línea, cliente e importe en la segunda. Abrir el número muestra recepción, ítems y adjuntos. Desde ⋮ se consulta o abre la respuesta según acceso. En escritorio se comparan columnas. Conservar selección y filtros en G078 y G079. G083 distingue origen de fecha según T22R.
- G088–G097. Distinguir máximos de Formularios, permisos de biblioteca y configuración de IA. La gestión móvil de G090–G096, incluida su entrada desde G089, requiere implementar los controles de permiso individual, identidad y motivo. La publicación conserva las copias existentes.

## Cierre visual de V7H

**Decisión 335 · 19/12/2026.** Se aprueba en Genérico el comparador A21 de [escritorio](../V6A-Base/V6A-A21.dc.html) y [celular](../V6A-Base/M-V6A-A21.dc.html), pasos 135–147 de V6A. Se preservan las fuentes aprobadas. H01–H13 vinculan cada ejemplo con su lista real en las tablas anteriores. El comparador carece de ruta y acciones de negocio. Para probar el menú se vuelve al anfitrión.

En escritorio compará las columnas. Si el espacio útil disminuye, conservá la identidad y los datos indicados con contexto, sin cifras sueltas. Nombre o Enter abre la consulta en diálogo o en hoja inferior. Escape o Cerrar devuelve la posición, la búsqueda y el foco. H02 compara el orden de la misma lista de H01. En total son doce consultas y un ordenamiento, cada uno con su vista inicial y su resultado.

| Caso | Lista de origen | Acceso y permiso de referencia | Datos para reconocer | Control al abrir o aplicar |
| --- | --- | --- | --- | --- |
| H01 · Roles | C01 · `V2A-Roles` | Organización · `roles.read` | Rol · Vale en · Usuarios | Compará el alcance del rol antes de abrir los permisos. Dos roles con igual nombre pueden corresponder a ámbitos distintos. |
| H02 · Ordenar roles | C01 · `V2A-Roles` | Organización · `roles.read` | Rol · Vale en · Usuarios | Ordená por el número de usuarios o permisos. Al cerrar sin aplicar se conserva el orden anterior. |
| H03 · Empresas | C07 · `V2B-Empresas` | Organización · `companies.read` | Empresa · Estado · Miembros | El estado distingue las empresas de baja. Consultá la zona y el identificador en la ficha. |
| H04 · Organizaciones | C15 · `V2B-Organizaciones` | Plataforma · `platform.tenants.read` | Organización · Estado · Alta | Compará revisión, suspensión y alta. La consulta de Plataforma conserva el acceso del operador. |
| H05 · Recuperaciones | D29 · `V2D-Recuperaciones` | Plataforma · `platform.recoveries.manage` | Solicitante · Estado · Fecha y hora | Los métodos de contacto están enmascarados. Abrir la ficha no resuelve la recuperación. |
| H06 · Auditoría de la organización | D09 · `V2C-Auditoria` | Organización · `audit.read` | Acción · Dónde · Fecha y hora | Verificá la empresa y la fecha del cambio. El detalle de Organización no muestra el motivo interno de Plataforma. |
| H07 · Auditoría de Plataforma | D13 · `V2C-Seguridad` | Plataforma · `platform.audit.read` | Acción · Sobre · Fecha y hora | Compará la persona afectada y la fecha. El motivo y el operador quedan en el detalle del ámbito autorizado. |
| H08 · Contactos | F082 · `V3A-Contactos` | Organización · `whatsapp.customers` | Contacto · Promociones · Número | La baja de promociones queda visible. El teléfono enmascarado permite distinguir contactos. |
| H09 · Difusiones | F086 · `V3A-Difusiones` | Organización · `whatsapp.broadcasts` | Difusión · Estado · Fecha | Separá la fecha del estado. Sin dato y cero envíos tienen significados diferentes. |
| H10 · Equipos | F102 · `V3A-Equipos` | Organización · `whatsapp.manage` | Equipo · Bandeja · Aviso | Diferenciá bandeja y plazo. Consultá las personas del equipo desde el nombre. |
| H11 · Plantillas | F106 · `V3A-Plantillas` | Organización · `whatsapp.manage` | Plantilla · Estado · Idioma | La plantilla, el estado y el idioma identifican la variante. El tipo y la fecha se consultan al abrirla. |
| H12 · Documentos legales | D37 · `V2D-Legales` | Plataforma · `platform.legal.manage` | Documento · Vigente · Programada | Contrastá la versión vigente con la programada. La fecha de entrada en vigor está en la ficha. |
| H13 · Números de WhatsApp | F090 · `V3A-Numeros` | Organización · `whatsapp.manage` | Número · Estado · Atiende a | Identificá el número por su terminación y a quién atiende. La consulta incluye consumo y nombre verificado. |

### Alcance y adopción

| Familia | Parejas | Estados de origen por tamaño | Vistas compuestas por tamaño en Genérico | Situaciones que requieren otro control |
| --- | ---: | ---: | ---: | --- |
| V7B | 4 | 29 | 53 | [Diferencias del piloto](piloto.md#adopción-pendiente) |
| V7C | 25 | 137 | 188 | Revisar delegación y alcance por empresa |
| V7D | 72 | 393 | 451 | 8 parciales |
| V7E | 38 | 469 | 479 | 1 parcial |
| V7F | 146 | 1.083 | 1.157 | 8 parciales |
| V7G | 97 | 1.626 | 1.702 | 19 parciales y 2 referencias de canal externo |
| V7H | 1 | 13 | 26 | Patrón de comparación |
| K, N, Soporte, KAN-477 y P5 | 108 | 2.254 | — | Contratos propios. Respectivamente 14, 61, 18, 12 y 3 parejas |

Las [491 parejas](tareas.md) reúnen 6.004 estados por dispositivo. B–G suman 382 parejas (344 con anfitrión, 36 parciales y 2 externas). Con A21 hay 4.056 vistas de composición por tamaño. Los casos adicionales de interacción no son pantallas nuevas. En 490 parejas las opciones coinciden. En Soporte 07, `V3F-Grabacion`, se conserva Grabando en escritorio y Cámara o galería en teléfono para el primer estado. Los otros once coinciden.

Los cuatro temas se pueden montar sobre las 982 fuentes. La revisión de composición B–H alcanza Genérico. Se conservan las aprobaciones previas por marca, incluida la lista compacta de Usuarios. Para adoptar en producto usar [pruebas de biblioteca](../V1E-Sistema/pruebas.md#comparador-a21), [variantes](variantes.md), [marcas](marcas.md) y [aceptación](pruebas.md). Verificar cada operación contra la sesión y los datos actuales del área.
