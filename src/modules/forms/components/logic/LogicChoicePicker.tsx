import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useCurrentUser } from "@/auth/useCurrentUser";
import { useFormat } from "@/shared/format/useFormat";
import { useResourceOptions } from "@/shared/hooks/useResourceOptions";
import { Picker, type PickerOption } from "@/shared/ui/Picker";
import {
  activeCatalogItemOptions, catalogItemsQueryKey, catalogQueryKey, fetchCatalog, fetchCatalogItems,
  fetchSelectedCatalogContacts, fetchSelectedCatalogMembers,
  sampleContactOptions, sampleMemberOptions,
} from "../../api/catalogs";
import { catalogRestrictedMessage } from "../../lib/catalogStatus";
import type { FormQuestionDraft } from "../../lib/formDraft";
import { choiceReferenceId } from "../../lib/formDraftLogic";

interface Props {
  readonly id?: string;
  readonly label?: string;
  readonly source: FormQuestionDraft;
  readonly values: readonly string[];
  readonly multiple: boolean;
  readonly disabled?: boolean;
  readonly "aria-invalid"?: boolean;
  readonly "aria-describedby"?: string;
  readonly onChange: (values: string[]) => void;
}

export function LogicChoicePicker(props: Props) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const [open, setOpen] = useState(false);
  const { source, values, disabled, multiple, onChange } = props;
  const catalogId = source.catalogId ?? "";
  const { data: me } = useCurrentUser();
  const allowed = me?.effectivePermissions.organization.includes("formcatalogs.read") ?? false;
  const catalog = useQuery({
    queryKey: catalogQueryKey(catalogId),
    queryFn: ({ signal }) => fetchCatalog(catalogId, signal),
    enabled: allowed && Boolean(catalogId) && (open || values.length > 0),
    meta: { silent: true },
  });
  const origin = allowed ? catalog.data?.source : undefined;
  const enabled = open && !disabled;
  const manual = useResourceOptions(activeCatalogItemOptions(catalogId), enabled && origin === "Manual");
  const members = useResourceOptions(sampleMemberOptions, enabled && origin === "Members");
  const contacts = useResourceOptions(sampleContactOptions, enabled && origin === "Contacts");
  const fromMembers = origin === "Members";
  const fromContacts = origin === "Contacts";
  const known = new Map<string, string>();
  if (fromMembers) for (const member of members.knownItems) known.set(member.memberId, member.name);
  if (fromContacts) for (const contact of contacts.knownItems) known.set(contact.contactId, contact.name);
  if (origin === "Manual") for (const item of manual.knownItems) known.set(item.id, item.text);
  const missingSelected = values.filter((value) => !known.has(value));
  const selectedQuery = { ids: [...missingSelected].sort(), pageSize: 100 as const };
  const selected = useQuery({
    queryKey: catalogItemsQueryKey(catalogId, selectedQuery),
    queryFn: ({ signal }) => fetchCatalogItems(catalogId, selectedQuery, signal),
    enabled: origin === "Manual" && missingSelected.length > 0,
    meta: { silent: true },
  });
  const memberNames = useQuery({
    queryKey: [...sampleMemberOptions.queryKeyRoot, selectedQuery],
    queryFn: ({ signal }) => fetchSelectedCatalogMembers(selectedQuery.ids, signal),
    enabled: fromMembers && missingSelected.length > 0,
    meta: { silent: true },
  });
  const contactNames = useQuery({
    queryKey: [...sampleContactOptions.queryKeyRoot, selectedQuery],
    queryFn: ({ signal }) => fetchSelectedCatalogContacts(selectedQuery.ids, signal),
    enabled: fromContacts && missingSelected.length > 0,
    meta: { silent: true },
  });
  if (origin === "Manual") for (const item of selected.data?.items ?? []) known.set(item.id, item.text);
  const options: PickerOption[] = source.kind === "YesNo"
    ? [true, false].map((answer) => ({ value: String(answer), label: format.formatBoolean(answer) }))
    : catalogId
      ? fromMembers ? members.items.map((member) => ({ value: member.memberId, label: member.name }))
        : fromContacts ? contacts.items.map((contact) => ({ value: contact.contactId, label: contact.name }))
          : origin === "Manual" ? manual.items.map((item) => ({ value: item.id, label: item.text })) : []
      : source.options.map((item) => ({ value: choiceReferenceId(item), label: item.label }));
  const selectedOptions = values.flatMap((value): PickerOption[] => {
    if (options.some((option) => option.value === value)) return [];
    const knownLabel = known.get(value);
    const fallback = selected.isFetching || catalog.isFetching || memberNames.isFetching || contactNames.isFetching ? "loadingOption"
      : catalogId && origin !== "Manual" ? "selectedOption" : "missingOption";
    return [{ value, label: knownLabel ?? t(`formEditor.logic.${fallback}`) }];
  });
  const common = {
    id: props.id, label: props.label, disabled, options, selectedOptions,
    disabledReason: catalogId && !allowed ? t("formEditor.catalogQuestion.permissionRequired") : undefined,
    "aria-invalid": props["aria-invalid"],
    "aria-describedby": props["aria-describedby"],
    remote: origin === "Manual" ? manual.remote : fromMembers ? members.remote : fromContacts ? contacts.remote : undefined,
    emptyReason: fromContacts ? catalogRestrictedMessage(contacts.data?.restrictedReason ?? contactNames.data?.restrictedReason, t) : undefined,
    onOpenChange: setOpen,
  };
  return multiple
    ? <Picker {...common} multiple value={values} onChange={onChange} />
    : <Picker {...common} value={values[0] ?? null} onChange={(value) => onChange([value])} />;
}
