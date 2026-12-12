import { Navigate, useSearchParams } from "react-router";
import { assistantsPath } from "../paths";

export function LegacyAssistantPage() {
  const [params] = useSearchParams();
  return <Navigate to={`${assistantsPath}${params.size ? `?${params}` : ""}`} replace />;
}
