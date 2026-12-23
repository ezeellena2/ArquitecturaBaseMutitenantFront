import { describe, expect, it, vi } from "vitest";
import type { AssistantProposal } from "@/shared/assistant-actions";
import type { FormDocumentRow } from "../types";
import { reviewedDocumentProposal } from "./documentProposal";

const targetId = "00000000-0000-4000-8000-000000000101";
const proposalId = "00000000-0000-4000-8000-000000000102";
const document: FormDocumentRow = { id: targetId, fileName: "recibo.pdf", mediaType: "application/pdf",
  state: "Proposed", sender: { kind: "Contact" }, receivedAtUtc: "2026-12-10T13:30:00Z", version: 7, canReview: true };
const markApplied = vi.fn(async () => undefined);
const proposal: AssistantProposal<boolean> = {
  status: "ready", proposalId, formValues: true, markApplied,
  send: (save) => save("test"),
  doubtOf: () => undefined,
  changes: { fields: [], lists: [], rows: [] },
  action: { id: "formdocuments.record", version: 1, kind: "other", requirement: { kind: "organization", permission: "formrecords.read" },
    module: "forms", saveRoute: "POST api/organization/forms/documents/{id}/record", target: { readRoute: "GET api/organization/forms/documents/{id}" },
    confirmation: "page", screen: "formDocuments", effect: "sendsMessage", fieldsFromTarget: false, fields: [] },
  proposal: { id: proposalId, conversationId: "00000000-0000-4000-8000-000000000103", kind: "action",
    action: "formdocuments.record", version: 1, state: "new", values: [], baseVersion: 7,
    target: { id: targetId, label: "recibo.pdf", version: 7 } },
};

describe("una propuesta para un documento", () => {
  it("no propone confirmar una propuesta ya descartada y permite reabrir solo la conservada", () => {
    const discarded = { ...document, state: "Discarded" as const };
    expect(reviewedDocumentProposal(proposal, discarded)).toBeUndefined();
    const reopen = { ...proposal, action: { ...proposal.action, id: "formdocuments.reopen" as const } };
    expect(reviewedDocumentProposal(reopen, discarded)?.version).toBe(7);
    expect(reviewedDocumentProposal(reopen, document)).toBeUndefined();
    expect(reviewedDocumentProposal(reopen, { ...discarded, canReview: false })).toBeUndefined();
  });
  it("usa la versión que la persona está revisando y no guarda por abrirla", () => {
    const reviewed = reviewedDocumentProposal(proposal, document);
    expect(reviewed).toEqual({ proposalId, version: 7, markApplied });
    expect(markApplied).not.toHaveBeenCalled();
  });
  it("no abre confirmación de otro documento, una versión nueva o un documento que ya no puede revisar", () => {
    expect(reviewedDocumentProposal(proposal, { ...document, id: proposalId })).toBeUndefined();
    expect(reviewedDocumentProposal(proposal, { ...document, version: 8 })).toBeUndefined();
    expect(reviewedDocumentProposal(proposal, { ...document, canReview: false })).toBeUndefined();
  });
});
