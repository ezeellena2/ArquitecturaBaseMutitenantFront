# V7A · Cuatro diseños, cuatro anchos

[Índice](README.md) · [Patrones](variantes.md) · [Pruebas](pruebas.md) · [Usuarios](piloto.md)

## Qué pertenece al tema

Las muestras proceden del [CSS del front](../../../../src/index.css) y del [contrato de tema](../../../architecture/tema.md). Los colores de esta tabla permiten comprobar la referencia. En la implementación se consumen las variables semánticas del ámbito, sin copiar colores a componentes. El mismo acceso, permisos, idioma, versión y conjunto de datos deben producir las mismas decisiones.

| Diseño | Identificador | Acción y tono suave | Portada y detalle | Marco y comprobación distintiva |
| --- | --- | --- | --- | --- |
| Genérico | `generico` | #00695e / #e5f0ef | #072e35 / #84e3ce | Lateral grafito y marco claro. Distinguir estado satisfactorio de acción principal incluso cuando ambos parezcan verdes |
| Nexobyte | `nexobyte` | #476d09 / #eef6db | #0a1a12 / #a3ce31 | Lateral verde oscuro, logotipo de 15 rem. Mantener contraste en fila activa, foco y textos secundarios |
| Tower Travel | `tower-travel` | #163675 / #e6ecff | #0d1c48 / #ed287d | Lateral azul, logotipo de 11 rem. Diferenciar acento de portada, selección y estado peligroso |
| Del Sud | `del-sud` | #00529a / #e1f6fe | #003767 / #19c2d8 | Lateral claro, cabecera azul y logotipo de 11,5 rem. Comprobar texto inverso, aviso, ayuda y menú de cuenta dentro de la cabecera |

En [BrandProvider](../../../../src/layouts/BrandProvider.tsx) la elección por URL se resuelve en el ingreso personal y de empresa. La pestaña conserva solo el identificador. Probar marca no admitida con y sin preferencia previa, historial y pestaña independiente. Verificar el host público por separado. No sobrescribir la identidad del sitio de la organización con el tema elegido para el panel.

## Matriz de aceptación visual

Los códigos de celda identifican pruebas futuras. Se compara la tarea con la misma identidad y estado, usando vista redistribuida. Las dos dimensiones intermedias y mínimas son anchos de ensayo. Las alturas de 900 y 844 para esos ensayos son referencias de planificación. Añadir altura reducida, teclado virtual y zona segura en el control físico.

| Marca | 1440 × 900 | 768 × 900 | 390 × 844 | 320 × 844 |
| --- | --- | --- | --- | --- |
| Genérico | G14 · Jerarquía, tabla y acciones | G76 · Columnas y panel abierto | G39 · Tarjeta, estado y retorno | G32 · Cinco destinos y texto largo |
| Nexobyte | N14 · Contraste de selección y logo | N76 · Menú y cabecera sin choque | N39 · Ayuda y estado sin depender del verde | N32 · Foco, indicador y Más |
| Tower Travel | T14 · Portada, navegación y peligro | T76 · Filtros y contador | T39 · Menú, etiqueta y advertencia | T32 · Límite de ancho y logo |
| Del Sud | D14 · Lateral claro y barra inversa | D76 · Panel y menú sobre cabecera | D39 · Iconos, textos e insignias | D32 · Retorno, Más y controles contiguos |

**Cada celda incluye** título y contexto, estado, acción principal y secundarias, ayudas, texto largo, ausencia de desplazamiento horizontal del documento, destino, uso por teclado y recuperación del foco. El punto distintivo de cada celda es adicional. Para cortes de estructura repetir 767 → 768 y 1023 → 1024 en ambas direcciones. Comparar a 768 la distribución de tablet con todas las columnas previstas y a 320 la de 390 con reflujo. Inspeccionar tanto puntero fino como táctil. La escala compacta de escritorio depende del medio de entrada.

## Cómo reproducir la misma prueba

1. Elegir la pareja y opción de [Tareas](tareas.md). Cuando el ejemplo cambie de actor, definir dos sesiones ficticias separadas. Registrar ingreso, empresa, permisos efectivos, módulos, idioma, zona, hora fija y consulta. Toda respuesta debe tener simulación explícita.
2. Abrir la vista anterior y la candidata con esos datos. Esperar carga de fuente, fin de estado transitorio previsto y dato correcto, sin pausas arbitrarias. Evitar que la animación o el reloj decidan el resultado. En casos de carga, mantener pendiente solo la respuesta bajo prueba.
3. Para el piloto contrastar los 29 estados aprobados en las cuatro marcas y los dos tamaños principales. Son 232 presentaciones de referencia. En 320 y 768 repetir los 29 al incorporar el piloto. El cruce completo suma 464 presentaciones en español. En inglés repetir por lo menos lista, invitación incierta, ficha de solo lectura y último dueño en las dieciséis celdas, otras 64 comprobaciones de legibilidad y operación. No se deduce de esto una aprobación de traducciones.
4. En cada tarea posterior cruzar el recorrido crítico y los estados de riesgo de la entrega con las dieciséis celdas. Conservar idioma y marca como dimensiones independientes. Validar los textos en ambos idiomas con la prueba de traducciones y controles de desborde.
5. Comparar identidad de acciones, jerarquía, datos requeridos, accesibilidad, foco, recorte y destino. Un cambio de número o selección por datos distintos invalida el cotejo de esa celda. Igualar la muestra antes de atribuir la diferencia al diseño.

## Qué bloquea el avance

- Texto normal con contraste inferior a 4,5 a 1, selección o borde necesario que no alcance 3 a 1 según Tema, foco perdido, interacción solo por color o una violación de axe. Revisar también texto sobre fondos combinados y estados de error.
- Documento más ancho que la ventana. En I01 la referencia fallida es 347 px sobre 320 en Consultas de Plataforma. Verificar los cinco nombres y destinos con contador y con zoom. No vale esconder el desborde.
- Área de activación inferior a 44 × 44 px, solapamiento o gesto aplicado a otro elemento. Verificar el centro, los cuatro lados y las cuatro esquinas dentro del área. Comprobar qué callback recibió el gesto en datos ficticios. Un hijo, una etiqueta o un envoltorio delegado pueden participar en el mismo objetivo.
- Cambio de acceso, ruta, acción, datos enviados, posición de la tarea o borrador al cambiar tema. La experiencia previa y la variante deben conservar el resultado de negocio.
- Vista que revela una operación sin permiso, mezcla organizaciones, dispara una escritura al montar o muestra como confirmada una operación incierta. Estos defectos requieren detener la extensión de la variante.

**Evidencia mínima de una diferencia.** Identificador de tarea, opción, celda, idioma, estado de autorización, paso exacto, valor observado y esperado, responsable y prueba dirigida. Capturas, registros de diagnóstico y resultados temporales quedan fuera de Git. La evidencia de galería no sustituye el control con tecnología de asistencia y teléfono físico.
