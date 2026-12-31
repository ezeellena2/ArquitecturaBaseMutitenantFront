# ArquitecturaBaseMutitenantFront

La aplicación React de la plantilla multitenant. Necesita el [back](https://github.com/ezeellena2/ArquitecturaBaseMutitenant) clonado al lado, con su nombre exacto: de ahí salen el contrato y parte de las pruebas.

| Quiero… | Abrí |
|---|---|
| levantarla | la levanta Aspire desde el back: [Levantar en local](https://github.com/ezeellena2/ArquitecturaBaseMutitenant/blob/main/docs/despliegue/levantar-en-local.md) |
| entender cómo está armada y agregar una pantalla | [Arquitectura del front](docs/architecture/frontend.md) |
| saber qué regla se aplica | [Reglas](docs/rules/README.md) |
| ver los diseños | [Estudio de diseño](scripts/estudio-diseno/README.md) |
| usar la aplicación | [El manual](https://arquitectura-base-multitenant.mintlify.site) |

## Preparar Git

Usá la [descarga guiada de ambos repositorios](https://github.com/ezeellena2/ArquitecturaBaseMutitenant/blob/main/docs/despliegue/levantar-en-local.md#requisitos). En un clon existente, `npm ci` o `npm install` con scripts habilitados prepara los controles de este front. Para verificarlos sin instalar paquetes, ejecutá `node scripts/hooks/activar.mjs`. El control del manual en el commit requiere el back al lado. Los hooks propios se conservan y se avisa en la terminal.

## Probar

```powershell
npm ci
npx vitest run <carpeta o archivo>
npx tsc -b
npm run lint
node scripts/tocado.mjs
```

El último prueba solo lo que cambiaste. Los agentes de IA empiezan por [`AGENTS.md`](AGENTS.md).
