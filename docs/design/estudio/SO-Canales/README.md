# Soporte en los canales · Aprobado

**Diseño aprobado el 26/12/2026.** Las dos parejas que faltaban para S1 y dos que ponen al día el aviso de error y los topes ya aprobados, en Genérico, Nexobyte, Tower Travel y Del Sud, en español e inglés. Usan el marco, el panel del Asistente, las listas y el aviso de error que la aplicación tiene hoy. La lista, el detalle y el alta de la organización siguen en [Soporte · Diseño aprobado](../V3F-Soporte/README.md).

| Pareja | Qué muestra | Reemplaza o completa |
| --- | --- | --- |
| `SO-Ayuda` | El Asistente ayuda primero y, si no alcanza, ofrece el pedido con lo ya contado. También «¿en qué quedó?», «¿cuántos abrimos?», uno privado y la misma charla por WhatsApp | `V3F-Inicio` |
| `Plat-SO-Pedidos` | Lo que mandó cada organización, esté o no en Jira, y un pedido abierto | No existía |
| `Plat-SO-Limites` | Los cinco topes, con el nuevo: «Sin cambios». Un pedido que nadie movió en un año se borra, aunque siga abierto | Pone al día `V3F-Limites` |
| `SO-Reporte` | «Reportar el problema» en el aviso de error de hoy. El pedido se abre encima, sin perder lo que se estaba cargando | Pone al día `V3F-Falla` |

## Qué mirar

1. [El Asistente y WhatsApp](http://127.0.0.1:4179/?tablero=SO-Ayuda&marca=generico). «Enviar a soporte» es lo único que envía. Escribir «sí» no alcanza. La tarjeta dice quién lo va a ver y que después no se puede cambiar ni borrar.
2. [La bandeja de Plataforma](http://127.0.0.1:4179/?tablero=Plat-SO-Pedidos&marca=generico). Solo se mira: se sigue en Jira. Las capturas se abren de a una y cada vez queda registrada; al ticket no van.
3. [El aviso de error](http://127.0.0.1:4179/?tablero=SO-Reporte&marca=generico). El código se copia, no se muestra. Al enviar o cancelar, lo cargado sigue ahí.
4. [Los topes](http://127.0.0.1:4179/?tablero=Plat-SO-Limites&marca=generico). Bajar un plazo borra pedidos: lo dice antes de guardar y pide el motivo.

Para recorrerlos, `node scripts/estudio-diseno/servidor.mjs` y los recorridos «Soporte en los canales», de [escritorio](../../recorridos/so-canales-escritorio.json) y de [celular](../../recorridos/so-canales-telefono.json).

Las personas, las organizaciones y los números son inventados. El tablero no llama a la IA, a Jira ni a Meta. La conducta y los permisos están en la [especificación de Soporte](https://github.com/ezeellena2/ArquitecturaBaseMutitenant/blob/main/docs/plans/soporte/spec.md).
