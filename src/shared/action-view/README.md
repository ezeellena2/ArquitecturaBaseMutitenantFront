# Probar la tarjeta con dobles

Usá `ActionView.test.tsx` y `ActionField.test.tsx` con los proveedores de prueba. El componente no está montado en la aplicación. Todavía no se puede confirmar desde el cliente externo.

1. Entregá la propuesta autorizada y los textos del idioma activo. En Invitar, omití Dueño de las opciones y dejá el rol vacío con el motivo si se pidió. Elegir de nuevo la misma empresa debe conservar sus roles. Al cambiarla o elegir Ninguna, aplicá también `clear` y reemplazá las opciones dependientes.
2. En Editar rol, compará el nombre con y sin `before`. Comprobá que los permisos que se agregan se distingan de los que se quitan. En Quitar, pasá `destructive` desde la definición y el título de las consecuencias en `messages.detailsTitle`.
3. Pasá cada ejemplo por Preparada, Revisar, Enviando, Hecha, No puede y Sin confirmar. Comprobá que Revisar cambios solo pide otra revisión, que una espera impide repetirla y que una revocación retira el contenido. Un resultado incierto nunca permite reenviar.
4. A 320 y 720 píxeles recorré los controles con Tab y usá Enter para abrir la aplicación simulada. Registrá las intenciones con un doble. No envíes pedidos ni uses credenciales.
5. Con referencias simuladas, comprobá que el importe use la precisión de su moneda y que las filas y los cambios muestren teléfonos y datos fiscales con el formato correspondiente. Probá también sin la referencia fiscal. El número sin máscara debe quedar oculto.

El adaptador conserva el borrador y entrega referencias, traducciones y datos ya autorizados para la revisión vigente. Al cambiar de propuesta o de acceso debe desmontar la anterior, descartar selecciones y respuestas anteriores y pedir otra revisión. Nunca pasa comprobantes a la tarjeta.

## Casos de edición

- En una edición sin cambio de empresa, pasá Norte en `controls.company.selected`. El selector y los roles deben usar la misma empresa. Probá también una baja explícita, una referencia sin resolver y una empresa con error o duda. En esos casos los roles quedan bloqueados.
- Entregá en `selected` los permisos iniciales con sus nombres autorizados. Agregar uno vigente o quitar uno ausente no debe aparecer como cambio. Al quitar uno vigente por identificador debe verse su nombre.
- Agregá a una fila una columna de tipo desconocido. Tanto con valor como con `null` debe rechazarse la fila entera.

## Datos que debe entregar el adaptador

- En Invitar, indicá «Ninguno» en `noneLabel` cuando ya se conoce la selección de roles y está vacía. Comprobá que se lea el motivo si se rechazó el rol solicitado. Una selección pendiente de resolver no equivale a una lista vacía.
- Para Quitar, usá `target.label` como nombre autorizado y `target.detail` para distinguir personas con el mismo nombre. Si solo se recibieron empresas, usá los rótulos «Persona» y «Empresas». Si el área entrega un detalle ya rotulado en varias líneas, conservá el texto y omití el segundo rótulo. K1 no incluye un campo de correo separado. Nunca deduzcas un correo ni uses un identificador para completar el detalle.
- Probá los tres ejemplos con rechazo definitivo antes del envío y ante un segundo pedido de permiso. Deben indicar que no se guardaron cambios y ofrecer abrir la aplicación. Si pudo haber efecto, entregá `unconfirmed`. En ese caso solo corresponde orientar a la persona para que compruebe el resultado.
