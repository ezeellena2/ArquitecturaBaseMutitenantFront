import { api } from "@/shared/api/httpClient";

export type ConnectionCounts = { total: number; reads?: number; writes?: number };

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

// El servidor puede responder JSON o un solo resultado de JSON-RPC dentro de un flujo SSE.
function messages(text: string, stream: boolean): unknown[] {
  if (!stream) return [JSON.parse(text)];
  return text.split(/\r?\n\r?\n/).map((event) => event.split(/\r?\n/)
    .filter((line) => line.startsWith("data:")).map((line) => line.slice(5).trimStart()).join("\n"))
    .filter(Boolean).map((data) => JSON.parse(data) as unknown);
}

/** Una sola lectura del servidor propio. Se devuelve el recuento, nunca la respuesta ni la credencial. */
export async function probeConnection(secret: string, signal: AbortSignal): Promise<ConnectionCounts | null> {
  const response = await api.postWithBearer("/mcp", secret, { jsonrpc: "2.0", id: 1, method: "tools/list", params: {} },
    "application/json, text/event-stream", signal);
  if (!response.ok) return null;
  const stream = response.headers.get("content-type")?.includes("text/event-stream") ?? false;
  const reply = messages(await response.text(), stream).find((item) => record(item) && item.id === 1);
  if (!record(reply) || reply.jsonrpc !== "2.0" || reply.error || !record(reply.result) || reply.result.nextCursor) return null;
  const tools: unknown = reply.result.tools;
  if (!Array.isArray(tools)) return null;
  let reads = 0;
  let writes = 0;
  for (const tool of tools as unknown[]) {
    if (!record(tool) || typeof tool.name !== "string" || !tool.name) return null;
    if (!record(tool.annotations)) continue;
    if (tool.annotations.readOnlyHint === true) reads++;
    if (tool.annotations.readOnlyHint === false) writes++;
  }
  // En una versión anterior faltan las anotaciones. No inventar el tipo de cada herramienta.
  return reads + writes === tools.length ? { total: tools.length, reads, writes } : { total: tools.length };
}
