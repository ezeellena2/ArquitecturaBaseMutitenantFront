// Marcas al azar, con semilla: cada par de casos-de-color.json tiene que leerse. Uso: azar.mjs [semilla] [cantidad].
import { readFileSync } from "node:fs";
import { casos, contraste, derivar, mezcla } from "./regla.mjs";

const { pairs, tokens } = JSON.parse(readFileSync(casos, "utf8"));
const HOY = { "--marca-t": "#E5F0EF", "--fila-hover": "#EDF5F4", "--fila-alterna": "#F9FBFE", "--cab": "#EDF2F9", "--cab-acento": "#00695E" };
const EXTREMOS = ["#FFFFFF", "#000000", "#808080", "#FFD400"];
const PIEZAS = ["principal", "menu", "acento", "barra", "encabezados", "filas"];

let semilla = Number(process.argv[2] ?? 20261226);
const cantidad = Number(process.argv[3] ?? 4000);
const azar = () => {
  semilla = (semilla * 1103515245 + 12345) % 2147483648;
  return semilla / 2147483648;
};
const canal = () => Math.floor(azar() * 256).toString(16).padStart(2, "0");
const color = () => azar() < 0.1 ? EXTREMOS[Math.floor(azar() * EXTREMOS.length)] : `#${canal()}${canal()}${canal()}`.toUpperCase();

const fallas = new Map();
let comparaciones = 0;
for (let i = 0; i < cantidad; i++) {
  const marca = Object.fromEntries(PIEZAS.filter(() => azar() < 0.6).map(pieza => [pieza, color()]));
  const { v } = derivar(marca);
  const ajeno = Object.keys(v).find(token => !tokens.includes(token));
  if (ajeno) throw new Error(`La regla devolvió ${ajeno}, que no está en la lista.`);
  if (!Object.keys(v).length) continue;
  const valor = clave => clave.startsWith("#") ? clave : v[clave] ?? HOY[clave];
  for (const { text, over, min, needs, orElse, whiteVeil } of pairs) {
    if (needs && !(needs in v)) continue;
    for (const letra of [text].flat()) for (const fondo of over) {
      const abajo = whiteVeil ? mezcla(valor(fondo), "#FFFFFF", whiteVeil) : valor(fondo);
      const medido = contraste(valor(letra) ?? valor(orElse), abajo);
      comparaciones++;
      if (medido >= min - 1e-9) continue;
      const clave = `${letra} sobre ${fondo}`;
      fallas.set(clave, { veces: (fallas.get(clave)?.veces ?? 0) + 1, ejemplo: `${JSON.stringify(marca)} da ${medido.toFixed(2)}` });
    }
  }
}
console.log(`${cantidad} marcas, ${comparaciones} comparaciones y ${fallas.size} pares que fallan.`);
for (const [clave, { veces, ejemplo }] of fallas) console.log(`· ${clave}: ${veces} veces. ${ejemplo}`);
if (fallas.size) process.exitCode = 1;
