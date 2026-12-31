# ArquitecturaBaseMutitenantFront: reglas para agentes

**Tickets KAN individuales, para cualquier agente.** Antes de tomar o editar, leé la [guía única del back](../ArquitecturaBaseMutitenant/.agents/skills/ticket/SKILL.md). Desde el back ejecutá `node scripts/arneses/coordinador/ticket.mjs preparar KAN-<n>` y seguí su reserva, revisión y verificación, también para un cambio solo de front. [Comandos y límites](../ArquitecturaBaseMutitenant/scripts/arneses/README.md#flujo-de-un-ticket).

SPA del multitenant. La arquitectura canónica está en [`docs/architecture/frontend.md`](docs/architecture/frontend.md). Cada pantalla copia su tablero aprobado: [qué dibujo mirar](docs/design/lienzo/README.md#qué-dibujo-mirar). El tablero manda sobre la forma; las ADR y las decisiones posteriores del usuario, sobre la conducta. Los colores, los tokens y el menú salen del [tema](docs/architecture/tema.md), no de `../ArquitecturaBaseFront`. El backend y el plan de desarrollo están en `../ArquitecturaBaseMutitenant/docs/`.

**Documentación.** También en cambios solo de front, [consultá la guía existente y contrastala con Mintlify](../ArquitecturaBaseMutitenant/docs/rules/documentacion.md#entregables-de-un-desarrollo) antes de planificar o editar. Actualizá el manual en el back.

## Antes de escribir código: el arnés

**Al iniciar la sesión y al cambiar de copia**, verificá en la raíz del clon de confianza que `node scripts/hooks/activar.mjs` haya informado «Hooks de calidad activos». Si falta el mensaje, ejecutalo ahí antes de editar. Si hay hooks propios, avisá y conservalos. No fuerces la configuración ni instales sincronización. El control se repite en cada repositorio que toques.

**Identidad por canal.** Toda operación en nombre de una persona exige su cuenta registrada, autenticada y autorizada. El canal solo puede restringir los permisos vigentes. Revalidá antes de descubrir, ejecutar y entregar, incluso si la operación ya estaba en curso. El teléfono, el modelo y la clave del proveedor no otorgan permisos. [Regla y matriz por operación](../ArquitecturaBaseMutitenant/docs/guides/nuevo-desarrollo.md#matriz-por-operación).

**[Regla del asistente contextual](docs/rules/estructura-y-features.md).** Toda funcionalidad debe poder descubrirse, entenderse y utilizarse mediante el Asistente, por voz o texto, con el contexto de la tarea, los permisos vigentes y los canales habilitados. Agregar una función o conectar una herramienta compatible no debe requerir reprogramar el agente. Revisá la matriz por operación y las exclusiones antes de planificar y al cerrar.

Al crear o modificar una regla, revisá los tests y creá o actualizá el arnés en el mismo cambio ([tests](docs/rules/tests.md)).

**No inventes componentes, formatos, hooks ni textos que ya existen.** Para cada tema hay una ficha en [`docs/rules/`](docs/rules/README.md), y cada carpeta tiene un `AGENTS.md` corto que dice qué va ahí. Cómo funciona: [`docs/architecture/arnes.md`](docs/architecture/arnes.md). Antes de armar utilidades locales de descarga, portapapeles, conflictos 409, plegado de texto o mapeo de errores en una feature o módulo, revisá `src/shared/` (`shared/lib/`, `shared/api/`, `shared/hooks/`, `shared/format/`, `shared/ui/`) para reutilizar o extender ahí la pieza común.

| Si vas a… | Leé |
|---|---|
| mostrar una fecha, número, monto, % o vacío | [formatos](docs/rules/formatos.md) |
| elegir una moneda, país, zona, cultura o tipo fiscal | [datos de referencia](../ArquitecturaBaseMutitenant/docs/rules/datos-de-referencia.md), [datos-y-api](docs/rules/datos-y-api.md) y [formularios](docs/rules/formularios.md) |
| hacer un listado | [paginado-y-listados](docs/rules/paginado-y-listados.md) |
| pedir o mostrar un teléfono | [telefonos](docs/rules/telefonos.md) |
| pedir un correo, un CUIT o DNI; evitar duplicados; manejar ediciones simultáneas | [formularios](docs/rules/formularios.md), [datos-y-api](docs/rules/datos-y-api.md) |
| mostrar algo solo si la organización tiene el módulo | [accesos-y-permisos](docs/rules/accesos-y-permisos.md) |
| crear o comparar lienzos de diseño | [Estudio](scripts/estudio-diseno/README.md) y [skill de Diseño](../ArquitecturaBaseMutitenant/.agents/skills/diseno-multitenant/SKILL.md) |
| que se use con teclado y lector de pantalla | [accesibilidad](docs/rules/accesibilidad.md) |
| que funcione en el teléfono | [responsive](docs/rules/responsive.md) |
| llamar a la API o tipar un dato | [datos-y-api](docs/rules/datos-y-api.md) |
| manejar un error | [errores](docs/rules/errores.md) |
| hacer un formulario o diálogo | [formularios](docs/rules/formularios.md) |
| escribir un texto | [textos-y-traducciones](docs/rules/textos-y-traducciones.md) |
| decidir en qué acceso va una pantalla, u ocultar algo por permiso | [accesos-y-permisos](docs/rules/accesos-y-permisos.md) |
| armar una pantalla | [pantallas-y-ui](docs/rules/pantallas-y-ui.md), el [tema](docs/architecture/tema.md) y [su tablero aprobado](docs/design/lienzo/README.md#qué-dibujo-mirar) |
| empezar una funcionalidad, integración, módulo o traspaso | usá [nuevo-desarrollo del back](../ArquitecturaBaseMutitenant/.agents/skills/nuevo-desarrollo/SKILL.md) y [estructura-y-features](docs/rules/estructura-y-features.md) |
| crear un archivo o decidir en qué carpeta va | [estructura-y-features](docs/rules/estructura-y-features.md) (qué va en cada carpeta y el resumen que lleva arriba cada archivo) |
| copiar un bloque o repetir lógica que ya existe | [duplicacion](docs/rules/duplicacion.md) (las piezas compartidas de `src/shared/` y la línea base en 0) |
| conectar una pantalla con acciones, reportes o MCP de la IA | [agregar-una-accion-al-asistente](../ArquitecturaBaseMutitenant/docs/guides/agregar-una-accion-al-asistente.md) ([ADR 0068](../ArquitecturaBaseMutitenant/docs/decisions/0068-acciones-del-asistente.md), [ADR 0074](../ArquitecturaBaseMutitenant/docs/decisions/0074-ia-integral-reportes-y-mcp.md)) y skill [`/arquitectura-ia`](../ArquitecturaBaseMutitenant/.agents/skills/arquitectura-ia/SKILL.md) |
| sumar un módulo B2C o una interacción persona/empresa | [personal](docs/rules/personal.md) y la [receta funcional del back](../ArquitecturaBaseMutitenant/docs/features/personal.md) |
| escribir tests | [tests](docs/rules/tests.md) |

Si una regla no está escrita: **copiá cómo lo resuelve ArquitecturaBase** (`../ArquitecturaBase`, `../ArquitecturaBaseFront`); si tampoco está ahí, **decidí vos lo más simple y coherente con estos docs, anotalo en una línea del plan de la etapa y seguí**. `../ArquitecturaBaseFront` es solo un respaldo para lo que no está escrito acá: su forma de trabajo (dibujar y esperar una elección por pantalla) no rige. Frená y preguntá **solo** si la decisión cambia el producto (qué ve o puede hacer un usuario, una pantalla del lienzo, el modelo de accesos) o contradice una regla escrita. Una duda técnica menor nunca frena una etapa.

## Forma de trabajo
- **Cada cambio va en su rama y entra por PR. En `main` no commitea nadie, y la carpeta principal se lee, no se edita.** Trabajá en `.local/copias/<tema>/` del back, con los dos repos clonados de GitHub uno al lado del otro y el mismo nombre de rama: el CI del front busca esa rama en el back. Commiteá cada parte terminada, nunca fuerces un push, y abrí el PR con [`/pr`](../ArquitecturaBaseMutitenant/.agents/skills/pr/SKILL.md): se integra solo si el usuario lo aprueba. La [regla entera](../ArquitecturaBaseMutitenant/AGENTS.md#forma-de-trabajo) está en el back.
- **Un commit que toca `src/` lleva `Manual-QA: <SHA>`,** el del commit del back que ya actualizó la página del manual, o `QA-interno: <motivo>` si nadie lo nota al usarlo. El CI los mira [de a uno](../ArquitecturaBaseMutitenant/scripts/arneses/README.md#flujo-de-un-ticket), y otro commit no lo arregla.
- **Código primero.** Cada tarea termina con sus tests dirigidos (`npx vitest run <carpeta>`), `npx tsc -b` y el lint de lo que tocó en verde. **Antes de subir, `node scripts/tocado.mjs`,** [con turno](../ArquitecturaBaseMutitenant/scripts/arneses/README.md#turnos-de-pruebas), prueba solo lo que cambió y es lo mismo que corre el PR ([qué elige](docs/rules/tests.md)). La suite completa (`npm test`) corre de noche sobre `main`, y a mano desde Actions al cerrar un grupo o antes de desplegar.
- **Pantallas.** Lo aprobado se programa directo, sin visto bueno por pantalla ni capturas en cada avance. Una pantalla nueva sin tablero se dibuja antes. Si a un tablero vigente le falta un estado, se le pide a Diseño y se sigue con el resto. No se reabre una decisión ya autorizada.
- **La revisión va una por PR,** antes de pedir el visto bueno, y es adversarial según el riesgo: cuando toca permisos, tokens o sesiones, archivos, lo que se manda a un proveedor o lo que separa organizaciones (`queryClient.clear()`, el acceso y la organización activos). No en textos, estilos, tests ni arreglos de una línea.
- **Trabajo en paralelo.** Las tareas independientes con reservas compatibles avanzan sin tope de chats programando. Respetá la fila común de pruebas y sus límites. Mientras esperás, no modifiques lo que se está probando. Para las sesiones y el cupo, el trato con el usuario, el cierre liviano y los dos hitos de una etapa, seguí la [forma de trabajo del back](../ArquitecturaBaseMutitenant/AGENTS.md#forma-de-trabajo).
- **Un cambio de presentación chico** pide los tipos, el lint, los tests del componente y sus capturas. **«Algo salió mal» sin código** casi siempre es el esquema estricto del front que rechazó un valor nuevo del back: se reproduce la respuesta con un test de integración antes de sospechar de permisos o migraciones. **Un test intermitente** por carga de la máquina se repite antes de buscar un bug; uno que falla solo en la suite completa tiene datos mal aislados, y se arregla el test.
- Tests focales donde importan: lógica, permisos, privacidad, carreras y recorridos, sin rojo ceremonial por cada estado visual. El CI baja el back al lado, en `../ArquitecturaBaseMutitenant` (la rama del mismo nombre si el back la tiene, si no `main`), así que en cada PR también compara los contratos y corre los tests cruzados (ADR 0016).

## Reglas
1. TS estricto: sin `any` ni `@ts-ignore`; `import type`.
2. Los tipos de la API salen de `src/shared/api/generated/schema.d.ts`, que se regenera con `npm run contracts` y no se edita a mano. Los alias escritos a mano del núcleo van en `src/shared/api/types.ts`; los exclusivos de un módulo, en `src/modules/<nombre>/api/types.ts`.
3. Datos solo con TanStack Query y `httpClient`. Nada de `useEffect` con fetch.
4. Los errores se deciden por `code`, nunca por el texto.
5. Todo texto de interfaz sale de i18n, en los idiomas habilitados; los nombres de datos de referencia vienen traducidos de la API. "Tenant" nunca en pantalla: se dice "Organización".
6. **Todo dato se muestra con `shared/ui/format` y se carga con `shared/ui/fields`**, según [`docs/rules/formatos.md`](docs/rules/formatos.md): fechas, números, moneda, porcentajes, teléfonos y vacíos, iguales en todas las pantallas. Monedas, países, zonas, culturas, tipos fiscales y sus patrones salen de `shared/referenceData` (`GET /api/reference-data`), sin arrays fijos en código. Nada de `toLocaleString`, `toLocaleDateString`, `toFixed`, `Intl.` ni `new Date(` fuera de `shared/format` y `shared/time`, según formatos.md §4. El front no calcula dinero.
7. Tokens solo en memoria. En localStorage va lo mínimo, con el prefijo `arquitecturabasemt.`.
8. Las áreas de `src/areas/` son `public` (ingresos, registros, portada y directorio), `storefront` (la feature `site` de la página pública de una organización en su subdominio; una por organización, no por empresa), `personal` (acceso B2C), `business` (acceso B2B) y `platform` (backoffice). Una feature no importa de otra, ni un área de otra: lo común sube a `shared/`. Al cambiar de acceso u organización se hace `queryClient.clear()`. Una persona (B2C) nunca ve "crear empresa".
9. Los permisos del front son solo experiencia de uso: decide el backend.
10. Pantallas: ficha a ancho completo; una pestaña por grupo de datos, aunque tenga una sola fila, y sin barra de pestañas si hay un solo grupo; lo corto en diálogo y lo largo en pantalla propia; nunca diálogo sobre diálogo; sin textos que nadie pidió.
