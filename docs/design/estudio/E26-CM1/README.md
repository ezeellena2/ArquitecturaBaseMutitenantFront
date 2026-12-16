# E26 · Carpetas de formularios y catálogos

**Aprobación del usuario · 16/12/2026.** El [corte presentado](https://github.com/ezeellena2/ArquitecturaBaseMutitenantFront/tree/652acdff2c891941c834c55c8badac9ccdb102d6/docs/design/estudio/E26-CM1) incluye 12 tableros, 6 pares de escritorio y teléfono en Genérico, Nexobyte, Tower Travel y Del Sud. El [manifiesto](canvas.json) identifica las 48 combinaciones aprobadas mediante `controles.*.revisiones` y `aprobacion`.

KAN-785 corresponde a E26, independiente del [traspaso 22](../T22R-Modalidad/README.md). Se tomó el diseño CM1–CM6 y CP2-A de `ArquitecturaBaseFront/docs/design/carpetas.md` y se aplicaron las decisiones multitenant 231 y 265. La organización del ejemplo es Grupo Delta.

En el Estudio local del puerto 4223, elegí **Recorridos → E26 · Carpetas** en [escritorio](../../recorridos/e26-carpetas-escritorio.json) o [teléfono](../../recorridos/e26-carpetas-telefono.json). En **Estados** elegí las variantes de cada caso. Las cuatro marcas usan las mismas fuentes.

| Vista | Qué revisar | Escritorio | Teléfono |
| --- | --- | --- | --- |
| Menú de carpetas | Abrí Ventas y desplegá Visitas. En el segundo nivel solo aparecen formularios accesibles. | [CM1](http://127.0.0.1:4223/?tablero=E26-CM1&marca=generico) | [M-CM1](http://127.0.0.1:4223/?tablero=M-E26-CM1&marca=generico) |
| Nueva carpeta | Creá Compras y agregá formularios. Se distinguen borradores y se conservan las marcas si cambió la lista. | [CM2](http://127.0.0.1:4223/?tablero=E26-CM2&marca=generico) | [M-CM2](http://127.0.0.1:4223/?tablero=M-E26-CM2&marca=generico) |
| Listados y asignación | Filtrá por carpeta y elegí Carpetas… en la fila. Los listados no usan panel. Asignar un catálogo no permite administrar carpetas. | [CM3](http://127.0.0.1:4223/?tablero=E26-CM3&marca=generico) | [M-CM3](http://127.0.0.1:4223/?tablero=M-E26-CM3&marca=generico) |
| Mover y borrar | Compará el menú de Ventas con el de Visitas. Mover respeta los dos niveles. Borrar conserva los formularios y catálogos. | [CM4](http://127.0.0.1:4223/?tablero=E26-CM4&marca=generico) | [M-CM4](http://127.0.0.1:4223/?tablero=M-E26-CM4&marca=generico) |
| Acceso de carga | Contrastá la navegación de quien solo carga con la de administración. La carpeta no concede permisos. No aparecen acciones de administración ni grupos vacíos. | [CM5](http://127.0.0.1:4223/?tablero=E26-CM5&marca=generico) | [M-CM5](http://127.0.0.1:4223/?tablero=M-E26-CM5&marca=generico) |
| Vacíos y recuperación | Alterná el estado de lectura y reintentá. El menú no expone nombres ajenos ni pierde contenido al reintentar. | [CM6](http://127.0.0.1:4223/?tablero=E26-CM6&marca=generico) | [M-CM6](http://127.0.0.1:4223/?tablero=M-E26-CM6&marca=generico) |

Estas escenas en español simulan acciones con datos locales. Las carpetas ordenan contenido en dos niveles. Administrarlas requiere gestionar formularios. Asignar catálogos conserva su permiso propio. En KAN-785 queda completar el contrato y el plan ejecutable de E26. La conducta persistente, la concurrencia, el traslado de vínculos, el acceso efectivo y las pruebas de aislamiento se verifican al implementar. Soporte sigue independiente de E26.
