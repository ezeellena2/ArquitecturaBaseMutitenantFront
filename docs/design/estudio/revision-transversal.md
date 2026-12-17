# Revisión transversal de la modernización

[Inventario](modernizacion.md) · [Biblioteca V1E](V1E-Sistema/guia.md) · [Pruebas por patrón](V1E-Sistema/pruebas.md) · [Notificaciones](notificaciones.md) · [Soporte](V3F-Soporte/README.md)

## Qué está aprobado

En el corte del 17/12/2026 el recorrido de producto comprende 308 tareas con dos tableros por tarea, 13 de Módulos, 160 de V2 y 135 de V3. El diseño contempla Genérico, Nexobyte, Tower Travel y Del Sud. V1E es una biblioteca. Los 18 pares de Soporte reemplazan en composición a SO. No se hereda una aprobación de otra tarea, idioma o marca.

| Familia | Cantidad de parejas | Referencia para comparar | Qué distinguir |
| --- | ---: | --- | --- |
| V0–V1D | 13 | [Contratación y administración](../recorridos/ms-suscripciones-escritorio.json) | Operador, organización, estado comercial y primer cobro. El cambio de tarjeta tiene alcance propio. |
| V2A–B | 24 | [Accesos](V2A-Accesos/README.md) y [Empresas](V2B-Empresas/README.md) | Organización, empresa y permisos individuales de Plataforma. |
| V2C–D | 40 | [Configuración](V2C-Configuracion/README.md) y [Plataforma](V2D-Plataforma/README.md) | Información pública, auditoría reservada, reautenticación y publicación. |
| V2E–G | 96 | [Inicio](V2E-Inicio/README.md), [WhatsApp](V2F-WhatsApp/README.md) y [Asistente](V2G-Asistente/README.md) | Pendientes autorizados en teléfono, sustitución del número, vista previa por idioma y consumo por acceso. |
| V3A | 56 | [Organización y Persona](V3A-WhatsApp/README.md) | Participante, operador, envío diferido, ventana de servicio y conversaciones personales. |
| V3B–E | 61 | [Índice y siete circuitos](notificaciones.md) | Conservar pausa de 06, ejecución única de 41, canal de 44, alternativa de 54, acuse de 57 y conciliación de 61. |
| V3F | 18 | [S1 a S7](V3F-Soporte/README.md) | Conversación, aviso, preferencia, seguimiento, autorización y resolución. |

## Recorrido entre áreas

En **Recorridos**, elegí **Modernización · Cruces V0 a V3** para [escritorio](../recorridos/modernizacion-escritorio.json) o [celular](../recorridos/modernizacion-telefono.json). Cada número corresponde al mismo estado en ambos tamaños. Repetí en la marca que estés evaluando. Los pasos son ejemplos independientes. El cambio de actor permite contrastar permisos, sin simular una sesión con facultades de varias cuentas. No deducir rutas entre pantallas por el orden del recorrido.

| Circuito | Pasos | Fuentes de escritorio, con M- en celular | Resultado que hay que exigir al implementar |
| --- | --- | --- | --- |
| 01 · Acceso y empresa | 1–5 | `V2E-Acceso` → `V2A-Usuario` → `V2B-CambiarRoles` → `V3D-Empresa` → `V2G-Propuesta` | Confirmá el acceso actual, el permiso efectivo y el alcance de una empresa. Al perderlo debe cerrarse la propuesta abierta y descartarse el resultado tardío. |
| 02 · Operador y administración | 6–11 | `V2A-Operadores` → `V2A-Permisos` → `V2E-Plataforma` → `V2B-Organizaciones` → `V2C-Auditoria` → `V2C-Seguridad` | Separá la cuenta de Plataforma, el permiso individual y la operación en una organización. La auditoría visible depende del acceso. |
| 03 · Contratación y retorno | 12–17 | `V2E-Modulos` → `MS-Pedir` → `MS-Suscribir` → `MS-Suscribir` → `MS-Suscripciones` → `MS-Mensajes` | Seguí el pedido de alta desde la sugerencia hasta la vuelta del proveedor. Una vuelta sin confirmar conserva el estado pendiente. Confirmar no se delega. |
| 04 · Recuperación y tareas | 18–22 | `V2E-Recuperaciones` → `V2D-Revision` → `V2D-Aprobar` → `V2E-Ejecutar` → `V2E-Incierta` | Compará decisiones privilegiadas con una tarea operativa. La espera, el rechazo y la falta de respuesta permiten acciones distintas. Volver a consultar evita repetir un efecto. |
| 05 · WhatsApp por emisor | 23–28 | `V2F-Reemplazar` → `V2F-Variables` → `V2F-Detalle` → `V3A-Ventana` → `V3A-PlantillaChat` → `V3F-WhatsApp` | Seguí la identidad del número y la finalidad. Compará la plantilla de Plataforma con la de Organización. La atención de Soporte conserva su propio emisor. |
| 06 · Campana y regreso | 29–33 | `V2G-Campana` → `V3B-Bandeja` → `V3B-Abrir` → `V3F-Avisos` → `V2G-CampanaPlataforma` | Abrí desde la campana correcta. Un enlace vencido no revela el recurso. Al volver a la bandeja se conserva la novedad que no se llegó a mostrar. |
| 07 · Aprobación y audiencia | 34–39 | `V3C-Politicas` → `V3C-Aprobaciones` → `V3C-Responsables` → `V3C-Publicos` → `V3C-Baja` → `V3D-WhatsApp` | Separá los mínimos de Plataforma, la revisión independiente y los destinatarios efectivos. Confirmá la exclusión después de una baja. |
| 08 · Asistente y MCP | 40–44 | `V2G-Consentimiento` → `V3A-Reporte` → `V3D-Asistente` → `V3D-Mandato` → `V3E-Conexion` | Contrastá el acceso a la fuente, el alcance permitido y la revocación. Una consulta no concede autoridad para ejecutar, aprobar o ampliar audiencia. |
| 09 · Agenda y seguimiento | 45–50 | `V3B-Reglas` → `V3B-Agenda` → `V3D-Calendario` → `V3D-Seguimiento` → `V3F-Detalle` → `V3F-Preferencias` | Compará la pausa de una regla con la elección de un canal de un objeto. El silencio conserva las otras elecciones y el historial. |
| 10 · Entrega y conciliación | 51–56 | `V3B-Entregas` → `V3E-SMS` → `V3F-Avisos` → `V3E-Recuperacion` → `V3E-Detalle` → `V3F-Avisos` | Seguí un resultado incierto, la falta de una cola y el comprobante tardío. No atribuir el acuse al usuario ni duplicar el intento. |
| 11 · Archivos y privacidad | 57–61 | `MS-Exportar` → `V2G-Adjuntos` → `V3F-Nuevo` → `V3F-Video` → `V3F-Adhesion` | Comprobá el acceso al archivo al iniciar y al descargar. Conservar un enlace o ser seguidor no restituye la autorización perdida. |
| 12 · Resolución y reingreso | 62–66 | `V3F-Resolucion` → `V3F-Resolucion` → `V3F-Avisos` → `V3F-Pedidos` → `V3B-Preferencias` | Separá al autor del seguidor. Un nuevo episodio reevalúa canales. Volver con otra membresía no recupera avisos ni preferencias anteriores. |

## Cobertura del inventario

La suma de 616 tableros de producto modernizados, 411 de V4–V6, 411 referencias, 28 controles y 184 de la propuesta independiente de IA da 1650. Los 186 recorridos incluyen 8067 pasos reutilizados. Estos pasos no son pruebas de extremo a extremo. Los 97 archivos con sufijo `Page.tsx` del [inventario](modernizacion.md#contraste-con-la-aplicación) incluyen componentes y contenedores. Consultar `src/app/routes.tsx`, la navegación de cada acceso, las páginas declaradas por módulos y los diálogos de cada anfitrión.

| Área del front | Contraste de diseño | Qué llevar a la prueba funcional |
| --- | --- | --- |
| `areas/business` | V2A–C y E, V3A y B | La empresa activa limita la vista. Al volver se conservan filtros y selección solo si sigue autorizado el objeto. |
| `areas/platform` | V2A–G, MS y V3C–F | Los permisos del operador se verifican por acción. Al consultar otra organización se limpia la información anterior. |
| `layouts`, `auth`, `shared` | V1E, V2E–G y V3B | Foco, menú, navegación, error, cambio de acceso y avisos. Una página de error no revela la existencia de otro objeto. |
| `modules/assistant`, `modules/whatsapp` | V2F–G, V3A, D y F | Distinguir acción preparada, autorizada, iniciada, recibida y confirmada. Conservar la prioridad humana. |
| `modules/forms` | V4, con V3A y V3F | Separar publicación, carga, aprobación, biblioteca, archivo y reporte de problema. |
| `areas/personal`, `areas/public`, `areas/storefront` | V5, más Mensajes personales V3A | Separar marca de acceso, sitio público y cuenta. Revalidar la vuelta de una invitación o aviso. |
| Planes sin equivalencia de página | MS, el Centro de avisos, Soporte, conexiones e IA | La presencia de un tablero, módulo vecino o campana no demuestra la implementación. Verificar cada contrato y permiso antes de habilitar acciones. |

## Diferencias que requieren atención

1. **Soporte 05, vínculo del episodio.** En M-V3F-Avisos se extendió el área de toque dentro del margen existente sin cambiar la composición. A 320 y 390 el centro y ambos extremos verticales del blanco de 44 px reciben el mismo evento. Comparar también con teclado en la aplicación.
2. **V2C, V2D y V2E, blancos táctiles.** En M-V2C-Configuracion (Agregar dominio), M-V2D-WhatsApp (Elegir), M-V2E-Denegado y M-V2E-NoEncontrada (Volver al inicio), M-V2E-Aceptada y M-V2E-Incierta (Consultar estado), el botón visible de 36 px no recibe ambos puntos a 21 px del centro en 320 y 390. Ajustar el blanco al usar el control compartido, conservando densidad y separación. Probar además la última fila junto al pie fijo. Una altura visual chica por sí sola no demuestra un problema. En V2A y V2B varios nombres de 22 a 25 px sí responden fuera de sus bordes. Repetir el ensayo de los extremos de la lista con desplazamiento.
3. **Suscribirme y reemplazo de tarjeta.** MS-Suscribir declara 20 situaciones y M-MS-Suscribir declara 18. En el teléfono el texto de Suscripto existe sin opción en Estados. Falta el caso Cambiando la tarjeta en el selector y la rama móvil de O07. Antes de implementar F4 y O07, completar la presentación de ambos estados en móvil. Un pago pendiente no concede el alta ni se deduce de volver del proveedor. Evitar duplicar la solicitud durante el cambio. La aprobación combinada de V0 cubre el alta. Mantener la tarjeta de contrato vigente como tarea independiente.
4. **Cabeceras de MS.** En Catálogo, Ficha, Pedidos, Suscripciones, Organización y Configuración el SVG de fondo supera su contenedor y queda recortado dentro de la cabecera. La página conserva el ancho del dispositivo. Mantener el recorte decorativo. No usar esta excepción para texto, foco o acciones.
5. **Accesibilidad de V1E.** En la vista angosta el menú lateral queda oculto. El selector móvil conserva los títulos al abrirse. Revisar el nombre accesible con el menú abierto. No computar los botones ocultos como opciones sin nombre ni usar este control de biblioteca como menú de producción.
6. **Seguimiento del Estudio.** El panel de seguimiento conserva el historial local de cada fuente y marca. Las notas de V3F identifican la aprobación y la procedencia. El cuadro Control de diseño permite comparar los límites de SO. Una revisión local, un paso visitado o una captura no aprueban una propuesta externa.



## Qué queda por diseñar

| Tanda | Tableros | Pares literales | Sin par por nombre | Revisión necesaria |
| --- | ---: | ---: | ---: | --- |
| V4 | 272 | 102 | 68 | 236 de Formularios de Organización, 12 de Plataforma, 12 de carpetas y 12 de los traspasos 317, 320 y 324. Cruzar respuestas y reglas con sus variantes móviles antes de estimar faltantes. |
| V5 | 44 | 20 | 4 | Revisar Landing y Landing-Movil como posibles equivalentes, y Más y Campana personales como superficies propias del teléfono. |
| V6 | 95 | 44 | 7 | Cotejar las dos conversaciones de Base2 con sus bandejas. Determinar el anfitrión de Legales, Difusiones y Filas. Mantener sujeto a K0 el alcance SQL. |

Para esta cuenta se busca el prefijo M- en la misma tanda. Un ID sin par literal puede ser una variante, una integración o un paso dentro de otra tarea. Las 92 parejas de [IA](IA-Empresas/README.md) siguen en evaluación aparte. No reemplazan V2G ni anticipan aprobación de V6.

Volver al [criterio de salida](V1E-Sistema/pruebas.md) antes de implementar. En 320 y 768 verificar redistribución con teclado, zoom y lector en el componente real. En 390 y 1440 conservar la decisión, la consecuencia y el regreso al origen en cada acceso. Las fuentes del Estudio no realizan pagos, no graban ni contactan proveedores.
