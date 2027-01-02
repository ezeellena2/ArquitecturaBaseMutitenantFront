/** Traduce una dirección al nombre y la plantilla registrados. Ni los identificadores ni la consulta salen de acá. */
import { useTranslation } from "react-i18next";
import { matchAssistantScreen } from "@/shared/assistant-context/matchScreen";
import type { ModuleOrigin } from "@/shared/modules/types";

export interface RequestScreen { screen?: string; screenPath?: string }

export function useRequestScreen(origin: ModuleOrigin | undefined): RequestScreen {
  const { i18n } = useTranslation();
  const screen = origin && matchAssistantScreen("business", origin.pathname, origin.search)?.screen;
  return {
    screen: screen?.texts[i18n.language.startsWith("en") ? "en" : "es"].name,
    screenPath: screen?.route.split("?")[0],
  };
}
