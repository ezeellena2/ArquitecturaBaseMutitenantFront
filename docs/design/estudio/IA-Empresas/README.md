# IA · Tres recorridos por empresa

**Propuesta para revisar.** Segunda pasada con 28 parejas de escritorio y teléfono. Los datos de Grupo Delta, permisos, tarifas, respuestas y pruebas son ficticios. Las opciones del Estudio cambian solo esta muestra. Las vistas aprobadas de [V2G](../V2G-Asistente/README.md) y [T22R](../T22R-Modalidad/README.md) siguen vigentes. Los cuatro pares de SQL de T22R dependen de K0.

Abrí el [Estudio](../../../../scripts/estudio-diseno/README.md) con `node scripts/estudio-diseno/servidor.mjs 4188` desde el front. Con **Probar** podés seguir los botones dentro del tablero. **Estados** permite saltar a un caso. En **Recorridos** elegí el título que empieza con IA y el dispositivo. Cada paso guiado parte de su propio ejemplo. Reiniciar el tablero descarta las elecciones locales. En la muestra se conserva el marco de [V2G](../V2G-Asistente/README.md) y el criterio de [V1E](../V1E-Sistema/guia.md). La navegación general del portal es ilustrativa.

| Persona y tarea | Inicio en el Estudio | Guías | Flujo y variantes por dispositivo |
|---|---|---|---|
| Dueña · Conectar el sistema | [Escritorio](http://127.0.0.1:4188/?tablero=IA-Conexion&marca=generico) · [Celular](http://127.0.0.1:4188/?tablero=M-IA-Conexion&marca=generico) | [Escritorio](../../recorridos/ia-dueno-escritorio.json) · [Celular](../../recorridos/ia-dueno-telefono.json) | 10 vistas y 16 casos independientes |
| Empleado · Consultar el inventario | [Escritorio](http://127.0.0.1:4188/?tablero=IA-Pregunta&marca=generico) · [Celular](http://127.0.0.1:4188/?tablero=M-IA-Pregunta&marca=generico) | [Escritorio](../../recorridos/ia-empleado-escritorio.json) · [Celular](../../recorridos/ia-empleado-telefono.json) | 8 vistas y 14 casos independientes |
| Administradora · Administrar IA y gasto | [Escritorio](http://127.0.0.1:4188/?tablero=IA-Proveedor&marca=generico) · [Celular](http://127.0.0.1:4188/?tablero=M-IA-Proveedor&marca=generico) | [Escritorio](../../recorridos/ia-admin-escritorio.json) · [Celular](../../recorridos/ia-admin-telefono.json) | 10 vistas y 18 casos independientes |

## Qué probar

1. **Lucía, dueña.** Compará los dos túneles. Confirmá la identidad antes de probar los permisos. Buscá inventario, revisá las columnas, modificá el mínimo y el significado de Stock. Aprobá y probá desde Inicio. Contrastá con Solo administración. El enlace, las credenciales y el certificado son muestras inertes. La vista de ejemplo es Inventario por depósito.
2. **Bruno, empleado.** Probá «poco stock», «agotados» y «disponibles» con los botones o el teclado. Elegí un rango. Inspeccioná el origen y luego cambiá a Delta Sur desde el selector de empresa. Contrastá pregunta incompatible, respuesta parcial, cero coincidencias y revocación. El compositor reconoce ejemplos acotados en español.
3. **Lucía, administradora.** Compará modelos con el mismo volumen ficticio. Verificá quién paga texto y voz, destino y campos autorizados. Revisá los permisos efectivos, simulá la prueba y guardá. Entrá en Uso y actualizá el gasto. El mes de ejemplo refleja la financiación histórica. Un modelo nuevo se aplicaría a consultas futuras.
4. **Martín, operador.** Abrí [Plataforma](http://127.0.0.1:4188/?tablero=IA-Plataforma&marca=generico) o [su par móvil](http://127.0.0.1:4188/?tablero=M-IA-Plataforma&marca=generico). Compará prepago común y topes de clave. Agotá el saldo de ejemplo. El operador es otra cuenta y no entra desde Configuración de la organización.

## Segunda pasada

- **Origen, Columnas, Filtros, Revisión.** La fila elegida se desplaza horizontalmente cuando falta ancho. Probá a 320 px. Las flechas, Inicio y Fin mueven el foco. Enter activa la opción. La solapa actual queda visible. Intentá saltar un paso, elegir otra tabla, quitar Stock y salir con cambios. En Revisión compará versiones y probá un cambio de estructura. La maqueta deja explorar una vista de inventario.
- **Definiciones.** Desde Resultado corregí «poco stock» a tres unidades. Se puede aplicar una vez o enviar una sugerencia. La revisión de Lucía se abre desde Aprobada. Son dos ejemplos independientes con datos fijos. Describir un campo no modifica la condición obligatoria.
- **Consultas.** Desde Pregunta compará clientes totales y zona 3. Abrí «Activo sin definir» y «Filtro omitido». En Resultado probá «Más resultados», «Resultado parcial» y «Permiso revocado». En Detalle, «Consulta anterior» conserva su hora al volver. La actualización es simulada. Cancelar el cambio de empresa conserva el estado. Confirmar abre un contexto limpio.
- **Proveedor.** En Configuración podés ir directo a Uso y volver. Desde Clave propia simulá rotación o revocación. En Modelos compará calidad y costo con las mismas preguntas. Simulá el filtro omitido y verificá que el modelo observado quede excluido. En Ensayo recuperá IA-184 tras salir y volver. En Uso compará moneda, titular, fuente y corte. «Solo consumo» es una variante a decidir. Hoy la ruta de Organización exige permiso para configurar.

## Correspondencia con el producto

Los tres recorridos corresponden a Organización. El último tablero de administración abre un caso independiente de Plataforma. Los identificadores de la columna Parejas llevan el prefijo IA- en escritorio y M-IA- en celular. Los capítulos son los de V1E. Las piezas de referencia ya existen en el front. Las extensiones de IA y SQL quedan para diseño y contrato.

| Parejas | Permiso y origen | Base y capítulos | Pieza de referencia | Cambio y resultado que se revisa |
|---|---|---|---|---|
| Conexion, Tunel, Prueba | externaldatabases.manage y alcance efectivo, muestra de conexión | T22R-Conexion y BX-Conexion · 07–08 | DetailGrid | Distinguir enlace, identidad y permisos. Bloquear lo incierto. |
| Origen, Campos | Igual, metadatos de muestra | T22R-Consulta · 03–05 | Picker | Encontrar la vista sin habilitar campos por descubrimiento. |
| Reglas, Revision, Aprobada | Igual, lectura declarativa | T22R-Consulta · 05–06 | DetailGrid | Separar filtro y descripción. Revalidar ante cambios. Probar solo con permisos de consulta. |
| Pregunta, Aclarar | assistant.use y lectura autorizada, catálogo de muestra | V2G-Inicio, Consentimiento y Respuesta · 02, 06 | AssistantWorkspace, AssistantNotice | Aclaración para un solo turno. |
| Resultado, Detalle, Limite, Cambio | Igual, filas y revisión de la lectura | V2G-Respuesta e Historial · 03–04, 10–11 | AssistantThread, ListCard | Distinguir alcance, momento y resultado parcial. Cambiar de empresa sin arrastrar datos. |
| Proveedor, Modelos, Privacidad | assistant.configure, oferta habilitada | T22R-Proveedor, T22R-Modelos y V2G-Consentimiento · 04–08 | AssistantSettingsEditor, ModelSelect | Comparar la oferta desde Organización sin editar el catálogo de Plataforma. |
| Accesos, Ensayo | Administración de conexión y de IA, permiso de lectura para la prueba | V2G-Configuracion, T22R-Consulta y Proveedor · 07, 10–11 | DetailGrid, AssistantSettingsEditor | Distinguir administrar y consultar, confirmar tras la prueba, recuperar un intento incierto. |
| Uso, Costos | assistant.configure, registro local y extracto de ejemplo | V2G-Dia y Presupuesto · 04, 07, 11 | AssistantUsageSummary, AssistantUsageRows | Comparar importes por período y clave sin sumarlos y conservar el gasto desconocido como pendiente. |
| Estructura, Conocimiento | Administración de lectura y alcance vigente | T22R-Consulta · 05–06 | DetailGrid | Confirmar columnas modificadas, dejar excluidas las nuevas, revisar definiciones por versión. |
| Corregir, Clientes | Consulta autorizada | V2G-Respuesta · 02, 06 | AssistantThread | Proponer sin compartir filas, pedir aclaración o frenar ante un filtro ausente. |
| Claves, Evaluacion | Configuración de IA | T22R-Proveedor y Modelos · 07–08 | AssistantSettingsEditor | Rotación, revocación y comparación con referencias independientes. |
| Plataforma | Operador con lectura de uso de Plataforma | V2G-Presupuesto · 04, 11 | PlatformAssistantUsagePage | Saldo, alertas y límites sin dar acceso a la operación del cliente. |

## Alcance de la revisión

Las cuatro marcas se pueden elegir en el Estudio. La revisión abarca los dos tamaños de cada tablero, los casos alternativos y la navegación de ejemplo. Las guías suman 152 pasos contando ambos dispositivos. La fuente de 1440 × 900 se redistribuye a 768 y la de 390 × 844 a 320. Quedan para revisión humana la experiencia propuesta, el acceso al ensayo, el detalle del gasto y la presentación de los filtros visibles. El servidor deberá imponer el aislamiento y la autorización. La maqueta no acredita seguridad, instalación, consumo, permisos, exactitud de respuestas ni funcionamiento con proveedores reales. La promoción, la traducción completa y la implementación quedan fuera de esta entrega.
