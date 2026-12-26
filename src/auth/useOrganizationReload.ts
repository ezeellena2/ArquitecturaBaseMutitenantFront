import { useContext, useEffect, useEffectEvent } from "react";
import { AuthContext } from "react-oidc-context";
import { clearAccessError, getAccessError, publishAccessError } from "@/shared/api/accessErrorStore";
import type { ApiError } from "@/shared/api/ApiError";
import { listenForOrganizationReload, organizationReload, type OrganizationReload, type OrganizationReloadCode } from "@/shared/api/organizationAvailability";
import i18n from "@/shared/i18n";
import { isDialogOpen } from "@/shared/lib/toastClearance";
import { hasUnsavedWork } from "@/shared/lib/unsavedWork";
import { dismissToast, silenceErrorToast, toastError } from "@/shared/ui/sonner";
import { parseAccess } from "@/tenancy/access";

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
  // Solo la organización en la que está ahora: una respuesta tardía de la anterior no muestra nada.
  const organizationId = parseAccess(profile?.access) === "business" ? profile?.tenant_id : undefined;

  const show = useEffectEvent((reload: OrganizationReload, error: ApiError) => {
    // Una pantalla que avisa todos sus errores (`meta.handlesError`) recibe el mismo: ni lo repite ni dice el de otra.
    silenceErrorToast(error.detail);
    if (reload.organizationId !== organizationId) return;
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
  // La pantalla y el aviso son de esa organización: se van al cambiar de perfil, también si la respuesta llegó justo en el medio.
  useEffect(() => {
    const shown = organizationReload(getAccessError());
    if (shown && shown.organizationId !== organizationId) clearAccessError();
    return () => { dismissToast(noticeId); silenceErrorToast(); };
  }, [organizationId]);
}
