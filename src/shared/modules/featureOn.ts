// El contrato anterior solo traía la fila de Plataforma. Hoy cuenta la vigencia de todas las vías.
import type { PlatformFeatureResponse } from "@/shared/api/types";

export function featureOn(feature: PlatformFeatureResponse) {
  return feature.on ?? feature.enabled;
}
