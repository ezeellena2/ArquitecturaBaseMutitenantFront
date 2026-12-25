// La pieza para elegir (262): un botón que se llama con su rótulo y lo elegido («Vale en Toda la organización») y abre un
// listbox con sus `option`, en un portal de la página. Su buscador es el combobox «Buscar en <rótulo>». El asterisco de un
// campo obligatorio puede sumarse al nombre o no, según quién lo calcule.
const escapeLabel = (text) => text.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");

/** El nombre del botón de la pieza con ese rótulo, sea lo que sea lo elegido. */
export const pickerName = (label) => new RegExp(`^${escapeLabel(label)}(?: \\*)?(?: |$)`, "u");

/** El botón de la pieza con ese rótulo, adentro de `scope` (la página o un diálogo). */
export const pickerButton = (scope, label) => scope.getByRole("button", { name: pickerName(label) });

/** El buscador de la lista abierta de la pieza con ese rótulo. */
export const pickerSearch = (page, label) => page.getByRole("combobox", { name: `Buscar en ${label}`, exact: true });

/** Cierra la lista de una pieza múltiple con lo marcado aplicado. En la compu cada opción ya se aplicó al marcarla y Escape
 * solo cierra; en el teléfono se marca sobre una copia, que «Listo (N)» aplica y Escape descarta. */
export async function closePicker(page) {
  const done = page.getByRole("button", { name: /^Listo \(\d+\)$/u });
  if (await done.count()) await done.click();
  else await page.keyboard.press("Escape");
  await page.getByRole("listbox").waitFor({ state: "hidden" });
}

/** Deja marcada (o sin marcar, con `selected` en false) esa opción de la pieza múltiple con ese rótulo, y cierra la lista. */
export async function markOption(page, scope, label, name, selected = true) {
  await pickerButton(scope, label).click();
  const option = page.getByRole("option", { name, exact: true });
  if (await option.getAttribute("aria-selected") !== String(selected)) await option.click();
  await closePicker(page);
}
