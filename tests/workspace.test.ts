import { beforeEach, describe, expect, it } from "vitest";
import { unzipSync, strFromU8 } from "fflate";
import { normalizePath, workspace } from "../src/agent/workspace";

describe("normalizePath", () => {
  it("cleans separators, leading slashes and parent segments", () => {
    expect(normalizePath("./docs/brief.md")).toBe("docs/brief.md");
    expect(normalizePath("/a//b\\c.csv")).toBe("a/b/c.csv");
    expect(normalizePath("../../etc/passwd")).toBe("etc/passwd");
    expect(normalizePath("   ")).toBe("untitled.md");
  });
});

describe("workspace", () => {
  beforeEach(async () => { await workspace.clear(); });

  it("writes, lists, reads, updates and removes files", async () => {
    await workspace.write("./brief.md", "# Brief");
    await workspace.write("trade-study.csv", "a,b\n1,2");
    let list = await workspace.list();
    expect(list.map((f) => f.path)).toEqual(["brief.md", "trade-study.csv"]);
    await workspace.write("brief.md", "# Brief v2");
    expect((await workspace.read("brief.md"))?.content).toBe("# Brief v2");
    expect(await workspace.remove("trade-study.csv")).toBe(true);
    expect(await workspace.remove("trade-study.csv")).toBe(false);
    list = await workspace.list();
    expect(list.map((f) => f.path)).toEqual(["brief.md"]);
  });

  it("notifies subscribers on change", async () => {
    let calls = 0;
    const off = workspace.subscribe(() => { calls++; });
    await workspace.write("a.txt", "x");
    off();
    await workspace.write("b.txt", "y");
    expect(calls).toBe(1);
  });

  it("rejects oversized files", async () => {
    await expect(workspace.write("big.md", "x".repeat(200_001))).rejects.toThrow(/too large/);
  });

  it("exports a zip containing every file", async () => {
    await workspace.write("brief.md", "# Brief");
    await workspace.write("sketches/sketch.svg", "<svg></svg>");
    const blob = await workspace.exportZip();
    const files = unzipSync(new Uint8Array(await blob.arrayBuffer()));
    expect(Object.keys(files).sort()).toEqual(["brief.md", "sketches/sketch.svg"]);
    expect(strFromU8(files["brief.md"])).toBe("# Brief");
  });
});
