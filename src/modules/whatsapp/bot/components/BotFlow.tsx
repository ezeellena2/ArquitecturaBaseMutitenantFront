import { Bot, Eye, ListOrdered, MessageCircle, Route, Users } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { List, ListItem } from "@/shared/ui/List";
import { Section, SectionFields } from "@/shared/ui/Section";
import { Picker } from "@/shared/ui/Picker";
import type { WhatsAppTeamResponse } from "../../api/types";
import { optionDetail, teamName, type BotData } from "../lib/botModel";

type Scenario = "customers" | "internal" | "outOfHours" | "promotions";

/// F021 y F101. Previsualizar solo lo que describe la configuración leída. No simular cuentas, registros ni entregas.
export function BotFlow({ bot, variant, teams }: { bot: BotData; variant: "organization" | "platform"; teams: readonly WhatsAppTeamResponse[] }) {
  const { t } = useTranslation("whatsapp");
  const { phone } = useAppChrome();
  const [scenario, setScenario] = useState<Scenario>("customers");
  const organization = variant === "organization";
  const internal = scenario === "internal";
  const promotions = scenario === "promotions";
  const outside = scenario === "outOfHours";
  const employeesTeam = teamName(teams, bot.employeesTeamId);
  const destination = employeesTeam ? t("bot.employees.detail", { team: employeesTeam }) : t("bot.employees.detailInbox");
  const promotion = bot.askPromotions ? t("bot.promotions.detail") : t("bot.flow.noPromotions");
  const choice = (value: Scenario, label: string) => ({ value, label });
  const welcome = choice("customers", organization ? t("bot.flow.customers") : t("bot.welcome.title"));
  const closed = choice("outOfHours", t("bot.outOfHours.title"));
  const options = organization
    ? [welcome, choice("internal", t("bot.flow.internal")), closed, choice("promotions", t("bot.flow.promotions"))]
    : [welcome, closed];
  const message = outside ? bot.outOfHours : bot.welcome;
  // Fuera de horario cambia el mensaje de bienvenida. Las opciones se siguen ofreciendo.
  const showMenu = !internal && !promotions && bot.menu.length > 0;

  return <>
    <div className="w-full max-w-75">
      <Picker trigger="button" label={t("bot.preview")} value={scenario} options={options}
        onChange={(value) => setScenario(options.find((option) => option.value === value)?.value ?? "customers")} />
    </div>
    <div className="grid min-w-0 items-start gap-3.5 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
      <Section headingIcon={<Route className="size-4" />} title={t("bot.flow.title")}>
        <ol className="grid gap-3 p-4">
          <Step icon={<MessageCircle />} title={t("bot.flow.arrives")} />
          {organization ? <Step icon={<Users />} title={t("bot.flow.employee")}
            detail={internal ? t("bot.flow.employeeDetail") : t("bot.flow.no")} /> : null}
          {internal ? <Step icon={<Users />} title={employeesTeam ?? t("bot.flow.internal")} detail={t("bot.flow.internalTeam")} />
            : promotions ? <Step icon={<Bot />} title={t("bot.promotions.title")} detail={promotion} />
              : <Step icon={<Bot />} title={outside ? t("bot.outOfHours.title") : t("bot.flow.welcome")} />}
          {showMenu ? <Step icon={<ListOrdered />} title={t("bot.flow.menu")} detail={t("bot.flow.options", { count: bot.menu.length })} /> : null}
        </ol>
      </Section>
      <Section headingIcon={<Eye className="size-4" />} title={t("bot.preview")}>
        <SectionFields>
          <div className="rounded-xl bg-[var(--s2)] p-3">
            <p className="rounded-xl border border-[var(--borde)] bg-[var(--superficie)] p-3 text-sm whitespace-pre-wrap wrap-anywhere">
              {internal ? destination : promotions ? (bot.askPromotions ? t("bot.promotions.title") : promotion) : message}
            </p>
          </div>
        </SectionFields>
        {showMenu ? <List label={t("bot.flow.menu")}>
          {bot.menu.map((item, index) => {
            const team = teamName(teams, item.teamId);
            const detail = item.isSystem ? <><span className="block">{t(phone ? "bot.flow.systemTitleShort" : "bot.flow.systemTitle")}</span>
              <span>{t("bot.flow.systemDetail")}</span></> : item.action === "Team" && team ? team : optionDetail(item, teams, t);
            return <ListItem key={item.id ?? index} title={item.label} detail={detail} />;
          })}
        </List> : null}
      </Section>
    </div>
  </>;
}

function Step({ icon, title, detail }: { icon: ReactNode; title: string; detail?: string }) {
  return <li className="flex items-center gap-3 rounded-xl bg-[var(--s2)] p-3 text-sm">
    <span aria-hidden="true" className="shrink-0 text-[var(--marca-tx)] [&_svg]:size-4">{icon}</span>
    <div className="min-w-0 wrap-anywhere">
      <strong className="block font-semibold">{title}</strong>
      {detail ? <span className="text-xs text-[var(--t2)]">{detail}</span> : null}
    </div>
  </li>;
}
