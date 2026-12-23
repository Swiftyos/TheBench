import { expect, it, vi } from "vitest";
import { createWorkspace } from "../src/agent/workspace";

it("keeps connected files separate and requires an unchanged editor snapshot to replace one", async () => {
  const ws = createWorkspace();
  await ws.write("local.md", "browser");
  let content = "disk";
  const handle = {
    kind: "file", name: "local.md",
    getFile: async () => new File([content], "local.md"),
    createWritable: async () => ({ write: async (s: string) => { content = s; }, close: async () => {} }),
  };
  const getFileHandle = vi.fn(async () => handle);
  ws.connect({ name: "Selected", getFileHandle, async *values() {
    yield handle;
    yield { name: ".private.md", kind: "file" };
    yield { name: "archive", kind: "directory" };
  } } as unknown as FileSystemDirectoryHandle);
  const files = await ws.list();
  expect(files.map(f => f.content)).toEqual(["disk"]);
  await expect(ws.write("../escape.md", "bad")).rejects.toThrow();
  expect(getFileHandle).not.toHaveBeenCalled();
  await expect(ws.write("local.md", "bad")).rejects.toThrow();
  await expect(ws.remove("local.md")).rejects.toThrow();
  await expect(ws.clear()).rejects.toThrow();
  await ws.write("local.md", "edited", files[0]);
  await expect(ws.write("local.md", "stale", files[0])).rejects.toThrow();
  expect(content).toBe("edited");
  ws.disconnect();
  expect((await ws.read("local.md"))?.content).toBe("browser");
});

it("never silently redirects a denied local write into browser storage", async () => {
  const ws = createWorkspace();
  ws.connect({ name: "Denied", getFileHandle: async () => { throw new DOMException("Denied", "NotAllowedError"); } } as unknown as FileSystemDirectoryHandle);
  await expect(ws.write("test.md", "data")).rejects.toThrow("Denied");
  ws.disconnect();
  expect(await ws.list()).toEqual([]);
});
