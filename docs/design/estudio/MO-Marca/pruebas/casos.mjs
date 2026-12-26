// Arma casos-de-color.json: qué elige la persona, qué pinta la app, qué se le avisa y qué pares tienen que leerse.
// Sin nada, comprueba que el del back esté al día. Con --escribir, lo escribe.
import { readFileSync, writeFileSync } from "node:fs";
import { casos as destino, derivar } from "./regla.mjs";

const CLAVES = { principal: "primary", menu: "menu", acento: "menuAccent", barra: "topBar", encabezados: "header", filas: "alternateRow" };
const MOTIVOS = {
  letraOscura: "darkText", casiIgual: "slightlyDarker", enlaces: "linksDarker", apenas: "slightlyShifted",
  aclarado: "lightened", oscurecido: "darkened", claro: "lightened", subrayados: "linksUnderlined",
};
const MARCAS = [
  ["De fábrica: no cambia nada", {}],
  ["Ejemplo Lima", { principal: "#A3CE31", menu: "#222E27" }],
  ["Ejemplo Noche", { principal: "#1B3A7A", menu: "#122256", acento: "#FF9CC6" }],
  ["Ejemplo Cielo: menú blanco y barra de color", { principal: "#00529A", menu: "#FFFFFF", barra: "#00529A" }],
  ["Ejemplo Terracota", { principal: "#A4452C", menu: "#3B2A25" }],
  ["Amarillo: letra oscura en el botón y enlaces más oscuros", { principal: "#FFD400" }],
  ["Azul medio: el botón se oscurece apenas", { principal: "#2F80ED" }],
  ["Blanco como principal: el botón lleva borde", { principal: "#FFFFFF", menu: "#FFFFFF" }],
  ["Negro en todo", { principal: "#000000", menu: "#000000" }],
  ["Gris medio: ni blanco ni oscuro se leen", { principal: "#7A8B99", menu: "#7A8B99" }],
  ["Solo el menú, amarillo", { menu: "#FFD400" }],
  ["Solo el acento, y no se ve", { acento: "#2A3F8F" }],
  ["Menú de tono medio con acento verde (falló una vez)", { principal: "#FFD400", menu: "#3383BB", acento: "#2DEF03", barra: "#2A88B7" }],
  ["Menú rojo con acento parecido (falló una vez)", { menu: "#FA1A23", acento: "#C92380" }],
  ["Menú claro con acento lima", { principal: "#A3CE31", menu: "#F3F5EF", acento: "#A3CE31" }],
  ["Encabezados y filas oscuros: se aclaran", { principal: "#7A1F2B", menu: "#3A1016", encabezados: "#7A1F2B", filas: "#F2C9CF" }],
  ["Negro y dorado, con encabezado dorado", { principal: "#201818", menu: "#201818", acento: "#C9A96E", encabezados: "#DCC79C", filas: "#FAF5EA" }],
  ["Barra naranja con menú marrón", { principal: "#F57C00", menu: "#3E2723", barra: "#F57C00" }],
  ["Barra clara", { principal: "#B4532A", menu: "#FBF4EA", acento: "#8A3B1C", barra: "#F6E7D2" }],
  ["Solo filas", { filas: "#808080" }],
];

const BLANCO = "#FFFFFF";
const TEXTOS = ["titulo", "texto", "tenue", "acento"];
const par = (needs, text, over, min = 4.5, mas = {}) => ({ text, over, min, ...mas, ...(needs ? { needs } : {}) });
const PARES = [
  par("--marca-boton", "--marca", [BLANCO, "--marca-t", "--fila-hover", "--fila-alterna", "#E7EDF6", "#F6F8FC"]),
  par("--marca-boton", "--marca-boton-tx", ["--marca-boton"]),
  par("--marca-boton", "--marca-boton-tx", ["--marca-boton-h"]),
  par("--marca-boton", "--marca-boton-borde", [BLANCO], 3, { orElse: "--marca-boton" }),
  par("--marca-boton", BLANCO, ["--portada"]),
  par("--marca-boton", BLANCO, ["--portada-fin"], 4.5, { whiteVeil: 0.2 }),
  par("--marca-boton", "--sugerencia-tx", ["--marca-t"]),
  par("--marca-boton", BLANCO, ["--marca-h"]),
  par("--marca-boton", "--detalle", ["--portada"], 3),
  ...TEXTOS.map(t => par("--lateral", `--lateral-${t}`, ["--lateral", "--lateral-hover", "--lateral-activo"])),
  par("--lateral", "--lateral-seleccion", ["--lateral-activo"]),
  par("--lateral", "--lateral-separador", ["--lateral"], 1.4),
  ...TEXTOS.map(t => par("--cabecera-fondo", `--cabecera-${t}`, ["--cabecera-fondo", "--cabecera-hover"])),
  par("", ["#17253A", "#46556C"], ["--cab"]),
  par("", "--cab-acento", ["--cab"]),
  par("", ["#17253A", "#46556C", "#606D81", "#006533", "#8E5400", "#D32E34"], ["--fila-alterna"]),
];

const casos = MARCAS.map(([name, marca]) => {
  const { v, avisos } = derivar(marca);
  return {
    name,
    colors: Object.fromEntries(Object.entries(CLAVES).map(([clave, key]) => [key, marca[clave] ?? null])),
    tokens: v,
    adjustments: avisos.map(a => ({ piece: CLAVES[a.pieza], reason: MOTIVOS[a.motivo], chosen: a.elegido, used: a.usado })),
  };
});
const tokens = [...new Set(casos.flatMap(caso => Object.keys(caso.tokens)))].sort();
const lineas = lista => lista.map(x => `    ${JSON.stringify(x)}`).join(",\n");
const texto = `{
  "about": "Casos de la regla de colores de Marca. El back (C#) y el front (TypeScript) tienen que dar exactamente estos tokens y estos avisos. Los genera pruebas/casos.mjs de MO-Marca, en el front. Al programar pasa a docs/contracts/brand-palette.json.",
  "contrast": { "text": 4.5, "graphic": 3 },
  "rounding": "Al entero más cercano y, en la mitad, hacia arriba: Math.round en TypeScript y MidpointRounding.AwayFromZero en C#.",
  "tokens": ${JSON.stringify(tokens)},
  "pairsAbout": "Cada texto tiene que llegar al mínimo sobre cada fondo. Con needs, solo si la regla devolvió ese token. Un token que falta vale el de la hoja de estilos. whiteVeil mezcla ese blanco encima del fondo.",
  "pairs": [
${lineas(PARES)}
  ],
  "cases": [
${lineas(casos)}
  ]
}
`;

if (process.argv.includes("--escribir")) writeFileSync(destino, texto);
const alDia = readFileSync(destino, "utf8").replaceAll("\r", "") === texto;
console.log(`${casos.length} casos, ${PARES.length} pares y ${tokens.length} tokens. El archivo del back ${alDia ? "está al día" : "quedó viejo: corré con --escribir"}.`);
if (!alDia) process.exitCode = 1;
