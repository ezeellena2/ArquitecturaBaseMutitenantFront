/// Quita las marcas sin espacio (`\p{Mn}`: tildes, diéresis, la virgulilla de la ñ, los puntos del hebreo…) después de la
/// descomposición NFD. Son las mismas que saca el back (`UnicodeCategory.NonSpacingMark`, como en `FormCatalogField.KeyFromName`
/// y al leer los encabezados de una planilla), así una clave o un encabezado plegado acá da lo mismo que allá; las marcas con
/// espacio o que encierran (`Mc`, `Me`) quedan.
export function stripDiacritics(value: string): string {
  return value.normalize("NFD").replace(/\p{Mn}/gu, "");
}

/// Pliega un texto para búsquedas y comparaciones sin distinguir tildes ni mayúsculas. Sin `locale`, las minúsculas siguen el
/// idioma del navegador: lo que tiene que dar igual que en el back (una clave, un encabezado) usa `stripDiacritics` y
/// `toLowerCase`, que no dependen de él.
export function foldText(value: string, locale?: string): string {
  return stripDiacritics(value).toLocaleLowerCase(locale);
}

/// Pone en mayúscula la primera letra del texto respetando la cultura cuando se indica.
export function capitalize(value: string, locale?: string): string {
  return value ? value.charAt(0).toLocaleUpperCase(locale) + value.slice(1) : value;
}

// Lo que recorta `string.Trim()` de .NET (`char.IsWhiteSpace`): la propiedad `White_Space` de Unicode, con U+0085 y sin U+FEFF.
// El `trim()` de JS hace al revés con esos dos.
const edgeSpaces = /^\p{White_Space}+|\p{White_Space}+$/gu;
// «ı» (U+0131): `ToUpperInvariant` la deja como está, igual que Windows; la mayúscula de JS la vuelve «I».
const dotlessI = "ı";

/// La mayúscula de una letra como `ToUpperInvariant` de .NET, que la cambia por una sola (`u_toupper`): si la de JS da más de
/// una («ß» → «SS», «ﬁ» → «FI»), queda la original. Las griegas con iota suscrita («ᾳ») son la única diferencia que queda: .NET
/// las lleva a su forma con iota adscrita («ᾼ») y acá quedan como están.
function upperLetter(letter: string): string {
  if (letter === dotlessI) return letter;
  const upper = letter.toUpperCase();
  return [...upper].length === 1 ? upper : letter;
}

/// Normaliza una clave o un código para compararlo igual que `IdentifierNormalizer.NormalizeKey` del back: sin espacios en los
/// bordes, en NFC y en mayúscula invariante, letra por letra (sin depender de la cultura del navegador, como el turco).
export function normalizeKey(value: string): string {
  return Array.from(value.replace(edgeSpaces, "").normalize("NFC"), upperLetter).join("").normalize("NFC");
}
