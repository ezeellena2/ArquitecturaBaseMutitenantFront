import { emptyAssistantProposalValues, type AssistantProposalOption, type AssistantProposalValues } from "@/shared/assistant-actions";
import type { AssistantProposalResponse } from "@/shared/api/types";
import { folderEmoji } from "@/shared/ui/emojis/emojis";
import type { FormFolderDetailResponse } from "../api/types";

// Las siete acciones de carpetas del Asistente (E26, B6): lo propuesto pasa a los diálogos de siempre, sin guardar. Los campos son los
// de assistant-actions.json: `name`, `icon` y `parentFolder` de una carpeta, `forms` de una carpeta y `folders` de un formulario o un
// catálogo.

export interface ProposedFolder {
  readonly name: string;
  readonly icon: string;
  readonly parent: AssistantProposalOption | null;
}

const textOf = (value: unknown) => (typeof value === "string" ? value : "");

/** Una carpeta como queda con lo propuesto. Sin emoji, lleva el de siempre; sin carpeta donde ir, va al menú. */
export function toProposedFolder({ fields }: AssistantProposalValues): ProposedFolder | undefined {
  const name = textOf(fields.name?.value).trim();
  const parentId = textOf(fields.parentFolder?.value);
  if (!name) return undefined;
  return { name, icon: textOf(fields.icon?.value) || folderEmoji, parent: parentId ? { id: parentId, label: fields.parentFolder?.label ?? "" } : null };
}

/** La carpeta leída al abrir, con la forma de la propuesta: sobre esto se aplica lo propuesto al editar o mover. */
export function folderProposalBase(folder: Pick<FormFolderDetailResponse, "name" | "icon" | "parentFolderId" | "parentName">): AssistantProposalValues {
  return { ...emptyAssistantProposalValues, fields: {
    name: { value: folder.name },
    icon: { value: folder.icon },
    parentFolder: { value: folder.parentFolderId ?? null, label: folder.parentName ?? undefined },
  } };
}

/**
 * Lo asignado que la propuesta quiere quitar. Los diálogos de asignar leen lo suyo de a páginas, así que lo que cambia sale de las
 * operaciones: lo que suma va sobre esta base y lo que quita, de esta base.
 */
export function assignmentProposalBase(values: AssistantProposalResponse["values"], field: "forms" | "folders"): AssistantProposalValues {
  const removed = values.flatMap(({ field: name, value, label }) => {
    const operation = value as { readonly op?: unknown; readonly id?: unknown } | null;
    return name === field && operation?.op === "remove" && typeof operation.id === "string" ? [{ id: operation.id, label: label ?? "" }] : [];
  });
  return { ...emptyAssistantProposalValues, lists: { [field]: removed } };
}
