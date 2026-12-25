import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChartNoAxesColumn, Layers, Mail, MessagesSquare, Plus, Radio, Receipt, ShieldCheck, Smartphone } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toastInfo, toastSuccess } from "@/shared/ui/sonner";
import { toastActionError } from "@/shared/api/errorMessage";
import { useFormat } from "@/shared/format/useFormat";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { Button } from "@/shared/ui/button";
import { EmptyState } from "@/shared/ui/EmptyState";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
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

type Notice = { kind: "replace"; id: string; version: number; trigger?: HTMLElement | null } | { kind: "payment" | "reconnect" | "restricted"; trigger?: HTMLElement | null };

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
  const connect = (trigger?: HTMLElement | null) => {
    if (!signup) return;
    if (!number) { connection.begin(signup); return; }
    setNotice({ kind: "replace", id: number.id, version: number.version, trigger });
  };
  const replacing = notice?.kind === "replace" && number?.id === notice.id && number.version === notice.version && !!signup;
  const startReconnect = (current: WhatsAppNumberResponse) => {
    if (!signup) return;
    setNotice({ kind: "reconnect" });
    connection.reconnect(signup, current.id);
  };

  const connectButton = signup ? <Button type="button" variant={number ? "outline" : "default"}
    className={number ? "min-h-11 shrink-0 bg-[var(--superficie)] px-3 text-[var(--marca-tx)] max-md:px-2 max-md:text-xs" : "min-h-11"}
    onClick={(event) => connect(event.currentTarget)} pending={connection.connecting} pendingLabel={t("whatsapp:numbers.actions.connecting")}>
    {!phone ? <Plus aria-hidden="true" className="size-3.5" /> : null}
    {t(number ? "whatsapp:numbers.platform.connectOther" : "whatsapp:numbers.actions.connect")}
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
    const channels = t(current.status === "Connected" ? "whatsapp:numbers.platform.channels" : "whatsapp:numbers.platform.emailOnly");
    const activity = t("whatsapp:numbers.platform.activity");
    return <div className="flex flex-col gap-3 max-md:mx-3 max-md:mt-3 md:gap-4">
      <Section title={t("whatsapp:numbers.platform.number")} headingIcon={<Radio className="size-4" />} tools={actions}>
        <List label={t("whatsapp:numbers.platform.number")}>
          <ListItem icon={<PhoneIcon />} title={<span className="whitespace-nowrap">{label}</span>} detail={since}
            className="min-h-16 flex-wrap gap-x-2 gap-y-1 pr-4 [&>span:nth-last-child(2)]:min-w-64">
            {status}
          </ListItem>
        </List>
      </Section>
      <div className="grid min-w-0 gap-3 md:gap-4 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Section title={t("whatsapp:numbers.platform.whatItDoes")} headingIcon={<Layers className="size-4" />}>
          <List label={t("whatsapp:numbers.platform.whatItDoes")} className="[&_li]:min-h-16">
            <ListItem icon={<ShieldCheck />} title={t("whatsapp:numbers.platform.codes")} detail={channels} />
            <ListItem icon={<Mail />} title={t("whatsapp:numbers.platform.notices")} detail={channels} />
            <ListItem icon={<MessagesSquare />} title={t("whatsapp:numbers.platform.consultationsSwitch")} className="pr-4"
              detail={t(response.consultationsEnabled ? "whatsapp:numbers.platform.enabled" : "whatsapp:numbers.platform.disabled")}>
              {consultationSwitch}
            </ListItem>
          </List>
        </Section>
        <Section title={activity} headingIcon={<ChartNoAxesColumn className="size-4" />}>
          <List label={activity} className="flex flex-col gap-2 p-3 [&_li]:min-h-14 [&_li]:rounded-xl [&_li]:border-0 [&_li]:bg-[var(--s2)] [&_li]:after:hidden">
            <ListItem icon={<MessagesSquare />} title={t("whatsapp:numbers.platform.service")} detail={<NumberUsage number={current} month />} />
            <ListItem icon={<Receipt />} title={t("whatsapp:numbers.platform.charged")}
              detail={current.status === "Disconnected" ? <EmptyValue /> : format.formatInteger(current.chargedServiceMessagesThisMonth)} />
            <ListItem icon={<Mail />} title={system} detail={systemDetail} />
          </List>
        </Section>
      </div>
    </div>;
  }

  return <>
    <Page title={t(number && !phone ? "whatsapp:numbers.platform.heading" : "whatsapp:numbers.platform.title")}
      summary={data ? t(number ? "whatsapp:numbers.platform.summary" : "whatsapp:numbers.summary.noNumber") : undefined}
      phoneBody={number ? "gray" : "padded"}
      cover={number ? { leading: <Smartphone className="size-5" />, phoneAction: connectButton } : undefined}
      actions={number && !phone ? connectButton : undefined}>
      {!data ? <p role="status" className="text-[0.8125rem] text-[var(--t2)]">{t("common:states.loading")}</p>
        : number ? body(number, data)
          : <Surface className="rounded-2xl"><EmptyState framed={false} title={t("whatsapp:numbers.platform.empty")} action={connectButton} /></Surface>}
    </Page>
    <ConfirmDialog open={replacing} onOpenChange={(value) => { if (!value) setNotice(null); }}
      returnFocusTo={notice?.kind === "replace" ? notice.trigger : undefined}
      title={t("whatsapp:numbers.platform.replace")}
      description={number ? t("whatsapp:numbers.platform.effect", { number: format.formatPhone(number.displayNumber) }) : undefined}
      confirmLabel={t("whatsapp:numbers.connect.continue")}
      onConfirm={() => { if (replacing && signup) { setNotice(null); connection.begin(signup); } }} />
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
