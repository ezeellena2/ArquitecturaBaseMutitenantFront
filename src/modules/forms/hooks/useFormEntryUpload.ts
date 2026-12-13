import { sameDocumentOperation, sendDocument } from "../documents/api";
import { useFileUpload } from "@/shared/hooks/useFileUpload";
import { sameFormEntryOperation, sendFormEntry } from "../api/entry";

// El contrato multipart admite hasta 100 MiB de adjuntos en conjunto.
export const maxAttachedBytes = 100 * 1024 ** 2;

export function useFormEntryUpload() {
  return useFileUpload({
    files: (input) => input.files.map(({ file }) => file),
    maximumBytes: () => maxAttachedBytes,
    sameOperation: sameFormEntryOperation,
    send: (input, key, { signal, onProgress }) => sendFormEntry(input, key, signal, onProgress),
  });
}

export function useDocumentEntryUpload() {
  return useFileUpload({
    files: (input) => input.entry?.files.map(({ file }) => file) ?? [],
    maximumBytes: () => maxAttachedBytes,
    sameOperation: sameDocumentOperation,
    send: (input, key, { signal, onProgress }) => sendDocument(input, key, signal, onProgress),
  });
}
