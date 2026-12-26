import { tabFlag } from "@/shared/lib/tabFlag";

/// Esta aceptación de términos es para seguir en otra pestaña que quedó esperando con algo sin guardar (`legalHold.ts`).
/// Se recuerda hasta aceptar: pasar por el ingreso o recargar no pierde la marca.
export const resumeLegalTab = tabFlag("resumeLegalTab");
