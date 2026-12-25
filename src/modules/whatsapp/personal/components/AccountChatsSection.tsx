import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { AddLoginMethodDialog } from "@/shared/account/AddLoginMethodDialog";
import { apiErrorMessage, isNotFoundError } from "@/shared/api/errorMessage";
import { useFormat } from "@/shared/format/useFormat";
import { usePagedQuery } from "@/shared/hooks/usePagedQuery";
import { parseUtcInstant } from "@/shared/time/parseUtcInstant";
import { now } from "@/shared/time/serverClock";
import { ListCard } from "@/shared/ui/app/ListRow";
import { DataTable, type Column } from "@/shared/ui/DataTable";
import { WhatsAppIcon } from "@/shared/ui/icons";
import { InfoTip } from "@/shared/ui/InfoTip";
import { Pagination } from "@/shared/ui/Pagination";
import { RowActions } from "@/shared/ui/RowActions";
import { Section } from "@/shared/ui/Section";
import { StatusDot, type StatusTone } from "@/shared/ui/StatusDot";
import { whatsappLink } from "../../chats/lib/conversation";
import { accountChatsQueryKey, linkAccountWhatsAppChat, listAccountWhatsAppChats, sendChatLinkCode, type AccountWhatsAppChat } from "../api/chats";
import { personalMessagesQueryRoot } from "../api/messages";

const noChats: readonly AccountWhatsAppChat[] = [];
const tones: Record<AccountWhatsAppChat["link"] | "Suspended", StatusTone> = {
  Linked: "success", Unlinked: "neutral", NoChat: "neutral", Suspended: "warning",
};

export function AccountChatsSection() {
  const { t } = useTranslation(["whatsapp", "account", "errors"]);
  const format = useFormat();
  const client = useQueryClient();
  const [selected, setSelected] = useState<{ id: string; name: string; trigger: HTMLButtonElement | null } | null>(null);
  const { result, paginationProps } = usePagedQuery({
    filterKeys: [], prefix: "chats-", toQuery: ({ page, pageSize }) => ({ Page: page, PageSize: pageSize }),
    queryKey: accountChatsQueryKey, queryFn: listAccountWhatsAppChats, meta: { silent: true },
  });
  const rows = result.data?.items ?? noChats;
  const currentTime = useNoticeClock(rows);
  if (result.isError && isNotFoundError(result.error)) return null;

  function state(row: AccountWhatsAppChat) {
    const status = row.organizationStatus === "Suspended" ? "Suspended" : row.link;
    return <StatusDot tone={tones[status]} label={t(`whatsapp:personal.accountChats.states.${status}`)} />;
  }
  function notices(row: AccountWhatsAppChat) {
    if (row.organizationStatus !== "Active" || row.link !== "Linked") return t("whatsapp:personal.accountChats.notices.off");
    const until = row.noticesUntilUtc;
    const insideWindow = until && parseUtcInstant(until).getTime() > currentTime;
    if (insideWindow && format.isLoading) return null;
    const label = insideWindow ? t("whatsapp:personal.accountChats.notices.until", { date: format.formatDateTime(until) })
      : t("whatsapp:personal.accountChats.notices.template");
    return <span className="inline-flex flex-wrap items-center gap-x-1.5">
      {label}<InfoTip title={t("whatsapp:personal.accountChats.notices.about", { name: row.organizationName })}
        text={t(insideWindow ? "whatsapp:personal.accountChats.notices.untilHelp" : "whatsapp:personal.accountChats.notices.templateHelp",
          { name: row.organizationName })} />
    </span>;
  }
  function actions(row: AccountWhatsAppChat) {
    if (row.organizationStatus !== "Active") return null;
    const id = row.linkId;
    const name = row.organizationName;
    if (row.link === "Unlinked" && id) {
      const linkLabel = t("whatsapp:personal.accountChats.link");
      return <RowActions title={name} label={t("whatsapp:personal.accountChats.actions", { name })} actions={[
        { label: linkLabel, accessibleName: linkLabel, icon: WhatsAppIcon, onSelect: (trigger) => setSelected({ id, name, trigger }) },
      ]} />;
    }
    return row.link === "NoChat" && row.displayNumber
      ? <a className="whitespace-nowrap text-[var(--marca-tx)] underline" href={whatsappLink(row.displayNumber)} target="_blank" rel="noreferrer">{t("whatsapp:personal.accountChats.open")}</a>
      : null;
  }
  const columns: Column<AccountWhatsAppChat>[] = [
    { id: "organization", header: t("whatsapp:personal.accountChats.organization"), type: "custom", mobile: "primary", cell: (row) => <span className="inline-flex min-w-0 items-center gap-3 [overflow-wrap:anywhere]">
      <WhatsAppIcon aria-hidden="true" className="size-4 shrink-0 text-[var(--t3)]" />{row.organizationName}
    </span> },
    { id: "state", header: t("whatsapp:personal.accountChats.state"), type: "custom", cell: state },
    { id: "notices", header: t("whatsapp:personal.accountChats.notices.label"), type: "custom", cell: notices },
    { id: "actions", header: t("account:actions"), type: "actions", cell: actions },
  ];
  return <Section title={t("whatsapp:personal.accountChats.title")} headingIcon={<WhatsAppIcon className="size-4" />}>
    <DataTable columns={columns} rows={rows} rowKey={(row) => row.organizationId} isLoading={result.isPending} isFetching={result.isFetching}
      failure={result.error} error={result.isError ? apiErrorMessage(result.error, t) : undefined} onRetry={() => { void result.refetch(); }}
      emptyTitle={t("whatsapp:personal.accountChats.empty")} mobileRow={(row) => {
        const action = actions(row);
        return <ListCard title={row.organizationName} fields={[
          { label: t("whatsapp:personal.accountChats.state"), value: state(row) },
          { label: t("whatsapp:personal.accountChats.notices.label"), value: notices(row) },
        ]} trailing={row.link === "Unlinked" ? action : undefined} footer={row.link === "NoChat" ? action : undefined} />;
      }} />
    {paginationProps && paginationProps.totalPages > 1 ? <Pagination {...paginationProps} label={t("whatsapp:personal.accountChats.pagination")} disabled={result.isFetching} /> : null}
    {selected ? <AddLoginMethodDialog open returnFocusTo={selected.trigger} onOpenChange={(open) => { if (!open) setSelected(null); }}
      onComplete={() => setSelected(null)} verification={{
        id: selected.id, title: t("whatsapp:personal.accountChats.verify.title"),
        description: t("whatsapp:personal.accountChats.verify.hint", { name: selected.name }),
        successMessage: t("whatsapp:personal.accountChats.verify.success"),
        sendCode: (key) => sendChatLinkCode(selected.id, key),
        verifyCode: async (code, key) => {
          await linkAccountWhatsAppChat(selected.id, { code }, key);
          void client.invalidateQueries({ queryKey: personalMessagesQueryRoot });
        },
      }} /> : null}
  </Section>;
}

/** Refleja el cierre de la próxima ventana sin volver a consultar el listado. */
function useNoticeClock(rows: readonly AccountWhatsAppChat[]) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const current = now();
    let next = Infinity;
    for (const row of rows) {
      if (row.organizationStatus !== "Active" || row.link !== "Linked" || !row.noticesUntilUtc) continue;
      const until = parseUtcInstant(row.noticesUntilUtc).getTime();
      if (until > current) next = Math.min(next, until);
    }
    if (!Number.isFinite(next)) return;
    const timer = setTimeout(() => setTick((previous) => previous + 1), Math.min(86_400_000, Math.ceil(next - current)));
    return () => clearTimeout(timer);
  }, [rows, tick]);
  return now();
}
