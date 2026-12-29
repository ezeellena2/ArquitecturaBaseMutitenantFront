# Mapa de carpetas

El árbol ubica responsabilidades. Solo enumera archivos que sirven como modelo para copiar; agregar un archivo a una carpeta existente no requiere actualizarlo. Las carpetas de historia, contratos y diseño se muestran sin desglosar sus contenidos.

## Raíz

```text
├── .github/
│   └── workflows/
├── docs/
│   ├── architecture/
│   ├── design/
│   ├── rules/  fichas del arnés: README + 15 temas, incluida personal.md (receta front y ficha funcional del back)
├── public/
│   └── brands/  logos y portadas de las marcas de ejemplo
├── scripts/
│   ├── e2e/  registro de rutas y reglas de los recorridos
│   ├── capturas/  casos de cada etapa
│   ├── estudio-diseno/  el Estudio: crear, comparar y revisar tableros por marca
│   ├── hooks/  controles antes del commit
│   ├── reglas/  controles del cambio preparado y sus pruebas
│   ├── tocado/  elige qué pruebas corresponden a cada cambio, en la PC y en el CI
│   └── recorrido-lienzo/  recorrido del lienzo tablero por tablero (recorrido.mjs) y vista en vivo de una pantalla junto a su tablero (vivo.mjs)
└── src/  ver abajo
    ├── app/
    ├── areas/
    │   ├── business/  ACCESO B2B (la organización)
    │   │   ├── audit/
    │   │   │   ├── api/
    │   │   │   └── pages/
    │   │   ├── brand/  /org/marca
    │   │   │   ├── api/
    │   │   │   ├── components/
    │   │   │   ├── lib/
    │   │   │   └── pages/
    │   │   ├── companies/
    │   │   │   ├── api/
    │   │   │   ├── components/
    │   │   │   ├── pages/
    │   │   │   └── tabs/
    │   │   ├── home/  inicio de la organización (ADR 0040)
    │   │   │   ├── api/
    │   │   │   ├── components/
    │   │   │   └── pages/
    │   │   ├── modules/  /org/modulos
    │   │   │   └── api/
    │   │   ├── public-page/  /org/pagina: mi página pública (datos, cambio de slug, publicar)
    │   │   │   ├── api/
    │   │   │   └── pages/
    │   │   ├── roles/  ← FEATURE DE REFERENCIA
    │   │   │   ├── api/
    │   │   │   ├── components/
    │   │   │   ├── lib/
    │   │   │   └── pages/
    │   │   │       └── RolesPage.tsx  pantalla de referencia
    │   │   ├── settings/  /org/configuracion
    │   │   │   ├── api/
    │   │   │   ├── components/
    │   │   │   └── pages/
    │   │   └── users/
    │   │       ├── api/
    │   │       ├── components/
    │   │       ├── lib/
    │   │       └── pages/
    │   ├── personal/  ACCESO B2C (espacio personal); receta docs/rules/personal.md → ficha funcional Personal del back
    │   │   ├── account/  la cuenta de la identidad: conserva el marco del acceso activo
    │   │   │   ├── api/
    │   │   │   ├── components/
    │   │   │   └── pages/
    │   │   └── home/
    │   │       └── pages/
    │   ├── platform/  ÁREA PLATAFORMA
    │   │   ├── accounts/  /plataforma/cuentas: cuentas y operadores
    │   │   │   ├── api/
    │   │   │   ├── components/
    │   │   │   ├── lib/  el catálogo compuesto de permisos de un operador
    │   │   │   ├── pages/
    │   │   │   └── tabs/
    │   │   ├── audit/  /plataforma/auditoria
    │   │   │   ├── api/
    │   │   │   └── pages/
    │   │   ├── home/
    │   │   │   ├── api/
    │   │   │   ├── components/
    │   │   │   └── pages/
    │   │   ├── legal/  /plataforma/legales: términos y privacidad (P7)
    │   │   │   ├── api/
    │   │   │   ├── components/
    │   │   │   ├── lib/
    │   │   │   └── pages/
    │   │   ├── modules/  /plataforma/modulos y /plataforma/modulos/pedidos
    │   │   │   └── api/
    │   │   ├── recoveries/  /plataforma/recuperaciones: pedidos de «Recuperar mi cuenta» (ADR 0033)
    │   │   │   ├── api/
    │   │   │   ├── components/
    │   │   │   └── pages/
    │   │   ├── settings/  /plataforma/configuracion
    │   │   │   ├── api/
    │   │   │   ├── components/  la sección «Límites de uso» (E9, F4)
    │   │   │   ├── lib/  los trece perfiles de límites de uso, su ventana en segundos y sus rangos
    │   │   │   └── pages/
    │   │   └── tenants/
    │   │       ├── api/
    │   │       ├── components/
    │   │       ├── pages/
    │   │       └── tabs/  Historial/Dueños T21c y Módulos/Dominio/Página pública T21d
    │   ├── public/  dominio principal, sin sesión o con cualquier acceso
    │   │   ├── auth/
    │   │   │   ├── api/
    │   │   │   ├── components/
    │   │   │   ├── lib/
    │   │   │   └── pages/
    │   │   ├── errors/
    │   │   │   └── pages/
    │   │   ├── legal/  P7
    │   │   │   ├── api/
    │   │   │   └── pages/
    │   │   └── site/  portada y directorio del dominio principal (Landing/Landing-Movil, Directorio/M-Directorio)
    │   │       ├── api/
    │   │       ├── components/
    │   │       └── pages/
    │   └── storefront/  SUBDOMINIO válido: sólo lo publicado, sin administración; no elige el tenant privado
    │       └── site/  feature normal; API/keys en tenancy/usePublicSite, sin crossimports
    │           └── pages/
    ├── assets/
    ├── auth/
    ├── layouts/
    │   ├── components/
    │   ├── navigation/
    │   └── notifications/  la campana de los tres accesos y «Avisos» del teléfono (base de la 12)
    ├── locales/  un namespace por módulo; es y en con las mismas claves
    │   ├── en/  mismos archivos
    │   └── es/
    ├── modules/
    │   ├── helpdesk/  pedidos de Soporte y gestión de Plataforma
    │   ├── integrations/  credenciales de Integraciones en organización y Plataforma
    │   │   ├── api/
    │   │   ├── components/
    │   │   ├── lib/
    │   │   ├── locales/
    │   │   │   ├── en/
    │   │   │   └── es/
    │   │   └── pages/
    │   ├── assistant/
    │   │   ├── api/
    │   │   ├── components/
    │   │   ├── hooks/
    │   │   ├── lib/
    │   │   ├── locales/  textos y enums propios, aportados por registration.ts
    │   │   │   ├── en/
    │   │   │   └── es/
    │   │   ├── pages/
    │   │   ├── panel/  panel contextual del Asistente para consultar sobre la pantalla actual (Base común de IA)
    │   │   ├── policy/
    │   │   ├── runtime/
    │   │   ├── settings/
    │   │   ├── test/  fixtures de pruebas y galería; registro sólo en DEV
    │   │   └── usage/
    │   ├── forms/  Gestión de formularios: registro, catálogos, editor y respuestas
    │   │   ├── api/
    │   │   ├── assistant/  la propuesta de un formulario o un catálogo que arma el Asistente
    │   │   ├── components/
    │   │   │   ├── catalog/  el editor de un catálogo: opciones, importar, filtros y vista previa
    │   │   │   ├── design/  las tarjetas y la vista del diseño de un formulario
    │   │   │   ├── entry/  carga web de respuestas: panel, controles, adjuntos y ubicación
    │   │   │   ├── folders/  las carpetas (E26): el menú, el panel, la hoja del teléfono y sus diálogos
    │   │   │   ├── logic/  los editores de condiciones, fórmulas y bloques de ítems (E19)
    │   │   │   ├── pdf/  vista previa y descarga de documentos de respuestas
    │   │   │   ├── personData/  «Datos de las personas» (E16): las columnas de sus tablas y el diálogo del dato
    │   │   │   ├── questions/  la lista de preguntas y los campos de cada una
    │   │   │   ├── records/  las respuestas (E15): tablero, filtros, vista rápida, ficha, carga y exportación
    │   │   │   ├── rules/  editor y revisiones de reglas de Formularios
    │   │   │   ├── suggestions/  qué formulario se ofrece después de otro y su historial
    │   │   │   └── templates/  la Biblioteca: plantillas, categorías y su publicación
    │   │   ├── documents/  documentos recibidos: lista, revisión y sus datos
    │   │   │   ├── components/
    │   │   │   ├── lib/
    │   │   │   └── pages/
    │   │   ├── hooks/
    │   │   ├── lib/
    │   │   ├── locales/  textos y enums propios, aportados por registration.ts
    │   │   │   ├── en/
    │   │   │   └── es/
    │   │   ├── pages/
    │   │   ├── settings/  Configuración de Formularios de Organización y Plataforma
    │   │   ├── tabs/  la pestaña «Datos» que el registro suma a la ficha de un usuario (E16)
    │   │   └── test/
    │   └── whatsapp/  una carpeta por área, cada una con su routes.ts; registration.ts las compone
    │       ├── api/  alias del schema (types.ts) y el contador del menú (CC09)
    │       ├── assistant/  /org/whatsapp/asistentes: la lista, la ficha y la prueba de un asistente
    │       │   ├── api/
    │       │   ├── components/
    │       │   ├── hooks/
    │       │   ├── lib/
    │       │   └── pages/
    │       ├── bot/  /org/whatsapp/bot y /plataforma/whatsapp/bot: Configuración | Recorrido
    │       │   ├── api/
    │       │   ├── components/
    │       │   ├── lib/
    │       │   └── pages/
    │       ├── broadcasts/  /org/whatsapp/difusiones: lista, nueva y resultados
    │       │   ├── api/
    │       │   ├── components/
    │       │   ├── lib/
    │       │   ├── pages/
    │       │   └── test/  datos de prueba de Difusiones
    │       ├── chats/  /org/whatsapp/chats y /plataforma/whatsapp: bandejas, conversación, tomar, pasar, notas y plantillas
    │       │   ├── api/
    │       │   ├── components/  el hilo y el compositor, también para Mensajes
    │       │   ├── lib/
    │       │   └── pages/
    │       ├── components/  piezas que comparten las áreas: íconos y contadores
    │       ├── contacts/  /org/whatsapp/contactos: lista, ficha e importación
    │       │   ├── api/
    │       │   ├── components/
    │       │   ├── pages/
    │       │   └── test/  datos de prueba de Contactos
    │       ├── lib/  cantidades en los textos, comunes a las áreas
    │       ├── locales/  un archivo por área en el namespace whatsapp, y sus enums
    │       │   ├── en/  mismos archivos
    │       │   │   └── enums/
    │       │   └── es/
    │       │       └── enums/  los enums de cada área, aportados al namespace enums
    │       ├── numbers/  /org/whatsapp/numeros y /plataforma/whatsapp/numero: números, alta de Meta y medio de pago
    │       │   ├── api/
    │       │   ├── components/
    │       │   ├── pages/
    │       │   └── signup/  SDK de Facebook y el evento WA_EMBEDDED_SIGNUP del alta embebida
    │       ├── personal/  /mensajes: las conversaciones vinculadas de la persona (solo lectura)
    │       │   ├── api/
    │       │   ├── components/
    │       │   └── pages/
    │       ├── phones/  /org/usuarios/cargar-telefonos: invitaciones por teléfono sin revelar cuentas
    │       │   ├── api/
    │       │   ├── components/
    │       │   ├── lib/
    │       │   └── pages/
    │       ├── settings/  /org/whatsapp/configuracion (el plazo de los chats) y la sección «WhatsApp» de la Configuración de Plataforma
    │       │   ├── api/
    │       │   ├── components/
    │       │   └── pages/
    │       ├── teams/  /org/whatsapp/equipos y /plataforma/whatsapp/equipos
    │       │   ├── api/
    │       │   ├── components/
    │       │   ├── lib/
    │       │   └── pages/
    │       ├── templates/  /org/whatsapp/plantillas y /plataforma/whatsapp/plantillas: Para consultas | Del sistema
    │       │   ├── api/
    │       │   ├── components/
    │       │   ├── lib/
    │       │   └── pages/
    │       └── test/  soporte de pruebas del módulo: usuarios con permisos y montar una ruta
    ├── shared/
    │   ├── account/  lo de la cuenta que usan varias áreas (ADR 0033)
    │   │   └── api/
    │   ├── api/
    │   │   ├── generated/  NO SE EDITA A MANO
    │   │   └── httpClient.ts  cliente HTTP común
    │   ├── assistant-actions/  registro de adaptadores y useAssistantProposal: el módulo del asistente y las áreas se hablan solo por acá (ADR 0068)
    │   ├── assistant-context/  contexto de pantalla, registro, filtros y borrador para el ícono del Asistente (Base común de IA)
    │   ├── brand/  letras y paleta de la marca de cada organización
    │   ├── format/  ÚNICO lugar que formatea (formatos.md)
    │   ├── hooks/  de la base solo los hooks sin dependencias de etapas posteriores; cada uno con su test
    │   ├── i18n/
    │   ├── lib/
    │   ├── modules/
    │   ├── phone/  interpretación telefónica; países desde shared/referenceData
    │   ├── platform/  piezas compartidas por las features de Plataforma
    │   ├── referenceData/  cinco catálogos de GET /api/reference-data
    │   ├── time/  zona efectiva de cuenta/empresa/organización
    │   └── ui/  solo primitivas shadcn independientes de la base y piezas nuevas sin dependencias posteriores; al copiarlas, --color-* pasa a los tokens de tema.md
    │       ├── app/  el marco de app del teléfono (tableros M-*, «Criterio · Marco y pantallas»)
    │       ├── emojis/  los emojis que se pueden elegir y su búsqueda en los dos idiomas; se descargan al abrir el selector
    │       ├── fields/  cómo se CARGA cada dato (parsea la cultura y emite el contrato)
    │       └── format/  cómo se VE cada dato (siempre por acá)
    ├── tenancy/  accesos (B2C / B2B / plataforma)
    └── test/
        ├── mocks/  no se copia en E0
        └── utils/
```

## Mapa de carpetas → punteros

Decisión del usuario (2026-10-11): cada raíz de capa, área, módulo, proyecto y shared/ lleva AGENTS.md (hasta tres líneas: responsabilidad, ficha, modelo) y CLAUDE.md (`@AGENTS.md`). Las subcarpetas api/, pages/, components/ y tabs/ de una feature del front heredan su puntero.

| Carpeta | Qué va | Fichas | Copiá de | Puntero |
|---|---|---|---|---|
| `src/` | SPA: composición en app/, accesos en areas/, módulos opcionales en modules/ y piezas comunes en shared/. | [docs/rules/estructura-y-features.md](../rules/estructura-y-features.md) | `src/App.tsx` | [AGENTS.md](../../src/AGENTS.md) |
| `src/app/` | Composición de la SPA, rutas, providers y navegación. | [docs/rules/estructura-y-features.md](../rules/estructura-y-features.md) | `src/app/RequirePermission.tsx` | [AGENTS.md](../../src/app/AGENTS.md) |
| `src/areas/` | Áreas de acceso: público, sitio de organización, persona, empresa y Plataforma. | [docs/rules/estructura-y-features.md](../rules/estructura-y-features.md) | `src/areas/business/audit/api/audit.ts` | [AGENTS.md](../../src/areas/AGENTS.md) |
| `src/areas/business/` | Features del acceso empresarial. | [docs/rules/estructura-y-features.md](../rules/estructura-y-features.md) | `src/areas/business/audit/api/audit.ts` | [AGENTS.md](../../src/areas/business/AGENTS.md) |
| `src/areas/business/audit/` | Feature audit: api/ llama a la API; pages/ contiene pantallas; components/ sus piezas; tabs/ sus pestañas. | [docs/rules/formatos.md](../rules/formatos.md) | `src/areas/business/audit/api/audit.ts` | [AGENTS.md](../../src/areas/business/audit/AGENTS.md) |
| `src/areas/business/brand/` | Marca de la organización, vista previa e historial de colores y letra. | [docs/rules/formularios.md](../rules/formularios.md) | `src/areas/business/brand/api/brand.ts` | [AGENTS.md](../../src/areas/business/brand/AGENTS.md) |
| `src/areas/business/companies/` | Feature companies: api/ llama a la API; pages/ contiene pantallas; components/ sus piezas; tabs/ sus pestañas. | [docs/features/organizaciones.md](../../../ArquitecturaBaseMutitenant/docs/features/organizaciones.md) | `src/areas/business/companies/api/companies.ts` | [AGENTS.md](../../src/areas/business/companies/AGENTS.md) |
| `src/areas/business/home/` | Feature home: api/ llama a la API; pages/ contiene pantallas; components/ sus piezas; tabs/ sus pestañas. | [docs/features/inicio.md](../../../ArquitecturaBaseMutitenant/docs/features/inicio.md) | `src/areas/business/home/api/home.ts` | [AGENTS.md](../../src/areas/business/home/AGENTS.md) |
| `src/areas/business/modules/` | Consulta, pedido y cancelación de módulos para toda la organización. | [Contrato de Módulos](../../../ArquitecturaBaseMutitenant/docs/plans/modulos-y-suscripciones/spec.md) | `src/areas/business/modules/api/modules.ts` | [AGENTS.md](../../src/areas/business/modules/AGENTS.md) |
| `src/areas/business/public-page/` | Feature public-page: api/ llama a la API; pages/ contiene pantallas; components/ sus piezas; tabs/ sus pestañas. | [docs/features/sitio-publico.md](../../../ArquitecturaBaseMutitenant/docs/features/sitio-publico.md) | `src/areas/business/public-page/api/publicPage.ts` | [AGENTS.md](../../src/areas/business/public-page/AGENTS.md) |
| `src/areas/business/roles/` | Feature roles: api/ llama a la API; pages/ contiene pantallas; components/ sus piezas; tabs/ sus pestañas. | [docs/features/roles.md](../../../ArquitecturaBaseMutitenant/docs/features/roles.md) | `src/areas/business/roles/api/roles.ts` | [AGENTS.md](../../src/areas/business/roles/AGENTS.md) |
| `src/areas/business/settings/` | Feature settings: api/ llama a la API; pages/ contiene pantallas; components/ sus piezas; tabs/ sus pestañas. | [docs/rules/formatos.md](../rules/formatos.md) | `src/areas/business/settings/api/settings.ts` | [AGENTS.md](../../src/areas/business/settings/AGENTS.md) |
| `src/areas/business/users/` | Feature users: api/ llama a la API; pages/ contiene pantallas; components/ sus piezas; tabs/ sus pestañas. | [docs/features/organizaciones.md](../../../ArquitecturaBaseMutitenant/docs/features/organizaciones.md) | `src/areas/business/users/api/users.ts` | [AGENTS.md](../../src/areas/business/users/AGENTS.md) |
| `src/areas/personal/` | Features del acceso personal. | [docs/rules/personal.md](../rules/personal.md) | `src/areas/personal/account/api/account.test.ts` | [AGENTS.md](../../src/areas/personal/AGENTS.md) |
| `src/areas/personal/account/` | Feature account: api/ llama a la API; pages/ contiene pantallas; components/ sus piezas; tabs/ sus pestañas. | [docs/features/identidad.md](../../../ArquitecturaBaseMutitenant/docs/features/identidad.md) | `src/areas/personal/account/api/account.ts` | [AGENTS.md](../../src/areas/personal/account/AGENTS.md) |
| `src/areas/personal/home/` | Feature home: api/ llama a la API; pages/ contiene pantallas; components/ sus piezas; tabs/ sus pestañas. | [docs/features/inicio.md](../../../ArquitecturaBaseMutitenant/docs/features/inicio.md) | `src/areas/personal/home/pages/PersonalHomePage.tsx` | [AGENTS.md](../../src/areas/personal/home/AGENTS.md) |
| `src/areas/platform/` | Features del acceso de Plataforma. | [docs/features/plataforma.md](../../../ArquitecturaBaseMutitenant/docs/features/plataforma.md) | `src/areas/platform/accounts/api/accounts.ts` | [AGENTS.md](../../src/areas/platform/AGENTS.md) |
| `src/areas/platform/accounts/` | Feature accounts: api/ llama a la API; pages/ contiene pantallas; components/ sus piezas; tabs/ sus pestañas. | [docs/features/plataforma.md](../../../ArquitecturaBaseMutitenant/docs/features/plataforma.md) | `src/areas/platform/accounts/api/accounts.ts` | [AGENTS.md](../../src/areas/platform/accounts/AGENTS.md) |
| `src/areas/platform/audit/` | Feature audit: api/ llama a la API; pages/ contiene pantallas; components/ sus piezas; tabs/ sus pestañas. | [docs/rules/formatos.md](../rules/formatos.md) | `src/areas/platform/audit/api/securityEvents.ts` | [AGENTS.md](../../src/areas/platform/audit/AGENTS.md) |
| `src/areas/platform/home/` | Feature home: api/ llama a la API; pages/ contiene pantallas; components/ sus piezas; tabs/ sus pestañas. | [docs/features/inicio.md](../../../ArquitecturaBaseMutitenant/docs/features/inicio.md) | `src/areas/platform/home/api/pending.ts` | [AGENTS.md](../../src/areas/platform/home/AGENTS.md) |
| `src/areas/platform/jobs/` | Trabajos de Plataforma. Las pantallas consultan los horarios, el historial y las funciones con demoras. | [docs/rules/formatos.md](../rules/formatos.md) | `src/areas/platform/jobs/pages/JobsPage.tsx` | [AGENTS.md](../../src/areas/platform/jobs/AGENTS.md) |
| `src/areas/platform/legal/` | Feature legal: api/ llama a la API; pages/ contiene pantallas; components/ sus piezas; tabs/ sus pestañas. | [docs/rules/formatos.md](../rules/formatos.md) | `src/areas/platform/legal/api/legalDocuments.ts` | [AGENTS.md](../../src/areas/platform/legal/AGENTS.md) |
| `src/areas/platform/modules/` | Catálogo de módulos y resolución de pedidos de las organizaciones. | [Contrato de Módulos](../../../ArquitecturaBaseMutitenant/docs/plans/modulos-y-suscripciones/spec.md) | `src/areas/platform/modules/api/modules.ts` | [AGENTS.md](../../src/areas/platform/modules/AGENTS.md) |
| `src/areas/platform/recoveries/` | Feature recoveries: api/ llama a la API; pages/ contiene pantallas; components/ sus piezas; tabs/ sus pestañas. | [docs/features/plataforma.md](../../../ArquitecturaBaseMutitenant/docs/features/plataforma.md) | `src/areas/platform/recoveries/api/recoveries.ts` | [AGENTS.md](../../src/areas/platform/recoveries/AGENTS.md) |
| `src/areas/platform/settings/` | Feature settings: api/ llama a la API; pages/ contiene pantallas; components/ sus piezas; lib/ los perfiles de los límites de uso. | [docs/rules/formatos.md](../rules/formatos.md) | `src/areas/platform/settings/api/platformSettings.ts` | [AGENTS.md](../../src/areas/platform/settings/AGENTS.md) |
| `src/areas/platform/tenants/` | Feature tenants: api/ llama a la API; pages/ contiene pantallas; components/ sus piezas; tabs/ sus pestañas. | [docs/features/plataforma.md](../../../ArquitecturaBaseMutitenant/docs/features/plataforma.md) | `src/areas/platform/tenants/api/tenants.ts` | [AGENTS.md](../../src/areas/platform/tenants/AGENTS.md) |
| `src/areas/public/` | Features del acceso público. | [docs/rules/estructura-y-features.md](../rules/estructura-y-features.md) | `src/areas/public/auth/api/businessSignup.ts` | [AGENTS.md](../../src/areas/public/AGENTS.md) |
| `src/areas/public/auth/` | Feature auth: api/ llama a la API; pages/ contiene pantallas; components/ sus piezas; tabs/ sus pestañas. | [docs/features/identidad.md](../../../ArquitecturaBaseMutitenant/docs/features/identidad.md) | `src/areas/public/auth/api/businessSignup.ts` | [AGENTS.md](../../src/areas/public/auth/AGENTS.md) |
| `src/areas/public/errors/` | Pantallas de error: sin permiso, página inexistente, organización no disponible y otro acceso. | [docs/rules/formatos.md](../rules/formatos.md) | `src/areas/public/errors/pages/ErrorPageFrame.tsx` | [AGENTS.md](../../src/areas/public/errors/AGENTS.md) |
| `src/areas/public/legal/` | Feature legal: api/ llama a la API; pages/ contiene pantallas; components/ sus piezas; tabs/ sus pestañas. | [docs/rules/formatos.md](../rules/formatos.md) | `src/areas/public/legal/api/acceptance.ts` | [AGENTS.md](../../src/areas/public/legal/AGENTS.md) |
| `src/areas/public/site/` | Feature site: api/ llama a la API; pages/ contiene pantallas; components/ sus piezas; tabs/ sus pestañas. | [docs/features/sitio-publico.md](../../../ArquitecturaBaseMutitenant/docs/features/sitio-publico.md) | `src/areas/public/site/api/directory.ts` | [AGENTS.md](../../src/areas/public/site/AGENTS.md) |
| `src/areas/storefront/` | Features del acceso al sitio de una organización. | [docs/rules/estructura-y-features.md](../rules/estructura-y-features.md) | `src/areas/storefront/site/pages/PublicPage.tsx` | [AGENTS.md](../../src/areas/storefront/AGENTS.md) |
| `src/areas/storefront/site/` | Feature site: api/ llama a la API; pages/ contiene pantallas; components/ sus piezas; tabs/ sus pestañas. | [docs/features/sitio-publico.md](../../../ArquitecturaBaseMutitenant/docs/features/sitio-publico.md) | `src/areas/storefront/site/pages/PublicPage.tsx` | [AGENTS.md](../../src/areas/storefront/site/AGENTS.md) |
| `src/auth/` | Sesión de quien entró: ingreso con OIDC, usuario, permisos y puerta de cada acceso. | [docs/rules/accesos-y-permisos.md](../rules/accesos-y-permisos.md) | `src/auth/AccessRoute.tsx` | [AGENTS.md](../../src/auth/AGENTS.md) |
| `src/layouts/` | Marcos de cada acceso y manifiestos de rutas, menú y Más. | [docs/rules/accesos-y-permisos.md](../rules/accesos-y-permisos.md) | `src/layouts/navigation/business.ts` | [AGENTS.md](../../src/layouts/AGENTS.md) |
| `src/layouts/notifications/` | La campana de los tres accesos y «Avisos» del teléfono: los avisos del back y la versión nueva, que arma el front. | [docs/features/identidad.md](../../../ArquitecturaBaseMutitenant/docs/features/identidad.md#la-campana) | `src/layouts/notifications/useNotifications.ts` | [AGENTS.md](../../src/layouts/notifications/AGENTS.md) |
| `src/locales/` | Textos de la app en español e inglés, un archivo por tema. | [docs/rules/textos-y-traducciones.md](../rules/textos-y-traducciones.md) | `src/locales/es/roles.json` | [AGENTS.md](../../src/locales/AGENTS.md) |
| `src/modules/assistant/` | Módulo Asistente: conversación, tarjetas, configuración y uso. | [docs/features/asistente.md](../../../ArquitecturaBaseMutitenant/docs/features/asistente.md) | `src/modules/assistant/registration.ts` | [AGENTS.md](../../src/modules/assistant/AGENTS.md) |
| `src/modules/assistant/panel/` | Panel contextual del Asistente en el marco privado, con referencia a la pantalla y sugerencias. | [docs/features/asistente.md](../../../ArquitecturaBaseMutitenant/docs/features/asistente.md) | `src/modules/assistant/panel/AssistantPanel.tsx` | [AGENTS.md](../../src/modules/assistant/panel/AGENTS.md) |
| `src/modules/assistant/usage/` | Pantallas y componentes de uso del asistente. | [docs/features/asistente.md](../../../ArquitecturaBaseMutitenant/docs/features/asistente.md) | `src/modules/assistant/usage/AssistantUsagePage.tsx` | [AGENTS.md](../../src/modules/assistant/usage/AGENTS.md) |
| `src/modules/forms/` | Registro, pantallas y textos de Formularios, Catálogos y respuestas. | [Formularios](../rules/formularios.md) | `src/modules/forms/registration.ts` | [AGENTS.md](../../src/modules/forms/AGENTS.md) |
| `src/modules/forms/components/entry/` | Carga web de respuestas, con el mismo borrador en página y panel (E20). | [Formularios](../rules/formularios.md) | `src/modules/forms/components/entry/EntryField.tsx` | [AGENTS.md](../../src/modules/forms/components/entry/AGENTS.md) |
| `src/modules/forms/components/logic/` | Editores de condiciones, fórmulas y bloques de ítems de Formularios (E19). | [Formularios](../rules/formularios.md), [Pantallas y UI](../rules/pantallas-y-ui.md) | `src/modules/forms/components/logic/ConditionsEditor.tsx` | [AGENTS.md](../../src/modules/forms/components/logic/AGENTS.md) |
| `src/modules/forms/components/pdf/` | Vista previa y descarga de PDF de Formularios (E21). | [Formularios](../rules/formularios.md) | `src/modules/forms/components/pdf/PdfPage.tsx` | [AGENTS.md](../../src/modules/forms/components/pdf/AGENTS.md) |
| `src/modules/forms/components/rules/` | Editor de reglas, acciones, condiciones e historial (E21). | [Formularios](../rules/formularios.md) | `src/modules/forms/components/rules/RulesSection.tsx` | [AGENTS.md](../../src/modules/forms/components/rules/AGENTS.md) |
| `src/modules/forms/components/templates/` | Catálogos, reglas de ejemplo, comprobante y publicación de plantillas (E22). | [Formularios](../rules/formularios.md), [Pantallas y UI](../rules/pantallas-y-ui.md) | `src/modules/forms/components/templates/TemplatePublication.tsx` | [AGENTS.md](../../src/modules/forms/components/templates/AGENTS.md) |
| `src/modules/helpdesk/` | Pedidos de Soporte, bandeja y configuración de Plataforma. | [Soporte](../../../ArquitecturaBaseMutitenant/docs/plans/soporte/spec.md) | `src/modules/helpdesk/registration.ts` | [AGENTS.md](../../src/modules/helpdesk/AGENTS.md) |
| `src/modules/integrations/` | Credenciales MCP, comentarios y avisos de vencimiento de la organización, y pestaña de administración en Plataforma. | [Integraciones MCP](../../../ArquitecturaBaseMutitenant/docs/features/mcp.md) | `src/modules/integrations/registration.ts` | [AGENTS.md](../../src/modules/integrations/AGENTS.md) |
| `src/modules/whatsapp/` | Atención por WhatsApp (E11): números, chats, contactos, difusiones, bot, equipos, plantillas y Mensajes; cada área en su carpeta. | [docs/features/whatsapp.md](../../../ArquitecturaBaseMutitenant/docs/features/whatsapp.md) | `src/modules/whatsapp/registration.ts` | [AGENTS.md](../../src/modules/whatsapp/AGENTS.md) |
| `src/shared/` | Componentes, hooks y servicios comunes a todas las áreas. | [docs/rules/estructura-y-features.md](../rules/estructura-y-features.md) | `src/shared/account/AddLoginMethodDialog.tsx` | [AGENTS.md](../../src/shared/AGENTS.md) |
| `src/shared/account/` | Diálogos para agregar o cambiar un método de ingreso y cerrar sesiones, comunes a Mi cuenta en los tres accesos. | [docs/rules/formularios.md](../rules/formularios.md) | `src/shared/account/AddLoginMethodDialog.tsx` | [AGENTS.md](../../src/shared/account/AGENTS.md) |
| `src/shared/api/` | Cliente HTTP, contratos generados y alias tipados. | [docs/rules/datos-y-api.md](../rules/datos-y-api.md) | `src/shared/api/ApiError.ts` | [AGENTS.md](../../src/shared/api/AGENTS.md) |
| `src/shared/assistant-actions/` | Registro de adaptadores y `useAssistantProposal` de las acciones del asistente (ADR 0068). | [docs/rules/datos-y-api.md](../rules/datos-y-api.md) | `src/shared/assistant-actions/useAssistantProposal.ts` | [AGENTS.md](../../src/shared/assistant-actions/AGENTS.md) |
| `src/shared/assistant-context/` | Resolución de pantalla, registro, filtros activos y borrador para el ícono del Asistente. | [docs/rules/estructura-y-features.md](../rules/estructura-y-features.md) | `src/shared/assistant-context/matchScreen.ts` | [AGENTS.md](../../src/shared/assistant-context/AGENTS.md) |
| `src/shared/brand/` | Letras, paleta y aplicación de la marca de cada organización. | [docs/rules/pantallas-y-ui.md](../rules/pantallas-y-ui.md) | `src/shared/brand/fonts.ts` | [AGENTS.md](../../src/shared/brand/AGENTS.md) |
| `src/shared/format/` | Formateadores de datos visibles. | [docs/rules/formatos.md](../rules/formatos.md) | `src/shared/format/cultureName.ts` | [AGENTS.md](../../src/shared/format/AGENTS.md) |
| `src/shared/hooks/` | Hooks comunes: listados paginados, filtros en la dirección, esperas y descargas. | [docs/rules/paginado-y-listados.md](../rules/paginado-y-listados.md) | `src/shared/hooks/usePagedQuery.ts` | [AGENTS.md](../../src/shared/hooks/AGENTS.md) |
| `src/shared/modules/` | Manifiestos, registro y disponibilidad de módulos opcionales. | [docs/rules/estructura-y-features.md](../rules/estructura-y-features.md) | `src/shared/modules/ModuleRegistry.tsx` | [AGENTS.md](../../src/shared/modules/AGENTS.md) |
| `src/shared/phone/` | El país, la bandera y el formato de un teléfono mientras se escribe. | [docs/rules/telefonos.md](../rules/telefonos.md) | `src/shared/phone/CountryFlag.tsx` | [AGENTS.md](../../src/shared/phone/AGENTS.md) |
| `src/shared/platform/` | Piezas de Plataforma para varios accesos del operador. Incluyen los diálogos de identidad y las lecturas de Trabajos que comparte Inicio. | [docs/rules/formularios.md](../rules/formularios.md) | `src/shared/platform/ReasonDialog.tsx` | [AGENTS.md](../../src/shared/platform/AGENTS.md) |
| `src/shared/referenceData/` | Consulta y caché de datos de referencia. | [docs/rules/datos-y-api.md](../rules/datos-y-api.md) | `src/shared/referenceData/useReferenceData.ts` | [AGENTS.md](../../src/shared/referenceData/AGENTS.md) |
| `src/shared/time/` | Zona horaria del navegador y utilidades de tiempo. | [docs/rules/formatos.md](../rules/formatos.md) | `src/shared/time/browserTimeZone.ts` | [AGENTS.md](../../src/shared/time/AGENTS.md) |
| `src/shared/ui/` | Componentes de interfaz comunes. | [docs/rules/pantallas-y-ui.md](../rules/pantallas-y-ui.md) | `src/shared/ui/DataTable.tsx` | [AGENTS.md](../../src/shared/ui/AGENTS.md) |
| `src/shared/ui/fields/` | Controles para cargar datos. | [docs/rules/formularios.md](../rules/formularios.md) | `src/shared/ui/fields/MoneyField.tsx` | [AGENTS.md](../../src/shared/ui/fields/AGENTS.md) |
| `src/shared/ui/format/` | Componentes para mostrar datos con formato. | [docs/rules/formatos.md](../rules/formatos.md) | `src/shared/ui/format/MoneyText.tsx` | [AGENTS.md](../../src/shared/ui/format/AGENTS.md) |
| `src/tenancy/` | Accesos, perfiles y organización activa; sitio público según el dominio. | [docs/rules/accesos-y-permisos.md](../rules/accesos-y-permisos.md) | `src/tenancy/AccessMenu.tsx` | [AGENTS.md](../../src/tenancy/AGENTS.md) |
| `src/test/` | Setup de pruebas, servidor MSW y guardas del arnés. | [docs/rules/tests.md](../rules/tests.md) | `src/test/mocks/currentUsers.ts` | [AGENTS.md](../../src/test/AGENTS.md) |
| `src/shared/ui/app/` | Estructura visual de la app, navegación y avisos. | [docs/rules/pantallas-y-ui.md](../rules/pantallas-y-ui.md) | `src/shared/ui/app/app.test.tsx` | [AGENTS.md](../../src/shared/ui/app/AGENTS.md) |
