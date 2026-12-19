# V4A · Formularios, carpetas y catálogos

**Presentación de listas · Decisión 327.** [Formularios e integraciones](../Formularios-Compactos/README.md) para V4A-Formularios, V4A-Recuperar, V4A-Catalogos, V4A-Biblioteca, V4A-Faltan, V4A-Datos. Usar la pareja compacta para identificación, acciones y consulta. Conservar aquí el resto de estados, permisos, edición y regreso.

**Aprobación visual del 17/12/2026.** Genérico, Nexobyte, Tower Travel y Del Sud. La copia aprobada conserva los 46 lienzos y 180 situaciones específicas por dispositivo. La selección de Estados agrega seis casos comunes por pareja. En la aplicación siguen pendientes la implementación de la modernización y las verificaciones de permisos, datos, idioma inglés, dispositivos físicos y concurrencia.

[Inventario y originales](../inventario-v4.md#v4a) · [Escritorio](../../recorridos/v4a-escritorio.json) · [Celular](../../recorridos/v4a-telefono.json) · [Biblioteca](../V1E-Sistema/guia.md)

## Recorrido por tarea

En el Estudio abrí V4A-Formularios o M-V4A-Formularios. Elegí Recorridos → V4A. Los pasos representan casos independientes. En la tabla, cada ID tiene una contraparte con el prefijo M-. Las muestras se presentan en español.

| Pasos | Tarea y pareja | Permiso o alcance | Decisión de diseño |
| --- | --- | --- | --- |
| 1–10 | A01 · Encontrar un formulario · [V4A-Formularios](V4A-Formularios.dc.html) | forms.read, formrecords.read, formrecords.create o formapprovals.decide según acción | Arrancá por el acceso de carga. Pasá a Gestión para comparar canales, versión y pendientes. Al volver se conservan la carpeta y la selección. |
| 11–15 | A02 · Entrar desde el menú de carpetas · [V4A-Menu](V4A-Menu.dc.html) | E26 conserva el permiso del elemento. La carpeta no concede acceso | Desplegá Visitas y entrá a Visita a cliente. El menú solo enumera formularios activos y accesibles en la empresa. Los catálogos quedan en su lista. |
| 16–22 | A03 · Crear una carpeta · [V4A-Crear](V4A-Crear.dc.html) | forms.manage según E26 | Se propone el primer ícono libre. Elegí formularios de dos páginas y revisá el borrador. El alta se bloquea mientras espera la respuesta. |
| 23–29 | A04 · Filtrar y asignar carpetas · [V4A-Asignar](V4A-Asignar.dc.html) | forms.manage para formularios, formcatalogs.manage para catálogos | Filtrar cambia la vista. Asignar cambia el objeto. En un catálogo se puede elegir destino sin obtener el permiso de crear carpetas. |
| 30–38 | A05 · Mover o borrar carpetas · [V4A-Mover](V4A-Mover.dc.html) | forms.manage según E26 | Compará mover con eliminar. Una carpeta con hijos sigue en el nivel superior. Mostrá cantidades y qué se conserva en la confirmación. |
| 39–44 | A06 · Elegir la entrada según acceso · [V4A-Entrada](V4A-Entrada.dc.html) | E26 conserva el permiso del elemento. La carpeta no concede acceso | Es la misma Visita a cliente. Primero se comprueba lectura o aprobación, después carga y por último gestión. No se obtiene acceso por la carpeta. |
| 45–55 | A07 · Recuperar la vista de carpetas · [V4A-Recuperar](V4A-Recuperar.dc.html) | E26 conserva el permiso del elemento. La carpeta no concede acceso | La vista de administración puede mostrar carpetas que no aparecen en el menú. Al reintentar se mantiene la elección salvo que se haya retirado el acceso. |
| 56–64 | A08 · Explorar catálogos · [V4A-Catalogos](V4A-Catalogos.dc.html) | formcatalogs.read para abrir. Ver usos requiere forms.read | Filtrá por carpeta, origen y estado. Compará una propuesta sin guardar con un pendiente registrado. No deduzcas el historial por la cantidad de usos actuales. |
| 65–72 | A09 · Revisar un catálogo manual · [V4A-Manual](V4A-Manual.dc.html) | formcatalogs.read para abrir. Ver usos requiere forms.read | Revisá el catálogo a mano, su presentación y las dependencias. El ejemplo por persona se limita a quien puede consultar sus datos. |
| 73–79 | A10 · Configurar origen de miembros o contactos · [V4A-Origen](V4A-Origen.dc.html) | formcatalogs.manage para cambiar | Compará el filtro de miembros con el de contactos. Todas las condiciones se aplican juntas. Un origen restringido no devuelve nombres ni explicaciones sobre clientes. |
| 80–86 | A11 · Definir campos del catálogo · [V4A-Campos](V4A-Campos.dc.html) | formcatalogs.manage para cambiar | La clave queda fija al guardar. El cambio de tipo y las reglas se comprueban sobre las opciones activas antes de guardar el catálogo. |
| 87–94 | A12 · Editar opciones y sus valores · [V4A-Opciones](V4A-Opciones.dc.html) | formcatalogs.manage para cambiar | Abrí una opción y volvé al conjunto. Listo conserva cambios en el editor. Guardar cambios es un paso distinto. Si está en uso, se ofrece la baja. |
| 95–106 | A13 · Importar opciones · [V4A-Importar](V4A-Importar.dc.html) | formcatalogs.manage para cambiar | Desde Opciones elegí archivo o texto. Revisá altas, cambios y bajas. Corregí rechazos y volvé a revisar. Para aplicar se conserva la misma revisión y archivo. |
| 107–111 | A14 · Ordenar las opciones · [V4A-Ordenar](V4A-Ordenar.dc.html) | formcatalogs.manage para cambiar | Elegí un campo y su sentido o mové con flechas. Los números se ordenan por valor. Los vacíos quedan al final y el orden abarca todas las páginas. |
| 112–120 | A15 · Revisar sugerencias de catálogo · [V4A-Asistente](V4A-Asistente.dc.html) | formcatalogs.manage y Asistente para proponer | Revisá qué se agrega, modifica o quita. Llevar al editor no guarda. Una propuesta de catálogo pendiente exige aprobación humana para activarse. |
| 121–129 | A16 · Eliminar un catálogo · [V4A-Eliminar](V4A-Eliminar.dc.html) | formcatalogs.manage para cambiar | Solo un catálogo local con historial completo y sin uso admite eliminación. Compará bloqueo por reserva, evidencia insuficiente y referencia creada al confirmar. |
| 130–135 | A17 · Buscar en la biblioteca · [V4A-Biblioteca](V4A-Biblioteca.dc.html) | forms.manage | Filtrá por categoría y buscá una plantilla publicada. El regreso conserva la página y el filtro. Una biblioteca sin publicaciones tiene su propio estado. |
| 136–141 | A18 · Inspeccionar una plantilla · [V4A-Plantilla](V4A-Plantilla.dc.html) | forms.manage | Compará preguntas y reglas sugeridas con la revisión publicada de Plataforma. La lectura prevista se ilustra con un comprobante. El original no cambia. |
| 142–151 | A19 · Crear borrador desde plantilla · [V4A-Borrador](V4A-Borrador.dc.html) | forms.manage | Elegí la carpeta desde la ficha y revisá el prefijo. Los catálogos se copian como nuevos. Reintentar recupera el mismo borrador. Cambiar el destino obliga a revisar. |
| 152–158 | A20 · Revisar temas sin formulario · [V4A-Faltan](V4A-Faltan.dc.html) | forms.manage y Asistente | Elegí un tema y abrilo en el Asistente. El ejemplo conserva el tema al volver. Una propuesta requiere revisión antes de guardar o publicar. |
| 159–165 | A21 · Administrar datos de personas · [V4A-Datos](V4A-Datos.dc.html) | formpersondata.manage. Para valores, también users.read | Separá definición y valores. Ver nombres y valores exige lectura de usuarios. Antes de cambiar la fuente se informa cuántas personas perderán el dato. |
| 166–172 | A22 · Asignar datos en la ficha de usuario · [V4A-Usuario](V4A-Usuario.dc.html) | users.manage para editar el miembro. Verificar datos de persona según operación | Entrá desde Usuarios a Datos. Se edita la membresía vigente de Grupo Delta. Al perder acceso se retiran los valores y se cancela la escritura. |
| 173–180 | A23 · Configurar Formularios de Organización · [V4A-Configuracion](V4A-Configuracion.dc.html) | forms.read y forms.manage para cambiar | Compará lo configurado con el máximo y el resultado efectivo. Incluye archivos, procesamiento y conservación documental. Los límites globales se consultan desde Organización. |

## Límites y cruces

- A01–A07 conservan E26. El grupo organiza la navegación. Solo se muestran formularios activos y permitidos. Administración permite ver carpetas vacías. La asociación de catálogos tampoco otorga gestión de carpetas.
- A08–A16 conservan el acceso a los valores y el historial. A13 se integra en Opciones en ambos tamaños. Pegar agrega y el archivo reemplaza. Antes de aplicar se revisan bajas, filas rechazadas, identidad de archivo y versión. La decisión 320 bloquea la eliminación si falta evidencia de que nunca hubo uso.
- A17–A20 usan la biblioteca publicada. A19 incorpora carpeta, prefijo y resumen de la copia en celular. Si hay catálogos se exige además formcatalogs.manage. Una repetición conserva destino e identidad. El borrador queda separado de la publicación.
- A21–A23 separan definición de datos, valores del miembro y límites de Organización. Contrastar V2A, V2C y V1E. Ninguna muestra cambia una cuenta, ejecuta una propuesta ni modifica recursos reales.
