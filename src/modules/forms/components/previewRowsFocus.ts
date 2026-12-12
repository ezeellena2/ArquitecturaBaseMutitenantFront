import { createContext } from "react";

/** Avisa al teléfono del costado si en el editor está abierto el bloque o una de sus preguntas. */
export const PreviewRowsFocusContext = createContext<(open: boolean) => void>(() => undefined);
