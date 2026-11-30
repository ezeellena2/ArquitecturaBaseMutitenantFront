import type { FormCatalogPreviewResponse, FormCatalogRow, FormCatalogSampleContactsResponse } from "../api/types";

/// El estado que se ve (§5): «De baja» si se dio de baja; si no, «Activo» o «No se puede usar», que el back calcula.
export type CatalogStatus = "Active" | "Inactive" | "Unusable";
export const catalogStatus = (catalog: Pick<FormCatalogRow, "isActive" | "usable">): CatalogStatus =>
  !catalog.isActive ? "Inactive" : catalog.usable ? "Active" : "Unusable";

/** Motivo por el que el servidor devolvió una vista previa o lista de clientes vacía sin 403 (KAN-158 y KAN-159). */
export function catalogRestrictedMessage(
  reason: FormCatalogPreviewResponse["restrictedReason"] | FormCatalogSampleContactsResponse["restrictedReason"],
  t: (key: string) => string,
): string | undefined {
  if (reason === "Forms.Catalog.CustomersPermissionRequired") return t("forms:catalog.restricted.customersPermission");
  if (reason === "Forms.Catalog.MembersPreviewPermissionRequired") return t("forms:catalog.restricted.membersPreviewPermission");
  return undefined;
}
