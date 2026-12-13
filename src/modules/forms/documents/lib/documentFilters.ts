import type { FormRecordReceivedPreset } from "../../api/types";
import type { DocumentSenderOption, FormDocumentFilters, FormDocumentState } from "../types";

export const defaultDocumentSort = "-receivedAtUtc";
export const documentSelectionKey = "documento";
const sortable = ["formName", "sender", "senderKind", "receivedAtUtc", "state", "company", "record", "deleteAtUtc"];

export function documentSort(value?: string) {
  return value && sortable.includes(value.replace(/^-/, "")) ? value : defaultDocumentSort;
}

export type SelectedDocumentFilters = {
  form?: string;
  state?: FormDocumentState;
  company?: string;
  sender?: DocumentSenderOption;
  received?: FormRecordReceivedPreset;
};

export function documentSearch(filters: SelectedDocumentFilters, search: string): FormDocumentFilters {
  return {
    form: filters.form,
    states: filters.state ? [filters.state] : undefined,
    companies: filters.company ? [filters.company] : undefined,
    senders: filters.sender ? [{ id: filters.sender.id, kind: filters.sender.kind }] : undefined,
    received: filters.received ? { preset: filters.received } : undefined,
    search: search.trim() || undefined,
  };
}
