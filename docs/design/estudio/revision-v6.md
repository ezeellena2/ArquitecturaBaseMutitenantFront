# V6 · Revisión transversal de diseño

**18/12/2026.** [Inventario de V6](inventario-v6.md) · [V6A](V6A-Base/README.md) · [V6B](V6B-Bases/README.md) · [V6C](V6C-MCP/README.md) · [V6D en revisión](inventario-v6.md#v6d) · [Matriz del sistema visual](V1E-Sistema/pruebas.md).

## Dictamen

La tanda C quedó incorporada al Estudio con las cuatro marcas. D conserva sus cuatro fuentes T22R en el catálogo de referencia. Sus dos parejas nuevas requieren aprobación. Con A–C se alcanzan 489 parejas aprobadas en la modernización, 978 vistas y 10.649 situaciones por tamaño. Si D se acepta sin cambios, serán 491 parejas, 982 vistas y 10.763 situaciones por tamaño. Estas cifras incluyen la comparación A21 y no miden rutas ni funciones desarrolladas.

| Tanda | Unidades visuales | Vistas | Situaciones por dispositivo | Estado de diseño |
| --- | ---: | ---: | ---: | --- |
| A | 20 tareas y A21 | 42 | 147 | Aprobada |
| B | 12 tareas | 24 | 240 | Aprobada · SQL sujeto a K0 de KAN-477 |
| C | 14 tareas | 28 | 280 | Aprobada · distinguir entrada técnica, salida y propuestas de P5 |
| D | 2 tareas | 4 | 114 | En revisión · decisión 318 y propuesta de P2 |
| V6 | 48 tareas y una comparación | 98 | 781 | 95 referencias originales, 49 parejas de presentación |

El cotejo de manifiestos y recorridos verifica los identificadores, cada selector de estado y sus pares móviles. El control acumulado de las cuatro tandas cubre 12.496 combinaciones de situación, marca y ancho. Se conservaron las mediciones anteriores de A–C tras cotejar las revisiones publicadas. La pasada transversal montó los 209 pasos de abajo con las dos medidas y cuatro marcas. Los controles de ancho, nombre de botón y superficie de toque no sustituyen la evaluación con lector de pantalla ni la prueba de los permisos reales.

## Hallazgos y condiciones de aceptación

| Cruce | Observación y tratamiento visual | Comprobación de producto pendiente |
| --- | --- | --- |
| A01–A07, B07–B08, C13–C14 | La cuenta del operador y los roles de empresa tienen pantallas parecidas. Comparar la identidad y las facultades en cada cambio de acceso. | Probar denegación por URL, delegación y retiro entre carga y confirmación. Verificar auditoría sin contenido privado. |
| A08–A12, A18, A20 y C01 | Revisión de entrega, vencimiento de cola, ventana del canal y retención no son intercambiables. El ejemplo de recuperación conserva la incertidumbre de entrega. | Con proveedor lento, dos consumidores y reentrega, bloquear duplicados. Reanudar solo pendientes. |
| B02, B09, B10, C09 y D01 | El administrador de un túnel, el permiso de empresa y quien paga el modelo son decisiones diferentes. La coincidencia de nombres no prueba acceso. | Probar dos organizaciones con Norte y Sur, retiro de empresa, caché caliente y traslado. Rechazar revisiones o destinos anteriores. |
| B05, B11, C10 y D02 | Cada aprobación corresponde a una definición y finalidad. El constructor sustituye el editor SQL histórico. Una lectura válida no habilita su publicación, uso remoto o transmisión al proveedor. | Versionar esquema, entrada y política. Revalidar antes de ejecutar y al entregar. Quitar resultados tardíos. |
| B04, B12, C07 y C11 | Plataforma ve metadatos para asistencia y cantidades de comentarios. Una ficha abierta nunca es un mandato. Al perder autorización se usa una vista sin nombres. | Comprobar revocación, vencimiento y segundo factor cuando corresponda. Denegar contenido, incluso ante reintentos. |
| A13–A17, C12 y D01 | El aviso leído no resuelve el cambio. El tope, el crédito externo y la reserva tienen titulares y relojes distintos. En Solo consumo se ocultan controles de edición y actualización. | Ensayar cortes de día y mes, respuesta cobrada tras revocación y rechazo de cambios de tope por pantalla, voz y MCP. |
| C08–C10 y D01–D02 | No asumir que el proveedor puede recibir contenido por aparecer en el catálogo. El turno externo excluye lecturas internas sensibles. Un destino nuevo exige aprobación nueva. | Probar consentimiento, títulos, archivos, filtros, errores y resúmenes. Impedir sustitución de proveedor y republicación de herramientas. |
| D01 y D02 | Se muestran los usos sin cobertura y quién paga voz. La oferta vigente y los pilotos se distinguen. Si el saldo queda incierto, consultar por la misma referencia. | Validar por finalidad y región, costo por invocación, reserva atómica entre réplicas y liquidación única. No usar una prueba visual como habilitación del proveedor. |

## Circuitos para reproducir

El número siguiente al punto indica la posición de la situación contando desde 1 en su tarea. Por ejemplo, A01.08 es la octava situación de A01. Los circuitos comparan casos independientes y a veces varios actores. El cambio de ejemplo no representa navegación autorizada entre cuentas. En el visor transversal elegí el circuito y usá Paso siguiente. En el Estudio aprobado buscá las tareas A–C por identificador.

| Nº | Circuito | Situaciones | Control |
| --- | --- | --- | --- |
| 01 | Delegación y empresa | A01.08 → A02.04 → A03.07 → A04.06 → B07.09 → C13.14 | Ni un rol ni una asignación amplían la facultad de delegar. La credencial excluye gestión. |
| 02 | Invitación y entrega incierta | A02.03 → A03.03 → A03.06 → A04.03 → A07.01 | Comprobar el acceso y el destinatario antes de reenviar. Conservar un solo vínculo activo y registrar la decisión. |
| 03 | Operador y segundo factor | A05.04 → A06.04 → B08.07 → C14.08 → C14.11 → A07.01 | Separar operador de persona. Un error de identidad no habilita cambios ni acceso al cliente. |
| 04 | WhatsApp de la organización | A08.01 → A08.02 → A08.05 → A08.09 → A08.03 | Revisar no confirma la entrega. Al vencer la ventana comprobar canal y permiso antes de reintentar. |
| 05 | WhatsApp de Plataforma | A09.01 → A09.08 → A09.10 → A09.03 → C11.20 | El operador no hereda la conversación privada de la organización. La consulta de métricas no la expone. |
| 06 | Difusión y recuperación | A20.03 → A20.07 → A20.09 → A10.01 → A10.03 → A21.09 | Reanudar solo para los pendientes. No repetir destinatarios ya atendidos. |
| 07 | Políticas y plazos | A11.08 → A12.07 → A12.08 → C01.03 → C01.04 → C01.12 | Distinguir máximo de Plataforma, ventana de atención, cola de salida y retención. Recargar ante un cambio concurrente. |
| 08 | Zonas y horarios | A16.02 → A17.03 → A18.03 → A18.04 → C01.02 → D01.38 | Determinar la zona del acceso. No heredar horarios del perfil en la organización ni en el bot. |
| 09 | Consentimiento e historial | A19.02 → A13.03 → A14.03 → A15.02 → D01.28 → D01.29 | Leer un documento no acepta transferencias. Una cuenta eliminada no revela identidad y el historial respeta la política vigente. |
| 10 | Catálogo adaptable | A21.01 → A21.02 → A21.03 → A21.04 → A21.05 → A21.06 → A21.07 → A21.08 → A21.09 → A21.10 → A21.11 → A21.12 → A21.13 | Comprobar las doce listas y el cambio de orden. La tarjeta móvil conserva el dato y el acceso de la fila. |
| 11 | Alta propia de SQL | B01.01 → B02.04 → B02.05 → B10.05 → B10.18 → B03.02 → B10.09 | Contrastar la identidad por otro canal antes de enviar credenciales. La prueba de lectura no entrega filas. |
| 12 | Alta administrada | B06.03 → B04.08 → B02.08 → B02.11 → B02.13 → B02.14 → B10.03 | Sin capacidad se bloquea el alta. La instrucción no se recupera. Renovar invalida la anterior. |
| 13 | Prueba y rechazo seguro | B03.04 → B03.05 → B03.07 → B03.08 → B03.10 → B10.19 → B10.08 | Bloquear si falla Access, hay ejecución o escritura, falta visibilidad, cambia el certificado o llega un resultado anterior. |
| 14 | Alcance y retiro de empresa | A04.01 → B09.02 → B09.13 → B10.04 → B09.03 → B11.09 → C09.14 | Distinguir vista general de empresa habilitada. Retirar un vínculo no lo vuelve general ni permite reutilizar su copia. |
| 15 | Constructor y consumo | B11.01 → B11.02 → B11.08 → B11.04 → B11.05 → B11.06 → B05.07 → C10.05 | No reutilizar sellos tras cambios. Configurar SQL no publica un servidor ni aprueba una herramienta. |
| 16 | Asistencia y baja | B04.05 → B04.22 → B12.01 → B12.10 → B12.17 → C11.24 | El motivo y la identidad no reemplazan el mandato. La pérdida del permiso termina la intervención. |
| 17 | Emisión técnica | C13.01 → C02.01 → C03.05 → C03.09 → C04.01 → C04.04 → C03.13 | Mostrar alcance y vencimiento antes de crear. Una respuesta repetida no recupera el secreto. |
| 18 | Rotación y vencimiento | C12.01 → C12.05 → C12.07 → C05.05 → C05.11 → C04.03 → C05.09 | Leer no resuelve el aviso. Comprobar credencial y revisión antes de repetir. La clave anterior deja de autenticar. |
| 19 | Cierre y comentarios | C06.01 → C06.02 → C07.05 → C07.13 → C11.23 → C01.04 | La baja es definitiva. El comentario no es una orden. Plataforma solo consulta cantidades. |
| 20 | Registro de destino MCP | C08.01 → C09.04 → C09.05 → C09.12 → C10.01 → C10.02 → C10.03 | Guardar es local. Probar descubre. Las escrituras se excluyen incluso si se anuncian como útiles. |
| 21 | Activación en Inicio | C10.09 → C10.04 → C10.10 → C10.11 → C10.12 → C10.15 → C10.16 → D01.53 | Separar aprobar, asignar y activar. Preguntar por el origen ambiguo antes de compartir. Excluir datos internos sensibles. |
| 22 | Revocación y esquema | C08.06 → C08.07 → C10.05 → C10.22 → C08.25 → B11.19 | No entregar respuestas tardías. El bloqueo local no espera al tercero. No considerar la pausa como aprobación de una versión nueva. |
| 23 | Organización y acceso personal | A13.01 → A14.02 → A15.01 → D01.09 → D01.33 → D01.52 → D02.52 | Personal usa Plataforma. Solo consumo no configura ni refresca. El operador solo inspecciona su agregado autorizado. |
| 24 | Clave, pagador y región | D01.01 → D01.02 → D01.26 → D01.27 → D01.10 → D01.11 → D01.45 | Distinguir política, Dueño verificado y crédito. Cambiar región exige otra clave y otra prueba. |
| 25 | Prueba de proveedor | D01.22 → D01.03 → D01.23 → D01.24 → D01.05 → D01.25 → D01.08 | Conservar la conexión activa hasta aprobar y guardar la nueva. No sustituir automáticamente el proveedor. |
| 26 | Capacidad por finalidad | D02.13 → D02.28 → D02.29 → D02.30 → D02.31 → D01.19 → D01.20 → D01.21 → D01.54 | Separar chat, canal, documentos, autoría y carga. La voz se paga desde Plataforma. Continuar por texto o manualmente si corresponde. |
| 27 | Publicación y precio | D02.02 → D02.15 → D02.16 → D02.17 → D02.04 → D02.48 → D02.42 → D02.07 → D02.55 | El precio de una nueva revisión no recalcula el turno anterior. La oferta se limita a la finalidad probada. |
| 28 | Consumo y conciliación | D01.32 → D01.35 → D01.36 → D01.58 → D01.47 → D01.46 → D02.27 → D02.43 | Separar liquidado, reservado y pendiente. Resolver por referencia sin repetir llamadas ni cargos. Descartar una respuesta sin autorización. |
| 29 | Retiro y alternativa | D02.34 → D02.47 → D02.22 → D02.20 → D02.21 → D01.41 → D01.50 | Retirar una revisión sin usos y contrastar otra todavía utilizada. Nunca activar una alternativa implícita. |
| 30 | Privacidad y destinos | D02.36 → D02.37 → D02.38 → D02.54 → D01.30 → D01.31 → C10.16 → D01.53 | Una ruta intermediada exige destino y modelo aprobados. No transmitir filtros ni contenido de otro origen al cambiar de proveedor. |
