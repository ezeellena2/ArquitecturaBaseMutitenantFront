import { useTranslation } from "react-i18next";
import { usePermissions } from "@/auth/usePermissions";
import type { PlatformTenantHistoryResponse } from "@/shared/api/types";
import { CompactPhoneRow } from "@/shared/ui/app/ListRow";
import { CursorTable } from "@/shared/ui/CursorTable";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { DateText } from "@/shared/ui/format/DateText";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { useQuickDetail } from "@/shared/hooks/useQuickDetail";
import { QuickDetail } from "@/shared/ui/QuickDetail";
import { fetchTenantHistory, tenantHistoryQueryKey } from "../api/tenants";
import { createOrganizationHistoryColumns, historyIdentity } from "../columns";
import { useOrganizationHistory } from "./useOrganizationHistory";

export function OrganizationHistoryTab({ id }: { id: string }) {
  const { t } = useTranslation(["platformTenants", "common"]);
  const { canPlatform } = usePermissions();
  const read = canPlatform("platform.tenants.read");
  const { phone } = useAppChrome();
  const history = useOrganizationHistory(id);
  const { selection, open, close } = useQuickDetail(JSON.stringify([id, read]), history.isFetching);
  const show = (row: PlatformTenantHistoryResponse, trigger: HTMLElement) => open(row.id, trigger, (phone ? history.items : history.cursorPage.items).indexOf(row));
  // El cursor identifica solo la tanda. Una nueva alta puede haber desplazado el movimiento consultado.
  const page = selection ? history.data?.pages.findIndex(({ items }) => items.some((item) => item.id === selection.id)) : undefined;
  const after = page !== undefined ? history.data?.pageParams[page] : undefined;
  return <>
    <CursorTable<PlatformTenantHistoryResponse> list={history} columns={createOrganizationHistoryColumns(t, show)} rowKey={(row) => row.id}
      mobileRow={(row) => <CompactPhoneRow identity={historyIdentity(row, show)} summary={<DateText value={row.occurredAtUtc} kind="dateTime" />} />}
      emptyTitle={t("platformTenants:detail.historyEmpty")} />
    {selection && read && (after === null || typeof after === "string") ? <QuickDetail selection={selection} onClose={close}
      title={t("platformTenants:quick.history")} queryKey={tenantHistoryQueryKey(id)}
      load={async (signal) => (await fetchTenantHistory(id, after, undefined, signal)).items.find((row) => row.id === selection.id)}
      matches={(row) => row.id === selection.id} onMissing={() => history.refetch()}>
      {(row) => <DetailGrid layout="summary" items={[
        { key: "action", label: t("platformTenants:detail.historyColumns.what"), value: row.action },
        { key: "when", label: t("platformTenants:detail.historyColumns.when"), value: <DateText value={row.occurredAtUtc} kind="dateTime" /> },
        { key: "actor", label: t("platformTenants:detail.historyColumns.who"), value: row.actor || <EmptyValue /> },
        { key: "reason", label: t("platformTenants:detail.historyColumns.reason"), value: row.reason || <EmptyValue /> },
      ]} />}
    </QuickDetail> : null}
  </>;
}
