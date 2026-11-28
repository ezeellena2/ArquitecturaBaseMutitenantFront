import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const srcRoot = path.resolve(import.meta.dirname, "../..");

// La única URL de un Blob fuera de shared/lib/: la vista previa en memoria de una imagen local antes de subirla, que no es
// una descarga (AttachmentComposer.tsx).
const objectUrlAllowed = new Set(["modules/assistant/components/AttachmentComposer.tsx"]);

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) return entry.name === "test" ? [] : sourceFiles(full);
    return /\.tsx?$/.test(entry.name) && !/\.(test|spec|d)\.tsx?$/.test(entry.name) ? [full] : [];
  });
}

function violations(relative: string, source: string): string[] {
  const normalized = relative.replaceAll("\\", "/");
  const inSharedLib = normalized.startsWith("shared/lib/");
  const inSharedUi = normalized.startsWith("shared/ui/");
  const found: string[] = [];

  if (!inSharedLib && !objectUrlAllowed.has(normalized) && /\bURL\s*\.\s*createObjectURL\s*\(/.test(source)) {
    found.push("URL.createObjectURL fuera de shared/lib/: usar shared/lib/saveFile");
  }
  if (!inSharedLib && /\bnavigator\s*\.\s*clipboard\s*\.\s*writeText\s*\(/.test(source)) {
    found.push("navigator.clipboard.writeText fuera de shared/lib/: usar copyToClipboard de shared/lib/clipboard");
  }
  if (!inSharedUi && /(?:from\s*|import\s*\(?\s*)["']sonner["']/.test(source)) {
    found.push('import directo de "sonner" fuera de shared/ui/: usar la fachada de shared/ui/sonner');
  }
  return found;
}

describe("uso exclusivo de utilidades compartidas de navegador y avisos", () => {
  it("detecta copias directas de descargas, portapapeles y sonner", () => {
    expect(violations("modules/whatsapp/contacts/lib/saveFile.ts", "const url = URL.createObjectURL(blob);")).not.toEqual([]);
    expect(violations("shared/lib/saveFile.ts", "const url = URL.createObjectURL(blob);")).toEqual([]);
    expect(violations("modules/assistant/components/AttachmentComposer.tsx", "const url = URL.createObjectURL(file);")).toEqual([]);
    expect(violations("modules/assistant/lib/privateDownload.ts", "const url = URL.createObjectURL(blob);")).not.toEqual([]);
    expect(violations("modules/forms/hooks/useCatalogImport.ts", "const url = URL.createObjectURL(blob);")).not.toEqual([]);
    expect(violations("areas/business/settings/pages/SettingsPage.tsx", "navigator.clipboard.writeText(value);")).not.toEqual([]);
    expect(violations("shared/lib/clipboard.ts", "navigator.clipboard.writeText(text);")).toEqual([]);
    expect(violations("areas/business/roles/pages/RolesPage.tsx", 'import { toast } from "sonner";')).not.toEqual([]);
    for (const file of ["modules/forms/pages/CatalogEditorPage.tsx", "modules/forms/hooks/useCatalogFieldsDialog.ts", "modules/forms/hooks/useCatalogImport.ts"])
      expect(violations(file, 'import { toast } from "sonner";')).not.toEqual([]);
    expect(violations("shared/ui/sonner.tsx", 'import { toast } from "sonner";')).toEqual([]);
  });

  it("mantiene las reglas en el código de producción", () => {
    const problems = sourceFiles(srcRoot).flatMap((file) => {
      const relative = path.relative(srcRoot, file);
      return violations(relative, readFileSync(file, "utf8")).map((error) => `${relative.replaceAll("\\", "/")}: ${error}`);
    });
    expect(problems).toEqual([]);
  });
});
