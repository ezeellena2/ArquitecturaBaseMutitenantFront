
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { ApiError } from "@/shared/api/ApiError";
import { actionErrorMessage, apiErrorMessage } from "@/shared/api/errorMessage";
import { validationConstraints } from "@/shared/api/generated/validation";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import { AssistantProposalMark, useAssistantProposal, useLoadAssistantProposalOnce, type AssistantProposal, type AssistantProposalValues } from "@/shared/assistant-actions";
import { useDialogFailure } from "@/shared/hooks/useDialogFailure";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { FormError } from "@/shared/ui/FormError";
import { FormField } from "@/shared/ui/FormField";
import { Input } from "@/shared/ui/input";
import { createWhatsAppAgent, whatsAppAgentQueryRoot, type CreateWhatsAppAgentRequest, type WhatsAppAgent } from "../api/agent";
import { assistantDetailPath } from "../paths";

const maxNameLength = validationConstraints.CreateWhatsAppAgentHttpRequest.name.maxLength;

type ReviewedCreation = Extract<AssistantProposal<string>, { status: "ready" }>;
const proposedName = ({ fields }: AssistantProposalValues) => typeof fields.name?.value === "string" ? fields.name.value : undefined;

export function NewAssistantProposalDialog({ onClose, onSaved }: { onClose: () => void; onSaved?: () => Promise<unknown> }) {
  const proposal = useAssistantProposal("assistants.create@1", proposedName);
  const [opened, setOpened] = useState<ReviewedCreation>();
  useLoadAssistantProposalOnce(proposal.status === "ready" ? proposal : undefined, setOpened);
  const ready = opened ?? (proposal.status === "ready" ? proposal : undefined);
  if (!ready) return null;
  return <NewAssistantDialog key={ready.proposalId} onClose={onClose} onSaved={onSaved} returnFocusTo={null} proposal={ready} />;
}

export function NewAssistantDialog({ onClose, returnFocusTo, onSaved, proposal }: {
  onClose: () => void; returnFocusTo: HTMLElement | null; onSaved?: () => Promise<unknown>; proposal?: ReviewedCreation;
}) {
  const { t } = useTranslation(["whatsapp", "common"]);
  const navigate = useNavigate();
  const client = useQueryClient();
  const restoreFocus = useRestoreFocusOnClose(true, returnFocusTo);
  const [name, setName] = useState(proposal?.formValues ?? "");
  const [nameError, setNameError] = useState<string>();
  const { failure, clear, fail, close } = useDialogFailure(onClose, whatsAppAgentQueryRoot);
  const manual = useIdempotentMutation(createWhatsAppAgent, { sameOperation: (left, right) => left.name === right.name });
  const proposed = useMutation({ mutationFn: (request: CreateWhatsAppAgentRequest) => proposal!.send((key) => createWhatsAppAgent(request, key)) });
  const create = proposal ? proposed : manual;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clear();
    const value = name.trim();
    if (!value) {
      setNameError(t("whatsapp:agents.nameRequired"));
      return;
    }
    setNameError(undefined);
    create.mutate({ name: value }, {
      onSuccess: async (created: WhatsAppAgent) => {
        await Promise.all([client.invalidateQueries({ queryKey: whatsAppAgentQueryRoot }), onSaved?.()]);
        onClose();
        void navigate(assistantDetailPath(created.id));
      },
      onError: (error: unknown) => {
        if (error instanceof ApiError && (error.code === "Assistant.Agent.NameDuplicate" || error.errors?.name)) {
          setNameError(error.errors?.name?.[0] ?? apiErrorMessage(error, t));
        } else fail(error);
      },
    });
  }

  return <Dialog open onOpenChange={(open) => { if (!open) close(); }}>
    <DialogContent onCloseAutoFocus={restoreFocus}>
      <DialogHeader>
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <DialogTitle>{t("whatsapp:agents.create")}</DialogTitle>
          {proposal ? <AssistantProposalMark /> : null}
        </div>
        <DialogDescription>{t("whatsapp:agents.createHelp")}</DialogDescription>
      </DialogHeader>
      <form noValidate onSubmit={submit} className="flex min-h-0 flex-col">
        <DialogBody>
          <FormField label={t("whatsapp:agents.nameField")} required error={nameError}>
            <Input value={name} maxLength={maxNameLength} autoComplete="off" onChange={(event) => {
              clear();
              setNameError(undefined);
              setName(event.target.value);
            }} />
          </FormField>
          <FormError message={actionErrorMessage(failure, t)} />
        </DialogBody>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={close}>{t("common:actions.cancel")}</Button>
          <Button type="submit" pending={create.isPending} pendingLabel={t("whatsapp:agents.creating")}>{t("whatsapp:agents.createSubmit")}</Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>;
}
