import { Navigate, useSearchParams } from "react-router";
import { assistantsPath, primaryAssistantParam } from "../paths";

/** La ruta de la E23 nombra al principal: la lista lo abre apenas lo encuentra. */
export function LegacyAssistantPage() {
  const [params] = useSearchParams();
  const next = new URLSearchParams(params);
  next.set(primaryAssistantParam, "1");
  return <Navigate to={`${assistantsPath}?${next}`} replace />;
}
