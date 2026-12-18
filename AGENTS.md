# ArquitecturaBaseMutitenantFront: reglas para agentes

**Tickets KAN individuales, para cualquier agente.** Antes de tomar o editar, leé la [guía única del back](../ArquitecturaBaseMutitenant/.agents/skills/ticket/SKILL.md). Desde el back ejecutá `node scripts/arneses/coordinador/ticket.mjs preparar KAN-<n>` y seguí su reserva, revisión y verificación, también para un cambio solo de front. [Comandos y límites](../ArquitecturaBaseMutitenant/scripts/arneses/README.md#flujo-de-un-ticket).

SPA del multitenant. La arquitectura canónica está en [`docs/architecture/frontend.md`](docs/architecture/frontend.md). La fuente de las pantallas es el [lienzo versionado](docs/design/lienzo/README.md) (tableros `.dc.html`; su README dice la versión vigente; se programa solo lo validado), junto con la sección [«UI y pantallas» de `frontend.md`](docs/architecture/frontend.md#ui-y-pantallas) y el [tema](docs/architecture/tema.md). El tablero manda sobre descripciones de forma; las ADR y decisiones posteriores del usuario mandan sobre conducta, como indica el complemento E8/E8b. Estos reemplazan los colores, la marca azul, los tokens `--color-*`, la banda de título y el menú de `../ArquitecturaBaseFront/docs/design/visual-baseline.md`, que no se copian. El backend y el plan de desarrollo están en `../ArquitecturaBaseMutitenant/docs/`.

## Antes de escribir código: el arnés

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
| armar una pantalla | [pantallas-y-ui](docs/rules/pantallas-y-ui.md), el [tema](docs/architecture/tema.md) y el [lienzo versionado](docs/design/lienzo/README.md): copiar el tablero aprobado |
| empezar una funcionalidad, integración, módulo o traspaso | usá [nuevo-desarrollo del back](../ArquitecturaBaseMutitenant/.agents/skills/nuevo-desarrollo/SKILL.md) y [estructura-y-features](docs/rules/estructura-y-features.md) |
| copiar un bloque o repetir lógica que ya existe | [duplicacion](docs/rules/duplicacion.md) (las piezas compartidas de `src/shared/` y la línea base en 0) |
| conectar una pantalla con acciones, reportes o MCP de la IA (E14–E25) | [agregar-una-accion-al-asistente](../ArquitecturaBaseMutitenant/docs/guides/agregar-una-accion-al-asistente.md) ([ADR 0068](../ArquitecturaBaseMutitenant/docs/decisions/0068-acciones-del-asistente.md), [ADR 0074](../ArquitecturaBaseMutitenant/docs/decisions/0074-ia-integral-reportes-y-mcp.md)) y skill [`/arquitectura-ia`](../ArquitecturaBaseMutitenant/.agents/skills/arquitectura-ia/SKILL.md) |
| sumar un módulo B2C o una interacción persona/empresa | [personal](docs/rules/personal.md) y la [receta funcional del back](../ArquitecturaBaseMutitenant/docs/features/personal.md) |
| escribir tests | [tests](docs/rules/tests.md) |

Si una regla no está escrita: **copiá cómo lo resuelve ArquitecturaBase** (`../ArquitecturaBase`, `../ArquitecturaBaseFront`); si tampoco está ahí, **decidí vos lo más simple y coherente con estos docs, anotalo en una línea del plan de la etapa y seguí**. `../ArquitecturaBaseFront` es solo un respaldo para lo que no está escrito acá: su forma de trabajo (dibujar y esperar una elección por pantalla) no rige. Frená y preguntá **solo** si la decisión cambia el producto (qué ve o puede hacer un usuario, una pantalla del lienzo, el modelo de accesos) o contradice una regla escrita. Una duda técnica menor nunca frena una etapa.

## Forma de trabajo
- Commits chicos, en español, con conventional commits. **Código primero** (pedido del usuario del 2026-11-26, igual que en el [AGENTS.md del back](../ArquitecturaBaseMutitenant/AGENTS.md)): cada cambio coherente y cada tarea terminan con sus tests dirigidos (`npx vitest run <carpeta>`), `npx tsc -b` y el lint de lo que tocó en verde, para que `main` siempre compile. La suite completa (`npm test`), `npm run build`, `npm run lint` y `npm run contracts:check` corren una vez por etapa en la revisión del hito «Código listo», y en CI.
- **Todo en `main`, también la puerta, y varias sesiones en el mismo checkout,** con las mismas reglas que el [AGENTS.md del back](../ArquitecturaBaseMutitenant/AGENTS.md): cada commit sobre el `HEAD` del momento, la copia de compilación propia se borra al terminar, el cupo de la semana se mira antes de empezar y un «terminado» se comprueba contra el código. **Excepción para tickets individuales de Jira tomados de «To Do» (2026-11-28):** se trabajan de a uno por vez, sin commitear directo a `main`, avisando al usuario con las rutas tocadas para que Claude Code arme la rama, el PR y la revisión con **Claude Ship** (ver [`../ArquitecturaBaseMutitenant/.agents/skills/ticket/SKILL.md`](../ArquitecturaBaseMutitenant/.agents/skills/ticket/SKILL.md)). **Con la app levantada, ninguna sesión edita `src`:** Vite le recarga la página al usuario y le borra lo que no guardó.
- Desde E7, **modo rápido** (pedido del usuario, 2026-10-07): programar directo lo aprobado, tests donde importan, sin visto bueno por pantalla ni capturas por avance. Una pantalla nueva sin tablero se dibuja antes. Si a un tablero vigente le falta un estado, se le pide a Diseño y se sigue con el resto. No se reabre una decisión ya autorizada. **Dos hitos por etapa** (2026-11-27, como en el [AGENTS.md del back](../ArquitecturaBaseMutitenant/AGENTS.md)): **«Código listo»** (revisión en paralelo, suites completas, arreglos y cierre) y **«Verificada»** (`verificar-etapa.js`: contrato, E2E real, galería contra los tableros y recorrido sobre una copia del corte mientras la siguiente etapa avanza en `main`). **Al cerrar el bloque E12–E25, una prueba integral con el usuario** (pedido del 2026-11-18), además de los dos hitos de cada etapa, con los pasos clic por clic; lo que encuentre se arregla en el momento solo si bloquea. Desde E8, contrato primero y back/front en paralelo según [la guía del back](../ArquitecturaBaseMutitenant/docs/guides/etapa-en-paralelo.md). Ver [complemento E8/E8b](docs/design/alineamiento-etapas-8-y-8b.md).
- **Velocidad y cierre liviano** (pedido explícito del usuario, 2026-10-11, igual que en el [AGENTS.md del back](../ArquitecturaBaseMutitenant/AGENTS.md)). Las etapas que quedan tienen que salir mucho más rápido que la 8 y la 8b. **El trabajo es programar.**
  - **Cada verificación pasa completa una sola vez por etapa.** Build, lint, tests, contrato, E2E y recorrido tienen que dar, cada uno, una corrida completa en verde. Después de un arreglo se corre solo lo que ese arreglo toca. No se repite todo al final ni se arma un corte nuevo por cada arreglo.
  - **Sin actas.** El estado de un plan es una tabla, y la documentación se toca cuando cambia una regla, un contrato o una decisión.
  - **Lo técnico lo decide quien programa, y lo avisa después.** Al usuario se le pregunta solo lo de producto.
  - **Lo que no se hace** (en la puerta de la 8 hubo 177 corridas y 558 archivos de evidencia):
    - revisiones independientes por tarea o por arreglo, como subagentes revisores de especificación o de calidad, salvo la adversarial según el riesgo (abajo). La revisión de código va una vez, al cerrar la etapa;
    - repetir un test que ya pasó, ni corridas «de estabilidad»: un test que se pasó de tiempo se corre solo una vez más, aislado;
    - guardar evidencia (recibos, hashes, logs de diagnóstico): las salidas quedan en `.local/` y en el plan va solo la tabla final;
    - recapturar pantallas de etapas anteriores: la galería es solo de las pantallas nuevas o cambiadas en la etapa;
    - worktrees, ramas o etiquetas, tampoco en la puerta.
  - **La revisión adversarial va según el riesgo** (pedido del 2026-11-18), como en el back: completa y antes del commit en la tarea que toca permisos, tokens o sesiones, archivos, lo que se manda a un proveedor o lo que separa organizaciones (`queryClient.clear()`, el acceso y la organización activos). No en textos, estilos, tests ni arreglos de una línea.
- **Un cambio de presentación chico** pide los tipos, el lint, los tests del componente y sus capturas. **«Algo salió mal» sin código** casi siempre es el esquema estricto del front que rechazó un valor nuevo del back: se reproduce la respuesta con un test de integración antes de sospechar de permisos o migraciones. **Un test intermitente** por carga de la máquina se repite antes de buscar un bug; uno que falla solo en la suite completa tiene datos mal aislados, y se arregla el test (traspaso 10).
- Tests focales donde importan: lógica, permisos, privacidad, carreras y recorridos, sin rojo ceremonial por cada estado visual. Al cerrar una etapa, se corren una vez `npm run build`, `npm run lint`, `npm test` y `npm run contracts:check`, completos y limpios. El CI corre los mismos con el back bajado al lado, en `../ArquitecturaBaseMutitenant` (la rama del mismo nombre si el back la tiene, si no `main`), así que también compara los contratos y corre los tests cruzados (ADR 0016).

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
