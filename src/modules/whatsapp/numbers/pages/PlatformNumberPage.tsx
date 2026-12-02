import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toastInfo, toastSuccess } from "@/shared/ui/sonner";
import { toastActionError } from "@/shared/api/errorMessage";
import { useFormat } from "@/shared/format/useFormat";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { SettingsItem } from "@/shared/ui/app/SettingsGroup";
import { Button } from "@/shared/ui/button";
import { EmptyState } from "@/shared/ui/EmptyState";
import { StatusBadge } from "@/shared/ui/format/StatusBadge";
import { PhoneIcon, RotateIcon } from "@/shared/ui/icons";
import { InfoButton } from "@/shared/ui/InfoButton";
import { List, ListItem } from "@/shared/ui/List";
import { LoadErrorPage } from "@/shared/ui/LoadErrorPage";
import { Page } from "@/shared/ui/Page";
import { RowActions } from "@/shared/ui/RowActions";
import { Section } from "@/shared/ui/Section";
import { Surface } from "@/shared/ui/Surface";
import { Switch } from "@/shared/ui/switch";
import type { PlatformWhatsAppNumberResponse, WhatsAppNumberResponse } from "../../api/types";
import { checkPlatformNumber, connectPlatformNumber, fetchPlatformNumber, platformNumberQueryKey, updatePlatformNumber } from "../api/numbers";
import { NumberUsage } from "../components/NumberUsage";
import { PaymentMissingDialog } from "../components/PaymentMissingDialog";
import { ReconnectNumberDialog } from "../components/ReconnectNumberDialog";
import { RestrictedNumberDialog } from "../components/RestrictedNumberDialog";
import { useConnectNumber } from "../signup/useConnectNumber";
import { numberStatusTones } from "../status";

type Notice = { kind: "payment" | "reconnect" | "restricted"; trigger?: HTMLElement | null };

/// Plataforma › Administración › WhatsApp › Número (Plat-WA-Numero, Plat-WA-Alta y sus M-*): el único número de la
/// plataforma, qué hace (los códigos y avisos, siempre; las Consultas, con su interruptor) y su alta o reconexión embebida.
/// Conectar otro lo reemplaza.
export function PlatformNumberPage() {
  const { t } = useTranslation(["whatsapp", "common"]);
  const format = useFormat();
  const { phone } = useAppChrome();
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState<Notice | null>(null);
  const read = useQuery({ queryKey: platformNumberQueryKey, queryFn: ({ signal }) => fetchPlatformNumber(signal), meta: { silent: true, blocksView: true } });
  const refresh = () => queryClient.invalidateQueries({ queryKey: platformNumberQueryKey });
  const connection = useConnectNumber({
    variant: "platform",
    connect: connectPlatformNumber,
    onConnected: async () => { setNotice(null); await refresh(); },
    onAborted: () => setNotice((current) => (current?.kind === "reconnect" ? null : current)),
  });
  const written = (result: PlatformWhatsAppNumberResponse) => queryClient.setQueryData(platformNumberQueryKey, result);
  const check = useMutation({
    mutationFn: (number: WhatsAppNumberResponse) => checkPlatformNumber({ version: number.version }),
    onSuccess: (result) => {
      written(result);
      if (result.number?.status === "PaymentMissing") {
        toastInfo(t("whatsapp:numbers.payment.stillMissing"));
        setNotice(null);
      } else if (result.number?.status === "ReconnectRequired") {
        setNotice({ kind: "reconnect" });
      } else if (result.number?.status === "Restricted") {
        setNotice({ kind: "restricted" });
      } else {
        toastSuccess(t("whatsapp:numbers.payment.ok"));
        setNotice(null);
      }
    },
    onError: (error) => toastActionError(error, t),
  });
  const consultations = useMutation({
    mutationFn: ({ enabled, number }: { enabled: boolean; number: WhatsAppNumberResponse }) => updatePlatformNumber({ consultationsEnabled: enabled, version: number.version }),
    onSuccess: (result) => {
      written(result);
      toastSuccess(t(result.consultationsEnabled ? "whatsapp:numbers.platform.consultationsOn" : "whatsapp:numbers.platform.consultationsOff"));
    },
    onError: async (error) => {
      toastActionError(error, t);
      await refresh();
    },
  });

  const data = read.data;
  if (!data && read.isError) return <LoadErrorPage screen={t("whatsapp:numbers.platform.title")} onRetry={() => { void read.refetch(); }} />;
  const number = data?.number ?? null;
  const signup = data?.signup ?? null;
  const connect = () => { if (signup) connection.begin(signup); };
  const startReconnect = (current: WhatsAppNumberResponse) => {
    if (!signup) return;
    setNotice({ kind: "reconnect" });
    connection.reconnect(signup, current.id);
  };

  const attention = number?.status === "PaymentMissing" || number?.status === "ReconnectRequired" || number?.status === "Restricted";
  const summary = !data ? undefined : number
    ? <span className={attention ? "text-[var(--peligro)]" : undefined}>{format.formatEnum("WhatsAppNumberStatus", number.status)}</span>
    : t("whatsapp:numbers.summary.noNumber");
  const connectButton = signup ? <Button type="button" onClick={connect} pending={connection.connecting} pendingLabel={t("whatsapp:numbers.actions.connecting")}>
    <Plus aria-hidden="true" className="size-3.5" strokeWidth={2.25} />{t("whatsapp:numbers.actions.connect")}
  </Button> : undefined;

  function infoButtonFor(current: WhatsAppNumberResponse) {
    if (current.status === "PaymentMissing") {
      return <InfoButton label={t("whatsapp:numbers.platform.whyNoMessages")} onClick={() => setNotice({ kind: "payment" })} />;
    }
    if (current.status === "ReconnectRequired") {
      return <InfoButton label={t("whatsapp:numbers.platform.whyReconnect")} onClick={() => setNotice({ kind: "reconnect" })} />;
    }
    if (current.status === "Restricted") {
      return <InfoButton label={t("whatsapp:numbers.whatItMeans")} onClick={() => setNotice({ kind: "restricted" })} />;
    }
    return null;
  }

  function body(current: WhatsAppNumberResponse, response: PlatformWhatsAppNumberResponse) {
    const label = format.formatPhone(current.displayNumber);
    const since = current.verifiedName ? t("whatsapp:numbers.platform.since", { name: current.verifiedName, date: format.formatDate(current.connectedAtUtc) })
      : t("whatsapp:numbers.platform.sinceNoName", { date: format.formatDate(current.connectedAtUtc) });
    const infoButton = infoButtonFor(current);
    const status = <span className="inline-flex items-center gap-1">
      <StatusBadge tones={numberStatusTones} value={current.status} />
      {infoButton}
    </span>;
    const actions = <RowActions label={t("whatsapp:numbers.rowActions", { number: label })} title={label} pending={check.isPending} actions={[
      { label: t("whatsapp:numbers.actions.reconnect"), accessibleName: t("whatsapp:numbers.actions.reconnect"), icon: RotateIcon,
        onSelect: () => startReconnect(current), hidden: current.status !== "ReconnectRequired" || !signup },
      { label: t("whatsapp:numbers.actions.check"), accessibleName: t("whatsapp:numbers.actions.check"), icon: RotateIcon,
        onSelect: () => check.mutate(current), hidden: current.status !== "PaymentMissing" },
      { label: t("whatsapp:numbers.platform.connectOther"), accessibleName: t("whatsapp:numbers.platform.connectOther"), icon: Plus,
        onSelect: connect, hidden: !signup },
    ]} />;
    const system = t("whatsapp:numbers.platform.system");
    const systemDetail = t("whatsapp:numbers.platform.systemMessages", { count: response.systemMessagesThisMonth, value: format.formatInteger(response.systemMessagesThisMonth) });
    const consultationSwitch = <Switch aria-label={t("whatsapp:numbers.platform.consultationsSwitch")} checked={response.consultationsEnabled}
      disabled={consultations.isPending} onCheckedChange={(enabled) => consultations.mutate({ enabled, number: current })} />;
    const always = <span className="text-[0.8125rem] text-[var(--t3)] max-md:text-[0.875rem]">{t("whatsapp:numbers.platform.always")}</span>;
    const usage = <NumberUsage number={current} month />;
    return <>
      <Section title={t("whatsapp:numbers.platform.number")}>
        {phone ? <ul className="m-0 list-none p-0">
          <SettingsItem title={label} detail={<>{format.formatEnum("WhatsAppNumberStatus", current.status)}{" · "}{t("whatsapp:numbers.platform.sinceDate", { date: format.formatDate(current.connectedAtUtc) })}</>}
            trailing={<span className="flex items-center gap-1">{infoButton}{actions}</span>} />
        </ul> : <List label={t("whatsapp:numbers.platform.number")}>
          <ListItem icon={<PhoneIcon />} title={<span className="text-[0.9375rem]">{label}</span>} detail={since}>
            <span className="flex items-center gap-3">{status}{actions}</span>
          </ListItem>
        </List>}
      </Section>
      <Section title={t("whatsapp:numbers.platform.whatItDoes")}>
        {phone ? <ul className="m-0 list-none p-0">
          <SettingsItem title={system} detail={systemDetail} trailing={always} />
          <SettingsItem title={t("whatsapp:numbers.platform.consultations")} detail={usage} trailing={consultationSwitch} />
        </ul> : <List label={t("whatsapp:numbers.platform.whatItDoes")}>
          <ListItem title={system} detail={systemDetail}>{always}</ListItem>
          <ListItem title={t("whatsapp:numbers.platform.consultations")} detail={usage}>{consultationSwitch}</ListItem>
        </List>}
      </Section>
    </>;
  }

  return <>
    <Page title={t("whatsapp:numbers.platform.title")} summary={summary} phoneBody={number ? "gray" : "padded"}
      fab={!number && signup ? { label: t("whatsapp:numbers.actions.connect"), onClick: connect } : undefined}
      actions={number ? undefined : connectButton}>
      {!data ? <p role="status" className="text-[0.8125rem] text-[var(--t2)]">{t("common:states.loading")}</p>
        : number ? body(number, data)
          : <Surface phoneFlush><EmptyState framed={false} title={t("whatsapp:numbers.platform.empty")} /></Surface>}
    </Page>
    {notice?.kind === "payment" && number ? <PaymentMissingDialog title={t("whatsapp:numbers.platform.paymentTitle", { number: format.formatPhone(number.displayNumber) })}
      detail={data?.consultationsEnabled ? t("whatsapp:numbers.platform.paymentDetailConsultations", { free: format.formatInteger(number.freeServiceMessages) })
        : t("whatsapp:numbers.platform.paymentDetail")}
      checking={check.isPending} onCheck={() => check.mutate(number)} onClose={() => setNotice(null)} returnFocusTo={notice.trigger} /> : null}
    {notice?.kind === "reconnect" && number && !connection.waiting ? <ReconnectNumberDialog
      title={t("whatsapp:numbers.reconnect.title", { number: format.formatPhone(number.displayNumber) })}
      reason={t("whatsapp:numbers.reconnect.platformReason")}
      detail={t("whatsapp:numbers.reconnect.platformDetail")}
      reconnecting={connection.connecting}
      canReconnect={Boolean(signup)}
      onReconnect={() => startReconnect(number)}
      onClose={() => setNotice(null)}
      returnFocusTo={notice.trigger} /> : null}
    {notice?.kind === "restricted" && number ? <RestrictedNumberDialog number={number} onClose={() => setNotice(null)} returnFocusTo={notice.trigger} /> : null}
    {connection.ui}
  </>;
}
