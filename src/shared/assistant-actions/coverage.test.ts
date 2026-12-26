import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { assistantActionComposition } from "@/app/assistantActionComposition";
import { assistantActions, type AssistantActionContract } from "@/shared/api/generated/assistant-actions";
import { assistantActionKey, findAssistantActionAdapter, withAssistantProposal, type AssistantActionAdapter } from "./registry";

// ADR 0068: el front comprueba un adaptador por acción del contrato. Lee las acciones de los tipos que genera
// `npm run contracts` desde `assistant-actions.json` y los adaptadores que compone la app: una acción sin adaptador no se
// podría confirmar en ninguna pantalla. Tampoco una cuyo botón lleva a una pantalla que no lee la propuesta: por eso además
// busca en el código quién la lee. Es el único archivo de la carpeta que mira la composición (`boundaries.test.ts`).

type ContractAction = Pick<AssistantActionContract, "id" | "version">;
type Adapter = Pick<AssistantActionAdapter, "action">;

/** Lo que rompe «un adaptador por acción»: una acción sin adaptador, una con dos, o un adaptador de una acción que no está. */
function coverageProblems(actions: readonly ContractAction[], adapters: readonly Adapter[]): string[] {
  const keys = actions.map((action) => assistantActionKey(action.id, action.version));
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

  it("cada acción de assistant-actions.json tiene un adaptador, y uno solo", () => {
    expect(assistantActions.length).toBeGreaterThan(0);
    expect(coverageProblems(assistantActions, assistantActionComposition)).toEqual([]);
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

  it("cada acción del contrato la lee la pantalla o el diálogo donde se confirma", () => {
    const read = readActions(sourcesIn(srcRoot));
    expect(assistantActions.map((action) => assistantActionKey(action.id, action.version)).filter((key) => !read.has(key))).toEqual([]);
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
