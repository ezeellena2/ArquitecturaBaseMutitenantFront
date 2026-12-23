import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Contact, MessageCircle, Plus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router";
import { toastInfo, toastSuccess } from "@/shared/ui/sonner";
import { apiErrorMessage, toastActionError } from "@/shared/api/errorMessage";
import { useFormat } from "@/shared/format/useFormat";
import { repeatedNames } from "@/shared/lib/repeatedNames";
import { maskPhone } from "@/shared/format/personalData";
import { useQuickDetail } from "@/shared/hooks/useQuickDetail";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { QuickDetail } from "@/shared/ui/QuickDetail";
import { usePagination } from "@/shared/hooks/usePagination";
import { Button } from "@/shared/ui/button";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { DataTable } from "@/shared/ui/DataTable";
import { RotateIcon, SwapIcon, UnlinkIcon } from "@/shared/ui/icons";
import { LoadErrorPage } from "@/shared/ui/LoadErrorPage";
import { Page, SublineSeparator } from "@/shared/ui/Page";
import { Pagination } from "@/shared/ui/Pagination";
import { RowActions } from "@/shared/ui/RowActions";
import { Surface } from "@/shared/ui/Surface";
import type { WhatsAppNumberResponse } from "../../api/types";
import { checkNumber, connectNumber, disconnectNumber, fetchNumber, fetchNumbers, numberQueryKey, numbersQueryKey, numbersQueryRoot } from "../api/numbers";
import { numberCompany, numberDetail, numberRows } from "../columns";
import { ConnectNumberDialog } from "../components/ConnectNumberDialog";
import { NumberCompanyDialog } from "../components/NumberCompanyDialog";
import { PaymentMissingDialog } from "../components/PaymentMissingDialog";
import { QualityLowDialog } from "../components/QualityBadge";
import { ReconnectNumberDialog } from "../components/ReconnectNumberDialog";
import { RestrictedNumberDialog } from "../components/RestrictedNumberDialog";
import { useConnectNumber } from "../signup/useConnectNumber";

type InfoKind = "payment" | "reconnect" | "restricted" | "qualityLow";

type Open =
  | { kind: "connect" }
  | { kind: "company" | "disconnect" | InfoKind; number: WhatsAppNumberResponse; trigger?: HTMLElement | null };

/** «Para resolver» lleva acá el número que necesita atención (`?numero=<id>`): abre el aviso que le corresponde. */
const focusKey = "numero";

function infoKindForStatus(status: WhatsAppNumberResponse["status"]): "payment" | "reconnect" | "restricted" | null {
  if (status === "PaymentMissing") return "payment";
  if (status === "ReconnectRequired") return "reconnect";
  if (status === "Restricted") return "restricted";
  return null;
}

/// Administración › WhatsApp › Números (WA-Admin, WA-Admin-Pago, WA-Admin-Vacio, WA-Alta y sus M-*): los números de la
/// organización, su estado, calidad de envío en Meta y los mensajes de servicio del mes (D1), más el alta y reconexión
/// embebida de Meta.
export function NumbersPage() {
  const { t } = useTranslation(["whatsapp", "common"]);
  const format = useFormat();
  const queryClient = useQueryClient();
  const pagination = usePagination();
  const [searchParams, setSearchParams] = useSearchParams();
  const [open, setOpen] = useState<Open | null>(null);
  const query = { page: pagination.page, pageSize: pagination.pageSize };
  const list = useQuery({ queryKey: numbersQueryKey(query), queryFn: ({ signal }) => fetchNumbers(query, signal), placeholderData: keepPreviousData,
    meta: { silent: true, blocksView: true } });
  const focusId = searchParams.get(focusKey);
  const focused = useQuery({ queryKey: numberQueryKey(focusId ?? ""), queryFn: ({ signal }) => fetchNumber(focusId ?? "", signal), enabled: focusId !== null,
    meta: { silent: true } });
  const refresh = () => queryClient.invalidateQueries({ queryKey: numbersQueryRoot });

  function clearFocus() {
    if (focusId !== null) setSearchParams((params) => { params.delete(focusKey); return params; }, { replace: true });
  }

  function closeDialog() {
    setOpen(null);
    clearFocus();
  }

  // Cancelada la ventana de Meta, o con el selector o un aviso de error en camino, el aviso «… necesita reconectarse» se
  // cierra: con el estado de ahora, no con el del clic que abrió la ventana (nunca queda un diálogo debajo de otro).
  const connection = useConnectNumber({
    variant: "organization",
    connect: connectNumber,
    onConnected: async () => { closeDialog(); await refresh(); },
    onAborted: () => {
      setOpen((current) => (current?.kind === "reconnect" ? null : current));
      clearFocus();
    },
  });
  const check = useMutation({
    mutationFn: (number: WhatsAppNumberResponse) => checkNumber(number.id, { version: number.version }),
    onSuccess: async (result) => {
      if (result.status === "PaymentMissing") {
        toastInfo(t("whatsapp:numbers.payment.stillMissing"));
        closeDialog();
      } else if (result.status === "ReconnectRequired") {
        setOpen({ kind: "reconnect", number: result });
      } else if (result.status === "Restricted") {
        setOpen({ kind: "restricted", number: result });
      } else {
        toastSuccess(t("whatsapp:numbers.payment.ok"));
        closeDialog();
      }
      await refresh();
    },
    onError: (error) => toastActionError(error, t),
  });
  const disconnect = useMutation({
    mutationFn: (number: WhatsAppNumberResponse) => disconnectNumber(number.id, number.version),
    onSuccess: async (_result, number) => {
      toastSuccess(t("whatsapp:numbers.disconnect.done", { number: format.formatPhone(number.displayNumber) }));
      await refresh();
    },
    onError: (error) => toastActionError(error, t),
  });

  const { phone } = useAppChrome();
  const narrow = useMediaQuery("(max-width: 1279px)", { ignorePrint: true });
  const detail = useQuickDetail(JSON.stringify(["whatsapp-numbers", query]), list.isFetching);
  const data = list.data;
  if (!data && list.isError) return <LoadErrorPage screen={t("whatsapp:numbers.title")} onRetry={() => { void list.refetch(); }} />;
  const signup = data?.signup ?? null;
  const total = data?.numbers.totalCount ?? 0;
  const summary = data ? total === 0 ? t("whatsapp:numbers.summary.none") : <>
    {t("whatsapp:numbers.summary.count", { count: total, value: format.formatInteger(total) })}
    {data.reconnectRequired > 0 ? <><SublineSeparator />{t("whatsapp:numbers.summary.reconnectRequired", { count: data.reconnectRequired, value: format.formatInteger(data.reconnectRequired) })}</> : null}
    {data.restricted > 0 ? <><SublineSeparator />{t("whatsapp:numbers.summary.restricted", { count: data.restricted, value: format.formatInteger(data.restricted) })}</> : null}
    {data.paymentMissing > 0 ? <><SublineSeparator />{t("whatsapp:numbers.summary.paymentMissing", { count: data.paymentMissing, value: format.formatInteger(data.paymentMissing) })}</> : null}
  </> : undefined;
  const phoneLabel = (number: WhatsAppNumberResponse) => format.formatPhone(number.displayNumber);
  const rows = data?.numbers.items ?? [];
  const masked = (number: WhatsAppNumberResponse) => maskPhone(number.displayNumber) + " · " + numberCompany(number, t);
  const ambiguous = repeatedNames(rows, masked);
  const label = (number: WhatsAppNumberResponse) => ambiguous(number)
    ? phoneLabel(number) + " · " + numberCompany(number, t) : masked(number);
  const showDetail = (number: WhatsAppNumberResponse, trigger: HTMLElement | null) => detail.open(number.id, trigger, rows.indexOf(number));
  const showStatusInfo = (number: WhatsAppNumberResponse, trigger?: HTMLElement | null) => {
    const kind = infoKindForStatus(number.status);
    if (kind) setOpen({ kind, number, trigger });
  };
  const startConnect = () => {
    if (!signup) return;
    connection.prepare(signup);
    setOpen({ kind: "connect" });
  };
  const startReconnect = (number: WhatsAppNumberResponse) => {
    if (!signup) return;
    setOpen({ kind: "reconnect", number });
    connection.reconnect(signup, number.id, number.company?.id ?? null);
  };

  const linkedKind = focused.data ? infoKindForStatus(focused.data.status) : null;
  const linked = focused.data && linkedKind && open === null ? { kind: linkedKind, number: focused.data, trigger: undefined } : null;
  const active = open ?? linked;

  const rowActions = (number: WhatsAppNumberResponse) => number.status === "Disconnected" ? null : <RowActions label={t("whatsapp:numbers.rowActions", { number: label(number) })} title={label(number)} showMenuTitle={ambiguous(number)}
    pending={check.isPending && check.variables?.id === number.id}
    actions={[
      { label: t("common:actions.viewDetail"), accessibleName: t("common:actions.viewDetail"), icon: Contact, onSelect: (trigger) => showDetail(number, trigger) },
      { label: t("whatsapp:numbers.actions.reconnect"), accessibleName: t("whatsapp:numbers.actions.reconnect"), icon: RotateIcon,
        onSelect: () => startReconnect(number), hidden: number.status !== "ReconnectRequired" || !signup },
      { label: t("whatsapp:numbers.actions.changeCompany"), accessibleName: t("whatsapp:numbers.actions.changeCompany"), icon: SwapIcon,
        onSelect: (trigger) => setOpen({ kind: "company", number, trigger }) },
      { label: t("whatsapp:numbers.actions.check"), accessibleName: t("whatsapp:numbers.actions.check"), icon: RotateIcon,
        onSelect: () => check.mutate(number), hidden: number.status !== "PaymentMissing" },
      { label: t("whatsapp:numbers.actions.disconnect"), accessibleName: t("whatsapp:numbers.actions.disconnect"), icon: UnlinkIcon, destructive: true,
        onSelect: (trigger) => setOpen({ kind: "disconnect", number, trigger }) },
    ]} />;
  const { columns, mobileRow } = numberRows(t, label, showDetail, showStatusInfo, rowActions);
  const connect = signup ? <Button type="button" variant={total ? "outline" : "default"}
    className={total ? "min-h-11 shrink-0 bg-[var(--superficie)] px-3 text-[var(--marca-tx)] max-md:px-2 max-md:text-xs" : "min-h-11"}
    onClick={startConnect} pending={connection.connecting} pendingLabel={t("whatsapp:numbers.actions.connecting")}>
    {!phone ? <Plus aria-hidden="true" className="size-3.5" /> : null}{t("whatsapp:numbers.actions.connect")}
  </Button> : undefined;
  const selected = detail.selection;

  return <>
    <Page title={t("whatsapp:numbers.title")} summary={summary} phoneBody="gray"
      cover={total ? { leading: <MessageCircle className="size-5" />, phoneAction: connect } : undefined}
      actions={total && !phone ? connect : undefined}>
      <Surface className="overflow-hidden rounded-2xl max-md:mx-3 max-md:mt-3 [&_tbody_tr]:h-14 [&_td]:shadow-none! [&_th]:shadow-none! [&_th]:bg-[var(--s2)]!">
        <DataTable preferList={narrow} columns={columns} rows={rows} rowKey={(number) => number.id} mobileRow={mobileRow}
          emptyAction={total ? undefined : connect} emptyDescription={!total && signup ? t("whatsapp:numbers.emptyHint") : undefined} failure={list.error}
          isLoading={list.isPending} isFetching={list.isFetching} error={list.error ? apiErrorMessage(list.error, t) : undefined}
          onRetry={() => { void list.refetch(); }} emptyTitle={t("whatsapp:numbers.empty")} />
        {data && data.numbers.totalCount > data.numbers.pageSize && data.numbers.totalPages !== undefined && data.numbers.hasPrevious !== undefined && data.numbers.hasNext !== undefined
          ? <Pagination page={data.numbers.page} pageSize={data.numbers.pageSize} totalCount={data.numbers.totalCount} totalPages={data.numbers.totalPages}
            hasPrevious={data.numbers.hasPrevious} hasNext={data.numbers.hasNext} onPageChange={pagination.setPage} onPageSizeChange={pagination.setPageSize} /> : null}
      </Surface>
    </Page>
    {selected && rows.some((row) => row.id === selected.id) ? <QuickDetail selection={selected} title={t("whatsapp:numbers.detail")}
      queryKey={numberQueryKey(selected.id)} load={(signal) => fetchNumber(selected.id, signal)}
      matches={(number) => number.id === selected.id} onClose={detail.close} onMissing={refresh}>
      {(number) => numberDetail(t, number, (current) => {
        detail.close();
        setOpen({ kind: "qualityLow", number: current, trigger: selected.trigger });
      })}
    </QuickDetail> : null}
    {open?.kind === "connect" && signup ? <ConnectNumberDialog onClose={() => setOpen(null)}
      onContinue={(companyId) => { setOpen(null); connection.begin(signup, companyId); }} /> : null}
    {open?.kind === "company" ? <NumberCompanyDialog number={open.number} returnFocusTo={open.trigger} onClose={() => setOpen(null)}
      title={t("whatsapp:numbers.company.title", { number: phoneLabel(open.number) })} /> : null}
    {active?.kind === "payment" ? <PaymentMissingDialog title={t("whatsapp:numbers.payment.title", { number: phoneLabel(active.number) })}
      detail={t("whatsapp:numbers.payment.detail", { free: format.formatInteger(active.number.freeServiceMessages) })}
      checking={check.isPending} onCheck={() => check.mutate(active.number)} onClose={closeDialog} returnFocusTo={active.trigger} /> : null}
    {active?.kind === "reconnect" && !connection.waiting ? <ReconnectNumberDialog
      title={t("whatsapp:numbers.reconnect.title", { number: phoneLabel(active.number) })}
      reason={t("whatsapp:numbers.reconnect.reason")}
      detail={t("whatsapp:numbers.reconnect.detail")}
      reconnecting={connection.connecting}
      canReconnect={Boolean(signup)}
      onReconnect={() => startReconnect(active.number)}
      onClose={closeDialog}
      returnFocusTo={active.trigger} /> : null}
    {active?.kind === "restricted" ? <RestrictedNumberDialog number={active.number} onClose={closeDialog} returnFocusTo={active.trigger} /> : null}
    {open?.kind === "qualityLow" ? <QualityLowDialog number={open.number} returnFocusTo={open.trigger} onClose={() => setOpen(null)} /> : null}
    <ConfirmDialog open={open?.kind === "disconnect"} onOpenChange={(value) => { if (!value) setOpen(null); }} destructive
      returnFocusTo={open?.kind === "disconnect" ? open.trigger : undefined}
      title={open?.kind === "disconnect" ? t("whatsapp:numbers.disconnect.title", { number: phoneLabel(open.number) }) : ""}
      description={t("whatsapp:numbers.disconnect.description")} confirmLabel={t("whatsapp:numbers.actions.disconnect")}
      pending={disconnect.isPending} pendingLabel={t("whatsapp:numbers.disconnect.disconnecting")}
      // La confirmación espera la respuesta y se cierra con ella, sea cual sea («Criterio · Diálogos»).
      onConfirm={() => { if (open?.kind === "disconnect") disconnect.mutate(open.number, { onSettled: () => setOpen(null) }); }} />
    {connection.ui}
  </>;
}
