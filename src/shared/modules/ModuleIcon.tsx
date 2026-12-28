// Los listados del núcleo usan el ícono del registro aun si el módulo está apagado.
import { GridIcon } from "@/shared/ui/icons";
import { useModuleRegistry } from "./useModules";

export function ModuleIcon({ id, large }: { id: string; large?: boolean }) {
  const Icon = useModuleRegistry().find((entry) => entry.id === id)?.catalogIcon ?? GridIcon;
  return <span aria-hidden="true" className={large
    ? "grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--marca-t)] text-[var(--marca-tx)]"
    : "grid size-8 shrink-0 place-items-center rounded-xl bg-[var(--marca-t)] text-[var(--marca-tx)]"}>
    <Icon className={large ? "size-5" : "size-4.5"} />
  </span>;
}
