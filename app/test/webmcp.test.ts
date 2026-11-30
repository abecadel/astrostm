import { describe, expect, it, vi } from "vitest";
import { modelContext, registerTools, type WebMcpTool } from "../src/webmcp.js";

const tool: WebMcpTool = { name: "t", description: "d", inputSchema: {}, execute: async () => 1 };

describe("WebMCP", () => {
  it("is a no-op without modelContext", () => {
    expect(modelContext()).toBeNull();
    expect(registerTools([tool])).toBe(0);
  });
  it("prefers document.modelContext, falls back to navigator.modelContext", () => {
    const nav = { registerTool: vi.fn() };
    vi.stubGlobal("navigator", { ...navigator, modelContext: nav });
    expect(registerTools([tool, tool])).toBe(2);
    expect(nav.registerTool).toHaveBeenCalledTimes(2);
    const doc = { registerTool: vi.fn() };
    (document as unknown as { modelContext?: unknown }).modelContext = doc;
    try {
      registerTools([tool]);
      expect(doc.registerTool).toHaveBeenCalledWith(tool);
    } finally {
      delete (document as unknown as { modelContext?: unknown }).modelContext;
    }
  });
});
