/** Punto de entrada liviano del contexto de pantalla (sin cargar el catálogo completo de textos en el paquete inicial). */
export { hasAssistantScreen } from "./matchScreenRoute";
export {
  useAssistantContext,
  useReportActiveFilters,
  type AssistantContextOverride,
  type AssistantScreenContextPayload,
} from "./assistantContextState";
export type { AssistantContextRecord, MatchedAssistantScreen } from "./matchScreen";
