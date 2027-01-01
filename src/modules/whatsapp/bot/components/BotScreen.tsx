import type { ReactNode } from "react";
import { Bot } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import { useFilters } from "@/shared/hooks/useFilters";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { EmptyState } from "@/shared/ui/EmptyState";
import { Page } from "@/shared/ui/Page";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { Surface } from "@/shared/ui/Surface";
import type { WhatsAppTeamResponse } from "../../api/types";
import { opensSupport, type BotData, type BotSave } from "../lib/botModel";
import { BotConfiguration } from "./BotConfiguration";
import { BotFlow } from "./BotFlow";

const viewKeys = ["vista"] as const;

/// F018 y F098. Mantener la vista al cambiar de número, nunca un editor del número anterior.
export function BotScreen<TBot extends BotData>({ variant, bot, teams, picker, numberLabel, numberId, empty, onSave }: {
  variant: "organization" | "platform";
  bot: TBot | undefined;
  teams: readonly WhatsAppTeamResponse[];
  /** El número cuyo bot se ve (solo la organización). */
  picker?: ReactNode;
  numberLabel?: string;
  numberId?: string;
  /** Sin nada que configurar (una organización sin números). */
  empty?: string;
  onSave: BotSave<TBot>;
}) {
  const { t } = useTranslation(["whatsapp", "common"]);
  const format = useFormat();
  const { phone } = useAppChrome();
  const filters = useFilters(viewKeys);
  const flow = filters.values.vista === "recorrido";
  const views = <div className="max-w-full">
    <SegmentedControl aria-label={t("whatsapp:bot.views")} options={[
      { key: "settings", label: t("whatsapp:bot.configuration"), pressed: !flow, onSelect: () => filters.setFilter("vista", undefined) },
      { key: "flow", label: t("whatsapp:bot.flow.title"), pressed: flow, onSelect: () => filters.setFilter("vista", "recorrido") },
    ]} />
  </div>;
  const title = t(variant === "organization" ? "whatsapp:bot.organizationTitle" : "whatsapp:bot.platformTitle");
  // La configuración conserva las opciones apagadas. Recorrido solo cuenta y muestra lo que el bot ofrece.
  const menu = bot && flow && variant === "platform" && !bot.supportAvailable
    ? bot.menu.filter(item => !opensSupport(item.action))
    : bot?.menu;
  const count = menu ? t("whatsapp:bot.summary", { count: menu.length, value: format.formatInteger(menu.length) }) : undefined;
  const summary = <>{phone ? <strong className="block text-base">{title}</strong> : null}
    {numberLabel ? <span className="block">{numberLabel}</span> : count}</>;
  const content = empty ? <Surface phoneFlush><EmptyState framed={false} title={empty} /></Surface>
    : !bot ? <p role="status" className="text-[0.8125rem] text-[var(--t2)] max-md:px-5">{t("common:states.loading")}</p>
      : flow && menu ? <BotFlow key={numberId} bot={{ ...bot, menu }} variant={variant} teams={teams} />
        : <BotConfiguration key={numberId} bot={bot} variant={variant} teams={teams} count={numberLabel ? count : undefined} onSave={onSave} />;

  return <Page title={phone || variant === "platform" ? t("whatsapp:bot.title") : title} summary={summary} phoneBody="gray"
    titleAside={!phone && variant === "platform" ? <span className="text-sm">{t("common:navigation.platform")}</span> : undefined}
    cover={{ leading: <Bot className="size-5" />, phoneAction: picker }} actions={phone ? undefined : picker}>
    <div className="flex min-w-0 flex-col gap-3.5 max-md:mx-3 max-md:mt-3">
      {empty ? null : views}
      {content}
    </div>
  </Page>;
}
