import type { TFunction } from "i18next";
import type { ReactNode } from "react";
import type { PageTab, PageTabs } from "@/shared/ui/Page";

export type FormTabKey = "design";

export interface FormTabSlots {
  readonly design: ReactNode;
}

/**
 * Las pestañas de un formulario guardado, armadas exclusivamente para `Page tabs` (E14 F2, decisión 193):
 * mientras exista solo «Diseño», `Page` dibuja el contenido sin barra de pestañas; las etapas siguientes
 * suman «Respuestas», «Tablero» y «Para aprobar» acá mismo.
 */
export function createFormTabItems(t: TFunction, slots: FormTabSlots): PageTab[] {
  return [
    { value: "design", label: t("forms:form.tabs.design"), content: slots.design },
  ];
}

export function createFormTabs(
  t: TFunction,
  value: FormTabKey,
  onValueChange: (value: FormTabKey) => void,
  slots: FormTabSlots,
): PageTabs {
  return {
    label: t("forms:form.tabsLabel"),
    value,
    onValueChange: (next) => onValueChange(next as FormTabKey),
    items: createFormTabItems(t, slots),
  };
}
