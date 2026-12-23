// Every version of a design so far, so any change can be undone and brought back. What was undone goes when something new is done, the way it does everywhere else.
import { useCallback, useEffect, useRef, useState } from "react";
import type { Past } from "../past";
import type { Entry } from "../studio/plan";

/** What `checked` holds is the screen's own business. It's kept with the version so that undoing is instant. */
export type Version<P, C> = { plan: P; checked: C | null };
export function useVersions<P extends { log: Entry[] }, C>(first: P | null, /** Two that come to the same as far as a check goes: one in other colours, say. */ same: (a: P, b: P) => boolean = Object.is, /** What was kept of it from another day. */ before?: () => Past<P> | null) {
  const [h, set] = useState<{ l: Version<P, C>[]; n: number }>(() => { const old = first && before?.(); return old ? { l: old.l.map((plan) => ({ plan, checked: null })), n: old.n } : { l: first ? [{ plan: first, checked: null }] : [], n: 0 }; });
  const add = useCallback((plan: P, checked: C | null) => set((h) => { const l = [...h.l.slice(Math.max(0, h.n - 40), h.n + 1), { plan, checked }]; return { l, n: l.length - 1 }; }), []);
  /** What a check found out about one of them, whichever is showing by now. */
  const found = useCallback((plan: P, checked: C) => set((h) => ({ ...h, l: h.l.map((v) => (v.plan === plan || same(v.plan, plan) ? { ...v, checked } : v)) })), [same]);
  /** Swaps the one that's showing for one with another name or a setting let go. It isn't a version of its own. */
  const amend = useCallback((plan: P) => set((h) => ({ ...h, l: h.l.map((v, i) => (i === h.n ? { ...v, plan } : v)) })), []), to = useCallback((n: number) => set((h) => ({ ...h, n })), []);
  return { l: h.l, n: h.n, now: h.l[h.n] ?? null, add, found, amend, to };
}
/** Puts them by for another day, a moment after anything changes and at the latest when it's closed. */
export function useKeeping<P, C>(h: { l: Version<P, C>[]; n: number }, id: string | null, keep: (id: string, p: Past<P>) => void) {
  const f = useRef(keep); f.current = keep;
  useEffect(() => { if (!id || !h.l.length) return; let done = false; const save = () => { if (done) return; done = true; f.current(id, { l: h.l.map((v) => v.plan), n: h.n }); }, t = setTimeout(save, 500); addEventListener("pagehide", save); return () => { clearTimeout(t); removeEventListener("pagehide", save); save(); }; }, [h.l, h.n, id]);
}
/** What a version did that the one before it hadn't: "Hip height: 150 to 168 mm". */
export function news(was: { log: Entry[] } | undefined, now: { log: Entry[] } | undefined): string {
  const l = (now?.log ?? []).slice(was?.log.length ?? 0), own = l.filter((x) => x.who !== "bench"), [first, ...more] = own.length ? own : l; if (!first) return ""; const t = `${first.what.charAt(0).toUpperCase()}${first.what.slice(1)}: ${first.pick}`.replace(/\.$/, "");
  return `${t.length > 110 ? t.slice(0, 107) + "…" : t}${more.length ? `, and ${more.length} more` : ""}`;
}
/** The strip along the bottom shows what was undone as well, faded. `gone` is where that starts, and `whose` says which version a decision came in with. */
export function strip<P extends { log: Entry[] }, C>(h: { l: Version<P, C>[]; n: number }, log: Entry[]) {
  const end = h.l.at(-1)?.plan.log ?? [], ahead = h.n < h.l.length - 1 && end.length > log.length && log.every((x, i) => x.what === end[i].what && x.pick === end[i].pick);
  return { log: ahead ? end : log, gone: ahead ? log.length : undefined, whose: (i: number) => h.l.findIndex((v) => v.plan.log.length > i) };
}
/** The bench's own choices as they stand now. A design kept for a while may get a different battery out of newer rules, and what's written has to match what's built. */
export function asBuilt(log: Entry[], why?: Omit<Entry, "who">[]): Entry[] { const left = new Map((why ?? []).map((x) => [x.what, x])), out = [...log]; for (let i = out.length - 1; i >= 0 && left.size; i--) { const x = out[i].who === "bench" ? left.get(out[i].what) : undefined; if (x) { left.delete(x.what); if (x.pick !== out[i].pick || x.because !== out[i].because) out[i] = { who: "bench", ...x }; } } return out; }
/** Without a model it's the bench that chose, and the log should say so. */
export const alone = (e: Entry): Entry => (e.who === "model" ? { ...e, who: "bench", because: /^It gave no clear answer/.test(e.because) || !e.because ? "The usual one. No model was asked" : e.because } : e);
/** The keys everybody tries first. While something's being typed they belong to the words. */
export function useUndoKeys(undo?: () => void, redo?: () => void) {
  const f = useRef({ undo, redo }); f.current = { undo, redo };
  useEffect(() => { const key = (x: KeyboardEvent) => { if (!(x.metaKey || x.ctrlKey) || x.key.toLowerCase() !== "z" || (x.target as HTMLElement).closest?.("input:not([type=range]):not([type=checkbox]),textarea")) return; const go = x.shiftKey ? f.current.redo : f.current.undo; if (go) { x.preventDefault(); go(); } }; addEventListener("keydown", key); return () => removeEventListener("keydown", key); }, []);
}
