// Keeps the page's list and the design files the same. The page keeps its list in the browser's storage and knows nothing about files, so this stands in for that storage: the list comes from the files, and what the page changes goes back to them.
// Whatever one side didn't know about is never written over or removed by the other. If both changed the same design, both versions are kept.
import { readTools, SHED } from "../materials/workshop";
import { sanitize } from "../spec";
import { fresh, inside, type Desk, type Design, type Filed } from "./desk";

type Box = Pick<Storage, "getItem" | "setItem">; type Work = { d?: Design; pic?: string; fresh?: boolean; gone?: true };
export const KEY = "palware.bench.2";
const only = (d: Design) => (d.plan ? { plan: d.plan } : d.chip ? { chip: d.chip } : d.radio ? { radio: d.radio } : { spec: d.spec }) as Design, same = (a: Design, b: Design) => JSON.stringify(only(a)) === JSON.stringify(only(b));
/** `box` is the browser's own storage, and `shrink` turns the page's picture into the PNG that goes beside the design. */
export async function sync(d: Desk["designs"], box: Box, shrink: (pic: string) => Promise<Uint8Array | null>, trouble: (words: string) => void) {
  let files = new Map((await d.list()).map((f) => [f.id, f])), count = 0; /** What the page has, by its own names for things. */ const page = new Map<string, Filed>(), /** Which file is whose, where the two names differ. */ names = new Map<string, string>(), work = new Map<string, Work>(); let busy: Promise<void> | null = null, bad = false, turn = 0, loaded = false;
  const file = (id: string) => names.get(id) ?? id, /** The AI tools don't know gadgets, so those have an ending that the tools leave alone. */ free = (p: Design) => { const end = p.spec ? ".gadget" : ""; return fresh(inside(p).name, (n) => files.has(n + end) || work.has(n + end)) + end; };
  /** One thing at a time, and only the latest version of each. What can't be saved is kept, and tried again the next time. */
  const flush = () => (busy ??= (async () => { await null; const left = new Map<string, Work>(); for (let n; (n = work.entries().next().value); ) { const [id, w] = n; work.delete(id); try { if (w.gone) await d.remove(id); else { if (w.d) await d.write(id, w.d, w.fresh); delete w.d; delete w.fresh; if (w.pic) { const png = await shrink(w.pic); if (png) await d.picture(id, png); } } bad = false; } catch (e) { left.set(id, { ...left.get(id), ...w }); if (!bad) trouble(`That couldn't be saved. ${(e as Error).message}`); bad = true; } } for (const [id, w] of left) work.set(id, w); busy = null; })());
  const put = (p: Filed) => {
    const had = page.get(p.id); let id = file(p.id), first = false; const changed = !had || !same(had, p), drawn = !!p.pic && p.pic !== had?.pic; if (!changed && !drawn) return; const on = files.get(id); if (!changed && !(on && same(on, p))) return; /* A picture of something that isn't there any more. */
    if (!had || (changed && on && !same(on, had) && !same(on, p)) || (changed && !on)) { if (!had || on) id = free(p); first = true; if (id === p.id) names.delete(p.id); else names.set(p.id, id); }
    turn++; const next: Filed = { id, at: changed ? Date.now() : (on?.at ?? Date.now()), ...only(p), ...((p.pic ?? on?.pic) ? { pic: p.pic ?? on?.pic } : {}) }; page.set(p.id, { ...next, id: p.id, pic: p.pic ?? had?.pic }); files.set(id, next); const w = work.get(id) ?? {}; if (changed) { w.d = only(p); if (first) w.fresh = true; } if (drawn) w.pic = p.pic; delete w.gone; work.set(id, w);
  };
  // Gadgets were once left in the browser's storage. Any that are still there get files of their own.
  let old: any[] = []; try { const l = JSON.parse(box.getItem(KEY) ?? "null")?.projects; if (Array.isArray(l)) old = l.filter((p) => p?.spec && typeof p.spec === "object"); } catch { /* There's nothing to bring over. */ } for (const p of old) put({ id: `was ${p.id}`, at: 0, spec: sanitize(p.spec), ...(typeof p.pic === "string" ? { pic: p.pic } : {}) }); if (old.length) { await flush(); if (!work.size) box.setItem(KEY, JSON.stringify({ projects: [] })); names.clear(); page.clear(); }
  return {
    file, files: () => files, settled: async () => { while (busy) await busy; },
    /** The page's own names for things stay the same however often it reads its list, because one of them may be open. */
    getItem(): string | null {
      if (!files.size) return box.getItem(KEY); for (const [id, f] of names) if (!files.has(f)) names.delete(id); const back = new Map([...names].map(([id, f]) => [f, id])), mine = (f: string) => { const id = back.get(f); if (id) return id; if (!names.has(f)) return f; names.set(`${f}+`, f); return `${f}+`; };
      page.clear(); const all = [...files.values()].map((f): Filed => ({ ...f, id: mine(f.id) })).sort((a, b) => b.at - a.at); for (const p of all) page.set(p.id, p); count = Math.min(all.length, 200); loaded = true; return JSON.stringify({ projects: all });
    },
    setItem(text: string) {
      const now = JSON.parse(text).projects as Filed[];
      // Only a list that's one shorter means that somebody pressed Remove. The page lets the oldest go when there are more than 200, and if it can't read its list at all it starts an empty one, and neither may cost anybody their designs. The first list after loading is only the page saying what it read.
      if (now.length === count - 1 && !loaded) for (const id of [...page.keys()]) if (!now.some((p) => p.id === id)) { const f = file(id), on = files.get(f), had = page.get(id)!; page.delete(id); names.delete(id); if (on && same(on, had)) { turn++; files.delete(f); work.set(f, { gone: true }); } }
      loaded = false; count = now.length; for (const p of now) if (p.plan || p.chip || p.radio || p.spec) put(p); if (work.size) void flush();
    },
    /** Looks at the files again. Says which of the page's designs were changed or taken away by somebody else, and whether there are new ones. */
    async look(): Promise<{ changed: string[]; more: boolean } | null> {
      if (work.size) void flush(); let l: Filed[], t: number; do { while (busy) await busy; t = turn; l = await d.list(); } while (t !== turn); const next = new Map<string, Filed>(l.map((f) => [f.id, f])); for (const id of work.keys()) { const f = files.get(id); if (f) next.set(id, f); } /* What couldn't be saved yet is still ours. */
      const changed = [...page].filter(([id, had]) => { const f = next.get(file(id)); return !f || !same(f, had); }).map(([id]) => id), ours = new Set([...page.keys()].map(file)), more = l.some((f) => !ours.has(f.id)); files = next; return changed.length || more ? { changed, more } : null;
    },
  };
}
/** The same for the tools they've ticked: the file counts, and the page's own list goes into it the first time. Gives back what to do when the page changes them. */
export async function ticked(d: Desk["tools"], box: Box, trouble: (words: string) => void): Promise<(text: string) => void> {
  const put = async (text: string) => { try { await d.write(text); } catch (e) { trouble(`Your tools couldn't be saved. ${(e as Error).message}`); } }, kept = await d.read().catch(() => ""), here = box.getItem(SHED);
  if (readTools(kept)) { if (kept !== here) box.setItem(SHED, kept); } else if (here && readTools(here)) await put(here);
  return (text) => { box.setItem(SHED, text); void put(text); };
}
