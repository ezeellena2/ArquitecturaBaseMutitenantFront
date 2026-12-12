import { createContext } from "react";
import type { FormRecordScope } from "../api/records";

/** Una planilla o detalle propio conserva su alcance también en sus filtros y archivos. */
export const FormRecordScopeContext = createContext<FormRecordScope>("all");

/** Se puede leer toda la planilla y solo corregir o anular una carga propia. */
export const FormRecordWriteScopeContext = createContext<FormRecordScope>("own");
