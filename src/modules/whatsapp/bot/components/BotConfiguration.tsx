import { Clock, Headset, ListOrdered, LockKeyhole, MessageCircle, MessagesSquare, Users } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { toastSuccess } from "@/shared/ui/sonner";
import { toastActionError } from "@/shared/api/errorMessage";
import { useFormat } from "@/shared/format/useFormat";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { SettingsItem } from "@/shared/ui/app/SettingsGroup";
import { DeleteIcon, EditIcon } from "@/shared/ui/icons";
import { ImportantNotice } from "@/shared/ui/ImportantNotice";
import { List, ListItem } from "@/shared/ui/List";
import { RowActions, type RowAction } from "@/shared/ui/RowActions";
import { Section } from "@/shared/ui/Section";
import { Switch } from "@/shared/ui/switch";
import type { WhatsAppBotMenuOption, WhatsAppTeamResponse } from "../../api/types";
import { botQueryRoot } from "../api/bot";
import { findMenuOption, maxMenuOptions, opensSupport, optionDetail, optionTarget, removeMenuOption, scheduleSummary, teamName, type BotData, type BotPatch, type BotSave, type MenuOptionTarget } from "../lib/botModel";
import { EmployeesTeamDialog } from "./EmployeesTeamDialog";
import { OptionDialog } from "./OptionDialog";
import { OutOfHoursDialog } from "./OutOfHoursDialog";
import { PhoneTapRow } from "./PhoneTapRow";
import { WelcomeDialog } from "./WelcomeDialog";

type Open<TBot extends BotData> =
  | { kind: "cap" }
  | { kind: "option"; snapshot: TBot; target: MenuOptionTarget | null; number: number | null; trigger?: HTMLElement | null }
  | { kind: "welcome" | "outOfHours" | "employees"; snapshot: TBot; trigger?: HTMLElement | null };

function badge(icon: ReactNode) {
  return <span aria-hidden="true" className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-[var(--marca-t)] text-[var(--marca-tx)] md:size-10 [&_svg]:size-4">{icon}</span>;
}

/// Los cambios siguen usando la versión con la que se abrió el editor o se activó el interruptor.
export function BotConfiguration<TBot extends BotData>({ bot, variant, teams, count, onSave }: {
  bot: TBot;
  count?: string;
  variant: "organization" | "platform";
  teams: readonly WhatsAppTeamResponse[];
  onSave: BotSave<TBot>;
}) {
  const { t } = useTranslation(["whatsapp", "common"]);
  const format = useFormat();
  const { phone } = useAppChrome();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState<Open<TBot> | null>(null);
  // Los interruptores y «Quitar» se aplican al momento con la instantánea visible al tocarlos; si algo cambió
  // mientras tanto (409), se avisa y se relee el bot.
  const direct = useMutation({
    mutationFn: ({ base, patch }: { base: TBot; patch: BotPatch; done: string }) => onSave(base, patch),
    onSuccess: (_result, { done }) => { toastSuccess(done); },
    onError: async (error) => {
      toastActionError(error, t);
      await queryClient.invalidateQueries({ queryKey: botQueryRoot });
    },
  });
  const close = () => setOpen(null);
  const full = bot.menu.length >= maxMenuOptions;
  const addOption = () => setOpen(full ? { kind: "cap" } : { kind: "option", snapshot: bot, target: null, number: null });
  // En la organización, el menú pasa a los equipos de Clientes y los empleados, a los de Internos.
  const menuTeams = variant === "organization" ? teams.filter((team) => team.inbox === "Customers") : teams;
  const internalTeams = teams.filter((team) => team.inbox === "Internal");
  const employeesTeam = teamName(teams, bot.employeesTeamId);
  const welcomeDetail = bot.welcome || t("whatsapp:bot.welcome.detail");
  const outOfHoursDetail = format.isLoading ? "" : scheduleSummary(bot.schedule, t, format);

  const edit = (onSelect: (trigger: HTMLButtonElement | null) => void): RowAction =>
    ({ label: t("whatsapp:bot.edit"), accessibleName: t("whatsapp:bot.edit"), icon: EditIcon, onSelect });
  const rowActions = (name: string, actions: readonly RowAction[]) => <RowActions label={t("whatsapp:bot.rowActions", { name })} title={name} actions={actions} />;
  // Quitar una opción es un PUT directo sobre la instantánea base (sin ella, buscada por id); en el teléfono sale
  // de su diálogo con la instantánea congelada al abrirlo, y el diálogo se cierra después.
  const remove = (base: TBot, target: MenuOptionTarget, label: string, after?: () => void) => direct.mutate(
    { base, patch: { menu: removeMenuOption(base.menu, target) }, done: t("whatsapp:bot.option.removed", { name: label }) },
    after ? { onSettled: after } : undefined);
  const optionActions = (option: WhatsAppBotMenuOption, index: number) => {
    const target = optionTarget(option, index);
    return rowActions(option.label, [
      edit((trigger) => setOpen({ kind: "option", snapshot: bot, target, number: index + 1, trigger })),
      { label: t("whatsapp:bot.option.remove"), accessibleName: t("whatsapp:bot.option.remove"), icon: DeleteIcon, destructive: true,
        onSelect: () => remove(bot, target, option.label) },
    ]);
  };
  const editingSnapshot = open?.kind === "option" ? open.snapshot : null;
  const editingTarget = open?.kind === "option" ? open.target : null;
  const editing = editingSnapshot && editingTarget ? findMenuOption(editingSnapshot.menu, editingTarget) : null;
  const removeEditing = phone && editingSnapshot && editingTarget && editing && !editing.isSystem
    ? () => remove(editingSnapshot, editingTarget, editing.label, close)
    : undefined;
  const toggle = (name: string, key: "askPromotions" | "offerAccountLink", checked: boolean | undefined) => <Switch aria-label={name} checked={checked ?? false}
    disabled={direct.isPending} onCheckedChange={(value) => direct.mutate({ base: bot, patch: { [key]: value }, done: t("whatsapp:bot.saved") })} />;

  // En la compu, filas de lista con su ⋮; en el teléfono (M-WA-Respuestas), filas que se tocan con su ›.
  const row = ({ key, title, detail, leading, onOpen, actions, trailing, number }: {
    key: string; title: string; detail: ReactNode; leading?: ReactNode; onOpen?: () => void; actions?: ReactNode; trailing?: ReactNode; number?: number;
  }) => phone
    ? onOpen && !trailing ? <PhoneTapRow key={key} title={title} detail={detail} leading={leading} onClick={onOpen} />
      : <SettingsItem key={key} title={title} detail={detail} leading={leading} trailing={trailing} />
    : <ListItem key={key} className="min-h-18" icon={leading} title={<>
      {number && variant === "platform" ? <span aria-hidden="true">{format.formatInteger(number)}{" · "}</span> : null}
      {onOpen ? <button type="button" className="min-h-6 text-left text-sm font-semibold wrap-anywhere hover:underline" onClick={onOpen}>{title}</button>
        : <span className="text-sm font-semibold">{title}</span>}
      <span className="block text-xs font-normal wrap-anywhere text-[var(--t2)]">{detail}</span>
    </>}>{trailing ?? actions}</ListItem>;
  const group = (label: string, rows: ReactNode) => phone ? <ul aria-label={label} className="m-0 list-none p-0">{rows}</ul> : <List label={label}>{rows}</List>;

  const autoTitle = t(variant === "organization" ? "whatsapp:bot.messages" : "whatsapp:bot.automatic");
  const menuTitle = t(variant === "organization" ? "whatsapp:bot.customerMenu" : "whatsapp:bot.menu");
  const extraTitle = t("whatsapp:bot.extra");
  const welcomeTitle = t("whatsapp:bot.welcome.title");
  const outOfHoursTitle = t("whatsapp:bot.outOfHours.title");
  const system = <span className="shrink-0 rounded-full bg-[var(--marca-t)] px-2 py-1 text-xs font-semibold text-[var(--marca-tx)]">{t("whatsapp:bot.option.systemTag")}</span>;

  const replies = <Section headingIcon={<MessagesSquare className="size-4" />} title={autoTitle}>
      {group(autoTitle, <>
        {row({ key: "welcome", title: welcomeTitle, leading: badge(<MessageCircle />), detail: welcomeDetail, onOpen: () => setOpen({ kind: "welcome", snapshot: bot }),
          actions: rowActions(welcomeTitle, [edit((trigger) => setOpen({ kind: "welcome", snapshot: bot, trigger }))]) })}
        {row({ key: "outOfHours", title: outOfHoursTitle, leading: badge(<Clock />), detail: outOfHoursDetail, onOpen: () => setOpen({ kind: "outOfHours", snapshot: bot }),
          actions: rowActions(outOfHoursTitle, [edit((trigger) => setOpen({ kind: "outOfHours", snapshot: bot, trigger }))]) })}
      </>)}
    </Section>;
  const menu = <Section headingIcon={<ListOrdered className="size-4" />} title={menuTitle} action={{ label: t("whatsapp:bot.option.add"), onClick: addOption }}>
      {count ? <p className="px-4 pt-2 text-xs text-[var(--t2)]">{count}</p> : null}
      {bot.menu.length === 0 ? <p className="p-4 text-[0.8125rem] text-[var(--t2)] md:px-5">{t("whatsapp:bot.option.empty")}</p>
        : group(menuTitle, bot.menu.map((option, index) => row({
          key: option.id ?? `option-${index}`, title: option.label, number: index + 1, detail: optionDetail(option, teams, t),
          leading: badge(option.isSystem ? <LockKeyhole /> : opensSupport(option.action) ? <Headset /> : option.action === "Team" ? <Users /> : <MessageCircle />),
          onOpen: option.isSystem ? undefined : () => setOpen({ kind: "option", snapshot: bot, target: optionTarget(option, index), number: index + 1 }),
          actions: option.isSystem ? system : optionActions(option, index), trailing: option.isSystem && phone ? system : undefined,
        })))}
    </Section>;
  const support = <Section headingIcon={<Users className="size-4" />} title={extraTitle}>
      {group(extraTitle, <>
        {row({ key: "promotions", title: t("whatsapp:bot.promotions.title"), detail: t("whatsapp:bot.promotions.detail"),
          trailing: toggle(t("whatsapp:bot.promotions.title"), "askPromotions", bot.askPromotions) })}
        {row({ key: "link", title: t("whatsapp:bot.accountLink.title"), detail: t("whatsapp:bot.accountLink.detail"),
          trailing: toggle(t("whatsapp:bot.accountLink.title"), "offerAccountLink", bot.offerAccountLink) })}
        {row({ key: "employees", leading: badge(<Users />), title: t("whatsapp:bot.employees.title"),
          detail: employeesTeam ? t("whatsapp:bot.employees.detail", { team: employeesTeam }) : t("whatsapp:bot.employees.detailInbox"),
          onOpen: () => setOpen({ kind: "employees", snapshot: bot }),
          actions: rowActions(t("whatsapp:bot.employees.title"), [edit((trigger) => setOpen({ kind: "employees", snapshot: bot, trigger }))]) })}
      </>)}
    </Section>;

  return <>
    <div className="grid min-w-0 items-start gap-3.5 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
      {variant === "organization" ? <>
        <div className="grid min-w-0 gap-3.5">{replies}{support}</div>
        {menu}
      </> : <>{menu}{replies}</>}
    </div>

    {open?.kind === "welcome" ? <WelcomeDialog bot={open.snapshot} onSave={onSave} onClose={close} returnFocusTo={open.trigger} /> : null}
    {open?.kind === "outOfHours" ? <OutOfHoursDialog bot={open.snapshot} onSave={onSave} onClose={close} returnFocusTo={open.trigger} /> : null}
    {open?.kind === "option" ? <OptionDialog bot={open.snapshot} target={open.target} number={open.number} teams={menuTeams} onSave={onSave} onClose={close} returnFocusTo={open.trigger}
      supportAvailable={variant === "platform" ? bot.supportAvailable : undefined}
      // En el teléfono la fila no tiene ⋮: «Quitar opción» va en el pie del diálogo (M-WA-Editar), como el «Quitar» de la compu.
      onRemove={removeEditing}
      removing={direct.isPending} /> : null}
    {open?.kind === "employees" ? <EmployeesTeamDialog bot={open.snapshot} teams={internalTeams} onSave={onSave} onClose={close} returnFocusTo={open.trigger} /> : null}
    {open?.kind === "cap" ? <ImportantNotice open onOpenChange={(value) => { if (!value) close(); }} title={t("whatsapp:bot.cap.title", { count: maxMenuOptions })}
      reason={t("whatsapp:bot.cap.reason", { count: maxMenuOptions })} detail={t("whatsapp:bot.cap.detail")}
      steps={[t("whatsapp:bot.cap.remove"), t("whatsapp:bot.cap.merge")]} /> : null}
  </>;
}
