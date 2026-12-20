/** Solo se comparan los nombres de la página ya autorizada. */
export function repeatedNames<T>(rows: readonly T[], name: (row: T) => string | null | undefined) {
  const key = (row: T) => name(row)?.trim().toLowerCase() ?? "";
  const seen = new Set<string>();
  const repeated = new Set<string>();
  for (const row of rows) {
    const value = key(row);
    if (!value) continue;
    if (seen.has(value)) repeated.add(value);
    seen.add(value);
  }
  return (row: T) => repeated.has(key(row));
}
