import { Coins, Gauge, Mail, MessageSquare, Users } from "lucide-react";
import type { ReactElement, ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import type { AssistantBudgetProgressResponse, AssistantUsagePageResponse } from "@/modules/assistant/api/types";
import { defineStatusTones } from "@/shared/format/statusTones";
import { useFormat } from "@/shared/format/useFormat";
import { Banner } from "@/shared/ui/Banner";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { MoneyText } from "@/shared/ui/format/MoneyText";
import { NumberText } from "@/shared/ui/format/NumberText";
import { PercentText } from "@/shared/ui/format/PercentText";
import { StatusBadge } from "@/shared/ui/format/StatusBadge";
import { Section, SectionFields } from "@/shared/ui/Section";
import { Surface } from "@/shared/ui/Surface";
import { budgetNotice, budgetPayer } from "./usagePayer";

const assistantBudgetTones = defineStatusTones("AssistantBudgetStatus", { WithinLimit: "neutral", NearLimit: "warning", LimitReached: "danger" });

const barColors = {
  WithinLimit: "[&::-webkit-progress-value]:bg-[var(--marca)] [&::-moz-progress-bar]:bg-[var(--marca)]",
  NearLimit: "[&::-webkit-progress-value]:bg-[var(--punto-alerta)] [&::-moz-progress-bar]:bg-[var(--punto-alerta)]",
  LimitReached: "[&::-webkit-progress-value]:bg-[var(--peligro)] [&::-moz-progress-bar]:bg-[var(--peligro)]",
} as const;

export function BudgetProgress({ progress }: { progress: AssistantBudgetProgressResponse }) {
  const { t } = useTranslation("assistant"); const format = useFormat();
  // El navegador dibuja la fracción publicada; el texto de al lado conserva los valores superiores a uno.
  return <progress max={1} value={progress.fraction} aria-label={t("usage.progress")} aria-valuetext={format.formatPercent(progress.fraction)}
    className={`h-2 w-full overflow-hidden rounded-full appearance-none [&::-webkit-progress-bar]:bg-[var(--s2)] ${barColors[progress.status]}`} />;
}

/** La excepción en palabras: dentro del tope no se dice nada. */
export function BudgetStatus({ progress }: { progress: AssistantBudgetProgressResponse | null }) {
  return progress && progress.status !== "WithinLimit" ? <StatusBadge tones={assistantBudgetTones} value={progress.status} /> : null;
}

/** «USD 48,00 de USD 100,00» y «24 de 50». */
export function UsageRatio({ value, limit }: { value: ReactElement; limit: ReactElement }) {
  return <Trans ns="assistant" i18nKey="usage.ratio" components={{ value, limit }} />;
}

function Metric({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return <Surface className="flex min-w-0 flex-col gap-1 rounded-2xl p-4 max-[22.5rem]:px-3">
    <span className="flex items-center gap-2 text-[0.8125rem] text-[var(--t2)] max-[22.5rem]:gap-1.5 max-[22.5rem]:text-xs"><span aria-hidden="true" className="shrink-0 text-[var(--marca-tx)] [&_svg]:size-4">{icon}</span>{label}</span>
    <strong className="text-2xl leading-tight wrap-anywhere">{children}</strong>
  </Surface>;
}

function MonthlyBudget({ data, notice }: { data: AssistantUsagePageResponse; notice: boolean }) {
  const { t } = useTranslation("assistant"); const progress = data.budgetProgress;
  return <div className="flex flex-col gap-2">
    <span className="text-[0.8125rem] text-[var(--t2)]">{t("usage.progress")}</span>
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
      <strong className="text-base"><UsageRatio value={<MoneyText value={data.cost} />} limit={<MoneyText value={data.budget} />} /></strong>
      {progress ? <span className="flex items-baseline gap-3">
        {notice ? null : <BudgetStatus progress={progress} />}
        <PercentText value={progress.fraction} className="text-sm font-semibold text-[var(--marca-tx)]" />
      </span> : null}
    </div>
    {progress ? <BudgetProgress progress={progress} /> : null}
  </div>;
}

/** F052: cerca del tope o en el tope del mes en curso, el aviso y a quién le llega según la clave que pagó ese consumo. */
function BudgetNotice({ data, status }: { data: AssistantUsagePageResponse; status: "NearLimit" | "LimitReached" }) {
  const { t } = useTranslation("assistant"); const payer = budgetPayer(data);
  return <div className="grid items-start gap-3.5 lg:grid-cols-[3fr_2fr]">
    <Section headingIcon={<Gauge className="size-4" />} title={t("usage.budgetTitle")} phone="inset"><SectionFields className="flex flex-col gap-3.5">
      <MonthlyBudget data={data} notice />
      <Banner tone="warning">{t(status === "LimitReached" ? "usage.notice.reached" : "usage.notice.near")}</Banner>
    </SectionFields></Section>
    {payer ? <Section headingIcon={<Mail className="size-4" />} title={t("usage.notice.title")} phone="inset"><SectionFields className="flex flex-col gap-3">
      <DetailGrid items={[
        { key: "key", label: t("usage.key"), value: t(`usage.keys.${payer}`) },
        { key: "recipient", label: t("usage.notice.recipient"), value: t(`usage.notice.recipients.${payer}`) },
      ]} />
      <p className="text-[0.8125rem] text-[var(--t2)]">{t("usage.notice.once")}</p>
    </SectionFields></Section> : null}
  </div>;
}

export function AssistantUsageSummary({ data, platform }: { data: AssistantUsagePageResponse; platform: boolean }) {
  const { t } = useTranslation("assistant"); const format = useFormat();
  const notice = platform || format.isLoading ? null : budgetNotice(data, format.getCurrentMonth());
  return <>
    <div role="group" aria-label={t("usage.summary")} className="grid grid-cols-2 gap-3.5 max-lg:[&>:first-child]:col-span-2 lg:grid-cols-3">
      <Metric icon={<Coins />} label={t(platform ? "usage.platformCost" : "usage.monthCost")}><MoneyText value={platform ? data.platformKeyCost : data.cost} /></Metric>
      <Metric icon={<MessageSquare />} label={t("usage.monthQueries")}><NumberText value={data.totalQueries} /></Metric>
      <Metric icon={<Users />} label={t(platform ? "usage.organizations" : "usage.people")}><NumberText value={platform ? data.organizationCount : data.peopleCount} /></Metric>
    </div>
    {/* Sin tope publicado (dos claves en el mes o sin tope) no se inventa uno. */}
    {platform || data.budget == null ? null : notice ? <BudgetNotice data={data} status={notice} />
      : <Surface className="rounded-2xl p-4 md:px-5"><MonthlyBudget data={data} notice={false} /></Surface>}
  </>;
}
