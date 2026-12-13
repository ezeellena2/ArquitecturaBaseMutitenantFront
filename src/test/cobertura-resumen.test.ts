import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, test } from "vitest";

// KAN-686: la tabla que el CI pega en el resumen del job.
test("la cobertura se suma por carpeta de src, con las áreas y los módulos separados", { timeout: 20_000 }, () => {
  const folder = mkdtempSync(path.join(tmpdir(), "cobertura-"));
  const root = process.cwd();
  const file = (relative: string, covered: number, total: number) =>
    [path.join(root, relative), { lines: { covered, total } }] as const;
  try {
    const summary = path.join(folder, "coverage-summary.json");
    writeFileSync(summary, JSON.stringify(Object.fromEntries([
      ["total", { lines: { covered: 6, total: 20 } }],
      file("src/shared/lib/a.ts", 1, 4),
      file("src/shared/ui/b.tsx", 3, 4),
      file("src/areas/business/c.tsx", 2, 2),
      file("src/App.tsx", 0, 10),
    ])));

    const result = spawnSync(process.execPath, ["scripts/cobertura-resumen.mjs", summary], { encoding: "utf8" });

    expect(result.status).toBe(0);
    expect(result.stdout.split("\n").filter((line) => line.startsWith("| "))).toEqual([
      "| Carpeta | Cubiertas | Líneas | % |",
      "| areas/business | 2 | 2 | 100.0 |",
      "| shared | 4 | 8 | 50.0 |",
      "| src | 0 | 10 | 0.0 |",
      "| **Total** | 6 | 20 | 30.0 |",
    ]);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});
