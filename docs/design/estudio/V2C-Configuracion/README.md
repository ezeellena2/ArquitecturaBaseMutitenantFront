# V2C · Configuración, página y auditorías

**Presentación de listas · Decisión 327.** [Actividad y vencimientos](../Actividad-Compacta/README.md) para V2C-Auditoria, V2C-Seguridad. Usar la pareja compacta para identificación, acciones y consulta. Conservar aquí el resto de estados, permisos, edición y regreso.

**Aprobada el 16/12/2026** para Genérico, Nexobyte, Tower Travel y Del Sud. Las 16 parejas de 1440 × 900 y 390 × 844 incluyen 76 situaciones adicionales de configuración, correo, publicación y auditoría. Se conservan los antecedentes y las decisiones de alcance de la aplicación.

Desde el front ejecutá `node scripts/estudio-diseno/servidor.mjs 4202` si no está disponible. En Recorridos elegí V2C de [escritorio](../../recorridos/v2c-escritorio.json) o [celular](../../recorridos/v2c-telefono.json). Primero se recorren las 16 tareas. Las otras 76 paradas son casos independientes. Para comparar usá el antecedente de cada fila y anteponé `M-` para teléfono. En 08 existe además `Pagina-Org-Despublicar` para escritorio. En 15 y 16 usá `M-Auditoria-Plat-Detalle` como referencia de teléfono.

| Vista | Pareja | Antecedente | Acción y resultado |
| --- | --- | --- | --- |
| 01 · Configuración | [Escritorio](http://127.0.0.1:4202/?tablero=V2C-Configuracion&marca=generico) · [Celular](http://127.0.0.1:4202/?tablero=M-V2C-Configuracion&marca=generico) | Configuracion | Revisá el nombre, la región, la zona y la moneda. Un dominio de correo no cambia la dirección de la página. |
| 02 · Agregar dominio | [Escritorio](http://127.0.0.1:4202/?tablero=V2C-AgregarDominio&marca=generico) · [Celular](http://127.0.0.1:4202/?tablero=M-V2C-AgregarDominio&marca=generico) | Configuracion-Dominio | Escribí el dominio sin arroba. Agregarlo inicia la verificación y todavía no administra correos. |
| 03 · Verificar dominio | [Escritorio](http://127.0.0.1:4202/?tablero=V2C-VerificarDominio&marca=generico) · [Celular](http://127.0.0.1:4202/?tablero=M-V2C-VerificarDominio&marca=generico) | Configuracion-Verificar | Compará el TXT de ejemplo y comprobá qué métodos de ingreso pasan a estar administrados. |
| 04 · Quitar dominio | [Escritorio](http://127.0.0.1:4202/?tablero=V2C-QuitarDominio&marca=generico) · [Celular](http://127.0.0.1:4202/?tablero=M-V2C-QuitarDominio&marca=generico) | Configuracion-Quitar | Revisá el dominio exacto y los 10 correos que siguen administrados. Solo se detienen las asociaciones nuevas. |
| 05 · Página en borrador | [Escritorio](http://127.0.0.1:4202/?tablero=V2C-Pagina&marca=generico) · [Celular](http://127.0.0.1:4202/?tablero=M-V2C-Pagina&marca=generico) | Pagina-Org | Distinguí los datos guardados de las ediciones locales. La publicación se decide aparte. |
| 06 · Vista previa | [Escritorio](http://127.0.0.1:4202/?tablero=V2C-VistaPrevia&marca=generico) · [Celular](http://127.0.0.1:4202/?tablero=M-V2C-VistaPrevia&marca=generico) | Pagina-Org | Revisá la identidad de Grupo Delta y sus datos de contacto. El visitante no ve controles privados. |
| 07 · Página publicada | [Escritorio](http://127.0.0.1:4202/?tablero=V2C-Publicada&marca=generico) · [Celular](http://127.0.0.1:4202/?tablero=M-V2C-Publicada&marca=generico) | Pagina-Org | La dirección visible corresponde a la versión guardada. Ver página abre una muestra local. |
| 08 · Despublicar página | [Escritorio](http://127.0.0.1:4202/?tablero=V2C-Despublicar&marca=generico) · [Celular](http://127.0.0.1:4202/?tablero=M-V2C-Despublicar&marca=generico) | Pagina-Org | Confirmá qué dirección deja de verse. El contenido sigue disponible para editarlo. |
| 09 · Auditoría de Organización | [Escritorio](http://127.0.0.1:4202/?tablero=V2C-Auditoria&marca=generico) · [Celular](http://127.0.0.1:4202/?tablero=M-V2C-Auditoria&marca=generico) | Auditoria-Org | Leé los movimientos en la zona de Grupo Delta y abrí un cambio. La lista avanza sin calcular el total. |
| 10 · Filtrar movimientos | [Escritorio](http://127.0.0.1:4202/?tablero=V2C-Filtros&marca=generico) · [Celular](http://127.0.0.1:4202/?tablero=M-V2C-Filtros&marca=generico) | Auditoria-Org | Combiná período, tema y autor. La búsqueda se conserva al volver de un detalle. |
| 11 · Detalle de un cambio | [Escritorio](http://127.0.0.1:4202/?tablero=V2C-Cambio&marca=generico) · [Celular](http://127.0.0.1:4202/?tablero=M-V2C-Cambio&marca=generico) | Auditoria-Org | Compará los valores anterior y nuevo. Una modificación de roles deja una sola entrada por ámbito. |
| 12 · Acción de Plataforma | [Escritorio](http://127.0.0.1:4202/?tablero=V2C-Accion&marca=generico) · [Celular](http://127.0.0.1:4202/?tablero=M-V2C-Accion&marca=generico) | Auditoria-Org | La organización ve quién actuó como Plataforma y el cambio de estado. Identidad interna, motivo e IP quedan reservados. |
| 13 · Auditoría de Plataforma | [Escritorio](http://127.0.0.1:4202/?tablero=V2C-Seguridad&marca=generico) · [Celular](http://127.0.0.1:4202/?tablero=M-V2C-Seguridad&marca=generico) | Auditoria-Plat | Revisá eventos e ingresos como operador con permiso individual. El día se calcula en tu zona. |
| 14 · Filtrar eventos | [Escritorio](http://127.0.0.1:4202/?tablero=V2C-FiltrosSeguridad&marca=generico) · [Celular](http://127.0.0.1:4202/?tablero=M-V2C-FiltrosSeguridad&marca=generico) | Auditoria-Plat | Buscá organizaciones con actividad sin entrar en sus datos privados. Combiná tipo y período. |
| 15 · Detalle de seguridad | [Escritorio](http://127.0.0.1:4202/?tablero=V2C-Evento&marca=generico) · [Celular](http://127.0.0.1:4202/?tablero=M-V2C-Evento&marca=generico) | Auditoria-Plat | Compará la misma aprobación del paso 12. Este acceso permite conocer el operador, el motivo y la IP parcial. |
| 16 · Detalle de ingreso | [Escritorio](http://127.0.0.1:4202/?tablero=V2C-Ingreso&marca=generico) · [Celular](http://127.0.0.1:4202/?tablero=M-V2C-Ingreso&marca=generico) | Auditoria-Plat | Revisá el método y el resultado sin exponer IP, credenciales ni códigos. |

## Integración con el front

| Vistas | Componente y permisos | Decisión de diseño |
| --- | --- | --- |
| 01–04 | SettingsPage y AddDomainDialog · `settings.read` y `settings.manage` | Edición y verificación separadas. Conservar lo escrito ante un conflicto. Al retirar el dominio se mantienen las asociaciones existentes. |
| 05–08 | PublicPagePage · `publicpage.manage` | Diferenciar dirección guardada y en edición, vista de visitante y panel, despublicación propia y bloqueo administrativo. |
| 09–12 | AuditPage · `audit.read` | Fecha de la organización. Filtros y retorno por cursor. El cambio de estado atribuido a Plataforma no revela operador, motivo ni IP. |
| 13–16 | SecurityAuditPage · `platform.audit.read` | Fecha del operador. El mismo acto de 12 se ve en 15 con sus datos internos autorizados e IP parcial. El ingreso de 16 no expone IP. |

Reutilizá [V1E](../V1E-Sistema/guia.md) 03–08 y 10–12 y [V2B](../V2B-Empresas/README.md) para el alcance de las acciones de Plataforma. Los ejemplos de TXT, imágenes, publicación, resultados y errores son locales. Para implementar, contrastá con las fichas de Organizaciones y Legales y auditoría del back y con los componentes de la versión en uso. Quedan pendientes las pruebas de aplicación, permisos efectivos, DNS, traducción, zonas horarias, tecnologías de asistencia y concurrencia.
