// Browser-side project workspace: artifacts live in IndexedDB (memory only in headless tests), exportable as a ZIP.
import { localFolder } from "./folder";
import { strToU8, zipSync } from "fflate";

export type WorkspaceFile = { path: string; content: string; updatedAt: number };
/** Normalise an artifact path: forward slashes, no leading ./, no .., collapsed slashes. */
export function normalizePath(input: string): string {
  const parts = String(input ?? "").replace(/\\/g, "/").split("/").map((p) => p.trim()).filter((p) => p && p !== "." && p !== "..");
  const path = parts.join("/").slice(0, 160);
  return path || "untitled.md";
}

export function createWorkspace(project = "default") {
  const DB_NAME = project === "default" ? "palware-workspace" : `palware-workspace:${project}`;
  const STORE = "files";
  const MAX_FILE_CHARS = 200_000;

  let folder: ReturnType<typeof localFolder> | undefined;
  const memory = new Map<string, WorkspaceFile>();
  const listeners = new Set<() => void>();
  let dbPromise: Promise<IDBDatabase> | null = null;

  function notify() { for (const fn of listeners) fn(); }

  // Only headless tests use memory. A browser must never claim a volatile save.
  const headless = typeof window === "undefined" && typeof indexedDB === "undefined";
  const unavailable = () => new Error("Artifact storage unavailable. Allow site data or free up space, then try again.");
  function openDb(): Promise<IDBDatabase> {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
      let blocked = false;
      try {
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE, { keyPath: "path" }); };
        req.onsuccess = () => {
          const db = req.result;
          if (blocked) { db.close(); return; }
          db.onversionchange = () => { db.close(); dbPromise = null; };
          db.onclose = () => { dbPromise = null; };
          resolve(db);
        };
        req.onblocked = () => { blocked = true; reject(unavailable()); };
        req.onerror = () => reject(unavailable());
      } catch { reject(unavailable()); }
    }).catch(error => { dbPromise = null; throw error; });
    return dbPromise;
  }

  async function idb<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    const db = await openDb();
    return new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = run(tx.objectStore(STORE));
      // A successful request can still be rolled back when a transaction aborts.
      tx.oncomplete = () => resolve(req.result);
      tx.onabort = () => reject(unavailable());
    });
  }

  return {
    get folderName() { return folder?.name; },
    connect(handle: FileSystemDirectoryHandle) { folder = localFolder(handle); notify(); },
    disconnect() { folder = undefined; notify(); },
    refresh: notify,
    subscribe(fn: () => void): () => void { listeners.add(fn); return () => listeners.delete(fn); },

    async list(): Promise<WorkspaceFile[]> {
      const values = folder ? await folder.list() : headless ? [...memory.values()] : await idb<WorkspaceFile[]>("readonly", (s) => s.getAll());
      return values.sort((a, b) => a.path.localeCompare(b.path));
    },

    async read(path: string): Promise<WorkspaceFile | undefined> {
      const key = normalizePath(path);
      if (folder) return folder.read(path);
      return headless ? memory.get(key) : await idb<WorkspaceFile | undefined>("readonly", (s) => s.get(key) as IDBRequest<WorkspaceFile | undefined>);
    },

    async write(path: string, content: string, original?: WorkspaceFile): Promise<WorkspaceFile> {
      const key = normalizePath(path);
      const text = String(content ?? "");
      if (text.length > MAX_FILE_CHARS) throw new Error(`${key} is too large for the browser workspace (limit ${MAX_FILE_CHARS} characters).`);
      if (folder) {
        const saved = await folder.write(path, text, original);
        notify();
        return saved;
      }
      const file: WorkspaceFile = { path: key, content: text, updatedAt: Date.now() };
      if (headless) memory.set(key, file);
      else await idb("readwrite", (s) => s.put(file));
      notify();
      return file;
    },

    async remove(path: string): Promise<boolean> {
      const key = normalizePath(path);
      if (folder) throw Error("Delete local files in your file manager, then refresh.");
      const found = headless ? memory.delete(key) : await idb<WorkspaceFile | undefined>("readonly", (s) => s.get(key) as IDBRequest<WorkspaceFile | undefined>);
      if (!headless) await idb("readwrite", (s) => s.delete(key));
      notify();
      return !!found;
    },

    async clear(): Promise<void> {
      if (folder) throw Error("Pal cannot clear a local folder.");
      if (headless) memory.clear();
      else await idb("readwrite", (s) => s.clear());
      notify();
    },

    async exportZip(): Promise<Blob> {
      const files = await this.list();
      const entries: Record<string, Uint8Array> = {};
      for (const f of files) entries[f.path] = strToU8(f.content);
      const zipped = zipSync(entries, { level: 6 });
      return new Blob([zipped as BlobPart], { type: "application/zip" });
    },
  };
}

export type Workspace = ReturnType<typeof createWorkspace>;
export const workspace = createWorkspace();
