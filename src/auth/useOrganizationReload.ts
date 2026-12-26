import { useContext, useEffect, useEffectEvent } from "react";
import { AuthContext } from "react-oidc-context";
import { clearAccessError, getAccessError, publishAccessError } from "@/shared/api/accessErrorStore";
import type { ApiError } from "@/shared/api/ApiError";
import { enterOrganization, listenForOrganizationReload, organizationReload, type OrganizationReload, type OrganizationReloadCode } from "@/shared/api/organizationAvailability";
import i18n from "@/shared/i18n";
import { isDialogOpen } from "@/shared/lib/toastClearance";
import { hasUnsavedWork } from "@/shared/lib/unsavedWork";
import { dismissToast, toastError } from "@/shared/ui/sonner";

const noticeId = "organization-reload";
const notices: Record<OrganizationReloadCode, string> = {
  "Tenancy.Tenant.Maintenance": "errors:unsavedReload.maintenance",
  "Tenancy.Tenant.ReloadRequired": "errors:unsavedReload.finished",
};

/// Qué ve la persona cuando su organización está en mantenimiento, o ya terminó y hay que recargar: lo avisa el cliente HTTP
/// (`organizationAvailability.ts`), venga de donde venga el pedido. Sin nada sin guardar, `OrganizationUnavailablePage` toma el
/// lugar de la pantalla. Con algo escrito o un diálogo abierto, se queda y lo dice un solo aviso, aunque fallen varios pedidos.
/// Nada recarga solo. Lo usa `AppShell`.
export function useOrganizationReload(onReload: () => void): void {
  const profile = useContext(AuthContext)?.user?.profile;
  // La organización en la que está la persona, o su espacio personal; `null` en Plataforma y nada mientras no hay sesión.
  const organizationId = profile && (typeof profile.tenant_id === "string" ? profile.tenant_id : null);

  const show = useEffectEvent((reload: OrganizationReload, error: ApiError) => {
    if (!hasUnsavedWork() && !isDialogOpen()) {
      dismissToast(noticeId);
      publishAccessError(error);
      return;
    }
    toastError(i18n.t(notices[reload.code], { organizationName: reload.organizationName }), {
      id: noticeId,
      // Si la persona se arrepiente cuando el navegador le pregunta por lo que no guardó, el aviso sigue ahí.
      action: { label: i18n.t("reload", { ns: "errors" }), onClick: (event) => { event.preventDefault(); onReload(); } },
    });
  });

  useEffect(() => listenForOrganizationReload((reload, error) => show(reload, error)), []);
  // Al cambiar de perfil se van la pantalla y los avisos del anterior, y lo que todavía responda su organización no se dice.
  useEffect(() => {
    if (organizationId === undefined) return;
    const leave = enterOrganization(organizationId);
    const shown = organizationReload(getAccessError());
    if (shown && shown.organizationId !== organizationId) clearAccessError();
    return () => { leave(); dismissToast(); };
  }, [organizationId]);
}
