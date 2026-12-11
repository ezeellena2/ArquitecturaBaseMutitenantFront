import { createContext } from "react";
import type { FormRecordScope } from "../api/records";

/** Una planilla o detalle propio conserva su alcance también en sus filtros y archivos. */
export const FormRecordScopeContext = createContext<FormRecordScope>("all");
