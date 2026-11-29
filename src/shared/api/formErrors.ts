import type { ApiError } from "./ApiError";

type SetError<TField extends string> = (field: TField, error: { type: "server"; message: string }) => void;

export type CodeFieldMapping<TField extends string> = TField | { readonly field: TField; readonly message?: string };

// Devuelve true solo cuando todos los errores del backend encajan en campos del formulario.
// Si alguno no encaja, la pantalla muestra además el error general en FormError.
// Sin `error.errors`, puede ubicar un código de negocio en su campo vía `codeFieldMap` usando `error.detail`
// (o un texto explícito cuando la pantalla necesita una redacción propia), sin fabricar `new ApiError`.
export function applyApiErrorToForm<TField extends string>(
  error: ApiError,
  setError: SetError<TField>,
  fieldMap: Record<string, TField>,
  codeFieldMap?: Readonly<Record<string, CodeFieldMapping<TField>>>,
): boolean {
  const errors = error.errors;
  if (errors) {
    let handled = false;
    let hasUnmapped = false;
    for (const [serverField, messages] of Object.entries(errors)) {
      const message = messages[0];
      if (!message || !Object.prototype.hasOwnProperty.call(fieldMap, serverField)) {
        hasUnmapped = true;
        continue;
      }

      setError(fieldMap[serverField], { type: "server", message });
      handled = true;
    }

    if (handled || hasUnmapped) return handled && !hasUnmapped;
  }

  if (codeFieldMap && error.code && Object.prototype.hasOwnProperty.call(codeFieldMap, error.code)) {
    const mapped = codeFieldMap[error.code];
    const field = typeof mapped === "string" ? mapped : mapped.field;
    const message = typeof mapped === "string" ? error.detail : (mapped.message ?? error.detail);
    if (message) {
      setError(field, { type: "server", message });
      return true;
    }
  }

  return false;
}
