/**
 * WebMCP: expose read-only planning tools to in-browser AI agents (Chrome origin trial,
 * `document.modelContext.registerTool`, formerly `navigator.modelContext`). Feature-detected;
 * a no-op elsewhere. Telescope motion is deliberately NOT exposed here.
 */
export interface WebMcpTool {
  name: string;
  description: string;
  inputSchema: object;
  annotations?: { readOnlyHint?: boolean };
  execute: (input: Record<string, unknown>) => Promise<unknown>;
}

interface ModelContext { registerTool(tool: WebMcpTool): unknown }

export function modelContext(): ModelContext | null {
  const d = document as unknown as { modelContext?: ModelContext };
  const n = navigator as unknown as { modelContext?: ModelContext };
  return d.modelContext ?? n.modelContext ?? null;
}

/** Register tools; returns how many were registered (0 if WebMCP is unavailable). */
export function registerTools(tools: WebMcpTool[]): number {
  const mc = modelContext();
  if (!mc) return 0;
  for (const t of tools) mc.registerTool(t);
  return tools.length;
}
