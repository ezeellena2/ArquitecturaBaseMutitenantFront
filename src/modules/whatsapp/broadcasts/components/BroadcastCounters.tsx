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
  const counters: Counter[] = [
    { key: "sent", value: broadcast.recipients },
    { key: "delivered", value: broadcast.delivered },
    { key: "read", value: broadcast.read },
    { key: "replied", value: broadcast.replied },
    { key: "unsubscribed", value: broadcast.unsubscribed },
  ];
  const uncertain: Counter[] = broadcast.uncertain > 0 ? [{ key: "uncertain", value: broadcast.uncertain }] : [];
  const toItems = (list: readonly Counter[]) => list.map((counter) => ({
    key: counter.key,
    label: t(`broadcasts.counters.${counter.key}`),
    value: <NumberText value={counter.value} className="text-left" />,
  }));
  if (phone) return <div className="px-4 pt-1 pb-3">
    <DetailGrid phone aria-label={t("broadcasts.counters.title")} items={toItems([...counters, { key: "failed", value: broadcast.failed }, ...uncertain])} />
  </div>;
  return <Section title={t("broadcasts.counters.title")}>
    <DetailGrid flush items={toItems([...counters, ...uncertain])} />
  </Section>;
}
