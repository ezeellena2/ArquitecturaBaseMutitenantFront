import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, test } from "vitest";

// KAN-692: el tope de los paquetes de entrada, medido sobre un build de mentira. Los bytes al azar no se comprimen.
function medir(manifest: Record<string, unknown>, files: Record<string, number>) {
  const folder = mkdtempSync(path.join(tmpdir(), "tamano-"));
  try {
    mkdirSync(path.join(folder, ".vite"));
    writeFileSync(path.join(folder, ".vite", "manifest.json"), JSON.stringify(manifest));
    for (const [name, size] of Object.entries(files)) writeFileSync(path.join(folder, name), randomBytes(size));
    return spawnSync(process.execPath, ["scripts/tamano.mjs", folder], { encoding: "utf8" });
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

const manifest = {
  "index.html": { file: "main.js", css: ["main.css"], imports: ["_react.js"] },
  "_react.js": { file: "react.js" },
  "src/areas/public/auth/pages/LoginPage.tsx": { file: "login.js", imports: ["index.html", "_react.js"] },
  "src/layouts/BusinessLayout.tsx": { file: "layout.js", imports: ["_react.js"] },
  "src/areas/business/home/pages/BusinessHomePage.tsx": { file: "home.js" },
};
const files = { "main.js": 1000, "main.css": 1000, "react.js": 1000, "login.js": 1000, "layout.js": 1000, "home.js": 1000 };

test("suma una vez cada archivo de la entrada y de sus imports estáticos, y pasa dentro del tope", { timeout: 20_000 }, () => {
  const result = medir(manifest, files);

  expect(result.status).toBe(0);
  expect(result.stdout).toContain("Portada pública: 3.1 kB");
  expect(result.stdout).toContain("Ingreso: 4.1 kB");
  expect(result.stdout).toContain("App de la organización: 5.1 kB");
});

test("falla cuando un archivo que comparte la portada pasa el tope", { timeout: 20_000 }, () => {
  const result = medir(manifest, { ...files, "react.js": 2_000_000 });

  expect(result.status).toBe(1);
  expect(result.stdout).toContain("PASADO Portada pública");
  expect(result.stderr).toContain("pasó su tope");
});

test("falla si una entrada ya no está en el build, en lugar de medir de menos", { timeout: 20_000 }, () => {
  const sinIngreso: Record<string, unknown> = { ...manifest };
  delete sinIngreso["src/areas/public/auth/pages/LoginPage.tsx"];

  const result = medir(sinIngreso, files);

  expect(result.status).toBe(1);
  expect(result.stderr).toContain("LoginPage.tsx");
});
