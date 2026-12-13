import type { AssistantProposal } from "@/shared/assistant-actions";
import type { FormDocumentRow } from "../types";

export const discardDocumentAction = "formdocuments.discard@1";
export const recordDocumentAction = "formdocuments.record@1";

export const noDocumentProposalFields = () => true;

export type ReadyDocumentProposal = {
  proposalId: string;
  version: number;
  markApplied: (version?: number) => Promise<void>;
};

export function reviewedDocumentProposal(proposal: AssistantProposal<boolean>,
  document: FormDocumentRow | undefined): ReadyDocumentProposal | undefined {
  if (proposal.status !== "ready" || !document?.canReview) return undefined;
  const { target, baseVersion } = proposal.proposal;
  if (target?.id !== document.id || baseVersion !== document.version || target.version !== document.version) return undefined;
  return { proposalId: proposal.proposalId, version: document.version, markApplied: proposal.markApplied };
}
