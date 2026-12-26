import { useMutation } from "@tanstack/react-query";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import { sameList } from "@/shared/lib/sameList";
import { createFormFolder } from "../../api/folders";
import type { CreateFormFolderRequest } from "../../api/types";

/** Guarda con la clave que da la propuesta del Asistente (`useAssistantProposal`). */
export type ProposalSend = <T>(save: (idempotencyKey: string) => Promise<T>) => Promise<T>;

const sameFolder = (previous: CreateFormFolderRequest, next: CreateFormFolderRequest) =>
  previous.name === next.name && previous.icon === next.icon && previous.parentFolderId === next.parentFolderId
  && sameList(previous.formIds, next.formIds);

/** El alta de una carpeta: con la clave de este formulario o, si la propuso el Asistente, con la de la propuesta. */
export function useCreateFolder(send?: ProposalSend) {
  const own = useIdempotentMutation((body: CreateFormFolderRequest, key: string) => createFormFolder(body, key),
    { sameOperation: sameFolder, meta: { handlesError: true }, gcTime: 0 });
  const proposed = useMutation({
    mutationFn: (body: CreateFormFolderRequest) => send!((key) => createFormFolder(body, key)),
    meta: { handlesError: true },
    gcTime: 0,
  });
  return send ? proposed : own;
}
