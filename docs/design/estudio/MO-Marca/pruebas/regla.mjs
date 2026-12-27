// La regla de colores tal cual está en escenas.js, para probarla fuera de los tableros.
import { readFileSync } from "node:fs";

const escenas = readFileSync(new URL("../escenas.js", import.meta.url), "utf8").replaceAll("\r", "");
const inicio = escenas.indexOf("// <regla>");
const fin = escenas.indexOf("// </regla>");
if (inicio < 0 || fin < inicio) throw new Error("escenas.js no trae la regla entre <regla> y </regla>.");

export const { derivar, contraste, mezcla } = new Function(
  `${escenas.slice(inicio, fin)}\nreturn { derivar, contraste, mezcla };`)();

/** Los casos y los pares que comparten los dos repos. */
export const casos = new URL("../../../../../../ArquitecturaBaseMutitenant/docs/contracts/brand-palette.json", import.meta.url);

/** Marcas difíciles: claras, medias, extremas, con menú o barra de color y con encabezados oscuros. */
export const dificiles = {
  amarillo: { principal: "#FFD400" },
  limaClaro: { principal: "#A3CE31", menu: "#F3F5EF" },
  azul: { principal: "#2F80ED" },
  menuAmarillo: { principal: "#201818", menu: "#FFD400" },
  gris: { principal: "#7A8B99", menu: "#7A8B99" },
  blanco: { principal: "#FFFFFF", menu: "#FFFFFF" },
  negro: { principal: "#000000", menu: "#000000" },
  cielo: { principal: "#00529A", menu: "#FFFFFF", acento: "#08B6D4", barra: "#00529A" },
  rojo: { principal: "#E53935", menu: "#B71C1C", encabezados: "#E53935", filas: "#FFCDD2", barra: "#FFCDD2" },
  naranja: { principal: "#F57C00", menu: "#3E2723", barra: "#F57C00" },
  celeste: { principal: "#2F80ED", encabezados: "#A4C2F4", filas: "#FFF3C4" },
  noche: { principal: "#1B3A7A", menu: "#122256", acento: "#FF9CC6" },
};
