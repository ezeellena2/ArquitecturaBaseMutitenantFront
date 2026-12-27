# MO · Marca de cada organización

**Aprobación del 26/12/2026.** Ezequiel aprobó los cinco pares de la primera entrega: `MO-Editor`, `MO-Contraste`, `MO-Volver`, `MO-DosMarcas` y `MO-Canales`, en escritorio y teléfono. El [manifiesto](canvas.json) guarda la huella de cada uno. Los siete pares comparten `escenas.js`: al tocar uno sin aprobar cambia la huella de todos, así que antes de renovarla hay que comprobar que las capturas de los aprobados queden idénticas. El mismo día aprobó también que, con un color casi negro, los enlaces vayan subrayados, porque no se distinguen de los textos: se ve en `MO-Contraste`, «Acento que no se ve» y «Encabezados oscuros». **En la vista previa manda la app, no el dibujo:** los nombres del listado están con el color de la marca y en la app van en el de los textos. `MO-Imagenes` y `MO-Publico` siguen sin aprobar: se aprueban antes de su entrega. Son para KAN-806 (decisiones 293 y 294). La especificación y el plan están en [docs/plans/marca](../../../../../ArquitecturaBaseMutitenant/docs/plans/marca/README.md) del back.

Partí del aspecto de hoy, después del rediseño: las medidas salen de la app real (Configuración, Usuarios, Página pública y Asistente) a 1440 y 390. La referencia de producto es [marca por empresa](../../../../../ArquitecturaBaseFront/docs/design/marca-por-empresa.md) de ArquitecturaBase, redibujada: allá la instalación es de una sola empresa.

## Las láminas

Una por tema. Se abren con el Estudio andando ([cómo](#para-probar)); en el teléfono, el mismo nombre con `M-` adelante. La 5 y la 6 faltan aprobar.

| Lámina | Qué mirar | Entrega |
|---|---|---|
| [1 · Colores y letra](http://127.0.0.1:4231/?tablero=MO-Editor&marca=generico) | El editor, los ejemplos, «Más colores», la letra, solo lectura y el cambio de otra persona | Primera |
| [2 · Que siempre se lea bien](http://127.0.0.1:4231/?tablero=MO-Contraste&marca=generico) | Qué hace la app con un amarillo, un acento que se pierde o un encabezado oscuro, y cómo lo dice | Primera |
| [3 · Volver atrás](http://127.0.0.1:4231/?tablero=MO-Volver&marca=generico) | La de fábrica, una anterior, deshacer, un ejemplo que tapa lo que había elegido y salir sin guardar | Primera |
| [4 · La misma aplicación con dos marcas](http://127.0.0.1:4231/?tablero=MO-DosMarcas&marca=generico) | Aurora, Andina, la de fábrica y cuatro a la vez | Primera, con el logo de la segunda |
| [5 · Logo e ícono](http://127.0.0.1:4231/?tablero=MO-Imagenes&marca=generico) | Subir, logo oscuro en menú oscuro, logo cuadrado, archivo que no sirve, quitar, volver al anterior y borrarlo | Segunda |
| [6 · Página pública, correo y PDF](http://127.0.0.1:4231/?tablero=MO-Publico&marca=generico) | La página, el correo de una regla con logo oscuro y con logo claro, el PDF, y el logo en Página pública con y sin permiso | Tercera; el logo en Página pública, segunda |
| [7 · Pedirlo por chat](http://127.0.0.1:4231/?tablero=MO-Canales&marca=generico) | Las mismas preguntas en el Asistente, por WhatsApp y desde un programa conectado | Primera |

## Para probar

Desde el front, `node scripts/estudio-diseno/servidor.mjs 4231` y abrí [el editor en escritorio](http://127.0.0.1:4231/?tablero=MO-Editor&marca=generico) o [en teléfono](http://127.0.0.1:4231/?tablero=M-MO-Editor&marca=generico). Con **Probar** el editor funciona: elegí cualquier color, mirá la vista previa, guardá, deshacé o usá una versión anterior. Nada se guarda. En **Estados** están las 46 situaciones y en **Recorridos**, los dos de Marca.

- El selector de marca del Estudio no cambia estos tableros: cada uno muestra las suyas.
- La lista de letras se ve en Inter salvo Public Sans, porque al dibujarla las otras no estaban en el proyecto. En la app cada nombre va con su letra, y los números de Poppins, con la de Inter.
- Los recuadros con línea de puntos («Sin el ajuste se vería así» y «Muestra para comparar») son para aprobar y no van en la pantalla.
- El ícono de IA de la barra de arriba lo agrega Base de IA en todas las pantallas. Acá no está.
- Por WhatsApp y desde un programa conectado, cómo queda se cuenta por escrito y con el enlace a la app. La foto dibujada en `MO-Canales` no va (Ezequiel, 26/12/2026).
- El correo es el de una regla de un formulario, como sale hoy: lo manda la aplicación y no lleva botón. La invitación no cambia.
- Los logos de Aurora, Andina y Grupo Delta son inventados.

## La regla de colores

`escenas.js` trae, entre `<regla>` y `</regla>`, la cuenta que convierte lo que la persona elige en lo que pinta la app. Es el prototipo que se probó sobre pantallas reales y la fuente de `docs/contracts/brand-palette.json` en el back, que trae también los 22 pares de contraste. No es código del producto: al programar se escribe en cada repo y se compara con esos casos.

Las pruebas están en `pruebas/` y se corren desde la carpeta del front:

| Prueba | Qué hace |
|---|---|
| `node docs/design/estudio/MO-Marca/pruebas/contraste.mjs` | Pinta quince pantallas de la app real, a 1440 y 390, con doce marcas difíciles, y mide cada texto. Con un color casi negro, mira además que ningún enlace se distinga solo por el color y que no se subraya nada más. Usa la app que deja compilada `scripts/estudio-diseno/matriz-cierre.mjs` al correr sin `--no-build`. Tarda alrededor de un minuto. Con la PC cargada las páginas vencen al abrirse: `contraste.mjs todas 1440 2` mira un ancho y dos páginas a la vez |
| `node docs/design/estudio/MO-Marca/pruebas/contraste.mjs dialogos` | Lo mismo con los diálogos, los paneles y los menús abiertos de las galerías, en Empresa. Tarda unos diez minutos; un cuarto argumento filtra por nombre. Las dos hay que pasarlas antes de dar por buena la F2 |
| `node docs/design/estudio/MO-Marca/pruebas/azar.mjs 7 4000` | Cuatro mil marcas al azar contra los 22 pares |
| `node docs/design/estudio/MO-Marca/pruebas/casos.mjs` | Comprueba que `brand-palette.json` esté al día. Con `--escribir`, lo rehace |
