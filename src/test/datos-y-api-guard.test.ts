import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import i18n, { changeCulture, configureI18n } from "@/shared/i18n";
import { ApiError } from "@/shared/api/ApiError";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { referenceDataFixture } from "./mocks/handlers";

const srcRoot = path.resolve(import.meta.dirname, "..");

// Avisos efímeros de pestaña y store PKCE que sobreviven a redirecciones completas OIDC (sin tokens ni datos del servidor).
const frozenSessionStorageAuthFiles = new Set([
  "areas/public/auth/lib/loginEmail.ts",
  "areas/public/auth/lib/loginRedirectError.ts",
  "auth/arrivalNotice.ts",
  "auth/authConfig.ts",
  "auth/recoveryAccess.ts",
  "auth/sessionExpiredNotice.ts",
]);

// Identificadores locales en memoria y claves compuestas previas a KAN-459 (techo cerrado: nunca crece).
const frozenRandomUuidFiles = new Set([
  "areas/public/auth/pages/InvitationPage.tsx",
  "modules/assistant/hooks/useAssistantOperations.ts",
  "modules/assistant/hooks/useAssistantSession.ts",
  "modules/assistant/runtime/useAssistantRuntime.ts",
  "modules/assistant/settings/usePrivateSettingsOperation.ts",
  "modules/forms/components/PublishDialog.tsx",
  "modules/forms/hooks/useCatalogDraft.ts",
  "modules/forms/lib/catalogFields.ts",
]);

// Techo congelado <= 7 de consultas con refetchInterval (baja a 0 en la Parte 3 con SSE /api/live-notices, KAN-474).
const frozenRefetchIntervalCeiling = 7;
const frozenRefetchIntervalFiles = new Set([
  "modules/assistant/runtime/assistantLifetime.ts",
  "modules/assistant/runtime/useAssistantRuntime.ts",
  "modules/forms/hooks/useFormPublicationTracking.ts",
  "modules/whatsapp/chats/components/ChatsWorkspace.tsx",
  "modules/whatsapp/chats/components/ConversationView.tsx",
  "modules/whatsapp/components/UntakenBadge.tsx",
  "modules/whatsapp/personal/pages/MessagesPage.tsx",
]);

// Única excepción congelada <= 1 de bucle de descarga completa de páginas (baja a 0 en la Parte 3, KAN-473).
const frozenPageLoopCeiling = 1;
const frozenPageLoopFile = "modules/assistant/api/models.ts";

function productionFiles(directory: string): string[] {
  if (!existsSync(directory)) return [];
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      const relDir = path.relative(srcRoot, fullPath).replaceAll("\\", "/");
      if (relDir === "test" || relDir === "shared/api/generated") return [];
      return productionFiles(fullPath);
    }
    if (!/\.tsx?$/.test(entry.name)) return [];
    if (/\.(test|spec)\.tsx?$/.test(entry.name)) return [];
    const relFile = path.relative(srcRoot, fullPath).replaceAll("\\", "/");
    if (/\/test\/|[Tt]estSupport\.tsx?$/.test(relFile)) return [];
    return [fullPath];
  });
}

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/\/\/[^\n]*/g, " ");
}

function isAllowedStorageWrapper(relativePath: string): boolean {
  return relativePath === "shared/hooks/safeStorage.ts" || relativePath.startsWith("shared/lib/");
}

function hasDirectFetchCall(relativePath: string, source: string): boolean {
  if (relativePath.startsWith("shared/api/")) return false;
  const code = stripComments(source);
  return /(?:\b(?:globalThis|window)\s*\.\s*fetch|(?<![.\w$])fetch)\s*\(/.test(code);
}

function hasForbiddenLocalStorageAccess(relativePath: string, source: string): boolean {
  if (isAllowedStorageWrapper(relativePath)) return false;
  const code = stripComments(source);
  return /\blocalStorage\b/.test(code);
}

function hasDisallowedSessionStorageAccess(relativePath: string, source: string): boolean {
  if (isAllowedStorageWrapper(relativePath) || frozenSessionStorageAuthFiles.has(relativePath)) return false;
  const code = stripComments(source);
  return /\bsessionStorage\b/.test(code);
}

function hasDisallowedRandomUuidCall(relativePath: string, source: string): boolean {
  if (relativePath.startsWith("shared/api/") || frozenRandomUuidFiles.has(relativePath)) return false;
  const code = stripComments(source);
  return /\bcrypto\s*\.\s*randomUUID\s*\(/.test(code);
}

function configuresActiveRefetchInterval(source: string): boolean {
  const code = stripComments(source);
  // Cuenta asignaciones activas `refetchInterval: <expresión distinta de false>`, excluyendo declaraciones de tipos o forwarding pasivo.
  for (const match of code.matchAll(/\brefetchInterval\s*:\s*([^,\n}]+)/g)) {
    const rhs = match[1].trim();
    if (rhs === "false" || rhs === "number | false" || rhs === "number | false | undefined") continue;
    return true;
  }
  return false;
}

function hasFullPageDownloadLoop(relativePath: string, source: string): boolean {
  // La acción explícita «Todos» de useResourceOptions es el único punto común permitido; ningún cliente o pantalla baja todas las páginas.
  if (relativePath === "shared/hooks/useResourceOptions.ts") return false;
  const code = stripComments(source);
  return /\bfor\s*\(\s*(?:let|var)\s+page\s*=\s*1\b[^)]*;\s*;\s*page\s*(?:\+\+|\+=\s*1)\s*\)/.test(code)
    || /\bwhile\s*\([^)]*\)[\s\S]{0,240}?\bfetch[A-Z]\w*\s*\(\s*\{[^}]*\bpage\b[\s\S]{0,160}?\bpage\s*(?:\+\+|\+=\s*1)/.test(code);
}

describe("guardas estáticas de datos y API (docs/rules/datos-y-api.md, KAN-459)", () => {
  const scanned = productionFiles(srcRoot).map((fullPath) => ({
    relativePath: path.relative(srcRoot, fullPath).replaceAll("\\", "/"),
    source: readFileSync(fullPath, "utf8"),
  }));

  it("no llama a fetch() directo fuera de src/shared/api/", () => {
    const offenders = scanned
      .filter((file) => hasDirectFetchCall(file.relativePath, file.source))
      .map((file) => file.relativePath);
    expect(offenders).toEqual([]);
  });

  it("no accede a localStorage ni sessionStorage fuera de src/shared/lib/ o src/shared/hooks/safeStorage.ts", () => {
    const localOffenders = scanned
      .filter((file) => hasForbiddenLocalStorageAccess(file.relativePath, file.source))
      .map((file) => file.relativePath);
    const sessionOffenders = scanned
      .filter((file) => hasDisallowedSessionStorageAccess(file.relativePath, file.source))
      .map((file) => file.relativePath);

    expect(localOffenders).toEqual([]);
    expect(sessionOffenders).toEqual([]);
  });

  it("no invoca crypto.randomUUID() fuera de src/shared/api/ (salvo la línea base local congelada)", () => {
    expect(frozenRandomUuidFiles.has("modules/assistant/settings/PlatformAssistantRetentionPart.tsx")).toBe(false);

    const offenders = scanned
      .filter((file) => hasDisallowedRandomUuidCall(file.relativePath, file.source))
      .map((file) => file.relativePath);
    expect(offenders).toEqual([]);
  });

  it("congela refetchInterval en un techo <= 7 archivos hasta su retiro por SSE en la Parte 3", () => {
    const activeFiles = scanned
      .filter((file) => configuresActiveRefetchInterval(file.source))
      .map((file) => file.relativePath);

    expect(activeFiles.length).toBeLessThanOrEqual(frozenRefetchIntervalCeiling);
    expect(activeFiles.filter((file) => !frozenRefetchIntervalFiles.has(file))).toEqual([]);
  });

  it("congela los bucles de descarga completa de páginas en <= 1 (models.ts) hasta la Parte 3", () => {
    const loopFiles = scanned
      .filter((file) => hasFullPageDownloadLoop(file.relativePath, file.source))
      .map((file) => file.relativePath);

    expect(loopFiles.length).toBeLessThanOrEqual(frozenPageLoopCeiling);
    expect(loopFiles.filter((file) => file !== frozenPageLoopFile)).toEqual([]);
  });

  it("controles negativos: cada detector rechaza violaciones sintéticas y respeta comentarios o ubicaciones válidas", () => {
    expect(hasDirectFetchCall("areas/business/roles/api/roles.ts", 'await fetch("/api/roles");')).toBe(true);
    expect(hasDirectFetchCall("areas/business/roles/api/roles.ts", 'await globalThis.fetch("/api/roles");')).toBe(true);
    expect(hasDirectFetchCall("areas/business/roles/api/roles.ts", "// fetch('/api/roles')\nvoid query.fetch();")).toBe(false);
    expect(hasDirectFetchCall("shared/api/httpClient.ts", 'await fetch("/api/roles");')).toBe(false);

    expect(hasForbiddenLocalStorageAccess("areas/business/roles/pages/RolesPage.tsx", 'localStorage.setItem("k", "1");')).toBe(true);
    expect(hasForbiddenLocalStorageAccess("shared/hooks/safeStorage.ts", 'globalThis.localStorage?.getItem("k");')).toBe(false);
    expect(hasDisallowedSessionStorageAccess("areas/business/roles/pages/RolesPage.tsx", 'sessionStorage.getItem("k");')).toBe(true);
    expect(hasDisallowedSessionStorageAccess("shared/lib/tabState.ts", 'sessionStorage.getItem("k");')).toBe(false);

    expect(
      hasDisallowedRandomUuidCall(
        "modules/assistant/settings/PlatformAssistantRetentionPart.tsx",
        "updateAssistantSettings(scope, body, crypto.randomUUID(), signal);",
      ),
    ).toBe(true);
    expect(hasDisallowedRandomUuidCall("shared/api/useIdempotentMutation.ts", "globalThis.crypto.randomUUID();")).toBe(false);

    expect(configuresActiveRefetchInterval("useQuery({ queryKey, queryFn, refetchInterval: 5_000 });")).toBe(true);
    expect(configuresActiveRefetchInterval("useQuery({ queryKey, queryFn, refetchInterval: (q) => 2_000 });")).toBe(true);
    expect(configuresActiveRefetchInterval("useQuery({ queryKey, queryFn, refetchInterval: false });")).toBe(false);

    expect(
      hasFullPageDownloadLoop(
        "areas/business/roles/api/roles.ts",
        "for (let page = 1; ; page++) { const r = await fetchItems({ page, pageSize: 100 }); if (!r.items.length) break; }",
      ),
    ).toBe(true);
    expect(hasFullPageDownloadLoop("areas/business/roles/api/roles.ts", "const first = await fetchItems({ page: 1, pageSize: 25 });")).toBe(false);
  });

  it("traduce Outbox.Delivery.Expired en español e inglés", async () => {
    await configureI18n(referenceDataFixture().cultures);

    await changeCulture("es-AR");
    expect(i18n.t("errors:Outbox.Delivery.Expired")).toBe("Venció antes de poder enviarse.");
    expect(apiErrorMessage(ApiError.client(422, "Outbox.Delivery.Expired"), i18n.t)).toBe("Venció antes de poder enviarse.");

    await changeCulture("en-US");
    expect(i18n.t("errors:Outbox.Delivery.Expired")).toBe("Expired before it could be sent.");
    expect(apiErrorMessage(ApiError.client(422, "Outbox.Delivery.Expired"), i18n.t)).toBe("Expired before it could be sent.");
  });
});
