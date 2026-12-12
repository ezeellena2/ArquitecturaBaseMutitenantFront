/** Conserva la forma legible y devuelve también el destino canónico para comparaciones (incluido IDN). */
export function parseEmail(value: string): { display: string; canonical: string } | null {
  const normalized = value.trim().normalize("NFC").toLowerCase();
  const at = normalized.indexOf("@");
  if (at < 1 || at !== normalized.lastIndexOf("@") || /[\s\p{Cc}\p{Cf}\p{Cs}]/u.test(normalized)) return null;

  const local = normalized.slice(0, at);
  const domain = normalized.slice(at + 1);
  const bytes = new TextEncoder();
  if (local.startsWith(".") || local.endsWith(".") || local.includes("..")
    || /[,;<>()[\]"\\:]/u.test(local) || bytes.encode(local).length > 64) return null;
  // El dominio es un nombre de host. La conversión IDN no admite sintaxis de una URL ni escapes de porcentaje.
  if (!domain.includes(".") || /[/:\\?#%]/u.test(domain)) return null;

  let asciiDomain: string;
  try {
    // El sufijo impide que URL convierta un dominio puramente numérico en otra dirección IPv4.
    const suffix = ".invalid";
    asciiDomain = new URL(`http://${domain}${suffix}`).hostname.slice(0, -suffix.length);
  } catch {
    return null;
  }
  const canonical = `${local}@${asciiDomain}`;
  if (asciiDomain.split(".").some((label) =>
    label.length > 63 || !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(label))
    || bytes.encode(canonical).length > 254) return null;
  return { display: normalized, canonical };
}
