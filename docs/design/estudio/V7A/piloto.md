# V7B · Recorrido especificado desde V7A

**Decisión 325 · 18/12/2026.** Para lista, menú y consulta breve de Usuarios prevalece [Usuarios · Lista compacta](../Usuarios-Compacta/README.md), en las cuatro marcas. V2A-Usuarios y V6A-A02 conservan situaciones complementarias. V2A-Usuario y V6A-A03 conservan la edición. [Aplicación por familia](../revision-compacta.md).

[Índice](README.md) · [Pruebas](pruebas.md) · [Matriz de marcas](marcas.md) · [V2A](../V2A-Accesos/README.md) · [V6A](../V6A-Base/README.md)

## Marco aprobado y cierre de Usuarios

Decisión 328 del 19/12/2026. En Genérico se aprueba el [marco](../../../architecture/tema.md#menú-lateral-y-panel-de-administración). Usá [MN01 a MN08](../V1E-Sistema/pruebas.md#marco-de-navegación) y LC01 a LC09. En escritorio mostrar Administración, Gestión de usuarios y Usuarios. En teléfono abrir desde Más. Comparar nombre, menú y ficha del mismo registro, vuelta de la edición y filtros en ambos tamaños. Repetir la consulta de invitación y de miembro con cada combinación U30. El montaje conjunto quedó aprobado por la decisión 329. La aplicación se verifica por separado.

## Usuario, tarea y límites

Una persona autorizada en Organización entra en `/org/usuarios`, busca una persona o invitación, comprueba a qué empresa pertenece, abre `/org/usuarios/:memberId`, inspecciona o modifica lo permitido y vuelve a la misma consulta. La persona de prueba trabaja en una organización ficticia con dos empresas activas y una inactiva. Usar un miembro, un último dueño activo, una invitación vigente, una vencida y una persona con borrado pendiente. Preparar un recurso de otra organización para verificar ausencia de datos. Mantener identificadores distintos para miembro e invitación.

**Referencias del front.** [Lista](../../../../src/areas/business/users/pages/UsersPage.tsx), [ficha](../../../../src/areas/business/users/pages/UserDetailPage.tsx), [tarjeta](../../../../src/areas/business/users/columns.tsx), [operaciones](../../../../src/areas/business/users/api/users.ts), [asignaciones](../../../../src/areas/business/users/lib/access.ts) y [entrega](../../../../src/shared/ui/InvitationDelivery.tsx). Las variantes complementan los estados de V2A con V6A. Las cuatro referencias comparten una lista y una ficha.

## Qué conserva cada vista

| Parte | Hoy y dato fuente | Criterio para el piloto |
| --- | --- | --- |
| Lista | La consulta paginada admite búsqueda, estado, empresa, sin empresa y orden. El resumen se consulta aparte sin filtros | Indicar que el conteo es global. No añadir cantidades a las opciones de filtro. La lista vacía por búsqueda ofrece salida sin sugerir que desaparecieron todos los miembros |
| Empresa | Las opciones remotas dependen de companies.read y de la apertura del filtro | No cargar opciones restringidas ni predeterminar otra empresa en silencio al volver. Conservar el caso Sin empresa |
| Tarjeta | Miembro con estado, rol de organización y empresa. Invitación con estado, entrega, empresa y vencimiento | Dar prioridad visual al nombre o contacto, situación y dato decisivo. Mantener identificados y alcanzables todos los datos requeridos, incluida la diferencia entre entrega y aceptación. No deducir el canal a partir del nombre |
| Ficha | Roles de Organización, asignaciones por empresa y pestañas registradas | Guardar una vez con versión. Conservar asignaciones inactivas. Las acciones de la pestaña de un módulo permanecen dentro de esa pestaña. No exponer el formulario editable al perfil de consulta |
| Retorno | El guardado actual invalida consultas y navega al listado | Verificar explícitamente búsqueda, filtros, orden, posición y foco. Resolver el retorno dentro del acceso. Si desapareció la fila, enfocar un vecino o el título sin reabrir el elemento. Acceso directo sin origen vuelve a Usuarios |
| Propuesta | El Asistente entra por las acciones y guardas existentes | Mostrar actor, efecto, diferencias y limitaciones. Volver a validar la versión, la autorización y el destino. La sugerencia sigue necesitando la intervención humana correspondiente |

## U30 · Permisos de invitación y edición

El hallazgo original era que ambas vistas dependían de canManage para revocar. V7B usa canInvite y verifica que la invitación siga vigente o vencida y tenga identificador. El controlador del back exige users.invite al revocar y Users.Invite y Users.Manage incluyen por separado Users.Read. El desajuste es de visibilidad y prueba. El servidor mantiene la autorización. Reproducir en ambas vistas con una invitación revocable y un miembro administrable distintos.

| Permisos efectivos además de lectura | Invitar | Reenviar y revocar invitación válida | Editar acceso y estado de un miembro elegible |
| --- | --- | --- | --- |
| Ninguno | Oculto | Oculto | Oculto |
| Solo invite | Disponible | Disponible | Oculto |
| Solo manage | Oculto | Oculto | Disponible |
| Ambos | Disponible | Disponible | Disponible |

Verificar además acceso sin lectura, permiso revocado tras abrir, invitación ya aceptada o identificador ausente, cuenta en borrado y cambio de organización. Si el menú queda vacío, ocultar su disparador. No habilitar la administración de la invitación de empresa por extrapolación. El ámbito de empresa tiene sus propias rutas. El caso U30 es transversal y queda fuera de los 29 estados de lienzo.

## Estados por pareja

El paso es la posición en el selector de la pareja contando desde uno. Para el teléfono usar el mismo identificador con prefijo M-. Los resultados siguientes son criterios de producto para la prueba futura, aun cuando el lienzo solo ilustre un estado.

| Caso | Pareja y posición | Estado aprobado | Acción a probar | Resultado exigible | Casos comunes |
| --- | --- | --- | --- | --- | --- |
| U01 | V2A-Usuarios · 1 | Usuarios | Ordenar por nombre, filtrar por empresa y entrar desde la fila | Conservar consulta y volver a la misma persona con foco | T13 T19 |
| U02 | V2A-Usuarios · 2 | Invitar usuario | Abrir Invitar y cancelar antes de enviar | Solo users.invite ofrece el alta y se emiten cero POST | T11 T37 |
| U03 | V2A-Usuarios · 3 | Invitación sin confirmar | Abrir la explicación de entrega incierta | Sin confirmar nunca equivale a aceptada ni se reenvía al consultar | T18 T42 |
| U04 | V2A-Usuarios · 4 | Primera carga | Retener la primera consulta y liberarla | Estado de carga hasta resolver, sin mostrar vacío previo ni solicitar datos por fila | T45 |
| U05 | V2A-Usuarios · 5 | Sin usuarios de empresa | Entrar sin miembros de la empresa del ejemplo | Distinguir el vacío de la falta de permiso y ofrecer solo acciones vigentes | T45 T47 |
| U06 | V2A-Usuarios · 6 | Sin resultados | Buscar un valor inexistente y limpiar | Se conserva el filtro relevante y se puede recuperar la lista | T21 T24 |
| U07 | V2A-Usuarios · 7 | Límite de solicitudes | Responder con cuota y espera del contrato | Bloquear reintento prematuro y no generar solicitudes periódicas | T46 |
| U08 | V2A-Usuario · 1 | Acceso del usuario | Editar permisos de un miembro y cancelar el abandono | Se mantiene el borrador y la versión inicial | T43 |
| U09 | V2A-Usuario · 2 | Cambiar roles de empresa | Cambiar el rol de una empresa conservando las demás | Solo se modifica la asignación elegida al guardar con versión | T33 T41 |
| U10 | V2A-Usuario · 3 | Agregar empresa | Agregar una empresa autorizada con roles válidos | Sin duplicados, las asignaciones inactivas previas se conservan | T34 T35 |
| U11 | V2A-Usuario · 4 | Último dueño | Intentar dejar la organización sin dueño activo | 409 LastTenantAdmin y datos recuperables, sin éxito local | T41 T50 |
| U12 | V2A-Usuario · 5 | Organización no disponible | Retirar acceso durante la consulta de la ficha | Vaciar datos privados y regresar a un destino válido | T03 T47 |
| U13 | V2A-Usuario · 6 | Solo lectura | Abrir con users.read sin manage ni invite | Acceso legible, sin guardar, revocar, invitar ni consultar opciones de edición | T49 |
| U14 | V2A-Usuario · 7 | Quitar de la organización | Confirmar la quita del miembro con versión antigua | Mostrar el conflicto y conservar el acceso vigente sin reintento automático | T38 T41 |
| U15 | V2A-Usuario · 8 | Quitar de la empresa | Elegir Quitar de la empresa, revisar persona y empresa, cancelar y repetir confirmando | Al cancelar no cambia el vínculo. Al confirmar se actualiza la ficha una vez y se conserva la membresía de la organización | T33 T41 |
| U16 | V6A-A02 · 1 | Lista | Comparar miembro activo e invitación vencida | Identidad, empresa y estado tienen sentido sin depender del color | T17 T18 |
| U17 | V6A-A02 · 2 | Entrega: por qué | Abrir y cerrar el motivo junto a la entrega | Canal y explicación asociados, foco restaurado | T09 T36 |
| U18 | V6A-A02 · 3 | Reenviar una invitación sin confirmar | Solicitar reenvío con resultado anterior incierto | Advertencia del canal y confirmación antes de un único POST | T37 T42 |
| U19 | V6A-A02 · 4 | Invitar usuario: lo que no podés dar | Elegir un rol superior al propio | No se concede. Rechazo por código visible sin perder el resto del formulario | T35 T50 |
| U20 | V6A-A02 · 5 | Invitación reenviada | Resolver un reenvío y refrescar | Una actualización del estado lógico sin prometer aceptación ni entrega | T42 T45 |
| U21 | V6A-A02 · 6 | Sin coincidencias | Aplicar una consulta sin filas y volver | No se pierden los filtros al abrir o cerrar el panel | T21 T24 |
| U22 | V6A-A03 · 1 | Invitación: pendiente | Entrar con entrega Pending | Presentar espera y vigencia separadas, sin duplicar el envío | T18 T42 |
| U23 | V6A-A03 · 2 | Invitación: enviada | Entrar con entrega Sent | La invitación sigue pendiente de aceptación si ese es el estado de membresía | T18 T25 |
| U24 | V6A-A03 · 3 | Invitación: sin confirmar | Entrar con entrega Uncertain | Explicación y decisión explícita antes de reenviar | T37 T42 |
| U25 | V6A-A03 · 4 | Reenviar una invitación sin confirmar | Confirmar reenvío desde la ficha | POST con el identificador de invitación y clave de la intención, no del miembro | T42 T49 |
| U26 | V6A-A03 · 5 | Invitación: no se pudo enviar | Entrar con entrega Failed | Mostrar motivo recuperable para el canal sin reenvío espontáneo | T18 T45 |
| U27 | V6A-A03 · 6 | Invitación por teléfono: sin confirmar | Entrar sin correo con invitación por teléfono | Solo contacto autorizado del canal y alternativa conforme al módulo disponible | T18 T48 |
| U28 | V6A-A03 · 7 | Roles: lo que no podés dar | Intentar delegar un rol no otorgable | Rechazo según el servidor, roles anteriores conservados | T35 T50 |
| U29 | V6A-A03 · 8 | Invitación reenviada | Terminar el reenvío y volver a la lista | Ficha y lista se reconcilian con el dato leído y el foco vuelve al origen | T19 T42 |

## Cierre visual aprobado

Decisión 329 del 19/12/2026. Genérico en escritorio y celular. Los 29 casos de la tabla anterior, las cuatro variantes U30 y los veinte complementos forman 53 situaciones por tamaño. Las referencias de la lista compacta y del marco se aplican juntas. Los ejemplos de la galería anterior sirven de contraste. Las pruebas de la aplicación en Genérico, Nexobyte, Tower Travel y Del Sud quedan pendientes.

**U15 y M18.** Hoy `UserDetailPage` guarda al seleccionar la quita de empresa. El diseño aprobado requiere una confirmación previa con persona y empresa. Cancelar o cerrar restaura el foco sin escribir. Confirmar una sola vez tras comprobar el vínculo, la versión y los permisos. Conservar la pertenencia a la organización, las demás empresas y las asignaciones inactivas. Mostrar el resultado por encima de las acciones sin taparlas. Si el servidor rechaza, mantener el acceso vigente y permitir revisar. La quita de la organización sigue U14.

| Caso | Situación aprobada | Control del diseño |
| --- | --- | --- |
| U30A | Solo lectura | El nombre abre la consulta. La cuenta del ejemplo no puede filtrar por empresa, invitar ni gestionar. |
| U30B | Solo invitaciones | Sofía permite reenvío y revocación. Tomás conserva únicamente la consulta. |
| U30C | Solo gestión | Se pueden asignar roles y empresas. Reenviar y revocar requieren permiso de invitación. |
| U30D | Gestión e invitaciones | Sofía reúne las operaciones autorizadas. El permiso de gestión de miembros se evalúa aparte. |
| M1 | Menú del miembro activo | Tomás reúne consulta, acceso, roles, empresas, baja y quita. Las acciones delicadas quedan al final. |
| M2 | Detalle rápido | Nombre y avatar abren una misma ficha. En celular se presenta desde abajo. |
| M3 | Más de una empresa | En escritorio la fila resume las empresas. En ambos tamaños la ficha enumera las dos empresas de Paula. |
| M4 | Borrado pendiente | Diego admite consulta y quita según la autorización. Se retiran las operaciones de edición. |
| M5 | Miembro de baja | Reactivar reemplaza a Dar de baja. Quitar conserva una decisión independiente. |
| M6 | Filtros y orden | Combiná estado, empresa y orden. Sin empresa se distingue de Todas las empresas. |
| M7 | Lateral contraído | La opción Usuarios permanece seleccionada. En celular se ve la entrada desde Más. |
| M8 | Submenú cerrado | Volvé a abrir Administración. La consulta de Tomás sigue presente. |
| M9 | Cambios sin guardar | Seguir editando mantiene el borrador. Descartar devuelve a la lista. |
| M10 | Conflicto de versión | El cambio de otra persona obliga a revisar la ficha vigente. La quita no se repite. |
| M11 | Revocar invitación | La confirmación explica la pérdida de validez del enlace y el destinatario. |
| M12 | Permiso retirado | Se cierra la consulta privada y se retiran las acciones del área. |
| M13 | Error de consulta | La recuperación es manual y conserva los filtros de la consulta original. |
| M14 | Invitación sin identificador | La ficha conserva los datos de lectura. Se omiten reenvío y revocación sin un identificador utilizable. |
| M15 | Regreso a Usuarios | Se recuperan la empresa, la búsqueda, el orden y el foco después de la ficha. |
| M16 | Propuesta del Asistente | La persona revisa el origen, el alcance y los cambios antes de continuar a la edición autorizada. |
| M17 | Selector de roles | Buscá por nombre. Se pueden elegir varios roles. Los que exceden el alcance quedan deshabilitados. |
| M18 | Después de quitar una empresa | Resultado aprobado para U15. Paula conserva Grupo Delta y Delta Sur. El resultado aparece por encima de las acciones. |
| M19 | Acciones de WhatsApp | Cargar teléfonos requiere el módulo y permiso de invitación. En celular el menú de la sección es independiente del de cada fila. |
| M20 | Pestaña de Formularios | La ficha ofrece Datos al contar con Formularios y permiso de gestión. Las acciones del módulo permanecen en su pestaña. |

## Adopción pendiente

**Contraste de la implementación con las decisiones 325, 328, 329 y 335.** El piloto previo ya aporta lista, edición, conteos, navegación y gestión. Estas diferencias se revisan sobre [las columnas](../../../../src/areas/business/users/columns.tsx), [la página](../../../../src/areas/business/users/pages/UsersPage.tsx), [la ficha](../../../../src/areas/business/users/pages/UserDetailPage.tsx) y sus pruebas. Las cuatro parejas de origen y las 53 situaciones de composición cumplen funciones distintas.

| Orden y caso | Cómo se observa en el piloto | Resultado que debe probar el cambio |
| --- | --- | --- |
| 1 · U15, M18 | En Empresas, elegir Quitar llama directamente a `saveCompanies` desde el menú. | Antes de guardar, identificar miembro y empresa. Cancelar por botón, Escape o cierre produce cero escrituras. Confirmar dos veces produce una. Conservar asignaciones protegidas. Probar cambio de versión o permiso con la capa abierta. U14 conserva su confirmación independiente. |
| 2 · U30A–D y M1, M4, M5, M14 | `rowActions` añade siempre la opción que navega a la ficha. Incluso una fila de solo lectura tiene ⋮. Para un miembro activo, la quita y las asignaciones se buscan en la ficha. | Ocultar ⋮ cuando solo hay consulta. Con gestión, entrar a la sección correspondiente de la ficha y separar baja de quita. Con invitación, mostrar únicamente operaciones vigentes. Para borrado pendiente conservar consulta y quita autorizada. Recalcular si el registro cambia. |
| 3 · M2, M3, M12, M13 y M15 | El enlace de la tabla y el destino de `userPhoneRow` conducen a la ruta de la ficha completa. | Identidad o Enter abre una consulta breve. Desde ⋮, Ver detalle reemplaza al menú. Foco y filtros vuelven al origen. Cerrar ante pérdida de acceso, descartar respuestas tardías y evitar consultas de edición. Mantener enlaces directos y edición explícita. |
| 4 · U01, U03, U17 y M6 | La tarjeta `stacked` incluye correo, rol, empresa y estado o información de entrega y vencimiento. La tabla repite información complementaria. El teléfono mantiene filtros en línea. | Mostrar identidad y punto con nombre accesible para activo, texto para excepción. En escritorio conservar empresa o estado. Consultar fechas en el detalle. En teléfono agrupar filtros y orden con indicador de aplicación. Ver roles, contacto, empresas y vigencia al consultar. La entrega incierta se reconoce antes de reenviar. |
| 5 · M7–M9, M16, M19 y M20 | El piloto aporta retorno por ruta, acciones de módulo y edición. Hay que comprobar el marco completo con la nueva consulta. | Probar Administración abierta, contraída y cerrada, Más y teclado. Sin perder borrador. Conservar Cargar teléfonos en acciones de sección y Datos en su pestaña cuando corresponda. Revisar una propuesta del Asistente sin ejecutarla al abrir. |

### Qué se conserva y qué se vuelve a probar

- Reutilizar [RowActions](../../../../src/shared/ui/RowActions.tsx) con opciones visibles, hoja móvil y separación de acciones delicadas. La lista del área decide cuándo se ofrece. [ListRow](../../../../src/shared/ui/app/ListRow.tsx) debe seguir aceptando a los consumidores de la tarjeta anterior. No cambiar todos los `Link` del producto.
- Conservar las comprobaciones de `users.invite` para revocar y reenviar, identificador de invitación y estado admitido. La gestión de miembros requiere `users.manage`. Mantener conteos del servidor, filtro por empresa condicionado a `companies.read` y defensa de último dueño. La consulta solo solicita datos de la persona elegida si faltan en la fila.
- En [UsersPage.test.tsx](../../../../src/areas/business/users/pages/UsersPage.test.tsx) separar apertura del detalle y entrada a editar. Mover las expectativas de fecha completa y entrega a la consulta donde corresponda. Conservar el formato, el motivo y el canal. Probar el retorno tras filtrar y la desaparición del registro. En [UserDetailPage.test.tsx](../../../../src/areas/business/users/pages/UserDetailPage.test.tsx) comprobar U15 y en [asignaciones](../../../../src/areas/business/users/pages/UserDetailCompanyAssignments.test.tsx) preservar el cambio de roles. En [RowActions.test.tsx](../../../../src/shared/ui/RowActions.test.tsx) comprobar foco, menú vacío, teclado y acción pendiente.
- Mantener U01–U29 como origen. Completar las referencias de la galería con U30A–D y M1–M20 y contrastar contra el [cierre](#cierre-visual-aprobado). Comprobar las cuatro marcas sin reemplazar la referencia Genérico. El permiso se prueba también en servidor.

## Comprobaciones del piloto

- `node scripts/estudio-diseno/matriz-usuarios.mjs` coteja los ids y las 29 situaciones de esta tabla con los dos tableros de cada pareja. Compila la entrada de pruebas y recorre el front con las cuatro marcas en 1440, 390, 768 y 320. Abrir `.local/v7b/matriz/index.html`. Cada opción tiene un enlace local y se puede ampliar. Para repetir solo las celdas afectadas, pasar sus claves separadas por espacios, por ejemplo `U17-generico-320 U03-del-sud-390`.
- Son 464 vistas en español, con 232 referencias aprobadas para los dos anchos principales. Los datos de ejemplo de los lienzos y de la galería son distintos. Verificar el orden, la operación y los mensajes. Las capturas no acreditan por sí solas el guardado, la autorización del servidor, recepción externa ni los controles físicos.
- **Referencia histórica del piloto anterior a la adaptación.** En U03 y U17 la explicación se consulta en la tabla. Con tarjetas se abre la ficha de la misma invitación y se toca la ayuda. El lienzo muestra un diálogo. U14 conserva las acciones del conflicto cuando se intenta quitar una versión anterior. U15 usa la escritura inmediata de la asignación de empresa. U20 y U29 simulan la nueva lectura tras el reenvío. Para comprobar el envío real del entorno aislado usar el recorrido.

- `node scripts/estudio-diseno/prueba-usuarios.mjs` compila la entrada visual sin levantar la aplicación de desarrollo. Verifica las diez muestras de I08, el foco en Más a 320 y las cuatro parejas en cuatro marcas y cuatro anchos. En `.local/v7b` quedan las capturas de la aplicación con sufijo `-a` y las referencias aprobadas con `-b` a 390 y 1440. Los anchos de 320 y 768 usan el front sin escalar. En inglés controla la lista, la entrega incierta, la ficha de solo lectura y el conflicto al quitar el último dueño en cada combinación de marca y ancho. La ficha usa el mismo miembro a ambos anchos y el caso de entrega incierta por correo.
- `node scripts/recorrido-usuario.mjs --etapa=v7b-usuarios` requiere el entorno de prueba aislado. Usa un perfil independiente por ancho. Prepara las cuatro entregas de B12B, revisa un reenvío con confirmación y verifica búsqueda, estado, orden y foco al volver. La matriz U30 requiere además las pruebas de permisos de ambas vistas.
- La galería usa ejemplos de la base de la 12. El total, las personas y los roles pueden diferir del dibujo. El resumen agrega pendientes y vencidas según el contrato. El dato de entrega se ve por invitación. La selección de roles conserva la búsqueda remota, las restricciones y la hoja móvil. La acción de administración de cada persona permanece en su menú. La edición de la biblioteca oficial de Plataforma pertenece a V7G.

## Condición de salida

Mantener las comprobaciones del recorte de navegación de Plataforma en I01 y de las muestras compartidas I08. En Usuarios, validar U30 antes de mover acciones. Extender a las demás áreas cuando U01–U29 y M1–M20 cumplan su resultado, las cuatro combinaciones de U30 sean coherentes entre lista, ficha y API, la tarjeta anterior conserve su comportamiento y los controles de [marca y ancho](marcas.md) pasen. Un contrato faltante se remite a su área. No duplicar la ruta ni simular éxito para completar el recorrido.
