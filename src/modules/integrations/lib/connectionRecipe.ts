export const programs = ["code", "desktop", "codex", "other"] as const;
export type Program = typeof programs[number];

/** Recetas del manual. Ni siquiera la entrega inicial inserta el secreto en una receta. */
export function connectionRecipe(address: string, program: Program): string {
  if (program === "code") return `claude mcp add --transport http mi-organizacion ${address} --header "Authorization: Bearer TU-SECRETO"`;
  if (program === "codex") return `[mcp_servers.mi-organizacion]
url = ${JSON.stringify(address)}
bearer_token_env_var = "MI_ORGANIZACION_MCP"`;
  const server = program === "desktop"
    ? { command: "npx", args: ["mcp-remote", address, "--transport", "http-only", "--header", "Authorization:${AUTH_HEADER}"],
      env: { AUTH_HEADER: "Bearer TU-SECRETO" } }
    : { type: "http", url: address, headers: { Authorization: "Bearer TU-SECRETO" } };
  return JSON.stringify({ mcpServers: { "mi-organizacion": server } }, null, 2);
}
