import { useTranslation } from "react-i18next";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Page } from "@/shared/ui/Page";
import { AssistantHome, type AssistantHomeProps } from "./AssistantHome";

/** El marco y Page son dueños de la barra y de la navegación del teléfono. Como chat, el hilo se desplaza adentro y la
 * caja de escribir queda abajo (M-Asistente-Org, -Personal y -Plat). */
export function AssistantPhonePage(props: AssistantHomeProps) {
  const { t } = useTranslation("assistant");
  const { phone } = useAppChrome();
  // El enlace de una respuesta por WhatsApp también se abre en la compu: ahí el hilo ocupa el alto que queda, como en el Inicio.
  return <div className={phone ? "contents" : "flex h-full min-h-0 flex-col"}>
    <Page title={t("title")} phoneBody="chat" bodyClassName="flex min-h-0 flex-1 flex-col px-4 pt-4 lg:px-6">
      <AssistantHome {...props} />
    </Page>
  </div>;
}
