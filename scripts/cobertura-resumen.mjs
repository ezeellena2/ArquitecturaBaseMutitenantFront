// Resume coverage-summary.json de Vitest en una tabla por carpeta de src (KAN-686): el CI la pega en el resumen del job.
// Uso: node scripts/cobertura-resumen.mjs .local/cobertura/coverage-summary.json
import { readFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";

const { total, ...files } = JSON.parse(readFileSync(process.argv[2], "utf8"));
const folders = new Map();
for (const [file, { lines }] of Object.entries(files)) {
  const parts = path.relative(path.join(process.cwd(), "src"), file).split(path.sep);
  // Las áreas y los módulos se ven de a uno; el resto, por la primera carpeta.
  const depth = parts[0] === "areas" || parts[0] === "modules" ? 2 : 1;
  const folder = parts.length > depth ? parts.slice(0, depth).join("/") : "src";
  const sum = folders.get(folder) ?? { covered: 0, total: 0 };
  folders.set(folder, { covered: sum.covered + lines.covered, total: sum.total + lines.total });
}

const row = (name, { covered, total: lines }) =>
  `| ${name} | ${covered} | ${lines} | ${lines ? ((100 * covered) / lines).toFixed(1) : "—"} |`;

process.stdout.write([
  "### Cobertura del front (líneas)",
  "",
  "| Carpeta | Cubiertas | Líneas | % |",
  "|---|---:|---:|---:|",
  ...[...folders].sort(([a], [b]) => a.localeCompare(b)).map(([name, sum]) => row(name, sum)),
  row("**Total**", total.lines),
  "",
].join("\n"));
