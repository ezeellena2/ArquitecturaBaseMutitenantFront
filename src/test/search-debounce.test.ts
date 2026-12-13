import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

// KAN-691: una búsqueda nueva no puede pedir al servidor en cada tecla. Lo que se está escribiendo (pagination.search o un
// estado que llena un campo de texto) no llega a una consulta sin pasar por useDebouncedValue; usePagedQuery y
// useResourceOptions ya lo hacen. El control sigue los valores dentro de cada archivo, no los que viajan como prop a otro.
const srcRoot = path.resolve(import.meta.dirname, "..");
const queryHooks = /^use(Query|SuspenseQuery|InfiniteQuery|Queries|CursorList|ResourceOptions)$/;
const typingAttributes = new Set(["onSearchChange", "onSearch"]);

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) return entry.name === "test" ? [] : sourceFiles(full);
    return /\.tsx?$/.test(entry.name) && !/\.(test|spec|d)\.tsx?$/.test(entry.name) ? [full] : [];
  });
}

function walk(node: ts.Node, visit: (node: ts.Node) => void): void {
  visit(node);
  node.forEachChild((child) => walk(child, visit));
}

function calledName(node: ts.Node): string | undefined {
  return ts.isCallExpression(node) && ts.isIdentifier(node.expression) ? node.expression.text : undefined;
}

function isPaginationSearch(node: ts.Node): boolean {
  return ts.isPropertyAccessExpression(node) && node.name.text === "search" && /pagination$/i.test(node.expression.getText());
}

function mentions(node: ts.Node, names: ReadonlySet<string>): boolean {
  let found = false;
  walk(node, (inner) => { if (ts.isIdentifier(inner) && names.has(inner.text)) found = true; });
  return found;
}

/** El setter de un campo de texto: `onSearchChange={…}`, o un `onChange` que lee `target.value` fuera de un `<select>`. */
function typedSetters(file: ts.SourceFile): Set<string> {
  const setters = new Set<string>();
  walk(file, (node) => {
    if (!ts.isJsxAttribute(node) || !node.initializer) return;
    const name = node.name.getText();
    const element = node.parent.parent.tagName.getText();
    const typing = typingAttributes.has(name)
      || name === "onChange" && element !== "select" && /target\.value/.test(node.initializer.getText());
    if (!typing) return;
    // Cuenta el setter que recibe lo escrito (directo, o con el parámetro del manejador), no un `setPage(1)` al lado.
    const handler = (node.initializer as ts.JsxExpression).expression;
    if (!handler) return;
    if (ts.isIdentifier(handler) && /^set[A-Z]/.test(handler.text)) setters.add(handler.text);
    if (!ts.isArrowFunction(handler)) return;
    const written = new Set(handler.parameters.map((parameter) => parameter.name.getText()));
    walk(handler.body, (inner) => {
      const called = calledName(inner);
      if (called && /^set[A-Z]/.test(called) && (inner as ts.CallExpression).arguments.some((argument) => mentions(argument, written)))
        setters.add(called);
    });
  });
  return setters;
}

/** La primera referencia de `node` a lo que se está escribiendo, sin contar los parámetros que declara por dentro. */
function typedReference(node: ts.Node, typed: ReadonlySet<string>): string | undefined {
  const local = new Set<string>();
  walk(node, (inner) => {
    if ((ts.isParameter(inner) || ts.isBindingElement(inner)) && ts.isIdentifier(inner.name)) local.add(inner.name.text);
  });
  let found: string | undefined;
  walk(node, (inner) => {
    // `enabled` es un sí o no: no cambia la clave, así que no suma un pedido por tecla.
    if (found || isInsideEnabled(inner, node)) return;
    if (isPaginationSearch(inner)) found = inner.getText();
    else if (ts.isIdentifier(inner) && typed.has(inner.text) && !local.has(inner.text) && isValueUse(inner)) found = inner.text;
  });
  return found;
}

function isInsideEnabled(node: ts.Node, root: ts.Node): boolean {
  for (let current = node; current !== root.parent; current = current.parent) {
    if (ts.isPropertyAssignment(current) && current.name.getText() === "enabled") return true;
  }
  return false;
}

function isValueUse(node: ts.Identifier): boolean {
  const parent = node.parent;
  if (ts.isPropertyAccessExpression(parent) && parent.name === node) return false;
  if ((ts.isPropertyAssignment(parent) || ts.isVariableDeclaration(parent)) && parent.name === node) return false;
  return true;
}

function violations(source: string): string[] {
  const file = ts.createSourceFile("probe.tsx", source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const setters = typedSetters(file);
  const typed = new Set<string>();
  const declarations: ts.VariableDeclaration[] = [];
  walk(file, (node) => {
    if (!ts.isVariableDeclaration(node) || !node.initializer) return;
    if (ts.isArrayBindingPattern(node.name) && calledName(node.initializer) === "useState") {
      const [value, setter] = node.name.elements;
      if (value && setter && ts.isBindingElement(value) && ts.isBindingElement(setter) && setters.has(setter.name.getText()))
        typed.add(value.name.getText());
    } else if (ts.isIdentifier(node.name)) declarations.push(node);
  });
  // Lo derivado de lo escrito también es lo escrito, salvo lo que ya esperó. Una función no es un valor: se mira al usarla.
  for (let size = -1; size !== typed.size;) {
    size = typed.size;
    for (const declaration of declarations) {
      const value = declaration.initializer!;
      const called = calledName(value);
      if (called === "useDebouncedValue" || called && queryHooks.test(called) || ts.isArrowFunction(value)) continue;
      if (typedReference(value, typed)) typed.add(declaration.name.getText());
    }
  }
  const found: string[] = [];
  walk(file, (node) => {
    const called = calledName(node);
    if (!called || !queryHooks.test(called)) return;
    for (const argument of (node as ts.CallExpression).arguments) {
      const reference = typedReference(argument, typed);
      if (reference) found.push(`${called} recibe ${reference} sin useDebouncedValue`);
    }
  });
  return found;
}

describe("una búsqueda espera a que se termine de escribir", () => {
  it.each([
    ['const p = usePagination(); useQuery({ queryKey: ["x", p.search] }); const pagination = p; useQuery({ queryKey: [pagination.search] });'],
    ['const [search, setSearch] = useState(""); useQuery({ queryKey: ["x", search] }); return <Input onChange={(e) => setSearch(e.target.value)} />;'],
    ['const [text, setText] = useState(""); const request = { search: text.trim() }; useQuery({ queryKey: [request] }); return <Bar onSearchChange={setText} />;'],
    ['const [text, setText] = useState(""); useQuery({ queryKey: [text] }); return <Bar onSearchChange={(value) => { setText(value); setPage(1); }} />;'],
  ])("la guarda ve un buscador sin espera (%#)", (source) => {
    expect(violations(source)).not.toEqual([]);
  });

  it.each([
    ['const [search, setSearch] = useState(""); const term = useDebouncedValue(search); useQuery({ queryKey: ["x", term] }); return <Input onChange={(e) => setSearch(e.target.value)} />;'],
    ['const term = useDebouncedValue(pagination.search ?? ""); useCursorList({ queryFn: ({ search }) => fetch(search) }); return <Bar value={pagination.search} />;'],
    ['const [kind, setKind] = useState(""); useQuery({ queryKey: [kind] }); return <select onChange={(e) => setKind(e.target.value)} />;'],
    ['const [page, setPage] = useState(1); useQuery({ queryKey: [page] }); return <Bar onSearchChange={(value) => { setText(value); setPage(1); }} />;'],
    ['const empty = !pagination.search; useQuery({ queryKey: ["x"], enabled: empty });'],
  ])("la guarda acepta lo que ya espera (%#)", (source) => {
    expect(violations(source)).toEqual([]);
  });

  it("ninguna pantalla pide con lo que todavía se está escribiendo", () => {
    const problems = sourceFiles(srcRoot).flatMap((file) =>
      violations(readFileSync(file, "utf8")).map((error) => `${path.relative(srcRoot, file).replaceAll("\\", "/")}: ${error}`));
    expect(problems).toEqual([]);
  });
});
