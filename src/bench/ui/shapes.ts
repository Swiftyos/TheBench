// Parts that have been shaped to their loads, kept in this browser. Opening a project again brings them back at once and doesn't work them out again.
import type { Studio } from "../studio/client";
import { stock, type Dressed, type Grew } from "../studio/grown";
import type { Plan } from "../studio/plan";

const NAME = "grown", MOST = 40, wait = <T>(r: IDBRequest<T>) => new Promise<T | undefined>((ok) => { r.onsuccess = () => ok(r.result); r.onerror = () => ok(undefined); });
/** Private windows and full disks say no, and then nothing's kept. */
const open = () => new Promise<IDBDatabase | null>((ok) => { try { const r = indexedDB.open("palware.shapes", 1); r.onupgradeneeded = () => r.result.createObjectStore(NAME, { keyPath: "key" }).createIndex("at", "at"); r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => ok(null); } catch { ok(null); } });
async function recall(keys: string[]): Promise<Grew[]> { const db = await open(); if (!db) return []; try { const s = db.transaction(NAME).objectStore(NAME); return (await Promise.all(keys.map((k) => wait<Grew>(s.get(k))))).filter((g): g is Grew => !!g?.shape); } catch { return []; } finally { db.close(); } }
export async function keepShapes(l: Grew[]) {
  stock(l); const db = await open(); if (!db) return; try { const t = db.transaction(NAME, "readwrite"), s = t.objectStore(NAME); for (const g of l) s.put({ ...g, at: Date.now() }); const n = (await wait(s.count())) ?? 0; if (n > MOST) { let over = n - MOST; const c = s.index("at").openCursor(); c.onsuccess = () => { if (c.result && over-- > 0) { c.result.delete(); c.result.continue(); } }; } await new Promise<void>((ok) => { t.oncomplete = t.onerror = t.onabort = () => ok(); }); } catch { /* Not kept, so it's worked out again next time. */ } finally { db.close(); }
}
/** Gets the shapes a machine is still waiting for: from last time, or worked out again in the background. */
export async function fetchShapes(studio: Studio, plan: Plan, need: Dressed["wait"], o: { signal: AbortSignal; tell: (share: number, says: string) => void }) {
  const had = await recall(need.map((w) => w.key)); stock(had); if (had.length >= need.length || o.signal.aborted) return; const { grown } = await studio.run<{ grown: Grew[] }>({ do: "grow", plan }, o); await keepShapes(grown);
}
