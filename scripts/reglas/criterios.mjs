// Datos y predicados compartidos con las pruebas globales. Sin acceso al árbol de fuentes.
export const pantalla = /\/[A-Z][^/]*Page\.(?:test|spec)\.tsx$/;

/** Soporte de pruebas: lo que está en una carpeta `test/` o importa de una (galerías, fixtures, `testSupport`). */
export const esSoporteDePrueba = (ruta, texto) => /(?:^|\/)test\/|[Tt]estSupport\.tsx?$/.test(ruta) ||
  /\bfrom\s+["'](?:@\/test\/|(?:\.\.?\/)+(?:[^"']*\/)?test\/)/.test(texto);

// Avisos efímeros de pestaña y store PKCE que sobreviven a redirecciones completas OIDC (sin tokens ni datos del servidor).
export const frozenSessionStorageAuthFiles = new Set([
  "areas/public/auth/lib/loginEmail.ts",
  "areas/public/auth/lib/loginRedirectError.ts",
  "auth/arrivalNotice.ts",
  "auth/authConfig.ts",
  "auth/recoveryAccess.ts",
]);

export function placeholders(value) {
  return [...new Set([...value.matchAll(/\{\{\s*([\w.]+)\s*\}\}/g)].map((match) => match[1]))].sort();
}

// Base de la 12, «Las palabras» (F6): «Dar de baja» y «Reactivar», con el estado «De baja», «Dados de baja» o «Dadas de baja»;
// «Borrar», nunca «Eliminar»; borrar la cuenta propia dice «Borrar mi cuenta», con el estado «Por borrar»; y las altas
// dicen «Agregar …»: en Usuario, «Agregar empresa» y «Agregar». Salen «Deshabilitar», «Inactivar» y, en los miembros de una
// empresa, «Volver a sumar».
export const banned = [
  [/deshabilit/i, "«Deshabilitar» o «Deshabilitado»: va «Dar de baja» o «De baja»"],
  [/inactiv/i, "«Inactivar» o «Inactivo»: va «Dar de baja» o «De baja»"],
  [/elimin/i, "«Eliminar»: va «Borrar»"],
  [/bajas? pedidas?/i, "«Baja pedida»: va «Por borrar»"],
  [/volver a sumar|volvimos a sumar/i, "«Volver a sumar»: va «Reactivar»"],
  [/^Sumar( empresa)?$/, "«Sumar empresa» o «Sumar»: va «Agregar empresa» o «Agregar»"],
  [/(dar|dando|dimos) de baja (mi|tu|la) cuenta|darte de baja/i, "la cuenta se borra: va «Borrar mi cuenta» o «Borrar la cuenta»"],
];

// textos-y-traducciones.md: todo texto de la interfaz sale de i18n. `react/jsx-no-literals` de oxlint mira solo el texto
// entre etiquetas; este test mira los props que el usuario lee o el lector de pantalla dice.
export const textProps = ["placeholder", "aria-label", "aria-description", "aria-placeholder", "aria-roledescription", "aria-valuetext", "title", "alt", "label"];

/**
 * Un texto para una persona: una frase («Cerrar menú»), una palabra con mayúscula («Guardar») o con tilde. No lo son una
 * clave (`title`), un identificador (`default`, `OrganizationUserState`), una máscara (`XXXX-XXXX`), una sigla ni un
 * separador (`, `).
 */
export function isHumanText(text) {
  if (!/\p{L}{2,}/u.test(text) || /^\s*\p{L}+(?:\p{Lu}\p{L}*)+\s*$/u.test(text)) return false;
  return /\p{L}\s+\p{L}/u.test(text) || /^\s*\p{Lu}\p{Ll}/u.test(text) || /[áéíóúñü¿¡]/i.test(text);
}
