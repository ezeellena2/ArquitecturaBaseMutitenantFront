# Accesos y empresas · Listas compactas

**Decisión 326 · Aprobación del 18/12/2026.** Siete parejas en Genérico, Nexobyte, Tower Travel y Del Sud. En estos listados rigen la fila, el menú y la ficha breve de esta carpeta. [Usuarios](../Usuarios-Compacta/README.md) es el patrón. [V2A](../V2A-Accesos/README.md) y [V2B](../V2B-Empresas/README.md) conservan edición, validaciones, confirmación, carga, vacío, errores y regreso. [V6A](../V6A-Base/README.md) A04 y A05 siguen como contraste de comportamiento. Ninguna ruta, operación o concesión nueva. Adopción en la aplicación pendiente.

Abrí **Probar**. Buscá por nombre cuando haya buscador, abrí el detalle, cerrá y compará ⋮. En **Estados** alterná Gestión completa, Acceso parcial y Solo consulta. Los [28 pasos de escritorio](../../recorridos/accesos-compactos-escritorio.json) y los [28 de celular](../../recorridos/accesos-compactos-telefono.json) usan los mismos registros ficticios. Gestión, alta y orden son ilustrativos. El ejemplo permite alternar entre Cuentas y su filtro y pasar de Delta S.A. a sus pestañas. Al saltar entre lienzos revisá el perfil de destino. El selector del Estudio simula un caso por tablero.

| Origen y pareja compacta | Dato decisivo y prueba | Acceso parcial |
| --- | --- | --- |
| V2A-Roles · Roles y permisos · [Escritorio](http://127.0.0.1:4179/?marca=generico&tablero=LC1-Roles) · [Celular](http://127.0.0.1:4179/?marca=generico&tablero=M-LC1-Roles) | **Rol y alcance.** El alcance distingue a los tres roles Solo lectura. La ficha muestra descripción, usuarios y permisos. Probá Auditor para ver por qué la baja está bloqueada. | Solo puede consultar permisos. Los roles del sistema siguen protegidos. |
| V2A-Cuentas · Cuentas · [Escritorio](http://127.0.0.1:4179/?marca=generico&tablero=LC1-Cuentas) · [Celular](http://127.0.0.1:4179/?marca=generico&tablero=M-LC1-Cuentas) | **Persona y perfil.** Las cuentas de operador se distinguen de las personales. El estado de excepción se escribe. Abrí a Lucía, Ana o Diego para contrastar gestión, suspensión y baja pendiente. | Solo administra operadores y sus invitaciones. Sin gestión de cuentas personales. |
| V2A-Operadores · Operadores · [Escritorio](http://127.0.0.1:4179/?marca=generico&tablero=LC1-Operadores) · [Celular](http://127.0.0.1:4179/?marca=generico&tablero=M-LC1-Operadores) | **Filtro de Cuentas.** Compará a Laura con Martín, que es la cuenta en uso, y con la invitación de Julieta. Los permisos se asignan de manera individual. Quitar el operador y borrar la cuenta son acciones diferentes. | Solo administra operadores. Se ocultan la suspensión, la baja de la cuenta y el cierre de sesiones. |
| V2B-Empresas · Empresas · [Escritorio](http://127.0.0.1:4179/?marca=generico&tablero=LC1-Empresas) · [Celular](http://127.0.0.1:4179/?marca=generico&tablero=M-LC1-Empresas) | **Empresa y estado.** El CUIT queda en una columna en escritorio y en el detalle móvil. Desde Delta S.A. se puede pasar a Miembros o a Roles. Delta Centro muestra la reactivación. | Puede consultar miembros de Delta S.A. sin editar empresas ni administrar roles. |
| V2B-Miembros · Miembros · [Escritorio](http://127.0.0.1:4179/?marca=generico&tablero=LC1-Miembros) · [Celular](http://127.0.0.1:4179/?marca=generico&tablero=M-LC1-Miembros) | **Vínculo en Delta S.A..** El rol se ve en la ficha móvil. La última administradora queda identificada. La baja afecta a la empresa. La invitación de Sofía permite reenvío o revocación. | Administra solo los vínculos de esta empresa. Sin acceso a la ficha de Usuarios de Organización. |
| V2B-Roles · Roles de empresa · [Escritorio](http://127.0.0.1:4179/?marca=generico&tablero=LC1-RolesEmpresa) · [Celular](http://127.0.0.1:4179/?marca=generico&tablero=M-LC1-RolesEmpresa) | **Solo roles propios.** La empresa se identifica antes de la lista. No se mezclan los roles globales ni se simulan filas para llenar espacio. El acceso de edición conserva el alcance de Delta S.A. | Puede consultar el rol, sin edición ni alta. |
| V2B-Organizaciones · Organizaciones · [Escritorio](http://127.0.0.1:4179/?marca=generico&tablero=LC1-Organizaciones) · [Celular](http://127.0.0.1:4179/?marca=generico&tablero=M-LC1-Organizaciones) | **Organización y situación.** Gamma y Epsilon esperan decisión. Grupo Delta permite suspensión. En Beta están la reactivación y el cierre. Sigma muestra el reintento del alta. La ficha de Plataforma no abre una sesión en la organización. | Solo puede abrir la ficha de Plataforma. Las decisiones sobre el estado requieren permiso de gestión. |

## Menús de los registros de referencia

En el perfil de gestión cada menú comienza con Ver detalle. La ficha se centra en escritorio y se abre desde abajo en celular. Si no hay acciones adicionales se omite ⋮. El nombre sigue disponible. Sin ojo, sin segunda columna de texto debajo del nombre. Un bloqueo que hay que explicar se distingue de una acción que el perfil no puede descubrir.

| Lista | Registro | Opciones adicionales |
| --- | --- | --- |
| Roles y permisos | Recursos humanos | Editar rol, Dar de baja |
| Cuentas | Lucía Fernández | Cerrar sus sesiones, Suspender, Borrar la cuenta |
| Operadores | Laura Díaz | Cambiar permisos, Restablecer el autenticador, Cerrar sus sesiones, Suspender, Quitar operador, Borrar la cuenta |
| Empresas | Delta S.A. | Ver miembros, Ver roles de la empresa, Editar empresa, Dar de baja |
| Miembros | Tomás Acosta | Cambiar roles, Ver usuario, Dar de baja en la empresa |
| Roles de empresa | Solo lectura | Editar rol |
| Organizaciones | Gamma S.A. | Ver ficha completa, Aprobar, Rechazar |

## Casos que cambian la decisión

- En Roles buscá Solo lectura y distinguí el ámbito. En Dueño consultá permisos del sistema. En Auditor verificá la explicación de la baja bloqueada. El nombre del rol no acredita permiso.
- En Cuentas compará Ana suspendida, Diego por borrar y la invitación de Julieta. En Operadores verificá la cuenta propia, la última administración y la delegación permitida. Separá administrar cuentas de administrar operadores. Un operador tiene permisos individuales.
- En Empresas la reactivación de Delta Centro sustituye a la baja. En Miembros la última administradora no se puede quitar. Cambiar el vínculo en Delta S.A. no elimina la cuenta. La invitación no equivale a un miembro activo. La edición del rol de empresa permanece en esa empresa.
- En Organizaciones reservá aprobar y rechazar para pendientes. La suspendida permite reactivar o cerrar, la activa admite suspensión y un alta fallida tiene su propio reintento. Consultar la ficha no habilita el acceso al espacio de la organización.
- Aplicá [LC01–LC09](../V1E-Sistema/pruebas.md#listas-compactas). Probá primera y última fila, nombres largos, foco, Escape y volver con filtros. En una implementación revalidá permiso, acceso, alcance y versión al abrir y antes de confirmar. Ante revocación retirás los datos y las acciones. La maqueta no ejecuta esas operaciones.
