import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { TFunction } from "i18next";
import { useMemo, useState } from "react";
import { useController } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toastSuccess } from "@/shared/ui/sonner";
import { z } from "zod";
import { ApiError } from "@/shared/api/ApiError";
import { actionErrorMessage, apiErrorMessage } from "@/shared/api/errorMessage";
import { applyApiErrorToForm } from "@/shared/api/formErrors";
import { validationConstraints } from "@/shared/api/generated/validation";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import { AssistantProposalMark, emptyAssistantProposalValues, useAssistantProposal, useLoadAssistantProposalOnce,
  type AssistantProposalValues } from "@/shared/assistant-actions";
import { useDialogFailure } from "@/shared/hooks/useDialogFailure";
import { useEditForm } from "@/shared/hooks/useEditForm";
import { useResourceOptions } from "@/shared/hooks/useResourceOptions";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { FormError } from "@/shared/ui/FormError";
import { FormField } from "@/shared/ui/FormField";
import { Input } from "@/shared/ui/input";
import { Picker } from "@/shared/ui/Picker";
import { ReadOnlyField } from "@/shared/ui/ReadOnlyField";
import { Spinner } from "@/shared/ui/Spinner";
import type { CreateWhatsAppTeamRequest, WhatsAppTeamDetailResponse, WhatsAppTeamResponse } from "../../api/types";
import { whatsAppAgentQueryRoot } from "../../assistant/api/agent";
import { createTeam, fetchTeam, setWhatsAppTeamAgent, teamMemberOptions, teamQueryKey, teamsQueryRoot, updateTeam, type TeamScope } from "../api/teams";
import { teamErrorField } from "../errors";
import { TeamAssistantPicker } from "./TeamAssistantPicker";
import { noNotice, noticeFieldValue, noticeMinutes, noticeMinutesFrom } from "../lib/notice";

const inboxes = ["Customers", "Internal"] as const;
const nameMaxLength = validationConstraints.CreateWhatsAppTeamHttpRequest.name.maxLength;
const maxMembers = validationConstraints.CreateWhatsAppTeamHttpRequest.memberIds.maxItems;
const assistantUnavailable = "WhatsApp.Team.AssistantUnavailable";

/// La edición del equipo requiere integrantes. La asignación sola también funciona sobre un equipo que ya está vacío.
function teamFormSchema(t: TFunction, scope: TeamScope, team?: WhatsAppTeamDetailResponse) {
  return z.object({
    name: z.string().trim().min(1, t("whatsapp:teams.form.nameRequired")),
    inbox: z.enum(inboxes),
    memberIds: z.array(z.string())
      .max(maxMembers, t("whatsapp:teams.form.membersTooMany", { max: maxMembers })),
    notice: z.string(),
    assistantId: z.string().nullable(),
  }).refine((values) => values.memberIds.length > 0 || (scope === "organization" && team?.members.length === 0
    && values.name === team.name && values.notice === noticeFieldValue(team.notifyAfterMinutes)), {
    path: ["memberIds"],
    message: t(scope === "organization" ? "whatsapp:teams.form.membersRequired" : "whatsapp:teams.form.operatorsRequired"),
  });
}

type TeamForm = z.input<ReturnType<typeof teamFormSchema>>;
type TeamValues = z.output<ReturnType<typeof teamFormSchema>>;
const proposedAssignment = ({ fields }: AssistantProposalValues) => {
  const id = fields.assistantId?.value;
  return typeof id === "string" || id === null ? { assistantId: id } : undefined;
};

// Los errores de validación del back, en camelCase, a su campo.
const serverFields: Record<string, keyof TeamForm> = { name: "name", inbox: "inbox", memberIds: "memberIds", notifyAfterMinutes: "notice", assistantId: "assistantId" };

/// Al editar, lo guardado; al crear, la bandeja Clientes y el aviso a los 10 minutos (WA-Equipos-Crear).
function valuesFromTeam(team: WhatsAppTeamDetailResponse | undefined): TeamForm {
  return team ? { name: team.name, inbox: team.inbox ?? "Customers", memberIds: team.members.map((member) => member.id), notice: noticeFieldValue(team.notifyAfterMinutes), assistantId: team.assistantId ?? null }
    : { name: "", inbox: "Customers", memberIds: [], notice: String(noticeMinutes[0]), assistantId: null };
}

/// Otro envío con lo mismo conserva la clave del alta; con algo corregido, va con una nueva (datos-y-api.md).
function sameTeam(previous: CreateWhatsAppTeamRequest, next: CreateWhatsAppTeamRequest): boolean {
  const before = previous.memberIds ?? [];
  const after = next.memberIds ?? [];
  return previous.name === next.name && previous.inbox === next.inbox && previous.notifyAfterMinutes === next.notifyAfterMinutes
    && before.length === after.length && before.every((id, index) => id === after[index]);
}

/**
 * «Crear equipo» y su edición (tableros WA-Equipos-Crear, M-WA-Equipos-Crear y Plat-WA-Equipos): el nombre, la bandeja
 * (solo en la organización; Plataforma no elige bandeja), quiénes lo forman y el aviso por correo si nadie toma un chat.
 * Se monta solo abierto; al editar, lee el equipo para saber quiénes son, y la bandeja ya no se cambia.
 */
export function TeamDialog({ scope, team, assistantTenantId, proposedTeamId, onClose, returnFocusTo }: {
  scope: TeamScope;
  assistantTenantId?: string;
  /** Sin equipo, lo crea; con uno, lo edita con la versión que trae su lectura. */
  team?: WhatsAppTeamResponse;
  proposedTeamId?: string;
  onClose: () => void;
  returnFocusTo?: HTMLElement | null;
}) {
  const { t } = useTranslation(["whatsapp", "common"]);
  const restoreFocus = useRestoreFocusOnClose(true, returnFocusTo);
  const teamId = team?.id ?? proposedTeamId;
  const detail = useQuery({
    queryKey: teamQueryKey(scope, teamId ?? ""), queryFn: ({ signal }) => fetchTeam(scope, teamId ?? "", signal),
    enabled: Boolean(teamId), staleTime: 0, meta: { silent: true },
  });
  const title = t(teamId ? "whatsapp:teams.editTitle" : "whatsapp:teams.create");

  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent onCloseAutoFocus={restoreFocus}>
      <DialogHeader><div className="flex flex-wrap items-baseline gap-x-3 gap-y-1"><DialogTitle>{title}</DialogTitle>
        {proposedTeamId ? <AssistantProposalMark /> : null}</div></DialogHeader>
      {!teamId ? <TeamFormBody scope={scope} onClose={onClose} />
        : detail.data ? <TeamFormBody key={detail.data.id} scope={scope} team={detail.data} assistantTenantId={assistantTenantId}
          proposed={Boolean(proposedTeamId)} onClose={onClose} />
          : <>
            <DialogBody>{detail.isError ? <FormError message={apiErrorMessage(detail.error, t)} /> : <div className="flex justify-center py-6"><Spinner /></div>}</DialogBody>
            <DialogFooter><Button type="button" variant="outline" onClick={onClose}>{t("common:actions.cancel")}</Button></DialogFooter>
          </>}
    </DialogContent>
  </Dialog>;
}

function TeamFormBody({ scope, team, assistantTenantId, proposed, onClose }: {
  scope: TeamScope; team?: WhatsAppTeamDetailResponse; assistantTenantId?: string; proposed?: boolean; onClose: () => void;
}) {
  const { t } = useTranslation(["whatsapp", "common", "errors"]);
  const queryClient = useQueryClient();
  const schema = useMemo(() => teamFormSchema(t, scope, team), [t, scope, team]);
  const { form, version, wrote } = useEditForm<WhatsAppTeamDetailResponse | undefined, TeamForm, TeamValues>({
    read: team, toValues: valuesFromTeam, resolver: zodResolver(schema),
  });
  const inbox = useController({ control: form.control, name: "inbox" });
  const members = useController({ control: form.control, name: "memberIds" });
  const notice = useController({ control: form.control, name: "notice" });
  const assistant = useController({ control: form.control, name: "assistantId" });
  const proposalBase = useMemo(() => ({ ...emptyAssistantProposalValues,
    fields: { assistantId: { value: team?.assistantId ?? null, label: team?.assistantName ?? undefined } },
  }), [team?.assistantId, team?.assistantName]);
  const proposal = useAssistantProposal("whatsappteams.assistant.edit@1", proposedAssignment, proposalBase, undefined, { readOnMount: false });
  const reviewed = proposed && proposal.status === "ready" && proposal.proposal.target?.id === team?.id
    && proposal.proposal.target?.version === version && proposal.proposal.baseVersion === version ? proposal : undefined;
  const [loaded, setLoaded] = useState<typeof reviewed>();
  useLoadAssistantProposalOnce(reviewed, (ready) => {
    form.setValue("assistantId", ready.formValues.assistantId, { shouldDirty: true });
    setLoaded(ready);
  });
  const options = useResourceOptions(teamMemberOptions(scope));
  const known = [...(team?.members ?? []), ...options.knownItems];
  const { failure, clear, fail, close } = useDialogFailure(onClose, teamsQueryRoot(scope));
  const create = useIdempotentMutation((request: CreateWhatsAppTeamRequest, key) => createTeam(scope, request, key), { sameOperation: sameTeam });
  const update = useMutation({
    mutationFn: async ({ id, values, savedVersion, updateTeamFields, updateAssistant }: {
      id: string; values: TeamValues; savedVersion?: number; updateTeamFields: boolean; updateAssistant: boolean;
    }) => {
      let currentVersion = savedVersion;
      if (updateTeamFields) {
        const result = await updateTeam(scope, id, {
          name: values.name, memberIds: values.memberIds, notifyAfterMinutes: noticeMinutesFrom(values.notice), version: savedVersion,
        });
        currentVersion = result.version;
        if (updateAssistant && savedVersion !== undefined) {
          wrote(savedVersion, currentVersion, undefined);
          form.resetField("name", { defaultValue: values.name });
          form.resetField("memberIds", { defaultValue: values.memberIds });
          form.resetField("notice", { defaultValue: values.notice });
          void queryClient.invalidateQueries({ queryKey: teamsQueryRoot(scope) });
        }
      }
      if (updateAssistant) {
        const result = await setWhatsAppTeamAgent(id, { assistantId: values.assistantId, version: currentVersion });
        void queryClient.invalidateQueries({ queryKey: whatsAppAgentQueryRoot });
        return result.version;
      }
    },
    // El asistente elegido se dio de baja mientras tanto: el selector vuelve a leerlo para mostrarlo apagado.
    onError: (error) => {
      if (error instanceof ApiError && error.code === assistantUnavailable) void queryClient.invalidateQueries({ queryKey: whatsAppAgentQueryRoot });
    },
  });
  const organization = scope === "organization";
  const { errors, dirtyFields } = form.formState;
  const isDirty = form.formState.isDirty || Boolean(loaded);
  const isPending = Boolean(proposed && !loaded);

  // El nombre repetido va debajo del nombre (`errors.ts`); lo demás, como el 409 de otra persona, en la franja.
  function rejected(error: unknown) {
    if (error instanceof ApiError && applyApiErrorToForm(error, form.setError, serverFields)) return;
    const field = teamErrorField(error);
    if (field && error instanceof ApiError) form.setError(field, { type: "server", message: error.detail ?? "" });
    else fail(error);
  }

  async function saved(name: string, created: boolean) {
    toastSuccess(t(created ? "whatsapp:teams.messages.created" : "whatsapp:teams.messages.updated", { name }));
    onClose();
    await queryClient.invalidateQueries({ queryKey: teamsQueryRoot(scope) });
  }

  // Lo que sigue al guardado va en sus callbacks: «Reintentar» (sin conexión) los vuelve a correr con la misma clave.
  const submit = form.handleSubmit((values) => {
    if (proposed && !loaded) return;
    clear();
    const notifyAfterMinutes = noticeMinutesFrom(values.notice);
    if (team) {
      update.mutate({ id: team.id, values, savedVersion: version, updateTeamFields: Boolean(dirtyFields.name || dirtyFields.memberIds || dirtyFields.notice),
        updateAssistant: Boolean(assistantTenantId && (dirtyFields.assistantId || loaded)) }, {
        onSuccess: async (newVersion) => {
          if (loaded && newVersion !== undefined) await loaded.markApplied(newVersion);
          await saved(values.name, false);
        }, onError: rejected,
      });
    } else {
      const request: CreateWhatsAppTeamRequest = { name: values.name, inbox: organization ? values.inbox : null, memberIds: values.memberIds, notifyAfterMinutes };
      create.mutate(request, { onSuccess: () => { void saved(values.name, true); }, onError: rejected });
    }
  });

  const membersLabel = t(organization ? "whatsapp:teams.form.members" : "whatsapp:teams.form.operators");
  return <form noValidate onSubmit={(event) => { void submit(event); }} className="flex min-h-0 flex-col">
    <DialogBody>
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
        <div className={organization ? undefined : "md:col-span-2"}>
          <FormField label={t("whatsapp:teams.form.name")} required error={errors.name?.message}>
            <Input autoComplete="off" maxLength={nameMaxLength} {...form.register("name", { onChange: clear })} />
          </FormField>
        </div>
        {organization ? team
          ? <ReadOnlyField label={t("whatsapp:teams.form.inbox")}>{t(`whatsapp:teams.inboxOption.${inbox.field.value}`)}</ReadOnlyField>
          : <FormField label={t("whatsapp:teams.form.inbox")} required error={errors.inbox?.message}>
            <Picker value={inbox.field.value || null}
              options={inboxes.map((value) => ({ value, label: t(`whatsapp:teams.inboxOption.${value}`) }))}
              onChange={(value) => { if (value !== inbox.field.value) inbox.field.onChange(value); }} />
          </FormField> : null}
        <div className="md:col-span-2">
          <FormField label={membersLabel} required error={errors.memberIds?.message}>
            <Picker multiple remote={options.remote} value={members.field.value} onChange={(value) => { clear(); members.field.onChange(value); }}
              selectedOptions={known.map((member) => ({ value: member.id, label: member.name }))}
              options={options.items.map((member) => ({ value: member.id, label: member.name }))}
              placeholder={t(organization ? "whatsapp:teams.form.noMembers" : "whatsapp:teams.form.noOperators")} />
          </FormField>
        </div>
        {assistantTenantId && team ? <div className="md:col-span-2">
          <TeamAssistantPicker tenantId={assistantTenantId} value={assistant.field.value}
            assigned={team.assistantId && team.assistantName ? { id: team.assistantId, name: team.assistantName } : undefined}
            error={errors.assistantId?.message} onChange={(next) => { clear(); assistant.field.onChange(next); }} />
        </div> : null}
        <div className="md:col-span-2">
          <FormField label={t("whatsapp:teams.form.notice")} error={errors.notice?.message}>
            <Picker value={notice.field.value} onChange={(value) => { if (value === notice.field.value) return; clear(); notice.field.onChange(value); }}
              options={[...noticeMinutes.map((minutes) => ({ value: String(minutes), label: t("whatsapp:teams.notice.after", { minutes }) })),
                { value: noNotice, label: t("whatsapp:teams.notice.none") }]} />
          </FormField>
        </div>
      </div>
      {/* «Criterio · Diálogos»: el error general, también el 409, en la franja arriba de los botones. */}
      <FormError message={proposed && proposal.status === "ready" && !reviewed && !loaded ? t("errors:concurrency.banner") : actionErrorMessage(failure, t)} />
    </DialogBody>
    <DialogFooter>
      <Button type="button" variant="outline" onClick={close}>{t("common:actions.cancel")}</Button>
      <Button type="submit" disabled={Boolean(team) && !isDirty || isPending} pending={create.isPending || update.isPending}>
        {t(team ? "whatsapp:teams.save" : "whatsapp:teams.create")}
      </Button>
    </DialogFooter>
  </form>;
}
