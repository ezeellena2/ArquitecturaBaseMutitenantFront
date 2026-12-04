import { useTranslation } from "react-i18next";
import { useParams } from "react-router";
import type { ModuleContentProps } from "@/shared/modules/types";
import { Page } from "@/shared/ui/Page";
import { formRecordsPath } from "../registration";
import { NewFormEditor, SavedFormEditor } from "./FormEditorPage";
import { FormRecordsShell } from "./FormRecordsPage";

/**
 * Ficha de un formulario (`/org/formularios/nuevo` y `/org/formularios/:id`, E14 F2 y F3):
 * delega el alta a `NewFormEditor` y la ficha guardada a `SavedFormEditor`, que monta las pestañas de `lib/formTabs.ts`
 * (sin barra mientras haya una sola pestaña, y con barra desde dos pestañas según la decisión 193).
 */
export function FormPage() {
  const { id } = useParams();
  return id ? <SavedFormEditor key={id} id={id} /> : <NewFormEditor />;
}

/** Ruta `/org/formularios/:id/tablero` hasta que F8 conecte el tablero completo. */
export function FormDashboardPlaceholderPage({ me }: ModuleContentProps) {
  return <FormRecordsShell me={me} activeTab="dashboard" />;
}

/** Ruta `/org/formularios/:id/respuestas/:recordId/completa` hasta que F6 conecte el detalle completo. */
export function FormRecordFullPlaceholderPage() {
  const { id = "" } = useParams();
  const { t } = useTranslation("forms");
  return (
    <Page
      title={t("forms:recordDetail.screen")}
      backTo={{ to: formRecordsPath(id), label: t("forms:recordDetail.backToRecords") }}
    />
  );
}
