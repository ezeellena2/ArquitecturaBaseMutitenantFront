// El front prepara su propio clon incluso sin una sesión de IA.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, cpSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { execFileSync } from "node:child_process";

const raiz = resolve(import.meta.dirname, "../..");
const leer = ruta => JSON.parse(readFileSync(join(raiz, ruta), "utf8"));
test("npm y los dos asistentes verifican los mismos hooks del front", t => {
  const script = "scripts/hooks/activar.mjs";
  assert.equal(leer("package.json").scripts.prepare, "node " + script + " --auto");
  for (const ruta of [".codex/hooks.json", ".claude/settings.json"]) {
    assert.ok(leer(ruta).hooks.SessionStart[0].hooks[0].command.includes(script));
  }
  mkdirSync(join(raiz, ".local"), { recursive: true });
  const cwd = mkdtempSync(join(raiz, ".local/hooks front-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const env = { ...process.env, CI: "", GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: join(cwd, "global") };
  for (const key of ["GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE", "GIT_CONFIG_COUNT"]) delete env[key];
  const git = (...args) => execFileSync("git", args, { cwd, env, encoding: "utf8" }).trim();
  git("init", "-q");
  cpSync(join(raiz, "scripts/hooks"), join(cwd, "scripts/hooks"), { recursive: true });
  execFileSync(process.execPath, [script], { cwd, env });
  assert.equal(git("config", "--local", "--get", "core.hooksPath"), "scripts/hooks");
  git("config", "--local", "core.hooksPath", "personal");
  execFileSync(process.execPath, [script, "--auto"], { cwd, env, stdio: "pipe" });
  assert.equal(git("config", "--local", "--get", "core.hooksPath"), "personal");
});
