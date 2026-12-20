import { useTranslation } from "react-i18next";
import { KeyRound } from "lucide-react";
import { Section } from "@/shared/ui/Section";
import { PermissionPicker } from "@/shared/ui/PermissionPicker";
import { allowedPermissions } from "@/shared/ui/permissionAreas";
import { usePlatformPermissionGroups } from "../lib/permissionCatalog";

/// Los permisos de un operador en su ficha (Cuenta-Plat-Base2 y M-Cuenta-Plat-Base2, 260): se leen en áreas, solo las que
/// tienen algo y abiertas, cada permiso que tiene con su tilde, también lo incluido.
export function AccountPermissionsTab({ permissions }: { permissions: readonly string[] }) {
  const { t } = useTranslation("platformAccounts");
  const { groups } = usePlatformPermissionGroups();
  return <Section title={t("detail.permissions")} headingIcon={<KeyRound className="size-4" />}>
    <PermissionPicker framed={false} label={t("detail.permissions")} readOnly openWhenRead groups={groups} picked={allowedPermissions(groups, permissions)} />
  </Section>;
}
