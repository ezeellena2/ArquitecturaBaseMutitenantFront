# Estructura y features

**Regla:** el código vive en `src/areas/{public,storefront,personal,business,platform}/<feature>/`, siempre con la misma forma. Una feature no importa de otra y un área no importa de otra. Lo común sube a `shared/`.

## Cómo se hace

- **Identidad por canal.** Toda operación en nombre de una persona exige su cuenta registrada, autenticada y autorizada. El canal solo puede restringir los permisos vigentes. Revalidá antes de descubrir, ejecutar y entregar, incluso si la operación ya estaba en curso. Mostrá la cuenta y el ámbito autorizados. Al cambiar de acceso o perder permiso, descartá referencias y resultados del ámbito previo. El servidor decide incluso al abrir un enlace directo. [Matriz común](../../../ArquitecturaBaseMutitenant/docs/guides/nuevo-desarrollo.md#matriz-por-operación).
- **Asistente contextual.** Toda funcionalidad debe poder descubrirse, entenderse y utilizarse mediante el Asistente, por voz o texto, con el contexto de la tarea, los permisos vigentes y los canales habilitados. Agregar una función o conectar una herramienta compatible no debe requerir reprogramar el agente. Declarar la referencia de la pantalla en el módulo y su ayuda por acceso. Permitir quitarla, conservar filtros, selección y borrador al volver y compartir solo campos elegidos. Confirmar en la ficha real. Justificar y probar las exclusiones por canal. [Matriz común](../../../ArquitecturaBaseMutitenant/docs/guides/nuevo-desarrollo.md#matriz-por-operación).
```
<feature>/
├── api/<recurso>.ts     query keys + funciones (tipos de generated/); un archivo por recurso, con sus subrecursos (ej. companies.ts lleva también los miembros y los roles de una empresa)
├── columns.tsx          columnas tipadas de cada tabla (create<X>Columns), su fila del teléfono (<x>PhoneRow) y los tonos de sus estados (ej. createCompanyColumns y createCompanyMemberColumns)
├── errors.ts            switch (error.code)
├── components/          diálogos y piezas propias
├── tabs/                una pestaña por archivo (<X>Tab.tsx) y el hook de sus datos (use<X>.ts); una pestaña por grupo de datos (pantallas-y-ui)
├── lib/                 lógica pura de la feature (con tests)
└── pages/               una pantalla por archivo, lazy en routes.tsx
```
Las carpetas que la feature no necesita no se crean (`audit/` tiene solo `api/` y `pages/`).
- La página del subdominio es `areas/storefront/site/pages/PublicPage.tsx`: `site` es la feature. `pages` no es una feature ni cuelga directamente del área. Portada y directorio comparten `api/directory.ts` y `components/CompanyCard.tsx` dentro de `areas/public/site`.
- La sesión pública y los helpers de host se comparten desde `tenancy/`; `usePublicSite` tiene una única función HTTP y una única clave de consulta. El núcleo no importa APIs de un área. Un módulo Personal sigue la [receta B2C](personal.md).
- Una ruta nueva se declara una vez en el manifiesto de su área (`layouts/navigation/<área>.ts`: camino, permiso, módulo y, si va en el menú, rótulo e ícono); `app/routes.tsx` le suma su pantalla: con `lazyFramedPage` si va dentro del marco y con `lazyPage` si es pública.
- **La portada no carga lo privado** (KAN-91): los marcos (`BusinessLayout`, `PersonalLayout`, `PlatformLayout` y `AccountLayout`) se usan con `layouts/lazyLayouts.tsx`, y los inicios con `BusinessHomeRoute`, `PersonalHomeRoute` y `PlatformHomeRoute` de `app/RouteViews.tsx`. Los textos de los módulos van como cargadores en su `registration.ts` ([textos-y-traducciones](textos-y-traducciones.md)). Si algo que carga `main.tsx` los importa directo, falla `src/test/public-entry.test.ts`.
- **Cada paquete de entrada tiene un tope** (KAN-692): JS y CSS con gzip de la portada (410 kB), el ingreso (500 kB) y la app de la organización (440 kB), lo medido el 2026-12-13 más un 10 %. Lo mide `npm run tamano` y frena el paso «Compilar el paquete y medirlo» del CI. Si da rojo, primero se carga aparte lo que sumó; subir un tope en `scripts/tamano.mjs` lleva el motivo en el mensaje del commit.
- Si dos features necesitan lo mismo, se mueve a `shared/` (por ejemplo `shared/account/`, que usan Mi cuenta y el Inicio personal); no se importa de la otra feature.
- Imports con alias `@/`, nunca subiendo tres carpetas o más. `import type` para los tipos. Todo se exporta con nombre, sin `export default`: así se llama igual en todos lados y se lo encuentra buscando. La única excepción es `shared/i18n`, que se importa como la librería.
- **El resumen de cada archivo:** el que tiene lógica dice arriba, en una o dos líneas, para qué existe y por qué. No repite el nombre ni cuenta lo que ya se lee. Va en `/** … */`, que el editor muestra al pasar el cursor, sobre lo que el archivo exporta con su nombre; si exporta varias cosas, en la primera línea. Sirve «Convierte el instante canónico del backend para SDKs que requieren Date. No elige una zona ni un reloj local»; no sirve «Lee un instante UTC». Los archivos viejos sin resumen están en `src/test/file-summary-baseline.txt`: al tocar o mover uno, escribí el suyo y borrá su línea.

### Módulos opcionales (E8b)
- Cada módulo en `src/modules/<nombre>/` aporta un `registration.ts` con rutas, navegación e inicio mediante el contrato neutral `shared/modules/types.ts`. Sólo `app/moduleComposition.ts` importa registros concretos; el núcleo, las áreas y los layouts no importan páginas ni APIs de módulos. Quitar esa entrada y su carpeta deja los inicios del núcleo operativos. El registro aporta también los recursos de idioma y el cargador de fixtures; alias, textos y datos de prueba exclusivos permanecen dentro de esa carpeta. Un módulo no importa otro módulo ni un área: usa `shared/`, la sesión, el acceso y el marco, y así se saca entero.
- `ModuleRoutePage` decide desde `/api/me` antes de montar React.lazy: espera la sesión, muestra 404 si no está instalado/habilitado y 403 sin permiso. No usar `route.lazy` para páginas de módulos: React Router lo carga antes de renderizar las guardas padre. AccessRoute y los términos siguen por encima.
- `useNavigation` compone el mismo manifiesto para el marco y Más; conserva permisos del núcleo y contribuciones independientes. Los permisos propios viven en el registro, sin ampliar los arrays de `auth/usePermissions`. Una ruta sólo aporta un enlace cuando tiene su página real.
- Un módulo ubica cada ruta con `navigation.placement` (E11): `phone` (solo la barra del teléfono), `menu` (el menú lateral después del Inicio y la barra al final, como «Mensajes» o «WhatsApp» de Plataforma), `panel` (su propio panel junto al menú, con `Badge` para el contador, y en el teléfono la barra si `phone` o el grupo del módulo en Más) y `administration`. También aporta `pageActions` («Cargar teléfonos» en Usuarios), `businessHome` (tarjetas de `moduleCards` y tipos de «Para resolver») y `nameKey` para la ficha de una organización. Verifica `layouts/navigation/modulePanels.test.tsx`.
- Un módulo que arma su propia sección del menú con datos, como las carpetas de Formularios, la aporta con `sidebarExtension`: la sección del menú lateral, el panel que abre al lado y su bloque en «Más» del teléfono, con su guarda. El panel es uno a la vez con los del menú y sigue a la vista solo en las fichas de su módulo; al pasar a un listado o a otra parte, el marco lo suelta. Verifica `layouts/navigation/modulePanels.test.tsx`.
- Administración conserva primero los grupos del núcleo y sus filas, después los grupos de módulos (`moreGroup`) y al final las filas que el manifiesto marca `afterModuleGroups`. El lienzo empresarial conserva Auditoría como fila de cierre; el componente no compara nombres de módulos, etiquetas ni rutas. Verifica `layouts/components/AdminPanel.test.tsx`.
- El inicio de cada área conserva sus consultas y componentes; `ModuleHome` recibe sus bloques y avisos mediante slots. En teléfono conserva Inicio y abre el módulo como segunda sección; hasta cuatro secciones más Más.
- Plataforma conserva Organizaciones en `/plataforma` sin chat autorizado. Con inicio de módulo usa `/plataforma/organizaciones`; ese alias siempre conserva `platform.tenants.read`. La gestión del asistente se decide por capability instalada + `canConfigure`/`canReadUsage`, independientemente de `available`; Empresa usa feature + `assistant.configure`, independientemente de `assistant.use`.
- El registro del asistente aporta chat, inicio, Configuración (T12), política de clave propia y páginas de Uso (T13) contra CC03–CC06 publicados. Configuración y Uso usan permisos independientes del chat. Uso transporta el resumen y sus filas como una única respuesta mensual; nunca suma costos, infiere financiación histórica ni consulta State para completar datos. Un error HTTP muestra el error de lectura; los fixtures de MSW/galería no acreditan implementación Back. La excepción humana aprobada el 11/10/2026 retira del resumen Business la financiación y cuota global fijas del lienzo: conserva costo/consultas/personas y presupuesto/progreso aplicables publicados; sólo DailyUsage/DailyLimit respaldan cuotas personales, sin trasladar topes actuales a meses históricos.
- Verifican `shared/modules/boundaries.test.ts`, `ModuleRegistry.test.tsx`, `modules/assistant/navigation.test.ts` y `modules/assistant/composition.test.tsx`.

## Prohibido
- `import … from "@/areas/business/users/…"` desde otra feature o área.
- Definir un componente dentro de otro y montarlo como JSX. Su identidad cambia en cada render y puede perder estado o foco. Una función local que dibuja una celda y se llama como función es válida.
- `any`, `@ts-ignore` o `as` para esconder un error de tipos.

## Copiá de
- `src/areas/business/roles/` completo (E4); el resumen, de `src/shared/time/parseUtcInstant.ts`
- `src/areas/business/companies/` para una ficha con pestañas (E6)
- `src/areas/platform/tenants/` y `src/shared/platform/ReasonDialog.tsx` (E5): features separadas por recurso y confirmación compartida; `src/shared/hooks/useDialogFailure.ts`, `src/shared/ui/DetailGrid.tsx` y `src/tenancy/publicSite.ts` son las extracciones de T20d.

## Lo verifica
- El arnés del cambio avisa al tocar una declaración de página con nombre terminado en Page en pages de áreas o módulos. Lo prueba `scripts/reglas/cambio.test.mjs` (arneses posteriores a E25). Revisar también identidad por canal, revocación, diálogos, rutas distintas, contexto obsoleto, voz, navegación móvil y módulo apagado. El aviso no certifica la experiencia.
- `structure.test.ts` (E0): ninguna feature importa otra ni un área otra, y ningún módulo importa otro módulo ni un área (sus tests sí, para componerlos). Tampoco se suben tres carpetas ni se exporta sin nombre, salvo en `shared/i18n` y en los apoyos de pruebas.
- `file-summary.test.ts` (E0): cada archivo de `src/` con funciones o clases tiene su resumen, de cinco palabras o más, salvo los tests, lo generado y los de la lista, que solo baja. El arnés frena antes uno nuevo o movido y avisa al tocar uno viejo. Si el resumen sirve, lo mira la revisión.

## Detalle
[frontend.md §2](../architecture/frontend.md#2-estructura) · [arbol.md](../architecture/arbol.md)
