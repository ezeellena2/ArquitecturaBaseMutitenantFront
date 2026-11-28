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
