import { tabFlag } from "@/shared/lib/tabFlag";

/// Este ingreso es para seguir en otra pestaña, que quedó esperando con algo sin guardar (`sessionHold.ts`). Se recuerda hasta
/// ingresar: el retorno de Google con un error y el cambio de puerta no conservan los parámetros.
export const resumeOtherTab = tabFlag("resumeOtherTab");
