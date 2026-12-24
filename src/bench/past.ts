// Earlier versions of whatever you're making, kept beside the list, so Undo still works after it's been closed or the page has been loaded again.
// One version is nearly the same as the next, so a project's are squeezed together. When there's no room the oldest go, and never a design itself.
import { deflateSync, inflateSync, strFromU8, strToU8 } from "fflate";

type Store = Pick<Storage, "getItem" | "setItem">;
/** `is` tells the version that was showing, for when a project comes back under another name, as it does in the Mac app. */
type Kept = { id: string; is: string; z: string };
export type Past<T> = { l: T[]; n: number };
export const PAST = "palware.bench.past";
const DEEP = 30, ROOM = 600_000;
const pack = (x: unknown) => { const b = deflateSync(strToU8(JSON.stringify(x)), { level: 6 }); let s = ""; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };
const unpack = (z: string): unknown => JSON.parse(strFromU8(inflateSync(Uint8Array.from(atob(z), (c) => c.charCodeAt(0)))));
/** A short word for a design, whatever order its settings are in. How it came about isn't part of it. */
export function mark(x: object): string { const { log: _, ...d } = x as { log?: unknown }, flat = JSON.stringify(d, (_k, v) => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([p], [q]) => (p < q ? -1 : 1))) : v)); let a = 2166136261, b = 5381; for (let i = 0; i < flat.length; i++) { const c = flat.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = (Math.imul(b, 33) + c) | 0; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); }
const all = (s: Store): Kept[] => { try { const l = JSON.parse(s.getItem(PAST) ?? "[]"); return Array.isArray(l) ? l.filter((x) => x && typeof x.id === "string" && typeof x.is === "string" && typeof x.z === "string") : []; } catch { return []; } };
/** What came before this one, and what was undone. If somebody else has changed it since, that change can be undone too. `clean` checks each version the way a file is checked. */
export function past<T extends object>(s: Store, id: string | null, now: T, clean: (x: unknown) => T | null): Past<T> | null {
  const l = all(s), is = mark(now), mine = l.find((x) => x.id === id) ?? l.find((x) => x.is === is); if (!mine) return null;
  try {
    const raw = unpack(mine.z) as { l: unknown[]; n: number }; let n = raw.n; const list = raw.l.flatMap((x, i): T[] => { const v = clean(x); if (!v && i <= raw.n) n--; return v ? [v] : []; }); if (!list.length) return null; n = Math.min(list.length - 1, Math.max(0, n));
    return mark(list[n]) === is || mine.is === is ? { l: list.map((v, i) => (i === n ? now : v)), n } : { l: [...list.slice(0, n + 1), now], n: n + 1 };
  } catch { return null; }
}
/** Keeps a project's versions, newest project first. One that has never been changed has nothing to keep. */
export function keepPast(s: Store, id: string, p: Past<object>): void {
  const from = Math.max(0, Math.min(p.n, p.l.length - DEEP)), l = p.l.slice(from, from + DEEP), rest = all(s).filter((x) => x.id !== id); let list = l.length > 1 ? [{ id, is: mark(p.l[p.n]), z: pack({ l, n: p.n - from }) }, ...rest] : rest;
  for (let size = 0, i = 0; i < list.length; i++) { size += list[i].z.length; if (size > ROOM) { list = list.slice(0, Math.max(1, i)); break; } }
  for (; ; list = list.slice(0, list.length >> 1)) try { s.setItem(PAST, JSON.stringify(list)); return; } catch { if (!list.length) return; /* No room at all, so this one can't be undone after it's closed. */ }
}
