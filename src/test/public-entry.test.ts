import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

const srcRoot = path.resolve(import.meta.dirname, "..");

function resolveLocalModule(fromFile: string, specifier: string): string | null {
  const base = specifier.startsWith("@/")
    ? path.join(srcRoot, specifier.slice(2))
    : specifier.startsWith(".")
      ? path.resolve(path.dirname(fromFile), specifier)
      : null;
  if (!base) return null;

  const candidates = [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    path.join(base, "index.ts"),
    path.join(base, "index.tsx"),
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  }
  return null;
}

/** Extrae solo los especificadores de import/re-export estáticos de runtime (sin `import type` ni `import()`). */
function staticRuntimeSpecifiers(filePath: string, source: string): string[] {
  const kind = filePath.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const tree = ts.createSourceFile(filePath, source, ts.ScriptTarget.Latest, false, kind);
  const specifiers: string[] = [];

  for (const statement of tree.statements) {
    if (ts.isImportDeclaration(statement)) {
      const clause = statement.importClause;
      if (clause?.isTypeOnly) continue;
      if (clause?.namedBindings && ts.isNamedImports(clause.namedBindings)
        && clause.namedBindings.elements.length > 0
        && clause.namedBindings.elements.every((element) => element.isTypeOnly)) {
        continue;
      }
      if (ts.isStringLiteral(statement.moduleSpecifier)) specifiers.push(statement.moduleSpecifier.text);
    } else if (ts.isExportDeclaration(statement) && !statement.isTypeOnly && statement.moduleSpecifier) {
      if (statement.exportClause && ts.isNamedExports(statement.exportClause)
        && statement.exportClause.elements.length > 0
        && statement.exportClause.elements.every((element) => element.isTypeOnly)) {
        continue;
      }
      if (ts.isStringLiteral(statement.moduleSpecifier)) specifiers.push(statement.moduleSpecifier.text);
    }
  }
  return specifiers;
}

function collectStaticEntryGraph(entryFile: string): {
  files: Set<string>;
  packages: Map<string, string[]>;
  parents: Map<string, string>;
} {
  const files = new Set<string>([entryFile]);
  const packages = new Map<string, string[]>();
  const parents = new Map<string, string>();
  const queue = [entryFile];

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (!/\.(?:ts|tsx)$/.test(current)) continue;
    const specifiers = staticRuntimeSpecifiers(current, readFileSync(current, "utf8"));
    for (const specifier of specifiers) {
      const target = resolveLocalModule(current, specifier);
      if (!target) {
        const list = packages.get(specifier) ?? [];
        list.push(path.relative(srcRoot, current).replaceAll("\\", "/"));
        packages.set(specifier, list);
        continue;
      }
      if (!files.has(target)) {
        files.add(target);
        parents.set(target, current);
        queue.push(target);
      }
    }
  }
  return { files, packages, parents };
}

function traceChain(target: string, parents: Map<string, string>): string {
  const chain: string[] = [];
  let cursor: string | undefined = target;
  while (cursor) {
    chain.unshift(path.relative(srcRoot, cursor).replaceAll("\\", "/"));
    cursor = parents.get(cursor);
  }
  return chain.join(" -> ");
}

const forbiddenInPublicEntry = [
  "layouts/BusinessLayout.tsx",
  "layouts/PersonalLayout.tsx",
  "layouts/PlatformLayout.tsx",
  "layouts/AccountLayout.tsx",
  "layouts/PrivateLayoutFrame.tsx",
  "areas/business/home/pages/BusinessHomePage.tsx",
  "areas/personal/home/pages/PersonalHomePage.tsx",
  "areas/platform/home/pages/PlatformHomePage.tsx",
  "areas/business/users/components/InviteUserDialog.tsx",
  "areas/public/errors/pages/OtherAccessPage.tsx",
  "shared/ui/PickerInline.tsx",
];

describe("arranque público liviano (KAN-91)", () => {
  it("la comprobación de permisos de Formularios no carga el pedido al Asistente ni React Query (KAN-885)", () => {
    const graph = collectStaticEntryGraph(path.join(srcRoot, "modules/forms/assistant/startAuthoring.ts"));
    const request = path.join(srcRoot, "shared/assistant-actions/authoringRequest.ts");
    expect(graph.files.has(request), traceChain(request, graph.parents)).toBe(false);
    expect(graph.packages.get("@tanstack/react-query") ?? []).toEqual([]);
  });

  it("no importa estáticamente layouts ni inicios privados, InviteUserDialog ni libphonenumber-js desde main.tsx", () => {
    const entry = path.join(srcRoot, "main.tsx");
    const graph = collectStaticEntryGraph(entry);
    const paths = new Map([...graph.files].map((file) => [path.relative(srcRoot, file).replaceAll("\\", "/"), file]));

    const violations = forbiddenInPublicEntry.flatMap((relative) => {
      const target = paths.get(relative);
      return target ? [traceChain(target, graph.parents)] : [];
    });
    expect(violations, "Módulos privados alcanzados estáticamente desde main.tsx").toEqual([]);
    expect(graph.packages.get("libphonenumber-js") ?? [], "libphonenumber-js importado estáticamente desde main.tsx").toEqual([]);
  });

  // Los módulos dan sus textos como cargadores (`() => import(...)`) en `registration.ts`, que sí carga main.tsx por la
  // composición: un import estático o un glob con eager de sus JSON los metería en la carga pública.
  it("no importa estáticamente los textos de los módulos desde main.tsx", () => {
    const graph = collectStaticEntryGraph(path.join(srcRoot, "main.tsx"));
    const relative = (file: string) => path.relative(srcRoot, file).replaceAll("\\", "/");
    const texts = [...graph.files].filter((file) => /^modules\/[^/]+\/locales\//.test(relative(file)));
    expect(texts.map((file) => traceChain(file, graph.parents)), "Textos de módulos alcanzados estáticamente desde main.tsx").toEqual([]);
    const eager = [...graph.files].filter((file) => /\.(?:ts|tsx)$/.test(file) && /import\.meta\.glob[^)]*eager\s*:\s*true/s.test(readFileSync(file, "utf8")));
    expect(eager.map(relative), "import.meta.glob con eager en lo que carga main.tsx").toEqual([]);
  });

  it("reserva la paleta y la tabla de pendientes para cuando hagan falta", () => {
    const graph = collectStaticEntryGraph(path.join(srcRoot, "main.tsx"));
    expect(graph.files.has(path.join(srcRoot, "shared/brand/applyBrand.ts"))).toBe(false);
    const home = collectStaticEntryGraph(path.join(srcRoot, "areas/business/home/pages/BusinessHomePage.tsx"));
    expect(home.files.has(path.join(srcRoot, "shared/ui/DataTable.tsx"))).toBe(false);
  });

  it("no carga todas las traducciones con eager: true en shared/i18n", () => {
    const i18nSource = readFileSync(path.join(srcRoot, "shared/i18n/index.ts"), "utf8");
    expect(i18nSource).not.toMatch(/import\.meta\.glob[^)]*eager\s*:\s*true/s);
    expect(i18nSource).toContain("i18next-resources-to-backend");
  });

  it("distingue imports estáticos reales de import type y dynamic import()", () => {
    const sample = `
      import type { BusinessLayout } from "@/layouts/BusinessLayout";
      import { type PersonalLayout } from "@/layouts/PersonalLayout";
      const lazy = () => import("@/layouts/PlatformLayout");
      import { SiteLayout } from "@/layouts/SiteLayout";
      export { formatDate } from "./formatters";
    `;
    expect(staticRuntimeSpecifiers("sample.tsx", sample)).toEqual(["@/layouts/SiteLayout", "./formatters"]);

    const bad = `import { BusinessLayout } from "@/layouts/BusinessLayout"; import { parsePhoneNumberFromString } from "libphonenumber-js";`;
    expect(staticRuntimeSpecifiers("bad.tsx", bad)).toEqual(["@/layouts/BusinessLayout", "libphonenumber-js"]);
  });
});
