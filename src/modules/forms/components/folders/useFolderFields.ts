import { useState } from "react";
import { folderEmoji } from "@/shared/ui/emojis/emojis";

export interface FolderFieldValues {
  readonly name: string;
  readonly icon: string;
}

const emptyFields: FolderFieldValues = { name: "", icon: folderEmoji };

/** El nombre y el ícono de una carpeta mientras se cargan, y la vista «Elegir ícono», que ocupa el diálogo donde están. */
export function useFolderFields(initial: FolderFieldValues = emptyFields) {
  const [values, setValues] = useState<FolderFieldValues>({ name: initial.name, icon: initial.icon });
  const [attempted, setAttempted] = useState(false);
  const [picker, setPicker] = useState<"unused" | "open" | "closed">("unused");
  const name = values.name.trim();

  return {
    values,
    /** Como se guarda: sin espacios en las puntas. */
    name,
    icon: values.icon,
    nameMissing: attempted && !name,
    picking: picker === "open",
    /** Al volver del selector, el foco va a «Cambiar ícono» y no a Nombre, que en el teléfono levanta el teclado. */
    focusIcon: picker === "closed",
    change: (next: Partial<FolderFieldValues>) => setValues((current) => ({ ...current, ...next })),
    openPicker: () => setPicker("open"),
    closePicker: () => setPicker("closed"),
    /** Antes de guardar: sin nombre, lo dice en el campo, que es el primero del formulario, y le pasa el foco. */
    validate: (form: HTMLFormElement) => {
      setAttempted(true);
      if (!name) form.querySelector("input")?.focus();
      return Boolean(name);
    },
    /** Al volver a leer: lo que la persona no tocó toma lo guardado; lo que cambió queda como lo dejó. */
    adopt: (previous: FolderFieldValues, latest: FolderFieldValues) => setValues((current) => ({
      name: current.name === previous.name ? latest.name : current.name,
      icon: current.icon === previous.icon ? latest.icon : current.icon,
    })),
    reset: () => {
      setValues(emptyFields);
      setAttempted(false);
      setPicker("unused");
    },
  };
}

export type FolderFieldsState = ReturnType<typeof useFolderFields>;
