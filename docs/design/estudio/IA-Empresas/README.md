# MCP e IA · Plataforma y organizaciones

**Propuesta para revisar.** 78 parejas de escritorio y teléfono. Los datos de Grupo Delta, permisos, tarifas, respuestas y pruebas son ficticios. Las opciones del Estudio cambian solo esta muestra. Las vistas aprobadas de [V2G](../V2G-Asistente/README.md) y [T22R](../T22R-Modalidad/README.md) siguen vigentes. Los cuatro pares de SQL de T22R dependen de K0.

Abrí el [Estudio](../../../../scripts/estudio-diseno/README.md) con `node scripts/estudio-diseno/servidor.mjs 4194` desde el front. Con **Probar** podés seguir los botones dentro del tablero. **Estados** permite saltar a un caso. En **Recorridos** elegí el título que empieza con IA y el dispositivo. Cada paso guiado parte de su propio ejemplo. Reiniciar el tablero descarta las elecciones locales. En la muestra se conserva el marco de [V2G](../V2G-Asistente/README.md) y el criterio de [V1E](../V1E-Sistema/guia.md). La navegación general del portal es ilustrativa.

| Persona y tarea | Inicio en el Estudio | Guías | Flujo y variantes por dispositivo |
|---|---|---|---|
| Administración de organización · MCP | [Escritorio](http://127.0.0.1:4194/?tablero=IA-OrgCentroMCP&marca=generico) · [Celular](http://127.0.0.1:4194/?tablero=M-IA-OrgCentroMCP&marca=generico) | [Escritorio](../../recorridos/ia-propio-escritorio.json) · [Celular](../../recorridos/ia-propio-telefono.json) | 11 vistas y 24 casos independientes |
| Operador · MCP propio de Plataforma | [Escritorio](http://127.0.0.1:4194/?tablero=IA-PlatCentroMCP&marca=generico) · [Celular](http://127.0.0.1:4194/?tablero=M-IA-PlatCentroMCP&marca=generico) | [Escritorio](../../recorridos/ia-operacion-escritorio.json) · [Celular](../../recorridos/ia-operacion-telefono.json) | 11 vistas y 24 casos independientes |
| Operador · Constructor de Plataforma | [Escritorio](http://127.0.0.1:4194/?tablero=IA-PlatServidoresMCP&marca=generico) · [Celular](http://127.0.0.1:4194/?tablero=M-IA-PlatServidoresMCP&marca=generico) | [Escritorio](../../recorridos/ia-constructor-escritorio.json) · [Celular](../../recorridos/ia-constructor-telefono.json) | 11 vistas y 30 casos independientes |
| Administradora · Crear y publicar un MCP | [Escritorio](http://127.0.0.1:4194/?tablero=IA-ServidoresMCP&marca=generico) · [Celular](http://127.0.0.1:4194/?tablero=M-IA-ServidoresMCP&marca=generico) | [Escritorio](../../recorridos/ia-mcp-escritorio.json) · [Celular](../../recorridos/ia-mcp-telefono.json) | 11 vistas y 32 casos independientes |
| Dueña · Conectar el sistema | [Escritorio](http://127.0.0.1:4194/?tablero=IA-Conexion&marca=generico) · [Celular](http://127.0.0.1:4194/?tablero=M-IA-Conexion&marca=generico) | [Escritorio](../../recorridos/ia-dueno-escritorio.json) · [Celular](../../recorridos/ia-dueno-telefono.json) | 13 vistas y 29 casos independientes |
| Empleado · Consultar el inventario | [Escritorio](http://127.0.0.1:4194/?tablero=IA-Pregunta&marca=generico) · [Celular](http://127.0.0.1:4194/?tablero=M-IA-Pregunta&marca=generico) | [Escritorio](../../recorridos/ia-empleado-escritorio.json) · [Celular](../../recorridos/ia-empleado-telefono.json) | 11 vistas y 26 casos independientes |
| Administradora · Administrar IA y gasto | [Escritorio](http://127.0.0.1:4194/?tablero=IA-Proveedor&marca=generico) · [Celular](http://127.0.0.1:4194/?tablero=M-IA-Proveedor&marca=generico) | [Escritorio](../../recorridos/ia-admin-escritorio.json) · [Celular](../../recorridos/ia-admin-telefono.json) | 10 vistas y 20 casos independientes |

## Tres capacidades, dos accesos independientes

Abrí el centro del acceso correspondiente y activá **Probar**. Los dos ejemplos parten de sesiones separadas. Plataforma trabaja sobre sus propias conexiones y asistentes. La asistencia a una organización sigue en su ficha, con el alcance ya aprobado. La publicación o autorización de un MCP nunca republica herramientas de terceros.

| Tarea | Organización | Plataforma |
|---|---|---|
| MCP e integraciones | [Escritorio](http://127.0.0.1:4194/?tablero=IA-OrgCentroMCP&marca=generico) · [Celular](http://127.0.0.1:4194/?tablero=M-IA-OrgCentroMCP&marca=generico) | [Escritorio](http://127.0.0.1:4194/?tablero=IA-PlatCentroMCP&marca=generico) · [Celular](http://127.0.0.1:4194/?tablero=M-IA-PlatCentroMCP&marca=generico) |
| MCP del sistema | [Escritorio](http://127.0.0.1:4194/?tablero=IA-OrgSistemaMCP&marca=generico) · [Celular](http://127.0.0.1:4194/?tablero=M-IA-OrgSistemaMCP&marca=generico) | [Escritorio](http://127.0.0.1:4194/?tablero=IA-PlatSistemaMCP&marca=generico) · [Celular](http://127.0.0.1:4194/?tablero=M-IA-PlatSistemaMCP&marca=generico) |
| Autorizar cliente | [Escritorio](http://127.0.0.1:4194/?tablero=IA-OrgAutorizarMCP&marca=generico) · [Celular](http://127.0.0.1:4194/?tablero=M-IA-OrgAutorizarMCP&marca=generico) | [Escritorio](http://127.0.0.1:4194/?tablero=IA-PlatAutorizarMCP&marca=generico) · [Celular](http://127.0.0.1:4194/?tablero=M-IA-PlatAutorizarMCP&marca=generico) |
| Conexiones externas | [Escritorio](http://127.0.0.1:4194/?tablero=IA-OrgExternosMCP&marca=generico) · [Celular](http://127.0.0.1:4194/?tablero=M-IA-OrgExternosMCP&marca=generico) | [Escritorio](http://127.0.0.1:4194/?tablero=IA-PlatExternosMCP&marca=generico) · [Celular](http://127.0.0.1:4194/?tablero=M-IA-PlatExternosMCP&marca=generico) |
| Agregar conexión | [Escritorio](http://127.0.0.1:4194/?tablero=IA-OrgDestinoMCP&marca=generico) · [Celular](http://127.0.0.1:4194/?tablero=M-IA-OrgDestinoMCP&marca=generico) | [Escritorio](http://127.0.0.1:4194/?tablero=IA-PlatDestinoMCP&marca=generico) · [Celular](http://127.0.0.1:4194/?tablero=M-IA-PlatDestinoMCP&marca=generico) |
| Autenticación | [Escritorio](http://127.0.0.1:4194/?tablero=IA-OrgMetodoMCP&marca=generico) · [Celular](http://127.0.0.1:4194/?tablero=M-IA-OrgMetodoMCP&marca=generico) | [Escritorio](http://127.0.0.1:4194/?tablero=IA-PlatMetodoMCP&marca=generico) · [Celular](http://127.0.0.1:4194/?tablero=M-IA-PlatMetodoMCP&marca=generico) |
| Vincular acceso | [Escritorio](http://127.0.0.1:4194/?tablero=IA-OrgIdentidadMCP&marca=generico) · [Celular](http://127.0.0.1:4194/?tablero=M-IA-OrgIdentidadMCP&marca=generico) | [Escritorio](http://127.0.0.1:4194/?tablero=IA-PlatIdentidadMCP&marca=generico) · [Celular](http://127.0.0.1:4194/?tablero=M-IA-PlatIdentidadMCP&marca=generico) |
| Aprobar herramientas | [Escritorio](http://127.0.0.1:4194/?tablero=IA-OrgCatalogoMCP&marca=generico) · [Celular](http://127.0.0.1:4194/?tablero=M-IA-OrgCatalogoMCP&marca=generico) | [Escritorio](http://127.0.0.1:4194/?tablero=IA-PlatCatalogoMCP&marca=generico) · [Celular](http://127.0.0.1:4194/?tablero=M-IA-PlatCatalogoMCP&marca=generico) |
| Asignar asistentes | [Escritorio](http://127.0.0.1:4194/?tablero=IA-OrgAsistentesMCP&marca=generico) · [Celular](http://127.0.0.1:4194/?tablero=M-IA-OrgAsistentesMCP&marca=generico) | [Escritorio](http://127.0.0.1:4194/?tablero=IA-PlatAsistentesMCP&marca=generico) · [Celular](http://127.0.0.1:4194/?tablero=M-IA-PlatAsistentesMCP&marca=generico) |
| Probar y habilitar | [Escritorio](http://127.0.0.1:4194/?tablero=IA-OrgSimularMCP&marca=generico) · [Celular](http://127.0.0.1:4194/?tablero=M-IA-OrgSimularMCP&marca=generico) | [Escritorio](http://127.0.0.1:4194/?tablero=IA-PlatSimularMCP&marca=generico) · [Celular](http://127.0.0.1:4194/?tablero=M-IA-PlatSimularMCP&marca=generico) |
| Administrar conexión | [Escritorio](http://127.0.0.1:4194/?tablero=IA-OrgEstadoMCP&marca=generico) · [Celular](http://127.0.0.1:4194/?tablero=M-IA-OrgEstadoMCP&marca=generico) | [Escritorio](http://127.0.0.1:4194/?tablero=IA-PlatEstadoMCP&marca=generico) · [Celular](http://127.0.0.1:4194/?tablero=M-IA-PlatEstadoMCP&marca=generico) |
| Constructor | [Escritorio](http://127.0.0.1:4194/?tablero=IA-ServidoresMCP&marca=generico) · [Celular](http://127.0.0.1:4194/?tablero=M-IA-ServidoresMCP&marca=generico) | [Escritorio](http://127.0.0.1:4194/?tablero=IA-PlatServidoresMCP&marca=generico) · [Celular](http://127.0.0.1:4194/?tablero=M-IA-PlatServidoresMCP&marca=generico) |

1. **MCP del sistema.** Inspeccioná el catálogo de la identidad, revisá el cliente, autorizá y revocá. En organización compará Mi cuenta con Integración. En Plataforma probá lecturas de operador. Los clientes, consentimientos y domicilios HTTPS son ficticios.
2. **Conexiones externas.** Agregá un servidor, elegí alcance y detectá el acceso. Usá solo la dirección de ejemplo. Simulá OAuth personal o una cuenta técnica. En Token Bearer y Clave de API compará credencial individual y compartida. Al cambiar el titular se descarta la credencial de prueba. HTTP Basic y acceso público ilustran opciones de compatibilidad por aprobar. Con Método especial se frena el alta. No ingreses secretos.
3. **Herramientas y asistentes.** Aprobá una lectura. Compará las entradas de Esquema modificado. Asigná al asistente principal o al personalizado, habilitá el canal interno que corresponda y revisá la prueba permitida y la denegada. Confirmá, pausá o retirale el acceso. En Acceso personal pendiente verificá que cada persona debe vincular su cuenta.
4. **Mis servidores MCP.** Las once vistas del constructor llevan el prefijo Plat en Plataforma. Allí solo hay una fuente de Plataforma, sin empresas ni particiones de clientes. En organización, probá las conexiones exclusivas y compartidas.

Los tableros reproducen el alta guiada, los bloqueos y la administración de una conexión ficticia. El proveedor real, sus opciones compatibles, la autenticación en navegador y la persistencia quedan fuera de la maqueta. El selector de Estados permite probar variantes sin realizar llamadas. Se conserva la propuesta de [MCP aprobada](../../lienzo/canvas-mcp.json). Las nuevas variantes de acceso y permisos quedan para decisión humana.

## Crear y publicar un MCP

Desde **Mis servidores MCP** activá **Probar**. Elegí **Crear MCP**, inventá un nombre y usá una conexión de ejemplo. Los pasos mantienen el borrador dentro de esa simulación. Al abrir un tablero independiente se carga un caso preparado. Podés crear dos servidores, suspender uno y volver al listado para comparar.

| Tarea | Estudio | Qué revisar |
|---|---|---|
| Crear | [Escritorio](http://127.0.0.1:4194/?tablero=IA-CrearMCP&marca=generico) · [Celular](http://127.0.0.1:4194/?tablero=M-IA-CrearMCP&marca=generico) | Seleccioná una conexión ya verificada. El alta técnica tiene guía propia. |
| Explorar | [Escritorio](http://127.0.0.1:4194/?tablero=IA-OrigenMCP&marca=generico) · [Celular](http://127.0.0.1:4194/?tablero=M-IA-OrigenMCP&marca=generico) | Elegí una tabla y una vista. Descubrir una relación no habilita otro objeto. |
| Autorizar | [Escritorio](http://127.0.0.1:4194/?tablero=IA-CamposMCP&marca=generico) · [Celular](http://127.0.0.1:4194/?tablero=M-IA-CamposMCP&marca=generico) | Compará lo visible en el portal con lo que se puede compartir. |
| Generar | [Escritorio](http://127.0.0.1:4194/?tablero=IA-HerramientasMCP&marca=generico) · [Celular](http://127.0.0.1:4194/?tablero=M-IA-HerramientasMCP&marca=generico) | Seguí con las herramientas automáticas o agregá una propia. |
| Personalizar | [Escritorio](http://127.0.0.1:4194/?tablero=IA-EditarMCP&marca=generico) · [Celular](http://127.0.0.1:4194/?tablero=M-IA-EditarMCP&marca=generico) | Elegí columna y parámetro. El tipo se deduce de la columna. |
| Habilitar | [Escritorio](http://127.0.0.1:4194/?tablero=IA-CanalesMCP&marca=generico) · [Celular](http://127.0.0.1:4194/?tablero=M-IA-CanalesMCP&marca=generico) | Elegí acceso y canales, confirmá la entrega externa. En estricta probamos solo el portal. |
| Probar | [Escritorio](http://127.0.0.1:4194/?tablero=IA-PruebaMCP&marca=generico) · [Celular](http://127.0.0.1:4194/?tablero=M-IA-PruebaMCP&marca=generico) | Cambiá de identidad y verificá la denegación. La salida es ficticia. |
| Publicar | [Escritorio](http://127.0.0.1:4194/?tablero=IA-PublicarMCP&marca=generico) · [Celular](http://127.0.0.1:4194/?tablero=M-IA-PublicarMCP&marca=generico) | Comprobá versión, proyección y destinos antes de confirmar. |
| Conectar | [Escritorio](http://127.0.0.1:4194/?tablero=IA-ConectarMCP&marca=generico) · [Celular](http://127.0.0.1:4194/?tablero=M-IA-ConectarMCP&marca=generico) | Compará el Asistente, WhatsApp interno y los clientes externos. La URL es de ejemplo. |
| Administrar | [Escritorio](http://127.0.0.1:4194/?tablero=IA-GestionMCP&marca=generico) · [Celular](http://127.0.0.1:4194/?tablero=M-IA-GestionMCP&marca=generico) | Iniciá una revisión o suspendé el acceso en todos los canales. |

El diseño propone una conexión por MCP, cuentas internas verificadas para WhatsApp y autorización individual para clientes compatibles. La maqueta muestra una herramienta personalizada adicional con una condición de igualdad. No limita la cantidad prevista en el producto. Queda por aprobar la política de salida por destino. No se publica ningún servicio real.

## Recorridos de apoyo

1. **Lucía, dueña.** Compará los dos túneles. Confirmá la identidad antes de probar los permisos. Buscá inventario, revisá las columnas, modificá el mínimo y el significado de Stock. Aprobá y probá desde Inicio. Contrastá con Solo administración. El enlace, las credenciales y el certificado son muestras inertes. La vista de ejemplo es Inventario por depósito.
2. **Bruno, empleado.** Probá «poco stock», «agotados» y «disponibles» con los botones o el teclado. Elegí un rango. Inspeccioná el origen y luego cambiá a Delta Sur desde el selector de empresa. Contrastá pregunta incompatible, respuesta parcial, cero coincidencias y revocación. El compositor reconoce ejemplos acotados en español.
3. **Lucía, administradora.** Compará modelos con el mismo volumen ficticio. Verificá quién paga texto y voz, destino y campos autorizados. Revisá los permisos efectivos, simulá la prueba y guardá. Entrá en Uso y actualizá el gasto. El mes de ejemplo refleja la financiación histórica. Un modelo nuevo se aplicaría a consultas futuras.
4. **Martín, operador.** Abrí [Plataforma](http://127.0.0.1:4194/?tablero=IA-Plataforma&marca=generico) o [su par móvil](http://127.0.0.1:4194/?tablero=M-IA-Plataforma&marca=generico). Compará prepago común y topes de clave. Agotá el saldo de ejemplo. El operador es otra cuenta y no entra desde Configuración de la organización.

## Una modalidad para toda la organización

| Quién | Dónde | Qué probar |
|---|---|---|
| Administración de IA | [Escritorio](http://127.0.0.1:4194/?tablero=IA-Privacidad&marca=generico) · [Celular](http://127.0.0.1:4194/?tablero=M-IA-Privacidad&marca=generico) | Compará Conversacional (recomendado) y Privacidad estricta. La modalidad se aplica a todas las empresas. Revisá el destino, los accesos y el ensayo antes de guardar. |
| Administración de la lectura | [Escritorio](http://127.0.0.1:4194/?tablero=IA-DatosIA&marca=generico) · [Celular](http://127.0.0.1:4194/?tablero=M-IA-DatosIA&marca=generico) | Revisá qué campos ya permitidos para la consulta podrían salir al proveedor en conversacional. En una lectura nueva se propone empezar sin campos compartidos. En estricta ningún resultado sale. |
| Empleado | [Escritorio](http://127.0.0.1:4194/?tablero=IA-Dialogo&marca=generico) · [Celular](http://127.0.0.1:4194/?tablero=M-IA-Dialogo&marca=generico) | Preguntá por bulones M8, seguí con «¿Y en el depósito Norte?» y abrí el origen. En **Estados** elegí **Privacidad estricta** y repetí la prueba. El portal muestra las cantidades y el modelo solo recibe la pregunta y el catálogo autorizado. |

**Estados** simula ejemplos independientes. La elección de administración no se guarda entre tableros. El empleado ve la modalidad vigente y carece de controles para modificarla. Conectar la base para Inicio tampoco publica herramientas para clientes externos como Codex.

## Bases y definiciones por empresa

El alcance de las conexiones y la revisión humana de definiciones fueron elegidos el 17/12. La presentación sigue en propuesta. Para probarlos en pocos pasos usá estos ejemplos independientes.

| Caso | En el Estudio | Qué comprobar |
|---|---|---|
| Conexión de organización | [Datos por empresa](http://127.0.0.1:4194/?tablero=IA-Alcance&marca=generico) · [Celular](http://127.0.0.1:4194/?tablero=M-IA-Alcance&marca=generico) | En Conexion elegí Toda la organización. En el inventario repetí el código o quitá el campo. Se bloquea la verificación. Elegí el catálogo, aprobá los datos comunes y volvé. El filtro de inventario se conserva. |
| Consulta genérica | [Productos](http://127.0.0.1:4194/?tablero=IA-Productos&marca=generico) · [Celular](http://127.0.0.1:4194/?tablero=M-IA-Productos&marca=generico) | Sin definiciones previas, consultá motivo_baja nulo. Probá texto vacío y «¿Y los activos?». El criterio explícito se usa una sola vez. |
| Consulta | [Clientes](http://127.0.0.1:4194/?tablero=IA-Clientes&marca=generico) · [Celular](http://127.0.0.1:4194/?tablero=M-IA-Clientes&marca=generico) | Alterná entre empresas con permiso. Norte muestra 48 y Sur 27. Solo zona 3 da 12 y 4. No se suman. En «Activo aprobado» Norte muestra 31 y Sur pide aclaración. |
| Empleado | [Proponer](http://127.0.0.1:4194/?tablero=IA-Proponer&marca=generico) · [Celular](http://127.0.0.1:4194/?tablero=M-IA-Proponer&marca=generico) | Elegí el significado para esta pregunta. Enviar a revisión es opcional. Mientras esté pendiente, volver a preguntar requiere aclaración. |
| Administración | [Revisar](http://127.0.0.1:4194/?tablero=IA-Definicion&marca=generico) · [Celular](http://127.0.0.1:4194/?tablero=M-IA-Definicion&marca=generico) | Revisá la propuesta de ejemplo de Bruno. Aceptar, editar o descartar afecta solo a Norte. En «Versión anterior» se bloquea la aprobación. En Accesos elegí «Base compartida» para comparar permisos. |

El paso entre personas se representa con casos separados. Ningún botón cambia la cuenta o los permisos de quien navega. Los datos ficticios vuelven al ejemplo inicial al abrir otro tablero.

## Otras situaciones

- **Origen, Columnas, Filtros, Revisión.** La fila elegida se desplaza horizontalmente cuando falta ancho. Probá a 320 px. Las flechas, Inicio y Fin mueven el foco. Enter activa la opción. La solapa actual queda visible. Intentá saltar un paso, elegir otra tabla, quitar Stock y salir con cambios. En Revisión compará versiones y probá un cambio de estructura. La maqueta deja explorar una vista de inventario.
- **Definiciones.** Desde Resultado corregí «poco stock» a tres unidades. Se puede aplicar una vez o enviar una sugerencia. La revisión de Lucía se abre desde Aprobada. Son dos ejemplos independientes con datos fijos. Describir un campo no modifica la condición obligatoria.
- **Consultas.** Desde Pregunta compará clientes totales y zona 3. Abrí «Activo sin definir» y «Filtro omitido». En Resultado probá «Más resultados», «Resultado parcial» y «Permiso revocado». En Detalle, «Consulta anterior» conserva su hora al volver. La actualización es simulada. Cancelar el cambio de empresa conserva el estado. Confirmar abre un contexto limpio.
- **Proveedor.** En Configuración podés ir directo a Uso y volver. Desde Clave propia simulá rotación o revocación. En Modelos compará calidad y costo con las mismas preguntas. Simulá el filtro omitido y verificá que el modelo observado quede excluido. En Ensayo recuperá IA-184 tras salir y volver. En Uso compará moneda, titular, fuente y corte. En «Solo consumo», Clara revisa importes y topes con el nuevo permiso de lectura solicitado. Quedan fuera de su alcance los cambios de modelos, claves y límites. Hoy la ruta de Organización exige permiso para configurar.

## Correspondencia con el producto

Cinco recorridos corresponden a Organización y dos al acceso propio de Plataforma. El último tablero de administración abre un caso independiente de Plataforma. Los identificadores de la columna Parejas llevan el prefijo IA- en escritorio y M-IA- en celular. Los capítulos son los de V1E. Las piezas de referencia ya existen en el front. Las extensiones de IA y SQL quedan para diseño y contrato.

| Parejas | Permiso y origen | Base y capítulos | Pieza de referencia | Cambio y resultado que se revisa |
|---|---|---|---|---|
| Org y Plat · CentroMCP, SistemaMCP, AutorizarMCP | Usuario o integración de organización y operador propio · catálogo y consentimiento | MCP-Integraciones-Org, MCP-Integracion-Alta y V2D · 01, 06, 10 | OrganizationIntegrationPages, DetailGrid | Separar clientes y capacidades según la identidad. Revocar sin afectar otro cliente. |
| Org y Plat · ExternosMCP, DestinoMCP, MetodoMCP, IdentidadMCP | Administrar conexiones propias · proveedor simulado | MCP-Cliente y MCP-Cliente-Alta · 03, 05, 08 | DetailGrid, Banner, Picker | Elegir alcance, método y cuenta. Resolver una incompatibilidad sin solicitar secretos. |
| Org y Plat · CatalogoMCP, AsistentesMCP, SimularMCP, EstadoMCP | Administración y uso separado por asistente y canal | MCP-Cliente-Probar, MCP-Integracion-Rotar · 06–08, 10–12 | StatusBadge, DetailGrid, Banner | Aprobar lectura, asignar, verificar, pausar y volver a vincular. |
| Plat · once vistas del constructor | Operador autorizado de Plataforma · fuente propia | V2D y pares de constructor de las cinco filas siguientes | DetailGrid, Picker, Button | Conservar selectores y pasos para el operador sin mostrar empresas ni accesos ajenos. |
| ServidoresMCP, GestionMCP | Empresa · administrar MCP, listado de muestra | V2A-Usuarios · 01–04, 11 | OrganizationIntegrationPages, StatusBadge | Adaptar listado y ficha a servidores independientes. Aislar suspensión y revisión. |
| CrearMCP, OrigenMCP, CamposMCP | Empresa · administrar y conexión autorizada | T22R-Conexion y Consulta · 03–05, 08 | DetailGrid, Picker | Adaptar conexión verificada, selección múltiple y salidas restringidas. |
| HerramientasMCP, EditarMCP | Empresa · editar borrador | T22R-Consulta · 04–05 | DetailGrid, Button | Diseñar catálogo automático y parámetros opcionales. |
| CanalesMCP, PublicarMCP | Empresa · publicar con alcance delegable | V2G-Consentimiento · 06, 10 | Banner, DetailGrid | Confirmar destinatario, canal y revisión antes de compartir. |
| PruebaMCP, ConectarMCP | Empresa · probar con lectura y conectar | V2G-Respuesta, T22R-Conexion · 07–08, 11–12 | AssistantThread, DetailGrid | Comparar autorización y entrega para cada canal. |
| Conexion, Tunel, Prueba | externaldatabases.manage y alcance efectivo, muestra de conexión | T22R-Conexion y BX-Conexion · 07–08 | DetailGrid | Distinguir enlace, identidad y permisos. Bloquear lo incierto. |
| Origen, Campos | Igual, metadatos de muestra | T22R-Consulta · 03–05 | Picker | Encontrar la vista sin habilitar campos por descubrimiento. |
| DatosIA | Administración de la lectura, selección de columnas | T22R-Consulta · 05–06 | DetailGrid | Revisar el subconjunto autorizado para el proveedor según la modalidad de la organización. |
| Reglas, Revision, Aprobada | Igual, lectura declarativa | T22R-Consulta · 05–06 | DetailGrid | Separar filtro y descripción. Revalidar ante cambios. Probar solo con permisos de consulta. |
| Pregunta, Aclarar | assistant.use y lectura autorizada, catálogo de muestra | V2G-Inicio, Consentimiento y Respuesta · 02, 06 | AssistantWorkspace, AssistantNotice | Aclaración para un solo turno. |
| Dialogo | assistant.use y lectura autorizada, ejemplo de inventario | V2G-Respuesta · 02–04 | AssistantThread | Comparar repreguntas, origen y filtros en ambas modalidades. |
| Resultado, Detalle, Limite, Cambio | Igual, filas y revisión de la lectura | V2G-Respuesta e Historial · 03–04, 10–11 | AssistantThread, ListCard | Distinguir alcance, momento y resultado parcial. Cambiar de empresa sin arrastrar datos. |
| Proveedor, Modelos, Privacidad | assistant.configure, oferta habilitada | T22R-Proveedor, T22R-Modelos y V2G-Consentimiento · 04–08 | AssistantSettingsEditor, ModelSelect | Comparar la oferta desde Organización sin editar el catálogo de Plataforma. |
| Accesos, Ensayo | Administración de conexión y de IA, permiso de lectura para la prueba | V2G-Configuracion, T22R-Consulta y Proveedor · 07, 10–11 | DetailGrid, AssistantSettingsEditor | Distinguir administrar y consultar, confirmar tras la prueba, recuperar un intento incierto. |
| Productos | Consulta autorizada de Productos | V2G-Respuesta · 02–04 | AssistantThread, ListCard | Aplicar la condición explícita. Pedir aclaración cuando el significado es ambiguo. |
| Uso, Costos | assistant.configure o lectura de consumo propuesta, registro local y extracto de ejemplo | V2G-Dia y Presupuesto · 04, 07, 11 | AssistantUsageSummary, AssistantUsageRows | Comparar importes por período y clave sin sumarlos y conservar el gasto desconocido como pendiente. |
| Alcance | Administración de conexión y acceso a las empresas vinculadas | T22R-Consulta · 04–05, 08 | DetailGrid, Picker | Verificar vínculos antes de aprobar. Un objeto común requiere su propia aprobación. |
| Proponer | Consulta autorizada de Clientes | V2G-Respuesta · 05–06 | AssistantThread | Corregir el filtro de una pregunta y decidir si se envía la definición. |
| Definicion | Administración en la empresa correspondiente | T22R-Consulta · 05, 10 | DetailGrid | Verificar empresa, lectura y versión antes de publicar. |
| Estructura, Conocimiento | Administración de lectura y alcance vigente | T22R-Consulta · 05–06 | DetailGrid | Confirmar columnas modificadas, dejar excluidas las nuevas, revisar definiciones por versión. |
| Corregir, Clientes | Consulta autorizada | V2G-Respuesta · 02, 06 | AssistantThread | Proponer sin compartir filas, pedir aclaración o frenar ante un filtro ausente. |
| Claves, Evaluacion | Configuración de IA | T22R-Proveedor y Modelos · 07–08 | AssistantSettingsEditor | Rotación, revocación y comparación con referencias independientes. |
| Plataforma | Operador con lectura de uso de Plataforma | V2G-Presupuesto · 04, 11 | PlatformAssistantUsagePage | Saldo, alertas y límites sin dar acceso a la operación del cliente. |

## Alcance de la revisión

Las cuatro marcas se pueden elegir en el Estudio. Los botones y ejemplos simulan respuestas locales. La revisión abarca los dos tamaños de cada tablero, los casos alternativos y la navegación de ejemplo. Las guías suman 526 pasos contando ambos dispositivos. La fuente de 1440 × 900 se redistribuye a 768 y la de 390 × 844 a 320. Quedan para revisión humana la experiencia propuesta, el acceso al ensayo, el detalle del gasto y la presentación de los filtros visibles. El servidor deberá imponer el aislamiento y la autorización. La maqueta no acredita seguridad, instalación, consumo, permisos, exactitud de respuestas ni funcionamiento con proveedores reales. La promoción, la traducción completa y la implementación quedan fuera de esta entrega.
