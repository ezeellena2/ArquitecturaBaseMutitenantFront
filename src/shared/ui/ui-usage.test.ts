import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const srcRoot = path.resolve(import.meta.dirname, "../..");

// pantallas-y-ui.md: toda pantalla se arma solo con piezas de `shared/ui`. Una tabla es `DataTable` o `List`, elegir es
// `Picker` o los selectores de `shared/ui/fields` (262, picker-usage.test.ts), y lo que se abre encima es `Dialog`, `ConfirmDialog`,
// `Sheet`, `RowActions` o el menú de `dropdown-menu`. Ninguna feature arma su propia ventana con el navegador ni con Radix.
// Cada excepción, con el porqué.
const rawElementAllowed = new Map([
  // Las tablas que escribe el Asistente en Markdown: son texto de la respuesta, sin columnas tipadas para un `DataTable`.
  ["modules/assistant/components/AssistantMarkdown.tsx", "table"],
]);

// paginado-y-listados.md: toda tabla muestra de a diez, con el mismo pie. Estas no lo llevan, cada una con el porqué. Una tabla
// nueva no se suma acá por comodidad: va `PagedTable`, `CursorTable` o `Pagination`.
const unpagedAllowed = new Map([
  ["areas/platform/home/components/PlatformToResolve.tsx", "vista previa por grupo, con su tope del contrato y «Ver todos»"],
  ["areas/platform/legal/pages/LegalDocumentsPage.tsx", "una fila por tipo de documento, fijos"],
  ["areas/platform/tenants/tabs/OrganizationPublicPageTab.tsx", "una sola fila"],
  ["modules/assistant/usage/AssistantUsageRows.tsx", "el pie lo pone AssistantUsagePage, que tiene la respuesta"],
  ["modules/forms/components/catalog/CatalogFieldsSection.tsx", "su orden es un dato y se edita entero"],
  ["modules/forms/components/rules/RulesSection.tsx", "su orden es un dato y se edita entero"],
  ["modules/whatsapp/assistant/components/AgentCaseFields.tsx", "los casos se prueban en orden y se editan enteros; los formularios son opciones remotas"],
]);

// Las bandejas de Soporte traen el total junto con cada tanda y abren el pedido al lado: siguen con «Cargar más».
const loadMoreTableAllowed = new Set([
  "modules/helpdesk/components/PlatformIncidents.tsx",
  "modules/helpdesk/pages/HelpdeskPage.tsx",
  "modules/helpdesk/pages/PlatformHelpdeskPage.tsx",
  "modules/forms/components/records/RecordActivity.tsx",
]);

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(directory, entry.name);
    // Las carpetas `test/` (la raíz y las de cada módulo) son fixtures y galerías de pruebas, no pantallas.
    if (entry.isDirectory()) return entry.name === "test" ? [] : sourceFiles(full);
    return /\.tsx?$/.test(entry.name) && !/\.(test|spec|d)\.tsx?$/.test(entry.name) ? [full] : [];
  });
}

const comments = /\/\*[\s\S]*?\*\/|(?<![:"'`\\])\/\/.*$/gm;

/** Encuentra el `/>` que cierra un componente, salteando expresiones `{...}` con `=>` o JSX interno. */
function componentTagEnd(source: string, start: number): number {
  let depth = 0;
  for (let i = start; i < source.length; i++) {
    const ch = source[i];
    if (ch === "{") depth++;
    else if (ch === "}" && depth > 0) depth--;
    else if (depth === 0 && ch === "/" && source[i + 1] === ">") return i + 2;
  }
  return source.length;
}

function violations(relative: string, rawSource: string): string[] {
  const normalized = relative.replaceAll("\\", "/");
  const source = rawSource.replace(comments, "");
  const inSharedUi = normalized.startsWith("shared/ui/");
  const found: string[] = [];

  for (const match of source.matchAll(/<DataTable\b/g)) {
    const tag = source.slice(match.index, componentTagEnd(source, match.index));
    if (/\sonRetry\s*=/.test(tag) && !/\sfailure\s*=/.test(tag)) {
      found.push("DataTable con reintento necesita failure para respetar el plazo del 429");
    }
  }

  // Las ventanas del navegador: ni con `window.` ni sueltas. Una función propia que se llama `confirm` no cuenta.
  if (/\b(?:window|globalThis|self)\s*\.\s*(?:alert|confirm|prompt)\b/.test(source)) {
    found.push("ventana del navegador (alert, confirm o prompt): va `ConfirmDialog` o un aviso");
  }
  for (const name of ["alert", "confirm", "prompt"]) {
    const declared = new RegExp(`\\b(?:function|const|let|var)\\s+${name}\\b`).test(source);
    if (!declared && new RegExp(`(?<![\\w$.])${name}\\s*\\(`).test(source)) {
      found.push(`${name}() del navegador: va \`ConfirmDialog\` o un aviso`);
    }
  }
  // accesibilidad.md: en Tailwind 4, `outline-none` apaga también el `outline-2` del foco en el mismo elemento, y no se ve.
  for (const [, classes] of source.matchAll(/["'`]([^"'`]*)["'`]/g)) {
    if (/(?:^|\s)outline-none(?:\s|$)/.test(classes) && /(?:^|\s)focus(?:-visible|-within)?:outline-2(?:\s|$)/.test(classes)) {
      found.push("`outline-none` junto al contorno del foco (`focus-visible:outline-2`): lo apaga y no se ve");
    }
  }
  if (inSharedUi) return found;

  if (/(?:from\s*|import\s*\(?\s*)["'](?:radix-ui|@radix-ui\/[^"']+|vaul|cmdk)["']/.test(source)) {
    found.push("primitiva de interfaz (Radix, vaul o cmdk) fuera de shared/ui: va la pieza de shared/ui");
  }
  if (/\bcreatePortal\s*\(/.test(source)) {
    found.push("createPortal fuera de shared/ui: lo que se abre encima es `Dialog`, `Sheet` o un menú de shared/ui");
  }
  if (!normalized.endsWith(".tsx")) return found;
  const tables = source.match(/<DataTable\b/g)?.length ?? 0;
  if (tables > 0 && !unpagedAllowed.has(normalized)) {
    if (/<LoadMore\b/.test(source)) {
      if (!loadMoreTableAllowed.has(normalized)) found.push("tabla con «Cargar más» en la compu: va `CursorTable`, con «Anterior» y «Siguiente»");
    } else if ((source.match(/<Pagination\b/g)?.length ?? 0) < tables) {
      found.push("tabla sin paginado: va `PagedTable` si llega entera, `CursorTable` si es un historial o `Pagination` con `usePagedQuery`");
    }
  }
  // Un dato por columna (206 y 263): ni un segundo renglón en la celda ni otro dato escrito al lado del nombre.
  for (const [cell] of source.matchAll(/\bcell: \(?\w*\)? => <(?:span|div)\b[^>]*>/g)) {
    if (/\bflex-col\b/.test(cell)) found.push("dos datos en una celda (`flex-col`): cada dato va en su columna");
  }
  for (const match of source.matchAll(/<CompactIdentity\b/g)) {
    const tag = source.slice(match.index, componentTagEnd(source, match.index));
    if (/\sstatus=\{<span(?![^>]*\bsr-only\b)/.test(tag)) found.push("otro dato al lado del nombre (`CompactIdentity status`): va en su columna; ahí solo un estado que no es el habitual");
  }
  // paginado-y-listados.md: con `preferList` la tabla pasa a lista y pierde el encabezado que la ordena.
  if (/<DataTable\b[^]*?\bpreferList\b/.test(source) && /\bonSortChange=/.test(source) && !/<FilterBar\b[^]*?\bsort=/.test(source)) {
    found.push("tabla que ordena y pasa a lista (`preferList`) sin «Ordenar por»: va `FilterBar` con `sort`");
  }
  for (const match of source.matchAll(/<FilterBar\b/g)) {
    const end = componentTagEnd(source, match.index);
    if (!/\bsort=/.test(source.slice(match.index, end))) continue;
    const before = source.slice(Math.max(0, match.index - 200), match.index);
    const condition = before.slice(before.lastIndexOf("{") + 1).trim();
    // Un condicional del estilo `narrow && !phone ? <FilterBar` o `!phone && <FilterBar` esconde «Ordenar por» en el
    // teléfono; un ternario invertido (`emptyList && !phone ? null : <FilterBar`) lo conserva en el teléfono.
    if (/(?:\?|&&)$/.test(condition) && /!\s*phone\b/.test(condition)) {
      found.push("«Ordenar por» escondido en el teléfono (`!phone` delante de `FilterBar` con `sort`): pasá `phoneTools=\"none\"` sin `!phone`");
    }
  }
  for (const match of source.matchAll(/<(table|select|dialog|dl)\b/g)) {
    if (rawElementAllowed.get(normalized) === match[1]) continue;
    const replacement = match[1] === "table"
      ? "`DataTable` o `List`"
      : match[1] === "select"
        ? "`Picker` o un campo de shared/ui/fields"
        : match[1] === "dl"
          ? "`DetailGrid` de shared/ui (decisión 291)"
          : "`Dialog` o `ConfirmDialog`";
    found.push(`<${match[1]}> a mano: va ${replacement}`);
  }
  for (const match of source.matchAll(/\brole=\{?["'](?:alert)?dialog["']/g)) {
    // Solo un elemento del HTML (`<div role="dialog">`): una pieza de shared/ui (`<DialogContent role="alertdialog">`) puede
    // cambiar el rol de su ventana.
    const tag = [...source.slice(0, match.index).matchAll(/<([A-Za-z][\w.-]*)/g)].at(-1)?.[1] ?? "";
    if (/^[a-z]/.test(tag)) found.push(`<${tag} role="dialog"> a mano: va \`Dialog\`, \`Sheet\` o un menú de shared/ui`);
  }
  return found;
}

describe("pantallas armadas solo con piezas de shared/ui", () => {
  it("detecta ventanas del navegador, primitivas y elementos a mano", () => {
    expect(violations("areas/business/roles/pages/RolesPage.tsx", "if (window.confirm(t(\"x\"))) remove();")).not.toEqual([]);
    expect(violations("modules/whatsapp/chats/Chat.tsx", "alert(message);")).not.toEqual([]);
    expect(violations("layouts/AppShell.tsx", "const name = prompt(t(\"name\"));")).not.toEqual([]);
    expect(violations("shared/ui/ConfirmDialog.tsx", "globalThis.confirm(text)")).not.toEqual([]);
    expect(violations("areas/platform/accounts/pages/AccountsPage.tsx", "const confirm = (action) => onConfirm(action); confirm(\"suspend\");")).toEqual([]);
    expect(violations("shared/account/ChangeLoginMethodDialog.tsx", "async function confirm() {} void confirm();")).toEqual([]);
    expect(violations("areas/business/home/Home.tsx", "form.confirm(values); toast.alert(x);")).toEqual([]);
    expect(violations("layouts/notifications/NotificationBell.tsx", 'import { Popover } from "radix-ui";')).not.toEqual([]);
    expect(violations("areas/business/users/Picker.tsx", 'import * as Dialog from "@radix-ui/react-dialog";')).not.toEqual([]);
    expect(violations("modules/whatsapp/chats/Drawer.tsx", 'import { Drawer } from "vaul";')).not.toEqual([]);
    expect(violations("areas/business/users/Search.tsx", 'import { Command } from "cmdk";')).not.toEqual([]);
    expect(violations("shared/ui/FilterBar.tsx", 'import { Popover as PopoverPrimitive } from "radix-ui";')).toEqual([]);
    expect(violations("areas/business/users/Panel.tsx", "return createPortal(<div />, document.body);")).not.toEqual([]);
    expect(violations("areas/business/audit/columns.tsx", "<table className=\"w-full\">")).not.toEqual([]);
    expect(violations("modules/assistant/lib/selectors.ts", "const dialog = '<div role=\"dialog\">';")).toEqual([]);
    expect(violations("modules/whatsapp/bot/Pick.tsx", "<select value={value}>")).not.toEqual([]);
    expect(violations("areas/platform/legal/Confirm.tsx", "<dialog open>")).not.toEqual([]);
    expect(violations("areas/public/auth/pages/InvitationPage.tsx", "<dl><dt>Rol</dt><dd>Ventas</dd></dl>")).not.toEqual([]);
    expect(violations("modules/assistant/components/AssistantMarkdown.tsx", "table: ({ children }) => <table>{children}</table>")).toEqual([]);
    expect(violations("areas/business/users/Menu.tsx", '<div className="fixed" role="dialog" aria-modal="true">')).not.toEqual([]);
    expect(violations("areas/business/users/Menu.tsx", "<section role={\"alertdialog\"}>")).not.toEqual([]);
    expect(violations("areas/platform/legal/Page.tsx", '<DialogContent role="alertdialog" size="sm">')).toEqual([]);
    expect(violations("shared/ui/FilterBar.tsx", '<div role="dialog"><table /></div>')).toEqual([]);
    expect(violations("areas/business/users/DataTable.tsx", "<DataTable columns={columns} /> <Pagination {...page} /> <Select value={x} />")).toEqual([]);
    const columns = "const columns = [{ id: \"a\", cell: (row) => ";
    expect(violations("areas/platform/jobs/New.tsx", "<DataTable columns={columns} rows={rows} />")).toEqual([expect.stringContaining("sin paginado")]);
    expect(violations("areas/platform/jobs/New.tsx", "<DataTable rows={a} /> <DataTable rows={b} /> <Pagination {...props} />")).toEqual([expect.stringContaining("sin paginado")]);
    expect(violations("areas/platform/jobs/New.tsx", "<DataTable rows={a} /> <LoadMore hasMore />")).toEqual([expect.stringContaining("CursorTable")]);
    expect(violations("areas/platform/jobs/New.tsx", "<PagedTable rows={rows} /> <CursorTable list={list} />")).toEqual([]);
    expect(violations("areas/platform/jobs/New.tsx", `${columns}<span className="flex flex-col">{row.a}{row.b}</span> }]`)).toEqual([expect.stringContaining("dos datos")]);
    expect(violations("areas/platform/jobs/New.tsx", '<CompactIdentity title={row.a} status={<span className="text-xs">{row.b}</span>} />')).toEqual([expect.stringContaining("al lado del nombre")]);
    expect(violations("areas/platform/jobs/New.tsx", '<CompactIdentity title={row.a} status={<span className="sr-only">Activo</span>} />')).toEqual([]);
    const sortedList = "<DataTable preferList={narrow} columns={columns} sort={sort} onSortChange={setSort} /> <Pagination {...page} />";
    expect(violations("areas/platform/tenants/tabs/Modules.tsx", sortedList)).not.toEqual([]);
    expect(violations("areas/platform/tenants/tabs/Modules.tsx", `<FilterBar filters={[]} sort={{ columns }} /> ${sortedList}`)).toEqual([]);
    expect(violations("areas/platform/tenants/tabs/Modules.tsx", `{narrow && !phone ? <FilterBar filters={[]} onClear={() => setSort("")} sort={{ columns }} /> : null} ${sortedList}`)).not.toEqual([]);
    expect(violations("modules/forms/pages/CatalogsPage.tsx", `{emptyList && !phone ? null : <FilterBar filters={[]} sort={{ columns }} />} ${sortedList}`)).toEqual([]);
    expect(violations("areas/platform/home/ToResolve.tsx", "<DataTable preferList={narrow} columns={columns} /> <Pagination {...page} />")).toEqual([]);
    expect(violations("shared/ui/tabs.tsx", 'cn("flex-1 outline-none focus-visible:outline-2 focus-visible:outline-[var(--foco)]", className)')).not.toEqual([]);
    expect(violations("shared/ui/tabs.tsx", 'cn("flex-1 focus-visible:outline-2 focus-visible:outline-[var(--foco)]", className)')).toEqual([]);
    expect(violations("shared/ui/Row.tsx", '<a className="after:absolute focus-visible:outline-none focus-visible:after:outline-2" />')).toEqual([]);
  });

  it("exige la causa en cada tabla con reintento aunque haya otra correcta al lado", () => {
    const good = '<DataTable rowKey={(r) => r.id} failure={query.error} onRetry={retry} /><Pagination {...page} />';
    const bad = '<DataTable error={message} onRetry={() => refetch()} /><Pagination {...page} />';
    expect(violations("pages/list.tsx", good + bad)).toEqual([expect.stringContaining("429")]);
    expect(violations("pages/list.tsx", good + '<DataTable rows={local} /><Pagination {...page} />')).toEqual([]);
  });

  it("exige la causa también en la tabla de Módulos de la organización", () => {
    const tab = "areas/platform/tenants/tabs/OrganizationModulesTab.tsx";
    const table = "<DataTable rows={visibleRows} onRetry={() => { void query.refetch(); }} /><Pagination {...page} />";
    expect(violations(tab, table)).toEqual([expect.stringContaining("429")]);
  });

  it("mantiene las reglas en el código de producción", () => {
    const problems = sourceFiles(srcRoot).flatMap((file) => {
      const relative = path.relative(srcRoot, file);
      return violations(relative, readFileSync(file, "utf8")).map((error) => `${relative.replaceAll("\\", "/")}: ${error}`);
    });
    expect(problems).toEqual([]);
  });
});
