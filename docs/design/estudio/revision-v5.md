# V5E · Revisión transversal de acceso, cuenta y sitio público

**18/12/2026 · Aprobación visual y cierre de V5.** V5A–D tienen aprobación visual para Genérico, Nexobyte, Tower Travel y Del Sud en escritorio y celular. La revisión identificó **nueve hallazgos de continuidad** en la muestra. Las nueve correcciones están incorporadas en las escenas compartidas de A, C y D. B conserva la renovación del consentimiento. No se certifica el comportamiento de la aplicación.

[Inventario y fuentes de V5](inventario-v5.md) · [Recorrido de escritorio](../recorridos/v5e-escritorio.json) · [Recorrido de celular](../recorridos/v5e-telefono.json) · [Criterios V1E](V1E-Sistema/pruebas.md)

## Alcance

| Familia | Parejas | Estados por tamaño | Función |
| --- | ---: | ---: | --- |
| [V5A](V5A-Ingreso/README.md) | 19 | 172 | Ingreso, registro, segundo factor y recuperación |
| [V5B](V5B-Accesos/README.md) | 5 | 60 | Invitaciones, consentimiento y cambios de perfil |
| [V5C](V5C-Personal/README.md) | 9 | 168 | Cuenta, métodos, Asistente y avisos |
| [V5D](V5D-Publico/README.md) | 4 | 64 | Portada, directorio, sitio y legales |
| **V5** | **37** | **464** | **74 lienzos y 928 pasos de base en ambos recorridos por familia** |

Hasta V5D hay 442 parejas aprobadas, 884 lienzos y 9982 situaciones por tamaño. Los dos recorridos de V5E reutilizan 232 pasos cada uno y no incrementan esos totales. El inventario de origen de V5 sigue siendo de 44 fuentes.

## Comparación inicial, anterior a los ajustes

- **Fuentes.** Se cotejaron los HTML de las 74 vistas y sus hojas y escenas compartidas con la propuesta aprobada de cada familia. Se comprobó correspondencia de identificador, revisión, orden, estado y par móvil en el catálogo. Los ocho recorridos de base y los dos de cruce tienen fines distintos.
- **Medidas.** En Chromium local se montaron las escenas de cada familia a 1440 × 900, 390 × 844, 768 × 1024 y 320 × 640 en las cuatro marcas. Son 7424 combinaciones. Se comprobaron las zonas principales, el ancho, el nombre de los botones visibles y la coincidencia de las acciones habilitadas entre marcas. Se evaluaron centro, lados y esquinas de un cuadrado de 44 px en 64 680 instancias de botones y buscadores habilitados. Sin desbordes ni interferencias detectados en ese conjunto. Los campos simulados no equivalen a entradas nativas.
- **Continuidad.** Se probaron transiciones locales de las cuatro familias con las cuatro marcas y ambos tamaños principales. Los nueve hallazgos se reprodujeron en esas variantes. Los cambios entre familias y los estados de espera son comparaciones guiadas. La fecha de H05 es una diferencia entre ejemplos enlazados. Los recorridos plantean resultados esperados, no son pruebas transaccionales.
- **Controles positivos.** El ejemplo de recuperación llegó al acuse de revisión humana en las cuatro combinaciones del contacto anterior y nuevo. Reintentar la presentación no volvió a pedir un código. B02 limpió la selección al cambiar de versión. B03 conservó Norte al reabrir y reintentar. B05 mantuvo Salir sin perfiles. C09 distinguió lectura de resolución. D03 presentó la misma salida para los cuatro ejemplos de indisponibilidad. La consulta corta JACARANDA conservó el término al volver.
- **Prioridad.** Alta cuando la demostración puede enseñar un cambio equivocado de acceso, canal, método, identidad o destino. Media cuando afecta la continuidad de datos, navegación o teclado. Seis altas y tres medias. Esta clasificación corresponde a la revisión de diseño. Un defecto de la maqueta no implica un fallo del servicio.

## Cómo probar las correcciones

En Probar usá los botones de la primera escena. Seleccionar otro estado de la lista muestra un ejemplo independiente. Por ejemplo, empezá en A10 «WhatsApp», intentá crear la cuenta y aceptá en el mismo formulario. Para la prueba de H07 entrá a Privacidad desde Albor. Para H08 escribí «a» y avanzá desde el paginador. En H09 entrá desde el botón de agregar en C02 y usá Enter, Tab, Mayús + Tab y Escape. El valor de muestra de H05 es 17/01/2027. La fecha y el plazo reales vienen del servicio.

En el conjunto aprobado se revisaron 65 situaciones en cuatro marcas y cuatro anchos. Se comprobó el recorrido del foco con dos variantes de disponibilidad. El control de 7424 combinaciones tras los ajustes cubre 64 584 instancias habilitadas. Los estados de código parcial quedan inhabilitados. Las comprobaciones de proveedor, autorización, traducción, lector y dispositivo real quedan para producto.

| Ajuste | Casos comparados | Salida |
| --- | --- | --- |
| [H01](#h01) | Ingreso personal · Alta personal · Alta de empresa · Recuperación · Respaldo del operador · Activación del operador · Código completo de muestra · Respaldo completo de muestra | El código parcial conserva el error y la acción queda deshabilitada. Los estados completos muestran las seis cifras o el respaldo enmascarado. |
| [H02](#h02) | Persona · Sin aceptar · Persona · Acepto los términos · Persona · Destino del código · Persona · Inicio de la prueba · Empresa · Sin aceptar · Empresa · Acepto los términos · Empresa · Destino del código · Empresa · Inicio de la prueba | El error aparece junto al consentimiento y conserva el teléfono. Al aceptar, la verificación se dirige al mismo número. |
| [H03](#h03) | Agregar un método · Abrir Mi cuenta · Volver sin resolver · Verificar el correo · Volver después de verificar · Control con WhatsApp habilitado · Aviso inicial | Desde el aviso hasta la verificación y el regreso, la cuenta ofrece únicamente los canales habilitados. Leer deja el aviso pendiente. |
| [H04](#h04) | Después de verificar · Antes de agregar · Cancelar antes del envío · Cancelar tras el envío · Quitar el número pendiente · Cancelar la eliminación · Confirmar la eliminación · Volver a la cuenta | Se conserva el principal y se agrega solo el método solicitado. Cancelar la verificación deja el correo pendiente. Quitar un teléfono sin verificar requiere confirmación. |
| [H05](#h05) | Retomar el ingreso · Confirmación y motivo · Sesiones cerradas · Error al cancelar · Cancelar y entrar | El ejemplo usa el 17/01/2027 en la confirmación, el cierre de sesiones y el regreso. La cancelación exige una acción explícita. |
| [H06](#h06) | Abrir como Grupo Delta · Cerrar el menú · Cerrar con Escape · Abrir como Personal · Sesión de empresa | El sitio visitado sigue siendo Estudio Jacarandá. La marca de selección corresponde al perfil con el que entró Lucía. |
| [H07](#h07) | Directorio · leer Privacidad · Albor · volver desde Privacidad · Albor · cambiar a Términos · Jacarandá · volver al sitio · Directorio · conservar filtro y página · Registro · leer Privacidad · Renovación · leer Términos · Origen desconocido · Publicación retirada · Albor · página de origen | El destino se conserva al alternar documentos. El origen desconocido o un sitio retirado ofrecen una salida pública segura. |
| [H08](#h08) | Segunda página filtrada · Fin de la segunda página · Volver a la primera · Cambiar la búsqueda · Limpiar y avanzar · Regresar de una organización · Primera página filtrada · Inicio de la prueba | Al buscar «a» coinciden 12 empresas. La segunda página muestra las dos restantes. Limpiar devuelve las 13 de la muestra. |
| [H09](#h09) | Abrir con el teclado · Cerrar con Escape · Cancelar con el botón · Control de origen · Solo correo · abrir · Solo correo · cerrar | El foco entra en el diálogo y vuelve al botón de alta al cerrarlo. Probá Tab, Mayús + Tab y Escape en la propuesta. |

## Circuitos del Estudio

Elegí Recorridos → V5E para el dispositivo deseado. Los números son posiciones dentro de cada recorrido. En cada circuito contrastá origen, actor, dato visible, acción, respuesta y salida. Cuando se alternan variantes excluyentes, reiniciá el ejemplo en la situación indicada. Cambiar de marca debe conservar la misma decisión.

| Código y pasos | Área | Circuito | Revisión |
| --- | --- | --- | --- |
| E01 · 1–8 | Dominio y regreso | Buscar y volver | [H08](#h08) |
| E02 · 9–16 | Dominio y regreso | Retiro durante la visita | Sin observación adicional |
| E03 · 17–24 | Dominio y regreso | Sitio y perfil activo | [H06](#h06) |
| E04 · 25–33 | Dominio y regreso | Leer sin aceptar | Sin observación adicional |
| E05 · 34–41 | Dominio y regreso | Conservar el origen de lectura | [H07](#h07) |
| E06 · 42–51 | Invitación y acceso | Invitación por correo o teléfono | Sin observación adicional |
| E07 · 52–59 | Invitación y acceso | Destinatario y vigencia | Sin observación adicional |
| E08 · 60–67 | Invitación y acceso | Elegir otra organización | Sin observación adicional |
| E09 · 68–75 | Invitación y acceso | Revocación y regreso personal | Sin observación adicional |
| E10 · 76–85 | Invitación y acceso | Sin perfil alternativo | Sin observación adicional |
| E11 · 86–95 | Canales | Ingreso y proveedor opcional | Sin observación adicional |
| E12 · 96–101 | Canales | Alta por WhatsApp y consentimiento | [H02](#h02) |
| E13 · 102–114 | Canales | Código incompleto, vencido o usado | [H01](#h01) |
| E14 · 115–125 | Canales | Alta de organización | Sin observación adicional |
| E15 · 126–137 | Canales | Límites y espera | Sin observación adicional |
| E16 · 138–153 | Recuperación y baja | Las cuatro combinaciones de contacto | Sin observación adicional |
| E17 · 154–159 | Recuperación y baja | Reintentar sin repetir la prueba | Sin observación adicional |
| E18 · 160–171 | Recuperación y baja | Operador exclusivo de Plataforma | [H01](#h01) |
| E19 · 172–182 | Recuperación y baja | Titularidad, cierre y cancelación | [H05](#h05) |
| E20 · 183–189 | Aislamiento y extensiones | Aviso de respaldo sin WhatsApp | [H03](#h03) |
| E21 · 190–201 | Aislamiento y extensiones | Método pendiente y acceso propio | [H04](#h04) |
| E22 · 202–210 | Aislamiento y extensiones | Asistente y cambio de acceso | Sin observación adicional |
| E23 · 211–221 | Aislamiento y extensiones | Datos y concurrencia | Sin observación adicional |
| E24 · 222–232 | Marca y accesibilidad | Navegación, lectura y foco | [H09](#h09) |

## Correcciones aprobadas

Se aprobaron las nueve correcciones en las dos vistas y cuatro marcas. «Observado antes» corresponde al [corte original](https://github.com/ezeellena2/ArquitecturaBaseMutitenantFront/blob/e6510115a7f32bdcdf38b185c1114f2878ecc58d/docs/design/estudio/revision-v5.md). El equipo de implementación verifica el comportamiento con los servicios reales. Se mantienen sin cambios permisos, políticas de negocio y contratos.

### H01

**Código incompleto que permite avanzar · Alta.** E13, E18.

A03 «Incompleto» · A11 «Incompleto» · A13 «Incompleto» · A18 «Incompleto» · A06 «Respaldo incompleto» · A07 «Incompleto».

- **Reproducción.** En cada ejemplo incompleto, pulsá la acción principal.
- **Observado antes.** Las seis variantes saltan al inicio de sesión, los datos de la empresa, el acuse de recuperación o los códigos de respaldo. C04 con código incompleto sí detiene el avance.
- **Decisión aprobada.** Conservar el error y el destino. La acción puede validar localmente, pero el ejemplo de éxito necesita mostrar la prueba completa. Distinguir el formato del respaldo del de seis cifras.
- **Contraste.** AuthCodeStep valida la longitud antes de onVerify. El respaldo y la configuración del operador tienen su propia prueba. No se ensayó ninguna autenticación real.
- **Aceptación.** Intentar continuar con uno o más caracteres faltantes. Debe mantenerse la etapa y no simularse un alta, un pedido ni una sesión.

### H02

**El consentimiento cambia el canal de alta · Alta.** E12.

A10 «WhatsApp» · A10 «Falta aceptar» · A12 «WhatsApp» · A12 «Falta aceptar».

- **Reproducción.** Elegí WhatsApp y continuá sin marcar la casilla. Luego marcala y volvé a continuar.
- **Observado antes.** La escena de error se abre en Correo. Al aceptar sigue seleccionada esa vía. Ocurre en los dos registros.
- **Decisión aprobada.** Mantener puerta, canal y número al mostrar y corregir el error. Pedir una nueva aceptación si cambia la versión aplicable.
- **Contraste.** Revisar SignupPage y BusinessSignupPage. El formulario de alta personal trata el consentimiento como un error de campo. La maqueta sustituye la escena completa.
- **Aceptación.** Los dos caminos deben terminar en la verificación del teléfono elegido. Leer términos no marca la casilla.

### H03

**Reaparece WhatsApp después del aviso de solo correo · Alta.** E20.

C09 «Sin WhatsApp» · C02 «Sin método propio» · C03 «Correo» · C03 «Solo correo».

- **Reproducción.** Abrí el aviso sin WhatsApp y elegí agregar un método desde Mi cuenta.
- **Observado antes.** El aviso propone solo correo. La cuenta pasa a ofrecer teléfono y el alta vuelve a mostrar WhatsApp y correo.
- **Decisión aprobada.** Combinar el caso de correo administrado sin método propio con la ausencia del canal. Conservar esa disponibilidad hasta volver a la campana.
- **Contraste.** AccountPage consulta useHasLoginChannel y filtra teléfonos. No deducir el canal de autenticación de la existencia de un chat. Revalidar antes del envío.
- **Aceptación.** Sin canal, únicamente correo en los tres pasos. Con canal habilitado, recuperar ambas opciones sin perder el aviso.

### H04

**La lista de métodos cambia sin una acción que lo explique · Alta.** E21.

C02 «Sin método propio» · C02 «Se agregó el correo» · C05 «Pendiente sin verificar» · C05 «Quitar WhatsApp».

- **Reproducción.** Desde la cuenta que solo tiene un correo de trabajo, agregá un correo. En otra prueba, elegí Quitar en el WhatsApp pendiente.
- **Observado antes.** Tras el alta, la lista pasa de dos filas a cinco, incluida la fila de Google. Aparecen otro correo y un teléfono ajenos al paso. Al abrir Quitar se ve «Verificamos tu WhatsApp» detrás del diálogo.
- **Decisión aprobada.** Conservar los mismos métodos desde la consulta inicial. Sumar solo el correo de ejemplo. Al quitar un pendiente, mantener su estado hasta confirmar el resultado.
- **Contraste.** AccountPage, LoginMethodsTable y ChangeLoginMethodDialog dependen de la lista y capacidades devueltas. Distinguir quitar de verificar y no confundir el último disponible con el último propio.
- **Aceptación.** Comprobar inventario, principal, pendiente y aviso antes, después y al cancelar. No debe aparecer un éxito de verificación al abrir Quitar.

### H05

**Dos fechas para un mismo ejemplo de baja · Media.** E19.

C06 «Confirmar con motivo» · C06 «Sesiones cerradas» · A09 «Cierre por borrado» · A05 «Cuenta por borrar».

- **Reproducción.** Leé la fecha en la confirmación y en el cierre. Retomá la cancelación de A05 como la misma persona.
- **Observado antes.** C06 muestra 17/01/2027 y A05 indica 28 de diciembre de 2026. Son muestras independientes que se contradicen al encadenarlas.
- **Decisión aprobada.** Usar una sola fecha de ejemplo en todo el circuito. No fijar plazos de negocio en el lienzo de implementación.
- **Contraste.** AccountDeletionDialog recibe graceDays y el resultado scheduledForUtc. DeletionRequestedPage muestra la fecha. La cancelación depende del estado vigente.
- **Aceptación.** La confirmación, el acuse y el regreso corresponden a la misma solicitud y zona. La cancelación sigue siendo explícita y dentro de plazo.

### H06

**El menú señala otro perfil activo · Alta.** E03.

D03 «Sesión de otra organización» · D03 «Menú de cuenta».

- **Reproducción.** Abrí el menú de cuenta de la visita a Estudio Jacarandá con sesión de Grupo Delta.
- **Observado antes.** El disparador indica Grupo Delta o GD. El menú marca Personal y al cerrar se pierde la variante de empresa.
- **Decisión aprobada.** Derivar el perfil marcado y el cierre de la sesión representada. Mantener el nombre de la organización visitada en su ficha.
- **Contraste.** PublicAccessMenu lee useProfiles. El sitio mostrado por el host no concede acceso. La prueba reproduce una incoherencia visual, sin indicios de cambio real de permisos.
- **Aceptación.** Abrir y cerrar conserva el perfil activo. Solo elegir otro perfil habilitado inicia un cambio sujeto a autorización.

### H07

**El regreso desde legales pierde el origen · Alta.** E05.

D04 «Desde el directorio» · D04 «Política de privacidad» · D03 «Segunda organización» · D04 «Desde una página de organización» · D03 «Publicada sin sesión».

- **Reproducción.** Desde el directorio, pasá de Términos a Privacidad. En una segunda prueba, abrí Privacidad desde Albor y elegí volver al sitio.
- **Observado antes.** En el primer caso el regreso pasa a Inicio. En el segundo vuelve a Estudio Jacarandá en lugar de Albor.
- **Decisión aprobada.** Conservar el origen permitido al cambiar de documento. Revalidar la publicación e identificar el sitio por su destino verificado. Ante un origen desconocido, volver a la portada.
- **Contraste.** SiteLayout y LegalDocumentPage sirven de referencia. El regreso contextual es una mejora de diseño, pendiente en producto. Nunca tomar una URL libre como autorización de regreso.
- **Aceptación.** Probar dos sitios, consulta y página, registro y renovación. El regreso no debe cambiar de empresa ni aceptar términos. Si se retiró el sitio, ofrecer una salida pública segura.

### H08

**Se pierde la búsqueda al paginar · Media.** E01.

D02 «Empresas publicadas» · D02 «Resultados de búsqueda» · D02 «Segunda página».

- **Reproducción.** En el directorio buscá la letra a, avanzá a la segunda página y regresá.
- **Observado antes.** La muestra encuentra 12 empresas. Al avanzar borra el término y vuelve a mostrar un total de 13. El caso corto Jacarandá sí conserva su consulta al volver.
- **Decisión aprobada.** Conservar filtro y total en avance y retroceso. Cambiar la búsqueda vuelve a la primera página. Limpiar recupera las trece empresas de muestra.
- **Contraste.** DirectoryPage delega consulta y paginación en usePagedQuery. El visor usa trece registros locales. La cifra es exclusiva del ejemplo.
- **Aceptación.** Con a, la segunda página tiene dos resultados y al retroceder hay diez. Sin filtro, la última página tiene tres.

### H09

**Foco de teclado al abrir y cerrar el alta de método · Media.** E24.

C02 «Datos y métodos» · C03 «Correo» · C02 «Datos y métodos».

- **Reproducción.** En Mi cuenta, enfocá Agregar correo o teléfono. Presioná Enter y cerrá con Escape.
- **Observado antes.** El foco del documento queda en BODY al abrir el diálogo y también al cerrarlo. La superficie táctil correcta no garantiza la navegación con teclado.
- **Decisión aprobada.** Mover el foco al contenido del diálogo y restaurarlo en la acción que lo abrió, incluso en la hoja inferior. Si desaparece la acción, elegir un control vigente del mismo grupo.
- **Contraste.** Comprobar AccountPage, AddLoginMethodDialog y el componente compartido de diálogo. La medición corresponde al navegador de la maqueta.
- **Aceptación.** Verificar Enter, Tab, Mayús con Tab, Escape y regreso visible al disparador. Probar con lector y teclado virtual en producto.

## Cobertura de tareas

| Tarea | Actor o contexto | Estados | Circuitos |
| --- | --- | ---: | --- |
| [A01 · Ingreso personal](V5A-Ingreso/V5A-A01.dc.html) · [Móvil](V5A-Ingreso/M-V5A-A01.dc.html) | Persona · método vinculado | 14 | E03, E11, E15 |
| [A02 · Ingreso de empresa](V5A-Ingreso/V5A-A02.dc.html) · [Móvil](V5A-Ingreso/M-V5A-A02.dc.html) | Empresa · pertenencia vigente | 10 | E06, E11 |
| [A03 · Confirmar el ingreso](V5A-Ingreso/V5A-A03.dc.html) · [Móvil](V5A-Ingreso/M-V5A-A03.dc.html) | Destino y finalidad del desafío | 13 | E03, E06, E13, E15 |
| [A04 · Volver de Google](V5A-Ingreso/V5A-A04.dc.html) · [Móvil](V5A-Ingreso/M-V5A-A04.dc.html) | Retorno de Google · sin alta implícita | 5 | E07, E11 |
| [A05 · Acceso restringido](V5A-Ingreso/V5A-A05.dc.html) · [Móvil](V5A-Ingreso/M-V5A-A05.dc.html) | Estado de cuenta o pertenencia | 10 | E10, E18, E19 |
| [A06 · Segundo factor](V5A-Ingreso/V5A-A06.dc.html) · [Móvil](V5A-Ingreso/M-V5A-A06.dc.html) | Solo operador identificado | 8 | E18 |
| [A07 · Vincular autenticador](V5A-Ingreso/V5A-A07.dc.html) · [Móvil](V5A-Ingreso/M-V5A-A07.dc.html) | Primer acceso de operador | 5 | E18 |
| [A08 · Guardar códigos](V5A-Ingreso/V5A-A08.dc.html) · [Móvil](V5A-Ingreso/M-V5A-A08.dc.html) | Confirmación de guardado | 6 | E18 |
| [A09 · Transiciones de sesión](V5A-Ingreso/V5A-A09.dc.html) · [Móvil](V5A-Ingreso/M-V5A-A09.dc.html) | Transición sin datos anteriores | 6 | E03, E06, E09, E10, E19, E22 |
| [A10 · Crear cuenta personal](V5A-Ingreso/V5A-A10.dc.html) · [Móvil](V5A-Ingreso/M-V5A-A10.dc.html) | Registro personal habilitado | 12 | E04, E12 |
| [A11 · Verificar la cuenta](V5A-Ingreso/V5A-A11.dc.html) · [Móvil](V5A-Ingreso/M-V5A-A11.dc.html) | Prueba de contacto personal | 11 | E12, E13, E15 |
| [A12 · Registrar empresa](V5A-Ingreso/V5A-A12.dc.html) · [Móvil](V5A-Ingreso/M-V5A-A12.dc.html) | Registro empresarial habilitado | 10 | E12, E14 |
| [A13 · Verificar el contacto](V5A-Ingreso/V5A-A13.dc.html) · [Móvil](V5A-Ingreso/M-V5A-A13.dc.html) | Prueba del solicitante | 11 | E12, E13, E14, E15 |
| [A14 · Organización y empresa](V5A-Ingreso/V5A-A14.dc.html) · [Móvil](V5A-Ingreso/M-V5A-A14.dc.html) | Dirección disponible y cupo | 11 | E14, E24 |
| [A15 · Resultado del alta](V5A-Ingreso/V5A-A15.dc.html) · [Móvil](V5A-Ingreso/M-V5A-A15.dc.html) | Aprobación según política | 6 | E14 |
| [A16 · Contacto anterior](V5A-Ingreso/V5A-A16.dc.html) · [Móvil](V5A-Ingreso/M-V5A-A16.dc.html) | Titular sin sesión | 9 | E16 |
| [A17 · Contacto nuevo](V5A-Ingreso/V5A-A17.dc.html) · [Móvil](V5A-Ingreso/M-V5A-A17.dc.html) | Contacto distinto y disponible | 11 | E16, E17 |
| [A18 · Verificar el nuevo contacto](V5A-Ingreso/V5A-A18.dc.html) · [Móvil](V5A-Ingreso/M-V5A-A18.dc.html) | Prueba del nuevo contacto | 12 | E13, E15, E16, E17 |
| [A19 · Pedido recibido](V5A-Ingreso/V5A-A19.dc.html) · [Móvil](V5A-Ingreso/M-V5A-A19.dc.html) | Revisión humana pendiente | 2 | E16, E17 |
| [B01 · Invitación a una organización](V5B-Accesos/V5B-B01.dc.html) · [Móvil](V5B-Accesos/M-V5B-B01.dc.html) | Persona invitada | 20 | E06, E07, E24 |
| [B02 · Actualización de términos](V5B-Accesos/V5B-B02.dc.html) · [Móvil](V5B-Accesos/M-V5B-B02.dc.html) | Cuenta identificada | 10 | E04, E06 |
| [B03 · Enlace de empresa](V5B-Accesos/V5B-B03.dc.html) · [Móvil](V5B-Accesos/M-V5B-B03.dc.html) | Persona con membresía | 14 | E08, E09, E22 |
| [B04 · Enlace personal](V5B-Accesos/V5B-B04.dc.html) · [Móvil](V5B-Accesos/M-V5B-B04.dc.html) | Miembro de organización | 6 | E09, E22 |
| [B05 · Organización no disponible](V5B-Accesos/V5B-B05.dc.html) · [Móvil](V5B-Accesos/M-V5B-B05.dc.html) | Cuenta con acceso afectado | 10 | E10 |
| [C01 · Inicio personal](V5C-Personal/V5C-C01.dc.html) · [Móvil](V5C-Personal/M-V5C-C01.dc.html) | Persona | 9 | E20 |
| [C02 · Mi cuenta](V5C-Personal/V5C-C02.dc.html) · [Móvil](V5C-Personal/M-V5C-C02.dc.html) | Titular | 38 | E19, E20, E21, E23, E24 |
| [C03 · Agregar un método](V5C-Personal/V5C-C03.dc.html) · [Móvil](V5C-Personal/M-V5C-C03.dc.html) | Titular | 14 | E15, E20, E21 |
| [C04 · Verificar un método](V5C-Personal/V5C-C04.dc.html) · [Móvil](V5C-Personal/M-V5C-C04.dc.html) | Titular | 18 | E13, E15, E20, E21 |
| [C05 · Administrar métodos](V5C-Personal/V5C-C05.dc.html) · [Móvil](V5C-Personal/M-V5C-C05.dc.html) | Titular | 21 | E21, E23 |
| [C06 · Borrar mi cuenta](V5C-Personal/V5C-C06.dc.html) · [Móvil](V5C-Personal/M-V5C-C06.dc.html) | Titular | 11 | E19 |
| [C07 · Asistente personal](V5C-Personal/V5C-C07.dc.html) · [Móvil](V5C-Personal/M-V5C-C07.dc.html) | Persona habilitada | 36 | E22, E23, E24 |
| [C08 · Más y perfiles](V5C-Personal/V5C-C08.dc.html) · [Móvil](V5C-Personal/M-V5C-C08.dc.html) | Persona | 10 | E03, E22, E24 |
| [C09 · Avisos personales](V5C-Personal/V5C-C09.dc.html) · [Móvil](V5C-Personal/M-V5C-C09.dc.html) | Persona | 11 | E20, E21 |
| [D01 · Portada](V5D-Publico/V5D-D01.dc.html) · [Móvil](V5D-Publico/M-V5D-D01.dc.html) | Visitante | 12 | E01, E02, E05, E11, E24 |
| [D02 · Directorio de empresas](V5D-Publico/V5D-D02.dc.html) · [Móvil](V5D-Publico/M-V5D-D02.dc.html) | Visitante | 18 | E01, E05, E24 |
| [D03 · Página de la organización](V5D-Publico/V5D-D03.dc.html) · [Móvil](V5D-Publico/M-V5D-D03.dc.html) | Visitante o cuenta identificada | 20 | E01, E02, E03, E05, E24 |
| [D04 · Documentos públicos](V5D-Publico/V5D-D04.dc.html) · [Móvil](V5D-Publico/M-V5D-D04.dc.html) | Lectura pública | 14 | E04, E05, E24 |

## Detalle de los recorridos

### E01 · Buscar y volver

Buscá Jacarandá sin tilde. Abrí el estudio, regresá a la consulta y limpiá el filtro antes de ir a la segunda página.

D01 «Empresas publicadas» → D01 «Búsqueda preparada» → D02 «Resultados de búsqueda» → D03 «Volver a los resultados» → D02 «Resultados de búsqueda» → D02 «Empresas publicadas» → D02 «Pie de la primera página» → D02 «Segunda página».

**Salida esperada.** La primera consulta tiene dos destinos. La lista completa tiene diez entradas y tres en la segunda página. Volver mantiene el término.

**Referencia.** D02 · DirectoryPage, CompanyCard y PublicPage. Ver [H08](#h08).

### E02 · Retiro durante la visita

Abrí una tarjeta antes del retiro. Compará sitio desconocido, borrador visto por un miembro y error temporal.

D01 «Una empresa publicada» → D03 «Publicada sin sesión» → D03 «Publicación retirada al abrir» → D03 «Subdominio desconocido» → D03 «Borrador visto por un miembro» → D03 «Página no disponible» → D03 «Error temporal» → D03 «Cargando el sitio».

**Salida esperada.** Los cuatro casos de indisponibilidad comparten texto y salidas. El fallo temporal ofrece reintento. Comprobar invalidación efectiva del logo en producto.

**Referencia.** D03 · StorefrontUnavailablePage y PublicSiteReader.

### E03 · Sitio y perfil activo

Volvé al mismo sitio después de ingresar como persona. Repetí desde una sesión de Grupo Delta y abrí el menú.

D03 «Publicada sin sesión» → A01 «Correo» → A03 «Correo» → A09 «Iniciar» → D03 «Regreso del ingreso personal» → D03 «Sesión de otra organización» → D03 «Menú de cuenta» → C08 «Cuenta y perfiles».

**Salida esperada.** La visita no crea membresía. El nombre del perfil activo debe ser el mismo antes y después de abrir el menú.

**Referencia.** D03 · PublicAccessMenu y useProfiles. Ver [H06](#h06).

### E04 · Leer sin aceptar

Entrá primero desde el registro y después desde la renovación. Simulá una versión publicada en otra sesión.

A10 «Correo» → D04 «Términos desde el registro» → D04 «Privacidad desde el registro» → A10 «Falta aceptar» → B02 «Cambiaron ambos documentos» → D04 «Términos desde la renovación» → D04 «Privacidad desde la renovación» → B02 «Versión actualizada mientras leías» → B02 «Falta aceptar».

**Salida esperada.** Leer no otorga consentimiento. Una versión nueva requiere otra decisión y la casilla debe quedar vacía.

**Referencia.** A10 y B02 · SignupPage, LegalDocumentPage y AcceptTermsPage.

### E05 · Conservar el origen de lectura

Desde la búsqueda leé los términos y pasá a privacidad. Desde Albor repetí en sentido inverso.

D02 «Resultados de búsqueda» → D04 «Desde el directorio» → D04 «Política de privacidad» → D03 «Segunda organización» → D04 «Desde una página de organización» → D04 «Términos y condiciones» → D04 «Origen desconocido» → D01 «Con empresas».

**Salida esperada.** Ambos documentos deben regresar al mismo origen conocido, con consulta o sitio correcto. Solo sin origen corresponde la portada.

**Referencia.** D04 · SiteLayout, LegalDocumentPage y mainSiteUrl. Ver [H07](#h07).

### E06 · Invitación por correo o teléfono

Compará un enlace de correo con el ingreso por código para el teléfono invitado. Controlá el destinatario y el perfil.

B01 «Sin cuenta» → B01 «Cuenta sin sesión» → A02 «Correo» → A03 «Empresa por correo» → B01 «Aceptada por código» → B01 «Invitación por WhatsApp» → A02 «WhatsApp» → A03 «Empresa por WhatsApp» → B02 «Cambiaron ambos documentos» → A09 «Ir a Grupo Delta».

**Salida esperada.** La prueba identifica el método invitado. Resolver la invitación no acepta versiones pendientes. En producto comprobar una sola membresía.

**Referencia.** B01 · InvitationPage y LoginPage.

### E07 · Destinatario y vigencia

Contrastá otra cuenta, invitación vencida o sin vigencia, organización suspendida y canal ausente.

B01 «Sesión de otra persona» → B01 «Error al cerrar sesión» → B01 «Invitación vencida» → B01 «Enlace sin vigencia» → B01 «Organización suspendida» → B01 «Falta método personal» → B01 «WhatsApp no disponible» → A04 «Enlace vencido».

**Salida esperada.** No se concede acceso con otro contacto. Una sesión equivocada debe salir o volver a su espacio. Un retorno vencido exige reiniciar.

**Referencia.** B01 · InvitationPage y Google callback.

### E08 · Elegir otra organización

Elegí Norte, reabrí el selector y reintentá tras un fallo. Contrastá el cambio desde Grupo Delta.

B03 «Varias organizaciones» → B03 «Selector abierto» → B03 «Otra organización elegida» → B03 «Reabrir con Norte elegida» → B03 «Confirmar Norte desde Personal» → B03 «Error al entrar a Norte» → B03 «Confirmar Norte desde Personal» → B03 «Confirmar Norte desde Grupo Delta».

**Salida esperada.** La organización elegida se conserva. La pantalla de cambio nombra el destino antes de mostrar el recurso.

**Referencia.** B03 · OtherAccessPage y useSwitchAccess.

### E09 · Revocación y regreso personal

Revocá la membresía o el permiso en el guion. Repetí con destino personal y sesión vencida.

B03 «Destino ajeno o revocado» → B03 «Sin permiso sobre el recurso» → B04 «Desde la empresa» → B04 «Cambiando a Personal» → A09 «Ir a Personal» → B04 «Sesión vencida» → B04 «Recurso no disponible» → B04 «Sin permiso».

**Salida esperada.** Revalidar el recurso tras cada transición. Un rechazo no revela el dato, el historial ni el nombre de una organización ajena.

**Referencia.** B03 y B04 · AccessRoute y OtherAccessPage.

### E10 · Sin perfil alternativo

Contrastá la respuesta previa al ingreso con la pérdida de disponibilidad dentro de una organización.

A05 «Organización suspendida» → B05 «Suspendida» → A05 «Organización pendiente» → B05 «Pendiente de aprobación» → A05 «Organización cerrada» → B05 «Cerrada» → B05 «Sin espacio personal» → B05 «Sin otros perfiles» → B05 «Cerrando sesión» → A09 «Cerrar».

**Salida esperada.** No ofrecer Personal cuando falta. Sin otros perfiles, Salir debe seguir accesible. Comprobar limpieza real de sesión en producto.

**Referencia.** A05 y B05 · OrganizationUnavailablePage.

### E11 · Ingreso y proveedor opcional

Compará acceso personal y de empresa, sin Google, sin WhatsApp y solo correo. Volvé del proveedor con y sin cuenta.

D01 «Solo ingreso por correo» → A01 «Sin WhatsApp» → A01 «Sin Google» → A01 «Solo correo» → A02 «Sin WhatsApp» → A02 «Sin Google» → A04 «Volviendo» → A04 «Error de Google» → A04 «Sin cuenta personal» → A04 «Sin cuenta de empresa».

**Salida esperada.** El canal no decide el acceso. No mostrar la opción retirada en el estado correspondiente. El retorno fallido conserva una salida.

**Referencia.** A01–A04 · LoginPage y canales habilitados.

### E12 · Alta por WhatsApp y consentimiento

En cada alta elegí WhatsApp, seguí sin aceptar, marcá el acuerdo y volvé a continuar.

A10 «WhatsApp» → A10 «Falta aceptar» → A11 «WhatsApp» → A12 «WhatsApp» → A12 «Falta aceptar» → A13 «WhatsApp».

**Salida esperada.** El primer intento debe pedir consentimiento conservando canal y número. El segundo debe llevar al mismo destino por WhatsApp.

**Referencia.** A10 y A12 · SignupPage y BusinessSignupPage. Ver [H02](#h02).

### E13 · Código incompleto, vencido o usado

Intentá seguir con menos de seis cifras. Compará el error con vencimiento, agotamiento y reenvío.

A03 «Incompleto» → A03 «Vencido» → A03 «Ya usado» → A03 «Reenvío habilitado» → A03 «Reenviado» → A11 «Incompleto» → A11 «Ya usado» → A13 «Incompleto» → A13 «Sin intentos» → A18 «Incompleto» → C04 «Código incompleto» → C04 «Código usado» → C04 «Sin intentos».

**Salida esperada.** Un código parcial no puede mostrar éxito. Al reenviar, separar el acuse y la nueva verificación. El rechazo del anterior requiere prueba con servicio.

**Referencia.** A03, A11, A13, A18 y C04 · AuthCodeStep y AddLoginMethodDialog. Ver [H01](#h01).

### E14 · Alta de organización

Revisá dirección reservada, dirección ocupada, dato fiscal y aprobación pendiente. Contrastá alta inmediata y límite.

A12 «Correo» → A13 «Correo» → A14 «Comprobando dirección» → A14 «Dirección reservada» → A14 «Dirección ocupada» → A14 «CUIT inválido» → A14 «Disponible» → A15 «Lista» → A15 «Espera aprobación» → A15 «Aprobación sin correo» → A15 «Límite alcanzado».

**Salida esperada.** El acuse de solicitud no habilita el espacio. La disponibilidad del subdominio no crea acceso por sí sola.

**Referencia.** A14 y A15 · BusinessSignupPage y V2D.

### E15 · Límites y espera

Revisá la acción principal durante envío, espera y verificación. Compará límite de red con falta de cupo.

A01 «Esperá para reenviar» → A01 «Demasiados pedidos» → A01 «Límite de red» → A01 «Enviando» → A03 «Verificando» → A11 «Verificando» → A13 «Verificando» → A18 «Verificando» → C03 «Enviando código» → C03 «Cupo de envíos agotado» → C04 «Verificando» → C04 «Sin cupo de reenvío».

**Salida esperada.** Evitar un segundo envío mientras el primero está pendiente. Verificar con reloj real, recarga y doble toque al implementar.

**Referencia.** A y C · AuthCodeStep y AddLoginMethodDialog.

### E16 · Las cuatro combinaciones de contacto

En grupos de cuatro, recorré correo a correo, correo a número, número a correo y número a número.

A16 «Correo» → A17 «Correo» → A18 «Correo» → A19 «Correo» → A16 «Correo» → A17 «WhatsApp» → A18 «WhatsApp» → A19 «WhatsApp» → A16 «WhatsApp» → A17 «Correo» → A18 «Correo» → A19 «Correo» → A16 «WhatsApp» → A17 «WhatsApp» → A18 «WhatsApp» → A19 «WhatsApp».

**Salida esperada.** El contacto anterior identifica la cuenta. Solo se prueba el nuevo. El acuse confirma revisión humana pendiente, sin iniciar sesión.

**Referencia.** A16–A19 · RecoverAccountPage y revisión V2D.

### E17 · Reintentar sin repetir la prueba

Cambiá de destino. Después de verificar, simulá una falla de presentación y reintentá.

A17 «Correo repetido» → A17 «Número ocupado» → A18 «WhatsApp» → A17 «Correo» → A18 «Error al presentar» → A19 «Correo».

**Salida esperada.** Cambiar el contacto invalida la prueba previa. Reintentar el mismo pedido conserva la prueba vigente sin pedir otro código.

**Referencia.** A17 y A18 · RecoverAccountPage.

### E18 · Operador exclusivo de Plataforma

Separá autenticador, respaldo de un uso y configuración inicial. Intentá avanzar con datos incompletos y sin confirmar guardado.

A05 «Solo Plataforma» → A06 «Autenticador» → A06 «Respaldo» → A06 «Respaldo incompleto» → A06 «Respaldo usado» → A07 «Configuración» → A07 «Incompleto» → A07 «Activando» → A08 «Guardar» → A08 «Error al copiar» → A08 «Guardados» → A08 «Entrando».

**Salida esperada.** No mezclar este respaldo con recuperación de la cuenta. Bloquear avances incompletos y exigir confirmación de guardado.

**Referencia.** A06–A08 · segundo factor de Plataforma. Ver [H01](#h01).

### E19 · Titularidad, cierre y cancelación

Simulá bloqueo por único Dueño, incluso en una suspendida. Contrastá el plazo al solicitar y al ingresar otra vez.

C02 «Única persona con rol Dueño» → C06 «Única persona con rol Dueño» → C06 «Varias organizaciones a cargo» → C06 «Bloqueo de un módulo» → C06 «Confirmar con motivo» → C06 «Sesiones cerradas» → A09 «Cierre por borrado» → A05 «Cuenta por borrar» → A05 «Error al cancelar» → C06 «Plazo de cancelación vencido» → C06 «Cuenta suspendida».

**Salida esperada.** Un único vencimiento debe acompañar la misma solicitud. La cancelación requiere una acción explícita antes de vencer.

**Referencia.** C06 y A05 · AccountDeletionDialog y DeletionRequestedPage. Ver [H05](#h05).

### E20 · Aviso de respaldo sin WhatsApp

Abrí el aviso que solo propone correo y continuá hasta la cuenta y el alta del método.

C01 «Con aviso de respaldo» → C09 «Sin WhatsApp» → C02 «Sin método propio» → C03 «Solo correo» → C04 «Correo» → C02 «Se agregó el correo» → C09 «Método propio verificado».

**Salida esperada.** La indisponibilidad del canal debe mantenerse durante todo el recorrido. Leer el aviso no lo resuelve.

**Referencia.** C09 · NotificationBell, AccountPage y N1. Ver [H03](#h03).

### E21 · Método pendiente y acceso propio

Compará el estado leído y el resuelto. Revisá los métodos antes y después de agregar un correo. Intentá quitar un teléfono pendiente.

C09 «Aviso sin leer» → C02 «Sin método propio» → C09 «Leído y todavía pendiente» → C02 «Sin método propio» → C03 «Correo» → C04 «Correo» → C02 «Se agregó el correo» → C05 «Pendiente sin verificar» → C05 «Quitar WhatsApp» → C05 «Último método disponible» → C05 «Último método propio» → C05 «Correo administrado».

**Salida esperada.** Conservar el inventario real de métodos y su verificación. Nunca presentar una verificación como consecuencia de quitar un pendiente.

**Referencia.** C02–C05 · LoginMethodsTable y ChangeLoginMethodDialog. Ver [H04](#h04).

### E22 · Asistente y cambio de acceso

Revisá adjunto, consulta de cuenta, mensajes y vínculo a una empresa. Cambiá de perfil y regresá sin permiso.

C07 «Con adjuntos» → C07 «Respuesta» → C07 «Con mensajes de empresas» → C07 «Mis organizaciones» → C08 «Varias organizaciones» → B03 «Organización indicada en el enlace» → A09 «Ir a Grupo Delta» → B04 «Desde la empresa» → C07 «Sin permiso o módulo retirado».

**Salida esperada.** El destino revalida el acceso. No trasladar historial, archivos ni propuestas. La maqueta no autoriza automatizaciones ni MCP.

**Referencia.** C07 · AssistantHome, V3A, B03 y B04.

### E23 · Datos y concurrencia

Simulá cambios en otra sesión y separá el vínculo de chat del número de ingreso. Revisá la exportación prevista.

C02 «Cambios sin guardar» → C02 «Conflicto de versión» → C02 «Descartar al salir» → C02 «Chats con empresas» → C02 «Chat vinculado» → C02 «Exportar mis datos» → C02 «Sin correo verificado» → C02 «Enlace vencido» → C02 «Otra cuenta» → C05 «Cambio simultáneo» → C07 «Cambio simultáneo».

**Salida esperada.** Releer antes de repetir una modificación. No presentar el diseño de exportación como ruta disponible. El vínculo de chat no verifica el teléfono.

**Referencia.** C02, C05 y C07 · AccountProfileForm, V3A y Asistente.

### E24 · Navegación, lectura y foco

Compará los cuatro anchos, el menú, los textos extensos, el último control y la salida con Escape. Repetí a escala real.

D01 «Menú de secciones» → D02 «Menú y sección activa» → D02 «Nombre y dirección largos» → D03 «Datos extensos» → D04 «Documento extenso» → D04 «Fin del documento» → A14 «Falta primera empresa» → B01 «Correo largo» → C02 «Cambios sin guardar» → C07 «Historial abierto» → C08 «Varias organizaciones».

**Salida esperada.** El foco debe permanecer en el contexto correcto y regresar al disparador al cerrar. Revisar teclado virtual y lector en producto.

**Referencia.** V1E · capítulos 01, 02, 05, 11 y 12. Ver [H09](#h09).

## Verificaciones pendientes en producto

- **Identidad.** Código anterior tras reenvío, vencimiento, reloj, doble toque, cambio de contacto, recarga, Google y regreso desde otra pestaña. Verificar que una invitación no otorgue un acceso adicional ni acepte documentos por cuenta de la persona. Repetir con operador exclusivo.
- **Cuenta.** Dos sesiones con cambio simultáneo, último método propio y disponible, titularidad en una organización suspendida, cancelación explícita y cierre de sesiones. La exportación de C02 sigue sin ruta.
- **Integraciones.** Retirar WhatsApp, Google y Asistente. Verificar aviso de respaldo en N1 y chats personales en V3A. Al cambiar de acceso limpiar conversaciones, archivos, propuestas y avisos. Comprobar permiso efectivo al abrir el recurso y ausencia de delegación implícita a Asistente y MCP.
- **Sitio.** Probar host no publicado, retiro entre consulta y apertura, revalidación de logo, cultura y versión legal, regreso permitido y consulta paginada con respuestas desordenadas. Comparar ficha pública con la vista previa de Organización de V2C.
- **Accesibilidad.** Tabulación completa, foco visible y retorno, lector de pantalla, zoom, teclado móvil, pegado y autocompletado de códigos, textos largos y traducciones ES/EN.

V6 mantiene su alcance propio. La revisión de V5E no incorpora nuevas unidades de V6 ni habilita programación.
