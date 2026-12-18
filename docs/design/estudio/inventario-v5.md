# V5 · Inventario definitivo de acceso, cuenta y sitio público

**18/12/2026 · Diseño.** V4F aprobada en Genérico, Nexobyte, Tower Travel y Del Sud para escritorio y celular. Se mantienen las [405 tareas](revision-transversal.md) hasta V4E, las 77 revisiones de superficies, los 14 recorridos adicionales y los controles de [V1E](V1E-Sistema/pruebas.md#consolidación-v4f). V5 tiene inventario cerrado. [V5A aprobada](V5A-Ingreso/README.md) el 18/12/2026 en ambas vistas y cuatro marcas. [V5B aprobada](V5B-Accesos/README.md) en la misma fecha, tamaños y marcas. [V5C aprobada](V5C-Personal/README.md) el 18/12/2026 en ambas vistas y las cuatro marcas. [V5D aprobada](V5D-Publico/README.md) el 18/12/2026 en las dos vistas y cuatro marcas. Las 37 tareas de V5 llevan el acumulado a 442. La [revisión de V5E](revision-v5.md) cierra las nueve correcciones aprobadas el 18/12/2026. V5 cerrada en diseño.

## Cómo contar

Los [44 originales](modernizacion.md) se reparten una sola vez. Hay 20 pares literales y uno funcional entre Landing y Landing-Movil. Ambos ofrecen portada, registro e ingreso con o sin empresas. Los dos originales móviles restantes se revisan con su anfitrión en escritorio. No requieren una página de escritorio independiente. En A se separan pasos que antes compartían selector. Cada fila de B a D es una unidad de revisión y conserva todos los estados del original.

| Tanda | Escritorio de origen | Celular de origen | Unidades de revisión | Salida |
| --- | ---: | ---: | ---: | --- |
| A · Ingreso, registro, recuperación | 5 | 5 | 19 | 19 parejas aprobadas, 172 situaciones por tamaño |
| B · Invitación, consentimiento y enlaces | 5 | 5 | 5 | 5 parejas aprobadas, 60 situaciones por tamaño |
| C · Perfil y cuenta | 7 | 9 | 9 | 9 tareas aprobadas, 168 situaciones por tamaño. Dos usan el menú y la campana del inicio en escritorio |
| D · Público | 4 | 4 | 4 | 4 parejas aprobadas, 64 situaciones por tamaño |
| E · Revisión transversal | 0 | 0 | 0 | 24 circuitos, 232 pasos por dispositivo sobre A–D |
| **Total** | **21** | **23** | **37** | **35 parejas y 2 cotejos** |

## V5A

| ID | Tarea y contexto | Escritorio | Celular | Tratamiento | Control de aceptación |
| --- | --- | --- | --- | --- | --- |
| A01–A08 | Ingreso y operador · Anónimo o desafío de Plataforma | [Ingreso](../lienzo/Ingreso.dc.html) | [M-Ingreso](../lienzo/M-Ingreso.dc.html) | Rediseñar | El operador usa la puerta común. Separar autenticador, respaldo, bloqueo, baja de membresía y borrado. |
| A09 | Transición y salida · Acceso en transición | [Sesion](../lienzo/Sesion.dc.html) | [M-Sesion](../lienzo/M-Sesion.dc.html) | Ajustar | Inicio, error, cambio en ambos sentidos, cierre y cierre por borrado sin dejar información anterior. |
| A10–A11 | Alta de persona · Visitante | [Registro](../lienzo/Registro.dc.html) | [M-Registro](../lienzo/M-Registro.dc.html) | Rediseñar | Términos, contacto ocupado, alta cerrada y verificación personal. |
| A12–A15 | Alta de organización · Solicitante de empresa | [Registro-Empresa](../lienzo/Registro-Empresa.dc.html) | [M-Registro-Empresa](../lienzo/M-Registro-Empresa.dc.html) | Rediseñar | Alta separada. Comprobar dirección, empresa, cupo, aprobación pendiente e ingreso como Dueño. |
| A16–A19 | Recuperación · Titular sin sesión | [Recuperar](../lienzo/Recuperar.dc.html) | [M-Recuperar](../lienzo/M-Recuperar.dc.html) | Rediseñar | Anterior, nuevo, verificación del nuevo y pedido recibido. Sin cambio automático. |

### Recorrido aprobado de V5A

[V5A-A01 a V5A-A19 y sus equivalentes M-](V5A-Ingreso/README.md) cuentan con dos recorridos en el Estudio, [escritorio](../recorridos/v5a-escritorio.json) y [celular](../recorridos/v5a-telefono.json). Una situación agrupa una instantánea demostrativa, no una ruta adicional. Hay 56 opciones históricas principales en Ingreso, Sesion, Registro, Registro-Empresa y Recuperar. Los selectores de puerta, cuenta y canal aportan contexto. Las 172 escenas no representan el producto cartesiano de los selectores.

| Paso | Entrada | Escenas | Objetivo y salida |
| --- | --- | ---: | --- |
| A01 · Ingreso personal | /login | 14 | Entrar con el método vinculado. Cambiá de acceso antes de pedir el código. |
| A02 · Ingreso de empresa | /login/empresa | 10 | Usá el contacto de la invitación. Una misma cuenta puede tener dos accesos separados. |
| A03 · Confirmar el ingreso | /login · /login/empresa | 13 | Comprobá el canal, el acceso y la espera. Un código vencido o usado exige uno nuevo. |
| A04 · Volver de Google | /auth/callback | 5 | La vuelta del proveedor conserva el acceso de origen. Un correo sin vínculo no crea una cuenta por sí solo. |
| A05 · Acceso restringido | /login · /login/empresa | 10 | Revisá las salidas de cada situación. Entrar como persona nunca reactiva la pertenencia a una organización. |
| A06 · Segundo factor | /login | 8 | Solo el operador identificado llega a este paso. Puede alternar entre autenticador y respaldo de un solo uso. |
| A07 · Vincular autenticador | /login | 5 | Primer ingreso del operador. Revisá la alternativa manual en un único celular y la validación antes de activar. |
| A08 · Guardar códigos | /login | 6 | La confirmación explícita habilita continuar. En esta muestra los códigos están ocultos y no se descargan ni copian. |
| A09 · Transiciones de sesión | Transición de acceso | 6 | Durante el cambio no quedan datos del acceso anterior. La salida por borrado es distinta del cierre voluntario. |
| A10 · Crear cuenta personal | /registro | 12 | Aceptá los documentos vigentes antes de usar Google o solicitar un código. Si el contacto ya existe, volvé a ingresar. |
| A11 · Verificar la cuenta | /registro | 11 | Confirmar el canal crea el acceso personal. No se pide la primera empresa ni se conceden permisos de gestión. |
| A12 · Registrar empresa | /registro/empresa | 10 | Separá registro de empresa de ingreso por invitación. Confirmá los términos también con Google. |
| A13 · Verificar el contacto | /registro/empresa | 11 | Probar el contacto permite continuar con la organización. Todavía no se creó una empresa. |
| A14 · Organización y empresa | /registro/empresa | 11 | Diferenciá nombre, dirección pública y primera empresa. Revisá el CUIT cuando el tipo esté disponible y el error de carrera al crear. |
| A15 · Resultado del alta | /registro/empresa | 6 | La aprobación manual no habilita el espacio. Comprobá el resultado sin correo y el límite del titular. |
| A16 · Contacto anterior | /recuperar | 9 | Identificá el método anterior. Este paso no manda un código al contacto perdido. |
| A17 · Contacto nuevo | /recuperar | 11 | Elegí un destino nuevo bajo tu control. Se puede cambiar de canal. Revisá repetido y ocupado por separado. |
| A18 · Verificar el nuevo contacto | /recuperar | 12 | El código va solo al método nuevo. Si falla el envío del pedido después de verificar, se reintenta con esa prueba vigente. |
| A19 · Pedido recibido | /recuperar | 2 | La recepción deja el caso en revisión por un operador. Todavía no cambió el método ni se inició sesión. |

## V5B

| ID | Tarea y contexto | Escritorio | Celular | Tratamiento | Control de aceptación |
| --- | --- | --- | --- | --- | --- |
| B01 | Aceptar invitación · Invitado | [Invitacion](../lienzo/Invitacion.dc.html) | [M-Invitacion](../lienzo/M-Invitacion.dc.html) | Rediseñar | /invitacion. Mostrar organización, empresa, destino y alcance. Probar cuenta equivocada, vencida, revocada, usada y retorno válido. |
| B02 | Actualizar consentimiento · Acceso identificado | [Aceptar-Terminos](../lienzo/Aceptar-Terminos.dc.html) | [M-Aceptar-Terminos](../lienzo/M-Aceptar-Terminos.dc.html) | Ajustar | /aceptar-terminos. Distinguir cambio de uno o ambos textos, leer versión, aceptar y volver o salir. |
| B03 | Abrir enlace de empresa · Persona | [Otro-Acceso](../lienzo/Otro-Acceso.dc.html) | [M-Otro-Acceso](../lienzo/M-Otro-Acceso.dc.html) | Ajustar | Probar una y varias organizaciones. Elegir solo entre las vigentes y revalidar el destino. |
| B04 | Abrir enlace personal · Empresa | [Otro-Acceso-Persona](../lienzo/Otro-Acceso-Persona.dc.html) | [M-Otro-Acceso-Persona](../lienzo/M-Otro-Acceso-Persona.dc.html) | Ajustar | Ofrecer cambio explícito. No trasladar ficha, permisos ni conversación al otro perfil. |
| B05 | Organización indisponible · Miembro | [Perfil-Suspendido](../lienzo/Perfil-Suspendido.dc.html) | [M-Perfil-Suspendido](../lienzo/M-Perfil-Suspendido.dc.html) | Ajustar | Distinguir suspendida, en espera y cerrada. Comparar A05 antes de entrar. Ofrecer solo salidas habilitadas. |

### Recorrido aprobado de V5B

Cinco parejas [V5B-B01 a V5B-B05](V5B-Accesos/README.md) y sus equivalentes M- en el Estudio, con recorridos de [escritorio](../recorridos/v5b-escritorio.json) y [celular](../recorridos/v5b-telefono.json). El orden conserva los 22 casos principales de los antecedentes y agrega variantes del front y controles de borde. Revisar cada paso con Genérico, Nexobyte, Tower Travel y Del Sud. Las transiciones a login, a Mi cuenta o al inicio son límites de la muestra.

| Paso | Pantalla y actor | Situaciones | Criterio visual aprobado |
| --- | --- | ---: | --- |
| B01 | Invitación a una organización · Persona invitada | 20 | Revisá a quién invitaron, quién lo hizo y qué alcance ofrece. Compará el enlace por correo con el código de WhatsApp y la sesión de otra persona. |
| B02 | Actualización de términos · Cuenta identificada | 10 | Abrí los documentos y revisá las versiones. Leerlos no marca la aceptación. Si cambian durante la confirmación, la selección se limpia. |
| B03 | Enlace de empresa · Persona con membresía | 14 | Revisá el perfil actual y el destino. Una organización indicada por el enlace debe pertenecer a la cuenta y continuar habilitada. |
| B04 | Enlace personal · Miembro de organización | 6 | Confirmá el cambio antes de abrir el enlace personal. No arrastrar historial, permisos ni filtros de la organización. |
| B05 | Organización no disponible · Cuenta con acceso afectado | 10 | Diferenciá suspensión, aprobación pendiente y cierre. Solo se ofrecen otros perfiles habilitados de la cuenta y la salida. |

- **B01 · Invitación.** En InvitationPage revisar invitante, rol ofrecido, empresa, vigencia y cuenta actual. Si no existe cuenta, aceptar desde el enlace de correo incluye el consentimiento indicado y no crea un espacio personal. El ingreso por código resuelve las invitaciones vigentes del método probado. Para el teléfono se va a A02 con el número invitado. El código no acepta documentos legales. Una sesión ajena debe salir antes de continuar o volver a su propio perfil.
- **B02 · Consentimiento.** En AcceptTermsPage mostrar solo las versiones pendientes. La variante aprobada conserva la foto de A01 sin lema en el espacio de escritorio que hoy usa fondo liso. En celular se omite la portada. Leer no marca el acuerdo. Si cambió una versión, limpiar la elección y volver a solicitarla. El retorno es interno y no puede apuntar al mismo formulario.
- **B03 y B04 · Enlaces.** AccessRoute delimita el acceso, OtherAccessPage muestra el destino y useSwitchAccess resuelve el cambio. Una organización indicada restringe la lista a la coincidencia elegible. Si no existe, no mostrar nombres ni selector. Con varias conservar la elección, incluso al reabrir y reintentar. No mostrar el recurso antes de validar sesión y permiso. El acceso de Plataforma queda fuera del selector personal. Después de cambiar limpiar el contexto anterior y validar el retorno. Probar también un destino externo, el inicio y un enlace de empresa a otra empresa.
- **B05 · Organización no disponible.** OrganizationUnavailablePage filtra por membresía y organización activas y por posibilidad de selección. Omitir el origen. Mostrar Personal solo cuando la cuenta tiene ese espacio. Si la lista queda vacía, conservar Salir. Verificar vuelta al ingreso ante una transición fallida y el cierre sin datos anteriores de A09.

## V5C

| ID | Tarea y contexto | Escritorio | Celular | Tratamiento | Control de aceptación |
| --- | --- | --- | --- | --- | --- |
| C01 | Inicio · Persona | [Inicio-Personal](../lienzo/Inicio-Personal.dc.html) | [M-Inicio-Personal](../lienzo/M-Inicio-Personal.dc.html) | Ajustar | / en contexto personal. Saludo, accesos, avisos y retorno sin datos de empresa. |
| C02 | Mi cuenta · Titular | [Cuenta](../lienzo/Cuenta.dc.html) | [M-Cuenta](../lienzo/M-Cuenta.dc.html) | Rediseñar | /cuenta. Datos, región, idioma, cambios sin guardar, avisos, exportación, descarga vencida y baja. Distinguir método personal del laboral. |
| C03 | Agregar método · Titular | [Cuenta-Agregar](../lienzo/Cuenta-Agregar.dc.html) | [M-Cuenta-Agregar](../lienzo/M-Cuenta-Agregar.dc.html) | Ajustar | Alta desde la cuenta. Canal habilitado, país admitido, validación y método ya en uso. Volver sin incorporar. |
| C04 | Verificar método · Titular | [Cuenta-Verificar](../lienzo/Cuenta-Verificar.dc.html) | [M-Cuenta-Verificar](../lienzo/M-Cuenta-Verificar.dc.html) | Ajustar | Reenvío, intentos, vencido y regreso al método. Compartir presentación del código con A03 sin reutilizar su comprobación. |
| C05 | Gestionar vínculo · Titular | [Cuenta-Metodo](../lienzo/Cuenta-Metodo.dc.html) | [M-Cuenta-Metodo](../lienzo/M-Cuenta-Metodo.dc.html) | Rediseñar | Cambiar principal, vincular Google y verificar efecto de desvincular, último método, método de trabajo y conflicto entre sesiones. |
| C06 | Pedir borrado · Titular | [Cuenta-Baja](../lienzo/Cuenta-Baja.dc.html) | [M-Cuenta-Baja](../lienzo/M-Cuenta-Baja.dc.html) | Rediseñar | Comprobar único Dueño, exigir motivo y explicar impacto y fecha antes de confirmar. Cierre A09 y cancelación explícita en A05. |
| C07 | Asistente · Persona habilitada | [Asistente-Personal](../lienzo/Asistente-Personal.dc.html) | [M-Asistente-Personal](../lienzo/M-Asistente-Personal.dc.html) | Ajustar | Sesión, mensajes y adjuntos solo personales. Incluir historial, renombre, eliminación y mensajes con empresas. Probar ausencia de módulo, falta de acceso, límite, interrupción y salida al cambiar de perfil. |
| C08 | Más · Persona | Anfitrión C01 | [M-Mas-Personal](../lienzo/M-Mas-Personal.dc.html) | Ajustar | /mas en celular. En escritorio revisar el menú de cuenta de Inicio personal. Cambiar perfil, consultar cuenta y salir sin duplicar navegación. |
| C09 | Avisos · Persona | Anfitrión C01 | [M-Campana-Personal](../lienzo/M-Campana-Personal.dc.html) | Ajustar | En escritorio revisar la campana del inicio. Estado vacío y aviso del método personal. Conectar con N1 sin mezclar buzones. |

### Recorrido aprobado de V5C

Nueve parejas [V5C-C01 a V5C-C09 y sus equivalentes M-](V5C-Personal/README.md) disponibles en el Estudio, con recorridos de [escritorio](../recorridos/v5c-escritorio.json) y [celular](../recorridos/v5c-telefono.json). Los 16 originales se ven en ambos tamaños. En C08 y C09 el escritorio usa el inicio como anfitrión. Los 168 pasos por dispositivo representan situaciones independientes, con datos de ejemplo, en Genérico, Nexobyte, Tower Travel y Del Sud.

| Pasos | Tarea | Situaciones | Qué comprobar |
| --- | --- | ---: | --- |
| 1–9 | C01 · Inicio personal | 9 | El saludo admite una cuenta sin nombre. Accesos y sugerencias se reducen al quitar Asistente, WhatsApp o ambos. La campana abre C09. |
| 10–47 | C02 · Mi cuenta | 38 | Nombre, apellido, región y zona preceden a los métodos, chats y privacidad. Ver cambios, guardado, conflicto entre sesiones, descarte y errores parciales. |
| 48–61 | C03 · Agregar | 14 | Correo solo o junto con WhatsApp. Buscar país, revisar prefijo y número, duplicado y cupo. Un código solicitado deja una verificación pendiente. |
| 62–79 | C04 · Verificar | 18 | Destino protegido, intentos y reenvío por canal. Volver a un pendiente, código vencido, ya usado o confirmado desde otra sesión. Separar esta prueba de ingreso, invitación y recuperación. |
| 80–100 | C05 · Administrar | 21 | Comparar principal, pendiente, administrado, último método y último propio. Revisar correo, WhatsApp y retorno de Google antes de cambiar el principal o quitar un vínculo. |
| 101–111 | C06 · Borrar mi cuenta | 11 | Motivo, fecha y consecuencias visibles antes del pedido. Bloqueo por titularidad en una o varias organizaciones, aun suspendidas. A09 al cerrar sesiones y A05 para cancelar dentro del plazo. |
| 112–147 | C07 · Asistente personal | 36 | Historial, adjunto, consulta, interrupción, reintento y cupos. Probar conversación inaccesible y cambio simultáneo. Una consulta sobre organizaciones solo muestra las membresías de la persona. |
| 148–157 | C08 · Más y perfiles | 10 | Selector del encabezado en escritorio y Más en celular. Distinguir perfil activo, organización disponible, suspendida y cuenta sin otros accesos. Reintento de cambio y salida. |
| 158–168 | C09 · Avisos | 11 | Distinguir leído de resuelto, vacío de fallo, reintento de espera y sesión caída. El aviso de respaldo lleva a C02. Sin WhatsApp solo sugiere correo. |

**Decisiones visuales aprobadas.** Inicio incorpora accesos rápidos a destinos existentes y una entrada compacta al Asistente. Hoy el módulo puede ocupar el inicio de escritorio y tiene sección móvil propia. En Mi cuenta, dos columnas pasan a una en celular. La barra de guardado depende de los cambios del perfil. El chat vinculado a una empresa, los avisos de ese chat y el número para ingresar son relaciones distintas. Los pasos 34–45 de C02 ilustran exportación y descarga como diseño previsto, sin ruta vigente ni acción de producción. La fecha de C06, los cupos, los tiempos y los contactos son ejemplos.

**Cruces.** Probar C09 → C02 → C03 → C04 y regresar a la campana. Leer reduce el contador. Solo verificar un método propio resuelve el pendiente. El enlace requiere acceso al recurso. El aviso personal no incorpora la bandeja de empresa ni sustituye N1. En C07 → C08 → B03 volver a comprobar la membresía y el destino antes de cambiar de perfil. Dejar atrás historial, adjuntos, propuestas y avisos. Un operador de Plataforma queda fuera del selector. El Asistente no confirma cambios sensibles, ni adquieren permisos las integraciones o MCP.

**Revisión posterior en producto.** Contrastar con PersonalHomePage, AccountPage, navegación por acceso y fichas de Identidad y Asistente. Comprobar regreso del proveedor, reloj real, dos dispositivos, reintentos, cambio de sesión y retiro de módulos. Revisar teclado virtual, pegado, lectores de pantalla, foco al cerrar las hojas y textos largos en español e inglés. Las referencias históricas y los ejemplos estáticos orientan la revisión visual.

## V5D

| ID | Tarea y contexto | Escritorio | Celular | Tratamiento | Control de aceptación |
| --- | --- | --- | --- | --- | --- |
| D01 | Portada · Visitante | [Landing](../lienzo/Landing.dc.html) | [Landing-Movil](../lienzo/Landing-Movil.dc.html) | Rediseñar | / en dominio principal. Comparar con y sin empresas. Navegar a directorio, ingreso, registro o legales. |
| D02 | Buscar empresas · Visitante | [Directorio](../lienzo/Directorio.dc.html) | [M-Directorio](../lienzo/M-Directorio.dc.html) | Ajustar | /empresas. Con empresas, sin coincidencias, sin empresas y error de consulta. Abrir únicamente sitios publicados. |
| D03 | Sitio de organización · Visitante | [Pagina-Publica](../lienzo/Pagina-Publica.dc.html) | [M-Pagina-Publica](../lienzo/M-Pagina-Publica.dc.html) | Rediseñar | Subdominio publicado con y sin sesión, ausente o no disponible. Mantener identidad pública separada de la marca del panel. Host desconocido sin ingreso privado. |
| D04 | Consultar documentos · Público | [Legal](../lienzo/Legal.dc.html) | [M-Legal](../lienzo/M-Legal.dc.html) | Ajustar | /terminos y /privacidad. Volver al origen, conservar el documento y su versión. Leer no acepta. |

### Recorrido aprobado de V5D

Cuatro parejas [V5D-D01 a V5D-D04 y sus equivalentes M-](V5D-Publico/README.md) en el Estudio, con recorridos de [escritorio](../recorridos/v5d-escritorio.json) y [celular](../recorridos/v5d-telefono.json). Cada recorrido tiene 64 situaciones en Genérico, Nexobyte, Tower Travel y Del Sud. Los ocho originales siguen disponibles. Se conservan los diez estados de referencia. Las variantes adicionales sirven para evaluar recorridos y fallos, sin ampliar los campos públicos ni los permisos.

| Pasos | Tarea | Situaciones | Piezas del front y criterio |
| --- | --- | ---: | --- |
| 1–12 | D01 · Portada | 12 | SiteLayout y LandingPage. Explicar los dos accesos con un ejemplo fijo de perfiles. Comparar ambas altas, navegación por secciones, cero, una y tres empresas, carga y error parcial. |
| 13–30 | D02 · Directorio | 18 | DirectoryPage, DirectoryLoadState y CompanyCard. Buscar por nombre, limpiar y paginar de a diez. Probar acentos, caracteres literales, respuesta vacía, error con reintento y página fuera de rango. |
| 31–50 | D03 · Página pública | 20 | PublicPage, PublicPageCard, PublicAccessMenu y StorefrontUnavailablePage. Nombre y logo o iniciales. Mostrar solo contactos publicados. Comparar visita, regreso del ingreso personal, otra organización, campos ausentes, retiro y error transitorio. |
| 51–64 | D04 · Documentos | 14 | LegalDocumentPage y SiteLayout. Revisar tipo, versión, vigencia, texto, fin de lectura, nueva versión y vuelta a portada, registro, renovación, directorio o página pública. |

**Portada y directorio.** La ilustración y los datos de perfil de D01 son un ejemplo público, independiente de la sesión. La portada mantiene los ingresos personal y empresarial. El menú móvil se despliega debajo de la cabecera. Probar una búsqueda de Jacarandá desde la portada y sin acento en el directorio. El sitio de cada empresa se abre por su subdominio. Las tarjetas solo reciben nombre, descripción, logo y slug. La búsqueda de la maqueta trabaja con trece ejemplos locales. En producto se conservan búsqueda y paginación del servidor.

**Página de organización.** Separar colores del portal, identidad publicada y perfil activo. El nombre del sitio no aporta acceso privado. Verificar que un cambio de sitio quite los datos anteriores y que el logo no sobreviva al retiro. La visita anónima ofrece ingreso personal con regreso al sitio. Con sesión se muestra el menú de la cuenta. Un dominio desconocido, una publicación retirada y un borrador visto por un miembro comparten la misma salida. El fallo temporal conserva Reintentar. Solo son interactivos el teléfono, el correo y un vínculo web admitido. El rediseño de la ficha deberá cotejarse con la vista previa de Organización en V2C.

**Lectura y retorno.** Se aprobó facilitar el paso entre Términos y Privacidad y el regreso al origen. Conservar el texto completo y sus saltos de línea. El ejemplo de lectura no constituye una versión legal. En producto usar el documento vigente en la cultura efectiva. Desde V5A o V5B-B02, volver sin cambiar casillas ni aceptar por la persona. Si cambió la versión, volver a validar antes de confirmar. Para D03 y D04 los regresos contextuales tienen aprobación visual y quedan pendientes de implementación. Ante un origen desconocido ofrecer la portada, sin redirigir a un destino arbitrario.

**Controles de cruce y producto.** Cruzar sección, consulta, sitio, documento y vuelta. Validar públicamente la disponibilidad al abrir y tras el ingreso. Verificar foco y teclado real, lector, idioma, historial, consultas desordenadas, enlaces, caché de logos y aislamiento con dos sesiones. Los servicios, las comunicaciones y la aceptación real están fuera de la muestra.

## V5E · Pruebas de cruce

[Revisión del 18/12/2026](revision-v5.md) sobre las 37 parejas. Los recorridos de [escritorio](../recorridos/v5e-escritorio.json) y [celular](../recorridos/v5e-telefono.json) reutilizan los ejemplos aprobados. H01–H09 documentan la comparación y la decisión aprobada. Las pruebas con servicios y dispositivos reales quedan para producto.

1. **Dominio y regreso.** D01 → D02 → D03 → regreso. Abrir también un host desconocido y un vínculo vencido. No trasladar el subdominio ni la identidad del sitio a la autorización privada. D04 desde alta y renovación vuelve al mismo contexto sin marcar aceptación.
2. **Invitación y acceso.** B01 → A02 → A03 o A04 → B02 si corresponde → A09. Repetir con destinatario diferente, operador exclusivo, membresía revocada y organización suspendida. B03 y B04 exigen el cambio antes de mostrar datos protegidos. El fallo debe dejar una salida segura.
3. **Canales.** Probar Google habilitado y ausente, correo solo y WhatsApp disponible, retirado o limitado. Correo y número son métodos de una cuenta. La puerta elegida no se deduce del método. Probar código anterior tras reenvío, vencimiento, límite de red, recarga, doble toque y vuelta atrás en A03, A11, A13, A18 y C04. El destino y la finalidad de la prueba no son intercambiables.
4. **Recuperación y borrado.** A16 → A17 → A18 → A19 en correo a correo, correo a WhatsApp, WhatsApp a correo y número a número. Cambiar el destino descarta la verificación anterior. Ante error de presentación, reintentar el mismo pedido con la prueba vigente. El operador revisa por el circuito existente. Separar este pedido de A06–A08 y de C06 → A09 → A05.
5. **Aislamiento y extensiones.** C09 → C02 → C03 → C04. Abrir otra sesión, desvincular y volver. Probar C07 → C08 → B03 sin transferir conversación, búsqueda, propuesta, aviso o archivo entre accesos. Sin permisos implícitos para Asistente, automatizaciones ni MCP. Un aviso no autoriza el recurso.
6. **Marca y accesibilidad.** Para cada decisión registrar fuente, estado, acceso, marca, tamaño, diferencia, salida y responsable. Comparar 1440 × 900 y 390 × 844. Redistribuir a 768 y 320. Comprobar foco, último control y errores con teclado, zoom, lector y textos largos. En producto verificar ES/EN, teclado virtual, autocompletado, pegado de códigos, reloj, cancelación y regreso real del proveedor.

### Límites de la propuesta

V5A, V5B, V5C y V5D tienen aprobación visual. Las nueve correcciones de V5E están incorporadas en A, C y D. Los contactos, valores fiscales, tiempos y límites son ilustrativos. Diseño valida jerarquía, textos y continuidad. Implementación debe cotejar las rutas en src/app/routes.tsx, el acceso en src/tenancy/access.ts, el marco AuthLayout y las páginas de src/areas/public/auth/pages con la ficha de Identidad del back. No se cambian API, métodos de ingreso, permisos, política de aceptación ni mensajes de proveedores. A09 ilustra el cambio de sesión. B resuelve quién puede iniciarlo. A05 ilustra la respuesta al ingresar. B05 cubre la pérdida de disponibilidad ya dentro del perfil.
