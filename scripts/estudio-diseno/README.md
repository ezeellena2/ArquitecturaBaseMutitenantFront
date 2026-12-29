# Estudio de diseño · Multitenant

Herramienta local del front para consultar el lienzo, diseñar variantes y preparar fuentes nuevas. Usa las dependencias del front. Desde la raíz de este repositorio ejecutá `npm run estudio` y abrí [el Estudio](http://127.0.0.1:4179/). Para otro puerto usá `npm run estudio -- 4180`. Si falta el navegador de pruebas para PNG, instalalo con `npx --yes playwright install chromium`. Cerrá el servidor con Ctrl+C. No hace falta levantar la aplicación, Aspire o una cuenta de Claude.

## Listas de las cuatro tandas

El [control V1 a V6](../../docs/design/estudio/revision-compacta.md) conserva las fuentes anteriores. Las listas se abren desde [Accesos](../../docs/design/estudio/Accesos-Compactos/README.md), [Actividad](../../docs/design/estudio/Actividad-Compacta/README.md), [Comunicación](../../docs/design/estudio/Comunicacion-Compacta/README.md) y [Formularios](../../docs/design/estudio/Formularios-Compactos/README.md). En Probar usá el nombre y el menú de la fila. En Estados compará las variantes disponibles. En Recorridos elegí el mismo dispositivo. Para contrastar el marco del producto conservá el lateral y el submenú según la [sección activa](../../docs/design/estudio/revision-compacta.md#navegación-de-escritorio).

## Accesos administrativos

Abrí [V2C](../../docs/design/estudio/V2C-Configuracion/README.md) para los recorridos de 92 pasos. Del 01 al 08 revisá configuración de Organización, dominios y página. Del 09 al 16 compará las auditorías, especialmente 12 y 15. Los pasos 17 a 92 cubren variantes independientes.

Abrí [V2D](../../docs/design/estudio/V2D-Plataforma/README.md) para los dos recorridos de 128 pasos. Revisá 01–12 para configuración global, 13–20 para recuperación y 21–24 para documentos legales. Los pasos 25–128 son situaciones independientes.

Abrí [V2E](../../docs/design/estudio/V2E-Inicio/README.md) para los dos recorridos de 128 pasos. Compará 09–11 en celular con el encabezado anterior, 13–16 para errores y 17–24 para la política y las ejecuciones de E10.

Abrí [V2F](../../docs/design/estudio/V2F-WhatsApp/README.md) para revisar WhatsApp de Plataforma en ambos recorridos de 178 pasos. Los pasos 15, 27 y 32 incluyen las tres mejoras aprobadas. Los pasos 33–178 son situaciones independientes.

Abrí [V2G](../../docs/design/estudio/V2G-Asistente/README.md) para los 229 pasos de Asistente y Campana por dispositivo. Pasos 01–20 y 37–38 de Organización, 21–36 y 39–40 de Plataforma. Los casos independientes empiezan en el 41. Cierre visual de V2.

Abrí [V3A](../../docs/design/estudio/V3A-WhatsApp/README.md) para los 333 pasos por dispositivo. Los pasos 43–44 corresponden al acceso personal, los demás al de Organización. Revisá la ventana de 24 horas en 09–12 y la reactivación en 45–48. El bloque 49–56 ilustra propuestas sujetas a calificación y reportes.

Abrí [V2B](../../docs/design/estudio/V2B-Empresas/README.md) para los recorridos de 82 pasos. Del 01 al 08 revisá Empresas, del 09 al 16 Organizaciones y del 17 al 82 los casos adicionales en cada marca y tamaño.

Abrí [V2A](../../docs/design/estudio/V2A-Accesos/README.md) en los dos recorridos de 42 pasos. En cada marca, del 01 al 04 se revisa Organización, del 05 al 08 Plataforma y del 09 al 42 las restricciones y variantes. El filtro de operadores comparte Cuentas. Para comparar usá la referencia por tarea y dispositivo.

## Sistema de diseño V1E

Desde el front ejecutá `node scripts/estudio-diseno/servidor.mjs 4201` si el puerto está libre. Abrí [escritorio](http://127.0.0.1:4201/?tablero=V1E-Sistema&marca=generico) o [celular](http://127.0.0.1:4201/?tablero=M-V1E-Sistema&marca=generico). Si elegís otro puerto, ajustá el enlace. Usá el selector de marca o cambiá `generico` por `nexobyte`, `tower-travel` o `del-sud`.

En **Estados** elegí capítulo y en **Probar** navegá la biblioteca. Para comparar dos casos por capítulo abrí **Recorridos** y elegí V1E para tu dispositivo. Cada recorrido contiene 12 capítulos y 24 estados aplicados. En MS los pasos 36–38 recorren Configuración y 39–56 los avisos. La [guía](../../docs/design/estudio/V1E-Sistema/guia.md) explica qué reutilizar.

Al modificar las referencias corré `node --test scripts/estudio-diseno/sistema-visual.test.mjs scripts/estudio-diseno/catalogo.test.mjs` y montá ambos ids con `inventario.mjs`. Completá la [revisión visual](../../docs/design/estudio/V1E-Sistema/pruebas.md).

## Recorrido corto

1. Abrí [la bandeja N1](http://127.0.0.1:4179/?tablero=NT-Bandeja&marca=generico). Con **Probar** buscá S-082 y probá el menú de una fila. Esc vuelve al lienzo. La muestra no envía ni persiste avisos.
2. Abrí [la comparación de teléfono](http://127.0.0.1:4179/?tablero=M-NT-Bandeja&marca=tower-travel&comparar=M-Campana-25). A muestra la referencia y B la selección. En el inspector podés cambiar el tablero y la marca de A. El selector superior cambia B.
3. En Biblioteca elegí un lienzo y su página, o buscá en todos por título o identificador sin extensión. El selector de dispositivo filtra la lista. Tocá Teléfono o Escritorio cuando haya una pareja con el prefijo M-. En las copias el salto lleva a la referencia del otro tamaño.
4. Arrastrá el fondo, usá la rueda para acercarte al puntero, el porcentaje para tamaño real y Ajustar para centrar. Mapa encuadra la página. Los tableros pequeños aparecen como referencias hasta acercarse. Se mantienen hasta ocho marcos activos. Arrastrá el título de un tablero para moverlo, sin alterar la fuente.
5. Estados permite cambiar los valores declarados en `data-props`. Probar activa los controles del prototipo y sigue enlaces internos disponibles. Recorridos lee las guías de `docs/design/recorridos`. Se puede avanzar paso a paso con las flechas. Cuando el estado antiguo ya no existe, el visor lo avisa.
6. **Nuevo** crea un lienzo local desde la selección. Duplicar suma copias a páginas de ese lienzo. El signo + de página toma la selección como punto de partida. Editar texto cambia las apariciones del texto exacto en la vista. Comentá tocando un punto, revisá o resolvé desde el inspector. Los cambios del editor son capas locales, incluso sobre una fuente histórica. Para agregar estructura o comportamiento usá las fuentes editables.
7. Exportá la pantalla seleccionada como HTML con sus recursos base incrustados o como PNG a sus medidas. Exportá el lienzo como JSON del Estudio para continuar en otro navegador con las mismas fuentes. Importar crea copias con ids nuevos y revisión pendiente. El JSON no reemplaza los manifiestos de Claude. Los cambios de la sesión interactiva dentro del tablero se reinician al volver a renderizar.

## Seguimiento de diseño

Abrí [Seguimiento de Avisos](http://127.0.0.1:4179/?tablero=NT-Bandeja&marca=generico&panel=seguimiento) o usá **Seguimiento** desde cualquier proyecto. El selector de marca del panel cambia la consulta. Abrir un resultado aplica esa marca. Cada fila identifica página, dispositivo e ID. Los contadores agrupan tableros en la marca seleccionada. El total de pantallas agrupa una pareja por el prefijo `M-`. Pulsá un contador para filtrar por estado y otra vez para quitar el filtro. Buscá también por el texto del control.

- **Abrir** selecciona el tablero. En el inspector elegí el estado del prototipo antes de registrar una decisión. **Recorrer** abre la primera escena de ese tablero en su guía. Salí del recorrido para volver al estado editable.
- **Exportar selección** descarga el resultado filtrado con la referencia de la fuente, la marca, la vista, el control, los comentarios pendientes y la decisión local. Es un informe de consulta. Para conservar el lienzo editable usá Exportar → JSON.
- La revisión se registra en el navegador. Su clave incorpora identificador, revisión de fuente, marca, estados y sustituciones de texto. La revisión incluye los recursos visuales compartidos. Cambiar de contexto no traslada la aprobación. La importación conserva el antecedente como nota y deja las copias en revisión.

| Estado | Uso |
|---|---|
| Diseñada | Existe la fuente, sin constancia de revisión para esta versión. |
| En revisión | Hay una edición o está en evaluación. Las aprobaciones históricas sin versión quedan para reconfirmar. |
| Con observaciones | Hay comentarios abiertos o una observación explícita. Resolvé los comentarios antes de avanzar. |
| Lista para presentar | La versión coincide con la comparación interna registrada en el manifiesto o un revisor la dejó lista en su navegador. |
| Aprobada | Desde Lista para presentar, registrá solo una decisión humana explícita sobre esa vista. |
| Implementada | Desde Aprobada, indicá la referencia del cambio en la aplicación. |
| Verificada | Desde Implementada, indicá la prueba del comportamiento real. |

Son anotaciones locales. El registro de producto va en la spec. El panel no autoriza programación, no consulta el CI ni modifica el conductor.

### Propuesta de Avisos

En [el manifiesto](../../docs/design/estudio/NT-Bandeja/canvas.json), `controles` asocia cada ID base con su spec, ruta o anfitrión, resultado esperado y caso límite. `revisiones` identifica las fuentes que se revisaron. Una modificación posterior que cambie su identidad vuelve a requerir revisión. Para actualizar la referencia tras el cotejo, tomar la propiedad `revision` de cada tablero revisado en el catálogo local. Nunca reemplazar todas las versiones por el solo hecho de montar los archivos.

Las parejas comparten `escenas.js` y `escenas.css` dentro de su carpeta para filtros, estados, composición y simulación. El generador y la exportación incorporan ambos recursos en el documento. Los tableros de Bandeja conservan su molde histórico adaptado. Los JSON `avisos-nNN-escritorio` y `avisos-nNN-telefono` dan contexto, acción, destino, resultado y caso límite. La verificación de etapa y la publicación de Diseño siguen siendo independientes.

## Datos y límites

El servidor escucha en la interfaz local, lee los originales y entrega los tableros en marcos aislados. No hay sincronización externa ni escritura desde el servidor en los repositorios. El navegador conserva copias, posiciones, textos, anotaciones y revisión por origen y puerto. El historial de deshacer dura la sesión. Exportá antes de borrar datos del navegador. Los cambios simultáneos en dos pestañas pueden sobrescribirse. Usá solo datos ficticios. Un HTML descargado conserva el código del prototipo y requiere fuentes de confianza.

Original usa la composición histórica. Las variantes leen los tokens de `src/index.css`, los nombres en español y los recursos de `public/brands`. El adaptador de clases de `marcas.css` aproxima el aspecto actual. Un tablero con medidas fijas conserva su geometría. Revisá contra la aplicación real los elementos particulares, colores fijos y comportamiento adaptable. La aprobación local corresponde al diseño y marca indicados. No publica en Claude, no modifica el estado de las etapas ni sustituye la decisión de producto.

## Crear fuentes versionables

Usá la [skill de diseño](../../../ArquitecturaBaseMutitenant/.agents/skills/diseno-multitenant/SKILL.md) y la [guía del lienzo](../../docs/design/lienzo/README.md). El generador copia una pareja a una carpeta nueva de `docs/design/estudio`. Rechaza nombres ocupados. Ejemplo desde el front para una propuesta con identificador libre.

```sh
node scripts/estudio-diseno/crear.mjs Usuarios Mi-Propuesta "Mi propuesta"
```

Adaptá ambos archivos, las notas y el manifiesto antes de presentarlos. Las rutas a los recursos compartidos se mantienen relativas al proyecto. Para más tableros de la misma página, conservá un solo manifiesto, ids únicos, coordenadas y medidas. Reiniciá el servidor tras cambiar fuentes o tokens. El catálogo descubre automáticamente cada `docs/design/estudio/<id>/canvas.json`, separado de `docs/design/lienzo/canvas*.json`. Git versiona estas fuentes, con sus revisiones y diferencias. La promoción a Diseño, la incorporación a los recorridos de etapa y la publicación son pasos explícitos.

## Pasada visual de cierre

`node scripts/estudio-diseno/matriz-cierre.mjs` compila la app con datos ficticios y saca una vista por pantalla en ocho variantes, a 1440, 768, 390 y 320, y en inglés solo en Genérico a 768 y 320. Abrí `.local/cierre/index.html`. Arriba está lo que marcaron los controles y abajo una fila por pantalla. La captura muestra la pantalla entera, sin tope de largo hasta 16.000 px, y, a 768, con un panel del menú abierto, que es cuando queda menos lugar.

Cada apertura de Empresa recibe `organizationBrand` en la respuesta simulada de `/api/me`. La galería usa la marca de fábrica, Lima, Noche y Cielo con los cuatro identificadores históricos del Estudio, más `amarillo`, `negro`, `gris` y `rojo`. Amarillo carga Poppins. En Personal y Plataforma se conserva el aspecto de fábrica. Al comparar con un tablero original, recordá que solo tiene las cuatro muestras históricas.

- Los controles listan lo que se desplaza de costado, las palabras partidas, un texto o un botón encima de otro, lo que queda cortado a lo ancho o a lo alto, lo que se sale de su caja, un campo donde no se puede escribir, el texto que no se distingue del fondo, una clave sin traducir y los errores o pedidos sin respuesta simulada. No frenan la corrida. No ven todo: una pantalla sin borde rojo igual se mira.
- Una captura que no salió figura primera en la lista, con su motivo, y el comando termina con error y muestra cómo repetirla. La hoja se rehace cada 100 capturas. Si la corrida se corta, avisa que no terminó.
- La pasada entera borra las capturas anteriores de su carpeta y arranca de cero. Una parcial conserva las demás, que llevan una línea de puntos y su fecha y versión. `--carpeta .local/otra` guarda una prueba aparte.
- Para repetir algunas pantallas y conservar el resto de la hoja: `--solo usuarios,frm-editor`. También se puede acotar con `--marca generico` y `--ancho 768,320`. `--paginas 6` cambia cuántas se abren a la vez y `--no-build` reutiliza la última compilación.
- Las pantallas están en `pantallas-cierre.json`. Cada una nombra un caso de `scripts/capturas` como `etapa:id`. `ruta` abre otra pantalla con esos datos, `rutaCompu` cambia solo la dirección desde 768 y conserva los pasos, `sitio` abre la página publicada de una organización, `omitir` saltea los últimos pasos del caso, `pasos` agrega otros, `pestana` toca esa pestaña, `espera` cambia el texto que indica que está lista y `abrir768` toca antes un botón en la tableta. `cuenta` cambia datos de la persona que mira, `datos` suma respuestas de la sección `datos`, `anchos` limita los anchos y `muestraError` indica que la pantalla de error es lo esperado. `contadores` completa los pedidos del menú y del Inicio que muchos casos no traen. Las pantallas sin datos van en `pendientes`.

`matriz-usuarios.mjs` y `matriz-accesos.mjs` siguen sirviendo para comparar Usuarios y Accesos con su lienzo, estado por estado.

## Comprobaciones

- `node scripts/estudio-diseno/avisos.mjs` recorre estados declarados de las 61 parejas a 768 y 320 px, incluyendo controles de acciones y datos que deben ocultarse. Para una prueba dirigida agregá IDs de escritorio separados por espacios. Cada ID incluye su par.
- `node scripts/estudio-diseno/prueba-avisos.mjs` recorre decisiones, filtros, cambio de contexto, retiro de permisos, asistente y bloqueos en el navegador.
- `node scripts/estudio-diseno/prueba-seguimiento.mjs` comprueba el panel, los filtros, el recorrido, una decisión ficticia aislada y la exportación en un navegador descartable.

- `node --test scripts/estudio-diseno/*.test.mjs` verifica catálogo, estados, marcas y creación sin pisar diseños.
- `node scripts/estudio-diseno/prueba.mjs` usa Chromium con un puerto efímero y un perfil descartable para el recorrido del editor.
- `node scripts/estudio-diseno/inventario.mjs NT-Bandeja M-NT-Bandeja` comprueba el montaje de las fuentes pedidas. Sin argumentos recorre la biblioteca. Es un control de contenido, separado de la revisión visual.

**V3B · Aprobada el 17/12/2026.** [Notificaciones N1 a N3](../../docs/design/estudio/V3B-Notificaciones/README.md) tiene 14 parejas y 306 situaciones en las cuatro marcas. Abrí V3B-Bandeja o M-V3B-Bandeja. Los dos recorridos tienen 320 pasos cada uno. Revisá el paso 118 para el efecto de la pausa en 06. El panel NT conserva los antecedentes de las 61 pantallas.

**V3C · Aprobada el 17/12/2026.** [Notificaciones N4 a N6](../../docs/design/estudio/V3C-Notificaciones/README.md) tiene 21 parejas y 454 situaciones en las cuatro marcas. Abrí V3C-Politicas o M-V3C-Politicas. Los dos recorridos tienen 475 pasos cada uno. El panel NT conserva los antecedentes de las 61 pantallas.

**V3D · Aprobada el 17/12/2026.** [Notificaciones N7 a N9](../../docs/design/estudio/V3D-Notificaciones/README.md) tiene 12 parejas y 270 situaciones en las cuatro marcas. Abrí V3D-WhatsApp o M-V3D-WhatsApp. Los dos recorridos tienen 282 pasos cada uno. El paso 122 conserva la hora repetida de 41. El panel NT conserva los antecedentes de las 61 pantallas.

**V3E · Aprobada el 17/12/2026.** [N10 a N12](../../docs/design/estudio/V3E-Notificaciones/README.md) aporta 14 parejas y 327 situaciones en cada dispositivo. Abrí V3E-Conexion o M-V3E-Conexion. En Recorridos elegí **Notificaciones · 01–61** para el módulo completo o **Notificaciones · Integraciones** para los siete circuitos de revisión. [Índice de pantallas, tareas y accesos](../../docs/design/estudio/notificaciones.md).

**V3F · Aprobada el 17/12/2026.** [Soporte S1–S7](../../docs/design/estudio/V3F-Soporte/README.md) reúne 18 parejas y 279 situaciones por dispositivo. Abrí V3F-Pedidos o M-V3F-Pedidos. En Recorridos elegí V3F · Soporte y Notificaciones para los 39 cruces, o [Modernización · Cruces V0 a V3](../../docs/design/estudio/revision-transversal.md) para comparar doce circuitos en 66 pasos por tamaño. Los tableros SO permiten comparar el corte anterior.

**[V6A aprobada el 18/12/2026](../../docs/design/estudio/V6A-Base/README.md).** En Recorridos elegí V6A y el dispositivo. Pasos 1–134 para las 20 tareas y 135–147 para la comparación de listas.

**[V6B aprobada el 18/12/2026](../../docs/design/estudio/V6B-Bases/README.md).** Recorridos → V6B, 240 pasos por dispositivo. B01–B03 conexiones, B04–B08 administración y B09–B12 alcance, identidad, lectura y asistencia.

**[V6C aprobada el 18/12/2026](../../docs/design/estudio/V6C-MCP/README.md).** Recorridos → V6C, 280 pasos por dispositivo. C01 vigencias, C02–C07 Integraciones, C08–C10 conexiones externas y C11–C14 asistencia, avisos y permisos. [V6D aprobada e incorporada](../../docs/design/estudio/V6D-IA/README.md) conserva las fuentes T22R. En Recorridos abrí V6D con 59 pasos de proveedor y consumo y 55 de catálogo por dispositivo. V6 cerrada. [Contraste de V1–V6 con el front](../../docs/design/estudio/revision-integral.md). [Revisión transversal de V6](../../docs/design/estudio/revision-v6.md).

**V5 · Inventario definitivo.** [44 originales y sus tareas](../../docs/design/estudio/inventario-v5.md). [V5A aprobada el 18/12/2026](../../docs/design/estudio/V5A-Ingreso/README.md). Abrí V5A-A01 o M-V5A-A01 para revisar las 19 parejas y los 172 pasos de cada recorrido. [V5B aprobada el 18/12/2026](../../docs/design/estudio/V5B-Accesos/README.md). Abrí V5B-B01 o M-V5B-B01 para revisar las cinco parejas de invitaciones, términos y cambio de perfil. Cada recorrido tiene 60 pasos. [V5C aprobada el 18/12/2026](../../docs/design/estudio/V5C-Personal/README.md). Abrí V5C-C01 o M-V5C-C01 para revisar las nueve tareas de perfil y cuenta personal. Los 168 pasos por dispositivo incluyen Más y Avisos sobre Inicio en escritorio. [V5D aprobada el 18/12/2026](../../docs/design/estudio/V5D-Publico/README.md). Abrí V5D-D01 o M-V5D-D01 para los 64 pasos por dispositivo de portada, directorio, sitio y legales.

**[V5E · Revisión transversal](../../docs/design/estudio/revision-v5.md).** En Recorridos elegí V5E para escritorio o celular. Los 24 circuitos y 232 pasos por tamaño comparan las 37 tareas aprobadas de V5. H01–H09 aprobados el 18/12/2026. Para probar la continuidad, abrí la escena indicada en la revisión y usá Probar sin cambiar el selector en medio del ejemplo. Elegir otro estado reinicia la muestra. V5 cerrada en diseño.

**V4F · Aprobada el 18/12/2026.** [Acciones compactas, estados y seguimiento](../../docs/design/estudio/V1E-Sistema/pruebas.md#consolidación-v4f) completa las referencias por revisión de las 405 parejas. Abrí M-V2D-Registro a 320 px y compará con 390 px. En Recorridos elegí V4F para consultar los controles o los estados complementarios.

**V4E · Aprobada el 18/12/2026.** [Administración de Plataforma](../../docs/design/estudio/V4E-Plataforma/README.md) reúne diez parejas y dos recorridos de 156 pasos. Abrí V4E-Maximos o M-V4E-Maximos. E01 y E03–E09 incorporan vistas móviles. La gestión de la biblioteca requiere motivo e identidad al guardar desde ambos dispositivos.

**V4D · Aprobada el 17/12/2026.** [Resultados, archivos y avisos](../../docs/design/estudio/V4D-Resultados/README.md) reúne 19 parejas y dos recorridos de 233 pasos. Abrí V4D-Resultados o M-V4D-Resultados. D02, D04, D05, D10 y D12 suman las vistas móviles. En D15 distinguí la fecha de respuesta de la fecha del mensaje.

**V4C · Aprobada el 17/12/2026.** [Carga, conversaciones y atención](../../docs/design/estudio/V4C-Carga/README.md) reúne 24 parejas y dos recorridos de 257 pasos. Abrí V4C-Carga o M-V4C-Carga. C14, C15 y C17–C19 integran las nuevas vistas móviles. C12 compara el canal externo en celular con el contexto del envío en escritorio.

**V4B · Aprobada el 17/12/2026.** [Edición, reglas y publicación](../../docs/design/estudio/V4B-Editor/README.md) reúne 21 parejas y dos recorridos de 218 pasos. Abrí V4B-Editor o M-V4B-Editor. B03, B09, B19 y B21 integran las adaptaciones móviles. B12 distingue el pedido externo del borrador interno.

**V4A · Aprobada el 17/12/2026.** [Formularios, carpetas y catálogos](../../docs/design/estudio/V4A-Formularios/README.md) incorpora 23 parejas y dos recorridos de 180 pasos. En el Estudio buscá V4A-Formularios o M-V4A-Formularios. A13 y A19 suman importación y copia desde plantilla en celular. El alcance de la aprobación se limita a V4A en las cuatro marcas.

**V3G · Consolidación visual del 17/12/2026.** En Recorridos elegí [V3G](../../docs/design/estudio/V1E-Sistema/pruebas.md#consolidación-v3g) para contrastar las dos situaciones de Suscribirme y las seis acciones de V2 en ambos dispositivos. Para Formularios consultá el [inventario de V4](../../docs/design/estudio/inventario-v4.md) con la ubicación, los permisos y las adaptaciones por tarea.
