# V5A · Ingreso, registro y recuperación de cuenta

**Aprobación visual del 18/12/2026.** Las 19 parejas de Genérico, Nexobyte, Tower Travel y Del Sud conservan los estados presentados. El Estudio ofrece 172 pasos en cada tamaño. Las fuentes originales siguen disponibles.

[Inventario V5](../inventario-v5.md#v5a) · [Escritorio](../../recorridos/v5a-escritorio.json) · [Celular](../../recorridos/v5a-telefono.json) · [V1E](../V1E-Sistema/guia.md)

Elegí Recorridos → V5A o abrí una pareja por su identificador. Usá el selector de marca del Estudio y el panel de estados para cambiar de ejemplo. El selector del interior, el idioma, los vínculos de salida y los datos de los formularios son demostrativos. Los casos de espera permanecen detenidos. No hay códigos utilizables, accesos ni envíos reales.

| Pasos | Tarea | Escritorio y celular | Contexto | Control de aceptación |
| --- | --- | --- | --- | --- |
| 1–14 | Ingreso personal | [V5A-A01](V5A-A01.dc.html) · [M-V5A-A01](M-V5A-A01.dc.html) | Persona · método vinculado | Entrar con el método vinculado. Cambiá de acceso antes de pedir el código. |
| 15–24 | Ingreso de empresa | [V5A-A02](V5A-A02.dc.html) · [M-V5A-A02](M-V5A-A02.dc.html) | Empresa · pertenencia vigente | Usá el contacto de la invitación. Una misma cuenta puede tener dos accesos separados. |
| 25–37 | Confirmar el ingreso | [V5A-A03](V5A-A03.dc.html) · [M-V5A-A03](M-V5A-A03.dc.html) | Destino y finalidad del desafío | Comprobá el canal, el acceso y la espera. Un código vencido o usado exige uno nuevo. |
| 38–42 | Volver de Google | [V5A-A04](V5A-A04.dc.html) · [M-V5A-A04](M-V5A-A04.dc.html) | Retorno de Google · sin alta implícita | La vuelta del proveedor conserva el acceso de origen. Un correo sin vínculo no crea una cuenta por sí solo. |
| 43–52 | Acceso restringido | [V5A-A05](V5A-A05.dc.html) · [M-V5A-A05](M-V5A-A05.dc.html) | Estado de cuenta o pertenencia | Revisá las salidas de cada situación. Entrar como persona nunca reactiva la pertenencia a una organización. |
| 53–60 | Segundo factor | [V5A-A06](V5A-A06.dc.html) · [M-V5A-A06](M-V5A-A06.dc.html) | Solo operador identificado | Solo el operador identificado llega a este paso. Puede alternar entre autenticador y respaldo de un solo uso. |
| 61–65 | Vincular autenticador | [V5A-A07](V5A-A07.dc.html) · [M-V5A-A07](M-V5A-A07.dc.html) | Primer acceso de operador | Primer ingreso del operador. Revisá la alternativa manual en un único celular y la validación antes de activar. |
| 66–71 | Guardar códigos | [V5A-A08](V5A-A08.dc.html) · [M-V5A-A08](M-V5A-A08.dc.html) | Confirmación de guardado | La confirmación explícita habilita continuar. En esta muestra los códigos están ocultos y no se descargan ni copian. |
| 72–77 | Transiciones de sesión | [V5A-A09](V5A-A09.dc.html) · [M-V5A-A09](M-V5A-A09.dc.html) | Transición sin datos anteriores | Durante el cambio no quedan datos del acceso anterior. La salida por borrado es distinta del cierre voluntario. |
| 78–89 | Crear cuenta personal | [V5A-A10](V5A-A10.dc.html) · [M-V5A-A10](M-V5A-A10.dc.html) | Registro personal habilitado | Aceptá los documentos vigentes antes de usar Google o solicitar un código. Si el contacto ya existe, volvé a ingresar. |
| 90–100 | Verificar la cuenta | [V5A-A11](V5A-A11.dc.html) · [M-V5A-A11](M-V5A-A11.dc.html) | Prueba de contacto personal | Confirmar el canal crea el acceso personal. No se pide la primera empresa ni se conceden permisos de gestión. |
| 101–110 | Registrar empresa | [V5A-A12](V5A-A12.dc.html) · [M-V5A-A12](M-V5A-A12.dc.html) | Registro empresarial habilitado | Separá registro de empresa de ingreso por invitación. Confirmá los términos también con Google. |
| 111–121 | Verificar el contacto | [V5A-A13](V5A-A13.dc.html) · [M-V5A-A13](M-V5A-A13.dc.html) | Prueba del solicitante | Probar el contacto permite continuar con la organización. Todavía no se creó una empresa. |
| 122–132 | Organización y empresa | [V5A-A14](V5A-A14.dc.html) · [M-V5A-A14](M-V5A-A14.dc.html) | Dirección disponible y cupo | Diferenciá nombre, dirección pública y primera empresa. Revisá el CUIT cuando el tipo esté disponible y el error de carrera al crear. |
| 133–138 | Resultado del alta | [V5A-A15](V5A-A15.dc.html) · [M-V5A-A15](M-V5A-A15.dc.html) | Aprobación según política | La aprobación manual no habilita el espacio. Comprobá el resultado sin correo y el límite del titular. |
| 139–147 | Contacto anterior | [V5A-A16](V5A-A16.dc.html) · [M-V5A-A16](M-V5A-A16.dc.html) | Titular sin sesión | Identificá el método anterior. Este paso no manda un código al contacto perdido. |
| 148–158 | Contacto nuevo | [V5A-A17](V5A-A17.dc.html) · [M-V5A-A17](M-V5A-A17.dc.html) | Contacto distinto y disponible | Elegí un destino nuevo bajo tu control. Se puede cambiar de canal. Revisá repetido y ocupado por separado. |
| 159–170 | Verificar el nuevo contacto | [V5A-A18](V5A-A18.dc.html) · [M-V5A-A18](M-V5A-A18.dc.html) | Prueba del nuevo contacto | El código va solo al método nuevo. Si falla el envío del pedido después de verificar, se reintenta con esa prueba vigente. |
| 171–172 | Pedido recibido | [V5A-A19](V5A-A19.dc.html) · [M-V5A-A19](M-V5A-A19.dc.html) | Revisión humana pendiente | La recepción deja el caso en revisión por un operador. Todavía no cambió el método ni se inició sesión. |

## Cruces y pendientes

A01–A05 y A09 enlazan con invitación, consentimiento, cambio de acceso y organización no disponible de V5B. Al recuperar la cuenta se prueba el contacto nuevo. No se cambia el método hasta la decisión de Plataforma. El respaldo del segundo factor corresponde al operador. Los métodos de Mi cuenta se revisan en V5C.

La decisión cubre la apariencia de las portadas, el marco móvil sin foto y los estados de ejemplo. La implementación deberá verificar ES/EN, lector, teclado virtual, pegado de códigos, respuestas desordenadas, límites reales y retorno del proveedor. El consentimiento y los desafíos se vuelven a validar en servidor.
