import { ListChecks } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { NumberText } from "@/shared/ui/format/NumberText";
import { Section } from "@/shared/ui/Section";
import type { WhatsAppBroadcastResponse } from "../../api/types";

type Counter = { key: string; value: number };

/// «Resultados» de una difusión (tableros WA-Difusion-Resultados y su M-*, 255 y 291): cada contador en la pieza común
/// `DetailGrid` (en la compu dentro de la sección «Resultados»; en el teléfono suma «No llegaron» y va debajo de la barra).
/// Con un destinatario dudoso suma «Sin confirmar» al final, en los dos.
export function BroadcastCounters({ broadcast }: { broadcast: WhatsAppBroadcastResponse }) {
  const { t } = useTranslation("whatsapp");
  const { phone } = useAppChrome();
  const expired = broadcast.pause?.reason === "WindowExpired";
  const counters: Counter[] = [
    { key: "sent", value: broadcast.sent },
    { key: "delivered", value: broadcast.delivered },
    { key: "read", value: broadcast.read },
    { key: "replied", value: broadcast.replied },
    { key: "unsubscribed", value: broadcast.unsubscribed },
  ];
  const distribution: Counter[] = [
    { key: "delivered", value: broadcast.delivered },
    { key: "accepted", value: Math.max(0, broadcast.sent - broadcast.delivered) },
    { key: "review", value: broadcast.uncertain },
    { key: "pending", value: broadcast.pending },
  ];
  const queue: Counter[] = broadcast.queued > 0 ? [{ key: "queued", value: broadcast.queued }] : [];
  const open: Counter[] = broadcast.pending > 0 ? [{ key: "pending", value: broadcast.pending }] : [];
  const uncertain: Counter[] = broadcast.uncertain > 0 ? [{ key: "uncertain", value: broadcast.uncertain }] : [];
  const toItems = (list: readonly Counter[]) => list.map((counter) => ({
    key: counter.key,
    label: t(`broadcasts.counters.${counter.key}`),
    value: <NumberText value={counter.value} className="text-left" />,
  }));
  if (expired) return <Section title={t("broadcasts.counters.title")} headingIcon={<ListChecks className="size-4" />}>
    <DetailGrid phone={phone} items={toItems([...distribution, ...queue])} />
    {broadcast.uncertain > 0 && <p className="px-4 pb-3 text-sm text-[var(--t2)]">{t("broadcasts.window.uncertain")}</p>}
  </Section>;
  if (phone) return <div className="mx-3 mt-3">
    <Section title={t("broadcasts.counters.title")} headingIcon={<ListChecks className="size-4" />}>
      <DetailGrid phone flush items={toItems([...counters, ...open, ...queue, { key: "failed", value: broadcast.failed }, ...uncertain])} />
    </Section>
  </div>;
  return <Section title={t("broadcasts.counters.title")} headingIcon={<ListChecks className="size-4" />}>
    <DetailGrid flush items={toItems([...counters, ...open, ...queue, ...uncertain])} />
  </Section>;
}
