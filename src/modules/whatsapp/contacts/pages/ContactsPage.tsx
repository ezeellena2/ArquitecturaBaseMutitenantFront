import { Contact, NotebookTabs } from "lucide-react";
import { maskPhone } from "@/shared/format/personalData";
import { useListOrigin } from "@/shared/hooks/useListReturn";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { useQuickDetail } from "@/shared/hooks/useQuickDetail";
import { repeatedNames } from "@/shared/lib/repeatedNames";
import { CompactIdentity, CompactPhoneRow } from "@/shared/ui/app/ListRow";
import { StatusBadge } from "@/shared/ui/format/StatusBadge";
import { QuickDetail } from "@/shared/ui/QuickDetail";
import { ContactAvatar } from "../components/ContactParts";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { useFormat } from "@/shared/format/useFormat";
import { usePagedQuery } from "@/shared/hooks/usePagedQuery";
import { useResourceOptions } from "@/shared/hooks/useResourceOptions";
import type { ModuleContentProps } from "@/shared/modules/types";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Button } from "@/shared/ui/button";
import { DataTable, type Column } from "@/shared/ui/DataTable";
import { FilterBar } from "@/shared/ui/FilterBar";
import { PencilIcon } from "@/shared/ui/icons";
import { Page, SublineSeparator } from "@/shared/ui/Page";
import { Pagination } from "@/shared/ui/Pagination";
import { RowActions } from "@/shared/ui/RowActions";
import { Surface } from "@/shared/ui/Surface";
import type { WhatsAppConsent, WhatsAppContactResponse } from "../../api/types";
import { contactQueryKey, fetchContact, contactsQueryKey, contactTagOptions, fetchContacts, tagMaxLength, type ContactsQuery } from "../api/contacts";
import { contactPath, contactDetail, consentTones, createContactColumns } from "../columns";
import { EditContactDialog } from "../components/EditContactDialog";
import { ImportContactsDialog } from "../components/ImportContactsDialog";
import { countOf } from "../../lib/values";

const contactFilterKeys = ["tag", "consent"] as const;
// Orden del filtro «Promociones» del tablero WA-Contactos: todas y después cada respuesta.
const consents: readonly (WhatsAppConsent | undefined)[] = [undefined, "Accepted", "Declined", "NoAnswer", "Unsubscribed"];
const allValue = "all";

type ContactDialog = { kind: "import"; returnFocusTo?: HTMLElement | null } | { kind: "edit"; contact: WhatsAppContactResponse; returnFocusTo?: HTMLElement | null };

export function ContactsPage({ me }: ModuleContentProps) {
  const { t } = useTranslation(["whatsapp", "common"]);
  const format = useFormat();
  const { phone } = useAppChrome();
  const navigate = useNavigate();
  const { filters, pagination, query, result: contacts, paginationProps } = usePagedQuery({
    filterKeys: contactFilterKeys, defaultSort: "name",
    // Una etiqueta más larga que el límite (una URL escrita a mano) no existe: no filtra.
    toQuery: (page, values): ContactsQuery => ({ ...page, tag: values.tag && values.tag.length <= tagMaxLength ? values.tag : undefined, consent: consents.find((consent) => consent !== undefined && consent === values.consent) }),
    queryKey: contactsQueryKey, queryFn: (contactsQuery) => fetchContacts(contactsQuery), meta: { silent: true, blocksView: true },
  });
  const [tagsOpen, setTagsOpen] = useState(false);
  const tags = useResourceOptions(contactTagOptions, tagsOpen);
  const [dialog, setDialog] = useState<ContactDialog | null>(null);
  const filtered = Boolean(query.tag || query.consent || pagination.search);
  const summary = contacts.data?.summary;

  const rows = contacts.data?.items ?? [];
  const ambiguous = repeatedNames(rows, (row) => row.name);
  const narrow = useMediaQuery("(max-width: 1279px)", { ignorePrint: true });
  const origin = useListOrigin(contacts.isSuccess && !contacts.isPlaceholderData && !contacts.isFetching);
  const canRead = me.effectivePermissions.organization.includes("whatsapp.customers");
  const { selection, open, close } = useQuickDetail(JSON.stringify(["contacts", query, canRead]), contacts.isFetching);
  const label = (row: WhatsAppContactResponse) => ambiguous(row) ? row.name + " · " + maskPhone(row.displayNumber) : row.name || maskPhone(row.displayNumber);
  const identity = (contact: WhatsAppContactResponse) => <CompactIdentity id={contact.id} leading={<ContactAvatar name={contact.name} />}
    title={contact.name || maskPhone(contact.displayNumber)} label={label(contact)} onOpen={(trigger) => open(contact.id, trigger, rows.indexOf(contact))} />;
  const rowActions = (contact: WhatsAppContactResponse) => {
    const name = label(contact);
    return <RowActions label={t("whatsapp:contacts.rowActions", { name })} title={name} showMenuTitle={ambiguous(contact)} actions={[
      { label: t("common:actions.viewDetail"), accessibleName: t("common:actions.viewDetail"), icon: Contact, onSelect: (trigger) => open(contact.id, trigger, rows.indexOf(contact)) },
      { label: t("whatsapp:contacts.actions.view"), accessibleName: t("whatsapp:contacts.actions.view"), icon: NotebookTabs, onSelect: () => { void navigate(contactPath(contact.id), { state: origin(contact.id) }); } },
      { label: t("whatsapp:contacts.actions.edit"), accessibleName: t("whatsapp:contacts.actions.edit"), icon: PencilIcon, onSelect: (trigger) => setDialog({ kind: "edit", contact, returnFocusTo: trigger }) },
    ]} />;
  };
  const columns: Column<WhatsAppContactResponse>[] = [
    ...createContactColumns(t, identity),
    { id: "actions", header: t("whatsapp:contacts.columns.actions"), type: "actions", cell: rowActions },
  ];
  const sortColumns = [...columns, { id: "lastConversationAtUtc", sortable: true, header: t("whatsapp:contacts.columns.lastConversation"), type: "dateTime" as const }];
  const upload = <Button type="button" variant="outline" className="min-h-11 shrink-0 bg-[var(--superficie)] text-[var(--marca-tx)] max-md:px-2 max-md:text-xs"
    onClick={(event) => setDialog({ kind: "import", returnFocusTo: event.currentTarget })}>
    {t(phone ? "whatsapp:contacts.import.short" : "whatsapp:contacts.import.open")}
  </Button>;

  return <>
    <Page title={t("whatsapp:contacts.title")} phoneBody="gray"
      summary={summary ? <><span>{t("whatsapp:contacts.summaryTotal", countOf(format, summary.total))}</span><SublineSeparator /><span>{t("whatsapp:contacts.summaryAccepting", countOf(format, summary.accepting))}</span></> : undefined}
      cover={{ leading: <Contact className="size-5" />, phoneAction: upload }} actions={phone ? undefined : upload}>
      <Surface className="overflow-hidden rounded-2xl max-md:mx-3 max-md:mt-3">
        <FilterBar phoneTools="compact" className="rounded-none border-0 md:p-4" sort={{ columns: sortColumns, value: pagination.sort, onChange: pagination.setSort }} screen={t("whatsapp:contacts.title")} label={t("whatsapp:contacts.filters.label")} searchLabel={t("whatsapp:contacts.filters.search")}
          searchValue={pagination.search ?? ""} onSearchChange={pagination.setSearch}
          filters={[
            { key: "tag", label: t("whatsapp:contacts.filters.tag"), menuLabel: t("whatsapp:contacts.filters.tagMenu"), remote: tags.remote, onOpenChange: setTagsOpen,
              selectedLabel: query.tag, value: query.tag ?? "", active: query.tag !== undefined,
              onChange: (value) => filters.setFilter("tag", value === allValue ? undefined : value),
              options: [{ value: allValue, label: t("whatsapp:contacts.filters.allTags") }, ...tags.items.map((tag) => ({ value: tag, label: tag }))] },
            { key: "consent", label: t("whatsapp:contacts.filters.consent"), menuLabel: t("whatsapp:contacts.filters.consentMenu"),
              value: query.consent ?? "", active: query.consent !== undefined,
              onChange: (value) => filters.setFilter("consent", value === allValue ? undefined : value),
              options: consents.map((consent) => ({ value: consent ?? allValue, label: consent ? format.formatEnum("WhatsAppConsent", consent) : t("whatsapp:contacts.filters.allConsents") })) },
          ]}
          clearLabel={t("common:actions.clearFilters")} onClear={filters.clear} />
        <DataTable preferList={narrow} columns={columns} rows={rows} rowKey={(contact) => contact.id} sort={pagination.sort} onSortChange={pagination.setSort}
            mobileRow={(contact) => <CompactPhoneRow identity={identity(contact)} trailing={rowActions(contact)}
              summary={<span className="inline-flex flex-wrap items-center gap-x-2">
                <StatusBadge tones={consentTones} value={contact.consent} />
                {contact.name && <span className="whitespace-nowrap">{maskPhone(contact.displayNumber)}</span>}
              </span>} />}
            isLoading={contacts.isPending} isFetching={contacts.isFetching}
            error={contacts.error ? apiErrorMessage(contacts.error, t) : undefined} failure={contacts.error} onRetry={() => { void contacts.refetch(); }}
            emptyTitle={filtered ? t("whatsapp:contacts.empty.filtered") : t("whatsapp:contacts.empty.all")}
            emptyAction={filtered ? <Button type="button" variant="outline" onClick={filters.clear}>{t("common:actions.clearFilters")}</Button> : undefined} />
          {paginationProps ? <Pagination {...paginationProps} /> : null}
      </Surface>
    </Page>
    {selection && canRead && rows.some((contact) => contact.id === selection.id) ? <QuickDetail selection={selection} onClose={close}
      title={t("whatsapp:contacts.detail.title")} queryKey={contactQueryKey(selection.id)} fullRecord
      load={(signal) => fetchContact(selection.id, signal)} matches={(row) => row.id === selection.id}
      onRead={(item, at) => {
        if (at > Math.max(contacts.dataUpdatedAt, contacts.errorUpdatedAt) && !contacts.isFetching
          && rows.find((row) => row.id === item.id)?.version !== item.version) void contacts.refetch();
      }}
      onMissing={() => contacts.refetch()} footer={(row) => <Button variant="outline" asChild className="min-h-11 max-md:w-full">
        <Link to={contactPath(row.id)} state={origin(row.id)}>{t("whatsapp:contacts.actions.view")}</Link>
      </Button>}>
      {(row) => contactDetail(row, t)}
    </QuickDetail> : null}

    {dialog?.kind === "import" ? <ImportContactsDialog returnFocusTo={dialog.returnFocusTo} onClose={() => setDialog(null)} /> : null}
    {dialog?.kind === "edit" ? <EditContactDialog contact={dialog.contact} returnFocusTo={dialog.returnFocusTo} onClose={() => setDialog(null)} /> : null}
  </>;
}
