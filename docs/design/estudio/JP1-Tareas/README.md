# JP1 · Tareas automáticas de Plataforma

**Aprobación del 23/12/2026.** Ezequiel aprobó el diseño y la integración de la versión interactiva de las 13 parejas de JP1 solo en Genérico, en escritorio y teléfono. La decisión abarca D57–D64 y las cinco variantes de D21, D23, G088 y F061. Las demás marcas, la implementación y la verificación de la etapa quedan fuera de esta aprobación. Se mantiene el alcance de la decisión 319.

El [manifiesto](canvas.json) identifica las dos revisiones aprobadas de cada pareja. El seguimiento del navegador conserva sus propias decisiones. Abrí en el Estudio [escritorio](http://127.0.0.1:4179/?tablero=JP1-Tareas&marca=generico) o [teléfono](http://127.0.0.1:4179/?tablero=M-JP1-Tareas&marca=generico). Elegí Estados para cambiar el ejemplo y Probar para interactuar. Los recorridos [de escritorio](../../recorridos/jp1-escritorio.json) y [teléfono](../../recorridos/jp1-telefono.json) presentan casos independientes.

El [cotejo por tarea](../../../../../ArquitecturaBaseMutitenant/docs/plans/trabajos-de-fondo/10-tareas-de-plataforma/jp1-cotejo-de-tableros.md) y la [matriz K1](../../../../../ArquitecturaBaseMutitenant/docs/plans/despliegue/10-contrato/plan.md#matriz-por-tarea) fijan el alcance. Las 13 parejas son variantes separadas. Se mantienen los originales, sus decisiones y la navegación de la aplicación. Las referencias LC2 y V2E cubren la presentación de la lista y los estados de la programación respectivamente.

| Pareja y antecedente | Qué observar en ambos anchos |
|---|---|
| D57 · [Tareas automáticas](JP1-Tareas.dc.html) · [Móvil](M-JP1-Tareas.dc.html) · `LC2-V2E-Tareas` | Buscá Envíos y abrí su ficha. Revisá qué protege y dónde cambia el plazo. |
| D58 · [Programación](JP1-Horario.dc.html) · [Móvil](M-JP1-Horario.dc.html) · `V2E-Horario` | Contrastá fin de pausa y primer turno. Probá el límite continuo de siete días. |
| D59 · [Ejecución a pedido](JP1-Manual.dc.html) · [Móvil](M-JP1-Manual.dc.html) · `V2E-Manual` | Comprobá que no hay próximo turno. Ejecutá solo con confirmación. |
| D60 · [Limpieza detenida](JP1-Desactivada.dc.html) · [Móvil](M-JP1-Desactivada.dc.html) · `V2E-Desactivada` | Revisá el atraso y las garantías que se mantienen. Reactivar no ejecuta. |
| D61 · [Confirmar ejecución](JP1-Ejecutar.dc.html) · [Móvil](M-JP1-Ejecutar.dc.html) · `V2E-Ejecutar` | Verificá que una ejecución no altera la pausa ni el horario. |
| D62 · [Solicitud aceptada](JP1-Aceptada.dc.html) · [Móvil](M-JP1-Aceptada.dc.html) · `V2E-Aceptada` | Seguí el identificador 481 hasta obtener su resultado. |
| D63 · [Historial](JP1-Historial.dc.html) · [Móvil](M-JP1-Historial.dc.html) · `LC2-V2E-Historial` | Compará parcial y omitida. Abrí la ejecución por su número. |
| D64 · [Resultado incierto](JP1-Incierta.dc.html) · [Móvil](M-JP1-Incierta.dc.html) · `V2E-Incierta` | Consultá la solicitud original sin repetir el efecto. |
| D21 · [Retención de envíos](JP1-Envios.dc.html) · [Móvil](M-JP1-Envios.dc.html) · `V2D-Retencion` | Compará 30 y 7 días. El cierre justo al límite se conserva. |
| D21 · [Baja de cuentas](JP1-Bajas.dc.html) · [Móvil](M-JP1-Bajas.dc.html) · `V2D-Retencion` | Compará solicitud, recordatorios, vencimiento y confirmación de cierre. |
| D23 · [Retención de WhatsApp](JP1-Mensajes.dc.html) · [Móvil](M-JP1-Mensajes.dc.html) · `V2D-WhatsApp` | Separá los mensajes técnicos del chat y del máximo por organización. |
| G088 · [Documentos de Formularios](JP1-Documentos.dc.html) · [Móvil](M-JP1-Documentos.dc.html) · `V4E-Maximos` | Elegí el corte y distinguí propuestas descartadas y documentos eliminables. |
| F061 · [Conversaciones del Asistente](JP1-Conversaciones.dc.html) · [Móvil](M-JP1-Conversaciones.dc.html) · `V2G-Retencion` | Separá conversaciones guardadas, archivos y copias temporales. |

## Recorrido interactivo aprobado

Desde D57, elegí «Solo administrar» y guardá una programación semanal o un intervalo. Volvé a editar la tarea para comprobar los valores. En «Solo ejecutar», buscá «Conversaciones», confirmá un pedido con un motivo ficticio y consultá su estado. Abrí el mismo número en el historial para revisar origen, resultado y motivo. El historial y los cambios se conservan por tarea mientras dure el ejemplo.

## Alcance de la prueba

- Solo un operador de Plataforma. Consulta, administración y ejecución se prueban por separado. En D57, abrí el detalle por el nombre o el menú por los tres puntos. En D58, el reloj del ejemplo marca el 22/12/2026 a las 10:30 de Buenos Aires. La pausa del 16 empezó a las 10:00. Revisá el límite del 29/12 a las 10:00 y la primera pasada de las 00:45 del 30/12.
- Para las copias, compará 1, 5 y 24 horas en el minuto 07. Los conteos son ficticios. Cambiá un valor para invalidar la estimación. La vigencia lógica sigue en 24 horas. El modo manual permite ejecutar con confirmación. Desactivar también impide el pedido manual.
- Las cinco vistas de configuración se abren desde su propio tablero. No se heredan permisos del calendario. Los valores de prueba de los plazos, las fechas, el reloj, la zona y los resultados son ejemplos cerrados. Cuando falta una combinación se indica que no hay estimación. El simulador de bajas usa correo principal, ambos métodos verificados y zona sin cambio horario. La barra lateral representa el contexto y no cambia de módulo.
- No hay persistencia, acceso a cuentas, servicios, envíos ni borrados. Al recargar se restaura el caso. No se comprueban autorización real, concurrencia, auditoría, equivalencia entre versiones ni ejecución distribuida. La validación de las bandejas de los trabajos 15 y 16 corresponde a sus módulos.

Prueba dirigida desde una copia del front con Chromium disponible, por el carril del back, con `node --test scripts/estudio-diseno/jp1-tareas.test.mjs`.
