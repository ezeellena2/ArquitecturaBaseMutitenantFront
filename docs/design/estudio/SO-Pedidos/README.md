# Soporte · Propuesta de Diseño

36 tableros, 18 parejas y 14 recorridos. Pendiente de revisión humana por vista y marca. Las decisiones de producto D1–D5 siguen vigentes. La propuesta vive separada del lienzo publicado.

[Escritorio](http://127.0.0.1:4181/?tablero=SO-Pedidos&marca=generico) · [Teléfono](http://127.0.0.1:4181/?tablero=M-SO-Pedidos&marca=generico) · [Seguimiento](http://127.0.0.1:4181/?tablero=SO-Pedidos&marca=generico&panel=seguimiento) · [Manifiesto](canvas.json)

Desde la raíz del front, `node scripts/estudio-diseno/servidor.mjs 4181` sirve esta copia. Si el Estudio ya está activo en otro puerto con estas fuentes, usá ese puerto. Seleccioná **Soporte · Propuesta**. **Estados** abre situaciones concretas. **Probar** permite interactuar dentro de la escena. **Recorridos** muestra las guías `soporte-s01` a `soporte-s07` de [escritorio y teléfono](../../recorridos). Para continuar con otra escena salí de Probar con Escape. Cada tablero parte de datos ficticios independientes.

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

La referencia son las capturas `helpdesk-*` y `docs/design/soporte.md` de ArquitecturaBaseFront. Se conservan la lista, la conversación lateral, la pantalla propia para crear y el regreso al origen. El marco sigue Usuarios, el editor toma las secciones de Formularios y Avisos aporta la campana y el contexto de acceso. La conversación ocupa toda la pantalla en el teléfono. En el alta móvil se propone revisar la audiencia y los datos compartidos antes de enviar porque no caben juntos con el editor en una sola altura.

Los topes, nombres, fechas y archivos ilustran la composición. El prototipo en español simula los cambios de estado. No usa cámara, pantalla, cuentas, servicios ni almacenamiento real. Los filtros viven en la escena. La URL persistente, el comportamiento real de permisos y entregas, la traducción al inglés y las pruebas de accesibilidad con tecnologías de asistencia corresponden a la validación posterior. La clasificación y el diagnóstico técnico permanecen fuera de la vista empresarial.
