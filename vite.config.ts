import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { configDefaults } from "vitest/config";

// Aspire inyecta la URL de la Api con WithReference. Esto corre en Node (el proxy), no en el navegador.
const apiTarget =
  process.env.services__api__https__0 ?? process.env.API_HTTPS ?? "https://localhost:7280";

// La Api recibe el Host original, también para los subdominios de *.localtest.me.
// secure: false acepta el certificado de desarrollo.
const backend = { target: apiTarget, changeOrigin: false, secure: false, ws: true };

export function backendProxy(mode: string) {
  return {
    "/api": backend,
    "/account": backend,
    "/connect": backend,
    "/signin-google": backend,
    "/.well-known": backend,
    "/webhooks": backend,
    "/mcp": backend,
    "/health": backend,
    "/alive": backend,
    "/ops": backend,
    ...(mode === "development" ? { "/swagger": backend, "/openapi": backend } : {}),
  };
}

// Aspire usa su certificado de localhost si no hay uno específico para localtest.me.
function localHttps() {
  const profile = process.env.LOCALAPPDATA;
  if (!profile || process.env.MT_E2E_ISOLATED !== "0") return undefined;
  const pfx = path.join(profile, "ArquitecturaBaseMultitenant", "https", "localtest.me.pfx");
  return fs.existsSync(pfx) ? { pfx, passphrase: "" } : undefined;
}

// Las pruebas que solo leen archivos (importan node:, vitest, typescript o scripts/) corren sin jsdom ni los datos de
// prueba, todas en el mismo proceso: preparar eso tardaba más que ellas. Se deducen: no hay una lista que mantener.
const excluidas = [...configDefaults.exclude, ".claude/**", ".local/**", "scripts/**/*.test.mjs"];
function soloLeen(mode: string) {
  if (mode !== "test") return [];
  const src = path.resolve(import.meta.dirname, "src");
  return fs.readdirSync(src, { recursive: true, encoding: "utf8" }).filter((file) => file.endsWith(".test.ts")).filter((file) => {
    const source = fs.readFileSync(path.join(src, file), "utf8");
    if (/\b(?:document|window)\.|\bimport\(|vi\.mock\(|import\.meta\.glob/.test(source)) return false;
    return [...source.matchAll(/^(?:import|export)\b[^"']*["']([^"']+)["']/gm)].every(([, name]) => /^(?:node:|vitest$|typescript$)|\/scripts\//.test(name));
  }).map((file) => `src/${file.replaceAll("\\", "/")}`);
}

export default defineConfig(({ command, mode }) => ({
  plugins: [react(), tailwindcss()],
  build: {
    rolldownOptions: {
      input: {
        main: path.resolve(import.meta.dirname, "index.html"),
        silentRenew: path.resolve(import.meta.dirname, "silent-renew.html"),
      },
      output: {
        codeSplitting: {
          groups: [
            { name: "react", test: /node_modules[\\/](react|react-dom|react-router|scheduler)[\\/]/ },
            { name: "query", test: /node_modules[\\/]@tanstack[\\/]/ },
            { name: "i18n", test: /node_modules[\\/](i18next|react-i18next|i18next-resources-to-backend)[\\/]/ },
            { name: "oidc", test: /node_modules[\\/](oidc-client-ts|react-oidc-context)[\\/]/ },
          ],
        },
      },
    },
  },
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "./src") },
  },
  server: {
    https: command === "serve" && mode === "development" ? localHttps() : undefined,
    // El recorrido genera HTML/capturas mientras navega. HMR y la optimización de dependencias
    // pueden recargar la pestaña en medio del ingreso o logout; en el E2E se conserva la navegación.
    hmr: process.env.MT_E2E_ISOLATED === "1" ? false : undefined,
    // localtest.me y sus subdominios resuelven a IPv4; localhost puede enlazarse sólo a ::1 en Windows.
    host: "127.0.0.1",
    port: Number(process.env.PORT ?? 5174),
    strictPort: true,
    allowedHosts: [".localtest.me"],
    proxy: backendProxy(mode),
  },
  test: {
    globals: true,
    projects: [
      { extends: true, test: { name: "pantallas", environment: "jsdom", setupFiles: ["./src/test/setup.ts"], exclude: [...excluidas, ...soloLeen(mode)] } },
      { extends: true, test: { name: "archivos", environment: "node", isolate: false, include: soloLeen(mode) } },
    ],
    css: false,
    // KAN-686: informe sin umbral; `npm test -- --coverage` lo deja en .local/cobertura.
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/**/*.test.{ts,tsx}", "src/test/**", "src/shared/api/generated/**", "src/**/*.d.ts"],
      reporter: ["text-summary", "json-summary", "cobertura"],
      reportsDirectory: ".local/cobertura",
      reportOnFailure: true,
    },
    // Claude Code arma sus worktrees dentro de .claude/, así que ahí hay copias enteras del proyecto con sus
    // propios tests. Sin esta exclusión, "npm run test" corre también los de otra sesión y falla por eso.
    // Las pruebas Playwright usan node:test y navegador real, no el entorno jsdom de Vitest.
    // Los repros temporales se conservan como evidencia local y se ejecutan con config explícita.
    exclude: excluidas,
  },
}));
