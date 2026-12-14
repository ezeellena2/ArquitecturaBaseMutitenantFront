import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import configuration, { backendProxy } from "../../vite.config";

afterEach(() => vi.unstubAllEnvs());

describe("backend proxy prefixes", () => {
  it("el E2E aislado conserva la navegación al generar evidencias, sin recargas HMR", () => {
    vi.stubEnv("MT_E2E_ISOLATED", "1");
    const isolated = configuration({ command: "serve", mode: "development" });
    expect(isolated.server?.hmr).toBe(false);
    vi.stubEnv("MT_E2E_ISOLATED", "0");
    const development = configuration({ command: "serve", mode: "development" });
    expect(development.server?.hmr).not.toBe(false);
  });
  it("usa el PFX del perfil solo en el servidor local de Aspire", () => {
    vi.stubEnv("LOCALAPPDATA", "/perfil");
    vi.stubEnv("MT_E2E_ISOLATED", "0");
    const exists = vi.spyOn(fs, "existsSync").mockReturnValue(true);
    try {
      const dev = configuration({ command: "serve", mode: "development" });
      expect(dev.server?.https).toEqual({ pfx: path.join("/perfil", "ArquitecturaBaseMultitenant", "https", "localtest.me.pfx"), passphrase: "" });
      expect(configuration({ command: "build", mode: "production" }).server?.https).toBeUndefined();
      vi.stubEnv("MT_E2E_ISOLATED", "1");
      expect(configuration({ command: "serve", mode: "development" }).server?.https).toBeUndefined();
      vi.stubEnv("MT_E2E_ISOLATED", "0");
      exists.mockReturnValue(false);
      expect(configuration({ command: "serve", mode: "development" }).server?.https).toBeUndefined();
    } finally {
      exists.mockRestore();
    }
  });
  it("routes documentation only in development", () => {
    const development = backendProxy("development");
    const production = backendProxy("production");

    for (const prefix of ["/api", "/account", "/connect", "/health", "/alive", "/ops", "/mcp"]) {
      expect(development).toHaveProperty(prefix);
      expect(production).toHaveProperty(prefix);
    }
    expect(development["/ops"].changeOrigin).toBe(false);
    expect(production["/ops"].changeOrigin).toBe(false);
    expect(development).toHaveProperty("/swagger");
    expect(development).toHaveProperty("/openapi");
    expect(production).not.toHaveProperty("/swagger");
    expect(production).not.toHaveProperty("/openapi");
  });
});
