/** Cruza las versiones de ambos contratos para que adaptadores, pantallas y textos cubran las mismas propuestas de chat. */
import { readFileSync } from "node:fs";
import path from "node:path";
import { assistantActionKey, assistantActions, type AssistantActionContract } from "@/shared/assistant-actions";

export type ContractAction = Pick<AssistantActionContract, "id" | "version">;
export type Channel = { channel: string; on: boolean; reason?: string };
type Exposure = ContractAction & { channels: Channel[] };
export const keyOf = ({ id, version }: ContractAction) => assistantActionKey(id, version);

export function proposalActions<T extends ContractAction>(actions: readonly T[], matrix: readonly Exposure[]): T[] {
  const byKey = new Map(matrix.map((entry) => [keyOf(entry), entry.channels]));
  if (byKey.size !== matrix.length || byKey.size !== actions.length || new Set(actions.map(keyOf)).size !== actions.length)
    throw new Error("Las dos listas de acciones deben coincidir sin repetir versiones");
  return actions.filter((action) => {
    const key = keyOf(action);
    const channels = byKey.get(key);
    if (channels?.length !== 3 || !["assistant", "mcp", "whatsapp"].every((name) => channels.some(({ channel }) => channel === name))
      || channels.some(({ on, reason }) => typeof on !== "boolean" || (!on && !reason?.trim())))
      throw new Error(`Matriz de canales incompleta para ${key}`);
    if (channels.some(({ channel, on }) => on && channel !== "mcp")) return true;
    if (!channels.some(({ channel, on }) => channel === "mcp" && on)) throw new Error(`Sin canal habilitado para ${key}`);
    return false;
  });
}

const capabilities: { actions: Exposure[] } = JSON.parse(readFileSync(
  path.resolve(import.meta.dirname, "../../../../ArquitecturaBaseMutitenant/docs/contracts/assistant-capabilities.json"), "utf8"));

export const chatProposalActions = proposalActions(assistantActions, capabilities.actions);
