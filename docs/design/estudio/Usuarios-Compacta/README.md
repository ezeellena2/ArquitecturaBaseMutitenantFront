# Usuarios de Organización · Lista compacta

**Aprobación visual del 18/12/2026 · Decisión 325.** Genérico, Nexobyte, Tower Travel y Del Sud. Esta pareja manda para el aspecto y la interacción de consulta del listado. Complementa [V2A, paso 01](../V2A-Accesos/README.md) y [V6A, A02](../V6A-Base/README.md). Mismo listado, sin sumar una tarea ni una ruta. La implementación de este ajuste queda pendiente.

En el Estudio abrí [escritorio](http://127.0.0.1:4179/?tablero=Usuarios-Compacta&marca=generico) o [celular](http://127.0.0.1:4179/?tablero=M-Usuarios-Compacta&marca=generico). En **Probar** tocá el nombre, cerrá y probá ⋮. En **Estados** cambiá de permiso. [Recorrido de escritorio](../../recorridos/usuarios-compacta-escritorio.json) y [recorrido de celular](../../recorridos/usuarios-compacta-telefono.json). Los tres perfiles son ejemplos con datos ficticios. Menú y lectura se pueden probar. La búsqueda y las operaciones de gestión son ilustrativas.

**Decisión 329 del 19/12/2026.** El [cierre visual de Usuarios](../V7A/piloto.md#cierre-visual-aprobado) integra esta lista con el marco de Administración, la ficha y las confirmaciones en Genérico. La pareja conserva su aprobación previa en las cuatro marcas. U15 y M18 separan la decisión de quitar de una empresa y el resultado. La implementación queda pendiente.

## Composición

Nombre e iniciales abren la consulta. La fila muestra el estado activo mediante un punto junto al nombre. Excepciones escritas. En escritorio se conserva la empresa. El correo, los roles y las relaciones se leen en el detalle. La cuenta con varias empresas muestra la lista completa en la consulta de ejemplo. La fecha expresa antigüedad o vigencia según el caso.

El detalle se centra en escritorio y sube desde abajo en celular. El menú aparece junto al botón en escritorio y como hoja inferior en celular. Ver detalle reemplaza al menú abierto. Separar las acciones delicadas al final. Al volver a la aplicación conservar búsqueda, filtros, empresa, página, orden, posición y foco. Mantener avisos de entrega incierta, permisos perdidos y borrado pendiente antes de actuar.

## Menú por situación

| Registro con gestión e invitación | Opciones además de Ver detalle |
| --- | --- |
| Tomás · activo | Editar acceso, Administrar roles, Administrar empresas, Dar de baja, Quitar de la organización |
| Bruno · de baja | Editar acceso, Administrar roles, Administrar empresas, Reactivar, Quitar de la organización |
| Sofía y Nicolás · invitación vigente o vencida | Administrar roles, Administrar empresas, Reenviar invitación, Revocar invitación |
| Diego · por borrar | Quitar de la organización |

La lectura requiere `users.read`. Gestión y asignaciones dependen de `users.manage` y del alcance delegable. Reenvío y revocación precisan `users.invite`, identidad de invitación vigente para esa acción y un estado compatible. El filtro de empresa requiere `companies.read`. No ampliar permisos de miembro, organización o empresa. En solo consulta se omite ⋮. Con solo invitación y lectura se mantiene para invitaciones. Último dueño, propia cuenta, acciones registradas por módulos y cambios concurrentes siguen sus reglas.

La ficha de lectura no reemplaza la edición de V2A-Usuario y V6A-A03. Los accesos de gestión llevan a las secciones autorizadas de esa ficha. Conservar los canales, confirmaciones y restricciones del [piloto](../V7A/piloto.md). Operadores de Plataforma mantienen permisos individuales.

## Qué probar

Usá [LC01–LC09](../V1E-Sistema/pruebas.md#listas-compactas). Para cada nueva familia registrar el dato que identifica, el que ayuda a decidir, la información de la ficha y el menú permitido. Compará [el inventario](../revision-compacta.md). El cambio de otra familia exige su propio antes y después.
