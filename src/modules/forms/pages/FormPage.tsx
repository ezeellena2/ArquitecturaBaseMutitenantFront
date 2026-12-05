import { useParams } from "react-router";
import { NewFormEditor, SavedFormEditor } from "./FormEditorPage";

/**
 * Ficha de un formulario (`/org/formularios/nuevo` y `/org/formularios/:id`, E14 F2 y F3):
 * delega el alta a `NewFormEditor` y la ficha guardada a `SavedFormEditor`, que monta las pestañas de `lib/formTabs.ts`
 * (sin barra mientras haya una sola pestaña, y con barra desde dos pestañas según la decisión 193).
 */
export function FormPage() {
  const { id } = useParams();
  return id ? <SavedFormEditor key={id} id={id} /> : <NewFormEditor />;
}
