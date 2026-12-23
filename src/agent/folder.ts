import type { WorkspaceFile } from "./workspace";

type Picker = (options: { mode: "readwrite" }) => Promise<FileSystemDirectoryHandle>;
export const pickerAvailable = () => typeof (window as Window & { showDirectoryPicker?: Picker }).showDirectoryPicker === "function";
export function pickFolder() {
  return (window as Window & { showDirectoryPicker?: Picker }).showDirectoryPicker!({ mode: "readwrite" });
}

// One explicitly chosen project folder, not a recursive scan of a user's drive.
function supported(path: string) {
  return path.length <= 160 && path === path.trim() && !/^[.]|[\\/:*?"<>|\x00-\x1f]/.test(path)
    && /\.(md|markdown|html?|csv|json|svg|txt|scad)$/i.test(path);
}
function check(path: string) {
  if (!supported(path)) throw Error("Use a supported, non-hidden artifact filename without folders.");
}
async function snapshot(handle: FileSystemFileHandle): Promise<WorkspaceFile> {
  const file = await handle.getFile();
  if (file.size > 600000) throw Error("File too large for Pal.");
  const content = await file.text();
  if (content.length > 200000 || content.includes("\0")) throw Error("Expected a text artifact up to 200,000 characters.");
  return { path: file.name, content, updatedAt: file.lastModified };
}
export function localFolder(root: FileSystemDirectoryHandle) {
  async function read(path: string) {
    check(path);
    try { return await snapshot(await root.getFileHandle(path)); }
    catch (error) { if (error instanceof DOMException && error.name === "NotFoundError") return; throw error; }
  }
  return {
    name: root.name,
    read,
    async list() {
      const files: WorkspaceFile[] = [];
      for await (const handle of root.values()) {
        if (handle.kind !== "file" || !supported(handle.name)) continue;
        const file = await handle.getFile();
        if (file.size > 600000) continue;
        const content = await file.text();
        if (content.length > 200000 || content.includes("\0")) continue;
        files.push({ path: file.name, content, updatedAt: file.lastModified });
      }
      return files;
    },
    async write(path: string, content: string, original?: WorkspaceFile) {
      check(path);
      const previous = await read(path);
      if (original ? original.path !== path || previous?.content !== original.content : !!previous) {
        throw Error("File exists or changed on disk. Refresh and edit it manually, or use a new filename.");
      }
      const handle = await root.getFileHandle(path, { create: !original });
      const writer = await handle.createWritable();
      try {
        const current = await handle.getFile();
        if (original ? await current.text() !== original.content : current.size !== 0) throw Error("File changed on disk. Refresh before saving.");
        await writer.write(content);
        await writer.close();
      } catch (error) { await writer.abort().catch(() => {}); throw error; }
      const saved = await snapshot(handle);
      if (saved.content !== content) throw Error("Could not verify the file on disk. Refresh before retrying.");
      return saved;
    },
  };
}
