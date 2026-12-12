export const templatePlaceholder = /\{\{\s*(\d+)\s*\}\}/g;

/** Sustituye cada dato de la plantilla por su ejemplo o por el valor que va a recibir la persona. */
export function fillTemplate(body: string, valueAt: (number: number) => string | undefined): string {
  return body.replace(templatePlaceholder, (placeholder, index: string) => valueAt(Number(index))?.trim() || placeholder);
}
