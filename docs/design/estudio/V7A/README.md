# V7A · Del diseño aprobado a la aplicación

**Decisión 325 · 18/12/2026.** Para lista, menú y consulta breve de Usuarios prevalece [Usuarios · Lista compacta](../Usuarios-Compacta/README.md), en las cuatro marcas. V2A-Usuarios y V6A-A02 conservan situaciones complementarias. V2A-Usuario y V6A-A03 conservan la edición. [Aplicación por familia](../revision-compacta.md).

**18 de diciembre de 2026 · Preparación documental.** Se conserva la aprobación visual V1–V6. Este mapa toma el front `76e30ad0` y la referencia funcional del back `6d97c78df`. Describe el camino de adopción. Los cambios de UI, reglas ejecutables y pruebas nuevas quedan para las entregas de desarrollo.

**Primera entrega recomendada.** Resolver el recorte de navegación en Plataforma y las muestras incompletas. Después recorrer Usuarios de Organización desde el filtro hasta el regreso de la ficha. Combinar V2A y V6A en las rutas actuales. Antes de mover acciones, contrastar los permisos de revocación. Reutilizar una tarjeta de entidad optativa y mantener la grilla para datos comparables.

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

**Cierre visual V7B · 19/12/2026.** Se aprobaron [53 situaciones por dispositivo en Genérico](piloto.md#cierre-visual-aprobado). El recorrido de V7C reutiliza marco y densidad sin extender la aprobación de una acción a otra familia. La adopción de producto conserva las condiciones de salida del piloto.

## Qué queda por demostrar

La lectura del inventario confirma 73 pruebas homónimas entre los 118 archivos. El resto exige buscar cobertura de grupo o de ruta antes de decidir un test nuevo. Se señalaron 24 piezas para estudiar en el piloto. El alcance de edición real se decide por necesidad comprobada en la tarea. Que una prueba actual pase no acredita la variante futura.

Se mantienen los 6004 estados por dispositivo de la revisión anterior. La referencia visual se abre en el [Estudio](../../../../scripts/estudio-diseno/README.md) buscando el identificador de la pareja y su equivalente con prefijo M-. Esta documentación no genera otra tanda de lienzos ni reemplaza las fuentes originales.
