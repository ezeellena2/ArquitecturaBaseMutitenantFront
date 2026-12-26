import { useTranslation } from "react-i18next";
import { HoldScreenDialog } from "./HoldScreenDialog";
import { useSessionHold } from "./sessionHold";

/// «Tu sesión se cerró» encima de lo que se estaba escribiendo, que queda detrás tal cual. Va en los providers de la app.
export function SessionEndedDialog() {
  const { t } = useTranslation();
  const hold = useSessionHold();
  if (!hold) return null;

  return <HoldScreenDialog
    sessionEnded
    title={t("sessionEnded.title")}
    description={t("sessionEnded.description")}
    failureMessage={hold.failure && t(`sessionEnded.${hold.failure}`)}
    leaveLabel={t("sessionEnded.leave")}
    actionLabel={t("sessionEnded.signIn")}
    actionHref={hold.signInHref}
    onLeave={hold.leave}
  />;
}
