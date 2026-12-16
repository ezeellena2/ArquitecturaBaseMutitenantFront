# Soporte · Diseño aprobado

**Aprobación del usuario · 16/12/2026.** El [corte presentado](https://github.com/ezeellena2/ArquitecturaBaseMutitenantFront/tree/121682cdb7b1fdda5b6868a5a9b186767abcf8a8/docs/design/estudio/SO-Pedidos) incluye 36 tableros en 18 parejas, en Genérico, Nexobyte, Tower Travel y Del Sud, en español e inglés. Quedan aprobadas las 288 variantes. El [manifiesto](canvas.json) identifica cada revisión por su ID completo de escritorio o teléfono en `controles.*.revisiones`. Se mantienen 304, 305 y D1–D5. [Especificación y alcance](https://github.com/ezeellena2/ArquitecturaBaseMutitenant/blob/main/docs/plans/formularios/soporte.md).

Los 28 recorridos de Diseño (14 por idioma, 144 pasos en total) permiten reproducir la referencia. Las copias locales y las revisiones posteriores quedan fuera de esta aprobación. Si cambia una fuente o su apariencia compartida, compará la revisión con el corte aprobado y presentá las vistas afectadas. La publicación externa, la implementación y su verificación quedan pendientes.

[Escritorio](http://127.0.0.1:4181/?tablero=SO-Pedidos&marca=generico) · [Teléfono](http://127.0.0.1:4181/?tablero=M-SO-Pedidos&marca=generico) · [Seguimiento](http://127.0.0.1:4181/?tablero=SO-Pedidos&marca=generico&panel=seguimiento) · [Manifiesto](canvas.json)

Desde la raíz del front, `node scripts/estudio-diseno/servidor.mjs 4181` sirve esta copia. Si el Estudio ya está activo en otro puerto con estas fuentes, usá ese puerto. Seleccioná **Soporte · Diseño aprobado**. En **Estados** elegí **idioma → Español / English** y la situación que querés revisar. **Probar** permite interactuar dentro de la escena. **Recorridos** ofrece las guías de [escritorio y teléfono](../../recorridos) como «Soporte» y «Support». Cada guía abre sus escenas en el idioma indicado. Para continuar con otra escena salí de Probar con Escape. Cada tablero parte de datos ficticios independientes.

| Página | Tableros de escritorio y sus pares con prefijo `M-` | Qué comparar |
|---|---|---|
| S1 | SO-Pedidos, SO-Nuevo, SO-Inicio | D1 en el alta y desde la propuesta del asistente. D5 en Míos, Reingreso y Reactivación. |
| S2 | SO-Detalle, SO-Avisos, SO-Preferencias | Lectura parcial, inaccesibilidad de Jira y eliminación confirmada. D4 en la bandeja y en el número de Plataforma. |
| S3 | SO-Grabacion, SO-Video, SO-Limites, SO-Borrar | Cambio de acceso durante la grabación, renovación, retención y borrado local. En móvil se adjunta desde cámara o galería. |
| S4 | SO-Similares, SO-Adhesion | Abrir sin perder el borrador, sumarse y comparar con un cierre concurrente. |
| S5 | SO-Clasificacion | Revisar el destinatario y quién ordena el pedido con IA disponible y sin ella. |
| S6 | SO-Falla, SO-Sistema, SO-Resolucion | D2 en De todos. Comparar Historial privado con el autor vigente, el plazo y una segunda resolución. |
| S7 | SO-WhatsApp, SO-Agente | D3 en el chat simulado. Elegir organización, marcar Privado, cambiar y confirmar. Revisar también el aviso agrupado D4 y el turno humano. |

## Comparación

La referencia son las capturas `helpdesk-*` y `docs/design/soporte.md` de ArquitecturaBaseFront. Se conservan la lista, la conversación lateral, la pantalla propia para crear y el regreso al origen. El marco sigue Usuarios, el editor toma las secciones de Formularios y Avisos aporta la campana y el contexto de acceso. La conversación ocupa toda la pantalla en el teléfono. En el alta móvil se revisan la audiencia y los datos compartidos antes de enviar porque no caben juntos con el editor en una sola altura.

Los topes, nombres, fechas y archivos ilustran la composición. El prototipo bilingüe simula los cambios de estado. No usa cámara, pantalla, cuentas, servicios ni almacenamiento real. Los filtros viven en la escena. La URL persistente, el comportamiento real de permisos y entregas, las traducciones en producción y las pruebas de accesibilidad con tecnologías de asistencia corresponden a la validación posterior. La clasificación y el diagnóstico técnico permanecen fuera de la vista empresarial.

## Revisión del 16/12/2026

Se compararon las 288 vistas iniciales de escritorio (1440 × 900) y teléfono (390 × 844). Además se comprobaron los estados a 768 y 320 px, con controles de tamaño, texto y desborde. Se recorrieron en ambos idiomas los flujos de búsqueda y retorno, privacidad, archivos, avisos, adhesión, confirmación y atención por WhatsApp. Las fechas y horas corresponden a es-AR y en-US.

El seguimiento del Estudio guarda decisiones por navegador, versión, marca, estado e idioma. Puede mostrar «Lista para presentar» o «En revisión» al cambiar de variante. Para el producto rigen la aprobación de esta página y las revisiones del manifiesto. El inspector conserva las observaciones locales. La interfaz del Estudio y los identificadores de los estados permanecen en español.

**English review.** In **Estados**, set **idioma** to **English**. Choose **Probar** to interact with a sample request, **Teléfono** to see the phone layout or **Recorridos** to open a guided walkthrough under **Support**. All data is fictional. Nothing is recorded, uploaded or sent.
