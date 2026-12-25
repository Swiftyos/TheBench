// Keeps real parts: downloads a part's STEP file the first time it's wanted and saves it, so it comes back without the network next time.
// A desktop or a test keeps files under ~/.bench/parts (or BENCH_PARTS_DIR); a browser keeps them in its own database. Triangles already read are kept in memory for the designer.
import type { Bit } from "../machine/model";
import type { Vec } from "../sim/engine";
import { lookalike } from "../things/forms";
import { type RealPart, partById } from "./catalog";
import { readStep, type StepMesh } from "./step";

export type LoadedPart = { part: RealPart; mesh: StepMesh /** This call fetched the file instead of finding it saved. */; downloaded: boolean };
/** What the designer needs to draw a catalogue part as a bought thing. */
export type PartLook = { name: string; bits: Bit[]; kg: number; price: number /** The supplier sets the price, so it stays out of totals. */; varies?: true; search: string };

const meshes = new Map<string, StepMesh>();
const memory = new Map<string, Uint8Array>();
const DB = "bench-parts",
  STORE = "step";
const isNode = typeof process !== "undefined" && typeof process.versions?.node === "string" && typeof window === "undefined";

async function nodeFile(id: string): Promise<string> {
  const [{ homedir }, path] = await Promise.all([import(/* @vite-ignore */ "node:os"), import(/* @vite-ignore */ "node:path")]);
  const dir = process.env.BENCH_PARTS_DIR || path.join(homedir(), ".bench", "parts");
  return path.join(dir, `${id}.step`);
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const q = indexedDB.open(DB, 1);
    q.onupgradeneeded = () => {
      if (!q.result.objectStoreNames.contains(STORE)) q.result.createObjectStore(STORE);
    };
    q.onsuccess = () => resolve(q.result);
    q.onerror = () => reject(q.error);
  });
}

async function cacheGet(id: string): Promise<Uint8Array | null> {
  const fast = memory.get(id);
  if (fast) return fast;
  if (isNode) {
    const fs = await import(/* @vite-ignore */ "node:fs/promises");
    const got = await fs.readFile(await nodeFile(id)).catch(() => null);
    return got ? new Uint8Array(got) : null;
  }
  if (typeof indexedDB === "undefined") return null;
  try {
    const db = await openDb();
    return await new Promise((resolve) => {
      const q = db.transaction(STORE).objectStore(STORE).get(id);
      q.onsuccess = () => {
        const v = q.result;
        resolve(v instanceof Uint8Array ? v : v ? new Uint8Array(v) : null);
      };
      q.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function cachePut(id: string, bytes: Uint8Array): Promise<void> {
  memory.set(id, bytes);
  if (isNode) {
    const fs = await import(/* @vite-ignore */ "node:fs/promises");
    const path = await import(/* @vite-ignore */ "node:path");
    const file = await nodeFile(id);
    await fs.mkdir(path.dirname(file), { recursive: true }).catch(() => undefined);
    await fs.writeFile(file, bytes).catch(() => undefined);
    return;
  }
  if (typeof indexedDB === "undefined") return;
  try {
    const db = await openDb();
    await new Promise<void>((resolve) => {
      const t = db.transaction(STORE, "readwrite");
      t.objectStore(STORE).put(bytes, id);
      t.oncomplete = () => resolve();
      t.onerror = () => resolve();
    });
  } catch {
    // A browser that won't keep it still gets the part this time.
  }
}

/** True when the part's STEP file is already saved here, so loading it needs no network. */
export async function isCached(id: string): Promise<boolean> {
  const part = partById(id);
  return !!part && (await cacheGet(part.id)) !== null;
}

/** Gets one catalogue part ready to use: finds its STEP file saved or downloads it, reads its triangles, and remembers them. */
export async function loadPart(id: string, opts: { force?: boolean } = {}): Promise<LoadedPart> {
  const part = partById(id);
  if (!part) throw new Error(`There's no real part called "${id}".`);
  const had = meshes.get(part.id);
  if (had && !opts.force) {
    const saved = await cacheGet(part.id);
    return { part, mesh: had, downloaded: !saved };
  }
  let bytes = opts.force ? null : await cacheGet(part.id);
  let downloaded = false;
  if (!bytes) {
    const res = await fetch(part.step).catch((e: unknown) => {
      throw new Error(`Couldn't download the STEP file for ${part.name}: ${e instanceof Error ? e.message : String(e)}`);
    });
    if (!res.ok) throw new Error(`Couldn't download the STEP file for ${part.name} (HTTP ${res.status}).`);
    bytes = new Uint8Array(await res.arrayBuffer());
    downloaded = true;
  }
  const mesh = await readStep(bytes);
  meshes.set(part.id, mesh);
  if (downloaded) await cachePut(part.id, bytes);
  return { part, mesh, downloaded };
}

/** The triangles of a part already loaded, for the designer to draw. */
export function partMesh(id: string): StepMesh | undefined {
  const part = partById(id);
  return part ? meshes.get(part.id) : undefined;
}

/** Puts triangles in place without the network, for tests and for a mesh that came from somewhere else. */
export function rememberMesh(id: string, mesh: StepMesh): void {
  const part = partById(id);
  if (part) meshes.set(part.id, mesh);
}

/** What the designer draws for a catalogue piece: the real STEP skin once it's loaded, or a stand-in of the right size until then. Weight and price are the real part's. */
export function partLook(id: string, size: Vec, open = false): PartLook | undefined {
  const part = partById(id);
  if (!part) return undefined;
  const mesh = meshes.get(part.id),
    guess = lookalike(part.name, size, open);
  const bits: Bit[] = mesh ? [{ s: { k: "mesh", p: mesh.positions, t: mesh.triangles }, c: part.colour }] : guess.bits;
  return { name: part.name, bits, kg: part.kg ?? guess.kg ?? 0.05, price: part.price ?? 0, ...(part.price === undefined ? { varies: true } : {}), search: `${part.name} — ${part.url}` };
}
