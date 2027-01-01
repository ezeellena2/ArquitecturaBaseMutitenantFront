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
  formLabel?: string;
  states?: readonly FormDocumentState[];
  companies?: readonly string[];
  companyLabels?: Readonly<Record<string, string>>;
  senders?: readonly DocumentSenderOption[];
  received?: FormRecordReceivedPreset;
};

export function documentSearch(filters: SelectedDocumentFilters, search: string): FormDocumentFilters {
  return {
    form: filters.form,
    states: filters.states?.length ? [...filters.states].sort() : undefined,
    companies: filters.companies?.length ? [...filters.companies].sort() : undefined,
    senders: filters.senders?.length ? filters.senders.map(({ id, kind }) => ({ id, kind }))
      .sort((a, b) => a.kind === b.kind ? a.id.localeCompare(b.id) : a.kind.localeCompare(b.kind)) : undefined,
    received: filters.received ? { preset: filters.received } : undefined,
    search: search.trim() || undefined,
  };
}
