// Pieza sin dependencias: la importan el recorrido y sus módulos sin formar un ciclo (un módulo que la tomaba de
// recorrido-usuario.mjs se evaluaba antes que él y rompía la carga desde el E2E).
export function safeDiagnostic(message) {
  // eslint-disable-next-line no-control-regex -- ESC es intencional para quitar el formato ANSI del diagnóstico.
  return String(message).replace(/\u001b\[[0-9;]*m/g, "").replace(/https?:\/\/[^\s"'<>]+/g, (url) => {
    try { const value = new URL(url); return `${value.origin}${value.pathname}`; } catch { return "[URL]"; }
  }).replace(/\babmi_[A-Za-z0-9_-]+/gu, "[secreto]").replace(/\b\d{6}\b/g, "[código]").replace(/[A-Za-z0-9_.-]{80,}/g, "[dato omitido]").slice(0, 800);
}
