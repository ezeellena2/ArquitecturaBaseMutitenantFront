import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { assistantActionComposition } from "@/app/assistantActionComposition";
import { assistantActions, type AssistantActionContract } from "@/shared/api/generated/assistant-actions";
import { assistantActionKey, findAssistantActionAdapter, withAssistantProposal, type AssistantActionAdapter } from "./registry";

// ADR 0068: cada propuesta de chat necesita un adaptador y una pantalla que la lea. Las acciones exclusivas de MCP
// se aprueban por ese canal. Cruzamos ambos contratos por versión para que una omisión nunca quite cobertura.

type ContractAction = Pick<AssistantActionContract, "id" | "version">;
type Adapter = Pick<AssistantActionAdapter, "action">;
type Channel = { channel: string; on: boolean; reason?: string };
type Exposure = ContractAction & { channels: Channel[] };
const keyOf = ({ id, version }: ContractAction) => assistantActionKey(id, version);

function proposalActions(actions: readonly ContractAction[], matrix: readonly Exposure[]): ContractAction[] {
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

/** Lo que rompe «un adaptador por acción»: una acción sin adaptador, una con dos, o un adaptador de una acción que no está. */
function coverageProblems(actions: readonly ContractAction[], adapters: readonly Adapter[]): string[] {
  const keys = actions.map(keyOf);
  const count = (key: string) => adapters.filter((adapter) => adapter.action === key).length;
  return [
    ...keys.filter((key) => count(key) === 0).map((key) => `${key} no tiene adaptador`),
    ...keys.filter((key) => count(key) > 1).map((key) => `${key} tiene ${count(key)} adaptadores`),
    ...adapters.filter((adapter) => !keys.includes(adapter.action)).map((adapter) => `${adapter.action} no está en el contrato`),
  ];
}

/**
 * Las acciones que lee alguna pantalla o diálogo: su clave, escrita o por su constante, llega a `useAssistantProposal` (o a un hook
 * que la envuelve, que también se llama `use…Proposal…`) o a un componente que la recibe por una prop. Declararla no cuenta.
 */
function readActions(sources: readonly string[]): ReadonlySet<string> {
  const constants = new Map(sources.flatMap((source) =>
    [...source.matchAll(/\bconst (\w+)(?:: \w+)? = "([\w.]+@\d+)"/g)].map((match) => [match[1], match[2]] as const)));
  const uses = sources.flatMap((source) => [
    // Sin consumir lo que sigue: un hook puede recibir a otro (`useOpenedProposal(useAssistantProposal(…))`).
    ...source.matchAll(/\buse\w*Proposal\w*\((?=\s*(?:"([\w.]+@\d+)"|(\w+)))/g),
    ...source.matchAll(/\s\w+=(?:"([\w.]+@\d+)"|\{(\w+)\})/g),
  ]);
  return new Set(uses.flatMap(([, key, constant]) => key ?? constants.get(constant) ?? []));
}

const srcRoot = path.resolve(import.meta.dirname, "../..");
const capabilities: { actions: Exposure[] } = JSON.parse(readFileSync(
  path.resolve(srcRoot, "../../ArquitecturaBaseMutitenant/docs/contracts/assistant-capabilities.json"), "utf8"));

function sourcesIn(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) return sourcesIn(file);
    return /\.tsx?$/.test(entry.name) && !/\.(test|d)\.tsx?$/.test(entry.name) ? [readFileSync(file, "utf8")] : [];
  });
}

describe("la cobertura de las acciones del asistente", () => {
  it("detecta una acción sin adaptador, una con dos y un adaptador que no está en el contrato", () => {
    const actions: ContractAction[] = [{ id: "users.invite", version: 1 }, { id: "users.edit", version: 1 }, { id: "users.remove", version: 1 }];
    const adapters = [{ action: "users.edit@1" }, { action: "users.edit@1" }, { action: "users.remove@1" }, { action: "users.remove@2" }] as Adapter[];
    expect(coverageProblems(actions, adapters)).toEqual([
      "users.invite@1 no tiene adaptador",
      "users.edit@1 tiene 2 adaptadores",
      "users.remove@2 no está en el contrato",
    ]);
  });

  it("solo excluye una acción exclusiva de MCP con los dos canales de chat deshabilitados y justificados", () => {
    const action = { id: "users.invite", version: 1 };
    const channels = [
      { channel: "assistant", on: false, reason: "Requiere aprobación en la integración" },
      { channel: "whatsapp", on: false, reason: "Requiere aprobación en la integración" },
      { channel: "mcp", on: true },
    ];
    const selected = (entries: Channel[]) => proposalActions([action], [{ ...action, channels: entries }]);
    expect(selected(channels)).toEqual([]);
    expect(selected([{ channel: "assistant", on: true }, ...channels.slice(1)])).toEqual([action]);
    expect(selected([channels[0], { channel: "whatsapp", on: true }, channels[2]])).toEqual([action]);
    expect(() => proposalActions([action], [])).toThrow(/listas de acciones/);
    expect(() => proposalActions([action], [{ ...action, version: 2, channels }])).toThrow(/Matriz/);
    expect(() => selected(channels.slice(1))).toThrow(/Matriz/);
    expect(() => selected([channels[0], channels[0], channels[2]])).toThrow(/Matriz/);
    expect(() => selected([{ channel: "assistant", on: false }, ...channels.slice(1)])).toThrow(/Matriz/);
    expect(() => selected([...channels.slice(0, 2), { channel: "mcp", on: false, reason: "Deshabilitado" }])).toThrow(/Sin canal/);
  });

  it("cada propuesta de chat tiene un adaptador, y uno solo, y ninguna acción exclusiva de MCP lo tiene", () => {
    expect(assistantActions.length).toBeGreaterThan(0);
    expect(coverageProblems(proposalActions(assistantActions, capabilities.actions), assistantActionComposition)).toEqual([]);
  });

  it("distingue una acción que una pantalla lee de una que solo tiene adónde ir", () => {
    const read = readActions([
      'export const editAction: AssistantActionKey = "users.edit@1";\nexport const lostAction = "users.lost@1";',
      'const proposal = useAssistantProposal(editAction, toValues, base);\nconst invited = useOpenedProposal(useAssistantProposal("users.invite@1", toInvite));',
      '<TopicsPage dismissAction={dismissAction} />;\nconst dismissAction = "topics.dismiss@1";',
      '{ action: "users.remove@1", href: () => "/org" },\n{ action: lostAction, href: () => "/org" }',
    ]);
    expect([...read].sort()).toEqual(["topics.dismiss@1", "users.edit@1", "users.invite@1"]);
  });

  it("las pantallas y los diálogos leen exactamente las propuestas habilitadas en el contrato", () => {
    const read = readActions(sourcesIn(srcRoot));
    const proposals = proposalActions(assistantActions, capabilities.actions);
    expect(assistantActions.map(keyOf).filter((key) => read.has(key))).toEqual(proposals.map(keyOf));
  });

  it("lleva la propuesta de Formularios a la pantalla de revisión", () => {
    const proposal = { id: "propuesta-formularios", target: { id: "organizacion-de-prueba" } };
    const adapter = findAssistantActionAdapter(assistantActionComposition, "forms.settings.edit", 1);
    expect(adapter?.Dialog).toBeUndefined();
    expect(withAssistantProposal(adapter?.href(proposal) ?? "", proposal.id))
      .toBe("/org/formularios/configuracion?proposal=propuesta-formularios");
    expect(adapter?.appliedHref?.(proposal)).toBe("/org/formularios/configuracion");
  });
});
