# ARQ · Trabajos de Plataforma

**Aprobación del 26/12/2026.** Ezequiel aprobó las siete parejas de consulta, con el renglón de Inicio, y los nombres nuevos. Vale solo en Genérico, en escritorio y teléfono. Las dos parejas de la entrega 4 no se aprobaron. Las demás marcas se comprueban al programar.

Usan el marco, las medidas y las piezas de la app al 26/12/2026. Los datos son ficticios y las horas, de Buenos Aires.

Un operador entra a **Administración → Trabajos** y encuentra dos vistas: **Horarios** (qué corre solo y cómo terminó) y **Qué está trabado** (qué se frenó, a cuántos les pega y qué hacer). La [spec](../../../../../ArquitecturaBaseMutitenant/docs/plans/trabajos-de-fondo/10-tareas-de-plataforma/spec.md) fija el alcance y las palabras.

Abrí en el Estudio [escritorio](http://127.0.0.1:4179/?tablero=ARQ-Horarios&marca=generico) o [teléfono](http://127.0.0.1:4179/?tablero=M-ARQ-Horarios&marca=generico). Los recorridos son [de escritorio](../../recorridos/arq-escritorio.json) y [de teléfono](../../recorridos/arq-telefono.json).

| Pareja | Entrega | Qué mirar en los dos anchos |
|---|---|---|
| [Horarios](ARQ-Horarios.dc.html) · [Móvil](M-ARQ-Horarios.dc.html) | 1 · Ver | Tocá Limpieza de límites de uso: qué pasó, si alguien lo nota y si hay que hacer algo |
| [Qué está trabado](ARQ-Resumen.dc.html) · [Móvil](M-ARQ-Resumen.dc.html) | 1 · Ver | Se entiende sin saber de colas. Mirá también «Correos frenados», y buscá «código» |
| [Detalle técnico](ARQ-Diagnostico.dc.html) · [Móvil](M-ARQ-Diagnostico.dc.html) | 1 · Ver | Para quien mantiene el servicio: qué mensaje tiene problemas y qué escucha la copia que contestó |
| [El renglón en Inicio](ARQ-Inicio.dc.html) · [Móvil](M-ARQ-Inicio.dc.html) | 1 · Ver | Solo es nuevo el grupo Trabajos, arriba de «Para resolver». Mirá también «Correo caído» |
| [Una organización](ARQ-Colas.dc.html) · [Móvil](M-ARQ-Colas.dc.html) | 3 · Casos | Se elige una sola, con un motivo |
| [Un caso](ARQ-Operacion.dc.html) · [Móvil](M-ARQ-Operacion.dc.html) | 3 · Casos | Qué se sabe, qué no y qué hacer |
| [Envíos de una difusión](ARQ-Salidas.dc.html) · [Móvil](M-ARQ-Salidas.dc.html) | 3 · Casos | Referencias, nunca teléfonos ni nombres |
| [Revisar un lote](ARQ-Revisar.dc.html) · [Móvil](M-ARQ-Revisar.dc.html) | 4 · Intervenir | Para después. Elige archivo por archivo, y hoy no se sabe cuál falló: se rehace |
| [Volver a pedir un borrado](ARQ-Confirmar.dc.html) · [Móvil](M-ARQ-Confirmar.dc.html) | 4 · Intervenir | Para después. Se rehace con la anterior |

**Lo que cambió sobre las 13 parejas [JP1](../JP1-Tareas/README.md), que siguen aprobadas:**

- el lugar y el título: «Trabajos», antes «Tareas automáticas»;
- los nombres, que ahora dicen qué hace cada uno. «Claves de idempotencia» pasa a «Limpieza de respuestas guardadas»;
- una columna con el resultado de la última vez, y primero lo que requiere atención;
- «Falló» donde el historial decía «Fallida»;
- sin candado ni menú ⋮ mientras solo se consulta.

**El orden de Qué está trabado:** primero lo que nota la gente, como un correo que no sale, y después de lo más grave a lo menos.

**Qué no prueba.** No hay conexión ni se guarda nada: al recargar vuelve el ejemplo. Los permisos, las cantidades y las fechas reales se prueban con el código.
