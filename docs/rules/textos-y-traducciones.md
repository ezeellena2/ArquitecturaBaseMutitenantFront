# Textos y traducciones

**Regla:** todo texto de la interfaz sale de `src/locales/<idioma>/<namespace>.json`, con las mismas claves en todos los idiomas habilitados. Un módulo opcional conserva sus textos en `src/modules/<nombre>/locales/` y aporta esos recursos desde `registration.ts`, también sus entradas del namespace `enums`, como un cargador por idioma y namespace (`() => import("./locales/es/forms.json")…`, o un `import.meta.glob` sin `eager`), nunca con un import estático: `registration.ts` entra en la carga pública por la composición, y sus JSON no (KAN-91); i18n y la paridad componen las contribuciones neutrales. Los nombres de monedas, países, zonas y tipos fiscales son datos traducidos de `GET /api/reference-data`. Español rioplatense con voseo. "Tenant" nunca aparece.

## Cómo se hace
- Un namespace por módulo (`useTranslation("roles")`). Lo compartido va en `common:` y los enums en `enums:<Enum>.<Valor>`.
- Un texto que dicen dos áreas va una sola vez en `common:`. Los del paso del código («Revisá tu correo», «Te mandamos un código a…», «Código», «Verificar», «Reenviar código», «Te quedan N intentos.») están en `common:code`: los usan el ingreso, los dos registros y los diálogos de Mi cuenta.
- Plurales con `_one` / `_other`; interpolación con `{{count}}`.
- Vocabulario: "Organización" (nunca tenant), "Dueño" (TenantAdmin; nunca "Administrador general"), "Administrador" (CompanyAdmin), "Personal" (el lado B2C, su espacio personal), "lado" (persona o empresa), "Empresa" (Company), "Usuario" (en Gestión de usuarios de la organización), "Miembro" (de una empresa), "Ingresá" (`/login`, la puerta de persona), "Ingresá como empresa" (`/login/empresa`, la puerta B2B), "Registrá tu empresa" (el alta B2B).
- Dejar de usar algo sin borrarlo, en todo el sistema (usuarios, roles, empresas y sus miembros, formularios, catálogos y lo demás): «Dar de baja» y «Reactivar» (decisión del usuario del 2026-10-25). El estado es «De baja» y la opción del filtro, «Dados de baja», o «Dadas de baja» si la lista es de cosas en femenino, como empresas u opciones. Lo que es otra cosa conserva su verbo: «Suspender» (Plataforma), «Retirar» (biblioteca), «Prender» y «Apagar» (un módulo) y «Pausar» (el bot). En usuarios va también «Revocar invitación».
- Borrar para siempre: «Borrar» y «Borrado» (nunca «Eliminar»). La cuenta propia: «Borrar mi cuenta», y su estado, «Por borrar», con la fecha en que se borra donde se ve el detalle; ya borrada, «Borrada» (decisión del usuario del 2026-10-26). Nunca «dar de baja» la cuenta: eso es reversible.
- La lista de culturas habilitadas, su `LanguageCode`, su cultura de respaldo y la marcada por defecto salen de `Cultures`, no de una lista en el front. El catálogo inicial habilita `es-AR` y `en-US`; cada idioma habilitado tiene su carpeta de textos.
- Solo `es/common` y `es/errors` van empaquetados: inicializan i18n antes de pedir `GET /api/reference-data`, para que los errores de arranque y sus acciones siempre tengan texto. Al recibir `Cultures`, su selección habilitada y `FallbackCulture` gobiernan el idioma efectivo.
- **Lo demás se carga al usarlo** (KAN-91): cada namespace, también los de los módulos, por idioma y con `i18next-resources-to-backend`. Por eso un componente declara en `useTranslation` todo namespace que usa con prefijo: `useTranslation(["common", "account"])` para `t("account:methods")`. Sin declararlo, el texto puede salir como clave cruda. Antes de cualquier pantalla ya están `common` y `errors`, y también `format` y `enums`, que carga `FormatProvider`. En los tests, `src/test/setup.ts` deja todos en memoria en cada cultura de prueba, así que ningún test de pantalla ve esa clave cruda: la frena `keys.test.ts`.
- **Las claves de un módulo en una pieza del núcleo:** el menú, Más, las migas, el Inicio, Usuarios y Plataforma traducen claves de los módulos con la clave en una variable (`labelKey`, `titleKey`, `nameKey`), que `keys.test.ts` no ve. Por eso el marco privado (`PrivateLayoutFrame`, adentro del cual se pinta todo lo privado) llama a `useModuleTexts()` de `shared/modules/useModules.ts`, que pide con `useTranslation` el namespace de cada módulo instalado (su `id`) y suspende hasta tenerlo, aunque el módulo lo cargue bajo demanda. La portada no lo pide. Lo frena `src/app/moduleTexts.test.tsx`, que arranca sin la precarga de `setup.ts` (la apaga con `src/test/utils/namespacePreload.ts`).
- La cultura efectiva sale de `resolveCulture`: la de la cuenta (`/api/me`); si no, la elegida en este navegador (`arquitecturabasemt.culture`); si no, la predeterminada del catálogo. La aplica i18n y la leen con `useEffectiveCulture` los formatos, el catálogo y el `Accept-Language` de `httpClient`. Para un texto que falta, la caída es cultura pedida → `FallbackCulture` → cultura por defecto.
- Los errores del backend llegan traducidos; en el front solo se traducen los `code` que llevan un texto propio.
- **El idioma, solo cuando es el otro** (traspaso 9): un texto del sistema nombra un idioma solo cuando no es el del menú, como «Le llega en inglés» al mandar un formulario. El contenido no tiene idioma (35): no hay pares ni avisos de traducción.

## Prohibido
- Literales en JSX (`<Button>Guardar</Button>`).
- Claves en un solo idioma.
- Nombres de monedas, países, zonas o tipos fiscales en archivos de i18n o arrays de código: pertenecen a los datos de referencia.
- Agregar ayudas, bajadas o notas sin un pedido. Para una ayuda prevista usá `help`. El arnés frena `hint` y `description` en `FormField`, `CheckboxField`, `Section` y `Page`, como parte de lo que controla `InfoTip.test.tsx`.
- Concatenar traducciones para armar una frase. Usá una clave con variables para que cada idioma pueda ordenar la frase. Las etiquetas independientes pueden compartir un separador visual.
- Usar «Deshabilitar», «Habilitar», «Inactivar», «Desactivar» o «Activar» para la baja o reactivación de un registro. «Activar» sí corresponde al configurar el segundo factor. Evitá también «Administrador general» en lugar del término acordado.

## Copiá de
- `src/locales/es/roles.json` (E4)

## Lo verifica
- `parity.test.ts` (E1)
- `src/locales/keys.test.ts` (base de la 12, E12): cada clave escrita a mano existe, y su namespace va en el `useTranslation` del componente (KAN-91). `src/test/public-entry.test.ts` (base de la 12, E12): los textos no vuelven a cargarse todos al arrancar (`eager: true`), y los JSON de los módulos no entran estáticos en lo que carga `main.tsx`.
- `src/locales/vocabulary.test.ts` (base de la 12, E12): ninguna palabra vieja en los textos en español del núcleo y de los módulos; ningún tuteo en español («puedes», «tú», «para ti», «Revisa tu correo», «Intenta de nuevo»: va «podés», «vos», «Revisá», «Intentá»), y ningún «tenant» en español ni en inglés
- `text-props.test.ts` (E12): ningún texto fijo en `placeholder`, `aria-label`, `title`, `alt`, `label` y los demás props que se leen, también dentro de una expresión: van con `t()` (`react/jsx-no-literals` mira solo el texto entre etiquetas)

## Detalle
[frontend.md §4, "Idioma y cultura"](../architecture/frontend.md#idioma-y-cultura) · [datos de referencia del back](../../../ArquitecturaBaseMutitenant/docs/architecture/datos-de-referencia.md#5-traducciones-de-la-interfaz-no-son-datos-de-referencia)
