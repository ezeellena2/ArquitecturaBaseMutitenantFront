import { z } from "zod";
import type { CatalogImportProposalSource } from "../api/catalogs";

const importReference = z.object({ turnId: z.guid(), proposalId: z.guid() });
const authoringImportState = z.object({ authoringImport: importReference.extend({ catalogId: z.guid() }) });
const turnParam = "importTurn";
const proposalParam = "importProposal";

export function catalogImportLocation(catalogId: string, source: CatalogImportProposalSource) {
  return { authoringImport: { catalogId, ...source } };
}

export function catalogImportAt(state: unknown, catalogId: string, search = ""): CatalogImportProposalSource | undefined {
  const source = authoringImportState.safeParse(state).data?.authoringImport;
  if (source?.catalogId === catalogId) return { turnId: source.turnId, proposalId: source.proposalId };

  const params = new URLSearchParams(search);
  const turns = params.getAll(turnParam);
  const proposals = params.getAll(proposalParam);
  if (turns.length !== 1 || proposals.length !== 1) return undefined;
  return importReference.safeParse({ turnId: turns[0], proposalId: proposals[0] }).data;
}

export function withoutCatalogImportReference(search: string) {
  const params = new URLSearchParams(search);
  params.delete(turnParam);
  params.delete(proposalParam);
  const remaining = params.toString();
  return remaining ? `?${remaining}` : "";
}
