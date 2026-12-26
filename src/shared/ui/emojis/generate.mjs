// Writes the emojis «Elegir ícono» offers (IW1-B): es.json and en.json, next to this file, from the package emojibase-data, which is
// not a dependency: only its data, trimmed, is kept here (MIT License, Copyright (c) Miles Johnson; names from Unicode CLDR).
//   npm pack emojibase-data@18.0.0, unpack it and: node src/shared/ui/emojis/generate.mjs <folder of the package>
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const source = process.argv[2];
if (!source) throw new Error("Usage: node src/shared/ui/emojis/generate.mjs <folder of emojibase-data>");
// The groups of Unicode, in the order they are offered. Components (2) are not icons, and of the flags (9) only the plain ones stay.
const groups = [[7, "objects"], [5, "places"], [3, "nature"], [4, "food"], [6, "activities"], [1, "people"], [0, "faces"], [8, "symbols"], [9, "flags"]];
// Phones that are a few years old draw up to this version.
const newest = 15;
// A person comes once, without gender: the farmer, not also the man and the woman.
const gendered = /[\u{1F468}\u{1F469}\u2640\u2642]/u;
const countryFlag = /[\u{1F1E6}-\u{1F1FF}\u{E0020}-\u{E007F}]/u;
// CLDR names things as in Spain, and here nobody looks for an «ordenador». Name in Argentina and, after the bar, other words people
// type for it. The name of CLDR stays among the words, so it is found either way.
const rioplatense = {
  "👓": "anteojos|lentes", "🕶️": "anteojos de sol|lentes", "🥽": "antiparras", "🥼": "guardapolvo|delantal", "👕": "remera", "👖": "jean|jeans",
  "🧥": "abrigo|campera tapado", "🧦": "medias", "🩱": "malla de una pieza", "🩲": "ropa interior|bombacha", "👜": "cartera", "🩴": "ojota",
  "🥿": "chatita", "👠": "zapato de taco", "💄": "lápiz de labios|labial", "🔇": "parlante silenciado", "🔈": "parlante a volumen bajo",
  "🔉": "parlante a volumen medio", "🔊": "parlante a volumen alto", "📢": "altoparlante|anuncio", "🎧": "auriculares",
  "📱": "celular", "📲": "celular con una flecha", "📞": "tubo de teléfono", "💻": "computadora portátil|notebook compu",
  "🖥️": "computadora de escritorio|compu pc monitor", "🖨️": "impresora|computadora", "⌨️": "teclado|computadora", "🖱️": "mouse|computadora",
  "📼": "cinta de video|casete", "💡": "lamparita|foco", "📰": "diario", "🗞️": "diario enrollado", "🔖": "señalador",
  "🧾": "recibo|factura ticket comprobante", "✒️": "pluma negra|lapicera", "🖋️": "lapicera fuente", "🖊️": "lapicera|birome", "🖍️": "crayón",
  "📌": "chinche", "📍": "chinche redonda", "✂️": "tijera", "🗄️": "archivador|archivero", "🗑️": "tacho de basura", "🪚": "serrucho", "🗜️": "morsa",
  "💉": "jeringa|vacuna", "💊": "pastilla|remedio", "🩹": "curita", "🛋️": "sillón y lámpara|living", "🪠": "sopapa", "🛁": "bañadera",
  "🪒": "cuchilla de afeitar|afeitadora", "🧴": "frasco de crema", "🧷": "alfiler de gancho", "🧺": "canasta|canasto", "🪣": "balde", "🧯": "matafuegos",
  "🛒": "carrito de compras|chango changuito", "🪧": "cartel", "🪪": "documento de identidad|dni cédula credencial",
  "🏪": "kiosco|almacén", "🏫": "escuela", "🏬": "shopping|tienda centro comercial", "⛺": "carpa", "🎠": "calesita", "🎡": "vuelta al mundo",
  "🚇": "subte", "🚌": "colectivo|bondi micro ómnibus", "🚍": "colectivo de frente", "🚐": "combi", "🚒": "autobomba", "🚓": "patrullero",
  "🚔": "patrullero de frente", "🚗": "auto", "🚘": "auto de frente", "🚙": "camioneta SUV", "🛻": "camioneta|chata", "🚛": "camión con acoplado",
  "🏎️": "auto de carreras", "🛴": "monopatín", "🛹": "patineta|skate", "🚏": "parada de colectivo", "⛽": "surtidor de nafta|estación de servicio",
  "🛞": "rueda|goma cubierta", "🛑": "señal de pare", "🧳": "valija",
  "🍌": "banana", "🍍": "ananá", "🍑": "durazno", "🍓": "frutilla", "🥑": "palta", "🥔": "papa", "🌽": "choclo", "🌶️": "ají picante", "🫑": "morrón",
  "🥜": "maní", "🫘": "porotos", "🫛": "arvejas|chaucha", "🍞": "pan lactal", "🥐": "medialuna|factura panadería", "🥞": "panqueques", "🧇": "waffle",
  "🍗": "pata de pollo", "🥩": "bife|asado carne", "🍖": "carne con hueso|asado", "🥓": "panceta", "🍟": "papas fritas", "🌭": "pancho",
  "🥪": "sándwich|sánguche", "🥟": "dumpling|empanada", "🍿": "pochoclo", "🧈": "manteca", "🍠": "batata asada", "🍤": "langostino frito", "🍩": "dona",
  "🍪": "galletita", "🎂": "torta de cumpleaños", "🍰": "porción de torta", "🧁": "cupcake|muffin", "🥧": "tarta", "🍭": "chupetín", "🍼": "mamadera",
  "🥤": "vaso con sorbete|gaseosa jugo", "🧃": "jugo en cajita", "🧊": "cubito de hielo|heladera freezer", "🥣": "bol con cuchara", "🫙": "frasco",
  "⚽": "pelota de fútbol", "🏀": "pelota de básquet", "🏐": "pelota de vóley", "🏈": "pelota de fútbol americano", "🏉": "pelota de rugby",
  "🥅": "arco", "🎽": "musculosa", "🪁": "barrilete", "🎮": "control de videojuegos|joystick", "🎰": "tragamonedas", "🧩": "pieza de rompecabezas",
  "🎫": "ticket|entrada", "🎳": "bowling",
  "🐷": "cara de chancho", "🐖": "chancho", "🐽": "hocico de chancho", "🦨": "zorrino", "🐞": "vaquita de San Antonio", "🦞": "langosta", "🦐": "langostino|camarón",
  "🪿": "ganso", "🍄": "hongo", "🪱": "lombriz",
  "🧑‍⚕️": "profesional de la salud|médico enfermero", "🧑‍🏫": "docente|maestro profesor", "👮": "policía",
  "🏧": "cajero automático", "🚹": "baño para hombres", "🚺": "baño para mujeres", "🚻": "baños", "🚾": "baño", "🛄": "retiro de equipaje|valija",
  "⛔": "contramano", "📵": "prohibido usar el celular", "📴": "celular apagado", "📶": "barras de señal", "🅿️": "estacionamiento",
};
/** The name and the other words of an emoji, as they are said where the app is used. */
function named(language, item) {
  const words = (item.tags ?? []).filter(tag => !item.label.includes(tag));
  const [name, more] = language === "es" && rioplatense[item.emoji]?.split("|") || [item.label];
  return [name, [name === item.label ? "" : item.label, ...words, more].filter(Boolean).join(" ")];
}
for (const language of ["es", "en"]) {
  const all = JSON.parse(readFileSync(join(source, language, "data.json"), "utf8"));
  const kept = groups.map(([number, key]) => ({ key, emojis: all
    .filter(item => item.group === number && item.version <= newest && !countryFlag.test(item.emoji)
      && !(gendered.test(item.emoji) && item.emoji.includes("\u200D")))
    .sort((a, b) => a.order - b.order)
    .map(item => [item.emoji, ...named(language, item)]) }));
  writeFileSync(join(import.meta.dirname, `${language}.json`),
    `[\n${kept.map(group => `{"key":"${group.key}","emojis":[\n${group.emojis.map(item => JSON.stringify(item)).join(",\n")}]}`).join(",\n")}\n]\n`);
  console.log(language, kept.map(group => `${group.key} ${group.emojis.length}`).join(", "));
}
