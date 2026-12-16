# Estudio de diseño · Multitenant

Herramienta local del front para consultar el lienzo, diseñar variantes y preparar fuentes nuevas. Usa las dependencias del front. Desde la raíz de este repositorio ejecutá `npm run estudio` y abrí [el Estudio](http://127.0.0.1:4179/). Para otro puerto usá `npm run estudio -- 4180`. Si falta el navegador de pruebas para PNG, instalalo con `npx --yes playwright install chromium`. Cerrá el servidor con Ctrl+C. No hace falta levantar la aplicación, Aspire o una cuenta de Claude.

## Recorrido corto

1. Abrí [la bandeja N1](http://127.0.0.1:4179/?tablero=NT-Bandeja&marca=generico). Con **Probar** buscá S-082 y probá el menú de una fila. Esc vuelve al lienzo. La muestra no envía ni persiste avisos.
2. Abrí [la comparación de teléfono](http://127.0.0.1:4179/?tablero=M-NT-Bandeja&marca=tower-travel&comparar=M-Campana-25). A muestra la referencia y B la selección. En el inspector podés cambiar el tablero y la marca de A. El selector superior cambia B.
3. En Biblioteca elegí un lienzo y su página, o buscá en todos por título o identificador sin extensión. El selector de dispositivo filtra la lista. Tocá Teléfono o Escritorio cuando haya una pareja con el prefijo M-. En las copias el salto lleva a la referencia del otro tamaño.
4. Arrastrá el fondo, usá la rueda para acercarte al puntero, el porcentaje para tamaño real y Ajustar para centrar. Mapa encuadra la página. Los tableros pequeños aparecen como referencias hasta acercarse. Se mantienen hasta ocho marcos activos. Arrastrá el título de un tablero para moverlo, sin alterar la fuente.
5. Estados permite cambiar los valores declarados en `data-props`. Probar activa los controles del prototipo y sigue enlaces internos disponibles. Recorridos lee las guías de `docs/design/recorridos`. Se puede avanzar paso a paso con las flechas. Cuando el estado antiguo ya no existe, el visor lo avisa.
6. **Nuevo** crea un lienzo local desde la selección. Duplicar suma copias a páginas de ese lienzo. El signo + de página toma la selección como punto de partida. Editar texto cambia las apariciones del texto exacto en la vista. Comentá tocando un punto, revisá o resolvé desde el inspector. Los cambios del editor son capas locales, incluso sobre una fuente histórica. Para agregar estructura o comportamiento usá las fuentes editables.
7. Exportá la pantalla seleccionada como HTML con sus recursos base incrustados o como PNG a sus medidas. Exportá el lienzo como JSON del Estudio para continuar en otro navegador con las mismas fuentes. Importar crea copias con ids nuevos y revisión pendiente. El JSON no reemplaza los manifiestos de Claude. Los cambios de la sesión interactiva dentro del tablero se reinician al volver a renderizar.

## Datos y límites

El servidor escucha en la interfaz local, lee los originales y entrega los tableros en marcos aislados. No hay sincronización externa ni escritura desde el servidor en los repositorios. El navegador conserva copias, posiciones, textos, anotaciones y revisión por origen y puerto. El historial de deshacer dura la sesión. Exportá antes de borrar datos del navegador. Los cambios simultáneos en dos pestañas pueden sobrescribirse. Usá solo datos ficticios. Un HTML descargado conserva el código del prototipo y requiere fuentes de confianza.

Original usa la composición histórica. Las variantes leen los tokens de `src/index.css`, los nombres en español y los recursos de `public/brands`. El adaptador de clases de `marcas.css` aproxima el aspecto actual. Un tablero con medidas fijas conserva su geometría. Revisá contra la aplicación real los elementos particulares, colores fijos y comportamiento adaptable. La aprobación local corresponde al diseño y marca indicados. No publica en Claude, no modifica el estado de las etapas ni sustituye la decisión de producto.

## Crear fuentes versionables

Usá la [skill de diseño](../../../ArquitecturaBaseMutitenant/.agents/skills/diseno-multitenant/SKILL.md) y la [guía del lienzo](../../docs/design/lienzo/README.md). El generador copia una pareja a una carpeta nueva de `docs/design/estudio`. Rechaza nombres ocupados. Ejemplo desde el front para una propuesta con identificador libre.

```sh
node scripts/estudio-diseno/crear.mjs Usuarios Mi-Propuesta "Mi propuesta"
```

Adaptá ambos archivos, las notas y el manifiesto antes de presentarlos. Las rutas a los recursos compartidos se mantienen relativas al proyecto. Para más tableros de la misma página, conservá un solo manifiesto, ids únicos, coordenadas y medidas. Reiniciá el servidor tras cambiar fuentes o tokens. El catálogo descubre automáticamente cada `docs/design/estudio/<id>/canvas.json`, separado de `docs/design/lienzo/canvas*.json`. Git versiona estas fuentes, con sus revisiones y diferencias. La promoción a Diseño, la incorporación a los recorridos de etapa y la publicación son pasos explícitos.

## Comprobaciones

- `node --test scripts/estudio-diseno/*.test.mjs` verifica catálogo, estados, marcas y creación sin pisar diseños.
- `node scripts/estudio-diseno/prueba.mjs` usa Chromium con un puerto efímero y un perfil descartable para el recorrido del editor.
- `node scripts/estudio-diseno/inventario.mjs NT-Bandeja M-NT-Bandeja` comprueba el montaje de las fuentes pedidas. Sin argumentos recorre la biblioteca. Es un control de contenido, separado de la revisión visual.
