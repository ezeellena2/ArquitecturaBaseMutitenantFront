// Pinta la app real con marcas difíciles y mide el contraste de cada texto. Falla si alguno queda por debajo del mínimo y antes
// no lo estaba. Con un color casi negro falla también si un enlace se distingue de los textos solo por el color, o si se subraya
// algo que no es un enlace de texto (un nombre de un listado, unas iniciales, un botón). Se corre desde la carpeta
// del front: node docs/design/estudio/MO-Marca/pruebas/contraste.mjs [todas | pantallas | dialogos] [anchos] [páginas a la vez] [filtro]
// Con «dialogos» abre, en Empresa, los casos de las galerías que muestran un diálogo, un panel o un menú; el filtro elige por nombre.
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { derivar, dificiles } from "./regla.mjs";

const traer = ruta => import(pathToFileURL(path.resolve(ruta)).href);
const { chromium } = await traer("node_modules/playwright/index.mjs");
const { sampleContext } = await traer("scripts/estudio-diseno/prueba-usuarios.mjs");
const { entryOf, list } = await traer("scripts/estudio-diseno/matriz-cierre.mjs");

const PANTALLAS = ["configuracion", "inicio-organizacion", "movimientos", "frm-editor", "frm-maximos", "usuario", "usuarios", "pagina-publica",
  "asistente-conversacion", "asistente-uso", "asistente-configuracion", "wa-asistentes", "wa-bot", "wa-configuracion", "wa-conversacion-asistente"];
const pedidas = process.argv[2] ?? "todas";
const pantallas = pedidas === "todas" ? PANTALLAS : pedidas.split(",").filter(Boolean);
const anchos = (process.argv[3] ?? "1440,390").split(",").map(Number);
// Con la PC cargada, cinco páginas a la vez vencen al abrirse: ahí conviene bajar a dos.
const juntas = Number(process.argv[4] ?? 5);

// Sin animaciones y sin el selector de muestras, que con la marca de la organización sale de adentro de la app.
const QUIETO = `*, *::before, *::after { transition: none !important; animation: none !important; }
.brand-selector { display: none !important; }`;

/** Corre en la página: cada texto visible con su contraste, contando la transparencia y todos los fondos que tiene debajo. */
function medir() {
  const lienzo = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const conocidos = new Map();
  const canales = color => {
    if (!conocidos.has(color)) {
      lienzo.clearRect(0, 0, 1, 1);
      lienzo.fillStyle = color;
      lienzo.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = lienzo.getImageData(0, 0, 1, 1).data;
      conocidos.set(color, [r, g, b, a / 255]);
    }
    return conocidos.get(color);
  };
  const encima = (color, fondo) => [0, 1, 2].map(i => color[i] * color[3] + fondo[i] * (1 - color[3]));
  const luz = color => color.reduce((suma, v, i) => {
    const c = v / 255;
    return suma + [0.2126, 0.7152, 0.0722][i] * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  }, 0);
  const contraste = (a, b) => (Math.max(luz(a), luz(b)) + 0.05) / (Math.min(luz(a), luz(b)) + 0.05);
  const raiz = getComputedStyle(document.documentElement);
  const token = (nombre, respaldo) => canales((raiz.getPropertyValue(nombre) || raiz.getPropertyValue(respaldo)).trim()).slice(0, 3);

  // La franja de la pantalla es un degradé: se mide contra sus dos puntas.
  const fondos = elemento => {
    const capas = [];
    for (let e = elemento; e; e = e.parentElement) {
      const estilo = getComputedStyle(e);
      if (e.dataset.slot === "page-cover" && estilo.backgroundImage.includes("gradient"))
        return [token("--portada", "--portada"), token("--portada-fin", "--marca")].map(punta => capas.reduceRight((abajo, capa) => encima(capa, abajo), punta));
      const color = canales(estilo.backgroundColor);
      if (color[3] > 0) capas.push(color);
      if (color[3] === 1) break;
    }
    const base = capas.at(-1)?.[3] === 1 ? capas.pop().slice(0, 3) : [255, 255, 255];
    return [capas.reduceRight((abajo, capa) => encima(capa, abajo), base)];
  };

  const textos = [];
  const nodos = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (nodos.nextNode()) {
    const texto = nodos.currentNode.data.trim();
    const elemento = nodos.currentNode.parentElement;
    if (!texto || !elemento.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    if (elemento.closest("[aria-disabled=true], :disabled, [data-disabled], .sr-only, svg")) continue;
    const zona = document.createRange();
    zona.selectNodeContents(nodos.currentNode);
    const { width, height } = zona.getBoundingClientRect();
    if (width < 2 || height < 2) continue;
    let opacidad = 1;
    for (let e = elemento; e; e = e.parentElement) opacidad *= Number(getComputedStyle(e).opacity);
    if (opacidad < 0.2) continue;
    const estilo = getComputedStyle(elemento);
    const [r, g, b, a] = canales(estilo.color);
    const tamano = parseFloat(estilo.fontSize);
    const grande = tamano >= 24 || (tamano >= 18.6 && Number(estilo.fontWeight) >= 700);
    const peor = Math.min(...fondos(elemento).map(fondo => contraste(encima([r, g, b, a * opacidad], fondo), fondo)));
    textos.push({ clave: `${texto.slice(0, 40)} · ${elemento.closest("[data-slot]")?.dataset.slot ?? elemento.localName}`, peor, minimo: grande ? 3 : 4.5 });
  }
  return textos;
}

/** Corre en la página: los enlaces de texto en el color de la marca, y todo lo que está subrayado. */
function mirarEnlaces() {
  const sonda = document.createElement("i");
  document.body.append(sonda);
  const tonos = ["--marca-tx", "--marca"].map(nombre => {
    sonda.style.color = `var(${nombre})`;
    return getComputedStyle(sonda).color;
  });
  sonda.remove();
  const nada = /rgba\(0, 0, 0, 0\)|transparent/;
  const conCaja = e => {
    const estilo = getComputedStyle(e);
    return !nada.test(estilo.backgroundColor) || (parseFloat(estilo.borderTopWidth) > 0 && !nada.test(estilo.borderTopColor));
  };
  const deTexto = [];
  const deMas = [];
  for (const enlace of document.querySelectorAll("a[href], button")) {
    if (!enlace.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || !enlace.innerText.trim()) continue;
    const texto = enlace.innerText.trim().replace(/\s+/g, " ").slice(0, 40);
    const subrayado = getComputedStyle(enlace).textDecorationLine.includes("underline");
    const deMarca = tonos.includes(getComputedStyle(enlace).color) && !conCaja(enlace);
    if (subrayado && !deMarca) deMas.push(texto);
    // La navegación, el título que ordena una columna y lo que lleva ícono ya se distinguen por otra cosa.
    if (deMarca && !enlace.closest("nav, [data-slot=table-head]") && !enlace.querySelector("svg")) deTexto.push({ texto, subrayado });
  }
  return { deTexto, deMas };
}

const pideSubrayar = marca => derivar(marca).avisos.some(aviso => aviso.motivo === "subrayados");

const pintar = (pagina, marca) => {
  const { v } = derivar(marca);
  return pagina.evaluate(([tokens, enlaces]) => {
    const raiz = document.documentElement;
    raiz.removeAttribute("style");
    for (const [nombre, valor] of Object.entries(tokens)) raiz.style.setProperty(nombre, valor);
    raiz.toggleAttribute("data-cabecera", "--cabecera-fondo" in tokens);
    raiz.toggleAttribute("data-enlaces", enlaces);
  }, [v, pideSubrayar(marca)]).then(() => pagina.waitForTimeout(60));
};

/** Los casos de Empresa que abren algo encima de la pantalla. Van con menos marcas: son más de mil. */
function casosConDialogo() {
  const filtro = new RegExp(process.argv[5] ?? "");
  const casos = new Map(readdirSync("scripts/capturas").flatMap(archivo =>
    JSON.parse(readFileSync(`scripts/capturas/${archivo}`, "utf8")).cases.map(caso => [caso.id, caso])));
  return [...casos.values()].filter(({ id, app, viewport }) => filtro.test(id) && anchos.includes(viewport?.width)
    && app.responses?.find(r => r.path === "/api/me" && r.method === "GET")?.body?.access === "business"
    && /dialog|menu|panel|listbox|"click"/i.test(JSON.stringify([app.readySelector, app.actions, app.readyHeading])))
    .map(caso => ({ pantalla: { id: caso.id }, ancho: caso.viewport.width, entrada: () => structuredClone(caso) }));
}

const conDialogos = pedidas === "dialogos";
const marcas = Object.entries(dificiles).filter(([nombre]) => !conDialogos || ["amarillo", "rojo", "celeste", "negro", "gris"].includes(nombre));
const navegador = await chromium.launch();
const cola = conDialogos ? casosConDialogo() : pantallas.flatMap(id => anchos.map(ancho => {
  const pantalla = list.pantallas.find(p => p.id === id) ?? { id };
  return { pantalla, ancho, entrada: () => entryOf(pantalla, ancho) };
}));
const bajos = [];
const soloColor = [];
const subrayadosDeMas = [];
const errores = [];
let medidos = 0;
let enlacesMirados = 0;
async function siguiente() {
  while (cola.length) {
    const { pantalla, ancho, entrada } = cola.shift();
    const { context, open } = await sampleContext(navegador, "generico", ancho);
    try {
      const pagina = await open(entrada());
      await pagina.waitForTimeout(250);
      await pagina.addStyleTag({ content: QUIETO });
      await pintar(pagina, {});
      const deAntes = new Set((await pagina.evaluate(medir)).filter(t => t.peor < t.minimo).map(t => t.clave));
      const yaSubrayados = new Set((await pagina.evaluate(mirarEnlaces)).deMas);
      for (const [nombre, marca] of marcas) {
        await pintar(pagina, marca);
        const textos = await pagina.evaluate(medir);
        medidos += textos.length;
        for (const t of textos) if (t.peor < t.minimo - 0.01 && !deAntes.has(t.clave)) bajos.push(`${pantalla.id} a ${ancho}, ${nombre}: ${t.clave} da ${t.peor.toFixed(2)}`);
        if (!pideSubrayar(marca)) continue;
        const { deTexto, deMas } = await pagina.evaluate(mirarEnlaces);
        enlacesMirados += deTexto.length;
        for (const e of deTexto) if (!e.subrayado) soloColor.push(`${pantalla.id} a ${ancho}, ${nombre}: el enlace «${e.texto}» se distingue solo por el color`);
        for (const texto of deMas) if (!yaSubrayados.has(texto)) subrayadosDeMas.push(`${pantalla.id} a ${ancho}, ${nombre}: «${texto}» se subraya y no es un enlace de texto`);
      }
    } catch (error) {
      errores.push(`${pantalla.id} a ${ancho}: ${error.message.split("\n")[0]}`);
    } finally {
      await context.close();
    }
  }
}
await Promise.all(Array.from({ length: juntas }, siguiente));
await navegador.close();
console.log(`${medidos} textos medidos, ${bajos.length} nuevos por debajo del mínimo y ${errores.length} pantallas sin medir.`);
console.log(`${enlacesMirados} enlaces mirados con un color casi negro: ${soloColor.length} se distinguen solo por el color y ${subrayadosDeMas.length} cosas se subrayan de más.`);
for (const renglon of [...errores, ...bajos.slice(0, 40), ...soloColor.slice(0, 40), ...subrayadosDeMas.slice(0, 40)]) console.log(`· ${renglon}`);
// En las galerías hay casos que piden una respuesta en vivo del Asistente y acá no abren: se listan y no fallan.
if (bajos.length || soloColor.length || subrayadosDeMas.length || errores.length && !conDialogos || !medidos) process.exitCode = 1;
