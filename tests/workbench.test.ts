import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  fetchWorkbenchHealth,
  fetchWorkbenchTools,
  loadWorkbenchToken,
  runWorkbenchTool,
  saveWorkbenchToken,
} from "../src/lib/workbench";
import { parseToolBlocks } from "../src/agent/protocol";

describe("workbench client", () => {
  const store = new Map<string, string>();
  beforeEach(() => {
    store.clear();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, v); },
      removeItem: (k: string) => { store.delete(k); },
    });
  });

  it("persists and loads the pairing token", () => {
    saveWorkbenchToken("  PAL-ABCD-1234  ");
    expect(loadWorkbenchToken()).toBe("PAL-ABCD-1234");
    saveWorkbenchToken("");
    expect(loadWorkbenchToken()).toBe("");
  });

  it("reads /health when daemon is running", async () => {
    vi.stubGlobal("fetch", vi.fn(async () =>
      Response.json({ ok: true, name: "Palware Engineering Workbench", version: "0.1.0", port: 9932, installedCount: 6, totalCount: 7 })
    ));
    const health = await fetchWorkbenchHealth();
    expect(health?.installedCount).toBe(6);
    expect(health?.totalCount).toBe(7);
  });

  it("sends Bearer token to /tools and handles 401", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ error: "Invalid" }), { status: 401 }));
    vi.stubGlobal("fetch", fetchMock);
    const res = await fetchWorkbenchTools("PAL-BAD1-0000");
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.unauthorized).toBe(true);
    expect(fetchMock).toHaveBeenCalledWith(
      "http://127.0.0.1:9932/tools",
      expect.objectContaining({ headers: { Authorization: "Bearer PAL-BAD1-0000" } }),
    );
  });

  it("calls /run with tool, args and files", async () => {
    vi.stubGlobal("fetch", vi.fn(async () =>
      Response.json({ ok: true, exitCode: 0, stdout: "42\n", stderr: "", artifacts: [] })
    ));
    const res = await runWorkbenchTool({ tool: "python3", args: ["-c", "print(42)"] }, "PAL-TEST-9999");
    expect(res.ok).toBe(true);
    expect(res.stdout).toBe("42\n");
  });

  it("parses workbench tool tags in protocol", () => {
    const parsed = parseToolBlocks('<tool name="workbench_tools"></tool><tool name="run_workbench_tool" app="openscad" args=\'-o out.stl part.scad\' files="part.scad"></tool>');
    expect(parsed.calls).toEqual([
      { name: "workbench_tools", args: {} },
      { name: "run_workbench_tool", args: { app: "openscad", args: ["-o", "out.stl", "part.scad"], files: ["part.scad"] } },
    ]);
  });
});
