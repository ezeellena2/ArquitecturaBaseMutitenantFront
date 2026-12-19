# V2A · Usuarios, roles y operadores

**Decisión 326 · 18/12/2026.** Para Roles, Cuentas y Operadores prevalecen las [listas compactas de Accesos](../Accesos-Compactos/README.md) en la fila, ⋮ y consulta rápida de escritorio y celular. Se conservan los estados de este recorrido y las fichas de gestión.

**Decisión 325 · 18/12/2026.** Para lista, menú y consulta breve de Usuarios prevalece [Usuarios · Lista compacta](../Usuarios-Compacta/README.md), en las cuatro marcas. V2A-Usuarios y V6A-A02 conservan situaciones complementarias. V2A-Usuario y V6A-A03 conservan la edición. [Aplicación por familia](../revision-compacta.md).

**Aprobada el 16/12/2026.** Las ocho parejas del Estudio rigen para el diseño administrativo en Genérico, Nexobyte, Tower Travel y Del Sud. Es una decisión visual. No instala funcionalidades, publica permisos ni sustituye la galería de la aplicación. Las cuentas de los operadores conservan sus permisos individuales. El filtro de operadores y su diálogo son estados de Cuentas y su ficha.

Desde el front usá `node scripts/estudio-diseno/servidor.mjs 4202` si no está disponible. En Recorridos elegí V2A en escritorio o celular. Las primeras ocho paradas cubren la tarea principal. Las 34 restantes son situaciones independientes. En Estados elegí el caso del tablero y en Probar recorré el ejemplo. Cambiá de marca en el selector o en el enlace con `generico`, `nexobyte`, `tower-travel` o `del-sud`. Usá Comparar con el ID histórico para recuperar el antecedente, anteponiendo `M-` en celular.

| Paso | Tarea | Fuentes aprobadas |
| --- | --- | --- |
| 01 | Usuarios | [Escritorio](http://127.0.0.1:4202/?tablero=V2A-Usuarios&marca=generico) · [Celular](http://127.0.0.1:4202/?tablero=M-V2A-Usuarios&marca=generico) |
| 02 | Acceso del usuario | [Escritorio](http://127.0.0.1:4202/?tablero=V2A-Usuario&marca=generico) · [Celular](http://127.0.0.1:4202/?tablero=M-V2A-Usuario&marca=generico) |
| 03 | Roles y permisos | [Escritorio](http://127.0.0.1:4202/?tablero=V2A-Roles&marca=generico) · [Celular](http://127.0.0.1:4202/?tablero=M-V2A-Roles&marca=generico) |
| 04 | Editar rol | [Escritorio](http://127.0.0.1:4202/?tablero=V2A-Rol&marca=generico) · [Celular](http://127.0.0.1:4202/?tablero=M-V2A-Rol&marca=generico) |
| 05 | Cuentas | [Escritorio](http://127.0.0.1:4202/?tablero=V2A-Cuentas&marca=generico) · [Celular](http://127.0.0.1:4202/?tablero=M-V2A-Cuentas&marca=generico) |
| 06 | Operadores | [Escritorio](http://127.0.0.1:4202/?tablero=V2A-Operadores&marca=generico) · [Celular](http://127.0.0.1:4202/?tablero=M-V2A-Operadores&marca=generico) |
| 07 | Ficha del operador | [Escritorio](http://127.0.0.1:4202/?tablero=V2A-Operador&marca=generico) · [Celular](http://127.0.0.1:4202/?tablero=M-V2A-Operador&marca=generico) |
| 08 | Cambiar permisos | [Escritorio](http://127.0.0.1:4202/?tablero=V2A-Permisos&marca=generico) · [Celular](http://127.0.0.1:4202/?tablero=M-V2A-Permisos&marca=generico) |

## Lectura de la decisión

| Paso | Referencia | Caso y decisión visual | Autoridad de la operación |
| --- | --- | --- | --- |
| 01 | Usuarios | Buscá Tomás sin acento, abrí la ficha y volvé. Compará si se entienden estado, empresa, rol y entrega. | Organización · `users.read`. Invitar, reenviar o revocar requiere `users.invite`. |
| 02 | Usuario | Cambiá el estado y los roles. Abrí el menú de Delta S.A. y distinguí quitar de la empresa de quitar de la organización. | `users.manage` para el cambio conjunto desde Usuarios. La ficha no edita la identidad personal. |
| 03 | Roles | Compará los roles Solo lectura. Filtrá por empresa, comprobá el alcance de Administrador y consultá Dueño. | `roles.read` para consultar. Crear, editar o dar de baja un rol personalizado exige `roles.manage`. |
| 04 | Rol | En Recursos humanos marcá Administrar en Roles. Ver queda incluido. Revisá la matriz de escritorio frente a las bandas por área del celular. | El editor conserva el alcance del rol existente. Un rol nuevo puede ser de organización o de una empresa concreta. |
| 05 | Cuentas | Buscá a Lucía Fernández. Compará la ficha personal y su pertenencia con la cuenta exclusiva de Laura Díaz. | Plataforma · `platform.accounts.read`. No se editan datos personales desde esta propuesta. |
| 06 | Cuentas | Filtrá por Operadores y compará invitación pendiente, suspensión y cuenta activa. | Es un filtro de Cuentas. La organización del usuario final no determina los permisos de Plataforma. |
| 07 | Cuenta-Plat | Abrí a Laura. En celular usá el menú para cambiar permisos. Compará con Martín, el propio operador. | La historia requiere `platform.audit.read`. Los permisos se asignan individualmente. |
| 08 | Cuenta-Plat | El borrador de Laura suma Ver cuentas a sus dos permisos anteriores. Vaciá el motivo, volvé a completar y revisá la confirmación. | `platform.operators.manage`, delegación, versión, motivo y confirmación de identidad según corresponda. |

## Condiciones para conservar al implementar

- **Roles y asignaciones.** Un rol personalizado no equivale a una asignación. `roles.assign` por sí solo no habilita la escritura. En la pantalla de miembros de una empresa aplica `company.members.manage`. La invitación tiene su propio permiso. Los roles de sistema están protegidos.
- **Límites de la administración.** Nadie concede ni retira permisos que no tiene. Se conserva un dueño activo, el último administrador activo de cada empresa y un operador activo que pueda administrar operadores. No se cambia la propia cuenta de operador. Una invitación sin aceptar no da permisos efectivos.
- **Jerarquía.** En escritorio se comparan columnas. En celular se agrupa por identidad y se prioriza estado, alcance y vigencia. Las acciones de decisión mantienen un área de toque de al menos 44 px en la maqueta principal. El tamaño visual compacto queda aprobado para V2A. No se aprueba una modificación global de botones al elegir estas vistas.
- **Diferencias a evaluar.** La cabecera de marca concentra resumen y acción. La edición larga deja las acciones abajo para conservarlas al desplazarse. La hoja de permisos usa una matriz en escritorio y controles por área en celular. En la consulta móvil de operador se priorizan los permisos otorgados. Las acciones destructivas tienen su propia confirmación.
- **Estados futuros de la aplicación.** Verificar de nuevo los permisos al guardar. Al cambiar de organización, perder acceso o cerrar la sesión, retirar datos y borradores. Resolver conflictos sin sobrescribir. En reintentos, respetar la espera del servidor y recuperar operaciones inciertas. La maqueta representa las decisiones y sus mensajes, sin llamadas a la API.

## Casos de aceptación de diseño

| Paso | Tablero | Situación | Control |
| --- | --- | --- | --- |
| 9 | V2A-Usuarios | Invitar usuario | Separá el rol de organización de los roles de empresa. Al cambiar la empresa se limpia la selección anterior. |
| 10 | V2A-Usuarios | Invitación sin confirmar | Una entrega incierta requiere consultar antes de reenviar. El estado de la invitación y la entrega se muestran por separado. |
| 11 | V2A-Usuario | Cambiar roles de empresa | El alcance es Delta S.A. Elegir un rol de esta empresa conserva el resto de los accesos. |
| 12 | V2A-Usuario | Agregar empresa | Solo deben ofrecerse empresas activas todavía disponibles y roles que correspondan a la seleccionada. |
| 13 | V2A-Usuario | Último dueño | La organización necesita un dueño activo. La restricción se vuelve a comprobar al guardar. |
| 14 | V2A-Roles | Crear rol | Al elegir una empresa específica, la matriz cambia a permisos de empresa. No se ofrece crear un rol para cada empresa. |
| 15 | V2A-Roles | Rol de sistema | Un rol de sistema conserva su nombre, alcance y permisos. No se muestra Guardar. |
| 16 | V2A-Roles | Rol de empresa | “Solo lectura” puede existir en varias empresas. La empresa identificada en el encabezado determina el alcance. |
| 17 | V2A-Roles | Rol en uso | Dar de baja un rol asignado se bloquea. El usuario debe revisar las asignaciones existentes. |
| 18 | V2A-Rol | Cambio simultáneo | La versión anterior no sobrescribe los cambios de otra persona. La acción devuelve a la revisión del rol. |
| 19 | V2A-Cuentas | Invitar operador | La cuenta de operador es exclusiva. Se necesita un correo disponible y al menos un permiso delegable. |
| 20 | V2A-Cuentas | Cuenta personal | La cuenta personal permite consultar los métodos de ingreso y sus organizaciones. No incluye el editor de operador. |
| 21 | V2A-Operadores | Invitación de operador | Una invitación pendiente no equivale a una cuenta con permisos efectivos. Revisá su entrega y vencimiento. |
| 22 | V2A-Operador | Operador actual | Quien opera en Plataforma no puede modificar su propia cuenta. La ficha permite consultar sus permisos. |
| 23 | V2A-Operador | Historial de seguridad | El historial exige su permiso específico. Los eventos y fechas son ficticios. |
| 24 | V2A-Operador | Quitar operador | Quitar el acceso es distinto de cambiar permisos. La ficha explica los efectos sobre sesiones y recuperación. |
| 25 | V2A-Operador | Último administrador | El ejemplo ilustra la protección del último administrador. La cuenta propia también tiene una restricción independiente. |
| 26 | V2A-Permisos | Confirmar identidad | La confirmación de identidad pertenece al flujo real. Esta vista no acepta códigos ni usa autenticadores. |
| 27 | V2A-Permisos | Falta el motivo | El motivo acompaña el cambio de permisos. El mensaje aparece junto al campo a corregir. |
| 28 | V2A-Permisos | Permiso retirado | Si se retira el permiso de lectura se ocultan los datos de la cuenta. La vuelta también requiere autorización. |
| 29 | V2A-Usuarios | Primera carga | La carga inicial se distingue de una lista vacía y del error de lectura. |
| 30 | V2A-Usuarios | Sin usuarios de empresa | La empresa seleccionada todavía no tiene usuarios. Volvé al listado general para consultar otras empresas. |
| 31 | V2A-Usuarios | Sin resultados | Limpiar la consulta recupera el listado de ejemplo. La búsqueda admite nombres sin tildes. |
| 32 | V2A-Cuentas | Error de lectura | Un error de lectura admite reintento. No se repite una operación de escritura. |
| 33 | V2A-Usuarios | Límite de solicitudes | El plazo mostrado es ilustrativo. La aplicación debe respetar el tiempo indicado por el servidor. |
| 34 | V2A-Usuario | Organización no disponible | Una organización no disponible impide continuar con la edición. No se muestran datos de otra organización. |
| 35 | V2A-Usuario | Solo lectura | Poder consultar un usuario no otorga permiso para cambiar sus roles, el estado o las empresas. |
| 36 | V2A-Rol | Cambios sin guardar | Descartar y volver a la edición son decisiones distintas. La maqueta no conserva el borrador al cambiar de vista. |
| 37 | V2A-Cuentas | Cuenta borrada | La cuenta borrada no vuelve a exponer los datos personales. |
| 38 | V2A-Permisos | Versión del operador | Los cambios de permisos dependen de la versión de la asignación. Al detectar un conflicto se debe revisar la versión vigente. |
| 39 | V2A-Permisos | Permisos no delegables | Quien administra operadores solo puede conceder y retirar permisos que también posee. |
| 40 | V2A-Usuario | Quitar de la organización | Quitar de la organización no elimina la cuenta personal. Verificá el nombre de la persona y la organización. |
| 41 | V2A-Roles | Confirmar baja de rol | El ejemplo usa un rol personalizado sin usuarios. Nunca se ofrece dar de baja un rol de sistema. |
| 42 | V2A-Usuario | Quitar de la empresa | Quitar de una empresa conserva la membresía en la organización y los accesos independientes. |

Los datos de ejemplo y los cambios son locales. No se cargan claves ni se envían invitaciones. La interacción entre vistas sirve para revisar los ejemplos. La implementación debe verificar persistencia y descarte del borrador, permisos, datos reales, auditoría, lector de pantalla, teclado virtual, textos largos y ambos idiomas.
